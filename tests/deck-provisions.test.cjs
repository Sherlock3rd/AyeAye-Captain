const {test}=require('node:test');
const assert=require('node:assert/strict');
const Life=require('../src/deck-life.js'),P=require('../src/deck-provisions.js');
const A=require('../src/deck-passage.js'),World=require('../src/deck-world.js');
const Trade=require('../src/deck-trade.js'),Ports=require('../src/deck-ports.js');
const Motion=require('../src/deck-motion.js'),Roster=require('../src/deck-roster.js');

function fixture(){
 const sim={crew:[...Roster.fresh().crew,{id:6,role:'captain'},{id:7,role:'helmsman'},...Roster.reserve()]};
 const motion=Motion.create(),life=Life.create(),journal={state:{harborMode:true},cancel(){},record(){}};
 const orders={state:{},cancelQueue(){},issue(k){if(k==='anchor')motion.state.anchored=true;}};
 const ports=Ports.create({motion,life,journal,sim,orders,duel:{all:[],history:[]},flood:{total:0},
  systems:{parts:{}},damage:{state:{repairCost:0}},voyage:{state:{ships:[]}},random:()=>.85});
 const store=life.state.stock,chart=journal.passage;
 const sailing=()=>{
  Object.assign(ports.state,{docked:null,phase:'sailing'});
  Object.assign(motion.state,{anchored:false,docked:false,speed:0});
 };
 const move=p=>{
  Object.assign(motion.state,{north:p.north,east:p.east});
  chart.update();
 };
 const next=to=>{
  const n=chart.next().find(n=>(n.feature||n.id)===to);
  assert.ok(n,to);sailing();assert.ok(chart.commit(n));
  return n;
 };
 const land=n=>{
  if(!n.boat)Object.assign(ports.state,{docked:n.id,phase:'moored'});
  move(n);assert.equal(chart.current().id,n.id);
 };
 const stock=()=>[store.food,store.water];
 return {sim,life,ports,chart,stock,land,move,next,motion,sailing,p:life.provisions};
}

test('a berth covers meals and whole watches even away from the market, without a charge on departure',()=>{
 const {life,ports,p,stock,sailing}=fixture();
 ports.locationGate=()=>false;
 for(const id of ['a','b']){
  ports.state.docked=id;
  assert.ok(p.atIsland());
  assert.ok(p.meal(0));assert.ok(p.meal(0,true));
  life.update(86400/life.state.scale);
  assert.deepEqual(stock(),[32,40]);
 }
 assert.equal(life.state.day,3);assert.equal(life.state.clean,38);
 sailing();assert.equal(p.atIsland(),false);
 life.update(1);assert.deepEqual(stock(),[32,40]);
 life.update(21600/life.state.scale);assert.deepEqual(stock(),[28,36]);
});

test('outer islands cover meals only when anchored and stopped, without spending issued packs',()=>{
 const {life,p,stock,motion,next,land,move}=fixture();
 const green=next('green');land(green);
 const a=motion.state;
 a.anchored=false;assert.equal(p.atIsland(),false);
 a.anchored=true;a.speed=1;assert.equal(p.atIsland(),false);
 a.speed=0;assert.ok(p.atIsland());
 const before=stock(),mess={...life.state.mess};
 for(let i=0;i<28;i++)assert.ok(p.meal(i,true));
 assert.deepEqual(life.state.mess,mess);assert.deepEqual(stock(),before);
 life.update(86400/life.state.scale);assert.deepEqual(stock(),before);
 assert.ok(p.meal(0,true));assert.deepEqual(stock(),before);
 a.anchored=false;assert.ok(p.meal(0,true));assert.deepEqual(stock(),[21,29]);
 a.anchored=true;move(A.point(green,World.ports[0],.5));
 assert.equal(p.atIsland(),false);
 assert.ok(p.meal(0,true));assert.deepEqual(stock(),[20,28]);
});

test('a stop inside either open sea preserves the active voyage allowance across meals and days',()=>{
 for(const e of A.crossings){
  const {life,p,chart,stock,motion,sailing,move}=fixture();
  sailing();chart.state.path=[e.from.id];chart.state.stage=e.from.stage;
  const islet=e.islands[0];
  assert.ok(chart.commit(islet));
  move(islet);motion.state.anchored=true;chart.update();
  assert.ok(p.atIsland());
  const before=stock(),bill={...chart.state.leg.stores};
  for(let i=0;i<28;i++)assert.ok(p.meal(i,true));
  life.update(86400/life.state.scale);chart.update();
  assert.deepEqual(chart.state.leg.stores,bill);
  assert.deepEqual(stock(),before);
  motion.state.anchored=false;assert.ok(p.meal(0,true));
  assert.equal(chart.state.leg.stores.meals,bill.meals+1);
 }
});

