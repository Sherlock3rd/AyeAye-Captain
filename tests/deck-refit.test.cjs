'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const Ports=require('../src/deck-ports.js'),Life=require('../src/deck-life.js');
const Motion=require('../src/deck-motion.js'),Flood=require('../src/deck-flood.js');
const Refit=require('../src/deck-refit.js'),Checkpoint=require('../src/deck-checkpoint.js');
const Routes=require('../src/deck-routes.js'),Roster=require('../src/deck-roster.js');
const Routine=require('../src/deck-routine.js'),Rescue=require('../src/deck-rescue.js');
const world=require('../src/deck-world.js');
function berth(state,motion,p=world.roadsteads.find(n=>n.stage===2)){
 Object.assign(state,{docked:p.boat?null:p.id,phase:p.boat?'sailing':'moored'});
 Object.assign(motion.state,{docked:!p.boat,anchored:true,north:p.north,east:p.east,speed:0});
}
function fixture(){
 const motion=Motion.create(),life=Life.create(),flooding=Flood.create(()=>40);
 const flood=flooding.state,sim=Routes.create(Roster.fresh().crew);
 sim.addCaptain();sim.addHelmsman();sim.enlist(Roster.reserve());
 const systems={parts:{main:{hp:100}},reset(){this.parts.main.hp=100}};
 const damage={state:{repairCost:0},repair(){this.state.repairCost=0}};
 const logs=[],journal={cancel(){},record(t){logs.push(t)}};
 const duel={all:[],history:[]},orders={state:{queue:[],battle:false},reset(){}},voyage={state:{}};
 const ports=Ports.create({life,motion,flood,flooding,sim,systems,damage,journal,orders,duel,voyage});
 const state=ports.state,inspect=key=>ports.refit().items.find(q=>q.key===key);
 berth(state,motion);
 function levels(key,n){for(let i=0;i<n;i++)assert.equal(ports.upgrade(key,i),true,state.message)}
 return {ports,state,inspect,levels,motion,life,flood,sim,systems,damage,duel,logs,orders};
}
const ledger=s=>structuredClone([s.gold,s.upgradesByShip,s.materials]);
test('each room of the live cutaway, five bulkheads and five ship systems can be selected independently',()=>{
 const {ports,state,motion}=fixture();
 const before=structuredClone(state),q=ports.refit();
 assert.equal(q.shipId,'nemesis');
 assert.equal(new Set(q.items.map(i=>i.key)).size,23);
 assert.deepEqual(q.items.filter(i=>i.unit==='room').map(i=>[i.deck,i.name]),Refit.rooms.map(r=>[r.deck,r.name]));
 assert.deepEqual(q.items.filter(i=>i.unit==='bay').map(i=>i.key),['bay0','bay1','bay2','bay3','bay4']);
 q.items[0].level=6;q.items[0].futureMaterials[0].have=99;
 assert.deepEqual(state,before);
 motion.state.shipId='brig8';assert.equal(ports.refit().items.length,23);
 motion.state.shipId='cutter2';assert.deepEqual(ports.refit().items.filter(i=>i.unit==='room').map(i=>i.key),['aftDeck','mainDeck','foreDeck']);
 assert.equal(ports.upgrade('galley'),false);assert.deepEqual(ledger(state),ledger(before));
});
test('all 23 tracks charge only gold for 1–3, require increasing late ingredients for 4–6 and cap independently',()=>{
 for(const {key} of fixture().ports.refit().items){
  const {ports,state,inspect,logs}=fixture();
  state.gold=100000;
  let total=0;
  for(let n=1;n<=6;n++){
   const q=inspect(key);
   assert.equal(q.level,n-1);assert.ok(q.next&&q.next!==q.current,key);
   if(n<=3)assert.deepEqual(q.materials,[]);
   else{
    assert.equal(q.ok,false);
    const old=ledger(state);assert.equal(ports.upgrade(key),false);assert.deepEqual(ledger(state),old);
    const count=q.materials.reduce((s,m)=>s+m.need,0);
    assert.ok(count>total);total=count;
    for(const m of q.materials){
     assert.ok(m.source.includes('落锚'));
     state.materials[m.key]=m.need;
    }
   }
   const cash=state.gold;
   assert.ok(ports.upgrade(key,n-1),key);
   assert.equal(state.gold,cash-q.gold);assert.equal(state.upgrades[key],n);
   assert.equal(inspect(key).current,q.next);
   assert.ok(Object.values(state.materials).every(n=>n===0));
   assert.ok(Object.entries(state.upgrades).every(([k,v])=>k===key||v===0));
  }
  const full=inspect(key),paid=ledger(state);
  assert.equal(full.ok,false);assert.equal(full.next,null);assert.equal(full.gold,0);
  assert.equal(ports.upgrade(key),false);assert.deepEqual(ledger(state),paid);
  assert.equal(logs.length,6);
 }
});
test('one fire refit buys both firebreaks and protection from local timber burn',()=>{
 const {inspect,ports,state,damage,logs}=fixture();
 state.gold=3780;state.materials.steel=6;
 for(let n=0;n<=6;n++){
  const q=inspect('fire');
  assert.equal(q.stat,'蔓延速度');assert.equal(q.current,(-6*n)+'%');
  assert.deepEqual(q.secondary,{stat:'燃烧损耗',current:-8*n+'%',next:n<6?-8*(n+1)+'%':null});
  assert.deepEqual(q.materials.map(m=>[m.key,m.need]),n>=3&&n<6?[['steel',n-2]]:[]);
  assert.equal(damage.state.fireGuard,6*n/100);
  assert.equal(damage.state.burnGuard,8*n/100);
  if(n!==6)assert.ok(ports.upgrade('fire',n));
 }
 assert.equal(state.gold,0);assert.equal(state.materials.steel,0);
 assert.equal(damage.state.hullGuard,0);
 assert.match(logs.at(-1),/船体火抗.*蔓延速度 -36%.*燃烧损耗 -48%/);
});
test('a stale quote, missing second ingredient, spent gold or unavailable yard cannot charge any part of an order',()=>{
 const {ports,state,levels,duel,flood,motion,inspect}=fixture();
 state.gold=9999;state.materials.ironwood=3;
 levels('hull',4);
 assert.deepEqual(inspect('hull').materials.map(m=>[m.key,m.need]),[['ironwood',2],['steel',1]]);
 const deny=(key='hull',lv=4)=>{
  const old=ledger(state);assert.equal(ports.upgrade(key,lv),false);assert.deepEqual(ledger(state),old);
 };
 deny();state.materials.steel=1;
 deny('hull',3);deny('__proto__');deny('constructor');deny('sails',1);deny('hull','4');
 state.gold=899;deny();state.gold=900;
 motion.state.anchored=false;deny();motion.state.anchored=true;
 state.phase='weighing';deny();state.phase='sailing';
 for(const p of world.ports){berth(state,motion,p);deny();}
 berth(state,motion);
 motion.state.fteActive=true;deny();motion.state.fteActive=false;
 duel.all=[{state:{active:true}}];deny();duel.all=[];
 flood.sinking=true;deny();flood.sinking=false;
 assert.equal(ports.upgrade('hull',4),true);
 assert.equal(state.gold,0);assert.equal(state.materials.ironwood,0);assert.equal(state.materials.steel,0);
});
test('applied values survive repairs and ship changes, do not stack on refresh, and really drive sailing and drainage',()=>{
 const {motion,levels,state,ports,flood,sim,damage,systems}=fixture();
 assert.ok(ports.refit().items.every(q=>q.ok));
 state.gold=20000;
 for(const key of ['sails','pumps','hull','masts','bay1','captain','mainDeck','galley'])levels(key,2);
 for(let i=0;i<5;i++)ports.applyRefit();
 assert.equal(motion.state.speedBonus,.12);assert.equal(systems.mastGuard,.12);
 assert.equal(damage.state.hullGuard,.16);assert.deepEqual(flood.bayGuard,[0,.16,0,0,0]);
 assert.equal(sim.roomPace(0,260),1.12);assert.equal(sim.roomPace(0,209),1);
 assert.equal(sim.roomWork('captain'),1.2);assert.equal(sim.roomWork('berths'),1);
 assert.equal(sim.roomWork('galley'),1.2);
 flood.water[1]=.8;assert.ok(Math.abs(flood.drain(1,.1)-.14)<1e-9);
 damage.state.repairCost=10;assert.ok(ports.repair());
 assert.equal(damage.state.hullGuard,.16);assert.equal(flood.bayGuard[1],.16);
 motion.state.shipId='cutter2';assert.equal(sim.roomWork('galley'),1);
 motion.state.shipId='brig8';ports.applyRefit();assert.equal(sim.roomWork('galley'),1);
 assert.equal(motion.state.speedBonus,0);
 motion.state.shipId='nemesis';ports.applyRefit();assert.equal(sim.roomWork('galley'),1.2);
 const base=Motion.create();
 for(const m of [base,motion]){
  Object.assign(m.state,{anchored:false,docked:false,speed:0,sail:1,targetSail:1});
  for(let i=0;i<200;i++)m.update(.05);
 }
 assert.ok(Math.abs(motion.state.speed/base.state.speed-1.12)<1e-8);
});
test('walk bonuses follow every deck cut, including rooms whose upgrades affect work instead of pace',()=>{
 const {levels,state,sim}=fixture();
 state.gold=40000;
 assert.equal(sim.roomPace,null);
 for(const r of Refit.rooms)levels(r.key,1);
 for(const r of Refit.rooms){
  const pace=['captain','galley','infirmary','berths','magazine','hold'].includes(r.key)?1:1.06;
  for(const x of [r.a,r.b-.1])assert.equal(sim.roomPace(r.deck,x),pace,r.name);
 }
 assert.deepEqual(sim.roomPace.cuts[1],[178,215,381,424]);
 assert.equal(sim.roomPace(4,140),1);
});
test('captain and crew recover separately while asleep, with unchanged hunger',()=>{
 const {levels,state,life,sim,motion,orders,duel,flood}=fixture();
 state.gold=3000;levels('captain',1);levels('berths',2);
 const tasks=sim.crew.map(()=>({kind:'patrol'}));
 const r=Routine.create({life,sim,motion,orders,duel,flood,tasks,random:()=>1});
 r.state.illnessChance=r.state.fallChance=0;r.state.meeting.phase='done';
 r.update(.01);
 for(const id of [6,8]){
  Object.assign(r.state.needs[id],{fatigue:80,hunger:0});
  r.jobs.set(id,{kind:'rest',pose:'sleep',started:true,elapsed:1,path:sim.crew[id].path,offWatch:true});
 }
 life.state.seconds+=3600;r.update(.01);
 assert.equal(r.state.needs[6].fatigue,58);assert.equal(r.state.needs[8].fatigue,56);
 assert.equal(r.state.needs[8].hunger,5);
});
test('a kitchen upgrade accelerates the real lunch shift and still consumes ingredients only on completion',()=>{
 function lunch(n){
  const {levels,state,life,sim,motion,orders,duel,flood}=fixture();
  state.gold=5000;levels('galley',n);life.state.seconds=11*3600;
  Object.assign(state,{docked:null,phase:'sailing'});
  Object.assign(motion.state,{docked:false,anchored:false});
  assert.ok(life.cargo.transfer('pantry:1',12,'galley'));
  const rescue=Rescue.create(sim,null,life.change);
  const r=Routine.create({life,sim,motion,orders,duel,flood,tasks:rescue.state.tasks,random:()=>.99});
  r.state.meeting.day=1;r.state.meeting.phase='done';r.social.state.enabled=false;
  r.state.needs.forEach(p=>{p.hunger=p.fatigue=0});
  const before=life.state.stock.food;
  let active=0;
  for(let i=0;i<600;i++){
   sim.update(.1);r.update(.1);
   if(r.state.daily.work.lunch)return {active,delta:life.state.stock.food-before};
   if([...r.jobs.values()].some(j=>j.kind==='cook'&&j.started))active+=.1;
  }
  assert.fail('lunch shift never finished');
 }
 const old=lunch(0),newer=lunch(3);
 assert.ok(newer.active<old.active*.82&&newer.active>0);
 assert.equal(newer.delta,old.delta);
});
test('legacy and new departure records hydrate full ledgers and reject malformed levels or stocks without overwriting',()=>{
 const {ports,state,levels,sim,motion,flood,damage,systems}=fixture();
 const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
 const data={ports:state,ships:{current:'nemesis'},crew:sim.crew,motion:motion.state,
  flood,modules:Array.from({length:30},()=>({})),life:{stock:{food:10}},journal:{},
  passage:{stage:0,path:['a']},voyage:{ships:[]},fte:{stage:'done'},rescue:{tasks:[]},
  systems:{},wind:{},steering:{},routine:{},damage:{fires:[]},fleetHistory:[]};
 const load=()=>Checkpoint.create({storage,capture:()=>data,apply:d=>{
  Checkpoint.hydrate(state,d.ports);motion.state.shipId=d.motion.shipId;ports.applyRefit();
 }});
 state.gold=13000;levels('sails',3);levels('pumps',1);levels('masts',2);levels('hull',2);levels('fire',3);
 state.materials.steel=4;state.materials.ironwood=5;
 berth(state,motion,world.ports[0]);
 assert.ok(load().save('a'));
 const raw=memory.get(Checkpoint.KEY),snapshot=JSON.parse(raw);
 state.gold=0;state.upgrades.hull=0;state.upgrades.fire=0;state.materials.steel=0;ports.applyRefit();
 assert.ok(load().restore());assert.equal(state.materials.steel,4);
 assert.equal(systems.mastGuard,.12);assert.equal(damage.state.hullGuard,.16);
 assert.equal(damage.state.fireGuard,.18);assert.equal(damage.state.burnGuard,.24);
 for(const value of [-1,7,'1',1.1,null,[],{}]){
  const s=JSON.parse(raw);s.data.ports.upgradesByShip.brig8.hull=value;
  assert.equal(Checkpoint.valid(s),false);
 }
 for(const value of [-2,1.5,'1',Number.MAX_SAFE_INTEGER+1]){
  const s=JSON.parse(raw);s.data.ports.materials.steel=value;
  assert.equal(Checkpoint.valid(s),false);
 }
 state.upgrades.bay0=8;assert.equal(load().save('a'),false);assert.equal(memory.get(Checkpoint.KEY),raw);
 delete snapshot.data.ports.upgradesByShip;
 snapshot.data.ships.current="brig8";
 snapshot.data.ports.upgrades={sails:3,pumps:1};delete snapshot.data.ports.materials;
 const old=JSON.stringify(snapshot);storage.setItem(Checkpoint.KEY,old);
 assert.ok(load().restore());assert.equal(memory.get(Checkpoint.KEY),old);
 assert.equal(motion.state.shipId,"brig8");
 assert.deepEqual(state.upgradesByShip.nemesis,Refit.initial());
 assert.equal(state.upgrades.sails,3);assert.equal(state.upgrades.pumps,1);
 assert.equal(state.upgrades.hull,0);assert.equal(state.materials.ironwood,0);
 assert.equal(motion.state.speedBonus,.18);assert.equal(flood.pumpBonus,.2);
 assert.equal(damage.state.hullGuard,0);assert.equal(systems.mastGuard,0);
 assert.equal(state.upgrades.fire,0);assert.equal(damage.state.fireGuard,0);assert.equal(damage.state.burnGuard,0);
 data.ships.current="brig8";assert.ok(load().save("a"));
 const migrated=JSON.parse(memory.get(Checkpoint.KEY));
 assert.deepEqual(migrated.data.ports.upgradesByShip.brig8,state.upgrades);
 assert.ok(!Object.hasOwn(migrated.data.ports,"upgrades"));
 motion.state.shipId="nemesis";assert.ok(load().restore());assert.equal(state.upgrades.sails,3);
});

