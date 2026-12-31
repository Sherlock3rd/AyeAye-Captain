const {test}=require('node:test');
const assert=require('node:assert/strict');
const Routes=require('../src/deck-routes.js');
const Wind=require('../src/deck-wind.js');
const Rescue=require('../src/deck-rescue.js');
const Roster=require('../src/deck-roster.js');
const sea={sea:0,time:0,roughness:0,sail:1,targetSail:1};

test('Six fixed leads, three independent pull orders and original trim rates in both directions',()=>{
  const w=Wind.create();
  assert.equal(new Set(Routes.braces.map(b=>[b.drumX,b.drumZ].join('/'))).size,6);
  for(const bearing of [90,270]){
    w.setDirection(bearing);w.update(5,sea);
    assert.equal(w.jobs.length,3);
    for(const y of w.state.yards){
      const j=w.jobs.find(t=>t.id===y.id);
      const side=(bearing===90?1:-1)*(y.id==='aft'?1:-1);
      assert.equal(j.side,side);
      assert.ok(j.reason.includes(side>0?'右舷':'左舷'));
      assert.equal(y.stations.length,2);
      assert.equal(y.station.side,side);
      assert.deepEqual([j.deck,j.x,j.z],[0,y.station.drumX,24*side]);
      const start=y.angle,rate=y.id==='main'?20:26;
      w.pull(y.id,.5);
      assert.ok(Math.abs(Math.abs(y.angle-start)-rate*.5)<1e-8);
      w.pull(y.id,10);
      assert.equal(y.angle,y.target);
    }
  }
  assert.equal(w.jobs.length,0);
  w.setDirection(90);w.update(5,{...sea,shipMasts:['main','fore'],gear:{fore:{hp:0}}});
  assert.deepEqual(w.jobs.map(j=>j.id),['main']);
});

for(const id of ['main','fore','aft'])test(id+' hauler changes side on a reversal and cannot trim mid-crossing',()=>{
  const sim=Routes.create(Roster.fresh().crew,undefined,{capstan:true});
  sim.addCaptain();sim.addHelmsman();sim.enlist(Roster.reserve());
  const w=Wind.create(),ai=Rescue.create(sim);
  const yard=w.state.yards.find(y=>y.id===id),tasks=ai.state.tasks;
  const ship={...sea,shipMasts:[id]},water=[0,0,0,0,0];
  const tick=()=>{sim.update(.025);ai.update(.025,[],{water},{state:{firePoints:[]}},w)};
  const working=()=>tasks.findIndex(t=>t.kind==='trim'&&t.working);
  const waitForHand=()=>{
    for(let i=0;i<480&&working()<0;i++)tick();
    assert.notEqual(working(),-1);
    return working();
  };
  w.setDirection(90);w.update(5,ship);
  const a=waitForHand(),c=sim.crew[a],from=c.z;
  assert.equal(from,yard.station.z);
  const before=yard.angle;
  w.setDirection(270);w.update(5,ship);
  tick();
  assert.equal(yard.angle,before);
  assert.equal(tasks[a].z,-from);
  assert.equal(tasks[a].working,false);
  let crossed=false;
  for(let i=0;i<160&&working()<0;i++){
    assert.equal(yard.angle,before);
    if(Math.abs(c.z)<2)crossed=true;
    tick();
  }
  assert.ok(crossed);
  assert.equal(working(),a);
  assert.deepEqual([c.x,c.z,c.deck,c.moving],[yard.station.x,-from,0,false]);
  assert.ok(yard.angle<before);
  for(let i=0;i<240;i++)tick();
  assert.equal(yard.angle,yard.target);
  assert.equal(working(),-1);
});
