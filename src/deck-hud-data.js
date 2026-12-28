(function(root){
'use strict';
const icons={raw:'fish',food:'bowl',water:'drop',rum:'bottle',cargo:'box',timber:'wood',ammo:'ball'};
const paths={fish:'M3 12c5-8 11-8 16 0-5 8-11 8-16 0Zm16 0 4-5v10Z',bowl:'M3 10h18c0 12-18 12-18 0ZM8 3v4m8-4v4',drop:'M12 2C8 8 4 11 4 15a8 8 0 0 0 16 0c0-4-4-7-8-13Z',bottle:'M9 2h6v5l3 4v10H6V11l3-4ZM7 14h10',box:'M3 7 12 2l9 5v13H3ZM3 7h18M12 7v13',wood:'M3 6h18v5H3Zm0 9h18v5H3ZM7 6v5m9 4v5',ball:'M16 8a8 8 0 1 0 3 6m-4-7 3-3 3 3-3 3m0-6 2-3'};
function icon(key){return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[icons[key]]+'"/></svg>'}
function supplies(key,stock,crew=14){
 const count=stock[key],meals=crew*2,drinks=crew*2;
 // Two sittings per day, one pot per sitting. The bridge watch stays at
 // its controls and shore reserves don't draw from the ship's stores.
 const pots=crew&&stock.raw>=2&&stock.water>0?2:0;
 const rates={food:meals/24,water:(drinks+pots)/24,raw:pots*2/24};
 const hours=rates[key]>0?count/rates[key]:null;
 const remaining=key==='rum'?Math.floor(count)+' 次治疗':key==='timber'?Math.floor(count)+' 单位修材':key==='ammo'?Math.floor(count)+' 发炮弹':key==='cargo'||!crew?'无日常消耗':hours===null?(stock.water?'鲜食不足一锅':'缺水，暂停加工'):hours>=24?(hours/24).toFixed(1)+' 游戏日':hours.toFixed(1)+' 游戏小时';
 const shortage=hours!==null?hours<24:key==='rum'?count<crew:key==='timber'?count<12:key==='ammo'?count<8:false;
 return {count,hours,level:count<=0?'empty':shortage?'low':'ok',remaining:count<=0?'已耗尽':remaining};
}
function morale(need,task){return Math.max(0,Math.min(100,Math.round(100+(need.spirit||0)-need.hunger*.25-need.fatigue*.25-(need.sick?20:0)-(task?.injured?25:0))))}
const api={icon,supplies,morale};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckHudData=api;
})(typeof window==='undefined'?globalThis:window);
