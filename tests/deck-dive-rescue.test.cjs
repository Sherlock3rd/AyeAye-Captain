const test=require('node:test'),assert=require('node:assert/strict');
const Routes=require('../src/deck-routes.js'),Roster=require('../src/deck-roster.js');
const Rescue=require('../src/deck-rescue.js'),Life=require('../src/deck-life.js');
const Checkpoint=require('../src/deck-checkpoint.js');
function setup({cutter=false,empty=false,noMedic=false}={}){
 const sim=Routes.create(Roster.fresh().crew,k=>k===0?[-24,27]:k===1?[-7,12]:[-6,12],{capstan:true});
 const captain=sim.addCaptain();
 sim.addHelmsman();sim.enlist(Roster.reserve());
 for(const c of sim.crew)c.ashore=cutter?![6,7].includes(c.id):noMedic&&c.role==='medic';
 const life=Life.create(),stock=life.state.stock;
 if(empty)assert.ok(life.change('rum',-stock.rum,'售完'));
 const harbor={moored:false},ai=Rescue.create(sim,null,life.change,()=>stock.timber,()=>harbor.moored);
 const {tasks,transports}=ai.state;
 const flood={sunk:false,sinking:false,water:[0,0,0,0,0]},damage={state:{firePoints:[]}};
 const advance=(seconds,stop=()=>false)=>{
  for(let i=0;i<Math.round(seconds*30)&&!stop();i++){
   sim.update(1/30);ai.update(1/30,[],flood,damage);
  }
 };
 const wound=(emergency=true)=>{
  Object.assign(captain,{x:352,z:24,deck:0,y:198});
  return ai.dive.wound({emergency,shipId:cutter?'cutter2':'nemesis'});
 };
 return {ai,sim,life,harbor,stock,tasks,transports,captain,wound,advance};
}
test('a safe ascent does not wound the captain or recruit the bridge for repairs',()=>{
 const {ai,tasks,wound,advance,stock}=setup(),before=stock.rum;
 assert.equal(wound(false),false);advance(12);
 assert.equal(tasks[6].kind,'bridge');assert.equal(tasks[7].kind,'bridge');
 assert.equal(stock.rum,before);assert.equal(ai.wound(6),null);
});
test('the ship doctor retrieves the injured captain and uses one rum at the infirmary',()=>{
 const {sim,tasks,transports,captain,wound,advance,stock}=setup(),before=stock.rum;
 assert.ok(wound());assert.ok(!wound());
 assert.equal(tasks[6].injured,true);assert.equal(tasks[6].kind,'injured');
 sim.order(6,0,400,0);advance(.1);
 assert.equal(captain.moving,false);assert.equal(captain.x,352);
 assert.equal(tasks[3].kind,'rescue');assert.equal(tasks[3].targetId,6);
 advance(50,()=>transports[0]?.phase==='treat');
 assert.equal(transports[0]?.helpers[0],3);assert.equal(transports[0].phase,'treat');
 assert.equal(captain.deck,1);assert.ok(Math.abs(captain.x-445)<30);
 advance(5);assert.equal(tasks[6].injured,true);assert.equal(stock.rum,before);
 advance(13);assert.equal(stock.rum,before-1);assert.equal(tasks[6].injured,false);
 assert.equal(tasks[6].kind,'bridge');assert.equal(transports.length,0);
});
test('a ship without a doctor can still appoint a crew member to bring the captain to the infirmary',()=>{
 const {tasks,stock,wound,advance}=setup({noMedic:true}),before=stock.rum;
 wound();advance(60);
 assert.equal(stock.rum,before-1);assert.equal(tasks[6].injured,false);
});
test('running out of rum at sea keeps a full crew captain injured until the medicine is supplied',()=>{
 const {ai,life,tasks,stock,wound,advance}=setup({empty:true});
 wound();ai.setEnabled(false);advance(15);assert.ok(tasks[6].injured);
 ai.setEnabled(true);advance(70);assert.ok(tasks[6].injured);
 assert.match(tasks[6].reason,/缺少治疗用酒/);
 assert.ok(life.change('rum',1,'补给'));advance(.2);
 assert.equal(stock.rum,0);assert.equal(tasks[6].injured,false);
});
test('the doctor can finish extended first aid in port if an injured captain cannot go ashore for rum',()=>{
 const {harbor,tasks,wound,advance}=setup({empty:true});
 wound();advance(60);assert.ok(tasks[6].injured);
 harbor.moored=true;advance(9);assert.ok(tasks[6].injured);
 advance(4);assert.equal(tasks[6].injured,false);
});
test('the emergency dressing never bypasses ordinary combat treatment costs',()=>{
 const {ai,harbor,tasks,advance}=setup({empty:true});
 ai.wound(0);harbor.moored=true;advance(75);
 assert.equal(tasks[0].injured,true);assert.match(tasks[0].reason,/缺少治疗用酒/);
});
test('only the cutter pilot can give first aid afloat with a disabled captain and no crew',()=>{
 for(const empty of [false,true]){
  const {ai,tasks,advance,wound,stock}=setup({cutter:true,empty}),before=stock.rum;
  assert.ok(wound());assert.ok(!tasks[7].injured);
  ai.setEnabled(false);advance(10);assert.equal(tasks[6].progress,0);
  ai.setEnabled(true);advance(5);assert.ok(tasks[6].injured&&tasks[6].progress>0);
  advance(2);assert.equal(tasks[6].injured,empty);
  advance(12);assert.equal(tasks[6].injured,false);
  assert.equal(stock.rum,empty?0:before-1);assert.equal(tasks[7].kind,'bridge');
 }
});
test('a departure hydration resumes the captain carry and dressing without duplicating supplies',()=>{
 for(const phase of ['carry','treat']){
  const old=setup();old.wound();old.advance(45,()=>old.transports[0]?.phase===phase);
  assert.equal(old.transports[0]?.phase,phase);
  const copy=setup(),before=copy.stock.rum;
  for(const [dst,src] of [[copy.sim.crew,old.sim.crew],[copy.ai.state,old.ai.state]])
   Checkpoint.hydrate(dst,JSON.parse(JSON.stringify(src)));
  assert.ok(copy.tasks[6].injured);copy.advance(50);
  assert.equal(copy.tasks[6].injured,false);assert.equal(copy.transports.length,0);
  assert.equal(copy.stock.rum,before-1);
 }
});
test('a submerged captain is hauled horizontally beside the ladder on all three hulls',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),THREE=require('../vendor/three.min.js');
 const env=vm.createContext({THREE,DeckRoutes:Routes,DeckWaves:require('../src/deck-waves.js'),DeckDive:require('../src/deck-dive.js')});
 env.window=env;
 // Canvas sail textures are not needed for the cutter's deck transform.
 env.DeckSailcloth={create:()=>({trim:()=>0})};env.DeckPhysics=require('../src/deck-physics.js');
 for(const file of ['deck-stack','deck-officer-shapes','deck-props','deck-waterline','deck-cutter','deck-poses','deck-dive-ladder'])
  vm.runInContext(fs.readFileSync(require.resolve('../src/'+file+'.js'),'utf8'),env,{filename:file});
 for(const shipId of ['nemesis','brig8','cutter2']){
  const compact=shipId==='cutter2',{ai,sim,tasks}=setup({cutter:compact});
  const world={root:new THREE.Group()},motion=require('../src/deck-motion.js').create();
  motion.state.shipId=shipId;
  const sailors=sim.crew.map(()=>({root:new THREE.Group(),shadow:{mesh:{}},
   parts:Object.fromEntries(['body','armL','armR','legL','legR'].map(key=>[key,new THREE.Group()]))}));
  const cutter=env.DeckCutter(world,sailors),routine={jobs:new Map()};
  const ladder=env.DeckDiveLadder({sim,world,sailors,motion,cutter,routine,rescue:ai});
  const sling=world.root.getObjectByName('Dive rescue sling');
  const s={captain:{id:6},crew:{id:compact?7:0},shipId,emergency:true,phase:'climb'};
  const y=[];
  for(const t of [0,2,3.4,4.7,5.7,6.2]){
   for(const [i,m]of sailors.entries()){
    m.root.visible=!sim.crew[i].ashore;
    m.root.position.set(sim.crew[i].x,0,sim.crew[i].z);env.DeckPoses.reset(m);
   }
   ladder.draw({...s,clockPhase:t,clock:t},t);
   world.root.updateMatrixWorld(true);
   sling.traverse(node=>assert.ok(node.matrixWorld.elements.every(Number.isFinite)));
   assert.equal(sling.visible,t<6);assert.ok(sailors[6].root.rotation.z>1.2);
   assert.ok(!tasks[6].injured);y.push(sailors[6].root.position.y);
  }
  assert.ok(y[3]>y[0]+15&&y[3]>y[5]+9);
  ladder.rejoin(s);
  assert.equal(tasks[6].injured,true);assert.ok(!tasks[s.crew.id].injured);
  ladder.draw({phase:'idle'},0);assert.equal(sling.visible,false);
 }
});
