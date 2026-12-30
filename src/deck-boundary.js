/* The pilot and the enemy helms share these water limits. Normals always
   point into navigable water. No heading or speed is written by a current. */
(function(root){
'use strict';
const W=root.DeckWorld||(typeof require==='function'&&require('./deck-world.js'));
const {min,max,hypot,atan2,sin,cos,PI,abs}=Math;
const rad=PI/180,clamp=x=>max(0,min(1,x));
const delta=(a,b)=>((a-b)%360+540)%360-180;
// Keep the original inner fairway and its departure threshold. The
// additional water is for manoeuvring once the branch has been chosen.
const inner=2580,lockDistance=inner*.83,radius=5600,buffer=1320;
const warnings={
 limit:'外缘无风带 · 请转回群岛',sea:'开放海域边缘 · 请转向内海',
 channel:'漩涡海流 · 不能横跨航道',current:'漩涡海流 · 请驶回航道中央'
};
function create({active,extent,currents,links}){
 const turns=new WeakMap(),slides=new WeakMap();
 // Only test nearby tracks. Where two departures share the same throat,
 // preserve the original surveyed width around the stops on either side.
 const tracks=links.filter(e=>e.track&&!e.sea).map(e=>{
  const ns=e.track.points.map(p=>p.north),es=e.track.points.map(p=>p.east);
  return {e,n0:min(...ns),n1:max(...ns),e0:min(...es),e1:max(...es)};
 });
 function sample(p,route=active()){
  const {x,y}=W.project(p);
  if(route?.sea)return {kind:'sea',...W.seaBoundary(route.sea,p)};
  let edge={kind:'limit',clearance:x-extent.left,...W.lane(1,0)};
  function consider(kind,d,n,e){
   if(d>=edge.clearance)return;
   const len=hypot(n,e);
   if(len>1e-7)edge={kind,clearance:d,north:n/len,east:e/len};
  }
  const ex=W.lane(-1,0),ey=W.lane(0,1);
  consider('limit',extent.right-x,ex.north,ex.east);
  consider('limit',y-extent.bottom,ey.north,ey.east);
  consider('limit',extent.top-y,-ey.north,-ey.east);
  if(!route?.track)return edge;
  const {t,gap}=route.track.nearest(p),q=route.track.at(t);
  const axis=gap<1e-7?route.track.at(t,1):q;
  const n=axis.north-p.north,e=axis.east-p.east;
  consider('channel',radius-gap,n,e);
  // A wider combat area must not admit a different anchorage or let
  // a manual helm sail down a neighbouring channel past the junction.
  const protectedWater=inner-gap;
  if(protectedWater<edge.clearance)for(const b of tracks){
   const reach=buffer+edge.clearance;
   if(b.e===route||p.north<b.n0-reach||p.north>b.n1+reach||
      p.east<b.e0-reach||p.east>b.e1+reach)continue;
   const other=b.e.track.nearest(p),clearance=max(protectedWater,other.gap-buffer);
   if(clearance>=edge.clearance)continue;
   const a=b.e.track.at(other.t),dn=p.north-a.north,de=p.east-a.east;
   // Follow the normal of the bank that actually set the distance.
   // At a hairpin the bearing back to our track can point INTO the
   // neighbouring channel, increasing penetration on each correction.
   if(clearance===protectedWater||other.gap<1e-7)consider('channel',clearance,n,e);
   else consider('channel',clearance,dn,de);
  }
  for(const c of currents){
   const dn=p.north-c.north,de=p.east-c.east,d=hypot(dn,de);
   consider('current',d-c.r-92,d>1e-7?dn:n,d>1e-7?de:e);
  }
  return edge;
 }
 // Turn before the actual bow runs out of room. Fast brigs and a
 // damaged rudder need more sea room than the captain's own helm.
 function steer(p,desired,wind,role){
  const route=active();
  if(!route||!Number.isFinite(desired))return;
  const weather=wind?.world??wind?.source??225;
  const own=role==='helm',patrol=role==='patrol';
  const rate=own?19:patrol?2.5:4.2*max(.45,(p.rudder??100)/100);
  const speed=max(0,p.speed||0)*5.4;
  // Keep enough look-ahead while a brig slows into a tack. Otherwise
  // the shorter probe can release the helm halfway through the turn.
  const inChannel=role==='enemy'&&!!route.track;
  const reach=min(own?420:1850,max(inChannel?1000:190,speed*(1.6+1/(rate*rad))));
  const reserve=own?145:inChannel?420:240,here=sample(p,route);
  if(here.clearance>reach+reserve+140){turns.delete(p);return;}
  const probe=h=>sample({north:p.north+reach*cos(h*rad),east:p.east+reach*sin(h*rad)},route);
  const forward=probe(p.heading),aim=probe(desired);
  const risk=forward.clearance<aim.clearance?forward:aim;
  const last=turns.get(p);
  if(risk.clearance>reserve+(last?130:0)&&here.clearance>reserve){
   turns.delete(p);return;
  }
  const wall=here.clearance<reserve?here:risk;
  const inward=atan2(wall.east,wall.north)/rad;
  if(abs(delta(desired,inward))<66&&aim.clearance>here.clearance+45&&
     (!inChannel||abs(delta(desired,weather))>=38)){
   turns.delete(p);
   // Keep steerage while a nearly stalled ship is still paying off.
   if(role==='enemy'&&here.clearance<430)return desired;
   return;
  }
  // At a cape or a fork the nearest bank can alternate each tick.
  // Keep paying off on the chosen tack while it still leads into water.
  if(last?.route===route&&
     (patrol||abs(delta(last.heading,weather))>38||abs(delta(last.heading,p.heading))>60)&&
     probe(last.heading).clearance>here.clearance+reach*.24)return last.heading;
  // Favour the shorter turn and stick with its side through a head sea.
  // The ordinary lookout still checks the selected course for rocks.
  let score=Infinity,heading=0;
  for(const off of [-65,-42,0,42,65]){
   const h=(inward+off+360)%360;
   // An inward bearing straight into wind can leave a brig stationary.
   if(inChannel&&abs(delta(h,weather))<38)continue;
   const drive=patrol?1:clamp((abs(delta(h,weather))-32)/32);
   // A long tack across the wind can lose all steerage at the cape.
   const turn=delta(h,p.heading);
   const stall=!patrol?clamp(1-abs(delta(p.heading+turn*.5,weather))/52):0;
   const gap=probe(h).clearance;
   const reverse=last&&turn*p.rate<0&&abs(turn)>80&&abs(p.rate)>.25;
   const cost=abs(turn)*.66+abs(delta(h,desired))*.36+stall*56+(reverse?105:0)+
    abs(off)*(here.clearance<reserve?.65:.23)+(1-drive)*115+
    (last?abs(delta(h,last.heading))*.65:0)+max(0,min(reserve,here.clearance)-gap)*2;
   if(cost<score){score=cost;heading=h;}
  }
  turns.set(p,{heading,route});return heading;
 }
 function constrain(p,dt=0,foe=false){
  const route=active();
  if(foe&&!route)return;
  let wall=sample(p,route);
  const warning=wall.clearance<=(wall.kind==='limit'?0:220)?warnings[wall.kind]:'';
  if(wall.clearance>330||p.anchored||!route)slides.delete(p);
  if(wall.clearance>330||foe&&wall.clearance< -120*dt)return '';
  const north=p.north,east=p.east;
  if(dt>0&&!p.anchored){
   const {north:n,east:e}=wall,h=(p.heading||0)*rad,speed=max(0,p.speed||0)*5.4;
   const into=max(0,-n*cos(h)-e*sin(h)),along=-e*cos(h)+n*sin(h);
   // A head-on manual course slides along the bank instead of losing
   // every metre at a clamp. Always leave the wheel free to turn back.
   const pressure=clamp(1-wall.clearance/(wall.kind==='current'?210:330));
   const push=wall.kind==='current'?65:12+into*speed*.8;
   let side=along<-.12?-1:1,oppose=0;
   // Carry the slide through a corner instead of reversing it each time
   // the nearest segment changes. A turn of the wheel releases it.
   if(route&&into>.62&&speed>0){
    const last=slides.get(p);
    if(last?.route===route&&abs(delta(p.heading,last.heading))<24)side=last.side;
    else{
     if(route.track){
      // Prefer the bank with room to slide and turn back in. Looking
      // only at the current tangent can feed the bow into an eddy.
      const look=max(420,speed*12);
      const peek=dir=>{
       const north=p.north-dir*e*look,east=p.east+dir*n*look;
       const slide=sample({north,east},route),exit=sample({north:north+n*look,east:east+e*look},route);
       return min(0,slide.clearance)+min(look*.7,exit.clearance);
      };
      if(peek(-side)>peek(side)+50)side=-side;
     }
     slides.set(p,{route,heading:p.heading,side});
    }
    oppose=max(0,-along*side);
   }else slides.delete(p);
   const slide=(into*.56+oppose)*speed*side;
   p.north+=dt*pressure*(n*push-e*slide);
   p.east+=dt*pressure*(e*push+n*slide);
   wall=sample(p,route);
  }
  // An incoming distant patrol can originate outside this leg. It must
  // approach under sail, never teleport across a battle to the boundary.
  for(let i=0;i<12&&wall.clearance< -1e-6;i++){
   if(foe&&wall.clearance< -120*dt)break;
   p.north-=wall.clearance*wall.north;
   p.east-=wall.clearance*wall.east;
   wall=sample(p,route);
  }
  if(!foe&&route?.track&&wall.clearance< -1e-6){
   // At an intersection of banks, projecting out of one can put the
   // ship back inside the other. Bisect towards the surveyed clear axis.
   const q=route.track.at(route.track.nearest(p).t);
   const dn=p.north-q.north,de=p.east-q.east;
   let lo=0,hi=1;
   for(let i=0;i<22;i++){
    const t=(lo+hi)/2;
    if(sample({north:q.north+dn*t,east:q.east+de*t},route).clearance>=0)lo=t;
    else hi=t;
   }
   p.north=q.north+dn*lo;p.east=q.east+de*lo;
  }
  if(!foe&&Number.isFinite(p.waveX)&&Number.isFinite(p.waveZ)){
   const dn=p.north-north,de=p.east-east,a=p.windTurn||0;
   p.waveX+=dn*cos(a)+de*sin(a);p.waveZ+=de*cos(a)-dn*sin(a);
  }
  return warning;
 }
 return {sample,steer,constrain};
}
const api={radius,lockDistance,create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckBoundary=api;
})(typeof window==='undefined'?globalThis:window);
