/* The captain's voyage ledger and cargo contract share the simulation clock. */
(function(root){
'use strict';
const {UNITS_PER_KNOT}=root.DeckMotion||(typeof require==='function'&&require('./deck-motion.js'));
const points=[{id:'a',name:'地点 A · 装货地',north:0,east:0},{id:'b',name:'地点 B · 交货地',north:3200,east:1100}];
const distance=(a,b)=>Math.hypot(a.north-b.north,a.east-b.east);
const bearing=(a,b)=>(Math.atan2(b.east-a.east,b.north-a.north)*180/Math.PI+360)%360;
function create({life,motion,helm,orders,channel,voyage,duel,flood,notify=()=>{},harborMode=false}){
 const routePoints=harborMode?root.DeckWorld.ports:points;
 const state={harborMode,days:[],target:null,status:'未指定航行目标',mission:{id:'cargo-ab',title:'首航委托 · A → B',quantity:10,status:'active',from:points[0],to:points[1]},arrivals:0};
 if(harborMode)state.mission={status:'inactive'};
 let day=life.state.day,startDistance=motion.state.distance,lastRegion=voyage.state.region.id,lastAnchor=motion.state.anchored,lastContacts=channel.state.contacts,lastSinking=false,tack=0,tackUntil=0;
 const seenShips=new Set(),seenResults=new Set();
 let autoStop=null,correcting=false,canvasOrder=null;
 // A later captain's order, even a repeated half sail, supersedes the watch.
 function setCanvas(harbor){
  if(!orders.issue(harbor?'sail50':'sail100'))return;
  canvasOrder={harbor,revision:orders.sailRevision};
  return true;
 }
 function harborWatch(){
  if(!api.passage||!canvasOrder||canvasOrder.revision!==orders.sailRevision||
     helm.state.owner!==7||motion.state.harborHold||orders.planned().anchor)return;
  const near=root.DeckWorld.inHarbor(motion.state);
  if(near!==canvasOrder.harbor&&setCanvas(near)){
   const line=near?'吉布斯：进入港区，改用半帆。':'吉布斯：已出港区，升全帆巡航。';
   record(line,'navigation');notify(line);
  }
 }
 function record(text,kind='voyage'){
  let page=state.days.find(p=>p.day===life.state.day);
  if(!page){page={day:life.state.day,events:[]};state.days.unshift(page)}
  page.events.push({time:life.state.seconds,text,kind,north:motion.state.north,east:motion.state.east});
 }
 record(harborMode?'nemesis 已系泊晨潮港；请在委托所选择首航任务。':'nemesis 从地点 A 启航；运输委托已接取，10 箱货物已在仓储货物中登记。','mission');
 function blocked(){return flood.sinking?'船体正在下沉':duel.all.some(d=>d.state.active&&!d.state.result)?'交战中，战术航行优先':helm.state.engaged||helm.state.approaching?'船长掌舵中，自动导航暂停':null}
 function select(point){
  if(!point||!Number.isFinite(point.north)||!Number.isFinite(point.east)||Math.abs(point.north)>1e7||Math.abs(point.east)>1e7)return false;
  const ports=root.DeckDemo?.ports,passage=api.passage;
  if(passage){
   const reason=passage.restriction(point);
   if(reason){notify(reason);return false;}
  }
  if(channel.reefs(point).some(r=>distance(point,r)<r.r+270)){notify('目标离礁石太近，请选一处开阔水面。');return false}
  if(flood.sinking){notify('船体正在下沉，无法开始导航。');return false}
  if(harborMode){if(ports&&!ports.authorizeNavigation(point))return false;}
  if(passage?.commit&&!passage.commit(point))return false;
  state.target={id:point.id||'custom',name:point.name||'自选航行点',north:point.north,east:point.east};
  tack=0;tackUntil=0;autoStop=null;correcting=false;
  state.status='目标已指定';record('下达航向：'+state.target.name+'。','navigation');
  // Use the normal crew command queue; the anchor and canvas do not teleport.
  if(motion.state.anchored||orders.state.anchor==='anchor')orders.issue('weigh');
  canvasOrder=null;
  setCanvas(harborMode&&root.DeckWorld.inHarbor(motion.state));
  notify('航向已记下：'+state.target.name+'。舵手按目标航行，近点收帆。');return true;
 }
 function cancel(){if(harborMode)root.DeckDemo?.ports.cancelApproach();if(!state.target)return false;record('取消前往'+state.target.name+'的导航。','navigation');state.target=null;state.status='导航已取消，保持当前航向';return true}
 function update(){
  if(life.state.day!==day){
   const previous=state.days.find(p=>p.day===day);if(previous)previous.events.push({time:86400,text:'本日航程 '+(motion.state.distance-startDistance).toFixed(2)+' 海里。',kind:'summary'});
   day=life.state.day;startDistance=motion.state.distance;record('新的一日开始，继续航行。','day');
  }
  if(voyage.state.region.id!==lastRegion){lastRegion=voyage.state.region.id;record('驶入'+voyage.state.region.name+'。','weather')}
  if(motion.state.anchored!==lastAnchor){lastAnchor=motion.state.anchored;record(lastAnchor?'船锚落定，停泊。':'船锚升起，准备启航。')}
  if(channel.state.contacts>lastContacts){record('船体触礁，检查船壳与进水！','danger');lastContacts=channel.state.contacts}
  if(flood.sinking&&!lastSinking)record('进水失控，船体正在下沉！','danger');lastSinking=flood.sinking;
  for(const ship of voyage.state.ships)if(ship.warned&&!seenShips.has(ship.id)){seenShips.add(ship.id);record('瞭望报告：'+ship.name+'接近。','danger')}
  for(const result of duel.history){const key=result.worldId||result; if(!seenResults.has(key)){seenResults.add(key);record('海战结束：'+((root.DeckDuel?.results||{})[result.result]||result.result)+'。','battle')}}
  if(!state.target)return;
  const reason=blocked();
  if(reason||motion.state.anchored){
   autoStop=null;correcting=false;state.status=reason||'等待船员起锚';return;
  }
  const d=distance(motion.state,state.target);
  const harborArrival=harborMode&&root.DeckWorld.ports.some(p=>p.id===state.target.id&&distance(p,state.target)<.01);
  // Lead the voice order by the distance the watch travels getting to the
  // winch. Keep the actual sail work, hull inertia and arrival radius intact.
  const lead=api.passage?Math.min(435,motion.state.speed*UNITS_PER_KNOT*3.8):0;
  // A second broad reach can overshoot the anchorage while the crew
  // furl the half sail. Lead it by speed, still inside the 360 arrival radius.
  const recovery=Math.min(330,270+lead*.5);
  if(d<(harborArrival?500:correcting?recovery:330+lead)){
   if(orders.planned().sail!==0&&orders.issue('sail0'))autoStop=orders.sailRevision;
   if(harborArrival)motion.setSail(0);
   state.status='接近目标，收帆减速';
  }else if(motion.state.targetSail===0&&!orders.state.sail&&!orders.state.pending&&!orders.state.queue.length){
   // A hand diverted to repairs may have finished furling past the mark.
   // Correct only our own automatic stop. A captain's manual stop must hold.
   if(api.passage&&autoStop!==null&&autoStop===orders.sailRevision&&d>360&&motion.state.speed<.7&&orders.issue('sail50')){
    autoStop=null;correcting=true;tack=0;state.status='越过航标，半帆回转';
   }else if(!api.passage||d>360){state.status='已停帆，升帆后继续导航';return}
  }else{
   harborWatch();
   state.status=api.passage&&orders.planned().sail===.5&&root.DeckWorld.inHarbor(motion.state)?'港区半帆':'舵手自动航行';
  }
  if(d<=(harborArrival?500:api.passage?360:240)&&motion.state.speed<.7){
   const target=state.target;state.target=null;state.arrivals++;state.status='已抵达'+target.name;
   record('抵达'+target.name+'，船只已减速。','arrival');notify(state.status);
   if(!harborMode&&target.id==='b')deliver();
  }
 }
 function deliver(){
  if(harborMode)return root.DeckDemo?.ports.deliver()||false;
  const m=state.mission;if(m.status==='completed')return false;
  if(blocked()){notify('请先结束交战或交还舵手，再完成交货。');return false}
  if(distance(motion.state,m.to)>240||motion.state.speed>=.7){notify('请先驶抵地点 B，并收帆减速后交货。');return false}
  if(!life.change('cargo',-m.quantity,'A → B 运输交付')){record('地点 B 交货失败：仓储货物不足 10 箱。','mission');notify('货物不足 10 箱，委托保留，补足后可再次交货。');return false}
  m.status='completed';m.completedDay=life.state.day;record('完成 A → B 运输委托，交付仓储货物 10 箱。','mission');notify('10 箱货物交接完毕，运输委托完成。');return true;
 }
 function course(){
  if(!state.target||blocked()||motion.state.anchored)return null;
  const aim=api.passage?.ahead?.(state.target)||state.target;
  const direct=bearing(motion.state,aim),wind=motion.state.wind?.world;
  // Once the mark passes abeam, finish coasting through the arrival zone.
  // A bearing to a point a few centimetres astern can flip by 180 degrees.
  const heading=motion.state.heading;
  if(api.passage&&Number.isFinite(heading)&&Math.abs(((direct-heading+540)%360)-180)>90&&
    (distance(motion.state,state.target)<=360||autoStop!==null&&orders.sailRevision===autoStop)&&
    orders.planned().sail===0)return heading;
  if(Number.isFinite(wind)){
   const delta=((direct-wind+540)%360)-180;
   // Allow the crew time to finish a turn and brace the yards before
   // tacking again on a long, unobstructed reach. Keep the short tack
   // on a surveyed channel, around a headland or close to the berth.
   const open=aim===state.target&&api.passage?.active?.()?.sea;
   const room=open?distance(motion.state,aim):0;
   const reach=room>2000;
   if(Math.abs(delta)<(reach?52:48)){
    if(!tack||motion.state.time>=tackUntil){
     // At rest after an overrun, favour the shorter turn onto the first
     // tack when either side makes progress into a nearly direct headwind.
     const initial=correcting&&!tack&&Math.abs(delta)<20&&Number.isFinite(heading);
     const side=initial?((heading-wind+540)%360)-180:delta;
     tack=side<0?-1:1;
     tackUntil=motion.state.time+(room>3300&&motion.state.sea!==4?60:24);
    }
    state.status='迎风折线航行';return (wind+tack*(reach?62:58)+360)%360;
   }
  }
  tack=0;return direct;
 }
 const api={state,points:routePoints,record,select,cancel,update,course,deliver,distance:()=>state.target?(api.passage?.remaining?.(state.target)??distance(motion.state,state.target)):null};return api;
}
const api={create,points,distance,bearing};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckJournal=api;
})(typeof window==='undefined'?globalThis:window);
