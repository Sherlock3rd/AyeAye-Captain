/* Harbor economy and contracts operate on existing simulation systems. */
(function(root){
'use strict';
const Refit=root.DeckRefit||(typeof require==='function'&&require('./deck-refit.js'));
const Passage=root.DeckPassage||(typeof require==='function'&&require('./deck-passage.js'));
const Expeditions=root.DeckExpeditions||(typeof require==='function'&&require('./deck-expeditions.js'));
const W=root.DeckWorld||(typeof require==='function'&&require('./deck-world.js'));
const Pilot=root.DeckBerthing||(typeof require==='function'&&require('./deck-berthing.js'));
const Geometry=root.DeckHarborGeometry||(typeof require==='function'&&require('./deck-harbor-geometry.js'));
const dockingRange=500;
const Trade=root.DeckTrade||(typeof require==='function'&&require('./deck-trade.js'));
const {goods}=Trade;
const Tavern=root.DeckTavern||(typeof require==='function'&&require('./deck-tavern.js'));
const DiveGear=root.DeckDiveGear||(typeof require==='function'&&require('./deck-dive-gear.js'));
const P=root.DeckProvisions||(typeof require==='function'&&require('./deck-provisions.js'));
const offers=[{id:'fish',name:'银鳞渔场的鲜鱼',reward:300,description:'到银鳞渔场下锚，和船员钓满 3 尾鱼。钓齐后直接导航到铁湾港，沿途经过双灯海峡。',enemies:1},{id:'passengers',name:'三位远行的旅客',reward:320,description:'载 3 名旅客平安抵达铁湾港。',enemies:1},{id:'cargo',name:'封蜡下的贵重货箱',reward:650,description:'运送 10 箱封存货前往铁湾港，留心海上的劫掠船。',enemies:5},{id:'pirates',name:'清剿黑鳍海盗团',reward:800,description:'前往黑帆锚地，击沉或俘获 3 艘目标船，到铁湾港交付。',enemies:3}];
function commission(offer,from,run,seenCatch=0){
 const {id}=offer;
 const target=id==='fish'?W.targets.fish:id==='pirates'?W.targets.pirate:W.ports.find(p=>p.id!==from);
 return {...offer,run,status:'active',from,to:target.id,target,spawned:0,shipIds:[],defeated:[],
  caught:0,crewCaught:0,captainCaught:0,seenCatch,passengers:id==='passengers'?3:0,sealed:id==='cargo'?10:0};
}
function create({motion,helm,life,journal,orders,voyage,duel,flood,sim,rescue,systems,damage,flooding,crewChanges=false,onPersonnel=()=>{},notify=()=>{},random=()=>Math.random()}){
 const Roster=root.DeckRoster||(typeof require==='function'&&require('./deck-roster.js'));
 const Motion=root.DeckMotion||(typeof require==='function'&&require('./deck-motion.js'));
 let api;
 const service=key=>!api?.locationGate||api.locationGate(key);
 const state={docked:'a',phase:'moored',berth:null,gold:900,missions:[],completed:[],serial:0,markets:{},message:'已系泊晨潮港，欢迎上岸整备。'};
 Refit.normalize(state);
 // Legacy single-contract access remains a view of the first contract.
 Object.defineProperty(state,'mission',{get:()=>state.missions[0]||null,set:value=>{state.missions=value?[value]:[];},configurable:true});
 const salvageDue=()=>journal.passage?.firstSalvage()==='pending';
 const contracts=()=>state.missions,findMission=id=>id==null?state.mission:state.missions.find(m=>m.id===id),syncHunt=()=>{
  const m=findMission('fish'),s=motion.state,active=m?.status==='active';
  voyage.state.reserveFishing=active;
  voyage.state.reserveHunt=state.missions.some(m=>m.id==='pirates'&&m.status==='active');
  const atGround=active&&!salvageDue()&&m.caught<3&&!state.docked&&!combat()&&state.phase==='sailing'&&W.dist(s,W.targets.fish)<=W.targets.fish.r;
  const freeSpot=!active&&journal.passage?.siteHere();
  const freeWatch=freeSpot?.kind==='fish'&&!state.docked&&!combat()&&!journal.state?.target&&state.phase==='sailing';
  s.fishWatch=s.anchored&&!busyAnchor()?(atGround?m.run:freeWatch?freeSpot.id:null):null;
  s.fishNeeded=atGround?3-m.caught:0;
  s.fishDrift=!!(atGround&&!s.anchored&&!journal.state?.target&&!s.harborHold);
 };
 const bad=text=>{state.message=text;notify(text);return false},log=(text,kind,entry=text)=>{state.message=text;if(kind)journal.record(entry,kind);notify(text);return true},combat=()=>duel.all.some(d=>d.state.active&&!d.state.result),safe=()=>!!state.docked&&!combat()&&!flood.sinking;
 const port=()=>W.ports.find(p=>p.id===state.docked),nearest=()=>[...W.ports].sort((a,b)=>W.dist(a,motion.state)-W.dist(b,motion.state))[0];
 function moor(p){state.docked=p.id;motion.state.docked=true;journal.cancel();if(orders.reset)orders.reset();else orders.cancelQueue();Object.assign(motion.state,{north:p.north+(state.fleetOffset||0),east:p.east,speed:0,sail:0,targetSail:0,anchored:true});}
 moor(W.ports[0]);
 const busyAnchor=()=>!!orders.state?.anchor||['anchor','weigh'].includes(orders.state?.pending)||(orders.state?.queue||[]).some(k=>['anchor','weigh'].includes(k));
 function canDock(){if(journal.passage?.pending()||salvageDue()&&nearest().id==='b')return false;if(journal.passage&&nearest().id!==journal.passage.dockable())return false;return !state.docked&&state.phase==='sailing'&&!busyAnchor()&&!combat()&&!flood.sinking&&W.dist(nearest(),motion.state)<=dockingRange&&!Geometry.shipHits(motion.state).length;}
 function dock(){
  if(!canDock())return bad('请靠近港口至引航范围，交战或作业中不能申请停靠。');
  const p=nearest(),{north,east,heading}=motion.state,pilot=Pilot.plan({north,east,heading},{...p,heading:0});
  if(!pilot)return bad('当前船位没有安全的平移靠泊路线，请驶向外侧开阔水域后重新申请。');
  journal.cancel();orders.cancelQueue();
  state.phase='approaching';state.berth=p.id;state.pilot=pilot;state.pilotDistance=0;state.pilotTime=0;
  motion.state.harborHold=true;motion.setSail(0);
  helm?.release(false);
  if(motion.state.fteStage!=='approach')orders.issue('sail0');
  if(motion.state.anchored)orders.issue('weigh');
  return log('引航员已接管，收帆并平移靠入'+p.name+'泊位；到位后抛锚，锚落定才可下船。');
 }
 function leave(){
  if(sim.crew.some(c=>c.portAway&&!c.ashore))return bad('船员仍在岸上，请先召回全员。');
  if(!safe())return bad('当前不能离港。');
  if(sim.crew.filter(c=>!c.ashore&&!rescue.state.tasks[c.id]?.injured).length<(api.minCrew||6))return bad('健康船员不足，当前船只不能离港。');
  if(api.beforeLeave&&api.beforeLeave(state.docked)===false)return bad('出航存档未保存，船只保持停靠。请允许浏览器本地存储或释放空间后重试。');
  journal.passage?.depart(state.docked);
  state.docked=null;motion.state.docked=false;state.phase='weighing';state.berth=null;
  journal.cancel();orders.issue('weigh');return log('全员已登船，'+(api.beforeLeave?'出航存档已保存；':'')+'绞盘收锚，收妥后等待船长选择航行地点。');
 }
 function cancelApproach(){if(state.phase!=='approaching')return;state.phase='sailing';state.berth=null;state.pilot=null;motion.state.harborHold=false;log('已取消港口引航。');}
 function authorizeNavigation(point){
  if(state.docked||state.phase==='weighing')return bad('请先召回全员并完成绞盘收锚，再选择航行地点。');
  if(['approaching','berthing','anchoring'].includes(state.phase))return bad('引航员正在自动靠泊，请等待靠泊完成。');
  if(state.phase==='awaiting'){
   const {north,east,heading}=motion.state;
   const pilot=Pilot.depart({north,east,heading},nearest(),point);
   if(!pilot)return bad('离港航道没有足够净空，请保持待命。');
   state.phase='departing';state.departure=pilot;state.departureDistance=0;motion.state.harborHold=true;
  }
  return true;
 }
 function maneuver(dt){
  if(!['departing','berthing'].includes(state.phase))motion.state.pilotSpeed=0;
  const pilotMove=(next,travel)=>{
   const s=motion.state,dn=next.north-s.north,de=next.east-s.east,a=s.windTurn||0;
   s.travel+=travel;s.distance+=Motion.nauticalMiles(travel);
   s.waveX+=dn*Math.cos(a)+de*Math.sin(a);s.waveZ+=de*Math.cos(a)-dn*Math.sin(a);
   Object.assign(s,next,{speed:travel/dt/Motion.UNITS_PER_KNOT,pilotSpeed:travel/dt/Motion.UNITS_PER_KNOT});
  };
  if(state.phase==='departing'){
   if(!(dt>0))return;
   if(combat()||flood.sinking){state.phase='sailing';motion.state.harborHold=false;return;}
   // The pilot casts off immediately. As the crew hoist canvas the ship
   // accelerates along the checked curve, without a second physics move.
   const s=motion.state,remaining=state.departure.total-state.departureDistance;
   const way=Math.max(16,Motion.CRUISE*Motion.UNITS_PER_KNOT*(s.shipSpeed||1)*s.sail**.78*(s.wind?.drive??1));
   const step=Math.min(Math.max(0,remaining),dt*way),next=Pilot.pose(state.departure,state.departureDistance+step);
   if(Geometry.shipHits(next).length){state.phase='awaiting';motion.state.speed=motion.state.pilotSpeed=0;log('离港航道受阻，保持待命。');return;}
   state.departureDistance+=step;pilotMove(next,step);if(helm)Object.assign(helm.state,{heading:next.heading,course:next.heading,rate:0,rudder:0});
   if(remaining<=step+.001){state.phase='sailing';s.harborHold=false;log('已正向驶离码头，按船长指定航向航行。');}return;
  }
  if(state.phase==='weighing'&&!motion.state.anchored&&!busyAnchor()){
   state.phase='awaiting';motion.state.harborHold=true;log('船锚已收妥，保持收帆待命。请船长在海图选择地点后扬帆。');
  }
  if(!['approaching','berthing','anchoring'].includes(state.phase))return;
  if(combat()||flood.sinking){state.phase='sailing';state.berth=null;motion.state.harborHold=false;journal.cancel();log('靠泊中止：先处理当前险情。');return;}
  const p=W.ports.find(p=>p.id===state.berth);
  motion.setSail(0);
  // Braking under harborHold is stationary. Bleed off the remaining way in
  // about half a second at cruising speed while the crew furl the sails.
  if(state.phase==='approaching'&&dt>0)motion.state.speed=Math.max(0,motion.state.speed-2*Motion.CRUISE*dt);
  if(state.phase==='approaching'&&motion.state.speed<.7&&!motion.state.anchored&&!busyAnchor()){
   state.phase='berthing';journal.cancel();motion.state.harborHold=true;motion.setSail(0);
   log('进入码头引航段，船身对齐码头，平移靠泊。');
  }
  if(state.phase==='berthing'){
   if(!(dt>0))return;
   const path=state.pilot,s=motion.state;
   // Keep the prologue's cue length while ordinary shifts scale with distance.
   const duration=s.fteStage==='approach'?.8:path.duration;
   state.pilotTime+=dt;
   const done=state.pilotTime>=duration;
   const next=Pilot.arrival(path,done?path.duration:path.duration*state.pilotTime/duration);
   if(Geometry.shipHits(next).length){state.phase='sailing';state.berth=null;s.harborHold=false;s.speed=s.pilotSpeed=0;log('引航路径受阻，已停止靠泊。请驶向开阔水域后重试。');return;}
   const travel=Math.hypot(next.north-s.north,next.east-s.east);
   state.pilotDistance+=travel;pilotMove(next,travel);
   if(helm)Object.assign(helm.state,{heading:next.heading,course:next.heading,rate:0,rudder:0});
   if(done){s.speed=s.pilotSpeed=0;state.phase='anchoring';orders.issue('anchor');log('已靠齐泊位，正在放下船锚。请稍候下船。');}
  }
  if(state.phase==='anchoring'&&motion.state.anchored&&!busyAnchor()){
   state.docked=p.id;state.phase='moored';state.pilot=null;motion.state.pilotSpeed=0;state.fleetOffset=0;motion.state.docked=true;motion.state.harborHold=false;
   Object.assign(motion.state,{speed:0,sail:0,targetSail:0});log('船锚落定，已系泊'+p.name+'，开始沿栈桥下船。','arrival','已系泊'+p.name+'。');
   if(!motion.state.fteActive&&motion.state.fteStage!=='approach')inspect(p);
  }
 }
 function current(){
  if(state.docked)return port();
  if(state.phase!=='sailing'||motion.state.fteActive)return null;
  const r=journal.passage,e=r?.active();
  return Trade.boats.find(p=>(!r||(!e?!p.islet:p===e.from||p===e.to||e.islands?.includes(p)))&&W.dist(p,motion.state)<=p.r)||null;
 }
 // Shore services can be closed while the ship is still berthed.
 function atIsland(){
  const a=motion.state;
  return !!state.docked||!!(a.anchored&&a.speed<.2&&!busyAnchor()&&current());
 }
 life.provisions?.setIslandStay(atIsland);
 function access(){
  if(state.docked)return state.phase==='moored'&&safe()&&service('market');
  return atIsland()&&!combat()&&!motion.state.vortex&&!flood.sinking;
 }
 const {inspect,...commerce}=Trade.create({state,life,current,access,log,bad,random});
 function accept(id){if(state.docked!=="a")return bad("请在晨潮港接取东行委托，铁湾港可交付和备货返航。");if(!service('board'))return bad('请船长前往委托所。');if(!safe())return bad('请在安全港接取委托。');if(state.missions.some(m=>m.id===id))return bad('这份委托已经接取。');const o=offers.find(q=>q.id===id);if(!o)return false;state.missions.push(commission(o,state.docked,++state.serial,life.state.catchSerial||0));syncHunt();return log('接取委托：'+o.name+'。','mission');}
 function abandon(id){const m=findMission(id);if(!m)return false;if(m.firstSalvage&&journal.state.target?.id===Passage.firstDive.id)journal.cancel();state.missions.splice(state.missions.indexOf(m),1);syncHunt();return log('已放弃：'+m.name+'；其他委托保留，已出现的敌舰仍留在海上。','mission');}
 function spawnOne(m){const ship=voyage.spawn(m.id==='pirates'?m.target:undefined);if(!ship)return false;ship.name=(m.id==='pirates'?'黑鳍海盗团':'委托袭击船')+' '+(m.spawned+1);ship.contract=m.run;ship.rendezvous=m.id==='pirates'?m.target:Passage.point(W.ports[0],W.ports[1],m.spawned<2?.43:.73);ship.age=0;m.shipIds.push(ship.id);m.spawned++;ship.danger=1;return true;}
 function update(dt=0){
  maneuver(dt);
  journal.passage?.update(dt);
  commerce.refreshMarkets();
  accrueWages();
  if(state.docked){const p=port();Object.assign(motion.state,{north:p.north+(p.id==='a'?(state.fleetOffset||0):0),east:p.east,speed:0,sail:0,targetSail:0,anchored:true});}
  for(const m of state.missions)updateMission(m);syncHunt();
  api.expeditions?.tick();
 }
 function updateMission(m){if(m.status!=='active')return;
  if(flood.sinking||duel.history.some(h=>['wreck','overrun'].includes(h.result)&&m.shipIds.includes(h.worldId))){m.status='failed';m.reason='舰船沉没或全员战败';log('委托失败：'+m.reason,'mission');return;}
  if(m.id==='fish'){
   if(salvageDue()){m.seenCatch=life.state.catchSerial||0;return;}
   for(const e of life.state.catchEvents||[]){
    if(e.serial<=m.seenCatch||!e.fish||e.anchored===false||W.dist(e,W.targets.fish)>W.targets.fish.r||m.caught>=3)continue;
    const key=e.source==='crew'?'crewCaught':'captainCaught';
    m[key]=(m[key]||0)+1;m.caught++;
   }
   m.seenCatch=life.state.catchSerial||0;
   if(m.caught>=3&&!m.spawned&&!state.docked){
    const ship=voyage.guard?.(m.run);
    if(ship){m.shipIds.push(ship.id);m.spawned=1;}
   }
  }
  for(const id of m.shipIds)if(!m.defeated.includes(id)&&duel.history.some(h=>h.worldId===id&&['sunk','captured'].includes(h.result)))m.defeated.push(id);
  if(m.id==='pirates')for(const id of [...m.shipIds])if(duel.history.some(h=>h.worldId===id&&['escape','lost'].includes(h.result))){m.shipIds.splice(m.shipIds.indexOf(id),1);m.spawned--;}
  if(state.docked)return;
  const from=W.ports.find(p=>p.id===m.from),travel=W.dist(from,motion.state),total=W.dist(from,m.target);
  let want=0;if(m.id==='passengers'&&travel>1000)want=1;
  if(m.id==='cargo')want=(travel>total*.6)?5:travel>1000?2:0;
  if(m.id==='pirates'&&W.dist(motion.state,m.target)<m.target.r)want=3;
  const first=findMission('fish');
  const reserve=first?.status==='active'&&!first.spawned&&voyage.guard&&voyage.state.ships.filter(q=>q.status!=='resolved').length>=2;
  if(!reserve&&m.spawned<want&&W.ports.every(p=>W.dist(p,motion.state)>800))spawnOne(m);
 }
 function ready(id){const m=findMission(id);if(!m||m.status!=='active')return false;return m.id==='fish'?!salvageDue()&&m.caught>=3:m.id==='pirates'?m.defeated.length>=3:state.docked==='b';}
 function deliver(id){if(!service('board'))return bad('请船长前往委托所交付。');const m=findMission(id);if(!safe()||!m||!ready(m.id)||state.docked!=='b'||(journal.passage&&journal.passage.current().id!=='b'))return bad('请先完成任务目标，再到铁湾港委托所交付。');state.gold+=m.reward;state.completed.push({...m,status:'completed',day:life.state.day});state.missions.splice(state.missions.indexOf(m),1);syncHunt();
  if(m.id==='fish'&&m.firstSalvage)api.onFirstReceipt?.();
  return log('委托完成：'+m.name+'，领取 '+m.reward+' 金币。','mission');}
 const tavern=Tavern.create({state,sim,life,rescue,log,bad,
  access:()=>safe()&&!motion.state.fteActive&&service('crew')});
 function personnelCheck(id,hire){if(!crewChanges)return '本航程的船员名单已固定。';if(!service('crew'))return '请船长前往水手酒馆。';const c=sim.crew[id];if(!safe())return '请在安全港办理人事变更。';if(!c||Boolean(c.ashore)!==hire)return '此人员状态已变化，请重新选择。';if([6,7].includes(id))return '船长与舵手为固定岗位，不可解雇。';if(c.shipReserve)return '该船员保留契约，本航次留港待命。';if(hire&&sim.crew.filter(p=>!p.ashore).length>=(api.maxCrew||16))return '当前船只编制已满，请先调整出航编制。';if(hire&&state.gold<120)return '招募需要 120 金币，当前金币不足。';if(!hire&&(state.wages?.owed[id]||0)>0)return '请先结清该船员欠薪。';if(!hire&&sim.crew.filter(p=>!p.ashore).length<=(api.minCrew||6))return '当前船只至少保留 '+(api.minCrew||6)+' 人，不能继续解雇。';if(!hire&&(rescue.state.tasks[id]?.injured||rescue.state.transports?.some(t=>t.patient===id||t.helpers.includes(id))||c.recital||c.aerialReturn||c.lookoutDuty||c.captainOrder))return '请先让伤员、值守和作业人员安全归岗。';return '';}
 function personnel(id,hire){const reason=personnelCheck(id,hire);if(reason)return bad(reason);const c=sim.crew[id];onPersonnel(c,hire);c.ashore=!hire;c.path=[];c.moving=false;c.ordered=!hire;delete c.lookoutDuty;delete c.captainOrder;rescue.override(id);Object.assign(rescue.state.tasks[id],{kind:hire?'patrol':'ashore',action:hire?'重新入列':'已离船',working:false});if(hire)state.gold-=120;return log(c.name+(hire?'重新受雇上船。':'已办理解雇并离船。'));}
 function batchCheck(ids){if(motion.state.fteActive&&(motion.state.fteStage!=='recruit'||sim.crew.filter(c=>!c.ashore).length+(ids?.length||0)>8))return '请按当前教学招募至八人，首航后可自由招募。';if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)return '请选择不重复的候补船员。';for(const id of ids){const error=personnelCheck(id,true);if(error)return error;}if(sim.crew.filter(c=>!c.ashore).length+ids.length>(api.maxCrew||16))return '所选人数超过出航编制。';if(state.gold<ids.length*120)return '金币不足，整批不会签约。';return '';}
 function recruitBatch(ids){const reason=batchCheck(ids);if(reason)return bad(reason);if(motion.state.fteActive&&motion.state.fteStage!=='recruit')return bad('请先完成当前教学。');for(const id of ids)personnel(id,true);return log('已批量招募 '+ids.length+' 人，支出 '+ids.length*120+' 金币。');}
 function repairCost(){return Math.ceil(damage.state.repairCost+Object.values(systems.parts).reduce((a,p)=>a+(100-p.hp)*.5,0)+(flood.total||0)*200);}
 function shipyard(){
  if(state.docked||motion.state.docked||motion.state.fteActive||!access())return null;
  const p=current(),r=journal.passage;
  // A trading radius can overlap a route before the leg has settled.
  if(!p?.shipyard||r&&(r.state.leg||r.current()?.id!==p.id))return null;
  return p;
 }
 const yardAccess=()=>shipyard()?'':'请在有船厂的外岛停稳下锚。';
 function yardLog(...args){
  const ok=log(...args);
  const place=shipyard();
  if(ok&&place)api.afterYard?.(place.id);
  return ok;
 }
 function repair(){
  const blocked=yardAccess();
  if(blocked)return bad(blocked);
  const cost=repairCost();
  if(!cost||state.gold<cost)return bad(cost?'维修资金不足。':'船体及设备完好，无需维修。');
  state.gold-=cost;damage.repair();systems.reset();flooding.reset();
  return yardLog('船厂修复船壳、桅杆、船舵并排空积水，花费 '+cost+' 金币。');
 }
 const yard=Refit.create({state,motion,sim,damage,systems,flood,access:yardAccess,log:yardLog,bad});
 yard.applyRefit();
 const wages=state.wages={lastDay:life.state.day,owed:{},ledger:[],paid:0};
 function wage(c){return c.id===6?0:(c.id===7?7:({cook:6,medic:8,carpenter:7,lookout:6}[Roster.profession(c)]||4));}
 function dailyWages(){return sim.crew.filter(c=>!c.ashore||c.shipReserve).reduce((n,c)=>n+wage(c),0);}
 function accrueWages(){if(!state.wages)return;while(wages.lastDay<life.state.day){wages.lastDay++;for(const c of sim.crew)if(!c.ashore||c.shipReserve)wages.owed[c.id]=(wages.owed[c.id]||0)+wage(c);payWages(true);}}
 function debt(){return Object.values(wages.owed).reduce((a,b)=>a+b,0);}
 function payWages(auto=false){if(!auto&&!service('crew'))return bad('请船长前往水手酒馆补发工资。');const total=debt();if(!total)return auto?true:bad('当前没有欠薪。');if(state.gold<total){if(auto)log('金币不足：欠薪 '+total+'，补足后在酒馆补发。');return auto?false:bad('金币不足以结清欠薪。');}state.gold-=total;wages.paid+=total;wages.ledger.unshift({day:life.state.day,amount:total});wages.ledger.length=Math.min(20,wages.ledger.length);wages.owed={};return log('发放船员工资 '+total+' 金币。');}
 const diners=()=>P.hands(sim.crew);
 function endurance(delta){
  const stock=life.state.stock;
  return P.estimate(delta?{food:stock.food+(delta.food||0),water:stock.water+(delta.water||0)}:stock,diners(),life.provisions?.remaining());
 }
 function provisionRoutes(){
  const chart=journal.passage;
  if(!chart)return [];
  const from=chart.current(),active=chart.goal(),stock=life.state.stock;
  return (active?[active]:chart.next()).map(to=>{
   const need=P.required(diners(),Passage.between(from,to)?.rationBasis??W.dist(from,to));
   const {food,water}=active&&life.provisions.remaining()||need;
   return {id:to.id,name:to.name,active:!!active,long:need.long,food,water,
    missingFood:Math.max(0,food-stock.food),missingWater:Math.max(0,water-stock.water)};
  });
 }
 const diveGear=DiveGear.create({state,access,log,bad});
 api={diveGear,diners,endurance,provisionRoutes,contracts,crewChanges,batchCheck,recruitBatch,inBattle:combat,sinking:()=>flood.sinking,tavern,buyRound:tavern.buyRound,personnelCheck,wage,dailyWages,debt,payWages,state,port,nearest,safe,canDock,dock,leave,authorizeNavigation,cancelApproach,...commerce,accept,abandon,update,ready,deliver,personnel,shipyard,repairCost,repair,...yard,offers};
 if(journal.state?.harborMode){
  journal.passage=Passage.create({motion,ports:api,life,journal,voyage,orders,random,notify});
  api.expeditions=Expeditions.create({ports:api,passage:journal.passage,life,motion,journal,notify,
   access:()=>state.docked?safe()&&state.phase==='moored'&&service('board'):access()});
 }
 return api;
}
const api={create,commission,offers,goods};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckPorts=api;
})(typeof window==='undefined'?globalThis:window);