test('the hold speeds up patching without changing timber charges or crew travel',()=>{
 function patch(n){
  const {levels,sim,flood,damage}=fixture();levels('hold',n);
  const costs=[],ai=Rescue.create(sim,null,(k,v)=>{costs.push([k,v]);return true;});
  const hole={id:'1/2/4',section:4,band:2,side:1,x:460,z:40,grade:2,patched:false,flow:.06};
  damage.state.firePoints=[];damage.patch=m=>m.patched=true;
  let ticks=0;
  for(let i=0;i<900&&!hole.patched;i++){
   sim.update(1/30);ai.update(1/30,[hole],flood,damage);
   if(ai.state.tasks.some(t=>t.working&&t.kind==='patch'))ticks++;
  }
  assert.ok(hole.patched);assert.ok(ticks>0);
  assert.deepEqual(costs,[['timber',-1]]);
  return ticks;
 }
 const old=patch(0);assert.ok(Math.abs(patch(3)-old/1.18)<2);
});
test('upgrading the infirmary shortens actual dressing after the stretcher arrives',()=>{
 function dress(n){
  const {levels,sim,flood,damage}=fixture();levels('infirmary',n);
  const paid=[],ai=Rescue.create(sim,null,(k,v)=>{paid.push([k,v]);return true;});
  damage.state.firePoints=[];
  ai.wound(0);
  let ticks=0;
  for(let i=0;i<1400&&ai.state.tasks[0].injured;i++){
   sim.update(1/30);ai.update(1/30,[],flood,damage);
   if(ai.state.transports[0]?.phase==='treat')ticks++;
  }
  assert.equal(ai.state.tasks[0].injured,false);
  assert.deepEqual(paid,[['rum',-1]]);return ticks;
 }
 assert.ok(Math.abs(dress(0)-180)<2);
 assert.ok(Math.abs(dress(3)-180/1.3)<2);
});
test('magazine upgrades accelerate a gunner loading at a real station',()=>{
 const Orders=require('../src/deck-orders.js'),Wind=require('../src/deck-wind.js');
 function load(n){
  const {levels,sim,motion,flood,damage}=fixture();levels('magazine',n);
  const rescue=Rescue.create(sim),wind=Wind.create(),modules=Flood.create(()=>40).modules;
  const ctl=Orders.create({sim,rescue,wind,motion,flood,modules,damage});
  damage.state.firePoints=[];
  assert.ok(ctl.issue('ready'));
  let station=null,progress=0;
  for(let tick=0;tick<900;tick++){
   sim.update(1/30);rescue.update(1/30,modules,flood,damage,wind);ctl.update(1/30);
   if(!station)station=rescue.state.tasks.find(t=>t.kind==='load'&&t.working);
   if(station){
    if(progress&&station.progress>progress)return station.progress-progress;
    progress=station.progress;
   }
  }
  assert.fail('no gunner loaded');
 }
 assert.ok(Math.abs(load(3)/load(0)-1.18)<1e-8);
});

