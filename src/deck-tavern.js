/* The market simulation is live. A letter in the captain's book is not.
   Only a purchase at a tavern may write an entry to that book. */
(function(root){
'use strict';
const T=root.DeckTrade||(typeof require==='function'&&require('./deck-trade.js'));
const G=root.DeckGoods||(typeof require==='function'&&require('./deck-goods.js'));
const fees=Object.freeze({round:60,spirit:8,fatigue:8,letter:20});
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const place=id=>typeof id==='string'&&Object.hasOwn(T.byId,id);
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const hasGroup=k=>typeof k==='string'&&Object.hasOwn(G.groups,k);
const DAY=86400;
// The two short island routes from each inn use separate trade IDs. Picking
// the next report depends only on the last purchase, never the current date.
const nearby={a:['island-4','island-8'],b:['island-13','island-7']};
const duration=letter=>letter.days??3; // Undated terms from the previous build use the minimum.
const expiry=r=>({day:r.day+duration(r),seconds:r.seconds});
function valid(book,day,seconds=DAY){
 if(book===undefined)return true;
 if(!object(book))return false;
 const issued=new Set();
 return Object.entries(book).every(([id,r])=>{
  if(!place(id)||!object(r)||r.id!==id||!place(r.source)||T.byId[r.source].boat||id===r.source)return false;
  if(r.days!==undefined){
   if(!uint(r.days)||r.days<3||r.days>7||!nearby[r.source]?.includes(id)||issued.has(r.source))return false;
   issued.add(r.source);
  }
  return uint(r.day)&&r.day>0&&r.day<=day&&Number.isFinite(r.seconds)&&r.seconds>=0&&r.seconds<DAY&&
   (r.day!==day||r.seconds<=seconds)&&hasGroup(r.surplus)&&hasGroup(r.scarce)&&r.surplus!==r.scarce&&
   object(r.goods)&&Object.keys(r.goods).length>0&&Object.entries(r.goods).every(([key,v])=>
    Object.hasOwn(T.goods,key)&&object(v)&&uint(v.bid)&&
    (v.ask===null&&v.left===null||uint(v.ask)&&v.ask>0&&uint(v.left)));
 });
}
function create({state:s,life,access,sim,rescue,log,bad}){
 const hud=root.DeckHudData||(typeof require==='function'&&require('./deck-hud-data.js'));
 const today=()=>life.state.day;
 const now=()=>life.state.seconds??0;
 const available=()=>access()&&s.phase==='moored'&&place(s.docked)&&!T.byId[s.docked].boat;
 const unavailable='请先到安全港的水手酒馆。';
 const funds=cost=>!uint(s.gold)?'金币账目异常':s.gold<cost?'还差 '+(cost-s.gold)+' 金':'';
 const active=c=>!c.ashore&&!c.shipReserve;
 const toast=n=>({...n,hunger:n.hunger??0,fatigue:Math.max(0,n.fatigue-fees.fatigue),
  spirit:Math.min(40,(n.spirit??0)+fees.spirit)});
 function roundQuote(needs){
  const crew=sim.crew.filter(active);
  const valid=Array.isArray(needs)&&crew.length&&crew.every(({id})=>{
   const n=needs[id];return n&&Number.isFinite(n.fatigue)&&Number.isFinite(n.spirit??0)&&Number.isFinite(n.hunger??0);
  });
  const morale=rows=>hud.crewMorale(crew,rows,rescue.state.tasks);
  const before=valid?morale(needs.map(n=>({...n,hunger:n?.hunger??0}))):0;
  const after=valid?morale(needs.map(n=>n&&toast(n))):0;
  const used=s.rounds?.[s.docked]===today();
  const error=!available()?unavailable:!valid?'船员状态尚未就绪':used?'本港今天已经请过一轮':before===100?'船员士气已满':funds(fees.round);
  return {day:today(),source:s.docked,cost:fees.round,before,after,gain:after-before,used,error,ready:!error};
 }
 function buyRound(needs,expected){
  const q=roundQuote(needs);
  if(!q.ready)return bad(q.error+'。未扣款。');
  if(expected&&(expected.day!==q.day||expected.source!==q.source||expected.before!==q.before||expected.after!==q.after))
   return bad('船员状态已变，请重新确认。');
  for(const c of sim.crew)if(active(c))Object.assign(needs[c.id],toast(needs[c.id]));
  s.gold-=q.cost;(s.rounds??={})[q.source]=q.day;
  return log('请船员喝了一轮，士气 '+q.before+' → '+q.after+'（+'+q.gain+'），疲劳 −'+fees.fatigue+'。花费 '+q.cost+' 金，余 '+s.gold+' 金。');
 }
 // Keep the last paid record as the rotation cursor, including after expiry.
 // Older saves could have several entries. Only the most recent nearby one
 // per inn can be read. Opening a panel never generates or renews a report.
 function last(source){
  const route=nearby[source];
  if(!Array.isArray(route))return null;
  const rows=route.map(id=>s.marketLetters?.[id]).filter(r=>r?.source===source);
  return rows.sort((a,b)=>b.day-a.day||b.seconds-a.seconds)[0]||null;
 }
 function activeLetter(r){
  if(!r)return false;
  const end=expiry(r);
  return today()<end.day||today()===end.day&&now()<end.seconds;
 }
 function read(id){
  const r=place(id)&&s.marketLetters?.[id];
  return r&&last(r.source)===r&&activeLetter(r)?r:null;
 }
 function known(){
  return Object.keys(nearby).map(last).filter(activeLetter).sort((a,b)=>b.day-a.day||b.seconds-a.seconds);
 }
 function letterQuote(){
  const source=s.docked,route=nearby[source],previous=last(source);
  const current=activeLetter(previous)?previous:null;
  const id=current?.id||(Array.isArray(route)?route[previous?(route.indexOf(previous.id)+1)%route.length:0]:null);
  // Rotate the terms as well as the island. No reroll on reopening or reloading.
  const days=current?duration(current):previous?3+(duration(previous)-3+2)%5:source==='a'?3:5;
  const error=!available()||!id?unavailable:current?'这条消息还在有效期内':funds(fees.letter);
  return {id,day:today(),source,cost:fees.letter,days,current,error,ready:!error};
 }
 // Capture numeric values, including zero stock, without holding references
 // to the mutable inventories. No route, hover or date tick calls this.
 function capture(id,source,days){
  const day=today(),{surplus,scarce}=T.conditions(id,day);
  T.replenish(s,day);
  const goods={};
  for(const g of G.list){
   const ask=T.price(id,g.id,day);
   goods[g.id]={ask,left:ask===null?null:s.markets[id][g.id],bid:T.price(id,g.id,day,true)};
  }
  return {id,day,source,days,seconds:now(),surplus,scarce,goods};
 }
 function inquire(id,expected){
  const q=letterQuote();
  if(!q.ready)return bad(q.error+'。未扣款。');
  if(id!==q.id||expected&&(expected.id!==id||expected.day!==q.day||expected.source!==q.source||
     expected.cost!==q.cost||expected.days!==q.days||!expected.ready))
   return bad('这家酒馆现在没有这条消息。未扣款。');
  const r=capture(id,q.source,q.days);
  if(!valid({[id]:r},today(),now()))return bad('这封价单不完整，未扣款。');
  const book=s.marketLetters??={};
  for(const [key,old] of Object.entries(book))if(old.source===q.source)delete book[key];
  book[id]=r;s.gold-=q.cost;
  return log('打听到'+T.byId[id].name+'的行情，有效 '+q.days+' 天。花费 '+q.cost+' 金，余 '+s.gold+' 金。');
 }
 return {fees,roundQuote,buyRound,read,known,letterQuote,inquire};
}
const api={create,valid,fees,expiry};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckTavern=api;
})(typeof window==='undefined'?globalThis:window);
