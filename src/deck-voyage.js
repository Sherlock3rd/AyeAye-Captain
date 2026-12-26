/* World geography is stable. Weather is a function of position, not a timer. */
(function(root){
'use strict';
const regions=[{id:'bay',name:'避风港湾',sea:0,color:'#386d70'},{id:'swell',name:'外海航道',sea:1,color:'#2d5264'},{id:'cross',name:'交汇海峡',sea:3,color:'#4e6971'},{id:'storm',name:'风暴海域',sea:2,color:'#5e4c60'},{id:'squall',name:'阵飑带',sea:4,color:'#59677c'}];
function regionAt(north,east){if(north<1800&&Math.abs(east)<1800)return regions[0];if(east<-2200)return regions[4];if(east>2200)return regions[2];return north>6500?regions[3]:regions[1];}
function create({motion,duel,onEvent=()=>{},onSight=()=>{}}){
 const ships=[{id:'patrol-1',name:'赤隼巡逻舰',north:2900,east:540,heading:180},{id:'patrol-2',name:'海峡私掠舰',north:5200,east:2650,heading:270},{id:'patrol-3',name:'风暴追猎舰',north:8200,east:-500,heading:150},{id:'patrol-4',name:'西线游弋舰',north:4500,east:-2800,heading:45}].map(s=>({...s,status:'patrol',speed:5,homeNorth:s.north,homeEast:s.east}));
 const state={autoWeather:true,region:regions[0],ships,history:[],time:0};
 function update(dt){if(!(dt>0))return;state.time+=dt;const s=motion.state,next=regionAt(s.north,s.east);if(next.id!==state.region.id){state.region=next;onEvent('进入'+next.name+' · '+(state.autoWeather?'海况随海域渐变':'手动海况'));}if(state.autoWeather)motion.setSea(next.sea);
  for(const ship of ships){
   const live=duel.all.find(d=>d.state.active&&d.state.worldId===ship.id);
   const result=duel.history.find(h=>h.worldId===ship.id);
   if(result&&ship.status!=='resolved'){ship.status='resolved';ship.result=result.result;state.history.push({id:ship.id,name:ship.name,result:result.result});}
   if(live){Object.assign(ship,{north:live.state.foe.north,east:live.state.foe.east,heading:live.state.foe.heading});continue;}
   if(ship.status!=='patrol')continue;
   const desired=ship.warned?Math.atan2(s.east-ship.east,s.north-ship.north)*180/Math.PI:ship.heading+dt*1.2;
   const turn=((desired-ship.heading+540)%360)-180;ship.heading=(ship.heading+Math.max(-dt*7,Math.min(dt*7,turn))+360)%360;
   ship.speed+=((ship.warned?9:5)-ship.speed)*(1-Math.exp(-dt/2));
   ship.north+=Math.cos(ship.heading*Math.PI/180)*ship.speed*5.4*dt;ship.east+=Math.sin(ship.heading*Math.PI/180)*ship.speed*5.4*dt;
   const distance=Math.hypot(ship.north-s.north,ship.east-s.east);
   if(distance<2400&&!ship.warned){ship.warned=true;const a=s.heading*Math.PI/180,n=ship.north-s.north,e=ship.east-s.east,side=e*Math.cos(a)-n*Math.sin(a)>0?'右舷':'左舷';onSight(side+'发现'+ship.name+'，正在接近！全员注意！');}
   if(distance<1250&&duel.encounterAt(ship)){ship.status='engaged';onEvent('警报：'+ship.name+'进入交战范围！');}
  }
 }
 return {state,update,regions,regionAt};
}
function view(scene,model,motion){
 const T=root.THREE,boats=model.state.ships.map(ship=>{
  const g=new T.Group();g.name=ship.name;scene.add(g);
  const boat=root.DeckRaider.brig(g);
  return {ship,g,boat};
 });
 return {draw(mode){const s=motion.state,a=s.heading*Math.PI/180;for(const {ship,g,boat} of boats){const n=ship.north-s.north,e=ship.east-s.east;g.visible=mode==='ship'&&ship.status==='patrol';g.position.set(310+n*Math.cos(a)+e*Math.sin(a),0,e*Math.cos(a)-n*Math.sin(a));g.rotation.y=-(ship.heading-s.heading)*Math.PI/180;const r=(ship.heading-s.heading)*Math.PI/180;const sample=(x,z)=>root.DeckWaves.surface(s,g.position.x+x*Math.cos(r)-z*Math.sin(r),g.position.z+x*Math.sin(r)+z*Math.cos(r))+72;boat.body.position.y=10*Math.tanh((sample(-95,0)+sample(95,0)+sample(0,-35)+sample(0,35))/40);boat.body.rotation.set(.125*Math.tanh((sample(0,-35)-sample(0,35))/24),0,.043*Math.tanh((sample(95,0)-sample(-95,0))/24));boat.cabinLight.intensity=(1-(s.daylight??1))*5;for(const yard of boat.yards)yard.rotation.y=.875-Math.max(0,Math.min(1,.5+root.DeckWind.delta(s.wind?.world??225,ship.heading+180)/180))*1.75;for(const flag of boat.flags)flag.rotation.y=Math.sin(s.time*4)*.17;}}};
}
const api={regions,regionAt,create,view};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckVoyage=api;
})(typeof window==='undefined'?globalThis:window);
