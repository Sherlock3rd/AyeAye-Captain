/* Island commerce. Locations are real world coordinates. A chart quote
   never grants trading rights, which are rechecked at settlement. */
(function(root){
'use strict';
const W=root.DeckWorld||(typeof require==='function'&&require('./deck-world.js'));
const G=root.DeckGoods||(typeof require==='function'&&require('./deck-goods.js'));
const goods=Object.fromEntries(G.list.map(g=>[g.id,g.base]));
const refillTargets=(root.DeckProvisions||(typeof require==='function'&&require('./deck-provisions.js'))).full;
const Stall=root.DeckStall||(typeof require==='function'&&require('./deck-stall.js'));
const profiles={
 a:['food','daily',.30],b:['daily','food',.45],
 green:['care','drink'],bell:['lux','care'],wreck:['illicit','daily'],gull:['food','lux'],
 moon:['drink','illicit'],palms:['food','care'],'black-tower':['illicit','lux'],watch:['daily','drink'],
 tails:['daily','lux'],shell:['lux','drink'],fangs:['illicit','food'],turtle:['care','daily'],
 'red-rock':['daily','care'],firs:['care','illicit'],anchor:['food','daily'],crown:['lux','illicit'],
 pipes:['drink','food'],return:['lux','care'],
 confluence:['daily','care'],whitesail:['food','drink'],dawntide:['drink','daily'],channel:['care','food'],
 fourwinds:['daily','lux'],cloudgate:['food','daily'],dusk:['care','drink'],stormgate:['daily','illicit']
};
const boats=[...W.roadsteads,...W.islets];
const places=W.anchorages;
const byId=Object.fromEntries(places.map(p=>[p.id,p]));
// Only goods on this island's counter are for sale. A merchant also buys
// imports for the town without adding those imports to their own counter.
const assortments={
 'a':'food water raw bait rum timber ammo barley pepper flag',
 'b':'food water raw bait rum timber ammo canvas dye paper',
 'green':'water food seeds mint tonic bandage salve herb lavender apple',
 'bell':'food water pearl ring mirror watch goblet silk bell cream',
 'wreck':'water food timber ammo canvas seal chart ink scroll dice',
 'gull':'food water bait saltfish shrimp egg salt kelp rope ginger',
 'palms':'water food seeds coconut orange cocoa cinnamon honey bark cream',
 'shell':'water food bait pearl ivory ring comb silk porcelain shrimp',
 'moon':'water food grapes sake wine plum cooler pearl rice apple',
 'tails':'water food rum timber cargo boots soap bedding needle loaf',
 'turtle':'water food bait kit mask splint syrup cotton tonic salve',
 'red-rock':'water food ammo timber bucket pot nails lantern lampOil flag',
 'firs':'water food herb tea honey mint mortar vial tools lavender',
 'anchor':'water food seeds barley potato carrot onion corn tomato cabbage',
 'fangs':'food ammo water token idol pearlBlack lamp eggBlue dice bacon',
 'watch':'water food timber brush candle rope canvas dye lampOil tea',
 'pipes':'water rum food stout ale cider mead coffee watermelon cheese',
 'crown':'water food ammo ruby crown jade mirror tapestry silk brandy',
 'black-tower':'water food timber bait scroll chart seal flag lamp token',
 'return':'water food flour violin perfume watch jade porcelain rose sparkling',
 confluence:'water food rope boots nails canvas timber bait soap lantern',
 whitesail:'water food bait saltfish pepper shrimp coconut orange loaf timber',
 dawntide:'water food timber rum ale mead coffee bait pearl barley',
 channel:'water food kit salve tonic mint bandage ginger timber bait',
 fourwinds:'water food ammo timber bucket canvas nails flag rope boots',
 cloudgate:'water food bait corn seeds onion salt tomato potato rice',
 dusk:'water food timber kit herb bandage honey tea mask syrup',
 stormgate:'water food ammo timber canvas bucket lampOil nails rope flag',
 cedar:'water food timber mint mortar herb tea bait rope paper',
 whale:'water food bait saltfish kelp salt shrimp rope kit tonic',
 crescent:'water food grapes coconut ginger mead plum ale sake silk',
 coral:'water food bait pearl ring comb shrimp mask ivory porcelain',
 vine:'water food coconut cocoa cinnamon honey seeds orange herb rum',
 ember:'water food timber ammo lantern pot bucket nails tools lampOil',
 star:'water food rum cider cheese watermelon ale coffee chart ink',
 twins:'water food timber honey mortar mint herb tea needle canvas',
 amethyst:'water food ruby ring silk brandy jade mirror perfume bell',
 thunder:'water food ammo timber carrot barley potato tomato onion seeds',
 kite:'water food salve tonic kit mask bandage splint lavender honey',
 surf:'water food timber bait rope flag candle canvas lampOil tea'
};
const MAX_KINDS=10;
const Grid=root.DeckStowage||(typeof require==='function'&&require('./deck-stowage.js'));
// Four rows leave room for any orientation. The counter has the same
// horizontal pitch as the hold. It never becomes part of a saved inventory.
const counter=Object.freeze({w:Grid.COLS,h:4,size:Grid.COLS*4});
function counterSpot(lines,cell,at=null,index=-1){
 const current=Array(counter.size).fill(null);
 for(const [i,line] of lines.entries()){
  if(i===index)continue;
  if(current[line.at])return null;
  current[line.at]={id:line.id,rot:line.rot};
 }
 const map=Grid.footprintMap(current,counter);
 if(!map)return null;
 const {w,h}=Grid.span(cell);
 if(at!==null){
  if(!Number.isInteger(at)||at<0||at>=counter.size)return null;
  if(Grid.canPlace(map,at,w,h,counter.w))return {at,rot:!!cell.rot};
  // Repeated drops on the same part of the counter find the nearest
  // free rectangle. Rearranging a staged item remains exact.
  if(index>=0)return null;
  let best=null,distance=Infinity;
  for(let i=0;i<map.length;i++){
   const score=(i%counter.w-at%counter.w)**2+(Math.floor(i/counter.w)-Math.floor(at/counter.w))**2;
   if(score<distance&&Grid.canPlace(map,i,w,h,counter.w)){distance=score;best={at:i,rot:!!cell.rot};}
  }
  return best;
 }
 let spot=null;
 Grid.place(map,cell,1,(at,c)=>{spot={at,rot:!!c.rot};},counter.w);
 return spot;
}
// Work on a disposable copy. A box selection either fits in its entirety
// or leaves every previously staged and owned object in place.
function counterBatch(lines,goods,at=null,turns=0){
 if(!goods.length)return null;
 const flip=turns%2===1;
 // Keep both spacing and the grabbed cell when the original arrangement
 // fits. Rotate the rectangles together around the one under the pointer.
 if(at!=null&&at>=0&&at<counter.size&&goods.length>1){
  const positions=goods.map(({from,id,sourceRot})=>{
   const [key,index]=from.split(':'),cols=Grid.grid(key).w;
   let x=index%cols,y=Math.floor(index/cols),{w,h}=Grid.span({id,rot:sourceRot});
   for(let i=0;i<turns;i++)[x,y,w,h]=[-y-h,x,h,w];
   return {x,y};
  });
  const result=lines.slice(),anchor=positions[0];
  for(const [i,row] of goods.entries()){
   const x=at%counter.w+positions[i].x-anchor.x,y=Math.floor(at/counter.w)+positions[i].y-anchor.y;
   if(x<0||y<0||x>=counter.w||y>=counter.h)break;
   const target=y*counter.w+x,rot=row.sourceRot!==flip;
   if(counterSpot(result,{id:row.id,rot},target)?.at!==target)break;
   result.push({...row,at:target,rot});
  }
  if(result.length===lines.length+goods.length)return result;
 }
 const build=(batch,start)=>{
  const result=lines.slice();
  for(const row of batch){
   const cell={id:row.id,rot:row.sourceRot!==flip};
   const spot=counterSpot(result,cell,start);
   if(!spot)return null;
   result.push({...row,...spot});
  }
  return result;
 };
 const first=build(goods,at);
 if(first||goods.length===1)return first;
 const area=row=>G.get(row.id).w*G.get(row.id).h;
 return build(goods.slice().sort((a,b)=>area(b)-area(a)),null);
}
const counters=Object.fromEntries(places.map(p=>{
 const ids=assortments[p.feature||p.id].split(' ');
 if(ids.length>MAX_KINDS||new Set(ids).size!==ids.length||ids.some(k=>!G.get(k)))throw Error('Invalid counter at '+p.id);
 return [p.id,Object.freeze(ids)];
}));
const catalogue=id=>Object.hasOwn(counters,id)?counters[id]:[];
const offers=(id,key)=>catalogue(id).includes(key);
const groups=Object.keys(G.groups);
const index=Object.fromEntries(G.list.map((g,i)=>[g.id,i]));
const number=Object.fromEntries(places.map((p,i)=>[p.id,i]));
function conditions(id,day=1){
 if(!Object.hasOwn(byId,id))return null;
 const p=byId[id],seed=number[id];
 const [local,demand,rate=0]=profiles[p.market||p.feature||id];
 const offset=(day-1)%6;
 const surplus=groups[(groups.indexOf(local)+offset)%6];
 const scarce=groups[(groups.indexOf(demand)+offset)%6];
 return {local,demand,surplus,scarce,rate,seed};
}
function price(id,key,day=1,sell=false){
 const g=G.get(key),m=conditions(id,day);if(!g||!m||(!sell&&!offers(id,key)))return null;
 // Use the same market and day for the sealed chest and each of its contents.
 if(sell&&g.prizes)return Math.round(.8*g.prizes.reduce((sum,k)=>sum+price(id,k,day,true),0));
 // Preserve the familiar opening provision prices and inexpensive rescue bait.
 if(g.store||key==='bait'){
  const shift=id==='a'?1:id==='b'?(key==='cargo'?1.5:key==='timber'?.85:1.12):
   (m.local===g.group?.85:m.demand===g.group?1.3:1.1);
  const buy=Math.max(2,Math.round(g.base*shift));
  return sell?Math.max(1,Math.floor(buy*(key==='cargo'?.82:.72))):buy;
 }
 const origin=g.group===m.local?.81:g.group===m.demand?1.25:1;
 const supply=g.group===m.surplus?.74:g.group===m.scarce?1.39:1;
 const variation=.93+((index[key]*17+m.seed*31+day*7)%15)/100;
 // Monster cuts sell as rare whole items. Ordinary food gluts and
 // shortages affect only one fifth of the price. Guest terms still apply.
 const market=origin*supply*variation;
 if(sell&&g.source==='salvage'&&g.foodValue)return Math.round(g.base*(1+(market-1)/5));
 const buy=Math.max(2,Math.ceil(g.base*origin*supply*variation));
 return sell?Math.floor(buy*(g.illegal?.78:.84)):buy;
}
function target(id,g,day){
 const m=conditions(id,day);
 if(g.store)return Math.max(80,refillTargets[g.id]||0);
 if(g.id==='bait')return 40;
 const normal=g.stockBase*(1+((index[g.id]*23+m.seed*7)%6)/10);
 return Math.max(1,Math.round(normal*(g.group===m.surplus?2.5:g.group===m.scarce?.35:1)));
}
function replenish(s,day,repair=false){
 if(!repair&&s.marketDay===day&&s.markets)return;
 const previous=s.marketDay;
 if(!s.markets||typeof s.markets!=='object'||Array.isArray(s.markets))s.markets={};
 // Rebuild only the documented keys. This also migrates older 107-item
 // inventories, keeping even a zero stock on goods that remain on sale.
 const markets={};
 for(const p of places){
  const old=s.markets[p.id];
  const stock=markets[p.id]={};
  for(const key of catalogue(p.id)){
   const amount=target(p.id,G.get(key),day),current=old?.[key];
   if(!Number.isSafeInteger(current)||current<0)stock[key]=amount;
   else if(previous&&day>previous)stock[key]=amount+Math.trunc((current-amount)*.5**(day-previous));
   else stock[key]=current;
  }
 }
 s.markets=markets;
 s.marketDay=day;
}
// Equal totals need not describe the same cargo. Compare the lines the
// player actually saw before accepting an invoice.
function sameRefill(previous,next){
 return !!previous?.ready&&!!next?.ready&&previous.items.length===next.items.length&&
  previous.items.every(({key,quantity,unit},i)=>{
   const row=next.items[i];return row.key===key&&row.quantity===quantity&&row.unit===unit;
  });
}
function create({state:s,life,current,access,log,bad,random}){
 const {cargo}=life,today=()=>life.state.day||1;
 const refresh=(repair=false)=>replenish(s,today(),repair);
 refresh(true);
 const quote=(key,sell=false)=>price(current()?.id,key,today(),sell);
 // An offer is a single physical item. 'n' is the number of units used
 // to price its contents, always 1 for an ordinary good.
 function offerItem(id,reserved=0){
  const p=current(),g=G.get(id);
  if(!p||!g||!offers(p.id,id)||!Number.isSafeInteger(reserved)||reserved<0)return null;
  refresh();
  const left=s.markets[p.id][id]-reserved;
  if(left<=0)return null;
  const n=Math.min(left,g.capacity||1),unit=quote(id);
  return {id,n,unit,origin:p.id,cost:n*unit,left};
 }
 function firstOwned(id){
  for(const [key,bin] of Object.entries(cargo.hold.bins)){
   if(key==='galley')continue;
   const i=bin.findIndex(c=>c?.id===id);
   if(i>=0)return {from:key+':'+i};
  }
  return null;
 }
 function limit(key,sell=false,placement=null){
  if(!current()||!G.get(key))return 0;
  if(sell){
   const at=placement||firstOwned(key),c=cargo.location(at?.from);
   return c?.id===key&&!at.from.startsWith('galley:')?G.units(c):0;
  }
  const line=offerItem(key);
  return line&&s.gold>=line.cost&&cargo.packOrder([{...line,placement}])?line.n:0;
 }
 function order(key,n,sell=false,placement=null){
  const p=current(),g=G.get(key);
  if(!p||!access())return '请前往港口集市，或在外岛商艇附近停稳下锚';
  if(!g||!Number.isSafeInteger(n)||n<1||typeof sell!=='boolean')return '物品或交易数量无效';
  refresh();
  if(sell){
   const at=placement||firstOwned(key);
   if(!at)return cargo.reserved(key)?'食材已留给厨师长，需先取回':'船上存货不足';
   return cargo.can({[key]:-n},at)?'':cargo.reason;
  }
  if(!offers(p.id,key))return '本地只收购该商品，不对外出售';
  const line=offerItem(key);
  if(!line)return '商贩余货不足';
  if(n!==line.n)return '柜台按整件出售，请重新选购';
  return cartQuote([{...line,placement}]).error;
 }
 function trade(key,n,sell=false,placement=null){
  const error=order(key,n,sell,placement);if(error)return bad(error+'，本次没有成交。');
  if(!sell)return buyCart([{...offerItem(key),placement}]);
  return sellCart([saleItem((placement||firstOwned(key)).from)]);
 }
 // Lines are tied to an exact owned item. Nothing is removed or credited
 // when the player puts an item on the merchant's counter.
 function saleItem(addr){
  const p=current(),a=cargo.location(addr);
  if(!p||!access()||!a?.id||addr.startsWith('galley:'))return null;
  const [key,index]=addr.split(':'),from=key+':'+cargo.owner(Number(index),key);
  const n=G.units(a),unit=quote(a.id,true);
  return {id:a.id,from,sourceRot:!!a.rot,n,origin:p.id,unit,cost:n*unit};
 }
 function saleQuote(lines){
  const p=current(),reject=error=>({ready:false,error});
  if(!p||!access())return reject('请前往港口集市，或在外岛商艇附近停稳下锚');
  if(!Array.isArray(lines)||!lines.length)return reject('请先把船货放上柜台');
  let income=0;
  for(const line of lines){
   const {id,n,origin,unit}=line||{},g=G.get(id);
   if(!g||!Number.isSafeInteger(n)||n<1)return reject('待售物品无效');
   if(origin!==p.id)return reject('交易地点已变，请重新摆放');
   if(unit!==quote(id,true))return reject(g.name+'的收价已变，请重新摆放');
   income+=n*unit;
  }
  if(!Number.isSafeInteger(income)||!Number.isSafeInteger(s.gold+income))return reject('出售金额无效');
  const trial=cargo.packSale(lines);
  if(!trial)return reject(cargo.reason);
  refresh();
  for(const [id,n] of Object.entries(trial.changes)){
   if(offers(p.id,id)&&!Number.isSafeInteger(s.markets[p.id][id]-n))return reject('商人库存已变');
  }
  return {ready:true,error:'',income,quantity:lines.length,...trial};
 }
 // The caller has just revalidated the entire order. Both market paths
 // use the same physical move, stock adjustment and single cash posting.
 function settle(lines,q,selling){
  const p=current(),stock=s.markets[p.id];
  const ok=selling?cargo.dispatch(lines,p.name+'卖出'):cargo.receive(lines,p.name+'购入',q.prices);
  if(!ok)return bad(cargo.reason);
  for(const [id,n] of Object.entries(q.changes))if(offers(p.id,id))stock[id]-=n;
  s.gold+=selling?q.income:-q.cost;
  return true;
 }
 function sellCart(lines){
  const q=saleQuote(lines);
  if(!q.ready)return bad(q.error+'，整单未成交。');
  const p=current();
  if(!settle(lines,q,true))return false;
  return log(p.name+' · 卖出 '+Object.keys(q.changes).length+' 种货物，共 '+q.quantity+' 件，收入 '+q.income+' 金币。');
 }
 function cartQuote(lines){return planPurchase(lines,true);}
 function planPurchase(lines,checkFunds,afterSale){
  const p=current(),prices={},changes={};
  const reject=error=>({ready:false,error});
  if(!p||!access())return reject('请前往港口集市，或在外岛商艇附近停稳下锚');
  if(!Array.isArray(lines)||!lines.length)return reject('请先放入要买的货物');
  refresh();
  let cost=0,quantity=0;
  for(const line of lines){
   const {id,n,origin,unit}=line||{},g=G.get(id);
   if(!g||!Number.isSafeInteger(n)||n<1)return reject('商品或数量无效');
   // A stall has already matched the visitor, lot ID and remaining quantity.
   // Personal wares are never available on the port's public counter.
   const personal=!checkFunds&&g.source==='visitor';
   if(origin!==p.id||!personal&&!offers(p.id,id))return reject('交易地点或在售商品已变');
   const now=personal?g.base:quote(id);
   if(unit!==now)return reject(g.name+'的价格已变，请重新选购');
   const remaining=(personal?1:s.markets[p.id][id])-(changes[id]||0),cap=g.capacity||1;
   if(n>remaining)return reject(g.name+'余货不足');
   // A previously staged tail can stay on the bill if a full item is
   // removed. Its size must still match the one actual remainder.
   if(n!==Math.min(cap,remaining)&&!(line.left===n&&n===remaining%cap))return reject(g.name+'的余量已变，请按整件选购');
   prices[id]=now;changes[id]=(changes[id]||0)+n;
   cost+=n*now;quantity++;
   if(!Number.isSafeInteger(cost)||checkFunds&&cost>s.gold)return reject('金币不足');
  }
  const trial=cargo.packOrder(lines,afterSale);
  if(!trial)return checkFunds?reject(cargo.reason):{ready:false,error:cargo.reason,capacityError:true,cost,quantity,prices,changes};
  return {ready:true,error:'',cost,quantity,prices,...trial};
 }
 function buyCart(lines){
  const q=cartQuote(lines);
  if(!q.ready)return bad(q.error+'，整单未成交。');
  const p=current();
  if(!settle(lines,q,false))return false;
  return log(p.name+' · 购入 '+Object.keys(q.changes).length+' 种货物，共 '+q.quantity+' 件，支出 '+q.cost+' 金币。'+
   (Object.keys(q.changes).some(id=>G.get(id).illegal)?'私货已放入明仓，请在进港前藏好。':''));
 }
 function refillQuote(scope='all'){
  refresh();
  const p=current();
  const essentials=scope==='essentials';
  const items=Object.entries(refillTargets)
   .filter(([k])=>offers(p?.id,k)&&(!essentials||k==='food'||k==='water'))
   .map(([key,target])=>{
    const held=cargo.count(key),quantity=Math.max(0,target-held),unit=quote(key);
    return {key,target,held,quantity,unit,cost:unit*quantity};
   });
  const cost=items.reduce((n,i)=>n+i.cost,0);
  const short=items.filter(i=>i.quantity>(s.markets[p?.id]?.[i.key]||0));
  const changes=Object.fromEntries(items.filter(i=>i.quantity).map(i=>[i.key,i.quantity]));
  const space=cargo.can(changes);
  const error=!p||!access()?'请到集市或外岛商艇':!cost?(essentials?'粮水已齐备':'本摊补给已齐备'):short.length?'商贩余货不足':!space?'仓位不足':s.gold<cost?'金币不足':'';
  return {items,cost,ready:!error,short,space,changes,error};
 }
 function refill(scope){
  const q=refillQuote(scope);
  if(!q.ready)return bad(q.error+'，整单未成交。');
  const prices=Object.fromEntries(Object.keys(q.changes).map(k=>[k,quote(k)]));
  if(!cargo.exchange(q.changes,'港口完全补给',prices))return bad(cargo.reason);
  const stock=s.markets[current().id];
  for(const [key,n] of Object.entries(q.changes))stock[key]-=n;
  s.gold-=q.cost;return log((scope==='essentials'?'已补齐熟食和淡水':'本摊补给已补齐')+'，支出 '+q.cost+' 金币。');
 }
 // Called only on the physical anchoring -> moored transition. Never on
 // initial placement, during draw, while opening a store or restoring a save.
 function inspect(p){
  const rate=conditions(p.id,today()).rate,checked=random()<rate;
  const {hidden,exposed}=cargo.risk(),seized=checked?cargo.confiscate():{};
  const manifest=Object.entries(seized).map(([id,n])=>G.get(id).name+' × '+n).join('、');
  const text=p.name+'海关 · '+(!checked?'免检放行':manifest?'查收 '+manifest:'例行查验通过')+
   (checked&&hidden?'，暗格保住 '+hidden+' 件':'')+'。';
  s.customs={port:p.id,day:today(),checked,hidden,exposed,seized,text,visit:(s.customs?.visit||0)+1};
  log(text,manifest?'customs':null);
 }
 function settleTable(outgoing,incoming,order){
  const p=current(),stock=s.markets[p.id];
  if(!cargo.tradeTable(outgoing,incoming,p.name+'摆摊',order.prices))return bad(cargo.reason);
  for(const [id,n]of Object.entries(order.changes))if(offers(p.id,id))stock[id]-=n;
  s.gold=order.balance;
  return true;
 }
 const stall=Stall.create({state:s,life,current,access,catalogue,offerItem,quoteSale:saleQuote,
  quoteBuy:(lines,bins)=>planPurchase(lines,false,bins),settleTable,log,bad});
 return {market:current,canTrade:access,stall,refreshMarkets:refresh,tradeLimit:limit,tradeError:order,
  price:quote,offerItem,trade,cartQuote,buyCart,saleItem,saleQuote,sellCart,refillQuote,refill,refillTargets,inspect};
}
const api={create,price,conditions,MAX_KINDS,counter,counterSpot,counterBatch,catalogue,offers,boats,places,byId,goods,refillTargets,replenish,sameRefill};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckTrade=api;
})(typeof window==='undefined'?globalThis:window);
