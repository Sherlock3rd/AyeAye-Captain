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
 assert.equal(main.length,400);assert.ok(map);assert.ok(Cargo.valid(c.hold,s.stock));
 for(const [key,bin] of Object.entries(c.hold.bins)){
  const owners=Grid.layout(bin,key);assert.ok(owners,key);
  assert.equal(owners.filter(Boolean).length,Cargo.used(bin));
  for(let i=0;i<bin.length;i++)assert.equal(c.owner(i,key),owners[i]-1);
 }
 for(const [id,n] of Object.entries(s.stock))assert.equal(n,c.count(id));
}
// One-cell valuables have no ship-wide cap. Use them to deliberately leave
// exactly a chosen number of free squares for packing and rollback tests.
function fill(c){
 const n=c.room('ring');assert.ok(n>0);
 assert.ok(c.exchange({ring:n},'装满主仓'));assert.equal(Cargo.used(c.bin('main')),400);
}
test('catalogue contains 100 new goods beyond seven stores, with 6 groups and stable fields',()=>{
 const trade=Goods.list.filter(g=>!g.store&&!g.source);
 assert.equal(trade.length,100);assert.equal(Goods.list.filter(g=>!g.source).length,107);
 assert.equal(new Set(Goods.list.map(g=>g.name)).size,Goods.list.length);
 assert.equal(new Set(Goods.list.map(g=>g.id)).size,Goods.list.length);
 for(const g of Goods.list){
  assert.equal(g,Goods.get(g.id));assert.ok(g.note&&g.name&&g.shape&&g.tone);
  for(const n of [g.w,g.h,g.stack,g.base])assert.ok(Number.isInteger(n)&&n>0);
  assert.equal(g.illegal,g.group==='illicit');assert.ok(Goods.groups[g.group]);
  const area=g.w*g.h,expected=g.source?'special':area<=2?'small':area<=6?'medium':'large';
  assert.ok(area<=8&&g.w<=4&&g.h<=4,g.id);
  assert.equal(g.tag,expected,g.id);assert.equal(g.stack,1,g.id);
  const caps={food:64,raw:64,rum:64,water:64,bait:64,ammo:64,timber:16};
  assert.equal(g.capacity,caps[g.id],g.id);assert.ok(g.unit);
 }
 assert.deepEqual(Object.keys(Goods.groups).map(k=>trade.filter(g=>g.group===k).length),[28,16,12,14,14,16]);
 assert.equal(Goods.get('bait').group,'food');assert.equal(Goods.get('constructor'),null);
 assert.deepEqual(Grid.span({id:'ring'}),{w:1,h:1});
 assert.deepEqual(Grid.span({id:'timber'}),{w:3,h:1});
});
test('the 16 by 25 main deck owns six physical crates, never a workbench',()=>{
 const life=Life.create(),c=life.cargo;
 assert.deepEqual([Cargo.ROWS,Cargo.COLS,Cargo.MAIN],[16,25,400]);verify(life);
 assert.equal(c.count('bait'),10);assert.equal(c.bin('pantry').find(i=>i?.id==='bait').value,10);
 assert.equal(c.bin('main').some(item=>item?.station),false);
 for(const [k,box] of Object.entries(Cargo.boxes)){
  assert.deepEqual(Grid.span({box:k}),{w:4,h:2});assert.deepEqual(Grid.span({box:k,rot:true}),{w:2,h:4});
  assert.ok(box.w>1&&box.h>1);assert.equal(box.size,box.w*box.h);
  assert.equal(box.tag,'special');assert.equal(box.stack,1);
  const i=Number(addr(c,k).split(':')[1]);assert.ok(i>=0);
  assert.equal(c.bin(k).length,box.size);
  assert.deepEqual(box.outer,{w:4,h:2});assert.deepEqual(Cargo.span({box:k}),box.outer);
  for(let y=0;y<box.outer.h;y++)for(let x=0;x<box.outer.w;x++){
   const j=i+Cargo.COLS*y+x;assert.equal(c.owner(j),i);assert.equal(c.location('main:'+j).box,k);
  }
 }
 assert.equal(c.bin('secret').length,20);
});
test('multi-cell items respect edges, blocking, sliding, rotation and occupied areas',()=>{
 const life=Life.create(),c=life.cargo;
 const at=addr(c,'pantry'),initial=json(c.hold);
 for(const bad of ['main:399','main:398','main:24','main:400','main:-1','cask:1','pantry:9']){
  assert.equal(c.preview(at,bad),false);assert.equal(c.move(at,bad),false);assert.deepEqual(c.hold,initial);
 }
 const before=Cargo.used(c.bin('main'));
 assert.ok(c.move(at,'main:210'));assert.ok(c.move('main:210','main:211'));
 assert.equal(c.owner(210),-1);assert.equal(c.location('main:211').box,'pantry');
 assert.ok(c.rotate('main:211'));assert.deepEqual(Cargo.span(c.location('main:211')),{w:2,h:4});
 assert.equal(c.owner(211+25*3+1),211);
 const old=json(c.hold);
 assert.equal(c.move(addr(c,'lumber'),'main:209'),false,'empty anchor with a blocked footprint');
 assert.deepEqual(c.hold,old);assert.equal(Cargo.used(c.bin('main')),before);verify(life);
});
test('only whole items may move, transfer, sell or be discarded, while use consumes a portion',()=>{
 const life=Life.create(),c=life.cargo,bait=addr(c,'bait','pantry'),used=Cargo.used(c.bin('main'));
 const before=json(c.hold);
 for(const n of [0,1,4,9,11,1.5,NaN]){
  assert.equal(c.preview(bait,'main:250',n),false);assert.equal(c.move(bait,'main:250',n),false);
  assert.equal(c.transfer(bait,n),false);assert.equal(c.discard(bait,n),false);
 }
 assert.deepEqual(c.hold,before);assert.ok(c.move(bait,'main:250'));assert.equal(c.location(bait),null);
 assert.equal(Cargo.used(c.bin('main')),used+1);assert.equal(c.location('main:250').value,10);
 for(const to of ['cask:2','powder:2','lumber:3','secret:0']){
  const prior=json(c.hold);assert.equal(c.move('main:250',to),false);assert.deepEqual(c.hold,prior);
 }
 assert.ok(life.cast(true));assert.equal(c.location('main:250').value,9);assert.equal(c.count('bait'),9);
 assert.ok(c.transfer('main:250'));assert.equal(c.location(bait).value,9);
 assert.ok(c.discard(bait));assert.equal(life.state.stock.bait,0);
 assert.equal(Cargo.used(c.bin('main')),used);verify(life);
});
test('merging fills the target first, overflow stays in the original footprint even across crates',()=>{
 const {life,c}=fixture();const full='cask:0',loose='main:260';
 assert.ok(c.receive([{id:'water',n:32,placement:{to:loose,rot:true}}],'打捞'));
 const before=json(c.hold),totals=units(c);
 assert.equal(c.move(loose,full,24),false);assert.ok(c.preview('main:261','cask:5'));
 assert.deepEqual(c.hold,before);assert.ok(c.move('main:261','cask:5'));
 assert.deepEqual(c.location(full),{id:'water',value:64});
 assert.deepEqual(c.location(loose),{id:'water',value:8,rot:true});
 assert.equal(c.owner(261),260);assert.deepEqual(units(c),totals);
 assert.equal(c.move(loose,full),false);assert.equal(c.location(loose).value,8);
 assert.ok(c.receive([{id:'water',n:30,placement:{to:'cask:12'}}],'打捞'));
 assert.ok(c.move(loose,'cask:12'));assert.equal(c.location('cask:12').value,38);
 assert.equal(c.location(loose),null);assert.equal(c.owner(261),-1);assert.equal(life.state.stock.water,102);verify(life);
});
test('tidying only repacks the chosen bin and never moves contraband into or out of a hidden slot',()=>{
 const life=Life.create(),c=life.cargo;
 assert.ok(c.exchange({ink:7,rum:7,paper:12},'购入'));
 for(let i=0;i<3;i++)assert.ok(c.transfer(addr(c,'ink')));
 assert.ok(c.receive([{id:'rum',n:8,placement:{to:'main:314'}}],'打捞'));
 assert.ok(c.move(addr(c,'paper'),'main:352'));const before=units(c),used=Cargo.used(c.bin('main'));
 const hidden=json(c.bin('secret'));assert.ok(c.compact());assert.deepEqual(c.bin('secret'),hidden);
 assert.equal(Cargo.used(c.bin('main')),used-2);assert.deepEqual(units(c),before);
 assert.deepEqual(c.risk(),{hidden:3,exposed:4});
 assert.ok(c.compact('secret'));assert.equal(c.bin('secret').filter(Boolean).length,3);
 assert.equal(Cargo.used(c.bin('secret')),12);assert.deepEqual(units(c),before);verify(life);
});
test('space means contiguous rectangles, and projected room matches what the packer will accept',()=>{
 const life=Life.create(),c=life.cargo;
 for(const id of ['water','food','pearl','crown','flag','wine','timber','bedding','eggBlue']){
  const n=c.room(id);assert.ok(n>0);assert.ok(c.can({[id]:n}),id);assert.equal(c.can({[id]:n+1}),false,id);
 }
 fill(c);
 for(let i=200;i<400;i+=2)assert.ok(c.discard('main:'+i,Goods.get('ring').stack));
 assert.equal(Cargo.used(c.bin('main')),300);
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
 const full=compare('pepper',10);
 assert.ok(full.used>n);assert.equal(full.slots+full.used,26+n+40);
 assert.equal(compare('pepper',-10).used,n);
 assert.equal(compare('ink',4).slots,0);
 for(let i=0;i<3;i++)assert.ok(c.transfer(addr(c,'ink')));
 assert.equal(compare('ink',-2).slots,8);
 assert.deepEqual(c.risk(),{hidden:2,exposed:0});
 assert.equal(compare('ink',-2).slots,0);
 const copy=c.forecast('ring',2);copy.main[0].rot=true;assert.equal(c.bin('main')[0].rot,undefined);
});
test('a failed forecast is non-destructive on a full or incomplete order',()=>{
 const life=Life.create(),c=life.cargo;fill(c);
 const start=json(c.hold),rev=c.revision;
 for(const args of [['ring',1],['pepper',-1],['bait',NaN],['bait',0],['invalid',1],['timber',200],['flag',2]]){
  assert.equal(c.forecast(...args),null);
 }
 const sell=c.forecast('ring',-Goods.get('ring').stack);
 assert.equal(sell.used,399);assert.equal(c.revision,rev);assert.deepEqual(c.hold,start);
});
test('new items never silently take smuggling slots or nest a box',()=>{
 const life=Life.create(),c=life.cargo;
 assert.ok(c.exchange({flag:3},'测试'));assert.ok(c.transfer(addr(c,'flag'),1));
 assert.ok(c.transfer(addr(c,'flag'),1));assert.equal(c.transfer(addr(c,'flag'),1),false);
 assert.equal(c.transfer(addr(c,'flag'),2),false);assert.deepEqual(c.risk(),{hidden:2,exposed:1});
 assert.equal(c.move(addr(c,'secret'),'pantry:7'),false);
 assert.ok(life.change('flag',-3,'出售'));assert.deepEqual(c.risk(),{hidden:0,exposed:0});verify(life);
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
 assert.ok(c.collect('workshop'));assert.ok(c.transfer(addr(c,'flag'),1));
 assert.ok(c.transfer(addr(c,'flag'),1));assert.deepEqual(c.risk(),{hidden:2,exposed:0});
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
 assert.equal(p.trade('rum',64),false);assert.equal(p.trade('flag',1),false);
 assert.equal(p.refillQuote().space,false);assert.equal(p.refill(),false);
 assert.equal(c.collect('brewer'),false);assert.equal(c.hold.jobs.brewer.left,0);
 const deal={water:-1,rum:1,morale:4},needs=[{spirit:10}];
 assert.equal(Adventure.canApply(life,deal),false);assert.equal(Adventure.apply(life,needs,deal,'交易'),false);
 assert.equal(needs[0].spirit,10);assert.deepEqual({hold:c.hold,stock:p.state.markets.a,gold:p.state.gold,ledger:life.state.ledger},before);
 assert.ok(c.exchange({ring:-c.count('ring')},'卸货'));assert.ok(c.collect('brewer'));assert.equal(c.count('ale'),4);
 assert.ok(p.trade('rum',64));verify(life);
});

