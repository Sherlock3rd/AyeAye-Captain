const {test}=require('node:test'),assert=require('node:assert/strict');
const {battle}=require('./support/deck-battle.cjs');
const EnemyHull=require('../src/deck-enemy-hull.js');
const Motion=require('../src/deck-motion.js');
const G=require('../src/deck-gunnery.js');

test('solid hull shots favour the waterline in both directions, with the original hit roll',()=>{
 const {modules}=battle(null);
 for(const ours of [true,false])for(const [ammo,expected] of [['solid',[3,3,9]],['chain',[5,5,5]],['fireball',[6,6,3]]]){
  const counts=[0,0,0];
  for(let i=0;i<15;i++){
   const draws=[.1,.97,.45,(i+.5)/15,.5];
   if(ammo==='fireball'&&i>=6)draws.push(.5);
   const a=G.aim({ours,ammo,side:1,crew:{id:0,aim:75},distance:48,limit:106,
    roughness:0,rate:0,off:0,modules,random:()=>draws.shift()});
   assert.equal(a.roll,.1);assert.equal(a.part,'hull');assert.equal(draws.length,0);
   counts[a.band]++;
  }
  assert.deepEqual(counts,expected);
 }
});

test('dry holes cannot sink the brig, even when repeatedly struck',()=>{
 const s=Motion.create().state,f={...s,east:400,heading:85};
 s.roughness=0;
 const hull=EnemyHull.create(f,s);
 for(let i=0;i<300;i++){
  hull.hit(1,0,i%5,2);s.time+=.2;hull.update(.2);
 }
 assert.equal(f.breaches,5);assert.equal(f.flood.total,0);
 assert.equal(f.sunk,false);assert.equal('hp' in f,false);
 const m=hull.hit(-1,2,3,2);
 hull.update(.1);
 assert.ok(m.flow>0&&f.flood.water[3]>f.flood.water[2]&&f.flood.list<0);
 const total=f.flood.total;hull.patch(m);hull.update(.3);
 assert.ok(Math.abs(total-f.flood.total)<1e-9);
 assert.equal(f.breaches,5);assert.equal(m.flow,0);
});
test('a carpenter must arrive to patch a hole, pumped water falls after closure',()=>{
 const b=battle('practice',.05),f=b.d.foe;
 const m=f.hull.hit(1,2,2,2);
 b.run(.1);assert.equal(f.crew[7].node,'patch');assert.ok(f.crew[7].moving);
 assert.equal(f.crew[7].work,0);assert.equal(m.patched,false);
 assert.ok(b.until(()=>m.patched,20));
 const water=f.flood.total;assert.ok(water>0&&f.flood.draft>0);
 assert.equal(f.breaches,0);assert.equal(f.scars.length,0);
 b.run(4);assert.ok(f.flood.total<water);assert.equal(f.sunk,false);
});
test('a crew with spare timber can now recover after four holes if the barrage stops',()=>{
 const b=battle('practice',.05),f=b.d.foe;
 for(let i=0;i<4;i++)f.hull.hit(-1,2,i,2);
 b.run(10);
 assert.ok(f.flood.total>.10&&f.flood.total<.38&&!f.flood.sinking);
 assert.ok(f.pose.heave<f.seaPose.heave+require('../src/deck-waves.js').liftFor('raider'));
 assert.ok(b.until(()=>f.breaches===0,16));
 const atPatch=f.flood.total;
 assert.equal(f.patched,4);assert.ok(atPatch>0);
 b.run(12);assert.ok(f.flood.total<atPatch&&!b.d.result&&!f.flood.sinking);
});
test('simultaneous waterline and upper breaches leave time for several volleys before loss of control',()=>{
 const b=battle('practice',.05),f=b.d.foe;
 f.planks=0;
 for(let band=0;band<3;band++)for(let i=0;i<5;i++)f.hull.hit(-1,band,i,2);
 let first20,peak=0;
 while(!f.flood.sinking&&b.d.elapsed<45&&!b.d.result){
  const previous=f.flood.total;
  b.step();
  if(f.flood.total>=.20)first20??=b.d.elapsed;
  peak=Math.max(peak,f.flood.rate);
  assert.ok(f.flood.total-previous<=.038*.05+1e-8);
 }
 assert.ok(peak>.02&&peak<=.038);
 assert.ok(f.flood.sinking&&f.flood.total>=.64&&b.d.elapsed-first20>12);
 assert.equal(f.speed,0);assert.equal(b.d.result,null);assert.equal(f.sunk,false);
 b.run(8);assert.ok(f.sink>.7&&!b.d.result);
 b.run(3);assert.equal(f.sunk,true);assert.equal(b.d.result,'sunk');
});
test('unattended fire only admits water once it burns through a submerged panel',()=>{
 const s=Motion.create().state,f={...s};s.roughness=0;
 const hull=EnemyHull.create(f,s);hull.ignite(-1,3);
 hull.update(8);assert.equal(f.breaches,0);assert.equal(f.fire,2);
 hull.update(4);assert.equal(f.breaches,1);assert.equal(f.flood.total,0);
 for(let j=0;j<170;j++){s.time+=.1;hull.update(.1);}
 assert.ok(f.breaches>=3);assert.ok(f.flood.total>0);
 assert.ok(f.scars.every(p=>p.z<0));
 assert.equal(f.modules.filter(m=>m.section===3&&m.burned).length,3);
 assert.ok(!f.fires.some(p=>p.deck===2&&p.section===3));
});
test('a shot opens its own planks, repairs stop that stream, and the opposite side survives',()=>{
 const s=Motion.create().state,f={...s};s.roughness=0;
 const h=EnemyHull.create(f,s);
 const p=h.hit(-1,2,2,2,12);
 assert.equal(p.x,322);assert.equal(f.scars[0].x,12);
 h.update(.15);assert.ok(p.flow>0);
 h.hit(-1,2,2,2,-9);
 assert.equal(p.x,322);assert.equal(f.breaches,1);
 const far=h.hit(1,2,2,2,-12);
 h.patch(p);h.update(.1);
 assert.ok(p.patched&&!p.flow&&far.flow>0);assert.equal(f.breaches,1);
 h.hit(-1,2,2,1,-9);assert.ok(!p.patched&&p.grade===1);
 assert.equal(p.x,301);assert.equal(f.breaches,1);
});
test('water keeps entering during foundering and a serializable wreck stays at its final bearing',()=>{
 const b=battle('practice',.05),f=b.d.foe;
 f.planks=0;
 for(let i=0;i<4;i++)f.hull.hit(-1,2,i,2);
 assert.ok(b.until(()=>f.flood.sinking,42));
 const start=f.flood.total,place=[f.north,f.east,f.heading];
 b.run(.5);assert.ok(f.flood.total>start&&f.flood.rate>0);
 assert.ok(f.flood.total-start<.025,'no instantaneous surge when steering is lost');
 b.run(10);assert.equal(b.d.result,'sunk');assert.equal(f.flood.rate,0);
 assert.equal(f.modules.some(m=>m.flow),false);
 const snapshot=f.hull.wreck();
 assert.deepEqual([snapshot.north,snapshot.east,snapshot.heading],place);
 assert.ok(snapshot.pose.roll<-.7&&snapshot.pose.heave<=-200);
 assert.ok(!snapshot.crew&&!snapshot.traffic&&!snapshot.hull);
 assert.deepEqual(JSON.parse(JSON.stringify(snapshot)),snapshot);
 const immutable=JSON.stringify(snapshot);f.modules[0].grade=1;f.pose.roll=0;
 b.duel.reset();b.duel.start('duel');
 assert.equal(JSON.stringify(snapshot),immutable);
});