test('switching among owned ships applies only the selected grades and preserves every ship independently',()=>{
 const f=fixture(),{state,ports,sim,motion,damage,systems,flood}=f;
 const seen=[],ships=require('../src/deck-ships.js').create({...f,rescue:Rescue.create(sim),onChange(s){
  seen.push([s.id,ports.refit().shipId,motion.state.speedBonus,damage.state.fireGuard]);
 }});
 state.gold=500000;
 state.materials={ironwood:30,steel:30,sailcloth:30};
 const equip=id=>{
  berth(state,motion,world.ports[0]);
  assert.ok(ships.equip(id,ships.suggest(id)),ships.state.message);
  berth(state,motion);
 };
 const rows=state.upgradesByShip;
 const all=()=>structuredClone([state.gold,state.materials,rows]);
 assert.deepEqual(Object.keys(rows),['nemesis','brig8','cutter2']);
 assert.equal(new Set(Object.values(rows)).size,3);
 assert.equal(Object.hasOwn(JSON.parse(JSON.stringify(state)),'upgrades'),false);
 for(const q of ports.refit().items)f.levels(q.key,2);
 const original=structuredClone(state.upgrades);
 assert.equal(ports.refitCount('nemesis'),23);
 berth(state,motion,world.ports[0]);
 assert.ok(ships.buy('brig8'));assert.ok(ships.buy('cutter2'));
 assert.equal(ships.current().id,'nemesis');
 assert.deepEqual(state.upgrades,original);
 assert.equal(ships.equip('brig8',[6,7]),false);
 assert.deepEqual(state.upgrades,original);assert.equal(damage.state.fireGuard,.12);
 equip('brig8');
 assert.equal(ports.refitCount('brig8'),0);
 assert.deepEqual(state.upgrades,Refit.initial());
 assert.deepEqual([motion.state.speedBonus,systems.mastGuard,damage.state.hullGuard,damage.state.fireGuard,damage.state.burnGuard,flood.pumpBonus],[0,0,0,0,0,0]);
 assert.deepEqual(flood.bayGuard,[0,0,0,0,0]);assert.equal(sim.roomPace,null);assert.equal(sim.roomWork('galley'),1);
 const offer=ports.refit();
 for(const q of offer.items)f.levels(q.key,1);
 const before=all();equip('cutter2');assert.deepEqual(all(),before);
 assert.equal(ports.upgrade('sails',offer.items.find(q=>q.key==='sails').level,offer.shipId),false); // Same level on a stale invoice must still be rejected.
 assert.equal(ports.upgrade('galley',0,'cutter2'),false);assert.deepEqual(all(),before);
 for(const q of ports.refit().items)f.levels(q.key,3);
 assert.equal(ports.refitCount('cutter2'),13);
 assert.ok(ports.upgrade('fire',3,'cutter2'));assert.equal(state.materials.steel,29);
 assert.equal(sim.roomWork('galley'),1);
 const saved=all();
 for(const [id,level,fire]of [['nemesis',2,2],['brig8',1,1],['cutter2',3,4],['nemesis',2,2]]){
  equip(id);assert.deepEqual(all(),saved);
  const q=ports.refit();
  assert.ok(q.items.every(i=>i.level===(i.key==='fire'?fire:level)));
  assert.deepEqual(seen.at(-1),[id,id,level*6/100,fire*6/100]);
  assert.equal(damage.state.burnGuard,fire*8/100);
  assert.equal(damage.state.hullGuard,level*8/100);
  assert.equal(systems.mastGuard,level*6/100);
  assert.equal(flood.pumpBonus,level*20/100);
  assert.deepEqual(flood.bayGuard,Array(5).fill(level*8/100));
  assert.equal(sim.roomPace(0,260),1+level*6/100);
  assert.equal(sim.roomWork('infirmary'),id==='cutter2'?1:1+level/10);
 }
 assert.deepEqual(state.upgrades,original);
});

