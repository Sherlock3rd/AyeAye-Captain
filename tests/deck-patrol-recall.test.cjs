const {test}=require('node:test'),assert=require('node:assert/strict');
const V=require('../src/deck-voyage.js'),W=require('../src/deck-world.js'),S=require('../src/deck-shore.js'),G=require('../src/deck-harbor-geometry.js');
function fleet(random=()=>.3,isVisible=()=>false){const motion={state:{north:-7000,east:-6500,heading:20,speed:0},setSea(){}},duel={all:[],history:[],encounterAt(){return false}},v=V.create({motion,duel,random,isVisible});v.state.chance=0;return {v,motion,duel};}
test('all spawn entry arguments keep full hull far outside view and reject occupied water',()=>{
 for(let seed=0;seed<30;seed++){const {v,motion}=fleet(()=>seed/30);for(const arg of [undefined,true,false]){const s=v.spawn(arg);assert.ok(s);assert.ok(W.dist(s,motion.state)>=6000);assert.equal(s.route.length,4);for(const p of s.route){assert.ok(!W.inHarbor(p));assert.ok(W.obstacles().every(q=>W.dist(p,q)>q.r+240));}}assert.equal(v.spawn(),false);}
 const {v}=fleet(()=>.1,()=>true);assert.equal(v.spawn(),false);assert.equal(v.state.ships.length,0);
});
test('patrol follows persistent waypoints independently of player and remains continuous for ten minutes',()=>{
 const {v,motion}=fleet(),s=v.spawn(),route=JSON.stringify(s.route),visited=new Set();let traveled=0;
 for(let i=0;i<12000;i++){const prev={...s};if(i===6000){motion.state.north-=3000;motion.state.east+=1000;}v.update(.05);const distance=W.dist(s,prev);assert.ok(distance<=1.351);traveled+=distance;assert.ok(!W.inHarbor(s));assert.ok(W.obstacles().every(q=>W.dist(s,q)>q.r+200));visited.add(s.waypoint);assert.equal(s.behavior,'patrol');}
 assert.equal(JSON.stringify(s.route),route);assert.ok(traveled>3000);assert.ok(visited.size>=3,'visits multiple route legs, not a stationary circle');
});
test('nearby contact changes patrol to intercept; safe harbor cancels pursuit without relocating enemy',()=>{
 const {v,motion}=fleet(),s=v.spawn();Object.assign(motion.state,{north:s.north+1800,east:s.east});v.update(.1);assert.equal(s.behavior,'intercept');Object.assign(motion.state,{north:0,east:0});const prev={...s};v.update(.1);assert.equal(s.behavior,'patrol');assert.ok(W.dist(prev,s)<3);
});
function shoreAt(port){const sim={crew:Array.from({length:16},(_,id)=>({id,name:'crew'+id})),order(){}},rescue={state:{tasks:sim.crew.map(()=>({}))}},ports={state:{docked:port},safe:()=>true,leave(){this.state.docked=null}},shore=S.create({sim,rescue,ports});shore.update(0);for(let i=0;i<1400;i++)shore.update(.05);return {shore,sim,ports,rescue};}
test('recall cancels a scheduled walk on the exact frame shore leave starts after restoring departure',()=>{
 for(const fleetOffset of [0,-520])for(const delay of [0,1,1.05,1.73,4.65]){
  const sim={crew:Array.from({length:16},(_,id)=>({id})),order(){}},rescue={state:{tasks:sim.crew.map(()=>({}))}};
  const ports={state:{docked:'a',fleetOffset},safe:()=>true,leave(){this.state.docked=null}};
  const shore=S.create({sim,rescue,ports});
  shore.update(0);
  if(delay)shore.update(delay);
  if(delay===1)assert.ok(shore.state.actors[0].path.length,'the trip was just assigned');
  assert.ok(shore.recall());
  for(let t=0;ports.state.docked&&t<2400;t++)shore.update(.05);
  assert.equal(ports.state.docked,null,'departure at '+delay+' seconds, offset '+fleetOffset);
  assert.ok(sim.crew.every(c=>!c.portAway));
 }
});
test('second recall keeps current path, accelerates return, delivers reactions and boards everyone in both ports',()=>{
 for(const port of ['a','b']){let normal=0,urgent=0;for(const fast of [false,true]){const {shore,sim,ports}=shoreAt(port);assert.ok(shore.recall());const positions=shore.state.actors.map(a=>[a.x,a.z,JSON.stringify(a.path)]);assert.equal(shore.state.urgent,false);if(fast){assert.ok(shore.recall());assert.equal(shore.recall(),false);assert.deepEqual(shore.state.actors.map(a=>[a.x,a.z,JSON.stringify(a.path)]),positions);assert.ok(shore.state.recallSpeech.some(q=>q.id!==6&&q.text.includes('！')));}
 let t=0;for(;t<100&&ports.state.docked;t+=.05){shore.update(.05);for(const a of shore.state.actors)assert.ok(G.walkable(port,a));}assert.equal(ports.state.docked,null);assert.ok(sim.crew.every(c=>!c.portAway));assert.equal(shore.state.urgent,false);if(fast)urgent=t;else normal=t;}assert.ok(urgent<normal*.6,JSON.stringify({port,normal,urgent}));}
});
test('recall preserves shore safety gate and does not order dismissed or injured crew ashore',()=>{const {shore,sim,ports,rescue}=shoreAt('a');ports.safe=()=>false;assert.equal(shore.recall(),false);assert.equal(shore.state.recalling,false);ports.safe=()=>true;sim.crew[8].ashore=true;rescue.state.tasks[9].injured=true;shore.update(.05);shore.recall();shore.recall();assert.ok(!shore.state.recallSpeech.some(q=>q.id===8||q.id===9));});
test('passenger contract uses real remote patrol creation instead of a nearby encounter shortcut',()=>{
 const P=require('../src/deck-ports.js'),Life=require('../src/deck-life.js'),Motion=require('../src/deck-motion.js');
 const motion=Motion.create(),life=Life.create(),duel={all:[],history:[]},sim={crew:Array.from({length:16},(_,id)=>({id,name:'crew'+id,path:[]}))},rescue={state:{tasks:sim.crew.map(()=>({})),transports:[]},override(){}},voyage=V.create({motion,duel,random:()=>.3}),orders={state:{queue:[],pending:null,anchor:null},issue(){},cancelQueue(){}},journal={record(){},cancel(){},select(){return true}};
 const ports=P.create({motion,life,duel,sim,rescue,voyage,orders,journal,flood:{total:0},systems:{parts:{main:{hp:100}}},damage:{state:{repairCost:0}},flooding:{}});
 assert.ok(ports.accept('passengers'));ports.leave();motion.setAnchor(false);ports.update();ports.authorizeNavigation();for(let i=0;i<1000&&ports.state.phase==='departing';i++)ports.update(.5);assert.equal(ports.state.phase,'sailing');Object.assign(motion.state,{north:2500,east:500,speed:0});ports.update();
 const ship=voyage.state.ships[0];assert.ok(ship);assert.ok(W.dist(ship,motion.state)>=6000);assert.equal(ship.contract,ports.state.mission.run);assert.equal(ship.warned,undefined);assert.equal(ship.behavior,'patrol');assert.equal(ship.route.length,4);
});
