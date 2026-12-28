const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../src/deck-shore.js'),G=require('../src/deck-harbor-geometry.js');
test('tavern owner and fourteen old crew walk to separate quay positions, then return safely',()=>{
 const sim={crew:Array.from({length:16},(_,id)=>({id,ashore:![6,7].includes(id)})),order(){}},rescue={state:{tasks:Array.from({length:16},()=>({}))}},ports={state:{docked:'a',fleetOffset:-520},safe:()=>true,leave(){this.state.docked=null;}};
 const shore=S.create({sim,rescue,ports});shore.update(0);shore.welcome();
 const walkers=[...shore.state.residents,...shore.state.actors].filter(a=>a.welcome);
 const plaza=G.layout('a').surfaces.find(s=>s.id==='dock-plaza');
 assert.ok(walkers.every(a=>a.node==='dockPlaza'&&G.rectDistance(a,plaza)===0));
 for(let i=0;i<100;i++){
  assert.equal(shore.welcomeReady(),false);
  const before=walkers.map(a=>[a.x,a.z]);shore.update(.05);
  walkers.forEach((a,j)=>{
   assert.ok(G.walkable('a',a));
   assert.ok(Math.hypot(a.x-before[j][0],a.z-before[j][1])<4);
  });
 }
 assert.ok(walkers.every(a=>Math.hypot(a.x-shore.state.actors[6].x,a.z-shore.state.actors[6].z)<130));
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
