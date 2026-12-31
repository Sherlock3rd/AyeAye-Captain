/* Departure checkpoints are committed before harbor state is changed. */
(function(root){
'use strict';
const Roster=root.DeckRoster||(typeof require==='function'&&require('./deck-roster.js'));
const First=root.DeckDiveFirst||(typeof require==='function'&&require('./deck-dive-first.js'));
const Tavern=root.DeckTavern||(typeof require==='function'&&require('./deck-tavern.js'));
const Stall=root.DeckStall||(typeof require==='function'&&require('./deck-stall.js'));
const DiveGear=root.DeckDiveGear||(typeof require==='function'&&require('./deck-dive-gear.js'));
const Provisions=root.DeckProvisions||(typeof require==='function'&&require('./deck-provisions.js'));
const Cargo=root.DeckCargo||(typeof require==='function'&&require('./deck-cargo.js'));
const Refit=root.DeckRefit||(typeof require==='function'&&require('./deck-refit.js'));
const Geometry=root.DeckHarborGeometry||(typeof require==='function'&&require('./deck-harbor-geometry.js'));
const Passage=root.DeckPassage||(typeof require==='function'&&require('./deck-passage.js'));
const Expeditions=root.DeckExpeditions||(typeof require==='function'&&require('./deck-expeditions.js'));
// Trial links share the game, but never read or replace the player's ordinary records.
const trialSuffix=new URLSearchParams(root.location?.search).get('fte')==='trial'?'-fte-trial':'';
const KEY='ayeaye-departure-v1'+trialSuffix,clone=value=>JSON.parse(JSON.stringify(value));
const CATCH_KEY='ayeaye-catch-journal-v1'+trialSuffix;
const LEGACY_HOLD_KEY='ayeaye-departure-before-grid-v2'+trialSuffix;
const HISTORY_KEY='ayeaye-departure-history-v1'+trialSuffix;
const RECOVERY_KEY='ayeaye-departure-recovery-v1'+trialSuffix;
const MANUAL_KEYS=Object.freeze([1,2,3].map(slot=>'ayeaye-manual-v1-'+slot+trialSuffix));
// Clear only this game's records. Preserve unrelated data on shared origins.
function resetAccount(storage){
 const keys=[KEY,CATCH_KEY,LEGACY_HOLD_KEY,HISTORY_KEY,RECOVERY_KEY,...MANUAL_KEYS],before=[];
 try{
  for(const key of keys)before.push([key,storage.getItem(key)]);
  for(const [key] of before)storage.removeItem(key);
  if(keys.some(key=>storage.getItem(key)!==null))throw Error('reset readback failed');
  return '';
 }catch{
  try{
   for(const [key,value] of before)if(value!==null&&storage.getItem(key)===null)storage.setItem(key,value);
   if(before.some(([key,value])=>storage.getItem(key)!==value))throw Error('reset rollback failed');
  }catch{return '无法确认存档状态，请检查浏览器的本地存储权限后重试。';}
  return '重置失败，未更改存档。请检查浏览器的本地存储权限。';
 }
}
// An optional island is a safe anchorage inside the current sea. Keep
// the entrance on the main trail and preserve the paid ration steps.
function validIsletStop(p,place,trail){
 const e=Passage.sourceOf(place.id),leg=p.leg;
 if(p.geography!==Passage.geography||p.stop!==place.id||!p.visits?.[place.id]||
    !e?.islands?.includes(place)||!leg?.locked||leg.id!==e.id||leg.returning||
    leg.serial!==p.serial||!Number.isSafeInteger(leg.serial)||leg.serial<=0||
    !Array.isArray(leg.seen)||!Number.isInteger(leg.spawned)||leg.spawned<0||leg.spawned>e.enemies)return false;
 const origin=leg.back?e.to:e.from,destination=leg.back?e.from:e.to;
 if(trail.at(-1)!==origin.id||leg.to!==destination.id||leg.back&&trail.at(-2)!==destination.id)return false;
 const bill=leg.stores;
 return !!bill&&['step','food','water','paidFood','paidWater','meals'].every(k=>Number.isSafeInteger(bill[k])&&bill[k]>=0)&&
  bill.step<=4&&bill.paidFood<=bill.food&&bill.paidWater<=bill.water;
}
function valid(s){
 if(!s||s.version!==1||!s.data)return false;
 const d=s.data;
 const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const safeTree=v=>v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v)||typeof v==='object'&&Object.entries(v).every(([k,x])=>!['__proto__','prototype','constructor'].includes(k)&&safeTree(x));
 const place=Passage.byId(s.port),path=d.passage?.path;
 if(!place||!Array.isArray(path))return false;
 if(d.passage.chart===2){
  const finds=d.passage.salvage?.[Passage.firstDive.id];
  if(finds!==undefined&&(!Array.isArray(finds)||finds.length>First.loot.length||
     new Set(finds).size!==finds.length||!finds.every(First.valid)))return false;
  if(d.ports?.missions?.some?.(m=>m?.firstSalvage)&&!object(d.passage.salvage))return false;
  const edition=d.passage.geography===Passage.geography?false:(d.passage.geography??3);
  const trail=Passage.restoredPath(d.passage);
  if(!Expeditions.valid(d.passage.jobs,edition)||!trail)return false;
  if(place.islet?!validIsletStop(d.passage,place,trail):trail.at(-1)!==s.port||d.passage.leg)return false;
 }else if(place.boat||d.passage.stage>4)return false;
 const stopped=place.boat?d.ports?.docked===null&&d.ports.phase==='sailing'&&
   !d.motion?.docked&&(Math.hypot(d.motion?.north-place.north,d.motion?.east-place.east)<place.r||!!Passage.previousStop(d,place)):
   d.ports?.docked===s.port&&d.ports.phase==='moored';
 return safeTree(s)&&stopped&&
  ['nemesis','brig8','cutter2'].includes(d.ships?.current)&&Array.isArray(d.crew)&&d.crew.length===16&&
  d.crew.every((c,i)=>c.id===i)&&Number.isFinite(d.motion?.north)&&Number.isFinite(d.motion?.east)&&
  d.motion.anchored===true&&object(d.flood)&&!d.flood.sinking&&Array.isArray(d.flood.water)&&d.flood.water.length===5&&Array.isArray(d.modules)&&d.modules.length===30&&
  object(d.life?.stock)&&Provisions.validMess(d.life)&&Object.values(d.life.stock).every(n=>Number.isSafeInteger(n)&&n>=0)&&
  (d.life.hold===undefined?!!Cargo.legacyStock(d.life.stock):Cargo.valid(d.life.hold,d.life.stock))&&Number.isFinite(d.ports.gold)&&DiveGear.valid(d.ports.diveGear)&&
  Stall.valid(d.ports.stall)&&Refit.valid(d.ports)&&Tavern.valid(d.ports.marketLetters,d.life.day,d.life.seconds)&&
  ['journal','passage','voyage','fte','rescue','systems','wind','steering','routine','damage'].every(k=>object(d[k]))&&
  Array.isArray(d.damage.fires)&&Array.isArray(d.fleetHistory)&&
  Array.isArray(d.voyage.ships)&&Array.isArray(d.rescue.tasks)&&
  ['off','done','depart'].includes(d.fte.stage)&&Number.isInteger(d.passage.stage)&&d.passage.stage>=0&&d.passage.stage<Passage.stages.length&&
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
// Old departure records may contain a superseded aggregate alongside
// their actual boards, fires and water. Drop it only on the local copy.
function normalize(s){
 if(!valid(s))throw Error('invalid departure state');
 Roster.refreshCast(s.data.crew);
 // An island checkpoint may still carry an autonomous walk to a retired
 // net or a descent from it. IDs are reused, so identify the old geometry.
 const {routine,rescue,crew}=s.data;
 for(const c of crew){
  const t=rescue.tasks[c.id];
  // Pet rendezvous live in a runtime job map. The cat and callback do not
  // survive a reload, so retire only that autonomous walk on the saved copy.
  if(c.petInteraction){
   delete c.petInteraction;
   if(t?.kind==='pet'&&c.autonomousOrder&&!c.captainOrder&&!t.injured){
    c.ordered=c.autonomousOrder=false;
    if(c.climbing&&c.path?.length)c.path.length=1;
    else {c.path=[];c.moving=false;}
    Object.assign(t,{kind:'patrol',working:false,reason:'岗位值守',action:'自主巡视',targetId:null,progress:0});
    delete t.x;delete t.z;delete t.deck;
   }
  }
  const oldRest=t?.kind==='rest'&&t.deck===0&&t.x===350&&Math.abs(t.z)===24;
  const comingDown=Array.isArray(routine.descents)&&routine.descents.some(d=>
   d.id===c.id&&d.x===358&&Math.abs(d.z)===31&&d.landing);
  if(!oldRest&&!comingDown)continue;
  if(comingDown){
   routine.descents=routine.descents.filter(d=>d.id!==c.id);
   delete c.aerialReturn;
  }
  if(c.captainOrder||t?.injured||(!oldRest&&t?.kind!=='descend'))continue;
  c.ordered=c.autonomousOrder=false;
  // Finish an in-progress stair crossing before resuming the ordinary watch.
  if(c.climbing&&c.path?.length)c.path.length=1;
  else {c.path=[];c.moving=false;}
  Object.assign(t,{kind:'patrol',working:false,reason:'岗位值守',action:'自主巡视',targetId:null,progress:0});
  delete t.x;delete t.z;delete t.deck;
 }
 s.data.motion.shipId=s.data.ships.current;
 Refit.normalize(s.data.ports,s.data.ships.current);
 Passage.relocate(s.data,Passage.byId(s.port));
 delete s.data.damage.health;delete s.data.damage.hp;
 // Previous saves carried the old hourly illness default in crew state.
 if(s.data.routine.illnessChance===.035)s.data.routine.illnessChance=Provisions.illnessChance;
 return s;
}
// The title screen must offer only checkpoints that the game itself can restore.
// Migrations operate on a parsed copy. A hold that would lose cargo is never loaded.
function readDeparture(raw){
 const loaded=JSON.parse(raw),life=loaded?.data?.life;
 if(loaded?.version===1&&life?.hold&&life.hold.gridVersion!==Cargo.GRID_VERSION){
  let overflow=false;
  const upgraded=Cargo.migrate(life.hold,()=>{overflow=true;});
  if(overflow)return null;
  if(upgraded)life.hold=upgraded;
 }
 Passage.updatePreviewMooring(loaded);
 // A valid old berth may now be occupied by a floating dock. Resolve it
 // before physics can push the ship outside trading range. Leave every
 // clear offset intact, and never rewrite the stored record on read.
 const save=normalize(loaded),place=Passage.byId(save.port),ship=save.data.motion;
 if(place.boat&&Geometry.shipHits(ship).some(id=>id.startsWith('float-'+place.id+'-'))){
  ship.north=place.north;ship.east=place.east;
 }
 return save;
}
function create({storage,capture,apply,notify=()=>{},archive=root.DeckTitleSaves}){
 let latest=null,error='',legacy='';
 try{
  const raw=storage.getItem(KEY);
  if(raw){
   latest=readDeparture(raw);
   if(!latest){
    legacy=raw;
    error='旧货舱按单件摆放后空间不足，未载入。原存档已保留。';notify(error);
   }else archive?.restoreBook(storage,latest.data.life);
  }
 }
 catch(e){error='出航存档无法读取，未载入损坏记录。';notify(error);}
 function snapshot(port){
  return normalize({version:1,port,savedAt:new Date().toISOString(),data:clone(capture())});
 }
 function save(port){
  // Never replace an unrepresentable old cargo hold unless a byte-for-byte
  // copy is safely in local storage. An existing different backup wins.
  if(legacy){
   try{
    if(storage.getItem(LEGACY_HOLD_KEY)===null)storage.setItem(LEGACY_HOLD_KEY,legacy);
    if(storage.getItem(LEGACY_HOLD_KEY)!==legacy)throw Error('backup readback failed');
    legacy='';
   }catch{
    error='旧货舱存档无法备份，已停止覆盖。请检查浏览器本地存储空间。';notify(error);return false;
   }
  }
  try{
   const next=snapshot(port);
   const raw=JSON.stringify(next);
   if(archive)archive.saveDeparture(storage,raw);
   else{
    storage.setItem(KEY,raw);
    if(storage.getItem(KEY)!==raw)throw Error('checkpoint readback failed');
   }
   latest=next;error='';return true;
  }catch(e){error='出航存档未能保存，请允许浏览器本地存储或释放空间后再次离港。';notify(error);return false;}
 }
 function restore(){if(!latest)return false;apply(clone(latest.data));return true;}
 // Keep the departure snapshot intact. Only the completed lesson survives
 // a reload or sinking before the next port, and a new account resets both.
 function completeLesson(key){
  if(!latest||latest.data.fte[key])return;
  try{
   const next=clone(latest);next.data.fte[key]=true;
   storage.setItem(KEY,JSON.stringify(next));latest=next;
  }catch(e){notify('引导进度未能保存。');}
 }
 // Keep the actual first recovery together with its one-off tutorial lead.
 // A wreck still restores the last berth, never the transient dive or the
 // whole at-sea hold. Apply only the actual receipt, once, from either diver.
 function rememberSalvage(site,stored){
  const id=Passage.firstDive.id,d=latest?.data;
  if(site.id!==id||!d?.ports.missions?.some(m=>m.firstSalvage&&m.status==='active'&&m.id==='fish')||
     d.passage.salvage[id]?.length)return false;
  const receipt=First.receipt(stored);
  if(!receipt)return false;
  try{
   const next=clone(latest),{life,passage}=next.data;
   const temp={stock:{},ledger:life.ledger,day:life.day,seconds:life.seconds};
   const hold=Cargo.create(temp);
   temp.hold=life.hold;hold.restore();
   if(!hold.exchange(receipt.goods,site.name+'潜水回收'))throw Error('departure hold full');
   life.hold=temp.hold;passage.salvage[id]=receipt.ids;
   const raw=JSON.stringify(normalize(next));
   storage.setItem(KEY,raw);
   if(storage.getItem(KEY)!==raw)throw Error('salvage readback failed');
   latest=next;return true;
  }catch(e){notify('收获已入舱，未能写入出航存档。请到下一港保存进度。');return false;}
 }
 return {save,snapshot,restore,rememberSalvage,
  completeYard:()=>completeLesson('yardDone'),completeRestock:()=>completeLesson('restockDone'),
  completeGalley:()=>completeLesson('galleyDone'),completeEncounter:()=>completeLesson('encounterDone'),completeChart:()=>completeLesson('chartDone'),get available(){return !!latest},get error(){return error},get info(){return latest?{port:latest.port,savedAt:latest.savedAt}:null}};
}
const api={KEY,CATCH_KEY,LEGACY_HOLD_KEY,HISTORY_KEY,RECOVERY_KEY,MANUAL_KEYS,resetAccount,valid,hydrate,readDeparture,create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckCheckpoint=api;
})(typeof window==='undefined'?globalThis:window);
