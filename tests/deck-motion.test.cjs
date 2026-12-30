const test=require('node:test');
const assert=require('node:assert/strict');
const {create}=require('../src/deck-motion.js');
const waves=require('../src/deck-waves.js');

test('boarding keeps the anchored wave field and hull moving at normal speed without sailing',()=>{
  const boarding=create(),reference=create();
  for(const m of [boarding,reference]){
    m.setAnchor(true);
    m.setSea(5);
    m.update(8);
  }
  const s=boarding.state,r=reference.state;
  const voyage=()=>[s.time,s.weatherTime,s.distance,s.travel,s.north,s.east,s.waveX,s.waveZ,s.rain,s.roughness];
  const start=voyage(),before=structuredClone(s);
  for(const dt of [0,NaN,-1,Infinity])boarding.updateSea(dt);
  assert.deepEqual(s,before);
  for(const dt of [.5,1.25,4.25]){
    boarding.updateSea(dt);
    reference.update(dt);
    assert.deepEqual(voyage(),start);
    assert.deepEqual(s.phase,r.phase);
    assert.deepEqual(waves.params(s).front,waves.params(r).front);
    for(const field of ['roll','pitch','heave'])assert.ok(Math.abs(s[field]-r[field])<1e-6);
    assert.ok(Math.abs(waves.surface(s,332,67)-waves.surface(r,332,67))<1e-5);
  }
  assert.notDeepEqual(s.phase,before.phase);
  boarding.update(.25);reference.update(.25);
  assert.ok(Math.abs(waves.time(s)-r.time)<1e-8);
  assert.deepEqual(s.phase,r.phase);
});

test('full sail starts moving, distance uses knots and hours, zero time freezes waves',()=>{
  const m=create(),s=m.state;
  assert.equal(s.sea,0);
  assert.equal(s.sail,1);
  assert.equal(s.speed,16);
  m.update(45);
  assert.ok(Math.abs(s.distance-s.speed*45/3600)<1e-9);
  assert.ok(Math.abs(s.travel-s.speed*45*5.4)<1e-8);
  const snapshot=structuredClone(s);
  for(const dt of [0,NaN,-1,Infinity]) m.update(dt);
  assert.deepEqual(s,snapshot);
});

test('reefing and furling take time, hull coasts to a stop and accelerates again',()=>{
  const m=create(),s=m.state;
  const full=s.speed;
  m.setSail(.5);
  m.update(.25);
  assert.equal(s.targetSail,.5);
  assert.ok(s.sail>.5 && s.sail<1 && s.speed<full);
  m.update(10);
  assert.equal(s.sail,.5);
  assert.ok(s.speed>full*.5 && s.speed<full*.65);
  m.setSail(0);
  m.update(1);
  assert.equal(s.sail,0);
  assert.ok(s.speed>0);
  m.update(10);
  const stopped=structuredClone(s);
  assert.equal(stopped.speed,0);
  m.update(5);
  assert.equal(stopped.distance,s.distance);
  assert.notDeepEqual(stopped.phase,s.phase);
  m.setSail(1);
  m.update(2);
  assert.equal(s.sail,1);
  assert.ok(s.speed>0 && s.speed<full);
  m.update(15);
  assert.ok(s.speed>full*.99);
});

test('increasing sea states progressively slow the ship and increase bounded oscillation',()=>{
  const results=[0,1,2].map(sea=>{
    const m=create(),s=m.state;
    m.setSea(sea);
    assert.equal(s.sea,sea);
    m.update(.25);
    assert.ok(s.roughness<=.14);
    m.update(12);
    assert.equal(s.roughness,sea/2);
    const peak={roll:0,pitch:0,heave:0};
    for(let i=0;i<1800;i++){
      m.update(1/30);
      for(const axis in peak) peak[axis]=Math.max(peak[axis],Math.abs(s[axis]));
    }
    assert.ok(peak.roll<.14 && peak.pitch<.04 && peak.heave<8);
    const speed=s.speed;
    m.setSea(0);
    m.update(16);
    assert.equal(s.roughness,0);
    assert.ok(s.speed>=7.19);
    return {speed,...peak};
  });
  const [calm,swell,storm]=results;
  assert.ok(calm.speed>swell.speed && swell.speed>storm.speed);
  for(const axis of ['roll','pitch','heave']) {
    assert.ok(calm[axis]*3<swell[axis] && swell[axis]*1.5<storm[axis]);
  }
});

test('damaged sails reduce attainable speed, including complete propulsion loss',()=>{
  const m=create(),base=m.state.speed;
  m.update(15,.4);
  assert.ok(Math.abs(m.state.speed-base*.4)<.001);
  m.update(15,-.5);
  assert.equal(m.state.speed,0);
  m.update(16,1);
  assert.ok(m.state.speed>base*.99);
});

test('speed, drift and surface phase agree at 30 and 60 FPS after combined orders',()=>{
  const run=fps=>{
    const m=create();
    m.setSea(2);
    m.setSail(.5);
    for(let i=0;i<9*fps;i++) m.update(1/fps,.8);
    return m.state;
  };
  assert.deepEqual(run(30),run(60));
});
