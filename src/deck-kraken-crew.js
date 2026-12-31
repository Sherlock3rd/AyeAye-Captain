/* Shipboard reactions are observers of fire control. Only unoccupied hands
   accept gun stations, and neither a cry nor a pose can fire a cannon. */
(function(root){
'use strict';
const Guns=root.DeckGuns||(typeof require==='function'&&require('./deck-guns.js'));
const side=a=>a.side<0?'左舷':'右舷';
const number=a=>(a.id+1)+'号';
const clamp=x=>Math.max(0,Math.min(1,x));
const priority=new Set(['injured','descend','rescue','pump','fire','patch','refit','retreat','trim','anchor','sail','load','battle','smallarms','standDown','boarding']);
const openPhases=new Set(['warning','rise','fight']);
const special=new Set(['strike','breach','intercept','lift','tear','retreat']);
function pursuit(boat,time){
 const t=Math.min(time,root.DeckKraken.warning+root.DeckKraken.rising);
 for(const [id,m] of boat.people.entries()){
  if(!m.root.visible)continue;
  const side=id<4?-1:1,beat=Math.sin(t*13+id*1.71),alarm=clamp((t-id*.08)*3);
  const rush=id%3!==0&&t<4.45+id*.1;
  const step=rush?beat*.84*alarm:0;
  const x=-100+(id%4)*62+Math.sin(t*2.35+id)*19*alarm;
  m.root.position.set(x,boat.floor(x)+Math.abs(step),side*(22-6*alarm));
  m.root.rotation.y=rush?Math.atan2(Math.cos(t*2.35+id)*5,side):side<0?Math.PI:0;
  m.root.rotation.z=(rush?.08:.14)*beat*alarm;
  root.DeckPoses.bend(m,(rush?.32:.72+.08*beat)*alarm,1-(rush?.07:.32)*alarm);
  const p=m.parts;
  p.legL.rotation.x=step;p.legR.rotation.x=-step;
  p.armL.rotation.x=(-2.45+.53*beat)*alarm;p.armR.rotation.x=(-2.26-.39*beat)*alarm;
  p.armL.rotation.z=.33*alarm;p.armR.rotation.z=-.33*alarm;
  m.root.userData.krakenReaction=rush?'rush':'brace';
 }
}
function pursuitLine(phase,time){
 if(phase==='warning')return time<2
  ?[5,'黑帆新兵','师父，好大一条鱼！']
  :[4,'黑帆老炮手','正好，晚上吃它。'];
 if(phase==='rise')return [7,'黑帆炮手','师父，咱晚上吃点别的吧！'];
 if(phase==='lift')return [6,'黑帆水手','救命！我抓不住了！'];
 return null;
}
function create({kraken,krakenView,sim,sailors,tasks,camera,world}){
 const k=kraken.state,jobs=new Map();
 const state={current:null,calls:[],gunners:[],reactions:[]};
 let session=null,phase='',strikes=0,blocked=0,selection=null,fire=null,warning='',next=0,decide=0;
 let bubble,line,storyLayer;
 const present=c=>c&&!c.recital&&!c.ashore&&!c.portAway&&!c.shipReserve&&!c.dead&&!tasks[c.id]?.injured&&!tasks[c.id]?.transport;
 const free=c=>present(c)&&c.id!==6&&c.id!==7&&!c.captainOrder&&!c.aerialReturn&&!c.lookoutDuty&&!priority.has(tasks[c.id]?.kind);
 const threats=()=>k.attackers.map(id=>k.arms[id]).filter(a=>a?.hp>0&&a.swing);
 const reloading=gun=>k.cooldown>0&&k.lastFire?.gun===gun.key;
 function release(id){
  const job=jobs.get(id),c=sim.crew[id];
  if(c.path===job.path&&free(c)&&c.autonomousOrder)sim.release(id);
  if(tasks[id].kind==='krakenGun')Object.assign(tasks[id],{kind:'patrol',action:'自主巡视',working:false,progress:0,targetId:null,reason:'回到原岗位'});
  jobs.delete(id);
 }
 function clear(){
  for(const id of jobs.keys())release(id);
  state.gunners=[];state.reactions=[];state.current=null;session=null;
  if(bubble)bubble.hidden=line.hidden=true;
  if(storyLayer)storyLayer.hidden=true;
 }
 function staff(){
  for(const [id,j] of jobs){
   const c=sim.crew[id];
   if(!free(c)||c.path!==j.path||!openPhases.has(k.phase))release(id);
  }
  if(!openPhases.has(k.phase)||k.elapsed<decide)return;
  decide=k.elapsed+.35;
  const pool=sim.crew.filter(c=>free(c)&&!c.ordered&&!jobs.has(c.id));
  // Cover the weather deck on both sides first. Leave a pair of hands
  // free below, even when the brig has sailed with a reduced complement.
  const staffed=new Set([...jobs.values()].map(j=>j.gun.key));
  for(const gun of Guns.ship){
   if(pool.length<=2)break;
   if(staffed.has(gun.key))continue;
   const cost=c=>Math.hypot(c.x-gun.x,c.z-gun.z)+(c.deck!==gun.deck?115:0)+
    (c.role==='guard'?-65:c.role==='loader'?-30:['medic','carpenter','engineer'].includes(c.role)?130:0);
   pool.sort((a,b)=>cost(a)-cost(b));
   const c=pool.shift(),post=Guns.playerPost(gun);
   const p=sim.order(c.id,post.deck,post.x,post.z,{autonomous:true,berth:true});
   if(!p||Math.hypot(p.x-post.x,p.z-post.z)>3.1){sim.release(c.id);continue}
   jobs.set(c.id,{gun,path:c.path});
  }
 }
 function crewState(){
  state.gunners=[];
  for(const [id,j] of jobs){
   const c=sim.crew[id],g=j.gun;
   if(c.path!==j.path||!free(c))continue;
   const post=Guns.playerPost(g);
   const ready=!c.moving&&!c.climbing&&c.deck===g.deck&&Math.hypot(c.x-post.x,c.z-post.z)<3.1;
   const loading=reloading(g);
   state.gunners.push({id,gun:g.key,ready,loading});
   Object.assign(tasks[id],{kind:'krakenGun',action:ready?(loading?'装填火炮':'炮位待命'):'奔向炮位',
    reason:side(g)+'炮组 · 克拉肯来袭',working:ready,progress:ready?(loading?clamp(1-k.cooldown/k.reloadTime):1):0,
    targetId:g.key,deck:g.deck,x:post.x,z:post.z,gunX:g.x,side:g.side,loading});
  }
 }
 function call(kind,text,duration,roles,arm=null){
  const people=sim.crew.filter(c=>present(c)&&c.deck<=0&&!c.aerialReturn&&!c.climbing);
  const rank=c=>{
   const i=roles.indexOf(c.role);
   return (i<0?roles.length:i)*5+(c.id===state.current?.id?2:0)+(arm&&c.z*arm.side<0?1:0);
  };
  const c=people.sort((a,b)=>rank(a)-rank(b))[0];
  if(!c)return;
  // Keep direction, arm number and timing for every tactical cue.
  const personal={
   warning:{0:'灯影全往中间打转！抓牢！',7:'舵在自己转！抓紧，船长！',11:'上面看得清，咱们在转圈！'},
   rise:{5:'那第八声……是触手！',9:'这根会动！是触手！',11:'触手！它比我这根桅杆还高！'},
   lift:{6:'离水了！都抓紧身边的人！',7:'舵空了！抱住桅杆，快！'},
   tear:{6:'龙骨断了！弃船，我最后走！',13:'船裂了！两人一组跳！'},
   stations:{6:'肯特，然宝！两舷都给我架炮！',13:'两舷就位！谁落下了，喊我！'},
   retreat:{6:'它松手了！让我听见你们的声音！',13:'松开了！从船头开始报数！'}
  };
  text=personal[kind]?.[c.id]||text;
  const msg={id:c.id,name:c.name,kind,text,arm:arm?.id,at:k.elapsed,until:k.elapsed+duration};
  state.current=msg;state.calls.push(msg);next=k.elapsed+Math.min(duration,1.65);
 }
 function respond(){
  const changed=k.phase!==phase;
  phase=k.phase;
  if(state.current?.until<=k.elapsed)state.current=null;
  if(changed){
   if(phase==='warning')return call('warning','水往中间打转！抓住绳子！',2.15,['navigator','lookout','helmsman']);
   if(phase==='rise')return call('rise','礁石抬起来了……触手！',1.85,['lookout','sailor','rigger']);
   if(phase==='lift')return call('lift','船底都露了！快抱紧桅杆！',2.2,['helmsman','captain']);
   if(phase==='tear')return call('tear','龙骨裂开了！跳，快！',1.5,['captain','boatswain']);
   if(phase==='retreat')return call('retreat','松开了！看看身边少没少人！',2.4,['boatswain','captain']);
  }
  if(phase==='warning'&&k.time>=2.15&&!state.current)return call('stations','两舷架炮！别让它缠上！',1.85,['captain','boatswain']);
  if(phase!=='fight')return;
  const strikesNow=k.strikes.length,blocksNow=k.intercepts?.length||0;
  const wave=k.strikes.slice(strikes),hit=wave.find(e=>e.kind==='pierce')||wave[0];
  const cutoff=blocksNow>blocked?k.intercepts.at(-1):null;
  strikes=strikesNow;blocked=blocksNow;
  if(hit){
   const pierce=hit.kind==='pierce';
   const deck=wave.find(e=>e.kind==='deck');
   const text=pierce&&deck?side(deck)+'挨了一记，'+side(hit)+'进水了！':side(hit)+(pierce?'扎穿了！拿板来堵！':'砸到甲板了！伏低！');
   return call(pierce?'breach':'strike',text,1.98,
    pierce?['carpenter','engineer','boatswain']:['sailor','guard','rigger'],k.arms[hit.arm]);
  }
  if(cutoff)return call('intercept',number(k.arms[cutoff.arm])+'松了！这炮算谁的？',1.7,['guard','loader','boatswain'],k.arms[cutoff.arm]);
  if(state.current&&special.has(state.current.kind)&&k.elapsed<next)return;
  const selected=k.arms[k.selected],incoming=threats();
  if(selected?.hp&&selection!==selected.id){
   selection=selected.id;
   return call('aim','我盯上了，'+side(selected)+number(selected)+'！',1.6,['guard','loader','boatswain'],selected);
  }
  if(!selected?.hp)selection=null;
  const threat=incoming.find(a=>a.swing.kind==='pierce')||incoming[0];
  if(threat){
   const key=threat.id+'/'+threat.swing.at;
   if(warning!==key&&k.elapsed>=next){
    warning=key;
    return call('danger',side(threat)+number(threat)+(threat.swing.kind==='pierce'?'往船底钻了！':'扬起来了！当心砸！'),1.8,['lookout','rigger','sailor','navigator'],threat);
   }
  }
  if(k.elapsed<next)return;
  const shot=k.lastFire;
  if(shot&&shot!==fire&&k.clock-shot.at<1){
   fire=shot;return call('fire',side(k.arms[shot.arm])+'开炮了！下一发递来！',1.7,['loader','guard'],k.arms[shot.arm]);
  }
  if(!state.current&&(!state.calls.length||k.elapsed-state.calls.at(-1).at>3.6)){
   if(k.remaining<10)return call('panic','船在裂！再快一点！',2,['helmsman','sailor']);
   if(!k.hitCount)return call('panic','越缠越紧了，开炮啊！',2,['sailor','guard']);
   return call('panic','别看那只眼，盯着炮口！',2,['boatswain','guard']);
  }
 }
 function update(dt){
  if(!k.active||k.scripted||k.phase==='lost'){if(session)clear();return}
  if(!(dt>0))return;
  if(session!==k.arms){
   clear();session=k.arms;state.calls=[];phase=warning='';strikes=blocked=next=decide=0;fire=selection=null;
   // A drill skips the harbor's normal undocking callback. Free only
   // its stationary boarding holds, never a captain's order or a repair.
   if(k.practice)for(const c of sim.crew)if(free(c)&&c.ordered&&!c.path.length&&c.autonomousOrder==null)sim.release(c.id);
  }
  staff();crewState();respond();
 }
 function pose(c,m){
  const t=k.elapsed,id=c.id,j=jobs.get(id),beat=Math.sin(t*13+id*1.76);
  const threat=threats().find(a=>c.z*a.side>=0);
  const incoming=threat?clamp(1-(threat.swing.at-k.clock)/1.32):0;
  const impact=k.strikes.slice(-2).find(e=>e.side*c.z>=0&&k.clock-e.at<.86)||k.strikes.at(-1);
  const shock=impact?clamp(1-(k.clock-impact.at)/.86)*clamp(1-Math.abs(impact.x-c.x)/315):0;
  const alarm=k.phase==='rise'?1:k.phase==='warning'?clamp(1-t/2.7):0;
  const duck=Math.max(incoming*.85,shock,alarm*(id%3===1?.85:.33));
  const arm=k.arms[k.selected]||threat,hand=m.parts;
  let reaction;
  if(k.phase==='retreat'){
   hand.armL.rotation.x=hand.armR.rotation.x=-2.32+.4*Math.sin(6*t+id);
   reaction='cheer';
  }else if(duck>.18){
   DeckPoses.bend(m,.22+.58*duck,1-.36*duck);
   hand.armL.rotation.x=-2.43+.24*beat;hand.armR.rotation.x=-2.31-.19*beat;
   hand.armL.rotation.z=.27;hand.armR.rotation.z=-.27;
   m.root.rotation.z=.08*beat*duck;
   reaction='brace';
  }else if(j&&!c.moving){
   const recoil=k.lastFire?.gun===j.gun.key?clamp(1-(k.clock-k.lastFire.at)/.45):0;
   const loading=reloading(j.gun);
   m.root.rotation.y=Math.atan2(arm?.side===j.gun.side?(310+arm.x-c.x)*.13:j.gun.x-c.x,j.gun.side*33);
   DeckPoses.bend(m,.16+(loading?.2+.1*Math.sin(t*7):0),1-.2*recoil);
   hand.armL.rotation.x=-1.45+(loading?.4*beat:0);hand.armR.rotation.x=-1.4-.4*recoil;
   reaction=recoil?'recoil':loading?'reload':'aim';
  }else{
   if(!c.moving&&arm)m.root.rotation.y=Math.atan2(310+arm.x-c.x,arm.z-c.z);
   DeckPoses.bend(m,.13+.04*beat);
   hand.armL.rotation.x=-1.65+.45*beat;hand.armR.rotation.x=-1.88-.32*beat;
   hand.armL.rotation.z=.28;hand.armR.rotation.z=-.28;
   reaction=c.moving?'rush':'panic';
  }
  m.braced=reaction!=='reload';
  if(c.moving){
   hand.legL.rotation.x=.72*Math.sin(12*t+id);
   hand.legR.rotation.x=-hand.legL.rotation.x;
  }
  if(m.keepsake)m.keepsake.visible=false;
  state.reactions.push({id,mode:reaction});
 }
 function draw(){
  if(k.active&&k.scripted)return drawPursuit();
  if(!k.active||k.scripted||k.phase==='lost'){if(session)clear();return}
  if(!session)return;
  crewState();state.reactions=[];
  if(world.root.visible)for(const c of sim.crew){
   const m=sailors[c.id];
   if(m?.root.visible&&tasks[c.id]?.rifleYaw==null&&free(c)&&!c.climbing&&(!c.ordered||jobs.get(c.id)?.path===c.path))pose(c,m);
  }
  drawBubble();
 }
 function drawPursuit(){
  if(session!==k.arms){clear();session=k.arms;state.calls=[];}
  const actors=k.enemy?.pursuitCrew,dialogue=pursuitLine(k.phase,k.time);
  if(!actors||!dialogue){
   state.current=null;state.reactions=[];
   if(storyLayer)storyLayer.hidden=true;
   return;
  }
  state.reactions=actors.flatMap((m,id)=>m.root.visible?[{id,mode:m.root.userData.krakenReaction}]:[]);
  const [id,name,text]=dialogue;
  if(state.current?.text!==text){
   state.current={id,name,text,kind:'pursuit',at:k.elapsed};
   state.calls.push(state.current);
  }
  drawBubble(actors[id]);
 }
 function drawBubble(actor){
  const msg=state.current;
  if(bubble)bubble.hidden=line.hidden=true;
  if(!msg||(!actor&&!present(sim.crew[msg.id])))return;
  const m=actor||sailors[msg.id];
  if(!m?.root.visible)return;
  const head=m.root.localToWorld(new root.THREE.Vector3(0,22,0));
  const model=krakenView?.model;
  if(model?.hull){
   model.base.worldToLocal(head);
   const part=model.hull.parts[+(head.x>0)];
   if(!part.visible)return;
   part.localToWorld(head);
  }
  head.project(camera);
  if(Math.max(Math.abs(head.x),Math.abs(head.y),Math.abs(head.z))>1)return;
  if(!bubble){
   bubble=document.createElement('div');bubble.id='kraken-call';bubble.setAttribute('role','status');
   bubble.innerHTML='<strong></strong><span></span>';
   line=document.createElement('div');line.id='kraken-call-tail';
  }
  if(actor&&!storyLayer){
   storyLayer=document.createElement('div');storyLayer.id='kraken-story-calls';
   document.body.append(storyLayer);
  }
  const layer=actor?storyLayer:document.getElementById('kraken-ui');
  if(storyLayer)storyLayer.hidden=!actor;
  if(bubble.parentElement!==layer)layer.append(line,bubble);
  if(bubble.dataset.call!==String(msg.at)||bubble.dataset.kind!==msg.kind){
   bubble.dataset.kind=msg.kind;bubble.dataset.call=String(msg.at);bubble.dataset.speaker=String(msg.id);
   bubble.firstElementChild.textContent=msg.name;bubble.lastElementChild.textContent=msg.text;
  }
  bubble.hidden=false;
  const w=innerWidth,h=innerHeight,x=(head.x+1)*w/2,y=(1-head.y)*h/2;
  const tiles=actor?[]:[...document.querySelectorAll('.kraken-bar,#kraken-status:not([hidden]),.kraken-aim:not([hidden])')].map(el=>{
   const r=el.getBoundingClientRect(),aim=el.classList.contains('kraken-aim');
   return {left:r.left-8,right:r.right+8,top:r.top-(aim?10:6),bottom:r.bottom+(aim?16:6)};
  });
  const bw=bubble.offsetWidth,bh=bubble.offsetHeight;
  // Route the callout around the projected strike, including the brief
  // impact after it leaves the warning queue. Flight and input stay intact.
  const hazards=[];
  if(!actor&&k.phase==='fight'){
   const avoid=(x,y,z,r)=>{
    const point=new root.THREE.Vector3(x,y,z).applyMatrix4(world.root.matrixWorld).project(camera);
    const u=(point.x+1)*w/2,v=(1-point.y)*h/2;
    hazards.push({left:u-r,right:u+r,top:v-r,bottom:v+r});
   };
   for(const a of k.arms)if(a.hp&&a.swing){
    const s=a.swing;avoid(310+s.x,s.y,s.z,35);
   }
   for(const x of [136,219,310,406,490])avoid(x,0,0,Math.min(62,Math.max(37,w*.09)));
  }
  const rect=place(x,y,bw,bh,w,h,tiles.concat(hazards))||place(x,y,bw,bh,w,h,tiles);
  if(!rect){bubble.hidden=true;return}
  bubble.style.transform='translate('+rect.left+'px,'+rect.top+'px)';
  const dx=Math.max(rect.left+10,Math.min(rect.left+bw-10,x))-x;
  const dy=Math.max(rect.top+4,Math.min(rect.top+bh-4,y))-y;
  line.hidden=false;
  line.style.width=Math.hypot(dx,dy)+'px';
  line.style.transform='translate('+x+'px,'+y+'px) rotate('+Math.atan2(dy,dx)+'rad)';
 }
 return {state,update,draw};
}
function place(x,y,bw,bh,w,h,tiles){
 for(const space of [22,47,78,110,150,190,230,270])for(const dy of [-bh-space,space])for(const dx of [0,-.42,.42,-.82,.82]){
  const left=Math.round(Math.max(7,Math.min(w-bw-7,x+dx*bw-bw/2))),top=Math.round(y+dy);
  if(top<7||top+bh>h-7)continue;
  if(!tiles.some(r=>left<r.right&&left+bw>r.left&&top<r.bottom&&top+bh>r.top))return {left,top};
 }
 return null;
}
const api={create,place,pursuit,pursuitLine};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckKrakenCrew=api;
})(typeof window==='undefined'?globalThis:window);
