const {test}=require('node:test'),assert=require('node:assert/strict'),P=require('../src/deck-ports.js'),W=require('../src/deck-world.js'),Life=require('../src/deck-life.js'),Motion=require('../src/deck-motion.js'),Flood=require('../src/deck-flood.js');
function fixture({crewChanges=false}={}){const motion=Motion.create(),life=Life.create({random:()=>.1}),duel={all:[],history:[]},flood={total:0},sim={crew:Array.from({length:16},(_,id)=>({id,name:'crew'+id,path:[]}))},rescue={state:{tasks:Array.from({length:16},()=>({})),transports:[]},override(){}},systems={parts:{main:{hp:100}},reset(){this.parts.main.hp=100}},damage={state:{repairCost:0},repair(){this.state.repairCost=0}},flooding={reset(){flood.total=0}},queued=[],journal={record(){},cancel(){},select(){return true}},orders={state:{queue:[],pending:null,anchor:null},issue(k){queued.push(k)},cancelQueue(){}},voyage={state:{ships:[],time:0},spawn(){if(this.state.ships.filter(s=>s.status!=='resolved').length>=3)return false;const ship={id:'s'+(this.state.ships.length+1),status:'patrol'};this.state.ships.push(ship);return ship;}};
const ports=P.create({crewChanges,motion,life,duel,flood,sim,rescue,systems,damage,flooding,journal,orders,voyage});return {ports,motion,life,duel,flood,sim,rescue,systems,damage,voyage,queued,orders};}
function finishDeparture(f){const {north,east}=f.motion.state;f.motion.setAnchor(false);f.ports.update();f.ports.authorizeNavigation();for(let i=0;i<1000&&f.ports.state.phase==='departing';i++)f.ports.update(.5);Object.assign(f.motion.state,{north,east,speed:0});}
function dock(f){finishDeparture(f);assert.ok(f.ports.dock());assert.equal(f.ports.state.docked,null);f.ports.update(.1);f.ports.update(.1);f.motion.setAnchor(true);f.ports.update(.1);assert.ok(f.ports.state.docked);}
test('fixed crew cannot be changed from port actions, including an older roster and batch requests',()=>{
 const {ports:p,sim,life}=fixture();
 assert.equal(p.crewChanges,false);
 assert.equal(p.personnel(8,false),false);
 assert.ok(!sim.crew[8].ashore);
 sim.crew[9].ashore=true;
 const original=JSON.stringify(sim.crew);
 assert.equal(p.personnel(9,true),false);
 assert.equal(p.recruitBatch([9]),false);
 assert.equal(JSON.stringify(sim.crew),original);assert.equal(p.state.gold,900);
 p.state.gold=0;life.state.day++;p.update();const owed=p.debt();
 assert.ok(owed>0);p.state.gold=900;assert.ok(p.payWages());
 assert.equal(p.state.gold,900-owed);assert.equal(p.debt(),0);assert.equal(p.payWages(),false);
 assert.equal(JSON.stringify(sim.crew),original);
});
test('batch recruitment validates the entire selection before charging and cannot duplicate hires',()=>{
 const f=fixture({crewChanges:true}),p=f.ports;for(const id of [0,1,2])assert.ok(p.personnel(id,false));
 const cash=p.state.gold;p.state.gold=239;assert.equal(p.recruitBatch([0,1]),false);assert.equal(p.state.gold,239);assert.ok(f.sim.crew[0].ashore&&f.sim.crew[1].ashore);
 p.state.gold=cash;assert.equal(p.recruitBatch([0,0]),false);assert.equal(p.recruitBatch([0,99]),false);p.maxCrew=14;assert.equal(p.recruitBatch([0,1]),false);assert.equal(p.state.gold,cash);
 p.maxCrew=16;assert.ok(p.recruitBatch([0,1]));assert.equal(p.state.gold,cash-240);assert.equal(p.recruitBatch([0,1]),false);assert.equal(p.state.gold,cash-240);assert.ok(f.sim.crew[2].ashore);
});
function move(f,p){Object.assign(f.motion.state,{north:p.north,east:p.east,speed:0});}

