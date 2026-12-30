const test=require('node:test'),assert=require('node:assert/strict');
const W=global.DeckWorld=require('../src/deck-world.js');
global.DeckHarborGeometry=require('../src/deck-harbor-geometry.js');
const Motion=require('../src/deck-motion.js'),Wind=require('../src/deck-wind.js');
const Channel=require('../src/deck-channel.js'),Journal=require('../src/deck-journal.js');
const Orders=require('../src/deck-orders.js'),Helm=require('../src/deck-helm.js');
const P=require('../src/deck-passage.js'),T=require('../src/deck-tactics.js');

function setup(stage=1) {
 const sim={crew:[],addCaptain:()=>({id:6,deck:0,path:[]}),addHelmsman:(x,z)=>({id:7,deck:-1,x,z})};
 const motion=Motion.create(),wind=Wind.create(),channel=Channel.create(),helm=Helm.create(sim);
 const life={state:{day:1,stock:{raw:0,water:0}},capacities:{raw:60,water:160},change(){}};
 const voyage={state:{region:{id:'swell'},ships:[]}},duel={all:[],history:[]},flood={};
 const ports={state:{phase:'sailing'},contracts:()=>[],inBattle:()=>false,sinking:()=>false};
 const orders=Orders.create({sim,rescue:{state:{tasks:[]}},motion,wind,flood,modules:[],damage:{}});
 const journal=Journal.create({motion,wind,life,helm,orders,channel,voyage,duel,flood,harborMode:true});
 const passage=journal.passage=P.create({motion,life,ports,journal,notify(){}});
 passage.state.stage=stage-1;
 passage.state.path=P.stages.slice(0,stage).map(s=>s[0].id);
 return {motion,wind,channel,helm,orders,journal,passage};
}

// Replay the two entrances using real helm inertia, wind, sail drag and
// collision envelopes. Only the wait for a hand at the winch is synthetic.
function sail(stage,branch,heading,speed,delay,dt) {
 const {motion,wind,channel,helm,orders,journal,passage}=setup(stage);
 const s=motion.state,h=helm.state,mark=stage===1?W.targets.fish:P.stages[stage][branch];
 Object.assign(s,T.offset({...mark,heading},-805,.15),{
  heading,time:226.38,sea:1,roughness:.38,speed:9.9,shipSpeed:speed
 });
 Object.assign(h,{heading,course:heading});
 const commands=[];
 let due=0;
 function step(stopDelay) {
  const course=channel.guide(s,h,wind.state,journal.course());
  helm.update(dt,0,s,false,course);s.heading=h.heading;s.turnRate=h.rate;
  s.environment=W.environment(s.north,s.east,s.time);wind.update(dt,s);
  for(const y of wind.state.yards)wind.pull(y.id,dt);
  motion.update(dt,1,wind.state);channel.separate(s);
  assert.equal(channel.state.contacts,0,'hit a bank near '+mark.name);
  const key=orders.state.pending;
  if(key) {
   if(!due) {
    commands.push(key);due=s.time+(key==='sail0'?stopDelay:4.5);
   }
   if(s.time+1e-7>=due||orders.planned().sail===s.targetSail) {
    motion.setSail(orders.planned().sail);orders.cancelQueue();due=0;
   }
  }
  journal.update();passage.update();
 }
 const visit=(p,delay)=>{
  assert.ok(journal.select(p),p.name);
  for(let i=0;i<570/dt&&journal.state.target;i++)step(delay);
  assert.equal(journal.state.target,null,'stalled before '+p.name);
  assert.ok(W.dist(p,s)<=(p.id==='b'?500:360)&&s.speed<.7);
  for(let i=0;i<4/dt;i++)step(delay);
 };
 visit(mark,delay);
 if(stage===1&&delay<=10) {
  assert.ok(Math.abs(Wind.delta(s.heading,heading))<5,'turned back to chase a crossed marker');
  assert.equal(passage.state.stage,0);
  assert.equal(passage.siteHere().id,'fishing');
  visit(W.ports[1],5);
 }
 if(stage===1){
  assert.equal(passage.state.stage,0,'offshore stops never count as islands');
  if(delay<=10)assert.ok(passage.state.leg.seen.includes('gate'));
 }else assert.equal(passage.state.stage,stage);
 return commands;
}

test('the brig coasts past Silver Shoals and takes the next leg without turning back into Green Ridge',()=>{
 for(const delay of [2.15,5,8.65,10]) {
  assert.deepEqual(sail(1,0,347.27,1.06,delay,.05),['sail100','sail0','sail100','sail50','sail0']);
 }
});

test('at 16 knots an 11.8s winch delay carries the brig past the radius, then the watch returns at half sail',()=>{
 assert.deepEqual(sail(1,0,347.27,1.06,11.8,.05),['sail100','sail0','sail50','sail0']);
});

test('a long furling delay at the outer roadstead recovers at half sail on the shorter upwind tack',()=>{
 const commands=sail(3,0,44,1.12,16,.1);
 assert.deepEqual(commands.slice(0,2),['sail100','sail0']);
 assert.ok(commands.length===4||commands.length===6);
 for(let i=2;i<commands.length;i+=2)assert.deepEqual(commands.slice(i,i+2),['sail50','sail0']);
});

