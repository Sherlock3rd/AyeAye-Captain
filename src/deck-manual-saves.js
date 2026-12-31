/* Manual saves are independent berths, never running simulations. */
(function(root){
'use strict';
const C=root.DeckCheckpoint||require('./deck-checkpoint.js');
const slots=C.MANUAL_KEYS;
const unavailable='无法访问本机存档，请检查浏览器存储权限。';
const damaged='存档损坏或版本不兼容，无法读取。';
const failure=error=>({ok:false,error}),success=()=>({ok:true,error:''});
function create(getStorage=()=>root.localStorage,archive=root.DeckTitleSaves||require('./deck-title-saves.js').create(getStorage)){
 const seen=new Map();
 function read(key){
  if(root.DeckSceneLab?.preview)throw Error('preview');
  return getStorage().getItem(key)??null;
 }
 function list(){
  return slots.map((key,i)=>{
   const row={slot:i+1,empty:false,valid:false,error:'',port:'',portName:'',day:0,gold:0,ship:'',shipName:'',savedAt:''};
   let raw;
   try{raw=read(key);seen.set(key,raw);}
   catch{seen.delete(key);return {...row,error:unavailable};}
   if(raw===null)return {...row,empty:true};
   try{
    const save=C.readDeparture(raw);
    if(save)return {...row,...archive.describe(save),valid:true};
   }catch{}
   return {...row,error:damaged};
  });
 }
 function action(slot,fn){
  if(!Number.isInteger(slot)||slot<1||slot>slots.length)return failure('请选择存档位置。');
  const key=slots[slot-1];
  let raw;
  try{raw=read(key);}catch{return failure(unavailable);}
  if(seen.has(key)&&seen.get(key)!==raw)return failure('存档已变更，请重新选择。');
  return fn(key,raw);
 }
 function save(slot,port,checkpoint){
  return action(slot,key=>{
   let raw;
   try{
    const record=checkpoint.snapshot(port),motion=record.data.motion;
    if(!Number.isFinite(motion.speed)||Math.abs(motion.speed)>=.2||motion.vortex)
     return failure('请在港口或岛屿停稳下锚再保存。');
    raw=JSON.stringify(record);
   }catch{return failure('当前进度无法保存，请在港口或岛屿停稳下锚后再试。');}
   try{archive.storeManual(key,raw);seen.set(key,raw);return success();}
   catch(e){return failure(e.message||unavailable);}
  });
 }
 function load(slot){
  return action(slot,(_,raw)=>{
   if(raw===null)return failure('这个位置还没有存档。');
   try{if(!C.readDeparture(raw))return failure(damaged);}
   catch{return failure(damaged);}
   try{archive.activateManual(raw);return success();}
   catch(e){return failure(e.message||unavailable);}
  });
 }
 return {list,save,load};
}
if(typeof module!=='undefined'&&module.exports)module.exports={create};
else root.DeckManualSaves=create();
})(typeof window==='undefined'?globalThis:window);
