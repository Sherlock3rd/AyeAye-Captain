/* Daily needs and observable work, independent of the renderer. */
(function(root){
'use strict';
const A=typeof module!=='undefined'&&module.exports?require('./deck-adventure.js'):root.DeckAdventure;
const labels={light:'点亮船灯',cook:'灶前烹饪',eat:'用餐',rest:'休息',sick:'生病待诊',treat:'诊治',meeting:'早会集合',lookout:'登高瞭望'};
const spots=[
 ['艉舷坐席',0,180,-25,'sit'],['左舷小憩',0,235,-25,'sit'],['右舷小憩',0,235,25,'sit'],
 ['前舷坐席',0,465,25,'sit'],['缆绳旁倚靠',0,350,-24,'lean'],['货箱旁坐席',0,350,24,'sit'],
 ['后桅悬挂',0,163,2,'hang'],['前桅悬挂',0,429,2,'hang'],
 ['左铺卧席',1,240,-10,'lie'],['右铺卧席',1,265,16,'lie'],['舱尾靠坐',1,155,10,'lean'],
 ['舱首卧席',1,445,10,'lie'],['背风舷坐席',0,485,-23,'sit'],['底舱安静角',2,345,12,'lean']
].map(([name,deck,x,z,pose],id)=>({id,name,deck,x,z,pose}));
const lamps=[180,245,335,465].map((x,id)=>({id,deck:0,x,z:id%2?24:-24,lit:false}));
const lines={
 light:['天黑了，我去点亮舷灯。','伸手护住灯芯，把火点起来。'],
 cook:['鲜食送到灶边，我来开锅。','搅匀这锅热食，再给大家盛出来。'],
 eat:['先找个位置坐下吃饭。','热饭端好了，慢慢吃。'],
 rest:['找个空位歇一会儿，叫班时喊我。','把腿伸开，听会儿海浪。'],
 sick:['身上发冷，我去等船医看看。','头还是晕，先别把活交给我。'],
 treat:['别急，我取酒和包扎用品来。','别动，正在给你处理。'],
 meeting:['早会集合，先报今天的情况。','大家听船长安排今日工作。'],
 lookout:['我上去看看海面。','海面巡查中，发现船影就报告。']
};
function create({life,sim,tasks,motion,flood,duel,orders,releaseLegacy=()=>{},legacyOwned=()=>false,speak=()=>{},random=Math.random}){
 const s=life.state,jobs=new Map(),needs=sim.crew.map(c=>({id:c.id,hunger:25+c.id%5*10,fatigue:18+c.id%6*10,sick:false,immune:0}));
 const state={needs,lighting:'auto',lamps:lamps.map(l=>({...l})),meeting:{day:0,phase:'waiting',elapsed:0,decision:null},policy:'normal',policyDay:0,events:[],illnessChance:.035,treatmentCost:1};
 s.managedNeeds=true;
 let eventBag=[];
 let hourToken=s.day*24+Math.floor(life.hour),now=0,nextReport=0,lastDark=false;
 const ordinary=new Set(['manual','patrol',...Object.keys(labels),'fishing','deck','clothes','flag']);
 const combat=()=>flood.sinking||orders.state.battle||duel.all.some(d=>d.state.active&&!d.state.result);
 const urgent=c=>tasks[c.id]?.injured||!ordinary.has(tasks[c.id]?.kind)||!!c.captainOrder;
 const event=(text)=>{state.events.unshift(text);state.events.length=Math.min(30,state.events.length)};
 function cancel(id){const j=jobs.get(id),c=sim.crew[id];if(j&&c.path===j.path&&!c.captainOrder&&!urgent(c))sim.release(id);jobs.delete(id)}
 function assign(c,kind,target,extra={}){
  cancel(c.id);releaseLegacy(c.id);
  const berth=sim.order(c.id,target.deck,target.x,target.z);
  if(!berth)return null;
  const j={kind,...target,...extra,path:c.path,elapsed:0,started:false};jobs.set(c.id,j);
  speak(c.id,kind,0,extra.patient??null);return j;
 }
 function available(c){return c.id!==6&&c.id!==7&&!urgent(c)&&(!c.ordered||jobs.has(c.id)||legacyOwned(c.id))}
 function beginMeeting(){
  const m=state.meeting;if(m.day===s.day||combat()||m.decision&&m.event&&!m.eventResult)return false;
  Object.assign(m,{day:s.day,phase:'gathering',elapsed:0,decision:null,event:null,eventResult:null,eventReply:'',cards:A.shuffled(A.plans,random).slice(0,3)});event('第'+s.day+'日早会开始集合');return true;
 }
 function decide(choice){
  const m=state.meeting,plan=m.cards?.find(v=>v.id===choice);if(m.phase!=='open'||m.decision||combat()||!plan)return false;
  const count=needs.filter(n=>n.id!==6&&n.id!==7).length;
  if(choice==='rations'&&!life.change('food',-count,'早会加餐'))return false;
  if(plan.changes&&!A.apply(life,needs,plan.changes,'今日安排：'+plan.name))return false;
  if(choice==='maintenance')s.clean=Math.min(100,s.clean+25);
  state.policy=choice;state.policyDay=s.day;
  if(choice==='rations')needs.forEach(n=>n.hunger=Math.max(0,n.hunger-25));
  if(choice==='rest')needs.forEach(n=>n.fatigue=Math.max(0,n.fatigue-20));
  m.decision=choice;
  if(!eventBag.length)eventBag=A.shuffled(A.events,random);m.event=eventBag.pop();
  event('船长决定：'+plan.name);return true;
 }
 function resolveEvent(yes){
  const m=state.meeting;if(m.phase!=='open'||!m.event||m.eventResult||combat()||typeof yes!=='boolean')return false;
  const effect=yes?m.event.yes:m.event.no;if(!A.apply(life,needs,effect,'朝会事件：'+m.event.name))return false;
  m.eventResult=(yes?'同意':'谢绝')+' · '+A.effects(effect);m.eventReply=(yes?m.event.yesLine:m.event.noLine)||'';m.eventYes=yes;m.phase='done';
  for(const [id,j] of jobs)if(j.kind==='meeting')cancel(id);event(m.event.name+'：'+m.eventResult);return true;
 }
 function infect(id){const n=needs[id];if(!n||id===6||id===7||n.sick)return false;n.sick=true;event(sim.crew[id].name+'生病，需要诊治');return true}
 function update(dt){
  if(!(dt>0&&Number.isFinite(dt)))return;
  now+=dt;
  const token=s.day*24+Math.floor(life.hour),elapsed=Math.max(0,Math.min(24,token-hourToken));
  if(token!==hourToken){
   for(let h=0;h<elapsed;h++)for(const n of needs){
    n.hunger=Math.min(100,n.hunger+8);n.fatigue=Math.min(100,n.fatigue+6);n.immune=Math.max(0,n.immune-1);
    const p=state.illnessChance*(s.clean<40?2:1)*(state.policy==='care'&&state.policyDay===s.day?.45:1);
    if(n.id!==6&&n.id!==7&&!n.sick&&!n.immune&&random()<p)infect(n.id);
   }
   hourToken=token;
  }
  const dark=state.lighting==='on'||state.lighting==='auto'&&life.daylight<.2;
  if(!dark)state.lamps.forEach(l=>l.lit=false);lastDark=dark;
  const m=state.meeting;
  if(life.hour>=7&&life.hour<10&&m.day!==s.day&&!combat())beginMeeting();
  if(combat()){
   if(state.lighting==='auto'&&dark)state.lamps.forEach(l=>l.lit=true);
   const observer=Array.from(jobs.entries()).find(([id,j])=>j.kind==='lookout'&&j.elapsed>=5);
   if(observer&&duel.all.some(d=>d.state.active&&!d.state.result)){speak(observer[0],'sighted',1);event('瞭望手发现敌船，全员转入战备')}
   for(const id of jobs.keys())cancel(id);
   if(['gathering','open'].includes(m.phase)){m.phase='deferred';event('早会因紧急任务延期')}
   return;
  }
  if(m.phase==='deferred'){m.phase='gathering';m.elapsed=0}
  if(['gathering','open'].includes(m.phase)&&(life.hour>=10||life.hour<7)&&!m.decision){m.phase='done';event('早会时间结束，维持日常安排');for(const [id,j] of jobs)if(j.kind==='meeting')cancel(id)}
  const mainOk=(motion.state.gear?.main?.hp??100)>0;
  for(const [id,j] of jobs){
   const c=sim.crew[id];
   if(urgent(c)||c.path!==j.path||j.kind==='lookout'&&!mainOk||j.kind==='rest'&&j.pose==='hang'&&(motion.state.gear?.[j.x===163?'aft':'fore']?.hp??100)<=0||j.kind==='light'&&!dark)cancel(id);
   else if(['lookout','cook'].includes(j.kind)&&(needs[id].hunger>=85||needs[id].fatigue>=90))cancel(id);
  }
  const candidates=sim.crew.filter(available);
  const patient=candidates.find(c=>needs[c.id].sick);
  // Personal illness overrides routine work; medical workers can be replaced.
  for(const c of candidates){
   const n=needs[c.id],j=jobs.get(c.id);
   if(n.sick&&j?.kind!=='sick')assign(c,'sick',{deck:1,x:430-c.id%3*21,z:-9});
  }
  if(patient&&!Array.from(jobs.values()).some(j=>j.kind==='treat')){
   const medic=candidates.filter(c=>!needs[c.id].sick).sort((a,b)=>(b.role==='medic')-(a.role==='medic'))[0];
   if(medic)assign(medic,'treat',{deck:1,x:patient.x,z:5},{patient:patient.id});
  }
  if(['gathering','open'].includes(m.phase)){
   m.elapsed+=dt;
   const xs=[180,230,255,315,340,365,465];
   const healthy=candidates.filter(c=>!needs[c.id].sick&&jobs.get(c.id)?.kind!=='treat');
   healthy.forEach((c,i)=>{if(jobs.get(c.id)?.kind!=='meeting')assign(c,'meeting',{deck:0,x:xs[i%7],z:i<7?-22:22})});
   const count=healthy.filter(c=>!c.moving).length;m.present=count;m.expected=healthy.length;
   if(m.phase==='gathering'&&healthy.length&&count===healthy.length){m.phase='open';event('早会人员已到齐，等待船长决策')}
  }else for(const c of candidates){
   const n=needs[c.id];if(jobs.has(c.id))continue;
   const reserved=Array.from(jobs.values());
   const lamp=dark&&state.lamps.find(l=>!l.lit&&!reserved.some(j=>j.kind==='light'&&j.lamp===l.id));
   if(lamp){assign(c,'light',lamp,{lamp:lamp.id});continue}
   if(c.role==='cook'&&n.hunger<85&&n.fatigue<90&&s.stock.raw>=2&&s.stock.water>=1&&s.stock.food<sim.crew.length*5){assign(c,'cook',{deck:1,x:260,z:10});continue}
   if(n.hunger>=65){assign(c,'eat',{deck:1,x:225+c.id%6*22,z:c.id%2?-9:15});continue}
   if(n.fatigue>=75||dark&&n.fatigue>=40){
    const spot=spots.find(p=>!reserved.some(j=>j.kind==='rest'&&j.spot===p.id)&&!(p.pose==='hang'&&(motion.state.gear?.[p.x===163?'aft':'fore']?.hp??100)<=0));
    if(spot)assign(c,'rest',spot,{spot:spot.id});continue;
   }
   if(c.role==='lookout'&&mainOk)assign(c,'lookout',{deck:0,x:286,z:1});
  }
  for(const [id,j] of jobs){
   const c=sim.crew[id],n=needs[id],t=tasks[id];
   const ready=!c.moving;
   if(ready){j.elapsed+=dt;if(!j.started){j.started=true;speak(id,j.kind,1,j.patient??null)}}
   Object.assign(t,{kind:j.kind,action:ready?labels[j.kind]:'前往'+labels[j.kind],reason:'行为树：'+(n.sick?'生病 → 等待船医':j.kind==='rest'?j.name+' · '+j.pose:labels[j.kind]),working:ready,progress:Math.min(1,j.elapsed/12),targetId:j.lamp??j.spot??j.patient??j.kind,deck:j.deck,x:j.x,z:j.z});
   if(!ready)continue;
   if(j.kind==='light'&&j.elapsed>=2){state.lamps[j.lamp].lit=true;event(c.name+'点亮船灯');cancel(id)}
   else if(j.kind==='cook'&&j.elapsed>=10){if(life.cook())event(c.name+'完成一锅热食');cancel(id)}
   else if(j.kind==='eat'&&j.elapsed>=8){
    if(s.stock.food>=1&&s.stock.water>=1){life.change('food',-1,'船员用餐');life.change('water',-1,'船员饮水');n.hunger=Math.max(0,n.hunger-65);event(c.name+'吃完饭');cancel(id)}
    else{t.reason='食物或淡水不足，等待补给';t.working=false}
   }else if(j.kind==='rest'&&j.elapsed>=18){n.fatigue=Math.max(0,n.fatigue-70);event(c.name+'休息结束');cancel(id)}
   else if(j.kind==='treat'){
    const pj=jobs.get(j.patient),pc=sim.crew[j.patient];
    if(!needs[j.patient].sick){cancel(id);continue}
    if(!pj||pc.moving||pc.deck!==c.deck||Math.hypot(c.x-pc.x,c.z-pc.z)>35){
     j.elapsed=0;
     if(pj&&!pc.moving){sim.order(id,pc.deck,pc.x,pc.z+12);j.path=c.path}
     t.reason='等待患者到诊疗位置';
    }else if(j.elapsed>=10){
     if(life.change('rum',-state.treatmentCost,'疾病治疗')){needs[j.patient].sick=false;needs[j.patient].immune=12;event(pc.name+'治疗完成，消耗酒 '+state.treatmentCost);cancel(j.patient);cancel(id)}
     else{t.reason='治疗用酒不足';t.working=false}
    }
   }else if(j.kind==='lookout'&&j.elapsed>=5&&now>=nextReport){speak(id,'lookout',1);event(c.name+'：已检查海面航道');nextReport=now+45}
  }
 }
 function setLighting(mode){
  if(!['auto','on','off'].includes(mode)||flood.sinking)return false;
  state.lighting=mode;
  const lit=mode==='on'||mode==='auto'&&life.daylight<.2;
  for(const [id,j] of jobs)if(j.kind==='light')cancel(id);
  // Explicit captain orders also work during combat, when daily jobs are suspended.
  state.lamps.forEach(l=>l.lit=lit);
  event('船长灯光命令：'+({auto:'自动',on:'开灯',off:'关灯'})[mode]);return true;
 }
 return {state,jobs,update,cancel,decide,resolveEvent,beginMeeting,infect,spots,labels,setLighting};
}
const api={create,spots,labels,lines};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckRoutine=api;
})(typeof window==='undefined'?globalThis:window);