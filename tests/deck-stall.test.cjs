'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Stall=require('../src/deck-stall.js'),Trade=require('../src/deck-trade.js');
const Life=require('../src/deck-life.js'),G=require('../src/deck-goods.js');
const Checkpoint=require('../src/deck-checkpoint.js');
const cp=obj=>JSON.parse(JSON.stringify(obj));
function fixture(){
 const state={gold:950},life=Life.create({random:()=>0}),log=[],cargo=life.cargo;
 let port=Trade.byId.a,safe=true;
 const api=Trade.create({state,life,current:()=>port,access:()=>safe,
  log:s=>{log.push(s);return true;},bad:s=>{log.push(s);return false;},random:()=>0});
 const {stall}=api;
 const visit=(group,carries=true)=>{
  const g=stall.status().list.find(g=>g.group===group&&g.carries===carries);
  assert.ok(g,group);assert.ok(stall.select(g.key));return stall.status();
 };
 const snapshot=()=>cp([state,life.state.hold,life.state.ledger]);
 return {state,life,cargo,api,stall,visit,snapshot,log,port:id=>{port=Trade.byId[id];},safe:v=>{safe=v;}};
}
test('each harbour has a finite, deterministic queue for three game days',()=>{
 const {life,state,stall,visit,port}=fixture();
 const a=stall.status();
 assert.deepEqual([a.count,a.onlyBuyers,a.carriers,a.left,a.remaining,a.nextDay],[10,5,5,230400,'2 天 16 小时',4]);
 assert.deepEqual(stall.reputation().map(r=>r.name),['水手','商会','贵族','黑市','流浪者']);
 assert.deepEqual(stall.status(),a);
 const g=visit('wanderer');
 assert.equal(g.count,10);
 assert.equal(new Set(g.lots.map(o=>o.lot)).size,g.lots.length);
 assert.equal(stall.decline(a.active.key),false);
 assert.ok(stall.decline(g.active.key));
 assert.equal(stall.select(g.active.key),false);
 assert.equal(stall.status().carriers,4);
 port('b');assert.equal(stall.status().count,10);
 port('a');assert.equal(stall.status().count,9);
 const previous=cp(state.stall);assert.ok(Stall.valid(previous));
 const restored=fixture();Checkpoint.hydrate(restored.state,cp(state));assert.deepEqual(restored.stall.status(),stall.status());
 for(const g of stall.status().list)assert.ok(stall.decline(g.key));
 assert.equal(stall.status().active,null);assert.ok(Stall.valid(state.stall));
 Object.assign(life.state,{day:3,seconds:86399});assert.equal(stall.status().count,0);
 assert.equal(stall.now().remaining,'1 分钟');
 Object.assign(life.state,{day:4,seconds:0});assert.equal(stall.now().remaining,'3 天');
 assert.equal(stall.status().count,10);assert.equal(stall.status().nextDay,7);
 assert.equal(stall.select(a.active.key),false);
 assert.deepEqual(stall.status().list.filter(g=>g.group==='wanderer').map(g=>g.carries).sort(),[false,true]);
 assert.ok(stall.status().list.every(g=>!a.list.some(before=>before.key===g.key)));
});
test('all 37 markets remain connected to their catalogues, both special and ordinary goods have customers',()=>{
 assert.equal(Trade.places.length,37);
 const {state,stall,api,port}=fixture(),accepted=new Set(),available=new Set();
 for(const p of Trade.places){
  port(p.id);const {list}=stall.status(),inventory=new Set();
  for(const guest of list){
   for(const k of guest.needs)accepted.add(k);
   if(!guest.carries)continue;
   assert.ok(stall.select(guest.key));
   const {lots}=stall.status(),used={};
   assert.ok(lots.length>=2&&lots.length<=10);assert.equal(lots.length,guest.pieces);
   for(const row of lots){
    const {id,n,unit}=row;
    if(id==='chestKey'){assert.ok(guest.sellsKey);assert.equal(n,1);assert.equal(unit,G.get(id).base);continue;}
    assert.equal(unit,api.price(id));
    assert.equal(n,api.offerItem(id,used[id]||0).n);
    used[id]=(used[id]||0)+n;
    inventory.add(id);available.add(id);
   }
   assert.ok(stall.quote(guest.key,lots).packed);
  }
  assert.deepEqual(inventory,new Set(Trade.catalogue(p.id)),p.id);
  assert.equal(list.length,10);assert.ok(Stall.valid(state.stall),p.id);
 }
 assert.equal(available.size,G.list.filter(g=>!g.source).length);
 for(const item of G.list)assert.ok(accepted.has(item.group));
});
test('a customer pays only for matching goods, with a single faction award',()=>{
 const {api,cargo,state,stall,visit,snapshot,log}=fixture();
 cargo.receive([{id:'pepper',n:1,placement:{to:'main:220'}},{id:'flag',n:1,placement:{to:'main:225'}}],'样品');
 const {active:g}=visit('sailor'),rum=api.saleItem('main:24'),spice=api.saleItem('main:220');
 const lines=[rum,spice],old=snapshot();
 const flag=api.saleItem('main:225');
 assert.equal(stall.deal(g.key,[flag]),false);
 assert.match(log.at(-1),/不收/);
 assert.equal(stall.deal(g.key,[rum,rum]),false);
 assert.equal(stall.deal(g.key,[{...rum,n:1}]),false);
 const fair=stall.quote(g.key,lines),gift=stall.quote(g.key,lines,'favor'),hard=stall.quote(g.key,lines,'press');
 assert.ok(hard.net>fair.net&&gift.net<fair.net);
 assert.deepEqual([fair.gain,gift.gain,hard.gain],[4,8,-4]);
 assert.equal(gift.after.level,2);assert.deepEqual(snapshot(),old);
 assert.equal(stall.deal(g.key,lines,'press',gift),false);assert.deepEqual(snapshot(),old);
 assert.ok(stall.deal(g.key,lines,'favor',gift),log.at(-1));
 assert.equal(state.gold,950+gift.net);assert.equal(cargo.count('rum'),0);assert.equal(cargo.count('pepper'),0);
 assert.equal(cargo.count('flag'),1);assert.equal(stall.status().count,9);
 assert.deepEqual(stall.reputation().map(r=>r.points),[8,0,0,0,0]);assert.match(log.at(-1),/升至/);
 const after=snapshot();
 assert.equal(stall.deal(g.key,lines,'favor'),false);assert.deepEqual(snapshot(),after);
});
test('buyer limits block checkout without consuming the goods or customer',()=>{
 const {api,stall,cargo,visit,snapshot}=fixture();
 const {active:g}=visit('wanderer',false);
 const rows=[];
 for(let i=0;i<4;i++){
  const to='main:'+(230+i*3);cargo.receive([{id:'food',n:64,placement:{to}}],'样品');
  rows.push(api.saleItem(to));
 }
 const start=snapshot(),q=stall.quote(g.key,rows,'press');
 assert.equal(q.packed,true);assert.equal(q.ready,false);assert.match(q.error,/顾客还差/);
 assert.equal(stall.deal(g.key,rows,'press'),false);assert.deepEqual(snapshot(),start);
 const small=api.saleItem('main:50');
 assert.ok(small&&small.cost<=100);
 assert.equal(stall.quote(g.key,[small]).gain,6);
});
test('a seller brings actual full and tail pieces. Price, placement, and paid basis all match',()=>{
 const {stall,visit,state,cargo,snapshot}=fixture();
 const {active:g,lots}=visit('sailor');
 const food=lots.filter(l=>l.id==='food');assert.deepEqual(food.map(l=>l.n),[64,16]);
 const before=snapshot(),base=cargo.basis('food')*cargo.count('food');
 const lines=food.map((row,i)=>({...row,placement:{to:'main:'+(220+i*10),rot:!!i}}));
 for(const bad of [[{...food[0],lot:'x'}],[{...food[0],n:1}],[food[1],food[1]],[{...food[0],unit:0}],[{...food[0],origin:'b'}]])
  assert.equal(stall.deal(g.key,bad),false);
 assert.equal(stall.quote(g.key,[lines[1]]).take,64);
 assert.equal(stall.quote(g.key,[lines[1],lines[0]]).take,320);
 const fair=stall.quote(g.key,lines),gift=stall.quote(g.key,lines,'favor'),press=stall.quote(g.key,lines,'press');
 assert.equal(fair.take,320);assert.ok(gift.paid>320&&press.paid<320);
 assert.deepEqual(snapshot(),before);
 state.gold=press.paid;assert.equal(stall.quote(g.key,lines).ready,false);
 assert.ok(stall.deal(g.key,lines,'press',press));
 assert.equal(state.gold,0);assert.equal(cargo.location('main:230').value,16);assert.equal(cargo.location('main:230').rot,true);
 assert.equal(cargo.location('main:220').value,64);assert.equal(state.markets.a.food,0);
 assert.ok(Math.abs(cargo.basis('food')*cargo.count('food')-base-press.paid)<.0001);
 assert.equal(stall.status().count,9);
});
test('live stock, access, positions and identities are re-checked; unsupported bills never change the wallet',()=>{
 const {visit,api,stall,safe,state,snapshot,port,cargo}=fixture();
 const {active:g,lots}=visit('guild'),row=lots[0];
 for(const term of [null,'free','toString',''])assert.equal(stall.deal(g.key,lots,term),false);
 assert.equal(stall.deal(g.key,[{...row,placement:{to:'main:0'}}]),false);
 const initial=snapshot();
 safe(false);assert.equal(stall.deal(g.key,[row]),false);assert.deepEqual(snapshot(),initial);safe(true);
 state.markets.a[row.id]=0;const changed=snapshot();assert.equal(stall.deal(g.key,[row]),false);assert.deepEqual(snapshot(),changed);
 port('b');assert.equal(stall.deal(g.key,[row]),false);port('a');
 const buyer=visit('sailor').active,sale=api.saleItem('main:24');
 assert.ok(cargo.move(sale.from,'main:300'));const moved=snapshot();
 assert.equal(stall.deal(buyer.key,[sale]),false);assert.deepEqual(snapshot(),moved);
});
test('all 25 perks are cumulative. Extra visits start on the next wave, regardless of port',()=>{
 const {state,life,stall,visit,port}=fixture();
 const start=stall.status();
 for(const g of Stall.groups){
  assert.equal(g.ranks.length,5);
  let earlier=null;
  for(const [i,n] of Stall.thresholds.entries()){
   const r=Stall.standing(g.id,n);assert.equal(r.level,i+1);assert.equal(r.ranks.filter(l=>l.active).length,i+1);
   assert.notDeepEqual(r.perks,earlier);earlier=r.perks;
   assert.ok(r.ranks[i].text&&!r.ranks[i].text.includes('undefined'));
  }
  state.stall.points[g.id]=80;
 }
 assert.equal(stall.status().count,start.count);
 const {active:sailor}=visit('sailor');assert.ok(sailor.budget>sailor.baseBudget);
 const {active:g,lots}=visit('guild'),q=stall.quote(g.key,lots);
 assert.equal(-q.fair,lots.reduce((n,l)=>n+Math.round(l.cost*.93),0));assert.equal(q.gain,0);
 const black=visit('underworld');
 assert.equal(stall.quote(black.active.key,black.lots,'press').percent,16);
 port('b');assert.equal(stall.status().count,10);
 life.state.day=4;assert.equal(stall.status().count,15);
 assert.equal(stall.status().onlyBuyers,8);assert.equal(stall.status().carriers,7);
 port('a');assert.equal(stall.status().count,15);
 assert.ok(Stall.valid(state.stall));
});
test('existing checkpoints migrate and malformed queues cannot become live trades',()=>{
 const {stall,state}=fixture();
 assert.ok(Stall.valid(undefined));assert.equal(Stall.valid(null),false);
 stall.status();const book=cp(state.stall);assert.ok(Stall.valid(book));
 for(const edit of [s=>s.points.sailor=-25,s=>s.points.guild=81,s=>s.points.sailor=1.5,
  s=>s.queues.a.open.push(2),s=>s.queues.a.open=[99],s=>s.queues.fake={open:[]},
  s=>s.extra=['guild','guild'],s=>s.extra=[null],s=>s.turnout={guild:3},s=>s.turnout={unknown:1},
  s=>delete s.points.wanderer,s=>s.cycle=-1]){
  const bad=cp(book);edit(bad);assert.equal(Stall.valid(bad),false);
 }
 Checkpoint.hydrate(state,{gold:75});assert.equal(stall.status().count,10);assert.equal(stall.reputation()[4].points,0);
});

