/* Orders are spoken on the simulation clock. The rescue controller gets
   first refusal each tick. Only unassigned hands take the orders below. */
(function(root){
'use strict';
const canvas={sail0:0,sail50:.5,sail100:1};
const ammunition={solid:'实心弹',fireball:'燃烧弹',chain:'链弹'};
const sides={port:'左舷',starboard:'右舷',both:'双舷'};
const maneuvers={engage:'交战',ram:'冲撞',evade:'避战逃离',autoFire:'自由开火',silent:'听令开火'};
const labels={sail0:'收帆',sail50:'半帆',sail100:'全帆',anchor:'下锚',weigh:'起锚',
  ready:'战斗准备',standDown:'收炮归岗',rush:'高速维修',fullSpeed:'全速航行',volley:'齐射',...ammunition,...sides,...maneuvers};
const urgent=new Set(['trim','pump','patch','rescue','retreat','fire','injured','refit']);
const distance=(c,p)=>Math.hypot(c.x-p.x,c.z-p.z,c.y-(198+40*p.deck));
const Routes=root.DeckRoutes||(typeof require==='function'&&require('./deck-routes.js'));
const anchorCenter=Routes.anchorCenter;
const anchorPoint={deck:0,x:anchorCenter.x,z:anchorCenter.z-13};
// Four bars on the main deck capstan. The anchor falls under its own
// weight, but hauling it back costs twelve person-seconds of actual work.
const fallTime=.65,haulWork=12;
const bars=[anchorPoint,...[[13,0],[0,13],[-13,0]].map(([x,z])=>({deck:0,x:anchorCenter.x+x,z:anchorCenter.z+z}))];
// A hand just below the drum may be two stair flights away. Compare
// the actual walks to a reserved bar, including the detour around it.
function barWalk(c,bar){
  const path=Routes.route(c,{...bar,y:Routes.DECKS[bar.deck].y},true);
  if(!path.length)return distance(c,bar)<2?0:Infinity;
  let at=c,length=0;
  for(const step of path){
    length+=Math.hypot(step.x-at.x,step.y-at.y,step.z-at.z);
    at=step;
  }
  return length;
}
const Guns=root.DeckGuns||(typeof require==='function'&&require('./deck-guns.js'));
const Flood=root.DeckFlood||(typeof require==='function'&&require('./deck-flood.js'));
const rushDuration=10,rushCooldown=60,musketRange=35;
// The aft runner stands between the mate's watch and the first gun.
const magazines=[[0,232,21],[0,364,-22],[1,272,14],[1,342,-9],[2,244,9],[2,355,9],
  [0,467,20],[1,173,-4],[1,444,13],[0,132,-14],[2,188,7],[2,430,-4],[0,319,21],[0,277,8]];
// The two powder handlers hold their own bays. Keep the eight sentries
// out of the hatch openings, mast buffers and gun loading lanes, even
// when everyone is called to the same rail.
const railPosts=[
  [149,193,273,310,383,450,478,409],
  [177,276,296,315,383,448,476,500]
];
const gunPost=Guns.playerPost;
function create({sim,helm,motion,rescue,wind,flood,modules,damage,onSpeak=()=>{},onCommand=()=>{},onVolley=()=>{},pay=()=>true}){
  const {tasks}=rescue.state;
  const hands=sim.crew;
  const staff=hands.filter(c=>c.id!==6&&c.id!==7);
  const count=staff.length;
  const work=hands.map(()=>null);
  const runners=new Map();
  const returning=new Set();
  const rush=sim.rush={duration:rushDuration,left:0,cooldown:0,line:'',get pace(){return this.left>0?1.5:1}};
  const state={rush};
  let sail,anchor,formation,delay=0,reply=0,abandoned=false,duel=null,sailRevision=0;
  function idle(i){
    return !hands[i].dead&&!hands[i].recital&&!hands[i].ashore&&!hands[i].overboard&&!hands[i].portAway&&!hands[i].lookoutDuty&&!hands[i].aerialReturn&&!tasks[i].injured&&!urgent.has(tasks[i].kind);
  }
  function forget(i,release=false){
    const c=hands[i],order=work[i];
    if(!order)return;
    if(release&&idle(i)&&c.path===order.path)sim.release(i);
    delete c.captainOrder;
    if(i===6&&tasks[i]?.kind==='sail'){
      Object.assign(tasks[i],{kind:'bridge',action:'',reason:'舵楼值守',working:false,progress:0,targetId:null,yardId:null});
    }
    work[i]=null;
  }
  function clear(){
    guardWatch(0);
    // The cutter's sail is handled by the captain, outside the regular crew.
    for(const c of hands)forget(c.id,true);
    rush.left=rush.cooldown=0;rush.line='';
    returning.clear();
    delay=reply=0;
    sail=anchor=formation=null;
    Object.assign(state,{pending:null,queue:[],sail:null,anchor:null,sailProgress:0,anchorProgress:0,anchorCrew:0,anchorHands:[],
      phase:'watch',count,battle:false,ammo:'solid',side:'starboard',manualSide:false,loaded:0,stationed:0,
      blocked:0,summary:'日常值守',stations:[],musketFire:[]});
  }
  // A musket hit can land between assigning the gun and the firing pass.
  // Release the post immediately. The next watch can use a loaded cannon.
  function relieve(id){
    forget(id);
    runners.delete(id);returning.delete(id);
    for(const g of state.stations)if(g.id===id){
      if(g.ready)state.loaded=Math.max(0,state.loaded-1);
      g.id=null;g.ready=false;g.loading=0;
    }
  }
  clear();
  function reset(){
    clear();abandoned=false;
    for(const t of tasks){t.weaponReload=t.shotFlash=0;t.rifleYaw=null;}
    motion.setAnchor(false);
  }
  // Project the end of the voice queue for menus. A quick sequence like
  // ready → chain → port is legal before the first line finishes.
  function project(s,key){
    if(['engage','ram'].includes(key)){
      s.battle=true;
      s.phase='ready';
    }else if(Object.hasOwn(canvas,key))s.sail=canvas[key];
    else if(key==='anchor'||key==='weigh')s.anchor=key==='anchor';
    else if(key==='standDown'){s.battle=false;s.phase='standDown'}
    else if(key==='ready'){s.battle=true;s.phase='ready'}
    else if(Object.hasOwn(sides,key)){s.side=key;s.phase='ready'}
    else if(Object.hasOwn(ammunition,key)){s.ammo=key;s.phase='ready'}
  }
  function planned(){
    const {battle,phase,side,ammo}=state;
    const p={battle,phase,side,ammo,sail:canvas[state.sail]??motion.state.targetSail,
      anchor:state.anchor?state.anchor==='anchor':!!motion.state.anchored};
    if(state.pending)project(p,state.pending);
    for(const key of state.queue)project(p,key);
    return p;
  }
  function speak(){
    if(state.pending||!state.queue.length||reply>0)return;
    state.pending=state.queue.shift();
    delay=1.1;
    onSpeak(6,state.pending);onCommand(state.pending);
  }
  const apiGate=key=>!motion.state.harborOrderGate||motion.state.harborOrderGate(key);
  function startRush(){
    if(rush.cooldown>0)return false;
    rush.left=rushDuration;rush.cooldown=rushCooldown;
    rush.line=damage.state.breaches?'递块板来，我堵漏！':flood.total>.0005?'跟我来，快排水！':'工具带齐，跑起来！';
    const available=staff.filter(c=>!c.dead&&!c.ashore&&!c.overboard&&!c.portAway&&!tasks[c.id]?.injured);
    const speaker=available.find(c=>c.deck===0&&!c.lookoutDuty)||available[0]||hands[7];
    if(speaker)onSpeak(speaker.id,'rush',rush.line);
    onCommand('rush');
    return true;
  }
  function issue(key,options){
    if(flood.sinking||typeof key!=='string'||!Object.hasOwn(labels,key))return false;
    if(apiGate(key)===false)return false;
    const p=planned();
    const tactical=Object.hasOwn(maneuvers,key);
    if(tactical&&!duel||duel&&!duel.permit(key,p))return false;
    if(!p.battle&&!tactical&&!Object.hasOwn(canvas,key)&&!['ready','anchor','weigh'].includes(key))return false;
    // The crew hears the end of the engagement as a group. Use the normal
    // gun-stowing jobs, without a second spoken order or command delay.
    if(key==='standDown'&&options?.afterBattle&&!duel?.state.active){
      cancelQueue();dispatch(key);state.summary=summarize();return true;
    }
    if(key==='anchor'&&p.anchor||key==='weigh'&&!p.anchor)return false;
    if(key==='anchor'){
      // Pull the pawl immediately, even in the middle of another command.
      // A cancelled haul must not restart when an old order leaves the queue.
      if(state.pending==='weigh'){state.pending=null;delay=0;}
      state.queue=state.queue.filter(q=>q!=='weigh');
      const paid=state.anchor==='weigh'?1-state.anchorProgress:motion.state.anchored?1:0;
      releaseBars();
      anchor={key,elapsed:Math.sqrt(paid)*fallTime};
      state.anchor=key;state.anchorProgress=paid;
      onSpeak(6,key);onCommand(key);state.summary=summarize();return true;
    }
    // Immediate, even while the captain is calling out another order.
    if(key==='rush')return startRush();
    if(key==='fullSpeed'){
      if(!duel?.fullSpeed?.())return false;
      onSpeak(6,key,duel.state.fullSpeed.line);onCommand(key);return true;
    }
    // Once the gunners are holding fire the captain is pulling the
    // lanyards. Don't wait through another voice line and miss the arc.
    if(duel?.state.active&&(key==='silent'||key==='autoFire')){
      // Fire discipline is independent of the voice queue. A ceasefire
      // also applies to a muster or ammo change that is still in progress.
      if(!duel.execute(key,p))return false;
      onCommand(key);return true;
    }
    // Fire the ready guns now, even while free fire waits for the rest.
    // A delayed network input must not queue a shot after a reload.
    if(key==='volley'&&duel?.state.active&&(duel.state.silent||duel.state.auto)){
      if(state.pending||state.queue.length)return false;
      const shots=volley();
      if(!shots.length)return false;
      onCommand(key);onVolley(shots);onSpeak(shots[0].id,key);return true;
    }
    // A later manual furl, even a repeat, supersedes an autopilot stop.
    if(Object.hasOwn(canvas,key))sailRevision++;
    state.queue.push(key);
    speak();
    return true;
  }
  function acknowledge(order,i){
    if(order.heard)return;
    order.heard=true;onSpeak(i,order.key);
  }
  function form(key){
    formation={key};
    returning.clear();
    project(state,key);
    // A switch of battery does not teleport powder or shot. Keep only
    // unchanged, already loaded guns. A change of shot requires reloading.
    state.stations=Guns.battery(state.side).map(g=>{
      const previous=state.stations.find(old=>old.key===g.key);
      const ammo=previous?.ammo===state.ammo?state.ammo:null;
      return {...g,id:previous?.id??(count>=8?null:g.crew),ammo,ready:false,blocked:false};
    });
  }
  function autoSide(){
    return duel.battery?.()||(duel.state.side<0?'port':'starboard');
  }
  function dispatch(key){
    if(Object.hasOwn(maneuvers,key)){
      if(!duel?.execute(key))return;
      const manoeuvre=key==='engage'||key==='ram';
      if(manoeuvre&&!state.manualSide)state.side=autoSide();
      if(manoeuvre)form('ready');
    }else if(Object.hasOwn(canvas,key)){
      state.sail=key;state.sailProgress=0;
      sail={key,id:null};
    }else if(key==='weigh'){
      state.anchorProgress=state.anchor==='anchor'?1-state.anchorProgress:0;
      state.anchor=key;anchor={key,hands:new Map()};
    }else if(key==='volley'){
      const shots=volley();
      const lead=shots.find(q=>hands[q.id].role==='guard')||shots[0];
      if(lead)onSpeak(lead.id,key);
      onVolley(shots);
    }else if(key==='standDown'){
      duel?.standDown();
      state.manualSide=false;
      project(state,key);
      formation={key};
      for(const c of staff)if(!c.recital)returning.add(c.id);
      for(const g of state.stations)g.ready=false;
    }else{
      if(Object.hasOwn(sides,key))state.manualSide=true;
      form(key);
    }
  }
  function gunBlocked(g){
    return g.deck===1&&modules.some(m=>m.side===g.side&&m.x===g.x&&m.band===0&&m.grade===2&&!m.patched);
  }
  function volley(sideOnly){
    if(flood.sinking||state.phase!=='ready')return [];
    const shots=[];
    for(const g of state.stations){
      const {id,x,side,ammo,deck}=g;
      if(sideOnly!=null&&side!==sideOnly||duel&&!duel.canFire(g))continue;
      if(!g.ready||ammo!==state.ammo||gunBlocked(g)||!idle(id)||hands[id].moving||
         work[id]?.path!==hands[id].path)continue;
      if(!pay('ammo',-1,'发射'+ammunition[ammo]))continue;
      shots.push({id,side,x,deck,ammo,key:g.key,post:g.post});
      g.ammo=null;g.ready=false;g.loading=0;
      work[id].progress=0;
    }
    if(shots.length){
      formation.loaded=false;
      state.loaded=state.stations.filter(g=>g.ready).length;
    }
    return shots;
  }

  // The route object identifies the actual owner of a walking job. A rescue
  // order, injury or new route invalidates it, even midway up a ladder.
  function take(i,tag,p){
    const c=hands[i],old=work[i];
    if(old?.tag===tag&&old.path===c.path)return old;
    sim.order(i,p.deck,p.x,p.z,{berth:tag==='weigh'||p.drumX!=null||!!p.gun||!!p.rail});
    c.captainOrder=true;
    return work[i]={tag,path:c.path,p,progress:0,retry:0};
  }
  function arrived(i,job,dt,side=0){
    const c=hands[i],p=job.p;
    if(c.moving||c.climbing)return false;
    const fixed=p.drumX!=null||!!p.gun||!!p.rail;
    if(c.deck===p.deck&&distance(c,p)<(fixed?3.1:24)&&(!side||c.z*side>0))return true;
    // Another task may briefly reserve a neighbouring patch or winch.
    job.retry-=dt;
    if(job.retry<=0){
      sim.order(i,p.deck,p.x,p.z,{berth:fixed});
      job.path=c.path;job.retry=.65;
    }
    return false;
  }
  function show(i,p,kind,action,reason,targetId,progress,working,gun){
    Object.assign(tasks[i],{kind,action,reason,targetId,progress,working,
      deck:p.deck,x:p.x,z:p.z,gunX:gun?.x,side:gun?.side,yardId:p.id});
  }
  function releaseBars(){
    if(anchor?.hands)for(const id of anchor.hands.keys()){
      if(work[id]?.tag==='weigh')forget(id,true);
      if(tasks[id].kind==='anchor')Object.assign(tasks[id],{kind:'patrol',working:false,progress:0,action:'归岗',targetId:null});
    }
    state.anchorCrew=0;state.anchorHands=[];
  }
  function anchorWork(free,dt){
    if(!anchor)return;
    if(anchor.key==='anchor'){
      anchor.elapsed+=dt;
      state.anchorProgress=Math.min(1,(anchor.elapsed/fallTime)**2);
    }else if(motion.state.compactRig){
      // A two-person cutter carries a light hand anchor. Gibbs stays
      // on the wheel. Its sole hauler is the captain.
      state.anchorCrew=motion.state.compactRigReady?1:0;
      state.anchorHands=state.anchorCrew?[6]:[];
      state.anchorProgress+=dt*state.anchorCrew/6;
    }else{
      const assigned=anchor.hands,working=[];
      for(const [id] of assigned){
        if(!free.has(id)||work[id]?.tag!=='weigh'){
          assigned.delete(id);
          if(tasks[id].kind==='anchor')Object.assign(tasks[id],{kind:'patrol',working:false,action:'归岗'});
        }else free.delete(id);
      }
      for(let slot=0;slot<bars.length&&free.size;slot++){
        if([...assigned.values()].includes(slot))continue;
        let best=null,shortest=Infinity;
        for(const id of free){
          const walk=barWalk(hands[id],bars[slot]);
          if(walk<shortest){shortest=walk;best=id}
        }
        if(best==null)continue;
        assigned.set(best,slot);free.delete(best);
      }
      for(const [id,slot] of assigned){
        const p=bars[slot],job=take(id,'weigh',p);
        const c=hands[id];
        // The four stations are dedicated reservations. Count only the hand physically at the bar.
        if(!c.moving&&!c.climbing&&c.deck===0&&distance(c,p)<2)working.push(id);
        acknowledge(anchor,id);
      }
      state.anchorHands=working;state.anchorCrew=working.length;
      state.anchorProgress=Math.min(1,state.anchorProgress+working.length*dt/haulWork);
      for(const [id,slot] of assigned){
        const ready=working.includes(id);
        show(id,bars[slot],'anchor',ready?'合力起锚':'前往主甲板绞盘','起锚 · '+working.length+' 人出力','weigh',state.anchorProgress,ready);
        tasks[id].anchorSlot=slot;
      }
    }
    if(state.anchorProgress>=1-1e-9){
      const dropped=anchor.key==='anchor';
      motion.setAnchor(dropped);releaseBars();anchor=null;state.anchor=null;state.anchorProgress=0;
    }
  }
  function sailWork(free,dt){
    if(!sail)return;
    const {key}=sail;
    if(motion.state.compactRig){
      if(!motion.state.compactRigReady)return;
      if(motion.state.fteCaptainSail){
        const p={id:'main',deck:0,x:286,z:18,name:'主桅拉索'},id=6;
        const job=take(id,key,p),working=arrived(id,job,dt);
        show(id,p,'sail',working?'拉紧主帆索':'前往主桅',(sim.crew[7]?.name||'吉布斯')+'掌舵 · 船长拉帆',key,state.sailProgress,working);
        if(!working)return;
      }
      state.sailProgress+=dt/2;
    }else{
      if(!free.size)return;
      if(!free.has(sail.id)||wind.state.yards.some(y=>y.id===sail.p?.id&&y.broken)){
        if(sail.id!=null&&work[sail.id]?.tag===key)forget(sail.id,true);
        sail.id=null;
        const busy=new Set(tasks.filter(t=>t.kind==='trim').map(t=>t.targetId));
        let best=Infinity;
        for(const id of free)for(const yard of wind.state.yards){
          if(yard.broken)continue;
          for(const p of yard.stations||[yard]){
            const cost=distance(hands[id],p)+(busy.has(p.id)?150:0);
            if(cost<best){sail.id=id;sail.p=p;best=cost}
          }
        }
        if(sail.id==null)return;
      }
      const {id,p}=sail;
      free.delete(id);
      const job=take(id,key,p),working=arrived(id,job,dt);
      acknowledge(sail,id);
      const name=labels[key];
      if(working)state.sailProgress=Math.min(1,state.sailProgress+dt);
      show(id,p,'sail',working?name:'前往绞盘',p.name+(p.side<0?'左舷':'右舷')+'绞盘 · '+name,key,state.sailProgress,working);
    }
    if(state.sailProgress<1)return;
    motion.setSail(canvas[key]);
    if(motion.state.compactRig){if(motion.state.fteCaptainSail)forget(6,true);}
    else forget(sail.id,true);
    sail=null;state.sail=null;state.sailProgress=0;
  }

  // With a full complement every gun has its own gunner. Keep the crew
  // already at the breech and fill vacancies by skill and walking distance.
  // A skeleton watch shares a paired post on the same deck.
  function distribute(free){
    const spare=new Set(free);
    const jobs=count>=8?state.stations.map(g=>[g]):
      [0,1,2,3].map(post=>state.stations.filter(g=>g.post===post));
    for(const group of jobs){
      if(!group.length)continue;
      const id=group[0].id;
      if(!spare.delete(id))for(const g of group)g.id=null;
    }
    for(const group of jobs){
      if(group[0]?.id!=null||!group.length||!spare.size)continue;
      const point=gunPost(group[0]);
      const cost=id=>distance(hands[id],point)-(count>=8?(root.DeckRoster?root.DeckRoster.stats(hands[id])[1]:hands[id].aim)*8:0);
      const id=[...spare].sort((a,b)=>cost(a)-cost(b))[0];
      spare.delete(id);
      for(const g of group)g.id=id;
    }
    runners.clear();
    for(const id of spare)runners.set(id,runners.size);
  }
  function supply(i,dt){
    const slot=runners.get(i);
    if(count>=8&&slot>=2){
      const side=state.side==='port'?-1:state.side==='starboard'?1:(slot%2?-1:1);
      const p={deck:0,x:railPosts[side>0?1:0][slot-2],z:side*24,rail:true};
      const job=take(i,'smallarms/'+side+'/'+slot,p),at=arrived(i,job,dt,side);
      if(at){state.stationed++;job.progress=1;}
      tasks[i].weapon='musket';
      show(i,p,'smallarms',at?'火枪警戒':'前往迎敌舷','目标接近后瞄准射击','smallarms',job.progress,at);return;
    }
    const [deck,x,z]=magazines[slot];
    const side=count>=8?(state.side==='port'?-1:state.side==='starboard'?1:Math.sign(z)):state.side==='both'?(slot?-1:1):state.side==='port'?-1:1;
    const p=count>=8?{deck,x,z:Math.abs(z)*side,rail:true}:{deck:0,x:slot?370:232,z:side*23};
    const job=take(i,'powder/'+side+'/'+slot,p),at=arrived(i,job,dt,side);
    if(at){state.stationed++;job.progress=1}
    show(i,p,'battle',at?'供弹待命':'前往弹箱','弹药补给 · 随时接替炮手',state.ammo,job.progress,false,
      {x:p.x,side});
  }
  function prepare(i,dt){
    const c=hands[i],guns=state.stations.filter(g=>g.id===i);
    if(!guns.length)return supply(i,dt);
    const current=guns.find(g=>work[i]?.tag==='gun/'+g.key+'/'+state.ammo);
    const missing=g=>!g.blocked&&!g.ammo;
    const g=current&&missing(current)?current:guns.find(missing)||
      (current&&!current.blocked?current:guns.find(g=>!g.blocked)||guns[0]);
    const p=gunPost(g);
    const job=take(i,'gun/'+g.key+'/'+state.ammo,p);
    const at=arrived(i,job,dt,g.side);
    const side=g.side<0?'左舷':'右舷',shot=ammunition[state.ammo];
    if(at){
      state.stationed++;
      if(!formation.station){formation.station=true;onSpeak(i,'station')}
    }
    if(g.blocked){
      job.progress=0;
      show(i,p,'battle','炮位受损',side+'炮口受损，等待抢修',state.ammo,0,false,g);
      return;
    }
    if(at&&!g.ammo){
      const seconds={solid:2.3,chain:2.8,fireball:3.1}[state.ammo];
      job.progress=Math.min(1,job.progress+dt*(root.DeckRoster?.factor(c,1)||(c.role==='guard'?1.25:1))*(sim.roomWork?.('magazine')??1)/seconds);
      if(job.progress===1){
        g.ammo=state.ammo;
        if(!formation.loaded){formation.loaded=true;onSpeak(i,'loaded')}
      }
    }
    g.loading=g.ammo===state.ammo?1:at?job.progress:0;
    // A gunner primes each side in person. Once both are loaded the
    // paired firing lanyards can be pulled from either post on this deck.
    for(const pair of guns){
      pair.ready=at&&pair.ammo===state.ammo&&!pair.blocked;
      if(pair.ready)state.loaded++;
    }
    const action=!at?'前往'+side:g.ready?side+'待射':'装'+shot;
    show(i,p,g.ready?'battle':'load',action,side+' · '+shot,state.ammo,g.ready?1:job.progress,at&&!g.ready,g);
  }
  // Stand-down branch: secure the gun, then use the same route back to
  // the original watch as the patrol simulator. A rescue can interrupt
  // either step without cancelling that hand's obligation to return.
  function standDown(i,dt){
    const c=hands[i],assigned=state.stations.filter(g=>g.id===i);
    const gun=assigned.find(g=>g.ammo);
    let job=work[i];
    if(gun){
      job=take(i,'secure/'+gun.key,gunPost(gun));
      const at=arrived(i,job,dt,gun.side);
      if(at)job.progress=Math.min(1,job.progress+dt/1.25);
      show(i,job.p,'standDown',at?'收炮':'返回炮位','卸下炮弹，锁好炮架','standDown',job.progress,at,gun);
      if(job.progress<1)return;
      gun.ammo=null;
      if(assigned.some(g=>g.ammo))return;
    }else if(job&&job.tag!=='return'&&!job.tag.startsWith('secure/')){
      // Runners stow the loose powder before leaving the station.
      if(!job.stowing){job.stowing=true;job.progress=0}
      job.progress=Math.min(1,job.progress+dt/.9);
      show(i,job.p,'standDown','收弹','封好药箱，清空通道','standDown',job.progress,false);
      if(job.progress<1)return;
    }
    if(job?.tag!=='return'){
      sim.release(i);
      delete c.captainOrder;
      job=work[i]={tag:'return',path:c.path,p:c.path.at(-1)||c};
    }
    if(c.moving){
      show(i,job.p,'standDown','返回岗位','收炮完毕，恢复值守','standDown',.5,false);
    }else{
      returning.delete(i);forget(i);
    }
  }
  function summarize(){
    if(state.pending)return '船长发令 · '+labels[state.pending];
    if(state.anchor)return labels[state.anchor]+(state.anchor==='weigh'?' · '+state.anchorCrew+' 人':'')+' · '+Math.floor(state.anchorProgress*100)+'%';
    if(state.sail)return labels[state.sail]+' · '+Math.floor(state.sailProgress*100)+'%';
    if(state.phase==='standDown')return '归岗 '+(count-returning.size)+'/'+count;
    if(state.battle)return sides[state.side]+' · 待射 '+state.loaded+'/'+state.stations.length+(state.blocked?' · 受损 '+state.blocked:'');
    return motion.state.anchored?'锚泊值守':'日常值守';
  }
  // The mate is a relief watch, never an extra runner, gunner or medic.
  function guardWatch(side){
    if(!helm)return;
    const post=helm.guard(side),t=tasks[7],c=hands[7];
    if(post){
      const ready=c.deck===0&&!c.moving&&!c.climbing&&distance(c,post)<3;
      t.weapon='musket';
      show(7,post,'smallarms',ready?'火枪警戒':'前往迎敌舷','船长掌舵，警戒敌舰','smallarms',ready?1:0,ready);
    }else if(t?.kind==='smallarms'){
      Object.assign(t,{kind:'bridge',action:'',reason:'舵楼值守',targetId:null,working:false,
        progress:0,weapon:null,rifleYaw:null,shotFlash:0});
    }
  }
  // Resolve this after all crew assignments. A rifle never takes ownership
  // of a route, a gun station or an emergency job.
  function standby(c,t){
    if(c.deck!==0||c.dead||c.shipReserve||c.moving||c.climbing||!idle(c.id)||t.transport)return false;
    if(t.kind==='smallarms')return t.working&&t.weapon==='musket';
    if(t.kind==='battle')return !t.working&&t.progress===1&&work[c.id]?.tag.startsWith('powder/');
    return !c.captainOrder&&!c.autonomousOrder&&!t.working&&['manual','patrol','idle'].includes(t.kind);
  }
  function muskets(mark,shoot){
    if(flood.sinking||state.phase==='standDown'||duel?.state.active&&duel.state.silent||
       mark.range>musketRange||mark.off>60)return;
    for(const c of hands){
      if(c.id===6||c.id===7&&(!helm?.state.engaged||tasks[7]?.kind!=='smallarms'||c.z*mark.z<=0))continue;
      const t=tasks[c.id];
      if(t.rifleYaw!=null||!standby(c,t))continue;
      const target=t.weaponReload?mark:shoot(c);
      if(!target)continue;
      t.rifleYaw=Math.atan2(target.x+310-c.x,target.z-c.z);
      if(!t.weaponReload){t.weaponReload=6;t.shotFlash=.2;}
      if(t.shotFlash>0)t.action='火枪射击';
    }
  }
  // The exposed part of a monster draws supporting fire. Only its existing
  // cannon controller can break an arm or repel an attack.
  function support(mark){
    const T=root.DeckTactics||(typeof require==='function'&&require('./deck-tactics.js')),s=motion.state;
    const aim=T.relative(s,T.offset(s,mark.x,mark.z));
    muskets(aim,c=>{
      state.musketFire.push({ours:true,hit:true,age:0,gunner:c.id,ax:c.x,az:c.z,bx:310+mark.x,bz:mark.z,by:mark.y});
      root.DeckAudio?.naval('musket',T.offset(s,c.x-310,c.z));
      return mark;
    });
  }
  function lowerMuskets(){
    for(const t of tasks)t.rifleYaw=null;
    state.musketFire.length=0;
  }
  function update(dt,mark=null){
    if(!Number.isFinite(dt)||dt<=0)return;
    if(state.musketFire.length){
      for(const q of state.musketFire)q.age+=dt;
      state.musketFire=state.musketFire.filter(q=>q.age<1.05);
    }
    // One clock per hand, even when three enemy ships are in range.
    for(const t of tasks){
      t.rifleYaw=null;
      if(t.shotFlash)t.shotFlash=Math.max(0,t.shotFlash-dt);
      if(t.weaponReload)t.weaponReload=Math.max(0,t.weaponReload-dt);
    }
    if(flood.sinking){
      if(!abandoned)clear();
      abandoned=true;state.summary='撤离炮位';return;
    }
    abandoned=false;
    rush.left=rush.left>dt+1e-9?rush.left-dt:0;
    rush.cooldown=rush.cooldown>dt+1e-9?rush.cooldown-dt:0;
    // The critical window is shorter than a normal spoken order plus a reply.
    if(!rush.cooldown&&duel?.state.active&&duel.state.auto&&!duel.state.result&&
       (flood.critical>0||flood.total>=Flood.danger))startRush();
    reply-=dt;
    if(state.pending){
      delay-=dt;
      if(delay<=0){
        const key=state.pending;state.pending=null;
        dispatch(key);
        reply=.45;
      }
    }
    speak();
    // Ordinary watch is entirely owned by the original patrol controller.
    if(duel?.state.active&&(duel.state.auto||duel.state.silent)&&!state.manualSide&&state.phase==='ready'&&
       !duel.locked()&&!state.pending&&!state.queue.length){
      const battery=duel.battery?.()||(duel.state.off<55?autoSide():state.side);
      if(state.side!==battery)form(battery);
    }
    const free=new Set();
    for(const c of staff){
      const i=c.id;
      if(work[i]&&(!idle(i)||work[i].path!==c.path))forget(i);
      if(idle(i))free.add(i);
    }
    state.loaded=state.stationed=state.blocked=0;
    for(const g of state.stations){
      g.ready=false;g.loading=0;g.blocked=gunBlocked(g);
      if(g.blocked){g.ammo=null;state.blocked++}
    }
    anchorWork(free,dt);sailWork(free,dt);
    if(state.phase==='ready'&&!duel?.locked())distribute(free);
    if(state.phase==='standDown'){
      for(const i of returning)if(hands[i].recital)returning.delete(i);
      for(const g of state.stations)if(g.id==null)g.id=g.crew;
    }
    if(formation&&!formation.heard){
      const responders=[...free].filter(i=>state.battle||returning.has(i));
      const lead=responders.find(i=>hands[i].role==='guard')??responders[0];
      if(lead!=null)acknowledge(formation,lead);
    }
    for(const i of free){
      if(state.phase==='ready')prepare(i,dt);
      else if(returning.has(i))standDown(i,dt);
      else forget(i,true);
    }
    if(state.phase==='standDown'&&!returning.size){
      state.phase='watch';state.stations=[];state.blocked=0;formation=null;
    }
    const battle=duel?.state;
    guardWatch(battle?.active&&!battle.result&&!duel.locked()&&state.phase!=='standDown'?
      battle.side||1:mark?Math.sign(mark.z)||1:0);
    if(mark)support(mark);
    state.summary=summarize();
  }
  function cancelQueue(){
    state.pending=null;state.queue.length=0;delay=reply=0;
  }
  function progress(side,ammo=state.ammo){
    const guns=state.stations.filter(g=>g.side===side&&!g.blocked);
    if(!guns.length||ammo!==state.ammo||state.phase!=='ready')return 0;
    const load=guns.reduce((v,g)=>v+(g.ready?1:g.loading||0),0)/guns.length;
    const remaining=duel?.cooldown?.(side)??(side===duel?.state.side?duel.state.reload:0);
    return Math.min(load,Math.max(0,1-(remaining||0)/4.5));
  }
  return {state,issue,planned,volley,muskets,lowerMuskets,update,reset,relieve,cancelQueue,progress,get sailRevision(){return sailRevision},connect:other=>{duel=other}};
}
const api={create,rushDuration,rushCooldown,musketRange,labels,maneuvers,anchorCenter,anchorPoint,fallTime,haulWork};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckOrders=api;
})(typeof window==='undefined'?globalThis:window);