test('the standard load covers three ordinary or two long legs across the actual chart',()=>{
 const {ports,stock,life,sim,chart}=fixture();
 assert.deepEqual(stock(),[32,40]);
 assert.equal(ports.diners(),14);assert.equal(P.extra(sim.crew),4);
 assert.equal(ports.refillQuote().cost,0);assert.equal(ports.refillQuote().ready,false);
 assert.equal(ports.endurance().regular,3);assert.equal(ports.endurance().long,2);
 const lengths=new Set();
 for(const e of A.connections){
  const b=P.required(14,e.rationBasis);
  const legacy=!e.from.gateway&&!e.to.gateway;
  const survey=legacy?World.former:World.previewStops;
  assert.equal(e.rationBasis,World.dist(survey.get(e.from.id),survey.get(e.to.id)));
  const original=chart.state.path;
  chart.state.path=[e.from.id];
  const offer=ports.provisionRoutes().find(o=>o.id===e.to.id);
  chart.state.path=original;
  assert.deepEqual([offer.food,offer.water],[b.food,b.water]);
  lengths.add(b.long);assert.deepEqual([b.food,b.water],b.long?[12,14]:[10,12]);
  for(const k of ['food','water'])assert.equal(Math.floor(life.state.stock[k]/b[k]),b.long?2:3);
 }
 assert.equal(lengths.size,2);
 for(const where of Trade.places){
  const keys=Trade.catalogue(where.id);
  assert.ok(keys.length<=10&&keys.includes('food')&&keys.includes('water'));
  const normal=10*Trade.price(where.id,'food')+12*Trade.price(where.id,'water');
  assert.ok(normal>=54&&normal<=86,where.id+' '+normal);
 }
 for(const c of sim.crew)c.ashore=c.id>=8;
 assert.equal(ports.diners(),6);assert.equal(P.extra(sim.crew),2);
 assert.equal(ports.endurance().regular,6);
 for(const c of sim.crew)c.ashore=![6,7].includes(c.id);
 assert.equal(ports.diners(),0);
 assert.equal(ports.endurance().regular,null);assert.equal(ports.endurance().low,false);
});

test('course changes, fishing stops and backtracking do not duplicate charges',()=>{
 const {next,stock,chart,move,land,ports}=fixture();
 next('green');const bay=next('b');
 assert.deepEqual(stock(),[32,40]);
 assert.deepEqual(ports.endurance().remaining,{food:12,water:14});
 assert.deepEqual(ports.endurance().free,{food:20,water:26});
 const sail=f=>move(A.point(chart.current(),bay,f));
 sail(.24);assert.deepEqual(stock(),[32,40]);
 sail(.27);assert.deepEqual(stock(),[29,37]);
 assert.equal(chart.commit(World.targets.fish),true);
 sail(.12);sail(.49);assert.deepEqual(stock(),[29,37]);
 assert.equal(chart.commit(bay),true);
 sail(.56);assert.deepEqual(stock(),[26,33]);
 assert.deepEqual(ports.endurance().free,{food:20,water:26});
 assert.deepEqual(ports.provisionRoutes().map(r=>[r.id,r.active,r.food,r.water]),[['b',true,6,7]]);
 land(bay);chart.update();chart.update();assert.deepEqual(stock(),[20,26]);
 assert.equal(ports.endurance().remaining,null);
 land(next('a'));assert.deepEqual(stock(),[8,12]);
 assert.equal(ports.endurance().low,true);
 assert.match(chart.state.notice,/粮水不足一趟/);
 const need=ports.provisionRoutes().find(q=>q.id==='b');
 assert.deepEqual([need.missingFood,need.missingWater],[4,2]);
 assert.equal(ports.refillQuote().cost,152);
 const cash=ports.state.gold;assert.ok(ports.refill());assert.equal(ports.state.gold,cash-152);
 assert.deepEqual(stock(),[32,40]);assert.equal(ports.refill(),false);assert.equal(ports.state.gold,cash-152);
});

test('two crew share a pack and the meal is included in the crossing independently of timing',()=>{
 for(const t of [0,.27,.52,.8]){
  const {next,p,stock,chart,move,land,life,sailing}=fixture();
  const green=next('green');
  move(A.point(chart.current(),green,t));
  const before=stock();
  assert.ok(p.meal(0));assert.ok(p.meal(0));assert.deepEqual(stock(),before);
  for(let i=0;i<14;i++)assert.ok(p.meal(i,true));
  land(green);
  assert.deepEqual(stock(),[22,30]); // +2 water on first arrival
  assert.equal(life.state.mess.left,3);
  assert.equal(P.validMess(life.state),true);
  assert.ok(p.meal(0,true));assert.equal(life.state.mess.left,3);
  sailing(); // Leave the anchorage before using the issued packs.
  for(let i=0;i<6;i++)assert.ok(p.meal(i,true));
  assert.deepEqual(stock(),[22,30]);
  assert.ok(p.meal(6,true));assert.deepEqual(stock(),[21,29]);
 }
});

