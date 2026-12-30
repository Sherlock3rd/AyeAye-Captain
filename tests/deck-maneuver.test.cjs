const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {battle}=require('./support/deck-battle.cjs');
const T=require('../src/deck-tactics.js'),D=require('../src/deck-duel.js');
const G=require('../src/deck-guns.js'),E=require('../src/deck-enemy-crew.js');
const V=require('../src/deck-voyage.js');
// Use the same fixed world as a voyage, not the fallback procedural reef field.
const originalWorld=globalThis.DeckWorld;
globalThis.DeckWorld=require('../src/deck-world.js');
test.after(()=>{globalThis.DeckWorld=originalWorld});
const env={window:{},DeckTactics:T,DeckDuel:D};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/deck-fleet.js'),'utf8'),env);
function openSea(wind=180){
 const b=battle(null,.1,171,env.window.DeckFleet.create);
 Object.assign(b.s,{north:230000,east:230000,heading:0,speed:12,sail:1,targetSail:1});
 Object.assign(b.wind.state,{world:wind,source:wind,order:wind,bearing:wind});
 return b;
}
function place(b,angle,range=118,heading=T.norm(180+angle)){
 const pos=T.offset(b.s,T.metre*range*Math.cos(angle*T.rad),T.metre*range*Math.sin(angle*T.rad));
 assert.ok(b.duel.encounterAt({...pos,id:'ship'+angle,danger:1,heading,speed:5}));
 return b.duel.all.at(-1).state.foe;
}
test('a healthy helm pays off a headwind, a dismasted or rudderless ship cannot turn in place',()=>{
 const s={north:0,east:0,heading:0,speed:8,roughness:0},w={world:180,knots:14};
 for(const [rig,rudder] of [[100,100],[0,100],[100,0]]){
  const f={north:1200,east:0,heading:180,rate:0,speed:0,rig,rudder,fire:0,flood:{total:0}};
  const d={foe:f,line:f.heading,tactic:'engage'};
  for(let i=0;i<90;i++)T.advanceFoe(.1,d,s,w);
  if(rig&&rudder){assert.ok(f.speed>2);assert.notEqual(f.heading,180)}
  else{assert.equal(f.speed,0);assert.equal(f.heading,180)}
  assert.ok(f.maneuver.node&&f.maneuver.reason);
 }
});
test('parallel or separating ships release the helm and a crossing has one give-way vessel',()=>{
 const a={north:0,east:0,speed:10,heading:0,station:{priority:0},crew:[]};
 const b={north:0,east:200,speed:10,heading:0,station:{priority:1},crew:[]};
 for(const heading of [0,90]){
  b.heading=heading;
  assert.equal(T.avoidTraffic(a,0,[a,b],true).canvas,1);assert.equal(a.avoidingShip,false);
 }
 Object.assign(b,{north:340,east:340,heading:270});
 assert.equal(T.avoidTraffic(a,0,[a,b],true).canvas,1);
 assert.ok(T.avoidTraffic(b,270,[a,b],true).canvas<1);
 assert.equal(b.avoidingShip,true);
});
test('an alerted patrol builds way before the helm change, with lookout lead and a gun warning',()=>{
 const b=openSea(20),s=b.s;
 s.wind=b.wind.state;s.speed=0;
 const v=V.create({motion:b.motion,duel:b.duel,random:()=>.31,onSight:()=>true});
 v.state.chance=0;
 const ship=v.spawn();
 Object.assign(ship,T.offset(s,1500,100),{heading:180,status:'patrol',behavior:'patrol',speed:5,alertRadius:2400});
 for(let i=0;i<150&&!b.d.active;i++)v.update(.1);
 assert.ok(b.d.active&&ship.pursuit>=3);
 assert.ok(ship.speed>6&&ship.speed<=10.5);
 assert.equal(b.d.foe.speed,ship.speed);
 assert.ok(b.d.foe.reload>=7&&b.d.foe.reload<=10);
 assert.equal(b.d.incoming,0);
});
test('a committed turn prepositions gunners without moving the opposing rail or authorising a shot',()=>{
 const b=openSea(),f=place(b,5,58,180);
 f.course=270;f.reload=0;
 b.duel.update(.1);
 assert.equal(f.facingSide,1);assert.equal(f.gunSide,-1);
 for(const g of G.battery('port')){
  const p=f.crew[g.gunner];
  assert.equal(p.gunKey,g.key);assert.ok(p.moving);
  assert.equal(G.enemyReady(g,p),false);
 }
 assert.equal(b.d.incoming,0);assert.equal(f.warning,false);
 assert.equal(f.fireNode,'转舷就位');
});
test('a disabled battery gives the next warning to a ready ally, with no phantom shot',()=>{
 const b=openSea(),first=place(b,90,49,0),second=place(b,-90,55,0);
 for(let i=0;i<84;i++){
  for(const [f,z] of [[first,510],[second,-560]])
   Object.assign(f,T.offset(b.s,0,z),{heading:0,rate:0,speed:0,reload:6});
  b.duel.update(.1);
 }
 first.reload=second.reload=2.7;b.duel.update(.1);
 assert.ok(first.warning&&!second.warning);assert.equal(second.fireNode,'轮射待命');
 for(const p of first.crew.slice(0,4))E.hurt(first,p,100);
 b.duel.update(.1);
 assert.ok(!first.warning&&second.warning);assert.equal(first.fireNode,'等待炮手');
 assert.equal(b.d.incoming,0);assert.equal(second.bursts,0);
 for(let i=0;i<26;i++)b.duel.update(.1);
 assert.equal(second.bursts,1);assert.equal(first.bursts,0);
});
test('a ship that missed its pass has priority once it can actually fire',()=>{
 const b=openSea(),first=place(b,90,49,0),second=place(b,-90,55,0);
 for(let i=0;i<84;i++){
  for(const [f,z] of [[first,510],[second,-560]])
   Object.assign(f,T.offset(b.s,0,z),{heading:0,rate:0,speed:0,reload:6});
  b.duel.update(.1);
 }
 first.bursts=1;first.reload=second.reload=2.7;b.duel.update(.1);
 assert.ok(!first.warning&&second.warning);
 Object.assign(second,T.offset(b.s,-1600,0),{heading:0,rate:0,speed:0});
 b.duel.update(.1);b.duel.update(.1);
 assert.ok(first.warning&&!second.warning);
 assert.equal(second.bursts,0);
});
test('a crossed formation can open fire in both directions without a second standby loop',()=>{
 const b=openSea(315),S=require('../src/deck-skeleton.js');
 const entries=S.formation(b.s,2,require('../src/deck-gunnery.js').source(176));
 const squad={count:2,launched:0,sunk:0};
 for(let i=0;i<270;i++){
  if(squad.launched<2&&b.s.time+1e-6>=entries[squad.launched].at){
   const j=squad.launched++;
   assert.ok(b.duel.encounterAt({...entries[j],kind:'skeleton',ordinal:j+1,id:'patrol'+j,squad}));
  }
  if(i===51)assert.ok(b.issue('engage'));
  b.step();
  if(i<50)assert.equal(b.d.incoming,0);
  if(b.d.fired&&b.duel.all.every(d=>d.state.incoming>0))break;
 }
 assert.equal(b.duel.all.length,2);assert.ok(b.d.fired>0);
 for(const q of b.duel.all){
  assert.ok(q.state.incoming>0);assert.ok(q.state.lastCollision<0);
 }
});
test('a crosswind interception keeps both beams long enough for the actual first exchange',()=>{
 const b=openSea(270);place(b,24);assert.ok(b.issue('engage'));
 assert.ok(b.until(()=>b.d.fired&&b.d.incoming,25),b.status().join(' '));
});
test('the upwind wing keeps a shot through the turn instead of leaving the fight unused',()=>{
 const b=openSea(135),ships=[place(b,0),place(b,-42),place(b,46)];
 assert.ok(b.issue('engage'));
 assert.ok(b.until(()=>b.d.fired&&ships.every(f=>f.bursts>0),35),b.status().join(' '));
 assert.ok(ships.every(f=>f.lastImpact==null));
 assert.ok(b.duel.all.every(q=>q.state.lastCollision<0));
});
test('a fleet takes separate stations and staggers real shots without waiting for the selected ship',()=>{
 const b=openSea(),ships=[place(b,0),place(b,-42),place(b,46)];
 assert.ok(b.issue('engage'));b.run(1);
 const roles=ships.map(f=>f.station);
 assert.equal(new Set(roles.map(p=>p.role)).size,3);
 assert.deepEqual(new Set(roles.map(p=>Math.sign(p.z))),new Set([-1,1]));
 const first=new Map();
 for(let i=0;i<320&&first.size<3;i++){
  b.step();
  for(const f of ships)if(f.bursts&&!first.has(f))first.set(f,f.lastVolley);
 }
 assert.ok(b.d.fired&&first.size===3,JSON.stringify([...first.values()]));
 const times=[...first.values()].sort((a,b)=>a-b);
 assert.ok(times[1]-times[0]>=4&&times[2]-times[1]>=4);
 assert.ok(b.duel.select(1));b.step();
 for(const [i,f] of ships.entries())assert.equal(f.station,roles[i]);
 ships[0].abandoned=true;b.step();
 assert.equal(ships[0].station,null);
 assert.equal(new Set(ships.slice(1).map(f=>f.station.role)).size,2);
 ships[2].abandoned=true;b.step();assert.equal(ships[1].station,null);
});
