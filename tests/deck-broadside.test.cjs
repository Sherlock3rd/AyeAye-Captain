const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {battle}=require('./support/deck-battle.cjs');
const T=require('../src/deck-tactics.js'),D=require('../src/deck-duel.js');
const env={window:{},DeckTactics:T,DeckDuel:D};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/deck-fleet.js'),'utf8'),env);
function crossfire(lanes=[-57,56]){
 const b=battle(null,.1,171,env.window.DeckFleet.create);
 Object.assign(b.s,{north:230000,east:230000,heading:0,speed:0,sail:0,targetSail:0,anchored:true});
 for(const [i,beam] of lanes.entries()){
  // These practice ships still make way while the crews cross the ladders.
  const pos=T.offset(b.s,(lanes.length===3?(i===2?-31:-49):0)*T.metre,T.metre*beam);
  assert.ok(b.duel.encounterAt({...pos,id:'ship'+i,danger:1,heading:0,speed:0}));
  const q=b.duel.all.at(-1).state;
  q.practice=true;
 }
 b.states=b.duel.all.map(e=>e.state);
 return b;
}
test('one reload per deckhand across a fleet, preferring the selected enemy',()=>{
 const b=crossfire([-28,28]);
 // Keep this drill clear of the channel rocks, which displace the hulls.
 Object.assign(b.s,{north:-80000,east:-80000});
 b.states.forEach((q,i)=>Object.assign(q.foe,T.offset(b.s,0,(i?28:-28)*T.metre)));
 assert.ok(b.duel.select(1));
 b.step();
 const [first,last]=b.states;
 assert.ok(b.states.every(q=>q.range<35));
 assert.ok(last.smallarms.length>0);assert.equal(first.smallarms.length,0);
 const id=last.smallarms[0].id;
 assert.ok(b.duel.select(0));b.run(4);
 assert.ok(b.rescue.state.tasks[id].weaponReload>1.9);
 assert.ok(!first.smallarms.some(s=>s.id===id));
});
test('free fire mans both beams, fires two real salvos and charges only fired rounds',()=>{
 const b=crossfire();assert.ok(b.issue('engage'));
 assert.ok(b.until(()=>b.states.every(q=>q.fired),16),JSON.stringify(b.states.map(q=>[q.fired,q.range,q.off,b.o.side])));
 assert.equal(b.o.side,'both');
 assert.equal(new Set(b.o.stations.map(g=>g.id)).size,8);
 const sent=b.states.reduce((n,q)=>n+q.fired,0);
 assert.equal(sent,b.spent.length);
 assert.ok(b.spent.every(([k,n])=>k==='ammo'&&n===-1));
 assert.ok(b.states.every(q=>q.bursts===1&&q.reload>0));
 for(const [i,q] of b.states.entries()){
  assert.ok(q.shots.every(s=>s.ours&&s.side===(i?1:-1)));
  assert.equal(q.auto,!i);
 }
 b.run(3);assert.ok(b.states.every(q=>q.records.some(r=>r.ours)));
});
test('manual volley splits by side, keeps selected target on a crowded beam and cannot bypass reload by switching',()=>{
 const b=crossfire([-63,56,-45]);
 for(const k of ['ready','both','silent'])assert.ok(b.issue(k));
 assert.ok(b.until(()=>b.o.loaded===8,16));
 assert.equal(b.spent.length,0);
 assert.ok(b.issue('volley'));b.run(1.8);
 assert.deepEqual([...b.states].map(q=>q.fired),[4,4,0]);
 assert.equal(b.spent.length,8);
 assert.ok(b.duel.select(2));assert.ok(!b.duel.canFire({side:-1}));
 b.run(4);assert.ok(b.duel.canFire({side:-1}));assert.equal(b.spent.length,8);
});
test('single side, ceasefire and an out-of-range opponent never waste a round',()=>{
 const b=crossfire();
 for(const k of ['engage','starboard'])assert.ok(b.issue(k));
 assert.ok(b.until(()=>b.states[1].fired,15));
 assert.equal(b.states[0].fired,0);assert.equal(b.o.side,'starboard');
 assert.ok(b.issue('silent'));b.run(1.5);
 const n=b.spent.length;b.run(5);assert.equal(b.spent.length,n);
 const a=crossfire([-135,56]);a.issue('engage');a.run(12);
 assert.equal(a.states[0].fired,0);assert.ok(a.states[1].fired>0);
 assert.equal(a.spent.length,a.states[1].fired);
});

test('sinking a primary target does not silence the opposite beam or reset manual fire discipline',()=>{
 const b=crossfire();
 assert.ok(b.issue('engage'));b.run(2);
 for(let i=0;i<5;i++)b.states[0].foe.hull.flooding.ingress(i,1,.84);
 assert.ok(b.until(()=>b.states[0].foe.flood.sinking,5));
 assert.ok(b.until(()=>b.states[1].fired>0,9));
 assert.ok(!b.states[0].result&&b.states[0].foe.sink>0);
 assert.ok(b.issue('silent'));b.run(1.5);
 assert.ok(!b.d.auto);
 const fired=b.states[1].fired;
 assert.ok(b.until(()=>b.duel.active===1,10));
 assert.equal(b.d.tactic,'engage');assert.ok(!b.d.auto);
 b.run(4);assert.equal(b.d.fired,fired);
 assert.equal(b.duel.history.filter(q=>q.wreck).length,1);
});
