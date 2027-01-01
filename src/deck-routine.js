/* Daily needs and observable work, independent of the renderer. */
(function(root){
'use strict';
const A=typeof module!=='undefined'&&module.exports?require('./deck-adventure.js'):root.DeckAdventure;
const Social=typeof module!=='undefined'&&module.exports?require('./deck-social.js'):root.DeckSocial;
const Rest=typeof module!=='undefined'&&module.exports?require('./deck-rest.js'):root.DeckRest;
const labels={cards:'甲板牌局',brawl:'甲板斗殴',romance:'背风处的悄悄话',light:'点亮船灯',cook:'灶前烹饪',eat:'用餐',drink:'喝酒',rest:'休息',sick:'生病待诊',treat:'诊治',meeting:'早会集合',lookout:'登高瞭望',swing:'桅间荡索',captainPatrol:'巡视全船',pet:'陪船猫玩耍',captainWatch:'甲板站岗'};
const spots=[
 ['艉舷护栏',0,190,-23,'rail'],['左舷护栏',0,325,-24,'rail'],['右舷护栏',0,489,23,'rail'],
 ['前舷护栏',0,465,25,'rail'],
 ['船首撞角',0,505,0,'ram'],
 ['左铺卧席',1,240,-10,'lie'],['右铺卧席',1,265,16,'lie'],['舱尾靠坐',1,155,10,'lean'],
 ['舱首卧席',1,445,10,'lie'],['背风护栏',0,485,-23,'rail'],['底舱安静角',2,345,12,'lean']
].map(([name,deck,x,z,pose],id)=>({id,name,deck,x,z,pose}));
// Leave a clear approach to the two outboard guns on either end of the berths.
const bunks=[247,274,301,328,355].flatMap(x=>[-1,1].flatMap(side=>[0,1].map(tier=>({name:'寝舱 '+x+' '+(side<0?'左':'右')+(tier?'上铺':'下铺'),deck:1,x,z:side*9,bedZ:side*25,height:3.5+tier*14,pose:'sleep'}))));
const captainBed={name:'船长室专用床',deck:0,x:110,z:-9,bedZ:-22,height:6,pose:'sleep',private:true};
bunks.forEach(p=>spots.push({...p,id:spots.length}));
const lamps=[...[180,238,326,465].map((x,id)=>({deck:0,x,z:id%2?24:-24})),...[[0,111,-12],[1,146,-12],[1,194,-9],[1,245,-10],[1,335,-10],[1,405,-9],[1,460,-9],[2,245,-9],[2,335,-9],[2,440,-5]].map(([deck,x,z])=>({deck,x,z}))].map((p,id)=>({...p,id,lit:false}));
// A slot belongs to the ship. Only meals are checked off separately for
// each sailor. An interrupted job leaves its slot open for another hand.
const duties=[
 {key:'deckAM',kind:'deck',name:'上午刷洗甲板',from:8,until:12,role:'sailor'},
 {key:'clothes',kind:'clothes',name:'晾晒衣服',from:10,until:14,role:'rigger'},
 {key:'lunch',kind:'cook',name:'准备午餐',from:11,until:16,role:'cook'},
 {key:'inventory',kind:'inventory',name:'清点物资',from:13,until:18,role:'loader'},
 {key:'deckPM',kind:'deck',name:'下午刷洗甲板',from:15,until:18,role:'boatswain'},
 {key:'dinner',kind:'cook',name:'准备晚餐',from:17,until:21,role:'cook'}
];
const bays={
 clothes:[[220,-14],[249,-14]],flag:[[366,-23],[396,-23]],
 fishing:[[307,26],[198,-26],[367,26],[456,-26]],
 deck:[[265,23],[314,-23],[229,23],[375,24],[197,-23],[465,-23],[339,-24],[485,23],[258,-24],[448,24],[326,23],[222,-24]],
 inventory:[[262,-9],[245,-9],[280,-9]],cook:[[320,-9],[332,-9],[308,-9]]
};
const toolLabels={fishing:'钓鱼获取食物',deck:'刷洗甲板',clothes:'晾晒衣服',flag:'刷洗备用旗帜',inventory:'清点物资'};
const durations={cook:10,eat:8,drink:4.5,light:2,treat:10,inventory:14,rest:18,deck:18,clothes:18,flag:18,fishing:18,swing:30,lookout:6,pet:7,captainPatrol:7};
const dayWatch=c=>c.role==='lookout'||(c.role!=='navigator'&&c.id<8);
const sleeping=(c,hour)=>dayWatch(c)?hour<5.5||hour>=21:hour>=13.5&&hour<17;
const freshDay=day=>({day,work:{},meals:{lunch:[],dinner:[]},shifts:[],watch:null});

const watchPost=mast=>(root.DeckRoutes||require('./deck-routes.js')).lookouts[mast];
function aerial(j){
 const t=j.elapsed;
 if(j.kind==='lookout'){
  if(j.mast==='deck')return {x:j.x,z:j.z,height:0};
  const post=watchPost(j.mast),up=durations.lookout-.8;
  // Go up outside the lip. The oncoming watch takes the opposite side
  // so the outgoing watch can use this exact path in reverse.
  const step=t>=durations.lookout?1:Math.max(0,(t-up)/.8),side=j.shift==='晚班'?-1:1;
  const turn=Math.max(0,Math.min(1,(step-.45)/.4));
  return {x:post.footX+(post.x-post.footX)*step*step*(3-2*step),
   z:post.z+side*6.65*turn*turn*(3-2*turn),height:post.height*Math.min(1,t/up),
   climbing:t<up,step,post};
 }
 if(j.kind!=='swing')return null;
 const ease=u=>.5-.5*Math.cos(Math.PI*Math.max(0,Math.min(1,u)));
 const firstY=203.5,secondY=218,L=100;
 const firstH=firstY-15-Math.sqrt(L*L-61.5**2),secondH=secondY-15-Math.sqrt(L*L-71.5**2);
 if(t<6)return {x:163,z:2,height:ease(t/6)*firstH,climbing:true};
 if(t>=13&&t<16)return {x:286,z:2,height:firstH+(secondH-firstH)*ease((t-13)/3),climbing:true};
 if(t>=23)return {x:429,z:2,height:secondH*(1-ease((t-23)/7)),climbing:true};
 const second=t>=16,u=(t-(second?16:6))/7,a=second?286:163,b=second?429:286,anchorY=second?secondY:firstY;
 const angle=Math.asin((b-a)/2/L)*(2*ease(u)-1);
 return {x:(a+b)/2+L*Math.sin(angle),z:2,height:anchorY-15-L*Math.cos(angle),lean:-angle*.4,anchor:{x:(a+b)/2,y:anchorY,z:2}};
}
const Provisions=root.DeckProvisions||(typeof require==='function'&&require('./deck-provisions.js'));
const decisionSeconds=15;
function create({life,sim,tasks,motion,flood,duel,orders,speak=()=>{},onCommand=()=>{},wound=()=>{},socialSay=()=>{},onCoo=()=>{},random=Math.random,captainBusy=()=>false}){
 const s=life.state,jobs=new Map(),idleUntil=[],needs=sim.crew.map(c=>({id:c.id,hunger:[6,7].includes(c.id)?0:25+c.id%5*10,fatigue:c.id===7?0:18+c.id%6*10,sick:false,immune:0}));
 const Routes=typeof module!=='undefined'&&module.exports?require('./deck-routes.js'):root.DeckRoutes;
 // Keep callbacks out of the ordinary, inspectable job data.
 const petEnd=new WeakMap();
 const state={needs,daily:freshDay(s.day),lighting:'auto',lamps:lamps.map(l=>({...l})),meeting:{day:0,phase:'waiting',elapsed:0,decision:null},policy:'normal',policyDay:0,events:[],falls:[],descents:[],fallChance:.003,illnessChance:Provisions.illnessChance,treatmentCost:1};
 let eventBag=[];
 let hourToken,now=0,nextReport=0,captainIdle=0,captainSerial=0,patrolIndex=0;
 // The saved crew already paid for all watches up to this hour. A fresh
 // simulation starts at day one, so rebase its timer after hydration.
 function restoreClock(){
  s.managedNeeds=true;
  hourToken=s.day*24+Math.floor(life.hour);
 }
 restoreClock();
 const ordinary=new Set(['manual','patrol',...Object.keys(labels),...Object.keys(toolLabels)]);
 const combat=()=>flood.sinking||orders.state.battle||duel.all.some(d=>d.state.active&&!d.state.result);
 const urgent=c=>c.id!==6&&(tasks[c.id]?.injured||!ordinary.has(tasks[c.id]?.kind)||!!c.captainOrder);
 const event=(text)=>{state.events.unshift(text);state.events.length=Math.min(30,state.events.length)};
 function advanceDescents(dt){
  for(const d of [...state.descents]){
   const c=sim.crew[d.id];d.elapsed+=dt;
   const u=Math.min(1,d.elapsed/d.duration),side=Math.min(1,u*4);
   if(d.watch){
    d.watch.elapsed=d.from*(1-u);
    const a=aerial(d.watch);
    d.height=a.height;c.x=a.x;c.z=a.z;
   }else{
    d.height=d.startHeight*(1-(u*u*(3-2*u)));
    c.x=d.x+((d.landing?.x??d.mast)-d.x)*(d.landing?u:side);
    c.z=d.z+((d.landing?.z??2)-d.z)*(d.landing?u:side);
   }
   c.path=[];c.moving=false;c.ordered=true;
   Object.assign(tasks[c.id],{kind:'descend',action:'沿索返回甲板',reason:'先安全落地再接受任务',working:true});
   if(u===1){
    // Mast, rail and bowsprit dismounts all finish on the weather deck. A
    // pre-empted order may still carry an intermediate stair elevation.
    c.deck=0;c.y=Routes.DECKS[0].y;c.climbing=false;
    delete c.aerialReturn;state.descents.splice(state.descents.indexOf(d),1);sim.release(c.id);Object.assign(tasks[c.id],{kind:'patrol',working:false});}
  }
 }
 function cancel(id){const j=jobs.get(id),c=sim.crew[id];if(c){c.lookoutDuty=false;delete c.petInteraction;}const a=j&&(j.started||!c.moving)?(Rest.sample(j)||aerial(j)):null;
 // Boss encounters can suspend the ordinary pet tick immediately.
 if(j?.kind==='pet')petEnd.get(j)?.();
 if(a?.height>1&&!state.falls.some(f=>f.id===id)&&!state.descents.some(f=>f.id===id)){
  const mast=[163,286,429].sort((x,y)=>Math.abs(x-a.x)-Math.abs(y-a.x))[0];
  const d={id,x:a.x,z:a.z,height:a.height,startHeight:a.height,mast,landing:Rest.target(j)?(j.landing||{x:c.x,z:c.z}):null,elapsed:0,duration:Math.max(3,a.height/28)};
  if(j.kind==='lookout'){
   d.from=Math.min(durations.lookout,j.elapsed);
   d.watch={kind:j.kind,mast:j.mast,shift:j.shift,elapsed:d.from};
   Object.assign(c,{x:a.x,z:a.z,deck:0,y:Routes.DECKS[0].y,climbing:false});
  }
  state.descents.push(d);
  Object.assign(c,{aerialReturn:true,moving:false,path:[],ordered:true});
 }
if(id===6&&j)Object.assign(tasks[6],{kind:'bridge',action:'待命',reason:'等待指令',working:false});if(j&&!c.aerialReturn&&c.path===j.path&&!c.captainOrder&&!urgent(c))sim.release(id);jobs.delete(id)}
 function assign(c,kind,target,extra={}){
  cancel(c.id);if(c.aerialReturn)return null;
  const berth=sim.order(c.id,target.deck,target.x,target.z,{berth:target.pose==='sleep'||['lookout','clothes','light'].includes(kind),autonomous:true});
  if(!berth){sim.release(c.id);return null}
  const j={kind,...target,...extra,path:c.path,landing:{x:berth.x,z:berth.z},elapsed:0,started:false};jobs.set(c.id,j);
  if(kind==='pet')c.petInteraction=true;
  if(kind==='rest'&&Rest.target(j))socialSay(c.id,Rest.line(c.id,j,0));
  else if(!extra.social&&kind!=='pet'&&extra.mast!=='deck'&&!toolLabels[kind])speak(c.id,kind,0,extra.patient??null);return j;
 }
 function available(c,standing=false){return !c.recital&&!c.ashore&&!c.portAway&&!c.lookoutDuty&&!c.aerialReturn&&c.id!==6&&c.id!==7&&!state.falls.some(f=>f.id===c.id)&&!urgent(c)&&(!c.ordered||jobs.has(c.id)||standing)}
 // Stop on the current deck without asking the route planner to pick
 // another berth. Leave the patrol's release and alarm handling intact.
 function pauseHere(c,kind,extra={}){
  c.ordered=c.autonomousOrder=true;c.moving=false;c.path=[];
  const {deck,x,z}=c;
  const job={kind,deck,x,z,landing:{x,z},path:c.path,elapsed:0,started:false,...extra};
  jobs.set(c.id,job);
  return job;
 }
 const drinkAfter=[];
 let nextBreak=18;
 function drinks(candidates){
  if(!s.stock.rum||now<nextBreak)return;
  const free=candidates.filter(c=>!jobs.has(c.id)&&!c.climbing&&!needs[c.id].sick&&
   !mealDue(c)&&!sleeping(c,life.hour)&&needs[c.id].fatigue<55&&now>=(drinkAfter[c.id]||0));
  // Prefer a companion within reach. Rotate the two poses into the
  // actual line between their feet, on either side of any deck.
  for(const a of free){
   const b=free.find(c=>{
    if(a.deck!==c.deck)return false;
    const gap=Math.hypot(c.x-a.x,c.z-a.z);
    return gap>=13.5&&gap<=17;
   });
   if(!b)continue;
   const yaw=Math.atan2(a.z-b.z,b.x-a.x),gap=Math.hypot(a.x-b.x,a.z-b.z);
   pauseHere(a,'drink',{clink:b.id,side:1,yaw,gap});
   pauseHere(b,'drink',{clink:a.id,side:-1,yaw,gap});
   drinkAfter[a.id]=drinkAfter[b.id]=now+102;
   nextBreak=now+16;
   return;
  }
  if(free.length){
   const c=free[0];pauseHere(c,'drink');
   drinkAfter[c.id]=now+102;nextBreak=now+16;
  }
 }
 const social=Social.create({sim,tasks,needs,jobs,assign,cancel,available,combat,meeting:()=>state.meeting,wound,say:socialSay,onCoo,event,random,captainBusy});
 function beginMeeting(kind='morning'){
  const m=state.meeting,departure=kind==='departure';
  if((m.day===s.day&&(!departure||m.kind===kind))||combat()||m.decision&&m.event&&!m.eventResult)return false;
  // The tutorial can finish outside the morning window. Give its first
  // gathering the same two game hours without rewinding the ship's clock.
  Object.assign(m,{kind,day:s.day,until:departure?s.day*24+life.hour+2:null,phase:'gathering',elapsed:0,remaining:decisionSeconds,decision:null,event:null,eventResult:null,eventReply:'',cards:A.shuffled(A.plans,random).slice(0,3)});
  if(departure&&root.DeckFirstStory)m.cards=m.cards.map(root.DeckFirstStory.policy);
  onCommand('meeting');event('第'+s.day+'日'+(departure?'启航会议':'早会')+'开始集合');return true;
 }
 function decide(choice){
  const m=state.meeting,plan=m.cards?.find(v=>v.id===choice);if(m.phase!=='open'||m.decision||combat()||!plan)return false;
  const count=Provisions.extra(sim.crew);
  if(choice==='rations'&&(!count||!life.change('food',-count,'早会加餐')))return false;
  if(plan.changes&&!A.apply(life,needs,plan.changes,'今日安排：'+plan.name))return false;
  if(choice==='maintenance')s.clean=Math.min(100,s.clean+25);
  state.policy=choice;state.policyDay=s.day;
  if(choice==='rations')needs.forEach(n=>n.hunger=Math.max(0,n.hunger-25));
  if(choice==='rest')needs.forEach(n=>n.fatigue=Math.max(0,n.fatigue-20));
  m.decision=choice;m.remaining=decisionSeconds;
  if(!eventBag.length)eventBag=A.shuffled(A.events,random);m.event=eventBag.pop();
  if(m.kind==='departure'&&root.DeckFirstStory)m.event=root.DeckFirstStory.proposal(m.event);
  event('船长决定：'+plan.name);return true;
 }
 function resolveEvent(yes){
  const m=state.meeting;if(m.phase!=='open'||!m.event||m.eventResult||combat()||typeof yes!=='boolean')return false;
  const effect=yes?m.event.yes:m.event.no;if(!A.apply(life,needs,effect,'朝会事件：'+m.event.name))return false;
  m.eventResult=(yes?'同意':'谢绝')+' · '+A.effects(effect);m.eventReply=(yes?m.event.yesLine:m.event.noLine)||'';m.eventYes=yes;m.phase='done';
  for(const [id,j] of jobs)if(j.kind==='meeting')cancel(id);event(m.event.name+'：'+m.eventResult);return true;
 }
 function infect(id){const n=needs[id];if(!n||id===6||id===7||n.sick)return false;n.sick=true;event(sim.crew[id].name+'生病，需要诊治');return true}
 function mealDue(c){
  const h=life.hour,meal=h>=11.5&&h<16?'lunch':h>=17.5&&h<21?'dinner':null;
  if(!meal||state.daily.meals[meal].includes(c.id))return null;
  // Stagger the mess line. A very hungry sailor may join the first group.
  return h>=(meal==='lunch'?12.25:18.25)+(c.id%4)*.15||needs[c.id].hunger>=85?meal:null;
 }
 const canServe=meal=>life.provisions.meal(state.daily.meals[meal].length);
 function serve(c,meal){
  if(state.daily.meals[meal].includes(c.id)||!life.provisions.meal(state.daily.meals[meal].length,true))return false;
  needs[c.id].hunger=Math.max(0,needs[c.id].hunger-65);
  state.daily.meals[meal].push(c.id);
  event(c.name+'吃完'+(meal==='lunch'?'午餐':'晚餐'));return true;
 }
 function atStation(c,kind,extra){
  const deck=kind==='inventory'||kind==='cook'?2:0;
  for(const [x,z] of bays[kind]){
   if(sim.crew.some(other=>{
    const p=other.path.at(-1)||other;
    return other!==c&&!other.ashore&&p.deck===deck&&Math.hypot(p.x-x,p.z-z)<16;
   }))continue;
   const j=assign(c,kind,{deck,x,z},extra);
   if(!j)return null;
   if(Math.abs(j.landing.x-x)<=2&&Math.abs(j.landing.z-z)<=1){
    if(deck===0){j.tool=true;j.target={...j.landing,deck}}
    return j;
   }
   cancel(c.id);
  }
  return null;
 }
 const canCook=()=>!life.provisions.atIsland()&&life.cargo.kitchen().ready;
 const quietWater=()=>motion.state.speed<.2&&!combat();
 const canAngle=()=>quietWater()&&motion.state.anchored&&!orders.state.anchor&&orders.state.pending!=='weigh'&&!orders.state.queue?.includes('weigh');
 function staffFishing(candidates){
  const run=motion.state.fishWatch;
  if(!run||!canAngle()||!s.hold.autoFish||!motion.state.fishNeeded&&!life.cargo.hasRoom('raw'))return;
  const captain=s.fish&&!s.fish.done?1:0;
  let free=Math.min(2,(motion.state.fishNeeded||3)-captain);
  for(const j of jobs.values())if(j.kind==='fishing'){j.contract=run;free--;}
  if(free<=0)return;
  // Reserve at most two real rail positions. Avoid the sick bay, scheduled
  // work and off-watch sleepers. The morning meeting can carry on alongside.
  const crew=candidates.filter(c=>{
   const j=jobs.get(c.id);
   return !needs[c.id].sick&&!sleeping(c,life.hour)&&(!j||j.kind==='meeting'||j.kind==='flag'||j.kind==='rest'&&!j.offWatch&&!Rest.target(j));
  }).sort((a,b)=>Number(jobs.has(a.id))-Number(jobs.has(b.id))||Math.abs(a.x-307)-Math.abs(b.x-307));
  for(const c of crew){
   if(atStation(c,'fishing',{idleAtAnchor:true,contract:run})&&!--free)break;
  }
 }
 function assignDuties(candidates){
  const day=state.daily,h=life.hour;
  for(const duty of duties){
   if(h<duty.from||h>=duty.until||day.work[duty.key]||duty.kind==='cook'&&!canCook())continue;
   if([...jobs.values()].some(j=>j.slot===duty.key))continue;
   const ready=candidates.filter(c=>(duty.kind!=='cook'||life.isChef(c))&&!jobs.has(c.id)&&!needs[c.id].sick&&needs[c.id].fatigue<75&&!sleeping(c,h));
   ready.sort((a,b)=>(b.role===duty.role)-(a.role===duty.role));
   for(const c of ready){
    if(atStation(c,duty.kind,{slot:duty.key,name:duty.name,day:s.day,from:duty.from,until:duty.until}))break;
   }
  }
 }
 const sleepRate=id=>sim.roomWork?.(id===6?'captain':'berths')??1;
 function record(c,j){
  state.daily.work[j.slot]={id:c.id,hour:life.hour};
  event(c.name+'完成'+j.name);
 }
 function update(dt){
  if(!(dt>0&&Number.isFinite(dt)))return;
  now+=dt;
  if(!state.daily){
   // Old departure saves accrued hunger and fatigue on the bridge even
   // though its officers could never leave the wheel to satisfy them.
   needs[6].hunger=needs[7].hunger=needs[7].fatigue=0;
  }
  if(state.daily?.day!==s.day)state.daily=freshDay(s.day);
  const day=state.daily,hour=life.hour,shift=hour>=6&&hour<18?'早班':'晚班';
  day.watch=shift;
  const preferred=shift==='早班'?'lookout':'navigator';
  let lookout=sim.crew.find(c=>c.lookoutDuty);
  if(lookout&&(motion.state.docked||lookout.ashore||!jobs.has(lookout.id)||urgent(lookout)||needs[lookout.id].sick||flood.sinking||(motion.state.gear?.[jobs.get(lookout.id)?.mast||'main']?.hp??100)<=0)){
   delete lookout.lookoutDuty;cancel(lookout.id);lookout=null;
  }
  const watchRole=c=>['lookout','navigator'].includes(c.role);
  const eligible=c=>available(c)&&!needs[c.id].sick;
  if(!lookout&&!flood.sinking&&!motion.state.docked){
   const candidate=sim.crew.find(c=>c.role===preferred&&eligible(c))||sim.crew.find(c=>watchRole(c)&&eligible(c))||
    sim.crew.find(c=>c.role==='boatswain'&&eligible(c))||sim.crew.find(c=>eligible(c)&&!jobs.has(c.id));
   if(candidate){
    const mast=['main','fore'].find(id=>(motion.state.gear?.[id]?.hp??100)>0&&(!motion.state.shipMasts||motion.state.shipMasts.includes(id)));
    const post=Routes.lookouts[mast];
    const j=assign(candidate,'lookout',{deck:0,x:post?.footX??455,z:post?.z??-23},
     {mast:mast||'deck',height:post?.height??0,dedicated:true,shift});
    if(j){candidate.lookoutDuty=true;lookout=candidate;}
   }
  }
  if(lookout){let j=jobs.get(lookout.id);if(j){
   // Do not send the incumbent down until the next watch reaches the
   // platform. A short-handed brig can post its boatswain as relief.
   if(j.shift!==shift&&!combat()){
    let relief=sim.crew.find(c=>jobs.get(c.id)?.relief);
    if(!relief){
     const canRelieve=c=>eligible(c)&&!['sick','treat','meeting'].includes(jobs.get(c.id)?.kind);
     relief=sim.crew.find(c=>c.role===preferred&&canRelieve(c))||sim.crew.find(c=>watchRole(c)&&canRelieve(c))||
      sim.crew.find(c=>c.role==='boatswain'&&canRelieve(c))||sim.crew.find(c=>canRelieve(c)&&!jobs.has(c.id));
     if(relief)assign(relief,'lookout',{deck:0,x:j.mast==='deck'&&j.x===455?471:j.mast==='deck'?455:j.x,z:j.z},{mast:j.mast,height:j.height,relief:true,shift});
    }
    const next=jobs.get(relief?.id);
    if(next?.shift===shift&&eligible(relief)&&relief.path===next.path&&!relief.moving&&next.elapsed>=durations.lookout){
     const old=lookout;cancel(old.id);relief.lookoutDuty=true;delete next.relief;lookout=relief;j=next;
     day.shifts.push({shift,hour,from:old.id,to:relief.id});event(shift+'交接 · '+relief.name+'接替'+old.name+'瞭望');
    }
   }

   if(lookout.path!==j.path){sim.order(lookout.id,0,j.x,j.z,{autonomous:true,berth:true});j.path=lookout.path;j.elapsed=0;}
   if(!lookout.moving){j.started=true;j.elapsed+=dt;}
   const meal=mealDue(lookout);
   if(!combat()&&meal&&j.elapsed>=durations.lookout&&!lookout.moving&&canServe(meal)){
    j.dining=(j.dining||0)+dt;
    if(j.dining>=durations.eat){serve(lookout,meal);j.dining=0}
   }else j.dining=0;
   Object.assign(tasks[lookout.id],{kind:'lookout',action:j.dining?'瞭望岗用餐':j.mast==='deck'?(lookout.moving?'前往船首':'船首瞭望'):lookout.moving?'前往瞭望塔':j.elapsed<durations.lookout?'攀登瞭望塔':'瞭望值守',reason:j.shift+' · 航行瞭望岗 · 发现敌船立即报告',working:!lookout.moving,progress:j.dining?j.dining/durations.eat:Math.min(1,j.elapsed/durations.lookout)});
   if(j.elapsed>=durations.lookout&&now>=nextReport&&!combat()){if(j.mast!=='deck')speak(lookout.id,'lookout',1);nextReport=now+60;}
  }}

  advanceDescents(dt);
  for(const fall of [...state.falls]){fall.v+=70*dt;fall.height=Math.max(0,fall.height-fall.v*dt);if(!fall.height){wound(fall.id,'悬索失足摔伤，等待搬运');state.falls.splice(state.falls.indexOf(fall),1);}}
  const token=s.day*24+Math.floor(life.hour),elapsed=Math.max(0,Math.min(24,token-hourToken));
  if(token!==hourToken){
   for(let h=0;h<elapsed;h++)for(const n of needs){if(sim.crew[n.id]?.ashore)continue;
    // Two regular meals restore 130 hunger per day. Sleep also restores
    // fatigue during a long berth, even when interrupted by an alarm.
    const asleep=jobs.get(n.id)?.pose==='sleep'&&jobs.get(n.id).started;
    if(n.id!==6&&n.id!==7)n.hunger=Math.min(100,n.hunger+5);
    if(n.id!==7)n.fatigue=Math.max(0,Math.min(100,n.fatigue+(asleep?-20*sleepRate(n.id):6)));
    n.immune=Math.max(0,n.immune-1);
    const p=state.illnessChance*(s.clean<40?2:1)*(state.policy==='care'&&state.policyDay===s.day?.45:1);
    if(n.id!==6&&n.id!==7&&!n.sick&&!n.immune&&random()<p)infect(n.id);
   }
   hourToken=token;
  }
  const captain=sim.crew[6],cj=jobs.get(6);
  if(captain){
   const serial=captain.inputSerial||0,busy=captainBusy()||combat()||!!social.state.active?.captain;
   if(serial!==captainSerial||busy||cj&&captain.path!==cj.path){cancel(6);captainIdle=0;captainSerial=serial;}
   else if(!cj&&!captain.moving&&!motion.state.compactRig){captainIdle+=dt;if(captainIdle>12){captainIdle=0;if(needs[6].fatigue>=65||life.daylight<.2)assign(captain,'rest',captainBed,{spot:'captain'});else {const p=[[0,245,8],[0,455,-9],[1,390,0],[2,280,0]][patrolIndex++%4];assign(captain,'captainPatrol',{deck:p[0],x:p[1],z:p[2]});}}}
  }
  const dark=state.lighting==='on'||state.lighting==='auto'&&life.daylight<.2;
  state.lamps.forEach(l=>{if(!dark)l.lit=false;else if(l.deck>0||l.x<140)l.lit=true});
  const m=state.meeting;
  if(!motion.state.fteActive&&life.hour>=7&&life.hour<10&&m.day!==s.day&&!combat())beginMeeting();
  if(combat()){
   social.finish('警报响起，立即归岗');
   if(state.lighting==='auto'&&dark)state.lamps.forEach(l=>l.lit=true);
   const observer=Array.from(jobs.entries()).find(([id,j])=>j.kind==='lookout'&&j.elapsed>=durations.lookout&&sim.crew[id].lookoutDuty&&!sim.crew[id].moving);
   if(observer&&duel.all.some(d=>d.state.active&&!d.state.result&&!d.state.worldId)&&!state.contactReported){state.contactReported=true;speak(observer[0],'sighted',1);event('瞭望手发现敌船，全员转入战备')}
   for(const id of jobs.keys())if(!sim.crew[id].lookoutDuty)cancel(id);
   if(['gathering','open'].includes(m.phase)){m.phase='deferred';event('早会因紧急任务延期')}
   return;
  }
  state.contactReported=false;
  if(m.phase==='deferred'){m.phase='gathering';m.elapsed=0}
  const expired=m.kind==='departure'?s.day*24+life.hour>=m.until:life.hour>=10||life.hour<7;
  // Only a displayed decision has a countdown. An unanswered follow-up
  // cannot undo an accepted plan or prevent the next day's meeting.
  if(m.phase==='open')m.remaining=Math.max(0,(m.remaining??decisionSeconds)-dt);
  if(m.phase==='open'&&m.remaining<=0||m.phase==='gathering'&&expired){
   m.phase='done';m.event=null;m.remaining=0;
   event(m.decision?'提议超时，保留今日安排':'会议结束，维持日常安排');
   for(const [id,j] of jobs)if(j.kind==='meeting')cancel(id);
  }
  for(const [id,j] of jobs){
   const c=sim.crew[id];
   if(c.lookoutDuty)continue;
   if(j.kind==='drink'&&(!s.stock.rum||mealDue(c)||c.ashore||c.portAway||c.overboard)){
    cancel(id);continue;
   }
   if(j.kind==='sick'&&!needs[id].sick||j.kind==='treat'&&!needs[j.patient].sick||j.kind==='meeting'&&!['gathering','open'].includes(m.phase)||urgent(c)||c.path!==j.path||['lookout','swing'].includes(j.kind)&&(motion.state.gear?.[j.mast||'main']?.hp??100)<=0||j.kind==='rest'&&j.pose==='hang'&&(motion.state.gear?.[j.x===163?'aft':'fore']?.hp??100)<=0||j.kind==='swing'&&['aft','main','fore'].some(m=>(motion.state.gear?.[m]?.hp??100)<=0)||j.kind==='light'&&!dark)cancel(id);
   else if(j.day!==undefined&&(j.day!==s.day||hour<j.from||hour>=j.until)||
    j.meal&&mealDue(c)!==j.meal||j.relief&&(!lookout||j.shift!==shift||needs[id].sick)||
    j.idleAtAnchor&&!quietWater()||j.kind==='fishing'&&(!canAngle()||!j.lineOut&&(!s.hold.autoFish||j.contract&&j.contract!==motion.state.fishWatch))||j.kind==='cook'&&(!life.isChef(c)||needs[id].sick||!canCook()))cancel(id);
  }
  social.update(dt);
  const candidates=sim.crew.filter(c=>available(c)&&!jobs.get(c.id)?.relief);
  const patient=candidates.find(c=>needs[c.id].sick);
  // Personal illness overrides routine work; medical workers can be replaced.
  for(const c of candidates){
   const n=needs[c.id],j=jobs.get(c.id);
   if(n.sick&&j?.kind!=='sick')assign(c,'sick',{deck:1,x:430-c.id%3*21,z:-9});
  }
  if(patient&&!Array.from(jobs.values()).some(j=>j.kind==='treat')){
   const medic=candidates.filter(c=>!needs[c.id].sick).sort((a,b)=>(b.role==='medic')-(a.role==='medic'))[0];
   if(medic){
    const dest=patient.path.at(-1)||patient;
    assign(medic,'treat',{deck:1,x:dest.x-16,z:dest.z},{patient:patient.id});
   }
  }
  staffFishing(candidates);
  if(['gathering','open'].includes(m.phase)){
   m.elapsed+=dt;
   const xs=[180,230,255,315,340,365,465];
   const healthy=candidates.filter(c=>!needs[c.id].sick&&jobs.get(c.id)?.kind!=='treat'&&!jobs.get(c.id)?.contract);
   healthy.forEach((c,i)=>{if(jobs.get(c.id)?.kind!=='meeting')assign(c,'meeting',{deck:0,x:xs[i%7],z:i<7?-22:22})});
   const count=healthy.filter(c=>!c.moving).length;m.present=count;m.expected=healthy.length;
   if(m.phase==='gathering'&&healthy.length&&count===healthy.length){m.phase='open';event('早会人员已到齐，等待船长决策')}
  }else{
   assignDuties(candidates);
   for(const c of candidates){
   const n=needs[c.id];if(jobs.has(c.id))continue;
   const reserved=Array.from(jobs.values());
   const lamp=dark&&state.lamps.find(l=>l.deck===0&&!l.lit&&!reserved.some(j=>j.kind==='light'&&j.lamp===l.id));
   if(lamp){assign(c,'light',lamp,{lamp:lamp.id});continue}
   const meal=mealDue(c);
   if(meal&&canServe(meal)){
    if(!c.climbing)pauseHere(c,'eat',{meal,day:s.day,name:meal==='lunch'?'午餐':'晚餐'});
    continue;
   }
   const offWatch=sleeping(c,hour);
   if(offWatch||n.fatigue>=55||dark&&n.fatigue>=40){
    const orderedSpots=(offWatch||life.daylight<.2||n.fatigue>=75)?[...spots.filter(p=>p.pose==='sleep'),...spots.filter(p=>p.pose!=='sleep')]:spots;
    const spot=orderedSpots.find(p=>!reserved.some(j=>j.kind==='rest'&&j.spot===p.id)&&!(p.pose==='hang'&&(motion.state.gear?.[p.x===163?'aft':'fore']?.hp??100)<=0));
    if(spot)assign(c,'rest',spot,{spot:spot.id,offWatch});continue;
   }
   // Patrol, personal gestures, cats and social encounters fill the spare
   // time. Occasional rigging practice and angling cannot run back to back.
   if((idleUntil[c.id]||0)>now)continue;
   if(c.role==='rigger'&&['aft','main','fore'].every(m=>(motion.state.gear?.[m]?.hp??100)>0)&&hour>=7&&hour<17){
    if(assign(c,'swing',{deck:0,x:163,z:2},{mast:'main'}))idleUntil[c.id]=now+100;
   }else if(quietWater()&&(!dark||!dayWatch(c))){
    const kind=canAngle()&&!motion.state.fishWatch&&s.hold.autoFish&&[0,2,11,14].includes(c.id)&&life.cargo.hasRoom('raw')&&reserved.filter(j=>j.kind==='fishing').length<2?'fishing':
     [3,12].includes(c.id)&&!reserved.some(j=>j.kind==='flag')?'flag':null;
    if(kind)idleUntil[c.id]=now+(atStation(c,kind,{idleAtAnchor:true})?45:2);
   }
   }
   drinks(candidates);
  }
  for(const [id,j] of jobs){
   const c=sim.crew[id],n=needs[id],t=tasks[id];
   if(j.kind==='drink'&&j.clink!=null&&jobs.get(j.clink)?.clink!==id)delete j.clink;
   if(c.lookoutDuty)continue;
   if(j.social){Object.assign(t,{kind:j.kind,working:social.state.active?.phase==='play',action:c.moving?'前往'+labels[j.kind]:labels[j.kind],reason:'同伴互动',targetId:j.social});continue;}
   const ready=!c.moving&&c.deck===j.deck&&Math.hypot(c.x-j.landing.x,c.z-j.landing.z)<1;
   if(ready&&j.kind==='fishing'&&!j.started&&!life.crewCast(j)){cancel(id);continue;}
   if(ready&&j.kind==='swing'&&j.elapsed>4&&j.elapsed<22&&random()<1-Math.exp(-state.fallChance*(1+(motion.state.roughness||0))*dt)){const a=aerial(j);c.x=a.x;c.z=a.z;state.falls.push({id,height:a.height,v:0});cancel(id);sim.order(id,0,c.x,c.z);event(c.name+'荡索失手，正在下落');continue;}
   if(ready&&j.kind==='rest'&&j.pose==='hang'&&j.elapsed>3&&random()<1-Math.exp(-state.fallChance*(1+Math.max(0,motion.state.roughness||0))*dt)){state.falls.push({id,height:14.6,v:0});cancel(id);sim.order(id,c.deck,c.x,c.z);event(c.name+'从悬索失足，正在下落');continue;}
   if(j.kind==='pet'){
    // An outing includes the walk to the cat, even between decks. Start
    // the stroke and its seven-second timer only when both have arrived.
    const cat=j.companion;
    if(!j.started)j.travel+=dt;
    if(cat.partner!==id||c.ashore||c.portAway||c.shipReserve||c.recital||c.dead||j.travel>24){
     cancel(id);continue;
    }
    const near=ready&&cat.deck===c.deck&&Math.abs(cat.y-c.y)<1&&!cat.moving&&
     cat.playUntil>cat.phase&&Math.hypot(cat.x-c.x,cat.z-c.z)<=12;
    if(!near){
     if(j.started){cancel(id);continue}
     Object.assign(t,{kind:'pet',action:ready?'等'+j.cat+'靠近':'去找'+j.cat,reason:j.name,
      working:false,progress:0,deck:j.deck,x:j.landing.x,z:j.landing.z});
     continue;
    }
   }
   if(ready&&j.kind==='treat'){
    const pc=sim.crew[j.patient];
    if(!needs[j.patient].sick){cancel(id);continue}
    if(!jobs.has(j.patient)||pc.moving||pc.deck!==c.deck||Math.hypot(c.x-pc.x,c.z-pc.z)>17){
     j.elapsed=0;j.started=false;
     if(jobs.has(j.patient)&&!pc.moving){const step=[[16,0],[-16,0],[0,16],[0,-16]][(j.attempts||0)%4];j.attempts=(j.attempts||0)+1;
      const next=sim.order(id,pc.deck,pc.x+step[0],pc.z+step[1]);j.path=c.path;
      if(next)j.landing={x:next.x,z:next.z}}
     Object.assign(t,{kind:'treat',action:'等候病人',working:false});continue
    }
   }
   if(ready&&j.kind==='treat'&&s.stock.rum<state.treatmentCost){if(!j.waited){j.waited=true;speak(id,'treat',2,j.patient)}Object.assign(t,{kind:'treat',action:'等待治疗用酒',reason:'治疗用酒不足',working:false});continue}
   if(ready&&j.kind==='eat'&&!canServe(j.meal)){Object.assign(t,{kind:'eat',action:'等待补给',reason:'食物或淡水不足，等待补给',working:false});continue}
   if(ready){
    const skill=['treat','cook','inventory','light','captainPatrol'].includes(j.kind)?root.DeckRoster?.factor(c,j.kind==='treat'?2:5)||1:1;
    const room=j.kind==='treat'?'infirmary':j.kind==='cook'?'galley':null;
    j.elapsed+=dt*skill*(room&&sim.roomWork?sim.roomWork(room):1);
    if(!j.started){
     j.started=true;
     if(j.kind==='rest'&&Rest.target(j))socialSay(id,Rest.line(id,j,1));
     else if(j.kind==='pet'&&id===14)socialSay(id,j.cat+'，来，换只爪爪。');
     else if(j.kind==='pet'&&id===12&&j.cat==='陈皮')socialSay(id,'陈皮，怎么又跟来啦？');
     else speak(id,j.kind==='fishing'?'angling':j.kind,j.kind==='pet'||toolLabels[j.kind]?0:1,j.patient??null);
    }
   }
   if(j.kind==='rest'&&Rest.target(j)&&j.elapsed>=15&&!j.returnLine){j.returnLine=true;socialSay(id,Rest.line(id,j,2));}
   const action=j.kind==='drink'&&j.clink!=null&&j.elapsed<2.12?'干杯':j.kind==='rest'?(j.pose==='sleep'?'睡觉':'休息'):j.relief?j.shift+'接岗':j.name||toolLabels[j.kind]||labels[j.kind];
   const reason=n.sick?'生病 → 等待船医':j.kind==='rest'?j.name+' · '+(Rest.sample(j)?.phase||action):j.slot?'今日分工 · '+action:j.meal?'就地用餐 · '+action:action;
   Object.assign(t,{kind:j.kind,action:ready?action:'前往'+action,reason,working:ready,progress:Math.min(1,j.elapsed/(durations[j.kind]||12)),targetId:j.lamp??j.spot??j.patient??j.slot??j.kind,deck:j.deck,x:j.x,z:j.z});
   if(!ready)continue;
   if(j.kind==='pet'){if(j.elapsed>=7){socialSay(id,j.cat+'，'+(['下一更再来找我呀。','跟谁学的，爪子这么黑？','你等我洗完手再来。','爪子挺好，放我走吧。','明天还在这儿等我啊。','还想听？等我忙完。','好啦，你来当船长。','不许跟我去掌舵。','木屑都蹭我身上了。','这根线就送你了。','这回算你赢了。','想上去呀？自己爬。','爪子松开，那是我的钥匙。','好，今天也点过你名了。','去吧，别欺负鸟。','下回别偷偷绕到背后。'][id]));
event(c.name+'陪'+j.cat+'蹭手、拍爪');cancel(id)}}
   else if(j.kind==='captainPatrol'&&j.elapsed>=7){cancel(id);captainIdle=8;}
   else if(j.kind==='swing'&&j.elapsed>=30){c.x=429;c.z=2;cancel(id);}
   else if(j.kind==='light'&&j.elapsed>=2){state.lamps[j.lamp].lit=true;event(c.name+'点亮船灯');cancel(id)}
   else if(j.slot&&j.elapsed>=durations[j.kind]){
    if(j.kind!=='cook'||life.cargo.finishMeal(c)){
     if(j.kind==='deck'||j.kind==='clothes')s.clean=Math.min(100,s.clean+3);
     record(c,j);
     if(j.kind==='inventory')day.stock={...s.stock};
    }
    cancel(id);
   }else if(j.idleAtAnchor&&j.elapsed>=durations[j.kind]){
    if(j.kind==='fishing')life.crewCatch(j);else s.clean=Math.min(100,s.clean+3);
    cancel(id);
   }else if(j.kind==='eat'&&j.elapsed>=durations.eat){if(serve(c,j.meal))cancel(id)}
   else if(j.kind==='drink'&&j.elapsed>=durations.drink)cancel(id);
   else if(j.kind==='rest'&&j.elapsed>=durations.rest&&(!j.offWatch||!sleeping(c,hour))){n.fatigue=Math.max(0,n.fatigue-70*(j.pose==='sleep'?sleepRate(id):1));event(c.name+'休息结束');cancel(id)}
   else if(j.kind==='treat'){
    if(j.elapsed>=10){
     if(life.change('rum',-state.treatmentCost,'疾病治疗')){needs[j.patient].sick=false;needs[j.patient].immune=12;event(sim.crew[j.patient].name+'治疗完成，消耗酒 '+state.treatmentCost);cancel(j.patient);cancel(id)}
     else{t.reason='治疗用酒不足';t.working=false}
    }
   }
  }

 }
 function setLighting(mode){
  if(!['auto','on','off'].includes(mode)||flood.sinking)return false;
  state.lighting=mode;
  if(mode!=='auto')onCommand(mode==='on'?'lightsOn':'lightsOff');
  const lit=mode==='on'||mode==='auto'&&life.daylight<.2;
  for(const [id,j] of jobs)if(j.kind==='light')cancel(id);
  // Explicit captain orders also work during combat, when daily jobs are suspended.
  state.lamps.forEach(l=>l.lit=lit);
  event('船长灯光命令：'+({auto:'自动',on:'开灯',off:'关灯'})[mode]);return true;
 }
 function requestPet(id,cat,meeting,releasePet){
  const c=sim.crew[id];
  if(!c||!cat)return false;
  const standing=tasks[id]?.kind==='manual'&&c.autonomousOrder==null&&!c.moving&&!c.path?.length;
  if(!available(c,standing)||c.dead||c.shipReserve||c.climbing||combat()||motion.state.docked||
     needs[id].sick||needs[id].fatigue>=75||sleeping(c,life.hour)||jobs.has(id)||
     cat.nap||cat.fleeing||cat.partner!=null||
     ['gathering','open'].includes(state.meeting.phase))return false;
  const meal=mealDue(c);
  if(meal&&canServe(meal))return false;
  const target=meeting||{deck:c.deck,x:c.x,z:c.z};
  const j=assign(c,'pet',target,{name:'陪'+cat.name+'玩耍',cat:cat.name,companion:cat,travel:0});
  if(!j)return false;
  if(releasePet)petEnd.set(j,releasePet);
  Object.assign(tasks[id],{kind:'pet',action:meeting?'去找'+cat.name:'等'+cat.name+'靠近',reason:j.name,
   working:false,progress:0,deck:j.deck,x:j.landing.x,z:j.landing.z});
  return true;
 }
 function captainAction(action){if(combat()||captainBusy())return false;const c=sim.crew[6];captainSerial=c.inputSerial||0;captainIdle=0;return !!(action==='sleep'?assign(c,'rest',captainBed,{spot:'captain'}):action==='watch'?assign(c,'captainWatch',{deck:0,x:455,z:-23}):null);}
 return {advanceDescents,state,jobs,social,update,restoreClock,cancel,decide,resolveEvent,beginMeeting,infect,spots,labels,setLighting,requestPet,captainAction};
}
const api={create,decisionSeconds,spots,labels,captainBed,aerial,durations};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckRoutine=api;
})(typeof window==='undefined'?globalThis:window);
