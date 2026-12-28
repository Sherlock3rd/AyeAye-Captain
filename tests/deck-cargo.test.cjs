'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Goods=require('../src/deck-goods.js'),Cargo=require('../src/deck-cargo.js'),Grid=require('../src/deck-stowage.js');
const Trade=require('../src/deck-trade.js'),Ports=require('../src/deck-ports.js'),Life=require('../src/deck-life.js');
const World=require('../src/deck-world.js'),Motion=require('../src/deck-motion.js'),Adventure=require('../src/deck-adventure.js');
const Routine=require('../src/deck-routine.js'),Routes=require('../src/deck-routes.js'),Roster=require('../src/deck-roster.js');
const Checkpoint=require('../src/deck-checkpoint.js');
const json=value=>JSON.parse(JSON.stringify(value));
const addr=(c,id,k='main')=>k+':'+c.bin(k).findIndex(cell=>cell?.id===id||cell?.box===id);
const units=c=>Object.fromEntries(Goods.list.map(g=>[g.id,c.count(g.id)]));
function fixture(roll=.99){
 const motion=Motion.create(),life=Life.create({random:()=>0}),duel={all:[],history:[]},flood={total:0},logs=[];
 const sim={crew:Array.from({length:16},(_,id)=>({id,name:'船员'+id,path:[]}))};
 const journal={record(s){logs.push(s);},cancel(){},select(){return true;}};
 const orders={state:{queue:[],pending:null,anchor:null},issue(){},cancelQueue(){}};
 const voyage={state:{ships:[],time:0},spawn(){return false;}};
 let rolls=0;
 const ports=Ports.create({motion,life,duel,flood,sim,journal,orders,voyage,random:()=>{rolls++;return roll;}});
 const sail=(point,anchored=false)=>{
  Object.assign(ports.state,{phase:'sailing',docked:null});
  Object.assign(motion.state,{north:point.north,east:point.east,heading:0,docked:false,anchored,speed:0});
 };
 const arrive=(point=World.ports[1])=>{
  sail(point);assert.ok(ports.dock(),ports.state.message);
  ports.update(.1);ports.update(.1);assert.equal(ports.state.phase,'anchoring');
  motion.setAnchor(true);ports.update(.1);assert.equal(ports.state.docked,point.id);
 };
 return {ports,motion,life,c:life.cargo,duel,flood,orders,logs,sail,arrive,get rolls(){return rolls;}};
}
function verify(life){
 const {cargo:c,state:s}=life,main=c.bin('main'),map=Grid.layout(main);
 assert.equal(main.length,800);assert.ok(map);assert.ok(Cargo.valid(c.hold,s.stock));
 assert.equal(map.filter(Boolean).length,Cargo.used(main));
 for(const [id,n] of Object.entries(s.stock))assert.equal(n,c.count(id));
}
// One-cell valuables have no ship-wide cap. Use them to deliberately leave
// exactly a chosen number of free squares for packing and rollback tests.
function fill(c){
 const n=c.room('ring');assert.ok(n>0);
 assert.ok(c.exchange({ring:n},'装满主仓'));assert.equal(Cargo.used(c.bin('main')),800);
}
test('catalogue contains 100 new goods beyond seven stores, with 6 groups and stable fields',()=>{
 const trade=Goods.list.filter(g=>!g.store);
 assert.equal(trade.length,100);assert.equal(Goods.list.length,107);
 assert.equal(new Set(Goods.list.map(g=>g.name)).size,107);
 assert.equal(new Set(Goods.list.map(g=>g.id)).size,107);
 for(const g of Goods.list){
  assert.equal(g,Goods.get(g.id));assert.ok(g.note&&g.name&&g.shape&&g.tone);
  for(const n of [g.w,g.h,g.stack,g.base])assert.ok(Number.isInteger(n)&&n>0);
  assert.equal(g.illegal,g.group==='illicit');assert.ok(Goods.groups[g.group]);
 }
 assert.deepEqual(Object.keys(Goods.groups).map(k=>trade.filter(g=>g.group===k).length),[28,16,12,14,14,16]);
 assert.equal(Goods.get('bait').group,'food');assert.equal(Goods.get('constructor'),null);
 assert.deepEqual(Grid.span({id:'ring'}),{w:1,h:1});
 assert.deepEqual(Grid.span({id:'timber'}),{w:6,h:3});
});
test('the 20 by 40 main deck owns six physical crates, never a workbench',()=>{
 const life=Life.create(),c=life.cargo;
 assert.deepEqual([Cargo.ROWS,Cargo.COLS,Cargo.MAIN],[20,40,800]);verify(life);
 assert.equal(c.count('bait'),10);assert.equal(c.bin('pantry').find(i=>i?.id==='bait').n,10);
 assert.equal(c.bin('main').some(item=>item?.station),false);
 for(const [k,box] of Object.entries(Cargo.boxes)){
  assert.ok(box.w>1&&box.h>1);
  const i=Number(addr(c,k).split(':')[1]);assert.ok(i>=0);
  assert.equal(c.bin(k).length,box.size);
  for(let y=0;y<box.h;y++)for(let x=0;x<box.w;x++){
   const j=i+40*y+x;assert.equal(c.owner(j),i);assert.equal(c.location('main:'+j).box,k);
  }
 }
 assert.equal(c.bin('secret').length,3);
});
test('multi-cell items respect edges, blocking, sliding, rotation and occupied areas',()=>{
 const life=Life.create(),c=life.cargo;
 const at=addr(c,'pantry'),initial=json(c.hold);
 for(const bad of ['main:799','main:798','main:39','main:800','main:-1','cask:1','pantry:9']){
  assert.equal(c.preview(at,bad),false);assert.equal(c.move(at,bad),false);assert.deepEqual(c.hold,initial);
 }
 const before=Cargo.used(c.bin('main'));
 assert.ok(c.move(at,'main:420'));assert.ok(c.move('main:420','main:421'));
 assert.equal(c.owner(420),-1);assert.equal(c.location('main:421').box,'pantry');
 assert.ok(c.rotate('main:421'));assert.deepEqual(Cargo.span(c.location('main:421')),{w:5,h:7});
 assert.equal(c.owner(421+40*6+4),421);
 const old=json(c.hold);
 assert.equal(c.move(addr(c,'lumber'),'main:419'),false,'empty anchor with a blocked footprint');
 assert.deepEqual(c.hold,old);assert.equal(Cargo.used(c.bin('main')),before);verify(life);
});
test('split, merge, transfer, wrong crate, unit consumption and discard conserve stacks',()=>{
 const life=Life.create(),c=life.cargo,bait=addr(c,'bait','pantry'),used=Cargo.used(c.bin('main'));
 assert.ok(c.move(bait,'main:500',4));assert.equal(c.count('bait'),10);assert.equal(c.location(bait).n,6);
 assert.equal(Cargo.used(c.bin('main')),used+4);assert.equal(c.location('main:541').n,4);
 for(const to of ['cask:2','powder:2','lumber:3','secret:0']){
  const before=json(c.hold);assert.equal(c.move('main:500',to,4),false);assert.deepEqual(c.hold,before);
 }
 assert.equal(c.transfer('main:500',5),false);assert.equal(c.discard('main:500',0),false);
 assert.ok(c.move('main:500',bait,3));assert.equal(c.location(bait).n,9);
 assert.ok(life.cast(true));assert.equal(c.location('main:500'),null,'consume main first');
 assert.ok(c.transfer(bait,6));assert.equal(c.location(bait).n,3);
 assert.ok(c.transfer(addr(c,'bait'),4));assert.equal(c.location(bait).n,7);
 assert.ok(c.discard(addr(c,'bait'),2));assert.equal(life.state.stock.bait,7);
 assert.equal(Cargo.used(c.bin('main')),used);verify(life);
});
test('tidying only repacks the chosen bin and never moves contraband into or out of a hidden slot',()=>{
 const life=Life.create(),c=life.cargo;
 assert.ok(c.exchange({flag:7,rum:7,rope:12},'购入'));assert.ok(c.transfer(addr(c,'flag'),3));
 assert.ok(c.move(addr(c,'rope'),'main:680',4));const before=units(c),used=Cargo.used(c.bin('main'));
 const hidden=json(c.bin('secret'));assert.ok(c.compact());assert.deepEqual(c.bin('secret'),hidden);
 assert.ok(Cargo.used(c.bin('main'))<used);assert.deepEqual(units(c),before);
 assert.deepEqual(c.risk(),{hidden:3,exposed:4});
 assert.ok(c.move('secret:0','secret:2',1));assert.ok(c.compact('secret'));
 assert.equal(Cargo.used(c.bin('secret')),1);assert.deepEqual(units(c),before);verify(life);
});
test('space means contiguous rectangles, and projected room matches what the packer will accept',()=>{
 const life=Life.create(),c=life.cargo;
 for(const id of ['water','food','pearl','crown','flag','wine','timber','bedding','eggBlue']){
  const n=c.room(id);assert.ok(n>0);assert.ok(c.can({[id]:n}),id);assert.equal(c.can({[id]:n+1}),false,id);
 }
 fill(c);
 for(let i=400;i<800;i+=2)assert.ok(c.discard('main:'+i,Goods.get('ring').stack));
 assert.equal(Cargo.used(c.bin('main')),600);
 assert.equal(c.room('bucket'),0);assert.equal(c.can({bucket:1}),false);
 assert.ok(c.compact());assert.ok(c.room('bucket')>0);verify(life);
});
test('a trade forecast never changes inventory and matches real packing, including removal from two bins',()=>{
 const life=Life.create(),c=life.cargo;
 const compare=(id,delta)=>{
  const before=json(c.hold),rev=c.revision;
  c.move('invalid','missing');const reason=c.reason;
  const quote=c.forecast(id,delta);
  assert.ok(quote);assert.equal(c.reason,reason);
  assert.deepEqual(c.hold,before);assert.equal(c.revision,rev);
  assert.ok(c.exchange({[id]:delta},'核对试装'));
  assert.deepEqual(quote.main,c.bin('main'));assert.equal(quote.used,Cargo.used(c.bin('main')));
  if(quote.box)assert.equal(quote.slots,Cargo.used(c.bin(quote.box)));
  verify(life);return quote;
 };
 const n=Cargo.used(c.bin('main'));
 assert.equal(compare('pepper',6).used,n);
 const full=compare('pepper',Goods.get('pepper').stack*4);
 assert.equal(full.slots,Cargo.boxes.pantry.size);assert.equal(full.used,n+4);
 assert.equal(compare('pepper',-8).used,n);
 assert.equal(compare('flag',4).slots,0);
 assert.ok(c.transfer(addr(c,'flag'),3));
 assert.equal(compare('flag',-2).slots,1);
 assert.deepEqual(c.risk(),{hidden:2,exposed:0});
 assert.equal(compare('flag',-2).slots,0);
 const copy=c.forecast('ring',2);copy.main[0].rot=true;assert.equal(c.bin('main')[0].rot,undefined);
});
test('a failed forecast is non-destructive on a full or incomplete order',()=>{
 const life=Life.create(),c=life.cargo;fill(c);
 const start=json(c.hold),rev=c.revision;
 for(const args of [['ring',1],['pepper',-1],['bait',NaN],['bait',0],['invalid',1],['timber',200],['flag',2]]){
  assert.equal(c.forecast(...args),null);
 }
 const sell=c.forecast('ring',-Goods.get('ring').stack);
 assert.equal(sell.used,799);assert.equal(c.revision,rev);assert.deepEqual(c.hold,start);
});
test('new stacks never silently take smuggling slots or nest a box',()=>{
 const life=Life.create(),c=life.cargo;
 assert.ok(c.exchange({flag:17},'测试'));assert.ok(c.transfer(addr(c,'flag'),5));
 assert.ok(c.transfer(addr(c,'flag'),5));assert.ok(c.transfer(addr(c,'flag'),5));
 assert.equal(c.transfer(addr(c,'flag'),2),false);assert.deepEqual(c.risk(),{hidden:15,exposed:2});
 assert.equal(c.move(addr(c,'secret'),'pantry:7'),false);
 assert.ok(life.change('flag',-3,'出售'));assert.deepEqual(c.risk(),{hidden:14,exposed:0});verify(life);
});
test('production takes materials once, pauses on the game clock, finishes independently and requires collection',()=>{
 const life=Life.create(),c=life.cargo,s=life.state;
 assert.equal(c.start('scroll'),false);assert.ok(c.start('cabbage'));assert.equal(c.start('mint'),false);
 assert.ok(c.start('ale'));assert.ok(c.start('flag'));assert.equal(c.count('water'),35);assert.equal(c.count('canvas'),0);
 assert.equal(c.collect('garden'),false);const jobs=json(s.hold.jobs);
 s.scale=0;life.update(100);c.advance(-1);assert.deepEqual(s.hold.jobs,jobs);
 s.scale=120;life.update(30);assert.equal(s.hold.jobs.garden.left,0);assert.equal(s.hold.jobs.brewer.left,1800);
 assert.equal(c.count('cabbage'),0);assert.equal(c.start('tomato'),false);assert.ok(c.collect('garden'));
 assert.equal(c.collect('garden'),false);assert.equal(c.count('cabbage'),6);assert.equal(c.use('cabbage'),false);assert.equal(s.stock.food,32);
 life.update(15);assert.deepEqual(c.risk(),{exposed:2,hidden:0});assert.ok(c.collect('brewer'));assert.equal(c.count('ale'),4);
 assert.ok(c.collect('workshop'));assert.ok(c.transfer(addr(c,'flag'),2));assert.deepEqual(c.risk(),{hidden:2,exposed:0});
 assert.equal(c.collect('workshop'),false);verify(life);
});
test('every recipe accepts its declared input and delivers exactly one batch',()=>{
 for(const [id,r] of Object.entries(Cargo.recipes)){
  const life=Life.create(),c=life.cargo;
  assert.ok(c.exchange(r.input,'试制配料'));const before=units(c);
  assert.ok(c.start(id));for(const [k,n] of Object.entries(r.input))assert.equal(c.count(k),before[k]-n);
  c.advance(r.minutes*60-1);assert.equal(c.collect(r.at),false);c.advance(1);
  assert.ok(c.collect(r.at));assert.equal(c.count(id),before[id]+r.out);assert.equal(c.collect(r.at),false);verify(life);
 }
});
test('a full hold blocks purchases, collection and barter without charging or destroying the pending lot',()=>{
 const {ports:p,life,c}=fixture();
 life.state.stock.rum=0;assert.ok(c.start('ale'));c.advance(6000);fill(c);
 const before=json({hold:c.hold,stock:p.state.markets.a,gold:p.state.gold,ledger:life.state.ledger});
 assert.equal(p.trade('rum',1),false);assert.equal(p.trade('flag',1),false);
 assert.equal(p.refillQuote().space,false);assert.equal(p.refill(),false);
 assert.equal(c.collect('brewer'),false);assert.equal(c.hold.jobs.brewer.left,0);
 const deal={water:-1,rum:1,morale:4},needs=[{spirit:10}];
 assert.equal(Adventure.canApply(life,deal),false);assert.equal(Adventure.apply(life,needs,deal,'交易'),false);
 assert.equal(needs[0].spirit,10);assert.deepEqual({hold:c.hold,stock:p.state.markets.a,gold:p.state.gold,ledger:life.state.ledger},before);
 assert.ok(p.trade('ring',c.count('ring'),true));assert.ok(c.collect('brewer'));assert.equal(c.count('ale'),4);
 assert.ok(p.trade('rum',1));verify(life);
});

