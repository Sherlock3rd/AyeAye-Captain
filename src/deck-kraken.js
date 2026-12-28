/* The scripted sinking and the playable encounter share attack and fracture
 * timing. All transitions use game time so pausing and frame rate agree. */
(function(root){
'use strict';
const Guns=root.DeckGuns||(typeof require==='function'&&require('./deck-guns.js'));
const T=root.DeckTactics||(typeof require==='function'&&require('./deck-tactics.js'));
const {min,max,abs,round}=Math;
const limit=60,interval=5,warning=4,rising=1.6,lift=2.35,tear=3.25,retreat=2.4;
const clamp=v=>min(1,max(0,v));
const alive=a=>a.hp>0;
function create({motion,modules,random=Math.random,muzzle,canUse=()=>true,onStrike=()=>{},onFire=()=>{},
 onHit=()=>{},onPhase=()=>{},onEnd=()=>{}}){
 const s=motion.state;
 const state={phase:'idle',active:false,scripted:false,arms:[],shots:[],strikes:[],hits:[],messages:[]};
 let serial=0,spent=false;
 const choose=n=>min(n-1,Math.floor(random()*n));
 const active=()=>state.active;
 function phase(key){
  state.phase=key;state.time=0;
  state.history.push({key,at:state.elapsed});
  onPhase(key,state);
 }
 function start({count,scripted=false,enemy=null,practice=false}={}){
  if(active()||scripted&&!enemy)return false;
  const total=Number.isInteger(count)?max(4,min(8,count)):4+choose(5);
  const arms=[];
  for(const side of [-1,1]){
   const n=side===1?Math.floor(total/2):Math.ceil(total/2);
   for(let j=0;j<n;j++){
    const column=j/(n-1)-.5,id=arms.length;
    arms.push({id,side,x:column*(scripted?310:464),z:side*((scripted?165:211)+24*Math.cos(column*Math.PI)),
     hp:2,queued:0,lastHit:-10,sunkAt:null,wave:j*.94+(side===1?2.1:0),swing:null});
   }
  }
  Object.assign(state,{active:true,scripted,practice,enemy,total,alive:total,arms,elapsed:0,clock:0,remaining:limit,
   phase:'idle',time:0,history:[],shots:[],hits:[],strikes:[],reload:{},selected:null,pending:null,
   next:interval,attacker:null,damage:null,hitCount:0,result:null});
  phase('warning');return true;
 }
 function stop(outcome){
  const script=state.scripted;
  state.result=outcome;state.shots.length=0;state.pending=null;
  state.active=false;phase('idle');onEnd(outcome,script);
 }
 function threaten(){
  const living=state.arms.filter(alive);
  if(!living.length)return;
  const previous=state.strikes.at(-1)?.arm;
  const choices=living.length>1?living.filter(a=>a.id!==previous):living;
  const a=choices[choose(choices.length)];
  const offset=310+a.x*(.63+.18*random()),band=choose(3)===0?1:0;
  const hull=modules.filter(p=>p.side===a.side&&p.band===band);
  const target=hull.reduce((m,p)=>abs(p.x-offset)<abs(m.x-offset)?p:m);
  state.attacker=a.id;
  a.swing={at:state.next,target:target.id,x:target.x-310,y:target.y,z:target.z};
 }
 function strike(){
  if(state.attacker==null||!alive(state.arms[state.attacker]))threaten();
  const arm=state.arms[state.attacker],swing=arm.swing;
  const p=modules.find(m=>m.id===swing.target);
  const event={arm:arm.id,module:p.id,side:p.side,x:p.x,y:p.y,z:p.z,at:state.next,band:p.band,section:p.section};
  state.strikes.push(event);state.damage=event;
  onStrike(p,event);state.next+=interval;state.attacker=null;
 }
 function guns(a){
  return Guns.ship.filter(g=>g.side===a.side&&canUse(g))
   .sort((g,h)=>abs(g.x-310-a.x)-abs(h.x-310-a.x));
 }
 function load(a){
  if(!a||!alive(a))return 0;
  const keys=guns(a);
  return keys.filter(g=>(state.reload[g.key]||0)<=state.clock+1e-8).length;
 }
 function shoot(a){
  const gun=guns(a).find(g=>(state.reload[g.key]||0)<=state.clock+1e-8);
  if(!gun)return false;
  const from=muzzle(gun),start=T.offset(s,from.x-310,from.z);
  const duration=max(.28,min(.58,Math.hypot(310+a.x-from.x,a.z-from.z)/510));
  const end=T.offset(s,a.x+T.knot*s.speed*duration,a.z);
  const shot={id:++serial,age:0,arm:a.id,ammo:'solid',gun:gun.key,start,y0:from.y,end,y:18,duration,lift:13};
  state.shots.push(shot);state.reload[gun.key]=state.clock+2.2;
  a.queued++;state.pending=null;onFire(gun,shot);return true;
 }
 function target(id){
  const arm=state.arms[id];
  if(state.phase!=='fight'||!arm||arm.hp<=arm.queued)return false;
  state.selected=arm.id;
  if(!shoot(arm))state.pending=arm.id; // retain one request, never auto-fire subsequent rounds
  return true;
 }
 function impacts(dt){
  for(let i=state.shots.length-1;i>=0;i--){
   const q=state.shots[i];q.age+=dt;
   if(q.age+1e-8<q.duration)continue;
   const arm=state.arms[q.arm];
   arm.queued--;arm.hp--;arm.lastHit=state.clock;
   if(!arm.hp){
    state.alive--;arm.sunkAt=state.clock;
    if(state.selected===arm.id)state.selected=null;
    if(state.attacker===arm.id)state.attacker=null;
   }
   state.hits.push({arm:arm.id,gun:q.gun,at:state.clock,point:q.end});
   state.hitCount++;onHit(arm,q);state.shots.splice(i,1);
  }
 }
 function tick(dt){
  state.time+=dt;state.elapsed+=dt;
  switch(state.phase){
   case 'warning':
    if(state.time+1e-8>=warning)phase('rise');
    break;
   case 'rise':
    if(state.time+1e-8>=rising)phase(state.scripted?'lift':'fight');
    break;
   case 'fight':{
    state.clock=min(limit,state.time);state.remaining=limit-state.clock;
    impacts(dt);
    if(!state.alive){state.attacker=null;state.pending=null;phase('retreat');break;}
    if(state.remaining<1e-8){
     state.remaining=0;state.clock=limit;state.attacker=null;state.pending=null;
     state.shots.length=0;phase('lift');break;
    }
    if(state.pending!=null){
     const a=state.arms[state.pending];
     if(a.hp>a.queued)shoot(a);else state.pending=null;
    }
    if(state.next<limit&&state.clock>=state.next-1.32&&state.attacker==null)threaten();
    if(state.clock+1e-8>=state.next)strike();
    break;
   }
   case 'lift':if(state.time+1e-8>=lift)phase('tear');break;
   case 'tear':
    if(state.time+1e-8>=tear){
     if(state.scripted)stop('pursuer');
     else{state.result='lost';phase('lost');onEnd('lost',false);}
    }
    break;
   case 'retreat':if(state.time+1e-8>=retreat)stop('escaped');break;
  }
 }
 function update(dt){
  if(!active()||!(dt>0)||!Number.isFinite(dt))return;
  while(dt>1e-8&&active()&&state.phase!=='lost'){
   const boundary=({warning,rise:rising,lift,tear,retreat,fight:limit})[state.phase];
   const step=min(dt,1/60,max(0,boundary-state.time));
   tick(step);dt-=step;
  }
 }
 function natural(available){
  // Once per passage, clear of the harbor, its departure pilot and the
  // opening fishing errand. An occupied encounter is never interrupted.
  if(s.docked){spent=false;return false;}
  if(!available||spent||active()||s.fteActive||s.anchored||s.speed<1||s.shipId==='cutter2')return false;
  const world=root.DeckWorld,here=world.project(s);
  if(here.x<4750||here.x>5620||world.inHarbor(s)||abs(here.y)>1510)return false;
  if(world.islands.some(island=>world.dist(s,island)<island.r+500))return false;
  spent=start();return spent;
 }
 function progress(){return clamp(state.time/(({warning,rise:rising,lift,tear,retreat,fight:limit})[state.phase]||1));}
 return {state,start,target,load,update,natural,progress,active,stop};
}
const api={create,limit,interval,warning,rising,lift,tear,retreat};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckKraken=api;
})(typeof window==='undefined'?globalThis:window);
