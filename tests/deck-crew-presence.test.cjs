const {test}=require('node:test'),assert=require('node:assert/strict');
const {battle}=require('./support/deck-battle.cjs');
const Routine=require('../src/deck-routine.js'),Life=require('../src/deck-life.js');
test('default readiness mans one battery and keeps both small-arms and cannon crews',()=>{
 const b=battle(null,.08);b.issue('ready');assert.ok(b.until(()=>b.o.loaded===4&&b.o.stationed>=10,70));
 assert.equal(b.o.stations.length,4);assert.equal(new Set(b.o.stations.map(g=>g.side)).size,1);
 const rails=()=>b.rescue.state.tasks.filter(t=>t.kind==='smallarms');
 assert.equal(rails().length,8);
 assert.ok(rails().every(t=>t.weapon==='musket'));
 b.issue('port');assert.ok(b.until(()=>b.o.loaded===4&&b.o.stations.every(g=>g.side===-1),60));
 b.issue('both');assert.ok(b.until(()=>b.o.loaded===8&&b.o.stationed===14,60));
 assert.equal(rails().length,4);
 assert.ok(rails().every(t=>t.weapon==='musket'));
});
test('wounded crew move continuously to medical care and cannot heal without rum',()=>{
 const b=battle(null,.05),life=Life.create();life.state.stock.rum=0;
 const Rescue=require('../src/deck-rescue.js'),r=Rescue.create(b.sim,null,life.change);
 r.wound(1);let transported=false,last={...b.sim.crew[1]},mode;
 const tick=()=>{b.sim.update(.05);r.update(.05,[],b.flood,{state:{firePoints:[]}});const c=b.sim.crew[1];if(r.state.tasks[1].injured)assert.ok(Math.hypot(c.x-last.x,c.y-last.y,c.z-last.z)<=2.41);last={...c};if(r.state.transports.length){transported=true;mode=r.state.transports[0].mode;}};
 for(let i=0;i<1400;i++)tick();assert.ok(transported);assert.ok(['drag','stretcher'].includes(mode));assert.equal(r.state.tasks[1].injured,true);assert.equal(r.state.tasks[1].reason,'缺少治疗用酒');
 life.state.stock.rum=1;for(let i=0;i<5;i++)tick();assert.equal(r.state.tasks[1].injured,false);assert.equal(life.state.stock.rum,0);
});
test('night reserves actual bunk beds and daytime navigators climb to the mast top',()=>{
 const b=battle(null,.1),life=Life.create();life.state.scale=0;life.state.seconds=12*3600;life.state.stock.raw=0;
 const r=Routine.create({life,sim:b.sim,tasks:b.rescue.state.tasks,motion:b.motion,flood:b.flood,duel:{all:[]},orders:b.orders,random:()=>1,wound:b.rescue.wound});
 r.state.needs.forEach(n=>{n.hunger=0;n.fatigue=0});r.update(.1);assert.equal(r.jobs.get(11).height,241);assert.equal(b.sim.crew[11].lookoutDuty,true);
 for(const id of r.jobs.keys())r.cancel(id);life.state.seconds=0;r.state.lamps.forEach(l=>l.lit=true);r.state.needs.forEach(n=>n.fatigue=95);r.update(.1);
 const sleepers=[...r.jobs.values()].filter(j=>j.pose==='sleep');assert.equal(sleepers.length,13);assert.equal(new Set(sleepers.map(j=>j.spot)).size,13);
});
test('rope falls stop when paused, reach the deck, and create a nonfatal casualty',()=>{
 const b=battle(null,.05),life=Life.create();life.state.scale=0;life.state.seconds=12*3600;life.state.stock.raw=0;
 const r=Routine.create({life,sim:b.sim,tasks:b.rescue.state.tasks,motion:b.motion,flood:b.flood,duel:{all:[]},orders:b.orders,random:()=>0,wound:b.rescue.wound});
 r.state.needs.forEach(n=>{n.hunger=0;n.fatigue=0});r.state.fallChance=100;
 let observed=false,id;for(let i=0;i<1000&&!observed;i++){b.sim.update(.05);r.update(.05);if(r.state.falls.length){observed=true;id=r.state.falls[0].id;}}
 assert.ok(observed);const initial=JSON.stringify(r.state.falls);r.update(0);assert.equal(JSON.stringify(r.state.falls),initial);
 for(let i=0;i<100;i++){b.sim.update(.05);r.update(.05)}assert.equal(b.rescue.state.tasks[id].injured,true);assert.equal(b.sim.crew.length,16);
});
