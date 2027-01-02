const {test}=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const THREE=require('../vendor/three.min.js'),motion=require('../src/deck-motion.js');
const env=vm.createContext({THREE,DeckMotion:motion,DeckWaves:require('../src/deck-waves.js'),
 DeckDive:require('../src/deck-dive.js')});
env.window=env;
for(const key of ['stack','waterline','soundscape']){
 const path=require.resolve('../src/deck-'+key+'.js');
 vm.runInContext(fs.readFileSync(path,'utf8'),env,{filename:path});
}
const {mix,director}=env.DeckSoundscape;
function setup(shipId='cutter2'){
 const m=motion.create(),s=m.state,calls=[];
 s.shipId=shipId;
 const d={sailing:s,ports:{state:{}},orders:{},fittings:{},flood:{},pose:{yaw:0},fleet:[]};
 const w=director((key,gain,point,rate)=>calls.push({key,gain,point,rate,t:s.time}));
 const step=(dt=.05,scene='voyage')=>{m.update(dt);return w.update(d,scene)};
 return {m,d,s,calls,w,step};
}

test('six weather profiles, speed, sea state and shelter contribute independently to the mix',()=>{
 const data=motion.profiles.map((_,i)=>{
  const {m,d,s}=setup();
  m.setSea(i);m.update(5.35);
  const a=mix(d,'voyage');
  assert.ok(Object.values(a.levels).every(x=>x>=0&&x<=1));
  assert.ok(Object.values(a.pans).every(x=>Math.abs(x)<=1));
  assert.ok(a.levels.wake>0);
  s.speed=0;assert.equal(mix(d,'voyage').levels.wake,0);
  return a;
 });
 const [calm,swell,storm,cross,squall,giant]=data;
 assert.ok(calm.levels.lap>swell.levels.lap&&swell.levels.swell>calm.levels.swell);
 assert.ok(storm.levels.rain>0&&squall.levels.rain>storm.levels.rain);
 assert.ok(giant.energy>swell.energy&&cross.levels.foam>giant.levels.foam);
 const {d,s}=setup();
 s.wind={bearing:0,knots:25};
 const out=mix(d,'voyage');
 d.ports.state.docked='a';s.environment={shelter:1};
 const dock=mix(d,'harbor'),indoors=mix(d,'tavern');
 assert.ok(dock.levels.wind<out.levels.wind&&dock.levels.lap>0);
 assert.equal(dock.levels.wake,0);
 assert.ok(indoors.levels.lap<dock.levels.lap*.2&&indoors.cutoff<dock.cutoff);
 d.ports.state.docked=null;
 s.giantWeather={rain:.6,swell:.7};
 const monster=mix(d,'battle');
 assert.ok(monster.levels.rain>0&&monster.levels.swell>out.levels.swell);
});

test('the camera, including a scripted orbit, determines wind and wake direction',()=>{
 const {d,s}=setup();
 s.wind={bearing:0,knots:20};
 const a=mix(d,'voyage');
 d.camera=new THREE.OrthographicCamera();
 d.camera.rotation.y=Math.PI;d.camera.updateMatrixWorld();
 const b=mix(d,'voyage');
 assert.ok(a.pans.wind>0&&b.pans.wind<0&&a.pans.wake<0&&b.pans.wake>0);
 d.dive={state:{phase:'enter',clockPhase:env.DeckDive.transition/2}};
 const half=mix(d,'fishing');
 d.dive.state.phase='swim';
 const under=mix(d,'fishing');
 assert.equal(under.levels.wake,0);assert.equal(under.levels.wind,0);
 assert.ok(half.levels.deep>0&&half.levels.deep<under.levels.deep&&half.cutoff>under.cutoff);
});

test('the approaching crest and alternating cross sea follow the visible water',()=>{
 const {s,d}=setup();
 s.packet=1;s.cross=1;
 const sample=(front,port,starboard)=>mix(d,'voyage',{front,bow:110,pressure:[0,port,starboard]});
 const distant=sample(590,0,0),fore=sample(85,0,0),aft=sample(-85,0,0);
 assert.ok(fore.levels.swell>distant.levels.swell&&aft.levels.foam>distant.levels.foam);
 assert.ok(fore.pans.swell>0&&aft.pans.swell<0);
 d.pose.yaw=-Math.PI/2;
 assert.ok(sample(0,18,-5).pans.foam<0&&sample(0,-5,18).pans.foam>0);
});