test('one historical ledger belongs only to the recorded ship, even after repeated migration and saves',()=>{
 for(const active of ['nemesis','brig8','cutter2']){
  const state={upgrades:{sails:3,pumps:2,fire:4,hull:6,mainDeck:5}};
  const legacy=structuredClone(state.upgrades);
  assert.ok(Refit.valid(state));Refit.normalize(state,active);
  assert.ok(Refit.valid(state));assert.ok(!Object.hasOwn(state,'upgrades'));
  const next=JSON.parse(JSON.stringify(state));
  Refit.normalize(next,'brig8');Refit.normalize(next,'cutter2');
  for(const [id,grades]of Object.entries(next.upgradesByShip)){
   assert.deepEqual(grades,{...Refit.initial(),...(id===active?legacy:{})});
  }
 }
 const noUpgrades={};Refit.normalize(noUpgrades);
 assert.deepEqual(noUpgrades.upgradesByShip.nemesis,Refit.initial());
 for(const upgradesByShip of [null,[],9,{ghost:{}},{brig8:[]},{nemesis:{fire:-1}},{cutter2:{sails:7}},{brig8:{bad:1}}]){
  assert.equal(Refit.valid({upgradesByShip}),false);
 }
 assert.equal(Refit.valid({upgradesByShip:{},upgrades:{sails:1}}),false);
});

