/* A provision is a shared two-person pack. A passage issues some to
   the mess, some to watches. Meals count towards the passage allowance.
   Purchases, cooking and optional events still use actual cargo stacks. */
(function(root){
'use strict';
const full=Object.freeze({raw:12,food:32,water:40,rum:12,timber:80,ammo:160,bait:10});
const watch=c=>!c.ashore&&c.id!==6&&c.id!==7;
const hands=crew=>crew.filter(watch).length;
const extra=crew=>Math.ceil(hands(crew)/4);
const longDistance=12500,illnessChance=.016;
function required(count,distance=0){
 const long=distance>longDistance;
 return {food:Math.ceil(count*(long?12:10)/14),water:Math.ceil(count*(long?14:12)/14),long};
}
// Show the voyages left *after* the unpaid part of the current crossing.
function estimate(stock,count,remaining=null){
 const normal=required(count),far=required(count,longDistance+1);
 const free={food:stock.food-(remaining?.food||0),water:stock.water-(remaining?.water||0)};
 const trips=b=>count?Math.max(0,Math.floor(Math.min(free.food/b.food,free.water/b.water))):null;
 const regular=trips(normal),long=trips(far);
 const short=free.food<0||free.water<0,low=!!count&&!regular;
 const label=!count?'值班人员自备口粮':short?'本程粮水不足':
  (remaining?'本程后':'')+(low?'粮水不足一趟':regular===long?'约 '+regular+' 趟':'普通 '+regular+' 趟 · 长途 '+long+' 趟');
 const need=b=>'熟食 '+b.food+'、淡水 '+b.water;
 const detail=!count?label:(remaining?'本程还需'+need(remaining)+'。':'')+
  count+' 人用餐，普通航程需'+need(normal)+'，长途需'+need(far)+'。靠港或靠岛停稳落锚后，日常用餐不消耗船上粮水。海上停锚、加餐和制作仍会消耗。';
 return {regular,long,normal,far,free,remaining,short,label,low,detail};
}
const watchTime=6*3600;
function validMess(s){
 const m=s.mess;
 return m===undefined||!!m&&Number.isSafeInteger(m.left)&&m.left>=0&&m.left<=required(14,longDistance+1).food&&
  Number.isFinite(m.until)&&m.until>=0&&m.until<=s.day*86400+s.seconds+watchTime;
}
function create(s,cargo){
 // The chart owns the current leg and its issued packs. A stop at an
 // island within an open sea persists the same leg and its ration steps.
 let readLeg=()=>null,atIsland=()=>false;
 const connect=get=>{readLeg=get;};
 const setIslandStay=get=>{atIsland=get;};
 const clock=()=>s.day*86400+s.seconds;
 function prepare(leg,count,distance,previous){
  const budget=required(count,distance);
  leg.stores={...budget,paidFood:0,paidWater:0,meals:0,step:0};
  if(previous?.stores)Object.assign(leg.stores,previous.stores,budget);
  delete s.mess;
 }
 // A detour or retreat never charges twice for the same stretch of sea.
 function issue(leg,fraction){
  const bill=leg?.stores;
  if(!bill||!Number.isFinite(fraction))return;
  const step=Math.min(4,Math.floor(fraction*4));
  if(step<=bill.step)return;
  const charge=(target,paid,stock)=>Math.min(stock,Math.max(0,Math.floor(target*step/4)-paid));
  const food=charge(bill.food,bill.paidFood,s.stock.food);
  const water=charge(bill.water,bill.paidWater,s.stock.water);
  if((food||water)&&!cargo.exchange({food:-food,water:-water},'航程配给 · '+step+'/4'))return;
  bill.paidFood+=food;bill.paidWater+=water;bill.step=step;
 }
 function arrive(leg){
  if(!leg?.stores)return;
  issue(leg,1);
  const {paidFood,paidWater,meals}=leg.stores;
  // A sitting may straddle arrival. Keep its already issued food until
  // the next watch, without accumulating a second, tradable inventory.
  const left=Math.max(0,Math.min(paidFood,paidWater)-meals);
  if(left)s.mess={left,until:clock()+watchTime};
 }
 function meal(seated,commit=false){
  if(atIsland())return true; // Keep both issued packs and cargo intact during a stay.
  if(seated%2===1)return true; // second serving of an already opened pack
  const bill=readLeg()?.stores;
  if(!bill&&s.mess?.left>0&&clock()<s.mess.until){
   if(commit)s.mess.left--;
   return true;
  }
  const food=bill&&bill.paidFood>bill.meals?0:1;
  const water=bill&&bill.paidWater>bill.meals?0:1;
  if(s.stock.food<food||s.stock.water<water)return false;
  if(!commit)return true;
  if((food||water)&&!cargo.exchange({food:-food,water:-water},'船员用餐'))return false;
  if(bill){bill.meals++;bill.paidFood+=food;bill.paidWater+=water;}
  return true;
 }
 function remaining(){
  const b=readLeg()?.stores;
  return b?{food:Math.max(0,b.food-b.paidFood),water:Math.max(0,b.water-b.paidWater)}:null;
 }
 return {connect,setIslandStay,atIsland:()=>atIsland(),prepare,issue,arrive,meal,remaining};
}
const api={create,full,watch,hands,extra,required,estimate,longDistance,illnessChance,validMess};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckProvisions=api;
})(typeof window==='undefined'?globalThis:window);
