/* Departure checkpoints are committed before harbor state is changed. */
(function(root){
'use strict';
const KEY='ayeaye-departure-v1',clone=value=>JSON.parse(JSON.stringify(value));
function valid(s){
 if(!s||s.version!==1||!['a','b'].includes(s.port)||!s.data)return false;
 const d=s.data;
 const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const safeTree=v=>v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v)||typeof v==='object'&&Object.entries(v).every(([k,x])=>!['__proto__','prototype','constructor'].includes(k)&&safeTree(x));
 return safeTree(s)&&d.ports?.docked===s.port&&d.ports.phase==='moored'&&
  ['nemesis','brig8','cutter2'].includes(d.ships?.current)&&Array.isArray(d.crew)&&d.crew.length===16&&
  d.crew.every((c,i)=>c.id===i)&&Number.isFinite(d.motion?.north)&&Number.isFinite(d.motion?.east)&&
  d.motion.anchored===true&&object(d.flood)&&!d.flood.sinking&&Array.isArray(d.flood.water)&&d.flood.water.length===5&&Array.isArray(d.modules)&&d.modules.length===30&&
  object(d.life?.stock)&&Object.values(d.life.stock).every(Number.isFinite)&&Number.isFinite(d.ports.gold)&&
  ['journal','passage','voyage','fte','rescue','systems','wind','steering','routine','damage'].every(k=>object(d[k]))&&
  Array.isArray(d.damage.fires)&&Number.isFinite(d.damage.health)&&Array.isArray(d.fleetHistory)&&
  Array.isArray(d.voyage.ships)&&Array.isArray(d.rescue.tasks)&&
  ['off','done','depart'].includes(d.fte.stage)&&Number.isInteger(d.passage.stage)&&d.passage.stage>=0&&d.passage.stage<=4&&
  Array.isArray(d.passage.path)&&d.passage.path.length===d.passage.stage+1;
}
// Keep objects and arrays already captured by simulation closures alive.
function hydrate(target,source){
 if(Array.isArray(target)&&Array.isArray(source))target.length=source.length;
 for(const key of Object.keys(target))if(!(key in source)&&typeof target[key]!=='function')delete target[key];
 for(const [key,value]of Object.entries(source)){
  if(['__proto__','prototype','constructor'].includes(key))throw Error('invalid checkpoint key');
  if(value&&typeof value==='object'){
   if(!target[key]||typeof target[key]!=='object'||Array.isArray(target[key])!==Array.isArray(value))target[key]=Array.isArray(value)?[]:{};
   hydrate(target[key],value);
  }else if(typeof target[key]!=='function')target[key]=value;
 }
 return target;
}
function create({storage,capture,apply,notify=()=>{}}){
 let latest=null,error='';
 try{const raw=storage.getItem(KEY);if(raw){const s=JSON.parse(raw);if(!valid(s))throw Error('invalid checkpoint');latest=s;}}
 catch(e){error='出航存档无法读取，未载入损坏记录。';notify(error);}
 function save(port){
  try{
   const next={version:1,port,savedAt:new Date().toISOString(),data:clone(capture())};
   if(!valid(next))throw Error('invalid departure state');
   const raw=JSON.stringify(next);storage.setItem(KEY,raw);
   if(storage.getItem(KEY)!==raw)throw Error('checkpoint readback failed');
   latest=next;error='';return true;
  }catch(e){error='出航存档未能保存，请允许浏览器本地存储或释放空间后再次离港。';notify(error);return false;}
 }
 function restore(){if(!latest)return false;apply(clone(latest.data));return true;}
 return {save,restore,get available(){return !!latest},get error(){return error},get info(){return latest?{port:latest.port,savedAt:latest.savedAt}:null}};
}
const api={KEY,valid,hydrate,create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckCheckpoint=api;
})(typeof window==='undefined'?globalThis:window);