test('refill is an atomic quoted purchase, respects gate, market availability and existing surplus',()=>{const f=fixture(),p=f.ports,s=f.life.state.stock;p.locationGate=()=>false;assert.equal(p.refill(),false);p.locationGate=()=>true;s.food=0;s.water=10;s.cargo=33;Object.keys(p.state.markets.a).forEach(k=>p.state.markets.a[k]=300);const before=structuredClone(s);p.state.gold=0;assert.equal(p.refill(),false);assert.deepEqual(s,before);p.state.gold=10000;p.state.markets.a.food=2;assert.equal(p.refill(),false);assert.deepEqual(s,before);p.state.markets.a.food=300;const q=p.refillQuote(),cash=p.state.gold;assert.ok(p.refill());assert.equal(p.state.gold,cash-q.cost);for(const [k,target]of Object.entries(p.refillTargets))assert.ok(s[k]>=target);assert.equal(s.cargo,33);const done=structuredClone(s),paid=p.state.gold;assert.equal(p.refill(),false);assert.deepEqual(s,done);assert.equal(p.state.gold,paid);s.water+=f.life.cargo.room('water');assert.equal(p.trade('water',64),false);assert.equal(p.state.gold,paid);});
test('departure waits for anchor and explicit destination; dock is staged and rejects remote/combat requests',()=>{
 const f=fixture(),p=f.ports;assert.equal(p.state.docked,'a');assert.equal(f.motion.state.anchored,true);p.leave();assert.deepEqual(f.queued,['weigh']);assert.equal(p.authorizeNavigation(),false);assert.equal(p.dock(),false);
 f.motion.setAnchor(false);p.update();assert.equal(p.state.phase,'awaiting');assert.equal(f.motion.state.sail,0);assert.equal(f.motion.state.harborHold,true);p.authorizeNavigation();assert.equal(f.motion.state.harborHold,true);for(let i=0;i<1000&&p.state.phase==='departing';i++)p.update(.5);assert.equal(p.state.phase,'sailing');assert.equal(f.motion.state.harborHold,false);
 move(f,{north:3000,east:0});assert.equal(p.dock(),false);move(f,W.ports[1]);f.duel.all=[{state:{active:true}}];assert.equal(p.dock(),false);f.duel.all=[];
 assert.ok(p.dock());assert.equal(p.state.docked,null);p.update(.1);assert.equal(p.state.phase,'anchoring');assert.ok(f.queued.includes('anchor'));assert.equal(p.state.docked,null);f.motion.setAnchor(true);p.update(.1);assert.equal(p.state.docked,'b');
});
test('trade conservation, insufficiency and hostile/remote transactions',()=>{const f=fixture(),s=f.ports.state;const stock=f.life.state.stock.water;assert.equal(f.ports.trade('water',5),false);assert.ok(f.ports.trade('water',64,false,{to:'main:310'}));assert.equal(s.gold,772);assert.equal(f.life.state.stock.water,stock+64);assert.equal(f.ports.trade('water',5,true,{from:'main:310'}),false);assert.ok(f.ports.trade('water',64,true,{from:'main:310'}));assert.equal(s.gold,836);assert.equal(f.life.state.stock.water,stock);s.gold=0;assert.equal(f.ports.trade('cargo',5),false);assert.equal(f.ports.trade('bad',1),false);for(const n of [-1,1.2,NaN,Infinity,100])assert.equal(f.ports.trade('water',n),false);f.ports.leave();assert.equal(f.ports.trade('water',1,true),false);});
test('cargo reserved separately; two waves total five and no premature/double reward',()=>{const f=fixture(),p=f.ports;assert.ok(p.accept('cargo'));assert.equal(p.accept('cargo'),false);assert.equal(f.life.state.stock.cargo,20);assert.equal(p.state.mission.sealed,10);assert.equal(p.deliver(),false);p.leave();move(f,{north:1500,east:0});p.update();p.update();p.update();assert.equal(p.state.mission.spawned,2);move(f,W.chartPoint(5200,0));p.update();assert.equal(p.state.mission.spawned,3);p.update();assert.equal(p.state.mission.spawned,3);for(const s of f.voyage.state.ships)s.status='resolved';p.update();p.update();assert.equal(p.state.mission.spawned,5);move(f,W.ports[1]);dock(f);assert.equal(p.deliver(),true);assert.equal(p.state.gold,1550);assert.equal(p.deliver(),false);assert.equal(p.state.gold,1550);});
test('passenger ambush occurs once; losing enemy contact does not fail delivery',()=>{const f=fixture(),p=f.ports;p.accept('passengers');p.leave();move(f,{north:1300,east:200});p.update();assert.equal(p.state.mission.passengers,3);assert.equal(p.state.mission.spawned,1);f.duel.history.push({worldId:p.state.mission.shipIds[0],result:'lost'});p.update();assert.equal(p.state.mission.status,'active');move(f,W.ports[1]);dock(f);assert.ok(p.deliver());assert.equal(p.state.gold,1220);});
test('hunt requires target region and only credited targets, escape replenishes pursuit',()=>{const f=fixture(),p=f.ports;p.accept('pirates');p.leave();move(f,{north:2000,east:0});p.update();assert.equal(p.state.mission.spawned,0);move(f,W.targets.pirate);for(let i=0;i<4;i++)p.update();assert.equal(p.state.mission.spawned,3);f.duel.history.push({worldId:'unrelated',result:'sunk'});p.update();assert.equal(p.ready(),false);const first=f.voyage.state.ships[0];first.status='resolved';f.duel.history.push({worldId:first.id,result:'escape'});p.update();assert.equal(p.state.mission.defeated.length,0);assert.equal(p.state.mission.spawned,3);for(const id of p.state.mission.shipIds)f.duel.history.push({worldId:id,result:'sunk'});p.update();assert.equal(p.ready(),true);move(f,W.ports[0]);dock(f);assert.equal(p.deliver(),false);p.leave();move(f,W.ports[1]);dock(f);assert.ok(p.deliver());assert.equal(p.state.gold,1700);});
test('fishing counts actual landed catches in region after acceptance, never old stock or junk',()=>{const f=fixture(),p=f.ports;f.life.state.catchSerial=5;f.life.state.catchEvents=[{serial:5,fish:true,...W.targets.fish}];p.accept('fish');p.leave();p.update();assert.equal(p.state.mission.caught,0);f.life.state.catchEvents.push({serial:6,fish:false,...W.targets.fish},{serial:7,fish:true,north:0,east:0});f.life.state.catchSerial=7;p.update();assert.equal(p.state.mission.caught,0);
move(f,W.targets.fish);f.life.state.location={...W.targets.fish};for(let fish=0;fish<3;fish++){assert.ok(f.life.cast(true));f.life.update(3.6);assert.ok(f.life.reel());for(let i=0;i<500&&!f.life.state.fish.done;i++){f.life.setReeling(f.life.state.fish.tension<.65);f.life.update(.05);}assert.equal(f.life.state.fish.phase,'landed');p.update();}assert.equal(p.state.mission.caught,3);p.update();assert.equal(p.state.mission.caught,3);move(f,W.ports[1]);dock(f);assert.ok(p.deliver());assert.equal(p.accept("fish"),false);});
test('failed mission cannot reward; abandonment releases exclusive slot',()=>{const f=fixture();f.ports.accept('cargo');f.flood.sinking=true;f.ports.update();assert.equal(f.ports.state.mission.status,'failed');assert.equal(f.ports.deliver(),false);f.flood.sinking=false;f.ports.abandon();assert.ok(f.ports.accept('fish'));});
test('dismissal protects bridge, injury and minimum complement; recruit charges once',()=>{const f=fixture({crewChanges:true}),p=f.ports;assert.equal(p.personnel(6,false),false);assert.equal(p.personnel(7,false),false);f.rescue.state.tasks[8].injured=true;assert.equal(p.personnel(8,false),false);f.rescue.state.tasks[8].injured=false;assert.ok(p.personnel(8,false));assert.equal(f.sim.crew[8].ashore,true);assert.ok(p.personnel(8,true));assert.equal(p.state.gold,780);assert.equal(p.personnel(8,true),false);for(let i=0;i<16;i++)if(![6,7].includes(i))p.personnel(i,false);assert.equal(f.sim.crew.filter(c=>!c.ashore).length,6);assert.equal(p.personnel(15,false),false);});
test('repair quote reflects actual damage and cannot charge twice; refit affects propulsion and pumps',()=>{const f=fixture(),p=f.ports;assert.equal(p.repair(),false);f.damage.state.repairCost=40;f.systems.parts.main.hp=60;f.flood.total=.2;assert.equal(p.repairCost(),100);
 assert.equal(p.repair(),false);assert.equal(p.state.gold,900);
 const yard=W.roadsteads.find(r=>r.stage===2);
 Object.assign(p.state,{docked:null,phase:'sailing'});
 Object.assign(f.motion.state,{docked:false,anchored:true,north:yard.north,east:yard.east,speed:0});
 assert.ok(p.repair());assert.equal(p.state.gold,800);assert.equal(p.repairCost(),0);assert.equal(p.repair(),false);p.upgrade('sails');assert.equal(f.motion.state.speedBonus,.06);p.upgrade('pumps');assert.equal(f.flood.pumpBonus,.2);p.state.gold=10000;for(let i=0;i<10;i++)p.upgrade('sails');assert.equal(p.state.upgrades.sails,3);const flooding=Flood.create(()=>40);flooding.state.water[0]=.5;flooding.state.pumpBonus=.6;assert.ok(Math.abs(flooding.state.drain(0,.1)-.16)<1e-10);});