test('20 limited counters offer the whole collection, with no same-day round-trip profits',()=>{
 assert.equal(Trade.boats.length,18);assert.equal(Trade.places.length,20);
 assert.deepEqual(Trade.places,World.waypoints);
 assert.equal(Trade.MAX_KINDS,10);
 const sales=Trade.places.map(p=>Trade.catalogue(p.id));
 assert.deepEqual(new Set(sales.flat()),new Set(Goods.list.map(g=>g.id)));
 assert.equal(new Set(sales.map(s=>[...s].sort().join(','))).size,20);
 for(const keys of sales){
  assert.ok(keys.length>0&&keys.length<=10);
  assert.equal(new Set(keys).size,keys.length);
 }
 for(const p of Trade.places){
  const seen=new Set();
  for(let day=1;day<=6;day++){
   const m=Trade.conditions(p.id,day);
   assert.notEqual(m.surplus,m.scarce);seen.add(m.surplus);
   for(const g of Goods.list){
    const buy=Trade.price(p.id,g.id,day),sell=Trade.price(p.id,g.id,day,true);
    assert.ok(Number.isInteger(sell)&&sell>=1,g.id);
    if(Trade.offers(p.id,g.id))assert.ok(Number.isInteger(buy)&&buy>sell,g.id);
    else assert.equal(buy,null);
   }
  }
  assert.equal(seen.size,6);
 }
 assert.equal(Trade.conditions('a',1).rate,.30);assert.equal(Trade.conditions('b',1).rate,.45);
 assert.ok(Trade.boats.every(p=>Trade.conditions(p.id,1).rate===0));
 assert.equal(Trade.price('missing','food'),null);
});
test('a batch earns real margin between ports and each store retains its own balance',()=>{
 const f=fixture(),p=f.ports,s=p.state,c=f.c;
 const gold=s.gold,a=s.markets.a.pepper,b=s.markets.b.pepper;
 assert.equal(p.price('pepper'),18);assert.ok(p.trade('pepper',10));
 assert.equal(s.gold,gold-180);assert.equal(c.basis('pepper'),18);
 assert.equal(s.markets.a.pepper,a-10);assert.equal(s.markets.b.pepper,b);
 f.arrive();assert.equal(p.price('pepper',true),42);assert.equal(f.rolls,1);
 assert.ok(p.trade('pepper',10,true));assert.equal(s.gold,gold+240);
 assert.equal(c.count('pepper'),0);assert.equal(s.markets.b.pepper,undefined);assert.equal(p.price('pepper'),null);assert.equal(p.trade('pepper',1),false);assert.equal(c.basis('pepper'),0);
 assert.equal(p.trade('pepper',1,true),false);verify(f.life);
});
test('overstock, scarcity, replenishment and partial older markets respect day boundaries',()=>{
 const {ports:p,life}=fixture(),s=p.state;
 assert.equal(Trade.conditions('a',1).surplus,'food');assert.equal(Trade.conditions('b',1).scarce,'food');
 assert.ok(s.markets.a.barley>Goods.get('barley').stack);assert.equal(s.markets.b.barley,undefined);assert.ok(p.trade('barley',4));
 const n=s.markets.a.barley,price=p.price('barley');p.refreshMarkets();p.refreshMarkets();
 assert.equal(s.markets.a.barley,n);
 s.markets.a.bait=0;delete s.markets.a.water;delete s.markets[World.roadsteads[0].id];
 p.refreshMarkets(true);assert.equal(s.markets.a.bait,0);assert.ok(s.markets.a.water>0);
 assert.deepEqual(Object.keys(s.markets[World.roadsteads[0].id]),Trade.catalogue(World.roadsteads[0].id));
 life.state.day++;p.update();assert.equal(s.marketDay,2);
 assert.ok(s.markets.a.bait>0&&s.markets.a.bait<40);assert.notEqual(p.price('barley'),price);
 const saved=json(s.markets);p.refreshMarkets(true);assert.deepEqual(saved,s.markets);
});
test('pricing and delivery re-check location, gold, stock, anchoring, safety and numeric input',()=>{
 const f=fixture(),p=f.ports,s=p.state;
 p.locationGate=()=>false;assert.equal(p.trade('food',1),false);assert.equal(p.refill(),false);
 p.locationGate=()=>true;
 const bad=[0,-1,1.1,NaN,Infinity,'1',null,Number.MAX_SAFE_INTEGER];
 const old=json({gold:s.gold,markets:s.markets,hold:f.c.hold});
 for(const n of bad)assert.equal(p.trade('food',n),false);
 assert.equal(p.trade('constructor',1),false);assert.equal(p.trade('food',1,'false'),false);
 assert.equal(p.trade('food',1e7,true),false);
 assert.deepEqual({gold:s.gold,markets:s.markets,hold:f.c.hold},old);
 const boat=World.roadsteads[0];f.sail(boat);
 assert.equal(p.market().id,boat.id);assert.equal(p.trade('pearls',1),false);assert.equal(p.trade('tonic',1),false);
 f.motion.setAnchor(true);f.motion.state.speed=.3;assert.equal(p.canTrade(),false);
 f.motion.state.speed=0;f.orders.state.queue.push('weigh');assert.equal(p.trade('tonic',1),false);
 f.orders.state.queue.length=0;f.duel.all.push({state:{active:true}});assert.equal(p.canTrade(),false);f.duel.all.length=0;
 f.flood.sinking=true;assert.equal(p.canTrade(),false);f.flood.sinking=false;
 const amount=s.markets[boat.id].tonic,unit=p.price('tonic');
 assert.ok(p.canTrade());assert.ok(p.trade('tonic',1));assert.equal(s.markets[boat.id].tonic,amount-1);
 assert.equal(s.gold,old.gold-unit);assert.equal(f.rolls,0);assert.ok(p.trade('tonic',1,true));
 f.motion.state.north+=boat.r+1;assert.equal(p.market(),null);assert.equal(p.trade('food',1),false);
});
test('a physical customs roll seizes only loose illicit cargo and completed, unclaimed illicit output',()=>{
 const f=fixture(0),p=f.ports,c=f.c,s=p.state;
 assert.equal(f.rolls,0);assert.ok(p.trade('flag',3));assert.ok(c.transfer(addr(c,'flag'),1));
 assert.ok(c.start('flag'));c.advance(5400);assert.deepEqual(c.risk(),{hidden:1,exposed:4});
 assert.ok(c.exchange({seal:1},'外岛带回的私货'));const gold=s.gold;f.arrive();
 assert.equal(f.rolls,1);assert.equal(s.customs.checked,true);
 assert.deepEqual(s.customs.seized,{flag:4,seal:1});assert.equal(s.customs.hidden,1);assert.equal(s.customs.exposed,5);
 assert.equal(s.gold,gold);assert.equal(c.count('flag'),1);assert.equal(c.count('seal'),0);
 assert.equal(c.count('cargo'),20);assert.equal(c.collect('workshop'),false);
 assert.equal(c.location('secret:0').id,'flag');assert.match(f.logs.at(-1),/查收.*禁色船旗.*暗格/);
 assert.ok(c.exchange({flag:1},'查验之后的货物'));for(let i=0;i<90;i++){p.update(.05);p.refillQuote();}
 assert.equal(f.rolls,1);assert.equal(c.count('flag'),2);verify(f.life);
});
test('unclaimed work in progress survives, and aborted berthing, tutorial and missed rolls take nothing',()=>{
 const f=fixture(.35),p=f.ports,c=f.c;
 assert.ok(c.exchange({flag:2},'码头试装'));assert.ok(c.start('flag'));c.advance(5380);
 f.sail(World.ports[0]);assert.ok(p.dock());f.flood.sinking=true;p.update();f.flood.sinking=false;
 assert.equal(f.rolls,0);assert.equal(p.state.phase,'sailing');
 f.motion.state.fteActive=true;f.arrive();assert.equal(f.rolls,0);f.motion.state.fteActive=false;
 f.arrive(World.ports[0]);assert.equal(f.rolls,1);assert.equal(p.state.customs.checked,false);
 assert.equal(c.count('flag'),2);assert.equal(c.hold.jobs.workshop.left,20);
 f.arrive();assert.equal(f.rolls,2);assert.equal(p.state.customs.checked,true);assert.equal(c.count('flag'),0);
 assert.ok(c.hold.jobs.workshop);c.advance(20);assert.ok(c.collect('workshop'));assert.equal(c.count('flag'),2);
});
test('only a captain cast spends bait and a paid cast may finish on zero, with no refund for a miss',()=>{
 const life=Life.create({random:()=>0}),s=life.state;
 assert.equal(life.cast(false),false);assert.equal(s.stock.bait,10);
 assert.equal(life.cast(true),true);assert.equal(life.cast(true),false);assert.equal(s.stock.bait,9);
 assert.equal(life.reel(),false);assert.equal(s.stock.bait,9);s.stock.bait=1;
 assert.ok(life.cast(true));assert.equal(s.stock.bait,0);life.update(3.7);assert.ok(life.reel());
 for(let t=0;t<300&&!s.fish.done;t++){
  if(s.fish.tension<.36)life.setReeling(true);else if(s.fish.tension>.65)life.setReeling(false);
  life.update(.1);
 }
 assert.equal(s.fish.phase,'landed');assert.equal(s.stock.bait,0);assert.equal(life.cast(true),false);
 assert.equal(s.catchEvents.length,1);assert.ok(life.cargo.makeBait());assert.equal(s.stock.bait,4);
 s.stock.raw=0;const food=s.stock.food;assert.ok(life.cargo.makeBait());assert.equal(s.stock.food,food-1);
 s.stock.bait=79;const left=s.stock.food;assert.equal(life.cargo.makeBait(),false);assert.equal(s.stock.food,left);
 assert.equal(s.stock.bait,79);verify(life);
});
test('crew fish with their own tackle on both ordinary and commissioned trips, even at zero bait',()=>{
 const f=fixture(),{life,ports:p}=f,s=life.state;
 assert.ok(p.accept('fish'));s.stock.bait=0;
 f.sail(World.targets.fish,true);s.location={...World.targets.fish,anchored:true};p.update();
 const count=s.stock.raw;
 for(let n=0;n<3;n++){
  const job={contract:p.state.mission.run};
  assert.ok(life.crewCast(job));assert.equal(life.crewCast(job),false);
  assert.ok(life.crewCatch(job));assert.equal(life.crewCatch(job),false);p.update();
 }
 assert.equal(p.state.mission.crewCaught,3);assert.ok(p.ready('fish'));assert.equal(s.stock.raw,count+3);
 assert.equal(s.stock.bait,0);assert.equal(s.ledger.filter(l=>l.key==='bait').length,0);
 const j={};assert.ok(life.crewCast(j));assert.ok(life.crewCatch(j));assert.equal(s.stock.bait,0);
 s.hold.autoFish=false;assert.equal(life.crewCast({}),false);assert.equal(life.cast(true),false);
 s.stock.bait=10;assert.ok(life.cast(true));assert.equal(s.stock.bait,9);
});
test('real crew jobs walk, cast and land fish with an empty captain bait supply',()=>{
 const sim=Routes.create(Roster.fresh().crew);sim.addCaptain();sim.addHelmsman();sim.enlist(Roster.reserve());
 const life=Life.create(),tasks=sim.crew.map(()=>({kind:'patrol'}));
 const motion={state:{speed:0,anchored:true,fishWatch:4,fishNeeded:3,gear:{main:{hp:100},aft:{hp:100},fore:{hp:100}}}};
 const r=Routine.create({life,sim,tasks,motion,flood:{},duel:{all:[]},orders:{state:{battle:false}},random:()=>.99});
 life.state.stock.bait=0;r.state.meeting.day=1;r.state.meeting.phase='done';
 for(let i=0;i<1000&&(life.state.catchSerial||0)<3;i++){sim.update(.1);life.update(.1);r.update(.1);}
 assert.ok(life.state.catchSerial>=3);assert.ok(life.state.catchEvents.every(e=>e.source==='crew'));
 assert.equal(life.state.stock.bait,0);assert.equal(life.state.ledger.filter(l=>l.key==='bait').length,0);verify(life);
});

