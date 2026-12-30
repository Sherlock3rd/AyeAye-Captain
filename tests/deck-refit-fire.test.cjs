const test=require('node:test'),assert=require('node:assert/strict');
const {battle}=require('./support/deck-battle.cjs');
const Fire=require('../src/deck-fire.js');
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,actual+' vs '+expected);
function fixture(){
 const b=battle('practice');
 const panel=(side,band,section)=>b.modules.find(m=>m.side===side&&m.band===band&&m.section===section);
 return {...b,panel,ship:b.damage,state:b.damage.state};
}
const guards=(state,level=6)=>Object.assign(state,{fireGuard:level*.06,burnGuard:level*.08});

test('each refit level delays both spread events and the single local burn-through without delaying exposed crew',()=>{
 const {ship,state,panel,modules}=fixture(),p=panel(-1,0,2);
 for(let level=0;level<=6;level++){
  ship.repair();guards(state,level);
  const first=8/(1-state.fireGuard),second=16/(1-state.fireGuard),hole=12/(1-state.burnGuard);
  assert.ok(ship.ignite(p));ship.update(4);
  const f=state.firePoints[0];
  assert.equal(Fire.nearby(f,state.firePoints).id,f.id);
  ship.update(first-4-.001);assert.equal(state.fires,1);
  ship.update(.001);assert.equal(state.fires,2);
  const [source,child]=state.firePoints;
  near(source.age,first);near(child.age,0);assert.equal(child.deck,1);
  assert.equal(child.section,2);assert.ok(child.z<0);
  ship.update(hole-first-.001);assert.equal(p.grade,0);
  ship.update(.001);assert.equal(p.grade,2);assert.ok(p.burned);
  assert.equal(state.cracks,0);assert.equal(state.burned,1);
  assert.ok(modules.every(m=>m===p||m.grade===0));
  ship.update(second-hole-.001);assert.equal(state.fires,2);
  ship.update(.001);assert.equal(state.fires,4);
  const points=state.firePoints;
  assert.ok(points.some(q=>q.deck===0&&q.section===1));
  assert.ok(points.some(q=>q.deck===2&&q.section===2));
  near(points[0].age,second);near(points[1].age,first);
  assert.equal(state.breaches,1);assert.equal(state.repairCost,4*12+24);
 }
});

test('refits do not protect the opposing hull or turn a local burn into a projectile or a whole-ship loss',()=>{
 const {ship,state,d,panel,flood}=fixture(),p=panel(1,0,2),enemy=d.foe;
 guards(state);state.hullGuard=.48;
 ship.restoreSnapshot({...ship.snapshot(),guardSeed:0});
 const before=ship.snapshot();
 assert.ok(ship.ignite(p));assert.ok(enemy.hull.ignite(1,2,0));
 for(const dt of [8,4]){
  ship.update(dt);enemy.hull.update(dt);
  assert.equal(state.fires,1);assert.equal(enemy.fire,2);
 }
 assert.equal(enemy.breaches,1);assert.equal(p.grade,0);
 ship.update(12/.52-12);
 assert.equal(p.grade,2);assert.equal(state.burned,1);assert.equal(flood.total,0);
 assert.equal(ship.snapshot().seed,before.seed);assert.equal(ship.snapshot().guardSeed,0);
 assert.ok(!('health' in state)&&!('hp' in state));
 ship.extinguish();assert.equal(state.repairCost,24);assert.ok(ship.patch(p));
 assert.equal(state.burned,0);ship.hit(1,p,2);
 assert.equal(p.grade,1);assert.ok(!p.patched&&!p.burned);
 assert.notEqual(ship.snapshot().guardSeed,0);
});

test('spread and burn protection are independent, even when burn-through falls before the first or after the second spread',()=>{
 const {ship,state,panel}=fixture(),p=panel(1,0,2);
 state.fireGuard=.36;ship.ignite(p);ship.update(12);
 assert.equal(p.grade,2);assert.equal(state.fires,1);
 ship.update(.5);assert.equal(state.fires,2);
 ship.repair();state.fireGuard=0;state.burnGuard=.48;
 ship.ignite(p);ship.update(16);
 assert.equal(p.grade,0);assert.equal(state.fires,4);
 ship.update(12/.52-16);assert.equal(p.grade,2);assert.equal(state.burned,1);
});

test('changes in fire resistance affect only future progress and both clocks survive a JSON round trip',()=>{
 const {ship,state,panel}=fixture(),p=panel(1,0,2);
 ship.ignite(p);ship.update(4);guards(state);ship.update(5);
 const saved=JSON.parse(JSON.stringify(ship.snapshot())),f=saved.fires[0];
 near(f.age,9);near(f.spread,7.2);near(f.burn,6.6);
 ship.repair();ship.restoreSnapshot(saved);
 ship.update(1.249);assert.equal(state.fires,1);
 ship.update(.001);assert.equal(state.fires,2);
 near(state.firePoints[0].age,10.25);
 guards(state,0);
 const untilHole=12-4-6.25*.52;
 ship.update(untilHole-.001);assert.equal(p.grade,0);
 ship.update(.001);assert.equal(p.grade,2);assert.ok(p.burned);
 ship.update(8-untilHole);assert.equal(state.fires,4);
 near(f.age,9);near(f.spread,7.2);near(f.burn,6.6);
});

