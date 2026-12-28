const {test}=require('node:test'),assert=require('node:assert/strict');
const {battle}=require('./support/deck-battle.cjs');
const EnemyHull=require('../src/deck-enemy-hull.js');
const Motion=require('../src/deck-motion.js');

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
test('multiple underwater openings cause progressive immersion followed by loss of manoeuvre and sinking',()=>{
 const b=battle('practice',.05),f=b.d.foe;
 for(let i=0;i<4;i++)f.hull.hit(-1,2,i,2);
 b.run(1);
 assert.ok(f.flood.rate>0&&f.flood.total>0&&f.pose.heave<f.seaPose.heave+require('../src/deck-waves.js').liftFor('raider'));
 assert.ok(!b.d.result&&!f.flood.sinking);
 assert.ok(b.until(()=>f.flood.sinking,20));assert.ok(f.flood.total>=.64);
 assert.equal(f.speed,0);assert.equal(b.d.result,null);assert.equal(f.sunk,false);
 b.run(8);assert.ok(f.sink>.7&&!b.d.result);
 b.run(3);assert.equal(f.sunk,true);assert.equal(b.d.result,'sunk');
});
test('unattended fire only admits water once it burns through a submerged panel',()=>{
 const s=Motion.create().state,f={...s};s.roughness=0;
 const hull=EnemyHull.create(f,s);hull.ignite(-1,3);
 hull.update(6);assert.equal(f.breaches,1);assert.equal(f.flood.total,0);
 for(let j=0;j<120;j++){s.time+=.1;hull.update(.1);}
 assert.equal(f.breaches,3);assert.ok(f.flood.total>0);
 assert.ok(f.scars.every(p=>p.z<0&&p.x===65));
});