test('paint is free, vessel-specific and blocked outside the current shipwright',()=>{
 const {state,ports,motion}=fixture(),before=ledger(state),changes=[];
 ports.bindPaint((id,colors)=>changes.push([id,{...colors}]));
 const draft={hull:'#915532',trim:'#0011ff',deck:'#aacc88',masts:'#00ccee',sails:'#ffffff'};
 motion.state.anchored=false;
 assert.equal(ports.paintShip('nemesis',draft),false);
 motion.state.anchored=true;
 motion.state.fteActive=true;assert.equal(ports.paintShip('nemesis',draft),false);
 motion.state.fteActive=false;state.phase='weighing';assert.equal(ports.paintShip('nemesis',draft),false);
 state.phase='sailing';
 for(const dirty of [null,[],{sails:'red'},{flag:'#556677'},{hull:'#abcdef00'},{deck:1}]){
  assert.equal(ports.paintShip('nemesis',dirty),false);
 }
 assert.equal(changes.length,1);
 assert.ok(ports.paintShip('nemesis',draft));draft.deck='#ff8800';
 motion.state.shipId='brig8';ports.applyRefit();
 assert.deepEqual(changes.at(-1),['brig8',{}]);
 assert.equal(ports.paintShip('nemesis',draft),false);
 assert.ok(ports.paintShip('brig8',draft));
 motion.state.shipId='nemesis';ports.applyRefit();
 assert.equal(changes.at(-1)[1].deck,'#aacc88');
 assert.deepEqual(ledger(state),before);
 const copy=JSON.parse(JSON.stringify(state));Refit.normalize(copy,'brig8');
 assert.deepEqual(copy.paintByShip,state.paintByShip);
 assert.ok(ports.paintShip('nemesis',{}));
 assert.deepEqual(state.paintByShip,{nemesis:{},brig8:draft,cutter2:{}});
});