test('shared geography and environment: berth clearance, richer terrain, smooth weather boundary',()=>{assert.equal(W.islands.length,37);assert.ok(W.reefs.length>20);for(const p of W.ports)assert.ok(W.obstacles().every(q=>W.dist(p,q)>q.r+270));for(const t of Object.values(W.targets))assert.ok(W.obstacles().every(q=>W.dist(t,q)>q.r+270));const bay=W.environment(0,0),storm=W.environment(85000,0),east=W.environment(40000,50000);assert.ok(bay.roughness<storm.roughness);assert.ok(east.cross>.8);for(let north=50000;north<90000;north+=500)assert.ok(Math.abs(W.environment(north,0).roughness-W.environment(north+1,0).roughness)<.01);});
test('daily payroll is once per day, insufficient funds accrue debt and dismissed crew stop accruing',()=>{const f=fixture({crewChanges:true}),p=f.ports,daily=p.dailyWages();f.life.state.day++;p.update();assert.equal(p.state.gold,900-daily);p.update();assert.equal(p.state.gold,900-daily);p.state.gold=0;f.life.state.day+=2;p.update();assert.equal(p.debt(),2*daily);assert.equal(p.personnel(8,false),false);p.state.gold=1000;assert.ok(p.payWages());assert.equal(p.state.gold,1000-2*daily);assert.equal(p.debt(),0);assert.equal(p.payWages(),false);assert.ok(p.personnel(8,false));assert.equal(p.dailyWages(),daily-p.wage(f.sim.crew[8]));});

