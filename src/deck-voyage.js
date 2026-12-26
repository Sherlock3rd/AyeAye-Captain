/* World geography is stable. Weather is a function of position, not a timer. */
(function(root){
'use strict';
const regions=[{id:'bay',name:'避风港湾',sea:0,color:'#386d70'},{id:'swell',name:'外海航道',sea:1,color:'#2d5264'},{id:'cross',name:'交汇海峡',sea:3,color:'#4e6971'},{id:'storm',name:'风暴海域',sea:2,color:'#5e4c60'},{id:'squall',name:'阵飑带',sea:4,color:'#59677c'}];
function regionAt(north,east){if(north<1800&&Math.abs(east)<1800)return regions[0];if(east<-2200)return regions[4];if(east>2200)return regions[2];return north>6500?regions[3]:regions[1];}
function create({motion,duel,onEvent=()=>{}}){
 const ships=[{id:'patrol-1',name:'赤隼巡逻舰',north:2900,east:540,heading:180},{id:'patrol-2',name:'海峡私掠舰',north:5200,east:2650,heading:270},{id:'patrol-3',name:'风暴追猎舰',north:8200,east:-500,heading:150},{id:'patrol-4',name:'西线游弋舰',north:4500,east:-2800,heading:45}].map(s=>({...s,status:'patrol',homeNorth:s.north,homeEast:s.east}));
 const state={autoWeather:true,region:regions[0],ships,history:[],time:0};
 function update(dt){if(!(dt>0))return;state.time+=dt;const s=motion.state,next=regionAt(s.north,s.east);if(next.id!==state.region.id){state.region=next;onEvent('进入'+next.name+' · '+(state.autoWeather?'海况随海域渐变':'手动海况'));}if(state.autoWeather)motion.setSea(next.sea);
  for(const ship of ships){
   const live=duel.all.find(d=>d.state.active&&d.state.worldId===ship.id);
   const result=duel.history.find(h=>h.worldId===ship.id);
   if(result&&ship.status!=='resolved'){ship.status='resolved';ship.result=result.result;state.history.push({id:ship.id,name:ship.name,result:result.result});}
   if(live){Object.assign(ship,{north:live.state.foe.north,east:live.state.foe.east,heading:live.state.foe.heading});continue;}
   if(ship.status!=='patrol')continue;
   const a=state.time*.012+ships.indexOf(ship);ship.north=ship.homeNorth+Math.sin(a)*150;ship.east=ship.homeEast+Math.cos(a)*100;
   if(Math.hypot(ship.north-s.north,ship.east-s.east)<1250&&duel.encounterAt(ship)){ship.status='engaged';onEvent('发现'+ship.name+' · 从当前位置进入遭遇战');}
  }
 }
 return {state,update,regions,regionAt};
}
function view(scene,model,motion){
 const T=root.THREE,boats=model.state.ships.map(ship=>{
  const g=new T.Group();g.name=ship.name;scene.add(g);
  const box=(x,y,z,w,h,d,color)=>{const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshLambertMaterial({color}));mesh.position.set(x,y,z);g.add(mesh)};
  box(0,-4,0,180,22,52,0x65452e);box(0,10,0,170,7,50,0xb18a55);box(-64,23,0,32,20,42,0x8c6141);
  for(const x of [-35,45]){box(x,75,0,4,130,4,0x453528);box(x,95,0,2,52,75,0xe7d4ab);box(x,128,0,3,3,85,0x56432e);box(x,146,10,2,10,20,0xad4b3e);}
  return {ship,g};
 });
 return {draw(mode){const s=motion.state,a=s.heading*Math.PI/180;for(const {ship,g} of boats){const n=ship.north-s.north,e=ship.east-s.east;g.visible=mode==='ship'&&ship.status==='patrol';g.position.set(310+n*Math.cos(a)+e*Math.sin(a),-65,e*Math.cos(a)-n*Math.sin(a));g.position.y+=Math.sin(s.time+ship.homeNorth)*3;g.rotation.set(Math.sin(s.time)*.025,-(ship.heading-s.heading)*Math.PI/180,Math.cos(s.time)*.02);}}};
}
const api={regions,regionAt,create,view};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckVoyage=api;
})(typeof window==='undefined'?globalThis:window);
