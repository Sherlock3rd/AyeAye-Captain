const {test}=require('node:test'),assert=require('node:assert/strict'),P=require('../src/deck-ports.js'),W=require('../src/deck-world.js'),Life=require('../src/deck-life.js'),Motion=require('../src/deck-motion.js'),Flood=require('../src/deck-flood.js');
function fixture(){const motion=Motion.create(),life=Life.create({random:()=>.1}),duel={all:[],history:[]},flood={total:0},sim={crew:Array.from({length:16},(_,id)=>({id,name:'crew'+id,path:[]}))},rescue={state:{tasks:Array.from({length:16},()=>({})),transports:[]},override(){}},systems={parts:{main:{hp:100}},reset(){this.parts.main.hp=100}},damage={state:{repairCost:0},repair(){this.state.repairCost=0}},flooding={reset(){flood.total=0}},queued=[],journal={record(){},cancel(){},select(){return true}},orders={state:{queue:[],pending:null,anchor:null},issue(k){queued.push(k)},cancelQueue(){}},voyage={state:{ships:[],time:0},spawn(){if(this.state.ships.filter(s=>s.status!=='resolved').length>=3)return false;const ship={id:'s'+(this.state.ships.length+1),status:'patrol'};this.state.ships.push(ship);return ship;}};
const ports=P.create({motion,life,duel,flood,sim,rescue,systems,damage,flooding,journal,orders,voyage});return {ports,motion,life,duel,flood,sim,rescue,systems,damage,voyage,queued,orders};}
function finishDeparture(f){const {north,east}=f.motion.state;f.motion.setAnchor(false);f.ports.update();f.ports.authorizeNavigation();for(let i=0;i<1000&&f.ports.state.phase==='departing';i++)f.ports.update(.5);Object.assign(f.motion.state,{north,east});}
function dock(f){finishDeparture(f);assert.ok(f.ports.dock());assert.equal(f.ports.state.docked,null);f.ports.update(.1);f.ports.update(.1);f.motion.setAnchor(true);f.ports.update(.1);assert.ok(f.ports.state.docked);}

test('four concurrent contracts: idempotence, independent progress, rewards and abandonment',()=>{
 const f=fixture(),p=f.ports;for(const id of ['fish','passengers','cargo','pirates'])assert.ok(p.accept(id));assert.equal(p.contracts().length,4);
 for(const m of p.contracts())assert.equal(p.accept(m.id),false);assert.equal(f.voyage.state.reserveHunt,true);
 assert.ok(p.abandon('passengers'));assert.equal(p.contracts().length,3);assert.equal(f.voyage.state.reserveHunt,true);assert.ok(p.accept('passengers'));
 const fish=p.contracts().find(m=>m.id==='fish'),pirates=p.contracts().find(m=>m.id==='pirates');
 f.life.state.catchEvents=[{serial:1,fish:true,...W.targets.fish},{serial:2,fish:true,...W.targets.fish},{serial:3,fish:true,...W.targets.fish}];f.life.state.catchSerial=3;
 pirates.shipIds=['p1','p2','p3'];f.duel.history.push(...pirates.shipIds.map(worldId=>({worldId,result:'sunk'})));p.update();
 assert.equal(fish.caught,3);assert.equal(pirates.defeated.length,3);p.update();assert.equal(fish.caught,3);
 assert.equal(p.deliver('fish'),false);p.state.docked='b';const before=p.state.gold;
 for(const id of ['cargo','fish','pirates','passengers']){assert.ok(p.deliver(id));assert.equal(p.deliver(id),false);}
 assert.equal(p.state.gold,before+1950);assert.equal(p.contracts().length,0);assert.equal(p.state.completed.length,4);assert.equal(f.voyage.state.reserveHunt,false);
});
test('non-first contracts update at sea and retain pirate reserve independently',()=>{
 const f=fixture(),p=f.ports;for(const id of ['fish','cargo','passengers','pirates'])p.accept(id);
 p.state.docked=null;Object.assign(f.motion.state,{north:1500,east:0});p.update();
 assert.equal(p.contracts().find(m=>m.id==='cargo').spawned,1);assert.equal(p.contracts().find(m=>m.id==='passengers').spawned,1);
 p.abandon('cargo');assert.equal(f.voyage.state.reserveHunt,true);p.abandon('pirates');assert.equal(f.voyage.state.reserveHunt,false);
 f.flood.sinking=true;p.update();assert.ok(p.contracts().every(m=>m.status==='failed'));
});