test('anchor queued and active phases never permit early shore entry; final approach remains continuous',()=>{
 const f=fixture(),p=f.ports;p.leave();finishDeparture(f);move(f,{north:300,east:0});assert.ok(p.dock());p.update(.05);assert.equal(p.state.phase,'berthing');assert.ok(f.motion.state.north>299&&f.motion.state.north<300);assert.equal(p.state.docked,null);
 for(let i=0;i<70&&p.state.phase==='berthing';i++)p.update(.05);assert.equal(p.state.phase,'anchoring');f.motion.setAnchor(true);f.orders.state.pending='anchor';p.update();assert.equal(p.state.docked,null);f.orders.state.pending=null;f.orders.state.anchor='anchor';p.update();assert.equal(p.state.docked,null);f.orders.state.anchor=null;p.update();assert.equal(p.state.docked,'a');
});
test('an underway ship brakes, slides broadside and arrives once at either quay within six seconds',()=>{
 for(const port of W.ports)for(const shipId of ['nemesis','brig8','cutter2']){
  const f=fixture(),s=f.motion.state,p=f.ports;
  p.leave();finishDeparture(f);
  Object.assign(s,{north:port.north,east:port.east+(port.id==='a'?500:-500),shipId,heading:0,speed:16,sail:1,targetSail:1});
  const before={...s};assert.ok(p.dock());assert.equal(p.dock(),false);
  for(let i=0;i<120&&p.state.phase!=='anchoring';i++){
   const last=s.east;f.motion.update(.05,1);p.update(.05);
   assert.equal(s.north,port.north);assert.equal(s.heading,0);
   assert.ok(Math.abs(s.east-port.east)<=Math.abs(last-port.east));assert.ok(Math.abs(s.east-last)<7);
   assert.equal(p.state.docked,null);assert.equal(s.harborHold,true);
  }
  assert.equal(p.state.phase,'anchoring');assert.equal(s.east,port.east);
  assert.ok(Math.abs(s.travel-before.travel-500)<1e-6);assert.equal(s.speed,0);assert.equal(s.pilotSpeed,0);
  assert.deepEqual(f.queued.filter(key=>key==='anchor'),['anchor']);
  f.motion.setAnchor(true);p.update(.05);assert.equal(p.state.docked,port.id);
 }
});
test('first landing keeps the short cutter cue before the anchor and gangway',()=>{
 const f=fixture(),s=f.motion.state,p=f.ports;p.leave();finishDeparture(f);
 Object.assign(s,{north:-45,east:5.5,heading:346,shipId:'cutter2',speed:.55,fteStage:'approach'});
 assert.ok(p.dock());for(let i=0;i<15;i++)p.update(.05);
 assert.equal(p.state.phase,'berthing');assert.equal(p.state.docked,null);
 p.update(.05);assert.equal(p.state.phase,'anchoring');assert.equal(s.north,0);assert.equal(s.east,0);assert.equal(s.heading,0);
 f.motion.setAnchor(true);p.update();assert.equal(p.state.docked,'a');
});
test('cancel and combat interruption release an approaching harbor without docking',()=>{
 const f=fixture(),p=f.ports;p.leave();finishDeparture(f);move(f,{north:500,east:0});assert.ok(p.dock());p.cancelApproach();assert.equal(p.state.phase,'sailing');assert.equal(p.state.berth,null);assert.ok(p.dock());f.duel.all=[{state:{active:true}}];p.update();assert.equal(p.state.phase,'sailing');assert.equal(p.state.docked,null);assert.equal(f.motion.state.harborHold,false);
});

