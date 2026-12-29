const test=require('node:test'),assert=require('node:assert/strict');
const {battle}=require('./support/deck-battle.cjs');
const G=require('../src/deck-guns.js'),E=require('../src/deck-enemy-crew.js'),T=require('../src/deck-tactics.js');

// Keep the two ships on a parallel course, leaving the actual crew,
// readiness, injury, ammunition and fire-control code in charge.
function duel(){
 const b=battle('duel',.05,176),f=b.d.foe;
 function advance(seconds,side,reload){
  for(let i=0;i<Math.round(seconds/.05);i++){
   Object.assign(f,T.offset(b.s,0,-side*515),{speed:0,heading:b.s.heading,rate:0});
   if(reload!==undefined)f.reload=reload;
   b.duel.update(.05);
  }
 }
 return {b,f,advance,shots:()=>b.d.shots.filter(q=>!q.ours)};
}
for(const side of [-1,1])test('every round has its own gunner behind the correct breech, side '+side,()=>{
 const {f,advance,shots}=duel();
 advance(8,side,6);advance(.1,side,2.65);advance(.05,side,0);
 assert.equal(shots().length,4);
 const seen=new Set();
 for(const q of shots()){
  const g=G.ship.find(g=>g.key===q.gun),p=f.crew[q.aim.shooter],m=G.enemyMuzzle(g);
  assert.equal(g.side,side);assert.equal(p.id,g.gunner);seen.add(p.id);
  assert.equal(p.attacks,1);assert.ok(p.gunKick>0);
  assert.equal(p.deck,g.deck);assert.equal(p.x,m.x);assert.equal((m.z-p.z)*side,35);
  assert.ok(G.enemyReady(g,p));
  for(const wrong of [{moving:true},{dead:true},{injured:true},{hp:0},{node:'medic'},
   {deck:1-g.deck},{x:p.x+10},{z:-p.z},{gunKey:null},{heading:p.heading+Math.PI}]){
   assert.equal(G.enemyReady(g,{...p,...wrong}),false,JSON.stringify(wrong));
  }
 }
 assert.equal(seen.size,4);
});
test('changing sides cannot fire a ready broadside until the crew crosses the ship',()=>{
 const {f,advance,shots}=duel();
 advance(8,1,6);advance(.1,1,2.65);
 f.reload=0;
 advance(.5,-1);assert.equal(f.bursts,0);assert.equal(shots().length,0);
 advance(1.15,-1);assert.equal(f.bursts,1);
 // The upper pair reaches its breeches just before the lower pair.
 assert.equal(shots().length,2);
 assert.ok(shots().every(q=>q.side===-1&&G.row(0,-1).some(g=>g.key===q.gun)));
 advance(12.9,-1);assert.equal(f.bursts,2);assert.equal(shots().length,4);
});
test('a stationary but absent gunner and a casualty leave precisely their guns silent',()=>{
 const {f,advance,shots}=duel();
 advance(8,1,6);advance(.1,1,2.65);
 const [a,b]=G.row(0,1);
 const p=f.crew[a.gunner];p.z=-16;p.moving=false;
 E.hurt(f,f.crew[b.gunner],40);
 advance(.05,1,0);
 assert.equal(shots().length,2);assert.ok(shots().every(q=>G.row(1,1).some(g=>g.key===q.gun)));
 assert.equal(p.attacks,0);assert.ok(p.moving);assert.equal(f.crew[b.gunner].attacks,0);
});
test('below-deck wounds require the medic to reach that deck before treating and releasing a gunner',()=>{
 const {f,advance}=duel();
 advance(8,1,6);
 const g=G.row(1,1)[1],p=f.crew[g.gunner];
 E.splinters(f,p.x,1,1);assert.ok(p.injured);
 advance(.1,1,20);
 const medic=f.crew.find(h=>h.node==='medic');
 assert.equal(medic.deck,0);assert.equal(p.medical,0);
 advance(4,1,20);assert.equal(medic.deck,1);assert.ok(p.medical>0);
 advance(8,1,20);
 assert.equal(f.treated,1);assert.equal(medic.deck,0);assert.ok(G.enemyReady(g,p));
});
test('a gunner sent to help the wounded cannot fire from the dressing station',()=>{
 const {f,advance,shots}=duel();advance(8,-1,6);advance(.1,-1,2.65);
 for(const p of f.crew.slice(4))E.hurt(f,p,p.id===4?40:100);
 advance(.05,-1,0);
 const medic=f.crew.find(p=>p.node==='medic');
 assert.ok(medic&&medic.id<4);assert.equal(medic.attacks,0);
 assert.equal(shots().length,3);assert.ok(shots().every(q=>q.aim.shooter!==medic.id));
});