test('free produce, paid lots, refining costs and usable items affect the same ledger',()=>{
 const life=Life.create(),c=life.cargo,s=life.state;
 assert.ok(c.exchange({tonic:1,kit:1,soap:1,ale:2},'买药',{ale:24}));
 assert.equal(c.basis('ale'),24);
 assert.ok(c.exchange({ale:2},'进货',{ale:12}));assert.equal(c.basis('ale'),18);
 const people=Array.from({length:5},()=>({sick:true}));
 assert.ok(c.use('kit',people));assert.equal(people.filter(p=>p.sick).length,2);
 assert.ok(c.use('tonic',people));assert.equal(people.filter(p=>p.sick).length,1);
 assert.equal(people[0].immune,12);
 assert.ok(c.use('soap'));assert.equal(s.clean,85);assert.equal(c.use('soap'),false);
 s.stock.bait=0;s.stock.raw=0;
 assert.ok(c.exchange({raw:1},'鲜鱼',{raw:8}));assert.ok(c.makeBait());
 assert.equal(c.basis('bait'),2);
 assert.ok(c.exchange({grapes:3},'葡萄',{grapes:16}));assert.equal(c.basis('grapes'),8);
 assert.ok(c.start('wine'));c.advance(7200);assert.ok(c.collect('brewer'));
 assert.equal(c.basis('wine'),8);verify(life);
});
test('an old numerical save gets one starter kit and ten bait only when no bait field exists',()=>{
 const legacy=json(require('./fixtures/fte-departure.json'));assert.ok(Checkpoint.valid(legacy));
 const stock=legacy.data.life.stock,hold=Cargo.initial(stock);
 assert.ok(Cargo.valid(hold,{...stock,bait:10}));assert.equal(hold.bins.main.length,800);
 assert.ok(Cargo.valid(Cargo.initial({...stock,bait:0}),{...stock,bait:0}));
 // Intermediate compact layout contained three devices, now kept as jobs.
 const prior=json(hold),items=prior.bins.main.filter(Boolean);
 prior.bins.main=[...items,...Object.keys(Cargo.stations).map(station=>({station}))];
 while(prior.bins.main.length<24)prior.bins.main.push(null);
 const migrated=Cargo.migrate(prior);assert.ok(Cargo.valid(prior,{...stock,bait:10}));
 assert.ok(Cargo.valid(migrated,{...stock,bait:10}));
 assert.equal(migrated.bins.main.filter(Boolean).length,items.length);
});
test('numeric save migration keeps sparse zero balances and rejects impossible totals before applying',()=>{
 const legacy=json(require('./fixtures/fte-departure.json'));
 const stock=Cargo.legacyStock({food:5,water:0,bait:0});
 assert.deepEqual(stock,{raw:0,food:5,water:0,rum:0,cargo:0,timber:0,ammo:0,bait:0});
 const life=Life.create();
 Checkpoint.hydrate(life.state.stock,stock);
 life.state.hold=Cargo.initial(stock);life.cargo.restore();verify(life);
 assert.ok(life.change('ammo',3,'补货'));assert.equal(life.state.stock.ammo,3);
 assert.equal(life.state.stock.bait,0);
 legacy.data.life.stock.water=Number.MAX_SAFE_INTEGER;
 assert.equal(Checkpoint.valid(legacy),false);
});
test('checkpoint round trip preserves rotated crates, loose and hidden items, exhausted bait, production and local prices',()=>{
 const f=fixture(),life=f.life,c=f.c;
 life.state.stock.bait=0;c.hold.autoFish=false;
 assert.ok(c.move(addr(c,'pantry'),'main:405'));assert.ok(c.rotate('main:405'));
 assert.ok(f.ports.trade('flag',3));assert.ok(c.transfer(addr(c,'flag'),1));assert.ok(c.start('ale'));
 life.update(11);
 const record=json(require('./fixtures/fte-departure.json'));
 record.data.life=json(life.state);record.data.ports=json(f.ports.state);
 assert.ok(Checkpoint.valid(record));const next=Life.create();
 Checkpoint.hydrate(next.state,json(record.data.life));next.cargo.restore();
 assert.deepEqual(next.state.hold,record.data.life.hold);assert.equal(next.state.stock.bait,0);
 assert.deepEqual(next.cargo.risk(),{hidden:1,exposed:2});
 assert.equal(next.cargo.location('main:405').rot,true);assert.equal(next.cargo.basis('flag'),c.basis('flag'));
 assert.equal(next.cargo.hold.jobs.brewer.left,4080);next.update(34);assert.ok(next.cargo.collect('brewer'));
 assert.equal(next.cargo.count('ale'),4);next.state.stock.water=17;assert.equal(next.cargo.count('water'),17);verify(next);
});
test('save validation rejects hidden overlap, wrapping, forged modules, incompatible slots and invalid timers',()=>{
 const f=fixture(),s=f.life.state;f.c.start('flag');
 for(const corrupt of [
  h=>{h.bins.main[1]={id:'ring',n:1};},
  h=>{h.bins.main[799]={id:'wine',n:1};},
  h=>{h.bins.main[760]={box:'secret'};},
  h=>{h.bins.main[550]={station:'garden'};},
  h=>{h.bins.main[550]={id:'rope',n:99999};},
  h=>{h.bins.pantry[0].n=0;},
  h=>{h.bins.secret[0]={id:'ring',n:1};},
  h=>{h.bins.secret[0]={box:'cask'};},
  h=>{h.jobs.workshop.left=-3;},
  h=>{h.jobs.workshop.id='ale';},
  h=>{h.basis.dye=-1;},
  h=>{h.bins.main.pop();}
 ]){
  const copy=json(s.hold);corrupt(copy);assert.equal(Cargo.valid(copy,s.stock),false,String(corrupt));
 }
 assert.equal(Cargo.valid(s.hold,{...s.stock,water:1}),false);
});
test('random rearrangements never create extra inventory or leave intersecting cargo',()=>{
 const life=Life.create(),c=life.cargo;
 assert.ok(c.exchange({flag:11,bucket:24,rum:7,cider:12,rope:20,watch:5,shrimp:6,kit:5,kitten:1},'invalid')===false);
 assert.ok(c.exchange({flag:11,bucket:24,rum:7,cider:12,rope:20,watch:5,shrimp:6,kit:5},'装货'));
 let state=7654;const roll=n=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state%n;};
 const before=units(c);
 for(let t=0;t<450;t++){
  const slots=Object.entries(c.hold.bins).flatMap(([key,bin])=>bin.flatMap((v,i)=>v?[key+':'+i]:[]));
  const a=slots[roll(slots.length)],n=roll(c.location(a).n||1)+1;
  const b=roll(3)?'main:'+roll(800):slots[roll(slots.length)];
  const old=JSON.stringify(c.hold),op=roll(10);let ok;
  if(op===1)ok=c.compact();else if(op===2)ok=c.transfer(a,n);else if(op===3)ok=c.rotate(a);
  else{const preview=c.preview(a,b,n);ok=c.move(a,b,n);assert.equal(ok,preview);}
  if(!ok)assert.equal(JSON.stringify(c.hold),old);
  verify(life);assert.deepEqual(units(c),before);
 }
});