test('docking is offered only within 500 units of the actual berth in open water',()=>{
 for(const port of W.ports){
  const f=fixture(),p=f.ports;p.leave();finishDeparture(f);
  move(f,{north:port.north-501,east:port.east});assert.equal(p.canDock(),false);assert.equal(p.dock(),false);
  move(f,{north:port.north-500,east:port.east});assert.equal(p.canDock(),true);
  p.update(.1);assert.equal(p.state.phase,'sailing','entering range must not commandeer the ship');
  move(f,{north:port.islandNorth,east:port.islandEast});assert.equal(p.canDock(),false);
  move(f,port);f.flood.sinking=true;assert.equal(p.canDock(),false);f.flood.sinking=false;
  f.orders.state.pending='anchor';assert.equal(p.canDock(),false);f.orders.state.pending=null;
  p.state.phase='departing';assert.equal(p.canDock(),false);
 }
});

test('nearby docking takes control immediately, rejects duplicate/navigation orders and waits for real anchor work',()=>{
 const f=fixture(),p=f.ports;p.leave();finishDeparture(f);move(f,{north:-450,east:0});
 f.motion.state.speed=4;f.motion.setSail(1);const before={north:f.motion.state.north,east:f.motion.state.east,heading:f.motion.state.heading};
 assert.ok(p.dock());assert.equal(f.motion.state.harborHold,true);assert.equal(f.motion.state.targetSail,0);
 assert.deepEqual({north:f.motion.state.north,east:f.motion.state.east,heading:f.motion.state.heading},before);
 assert.equal(p.dock(),false);assert.equal(p.authorizeNavigation(W.ports[1]),false);p.update(.1);assert.equal(p.state.phase,'approaching');
 f.motion.state.speed=0;f.motion.setAnchor(true);p.update(.1);assert.equal(p.state.phase,'approaching');
 f.motion.setAnchor(false);f.orders.state.anchor='weigh';p.update(.1);assert.equal(p.state.phase,'approaching');
 f.orders.state.anchor=null;for(let i=0;i<2000&&p.state.phase!=='anchoring';i++)p.update(.05);
 assert.equal(p.state.phase,'anchoring');assert.equal(p.state.docked,null);f.motion.setAnchor(true);p.update(.1);assert.equal(p.state.docked,'a');
});

 test('tavern round is atomic, gated, per port/day and raises active crew morale and relieves fatigue',()=>{
 const f=fixture(),p=f.ports,needs=f.sim.crew.map((c,id)=>({fatigue:20}));f.sim.crew[2].ashore=true;
 p.locationGate=()=>false;assert.equal(p.buyRound(needs),false);assert.equal(p.state.gold,900);
 p.locationGate=()=>true;p.state.gold=59;assert.equal(p.buyRound(needs),false);assert.equal(p.state.gold,59);
 p.state.gold=900;assert.equal(p.buyRound([]),false);assert.equal(p.state.gold,900);
 assert.equal(p.buyRound(needs),true);assert.equal(p.state.gold,840);assert.equal(needs[0].fatigue,12);assert.equal(needs[2].fatigue,20);
 assert.equal(p.buyRound(needs),false);assert.equal(p.state.gold,840);assert.equal(needs[0].spirit,8);assert.equal(needs[2].spirit,undefined);
 f.life.state.day++;assert.equal(p.buyRound(needs),false);assert.equal(p.state.gold,840); // Full morale
 needs.forEach(n=>n.hunger=48);
 assert.equal(p.buyRound(needs),true);assert.equal(needs[0].fatigue,4);assert.equal(needs[0].spirit,16);
 f.life.state.day++;f.duel.all=[{state:{active:true}}];assert.equal(p.buyRound(needs),false);assert.equal(p.state.gold,780);
});