test('already issued meals at landfall end at the next watch or new departure',()=>{
 for(const mode of ['time','departure']){
  const {land,next,p,stock,life,sailing}=fixture();
  land(next('green'));assert.equal(life.state.mess.left,10);
  sailing();
  assert.ok(p.meal(0,true));assert.deepEqual(stock(),[22,30]);
  if(mode==='time')life.state.seconds+=21600;
  else next('gull');
  assert.ok(p.meal(2,true));assert.deepEqual(stock(),[21,29]);
 }
});

test('three island hops deplete ordinary rations even with first-arrival gifts, and do not sell excess stores',()=>{
 const {next,land,stock,ports,life}=fixture();
 for(const route of ['green','gull','moon'])land(next(route));
 assert.deepEqual(stock(),[2,10]);assert.equal(ports.endurance().regular,0);
 assert.ok(ports.provisionRoutes().every(r=>r.missingFood>0&&r.missingWater>0));
 assert.ok(life.change('timber',10,'salvage'));
 const before=life.state.stock.timber;
 const q=ports.refillQuote();assert.ok(q.ready,q.error);
 assert.deepEqual(q.changes,{food:30,water:30});
 assert.ok(ports.refill());assert.deepEqual(stock(),[32,40]);assert.equal(life.state.stock.timber,before);
});

test('low stores never go negative, extra meals and production draw from actual cargo',()=>{
 const {next,land,p,stock,life,ports,sailing}=fixture();
 const dest=next('b');
 for(let i=0;i<28;i++)assert.ok(p.meal(i,true));
 assert.deepEqual(stock(),[18,26]);assert.deepEqual(p.remaining(),{food:0,water:0});
 assert.ok(life.change('water',-3,'crops'));land(dest);assert.deepEqual(stock(),[18,23]);
 assert.ok(life.change('water',-21,'cargo'));assert.ok(life.change('food',-17,'cargo'));
 assert.equal(ports.endurance({food:10}).regular,0);assert.equal(ports.endurance({food:10,water:10}).regular,1);
 const back=next('a');assert.equal(ports.endurance().short,true);land(back);
 assert.ok(p.meal(0,true));assert.ok(p.meal(2,true));assert.equal(life.state.mess.left,1);
 sailing();
 assert.deepEqual(stock(),[0,0]);assert.ok(p.meal(0,true));assert.ok(p.meal(1,true));
 assert.equal(p.meal(2,true),false);assert.deepEqual(stock(),[0,0]);
});

test('the opening commission can pay for a day, meals, a small skirmish and a basic repair',()=>{
 const {ports,life}=fixture();
 assert.ok(ports.accept('fish'));assert.equal(ports.state.mission.reward,300);
 assert.equal(ports.dailyWages(),79);
 assert.ok(life.cargo.exchange({food:-14,water:-14,rum:-5,timber:-1,ammo:-12,bait:-1},'first commission'));
 life.state.day++;ports.update();
 assert.equal(ports.state.wages.paid,79);
 const bill=ports.refillQuote();
 assert.ok(bill.ready);assert.ok(ports.state.mission.reward-bill.cost-ports.dailyWages()-32>=40);
});

test('a short wallet can still cover the food and water bill without partial purchases',()=>{
 const {ports,life,stock}=fixture();
 assert.ok(life.cargo.exchange({food:-27,water:-29,rum:-3,ammo:-34,timber:-4,bait:-2},'stock used'));
 const before=structuredClone(ports.state.markets.a);
 const core=ports.refillQuote('essentials');
 assert.deepEqual(core.changes,{food:27,water:29});
 assert.deepEqual(core.items.map(i=>i.cost),[108,58]);assert.equal(core.cost,166);
 assert.equal(ports.refillQuote().cost,268);
 ports.state.gold=165;assert.equal(ports.refill('essentials'),false);
 ports.state.gold=166;assert.equal(ports.refill(),false);
 assert.deepEqual(stock(),[5,11]);assert.deepEqual(ports.state.markets.a,before);
 assert.ok(ports.refill('essentials'));assert.deepEqual(stock(),[32,40]);
 assert.equal(ports.state.gold,0);assert.equal(life.state.stock.ammo,126);
 assert.equal(ports.refillQuote().cost,102);assert.equal(ports.refillQuote('essentials').cost,0);
 assert.deepEqual(ports.state.markets.a,{...before,food:before.food-27,water:before.water-29});
 assert.equal(ports.refill('essentials'),false);
});
