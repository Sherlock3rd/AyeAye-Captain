/* Island commerce. Locations are real world coordinates. A chart quote
   never grants trading rights, which are rechecked at settlement. */
(function(root){
'use strict';
const W=root.DeckWorld||(typeof require==='function'&&require('./deck-world.js'));
const G=root.DeckGoods||(typeof require==='function'&&require('./deck-goods.js'));
const goods=Object.fromEntries(G.list.map(g=>[g.id,g.base]));
const refillTargets=(root.DeckProvisions||(typeof require==='function'&&require('./deck-provisions.js'))).full;
const profiles={
 a:['food','daily',.30],b:['daily','food',.45],
 green:['care','drink'],bell:['lux','care'],wreck:['illicit','daily'],gull:['food','lux'],
 moon:['drink','illicit'],palms:['food','care'],'black-tower':['illicit','lux'],watch:['daily','drink'],
 tails:['daily','lux'],shell:['lux','drink'],fangs:['illicit','food'],turtle:['care','daily'],
 'red-rock':['daily','care'],firs:['care','illicit'],anchor:['food','daily'],crown:['lux','illicit'],
 pipes:['drink','food'],return:['lux','care']
};
const boats=W.roadsteads;
const places=W.waypoints;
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
 'return':'water food flour violin perfume watch jade porcelain rose sparkling'
};
const MAX_KINDS=10;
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
 const [local,demand,rate=0]=profiles[p.feature||id];
 const offset=(day-1)%6;
 const surplus=groups[(groups.indexOf(local)+offset)%6];
 const scarce=groups[(groups.indexOf(demand)+offset)%6];
 return {local,demand,surplus,scarce,rate,seed};
}
function price(id,key,day=1,sell=false){
 const g=G.get(key),m=conditions(id,day);if(!g||!m||(!sell&&!offers(id,key)))return null;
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
 const buy=Math.max(2,Math.ceil(g.base*origin*supply*variation));
 return sell?Math.floor(buy*(g.illegal?.78:.84)):buy;
}
function target(id,g,day){
 const m=conditions(id,day);
 if(g.store)return Math.max(80,refillTargets[g.id]||0);
 if(g.id==='bait')return 40;
 const normal=g.stack*(1+((index[g.id]*23+m.seed*7)%6)/10);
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
function create({state:s,life,current,access,log,bad,random}){
 const {cargo}=life,today=()=>life.state.day||1;
 const refresh=(repair=false)=>replenish(s,today(),repair);
 refresh(true);
 const quote=(key,sell=false)=>price(current()?.id,key,today(),sell);
 function limit(key,sell=false,placement=null){
  const p=current();if(!p||!G.get(key))return 0;
  refresh();
  if(sell){
   const stack=placement?.from?cargo.location(placement.from):null;
   return placement?.from?(stack?.id===key&&!placement.from.startsWith('galley:')?stack.n:0):cargo.available(key);
  }
  if(!offers(p.id,key))return 0;
  const max=Math.max(0,Math.min(s.markets[p.id][key],Math.floor(s.gold/quote(key))));
  if(!placement)return Math.min(max,cargo.room(key));
  // An explicitly chosen space can change how a larger order packs.
  let lo=0,hi=max;
  while(lo<hi){
   const mid=Math.ceil((lo+hi)/2);
   if(cargo.forecast(key,mid,placement))lo=mid;else hi=mid-1;
  }
  return lo;
 }
 function order(key,n,sell=false,placement=null){
  const p=current(),g=G.get(key);
  if(!p||!access())return '请前往港口集市，或在外岛商艇附近停稳下锚';
  if(!g||!Number.isSafeInteger(n)||n<1||typeof sell!=='boolean')return '物品或交易数量无效';
  refresh();
  if(sell){
   if(cargo.available(key)<n)return cargo.reserved(key)?'厨师长留用 '+cargo.reserved(key)+' 件，需先从烹饪材料箱取回':'船上存货不足';
  }else{
   if(!offers(p.id,key))return '本地只收购该商品，不对外出售';
   if(s.markets[p.id][key]<n)return '商贩余货不足';
   if(s.gold<quote(key)*n)return '金币不足';
   if(!placement&&cargo.room(key)<n)return cargo.count(key)+n>G.capacities[key]?'已达储量上限':g.illegal?'明仓已满，购入后才可藏入暗格':'没有足够的连续仓格，试试整理主仓';
  }
  if(placement&&!cargo.can({[key]:sell?-n:n},placement))return cargo.reason;
  return '';
 }
 function trade(key,n,sell=false,placement=null){
  const error=order(key,n,sell,placement);if(error)return bad(error+'，本次没有成交。');
  const p=current(),unit=quote(key,sell),amount=n*unit,stock=s.markets[p.id],g=G.get(key);
  if(!cargo.exchange({[key]:sell?-n:n},p.name+(sell?'卖出':'购入'),{[key]:unit},placement))return bad(cargo.reason);
  s.gold+=sell?amount:-amount;
  if(offers(p.id,key))stock[key]+=sell?n:-n;
  return log(p.name+' · '+(sell?'卖出':'购入')+g.name+' × '+n+'，'+(sell?'收入':'支出')+amount+' 金币。'+(g.illegal&&!sell?'已放入明仓，请在进港前藏好。':''));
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
  if(!cargo.exchange(q.changes,'港口一键补给',prices))return bad(cargo.reason);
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
  log(text);
 }
 return {market:current,canTrade:access,refreshMarkets:refresh,tradeLimit:limit,tradeError:order,
  price:quote,trade,refillQuote,refill,refillTargets,inspect};
}
const api={create,price,conditions,MAX_KINDS,catalogue,offers,boats,places,byId,goods,refillTargets,replenish};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckTrade=api;
})(typeof window==='undefined'?globalThis:window);