test('pilot movement publishes speed and wave travel without double physics movement',()=>{
 const f=fixture(),s=f.motion.state;f.ports.leave();f.motion.setAnchor(false);f.ports.update();f.ports.authorizeNavigation();
 const before={...s};f.ports.update(.1);assert.ok(s.speed>2);assert.ok(s.travel>before.travel);assert.ok(s.waveX!==before.waveX||s.waveZ!==before.waveZ);
 const pose={north:s.north,east:s.east,distance:s.distance};f.motion.update(.1,1);assert.equal(s.north,pose.north);assert.equal(s.east,pose.east);assert.equal(s.distance,pose.distance);assert.ok(s.speed>2);
 f.ports.update();assert.ok(s.speed>2,'zero-time bookkeeping preserves pilot speed');
});

test('each inn sells one fixed neighbour, keeping the offer until the last purchase actually expires',()=>{
 const f=fixture(),p=f.ports,t=p.tavern,T=require('../src/deck-trade.js'),clock=f.life.state;
 p.locationGate=key=>key==='crew';
 const a=t.letterQuote();assert.equal(a.id,'island-4');assert.equal(a.days,3);
 assert.equal(t.inquire('island-8',a),false);assert.equal(t.inquire('b'),false);
 clock.day=4;clock.seconds=86399.75;p.refreshMarkets();
 assert.equal(t.letterQuote().id,a.id);assert.equal(t.letterQuote().days,a.days);
 assert.equal(t.inquire(a.id,a),false);assert.equal(p.state.gold,900);
 p.state.markets[a.id].food=0;
 const current=t.letterQuote();assert.ok(t.inquire(a.id,current));assert.equal(p.state.gold,880);
 const old=structuredClone(t.read(a.id));assert.equal(old.goods.food.left,0);
 assert.equal(old.goods.food.ask,T.price(a.id,'food',4));
 assert.equal(old.goods.flag.bid,T.price(a.id,'flag',4,true));
 p.state.markets[a.id].food=88;clock.day++;clock.seconds=1;p.refreshMarkets();
 assert.deepEqual(t.read(a.id),old);assert.equal(t.letterQuote().ready,false);
 assert.equal(t.inquire(a.id,current),false);assert.equal(t.inquire('island-8'),false);assert.equal(p.state.gold,880);
 p.state.docked='b';const b=t.letterQuote();assert.equal(b.id,'island-13');
 assert.equal(t.inquire(a.id),false);assert.ok(t.inquire(b.id,b));assert.equal(p.state.gold,860);
 assert.equal(t.known().length,2);assert.deepEqual(t.read(a.id),old);
 p.state.docked='a';clock.day=old.day+old.days;clock.seconds=old.seconds-.01;
 assert.equal(t.letterQuote().ready,false);assert.deepEqual(t.read(a.id),old);
 clock.seconds=old.seconds;
 assert.equal(t.read(a.id),null);assert.deepEqual(t.known().map(r=>r.id),[b.id]);
 const next=t.letterQuote();assert.ok(next.ready);assert.equal(next.id,'island-8');
 assert.equal(t.inquire(a.id,current),false);assert.equal(p.state.gold,860);
 clock.day+=30;assert.equal(t.letterQuote().id,next.id);assert.equal(t.letterQuote().days,next.days);
 assert.deepEqual(t.known(),[]);assert.ok(t.inquire(next.id,t.letterQuote()));
 assert.equal(p.state.gold,840);assert.equal(t.read(a.id),null);assert.equal(t.known().length,1);
 p.state.docked='b';assert.equal(t.letterQuote().id,'island-7');
});
test('neighbour rotation remains local, paid, mutually independent and spans three through seven days',()=>{
 const f=fixture(),p=f.ports,t=p.tavern;
 for(const [home,route]of [['a',['island-4','island-8']],['b',['island-13','island-7']]]){
  p.state.docked=home;const spans=new Set();
  for(let i=0;i<10;i++){
   const q=t.letterQuote(),cash=p.state.gold;assert.ok(q.ready);assert.equal(q.id,route[i%2]);
   assert.ok(t.inquire(q.id,q));assert.equal(t.inquire(q.id,q),false);
   assert.equal(p.state.gold,cash-20);assert.equal(t.known().length,1);spans.add(q.days);
   assert.equal(t.read(q.id).days,q.days);assert.equal(t.letterQuote().ready,false);
   f.life.state.day+=q.days;assert.deepEqual(t.known(),[]);
  }
  assert.deepEqual([...spans].sort(),[3,4,5,6,7]);
 }
 assert.equal(p.state.gold,500);assert.equal(Object.keys(p.state.marketLetters).length,2);
});
test('only verified tavern purchases can create market letters',()=>{
 const f=fixture(),p=f.ports,t=p.tavern,id=t.letterQuote().id;
 for(const k of [null,undefined,'__proto__','missing','a','b','island-10','island-13','island-8',3,{}])assert.equal(t.inquire(k),false);
 p.locationGate=key=>key==='market';assert.equal(t.inquire(id),false);p.locationGate=()=>true;
 f.motion.state.fteActive=true;assert.equal(t.inquire(id),false);f.motion.state.fteActive=false;
 f.duel.all=[{state:{active:true}}];assert.equal(t.inquire(id),false);f.duel.all=[];
 f.flood.sinking=true;assert.equal(t.inquire(id),false);f.flood.sinking=false;
 assert.equal(p.state.gold,900);p.state.gold=19;assert.equal(t.inquire(id),false);assert.equal(p.state.gold,19);
 assert.equal(p.state.marketLetters,undefined);p.state.gold=20;assert.ok(t.inquire(id));assert.equal(p.state.gold,0);
 assert.equal(t.known().length,1);assert.equal(t.read(id).source,'a');
});
test('tavern quotes use the HUD morale formula, exclude reserves, cap gains and reject stale purchases',()=>{
 const f=fixture(),p=f.ports,t=p.tavern,needs=f.sim.crew.map(c=>({fatigue:36,hunger:16,spirit:0}));
 f.sim.crew[4].shipReserve=true;f.sim.crew[5].ashore=true;
 const q=t.roundQuote(needs);assert.deepEqual([q.before,q.after,q.gain],[87,97,10]);
 f.life.state.day++;assert.equal(p.buyRound(needs,q),false);assert.equal(p.state.gold,900);
 assert.ok(p.buyRound(needs));assert.equal(t.roundQuote(needs).before,q.after);
 for(const k of [4,5])assert.deepEqual(needs[k],{fatigue:36,hunger:16,spirit:0});
 needs.forEach(n=>Object.assign(n,{spirit:38,hunger:100,fatigue:100}));
 p.state.docked='b';assert.ok(p.buyRound(needs));assert.equal(needs[0].spirit,40);
});
