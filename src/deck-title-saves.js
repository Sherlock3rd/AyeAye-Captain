/* A berth is a restorable point, not a live snapshot of a running voyage.
 * Keep the existing active save key so old games and wreck recovery still work. */
(function(root){
'use strict';
const C=root.DeckCheckpoint||require('./deck-checkpoint.js');
const Passage=root.DeckPassage||require('./deck-passage.js');
const Ships=root.DeckShips||require('./deck-ships.js');
const Adventure=root.DeckAdventure||require('./deck-adventure.js');
const {KEY,CATCH_KEY,HISTORY_KEY,RECOVERY_KEY}=C;
const LIMIT=3;
const unavailable='无法读取浏览器存档。本次可临时游玩，进度不会保存。';
const unchanged='存档切换失败，原记录已保留。请检查浏览器存储权限和可用空间。';
const read=(storage,key)=>storage.getItem(key)??null;
const success=()=>({ok:true,error:''});
const failure=error=>({ok:false,error});

// Store the original strings, including pre-migration saves. A damaged record
// never enters the playable list and is quarantined before any replacement.
function parse(raw,book){
 if(typeof raw!=='string'||(book!==null&&typeof book!=='string'))return null;
 try{
  const save=C.readDeparture(raw);
  return save?{raw,book,save}:null;
 }catch{return null;}
}
function state(storage){
 const raw=read(storage,KEY),book=read(storage,CATCH_KEY),history=read(storage,HISTORY_KEY);
 const active=parse(raw,book),previous=[],bad={};
 if(raw!==null&&!active)Object.assign(bad,{raw,book});
 if(history!==null){
  try{
   const records=JSON.parse(history);
   if(!Array.isArray(records)||records.length>LIMIT)throw Error('invalid history');
   for(const row of records){
    const old=parse(row?.raw,row?.book);
    if(!old)bad.history=history;
    else if(old.raw!==raw&&!previous.some(p=>p.raw===old.raw))previous.push(old);
   }
  }catch{bad.history=history;}
 }
 return {raw,book,active,previous,bad};
}

// Backups are written and checked before replacing the active game. Undo
// partial writes in reverse order, and detect silent failures as well.
function transact(storage,changes){
 const previous=[];
 function put(key,value){
  if(value===null)storage.removeItem(key);
  else storage.setItem(key,value);
  if(read(storage,key)!==value)throw Error('storage readback failed');
 }
 try{
  for(const [key,value] of changes){
   const old=read(storage,key);
   if(old===value)continue;
   previous.push([key,old]);
   put(key,value);
  }
 }catch{
  for(const [key,old] of previous.reverse()){
   try{if(read(storage,key)!==old)put(key,old);}
   catch{throw Error('浏览器无法还原全部记录，请保留本页并检查本地存储权限。');}
  }
  throw Error(unchanged);
 }
}
function replace(storage,s,next,automatic=false){
 const changes=[],history=s.previous.filter(p=>p.raw!==next?.raw);
 if(s.active&&s.active.raw!==next?.raw){
  // During a voyage the journal may already contain newer catches. Archive
  // the previous berth with its own book, not the next voyage's fish.
  const book=automatic?JSON.stringify(s.active.save.data.life.collection||{}):s.book;
  history.unshift({raw:s.raw,book});
 }else if(!s.active&&s.book!==null&&!automatic){
  s.bad.book=s.book;
 }
 if(Object.keys(s.bad).length){
  const recovery=JSON.stringify(s.bad),old=read(storage,RECOVERY_KEY);
  if(old!==null&&old!==recovery)throw Error('已有无法读取的备份。为保护原记录，未更改存档。');
  changes.push([RECOVERY_KEY,recovery]);
 }
 const rows=history.slice(0,LIMIT).map(({raw,book})=>({raw,book}));
 if(rows.length||s.bad.history!==undefined)changes.push([HISTORY_KEY,JSON.stringify(rows)]);
 else if(s.previous.length)changes.push([HISTORY_KEY,null]);
 if(!automatic)changes.push([CATCH_KEY,next?.book??null]);
 changes.push([KEY,next?.raw??null]);
 transact(storage,changes);
}
// Only a successful departure rotates the list. Tutorial flags and salvage
// receipts continue to update the active checkpoint in place.
function saveDeparture(storage,raw){replace(storage,state(storage),{raw},true);}
function restoreBook(storage,life){
 // The catch journal is also written between berths. Preserve discoveries
 // made since the last checkpoint without crediting the corresponding cargo.
 try{
  const book=Adventure.cleanBook(JSON.parse(read(storage,CATCH_KEY)||'{}'));
  for(const [id,record] of Object.entries(book)){
   if(!life.collection)life.collection={};
   if(!life.collection[id]||record.count>life.collection[id].count)life.collection[id]=record;
  }
 }catch{} // An unreadable journal must not make a valid departure unloadable.
}
function browserStorage(){
 // The embedded lab, direct encounters and arena are disposable rehearsals.
 // Never expose the parent's save list in one of those documents.
 if(root.DeckSceneLab?.preview)throw Error('rehearsal');
 return root.localStorage;
}
function describe({data,port,savedAt}){
 const ship=data.ships.current;
 return {port,portName:Passage.byId(port).name,
  day:Number.isSafeInteger(data.life.day)?data.life.day:1,gold:data.ports.gold,
  ship,shipName:Ships.byId(ship).name,captainGender:data.captainGender==='female'?'female':'male',
  savedAt:typeof savedAt==='string'&&Number.isFinite(Date.parse(savedAt))?new Date(savedAt).toISOString():''};
}
function create(getStorage=browserStorage){
 let serial=0,handles=new Map();
 function scan(){
  const s=state(getStorage()),records=s.active?[s.active,...s.previous]:s.previous;
  const next=new Map();
  const list=records.map(row=>{
   // Re-read on every action. A stale selection cannot silently load the
   // record moved into its former slot by a different browser tab.
   const id=handles.get(row.raw)||'save-'+(++serial);
   next.set(row.raw,id);
   return {id,current:row===s.active,...describe(row.save)};
  });
  handles=next;
  const error=Object.keys(s.bad).length?'有存档无法读取。已保留原记录。':'';
  return {list,status:{available:list.length>0,hasProgress:s.raw!==null||s.book!==null,error}};
 }
 function list(){try{return scan().list;}catch{return [];}}
 function status(){
  try{return scan().status;}
  catch{return {available:false,hasProgress:false,error:unavailable};}
 }
 function change(id,fresh){
  let storage,s;
  try{storage=getStorage();s=state(storage);}
  catch{return fresh?{...success(),temporary:true}:failure(unavailable);}
  let selected;
  if(!fresh){
   if(!id)return failure('请选择一份可用存档。');
   if(s.active&&handles.get(s.raw)===id)return success();
   selected=s.previous.find(row=>handles.get(row.raw)===id);
   if(!selected)return failure('存档已变更，请重新选择。');
  }
  try{replace(storage,s,selected);return success();}
  catch(e){return failure(e.message||unchanged);}
 }
 // Manual slots hold complete, independent departures. Only an explicit
 // load rotates the active berth and switches the separate catch journal.
 function storeManual(key,raw){
  if(!C.MANUAL_KEYS.includes(key)||!C.readDeparture(raw))throw Error('无法保存当前进度。');
  transact(getStorage(),[[key,raw]]);
 }
 function activateManual(raw){
  const storage=getStorage(),s=state(storage),save=C.readDeparture(raw);
  if(!save)throw Error('无法读取这份手动存档。');
  const book=JSON.stringify(Adventure.cleanBook(save.data.life.collection));
  // If we have sailed from this exact slot, only the live journal may
  // differ. Preserve its later discoveries in the history copy, too.
  if(s.active&&s.raw===raw&&s.book!==null&&s.book!==book){
   restoreBook(storage,s.active.save.data.life);
   s.raw=JSON.stringify(s.active.save);
  }
  replace(storage,s,{raw,book});
 }
 return {list,status,load:id=>change(id,false),newGame:()=>change(null,true),saveDeparture,restoreBook,
  describe,storeManual,activateManual};
}
if(typeof module!=='undefined'&&module.exports)module.exports={create};
else root.DeckTitleSaves=create();
})(typeof window==='undefined'?globalThis:window);