function barter(){
 const ctx=fixture(),{state,api,stall,cargo}=ctx;
 state.markets.a.water=40;
 assert.ok(cargo.receive([{id:'food',n:50,placement:{to:'main:218'}},{id:'flag',n:1,placement:{to:'main:211'}}],'样品'));
 const {active:g,lots}=stall.status();
 return {...ctx,g,key:g.key,food:api.saleItem('main:218'),water:lots.find(l=>l.id==='water'),flag:api.saleItem('main:211')};
}
test('the player gives 100, takes 80 and concedes 10% of 180. A refused flag is never sold',()=>{
 const {stall,state,cargo,g,key,food,water,flag,snapshot,log}=barter();
 assert.equal(g.name,'阿洛');assert.equal(Stall.bid(g,flag),null);
 const rows=[food,flag,water],start=snapshot(),revision=cargo.revision;
 const invalid=stall.quote(key,[flag],'press');
 assert.equal(invalid.table,true);assert.equal(invalid.ready,false);assert.equal(invalid.volume,0);
 assert.equal(invalid.gain,0);assert.equal(invalid.details[0].value,null);
 assert.equal(stall.deal(key,[flag],'press'),false);assert.deepEqual(snapshot(),start);
 const q=stall.quote(key,rows,'favor');
 assert.deepEqual([q.give,q.take,q.volume,q.fair,q.delta,q.net,q.gain],[100,80,180,20,-18,2,8]);
 assert.deepEqual(q.details.map(d=>d.value),[100,null,80]);assert.deepEqual(q.changes,{food:-50,water:40});
 assert.deepEqual([q.quantity,q.skipped,q.paid,q.received],[2,1,88,90]);
 assert.deepEqual(q.options.map(o=>[o.net,o.gain]),[[2,8],[20,4],[38,-4]]);
 assert.equal(stall.quote(key,[water,food],'favor').net,2);
 assert.equal(stall.deal(key,[food,water],'favor',q),false);assert.deepEqual(snapshot(),start);
 assert.ok(stall.deal(key,rows,'favor',q));
 assert.equal(cargo.revision,revision+1);assert.equal(cargo.location('main:211').id,'flag');
 assert.equal(cargo.location('main:218'),null);assert.equal(state.gold,952);assert.equal(state.stall.points.sailor,8);
 assert.equal(state.markets.a.water,0);assert.equal(state.markets.a.food,start[0].markets.a.food+50);
 assert.match(log.at(-1),/1 件不收/);
 assert.equal(stall.status().count,9);
 const after=snapshot();assert.equal(stall.deal(key,rows,'favor',q),false);assert.deepEqual(snapshot(),after);
});
test('even barter is permitted. Only the net balance needs financing in either direction',()=>{
 const {stall,state,cargo,api,key,water,food}=barter();
 assert.ok(cargo.receive([{id:'food',n:40,placement:{to:'main:200'}}],'样品'));
 const sale=api.saleItem('main:200');
 state.gold=0;
 assert.equal(stall.quote(key,[food,water]).ready,true);
 const q=stall.quote(key,[sale,water]);
 assert.deepEqual([q.net,q.ready,q.gain],[0,true,4]);
 assert.deepEqual(q.options.map(o=>o.net),[-16,0,16]);
 assert.equal(stall.quote(key,[sale,water],'favor').ready,false);
 assert.ok(stall.deal(key,[sale,water],'fair',q));
 assert.equal(state.gold,0);
 const demo=barter(),rows=[demo.food];
 for(const at of [251,255]){
  assert.ok(demo.cargo.receive([{id:'food',n:48,placement:{to:'main:'+at}}],'样品'));
  rows.push(demo.api.saleItem('main:'+at));
 }
 assert.equal(demo.stall.quote(demo.key,rows).ready,false);
 const net=demo.stall.quote(demo.key,[...rows,demo.water]);
 assert.ok(net.give>demo.g.budget&&net.net<demo.g.budget&&net.ready);
});
test('a mixed order can free its own berth and price the retained units of the same good',()=>{
 const {stall,state,life,cargo,key,food,flag,snapshot}=barter();
 const lot=stall.status().lots.find(l=>l.id==='food'&&l.n===64);
 const bad={...lot,placement:{to:flag.from}};
 const start=snapshot();
 assert.equal(stall.deal(key,[flag,food,bad]),false);
 assert.deepEqual(snapshot(),start);
 const rows=[{...lot,placement:{to:food.from}},food,flag];
 const q=stall.quote(key,rows,'press'),before=cargo.count('food'),base=(before-food.n)*cargo.basis('food');
 assert.deepEqual([q.ready,q.changes.food,q.gain],[true,14,-4]);
 assert.ok(stall.deal(key,rows,'press',q));assert.equal(state.stall.points.sailor,-4);
 assert.equal(cargo.location(food.from).value,64);assert.equal(cargo.count('food'),before+14);
 assert.ok(Math.abs(cargo.basis('food')*(before+14)-base-q.paid)<1e-6);
 assert.deepEqual(life.state.ledger.slice(0,2).map(l=>l.n),[64,-50]);
});
test('a fixed customer can come with merchandise or empty-handed, retaining personal interests',()=>{
 const {stall,life,port}=fixture(),history=new Map(),counts=new Set();
 for(const p of Trade.places){
  port(p.id);
  for(let cycle=0;cycle<6;cycle++){
   life.state.day=1+3*cycle;
   const s=stall.status();
   for(const g of s.list){
    const prev=history.get(g.name)||{needs:g.needs,visits:new Set()};
    assert.deepEqual(g.needs,prev.needs);prev.visits.add(g.carries);history.set(g.name,prev);
    if(g.carries){assert.ok(g.pieces>=2&&g.pieces<=10);counts.add(g.pieces);}
    else assert.equal(g.pieces,0);
   }
  }
 }
 assert.equal(history.size,10);for(const v of history.values())assert.equal(v.visits.size,2);
 assert.deepEqual(counts,new Set([2,3,4,5,6,7,8,9,10]));
});
test('individual preference and local prices affect bids. A visitor without merchandise still buys',()=>{
 const {stall,cargo,api,visit,life}=fixture();
 cargo.receive([{id:'pepper',n:1,placement:{to:'main:211'}}],'样品');
 const rum=api.saleItem('main:24'),spice=api.saleItem('main:211');
 const a=stall.status().active,b=visit('sailor',false);
 assert.equal(b.lots.length,0);assert.equal(b.active.name,'贝丝');
 assert.ok(Stall.bid(a,rum).value>rum.cost);assert.equal(Stall.bid(b.active,rum),null);
 assert.ok(Stall.bid(b.active,spice).percent>Stall.bid(a,spice).percent);
 const prev=stall.quote(b.active.key,[spice]).give;
 life.state.day=2;
 assert.notEqual(stall.quote(b.active.key,[api.saleItem(spice.from)]).give,prev);
 assert.equal(stall.deal(b.active.key,[spice]),false);
 assert.ok(stall.deal(b.active.key,[api.saleItem(spice.from)]));
});
test('a press can downgrade a faction. At the floor a costlier visitor comes once in three waves and can recover',()=>{
 const {stall,state,cargo,key,g,food,life,api}=barter();
 state.stall.points.sailor=8;
 const down=stall.quote(key,[food],'press');assert.equal(down.after.level,1);
 state.stall.points.sailor=0;
 assert.equal(stall.deal(key,[food],'press',down),false);assert.ok(stall.deal(key,[food],'press'));
 assert.equal(state.stall.points.sailor,-4);assert.ok(Stall.valid(state.stall));
 for(const penalty of Stall.penalties){
  const rep=Stall.standing('sailor',penalty.at);
  assert.equal(rep.penalty,penalty);assert.ok(rep.perks.discount<0&&rep.perks.premium<0);
  assert.ok(Stall.bid({...g,rep},food).value<Stall.bid(g,food).value);
 }
 state.stall.points.sailor=-16;life.state.day=4;
 assert.equal(stall.status().list.filter(v=>v.group==='sailor').length,1);
 state.stall.points.sailor=Stall.bottom;
 let visits=0;
 for(let wave=2;wave<=7;wave++){
  life.state.day=wave*3+1;
  const subset=stall.status().list.filter(v=>v.group==='sailor');
  assert.ok(subset.length<=1);visits+=subset.length;
  if(!subset.length||visits!==2)continue;
  assert.ok(stall.select(subset[0].key));const {active:rare,lots}=stall.status();
  assert.ok(lots.length>=2&&lots.every(r=>r.price>r.cost));assert.ok(rare.budget<rare.baseBudget);
  assert.equal(stall.quote(rare.key,[lots[0]],'press').ready,false);
  assert.ok(stall.deal(rare.key,[lots[0]],'favor'));
  assert.equal(state.stall.points.sailor,-16);
  break;
 }
 assert.equal(visits,2);assert.ok(Stall.valid(state.stall));
 life.state.day+=3;
 assert.equal(stall.status().list.filter(v=>v.group==='sailor').length,1);
});
test('a carried lot cannot be forged or exceed local inventory, even with customer-supplied funds',()=>{
 const {stall,state,food,key,water,snapshot}=barter();
 const start=snapshot();
 for(const bad of [[water,water],[{...water,n:1}],[{...water,origin:'other'}],[{...food,unit:0}],[{...food,id:'raw'}]]){
  assert.equal(stall.deal(key,bad),false);assert.deepEqual(snapshot(),start);
 }
 const seen=stall.quote(key,[water,food]);
 state.markets.a.water--;assert.equal(stall.deal(key,[water,food],'fair',seen),false);
 for(const id in state.markets.a)state.markets.a[id]=0;
 state.markets.a.food=1;
 assert.equal(stall.status().carriers,0);assert.equal(stall.status().lots.length,0);
 assert.equal(stall.quote(key,[food]).ready,true);
});