test('a passing packet reaches each ship at its own bow, once per crest',()=>{
 for(const ship of ['cutter2','nemesis','brig8']){
  const {s,m,calls,step}=setup(ship);
  if(ship==='brig8')s.shipScale=[.8,.8,.8];
  m.setSea(5);
  for(let i=0;i<400;i++)step();
  const hits=calls.filter(e=>e.key==='plunge');
  assert.equal(hits.length,2,ship);
  for(const hit of hits){
   const bow=env.DeckWaterline.profile(s).bow*.94;
   const x=600-(hit.t*98)%1200;
   assert.ok(x<=bow&&x>bow-5,ship+' '+x+' '+bow);
  }
  assert.ok(!calls.some(e=>e.key==='thunder'));
 }
});

test('thunder and impacts do not retrigger every frame, and loads do not replay a storm',()=>{
 const {m,s,w,d,calls,step}=setup();
 m.setSea(2);
 for(let i=0;i<1300;i++)step();
 for(const [what,gap] of [['thunder',19],['slam',2.35]]){
  const hits=calls.filter(e=>e.key===what);
  assert.ok(hits.length>=2,what);
  hits.slice(1).forEach((h,i)=>assert.ok(h.t-hits[i].t>=gap));
 }
 calls.length=0;
 s.time+=5;d.orders.anchor='anchor';s.targetSail=0;w.update(d,'storm');
 w.reset();s.anchored=true;w.update(d,'storm');
 s.time-=10;s.targetSail=1;w.update(d,'storm');
 assert.deepEqual(calls,[]);
});

test('anchor, sail, fishing, grappling, mast and sinking events are edge triggered',()=>{
 const {s,w,d,calls}=setup();
 const foe={gear:{fore:{hp:100}},flood:{sink:0},north:400,east:56};
 const battle={active:true,phase:'firing',foe};
 d.fleet.push(battle);d.fishing={phase:'cast'};
 const tick=()=>{s.time+=.12;w.update(d,'battle');w.update(d,'battle')};
 tick();s.targetSail=0;s.sail=0;tick();d.orders.anchor='anchor';tick();
 s.anchored=true;d.orders.anchor=null;tick();d.fishing.phase='waiting';tick();d.fishing.phase='landed';tick();
 foe.gear.fore.hp=0;tick();battle.phase='grapple';tick();
 foe.flood.sink=.1;tick();foe.flood.sink=.32;tick();
 assert.deepEqual(calls.map(c=>c.key),['belay','ropeFree','anchor','plop','splash','mast','grapple','strain','plunge']);
 for(const e of calls.slice(-4))assert.equal(e.point,foe);
});

test('rudder travel drives the axle, ticks, stops and centre independently from hull inertia',()=>{
 const {d,s,w,calls}=setup();
 d.steering={rudder:0,owner:6,engaged:true};
 const steer=(rudder,dt=.05)=>{s.time+=dt;d.steering.rudder=rudder;return w.update(d,'voyage')};
 steer(0);
 const slow=steer(1),fast=steer(5);
 assert.ok(fast.motion.wheel.level>slow.motion.wheel.level);
 assert.ok(fast.motion.wheel.rate>slow.motion.wheel.rate);
 assert.ok(fast.motion.wheel.pan<0);
 d.pose.yaw=Math.PI;
 assert.ok(steer(10).motion.wheel.pan>0);
 for(let r=15;r<=35;r+=5)steer(r);
 for(let i=0;i<30;i++){
  s.heading+=1;
  const hold=steer(35);
  assert.ok(!hold.motion.wheel);
  assert.ok(hold.levels.wake>slow.levels.wake);
 }
 for(let r=30;r>=-35;r-=5)steer(r);
 for(let r=-30;r<=0;r+=5)steer(r);
 const count=key=>calls.filter(c=>c.key===key).length;
 assert.equal(count('wheelStop'),2);
 assert.equal(count('wheelCenter'),2);
 assert.ok(count('wheelTick')>=4&&count('wheelTick')<=10);
 assert.ok(count('wheelCreak')<=2);
 d.steering.engaged=false;
 const helmCalls=()=>calls.filter(c=>c.key.startsWith('wheel')).length;
 const n=helmCalls();
 for(let i=0;i<20;i++)assert.ok(!steer(i%2?.4:-.4).motion.wheel);
 assert.equal(helmCalls(),n);
});

test('the helm is quiet when unattended, anchored, broken, docking, sinking or restored',()=>{
 const {d,s,w,calls}=setup();
 d.steering={rudder:0,owner:7};
 const tick=()=>{s.time+=.1;d.steering.rudder+=6;return w.update(d,'voyage').motion};
 tick();d.steering.owner=null;assert.ok(!tick().wheel);
 d.steering.owner=7;s.anchored=true;assert.ok(!tick().wheel);
 s.anchored=false;s.harborHold=true;assert.ok(!tick().wheel);
 s.harborHold=false;s.gear={rudder:{hp:0}};assert.ok(!tick().wheel);
 s.gear.rudder.hp=100;d.ports.state.docked='a';assert.ok(!tick().wheel);
 d.ports.state.docked=null;d.flood.sinking=true;assert.ok(!tick().wheel);
 d.flood.sinking=false;w.reset();assert.ok(!tick().wheel);
 s.time+=10;assert.ok(!tick().wheel);
 assert.ok(!calls.some(x=>x.key.startsWith('wheel')));
});

