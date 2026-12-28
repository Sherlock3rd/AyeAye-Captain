/* Use the same five communicating compartments as the player's ship.
   The brig is shorter. Its openings are measured in its own frame, then
   rotated into the player's ocean grid before sampling a passing wave. */
(function(root){
'use strict';
const Flood=root.DeckFlood||(typeof require==='function'&&require('./deck-flood.js'));
const Waves=root.DeckWaves||(typeof require==='function'&&require('./deck-waves.js'));
const Pose=root.DeckVesselPose||(typeof require==='function'&&require('./deck-vessel-pose.js'));
const Waterline=root.DeckWaterline||(typeof require==='function'&&require('./deck-waterline.js'));
const T=root.DeckTactics||(typeof require==='function'&&require('./deck-tactics.js'));
const {min,max,cos,sin,round}=Math;
const columns=[-126,-65,0,65,126],heights=[-32,-46,Waves.waterlineFor('raider')-1];
const sectionAt=x=>max(0,min(4,round(x/65)+2));
function create(f,s){
 const flooding=Flood.create(x=>Waterline.raiderBeam(x-310));
 const {state,modules}=flooding;
 for(const p of modules){
  const x=columns[p.section],y=heights[p.band];
  p.x=x+310;p.y=y;p.z=p.side*(Waterline.raiderBeam(x)-23*(max(0,-y-45)/58)**2);
 }
 const fires=[],scars=[];
 Object.assign(f,{modules,flood:state,scars,fires,fire:0,breaches:0,seaPose:{shipId:'raider'},planks:10,patched:0,drained:0});
 const get=(side,band,section)=>modules.find(p=>p.side===side&&p.band===band&&p.section===section);
 function hit(side,band,section,grade){
  const p=get(side,band,section);
  if(!p||state.sinking)return;
  f.flash=.44;
  p.grade=min(2,(p.patched?0:p.grade)+grade);p.patched=false;
  if(p.grade===2){
   let scar=scars.find(s=>s.id===p.id);
   if(!scar){scar={id:p.id,x:p.x-310,z:p.z,y:p.y};scars.push(scar);}
   scar.age=0;
  }
  f.breaches=scars.length;
  return p;
 }
 function patch(p){
  if(state.sinking||!p||p.patched||p.grade!==2)return;
  p.patched=true;p.flow=0;
  const i=scars.findIndex(s=>s.id===p.id);
  if(i>=0)scars.splice(i,1);
  f.breaches=scars.length;
 }
 function impact(x,side,speed){
  const heavy=speed>3.5;
  return hit(side,heavy?2:1,sectionAt(x),heavy?2:1);
 }
 function ignite(side,section){
  if(fires.length>=3||fires.some(p=>p.side===side&&p.section===section))return;
  fires.push({side,section,x:columns[section],z:side*20,age:0});
  f.fire=fires.length;
 }
 function extinguish(fire){
  const i=fires.indexOf(fire);
  if(i>=0)fires.splice(i,1);
  f.fire=fires.length;
 }
 function update(dt){
  for(const scar of scars)scar.age+=dt;
  for(const fire of fires.slice()){
   const before=fire.age;fire.age+=dt;
   // Unchecked fire burns through planking from the deck down.
   for(let band=0;band<3;band++){
    const at=5+band*6;
    if(before<at&&fire.age>=at)hit(fire.side,band,fire.section,2);
   }
   if(fire.age>=18)extinguish(fire);
  }
  const sea=Pose(s,f,f.seaPose,dt);
  if(state.sinking||state.total||f.breaches||state.draft>.001){
   const center=T.local(s,f),a=(f.heading-s.heading)*T.rad,c=cos(a),r=sin(a);
   flooding.update(dt,sea,(_,x,z)=>Waves.surface(s,310+center.x+(x-310)*c-z*r,center.z+(x-310)*r+z*c));
  }
  f.pose=flooding.pose(sea);
  f.sink=state.sink;f.sunk=state.sunk;
 }
 return {hit,impact,patch,ignite,extinguish,update,flooding};
}
const api={create,sectionAt};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckEnemyHull=api;
})(typeof window==='undefined'?globalThis:window);
