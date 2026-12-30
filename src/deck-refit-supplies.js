/* Shipwrights' supplies are separate from trade goods. A bag of repair
   planks or a roll of ordinary canvas cannot substitute for these parts. */
(function(root){
'use strict';
const W=root.DeckWorld||(typeof require==='function'&&require('./deck-world.js'));
const list=[],stations=new Map();
for(const [id,name,qty,features] of [
 ['ironwood','铁木',6,['fangs','watch','pipes']],
 ['steel','锻钢件',4,['crown','black-tower']],
 ['sailcloth','风纹帆布',3,['return']]
]){
 // The archipelago can gain new stages. Follow the named main-route
 // islands only. Open-sea islets can have the same visual features.
 const sites=W.roadsteads.filter(p=>features.includes(p.feature));
 const stage=sites[0]?.stage;
 const item=Object.freeze({id,name,stage,qty,source:sites.map(p=>p.name).join('、')});
 list.push(item);
 for(const site of sites)stations.set(site.id,{site,item});
}
Object.freeze(list);
function create(){return Object.fromEntries(list.map(m=>[m.id,0]));}
function valid(stock){
 // A departure written before shipwrights' supplies has no such field.
 return stock===undefined||!!stock&&typeof stock==='object'&&!Array.isArray(stock)&&
  Object.keys(stock).length===list.length&&list.every(({id})=>
   Object.hasOwn(stock,id)&&Number.isSafeInteger(stock[id])&&stock[id]>=0);
}
function hint(target){
 const item=stations.get(target?.id)?.item;
 return item?item.name+' +'+item.qty:'';
}
function award(state,site){
 const station=stations.get(site?.id);
 if(!station||station.site!==site||!valid(state.materials))return '';
 const {id,qty}=station.item;
 const stock=state.materials??=create();
 if(!Number.isSafeInteger(stock[id]+qty))return '';
 stock[id]+=qty;
 return site.name+'水手站 · 改造材料 '+hint(site)+' · 持有 '+stock[id];
}
const api={list,create,valid,hint,award};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckRefitSupplies=api;
})(typeof window==='undefined'?globalThis:window);
