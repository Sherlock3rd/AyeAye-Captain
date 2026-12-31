const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),THREE=require('../vendor/three.min.js');
const load=id=>require('../src/deck-'+id+'.js');
const Routes=load('routes'),Roster=load('roster'),Rescue=load('rescue'),Air=load('dive-rescue');
const env=vm.createContext({THREE,DeckRoutes:Routes,DeckWaves:load('waves'),DeckDive:load('dive'),
 DeckSailcloth:{create:()=>({trim:()=>0})},DeckPhysics:load('physics')});
env.window=env;
for(const file of ['stack','officer-shapes','props','waterline','cutter','poses','dive-ladder'])
 vm.runInContext(fs.readFileSync(require.resolve('../src/deck-'+file+'.js'),'utf8'),env,{filename:file});
function setup(id,empty=false){
 const sim=Routes.create(Roster.fresh().crew,k=>k===0?[-24,27]:k===1?[-7,12]:[-6,12],{capstan:true});
 const helm=load('helm').create(sim);
 sim.enlist(Roster.reserve());
 if(id===7)for(const c of sim.crew)c.ashore=c.id!==6&&c.id!==7;
 const life=load('life').create(),stock=life.state.stock;
 if(empty)assert.ok(life.change('rum',-stock.rum,'售完'));
 const rescue=Rescue.create(sim,null,life.change),{tasks,transports}=rescue.state;
 const motion=load('motion').create(),world={root:new THREE.Group()};
 Object.assign(motion.state,{shipId:id===7?'cutter2':'nemesis',anchored:true,docked:false,harborHold:false});
 const sailors=sim.crew.map(()=>({root:new THREE.Group(),shadow:{mesh:{}},
  parts:Object.fromEntries(['body','armL','armR','legL','legR'].map(k=>[k,new THREE.Group()]))}));
 const cutter=env.DeckCutter(world,sailors),routine={jobs:new Map()};
 const ladder=env.DeckDiveLadder({world,sailors,sim,routine,motion,cutter,rescue});
 const s={phase:'climb',emergency:true,shipId:motion.state.shipId,victimId:id,captain:{id:6},crew:{id,adrift:true}};
 const flood={sunk:false,sinking:false,water:[0,0,0,0,0]},damage={state:{firePoints:[]}};
 function advance(seconds,stop=()=>false){
  for(let i=0;i<Math.round(seconds*30)&&!stop();i++){
   sim.update(1/30);helm.update(1/30,0,motion.state);rescue.update(1/30,[],flood,damage);
  }
 }
 return {s,sim,stock,rescue,tasks,transports,advance,helm,ladder,sailors};
}
test('first casualty wins, with captain precedence on a tie and the original shared-air fallback',()=>{
 const crew={id:0,adrift:true},captain={id:6,adrift:true};
 assert.equal(Air.victim({captain,crew,victimId:0}),0);
 assert.equal(Air.victim({captain,crew,victimId:6}),6);
 assert.equal(Air.victim({captain,crew}),6);
 assert.equal(Air.victim({crew}),0);
 assert.equal(Air.victim({emergency:true}),6);
});
for(const id of [0,3,7])test('sling and medical care follow exhausted buddy '+id+', never the healthy captain',()=>{
 const {s,sim,stock,tasks,transports,advance,helm,ladder,sailors}=setup(id);
 const before=stock.rum,position=()=>[sim.crew[7].deck,sim.crew[7].x,sim.crew[7].z],wheel=position();
 for(const t of [0,1.4,3.6,4.8,5.9]){
  for(const [i,m]of sailors.entries()){
   m.root.visible=!sim.crew[i].ashore;
   m.root.position.set(sim.crew[i].x,0,sim.crew[i].z);env.DeckPoses.reset(m);
  }
  ladder.draw({...s,clockPhase:t,clock:t},t);
  assert.ok(sailors[id].root.rotation.z>1.2);
  assert.ok(Math.abs(sailors[6].root.rotation.z)<.1);
  assert.ok(!tasks.some(t=>t.injured));assert.equal(stock.rum,before);
 }
 ladder.rejoin(s);ladder.rejoin(s);
 assert.ok(tasks[id].injured&&!tasks[6].injured);
 assert.equal(tasks.filter(t=>t.injured).length,1);
 assert.equal(sim.crew[id].deck,0);assert.equal(sim.crew[id].x,352);
 if(id===7){
  advance(2);assert.match(tasks[7].reason,/船长/);
  assert.equal(tasks[7].injured,true);assert.equal(helm.state.engaged,false);
 }else{
  advance(45,()=>transports[0]?.phase==='treat');
  assert.equal(transports[0]?.patient,id);assert.equal(transports[0].phase,'treat');
  assert.ok(!transports[0].helpers.includes(id));
  if(id!==3)assert.equal(transports[0].helpers[0],3);
 }
 assert.equal(stock.rum,before);
 advance(15);assert.equal(tasks[id].injured,false);assert.equal(tasks[id].dive,undefined);
 assert.equal(helm.state.owner,7);assert.deepEqual(position(),wheel);
 ladder.rejoin(s);advance(12);assert.equal(stock.rum,before-1);assert.ok(!tasks.some(t=>t.injured));
});
test('a cutter pilot without rum needs prolonged aid from the captain and returns to the wheel',()=>{
 const {s,stock,ladder,tasks,advance,helm}=setup(7,true);
 ladder.rejoin(s);advance(13);
 assert.ok(tasks[7].injured&&!tasks[6].injured);assert.match(tasks[7].reason,/持续急救/);
 advance(6);assert.equal(tasks[7].injured,false);assert.equal(stock.rum,0);assert.equal(helm.state.owner,7);
});
test('reloading a buddy in transit preserves the actual patient and treatment charge',()=>{
 const first=setup(0),second=setup(0),rum=second.stock.rum;
 first.ladder.rejoin(first.s);first.advance(30,()=>first.transports[0]?.phase==='carry');
 assert.equal(first.transports[0]?.patient,0);
 const {hydrate}=load('checkpoint');
 hydrate(second.sim.crew,structuredClone(first.sim.crew));
 hydrate(second.rescue.state,structuredClone(first.rescue.state));
 second.advance(50);assert.ok(!second.tasks.some(t=>t.injured));
 assert.equal(second.stock.rum,rum-1);
});
