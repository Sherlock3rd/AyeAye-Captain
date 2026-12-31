const {test}=require('node:test'),assert=require('node:assert/strict');
const W=require('../src/deck-world.js'),V=require('../src/deck-voyage.js'),S=require('../src/deck-shore.js');
test('both harbor safety envelopes reject natural, manual and contract-style near spawns',()=>{
for(const port of W.ports)for(const offset of [0,300,1000,1499]){
const motion={state:{north:port.north+offset,east:port.east,heading:0},setSea(){}},duel={all:[],history:[],encounterAt(){throw Error('harbor encounter')}};
const v=V.create({motion,duel,random:()=>0});assert.equal(v.spawn(),false);assert.equal(v.spawn(true),false);v.update(300);assert.equal(v.state.ships.length,0);
}});
test('hostile patrols stay outside the boundary and do not start a new encounter with a sheltered vessel',()=>{
const motion={state:{north:0,east:0,heading:0,speed:0},setSea(){}},duel={all:[],history:[],encounterAt(){throw Error('harbor encounter')}},v=V.create({motion,duel,random:()=>1});
v.state.ships.push({id:'test-patrol',north:1550,east:0,heading:180,status:'patrol',speed:5,age:0,warned:true,warnedAt:0});
for(let i=0;i<1200;i++){v.update(.05);assert.ok(W.ports.every(p=>W.dist(p,v.state.ships[0])>=W.harborRadius));}
});
test('free-water spawning still works, candidates cannot materialize in the nearby safety zone',()=>{
const motion={state:{north:1700,east:0,heading:180},setSea(){}},duel={all:[],history:[],encounterAt:()=>false},v=V.create({motion,duel,random:()=>.5});
for(let i=0;i<30;i++){const s=v.spawn(true);if(s){assert.ok(!W.inHarbor(s));s.status='resolved';}}
Object.assign(motion.state,{north:-8000,east:-8000});assert.ok(v.spawn(true));
});
test('shore motion is bounded, diversifies after disembarkation and recalls even the helmsman',()=>{
const sim={crew:Array.from({length:16},(_,id)=>({id})),order(){}},rescue={state:{tasks:sim.crew.map(()=>({}))}},ports={state:{docked:'a'},safe:()=>true,leave(){this.state.docked=null}},shore=S.create({sim,rescue,ports});shore.update(0);
let mixed=false;for(let i=0;i<1800;i++){const before=shore.state.actors.map(a=>[a.x,a.z]);shore.update(.05);shore.state.actors.forEach((a,k)=>assert.ok(Math.hypot(a.x-before[k][0],a.z-before[k][1])<=4.251));if(i>600&&new Set(shore.state.actors.filter(a=>a.moving).map(a=>Math.round(a.heading))).size>=3)mixed=true;}
assert.ok(mixed);assert.ok(sim.crew[7].portAway);assert.ok([1,3,4].every(id=>!sim.crew[id].portAway));shore.recall();for(let i=0;i<1600;i++)shore.update(.05);assert.equal(ports.state.docked,null);assert.ok(sim.crew.every(c=>!c.portAway));
});
test('moving residents meet the captain before dialogue, and each port has its own residents',()=>{
const sim={crew:Array.from({length:16},(_,id)=>({id})),order(){}},rescue={state:{tasks:sim.crew.map(()=>({}))}},ports={state:{docked:'a'},safe:()=>true,port:()=>W.ports[0]},spoken=[];
const shore=S.create({sim,rescue,ports,onTalk:r=>spoken.push(r.id)});for(let i=0;i<800;i++)shore.update(.05);const names=shore.state.residents.map(r=>r.name);assert.equal(names.length,6);shore.converse(105);assert.equal(spoken.length,0);for(let i=0;i<1600&&!spoken.length;i++)shore.update(.05);assert.deepEqual(spoken,[105]);assert.ok(shore.state.actors[6].action.startsWith('等候'));const a=shore.state.actors[6],r=shore.state.residents.find(r=>r.id===105);assert.ok(Math.hypot(a.x-r.x,a.z-r.z)<45);ports.state.docked='b';shore.update(.05);assert.notDeepEqual(shore.state.residents.map(r=>r.name),names);
});