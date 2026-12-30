const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../src/deck-shore.js'),G=require('../src/deck-harbor-geometry.js');
test('Gibbs leads the returning crew up the single boarding ramp without anyone passing through him',()=>{
 for(const dt of [1/60,.05,.1]){
  const sim={crew:Array.from({length:16},(_,id)=>({id,ashore:![6,7].includes(id)})),order(){}};
  const rescue={state:{tasks:sim.crew.map(()=>({}))}},ports={state:{docked:'a',fleetOffset:-520},safe:()=>true};
  const shore=S.create({sim,rescue,ports});shore.update(0);shore.welcome();
  for(let t=0;t<5.5;t+=dt)shore.update(dt);
  assert.ok(shore.welcomeReady());
  sim.crew.forEach(c=>c.ashore=false);shore.finishWelcome();
  const order=[];
  for(let t=0;t<14;t+=dt){
   shore.update(dt);
   const line=shore.state.actors.filter(a=>a.id!==6&&sim.crew[a.id].portAway);
   for(const a of line)for(const b of line)if(a.id<b.id){
    const gap=Math.hypot(a.x-b.x,a.z-b.z);
    assert.ok(gap>=12,'boarding clearance '+[a.id,b.id,gap,dt,t]);
   }
   for(const a of shore.state.actors)if(!sim.crew[a.id].portAway&&!order.includes(a.id))order.push(a.id);
  }
  assert.deepEqual(order,[7,0,1,2,3,4,5,8,9,10,11,12,13,14,15]);
  assert.equal(sim.crew[6].portAway,true);
 }
});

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

test('the returning crew start throughout town and use real roads to reach the plaza while luggage is carried',t=>{
 const sim={crew:Array.from({length:16},(_,id)=>({id,ashore:![6,7].includes(id)})),order(){}};
 const rescue={state:{tasks:sim.crew.map(()=>({}))}},ports={state:{docked:'a'},safe:()=>true};
 const original=global.DeckDemo;
 global.DeckDemo={fte:{state:{stage:'landing'},active:()=>true}};
 t.after(()=>{if(original)global.DeckDemo=original;else delete global.DeckDemo});
 const shore=S.create({sim,rescue,ports});shore.update(0);
 const veterans=shore.state.actors.filter(a=>a.veteran),innkeeper=shore.state.residents.find(r=>r.home==='crew');
 const crew=[innkeeper,...veterans],walkable=a=>assert.ok(G.walkable('a',a),[a.id,a.x,a.z].join(' '));
 assert.equal(veterans.length,14);
 const start=veterans.map(a=>[a.x,a.z]);
 assert.ok(new Set(veterans.map(a=>a.node)).size>8);
 for(let i=0;i<400;i++){
  shore.update(.05);
  for(const a of veterans){walkable(a);assert.ok(!a.muster&&a.z<330&&sim.crew[a.id].ashore);}
 }
 assert.ok(veterans.some((a,i)=>Math.hypot(a.x-start[i][0],a.z-start[i][1])>20));
 global.DeckDemo.fte.state.stage='transfer';shore.beginTransfer();
 const platoon=crew.map(a=>a.muster);
 assert.equal(new Set(platoon).size,15);
 for(let i=1;i<=120;i++){
  const prev=crew.map(a=>[a.x,a.z]);
  shore.gather(i*.05,.05);
  if(i===37){shore.gather(i*.05,0);assert.ok(crew.every(a=>a.moving));}
  crew.forEach((a,j)=>{walkable(a);assert.ok(Math.hypot(prev[j][0]-a.x,prev[j][1]-a.z)<17);});
 }
 const plaza=G.layout('a').surfaces.find(s=>s.id==='dock-plaza');
 assert.ok(crew.every(a=>G.rectDistance(a,plaza)===0&&!a.moving));
 const positions=crew.map(a=>[a.x,a.z]);
 ports.state.fleetOffset=-520;shore.transferBerth();shore.welcome();
 assert.deepEqual(crew.map(a=>[a.x,a.z]),positions,'no teleport when switching the moored ship');
 global.DeckDemo.fte.state.stage='welcome';
 for(let i=0;i<100;i++){shore.update(.05);crew.forEach(walkable);}
 assert.ok(shore.welcomeReady());assert.equal(sim.crew.filter(c=>!c.ashore).length,2);
 assert.ok(crew.every(a=>Math.hypot(a.x+520,a.z-shore.nodes.dock.z)<130));
 sim.crew.forEach(c=>c.ashore=false);shore.finishWelcome();
 assert.ok(crew.every(a=>!a.welcome&&!a.veteran&&!a.muster));
});
