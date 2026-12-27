const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../src/deck-shore.js'),G=require('../src/deck-harbor-geometry.js');
test('tavern owner and fourteen old crew walk to separate quay positions, then return safely',()=>{
 const sim={crew:Array.from({length:16},(_,id)=>({id,ashore:![6,7].includes(id)})),order(){}},rescue={state:{tasks:Array.from({length:16},()=>({}))}},ports={state:{docked:'a',fleetOffset:-520},safe:()=>true,leave(){this.state.docked=null;}};
 const shore=S.create({sim,rescue,ports});shore.update(0);shore.welcome();
 for(let i=0;i<3000&&!shore.welcomeReady();i++)shore.update(.05);
 assert.ok(shore.welcomeReady());const party=[...shore.state.actors,...shore.state.residents].filter(a=>a.welcome);
 assert.equal(party.length,15);assert.equal(new Set(party.map(a=>a.welcomeSpot.x+','+a.welcomeSpot.z)).size,15);
 for(const a of party){assert.ok(G.walkable('a',a));assert.equal(a.node,'dock');}
 assert.equal(sim.crew.filter(c=>!c.ashore).length,2);
 sim.crew.forEach(c=>c.ashore=false);shore.finishWelcome();
 for(let i=0;i<1200;i++)shore.update(.05);
 assert.equal(shore.state.residents.find(r=>r.home==='crew').node,'crewInside');
 shore.recall();for(let i=0;i<3000&&ports.state.docked;i++)shore.update(.05);
 assert.equal(ports.state.docked,null);
});
