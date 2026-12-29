const test=require('node:test'),assert=require('node:assert/strict');
const Flood=require('../src/deck-flood.js'),Waves=require('../src/deck-waves.js');
const DC=require('../src/deck-damage-control.js');
const {battle}=require('./support/deck-battle.cjs');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' vs '+b);

test('same immersed panels and pressure give identical flows, transfer, trim and time to loss on both sides',()=>{
 const ships=['nemesis','raider'].map(shipId=>{
  const h=Flood.create(()=>36),sea={shipId,heave:0,roll:0,pitch:0};
  // Compare a matching cross-section. Cancel only the render lift so the
  // surface meets the same local waterline on the two test hulls.
  const water=()=>Waves.waterline+Waves.liftFor(shipId);
  for(const m of h.modules)if(m.side===1&&m.section!==2)m.grade=2;
  return {h,sea,water};
 });
 const [a,b]=ships.map(s=>s.h);
 for(let i=0;i<900&&!a.state.sinking;i++){
  for(const {h,sea,water} of ships)h.update(1/30,sea,water);
  for(const key of ['rate','total','draft','list','trim','critical'])near(a.state[key],b.state[key]);
  for(const [j,v] of a.state.water.entries())near(v,b.state.water[j]);
  for(const [j,m] of a.modules.entries())near(m.flow,b.modules[j].flow);
  assert.ok(a.state.rate<=.038+1e-9);
 }
 assert.ok(a.state.sinking&&b.state.sinking);
 for(const {h,sea,water} of ships){
  const start=h.state.total;
  h.update(1,sea,water);assert.ok(h.state.total>start&&h.state.total-start<.041);
  h.update(9.1,sea,water);assert.ok(h.state.sunk);
 }
});

test('same skill and stations share pump rates, spill thresholds, relief work and material cost',()=>{
 const h=Flood.create(()=>36),s=h.state,dc=DC.create(),hand={skills:[35,35,35,35,35,35]};
 const holes=h.modules.filter(m=>m.side===1&&m.band===2);holes.forEach(m=>m.grade=2);
 const plan=n=>dc.plan(h.modules,s,n,()=>false);
 const pumps=()=>plan(5).filter(j=>j.kind==='pump').length;
 assert.equal(plan(5).filter(j=>j.kind==='patch').length,2);
 assert.equal(plan(1).filter(j=>j.kind==='patch').length,1);
 assert.ok(!plan(0).some(j=>j.kind==='patch'));
 assert.equal(pumps(),1);h.ingress(3,1,.5);assert.equal(pumps(),2);
 near(DC.pump(s,0,hand,1),.04);near(DC.pump(s,1,hand,1),.026);
 s.drain(3,.2);assert.equal(pumps(),2);s.drain(3,.16);assert.equal(pumps(),1);
 s.pumpBonus=.2;near(DC.pump(s,0,hand,1),.048);
 let used=0;
 const pay=(key,n)=>{assert.equal(key,'timber');assert.equal(n,-1);used++;return true};
 const seal=m=>m.patched=true;
 near(dc.patch(holes[0],hand,2,pay,seal),.4);
 near(dc.patch(holes[0],{...hand},2,pay,seal),.8);
 assert.equal(used,0);
 assert.equal(dc.patch(holes[0],hand,1,()=>false,seal),null);
 assert.ok(!holes[0].patched);
 assert.equal(dc.patch(holes[0],hand,.1,pay,seal),1);
 assert.equal(dc.patch(holes[0],hand,.1,pay,seal),0);assert.equal(used,1);
});

test('same damage grades crack, breach, patch and reopen both real hulls',()=>{
 const b=battle('practice'),f=b.d.foe;
 const p=b.modules.find(m=>m.side===1&&m.band===2&&m.section===3);
 for(let j=0;j<2;j++){
  for(const grade of [1,2]){
   b.damage.hit(1,p,1);const m=f.hull.hit(1,2,3,1);
   assert.equal(p.grade,grade);assert.equal(p.grade,m.grade);
   assert.ok(!p.patched&&!m.patched);
   if(grade===2){b.damage.patch(p);f.hull.patch(m);}
  }
 }
});

test('a relief hand inherits an enemy patch and rig repairs draw from the same timber stock',()=>{
 const b=battle('practice',.05),f=b.d.foe;
 f.planks=3;const leak=f.hull.hit(1,2,2,2);
 assert.ok(b.until(()=>f.crew[7].node==='patch'&&f.crew[7].progress>.4,12));
 const before=f.crew[7].progress;f.crew[7].dead=true;
 assert.ok(b.until(()=>f.crew.some(p=>!p.dead&&p.node==='patch'&&!p.moving),12));
 const relief=f.crew.find(p=>!p.dead&&p.node==='patch');assert.ok(relief.progress>=before);
 assert.ok(b.until(()=>leak.patched,10));assert.equal(f.planks,2);
 Object.assign(f.gear.main,{hp:0,delay:0,work:0,progress:0,paid:false});
 assert.ok(b.until(()=>f.gear.main.hp===100,40));assert.equal(f.planks,0);
 Object.assign(f.gear.fore,{hp:0,delay:0,work:0,progress:0,paid:false});
 b.run(4);assert.equal(f.gear.fore.work,0);
});
