/* Per-hull manifests live beside the immutable wreck in fleetHistory.
   The only durable state is the manifest. Work tickets never leave this closure. */
(function(root){
'use strict';
const Goods=root.DeckGoods||(typeof require==='function'&&require('./deck-goods.js'));
const Grid=root.DeckStowage||(typeof require==='function'&&require('./deck-stowage.js'));
const Cargo=root.DeckCargo||(typeof require==='function'&&require('./deck-cargo.js'));
const Motion=root.DeckMotion||(typeof require==='function'&&require('./deck-motion.js'));
// Divers work from the anchorage. The swivel covers a cone measured
// from the muzzle, not a radius around the middle of the hull.
const range=.036*Motion.UNITS_PER_KNOT*3600,gunRange=.045*Motion.UNITS_PER_KNOT*3600;
const limit=kind=>kind==='surface'?gunRange:range;
const tables={
 A:[['timber',4],['ammo',6],['silk',1,'cargo',11]],
 B:[['cargo',1],['canvas',1],['pearl',1,'captain',5]],
 C:[['ammo',6],['bandage',1],['cargo',1,'gun',9]],
 D:[['ammo',6],['bandage',1],['bell',1,'gun',9]],
 K:[['ink',1],['shrimp',1]],
 J:[['pearl',1],['raw',1]]
};
// Only a new victory draws. One of twelve equally likely rows is saved
// per ship. The last three carry a locked chest (3 / 12 = 25%).
// A null row retains the vessel's usual surface stores.
const hauls=[
 null,
 [['cargo',1],['cotton',1]], [['rice',1],['wine',1]],
 [['rope',1],['cinnamon',1]], [['coffee',1],['tonic',1]], [['saltfish',1],['porcelain',1]],
 [['canvas',1],['sunMedal',1]], [['paper',1],['giltSextant',1]], [['silk',1],['tideBrooch',1]],
 [['cargo',1],['captainChest',1]], [['timber',4],['pilotChest',1]], [['bandage',1],['coralChest',1]]
];
function rows(m,adrift){
 const old=tables[m.table];
 if(m.v===1)return old;
 if(['K','J'].includes(m.table))return [old[0],[m.table==='K'?'krakenArm':'sharkMeat',1]];
 if(!Number.isInteger(m.roll)||m.roll<0||m.roll>=hauls.length)return null;
 const surface=hauls[m.roll]||old.slice(0,2);
 return adrift?surface:[...surface,old[2]];
}
function fill(m,adrift){
 m.slots=rows(m,adrift).map(([id,n,room,fixture],slot)=>
  ({slot,tier:tier(slot),id,n,...(room?{room,fixture}:{}),taken:false}));
 return m;
}
const roomNames={cargo:'货舱 · 货柜',captain:'船长室 · 首饰匣',gun:'炮舱 · 暗格'};
const beasts={kraken:{table:'K',name:'克拉肯'},giant:{table:'J',name:'烬鳃巨鲨'}};
const tier=i=>i===2?'cabin':'surface';
const position=r=>r.wreck||r.flotsam;
const gunHalf=110,rad=Math.PI/180;
const gunOrigin=s=>s.shipId==='cutter2'?132:321*(s.shipScale?.[0]||1);
function aim(s,r,slots){
 const p=position(r),h=(s.heading||0)*rad,c=Math.cos(h),t=Math.sin(h);
 const dn=p.north-s.north,de=p.east-s.east,origin=gunOrigin(s);
 const x=dn*c+de*t,z=de*c-dn*t;
 const picks=slots??remaining(r,'surface').map(q=>q.slot);
 // Subtend the individual lid eyes. A two-crate order is indivisible.
 const eyes=picks.map(i=>{
  const a=(i?1:-1)*.91+p.heading*rad-h;
  const dx=x+Math.cos(a)*26-origin,dz=z+Math.sin(a)*26;
  return {x:dx,z:dz,angle:Math.atan2(dz,dx)/rad,distance:Math.hypot(dx,dz)};
 });
 const far=eyes.some(q=>q.distance>gunRange+1e-8);
 const angle=Math.atan2(z,x-origin)/rad;
 // Broadside and slightly aft casts are legal. Sweep the muzzle over the
 // payout interval instead of clipping the arc to a forward half-plane.
 const travel=Math.max(0,s.speed||0)*Motion.UNITS_PER_KNOT*1.3;
 const small=s.shipId==='cutter2',bow=small?112:243*(s.shipScale?.[0]||1);
 const flank=small?54:76*(s.shipScale?.[2]||1);
 const ready=!!eyes.length&&!far&&eyes.every(q=>{
  const along=Math.max(0,Math.min(travel,q.x));
  return Math.abs(q.angle)<=gunHalf+1e-8&&Math.hypot(q.x-along,q.z)>=36&&
   (origin+q.x>bow+22||Math.abs(q.z)>flank);
 });
 return {x,z,eyes,angle,side:z<0?-1:1,half:gunHalf,origin,range:gunRange,ready,far};
}
const validBeast=r=>{
 const p=r?.flotsam,kind=p?.kind;
 return !!p&&!r.wreck&&r.result==='defeated'&&Object.hasOwn(beasts,kind)&&
  r.salvage?.table===beasts[kind].table&&r.salvage?.battleId===r.worldId&&
  r.worldId===kind+'-'+p.leg&&Number.isSafeInteger(p.leg)&&p.leg>0&&
  [p.north,p.east,p.heading].every(Number.isFinite);
};
const validId=id=>typeof id==='string'&&/^(gate|patrol)-[1-9]\d{0,12}$/.test(id);
const validWreck=r=>r?.result==='sunk'&&validId(r.worldId)&&r.wreck&&
 [r.wreck.north,r.wreck.east,r.wreck.heading].every(Number.isFinite);
const validCapture=r=>r?.result==='captured'&&validId(r.worldId)&&!r.wreck&&r.flotsam?.kind==='captured'&&
 [r.flotsam.north,r.flotsam.east,r.flotsam.heading].every(Number.isFinite);
const remaining=(r,kind)=>r.salvage.slots.filter(q=>!q.taken&&(!kind||q.tier===kind));
const dist=(s,r)=>Math.hypot(s.north-position(r).north,s.east-position(r).east);
const unit=q=>q.n+' '+Goods.get(q.id).unit;
const boxName=key=>key==='main'?'主仓':Grid.boxes[key].name;
function manifest(r,foe,group,rare,random){
 const bones=r.wreck?.kind==='skeleton';
 const table=bones?(rare?'D':'C'):Number(r.worldId.split('-')[1])%2?'B':'A';
 const name=(foe.name||'沉船').slice(0,40)+(foe.squad?.count>1?' · '+foe.ordinal+' 号舰':'');
 const roll=Math.floor(random()*hauls.length);
 return fill({v:2,battleId:group,name,table,roll},!!r.flotsam);
}
// A damaged or older entry never becomes a fresh roll. Keep its geometry and
// the rest of the voyage readable. Validate all fields used to load a prize.
function valid(r){
 const m=r?.salvage;
 if(!m||![1,2].includes(m.v)||typeof m.name!=='string'||!m.name||m.name.length>60||
   !Object.hasOwn(tables,m.table)||!Array.isArray(m.slots))return false;
 if(!validBeast(r)){
  if(!(validWreck(r)&&!r.flotsam||m.v===2&&validCapture(r))||
   !validId(m.battleId)||!['A','B','C','D'].includes(m.table)||
   (r.wreck?.kind==='skeleton')!==['C','D'].includes(m.table))return false;
 }
 const expected=rows(m,!!r.flotsam);
 return !!expected&&m.slots.length===expected.length&&expected.every(([id,n,room,fixture],slot)=>{
  const q=m.slots[slot],g=Goods.get(id);
  return q?.slot===slot&&q.tier===tier(slot)&&q.id===id&&q.n===n&&n<=(g.capacity||1)&&
    q.room===room&&q.fixture===fixture&&typeof q.taken==='boolean'&&
    (q.bin===undefined||q.taken&&(q.bin==='main'||q.bin===Cargo.binFor(id)&&!g.illegal));
 });
}
function recoverable(history){
 const seen=new Set(),conflicts=new Set();
 for(const r of history)if(typeof r?.worldId==='string'){
  if(seen.has(r.worldId))conflicts.add(r.worldId);
  seen.add(r.worldId);
 }
 return history.filter(r=>valid(r)&&!conflicts.has(r.worldId));
}
// Use exactly the same rectangles, rotations, and whole-object placements
// for the estimate and the receipt. Partial contents from two boxes cannot mix.
function quote(cargo,items,base=cargo.hold.bins){
 let bins=base;
 const fit=[],miss=[],lines=[],places=[];
 for(const q of items){
  const {id,n}=q,g=Goods.get(id),line={id,n},box=Cargo.binFor(id);
  if(g.capacity)for(const key of box?[box,'main']:['main']){
   const i=bins[key].findIndex(c=>c?.id===id&&c.value+n<=g.capacity);
   if(i!==-1){line.placement={to:key+':'+i};break;}
  }
  const trial=cargo.packOrder([line],bins);
  if(!trial){miss.push(q);continue;}
  const p=trial.placements[0],key=p.to.split(':')[0];
  fit.push(q);places.push({key,merge:!!line.placement,rot:!!p.rot});
  lines.push({id,n,placement:p});bins=trial.bins;
 }
 return {bins,fit,miss,lines,places,used:Grid.used(bins.main)-Grid.used(base.main)};
}
function create({duel,voyage,life,motion,ports,journal,orders,flood,enabled,zone,random=Math.random,exclusive=()=>false,emit=()=>{}}){
 const s=motion.state,history=duel.history,cargo=life.cargo;
 let previous=null,cache=[],length=-1,pending=[],ticket=null,arrival=null,version=0;
 const drift=()=>Array.isArray(voyage.state.flotsam)?voyage.state.flotsam:[];
 function reload(){
  cache=recoverable([...history,...drift()]);length=history.length+drift().length;version++;
 }
 function list(){
  if(length!==history.length+drift().length)reload();
  return pending.length?cache.filter(r=>!pending.includes(r)):cache;
 }
 const open=r=>list().includes(r)&&valid(r);
 function combat(){
  return duel.all.some(d=>d.state.active)||voyage.state.ships.some(e=>e.squad&&e.status==='patrol');
 }
 function safe(){
  return enabled()&&!combat()&&!s.docked&&ports.state.phase==='sailing'&&!s.fteOcean&&!flood.sinking&&!flood.sunk&&!exclusive();
 }
 function note(record,q){
  if(!enabled()||q.practice||s.fteOcean||record.salvageBattle||!validId(record.worldId)||!q.foe||
     !voyage.state.ships.some(v=>v.id===record.worldId&&v.status==='engaged')||
     history.some(r=>r!==record&&r.worldId===record.worldId))return;
  const battleId=pending[0]?.worldId||record.worldId;
  record.salvageBattle=battleId;pending.push(record);
  // A boarded ship has no sunken hull to dive into. Its loose freight
  // drifts at the point of capture, with the same chance of a chest.
  if(record.result==='captured'&&!record.wreck){
   const {north,east,heading}=q.foe;
   if(![north,east,heading].every(Number.isFinite))return;
   record.flotsam={kind:'captured',north,east,heading};
  }else if(!validWreck(record))return;
  const rare=!!zone&&record.site===zone&&q.foe.ordinal===1&&q.foe.squad?.count===3&&
      !history.some(r=>r.salvage?.table==='D');
  record.salvage=manifest(record,q.foe,battleId,rare,random);
 }
 // Sea monsters do not count as ships for contracts. Capture one surface
 // find per encounter leg and keep it with the same voyage checkpoint.
 function monster(kind,k,where){
  const leg=journal.passage?.state.leg;
  if(!Object.hasOwn(beasts,kind)||!enabled()||!leg||!k||k.practice||k.scripted||k.active||
    s.fteOcean||s.docked||flood.sinking||flood.sunk||voyage.state.flotsam!==undefined&&!Array.isArray(voyage.state.flotsam))return false;
  if(kind==='kraken'?(k.result!=='escaped'||k.alive!==0||!leg.krakenSeen):
    (k.result!=='defeated'||!k.run?.hit||!leg.giantSeen))return false;
  const {table,name}=beasts[kind],id=kind+'-'+leg.serial;
  if(drift().some(r=>r?.worldId===id))return false;
  const r={worldId:id,result:'defeated',flotsam:{kind,leg:leg.serial,north:where?.north,east:where?.east,heading:s.heading},
   salvage:fill({v:2,battleId:id,name,table},true)};
  if(!valid(r))return false;
  (voyage.state.flotsam??=[]).push(r);reload();
  const event=journal.state.days.find(d=>d.day===life.state.day)?.events.at(-1);
  if(event?.kind==='combat'){event.salvageBattle=id;event.salvageText=event.text;}
  report(id);emit('found',{records:[r]});return true;
 }
 function report(id){
  const records=history.filter(r=>r.salvageBattle===id),wins=records.filter(r=>r.result==='sunk').length;
  const beast=drift().find(r=>r?.worldId===id);
  if(beast)records.push(beast);
  const boarded=records.filter(r=>r.result==='captured').length;
  const escaped=records.filter(r=>['escape','lost'].includes(r.result)).length;
  const failed=records.some(r=>['wreck','overrun'].includes(r.result));
  const count=records.reduce((n,r)=>n+(valid(r)?r.salvage.slots.filter(q=>q.taken).length:0),0);
  const summary=['海战结束',wins&&'击沉 '+wins+' 艘',boarded&&'俘获 '+boarded+' 艘',escaped&&'脱离 '+escaped+' 艘',
   failed&&'我方战败',count&&'已打捞 '+count+' 件'].filter(Boolean).join(' · ');
  const previous=journal.state.days.flatMap(d=>d.events).find(e=>e.salvageBattle===id);
  if(beast){
   if(previous)previous.text=(previous.salvageText||beast.salvage.name)+'　漂货已收 '+count+' / 2 件';
   return;
  }
  if(previous)previous.text=summary;
  else{
   journal.record(summary,'battle',id);
   const event=journal.state.days.find(d=>d.day===life.state.day)?.events.at(-1);
   if(event)event.salvageBattle=id;
  }
 }
 function finish(){
  const group=pending;pending=[];
  const defeat=flood.sinking||flood.sunk||group.some(r=>['wreck','overrun'].includes(r.result));
  if(defeat)for(const r of group){delete r.salvage;delete r.flotsam;}
  reload();
  report(group[0].worldId);
  const newWrecks=group.filter(r=>cache.includes(r));
  if(newWrecks.length)emit('found',{records:newWrecks});
 }
 // Surface range is a firing condition. Check against the gun's position
 // at launch until the tow finishes. A dive always uses today's anchorage.
 function reason(r,kind='surface',slots){
  if(!open(r))return '该残骸没有有效货单';
  if(!safe())return '请先安全脱战并回到航行状态';
  if(s.vortex)return '先驶离漩涡';
  if(kind==='surface'){
   if(ticket?.kind==='surface'&&ticket.r===r)return '';
   const target=aim(s,r,slots);
   if(!target.ready)return target.far?'超出锚枪射程':'漂货在船首扇区外';
   if(journal.gunBlocked?.(target))return '射线受阻';
   return '';
  }
  if(dist(s,r)>range)return '请驶近潜水点';
  if(s.speed>=.7||!s.anchored||orders.state.anchor||!orders.planned().anchor||journal.state.target)return '请先停船下锚';
  return '';
 }
 function cancel(why){
  if(arrival&&journal.state.target?.id==='salvage-'+arrival.r.worldId){
   if(arrival.kind==='surface')journal.endGunRun();
   else journal.cancel();
  }
  const job=ticket||arrival;
  ticket=arrival=null;
  if(job&&why)emit('cancel',{r:job.r,why});
  return !!job;
 }
 function selected(r,slots,kind){
  if(!slots?.length||new Set(slots).size!==slots.length)return null;
  const items=remaining(r,kind).filter(q=>slots.includes(q.slot));
  return items.length===slots.length&&!quote(cargo,items).miss.length?items:null;
 }
 // A manoeuvre can span a meal. Requote after a watched stock change,
 // but keep explicit rearrangements and stale holds as interruptions.
 function cargoStamp(){return {revision:cargo.revision,entry:life.state.ledger?.[0]};}
 function stale(work){
  if(work.revision===cargo.revision)return false;
  const entry=life.state.ledger?.[0];
  if(work.kind!=='surface'||!entry||entry===work.entry)return true;
  if(!selected(work.r,work.slots||work.items.map(q=>q.slot),work.kind))return true;
  Object.assign(work,cargoStamp());return false;
 }
 function steer(r,kind='surface',slots){
  if(!safe()||!open(r)||arrival||ticket||!remaining(r,kind).length||s.vortex)return false;
  const course=journal.state.target;
  if(kind==='surface'){
   slots=slots??remaining(r,kind).map(q=>q.slot);
   if(!reason(r,kind,slots))return hoist(r,slots);
   if(!selected(r,slots,kind))return false;
  }
  if(!journal.visitWreck(r,kind))return false;
  if(kind==='cabin'&&course&&!course.wreck)previous={...course};
  arrival={r,kind,until:s.time+240,slots:slots?.slice(),...cargoStamp()};
  return true;
 }
 function resume(){
  if(!safe()||ticket||arrival||s.vortex||orders.state.anchor)return false;
  if(journal.state.target)return true;
  if(previous){
   const target=previous;
   previous=null;
   if(journal.select(target))return true;
   return false;
  }
  if(orders.planned().anchor&&!orders.issue('weigh'))return false;
  return !!orders.planned().sail||orders.issue('sail50');
 }
 function reserve(r,slots,kind){
  if(ticket||arrival||reason(r,kind,slots))return null;
  const items=selected(r,slots,kind);
  if(!items)return null;
  const launch=kind==='surface'?{north:s.north,east:s.east,heading:s.heading,speed:s.speed,shipId:s.shipId,shipScale:s.shipScale?.slice()}:null;
  return ticket={r,items,kind,launch,...cargoStamp(),time:0,duration:launch?2+items.length:0};
 }
 function deposit(job){
  if(!job||ticket!==job)return null;
  const {r,items,kind}=job,blocked=reason(r,kind);
  ticket=null;
  if(blocked||!items.every(q=>remaining(r,kind).includes(q)))return null;
  if(stale(job))return null;
  const q=quote(cargo,items);
  if(q.miss.length||!cargo.receive(q.lines,'战后打捞 · '+r.salvage.name))return null;
  // No callbacks or asynchronous work between the whole-batch receipt and
  // the matching claim bits. A used ticket cannot commit a second time.
  items.forEach((item,i)=>{item.taken=true;item.bin=q.places[i].key;});
  version++;report(r.salvage.battleId);
  return {r,items,places:q.places,kind};
 }
 function hoist(r,slots){return !!reserve(r,slots,'surface');}
 function diveSite(r){
  if(!open(r)||!remaining(r,'cabin').length)return null;
  const q=r.salvage.slots[2];
  return {id:'salvage-'+r.worldId,name:r.salvage.name,kind:'wreck',
   prize:{worldId:r.worldId,room:q.room,fixture:q.fixture,key:q.id,n:q.n,name:Goods.get(q.id).name}};
 }
 function beginDive(site){
  const r=list().find(r=>r.worldId===site.prize?.worldId),prize=r&&diveSite(r)?.prize;
  if(!prize||site.id!=='salvage-'+r.worldId||!Object.keys(prize).every(k=>site.prize[k]===prize[k]))return null;
  return reserve(r,[2],'cabin');
 }
 function returnDive(job,kept){
  if(!job||job!==ticket||job.kind!=='cabin')return null;
  const q=job.items[0],item=kept[0];
  if(kept.length!==1||item?.id!==q.fixture||item.key!==q.id||item.n!==q.n){cancel();return null;}
  return deposit(job);
 }
 function tick(dt){
  if(pending.length&&!combat())finish();
  if(!ticket&&!arrival)return;
  if(!safe()||s.vortex){cancel('作业中止，未取走的货物仍留在原处。');return;}
  if(arrival){
   const {r,until,kind}=arrival;
   if(s.time>until){cancel('未抵达残骸，请手动驶近。');return;}
   if(journal.state.target&&journal.state.target.id!=='salvage-'+r.worldId){cancel('航向已更改。');return;}
   if(kind==='surface'){
    if(!journal.state.target){cancel('已取消靠近，未发射锚枪。');return;}
    if(!open(r)||stale(arrival)){cancel('货舱或清单已变化，请重新选货。');return;}
    if(journal.gunOverride?.()){cancel('已交还船舵，未发射锚枪。');return;}
    if(!reason(r,kind,arrival.slots)){
     const {slots}=arrival;
     journal.endGunRun();arrival=null;
     if(hoist(r,slots))emit('fired',{r});
     else emit('cancel',{r,why:'发射前已失去目标，请重新选货。'});
    }
   }else if(!journal.state.target){
    if(dist(s,r)>limit(kind)){cancel('已离开作业范围，请重新驶近。');return;}
    if(!orders.planned().anchor)orders.issue('anchor');
    if(!reason(r,kind)){arrival=null;journal.state.status='已停泊在'+r.salvage.name+'附近';emit('arrived',{r});}
   }
  }else if(ticket.kind==='surface'){
   if(!open(ticket.r)){cancel('漂货已失效，本批没有入舱。');return;}
   ticket.time+=dt;
   if(ticket.time+1e-8>=ticket.duration){
    const r=ticket.r,receipt=deposit(ticket);
    if(receipt)emit('received',receipt);
    else emit('cancel',{r,why:'货舱或清单发生变化，请重新试装。本批没有入舱。'});
   }
  }
 }
 function restore(){previous=ticket=arrival=null;pending=[];reload();}
 return {note,monster,tick,list,restore,safe,combat,reason,steer,resume,hoist,diveSite,beginDive,returnDive,cancel,
  get previous(){return previous;},get arrival(){return arrival;},get ticket(){return ticket;},get version(){return version;}};
}
const api={create,position,dist,range,gunRange,gunOrigin,gunHalf,aim,limit,roomNames,valid,remaining,recoverable,unit,boxName,quote};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckSalvage=api;
})(typeof window==='undefined'?globalThis:window);