test('legacy universal market inventories become ten exact offerings without replenishing sold out stock',()=>{
 const f=fixture(),p=f.ports,s=p.state;
 for(const m of Trade.places){
  s.markets[m.id]=Object.fromEntries(Goods.list.map(g=>[g.id,19]));
  s.markets[m.id].water=0;
 }
 p.refreshMarkets(true);
 for(const m of Trade.places){
  const stock=s.markets[m.id],ids=Trade.catalogue(m.id);
  assert.deepEqual(Object.keys(stock),ids);assert.ok(ids.length<=10);
  assert.equal(stock.water,0);
  for(const id of ids)if(id!=='water')assert.equal(stock[id],19);
 }
 const old=json(s.markets);p.refreshMarkets(true);assert.deepEqual(s.markets,old);
 // Price, limit and checkout must all reject unlisted goods, even if stale
 // quantities are injected via a previously opened screen.
 s.markets.a.ring=100;
 assert.equal(p.tradeLimit('ring'),0);assert.equal(p.price('ring'),null);
 const gold=s.gold;assert.equal(p.trade('ring',1),false);assert.equal(s.gold,gold);
 assert.equal(f.c.count('ring'),0);
 p.refreshMarkets(true);
 for(let day=2;day<=16;day++){
  f.life.state.day=day;p.refreshMarkets();
  for(const m of Trade.places)assert.deepEqual(Object.keys(s.markets[m.id]),Trade.catalogue(m.id));
 }
});
test('every island buys imports but only restocks listed supplies and never adds an eleventh item',()=>{
 const f=fixture(),p=f.ports,s=p.state,c=f.c;
 for(const m of Trade.places){
  if(m.boat)f.sail(m,true);else f.arrive(m);
  const listed=Trade.catalogue(m.id),off=Goods.list.find(g=>!listed.includes(g.id));
  assert.ok(c.exchange({[off.id]:1},'外地进货'));
  const gold=s.gold,sell=p.price(off.id,true),before=json(s.markets[m.id]);
  assert.equal(p.trade(off.id,1),false);assert.ok(p.trade(off.id,1,true));
  assert.equal(s.gold,gold+sell);assert.deepEqual(s.markets[m.id],before);
  assert.equal(p.tradeLimit(off.id),0);
  assert.ok(p.refillQuote().items.every(i=>listed.includes(i.key)));
 }
 const boat=World.roadsteads[0];f.sail(boat,true);
 Object.assign(f.life.state.stock,{food:10,water:10,bait:0,ammo:10,rum:0});s.gold=5000;
 const q=p.refillQuote();assert.ok(q.ready);assert.ok(p.refill());
 assert.equal(f.life.state.stock.ammo,10);assert.equal(f.life.state.stock.bait,0);
 assert.equal(f.life.state.stock.food,32);assert.equal(f.life.state.stock.water,40);
});
test('manual trade placement is a true reservation, supports rotation and never spends on a collision',()=>{
 const f=fixture(),p=f.ports,c=f.c,s=p.state;
 const before=json({hold:c.hold,gold:s.gold,store:s.markets.a});
 for(const to of ['main:799','main:0','main:42','main:-1','secret','cask','main:901','main:438']){
  const pick={to};
  assert.equal(c.forecast('flag',1,pick),null);
  assert.equal(p.tradeLimit('flag',false,pick),0);
  assert.equal(p.trade('flag',1,false,pick),false);
  assert.deepEqual({hold:c.hold,gold:s.gold,store:s.markets.a},before);
 }
 const pick={to:'main:437',rot:true};
 const quote=c.forecast('flag',6,pick);
 assert.ok(quote);assert.equal(quote.used,Cargo.used(c.bin('main'))+24);
 assert.equal(p.tradeLimit('flag',false,pick),7);assert.ok(p.trade('flag',6,false,pick));
 assert.deepEqual(c.bin('main'),quote.main);
 assert.deepEqual(c.location('main:437'),{id:'flag',n:5,rot:true});
 assert.equal(c.owner(559),437);assert.deepEqual(c.risk(),{exposed:6,hidden:0});
 const other=addr(c,'flag');
 assert.ok(c.transfer(other,1));assert.equal(c.risk().hidden,1);
 assert.equal(p.trade('flag',2,true,{from:'secret:0'}),false);
 assert.ok(p.trade('flag',1,true,{from:'secret:0'}));
 assert.deepEqual(c.risk(),{exposed:5,hidden:0});
 assert.equal(c.count('flag'),5);
 assert.equal(p.trade('flag',1,true,{from:'main:0'}),false);
 assert.equal(p.trade('flag',1,false,{from:'secret:0'}),false);
 verify(f.life);
});
test('buying into a crate, onto an empty position or into a partial stack matches the exact on-screen forecast',()=>{
 const f=fixture(),p=f.ports,c=f.c;
 const first=Cargo.used(c.bin('main'));
 assert.ok(p.trade('pepper',3,false,{to:'pantry'}));
 assert.equal(Cargo.used(c.bin('main')),first);
 const to={to:'main:410'};
 assert.ok(p.trade('pepper',1,false,to));assert.equal(c.location(to.to).n,1);
 assert.equal(Cargo.used(c.bin('main')),first+4);
 const plan=c.forecast('pepper',4,to);
 assert.ok(p.trade('pepper',4,false,to));assert.deepEqual(c.bin('main'),plan.main);
 assert.equal(c.location(to.to).n,5);assert.equal(c.count('pepper'),8);
 const undo={from:addr(c,'pepper','pantry')};
 assert.equal(p.tradeLimit('pepper',true,undo),3);
 assert.ok(p.trade('pepper',3,true,undo));assert.equal(c.count('pepper'),5);
 assert.equal(c.location(to.to).n,5);verify(f.life);
});

