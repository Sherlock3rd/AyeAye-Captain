/* The captain's voyage ledger and cargo contract share the simulation clock. */
(function(root){
'use strict';
const {UNITS_PER_KNOT}=root.DeckMotion||(typeof require==='function'&&require('./deck-motion.js'));
const points=[{id:'a',name:'地点 A · 装货地',north:0,east:0},{id:'b',name:'地点 B · 交货地',north:3200,east:1100}];
const distance=(a,b)=>Math.hypot(a.north-b.north,a.east-b.east);
const bearing=(a,b)=>(Math.atan2(b.east-a.east,b.north-a.north)*180/Math.PI+360)%360;
// Ordinary HUD messages never enter the log. Only a resolved event at its
// source can opt in. Old saves used harbor/navigation for every notification.
const major=new Set(['arrival','mission','danger','battle','combat','dive','ship','story','refit','customs']);
function oldEntry(row){
 const {text,kind}=row;
 if(kind==='harbor'){
  if(/^(?:接取委托：|已放弃：|委托(?:完成|失败)：)/.test(text))return {...row,kind:'mission'};
  if(/^船锚落定，已系泊/.test(text))return {...row,kind:'arrival',text:text.split('，')[1]+'。'};
  if(/^(?:伊芙交还船籍|Nemesis 十六位|完成初次航行教学)/.test(text))return {...row,kind:'story'};
  if(text.includes('已强化至 '))return {...row,kind:'refit'};
  if(text.includes('海关 · 查收 '))return {...row,kind:'customs'};
  return;
 }
 if(kind==='navigation'){
  if(text.includes('水手站 · 改造材料 '))return {...row,kind:'refit'};
  if(/^已横渡群岛|^抵达.+(?:锚地 · | · 下锚后可交易)/.test(text))return {...row,kind:'arrival',text:text.split(' · ')[0]+'。'};
  return;
 }
 if(kind==='mission'&&!/^(?:接取「|放弃「|交付「|完成 A → B|nemesis 从地点 A)/.test(text))return;
 if(kind==='arrival'&&text.includes('船只已减速'))return;
 if(kind==='danger'&&/碰撞|瞭望报告|^巨鲨(?:追撞|横撞|甩尾|扑咬)/.test(text))return;
 if(kind==='dive'&&!/船员救起|带回/.test(text))return;
 if(major.has(kind))return row;
}
function create({life,motion,helm,orders,channel,voyage,duel,flood,notify=()=>{},harborMode=false}){
 const routePoints=harborMode?root.DeckWorld.ports:points;
 const state={harborMode,logVersion:2,startDistance:motion.state.distance,days:[],target:null,status:'未指定航行目标',mission:{id:'cargo-ab',title:'首航委托 · A → B',quantity:10,status:'active',from:points[0],to:points[1]},arrivals:0};
 if(harborMode)state.mission={status:'inactive'};
 let day=life.state.day,lastContacts=channel.state.contacts,lastSinking=false,tack=0,tackUntil=0;
 const seenResults=new Set();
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
   const line=(root.DeckCrewNames?.name(7)||'吉布斯')+(near?'：进入港区，改用半帆。':'：已出港区，升全帆巡航。');
   notify(line);
  }
 }
 function append(page,row){
  const last=page.events.at(-1);
  if(last&&last.kind===row.kind&&last.text===row.text&&last.time===row.time&&last.id===row.id)return;
  page.events.push(row);
 }
 function record(text,kind,id){
  if(!major.has(kind)||!text)return;
  let page=state.days.find(p=>p.day===life.state.day);
  if(!page){page={day:life.state.day,events:[]};state.days.unshift(page)}
  append(page,{time:life.state.seconds,text,kind,north:motion.state.north,east:motion.state.east,...(id!=null?{id}:{})});
 }
 // The current day is always readable, even before its first event. Skip
 // quiet days in the archive without creating placeholder save entries.
 function pages(){
  return state.days[0]?.day===life.state.day?state.days:[{day:life.state.day,events:[]},...state.days];
 }
 function restore(){
  const legacy=state.logVersion!==2,days=[];
  for(const page of Array.isArray(state.days)?state.days:[]){
   if(!Number.isInteger(page?.day)||!Array.isArray(page.events))continue;
   const clean={day:page.day,events:[],miles:page.miles};
   for(const row of page.events){
    if(!row||typeof row.text!=='string')continue;
    if(legacy&&row.kind==='summary'){
     const m=row.text.match(/本日航程 (\d+(?:\.\d+)?) 海里/);
     if(m)clean.miles=Number(m[1]);
     continue;
    }
    const event=legacy?oldEntry(row):row;
    if(event&&major.has(event.kind))append(clean,event);
   }
   if(clean.events.length)days.push(clean);
  }
  state.days=days;state.logVersion=2;
  day=life.state.day;
  if(!Number.isFinite(state.startDistance))state.startDistance=null;
  lastContacts=channel.state.contacts;lastSinking=!!flood.sinking;
  // Hydrating a save restores the settled fleet too. Do not play its
  // entire history back as events on the day of the next departure.
  seenResults.clear();
  for(const result of duel.history)seenResults.add(result.worldId||result);
 }
 if(!harborMode)record('nemesis 从地点 A 启航；运输委托已接取，10 箱货物已在仓储货物中登记。','mission');
 function blocked(){return flood.sinking?'船体正在下沉':duel.all.some(d=>d.state.active&&!d.state.result)?'交战中，战术航行优先':helm.state.engaged||helm.state.approaching?'船长掌舵中，自动导航暂停':null}
 function select(point){
  if(!point||!Number.isFinite(point.north)||!Number.isFinite(point.east)||Math.abs(point.north)>1e7||Math.abs(point.east)>1e7)return false;
  const ports=root.DeckDemo?.ports,passage=api.passage;
  if(passage){
   const reason=passage.restriction(point);
   if(reason){notify(reason);return false;}
  }
  const obstruction=channel.reefs(point).find(r=>distance(point,r)<r.r+270);
  if(obstruction){notify(obstruction.kind==='float'?'目标离浮码头太近，请选一处开阔水面。':'目标离礁石太近，请选一处开阔水面。');return false}
  if(flood.sinking){notify('船体正在下沉，无法开始导航。');return false}
  if(harborMode){if(ports&&!ports.authorizeNavigation(point))return false;}
  if(passage?.commit&&!passage.commit(point))return false;
  state.target={id:point.id||'custom',name:point.name||'自选航行点',north:point.north,east:point.east};
  tack=0;tackUntil=0;autoStop=null;correcting=false;
  state.status='目标已指定';
  // Use the normal crew command queue; the anchor and canvas do not teleport.
  if(motion.state.anchored||orders.state.anchor==='anchor')orders.issue('weigh');
  canvasOrder=null;
  setCanvas(harborMode&&root.DeckWorld.inHarbor(motion.state));
  notify('航向已记下：'+state.target.name+'。舵手按目标航行，近点收帆。');return true;
 }
 // A wreck is a temporary destination inside this leg. It must never commit
 // a new route, satisfy a mission or authorize sailing across the boundary.
 function stopAtWreck(){
  state.target=null;autoStop=canvasOrder=null;
  if(orders.planned().sail)orders.issue('sail0');
  if(!orders.planned().anchor)orders.issue('anchor');
  state.status='接近残骸，收帆下锚';
 }
 // Sweep each selected hook path from the bow through mapped hazards.
 function gunBlocked(target){
  const s=motion.state,h=s.heading*Math.PI/180,c=Math.cos(h),t=Math.sin(h);
  const nose={north:s.north+target.origin*c,east:s.east+target.origin*t};
  return channel.reefs(s).some(rock=>{
   const dn=rock.north-nose.north,de=rock.east-nose.east;
   const x=dn*c+de*t,z=de*c-dn*t;
   return target.eyes.some(q=>{
    const u=Math.max(0,Math.min(1,(x*q.x+z*q.z)/(q.distance*q.distance)));
    return Math.hypot(x-u*q.x,z-u*q.z)<=rock.r+12;
   });
  });
 }
 const gunOverride=()=>helm.state.engaged||helm.state.approaching;
 function wreckRestriction(r,kind){
  if(!(duel.history.includes(r)||Array.isArray(voyage.state.flotsam)&&voyage.state.flotsam.includes(r))||
     !root.DeckSalvage?.valid(r))return '打捞点不可用';
  const point=root.DeckSalvage.position(r);
  if(blocked())return blocked();
  if(api.passage?.required?.())return '请先完成当前委托航点';
  if(orders.state.anchor&&!(kind==='surface'&&orders.state.anchor==='weigh'))return '请等船锚操作完成';
  if(distance(motion.state,point)<=root.DeckSalvage.limit(kind))return '';
  const edge=api.passage?.boundary?.sample(point);
  if(!api.passage?.active?.()||edge?.clearance<0)return '请先返回残骸所在航段';
  const obstruction=channel.reefs(point).find(q=>distance(point,q)<q.r+270);
  if(obstruction)return obstruction.kind==='float'?'残骸靠近浮码头，请手动驶近':'残骸靠近礁石，请手动驶近';
  return '';
 }
 function visitWreck(r,kind){
  const reason=wreckRestriction(r,kind);
  if(reason){notify(reason);return false;}
  const point=root.DeckSalvage.position(r),surface=kind==='surface';
  if(!surface&&distance(motion.state,point)<=root.DeckSalvage.limit(kind)){
   stopAtWreck();
   return true;
  }
  if(orders.planned().anchor&&!orders.issue('weigh'))return false;
  const sail=orders.planned().sail;
  if((surface?!sail:sail!==.5)&&!orders.issue('sail50'))return false;
  tack=0;tackUntil=0;autoStop=null;correcting=false;
  if(!surface)canvasOrder=null;
  const returnTo=surface&&!state.target?.wreck?state.target:null;
  state.target={id:'salvage-'+r.worldId,name:r.salvage.name+(r.flotsam?'漂货':'残骸'),wreck:kind||'cabin',
   north:point.north,east:point.east,returnTo};
  state.status=surface?'驶入锚枪射程':'半帆驶向残骸';
  return true;
 }
 // Returning from a brief detour must not re-commit the passage, issue
 // sail or anchor orders, or replace a newer destination from the helm.
 function endGunRun(){
  if(state.target?.wreck!=='surface')return;
  state.target=state.target.returnTo||null;
  tack=0;tackUntil=0;
  state.status=state.target?'继续前往'+state.target.name:'保持当前航向';
 }
 function cancel(){if(harborMode)root.DeckDemo?.ports.cancelApproach();if(!state.target)return false;state.target=null;state.status='导航已取消，保持当前航向';return true}
 function update(){
  if(life.state.day!==day){
   const previous=state.days.find(p=>p.day===day);
   if(previous&&Number.isFinite(state.startDistance))previous.miles=Math.max(0,motion.state.distance-state.startDistance);
   day=life.state.day;state.startDistance=motion.state.distance;
  }
  if(channel.state.contacts>lastContacts){record(channel.state.lastContact?.startsWith('float-')?'船体撞上浮码头，检查船壳与进水！':'船体触礁，检查船壳与进水！','danger');lastContacts=channel.state.contacts}
  if(flood.sinking&&!lastSinking)record('进水失控，船体正在下沉！','danger');lastSinking=flood.sinking;
  for(const result of duel.history){if(result.salvageBattle)continue;const key=result.worldId||result; if(!seenResults.has(key)){seenResults.add(key);record('海战结束：'+((root.DeckDuel?.results||{})[result.result]||result.result)+'。','battle',result.worldId)}}
  if(!state.target)return;
  const reason=blocked();
  if(reason||motion.state.anchored){
   autoStop=null;correcting=false;state.status=reason||'等待船员起锚';return;
  }
  const d=distance(motion.state,state.target);
  if(state.target.wreck){
   if(state.target.wreck==='surface')state.status=state.target.clearCourse!=null?'拉开距离，准备转舵':
    d>root.DeckSalvage.gunOrigin(motion.state)+root.DeckSalvage.gunRange?'驶入锚枪射程':'转向瞄准漂货';
   else if(d<=root.DeckSalvage.limit(state.target.wreck))stopAtWreck();
   else state.status='半帆驶向残骸';
   return;
  }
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
   notify(state.status);
   if(!harborMode&&target.id==='b')deliver();
  }
 }
 function deliver(){
  if(harborMode)return root.DeckDemo?.ports.deliver()||false;
  const m=state.mission;if(m.status==='completed')return false;
  if(blocked()){notify('请先结束交战或交还舵手，再完成交货。');return false}
  if(distance(motion.state,m.to)>240||motion.state.speed>=.7){notify('请先驶抵地点 B，并收帆减速后交货。');return false}
  if(!life.change('cargo',-m.quantity,'A → B 运输交付')){notify('货物不足 10 箱，委托保留，补足后可再次交货。');return false}
  m.status='completed';m.completedDay=life.state.day;record('完成 A → B 运输委托，交付仓储货物 10 箱。','mission');notify('10 箱货物交接完毕，运输委托完成。');return true;
 }
 // A close target inside the bowsprit's turning circle cannot be hit
 // just by chasing its bearing. First make sea room on a fixed reach,
 // then bring the bow round. Use normal helm, sail and channel physics.
 function gunCourse(target,direct,wind){
  const s=motion.state,d=distance(s,target),origin=root.DeckSalvage.gunOrigin(s);
  // The swivel now reaches past both beams. An astern mark beyond the
  // bow radius can be acquired by starting the turn immediately.
  if(d<origin+36&&target.clearCourse==null){
   const delta=((direct-s.heading+540)%360)-180;
   let run=s.heading-(delta<0?-1:1)*Math.max(0,98-Math.abs(delta));
   if(Number.isFinite(wind)&&Math.abs(((run-wind+900)%360)-180)<44){
    const side=((direct-wind+540)%360)-180;
    run=wind+(side>0?-65:65);
   }
   target.clearCourse=(run+360)%360;
  }
  if(target.clearCourse!=null){
   if(d<origin+165)return target.clearCourse;
   delete target.clearCourse;
  }
  if(d<origin+root.DeckSalvage.gunRange-45)return direct;
  return null;
 }
 function course(){
  if(!state.target||blocked()||motion.state.anchored)return null;
  const aim=api.passage?.ahead?.(state.target)||state.target;
  const direct=bearing(motion.state,aim),wind=motion.state.wind?.world;
  if(state.target.wreck==='surface'&&aim===state.target){
   const heading=gunCourse(state.target,direct,wind);
   if(heading!=null)return heading;
  }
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
 const api={state,points:routePoints,record,pages,restore,select,visitWreck,endGunRun,gunBlocked,gunOverride,wreckRestriction,cancel,update,course,deliver,distance:()=>state.target?(api.passage?.remaining?.(state.target)??distance(motion.state,state.target)):null};return api;
}
const api={create,points,distance,bearing};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckJournal=api;
})(typeof window==='undefined'?globalThis:window);