test('paint defaults and corrupt optional colours do not overwrite good grades or another hull',()=>{
 const state={upgrades:{sails:2}};
 Refit.normalize(state,'cutter2');
 assert.deepEqual(state.paintByShip,{nemesis:{},brig8:{},cutter2:{}});
 state.paintByShip={cutter2:{deck:'#442200'},brig8:{hull:8},unknown:{masts:'#888888'}};
 Refit.normalize(state,'cutter2');
 assert.equal(state.upgradesByShip.cutter2.sails,2);
 assert.deepEqual(state.paintByShip,{nemesis:{},brig8:{},cutter2:{deck:'#442200'}});
});

test('layered paint survives swaps, checks optional fields, and owns its colour data',()=>{
 const {ports,state,motion}=fixture(),before=ledger(state);
 const draft={hull:{base:'#101010',end:'#80f0fe',pattern:'scales',ink:'#ef8010'},trim:'#effefe',
  sails:{mark:'dragon',scope:'main',pattern:'stars',base:'#733aaa',ink:'#ffbbcc'}};
 const expected=structuredClone(draft);
 assert.equal(ports.paintShip('nemesis',draft),true);
 draft.hull.end='#ffffff';delete draft.sails.mark;
 assert.deepEqual(state.paintByShip.nemesis,expected);
 for(const v of [{hull:{mark:'anchor'}},{deck:{pattern:'bogus'}},{sails:{mark:'bad'}},{sails:{mark:'anchor',scope:'foe'}},
  {sails:{pattern:'stars',scope:'main'}},{hull:{ink:'#001122'}},{hull:{end:'#778899'}},{sails:{mark:'whale',ink:'red'}},
  {deck:{base:'#aa4455',end:'#90ffaa',unknown:true}},{masts:{base:'#aaaaaa',pattern:{}}}]){
  assert.equal(ports.paintShip('nemesis',v),false);
 }
 motion.state.shipId='brig8';ports.applyRefit();
 assert.ok(ports.paintShip('brig8',{sails:{mark:'moon',scope:'all'}}));
 assert.equal(state.paintByShip.nemesis.sails.scope,'main');
 const saved=JSON.parse(JSON.stringify(state));
 Refit.normalize(saved,'nemesis');assert.deepEqual(saved.paintByShip,state.paintByShip);
 assert.deepEqual(ledger(state),before);
});