test('37 limited counters offer all ordinary goods, with no same-day round-trip profits',()=>{
 assert.equal(Trade.boats.length,35);assert.equal(Trade.places.length,37);
 assert.deepEqual(Trade.places,World.anchorages);
 assert.equal(Trade.MAX_KINDS,10);
 const sales=Trade.places.map(p=>Trade.catalogue(p.id));
 assert.deepEqual(new Set(sales.flat()),new Set(Goods.list.filter(g=>!g.source).map(g=>g.id)));
 assert.equal(new Set(sales.map(s=>[...s].sort().join(','))).size,Trade.places.length);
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
 assert.equal(p.price('pepper'),18);assert.ok(p.buyCart(Array.from({length:10},()=>p.offerItem('pepper'))));
 assert.equal(s.gold,gold-180);assert.equal(c.basis('pepper'),18);
 assert.equal(s.markets.a.pepper,a-10);assert.equal(s.markets.b.pepper,b);
 f.arrive();assert.equal(p.price('pepper',true),42);assert.equal(f.rolls,1);
 for(let i=0;i<10;i++)assert.ok(p.trade('pepper',1,true));assert.equal(s.gold,gold+240);
 assert.equal(c.count('pepper'),0);assert.equal(s.markets.b.pepper,undefined);assert.equal(p.price('pepper'),null);assert.equal(p.trade('pepper',1),false);assert.equal(c.basis('pepper'),0);
 assert.equal(p.trade('pepper',1,true),false);verify(f.life);
});
test('overstock, scarcity, replenishment and partial older markets respect day boundaries',()=>{
 const {ports:p,life}=fixture(),s=p.state;
 assert.equal(Trade.conditions('a',1).surplus,'food');assert.equal(Trade.conditions('b',1).scarce,'food');
 assert.ok(s.markets.a.barley>4);assert.equal(s.markets.b.barley,undefined);assert.ok(p.buyCart(Array.from({length:4},()=>p.offerItem('barley'))));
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
 assert.equal(f.rolls,0);assert.ok(p.buyCart(Array.from({length:3},()=>p.offerItem('flag'))));assert.ok(c.transfer(addr(c,'flag'),1));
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
 s.stock.bait=79;const left=s.stock.food;assert.equal(life.cargo.makeBait(),true);assert.equal(s.stock.food,left-1);
 assert.equal(s.stock.bait,83);verify(life);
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
 assert.ok(Cargo.valid(hold,{...stock,bait:10}));assert.equal(hold.bins.main.length,400);
 assert.ok(Cargo.valid(Cargo.initial({...stock,bait:0}),{...stock,bait:0}));
 // Intermediate compact layout contained three devices, now kept as jobs.
 const prior=legacyHold(),items=prior.bins.main.filter(Boolean);
 prior.bins.main=[...items,...Object.keys(Cargo.stations).map(station=>({station}))];
 while(prior.bins.main.length<24)prior.bins.main.push(null);
 const migrated=Cargo.migrate(prior),full=Life.create().state.stock;assert.ok(Cargo.valid(prior,full));
 assert.ok(Cargo.valid(migrated,full));assert.equal(migrated.bins.main.filter(c=>c?.id==='cargo').length,20);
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
 assert.ok(c.move(addr(c,'pantry'),'main:205'));assert.ok(c.rotate('main:205'));
 assert.ok(f.ports.buyCart(Array.from({length:3},()=>f.ports.offerItem('flag'))));assert.ok(c.transfer(addr(c,'flag'),1));assert.ok(c.start('ale'));
 life.update(11);
 const record=json(require('./fixtures/fte-departure.json'));
 record.data.life=json(life.state);record.data.ports=json(f.ports.state);
 assert.ok(Checkpoint.valid(record));const next=Life.create();
 Checkpoint.hydrate(next.state,json(record.data.life));next.cargo.restore();
 assert.deepEqual(next.state.hold,record.data.life.hold);assert.equal(next.state.stock.bait,0);
 assert.deepEqual(next.cargo.risk(),{hidden:1,exposed:2});
 assert.equal(next.cargo.location('main:205').rot,true);assert.equal(next.cargo.basis('flag'),c.basis('flag'));
 assert.equal(next.cargo.hold.jobs.brewer.left,4080);next.update(34);assert.ok(next.cargo.collect('brewer'));
 assert.equal(next.cargo.count('ale'),4);next.state.stock.water=17;assert.equal(next.cargo.count('water'),17);verify(next);
});
test('save validation rejects hidden overlap, wrapping, forged modules, incompatible slots and invalid timers',()=>{
 const f=fixture(),s=f.life.state;f.c.start('flag');
 for(const corrupt of [
  h=>{h.bins.main[1]={id:'ring'};},
  h=>{h.bins.main[399]={id:'wine'};},
  h=>{h.bins.main[350]={box:'secret'};},
  h=>{h.bins.main[300]={station:'garden'};},
  h=>{h.bins.main[300]={id:'rope',n:99999};},
  h=>{h.bins.pantry[0].value=0;},
  h=>{delete h.bins.pantry[0].value;},
  h=>{h.bins.pantry[0].value=65;},
  h=>{h.bins.main[300]={id:'ring',value:1};},
  h=>{h.bins.secret[0]={id:'ring'};},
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
 assert.ok(c.exchange({flag:4,bucket:5,rum:7,cider:3,rope:20,watch:5,shrimp:6,kit:2,kitten:1},'invalid')===false);
 assert.ok(c.exchange({flag:4,bucket:5,rum:7,cider:3,rope:20,watch:5,shrimp:6,kit:2},'装货'));
 let state=7654;const roll=n=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state%n;};
 const before=units(c);
 for(let t=0;t<450;t++){
  const slots=Object.entries(c.hold.bins).flatMap(([key,bin])=>bin.flatMap((v,i)=>v?[key+':'+i]:[]));
  const a=slots[roll(slots.length)],n=Goods.units(c.location(a))||1;
  const b=roll(3)?'main:'+roll(400):slots[roll(slots.length)];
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
  const listed=Trade.catalogue(m.id),off=Goods.list.find(g=>!g.capacity&&!listed.includes(g.id));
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
 for(const to of ['main:399','main:0','main:42','main:-1','secret','cask','main:901','main:223']){
  const pick={to};
  assert.equal(c.forecast('flag',1,pick),null);
  assert.equal(p.tradeLimit('flag',false,pick),0);
  assert.equal(p.trade('flag',1,false,pick),false);
  assert.deepEqual({hold:c.hold,gold:s.gold,store:s.markets.a},before);
 }
 const pick={to:'main:223',rot:true};
 const quote=c.forecast('flag',1,pick);
 assert.ok(quote);assert.equal(quote.used,Cargo.used(c.bin('main'))+8);
 assert.equal(p.tradeLimit('flag',false,pick),1);assert.equal(p.trade('flag',6,false,pick),false);
 assert.ok(p.trade('flag',1,false,pick));assert.deepEqual(c.bin('main'),quote.main);
 assert.deepEqual(c.location('main:223'),{id:'flag',rot:true});
 assert.equal(c.owner(299),223);assert.deepEqual(c.risk(),{exposed:1,hidden:0});
 const other=addr(c,'flag');
 assert.ok(c.transfer(other,1));assert.equal(c.risk().hidden,1);
 assert.equal(p.trade('flag',2,true,{from:'secret:0'}),false);
 assert.ok(p.trade('flag',1,true,{from:'secret:0'}));
 assert.deepEqual(c.risk(),{exposed:0,hidden:0});assert.equal(c.count('flag'),0);
 assert.equal(p.trade('flag',1,true,{from:'main:0'}),false);
 assert.equal(p.trade('flag',1,false,{from:'secret:0'}),false);
 verify(f.life);
});
test('every ordinary good gets its own cell and a sale removes just the selected object',()=>{
 const f=fixture(),p=f.ports,c=f.c;
 const first=Cargo.used(c.bin('main'));
 assert.ok(p.trade('barley',1,false,{to:'pantry'}));assert.equal(Cargo.used(c.bin('main')),first);
 const to={to:'main:210'};
 assert.ok(p.trade('pepper',1,false,to));assert.deepEqual(c.location(to.to),{id:'pepper'});
 assert.equal(Cargo.used(c.bin('main')),first+4);
 const plan=c.forecast('pepper',1,to);assert.equal(plan,null);
 assert.equal(p.trade('pepper',1,false,to),false);assert.equal(c.count('pepper'),1);
 assert.ok(p.trade('pepper',1,false,{to:'main:212'}));
 const undo={from:'main:238'};assert.equal(p.tradeLimit('pepper',true,undo),1);
 assert.ok(p.trade('pepper',1,true,undo));assert.equal(c.count('pepper'),1);
 assert.equal(c.location('main:212'),null);assert.deepEqual(c.location(to.to),{id:'pepper'});verify(f.life);
});
test('area tags are descriptive and the standard supplies fit their own crates',()=>{
 const {life,c,ports:p}=fixture();
 for(const [area,tag] of [[1,'small'],[2,'small'],[3,'medium'],[6,'medium'],[7,'large']]){
  assert.equal(Goods.tagFor(1,area),tag);
  assert.equal(Goods.tagFor(area,1),tag);
 }
 assert.equal(Goods.list.filter(a=>a.capacity).length,7);assert.equal(Goods.capacities,undefined);
 for(const [id,goal] of Object.entries(p.refillTargets)){
  const key=Cargo.binFor(id);if(!key)continue;
  assert.equal(c.bin(key).reduce((n,a)=>n+(a?.id===id?Goods.units(a):0),0),goal,id);
 }
 for(const [id,n] of [['ring',65],['watch',17],['flag',2]]){
  assert.ok(c.exchange({[id]:n},'入仓'));
  const items=c.bin('main').filter(a=>a?.id===id);assert.equal(items.length,n);
  assert.ok(items.every(a=>!('n' in a)&&!('value' in a)));
 }
 assert.ok(c.exchange({water:25,timber:1},'收货'));
 assert.deepEqual(c.bin('cask').filter(Boolean).map(a=>a.value),[64,1]);
 assert.deepEqual(c.bin('lumber').filter(Boolean).map(a=>a.value),[16,16,16,16,16,1]);
 verify(life);
});
test('a chest resolves each covered square, including rotated items, merges and saved positions',()=>{
 const {life,c}=fixture(),s=life.state,original=units(c);
 assert.equal(c.move('cask:5','cask:13',5,true),false);
 assert.ok(c.move('cask:5','cask:13',undefined,true));
 assert.deepEqual(c.location('cask:14'),{id:'water',value:40,rot:true});
 assert.equal(c.owner(14,'cask'),13);assert.equal(c.owner(18,'cask'),-1);
 assert.ok(c.move('cask:14','cask:8'));assert.ok(c.rotate('cask:8'));
 assert.equal(c.owner(13,'cask'),8);assert.equal(c.owner(9,'cask'),-1);
 const before=json(s.hold);
 for(const [from,to,n,rotate] of [['cask:8','cask:29'],['cask:0','cask:7',2,true],['cask:8','cask:9',5,true],['cask:8','cask:30'],['cask:8','powder:8']]){
  assert.equal(c.preview(from,to,n,rotate),false);assert.equal(c.move(from,to,n,rotate),false,to);
  assert.deepEqual(s.hold,before);
 }
 assert.ok(c.move('cask:8','cask:13'));assert.ok(c.rotate('cask:13'));
 const next=Life.create();Checkpoint.hydrate(next.state,json(s));assert.ok(next.cargo.restore());
 assert.equal(next.cargo.owner(14,'cask'),13);assert.deepEqual(next.state.hold,s.hold);
 assert.ok(next.cargo.move('cask:14','cask:0'));assert.equal(next.cargo.location('cask:0').value,40);
 assert.equal(Cargo.used(next.cargo.bin('cask')),2);assert.deepEqual(units(next.cargo),original);verify(next);
});
const orderLine=(p,id,n,placement=null)=>({id,n,origin:p.market().id,unit:p.price(id),placement});
const tradeState=({life,c,ports:p})=>json([c.hold,life.state.stock,life.state.ledger,c.revision,p.state.gold,p.state.markets]);
test('mixed orders occupy their chosen rectangles and post once per good at checkout',()=>{
 const f=fixture(),{life,c,ports:p}=f,s=p.state;
 s.gold=10000;const before=tradeState(f),items=[
  orderLine(p,'pepper',1,{to:'main:205'}),orderLine(p,'pepper',1,{to:'main:207'}),
  orderLine(p,'flag',1,{to:'main:213',rot:true}),orderLine(p,'water',64,{to:'cask:13',rot:true}),
  orderLine(p,'water',16,{to:'cask:5'}),orderLine(p,'timber',16)
 ];
 const q=p.cartQuote(items);assert.ok(q.ready,q.error);assert.deepEqual(tradeState(f),before);
 assert.deepEqual(q.changes,{pepper:2,flag:1,water:80,timber:16});
 assert.equal(q.quantity,6);assert.equal(q.cost,items.reduce((n,l)=>n+l.n*l.unit,0));
 assert.equal(q.used,Cargo.used(c.bin('main'))+16);
 const room=Object.fromEntries(['water','timber','pepper','flag','ring'].map(k=>[k,c.room(k,q)]));
 assert.ok(p.buyCart(items));assert.deepEqual(c.hold.bins,q.bins);
 assert.deepEqual(c.location('main:205'),{id:'pepper'});assert.deepEqual(c.location('main:213'),{id:'flag',rot:true});
 assert.deepEqual(c.location('cask:13'),{id:'water',value:64,rot:true});assert.equal(c.location('cask:0').value,56);
 assert.equal(s.gold,before[4]-q.cost);assert.equal(c.revision,before[3]+1);
 assert.equal(life.state.ledger.length,before[2].length+4);
 for(const [k,n] of Object.entries(q.changes))assert.equal(s.markets.a[k],before[5].a[k]-n);
 for(const [k,n] of Object.entries(room))assert.equal(c.room(k),n,k);
 assert.equal(c.basis('flag'),p.price('flag'));verify(life);
});
test('the merchant counter accepts a whole selection or keeps every previous position intact',()=>{
 const {counter,counterSpot,counterBatch}=Trade,flags=Array.from({length:13},(_,i)=>({id:'flag',sourceRot:false,from:'main:'+i}));
 assert.deepEqual([counter.w,counter.h,counter.size],[25,4,100]);
 assert.deepEqual(counterSpot([],{id:'flag'},49),{at:46,rot:false});
 const pair=[0,2].map(i=>({id:'food',sourceRot:false,from:'pantry:'+i}));
 assert.deepEqual(counterBatch([],pair,4).map(r=>[r.at,r.rot]),[[4,false],[6,false]]);
 assert.deepEqual(counterBatch([],pair,4,1).map(r=>[r.at,r.rot]),[[4,true],[54,true]]);
 assert.deepEqual(counterBatch([],pair,4,2).map(r=>[r.at,r.rot]),[[4,false],[2,false]]);
 assert.deepEqual(counterBatch([],pair,54,3).map(r=>[r.at,r.rot]),[[54,true],[4,true]]);
 const staged=counterBatch([],flags.slice(0,1),0,1);
 assert.equal(staged[0].rot,true);assert.equal(staged[0].sourceRot,false);
 const extra=counterSpot(staged,{id:'flag',rot:true},0);
 assert.deepEqual(extra,{at:2,rot:true});
 assert.equal(counterSpot([...staged,{id:'flag',...extra}],{id:'flag',rot:true},2,0),null);
 const batch=counterBatch([],flags.slice(0,12),23);
 const cells=Array(counter.size).fill(null);
 for(const row of batch)cells[row.at]=row;
 assert.equal(batch.length,12);assert.equal(Grid.footprintMap(cells,counter).filter(Boolean).length,96);
 const before=json(batch);assert.equal(counterBatch(batch,flags.slice(12)),null);assert.deepEqual(batch,before);
 assert.equal(counterBatch([],flags),null);assert.equal(counterBatch([],[]),null);
});
test('selling multiple objects previews one bill and posts once, including imports and part-used supplies',()=>{
 const f=fixture(),{life,c,ports:p}=f,s=p.state;
 assert.ok(c.receive([{id:'pepper',n:1,placement:{to:'main:205'}},{id:'pepper',n:1,placement:{to:'main:210'}},
  {id:'food',n:7,placement:{to:'main:215',rot:true}}],'装货'));
 const before=tradeState(f),lines=['main:231','main:210','main:240','cask:5','main:51'].map(p.saleItem);
 assert.deepEqual(lines.map(l=>l.from),['main:205','main:210','main:215','cask:0','main:50']);
 const q=p.saleQuote(lines);assert.ok(q.ready,q.error);assert.deepEqual(tradeState(f),before);
 assert.equal(q.quantity,5);assert.deepEqual(q.changes,{pepper:-2,food:-7,water:-40,cargo:-1});
 assert.equal(q.income,2*p.price('pepper',true)+7*p.price('food',true)+40*p.price('water',true)+p.price('cargo',true));
 assert.ok(p.sellCart(lines));assert.deepEqual(c.hold.bins,q.bins);assert.equal(c.revision,before[3]+1);
 assert.equal(s.gold,before[4]+q.income);assert.equal(c.count('cargo'),19);assert.equal(c.count('food'),32);
 assert.equal(s.markets.a.cargo,undefined);assert.equal(s.markets.a.pepper,before[5].a.pepper+2);
 assert.equal(s.markets.a.food,before[5].a.food+7);assert.equal(s.markets.a.water,before[5].a.water+40);
 assert.equal(life.state.ledger.length,before[2].length+4);
 const sold=tradeState(f);assert.equal(p.sellCart(lines),false);assert.deepEqual(tradeState(f),sold);verify(life);
});
test('one bad source cancels a sale without removing a single item or changing the balance',()=>{
 const f=fixture(),{c,ports:p}=f;
 assert.ok(c.transfer('pantry:1',undefined,'galley'));
 const water=p.saleItem('cask:0'),cargo=p.saleItem('main:50');
 for(const invalid of ['main:0','main:399','galley:0','main:400',null])assert.equal(p.saleItem(invalid),null);
 const reject=lines=>{
  const before=tradeState(f);assert.equal(p.saleQuote(lines).ready,false);assert.equal(p.sellCart(lines),false);
  assert.deepEqual(tradeState(f),before);
 };
 reject([]);reject([water,p.saleItem('cask:5')]);reject([cargo,water,water]);
 for(const patch of [{n:39},{n:41},{n:NaN},{id:'rum'},{unit:77},{origin:'b'},{from:'main:0'},{from:'cask:1'},
   {from:'galley:0',id:'raw',unit:p.price('raw',true),n:12},{sourceRot:true},{from:'__proto__:0'}])reject([cargo,{...water,...patch}]);
 assert.ok(c.move('cask:0','cask:2'));reject([cargo,water]);assert.ok(c.move('cask:2','cask:0'));
 f.life.state.stock.water-=1;reject([cargo,water]);const fresh=p.saleItem('cask:0');
 assert.ok(p.saleQuote([cargo,fresh]).ready);f.sail(World.roadsteads[0],true);reject([cargo,fresh]);
});
test('a stale, overlapping, unaffordable or oversized line rejects the entire purchase including its ledger',()=>{
 const f=fixture(),{c,ports:p}=f,s=p.state;s.gold=100000;
 const first=orderLine(p,'flag',1,{to:'main:206'}),water=orderLine(p,'water',64,{to:'cask:12'});
 function reject(...lines){
  const before=tradeState(f);assert.equal(p.cartQuote(lines).ready,false,JSON.stringify(lines));
  assert.equal(p.buyCart(lines),false);assert.deepEqual(tradeState(f),before);
 }
 reject();reject(first,orderLine(p,'pepper',1,{to:'main:180'}));
 reject(first,orderLine(p,'flag',1,{to:'main:232'}));
 reject(first,{...water,unit:water.unit+1});reject(first,{...water,origin:'b'});
 reject(first,{...water,id:['water']});reject(first,{...water,n:0});reject(first,{...water,n:1.4});
 for(const placement of [false,{to:'secret:0'},{to:'galley:0'},{to:'pantry:2'},{to:'cask:29'},{to:'cask:30'},{to:'cask:14',rot:true},{from:'cask:0'},{to:'__proto__:1'}]){
  reject(first,{...water,placement});
 }
 reject(first,orderLine(p,'flag',1,{to:'secret:0'}));reject(first,orderLine(p,'raw',2,{to:'galley:0'}));
 reject(first,orderLine(p,'raw',24),orderLine(p,'raw',13));
 reject(first,orderLine(p,'flag',s.markets.a.flag));
 const valid=[first,water];assert.ok(p.cartQuote(valid).ready);
 s.gold=first.unit;reject(...valid);s.gold=100000;s.markets.a.water=7;reject(...valid);s.markets.a.water=80;
 assert.ok(c.move('cask:0','cask:12'));reject(...valid);assert.ok(c.move('cask:12','cask:0'));
 assert.ok(c.move(addr(c,'rum'),'main:206'));reject(...valid);
 fill(c);reject(orderLine(p,'food',64),orderLine(p,'flag',1));verify(f.life);
});
test('a supply is quoted at its full contents and the final remainder keeps its own price',()=>{
 const f=fixture(),{ports:p,c}=f,s=p.state;
 const full=p.offerItem('food'),tail=p.offerItem('food',64);
 assert.deepEqual([full.n,full.cost,tail.n,tail.cost],[64,256,16,64]);
 assert.equal(p.offerItem('food',80),null);
 const before=tradeState(f);
 for(const n of [1,12,16,32,63,65,80])assert.equal(p.trade('food',n),false);
 assert.equal(p.buyCart([{...full,n:32}]),false);
 assert.equal(p.buyCart([tail,tail]),false);
 assert.equal(p.buyCart([orderLine(p,'pepper',2)]),false);
 assert.equal(p.cartQuote([full,tail]).cost,320);assert.deepEqual(tradeState(f),before);
 assert.ok(p.buyCart([{...tail,placement:{to:'main:320'}}]));
 assert.deepEqual(c.location('main:320'),{id:'food',value:16});assert.equal(s.gold,before[4]-64);
 assert.equal(p.offerItem('food').n,64);assert.equal(p.offerItem('food',64),null);
 assert.ok(p.buyCart([p.offerItem('food')]));assert.equal(s.markets.a.food,0);
 assert.equal(c.count('food'),112);assert.equal(p.offerItem('food'),null);
 assert.equal(p.trade('food',4,true,{from:'main:320'}),false);
 assert.ok(p.trade('food',16,true,{from:'main:320'}));assert.equal(s.gold,before[4]-320+16*p.price('food',true));
 assert.equal(c.location('main:320'),null);assert.equal(s.markets.a.food,16);
 assert.equal(p.offerItem('food').cost,64);verify(f.life);
});
test('shelf fit never adds space from separate half-empty items or ignores a reserved rectangle',()=>{
 const {life,c,ports:p}=fixture();life.state.stock.water=0;
 assert.ok(c.receive(Array.from({length:14},(_,i)=>({id:'water',n:i<2?32:64})),'水箱'));
 fill(c);
 const one=p.offerItem('water');assert.equal(one.n,64);
 const reserved=c.packOrder([one]);assert.ok(reserved);
 assert.equal(c.fitsOffer('water',64),true);
 assert.equal(c.room('water',reserved),64);
 assert.equal(c.fitsOffer('water',64,reserved),false);
 assert.equal(c.fitsOffer('water',32,reserved),true);
 assert.equal(c.fitsOffer('water',33,reserved),false);
 assert.ok(c.receive([one],'最后一件'));
 assert.equal(c.room('water'),64);
 assert.equal(c.fitsOffer('water',64),false);
 assert.equal(c.packOrder([one]),false);
 assert.equal(c.fitsOffer('water',16),true);
 assert.ok(c.packOrder([{id:'water',n:16,placement:{to:'cask:0'}}]));
 assert.ok(c.move('cask:1','cask:0'));
 assert.equal(c.fitsOffer('water',64),true);assert.ok(c.packOrder([one]));
 verify(life);
});
test('all supply totals can pass the old ship caps, while per-object capacities cannot',()=>{
 const f=fixture(),{ports:p,c,life}=f;p.state.gold=100000;
 const stock={raw:48,food:128,water:192,rum:48,cargo:80,timber:160,ammo:320,bait:80};
 for(const [id,n] of Object.entries(stock)){
  life.state.stock[id]=n;assert.equal(c.count(id),n);
  if(id==='cargo'){assert.ok(life.change(id,1,'打捞'));continue;}
  const g=Goods.get(id);p.state.markets.a[id]=g.capacity*2+1;
  const one=p.offerItem(id),two=p.offerItem(id,g.capacity),rem=p.offerItem(id,g.capacity*2);
  assert.deepEqual([one.n,two.n,rem.n],[g.capacity,g.capacity,1]);
  const cash=p.state.gold;assert.ok(p.buyCart([one,two,rem]),p.state.message);
  assert.equal(cash-p.state.gold,(g.capacity*2+1)*p.price(id));assert.equal(c.count(id),n+2*g.capacity+1);
  assert.ok(Object.values(c.hold.bins).flat().filter(a=>a?.id===id).every(a=>a.value>=1&&a.value<=g.capacity));
 }
 assert.equal(c.count('cargo'),81);assert.equal(c.bin('main').filter(a=>a?.id==='cargo').length,81);
 assert.equal(p.refillQuote().cost,0);verify(life);
});
// Standard 40×20 board from the whole-item build. The inner grids are
// identical to today's. The outside crates and anchor positions are not.
function v3Hold(c){
 const hold=json(c.hold),main=hold.bins.main=Array(800).fill(null);
 hold.gridVersion=3;hold.bins.galley.fill(null); // Old ships were commissioned without galley provisions.
 for(const [i,box] of [[0,'pantry'],[7,'cask'],[12,'lumber'],[20,'powder'],[26,'secret'],[31,'galley']])main[i]={box};
 main[37]={id:'rum',value:12};
 for(const i of [38,78,117,119,157,172,174,176,178,186,188,190,192,194,196,198,200,202,204,206])
  main[i]={id:'cargo',...([119,206].includes(i)?{rot:true}:{})};
 main[212]={id:'canvas'};main[216]={id:'canvas'};main[220]={id:'dye'};
 return hold;
}
test('an 800-cell whole-item save narrows to 400 cells exactly once without blending supplies',()=>{
 const {c,life}=fixture(),hold=v3Hold(c),record=json(require('./fixtures/fte-departure.json'));
 hold.bins.main[411]={id:'food',value:40};
 hold.bins.main[797]={id:'food',value:8};hold.bins.main[799]={id:'ring'};
 hold.bins.secret[0]={id:'flag',rot:true};hold.bins.galley[1]={id:'raw',value:7,rot:true};
 hold.basis.flag=52;hold.jobs.workshop={id:'flag',left:71,cost:12};
 const stock={...life.state.stock,food:80,raw:19},before=json(hold);
 record.data.life={...json(life.state),stock,hold};
 let loaded;const raw=JSON.stringify(record);
 const cp=Checkpoint.create({storage:{getItem:key=>key===Checkpoint.KEY?raw:null},apply:d=>{loaded=d;}});
 assert.ok(cp.available,cp.error);assert.ok(cp.restore());assert.equal(loaded.life.hold.gridVersion,4);
 life.state.hold=hold;assert.ok(c.restore(),c.reason);verify(life);assert.deepEqual(hold,before);
 assert.deepEqual(c.hold,loaded.life.hold);assert.deepEqual(c.hold.jobs,hold.jobs);assert.equal(c.basis('flag'),52);
 assert.deepEqual(c.hold.bins.main.filter(a=>a?.id==='food').map(a=>a.value).sort((a,b)=>a-b),[8,40]);
 assert.equal(c.count('cargo'),20);assert.equal(c.count('canvas'),2);assert.equal(c.count('ring'),1);
 assert.equal(c.location('main:261').value,40);assert.equal(c.location('secret:0').rot,true);
 assert.equal(c.reserved('raw'),7);assert.deepEqual(c.risk(),{hidden:1,exposed:0});assert.deepEqual(life.state.stock,stock);
 const once=json(c.hold);assert.ok(c.restore());assert.deepEqual(c.hold,once);
 for(const change of [h=>h.bins.main[1]={id:'ring'},h=>h.bins.main[797].value=65,h=>h.bins.main[799].value=1,
   h=>h.bins.main[799]={id:'flag'},h=>h.bins.main.length=400,h=>h.bins.secret[0]={id:'food',value:4}]){
  const bad=json(before);change(bad);assert.equal(Cargo.valid(bad,stock),false);
 }
});
test('overfilled 800-cell cargo prevents overwriting the original save before backup',()=>{
 const {c,life}=fixture(),hold=v3Hold(c),record=json(require('./fixtures/fte-departure.json'));
 for(let i=400;i<800;i++)hold.bins.main[i]={id:'ring'};
 record.data.life={...json(life.state),hold};
 const raw=JSON.stringify(record),entries=new Map([[Checkpoint.KEY,raw]]);
 const storage={getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v)};
 const cp=Checkpoint.create({storage,capture:()=>({...record.data,life:life.state}),apply:()=>assert.fail()});
 assert.equal(cp.restore(),false);assert.match(cp.error,/空间不足/);assert.equal(entries.get(Checkpoint.KEY),raw);
 assert.ok(cp.save('a'),cp.error);assert.equal(entries.get(Checkpoint.LEGACY_HOLD_KEY),raw);
 assert.equal(JSON.parse(entries.get(Checkpoint.KEY)).data.life.hold.bins.main.length,400);
});
test('the v2 grid upgrades into independent objects once and retains anchored partial supplies',()=>{
 const f=fixture(),{c,life}=f,old=v3Hold(c);
 old.gridVersion=2;
 for(const [key,bin] of Object.entries(old.bins)){
  bin.forEach((a,i)=>{if(a?.id)bin[i]={id:a.id,n:Goods.units(a),...(a.rot?{rot:true}:{})};});
 }
 old.bins.main[530]={id:'ring',n:64};old.bins.main[493]={id:'pepper',n:7,rot:true};
 old.bins.cask[10]={id:'water',n:32,rot:true};old.bins.secret[0]={id:'ink',n:2};
 const balance={...life.state.stock,water:72},before=json(old);
 assert.ok(Cargo.valid(old,balance));const upgraded=Cargo.migrate(old);assert.deepEqual(old,before);
 assert.equal(upgraded.gridVersion,4);assert.deepEqual(Cargo.migrate(upgraded),upgraded);
 life.state.hold=old;assert.ok(c.restore());verify(life);assert.deepEqual(life.state.stock,balance);
 assert.deepEqual(c.location('main:335'),{id:'ring'});assert.deepEqual(c.location('main:313'),{id:'pepper',rot:true});
 assert.deepEqual(c.location('cask:10'),{id:'water',value:32,rot:true});
 assert.equal(c.location('cask:0').value,40);assert.equal(c.count('ring'),64);assert.equal(c.count('pepper'),7);
 assert.equal(c.risk().hidden,2);assert.equal(c.risk().exposed,0);assert.deepEqual(c.hold,upgraded);
 const record=json(require('./fixtures/fte-departure.json'));
 record.data.life=json(life.state);record.data.life.hold=before;let loaded;
 const cp=Checkpoint.create({storage:{getItem:key=>key===Checkpoint.KEY?JSON.stringify(record):null},apply:d=>{loaded=d;}});
 assert.ok(cp.available,cp.error);assert.ok(cp.restore(),cp.error);assert.equal(loaded.life.hold.gridVersion,4);
 assert.deepEqual(loaded.life.hold,upgraded);
});
const chef={role:'cook',name:'老黄',id:2};
function clearGalley(c){
 for(const [i,item] of c.bin('galley').entries())if(item)assert.ok(c.discard('galley:'+i));
}
test('only explicit ingredients in the 6×4 cooking chest can become meals, never from a backpack action',()=>{
 const {life,c,ports:p}=fixture(),s=life.state;
 clearGalley(c);
 assert.equal(c.cook,undefined);assert.equal(life.cook,undefined);
 assert.deepEqual(Cargo.span({box:'galley'}),{w:4,h:2});
 assert.equal(Grid.grid('galley').w,6);assert.equal(Grid.grid('galley').h,4);
 assert.equal(c.bin('galley').length,24);assert.equal(c.kitchen().ready,false);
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
 s.stock.raw=3;
 const cargoBefore=units(c),log=s.ledger.length;
 assert.ok(c.transfer(addr(c,'raw','pantry'),3,'galley'));
 for(let i=0;i<2;i++)assert.ok(c.transfer(addr(c,'grapes','pantry'),1,'galley'));
 assert.deepEqual(units(c),cargoBefore);assert.equal(s.ledger.length,log);
 assert.equal(c.kitchen().id,'raw');assert.equal(c.kitchen().batches,3);
 for(const who of [undefined,{role:'sailor'}, {...chef,ashore:true},{...chef,portAway:true},{...chef,profession:'medic'}]){
  assert.equal(c.finishMeal(who),false);
 }
 assert.deepEqual(units(c),cargoBefore);assert.equal(s.ledger.length,log);
 assert.ok(c.finishMeal(chef));
 assert.equal(c.kitchen().id,'grapes','skip an incomplete pair of fish');assert.ok(c.finishMeal(chef));
 assert.equal(c.count('grapes'),2);assert.equal(c.reserved('raw'),1);
 assert.equal(c.count('food'),36);assert.equal(c.count('water'),38);assert.equal(s.ledger.length,log+6);
 assert.ok(c.transfer(addr(c,'grapes','galley'),1,'pantry'));assert.equal(c.kitchen().ready,false);
 assert.equal(c.finishMeal(chef),false);assert.equal(c.count('raw'),1);
 assert.ok(c.exchange({raw:1},'捕捞'));assert.ok(c.move(addr(c,'raw','pantry'),'galley:4'));assert.ok(c.finishMeal(chef));
 assert.equal(c.reserved('raw'),0);assert.equal(c.available('raw'),0);
 assert.ok(c.move(addr(c,'orange'),'galley:1',1));assert.ok(c.compact('galley'));
 assert.equal(c.kitchen().id,'orange');verify(life);
});
test('the reserved portion survives sales, bait, brewing, catches and refills until explicitly reclaimed',()=>{
 const {life,c,ports:p}=fixture(),s=life.state;
 clearGalley(c);
 s.stock.raw=10;assert.ok(c.transfer(addr(c,'raw','pantry'),10,'galley'));
 assert.ok(c.exchange({raw:2},'捕捞'));assert.equal(c.available('raw'),2);
 assert.equal(p.tradeLimit('raw',true),2);assert.equal(p.tradeLimit('raw',true,{from:'galley:0'}),0);
 assert.equal(c.forecast('raw',-3),null);assert.equal(c.can({raw:-1},{from:'galley:0'}),false);
 const before=json(c.hold),gold=p.state.gold;
 assert.equal(p.trade('raw',3,true),false);assert.equal(p.trade('raw',1,true,{from:'galley:0'}),false);
 assert.deepEqual(c.hold,before);assert.equal(p.state.gold,gold);
 assert.ok(p.trade('raw',2,true));assert.equal(c.count('raw'),10);assert.equal(c.available('raw'),0);
 assert.ok(c.makeBait());assert.equal(c.count('raw'),10);assert.equal(s.stock.food,31);
 assert.ok(p.refill());assert.equal(c.available('raw'),2);
 const watch={};assert.ok(life.crewCast(watch));assert.ok(life.crewCatch(watch));assert.equal(c.available('raw'),3);
 for(let i=0;i<6;i++)assert.ok(c.transfer(addr(c,'barley','pantry'),1,'galley'));assert.equal(c.start('ale'),false);
 assert.equal(c.available('barley'),0);assert.equal(c.reserved('raw'),10);
 for(let i=0;i<3;i++)assert.ok(c.transfer(addr(c,'barley','galley'),1,'pantry'));assert.ok(c.start('ale'));
 assert.equal(c.reserved('barley'),3);assert.equal(c.reserved('raw'),10);verify(life);
});
test('no water in its cask, a full galley or lack of output space never spends the ingredients',()=>{
 const {life,c}=fixture(),s=life.state;
 clearGalley(c);
 s.stock.raw=2;assert.ok(c.transfer(addr(c,'raw','pantry'),2,'galley'));
 assert.ok(c.transfer('cask:0',40));
 assert.equal(s.stock.water,40);assert.equal(c.kitchen().error,'水箱缺淡水');
 assert.equal(c.finishMeal(chef),false);assert.equal(c.reserved('raw'),2);
 assert.ok(c.transfer(addr(c,'water'),40));assert.ok(c.kitchen().ready);
 assert.ok(c.exchange({food:c.room('food')},'收货'));const before=json(s);
 assert.equal(c.finishMeal(chef),false);assert.equal(c.kitchen().error,'熟食仓位不足');
 assert.deepEqual(s,before);
 assert.ok(c.exchange({food:-2048,barley:6},'卸下熟食并备料'));
 for(let i=0;i<11;i++){
  const key=c.bin('pantry').some(a=>a?.id==='barley')?'pantry':'main';
  assert.ok(c.transfer(addr(c,'barley',key),1,'galley'));
 }
 const full=json(s);assert.equal(c.transfer(addr(c,'grapes','pantry'),1,'galley'),false);
 assert.deepEqual(s,full);verify(life);
});
// The previous 40×20 release used slots in all six boxes, and shipped with
// 40 timber, 80 ammunition, 20 cargo and 2 canvas in a single stack.
function legacyHold(){
 const bins={main:Array(800).fill(null)};
 for(const [key,x,length] of [['pantry',0,10],['cask',7,4],['lumber',12,4],['powder',20,4],['secret',26,3],['galley',31,5]]){
  bins.main[x]={box:key};bins[key]=Array(length).fill(null);
 }
 for(const [i,id,n] of [[37,'rum',12],[172,'cargo',20],[177,'canvas',2],[186,'dye',1]])bins.main[i]={id,n};
 bins.main[177].rot=true;
 const slots={pantry:[['bait',10],['raw',12],['food',32],['seeds',3],['barley',6],['grapes',3]],
  cask:[['water',40]],lumber:[['timber',40],['timber',40]],powder:[['ammo',80],['ammo',80]]};
 for(const [key,list] of Object.entries(slots))list.forEach(([id,n],i)=>{bins[key][i]={id,n};});
 return {bins,basis:{cargo:20},jobs:{},autoFish:false};
}
test('legacy slot saves split over-limit stacks exactly once, preserving quantities, reserves and hidden lots',()=>{
 const {life,c}=fixture(),hold=legacyHold();
 hold.bins.secret[0]={id:'flag',n:1};hold.bins.pantry[1].n-=4;hold.bins.galley[0]={id:'raw',n:4};
 hold.bins.pantry[6]={id:'tomato',n:5};
 const before=json(hold),stock=json(life.state.stock);
 assert.ok(Cargo.valid(hold,stock));assert.deepEqual(hold,before);
 life.state.hold=hold;assert.ok(c.restore());assert.deepEqual(hold,before);verify(life);
 assert.equal(c.hold.gridVersion,4);assert.deepEqual(Cargo.migrate(c.hold),c.hold);
 assert.equal(c.basis('cargo'),20);assert.equal(c.hold.autoFish,false);
 assert.deepEqual(c.location('main:117'),{id:'canvas',rot:true});
 assert.equal(c.count('canvas'),2);assert.equal(c.count('tomato'),5);
 assert.equal(c.reserved('raw'),4);assert.deepEqual(c.risk(),{hidden:1,exposed:0});
 for(const [k,n] of Object.entries(stock))assert.equal(c.count(k),n);
 assert.deepEqual(c.bin('powder').filter(Boolean).map(a=>a.value),[64,64,32]);
 assert.deepEqual(c.bin('lumber').filter(Boolean).map(a=>a.value),[16,16,16,16,16]);
 const restored=json(c.hold);assert.ok(c.restore());assert.deepEqual(c.hold,restored);
});
test('old hidden cargo that cannot fit the new chest remains recoverable even after another departure',()=>{
 const old=json(require('./fixtures/fte-departure.json')),current=json(old);
 const life=Life.create();old.data.life=json(life.state);old.data.life.hold=legacyHold();
 old.data.life.hold.bins.secret[0]={id:'flag',n:3};
 assert.equal(Cargo.valid(old.data.life.hold,old.data.life.stock),false);
 const raw=JSON.stringify(old),entries=new Map([[Checkpoint.KEY,raw]]);
 const storage={getItem:key=>entries.get(key)??null,setItem:(k,v)=>entries.set(k,v)};
 const loader=()=>Checkpoint.create({storage,capture:()=>current.data,apply:()=>assert.fail('never expose private goods')});
 const checkpoint=loader();assert.match(checkpoint.error,/空间不足/);assert.equal(checkpoint.restore(),false);
 assert.equal(storage.getItem(Checkpoint.KEY),raw);assert.equal(entries.size,1);
 entries.set(Checkpoint.LEGACY_HOLD_KEY,'previous');assert.equal(checkpoint.save('a'),false);
 assert.equal(storage.getItem(Checkpoint.KEY),raw);assert.equal(storage.getItem(Checkpoint.LEGACY_HOLD_KEY),'previous');
 entries.delete(Checkpoint.LEGACY_HOLD_KEY);assert.ok(checkpoint.save('a'),checkpoint.error);
 assert.equal(storage.getItem(Checkpoint.LEGACY_HOLD_KEY),raw);assert.ok(loader().available);
});
test('an older five-crate save preserves every item even if the chef chest has to stay in the kitchen',()=>{
 for(const full of [false,true]){
  const {life,c}=fixture();
  const stock=json(life.state.stock),hold=legacyHold();
  const bin=hold.bins.main;bin[31]=null;delete hold.bins.galley;
  if(full){
   // 5 × 8 cells of crates, rum (2), 20 cargo (40), canvas (16) and dye (4).
   for(let n=0;n<298;n++)bin[400+n]={id:'ring',n:1};
  }
  const original=json(hold);
  assert.ok(Cargo.valid(hold,stock));assert.deepEqual(hold,original);
  life.state.hold=hold;assert.ok(c.restore(),c.reason);verify(life);
  assert.equal(c.count('ring'),full?298:0);assert.equal(c.count('canvas'),2);
  assert.equal(Cargo.used(c.bin('galley')),0);assert.equal(!!c.hold.galleyFixed,full);
  assert.ok(c.transfer(addr(c,'raw','pantry'),12,'galley'));const next=Life.create();
  Checkpoint.hydrate(next.state,json(life.state));next.cargo.restore();verify(next);
  assert.equal(next.cargo.reserved('raw'),12);
  if(full){
   assert.equal(Cargo.used(c.bin('main')),400);assert.ok(c.compact());assert.equal(c.hold.galleyFixed,true);
   const rings=c.count('ring');assert.ok(c.exchange({ring:-rings},'腾空主仓'));
   assert.ok(c.compact());assert.equal(c.hold.galleyFixed,undefined);
  }
  assert.ok(c.bin('main').some(a=>a?.box==='galley'));assert.equal(c.reserved('raw'),12);
  assert.ok(c.finishMeal(chef));verify(life);
 }
});

test('the restock signal is an actual last cooked batch, not an empty bin or a blocked stove',()=>{
 const {life,c}=fixture(),s=life.state,notices=[];
 c.onLastMeal=()=>notices.push([c.kitchen().batches,c.count('food')]);
 clearGalley(c);assert.equal(c.finishMeal(chef),false);assert.deepEqual(notices,[]);
 s.stock.raw=5;
 assert.ok(c.transfer(addr(c,'raw','pantry'),5,'galley'));
 assert.equal(c.kitchen().batches,2);
 const start=c.count('food');
 assert.ok(c.finishMeal(chef));assert.deepEqual(notices,[]);
 s.stock.water=0;assert.equal(c.finishMeal(chef),false);assert.deepEqual(notices,[]);
 s.stock.water=2;assert.equal(c.finishMeal({...chef,portAway:true}),false);assert.deepEqual(notices,[]);
 assert.ok(c.finishMeal(chef));assert.equal(c.reserved('raw'),1);
 assert.deepEqual(notices,[[0,start+4*Goods.get('raw').foodValue]]);
 assert.equal(c.finishMeal(chef),false);assert.equal(notices.length,1);
});
