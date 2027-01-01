const test=require('node:test'),assert=require('node:assert/strict');
const Routes=require('../src/deck-routes'),Helm=require('../src/deck-helm'),Wind=require('../src/deck-wind');
const Motion=require('../src/deck-motion'),Rescue=require('../src/deck-rescue'),Waves=require('../src/deck-waves');
const {fresh}=require('../src/deck-roster');
function setup(fps=30){
  const sim=Routes.create(fresh().crew,(k,x)=>k===-1?[x>119&&x<136?-6:-28,28]:[-26,26]);
  const calls=[],helm=Helm.create(sim,(id,key)=>calls.push([id,key])),h=helm.state;
  const motion=Motion.create(),wind=Wind.create(),rescue=Rescue.create(sim),s=motion.state,w=wind.state;
  const flood={water:[0,0,0,0,0],total:0,sinking:false};
  const run=(time,input=0)=>{
    const dt=1/fps;
    for(let i=0;i<Math.round(time*fps);i++){
      sim.update(dt);helm.update(dt,input,s,flood.sinking);
      s.heading=h.heading;
      wind.update(dt,s);motion.update(dt,1,w);
      rescue.update(dt,[],flood,{state:{firePoints:[]}},wind);
    }
  };
  return {sim,helm,h,s,w,motion,wind,rescue,run,calls,flood,c:sim.crew[6],mate:sim.crew[7]};
}
test('The watch changes only at the wheel, with both keepers walking and no input before arrival',()=>{
  const {sim,helm,h,s,run,c,mate,calls}=setup();
  assert.equal(h.owner,7);assert.equal(sim.crew.length,8);
  assert.equal(sim.takeStair(1,7),null);assert.equal(sim.order(7,1,300),null);
  assert.ok(helm.approach());run(2,1);
  assert.equal(h.heading,0);assert.ok(c.moving);assert.ok(!h.engaged);
  run(4);assert.ok(h.engaged);assert.equal(h.owner,6);
  assert.equal(c.deck,-1);assert.equal(c.x,118);assert.equal(c.z,-22);
  assert.ok(mate.x<105);assert.deepEqual(calls,[[6,'takeover']]);
  run(3,1);helm.release();run(1);
  assert.equal(h.owner,7);assert.equal(mate.x,118);assert.equal(c.z,0);
  assert.ok(s.heading>20);run(12,-1);
  assert.ok(Math.abs(h.rate)<.03);assert.ok(Math.abs(h.heading-h.course)<.1);
  assert.deepEqual(calls.at(-1),[7,'helm']);
});
test('Walking up to the wheel works without G and cancelling the path mid-stair gives no control',()=>{
  const {sim,helm,h,c,run}=setup();
  helm.approach();run(2.6);assert.ok(c.climbing);helm.release();run(3);
  assert.ok(!h.engaged);assert.ok(!c.climbing);
  sim.order(6,-1,116,-19);run(4);assert.equal(h.owner,6);
  sim.takeStair(1);run(4);assert.equal(h.owner,7);
  assert.equal(c.deck,0);
});
test('Yaw builds, coasts and reverses with inertia, changing the relative bearing together with the hull',()=>{
  const {helm,h,s,w,wind,rescue,run}=setup();
  helm.approach();run(6);run(.2,1);
  assert.ok(h.rudder>0&&h.rudder<35&&h.rate>0&&h.rate<2);
  run(3.8,1);
  const before=h.heading;assert.ok(before>32&&before<68);
  assert.equal(w.world,225);assert.ok(Math.abs(Wind.delta(w.bearing,225-h.heading))<1e-8);
  assert.ok(rescue.state.tasks.some(t=>t.kind==='trim'));
  const snapshot=structuredClone(h);helm.update(0,-1,s);assert.deepEqual(h,snapshot);
  run(.6);assert.equal(h.rudder,0);assert.ok(h.rate>3&&h.heading>before);
  run(.2,-1);assert.ok(h.rudder<0&&h.rate>0);
  run(2,-1);assert.ok(h.rate<-1);
  run(30);
  assert.ok(w.yards.every(y=>!y.unfinished&&Math.abs(y.angle-y.target)<=4.1));
  assert.ok(w.trim>.99);
  wind.setDirection(90);run(4);
  assert.ok(Math.abs(Wind.delta(w.bearing,90))<.05);
  assert.ok(Math.abs(Wind.delta(w.source,h.heading+90))<.05);
});
test('Heading wraps at north, the sea stays in world coordinates, and anchoring arrests motion',()=>{
  const {helm,h,s,w,run,motion,flood}=setup();
  helm.approach();run(6);run(2,-1);
  assert.ok(h.heading>325&&h.heading<360);assert.ok(s.east<0&&s.north>0);
  assert.equal(w.world,225);assert.ok(Math.abs(s.windTurn)<1e-6);
  const a=h.heading*Math.PI/180,dx=35,dz=22;
  const aligned={...s,heading:0};
  assert.ok(Math.abs(Waves.sample(s,dx,dz)-Waves.sample(aligned,dx*Math.cos(a)-dz*Math.sin(a),dx*Math.sin(a)+dz*Math.cos(a)))<.001);
  motion.setAnchor(true);run(6,1);
  const frozen=[h.heading,s.distance,s.north,s.east];run(5,1);
  assert.equal(s.speed,0);assert.deepEqual([h.heading,s.distance,s.north,s.east],frozen);
  motion.setAnchor(false);run(5,1);assert.ok(s.distance>frozen[1]);assert.ok(h.heading<90);
  flood.sinking=true;run(.5);assert.equal(h.owner,null);assert.equal(h.rate,0);
});
test('The same turn at 30 and 60 FPS yields a close course and consistent speed',()=>{
  const testRun=fps=>{const x=setup(fps);x.helm.approach();x.run(6);x.run(3,1);x.run(4);return x.s};
  const a=testRun(30),b=testRun(60);
  assert.ok(Math.abs(a.heading-b.heading)<.3&&Math.abs(a.speed-b.speed)<.1);
});
test('At equal canvas, weather and trim, a tailwind beats either beam wind, then a headwind',()=>{
  const speed=dir=>{
    const w=Wind.create(),m=Motion.create();
    w.setDirection(dir);
    for(let i=0;i<900;i++){
      w.update(1/30,m.state);for(const j of w.jobs)w.pull(j.id,1/30);
      m.update(1/30,1,w.state);
    }
    return m.state.speed;
  };
  const full=speed(180),beam=speed(90),against=speed(0);
  assert.ok(full>beam&&beam>against&&against===0);
  assert.ok(Math.abs(beam-speed(270))<.02);
});

test('the relieved pilot uses the stairs both ways and can turn back mid-flight',()=>{
 for(const early of [false,true]){
  const {sim,helm,h,run,mate}=setup();
  assert.equal(helm.guard(-1),null);
  helm.startAtWheel();
  const at=helm.guard(-1);assert.equal(at.deck,0);assert.ok(at.z<0);
  assert.equal(sim.order(7,2,200),null);
  let stair=false;
  for(let i=0;i<200&&mate.moving;i++){
   const prev={...mate};
   run(1/30);
   assert.ok(Math.hypot(mate.x-prev.x,mate.z-prev.z,mate.y-prev.y)<2);
   if(mate.climbing){stair=true;if(early)break;}
  }
  assert.ok(stair);
  if(!early){assert.equal(mate.deck,0);assert.equal(mate.x,at.x);assert.equal(mate.z,at.z);}
  assert.equal(h.owner,6);
  helm.release();run(.1);assert.equal(h.owner,null);
  run(7);
  assert.equal(h.owner,7);assert.equal(mate.deck,-1);assert.equal(mate.z,-22);assert.equal(mate.x,118);
  assert.ok(!mate.climbing&&!mate.path.length);
 }
});
