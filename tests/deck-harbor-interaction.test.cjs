const {test}=require('node:test'),assert=require('node:assert/strict'),S=require('../src/deck-shore.js'),G=require('../src/deck-harbor-geometry.js'),Life=require('../src/deck-life.js'),A=require('../src/deck-adventure.js');
test('the physical grid alone limits supply receipts, without spending cooking or exchange costs',()=>{
 for(const k of Object.keys(Life.create().state.stock)){
  const l=Life.create(),before=l.state.stock[k],space=l.cargo.room(k);
  assert.ok(space>0);assert.ok(l.change(k,space,'fill'));
  assert.equal(l.change(k,1,'overflow'),false);assert.equal(l.state.stock[k],before+space);
  assert.ok(l.change(k,-1,'consume'));assert.ok(l.change(k,1,'refill'));
 }
 const l=Life.create();
 assert.ok(l.cargo.transfer('pantry:1',12,'galley'));assert.ok(l.change('food',l.cargo.room('food'),'fill'));
 const before=structuredClone(l.state.stock);
 assert.equal(l.cargo.finishMeal({role:'cook'}),false);assert.deepEqual(l.state.stock,before);
 assert.equal(A.apply(l,[],{water:-2,food:2},'exchange'),false);assert.deepEqual(l.state.stock,before);
});
test('both ports contain functional indoor residents and natural two-way crew conversations',()=>{for(const port of ['a','b']){const sim={crew:Array.from({length:16},(_,id)=>({id,name:'crew'+id})),order(){}},rescue={state:{tasks:sim.crew.map(()=>({}))}},ports={state:{docked:port},safe:()=>true,leave(){this.state.docked=null}},shore=S.create({sim,rescue,ports});shore.update(0);assert.equal(shore.state.residents.filter(r=>r.node.endsWith('Inside')).length,4);for(const r of shore.state.residents)assert.ok(G.walkable(port,r));const places=new Set(),speakers=new Set();for(let i=0;i<12000;i++){shore.update(.05);for(const c of shore.state.conversations){assert.ok(c.a<100&&c.b>=100);assert.equal(c.lines.length,2);places.add(c.place);speakers.add(c.a);}for(const a of shore.state.actors)assert.ok(G.walkable(port,a));}for(const key of ['board','market','crew','story'])assert.ok(places.has(key),port+' missing '+key);assert.ok(!places.has('yard'));assert.ok(speakers.size>4);shore.recall();assert.equal(shore.state.conversations.length,0);for(let i=0;i<2000&&ports.state.docked;i++)shore.update(.05);assert.equal(ports.state.docked,null);}});
