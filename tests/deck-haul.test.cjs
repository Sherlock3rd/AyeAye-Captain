'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const Life=require('../src/deck-life.js'),A=require('../src/deck-adventure.js');
const Cargo=require('../src/deck-cargo.js'),G=require('../src/deck-goods.js'),Trade=require('../src/deck-trade.js');
const Checkpoint=require('../src/deck-checkpoint.js');
const chef={role:'cook'},addr=(c,id,k='main')=>k+':'+c.bin(k).findIndex(a=>a?.id===id);
const clone=v=>JSON.parse(JSON.stringify(v));
const piles=(c,id)=>Object.values(c.hold.bins).flat().filter(a=>a?.id===id);
function land(l){
 l.state.scale=0;assert.ok(l.cast(true));l.update(4);assert.ok(l.reel());
 for(let i=0;i<620&&!l.state.fish.done;i++){
  l.setReeling(l.state.fish.tension<.65);l.update(.05);
 }
 assert.equal(l.state.fish.phase,'landed');
}
function market(l=Life.create()){
 const state={gold:900},api=Trade.create({state,life:l,current:()=>Trade.byId.a,
  access:()=>true,log:()=>true,bad:()=>false,random:()=>0});
 return {l,c:l.cargo,api,state,stall:api.stall};
}
function fill(c){
 for(const bin of ['main','pantry']){
  const cells=c.bin(bin);
  for(let i=0;i<cells.length;i++)if(c.owner(i,bin)<0)cells[i]={id:'seeds'};
 }
 assert.ok(c.restore());
}
test('the captain lands all 30 specimens under journal rules and finds each actual slot once',()=>{
 assert.equal(A.species.length,30);
 assert.equal(G.list.filter(g=>g.source==='fishing').length,6);
 for(const [i,d] of A.species.entries()){
  const l=Life.create({random:()=>(i+.2)/30}),{state:s,cargo:c}=l;
  const fish=i<24,id=fish?'raw':d.id;
  land(l);assert.equal(s.fish.catch.id,d.id);assert.equal(s.catchEvents[0].fish,fish);
  assert.equal(s.collection[d.id].count,1);assert.equal(s.stock.bait,9);
  assert.equal(s.stock.raw,fish?14:12);assert.equal(c.count(d.id),fish?0:1);
  assert.equal(s.stock.cargo,20);assert.equal(s.stock.timber,80);
  if(!fish)assert.equal(G.get(id).name,d.name);
  assert.match(s.fish.receipt,fish?/鲜鱼 \+2 尾 → 食物箱/:/×1 → 主仓/);
  assert.ok(A.effects(d.reward).startsWith(G.get(id).name));
  const receipt=l.takeCatch();
  assert.equal(c.location(receipt.addr).id,id);assert.equal(l.takeCatch(),null);
  const before=c.revision;l.reel();l.update(100);assert.equal(c.revision,before);
  assert.equal(s.ledger[0].key,id);assert.equal(s.ledger[0].n,fish?2:1);
  assert.ok(Cargo.valid(c.hold,s.stock));
 }
});
test('crew can only add fresh fish regardless of captain RNG, with no bait or special finds',()=>{
 const l=Life.create({random:()=>.999});
 for(let i=0;i<90;i++){
  const job={};assert.ok(l.crewCast(job));assert.ok(l.crewCatch(job));assert.equal(l.crewCatch(job),false);
 }
 assert.equal(l.state.stock.raw,102);assert.equal(l.state.stock.bait,10);
 assert.equal(l.state.catchEvents.length,90);assert.ok(l.state.catchEvents.every(a=>a.source==='crew'&&a.fish));
 assert.ok(G.list.filter(g=>g.source).every(g=>!l.cargo.count(g.id)));
 assert.deepEqual(l.state.collection,{});assert.equal(l.takeCatch(),null);
});
test('a full hold does not report an item as received. One spare fish portion credits exactly one',()=>{
 const l=Life.create({random:()=>.999}),c=l.cargo;fill(c);land(l);
 assert.equal(l.takeCatch(),null);assert.equal(c.count('catch-30'),0);
 assert.match(l.state.fish.receipt,/未入舱/);assert.equal(l.state.ledger[0].key,'bait');
 assert.equal(l.state.collection['catch-30'].count,1);
 const h=Life.create({random:()=>0});h.state.stock.raw=63;fill(h.cargo);land(h);
 assert.equal(h.state.stock.raw,64);assert.match(h.state.fish.receipt,/鲜鱼 \+1 尾.*未装下/);
 assert.equal(h.state.ledger[0].n,1);
});
test('the silver fishing coffer pays cash once at the selected address, no key needed. It also has a real bid',()=>{
 const {l,c,state,stall,api}=market(Life.create({random:()=>.999}));
 land(l);land(l);
 const first=addr(c,'catch-30'),second=l.takeCatch().addr,unit=G.get('catch-30').coins;
 assert.notEqual(first,second);const money=state.gold,before=clone(l.state);
 assert.equal(c.openTreasure(second,{gold:Number.MAX_SAFE_INTEGER}),false);assert.deepEqual(clone(l.state),before);
 assert.deepEqual(c.openTreasure(second,state),{coins:unit});
 assert.equal(state.gold,money+unit);assert.equal(c.location(first).id,'catch-30');
 assert.equal(c.openTreasure(second,state),false);assert.equal(state.gold,money+unit);
 const key=stall.status().list.find(g=>g.needs.includes('lux')).key;stall.select(key);
 const row=api.saleItem(first),q=stall.quote(key,[row]);
 assert.ok(q.ready&&q.give>0);assert.ok(stall.deal(key,[row],'fair',q));
 assert.equal(c.count('catch-30'),0);assert.equal(state.gold,money+unit+q.net);
});
test('starter provisions make 10 cooked portions. No food is added on legacy hydration or restocking',()=>{
 const {c,l}=market();
 assert.deepEqual(c.bin('galley').filter(Boolean).map(o=>o.id),['potato','corn','saltfish']);
 assert.deepEqual([l.state.stock.food,l.state.stock.water,l.state.stock.raw],[32,40,12]);
 assert.equal(c.kitchen().total,10);assert.equal(c.kitchen().batches,3);
 for(const amount of [2,3,5]){
  const n=c.count('food');assert.equal(c.kitchen().output,amount);
  assert.ok(c.finishMeal(chef));assert.equal(c.count('food'),n+amount);
  assert.equal(l.state.ledger[0].n,amount);
 }
 assert.equal(c.count('water'),37);assert.equal(c.kitchen().ready,false);
 assert.ok(c.restore());assert.equal(c.kitchen().total,0);
 l.state.hold=Cargo.initial({...l.state.stock});assert.ok(c.restore());
 assert.deepEqual(c.bin('galley').filter(Boolean),[]);
});
test('every edible ingredient cooks its declared food value and a Kraken arm can be sold or cooked',()=>{
 const foods=G.list.filter(g=>g.foodValue);
 assert.equal(foods.length,23);
 for(const g of foods){
  const l=Life.create(),c=l.cargo;
  for(const [i,a] of c.bin('galley').entries())if(a)assert.ok(c.discard('galley:'+i));
  if(g.id!=='raw')assert.ok(c.exchange({[g.id]:1},'试吃'));
  const from=addr(c,g.id,c.bin('pantry').some(a=>a?.id===g.id)?'pantry':'main');
  assert.ok(c.move(from,'galley:0'),g.name);
  const meal=c.kitchen(),n=Cargo.perMeal(g.id);
  assert.equal(meal.id,g.id);assert.equal(meal.output,n*g.foodValue);
  assert.ok(c.finishMeal(chef));assert.equal(c.count('food'),32+meal.output);
  assert.equal(c.count('water'),39);assert.ok(Cargo.valid(c.hold,l.state.stock));
 }
 const l=Life.create(),c=l.cargo;assert.ok(c.exchange({krakenArm:1},'打捞'));
 assert.ok(c.move(addr(c,'krakenArm','pantry'),'galley:0'));assert.equal(c.kitchen().output,64);
 assert.ok(c.exchange({food:c.room('food')-63},'装满'));
 const original=clone(l.state);assert.equal(c.finishMeal(chef),false);
 assert.match(c.reason,/熟食仓位不足/);assert.deepEqual(clone(l.state),original);
 assert.ok(c.exchange({food:-1},'卸货'));assert.ok(c.finishMeal(chef));
 assert.equal(c.count('krakenArm'),0);assert.equal(c.room('food'),0);
});
test('both monster cuts have a premium bid, can be reserved and cannot be sold twice',()=>{
 for(const [id,points,base] of [['krakenArm',64,260],['sharkMeat',40,180]]){
  const {c,api,stall,state}=market();
  assert.equal(G.get(id).base,base);assert.equal(G.get(id).foodValue,points);
  const prices=new Set(Trade.places.flatMap(p=>[1,2,8].map(day=>Trade.price(p.id,id,day,true))));
  assert.ok(prices.size>1&&Math.min(...prices)>.8*base);
  assert.ok(c.exchange({[id]:1},'海怪战利品'));
  const at=addr(c,id,'pantry'),item=api.saleItem(at);
  const skip=stall.status().list.find(g=>!g.needs.includes('food'));stall.select(skip.key);
  const no=stall.quote(skip.key,[item]);assert.equal(no.ready,false);assert.equal(no.details[0].value,null);
  const guest=stall.status().list.find(g=>g.needs.includes('food')&&g.budget>=base);
  stall.select(guest.key);
  const bill=stall.quote(guest.key,[item]);assert.ok(bill.ready,bill.error);assert.ok(bill.give>.8*base);
  assert.ok(c.move(at,'galley:0'));assert.equal(c.kitchen().total,points+10);
  assert.equal(api.saleItem('galley:0'),null);assert.equal(stall.deal(guest.key,[item],'fair',bill),false);
  assert.equal(state.gold,900);assert.ok(c.move('galley:0',at));
  const returned=api.saleItem(at),q=stall.quote(guest.key,[returned]);
  assert.ok(stall.deal(guest.key,[returned],'fair',q));assert.equal(state.gold,900+q.give);
  assert.equal(c.count(id),0);assert.equal(c.kitchen().total,10);
  assert.equal(stall.deal(guest.key,[returned],'fair',q),false);
 }
});
test('one real key lot per ordinary queue, limited to guild and underworld. No forged, repeated or public purchase',()=>{
 const sellers=new Set();
 for(let visit=0;visit<6;visit++){
  const {l,c,api,state,stall}=market();l.state.day=1+visit*3;
  const list=stall.status().list,marked=list.filter(g=>g.sellsKey);
  assert.equal(marked.length,1);const g=marked[0];sellers.add(g.group);
  assert.ok(g.carries);assert.ok(stall.select(g.key));
  const key=stall.status().lots.find(l=>l.id==='chestKey');
  const stock=clone(state.markets);assert.equal(key.n,1);assert.equal(key.price,18);
  assert.equal(api.offerItem('chestKey'),null);assert.equal(api.buyCart([key]),false);
  assert.equal(stall.deal(g.key,[key,key]),false);assert.equal(stall.deal(g.key,[{...key,n:2}]),false);
  const next=list.find(t=>t.group!=='guild'&&t.group!=='underworld'&&t.carries);
  assert.ok(stall.select(next.key));assert.equal(stall.deal(next.key,[key]),false);
  assert.ok(stall.select(g.key));
  const q=stall.quote(g.key,[key]);assert.equal(state.gold,900);assert.ok(q.ready,q.error);
  assert.ok(stall.deal(g.key,[key],'fair',q));assert.equal(state.gold,882);
  assert.equal(c.count(key.id),1);assert.equal(c.basis(key.id),18);assert.deepEqual(clone(state.markets),stock);
  assert.equal(stall.deal(g.key,[key],'fair',q),false);assert.equal(c.count(key.id),1);
 }
 assert.deepEqual(sellers,new Set(['guild','underworld']));
});
test('every eligible guest can buy an intact chest at about 80% of the local goods value. Other guests leave it aboard',()=>{
 for(const g of G.list.filter(g=>g.prizes)){
  for(const place of Trade.places)for(const day of [1,3,8,39]){
   const sum=g.prizes.reduce((v,id)=>v+Trade.price(place.id,id,day,true),0);
   assert.equal(Trade.price(place.id,g.id,day,true),Math.round(sum*.8));
  }
  const {c,api,state,stall}=market();assert.ok(c.exchange({[g.id]:1},'打捞'));
  const item=api.saleItem(addr(c,g.id));
  const skip=stall.status().list.find(v=>!v.needs.includes('lux'));
  stall.select(skip.key);const rejected=stall.quote(skip.key,[item]);
  assert.equal(rejected.ready,false);assert.equal(rejected.give,0);assert.equal(rejected.details[0].value,null);
  assert.equal(stall.deal(skip.key,[item]),false);assert.equal(c.count(g.id),1);
  const guest=stall.status().list.find(v=>v.needs.includes('lux'));stall.select(guest.key);
  const bill=stall.quote(guest.key,[item]);assert.ok(bill.ready,bill.error);
  assert.ok(stall.deal(guest.key,[item],'fair',bill));assert.equal(c.count(g.id),0);
  assert.equal(state.gold,900+bill.give);
  for(const p of g.prizes)assert.equal(c.count(p),0);
 }
});
test('unsealing consumes exactly the selected chest and one key, puts all treasures on the grid and retains cost basis',()=>{
 for(const g of G.list.filter(g=>g.prizes)){
  const {l,c,state}=market();
  assert.ok(c.receive([210,220].map(i=>({id:g.id,n:1,placement:{to:'main:'+i}})),'打捞'));
  const before=clone(c.hold);assert.equal(c.openTreasure('main:220',state),false);
  assert.match(c.reason,/钥匙/);assert.deepEqual(c.hold,before);
  assert.ok(c.exchange({chestKey:2},'购入',{chestKey:18}));
  const rev=c.revision,q=c.openTreasure('main:246',state); // inside second footprint
  assert.ok(q,c.reason);assert.equal(c.revision,rev+1);assert.equal(c.count('chestKey'),1);
  assert.equal(c.count(g.id),1);assert.equal(c.location('main:210').id,g.id);assert.equal(state.gold,900);
  assert.deepEqual(q.items,g.prizes);let value=0;
  for(const [i,id] of q.items.entries()){
   assert.equal(c.location(q.placements[i].to).id,id);assert.equal(piles(c,id).length,1);value+=c.basis(id);
  }
  assert.ok(Math.abs(value-18)<1e-8);assert.equal(c.openTreasure('main:220',state),false);
  assert.ok(Cargo.valid(c.hold,l.state.stock));
 }
});
test('fragmented cargo preserves locked loot and key on failure, then opening succeeds after unloading',()=>{
 const {l,c,state}=market();
 assert.ok(c.exchange({chestKey:1,pilotChest:1},'打捞'));fill(c);
 const before=clone(l.state),spot=addr(c,'pilotChest');
 assert.equal(c.openTreasure(spot,state),false);assert.match(c.reason,/仓格/);
 assert.deepEqual(clone(l.state),before);assert.equal(state.gold,900);
 assert.ok(c.exchange({seeds:-100},'卸货'));assert.ok(c.openTreasure(spot,state));
 assert.equal(c.count('chestKey')+c.count('pilotChest'),0);
 assert.equal(c.count('giltSextant'),1);assert.equal(c.count('pearl'),1);
});
test('departure checkpoint carries original names, values, unspent keys and unopened locked goods without duplicating starter food',()=>{
 const {l,c,state}=market(Life.create({random:()=>.999}));land(l);
 assert.ok(c.exchange({chestKey:1,coralChest:1,krakenArm:1,sharkMeat:1,'catch-26':1},'出海所得'));
 assert.ok(c.finishMeal(chef));assert.equal(c.kitchen().total,8);
 const save=clone(require('./fixtures/fte-departure.json'));save.data.life=clone(l.state);save.data.life.fish=null;
 save.data.ports.gold=state.gold;
 const raw=JSON.stringify(save);let applied;
 const cp=Checkpoint.create({storage:{getItem:k=>k===Checkpoint.KEY?raw:null},apply:data=>{applied=data;}});
 assert.ok(cp.available,cp.error);assert.ok(cp.restore(),cp.error);
 const restored=Life.create();restored.state.hold=applied.life.hold;assert.ok(restored.cargo.restore());
 assert.deepEqual(clone(restored.cargo.hold),clone(c.hold));
 assert.equal(restored.cargo.kitchen().total,8);
 assert.ok(restored.cargo.openTreasure(addr(restored.cargo,'coralChest'),applied.ports));
 assert.ok(restored.cargo.openTreasure(addr(restored.cargo,'catch-30'),applied.ports));
 assert.equal(applied.ports.gold,state.gold+100);assert.equal(restored.cargo.count('chestKey'),0);
});
