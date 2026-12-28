const {test}=require('node:test'),assert=require('node:assert/strict');
const T=require('../src/deck-tactics.js'),Channel=require('../src/deck-channel.js'),Motion=require('../src/deck-motion.js'),Pets=require('../src/deck-pets.js'),Voyage=require('../src/deck-voyage.js'),Routine=require('../src/deck-routine.js');
const {battle}=require('./support/deck-battle.cjs');
test('head-on and crossing collision report closing speed; separated hulls do not hit twice',()=>{
 for(const heading of [180,90]){const p={north:0,east:0,heading:0,speed:11},f={north:heading===90?250:340,east:0,heading,speed:8};const hit=T.separate(p,f);assert.ok(hit&&hit.speed>3);assert.ok(p.speed<11);assert.equal(T.separate(p,f),undefined);}
 const p={north:0,east:0,heading:0,speed:0},f={north:0,east:100,heading:0,speed:0};assert.equal(T.separate(p,f).speed,0);
});
test('ramming damages both real combat hulls and has a contact cooldown',()=>{
 const b=battle('duel'),f=b.d.foe;Object.assign(b.s,{north:0,east:0,heading:0,speed:11});Object.assign(f,{north:350,east:0,heading:180,speed:8});
 b.duel.update(.01);assert.ok(b.damage.state.repairCost>0);assert.ok(f.modules.some(m=>m.grade>0));const panels=f.modules.map(m=>m.grade);
 b.duel.update(.01);assert.deepEqual(f.modules.map(m=>m.grade),panels);assert.ok(b.modules.some(m=>m.grade>0));
});
test('reef contact exposes impact and depenetrates once, including enemy hull',()=>{
 for(const enemy of [false,true]){const c=Channel.create(),s={north:1900,east:26,heading:0,speed:10,waveX:0,waveZ:0,windTurn:0};const hit=c.separate(s,enemy);assert.ok(hit&&hit.speed===10);assert.ok(s.speed<4);assert.equal(c.separate(s,enemy),null);}
});
test('enemy reef damage is applied through the real combat tick',()=>{
 const b=battle('duel'),f=b.d.foe;Object.assign(f,{north:1920,east:26,heading:0,speed:9});b.duel.update(.01);assert.ok(f.modules.some(m=>m.grade>0));assert.ok(f.scars.length>0);
});
test('lookout warning precedes encounter and patrol approaches continuously',()=>{
 const starts=[],events=[],motion={state:{north:-8000,east:-8000,heading:0},setSea(){}},duel={all:[],history:[],encounterAt(s){starts.push({...s});return true}};
 const v=Voyage.create({motion,duel,random:()=>1,onSight:t=>events.push(t)}),s=v.spawn(true);s.north=-6000;s.east=-7900;s.heading=180;
 v.update(.1);assert.equal(events.length,1);assert.equal(starts.length,0);let prev=s.north;
 for(let i=0;i<600&&!starts.length;i++){v.update(.1);assert.ok(Math.abs(s.north-prev)<6);prev=s.north;}
 assert.equal(starts.length,1);assert.equal(events.length,1);assert.equal(s.status,'engaged');assert.ok(starts[0].north-motion.state.north<1250);
});
test('cats traverse bounded deck routes, pause, yield, and never join combat',()=>{
 const m=Pets.create(),start=m.cats.map(c=>[c.x,c.z]);
 for(let i=0;i<3000;i++)m.update(.1,{danger:i>1500,crew:[]});
 for(const [i,c]of m.cats.entries()){assert.ok(c.x>=180&&c.x<=480&&Math.abs(c.z)<=23);assert.ok(c.invincible&&!c.combatant);assert.notDeepEqual([c.x,c.z],start[i]);}
 const before=JSON.stringify(m.cats);m.update(0);assert.equal(JSON.stringify(m.cats),before);
 const c=m.cats[0];c.wait=0;c.fleeing=false;c.path=[{x:c.x+20,y:c.y,z:c.z,deck:c.deck}];const direction=c.direction;for(let i=0;i<30;i++)m.update(.1,{crew:[{deck:c.deck,y:c.y,x:c.x,z:c.z}]});assert.equal(c.direction,-direction);
});
test('swing has eased departures and exact hand-to-rope length on both arcs',()=>{
 for(const t of [6.01,9,12.99,16.01,20,22.99]){const p=Routine.aerial({kind:'swing',elapsed:t});assert.ok(Math.abs(Math.hypot(p.x-p.anchor.x,p.height+15-p.anchor.y)-100)<1e-7);}
 const a=Routine.aerial({kind:'swing',elapsed:6}),b=Routine.aerial({kind:'swing',elapsed:6.01});assert.ok(Math.abs(b.x-a.x)<.01);
});
test('increased cruise retains real distance, inertia and anchor braking',()=>{const m=Motion.create();m.update(10);assert.equal(m.state.speed,16);assert.ok(m.state.travel>600);m.setAnchor(true);m.update(5);assert.equal(m.state.speed,0);const n=m.state.north;m.update(2);assert.equal(m.state.north,n);});
test('fresh encounter clears previous impact cooldown',()=>{const b=battle('duel');b.d.lastCollision=300;b.duel.start('duel');assert.equal(b.d.lastCollision,-10);});
test('a recalled lookout descends continuously before rejoining the deck workforce',()=>{
 const Routes=require('../src/deck-routes.js'),Roster=require('../src/deck-roster.js'),Life=require('../src/deck-life.js');const sim=Routes.create(Roster.fresh().crew);sim.addCaptain();sim.addHelmsman();sim.enlist(Roster.reserve());
 const life=Life.create();life.state.seconds=12*3600;const tasks=sim.crew.map(()=>({kind:'patrol'})),orders={state:{battle:false}},routine=Routine.create({life,sim,tasks,motion:{state:{gear:{main:{hp:100},fore:{hp:100},aft:{hp:100}}}},flood:{},duel:{all:[]},orders,random:()=>1});routine.state.needs.forEach(n=>{n.hunger=0;n.fatigue=0});
 for(let i=0;i<300;i++){sim.update(.1);routine.update(.1);}assert.equal(routine.jobs.get(11).kind,'lookout');routine.state.needs[11].sick=true;routine.update(.1);assert.ok(routine.state.descents.some(d=>d.id===11));let previous=routine.state.descents.find(d=>d.id===11).height;
 for(let i=0;i<100;i++){sim.update(.1);routine.update(.1);const d=routine.state.descents.find(d=>d.id===11);if(d){assert.ok(d.height<=previous);assert.ok(previous-d.height<5);previous=d.height;}}
 assert.equal(sim.crew[11].aerialReturn,undefined);assert.equal(routine.state.descents.length,0);
});
