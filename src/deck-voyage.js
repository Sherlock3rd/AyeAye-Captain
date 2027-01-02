/* World geography is stable. Weather is a function of position, not a timer. */
(function(root){
'use strict';
const Traffic=root.DeckTactics||(typeof require==='function'&&require('./deck-tactics.js'));
const Skeleton=root.DeckSkeleton||(typeof require==='function'&&require('./deck-skeleton.js'));
const World=root.DeckWorld||(typeof require==='function'&&require('./deck-world.js'));
const regions=[{id:'bay',name:'避风港湾',sea:0,color:'#386d70'},{id:'swell',name:'外海航道',sea:1,color:'#2d5264'},{id:'cross',name:'交汇海峡',sea:3,color:'#4e6971'},{id:'storm',name:'风暴海域',sea:2,color:'#5e4c60'},{id:'squall',name:'阵飑带',sea:4,color:'#59677c'}];
function regionAt(north,east){if(root.DeckWorld)return root.DeckWorld.environment(north,east).region;if(north<1800&&Math.abs(east)<1800)return regions[0];if(east<-2200)return regions[4];if(east>2200)return regions[2];return north>6500?regions[3]:regions[1];}
function create({motion,duel,onEvent=()=>{},onSight=()=>{},onCollision=()=>{},random=Math.random,isVisible=()=>false}){
 const ships=[];
 const state={autoWeather:true,region:regions[0],ships,history:[],time:0,nextCheck:120,checks:0,chance:.08,grace:120,interval:30};
 // The serial belongs to the voyage, including departure checkpoint restores.
 const obstacles=[...World.obstacles().map(q=>({...q,r:q.r+240})),...World.ports.map(q=>({...q,r:World.harborRadius+260}))];
 const clearPoint=p=>obstacles.every(q=>World.dist(p,q)>q.r);
 function clearLeg(a,b){const n=b.north-a.north,e=b.east-a.east,len=n*n+e*e;return obstacles.every(q=>{const t=Math.max(0,Math.min(1,((q.north-a.north)*n+(q.east-a.east)*e)/(len||1)));return Math.hypot(q.north-a.north-t*n,q.east-a.east-t*e)>q.r;});}
 function patrolRoute(center){const points=Array.from({length:4},(_,i)=>({north:center.north+Math.cos(i*Math.PI/2)*850,east:center.east+Math.sin(i*Math.PI/2)*850}));return points.every((p,i)=>clearPoint(p)&&clearLeg(p,points[(i+1)%4]))?points:null;}
 function spawn(destination){
  if(motion.state.docked||World.inHarbor(motion.state))return false;
  if(ships.filter(s=>s.status!=='resolved').length+duel.all.filter(d=>d.state.active&&!d.state.worldId).length>=3)return false;
  const s=motion.state,base=((s.heading||0)+random()*360)*Math.PI/180;
  const hunt=destination===World.targets.pirate;
  for(let attempt=0;attempt<(hunt?144:48);attempt++){
   const angle=base+attempt*2.399963,distance=7000+Math.floor((attempt%48)/12)*2500;
   const center={north:s.north+Math.cos(angle)*distance,east:s.east+Math.sin(angle)*distance},route=patrolRoute(center);if(!route)continue;
   const p=route[0];if(hunt&&!clearLeg(p,destination))continue;
   if(World.dist(s,p)<6000||isVisible(p,600))continue;
   if([...ships.filter(q=>q.status!=='resolved'),...duel.all.filter(d=>d.state.active).map(d=>d.state.foe)].some(q=>World.dist(p,q)<1000))continue;
   state.serial=(state.serial||0)+1;const ship={id:'patrol-'+state.serial,name:'远海巡逻舰 '+state.serial,...p,heading:Traffic.bearing((hunt?destination:route[1]).north-p.north,(hunt?destination:route[1]).east-p.east),status:'patrol',speed:5,age:0,route,waypoint:1,behavior:'patrol',intent:'沿航路巡逻',spawnNorth:p.north,spawnEast:p.east};ships.push(ship);return ship;
  }
  return false;
 }
 // Ambush ships are simulation entities. They stay out of every player
 // view until the lookout has actual line of sight to the ship.
 function sentry(p,from,details){
  if(ships.filter(q=>q.status!=='resolved').length+duel.all.filter(d=>d.state.active&&!d.state.worldId).length>=3||!clearPoint(p))return false;
  const heading=Traffic.bearing(from.north-p.north,from.east-p.east);
  state.serial=(state.serial||0)+1;
  const ship={id:'gate-'+state.serial,...p,heading,guard:true,behavior:'waiting',
   speed:0,age:0,status:'patrol',spawnNorth:p.north,spawnEast:p.east,...details};
  ships.push(ship);return ship;
 }
 function guard(run){
  const existing=ships.find(q=>q.guard&&q.contract===run);if(existing)return existing;
  const gate=World.targets.gate,from=World.targets.fish;
  const heading=Traffic.bearing(from.north-gate.north,from.east-gate.east);
  const p=Traffic.offset({...gate,heading},160,510);
  return sentry(p,from,{name:'双灯海峡劫掠船',contract:run,danger:1,alertRadius:1720});
 }
 function ambush(leg,p,from){
  const names=['赤隼号','断刃号','暮鸦号','赤潮号','逐浪号','缄默号','黑鲳号','铁喙号'];
  return sentry(p,from,{name:names[(leg.serial+leg.spawned)%names.length],passage:leg.serial,
    danger:leg.danger,alertRadius:1720+45*leg.danger});
 }
 function reserve(leg,zone){
  if(ships.some(q=>q.status!=='resolved')||duel.all.some(d=>d.state.active)||!clearPoint(zone))return false;
  for(let i=0;i<zone.count;i++)sentry({north:zone.north,east:zone.east},motion.state,{
   kind:'skeleton',name:Skeleton.name,site:zone.id,passage:leg.serial,danger:leg.danger});
  return true;
 }
 function surface(ship){
  if(!duel.encounterAt(ship))return false;
  Object.assign(ship,{status:'engaged',behavior:'intercept',alertedAt:state.time});
  ship.squad.launched++;
  return true;
 }
 function breach(count,leg,zone,haunt){
  const s=motion.state,nearby=ships.filter(q=>q.status==='patrol'&&q.behavior!=='waiting');
  const entries=Skeleton.formation(s,count,random,(p,end)=>
   clearLeg(s,p)&&clearLeg(p,end)&&nearby.every(q=>World.dist(p,q)>700&&World.dist(end,q)>700));
  if(!entries)return false;
  const squad={site:zone?.id??haunt?.id,count,launched:0,sunk:0,started:state.time,heading:s.heading,entries};
  const group=zone?ships.filter(q=>q.status==='patrol'&&q.site===zone.id&&q.passage===leg.serial):
   entries.map(p=>sentry(p,s,{name:Skeleton.name,kind:'skeleton',danger:leg?.danger||1,
    ...(haunt?{site:haunt.id,passage:leg.serial}:{})}));
  if(group.length!==count||group.some(q=>!q))return false;
  group.forEach((ship,i)=>Object.assign(ship,entries[i],{squad,ordinal:i+1}));
  if(!surface(group[0])){
   for(const ship of group){delete ship.squad;if(!zone)ship.status='resolved';}
   return false;
  }
  if(zone)leg.raid=squad;
  return true;
 }
 // Only time actually spent sailing advances the watch. Its remaining
 // duration and a deferred two-ship roll live in the departure checkpoint.
 function watch(dt,leg,zone,haunt){
  const s=motion.state;
  if(!(dt>0)||s.anchored||s.docked||s.vortex||s.fteActive||s.shipId==='cutter2'||
     World.inHarbor(s)||duel.all.some(d=>d.state.active))return;
  if(zone){
   if(!leg.raid&&leg.spawned===zone.count&&World.dist(s,zone)<=zone.r)breach(zone.count,leg,zone);
   return;
  }
  if(!(s.speed>.3)||state.reserveHunt||state.reserveFishing)return;
  if(haunt){
   // These are optional open-water encounters, independent of the fixed
   // three-ship commission. Only spend a crossing's mark after surfacing.
   if(!leg?.locked||leg.seen.includes(haunt.id)||World.dist(s,haunt)>haunt.r||
      ships.filter(q=>q.status!=='resolved').length>=3||!breach(1,leg,null,haunt))return;
   leg.seen.push(haunt.id);
   state.skeletonWait=Math.max(state.skeletonWait||0,Skeleton.interval(random));
   return haunt;
  }
  state.skeletonWait??=Skeleton.interval(random);
  state.skeletonWait=Math.max(0,state.skeletonWait-dt);
  if(state.skeletonWait>0)return;
  const count=state.pendingSize??=Skeleton.dailySize(random);
  if(ships.filter(q=>q.status!=='resolved').length+count>3||!breach(count,leg))return;
  delete state.pendingSize;
  state.skeletonWait=Skeleton.interval(random);
 }
 function course(ship,s,dt){
  const range=World.dist(ship,s),refuge=World.inHarbor(s);
  if(!ship.route){ship.route=patrolRoute(ship)||[{north:ship.north+2000,east:ship.east+2000}];ship.waypoint=0;}
  const sees=!refuge&&range<(ship.alertRadius||2600)&&clearLeg(ship,s);
  if(ship.rendezvous&&World.dist(ship,ship.rendezvous)<500)delete ship.rendezvous;
  if(sees){ship.behavior='intercept';ship.lostSight=0;}else ship.lostSight=(ship.lostSight||0)+dt;
  if(refuge||range>3600||ship.lostSight>15)ship.behavior='patrol';
  let target=ship.route[ship.waypoint];if(World.dist(ship,target)<220){ship.waypoint=(ship.waypoint+1)%ship.route.length;target=ship.route[ship.waypoint];}
  if(ship.rendezvous)target=ship.rendezvous;
  const pursue=ship.behavior==='intercept';
  if(pursue)target=Traffic.offset(s,(s.speed||0)*Traffic.knot*Traffic.clamp(range/220,2,6),0);
  ship.intent=ship.behavior==='intercept'?'发现目标 · 接近拦截':ship.rendezvous?'正沿委托航路接近':'沿航路巡逻';
  let desired=Traffic.bearing(target.north-ship.north,target.east-ship.east);
  if(pursue&&s.wind)desired=Traffic.sailCourse(s.wind.world,desired,ship.heading);
  const rate=pursue?8:2.5,cruise=pursue?10.5:5;
  // Predict the whole turn, not just a point at the bow. Unsafe motion waits
  // while turning in open water; it never projects/teleports a hull off land.
  const hazards=obstacles.filter(q=>World.dist(q,ship)<q.r+1000);
  const safe=heading=>{
   if(!hazards.length)return true;
   const p={...ship};
   for(let t=0;t<12;t+=.5){
    const turn=((heading-p.heading+540)%360)-180;
    p.heading=Traffic.norm(p.heading+Traffic.clamp(turn,-rate*.5,rate*.5));
    const next=Traffic.offset(p,cruise*Traffic.knot*.5,0);
    if(!hazards.every(q=>World.dist(q,next)>q.r))return false;
    Object.assign(p,next);
   }
   return true;
  };
  if(!safe(desired)){ship.intent='绕开岛礁与安全水域';const choices=[45,-45,90,-90,135,-135,180].map(d=>Traffic.norm(ship.heading+d));desired=choices.find(safe)??Traffic.norm(ship.heading+90);}
  return {desired,rate,cruise,pursue};
 }
 function update(dt){if(!(dt>0))return;state.time+=dt; if(state.time>=state.nextCheck){state.nextCheck=state.time+state.interval;state.checks++;if(!state.managed&&!state.reserveHunt&&!state.reserveFishing&&random()<state.chance)spawn();}const s=motion.state,next=regionAt(s.north,s.east);if(next.id!==state.region.id){state.region=next;onEvent('进入'+next.name+' · '+(state.autoWeather?'海况随海域渐变':'手动海况'));}if(state.autoWeather){motion.setSea(next.sea);if(root.DeckWorld){
   s.environment=root.DeckWorld.environment(s.north,s.east,s.time);
   if(s.returnWind)s.environment.source=Traffic.norm(s.environment.source+180);
  }}else delete s.environment;
  // Once a breach has started, queued hulls keep their original beat
  // even when the captain drops anchor or changes target mid-flight.
  const ambushed=ships.some(q=>q.squad&&q.status!=='resolved');
  for(const ship of ships){
   const live=duel.all.find(d=>d.state.active&&d.state.worldId===ship.id);
   const result=duel.history.find(h=>h.worldId===ship.id);
   if(result&&ship.status!=='resolved'){ship.status='resolved';ship.result=result.result;state.history.push({id:ship.id,name:ship.name,result:result.result});}
   if(live){
    const f=live.state.foe;
    Object.assign(ship,{north:f.north,east:f.east,heading:f.heading,speed:f.speed});
    if(ship.kind==='skeleton'&&!ship.warned&&live.state.elapsed>=Skeleton.launch){
     ship.warned=true;ship.warnedAt=state.time;
    }
    continue;
   }
   if(ship.status!=='patrol')continue;
   if(ship.kind==='skeleton'){
    if(ship.squad&&state.time-ship.squad.started>=ship.at)surface(ship);
    continue;
   }
   ship.age+=dt;const refuge=World.inHarbor(s);
   if(ship.guard&&ship.behavior==='waiting'){
    if(ambushed||refuge||World.dist(ship,s)>ship.alertRadius||!clearLeg(ship,s))continue;
    ship.behavior='intercept';ship.alertedAt=state.time;ship.lostSight=0;
   }
   const {desired,rate,cruise,pursue}=course(ship,s,dt);
   const lane=Traffic.avoidTraffic(ship,desired,[s,...ships.filter(q=>q!==ship&&q.status!=='resolved')],pursue);
   const away=api.boundary?.steer(ship,lane.course,s.wind,pursue&&s.wind?'enemy':'patrol');
   ship.avoidingEdge=away!=null;
   if(ship.avoidingEdge){lane.course=away;ship.intent='避开水域边缘';}
   const turn=((lane.course-ship.heading+540)%360)-180;
   ship.heading=Traffic.norm(ship.heading+Traffic.clamp(turn,-dt*rate,dt*rate));
   const speed=pursue&&s.wind?Math.min(cruise,Traffic.sailSpeed(s,s.wind,ship.heading)):cruise;
   ship.speed+=(speed*lane.canvas-ship.speed)*(1-Math.exp(-dt/2));
   const nextPosition=Traffic.offset(ship,ship.speed*Traffic.knot*dt,0);
   if(api.boundary)api.boundary.constrain(Object.assign(nextPosition,{speed:ship.speed,heading:ship.heading}),dt,true);
   if(clearLeg(ship,nextPosition))Object.assign(ship,nextPosition);else {ship.speed=0;ship.intent='避让等待';}
   ship.pursuit=pursue?(ship.pursuit||0)+dt:0;
   const distance=Math.hypot(ship.north-s.north,ship.east-s.east);
   if(distance<3000&&!ship.warned){const a=(s.heading||0)*Math.PI/180,n=ship.north-s.north,e=ship.east-s.east,side=e*Math.cos(a)-n*Math.sin(a)>0?'右舷':'左舷';ship.warned=onSight(side+'见帆！'+ship.name+(ship.behavior==='intercept'?'转向接近，注意戒备！':'正在附近巡逻。'),distance,!!ship.guard)!==false||ship.guard;if(ship.warned)ship.warnedAt=state.time;}
   if(!ambushed&&!refuge&&!World.inHarbor(ship)&&distance<1250&&ship.warned&&state.time-ship.warnedAt>=3&&duel.encounterAt(ship)){ship.status='engaged';}
   if(root.DeckTactics&&ship.status==='patrol'){const hit=root.DeckTactics.separate(s,ship);if(hit&&hit.speed>.7&&state.time-(ship.lastCollision??-10)>2){ship.lastCollision=state.time;onCollision(hit);}}
   if(!ship.contract&&!ship.passage&&ship.age>600&&distance>12000&&!isVisible(ship,800))ship.status='resolved';
  }
  while(ships.length>12&&ships[0].status==='resolved')ships.shift();
 }
 const api={state,update,regions:root.DeckWorld?.regions||regions,regionAt,spawn,guard,ambush,reserve,watch};
 return api;
}
function view(scene,model,motion){
 const T=root.THREE,boats=new Map();
 function pose(entry,ship,s){
  const {g,boat}=entry,p=DeckTactics.local(s,ship);
  g.position.set(310+p.x,0,p.z);g.rotation.y=-(ship.heading-s.heading)*Math.PI/180;
  const dt=Math.max(0,Math.min(.13,s.time-(entry.lastTime??s.time-.016)));entry.lastTime=s.time;
  entry.pose=DeckVesselPose(s,ship,entry.pose,dt);
  boat.body.position.y=entry.pose.heave+root.DeckWaves.liftFor('raider');boat.body.rotation.set(entry.pose.roll,0,entry.pose.pitch);
  // Updating only the child used the previous render's parent transform.
  boat.hull.updateWorldMatrix(true,false);
 }
 function aim(entry,ship,s,gun,trajectory,weight){
  pose(entry,ship,s);
  const q=DeckTactics.local(s,trajectory.end);
  entry.boat.train(gun,new T.Vector3(310+q.x,trajectory.y+4*trajectory.lift,q.z),weight);
  return entry.boat.muzzle(gun,s);
 }
 return {maskWater(mask){
  for(const {g,boat} of boats.values())if(g.visible)mask.add(boat.body,'raider');
 },draw(mode){const s=motion.state;
  for(const [id,{g,boat}] of boats)if(!model.state.ships.some(q=>q.id===id&&q.status==='patrol')){
   scene.remove(g);
   boat.floorboards.material.dispose();
   g.traverse(o=>{
    if(o.isInstancedMesh)o.dispose();
    else if(!o.userData.sharedStack){o.geometry?.dispose();o.material?.dispose();}
   });
   boats.delete(id);
  }
  for(const ship of model.state.ships){if(ship.status!=='patrol'||ship.behavior==='waiting')continue;
   let entry=boats.get(ship.id);if(!entry){const g=new T.Group();g.name=ship.name;scene.add(g);entry={g,boat:root.DeckRaider.brig(g,ship.id==='fte-pirate')};boats.set(ship.id,entry);}
   const {g,boat}=entry;g.visible=mode==='ship';
   pose(entry,ship,s);boat.crewDraw(ship.crew,s.time);
   if(ship.id==='fte-pirate'){
    if(ship.vessel!==boat.body){
     Object.defineProperty(ship,'vessel',{value:boat.body,configurable:true});
     Object.defineProperty(ship,'pursuitCrew',{value:boat.people,configurable:true});
     Object.defineProperty(ship,'aimGun',{value:(gun,q,weight)=>aim(entry,ship,s,gun,q,weight),configurable:true});
    }
    // Pose before the kraken takes the two hull snapshots.
    if(s.vortex&&boat.body.visible)root.DeckKrakenCrew.pursuit(boat,s.vortex.time);
   }
   ship.renderMuzzles=DeckGuns.row(0,1).map(gun=>boat.muzzle(gun,s));
   boat.cabinLight.userData.lamps.visible=(s.daylight??1)<.4;
   for(const yard of boat.yards)yard.rotation.y=.875-Math.max(0,Math.min(1,.5+root.DeckWind.delta(s.wind?.world??225,ship.heading+180)/180))*1.75;
   for(const panel of boat.panels)panel.trim(s);
   boat.trimRig(s);
   boat.tiller.rotation.y=-(ship.rate||0)*.04;
   if(boat.wheel)boat.wheel.rotation.x=boat.tiller.rotation.y*2.5;
   for(const [i,flag]of boat.flags.entries())flag.rotation.y=Math.sin(s.time*3.1+i)*(.13+.21*s.roughness);
  }
 }};
}

const api={regions,regionAt,create,view};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckVoyage=api;
})(typeof window==='undefined'?globalThis:window);
