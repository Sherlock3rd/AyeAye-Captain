/* Use the same five communicating compartments as the player's ship.
   The brig is shorter. Its openings are measured in its own frame, then
   rotated into the player's ocean grid before sampling a passing wave. */
(function(root){
'use strict';
const Fire=root.DeckFire||(typeof require==='function'&&require('./deck-fire.js'));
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
 function locate(p,x){
  p.x=x+310;p.y=heights[p.band];p.z=p.side*Waterline.raider(p.y).beam(x);
 }
 for(const p of modules)locate(p,columns[p.section]);
 let revision=0;
 const fires=[],scars=[];
 Object.assign(f,{modules,flood:state,scars,fires,fire:0,breaches:0,seaPose:{shipId:'raider'},planks:10,patched:0,drained:0});
 function spend(key,delta){
  if(key!=='timber'||!(delta<0)||f.planks+delta<0)return false;
  f.planks+=delta;
  return true;
 }
 const get=(side,band,section)=>modules.find(p=>p.side===side&&p.band===band&&p.section===section);
 function hit(side,band,section,grade,impactX=columns[section],burned=false){
  const p=get(side,band,section);
  if(!p||state.sinking)return;
  if(!burned)f.flash=.44;
  // Keep the opening fixed after penetration. A second round through
  // the same panel must not teleport an existing stream of water.
  if(p.patched||p.grade<2){
   const center=columns[section];
   if(burned)p.burned=true;else delete p.burned;
   locate(p,max(center-17,min(center+17,impactX)));
   revision++;
  }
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
  revision++;
  const i=scars.findIndex(s=>s.id===p.id);
  if(i>=0)scars.splice(i,1);
  f.breaches=scars.length;
 }
 function impact(x,side,speed){
  const heavy=speed>3.5;
  return hit(side,heavy?2:1,sectionAt(x),heavy?2:1,x);
 }
 function ignite(side,section,deck=0,hot=false){
  const ok=Fire.canLight(fires,state,side,deck,section);
  if(ok)fires.push({side,section,deck,x:columns[section],z:side*20,age:0});
  if(hot&&!Fire.wet(state,deck,section))Fire.heat(fires,side,deck,section);
  f.fire=fires.length;
  return ok;
 }
 function extinguish(fire){
  const i=fires.indexOf(fire);
  if(i>=0)fires.splice(i,1);
  f.fire=fires.length;
 }
 function update(dt){
  for(const scar of scars)scar.age+=dt;
  const sea=Pose(s,f,f.seaPose,dt);
  if(state.sinking||state.total||f.breaches||state.draft>.001){
   const center=T.local(s,f),a=(f.heading-s.heading)*T.rad,c=cos(a),r=sin(a);
   flooding.update(dt,sea,(_,x,z)=>Waves.surface(s,310+center.x+(x-310)*c-z*r,center.z+(x-310)*r+z*c));
  }
  if(fires.length){
   Fire.advance(fires,dt,state,(s,k,i)=>ignite(s,i,k),(s,k,i)=>{
    const p=get(s,k,i);
    if(p.grade!==2||p.patched)hit(s,k,i,2,columns[i],true);
   });
   f.fire=fires.length;
  }
  f.pose=flooding.pose(sea);
  f.sink=state.sink;f.sunk=state.sunk;
 }
 // Only immutable geometry belongs in the voyage record. Do not retain
 // a live encounter, mesh, repair job, or reference to the player.
 function wreck(){
  return {...(f.kind?{kind:f.kind}:{}),north:f.north,east:f.east,heading:f.heading,pose:{...f.pose},
   broken:['main','fore','rudder'].filter(id=>f.gear[id].hp===0),
   modules:modules.filter(m=>m.grade).map(({x,y,z,side,band,grade,patched,burned})=>
    ({x,y,z,side,band,grade,patched,...(burned?{burned}:{})}))};
 }
 return {hit,impact,patch,ignite,extinguish,update,flooding,wreck,spend,get revision(){return revision}};
}
const api={create,sectionAt};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckEnemyHull=api;
})(typeof window==='undefined'?globalThis:window);
