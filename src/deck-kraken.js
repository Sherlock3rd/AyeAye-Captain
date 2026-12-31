/* The scripted sinking and the playable encounter share attack and fracture
 * timing. All transitions use game time so pausing and frame rate agree. */
(function(root){
'use strict';
const Guns=root.DeckGuns||(typeof require==='function'&&require('./deck-guns.js'));
const T=root.DeckTactics||(typeof require==='function'&&require('./deck-tactics.js'));
const {min,max,abs,round}=Math;
const limit=60,interval=5,telegraph=4,reloadTime=2.2,warning=4,rising=1.6,lift=2.35,tear=3.25,retreat=2.4;
const clamp=v=>min(1,max(0,v));
const alive=a=>a.hp>0;
function create({motion,modules,random=Math.random,muzzle,canUse=()=>true,onStrike=()=>{},onFire=()=>{},
 onHit=()=>{},onPhase=()=>{},onEnd=()=>{},onSound=()=>{}}){
 const s=motion.state;
 const state={phase:'idle',active:false,scripted:false,arms:[],shots:[],strikes:[],hits:[],messages:[],attackers:[],intercepts:[]};
 let serial=0;
 const choose=n=>min(n-1,Math.floor(random()*n));
 const active=()=>state.active;
 function phase(key){
  state.phase=key;state.time=0;
  state.history.push({key,at:state.elapsed});
  onPhase(key,state);
  if(key==='rise')onSound('surge');
  if(key==='tear')onSound('tear');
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
   phase:'idle',time:0,history:[],shots:[],hits:[],strikes:[],intercepts:[],reloadTime,cooldown:0,lastFire:null,selected:null,pending:null,
   overwhelmed:false,attackers:[],warnedAt:0,flooding:0,
   next:interval,attacker:null,damage:null,hitCount:0,result:null});
  phase('warning');return true;
 }
 function stop(outcome){
  const script=state.scripted;
  state.result=outcome;state.shots.length=0;clearOrders();
  state.active=false;phase('idle');onEnd(outcome,script);
 }
 function clearOrders(){
  state.attacker=state.selected=state.pending=null;
  state.attackers=[];state.cooldown=0;
  for(const arm of state.arms){arm.swing=null;arm.queued=0;}
 }
 function threaten(){
  // Announce the entire wave once. Never replace a telegraphed arm which
  // the player disabled, even if the last cannonball lands on the deadline.
  const candidates=state.arms.filter(alive);
  state.warnedAt=state.next;
  const attacks=candidates.length===1&&state.next%(2*interval)===0?['pierce']:['deck','pierce'];
  for(const kind of attacks){
   if(!candidates.length)break;
   const recent=state.strikes.filter(e=>e.at===state.next-interval);
   const opposite=candidates.filter(a=>a.side!==state.arms[state.attackers[0]]?.side);
   const pool=opposite.length?opposite:candidates;
   const fresh=pool.filter(a=>!recent.some(e=>e.arm===a.id));
   const pick=fresh.length?fresh:pool,a=pick[choose(pick.length)];
   candidates.splice(candidates.indexOf(a),1);
   const offset=310+a.x*(.63+.18*random()),band=kind==='deck'?0:2;
   const panels=modules.filter(p=>p.side===a.side&&p.band===band);
   const part=panels.reduce((m,p)=>abs(p.x-offset)<abs(m.x-offset)?p:m);
   a.swing={at:state.next,target:part.id,kind,x:part.x-310,
    y:kind==='deck'?(part.x===148?28:0):part.y,
    z:kind==='deck'?a.side*min(32,abs(part.z)-14):part.z};
   state.attackers.push(a.id);
  }
  state.attacker=state.attackers[0]??null;
 }
 function strike(){
  for(const id of state.attackers){
   const arm=state.arms[id],swing=arm.swing;
   if(!alive(arm)||!swing)continue;
   const p=modules.find(m=>m.id===swing.target);
   const event={arm:id,module:p.id,kind:swing.kind,side:p.side,x:310+swing.x,y:swing.y,z:swing.z,
    at:state.next,band:p.band,section:p.section};
   state.strikes.push(event);state.damage=event;onStrike(p,event);onSound(event.kind);
  }
  state.next+=interval;state.attacker=null;state.attackers=[];
 }
 function guns(a){
  return Guns.ship.filter(g=>g.side===a.side&&canUse(g))
   .sort((g,h)=>abs(g.x-310-a.x)-abs(h.x-310-a.x));
 }
 function load(a){
  if(!a||!alive(a))return 0;
  return guns(a).length;
 }
 function shoot(a){
  if(state.cooldown>1e-8||a.hp<=a.queued)return false;
  const gun=guns(a)[0];
  if(!gun)return false;
  const from=muzzle(gun),start=T.offset(s,from.x-310,from.z);
  const duration=max(.28,min(.58,Math.hypot(310+a.x-from.x,a.z-from.z)/510));
  const end=T.offset(s,a.x+T.knot*s.speed*duration,a.z);
  const shot={id:++serial,age:0,arm:a.id,ammo:'solid',gun:gun.key,start,y0:from.y,end,y:18,duration,lift:13};
  state.shots.push(shot);state.cooldown=reloadTime;
  state.lastFire={gun:gun.key,arm:a.id,at:state.clock};
  a.queued++;state.pending=null;onFire(gun,shot);return true;
 }
 function rifleTarget(){
  if(state.scripted||state.phase!=='fight')return null;
  const a=[state.arms[state.selected],state.arms[state.attacker],...state.arms].find(arm=>arm?.hp>0);
  return a?{x:a.x,z:a.z,y:18}:null;
 }
 function target(id){
  const arm=state.arms[id];
  if(state.phase!=='fight'||!arm||arm.hp<=arm.queued)return false;
  state.selected=arm.id;
  // One command concentrates the battery until the target falls or the
  // captain redirects it. Switching cannot bypass the shared reload.
  if(!shoot(arm))state.pending=arm.id;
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
    if(state.attackers.includes(arm.id)){
     state.intercepts.push({arm:arm.id,kind:arm.swing.kind,at:state.clock});
     state.attackers=state.attackers.filter(id=>id!==arm.id);
     state.attacker=state.attackers[0]??null;
    }
    arm.sunkElapsed=state.elapsed;arm.lastSwing=arm.swing;arm.swing=null;
   }
   state.hits.push({arm:arm.id,gun:q.gun,at:state.clock,point:q.end});
   state.hitCount++;onHit(arm,q);state.shots.splice(i,1);
  }
 }
 function overwhelm(){
  if(state.scripted||!['warning','rise','fight'].includes(state.phase))return false;
  state.overwhelmed=true;clearOrders();state.shots.length=0;phase('lift');return true;
 }
 function tick(dt){
  const crossed=mark=>state.time<mark&&state.time+dt>=mark;
  if(state.phase==='lift'&&crossed(.23))onSound('strain');
  if(state.phase==='tear'&&crossed(1.46))onSound('plunge');
  for(const a of state.arms)if(a.sunkAt!==null&&!a.submerged&&state.elapsed+dt>=a.sunkElapsed+.62){
   a.submerged=true;onSound('dive');
  }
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
    if(!state.alive){clearOrders();phase('retreat');break;}
    if(state.remaining<1e-8){
     state.remaining=0;state.clock=limit;clearOrders();
     state.shots.length=0;phase('lift');break;
    }
    state.cooldown=max(0,state.cooldown-dt);
    for(const a of state.arms)if(a.swing&&state.clock>=a.swing.at+1-1e-8)a.swing=null;
    if(state.next<limit&&state.clock+1e-8>=state.next-telegraph&&state.warnedAt!==state.next)threaten();
    if(state.clock+1e-8>=state.next)strike();
    const selected=state.arms[state.selected];
    if(selected&&selected.hp>selected.queued){
     if(!shoot(selected))state.pending=selected.id;
    }else state.pending=null;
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
 function natural(available,passage){
  const leg=passage?.state.leg;
  if(!available||!leg||leg.danger<=4||!leg.kraken||leg.krakenSeen||active()||
     s.docked||s.fteActive||s.anchored||s.speed<1||s.shipId==='cutter2')return false;
  const t=passage.progress(),world=root.DeckWorld;
  if(t<.37||t>.79||world.inHarbor(s)||world.islands.some(i=>world.dist(s,i)<i.r+650))return false;
  if(!start())return false;
  leg.krakenSeen=true;return true;
 }
 function progress(){return clamp(state.time/(({warning,rise:rising,lift,tear,retreat,fight:limit})[state.phase]||1));}
 return {state,start,target,rifleTarget,load,update,natural,progress,active,stop,overwhelm};
}
const api={create,limit,interval,telegraph,reloadTime,warning,rising,lift,tear,retreat};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckKraken=api;
})(typeof window==='undefined'?globalThis:window);
