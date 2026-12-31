const test=require('node:test'),assert=require('node:assert/strict');
const {battle}=require('./support/deck-battle.cjs');
const E=require('../src/deck-enemy-crew.js'),T=require('../src/deck-tactics.js');

test('splinters injure exposed hands, the medic walks, works and consumes one dressing',()=>{
 const b=battle('practice',.05,171),f=b.d.foe,p=f.crew[1];
 E.splinters(f,p.x,1,2);assert.equal(p.hp,100);
 E.splinters(f,p.x,1,0);assert.equal(p.node,'wounded');
 b.run(.4);
 const helper=f.crew.find(c=>c.node==='medic');
 assert.ok(helper.moving);assert.equal(p.medical,0);
 assert.ok(b.until(()=>p.medical>.15,10));assert.equal(f.medicine,4);
 assert.ok(Math.hypot(p.x-helper.x,p.z-helper.z)<16);
 const partial=p.medical;E.hurt(f,helper,100);
 b.run(.05);assert.equal(p.medical,partial);
 assert.ok(b.until(()=>!p.injured,14));b.run(.2);
 assert.ok(p.bandage>0);assert.equal(p.node,'attack');
 assert.equal(f.treated,1);assert.equal(f.medicine,3);
 assert.ok(helper.dead);
});
test('an untreated enemy cannot work and a dead one cannot be revived',()=>{
 const b=battle('practice',.05),f=b.d.foe,p=f.crew[3];
 f.medicine=0;E.hurt(f,p,40);b.run(10);
 assert.equal(p.node,'wounded');assert.equal(p.medical,0);
 E.hurt(f,p,60);f.medicine=1;b.run(10);
 assert.ok(p.dead);assert.equal(p.node,'dead');assert.equal(f.medicine,1);
});
function closeBattle(){
 const b=battle('duel',.05,42),{d,s}=b,f=d.foe;
 const advance=(seconds,range=270)=>{
  for(let k=0;k<Math.round(seconds/.05);k++){
   Object.assign(f,T.offset(s,0,-range),{heading:s.heading,rate:0,speed:0,reload:30});
   b.duel.update(.05);
  }
 };
 return {b,f,advance};
}
test('enemy muskets need a target and firing arc, then aim, fire, reload and cause a real injury',()=>{
 const {b,f,advance}=closeBattle();
 for(const c of b.sim.crew)c.deck=1;
 advance(5);assert.equal(f.rifleShots,0);
 const hand=b.sim.crew.find(c=>c.id===0);hand.deck=0;
 advance(3,414);assert.equal(f.rifleShots,0);
 hand.ashore=true;advance(3);assert.equal(f.rifleShots,0);
 hand.ashore=false;advance(.85);assert.equal(f.rifleShots,0);
 advance(2);assert.ok(f.rifleShots>0);
 const n=f.rifleShots;advance(3);assert.equal(f.rifleShots,n);
 advance(44);assert.equal(f.rifleHits,1);
 assert.ok(b.rescue.state.tasks[hand.id].injured);
 assert.match(b.rescue.state.tasks[hand.id].reason,/火枪/);
});
test('taking a wound interrupts an enemy marksman, with no shot after loss of the firing arc',()=>{
 const {b,f,advance}=closeBattle();
 advance(1.55);
 const marksmen=f.crew.filter(c=>c.node==='musket');assert.equal(marksmen.length,2);
 for(const c of marksmen)E.hurt(f,c,40);
 for(let i=0;i<80;i++){
  Object.assign(f,T.offset(b.s,-340,1),{heading:b.s.heading,rate:0,speed:0});
  b.duel.update(.05);
 }
 assert.equal(f.rifleShots,0);assert.ok(marksmen.every(c=>c.injured));
});