test('a fractional last frame still reaches the end stop and the central detent exactly once',()=>{
 const {s,d,w,calls}=setup();
 d.steering={owner:6,engaged:true,rudder:0};
 for(const angle of [0,20,34.98,35,35,9,.02,0,0]){
  s.time+=.08;d.steering.rudder=angle;w.update(d,'voyage');
 }
 assert.equal(calls.filter(x=>x.key==='wheelStop').length,1);
 assert.equal(calls.filter(x=>x.key==='wheelCenter').length,1);
});

test('sail work waits for hands, stalls cleanly and the cloth reaches half, full and furled',()=>{
 const {s,d,calls,step}=setup();
 s.sail=s.targetSail=0;
 const o=d.orders;
 step();o.sail='sail50';o.sailProgress=0;
 assert.ok(!step().motion.halyard);
 assert.equal(calls.length,0);
 o.sailProgress=.05;assert.ok(step().motion.halyard);
 assert.ok(!step().motion.halyard);
 o.sailProgress=.3;assert.ok(step().motion.halyard);
 o.sail=null;o.sailProgress=0;s.targetSail=.5;
 const half=step().motion;
 assert.ok(half.luff&&half.halyard&&!half.reef);
 for(let i=0;i<22;i++)step();
 assert.deepEqual(calls.map(c=>c.key),['ropeFree','fill']);
 s.targetSail=1;
 for(let i=0;i<22;i++)step();
 assert.deepEqual(calls.slice(-2).map(c=>c.key),['billow','snap']);
 s.targetSail=0;
 assert.ok(step().motion.reef);
 for(let i=0;i<36;i++)step();
 assert.deepEqual(calls.map(c=>c.key).filter(k=>k!=='groan'),['ropeFree','fill','billow','snap','belay']);
 assert.equal(Object.keys(step().motion).length,0);
 s.wind={load:.04,knots:8,bearing:0};
 s.targetSail=1;
 for(let i=0;i<36;i++)step();
 assert.equal(calls.at(-1).key,'belay');
});

test('braces follow working yardarms only and damaged rigs cannot sound',()=>{
 const {s,calls,step}=setup();
 const yard={id:'fore',x:429,angle:2,target:2,station:{side:1}};
 s.wind={knots:19,bearing:210,load:.8,yards:[yard]};
 step();yard.target=22;
 assert.ok(!step().motion.brace);
 yard.angle+=1;
 assert.ok(step().motion.brace.pan>0);
 assert.ok(!step().motion.brace);
 yard.broken=true;yard.angle+=1;s.targetSail=0;
 for(let i=0;i<36;i++)assert.equal(Object.keys(step().motion).length,0);
 assert.equal(calls.length,0);
});

test('the windlass responds to work, crew size, interruption and a reversed haul',()=>{
 const {d,s,step,calls}=setup(),o=d.orders;
 const progress=value=>{o.anchorProgress=value;return step().motion};
 step();o.anchor='anchor';
 const slow=progress(.05),fast=progress(.88);
 assert.ok(fast.chain.rate>slow.chain.rate&&!fast.capstan);
 s.anchored=true;o.anchor=null;progress(0);
 assert.equal(calls.at(-1).key,'anchor');
 o.anchor='weigh';assert.equal(Object.keys(progress(0)).length,0);
 o.anchorCrew=1;const one=progress(.01);
 o.anchorCrew=4;const four=progress(.04);
 assert.ok(one.chain&&one.capstan&&four.capstan.rate>one.capstan.rate);
 assert.equal(Object.keys(progress(.04)).length,0);
 o.anchor='anchor';const drop=progress(.96);
 assert.ok(drop.chain&&!drop.capstan);
 o.anchor=null;progress(0);o.anchor='weigh';progress(0);progress(.85);
 o.anchor=null;s.anchored=false;progress(0);progress(0);
 assert.deepEqual(calls.map(e=>e.key),['ropeFree','anchor','ropeFree','anchor','haulLock']);
});

test('mooring on the last anchor frame lands once, while restoring a moored voyage is silent',()=>{
 const {s,d,w,calls,step}=setup();
 step();d.orders.anchor='anchor';step();
 d.ports.state.docked='a';d.orders.anchor=null;s.anchored=true;
 step();step();w.reset();step();
 assert.deepEqual(calls.map(e=>e.key),['ropeFree','anchor']);
});
