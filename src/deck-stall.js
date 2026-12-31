/* Three-day harbour fairs. The save contains only the reputation ledger and
   queue positions. Customer identities and the wares each can bring are
   reproducible. A proposed deal never owns cash, items or reputation. */
(function(root){
'use strict';
const G=root.DeckGoods||(typeof require==='function'&&require('./deck-goods.js'));
const W=root.DeckWorld||(typeof require==='function'&&require('./deck-world.js'));
const DAYS=3,DAY=86400,thresholds=[0,8,24,48,80],titles=['初识','熟客','信赖','挚友','知己'];
const top=thresholds.at(-1),bottom=-24;
const groups=[
 {id:'sailor',name:'水手',people:['阿洛','贝丝'],special:['food','water','raw','bait'],
  budget:220,
  ranks:[['budget',15],['discount',3],['premium',4],['guest','buyer'],['favor',3]]},
 {id:'guild',name:'商会',people:['云蕙','卡里姆'],special:['timber','ammo','cargo','paper'],
  budget:300,
  ranks:[['discount',2],['budget',25],['haggle',3],['guest','seller'],['discount',5]]},
 {id:'noble',name:'贵族',people:['德维尔伯爵','安蕾夫人'],special:['rum','pearl','silk','ring'],
  budget:410,
  ranks:[['premium',3],['favor',1],['budget',40],['guest','buyer'],['premium',5]]},
 {id:'underworld',name:'黑市',people:['夜莺','独眼雷奥'],special:['flag','pepper','dice','chart','water','food'],
  budget:260,
  ranks:[['haggle',2],['premium',4],['discount',4],['guest','seller'],['haggle',4]]},
 {id:'wanderer',name:'流浪者',people:['老麦穗','赤雀'],special:['barley','water','salt','rope'],
  budget:150,
  ranks:[['small',2],['discount',4],['budget',35],['guest','buyer'],['favor',3]]}
];
// Art direction 1.1, indexed by group then by the person's variant.
// A customer keeps their identity on both sides of an exchange.
const portraits=['docker','stallYunhui','stallDeville','stallNightingale','stallWheat',
 'stallBess','stallKarim','stallAnlei','stallLeo','stallSparrow'];
const byId=Object.fromEntries(groups.map(g=>[g.id,g])),ports=new Set(W.anchorages.map(p=>p.id));
const explain=([kind,n])=>({
 budget:'顾客预算 +'+n+'%',discount:'进货少付 '+n+'%',premium:'卖货多收 '+n+'%',
 haggle:'争价幅度 +'+n+'%',favor:'让利额外获 '+n+' 声望',small:'双方货值不超过 100 金时声望 +'+n,
 guest:'下批起多来 1 位'+(n==='buyer'?'只收货的熟客':'带货的熟客')
})[kind];
// Each portrait has a permanent shopping list. Bringing stock is a
// property of a visit, independent of an individual's buying interests.
const interests=[
 ['drink','food','新航程要备些酒水和吃的，有什么好货？'],
 ['daily','care','商号要添置日用品，药品我也收。'],
 ['lux','drink','晚宴还缺珍玩和好酒，给我看看吧。'],
 ['illicit','food','旗子藏在食物底下。懂我的意思吗？'],
 ['food','daily','到下个村子还要两天，吃的和日用品都要。'],
 ['food','care','船上缺口粮和药，有合适的我就买。'],
 ['care','lux','药材紧俏，精巧的礼品也有销路。'],
 ['drink','care','我喜欢好酒，也替家里收些药品。'],
 ['daily','illicit','日用品我照收，还有些货得避开海关。'],
 ['daily','drink','一路上最缺趁手的东西和解渴的酒水。']
];
const premiums=[6,5,12,9,3];
const penalties=[
 {at:-1,title:'生疏',extra:5,cut:3,budget:0,visits:0,frequency:'正常来访'},
 {at:-8,title:'冷淡',extra:12,cut:8,budget:15,visits:0,frequency:'正常来访'},
 {at:-16,title:'疏远',extra:22,cut:12,budget:25,visits:1,frequency:'下批起每批仅 1 人'},
 {at:bottom,title:'抵触',extra:35,cut:20,budget:35,visits:2,frequency:'下批起每 3 批只来 1 人'}
].map(t=>({...t,text:'进货贵 '+t.extra+'% · 收购价低 '+t.cut+'%'+(t.budget?' · 预算少 '+t.budget+'%':'')+' · '+t.frequency}));
function standing(id,points){
 const group=byId[id],level=thresholds.filter(t=>points>=t).length;
 const penalty=penalties.filter(p=>points<=p.at).at(-1)||null;
 const perks={budget:0,discount:0,premium:0,haggle:0,favor:0,small:0};
 if(penalty)Object.assign(perks,{budget:-penalty.budget,discount:-penalty.extra,premium:-penalty.cut});
 for(const [kind,n]of group.ranks.slice(0,level)){
  if(kind==='guest')perks.guest=n;else perks[kind]+=n;
 }
 return {id,name:group.name,points,level,title:penalty?.title||titles[level-1],min:thresholds[level-1]??bottom,next:thresholds[level]??null,perks,penalty,
  ranks:group.ranks.map((r,i)=>({level:i+1,title:titles[i],at:thresholds[i],active:i<level,text:explain(r)}))};
}
function clock(day,seconds){
 const elapsed=(Math.max(1,day)-1)*DAY+Math.floor(seconds),cycle=Math.floor(elapsed/(DAYS*DAY));
 const left=(cycle+1)*DAYS*DAY-elapsed,h=Math.ceil(left/3600),days=Math.floor(h/24),hours=h%24;
 const remaining=left<=3600?Math.ceil(left/60)+' 分钟':(days?days+' 天 ':'')+(hours?hours+' 小时':'');
 return {cycle,left,remaining:remaining.trim(),nextDay:(cycle+1)*DAYS+1};
}
const int=(x,max)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
const record=o=>o&&typeof o==='object'&&!Array.isArray(o);
function valid(s){
 if(s===undefined)return true; // Pre-stall checkpoint
 if(!record(s)||!record(s.points)||!record(s.queues)||!int(s.cycle,Number.MAX_SAFE_INTEGER)||!Array.isArray(s.extra))return false;
 if(groups.some(g=>!Number.isSafeInteger(s.points[g.id])||s.points[g.id]<bottom||s.points[g.id]>top)||Object.keys(s.points).length!==groups.length)return false;
 // The wave was fixed before the last deal. A customer may have levelled
 // down since then. Old ledgers have no attendance restrictions.
 const known=k=>typeof k==='string'&&Object.hasOwn(byId,k);
 if(new Set(s.extra).size!==s.extra.length||!s.extra.every(known))return false;
 if(s.turnout!==undefined&&(!record(s.turnout)||Object.entries(s.turnout).some(([k,n])=>
  !known(k)||s.extra.includes(k)||![1,2].includes(n))))return false;
 const max=groups.length*2+s.extra.length;
 return Object.entries(s.queues).every(([id,q])=>ports.has(id)&&record(q)&&Array.isArray(q.open)&&
  q.open.length<=max&&new Set(q.open).size===q.open.length&&q.open.every(n=>int(n,max-1)));
}
function fresh(){
 return {cycle:0,points:Object.fromEntries(groups.map(g=>[g.id,0])),extra:[],queues:{}};
}
// A local seed keeps browsing the queue independent of combat / world RNG.
function seedOf(place,cycle){
 let n=cycle*97+11;
 for(const ch of place)n=(n*31+ch.charCodeAt(0))%1000003;
 return n;
}
function visitors(place,cycle,extra){
 const seed=seedOf(place,cycle),n=groups.length;
 const order=groups.map((_,i)=>(i+cycle+W.anchorages.findIndex(p=>p.id===place))%n);
 // Preserve seat numbers of saved queues from the previous stall version.
 const pairs=order.flatMap((col,i)=>[[col,0],[order[(i+1)%n],1]]);
 for(const id of extra)pairs.push([groups.indexOf(byId[id]),byId[id].ranks[3][1]==='seller'?1:0]);
 return pairs.map(([col,side],seat)=>{
  const g=groups[col],variant=(seed+col+side)%2,portrait=col+variant*n;
  const [favorite,other,voice]=interests[portrait],returning=seat>=n*2;
  const carries=returning?!!side:col===0?!side:!!side;
  const pieces=carries?2+(seed*5+portrait*7+seat*2)%9:0;
  return {key:[place,cycle,seat].join('/'),seat,returning,group:g.id,faction:g.name,name:g.people[variant],
   portrait,carries,pieces,needs:[favorite,other],favorite,premium:premiums[col],voice,
   baseBudget:g.budget+((seed+seat*7)%6)*15};
 });
}
function attending(book,place,g){
 const limit=book.turnout?.[g.group];
 if(!limit)return true;
 if(!g.carries)return false;
 return limit===1||(seedOf(place,0)+g.portrait%groups.length+book.cycle)%3===0;
}
// Each local product reaches at least one seller. Two players' identical
// voyages give the same selection. Limited stock and partially filled supplies
// come from the local port, with the same units used by complete provisioning.
function merchandise(guest,place,cycle,catalogue,offerItem){
 const ids=catalogue(place),g=byId[guest.group],offset=seedOf(place,cycle)+guest.seat;
 // Allocate one representative of every local type before filling the
 // remaining spaces with favourites. Each visit brings 2 to 10 whole pieces.
 const baskets=groups.map(()=>[]);
 for(const [i,id] of ids.entries()){
  const stock=G.get(id),order=groups.map((_,j)=>(i+cycle+j)%groups.length);
  const score=k=>(stock.illegal&&groups[k].id==='underworld'?24:groups[k].special.includes(id)?12:
   interests[k].slice(0,2).includes(stock.group)?6:0)-baskets[k].length;
  const owner=order.filter(k=>baskets[k].length<4).sort((a,b)=>score(b)-score(a))[0];
  baskets[owner].push(id);
 }
 const allowed=ids.filter(id=>!G.get(id).illegal||g.id==='underworld');
 const rotate=arr=>arr.length?arr.slice(offset%arr.length).concat(arr.slice(0,offset%arr.length)):[];
 const preferred=allowed.filter(id=>guest.needs.includes(G.get(id).group));
 const unique=[...new Set([...baskets[groups.indexOf(g)],...rotate(g.special.filter(id=>ids.includes(id))),
  ...rotate(preferred),...rotate(allowed)])];
 const lots=[],reserved={};
 function add(id){
  const row=offerItem(id,reserved[id]||0);
  if(!row)return;
  const lot=guest.key+'/'+id+'/'+(reserved[id]||0);
  lots.push({...row,lot});reserved[id]=(reserved[id]||0)+row.n;
 }
 // One of the regular guild / black-market sellers carries a personal key
 // each fair. Reserve the slot before filling with repeats. No port stock.
 const bringsKey=!guest.returning&&guest.group===(seedOf(place,cycle)%2?'guild':'underworld');
 const limit=Math.min(bringsKey?9:10,Math.max(guest.pieces,baskets[groups.indexOf(g)].length));
 const distinct=limit>4?limit-1:limit;
 // A repeated good is a separate piece with its own lot ID and contents.
 // If the port has only one item left, the visitor comes just to shop.
 for(const id of unique){if(lots.length>=distinct)break;add(id);}
 while(lots.length<limit){
  const before=lots.length;
  for(const id of unique){if(lots.length>=limit)break;add(id);}
  if(lots.length===before)break;
 }
 if(bringsKey&&lots.length>=2){
  const id='chestKey',unit=G.get(id).base;
  lots.push({id,n:1,unit,cost:unit,left:1,origin:place,lot:guest.key+'/'+id+'/0'});
 }
 return lots.length<2?[]:lots;
}
const terms=['favor','fair','press'];
// Quotes are per whole piece. The local bid already includes the port and
// the day's market. A disinterested visitor makes no bid, even for zero gold.
function bid(g,row){
 const item=G.get(row?.id);
 if(!g||!item||!g.needs.includes(item.group))return null;
 const favorite=g.favorite===item.group?g.premium:0;
 const percent=favorite+g.rep.perks.premium;
 const local=row.unit*row.n;
 return {local,favorite,percent,value:Math.max(1,Math.round(local*(100+percent)/100))};
}
function ask(g,row){
 return Math.max(1,Math.round(row.unit*row.n*(100-g.rep.perks.discount)/100));
}
function prices(give,take,rep){
 const {perks,points}=rep,volume=give+take,fair=give-take;
 return terms.map(term=>{
  const percent=term==='favor'?-10:term==='press'?10+perks.haggle:0;
  // Round only once on gross turnover, including an even barter.
  const delta=percent&&volume?Math.sign(percent)*Math.max(1,Math.round(volume*Math.abs(percent)/100)):0;
  const net=fair+delta;
  const earned=(term==='favor'?8+perks.favor:term==='press'?-4:4)+(volume<=100?perks.small:0);
  const gain=volume?Math.min(top-points,Math.max(bottom-points,earned)):0;
  // Split the single adjustment for acquisition cost only, without changing
  // the amount due. This accounts for a resale of the same commodity.
  const paid=volume?take-Math.sign(delta)*Math.round(Math.abs(delta)*take/volume):0;
  return {term,net,volume,fair,delta,gain,percent,paid,received:paid+net,
   feasible:!!volume&&(term!=='press'||points>bottom)};
 });
}
function create({state:s,life,current,access,catalogue,offerItem,quoteSale,quoteBuy,settleTable,log,bad}){
 const now=()=>clock(life.state.day||1,life.state.seconds||0);
 function ledger(){
  const t=now(),book=s.stall??=fresh();
  if(t.cycle!==book.cycle){
   book.cycle=t.cycle;book.queues={};
   const levels=groups.map(g=>standing(g.id,book.points[g.id]));
   book.extra=levels.filter(r=>r.perks.guest).map(r=>r.id);
   book.turnout=Object.fromEntries(levels.filter(r=>r.penalty?.visits).map(r=>[r.id,r.penalty.visits]));
  }
  return book;
 }
 function reputation(){
  const book=ledger();
  return groups.map(g=>standing(g.id,book.points[g.id]));
 }
 function lineup(){
  const p=current();if(!p||!ports.has(p.id))return null;
  const book=ledger(),all=visitors(p.id,book.cycle,book.extra);
  const expected=all.filter(g=>attending(book,p.id,g));
  const queue=book.queues[p.id]??={open:expected.map(g=>g.seat)};
  const list=queue.open.map(i=>{
   const g=all[i],rep=standing(g.group,book.points[g.group]);
   return {...g,rep,budget:Math.round(g.baseBudget*(100+rep.perks.budget)/100)};
  });
  return {place:p.id,queue,list,capacity:expected.length};
 }
 function status(){
  const t=now(),set=lineup();
  let lots=[];
  const list=(set?.list||[]).map((g,i)=>{
   if(!g.carries)return g;
   const stock=merchandise(g,set.place,t.cycle,catalogue,offerItem);
   if(i===0)lots=stock.map(l=>({...l,price:ask(g,l)}));
   return {...g,carries:stock.length>0,pieces:stock.length,sellsKey:stock.some(l=>l.id==='chestKey')};
  });
  const active=list[0]||null,carriers=list.filter(g=>g.carries).length;
  return {...t,capacity:set?.capacity||0,active,lots,list,count:list.length,carriers,onlyBuyers:list.length-carriers};
 }
 function select(key){
  const set=lineup();if(!set||!access())return false;
  const i=set.list.findIndex(g=>g.key===key);
  if(i<0)return false;
  set.queue.open.unshift(...set.queue.open.splice(i,1));
  return true;
 }
 function decline(key){
  const set=lineup(),guest=set?.list[0];
  if(!access()||!guest||key!==guest.key)return false;
  set.queue.open.shift();
  return log(guest.name+' 离开了摊位，本次没有成交。');
 }
 function quote(key,lines,term='fair'){
  const reject=error=>({ready:false,packed:false,table:false,error});
  const {active:g,lots}=status();
  if(!g||key!==g.key||!access())return reject('这位顾客已离开，请重新接待');
  if(!terms.includes(term))return reject('请重新选择报价');
  if(!Array.isArray(lines)||!lines.length)return reject('请把船货或顾客的货物放上交易桌');
  const available=new Map(lots.map(row=>[row.lot,row])),seen=new Set();
  const outgoing=[],incoming=[],details=[];
  let give=0,take=0,skipped=0;
  for(const l of lines){
   if(!l||!G.get(l.id)||!!l.from===!!l.lot)return reject('这件货的来源不明');
   if(l.from){
    if(typeof l.from!=='string'||seen.has(l.from))return reject('船货已经在桌上');
    seen.add(l.from);
    const offer=bid(g,l);
    details.push({ship:true,value:offer?.value??null});
    if(!offer){skipped++;continue;}
    outgoing.push(l);give+=offer.value;
   }else{
    const item=available.get(l.lot);
    if(!item||['id','n','origin','unit','left'].some(k=>item[k]!==l[k]))return reject('顾客带来的货物已变，请重新选货');
    available.delete(l.lot);
    incoming.push(l);take+=item.price;
    details.push({ship:false,value:item.price});
   }
  }
  if(!Number.isSafeInteger(give+take)||give+take<0)return reject('报价金额无效');
  const sell=outgoing.length?quoteSale(outgoing):{ready:true,changes:{}};
  if(!sell.ready)return reject(sell.error);
  // A later hand-picked destination takes precedence over automatic stowage.
  // Keep the visible sequence in details and use the same packing order at checkout.
  incoming.sort((a,b)=>Number(!!b.placement)-Number(!!a.placement));
  const buy=incoming.length?quoteBuy(incoming,sell.bins):{ready:true,changes:{},bins:sell.bins,used:sell.used,placements:[]};
  if(!buy.ready&&!buy.capacityError)return reject(buy.error);
  const changes={...sell.changes};
  for(const [id,n] of Object.entries(buy.changes))changes[id]=(changes[id]||0)+n;
  const options=prices(give,take,g.rep),chosen=options.find(o=>o.term===term);
  const {net,gain,paid}=chosen,balance=s.gold+net;
  const quantity=outgoing.length+incoming.length;
  const error=!quantity?'桌上的船货对方都不收，请换些货物':
   !chosen.feasible?'声望已到底，不能继续争价':
   !buy.ready?buy.error:
   net>g.budget?'顾客还差 '+(net-g.budget)+' 金，试试让利或撤回船货':
   balance<0?'还差 '+(-balance)+' 金，试试撤回客货或再放些船货':
   !Number.isSafeInteger(balance)?'成交金额无效':'';
  const after=standing(g.group,g.rep.points+gain);
  const pricesPaid={};let base=0,accounted=0;
  for(const [id,n] of Object.entries(buy.changes)){
   base+=incoming.filter(l=>l.id===id).reduce((sum,l)=>sum+ask(g,l),0);
   const next=Math.round(paid*base/take);
   pricesPaid[id]=(next-accounted)/n;accounted=next;
  }
  const signature=JSON.stringify([g.key,g.rep.points,term,give,take,net,gain,lines.map(l=>
   [l.from||l.lot,l.id,l.n,l.unit,!!l.sourceRot,l.placement?.to,!!l.placement?.rot])]);
  return {...chosen,options,guest:g,after,balance,ready:!error,packed:!!buy.ready,table:true,error,signature,
   give,take,quantity,details,skipped,outgoing,incoming,changes,prices:pricesPaid,
   bins:buy.bins,used:buy.used,placements:buy.placements||[]};
 }
 function deal(key,lines,term='fair',seen){
  const q=quote(key,lines,term);
  if(!q.ready)return bad(q.error+'，整单未成交。');
  if(seen&&(!seen.ready||seen.signature!==q.signature||seen.net!==q.net||seen.gain!==q.gain))
   return bad('报价已变，请重新确认整单。');
  const {guest:g,net,gain,after}=q;
  if(!settleTable(q.outgoing,q.incoming,q))return false;
  const book=ledger();book.points[g.group]=after.points;book.queues[current().id].open.shift();
  const changed=after.title!==g.rep.title?' · '+(gain>0?'升至':'降至')+after.title:'';
  const money=net>0?'收 '+net+' 金':net<0?'付 '+(-net)+' 金':'钱货相抵';
  const rep=gain?(gain>0?' +':' ')+gain:after.points===top?'已满':'不变';
  return log(g.name+' · 卖出 '+q.outgoing.length+' 件，买入 '+q.incoming.length+' 件，'+money+
   ' · '+g.faction+'声望'+rep+changed+(q.skipped?' · '+q.skipped+' 件不收，已留船':'')+'。');
 }
 return {status,reputation,select,decline,quote,deal,now};
}
const api={create,groups,portraits,thresholds,penalties,clock,valid,standing,bid,ask,prices,bottom};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckStall=api;
})(typeof window==='undefined'?globalThis:window);
