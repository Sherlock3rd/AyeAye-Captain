/* World geography is stable. Weather is a function of position, not a timer. */
(function(root){
'use strict';
const Traffic=root.DeckTactics||(typeof require==='function'&&require('./deck-tactics.js'));
const World=root.DeckWorld||(typeof require==='function'&&require('./deck-world.js'));
const regions=[{id:'bay',name:'避风港湾',sea:0,color:'#386d70'},{id:'swell',name:'外海航道',sea:1,color:'#2d5264'},{id:'cross',name:'交汇海峡',sea:3,color:'#4e6971'},{id:'storm',name:'风暴海域',sea:2,color:'#5e4c60'},{id:'squall',name:'阵飑带',sea:4,color:'#59677c'}];
function regionAt(north,east){if(root.DeckWorld)return root.DeckWorld.environment(north,east).region;if(north<1800&&Math.abs(east)<1800)return regions[0];if(east<-2200)return regions[4];if(east>2200)return regions[2];return north>6500?regions[3]:regions[1];}
function create({motion,duel,onEvent=()=>{},onSight=()=>{},onCollision=()=>{},random=Math.random}){
 const ships=[];
 const state={autoWeather:true,region:regions[0],ships,history:[],time:0,nextCheck:120,checks:0,chance:.08,grace:120,interval:30};
 let serial=0;
 function spawn(near=false){
  if(motion.state.docked||World.inHarbor(motion.state))return false;
  if(ships.filter(s=>s.status!=='resolved').length+duel.all.filter(d=>d.state.active&&!d.state.worldId).length>=3)return false;
  const s=motion.state,a=((s.heading||0)+70+random()*220)*Math.PI/180,distance=near?950:3400;
  const ship={id:'patrol-'+(++serial),name:'远海巡逻舰 '+serial,north:s.north+Math.cos(a)*distance,east:s.east+Math.sin(a)*distance,heading:(a*180/Math.PI+180+360)%360,status:'patrol',speed:5,age:0};
  for(const other of [...ships.filter(q=>q.status!=='resolved'),...duel.all.filter(d=>d.state.active).map(d=>d.state.foe)]){if(Math.hypot(ship.north-other.north,ship.east-other.east)<600){ship.north+=650;ship.east+=650;}}
  if(near){const heading=(s.heading||0)*Math.PI/180,index=(serial-1)%3,forward=index===2?-520:120,side=index===0?420:index===1?-420:340;ship.north=s.north+forward*Math.cos(heading)-side*Math.sin(heading);ship.east=s.east+forward*Math.sin(heading)+side*Math.cos(heading);ship.heading=s.heading||0;ship.speed=s.speed||5;}
  if(World.inHarbor(ship)||World.islands.some(i=>World.dist(i,ship)<i.r+150))return false;
  ships.push(ship);return ship;
 }
 function update(dt){if(!(dt>0))return;state.time+=dt; if(state.time>=state.nextCheck){state.nextCheck=state.time+state.interval;state.checks++;if(random()<state.chance)spawn();}const s=motion.state,next=regionAt(s.north,s.east);if(next.id!==state.region.id){state.region=next;onEvent('进入'+next.name+' · '+(state.autoWeather?'海况随海域渐变':'手动海况'));}if(state.autoWeather){motion.setSea(next.sea);if(root.DeckWorld)s.environment=root.DeckWorld.environment(s.north,s.east,s.time);}else delete s.environment;
  for(const ship of ships){
   const live=duel.all.find(d=>d.state.active&&d.state.worldId===ship.id);
   const result=duel.history.find(h=>h.worldId===ship.id);
   if(result&&ship.status!=='resolved'){ship.status='resolved';ship.result=result.result;state.history.push({id:ship.id,name:ship.name,result:result.result});}
   if(live){Object.assign(ship,{north:live.state.foe.north,east:live.state.foe.east,heading:live.state.foe.heading});continue;}
   if(ship.status!=='patrol')continue;
   ship.age+=dt; const refuge=World.inHarbor(s),nearPort=World.ports.find(p=>World.dist(p,ship)<World.harborRadius+500);
   const desired=nearPort?Math.atan2(ship.east-nearPort.east,ship.north-nearPort.north)*180/Math.PI:ship.age<90&&!refuge?Math.atan2(s.east-ship.east,s.north-ship.north)*180/Math.PI:ship.heading;
   const lane=Traffic.avoidTraffic(ship,desired,[s,...ships.filter(q=>q!==ship&&q.status!=='resolved')]);
   const turn=((lane.course-ship.heading+540)%360)-180;ship.heading=(ship.heading+Math.max(-dt*2.5,Math.min(dt*2.5,turn))+360)%360;
   ship.speed+=(5*lane.canvas-ship.speed)*(1-Math.exp(-dt/2));
   ship.north+=Math.cos(ship.heading*Math.PI/180)*ship.speed*5.4*dt;ship.east+=Math.sin(ship.heading*Math.PI/180)*ship.speed*5.4*dt;
   const distance=Math.hypot(ship.north-s.north,ship.east-s.east);
   if(distance<2600&&!ship.warned){const a=(s.heading||0)*Math.PI/180,n=ship.north-s.north,e=ship.east-s.east,side=e*Math.cos(a)-n*Math.sin(a)>0?'右舷':'左舷';ship.warned=onSight(side+'见帆！'+ship.name+'正朝咱们压来！')!==false;if(ship.warned)ship.warnedAt=state.time;}
   for(const p of World.ports){const d=World.dist(p,ship);if(d<World.harborRadius){const n=(ship.north-p.north)/(d||1),e=(ship.east-p.east)/(d||1);ship.north=p.north+(d?n:1)*(World.harborRadius+1);ship.east=p.east+e*(World.harborRadius+1);}}
   if(!refuge&&!World.inHarbor(ship)&&distance<1250&&ship.warned&&state.time-ship.warnedAt>=3&&duel.encounterAt(ship)){ship.status='engaged';}
   if(root.DeckTactics&&ship.status==='patrol'){const hit=root.DeckTactics.separate(s,ship);if(hit&&hit.speed>.7&&state.time-(ship.lastCollision??-10)>2){ship.lastCollision=state.time;onCollision(hit);}}
   if(!ship.contract&&ship.age>240&&distance>4000)ship.status='resolved';
  }
  while(ships.length>12&&ships[0].status==='resolved')ships.shift();
 }
 return {state,update,regions:root.DeckWorld?.regions||regions,regionAt,spawn};
}
function view(scene,model,motion){
 const T=root.THREE,boats=new Map();
 return {draw(mode){const s=motion.state,a=s.heading*Math.PI/180;
  for(const [id,{g}] of boats)if(!model.state.ships.some(q=>q.id===id&&q.status==='patrol')){scene.remove(g);g.traverse(o=>{if(o.isInstancedMesh)o.dispose()});boats.delete(id);}
  for(const ship of model.state.ships){if(ship.status!=='patrol')continue;
   let entry=boats.get(ship.id);if(!entry){const g=new T.Group();g.name=ship.name;scene.add(g);entry={g,boat:root.DeckRaider.brig(g)};boats.set(ship.id,entry);}
   const {g,boat}=entry,n=ship.north-s.north,e=ship.east-s.east;g.visible=mode==='ship';g.position.set(310+n*Math.cos(a)+e*Math.sin(a),0,e*Math.cos(a)-n*Math.sin(a));g.rotation.y=-(ship.heading-s.heading)*Math.PI/180;
   boat.cabinLight.userData.lamps.visible=(s.daylight??1)<.4;
   for(const yard of boat.yards)yard.rotation.y=.875-Math.max(0,Math.min(1,.5+root.DeckWind.delta(s.wind?.world??225,ship.heading+180)/180))*1.75;
  }
 }};
}

const api={regions,regionAt,create,view};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckVoyage=api;
})(typeof window==='undefined'?globalThis:window);