test('delayed furling on a broad approach avoids repeated runs across Palms',()=>{
 const commands=sail(3,0,72,1.12,16,.1);
 assert.deepEqual(commands.slice(0,2),['sail100','sail0']);
 assert.ok(commands.length>=4&&commands.length<=8);
 for(let i=2;i<commands.length;i+=2)assert.deepEqual(commands.slice(i,i+2),['sail50','sail0']);
});

test('a repeated captain stop, takeover or anchor cancels automatic overrun recovery',()=>{
 for(const action of ['manual','captain','anchor','auto']) {
  const {motion,helm,journal,orders}=setup(),s=motion.state,p=W.targets.fish;
  Object.assign(s,{...p,north:p.north-490,speed:10});
  assert.ok(journal.select(p));orders.cancelQueue();journal.update();
  assert.equal(orders.state.pending,'sail0');
  orders.cancelQueue();motion.setSail(0);
  if(action==='manual'){assert.ok(orders.issue('sail0'));orders.cancelQueue()}
  if(action==='captain'){helm.state.engaged=true;journal.update();helm.state.engaged=false}
  if(action==='anchor'){motion.setAnchor(true);journal.update();motion.setAnchor(false)}
  Object.assign(s,{north:p.north+420,speed:0});journal.update();
  assert.equal(orders.state.pending,action==='auto'?'sail50':null,action);
 }
});

test('the inside rock does not reverse an established clear turn, but still blocks an unsafe bow sweep',()=>{
 // Replay the same relative sweep against the relocated island.
 const green=W.project(W.islands.find(i=>i.feature==='green'));
 const ship={...W.lane(green.x-554,green.y-612),heading:327,speed:7.1,targetSail:1};
 const watch={owner:7},w={source:225};
 for(const turnRate of [0,7,16]) {
  const channel=Channel.create(),bearing=channel.guide({...ship,turnRate},watch,w,68);
  assert.equal(bearing===68,turnRate===16);
  assert.equal(channel.state.avoiding,turnRate!==16);
 }
 const channel=Channel.create();
 assert.equal(channel.guide(ship,{owner:6,engaged:true},w,68),68);
 assert.equal(channel.state.avoiding,false);
});

test('the watch issues half sail in either harbor and restores full sail on exit only for its own order',()=>{
 for(const action of ['auto','manual','anchor','takeover','cancel']){
  const {motion,journal,orders,helm}=setup(),s=motion.state;
  Object.assign(s,W.lane(500,0),{speed:4,sail:0,targetSail:0});helm.state.owner=7;
  assert.ok(journal.select(P.stages[1][0]));
  assert.equal(orders.state.pending,'sail50');
  orders.cancelQueue();motion.setSail(.5);
  if(action==='manual'){orders.issue('sail50');orders.cancelQueue()}
  if(action==='anchor')orders.issue('anchor');
  if(action==='takeover')helm.state.engaged=true;
  if(action==='cancel')journal.cancel();
  Object.assign(s,W.lane(1700,0));
  for(let i=0;i<12;i++)journal.update();
  assert.equal(orders.planned().sail,action==='auto'?1:.5,action);
  assert.deepEqual(orders.state.queue,[]);
 }
 const {motion,journal,orders,helm}=setup(),s=motion.state;
 const port=W.ports[1],approach=d=>T.offset({...port,heading:8},-d,0);helm.state.owner=7;
 Object.assign(s,approach(1700));assert.ok(journal.select(port));
 assert.equal(orders.state.pending,'sail100');orders.cancelQueue();
 Object.assign(s,approach(1480));journal.update();
 assert.equal(orders.state.pending,'sail50');orders.cancelQueue();motion.setSail(.5);
 Object.assign(s,approach(490));journal.update();
 assert.equal(orders.state.pending,'sail0');assert.equal(s.targetSail,0);
});

test('the watch clears the port light before turning back from an evasive tack towards Iron Bay',()=>{
 for(const dt of [.05,.1])for(const [east,offset,release] of [[-475,28,13900],[-675,4,13700],[-600,24,13900]]){
  const {motion,wind,channel,helm,journal,passage}=setup();
  const s=motion.state,h=helm.state,port=W.ports[1];
  channel.boundary=passage.boundary;
  // Plot the route at the fishery. Replay the offset approach to the
  // gate, then return the helm to that same route as the patrol disengages.
  Object.assign(s,W.targets.fish);
  assert.ok(journal.select(port));journal.course();
  Object.assign(s,{north:13300,east,heading:offset,speed:10,time:409,roughness:.38,sea:1,shipId:'nemesis'});
  Object.assign(h,{heading:s.heading,course:s.heading});
  let avoided=false;
  for(let i=0;i<50/dt&&s.north<15200;i++){
   const route=journal.course();
   const run=T.bearing(port.north-s.north,port.east-s.east)-offset;
   const course=channel.guide(s,h,wind.state,s.north<release?run:route);
   avoided||=channel.state.avoiding&&channel.state.hazard?.id==='light-gate-port';
   helm.update(dt,0,s,false,course);s.heading=h.heading;s.turnRate=h.rate;
   s.environment=W.environment(s.north,s.east,s.time);wind.update(dt,s);
   for(const y of wind.state.yards)wind.pull(y.id,dt);
   motion.update(dt,1,wind.state);
   assert.equal(channel.separate(s),null,'hull swept across the tower at step '+dt);
  }
  assert.ok(avoided);
  assert.ok(s.north>=15200&&W.dist(s,port)<1600,'returned to the channel beyond the gate');
 }
});