test('each stock gradient, motif, and sail mark round trips, including legacy solid paint',()=>{
 const book=require('../src/deck-livery.js'),paint=require('../src/deck-paint.js');
 assert.equal(new Set(Object.values(book.marks).map(row=>row[1])).size,36);
 assert.equal(Object.keys(book.patterns).length,11);
 assert.equal(book.gradients.length,12);
 for(const [name,base,end]of book.gradients)assert.ok(base!==end&&paint.valid({trim:{base,end}}),name);
 for(const key of Object.keys(book.patterns))assert.ok(paint.valid({masts:{pattern:key}}));
 for(const key of Object.keys(book.marks))assert.ok(paint.valid({sails:{mark:key}}));
 assert.equal(paint.pack(paint.expand('#b78412')),'#b78412');
 assert.equal(paint.pack({base:'#ffeedd',ink:'#000000',scope:'main'}),'#ffeedd');
 assert.equal(paint.pack({}),undefined);
});

test('every free third landfall and later main island has a shipwright, never either quay or a side islet',()=>{
 const {ports,state,motion,damage,orders}=fixture();
 const serviceCalls=[];
 ports.afterYard=id=>serviceCalls.push(id);
 damage.state.repairCost=30;
 const originals=ledger(state),paint=structuredClone(state.paintByShip);
 function blocked(){
  assert.equal(ports.shipyard(),null);
  assert.equal(ports.repair(),false);assert.equal(ports.upgrade('sails'),false);
  assert.equal(ports.paintShip('nemesis',{hull:'#123456'}),false);
  assert.deepEqual(ledger(state),originals);assert.deepEqual(state.paintByShip,paint);
  assert.equal(damage.state.repairCost,30);assert.equal(serviceCalls.length,0);
 }
 for(const p of [...world.ports,...world.islets,...world.roadsteads.filter(p=>p.stage<2)]){
  berth(state,motion,p);blocked();
 }
 assert.deepEqual(world.roadsteads.filter(p=>p.stage===2).map(p=>p.name).sort(),['沉钟岛','断帆岛','灰鸥岛'].sort());
 for(const p of world.roadsteads.filter(p=>p.stage>=2)){
  berth(state,motion,p);assert.equal(ports.shipyard()?.id,p.id,p.name);assert.equal(ports.paintAccess(),'');
 }
 const p=world.roadsteads.find(p=>p.stage===2);
 berth(state,motion,p);motion.state.speed=.2;blocked();motion.state.speed=0;
 motion.state.anchored=false;blocked();motion.state.anchored=true;
 orders.state.queue.push('weigh');blocked();orders.state.queue.length=0;
 motion.state.vortex=true;blocked();motion.state.vortex=false;
 assert.equal(ports.repair(),true);assert.equal(ports.repair(),false);
 assert.ok(ports.upgrade('sails'));assert.ok(ports.paintShip('nemesis',{hull:'#123456'}));
 assert.deepEqual(serviceCalls,[p.id,p.id,p.id]);
});