test('a live pre-refit checkpoint keeps elapsed progress and never repeats a spent ignition or breach',()=>{
 const {ship,state,panel}=fixture(),p=panel(1,0,2);
 ship.ignite(p);ship.update(10);
 const legacy=ship.snapshot();
 for(const f of legacy.fires){delete f.burn;delete f.spread;}
 ship.repair();guards(state);ship.restoreSnapshot(legacy);
 ship.update(2/.52-.001);assert.equal(state.fires,2);assert.equal(p.grade,0);
 ship.update(.001);assert.equal(p.grade,2);assert.equal(state.fires,2);
 assert.ok(ship.patch(p));const updated=ship.snapshot();
 ship.restoreSnapshot(updated);ship.update(50);
 assert.ok(p.patched);assert.equal(p.grade,2);
 assert.equal(state.firePoints.filter(f=>f.deck===1&&f.section===2).length,1);
});

test('an earlier refit save retains per-fire heat without inheriting a ship-wide spread timer',()=>{
 const {ship,state,panel}=fixture(),p=panel(1,0,3);
 guards(state);ship.ignite(p);ship.update(7.5);
 const old=ship.snapshot();
 old.spread=13.99;delete old.fires[0].spread;
 near(old.fires[0].burn,3.9);
 ship.repair();ship.restoreSnapshot(old);
 const delay=.5/.64;
 ship.update(delay-.001);assert.equal(state.fires,1);
 ship.update(.001);assert.equal(state.fires,2);
 ship.update((12-3.9)/.52-delay-.001);assert.equal(p.grade,0);
 ship.update(.001);assert.equal(p.grade,2);assert.ok(p.burned);
 near(old.fires[0].burn,3.9);
});

test('staggered fires, suppressed smoke, nearby flooding and the contained kitchen lesson keep separate outcomes',()=>{
 const {ship,state,panel,modules,flooding}=fixture();
 guards(state);const lesson=ship.igniteGalley();assert.ok(lesson);
 ship.update(100);assert.ok(modules.every(p=>p.grade===0));assert.equal(state.fires,1);
 const port=panel(-1,0,1),starboard=panel(1,0,1);
 ship.ignite(port);ship.update(5);ship.ignite(starboard);
 const [,a,b]=state.firePoints;ship.update(7.5);
 assert.equal(state.fires,4);near(state.firePoints[2].age,7.5);
 ship.update(4.999);assert.ok(ship.extinguish(b.id));ship.update(.1);
 assert.equal(state.fires,3);assert.ok(ship.snapshot().fires.some(f=>f.id===b.id&&f.cool!==null));
 ship.update(6);assert.equal(port.grade,2);assert.equal(starboard.grade,0);
 assert.ok(ship.extinguish(a.id));assert.ok(ship.extinguish(lesson));ship.extinguish();
 assert.equal(state.burned,1);
 ship.repair();const low=panel(1,2,3);assert.ok(ship.ignite(low));
 ship.update(12/.52);assert.ok(low.burned);
 flooding.update(.1,{roll:0,pitch:0,heave:0,shipId:'nemesis'},()=>-72);
 ship.update(.05);
 assert.ok(low.flow>0);assert.equal(ship.ignite(low),false);
 assert.ok(state.firePoints.every(f=>f.deck!==2));
 assert.ok(state.firePoints.some(f=>f.deck===1&&f.section===3));
 const saved=ship.snapshot();ship.restoreSnapshot(saved);assert.equal(ship.ignite(low),false);
});

test('fast-forward and fractional steps give identical ignition order, breach locations and child ages',()=>{
 function run(level,count){
  const fires=[],holes=[];
  const spark=(side,deck,section)=>{
   if(!Fire.canLight(fires,null,side,deck,section))return false;
   fires.push({side,deck,section,age:0});return true;
  };
  spark(-1,0,3);spark(1,1,1);
  for(let i=0;i<count;i++)Fire.advance(fires,49.75/count,null,spark,(...site)=>holes.push(site),guards({},level));
  assert.equal(fires.length,6);assert.equal(holes.length,6);
  return {holes,times:fires.map(p=>[p.side,p.deck,p.section,...[p.age,p.spread,p.burn].map(t=>Math.round(t*1e6))])};
 }
 for(let level=0;level<=6;level++)assert.deepEqual(run(level,1),run(level,995));
});

test('hull hardness remains a deterministic impact-only roll across repairs, guard levels and old saves',()=>{
 const {ship,state,panel}=fixture(),p=panel(-1,2,3);
 const fresh=ship.snapshot();assert.ok(!('guardSeed' in fresh));
 for(const bad of ['0',null,-1,1.5,0x100000000]){
  ship.restoreSnapshot({...fresh,guardSeed:bad});
  assert.ok(!('guardSeed' in ship.snapshot()));
 }
 for(const chance of [0,.16,.24,.48]){
  state.hullGuard=chance;ship.repair();ship.restoreSnapshot({...fresh,guardSeed:0});
  ship.hit(-1,p,2);assert.equal(p.grade,chance>=.24?1:2);
  const roll=ship.snapshot().guardSeed;assert.equal(roll===0,chance===0);
  ship.hit(-1,p,2);assert.equal(p.grade,2);assert.equal(ship.snapshot().guardSeed,roll);
  assert.ok(ship.patch(p));ship.hit(-1,p,1);
  assert.equal(p.grade,1);assert.equal(ship.snapshot().guardSeed,roll);
 }
});