test('a hand-picked slot on the second item takes priority over automatic cargo placement',()=>{
 const {stall,visit,cargo}=fixture(),{active:g,lots}=visit('underworld');
 const flag=lots.find(l=>l.id==='flag'),pepper=lots.find(l=>l.id==='pepper');
 const first=stall.quote(g.key,[flag]),to=first.placements[0].to;
 const order=[flag,{...pepper,placement:{to}}],q=stall.quote(g.key,order);
 assert.ok(q.ready,q.error);
 assert.deepEqual(q.details.map(d=>d.value),[flag.price,pepper.price]);
 assert.ok(stall.deal(g.key,order,'fair',q));assert.equal(cargo.location(to).id,'pepper');
 assert.equal(cargo.count('flag'),1);
});
test('ten distinct lots from one guest can share a table and settle in a single revision',()=>{
 const {state,stall,visit,cargo}=fixture(),{active:g,lots}=visit('wanderer');
 assert.equal(lots.length,10);assert.equal(new Set(lots.map(l=>l.lot)).size,10);
 state.gold=10000;
 const rows=[];
 for(const row of lots){
  const spot=Trade.counterSpot(rows,{id:row.id},0);assert.ok(spot);
  rows.push({...row,...spot});
 }
 const before=cargo.revision,q=stall.quote(g.key,rows);
 assert.equal(q.quantity,10);assert.equal(q.take,lots.reduce((a,b)=>a+b.price,0));
 assert.ok(stall.deal(g.key,rows,'fair',q));assert.equal(cargo.revision,before+1);
 assert.equal(state.gold,10000-q.take);assert.equal(stall.status().count,9);
});
