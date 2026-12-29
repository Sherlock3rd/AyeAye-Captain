/* A locker belongs to the ship. Its six slots belong to the current pair,
 * so replacing a buddy never duplicates a tool or leaves it on shore. */
(function(root){
'use strict';
const catalogue=[
 {id:'tank',name:'铜箍气瓶',price:180,detail:'共用氧气 +16',effect:'氧气量 +16'},
 {id:'valve',name:'节气阀',price:150,detail:'佩戴者耗氧 −24%',effect:'个人耗氧 −24%'},
 {id:'fins',name:'长蹼',price:110,detail:'佩戴者游速 +30%',effect:'游速 +30%'},
 {id:'knife',name:'开贝刀',price:80,detail:'撬开巨蚌，开贝更快',effect:'巨蚌 · 快速开贝'},
 {id:'pick',name:'凿岩镐',price:135,detail:'凿开硬矿，采矿更快',effect:'硬矿 · 快速采矿'},
 {id:'net',name:'手抄网',price:95,detail:'自动网捕游动的虾群',effect:'活虾群 · 远距网捕'}
];
const get=id=>catalogue.find(q=>q.id===id);
const roles=['captain','crew'];
const initial=()=>({owned:Object.fromEntries(catalogue.map(q=>[q.id,Number(q.id==='knife'||q.id==='fins')])),
 captain:[null,null,null],crew:[null,null,null],mate:null});
const count=(kit,id)=>roles.reduce((n,key)=>n+Number(kit[key].includes(id)),0);
function valid(data){
 if(data===undefined)return true;
 if(!data||typeof data!=='object'||Array.isArray(data)||!data.owned||Array.isArray(data.owned))return false;
 if(data.mate!==null&&(!Number.isSafeInteger(data.mate)||data.mate<0||data.mate===6||data.mate>15))return false;
 if(Object.keys(data).some(k=>!['owned','mate',...roles].includes(k))||Object.keys(data.owned).length!==catalogue.length)return false;
 for(const key of roles){
  const slots=data[key];
  if(!Array.isArray(slots)||slots.length!==3||!Array.from(slots).every(v=>v===null||get(v)))return false;
  const used=slots.filter(Boolean);
  if(new Set(used).size!==used.length)return false;
 }
 return catalogue.every(({id})=>[0,1,2].includes(data.owned[id])&&count(data,id)<=data.owned[id]);
}
const copy=kit=>({mate:kit.mate,owned:{...kit.owned},captain:kit.captain.slice(),crew:kit.crew.slice()});
function set(kit,role,index,id){
 if(!roles.includes(role)||![0,1,2].includes(index)||!(id===null||get(id)))return false;
 const next=copy(kit);next[role][index]=id;
 if(!valid(next))return false;
 kit[role][index]=id;return true;
}
function bonuses(kit){
 const player=items=>({items:items.slice(),speed:items.includes('fins')?1.3:1,draw:items.includes('valve')?.76:1});
 return {reserve:16*count(kit,'tank'),captain:player(kit.captain),crew:player(kit.crew)};
}
function create({state,access,log,bad}){
 // Always look up the current locker. Restoring a checkpoint replaces
 // properties, and old checkpoints legitimately have no diving equipment.
 const locker=()=>state.diveGear??=initial();
 function save(next){
  const kit=locker();
  if(!next||!valid(next)||catalogue.some(q=>next.owned[q.id]!==kit.owned[q.id]))return false;
  state.diveGear=copy(next);return true;
 }
 function trade(id,action){
  const q=get(id);
  if(!q||!['buy','sell'].includes(action)||!access())return bad('请在港口集市或靠近外岛商艇交易。');
  const kit=locker(),buy=action==='buy',price=buy?q.price:Math.floor(q.price*.6);
  if(buy&&kit.owned[id]>=2)return bad('两名潜水员各有一件，装备柜已满。');
  if(buy&&state.gold<price)return bad('金币不足。');
  if(!buy&&kit.owned[id]<=count(kit,id))return bad('没有闲置装备，请先在整备时卸下。');
  state.gold+=buy?-price:price;kit.owned[id]+=buy?1:-1;
  return log((buy?'购入':'出售')+q.name+'，'+(buy?'花费':'获得')+price+' 金币。');
 }
 return {locker,save,trade};
}
const api={catalogue,get,roles,initial,valid,count,copy,set,bonuses,create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckDiveGear=api;
})(typeof window==='undefined'?globalThis:window);
