const test=require('node:test'),assert=require('node:assert/strict');
const {battle}=require('./support/deck-battle.cjs');
const Fire=require('../src/deck-fire.js');
const find=(modules,k=0,i=2)=>modules.find(m=>m.side===1&&m.band===k&&m.section===i);
function pair(){
 const b=battle('practice',.05,171),f=b.d.foe;
 const ignite=(k,i)=>[b.damage.ignite(find(b.modules,k,i)),f.hull.ignite(1,i,k)];
 const step=dt=>{b.damage.update(dt);f.hull.update(dt)};
 const fires=()=>[b.damage.state.firePoints,f.fires].map(a=>Array.from(a,p=>[p.deck,p.section,+p.age.toFixed(3)]));
 const same=()=>{const [a,c]=fires();assert.deepEqual(a,c);return a};
 return {b,f,ignite,step,same};
}
test('two independent ignition clocks on each hull, early dousing and real planking at the correct height',()=>{
 const {b,f,ignite,step,same}=pair();
 assert.deepEqual(ignite(0,2),[true,true]);step(7);
 assert.deepEqual(ignite(0,4),[true,true]);step(1);
 assert.deepEqual(same(),[[0,2,8],[0,4,1],[1,2,0]]);
 b.damage.extinguish(b.damage.state.firePoints[1].id);f.hull.extinguish(f.fires[1]);
 step(4);
 assert.deepEqual(same(),[[0,2,12],[1,2,4]]);
 assert.equal(f.flood.total,0);
 for(const modules of [b.modules,f.modules]){
  const holes=modules.filter(p=>p.grade===2);
  assert.equal(holes.length,1);assert.equal(holes[0],find(modules));assert.ok(holes[0].burned);
  assert.equal(holes[0].flow,0);
 }
 b.damage.extinguish();for(const p of f.fires.slice())f.hull.extinguish(p);
 step(40);assert.deepEqual(same(),[]);
 assert.equal(b.damage.state.burned,1);assert.equal(f.breaches,1);
 assert.ok(b.damage.patch(find(b.modules)));f.hull.patch(find(f.modules));
 assert.equal(b.damage.state.burned,0);assert.equal(f.breaches,0);
});
test('bilge water only douses the flooded deck and bay and prevents relighting while wet',()=>{
 const {b,f,ignite,step,same}=pair();
 for(const k of [0,1,2])ignite(k,2);
 ignite(2,4);
 for(const h of [b.flooding,f.hull.flooding])h.ingress(2,1,.25);
 step(.02);
 assert.deepEqual(same().map(([k,i])=>[k,i]),[[0,2],[1,2],[2,4]]);
 assert.deepEqual(ignite(2,2),[false,false]);
 for(const h of [b.flooding,f.hull.flooding])h.ingress(2,1,.53);
 step(.02);
 assert.deepEqual(same().map(([k,i])=>[k,i]),[[0,2],[2,4]]);
 assert.deepEqual(ignite(1,2),[false,false]);
 for(const water of [b.flood,f.flood])water.drain(2,1);
 assert.deepEqual(ignite(1,2),[true,true]);
 assert.deepEqual(ignite(2,2),[true,true]);
 assert.equal(Fire.fill(1,.55),0);assert.equal(Fire.fill(2,.55),1);
});
test('the first actual stream puts out the hold fire without sealing its burned hole',()=>{
 const {b,f,ignite,step}=pair();
 b.s.roughness=0;ignite(2,2);step(12);
 for(const m of [find(b.modules,2),find(f.modules,2)])assert.ok(m.burned&&m.grade===2&&!m.patched);
 for(let i=0;i<20;i++){b.s.time+=.05;b.flooding.update(.05,b.s);step(.05)}
 for(const [water,modules,fires] of [[b.flood,b.modules,b.damage.state.firePoints],[f.flood,f.modules,f.fires]]){
  assert.ok(water.water[2]>0&&water.total<.1&&!water.sinking);
  assert.ok(find(modules,2).flow>0);
  assert.ok(!fires.some(p=>p.deck===2&&p.section===2));
  assert.ok(fires.some(p=>p.deck===1&&p.section===2));
 }
 b.damage.patch(find(b.modules,2));f.hull.patch(find(f.modules,2));
 assert.equal(find(b.modules,2).flow,0);assert.equal(find(f.modules,2).flow,0);
});
test('save/restore preserves time to burn-through, galley lesson stays contained, wet sites never reignite',()=>{
 const {b}=pair();
 b.damage.igniteGalley();b.damage.ignite(find(b.modules));b.damage.update(10);
 const stored=structuredClone(b.damage.snapshot());
 b.damage.repair();b.damage.restoreSnapshot(stored);
 b.damage.update(1);assert.equal(b.damage.state.burned,0);
 b.damage.update(1);assert.equal(b.damage.state.burned,1);
 assert.ok(!find(b.modules,2).burned);
 b.flooding.ingress(2,1,.8);b.damage.restoreSnapshot(stored);
 assert.ok(b.damage.state.firePoints.every(f=>f.deck===0));
 b.damage.repair();assert.ok(b.modules.every(m=>!m.burned));
});
test('a sailor caught in a sustained fire can be treated after the fire party arrives on both ships',()=>{
 const {b,f}=pair();
 b.rescue.setEnabled(false);
 b.run(2);
 const p=f.crew[1],side=f.gunSide;
 const id=0,c=b.sim.crew[id];
 b.sim.order(id,0,226,24);
 assert.ok(b.until(()=>c.deck===0&&!c.moving&&Math.abs(c.x-226)<4,12));
 b.damage.ignite(find(b.modules,0,1));
 // Keep the four emergency hands busy/off duty until the gunner is hurt.
 const hands=f.crew.slice(4);
 for(const h of hands)h.injured=true;
 f.medicine=0;
 f.hull.ignite(side,1);
 b.run(7.9);
 assert.ok(b.rescue.state.tasks[id].injured,b.rescue.state.tasks[id].reason);
 assert.ok(p.burned&&p.injured&&p.hp<100,JSON.stringify([p.node,p.x,p.z,p.burn,side,f.gunSide]));
 assert.ok(!f.crew[0].burned);
 for(const h of hands)h.injured=false;
 f.medicine=4;b.rescue.setEnabled(true);
 const seen=new Set();
 assert.ok(b.until(()=>{
  for(const a of f.crew)seen.add(a.node);
  return !p.injured&&!b.rescue.state.tasks[id].injured;
 },40));
 assert.ok(seen.has('fire')&&seen.has('medic'));
 assert.equal(p.hp,100);assert.equal(f.medicine,3);
});