const chef={role:'cook',name:'米娅',id:2};
test('only explicit ingredients in a five-stack cooking chest can become meals, never from a backpack action',()=>{
 const {life,c,ports:p}=fixture(),s=life.state;
 assert.equal(c.cook,undefined);assert.equal(life.cook,undefined);
 assert.deepEqual(Cargo.span({box:'galley'}),{w:6,h:4});
 assert.equal(c.bin('galley').length,5);assert.equal(c.kitchen().ready,false);
 assert.equal(c.finishMeal(chef),false);assert.equal(c.start('food'),false);
 assert.equal(c.use('cabbage'),false);
 assert.ok(c.exchange({cabbage:3,apple:5,orange:1,pepper:1},'农作物和贸易'));
 assert.equal(Cargo.used(c.bin('galley')),0);
 for(const id of ['bait','food','seeds','pepper','water','ammo','rum','flag']){
  const a=c.bin('main').some(o=>o?.id===id)?addr(c,id):addr(c,id,Cargo.binFor(id));
  assert.equal(c.transfer(a,1,'galley'),false,id);
  assert.equal(c.move(a,'galley:0',1),false,id);
 }
 assert.equal(p.trade('raw',1,false,{to:'galley'}),false);
 const cargoBefore=units(c),log=s.ledger.length;
 assert.ok(c.transfer(addr(c,'raw','pantry'),3,'galley'));
 assert.ok(c.transfer(addr(c,'cabbage','pantry'),2,'galley'));
 assert.deepEqual(units(c),cargoBefore);assert.equal(s.ledger.length,log);
 assert.equal(c.kitchen().id,'raw');assert.equal(c.kitchen().batches,3);
 for(const who of [undefined,{role:'sailor'}, {...chef,ashore:true},{...chef,portAway:true},{...chef,profession:'medic'}]){
  assert.equal(c.finishMeal(who),false);
 }
 assert.deepEqual(units(c),cargoBefore);assert.equal(s.ledger.length,log);
 assert.ok(c.finishMeal(chef));
 assert.equal(c.kitchen().id,'cabbage','skip an incomplete pair of fish');assert.ok(c.finishMeal(chef));
 assert.equal(c.count('cabbage'),2);assert.equal(c.reserved('raw'),1);
 assert.equal(c.count('food'),36);assert.equal(c.count('water'),38);assert.equal(s.ledger.length,log+6);
 assert.ok(c.transfer('galley:1',1,'pantry'));assert.equal(c.kitchen().ready,false);
 assert.equal(c.finishMeal(chef),false);assert.equal(c.count('raw'),10);
 assert.ok(c.move(addr(c,'raw','pantry'),'galley:4',1));assert.ok(c.finishMeal(chef));
 assert.equal(c.reserved('raw'),0);assert.equal(c.available('raw'),8);
 assert.ok(c.move(addr(c,'orange','pantry'),'galley:1',1));assert.ok(c.compact('galley'));
 assert.equal(c.kitchen().id,'orange');verify(life);
});
test('the reserved portion survives sales, bait, brewing, catches and refills until explicitly reclaimed',()=>{
 const {life,c,ports:p}=fixture(),s=life.state;
 assert.ok(c.transfer(addr(c,'raw','pantry'),10,'galley'));assert.equal(c.available('raw'),2);
 assert.equal(p.tradeLimit('raw',true),2);assert.equal(p.tradeLimit('raw',true,{from:'galley:0'}),0);
 assert.equal(c.forecast('raw',-3),null);assert.equal(c.can({raw:-1},{from:'galley:0'}),false);
 const before=json(c.hold),gold=p.state.gold;
 assert.equal(p.trade('raw',3,true),false);assert.equal(p.trade('raw',1,true,{from:'galley:0'}),false);
 assert.deepEqual(c.hold,before);assert.equal(p.state.gold,gold);
 assert.ok(p.trade('raw',2,true));assert.equal(c.count('raw'),10);assert.equal(c.available('raw'),0);
 assert.ok(c.makeBait());assert.equal(c.count('raw'),10);assert.equal(s.stock.food,31);
 assert.ok(p.refill());assert.equal(c.available('raw'),2);
 const watch={};assert.ok(life.crewCast(watch));assert.ok(life.crewCatch(watch));assert.equal(c.available('raw'),3);
 assert.ok(c.transfer(addr(c,'barley','pantry'),6,'galley'));assert.equal(c.start('ale'),false);
 assert.equal(c.available('barley'),0);assert.equal(c.reserved('raw'),10);
 assert.ok(c.transfer('galley:1',3,'pantry'));assert.ok(c.start('ale'));
 assert.equal(c.reserved('barley'),3);assert.equal(c.reserved('raw'),10);verify(life);
});
test('no water in its cask, a full galley or lack of output space never spends the ingredients',()=>{
 const {life,c}=fixture(),s=life.state;
 assert.ok(c.transfer(addr(c,'raw','pantry'),2,'galley'));
 assert.ok(c.transfer('cask:0',40));
 assert.equal(s.stock.water,40);assert.equal(c.kitchen().error,'水箱缺淡水');
 assert.equal(c.finishMeal(chef),false);assert.equal(c.reserved('raw'),2);
 assert.ok(c.transfer(addr(c,'water'),1));assert.ok(c.kitchen().ready);
 assert.ok(c.exchange({food:95},'收货'));const before=json(s);
 assert.equal(c.finishMeal(chef),false);assert.equal(c.kitchen().error,'熟食仓位不足');
 assert.deepEqual(s,before);
 for(let i=1;i<5;i++)assert.ok(c.move(addr(c,'barley','pantry'),'galley:'+i,1));
 const full=json(s);assert.equal(c.transfer(addr(c,'grapes','pantry'),1,'galley'),false);
 assert.deepEqual(s,full);verify(life);
});
test('an older 800-cell save keeps exact stack locations and amounts, even if the chef chest has to stay in the kitchen',()=>{
 for(const full of [false,true]){
  const {life,c}=fixture();
  const stock=json(life.state.stock),hold=json(c.hold),bin=hold.bins.main;
  const i=bin.findIndex(a=>a?.box==='galley');
  bin[i]=null;delete hold.bins.galley;
  if(full){
   const map=Grid.layout(bin);
   for(let n=0;n<800;n++)if(!map[n])bin[n]={id:'ring',n:Goods.get('ring').stack};
  }
  const original=json(hold);
  assert.ok(Cargo.valid(hold,stock));assert.deepEqual(hold,original);
  life.state.hold=hold;c.restore();verify(life);
  for(const [index,cell] of bin.entries())if(cell)assert.deepEqual(c.bin('main')[index],cell);
  assert.equal(Cargo.used(c.bin('galley')),0);assert.equal(!!c.hold.galleyFixed,full);
  assert.ok(c.transfer(addr(c,'raw','pantry'),2,'galley'));const next=Life.create();
  Checkpoint.hydrate(next.state,json(life.state));next.cargo.restore();verify(next);
  assert.equal(next.cargo.reserved('raw'),2);
  if(full){
   assert.equal(Cargo.used(c.bin('main')),800);assert.ok(c.compact());assert.equal(c.hold.galleyFixed,true);
   const rings=c.count('ring');assert.ok(c.exchange({ring:-rings},'腾空主仓'));
   assert.ok(c.compact());assert.equal(c.hold.galleyFixed,undefined);
  }
  assert.ok(c.bin('main').some(a=>a?.box==='galley'));assert.equal(c.reserved('raw'),2);
  assert.ok(c.finishMeal(chef));verify(life);
 }
});
