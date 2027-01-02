window.DeckTitle.enter(()=>{
/* The camera, picker and crew use one shared 3D transform. */
(()=>{
'use strict';
const T=THREE, $=id=>document.getElementById(id),stage=$('stage'),manual=$('manual'),
  {sin,cos,abs,min,max,PI,round,exp}=Math, clamp=(a,b,c)=>max(b,min(a,c));
let renderer;
try{
  renderer=new T.WebGLRenderer({canvas:stage,antialias:true,alpha:true,powerPreference:'high-performance'});
}catch(error){$('failure').hidden=false;window.DeckLoading?.fail('当前浏览器无法启动 3D 画面，请启用硬件加速后重试。');return}
const scene=new T.Scene(),camera=new T.OrthographicCamera(-300,300,190,-190,.1,5000);
const cameraDirector=DeckCameraDirector(camera);
// The camera interpolates independently. Retain just the outgoing WebGL
// frame while upper decks disappear, without cloning a second live scene.
const blendLayer=document.createElement('canvas');
blendLayer.id='deck-blend';blendLayer.setAttribute('aria-hidden','true');
blendLayer.hidden=true;stage.after(blendLayer);
let renderedMode,blendAnimation;
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
function blendDeck(){
  if(renderedMode===undefined||renderedMode===mode||reduceMotion.matches||viewportChanged||ports.state.docked)return;
  // The default WebGL buffer is discarded between frames. Draw the still
  // current scene before cameraFrame changes visibility and clipping planes.
  renderer.render(scene,camera);
  const ctx=blendLayer.getContext('2d');
  const previous=blendAnimation&&Number(getComputedStyle(blendLayer).opacity);
  blendAnimation?.cancel();
  if(blendLayer.width!==stage.width||blendLayer.height!==stage.height){
    blendLayer.width=stage.width;blendLayer.height=stage.height;
  }
  // On rapid switches keep the fraction of the previous fade still visible.
  ctx.globalAlpha=1-(previous||0);ctx.drawImage(stage,0,0);ctx.globalAlpha=1;
  blendLayer.hidden=false;
  blendAnimation=blendLayer.animate([{opacity:1},{opacity:0}],{duration:300,easing:'ease-in-out'});
  blendAnimation.onfinish=()=>{blendLayer.hidden=true;blendAnimation=null;};
}
const world=StackShip.create(scene),tracks=DeckWake(scene),sea=deckWater(scene,tracks,DeckSceneLab.scenario==='pvp');
const dolphins=DeckDolphins.create(scene);
const seabirds=DeckSeabirds.create(scene);
const flooding=DeckFlood.create((x,y)=>StackShip.slice(y).beam(x));
const {modules,state:flood}=flooding;
const motion=DeckMotion.create(),wind=DeckWind.create(),talk=DeckTalk.create(DeckLines);
const life=DeckLife.create({random:DeckSceneLab.catchDraw});
const damage=DeckDamage.create(scene,world,modules,(x,z)=>DeckWaves.surface(motion.state,x,z),flood);
const pivot=new T.Vector3(310,-50,0),inverseRoot=new T.Matrix4();
const keys=new Set(),localRay=new T.Ray(),normal=new T.Vector3(0,0,1);
const sectionPlane=new T.Plane(new T.Vector3(0,0,-1),25);
const lowWalls=world.levels.map(()=>new T.Plane(new T.Vector3(0,-1,0),5));
renderer.localClippingEnabled=true;
for(let k=0;k<3;k++){
  const deck=world.levels[k];
  for(const {mesh} of deck.walls){mesh.material=mesh.material.clone();mesh.material.clippingPlanes=[lowWalls[k]];}
  for(const mesh of [deck.cargo,...(k<2?[deck.floor]:[])]){
    mesh.material=mesh.material.clone();
    mesh.material.clippingPlanes=[sectionPlane];
  }
}
function lights(parent){
  const sky=new T.HemisphereLight(0xfff6ea,0xb1d9f8,1.86);
  const sun=new T.DirectionalLight(0xffedc9,2.03),rim=new T.DirectionalLight(0xfff9ed,1.05);
  sun.position.set(-260,530,330);rim.position.set(230,190,-440);parent.add(sky,sun,sun.target,rim);
  const original=sun.position.clone(),target=new T.Vector3(),shadow=sun.shadow;
  shadow.autoUpdate=false;
  const pixels=Math.min(renderer.capabilities.maxTextureSize,2048);shadow.mapSize.set(pixels,pixels);
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  Object.assign(shadow.camera,{left:-820,right:820,top:820,bottom:-820,near:80,far:2900});
  shadow.camera.updateProjectionMatrix();shadow.bias=-.00021;shadow.normalBias=.65;
  let frameKey=null,marine=null;
  const overcast=new T.Color(0x9fcde3),filtered=new T.Color(0xd2e3dd);
  return (s,port,buildings)=>{
    DeckPersonShadow.sunlight(sun,s);
    // Rebuild the static map only on a change of berth or cutaway.
    if(marine){
      sky.color.copy(marine.sky);sky.intensity=marine.fill;
      sun.color.copy(marine.sun);sun.intensity=marine.key;rim.intensity=marine.rim;
      if(port||!s.giantWeather)marine=null;
    }
    if(!port){
      if(frameKey!==null){
        renderer.shadowMap.enabled=sun.castShadow=false;sun.position.copy(original);sun.target.position.set(0,0,0);
        sky.color.set(0xfff6ea);sun.color.set(0xffedc9);frameKey=null;
      }
      const shade=s.giantWeather?.shade||0;
      if(shade>0){
       marine??={sky:sky.color.clone(),fill:sky.intensity,sun:sun.color.clone(),key:sun.intensity,rim:rim.intensity};
       sky.intensity=marine.fill*(1-.13*shade);sun.intensity=marine.key*(1-.43*shade);
       sky.color.lerp(overcast,shade*.63);sun.color.lerp(filtered,shade*.6);rim.intensity=marine.rim*(1+.14*shade);
      }
      return;
    }
    const day=s.daylight??1;
    sky.intensity=.61+.88*day;sky.color.set(0xa7c9ff).lerp(new T.Color(0xd2ecff),day);
    sun.intensity=.27+2.98*day;sun.color.set(0x7ca3ff).lerp(new T.Color(0xffebc7),day);
    rim.intensity=.13+.39*day;
    const key=port+'-'+s.heading+'-'+s.north+'-'+s.east+'-'+buildings.map(b=>+b.open).join('');
    if(key===frameKey)return;
    frameKey=key;renderer.shadowMap.enabled=sun.castShadow=true;
    const town=islandsView.entries.find(e=>e.island.port===port).town;
    town.localToWorld(target.set(-50,0,110));sun.target.position.copy(target);
    sun.position.copy(town.localToWorld(target.set(-905,1260,720)));
    shadow.needsUpdate=true;
  };
}
const lightPort=lights(scene);
const D=DeckRoutes.DECKS;
function clearance(k,x){
  if(k===-1)return [x>119&&x<136?-6:-28,28];
  const radius=StackShip.slice(-32*k).beam(x)-10;
  if(k===0)return [[163,286,429].some(n=>abs(x-n)<13)?0:-min(radius,27),min(radius,27)];
  if(k===1){
    if([178,215,381,424].some(n=>abs(x-n)<8))return [-5,6];
    return [x<146||x>443?-8:-11,min(radius,17)];
  }
  return [x<184||x>402?-5:-9,min(radius,15)];
}
const sim=DeckRoutes.create(DeckRoster.fresh().crew,clearance,{capstan:true,stations:DeckInstruments.stations});
const captain=sim.addCaptain(),helm=DeckHelm.create(sim,talk.speak),steering=helm.state;
sim.enlist(DeckRoster.reserve());
DeckCrewNames.bind(sim.crew);
const mate=sim.crew[7],role=p=>p===captain?'船长':p===mate?'大副 · 舵手':DeckRoster.ROLES[p.role];
const systems=DeckSystems.create(false,talk.speak,life.change);
const rudderPhysics=DeckPhysics.create();
motion.state.gear=systems.parts;
const rescue=DeckRescue.create(sim,systems,life.change,()=>life.state.stock.timber,()=>motion.state.docked),tasks=rescue.state.tasks;
const salvo=DeckSalvo.create(world,(x,z)=>DeckWaves.surface(motion.state,x,z),()=>motion.state);
function fire(shots){
  if(!shots.length)return flash('暂无可用炮位，请检查装填、受损和射界');
  if(duel.state.active)duel.launch(shots);else salvo.launch(shots);
  flash(DeckOrders.labels[shots[0].ammo]+' · '+shots.length+' 门开火');
}
const orders=DeckOrders.create({helm,sim,motion,rescue,damage,wind,flood,modules,onSpeak:talk.speak,onCommand:DeckAudio.command,onVolley:fire,pay:life.change});
const channel=DeckChannel.create(talk.speak),current=DeckCurrent.create(scene,world,tracks);
function celebrate(){
  if(!flood.sinking&&!flood.sunk&&talk.celebrate(sim.crew))DeckAudio.cheer();
}
const isPvp=DeckSceneLab.scenario==='pvp';
const battleOptions={motion,helm,wind,orders,damage,flood,rescue,modules,channel,
  onSpeak(id,kind,...args){
    if(kind==='sighted')return talk.stopCheer();
    if(kind==='victory'||kind==='incoming'&&$('debug').hidden)return;
    talk.speak(id,kind,...args);
  },
  onRecord:(record,q)=>salvage.note(record,q),
  onClear(won){battle.resume();if(won)celebrate()},onEvent:flash,
  systems,crew:sim.crew,seed:new URLSearchParams(location.search).get('seed'),
  onLaunch:salvo.track,onResolve:salvo.resolve,
  muzzle:g=>DeckSalvo.muzzle(g.x,g.side,g.deck).applyMatrix4(world.root.matrixWorld)};
const duel=isPvp?DeckPvp.create({...battleOptions,life,sim,flooding,onClear:celebrate,
    align:s=>DeckPvpView.alignHull(world.root,flooding.pose(s),pivot)},
    DeckPvpView.rival(scene,clearance,motion.state)):
  DeckFleet.create(battleOptions);
function patrolVisible(p,margin=600){
 const s=motion.state,a=s.heading*Math.PI/180,n=p.north-s.north,e=p.east-s.east;
 const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 return frustum.intersectsSphere(new T.Sphere(new T.Vector3(310+n*Math.cos(a)+e*Math.sin(a),70,e*Math.cos(a)-n*Math.sin(a)),margin));
}
function sighting(text,distance,guard){
  const p=sim.crew.find(c=>{
    const j=living.routine.jobs.get(c.id);
    return c.lookoutDuty&&!c.moving&&!tasks[c.id]?.injured&&j?.kind==='lookout'&&
      (j.mast==='deck'||j.elapsed>=DeckRoutine.durations.lookout);
  });
  const inSight=p&&distance<=1800+DeckRoster.stats(p)[3]*12;
  if(!inSight&&!guard)return false;
  talk.speak(inSight?p.id:7,'sighted',text);
  flash((inSight?p.name+'（瞭望员）警报：':mate.name+'：')+text,true,'sighting');
  return true;
}
const drillSeed=new URLSearchParams(location.search).get('seed');
const voyage=DeckVoyage.create({motion,duel,
 random:DeckSceneLab.scenario&&drillSeed?DeckGunnery.source(Number(drillSeed)):Math.random,
 isVisible:patrolVisible,onEvent:flash,onCollision:hit=>{const part=modules.filter(m=>m.side===hit.side&&m.band===1).sort((a,b)=>abs(a.x-hit.x)-abs(b.x-hit.x))[0];if(part)damage.hit(hit.side,part,hit.speed>3.5?2:1);flash('碰撞警报：船壳受损！',true);},onSight:sighting}),voyageView=DeckVoyage.view(scene,voyage,motion);
const pets=DeckPets.create(),petView=DeckPets.view(world,pets);
const combat=duel.state;
const journal=DeckJournal.create({life,motion,helm,orders,channel,voyage,duel,flood,notify:flash,harborMode:true});
const ports=DeckPorts.create({motion,helm,life,journal,orders,voyage,duel,flood,sim,rescue,systems,damage,flooding,notify:flash,onPersonnel(c){living.routine.social.finish("人员变更");living.routine.cancel(c.id);living.jobs.delete(c.id);talk.cancel();}}),islandsView=DeckIslandsView(scene,motion);
channel.boundary=journal.passage.boundary;
const fx=DeckFloodFX.create(scene,world);
const visibleDeck=c=>max(0,c.deck);
const monitor=DeckMonitor.create($('monitor-canvas'),id=>select(id,true),k=>view(k));
function person(parent,id){return DeckPerson(parent,id);}

const sailors=sim.crew.map(c=>person(world.root,c.id));
// Bind the player hull before the separate cutter is parented to it.
const paintHull=DeckPaint.bind(world.root);
const band=DeckInstruments.create(world,sailors);
const cutter=DeckCutter(world,sailors);
const paintCutter=DeckPaint.bind(cutter.root);
ports.bindPaint((id,colors)=>{
  if(id==='cutter2')paintCutter(colors);
  else if(paintHull(colors))damage.refreshPaint();
});
const gear=DeckTools.create(world,sailors);
const raider=DeckRaider.create(scene,world,sailors);
const raiders=[raider];
const drawWrecks=DeckRaider.wrecks(scene);
const crewPresence=DeckCrewPresence({world,sailors,sim,rescue,duel});
const duty=DeckDuty.create(world,sailors);
const impactDraw=DeckImpactView.create(scene,world,sailors,motion.state);
const grips=[6,7].map(id=>DeckWheel.create(world,sailors[id],id));
const marker=new T.Mesh(new T.RingGeometry(7.4,9,24),new T.MeshBasicMaterial({color:0xffea82,side:T.DoubleSide,depthTest:false,transparent:true}));
marker.rotation.x=-PI/2;marker.renderOrder=3;world.root.add(marker);marker.userData.cutterKeep=true;
const pin=document.createElement('span');$('pins').append(pin);
const dots=new T.InstancedMesh(new T.BoxGeometry(2.4,1.5,2.4),
  new T.MeshBasicMaterial({color:0xfff2a7,depthTest:false,transparent:true,opacity:.93}),140);
dots.frustumCulled=false;dots.renderOrder=2;world.root.add(dots);dots.userData.cutterKeep=true;
const portraits=[];
// The roster uses the same artwork as the dialogue window. Rendering each
// crew model into a discarded canvas here would stall the first ship frame.
for(const c of sim.crew){
  const b=document.createElement('button');
  b.innerHTML=DeckCharacterArt.html(c.id,'roster-art',c.name);b.append(c.name);b.dataset.id=c.id;b.title=c.name+' · '+role(c);
  b.onclick=()=>select(c.id,true);portraits.push(b);
}
const rankedCrew=[...sim.crew].sort(DeckShips.compare);for(const c of rankedCrew)$('team').append(portraits[c.id]);
let watch=0;
function manifest(group){
  watch=group;
  portraits.forEach((b,i)=>b.hidden=Math.floor(rankedCrew.findIndex(c=>c.id===i)/8)!==watch);
  $('other-watch').innerHTML=(watch?'乙班':'甲班')+'<small>'+(watch?'2/2':'1/2')+' ›</small>';
  $('other-watch').title=(watch?'切换到甲班':'切换到乙班')+' · V';
}
$('other-watch').onclick=()=>manifest(1-watch);
$('aboard').textContent=sim.crew.filter(c=>!c.ashore).length+' 人';
manifest(0);
let kraken,krakenView,giant,giantView;
let w,h,viewportChanged=false,clock=0,selected=captain.id,mode='ship',follow=false,paused=false,cardCamera=null;
let cameraRevision=0,islandShot=null,islandYaw=.49;
let inspectingGalley=false;
let yaw=.49,tilt=.52,zoom=1,panX=0,panY=0,spread=0;
let camX=321,camY=45,camZ=0,scale=1,pitch=tilt;
const shipFloor=(k)=>-32*k+spread*(2-k);
const feet=p=>{
  const v=new T.Vector3(p.x,p.y<198?shipFloor(0)+(198-p.y)*.8:shipFloor((p.y-198)/40),p.z);
  if(motion.state.shipId!=='cutter2'){
    DeckOfficers.wheelStep(v,p);
    return v;
  }
  cutter.point(v);
  DeckOfficers.cutterPoint(v,p,motion.state.fteStage);
  return v;
};
const visualFeet=p=>{
  const v=feet(p),j=living.routine.jobs.get(p.id);
  if(p.aerialReturn)v.y+=living.routine.state.descents.find(d=>d.id===p.id)?.height||0;
  if(j&&!p.moving){
    const a=DeckRest.sample(j)||DeckRoutine.aerial(j);
    if(a){v.x=a.x;v.z=a.z;v.y+=a.height;}
    else if(j.kind==='rest'&&(j.pose==='sleep'||j.pose==='lie'))DeckPoses.restPosition(v,sailors[p.id].officer,j);
    else if(j.kind==='rest'&&j.pose==='hang'){const f=min(1,j.elapsed/3);v.y+=14.6*f;v.x+=(j.x-v.x)*f;v.z+=(12-v.z)*f;}
  }
  return v;
};
const project=vec=>{
  const p=vec.clone().applyMatrix4(world.root.matrixWorld).project(camera);
  return {x:(1+p.x)*w*.5,y:(1-p.y)*h*.5};
};
function fold(id,hidden){
  if(id==='helm'&&!hidden&&!$('tactical-more').hidden)$('tactical-close').click();
  if(id==='helm'&&!hidden&&(innerWidth<960||innerHeight<680)){
    $('debug').hidden=true;$('debug-toggle').setAttribute('aria-expanded','false');
  }
  $(id).classList.toggle('folded',hidden);
  $(id+'-toggle').setAttribute('aria-expanded',!hidden);
  $(id==='helm'?'hfold':'mfold').textContent=hidden?'+':'−';
  if(id==='monitor'&&$('preview-open')){
    const preview=$('preview-open');preview.setAttribute('aria-expanded',!hidden);
    preview.setAttribute('aria-label',hidden?'展开船舱预览':'收起船舱预览');
  }
}
let mooringDetail=false;
function sizeScene(){
  mooringDetail=!!islandShot;
  const ratio=DeckSettings.ratio(mooringDetail?'mooring':'sea',w,h);
  if(renderer.getPixelRatio()!==ratio||stage.width!==Math.floor(w*ratio)||stage.height!==Math.floor(h*ratio)){
    renderer.setDrawingBufferSize(w,h,ratio);
  }
}
function resize(){
  w=Math.round(visualViewport?.width||innerWidth);h=Math.round(visualViewport?.height||innerHeight);document.documentElement.style.setProperty('--app-height',h+'px');
  fold('helm',true);
  sizeScene();
  viewportChanged=true;
  // Resizing the WebGL buffer clears the seabed but leaves the 2D
  // labels intact. Repaint both before a rotated screen is presented.
  const diving=window.DeckDemo?.dive;
  if(diving?.state.phase==='swim'&&!renderer.getContext().isContextLost())diving.draw();
}
addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);resize();
const isSolo=()=>Number.isInteger(+mode);
const isCloseView=()=>allowed({deck:0})&&(follow||mode==='0'||(mode==='ship'||mode==='cut')&&zoom>=1.65);
function focusCards(active){
  if(active){
    if(cardCamera)return;
    const saved={mode,selected,yaw,tilt,zoom,panX,panY,follow};
    view('0');cardCamera=saved;selected=captain.id;yaw=.08;tilt=.78;zoom=1;
    keys.clear();command.clear();fold('helm',true);fold('monitor',true);command.debug(false);updateHud();
  }else if(cardCamera){
    const saved=cardCamera;cardCamera=null;
    if(duel.locked()||combat.result||flood.sinking){view('ship');return}
    ({mode,selected,yaw,tilt,zoom,panX,panY,follow}=saved);updateHud();
  }
}
function allowed(c){
  if(c.dead||c.ashore||c.portAway)return false;
  if(motion.state.shipId==='cutter2')return true;
  if(living.fishing.shot==='walk')return visibleDeck(c)===visibleDeck(captain);
  if(c.deck===-1&&!world.levels[0].base.getObjectByName('Captain cabin roof').visible)return false;
  return mode==='cut'||mode==='section'||(mode==='ship'?visibleDeck(c)===0:+mode===visibleDeck(c));
}
function view(next){
  if((duel.locked()||combat.result)&&next!=='ship')return;
  if(flood.sinking&&next!=='ship')return;
  if(cardCamera){living.routine.social.leaveCaptain();focusCards(false)}
  inspectingGalley=false;
  cameraRevision++;mode=String(next);panX=panY=0;zoom=1;follow=false;
  updateHud();
}
function reset(){
  if(cardCamera){living.routine.social.leaveCaptain();focusCards(false)}
  cameraRevision++;islandYaw=yaw=.49;tilt=mode==='ship'?.52:mode==='cut'?.42:.83;
  zoom=1;panX=panY=0;follow=false;updateHud();
}
function select(id,locate=false){
  if(flood.sinking||duel.locked()||combat.result)return;
  selected=id;manifest(Math.floor(id/8));
  const c=sim.crew[id],tracked=follow;
  if(!allowed(c))view(visibleDeck(c));
  follow=tracked;
  if(locate&&!follow){
    const p=project(feet(c));
    if(p.x<70||p.x>w-70||p.y<95||p.y>h-100){panX=panY=0;zoom=1}
  }
  updateHud();
}
function setFollow(){
  if(flood.sinking||duel.locked()||combat.result)return;
  if(cardCamera){living.routine.social.leaveCaptain();focusCards(false)}
  follow=!follow;
  if(follow){mode=String(visibleDeck(sim.crew[selected]));panX=panY=0}
  zoom=1;updateHud();
}
let notification;
function flash(message,alert=false,source=''){
  const warning=alert||/警报|敌舰|敌船|进水失控/.test(message);
  if(!warning&&$('notice').dataset.until>performance.now())return;
  $('notice').toggleAttribute('data-sighting',source==='sighting');
  $('notice').textContent=message;$('notice').className=warning?'show alarm':'show';
  $('notice').setAttribute('role',warning?'alert':'status');$('notice').dataset.until=warning?performance.now()+6500:0;
  clearTimeout(notification);notification=setTimeout(()=>$('notice').className='',warning?6500:2200);
}
function setPause(){
  paused=!paused;
  keys.clear();command.clear();
  $('pause').querySelector('use').setAttribute('href',paused?'#i-play':'#i-pause');
  $('pause').setAttribute('aria-label',paused?'继续':'暂停');
  $('pause').classList.toggle('active',paused);
  if(!isPvp)flash(paused?'已暂停，可继续下令':'继续航行');
}
let hudKey='';
function updateHud(){
  const c=sim.crew[selected];
  const key=[selected,mode,follow,c.deck,c.moving,c.climbing,flood.sinking,steering.owner,steering.approaching,orders.state.phase,
    combat.phase,combat.tactic,...sim.crew.map(p=>p.ordered),...tasks.map(t=>t.action+t.reason)].join(',');
  if(key===hudKey)return;hudKey=key;
  document.querySelectorAll('[data-view]').forEach(b=>{
    b.classList.toggle('active',b.dataset.view===mode);b.setAttribute('aria-pressed',b.dataset.view===mode);
  });
  portraits.forEach((b,i)=>{
    const task=tasks[i],job=task&&!['manual','patrol','bridge'].includes(task.kind);
    b.classList.toggle('active',i===selected);b.classList.toggle('busy',sim.crew[i].ordered&&!job);
    b.toggleAttribute('data-hurt',!!task?.injured);
    if(job)b.dataset.job=task.action;else delete b.dataset.job;
    const actor=sim.crew[i];
    b.title=actor.name+' · '+role(actor)+(' · 战斗 '+DeckRoster.stats(actor)[1])+(task?' · '+task.reason:'');
    b.setAttribute('aria-pressed',i===selected);
  });
  $('name').textContent=c.name;$('role').textContent=c===captain?
    (steering.engaged?'掌舵':steering.approaching?'交接中':combat.active?'指挥':'步行'):role(c);
  const action=c.climbing?'上下梯':c===captain?(c.moving?'移动中':'待命'):c.ordered?(c.moving?'执行指令':'原地待命'):'自主巡视';
  const atWheel=steering.owner===c.id?'掌舵中':c===mate?'舵楼待命':steering.approaching&&c===captain?'前往舵轮':null;
  $('state').textContent=D[c.deck].name+' · '+(atWheel||tasks[selected]?.action||action);
  $('release').hidden=true;
  $('follow').classList.toggle('active',follow);$('follow').setAttribute('aria-pressed',follow);
  $('guide').textContent=flood.sinking?'进水失控 · 船体正在下沉':combat.active?
    'H 船长命令 · G 接舵 / 交舵 · 空格 暂停 · R 镜头复位':steering.engaged?
    'A / D 打舵 · 松手回舵 · G 交还舵手 · F 跟随 · 1 整船':
    'WASD 移动 · G 掌舵 · Q / E 下楼 / 上楼 · F 跟随 · H 命令 · 空格 暂停';
}
function instruments(){
  const s=motion.state,d=damage.state;
  const text=(id,value)=>{if($(id).textContent!==String(value))$(id).textContent=value};
  text('knots',s.speed.toFixed(1));text('area',round(s.sail*100)+'%');
  text('nm',s.distance.toFixed(2)+' 海里');
  text('holes',d.breaches);text('fires',d.fires);
  const nav=channel.state;
  $('reef-alert').hidden=!nav.reason||flood.sinking||!!combat.result||duel.locked();
  if(nav.reason)text('reef-alert',nav.reason+' · '+DeckMotion.formatMiles(nav.distance*DeckTactics.metre));
  $('fires').style.color=d.fires?'#ff905b':'';$('holes').style.color=d.breaches?'#ffbc70':'';
  for(const [i,t] of tasks.entries())if(portraits[i].hasAttribute('data-job')){
    portraits[i].style.setProperty('--done',round(t.progress*100)+'%');
  }
  control.draw();
  command.draw();
  battle.draw(mode);
  $('wreck').hidden=!flood.sunk||combat.active;
  if(!$('monitor').classList.contains('folded'))monitor.draw(sim.crew,selected,d,clock,flood,modules,tasks);
}
const target=new T.Vector3();
// Project the real extents of both hulls and masts onto the camera axes.
// Reserve space for commands even when the target crosses behind the stern.
function fleetFraming(s,c,v,u){
  const clash=duel.locked()||combat.melee,finished=!!combat.result;
  const compact=w<960||h<620,portrait=w<640;
  const ambush=!clash&&!finished&&combat.foe?.kind==='skeleton';
  const pack=ambush&&combat.foe.squad?.count>1;
  const clear=$('debug').hidden;
  const box=isPvp&&pvp?.bounds(w,h);
  const left=box?box.left:finished||clash?16:portrait?(pack&&$('scene-exit')?54:10):
    clear?($('scene-exit')?54:30):compact?194:varMargin()+248;
  const right=box?box.right:finished||clash?16:portrait?(ambush?58:10):compact?14:
    $('helm').classList.contains('folded')?30:varMargin()+238;
  const top=box?box.top:portrait?(clash||finished?82:ambush&&!clear?242:ambush?146:182):h<490?(pack?91:ambush?104:54):104;
  const reserve=box?box.bottom:finished?185:clash?(h<490?122:200):portrait?(ambush?min(153,h*.2):214):h<490?(pack?115:ambush?90:51):159;
  const picking=!$('tactical-more').hidden&&!$('switch-foe').hidden;
  const bottom=picking?max(reserve,min(h*.51,$('maneuvers').offsetHeight+26)):reserve;
  const x0=310+combat.x*.5,y0=clash?-8:44,z0=combat.z*.5;
  let x1=Infinity,x2=-Infinity,y1=Infinity,y2=-Infinity;
  function point(x,y,z){
    const a=(x-x0)*c-(z-z0)*s,b=(y-y0)*u-((x-x0)*s+(z-z0)*c)*v;
    x1=min(x1,a);x2=max(x2,a);y1=min(y1,b);y2=max(y2,b);
  }
  if(clash){
    for(const x of [121,483])for(const z of [-65,65])for(const y of [-48,26]){
      point(x,y,z);point(x+combat.x,y-14,z+combat.z);
    }
  }else{
    const hulls=duel.all.filter(d=>d.state.active&&!d.state.result).map(d=>d.state);
    const group=combat.foe?.squad;
    // Include the launch lanes before they become visible. Start the
    // shot wide enough for the last ship, without drawing her early.
    if(ambush&&group)for(const entry of group.entries.slice(group.launched)){
      hulls.push({foe:DeckTactics.offset(entry,-(entry.at-combat.elapsed)*entry.speed*DeckTactics.knot,0),
       phase:'rising',elapsed:0});
      hulls.at(-1).foe.heading=entry.heading;
    }
    if(!hulls.length)hulls.push(combat);
    for(const side of [-1,1]){
      for(const x of [75,520])for(const y of [-73,34])point(x,y,side*52);
      point(608,62,0);point(152,184,side*49);point(292,236,side*43);point(431,194,side*56);
      for(const encounter of hulls){
       const rel=DeckTactics.relative(motion.state,encounter.foe),a=(encounter.foe.heading-motion.state.heading)*PI/180;
       // Reserve the full leap before the bow moves. Ease the headroom
       // away on descent, so the camera never chases a submerged mast.
       const lift=encounter.phase==='rising'?clamp((DeckSkeleton.land-encounter.elapsed)/1.16,0,1):0;
       const foe=encounter.foe;
       const depth=foe.sink>0?foe.pose.heave:0;
       const outline=isPvp?[[-235,-73,52],[210,-73,52],[298,62,0],[-158,184,49],[-18,236,43],[121,194,56]]:
         [[-163,25,34],[-157,-72,34],[173,-72,39],[219,26,4],[-46,163,55],[78,130,55]];
       for(const [x,y,z] of outline){
        point(310+rel.x+x*cos(a)-side*z*sin(a),depth+y+(y>0?lift*(x>0?91:69):0),rel.z+x*sin(a)+side*z*cos(a));
       }
      }
    }
  }
  const rx=(x1+x2)*.5,ry=(y1+y2)*.5;
  return {x:x0+rx*c-ry*s*v,y:y0+ry*u,z:z0-rx*s-ry*c*v,
    fit:min(max(90,w-left-right)/(x2-x1+24),max(100,h-top-bottom)/(y2-y1+18)),
    dx:(right-left)*.5,dy:(top-bottom)*.5};
}
function varMargin(){return clamp(w*.023,16,40)}
// Only the close-action rehearsal starts on the enemy deck. Release
// the camera on the first order, or pull back before the cannon volley.
function crewShot(){
  if(!combat.active||!combat.foe?.observeCrew||combat.result||combat.tactic||
     mode!=='ship'||follow||combat.foe.flood.sinking)return 0;
  const t=clamp((11.5-combat.elapsed)/2,0,1);
  return t*t*(3-2*t);
}
function cameraFrame(dt,snap){
  if(ports.state.docked){mode='ship';follow=false;}
  const intro=motion.state.fteStage==='intro';
  const a=snap||intro?1:1-exp(-dt*10);
  // Once the sinking shot is over, show the survivor's sails in the
  // debrief. A pan or pinch from live play must not crop the ship out.
  const report=isPvp&&!!combat.result;
  const settling=report&&combat.range<185&&max(flood.sink,combat.foe.sink)<.72;
  if(report){
    zoom=1;panX=panY=0;
    if(!settling){
      const bearing=combat.result==='wreck'?(combat.foe.heading-motion.state.heading)*PI/180:0;
      yaw+=Math.atan2(sin(.49-bearing-yaw),cos(.49-bearing-yaw))*a;
      tilt=.52;
    }
  }
  const section=mode==='section';
  pitch+=((section?tilt*.33:tilt)-pitch)*a;
  const pursuit=motion.state.fteOcean&&fte.pursuit(w,h,!$('helm').classList.contains('folded')&&$('helm').clientWidth>0);
  const immersion=dive.framing(),turn=immersion||0,sideOn=min(1,turn*3.4);
  const close=crewShot(),gunView=close&&combat.foe.observeCrew==='guns';
  // Look along the shrouds so the near edge of the sail clears both breeches.
  const recoveryYaw=mode==='ship'?salvageView.angle():null;
  // Frame the real service models while moored. An orbit gesture still
  // rotates the shot, and zooming to deck scale hands back the normal view.
  const trading=mode==='ship'&&!follow&&zoom<1.65&&!ports.state.docked&&motion.state.anchored&&
    !cardCamera&&!living.fishing.shot&&immersion==null&&recoveryYaw==null&&ports.canTrade()&&ports.market();
  const shot=trading?.boat?islandsView.mooring(trading.id):null;
  const back=shot?clamp((1.65-zoom)/.65,0,1):0;
  if(shot&&islandShot?.id!==shot.id)islandYaw=yaw;
  if(!shot&&islandShot)clearDockCursor();
  islandShot=shot;
  let marketYaw=yaw;
  if(shot){
    const rel=Math.atan2(-shot.x,-shot.z)-shot.angle;
    const offset=Math.atan2(sin(rel),cos(rel));
    const slant=w>h?(offset>.28?-1:1)*(h<=500?.81:.67):0;
    const turn=shot.angle+clamp(offset+slant,-.84,.84)-islandYaw;
    marketYaw+=Math.atan2(sin(turn),cos(turn))*back;
  }
  const angle=recoveryYaw??(pursuit?pursuit.yaw:marketYaw*(1-sideOn)+(close?close*(DeckWind.delta(motion.state.heading,combat.foe.heading)*PI/180-(gunView?.49:.15)-yaw):0));
  // At a shallow angle the submerged hull can pass behind our own
  // sails. Follow the descent from higher up while both ships are in view.
  const sinking=battle.fleet&&!follow&&combat.active?combat.foe?.sink||0:0;
  const watch=sinking*sinking*(3-2*sinking)*clamp((4-(combat.after||0))/1.5,0,1);
  const elevation=recoveryYaw!==null?.74:pursuit?pursuit.pitch:clamp(pitch+back*(w>h?.04:.22),.14,1.38)*(1-sideOn)+.075*sideOn+close*((gunView?.68:.81)-pitch)+watch*max(0,1.1-pitch);
  const s=sin(angle),c=cos(angle),v=sin(elevation),u=cos(elevation);
  const wide=w>h,small=h<=490;
  const helmOpen=!$('helm').classList.contains('folded');
  const reserve=wide&&w>=1100&&!$('monitor').classList.contains('folded')&&!follow;
  const left=!$('debug').hidden&&w>=1000?280:24;
  const extra=!$('debug').hidden&&w>=1000?225:0;
  const right=reserve?350:helmOpen?266:156;
  const portraitPanel=!wide&&(helmOpen||!$('debug').hidden);
  const inset=portraitPanel?min(w*.63,230):0;
  const spaceX=reserve?w-left-right:w-(wide?(w>800?(helmOpen?354:204)+extra:98):22+inset);
  const spaceY=max(100,h-(wide?(small?140:250):300));
  const tracked=sim.crew[selected];
  const stairPeek=follow&&tracked.climbing&&tracked.y>198;
  const fishingWalk=living.fishing.shot==='walk';
  const k=fishingWalk?visibleDeck(captain):stairPeek?clamp(Math.floor((tracked.y-198)/40),0,1):isSolo()?+mode:0;
  const split=mode==='cut';
  const boat=mode==='ship'&&k===0||section;
  // Separated slices stay on the same axes. Increase separation at steeper viewing angles.
  const gap=split?clamp(22+72*Math.tan(tilt),38,130):0;
  spread+=(gap-spread)*a;
  normal.z=c>0?-1:1;
  sectionPlane.set(normal,section?26:1000).applyMatrix4(world.root.matrixWorld);
  for(let i=0;i<3;i++){
    const lv=world.levels[i];lv.base.position.y=shipFloor(i);
    lv.base.visible=i>=k;lv.cargo.visible=split||section||i===k||(stairPeek&&i===k+1);
    if(lv.stairs){
      lv.stairs.visible=split||section||i===k;lv.stairs.scale.y=1+spread/32;
    }
    lv.hull.forEach((m,j)=>m.visible=i===2||(!(split&&spread>3)&&(!(section||stairPeek&&i===k)||(c>0?j===0:j===1))));
  }
  const recitalClose=follow&&tracked.deck===0&&!!tracked.recital;
  const cabinOpen=recitalClose?false:fishingWalk?DeckRoutes.privateRoom(captain.deck,captain.x,captain.z):
    (!boat||follow&&DeckRoutes.privateRoom(tracked.deck,tracked.x,tracked.z))&&!(tracked.deck===-1&&(follow||steering.engaged));
  world.levels[0].base.getObjectByName('Captain cabin roof').visible=!cabinOpen;
  world.wheel.visible=!cabinOpen;
  for(let i=0;i<3;i++){
    const interior=i===0?cabinOpen:!boat;
    lowWalls[i].set(new T.Vector3(0,-1,0),interior?shipFloor(i)+5:1000).applyMatrix4(world.root.matrixWorld);
    for(const wall of world.levels[i].walls){
      wall.mesh.visible=world.levels[i].cargo.visible&&!(wall.side==='upper'&&cabinOpen);
      const near=wall.side==='partition'||wall.side==='port'&&c<.12||wall.side==='starboard'&&c>-.12||wall.side==='aft'&&s<.2||wall.side==='front'&&s>-.2;
      wall.mesh.material.clippingPlanes=interior&&near?[lowWalls[i]]:[];
    }
  }
  world.door.visible=!(cabinOpen&&s>-.2);
  world.rig.visible=boat&&!duel.locked()&&!combat.melee;
  const compactHull=motion.state.shipId==='cutter2';
  const hh=section?327:boat?286:split?143+gap*2:(k===2?92:146);
  const ll=boat?558:515;
  const width=reserve?(boat?532:510)*abs(c)+101*abs(s)+5:ll*abs(c)+145*abs(s)+12;
  const height=hh*u+(ll*(boat?.73:.82)*abs(s)+106*abs(c))*v+10;
  const fit=max(.1,min(max(100,spaceX)/max(width,320),spaceY/height));
  let framing=null;
  const fishingFrame=fishMission.camera(w,h);
  if(compactHull&&boat&&!follow){
    framing={x:310,y:8,z:0,fit:Math.max(.25,Math.min(spaceX/304,spaceY/251)),dx:0,dy:7};
  }
  if(shot){
    framing=islandsView.frame(shot,{w,h,c,s,u,v,compact:compactHull,fit:framing?.fit||fit,back,
      left:reserve?left+16:wide&&!small?20:48,right:reserve?right+16:wide?20:67});
  }
  if(motion.state.fteOcean){
    const beat=motion.state.fteStage,quiet=['rail','chat'].includes(beat),chase=!quiet&&!['intro','helm','handover'].includes(beat),portrait=w<700;
    framing={x:chase?150:305,y:chase?-8:3,z:chase?45:22,
      fit:Math.min((w-(portrait?30:helmOpen?280:100))/(chase?1100:338),Math.max(h*.48,h-280)/(chase?650:292)),
      dx:portrait?0:helmOpen?80:0,dy:portrait&&helmOpen?-120:chase?25:-13};
    if(intro){
      const t=clamp(fte.state.elapsed/3,0,1),u=t*t*(3-2*t);
      framing.fit*=.29+.71*u;framing.x+=70*(1-u);framing.z-=26*(1-u);
    }
    if(quiet)framing={x:257,y:-22,z:8,fit:min((w-38)/151,max(h*.48,h-240)/124,6),dx:0,dy:22};
  }
  if(pursuit)framing=pursuit;
  if(motion.state.fteStage==='approach'){
    framing={x:338,y:-10,z:-95,fit:min((w-28)/540,max(h*.6,h-170)/378),dx:0,dy:0};
  }
  // The result is immediate. Leave room above it for the nearby wreck
  // to roll into the sea, then settle on the surviving ship.
  if((battle.fleet||close||settling)&&!follow&&!kraken.active()&&!motion.state.fteOcean)framing=fleetFraming(s,c,v,u);
  if(close&&framing){
    const deck=gunView?{x:310+combat.x,y:-31,z:combat.z+23,dx:w>720?-35:0,dy:0,
      fit:min(w/(w>720?303:204),max(120,h-192)/139)}:
      {x:300+combat.x,y:-16,z:combat.z,dx:w>720?-76:0,dy:w>720?0:30,
       fit:min(w/(w>720?303:162),max(120,h-192)/118)};
    for(const k of Object.keys(deck))framing[k]+=(deck[k]-framing[k])*close;
  }
  if(fishingFrame)framing=fishingFrame;
  if(immersion!=null&&boat&&!follow){
    const shoreFit=compactHull?min((w-34)/530,(h-162)/345):min((w-34)/860,(h-162)/515);
    // The last stretch follows the projected ladder rather than a screen offset.
    framing={x:398-sideOn*88,y:compactHull?8-sideOn*27:30-sideOn*35,z:compactHull?42:64,fit:max(.15,shoreFit)*(1+.6*turn),dx:0,
      dy:0};
    // Fit the ship and the real approach landmark even after coasting
    // past the stop. Ease the adjustment out before the close-up.
    const mark=sideOn<1&&sitesView.landmark();
    if(mark){
      const center=88*c-framing.z*s,at=mark.x*c-mark.z*s,beam=compactHull?161:302;
      const low=min(-beam,at-132),high=max(beam,at+132),usable=max(100,w-46);
      const fit=min(framing.fit,usable/(high-low)),half=usable/(2*fit);
      const move=(clamp(center,high-half,low+half)-center)*(1-sideOn);
      framing.x+=move*c;framing.z-=move*s;framing.fit+=(fit-framing.fit)*(1-sideOn);
    }
    framing=diveLadder.frame(dive.state,framing,w,h);
  }
  const cards=living.routine.social.state.active;
  if(cardCamera&&cards?.captain){
    const a=sim.crew[cards.actors[0]],b=sim.crew[cards.actors[1]];
    const center=new T.Vector3((a.x+b.x)/2,shipFloor(0)+10,(a.z+b.z)/2+8).applyMatrix4(world.root.matrixWorld);
    const panel=$('social-cards'),panelTop=panel&&!panel.hidden?panel.getBoundingClientRect().top:h-220;
    const top=h<500?90:120,bottom=w<700?h-panelTop+24:110,left=24,right=w>=700?360:24;
    const availableW=max(180,w-left-right),availableH=max(120,h-top-bottom);
    framing={x:center.x,y:center.y,z:center.z,fit:min(availableW/76,availableH/64,8),dx:(right-left)/2,dy:(top-bottom)/2};
  }
  if(inspectingGalley&&mode==='2'&&!follow&&!framing){
    const center=new T.Vector3(325,shipFloor(2)+9,-9).applyMatrix4(world.root.matrixWorld);
    framing={x:center.x,y:center.y,z:center.z,fit:min((w-50)/165,max(h*.52,h-235)/102,6),dx:0,dy:0};
  }
  const gunShot=mode==='ship'&&salvageView.framing(w,h,s,c,v,u);
  if(gunShot)framing=gunShot;
  if(isPvp&&!battle.fleet&&!combat.result){
    // Keep the opening shot on the captain's ship. Neither the distant
    // rival nor a drawer opening should shrink or shift the controls.
    const {left,right,top,bottom}=pvp.bounds(w,h);
    const deckWidth=566*abs(c)+166*abs(s),deckHeight=326*u+(528*abs(s)+150*abs(c))*v;
    framing={x:327,y:65,z:0,fit:min(max(90,w-left-right)/max(320,deckWidth),max(70,h-top-bottom)/deckHeight),
      dx:(right-left)/2,dy:(top-bottom)/2};
  }
  if(report&&!settling){
    const winner=combat.result==='wreck'?combat.foe:motion.state;
    const rel=DeckTactics.local(motion.state,winner),a=(winner.heading-motion.state.heading)*PI/180;
    const deckWidth=555*abs(cos(angle+a))+164*abs(sin(angle+a));
    const deckHeight=320*u+(526*abs(sin(angle+a))+145*abs(cos(angle+a)))*v;
    const {left,right,top,bottom}=pvp.bounds(w,h);
    framing={x:310+rel.x,y:51,z:rel.z,fit:min(max(90,w-left-right)/deckWidth,max(70,h-top-bottom)/deckHeight),
      dx:(right-left)/2,dy:(top-bottom)/2};
  }
  const action=mode==='ship'&&!follow&&!reduceMotion.matches&&combat.active&&!combat.result;
  const rush=action?DeckImpact.surge(motion.state,combat):0;
  const base=(framing?framing.fit:follow?min(w/164,h/115):fit)*(1-rush*.075);
  const chosen=visualFeet(tracked).applyMatrix4(world.root.matrixWorld);
  const nextX=framing?framing.x:follow?chosen.x:boat?322:310;
  const nextY=framing?framing.y:follow?chosen.y+9:
    DeckWaves.liftFor(motion.state.shipId)+(section?75:boat?49:split?gap-8:-32*k-5);
  const nextZ=framing?framing.z:follow?chosen.z:0;
  const tracking=pursuit?1:a;
  camX+=(nextX-camX)*tracking;camY+=(nextY-camY)*tracking;camZ+=(nextZ-camZ)*tracking;
  scale+=(base*(pursuit||gunShot?1:zoom)-scale)*tracking;
  const dx=(pursuit||gunShot?0:panX)+(framing?framing.dx:reserve?(right-left)*.5:wide&&w>800&&helmOpen?22+extra*.5:inset*.5)/scale;
  const dy=(pursuit||gunShot?0:panY)+(framing?framing.dy:wide?14:-12)/scale;
  target.set(camX+dx*c-dy*s*v,camY+dy*u,camZ-dx*s-dy*c*v);
  if(action){
    // Look ahead on the run, then follow the abrupt loss of way. Do not
    // modify user pan, orbit or zoom, including while the game is paused.
    target.x+=rush*22;
    const hit=motion.state.ramPulse;
    if(hit){
      const age=hit.age,px=hit.power*min(1,w/680)/scale;
      const recoil=px*(17*exp(-age*4)*sin(age*14)+5*exp(-age*7)*sin(age*68));
      target.x+=recoil*hit.dx;target.z+=recoil*hit.dz;
      target.y+=px*9*exp(-age*6.5)*sin(age*44);
    }
  }
  if(control.shock>.02){
    target.y+=control.shock*cos(clock*41)/scale;
    target.x+=control.shock*sin(clock*63)/scale;
  }
  // A small portrait viewport beside an open panel may fit more sea than
  // the original near plane allowed. Pull back without changing ortho scale.
  const radius=max(1700,(h*.5/scale+abs(target.y+72))*u/max(.04,v)+450);
  camera.near=.1+close*(radius-180);
  camera.far=radius*2+1800;camera.zoom=1;camera.userData.focusDistance=radius;
  camera.position.set(s*u,v,c*u).multiplyScalar(radius).add(target);camera.lookAt(target);
  camera.left=-w/(scale*2);camera.right=-camera.left;
  camera.bottom=-h/(scale*2);camera.top=-camera.bottom;
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
const pathMatrix=new T.Matrix4();
// Idle time belongs to one person, never to a global modulo clock. Recheck
// eligibility at draw time as orders, voices and menus can change between ticks.
function offDuty(i){
 const c=sim.crew[i],job=tasks[i],voice=talk.active,cheer=talk.cheerAge(i);
 return !!c&&!c.dead&&!c.ashore&&!c.portAway&&!c.shipReserve&&allowed(c)&&
  !c.moving&&!c.climbing&&!c.path?.length&&!job?.injured&&!job?.working&&
  (job?.kind==='bridge'||job?.kind==='patrol')&&
  steering.owner!==i&&!steering.approaching&&voice?.id!==i&&voice?.toId!==i&&
  !(talk.busy&&talk.visible.some(e=>e.id===i||e.toId===i))&&
  (cheer<0||cheer>=2.3)&&!living.jobs.has(i)&&!living.routine.jobs.has(i)&&
  !living.routine.social.state.active?.captain&&!living.fishing.stats.active&&
  ports.state.phase==='sailing'&&!motion.state.docked&&!motion.state.fteOcean&&!fte.active()&&!dive.active()&&!dive.preparing&&
  !flood.sinking&&!combat.active&&!combat.result&&!giant.active()&&!kraken.active()&&
  !orders.state.battle&&!orders.state.anchor&&!galley.holding()&&!encounterLesson.holding();
}
function peopleFrame(){
  const modal=!!blockingDialog();
  const quietWatch=!combat.active&&!combat.result&&!orders.state.battle&&!kraken.active()&&
   !giant.active()&&!flood.sinking&&!dive.active()&&!dive.preparing;
  const c=sim.crew[selected];
  for(let i=0;i<sailors.length;i++){
    const p=sim.crew[i],m=sailors[i];
    DeckPoses.reset(m);m.parts.body.rotation.x=m.parts.body.rotation.z=0;m.root.rotation.x=m.root.rotation.z=0;
    m.root.visible=allowed(p)&&!flood.sunk;m.root.position.copy(feet(p));
    if(!m.root.visible){
      if(m.officer){DeckOfficers.tick(m,false,0);m.officer.display(clock,false);}
      continue;
    }
    m.shadow.floor=m.root.position.y;m.shadow.mesh.visible=!p.climbing;
    const t=clock*(p.ordered?12:8)+i*1.5;
    const swing=p.moving?sin(t)*(p.climbing?.91:.66):m.officer?0:sin(clock*2+i)*.035;
    m.root.rotation.y=p.moving||p===captain&&p.dx!=null?Math.atan2(p.dx,p.dz):p.dir*.52;
    if(p===captain&&motion.state.fteStage==='rail'&&p.moving)m.root.rotation.y=DeckOfficers.railYaw(p);
    m.parts.body.position.y=p.moving?abs(sin(t))*.72:sin(clock*2+i)*.16;
    m.parts.legL.rotation.x=m.parts.armR.rotation.x=swing;
    m.parts.legR.rotation.x=m.parts.armL.rotation.x=-swing;
    const job=tasks[i];
    m.root.rotation.z=job?.injured?1.32:0;
    if(job?.injured)m.root.position.y+=3;
    if(i===6||i===7){
      const free=m.root.visible&&!modal&&offDuty(i);
      if(!free)DeckOfficers.tick(m,false,0);
      m.officer.display(clock,free);
      if(talk.active?.id===i&&!p.moving&&!job?.injured&&!job?.working&&steering.owner!==i&&
        !steering.approaching&&!combat.active&&!living.fishing.stats.active&&job?.kind==='bridge')
        DeckPoses.gesture(m,i,clock,talk.active,p,sim.crew);
    }else{
      const free=!p.moving&&!job?.injured&&!job?.working;
      if(m.officer)m.officer.display(clock,free);
      // A route preview inherits a stationary harbor hold. Explicit player
      // orders, work, music and emergency gestures still own their hands.
      const standing=job?.kind==='manual'&&p.autonomousOrder==null&&!p.path.length;
      const cheer=talk.cheerAge(i);
      if(free&&quietWatch&&(job?.kind==='patrol'||standing)&&(cheer<0||cheer>=2.3)&&
         !p.recital&&!p.captainOrder&&!p.climbing&&!p.aerialReturn&&!p.lookoutDuty&&!p.petInteraction&&
         !living.jobs.has(i)&&!living.routine.jobs.has(i))DeckPoses.gesture(m,i,clock,talk.active,p,sim.crew);
    }
    if(i===7&&motion.state.shipId==='cutter2')m.root.rotation.y=DeckOfficers.cutterPilotYaw(p,m.root.rotation.y);
    if(job?.working&&!p.moving&&!job.injured){
      DeckPoses.emergency(m,i,p,job,clock,damage.state);
    }
  }
  pin.hidden=dive.active()||motion.state.fteOcean||motion.state.fteStage==='approach'||!allowed(c)||!!c.overboard||flood.sinking||duel.locked()||!!combat.result;
  marker.visible=!pin.hidden&&(!living.fishing.shot||c===captain);
  if(living.fishing.shot)pin.hidden=true;
  if(marker.visible){
    marker.position.copy(visualFeet(c));marker.position.y+=.8;
    marker.material.depthTest=!c.climbing;
    const p=project(visualFeet(c).add(new T.Vector3(0,26,0)));
    pin.style.left=round(p.x)+'px';pin.style.top=round(p.y+2*sin(clock*4))+'px';
  }
  let n=0;
  if(!motion.state.fteOcean&&c.ordered&&c.path.length&&!flood.sinking&&(!living.fishing.shot||c===captain)){
    let a=feet(c);
    for(const p of c.path){
      const b=feet(p),steps=Math.ceil(a.distanceTo(b)/6);
      if(allowed(p)&&n<138){
        for(let i=1;i<=steps&&n<138;i++){
          const q=a.clone().lerp(b,i/steps);
          dots.setMatrixAt(n++,pathMatrix.makeTranslation(q.x,q.y+1.5,q.z));
        }
      }
      a=b;
    }
    const end=c.path.at(-1);
    if(allowed(end))dots.setMatrixAt(n++,pathMatrix.makeScale(2.7,1.2,2.7).setPosition(a.x,a.y+1.5,a.z));
  }
  dots.count=n;dots.instanceMatrix.needsUpdate=true;
}
const tendingPilot=()=>!!tasks[7]?.dive?.cutter;
function toggleHelm(){
  if(isPvp)return;
  if(tendingPilot())return flash('正在给舵手急救 · 包扎后才能掌舵');
  if(tasks[6]?.injured)return flash('船长正在等待救治 · 请让舵手掌舵');
  if(motion.state.fteOcean&&motion.state.fteStage!=='handover')return;
  if(flood.sinking||duel.locked()||combat.result)return;
  if(['approaching','berthing','anchoring'].includes(ports.state.phase))return flash('引航员正在自动停靠，请等待靠泊完成。');
  keys.clear();command.clear();
  if(steering.engaged||steering.approaching){
    const cancel=steering.approaching;
    if(motion.state.fteOcean){if(!fte.handover())return;}
    else helm.release();
    DeckAudio.command('handover');
    flash(cancel?'已取消前往舵轮':combat.tactic?'交还舵手 · 恢复'+DeckOrders.labels[combat.tactic]:'交还舵手 · 保持新航向');
  }else{
    select(captain.id,true);
    if(!follow&&mode!=='ship'&&mode!=='0')view('cut');
    if(helm.approach()){DeckAudio.command('helm');if(!isPvp)flash('船长前往艉楼 · 到舵轮旁接手');}
  }
  updateHud();
}
function fixedShot(){
 return shoreView.shot==='board'||shoreView.shot==='walk'||['transfer','welcome','cruise','sail','pull','battle','escape'].includes(motion.state.fteStage)&&fte.active();
}
function panKeys(dt){
 if(!keys.size||fixedShot()||giant.active()||kraken.active()||cardCamera||dive.active()||living.fishing.stats.active||document.querySelector('dialog[open]'))return;
 const x=+keys.has('ArrowRight')-keys.has('ArrowLeft'),y=+keys.has('ArrowDown')-keys.has('ArrowUp');
 if(!(x||y))return;
 const step=min(.08,dt)*clamp(min(w,h)*.68,230,680)/Math.hypot(x,y);
 if(ports.state.docked){shoreView.pan(-x*step,-y*step);return;}
 panX=clamp(panX+x*step/scale,-280,280);
 panY=clamp(panY-y*step/scale,-205,205);
}
function walk(dt){
  if(tasks[6]?.injured||tendingPilot())return 0;
  // Once handed over, steering keys must not send the captain walking.
  if(isPvp&&!steering.engaged)return 0;
  if(motion.state.fteStage==='approach')return 0;
  if(motion.state.fteOcean){if(!steering.engaged)return 0;return Number(keys.has('KeyD'))-Number(keys.has('KeyA'))||command.turn;}
  const dx=+keys.has('KeyD')-keys.has('KeyA');
  const dz=+keys.has('KeyS')-keys.has('KeyW');
  if(steering.engaged){
    if(!dz)return dx||command.turn;
    keys.clear();command.clear();helm.release();return 0;
  }
  if(dx||dz){
    helm.release(false);
    if(selected!==captain.id||!allowed(captain))select(captain.id,true);
    sim.steer(dx,dz,dt);
  }else sim.steer(0,0,0);
  return 0;
}
function advance(step,readingDt=step){
  advanceWorld(step,readingDt);
  for(const i of [6,7])DeckOfficers.tick(sailors[i],offDuty(i),readingDt);
}
let arenaRemainder=0;
function advanceWorld(step,readingDt){
  if(isPvp){
    // A replay seed must survive slow displays, resize and fast-forward.
    arenaRemainder+=step;
    const dt=1/30;
    while(arenaRemainder+1e-9>=dt){
      arenaRemainder-=dt;
      if(combat.result){duel.after(dt);continue;}
      if(!pvp?.tick(dt))continue;
      const sinking=flood.sinking,engaged=steering.engaged;
      const turn=pvp.input(sinking?0:walk(dt));
      if(turn===null)continue;
      clock+=dt;
      duel.update(dt,turn);
      // Both wakes sample the same 30 Hz positions as the two helms.
      // Rendering a frame cannot add, omit or elongate a turn.
      tracks.update(motion.state,combat.foe,combat.worldId||'combat-main');
      if(!engaged&&steering.engaged&&(w<960||h<620))fold('helm',true);
      if(!sinking&&flood.sinking){view('ship');keys.clear();command.clear();}
      // PvP uses match-only callouts with no campaign names or story flags.
    }
    return;
  }
  if((salvage.ticket||salvage.arrival)&&!salvage.safe())salvage.cancel('作业中断，未取走的货物仍留在原处。');
  if(dive.preparing)return;
  if(dive.active()){
    const {phase,clock:before,clockPhase,paused}=dive.state;
    if(!paused)clock+=step;
    dive.update(step);
    const elapsed=dive.state.clock-before;
    // A step can cross the waterline into swim. Only count the visible transition.
    if(phase==='enter')motion.updateSea(min(elapsed,DeckDive.transition-clockPhase));
    else if(phase==='return'||phase==='climb')motion.updateSea(elapsed);
    return;
  }
  // Keep the pilot, anchor crew and gangway walk in sync. Run two normal
  // physics steps on departure so collision checks retain their resolution.
  const stage=motion.state.fteStage;
  if(stage==='approach'||stage==='landing')return simulate(step*.5,readingDt);
  const fast=stage==='depart'&&['weighing','departing'].includes(ports.state.phase);
  simulate(step,readingDt);
  if(fast&&['weighing','departing'].includes(ports.state.phase))simulate(step,0);
}
function simulate(step,readingDt){
  const s=motion.state;

  if(step>0){
    if(fte?.cinematic||galley.holding()||encounterLesson.holding())return;
    if(fte?.state.stage==='transfer'){fte.update(step);return;}
    if(fte?.atSea()){
      clock+=step;const turn=fte.helmInput(walk(step),step);sim.update(step);
      helm.update(step,turn,s,false,null);s.heading=steering.heading;s.turnRate=steering.rate;
      wind.update(step,s,false);ships.update(step);orders.update(step);motion.update(step,1,wind.state);current.update(s);dolphins.tick(step,s);
      talk.update(step,sim.crew,tasks,modules,s,wind.state,damage.state,flood,true,readingDt);fte.update(step);
      tracks.updateTraffic(s,voyage.state.ships,duel);return;
    }
    fte?.update(step);
    if(!giant.active()&&s.giantWeather)DeckGiant.weather(s,step);
    if(!practice&&!kraken.active()&&!giant.active())kraken.natural(krakenAvailable(),journal.passage);
    if((!preview||giantPassage)&&!giant.active()&&!kraken.active())giant.natural(giantAvailable(),journal.passage,orders.state.ammo);
    if(giant.active()){
      if(giant.state.phase==='lost')return;
      clock+=step;living.routine.advanceDescents(step);sim.update(step);
      if(voyage.state.autoWeather&&!giant.state.practice){
       s.environment=DeckWorld.environment(s.north,s.east,s.time);
       if(s.returnWind)s.environment.source=(s.environment.source+180)%360;
      }
      wind.update(step,s,false);
      ships.update(step);giant.update(step);giantCrew.update();
      if(!giant.state.run||giant.state.run.hit){
       channel.separate(s);
       if(s.heading!==steering.heading){steering.heading=s.heading;steering.rate=s.turnRate=0;}
      }
      current.update(s);flooding.update(step,s);damage.update(step);
      giant.state.flooding=flood.total;giant.state.flow=flood.rate;giant.state.patients=tasks.filter(t=>t.injured).length;
      if(flood.sinking){
       orders.lowerMuskets();giant.overwhelm();giantCrew.reset();
       if(flood.sunk)giant.sunk();
       return;
      }
      rescue.update(step,modules,flood,damage,wind);orders.update(step,giant.rifleTarget());
      return;
    }
    if(giant.state.practice&&giant.state.result){
      // The drill keeps its replay control. A victorious ship continues
      // to make way behind it, just as it does on a normal passage.
      if(giant.state.result==='defeated'){
       clock+=step;sim.update(step);wind.update(step,s,false);
       motion.update(step,damage.state.speedFactor*(1-flood.total)*systems.drive,wind.state);
       channel.separate(s);current.update(s);
      }
      return;
    }
    if(kraken.active()){
      kraken.update(step);krakenCrew.update(step);krakenView.sea();
      if(['lift','tear','lost'].includes(kraken.state.phase)){orders.lowerMuskets();return;}
      // The whirlpool drags the ship. The helm holds its bearing and the
      // crew continue to patch the exact boards struck by the tentacles.
      clock+=step;living.routine.advanceDescents(step);sim.update(step);wind.update(step,s,false);
      motion.update(step,systems.drive*damage.state.speedFactor*.16,wind.state);
      channel.separate(s);current.update(s);flooding.update(step,s);
      damage.update(step);kraken.state.flooding=flood.total;
      if(flood.sinking&&kraken.overwhelm()){orders.lowerMuskets();return;}
      rescue.update(step,modules,flood,damage,wind);orders.update(step,kraken.rifleTarget());
      return;
    }
    ports.update(step);
    const landing=journal.passage.state.saveAt;
    if(landing&&s.anchored&&!orders.state.anchor&&!preview&&!ports.inBattle()){
      delete journal.passage.state.saveAt;
      const r=journal.passage,site=r.siteHere();
      if((!r.state.leg&&landing===r.current().id)||(site?.islet&&landing===site.id))checkpoint.save(landing);
    }
    if(motion.state.docked){
      clock+=step;living.routine.advanceDescents(step);shore.update(step,false,readingDt);sim.update(step);helm.update(step,0,s,false,null);
      s.environment=DeckWorld.environment(s.north,s.east,s.time);
      wind.update(step,s,false);motion.update(step,0,wind.state);
      const timeScale=life.state.scale;
      living.routine.state.meeting.day=life.state.day;
      if(living.routine.state.meeting.phase==='gathering')living.routine.state.meeting.phase='done';
      rescue.update(step,modules,flood,damage,null);life.update(step,sim.crew.filter(c=>!c.ashore).length);ports.update();
      pets.update(step,{danger:false,crew:sim.crew.filter(c=>!c.ashore),tasks,interact:living.routine.requestPet,speak:talk.speak});
      talk.update(step,sim.crew,tasks,modules,s,wind.state,damage.state,flood,true,readingDt);return;
    }
    shore.update(step,false,readingDt);const goingDown=flood.sinking;
    clock+=step;
    const turn=goingDown||duel.locked()?0:walk(step);
    if(!goingDown)control.update(step);
    if(!flood.sunk)sim.update(step);
    const engaged=steering.engaged;
    const approaching=steering.approaching;
    const propulsion=goingDown?0:damage.state.speedFactor*(1-flood.total)*systems.drive;
    const targetCourse=channel.guide(s,steering,wind.state,duel.plan(propulsion,journal.state.target)??journal.course(),duel.locked()||goingDown);
    // Do not move an injured cutter pilot off the rescue sling.
    const arc=helm.update(step,turn,s,goingDown||tendingPilot(),targetCourse);
    if(!approaching&&steering.approaching)keys.clear();
    if(!engaged&&steering.engaged){
      if(w<960||h<620)fold('helm',true);
      flash('船长掌舵 · A 左转 / D 右转');
    }
    // In whole-ship view the camera holds its world bearing. During a
    // close inspection it stays attached to the deck for stable picking.
    // Orbit remains attached to our ship through turns and target changes.
    s.heading=steering.heading;s.turnRate=steering.rate;
    wind.update(step,s,goingDown);ships.update(step);
    motion.update(step,propulsion*combat.throttle,wind.state);
    if(!duel.locked()&&!goingDown){
      const hit=channel.separate(s);
      // When the swept hull rolls back, the wheel must resume from that
      // accepted bearing, not from a heading on the other side of the bank.
      if(hit&&s.heading!==steering.heading){
        steering.heading=s.heading;steering.rate=s.turnRate=0;
      }
      if(hit&&hit.speed>.7){
        const part=modules.filter(m=>m.side===hit.side&&m.band===1).sort((a,b)=>abs(a.x-hit.x)-abs(b.x-hit.x))[0];
        if(part)damage.hit(hit.side,part,hit.speed>3.5?2:1);
        flash(hit.rock?.startsWith('float-')?'撞上浮码头，检查船壳与进水！':hit.rock?.startsWith('light-')?'撞上灯塔基座，检查船壳与进水！':'触礁警报：船壳受损，立即检查进水！',true);
      }
    }
    current.update(s);
    flooding.update(step,s);
    if(!goingDown&&flood.sinking){
      view('ship');reset();keys.clear();command.clear();damage.extinguish();
      flash('进水失控 · 船体倾覆');
    }
    damage.update(step);
    rescue.update(step,modules,flood,damage,duel.locked()?null:wind);
    orders.update(step);
    duel.update(step);
    voyage.update(step);
    tracks.updateTraffic(s,voyage.state.ships,duel);
    encounterLesson.tick();
    living.update(step);pets.update(step,{danger:flood.sinking||orders.state.battle||combat.active&&!combat.result,crew:sim.crew,tasks,interact:living.routine.requestPet});
    // A queued kitchen alarm gets the first free frame after the departure vote.
    journal.update();ports.update();galley.tick(step);fishMission.tick(step);dive.tick();salvage.tick(step);
    if(ports.state.phase==='sailing')dolphins.tick(step,s);
    if(!flood.sinking)talk.update(step,sim.crew,tasks,modules,s,wind.state,damage.state,flood,
      !orders.state.battle&&!duel.all.some(q=>q.state.active&&!q.state.result)&&ports.state.phase==='sailing',readingDt);
  }
}
// Management overlays leave the ship and its clock running. Story and
// service conversations keep their own pause, as does the manual control.
function blockingDialog(){
  return document.querySelector('dialog[open]:not(#routine-panel,#life-panel,#ship-panel,#catch-book,#chart-panel,#journal-panel,#morning-dialogue,#salvage-panel)');
}
function frame(dt,snap=false){
  if(flood.sunk&&checkpoint?.available&&!kraken.active()&&!giant.active()){recoverDeparture();return;}
  panKeys(dt);blendDeck();
  cutter.restore();
  fte?.update(0);
  // The outfit dialog stops the voyage but the deck is still in view.
  if(dive.preparing&&!paused&&!DeckLoading.opening&&!DeckSettings.active){
    clock+=dt;
    motion.updateSea(dt);
  }
  const step=paused||DeckLoading.opening||blockingDialog()?0:dt*(dive.active()||giant.active()||kraken.active()||fte.active()?1:battle.speed);
  const s=motion.state;
  // Service conversations pause decisions, not the harbor's water surface.
  if(step===0&&!paused&&s.docked&&dt>0)motion.update(dt,0,wind.state);
  const ticks=Math.ceil(step/(combat.active||kraken.active()||giant.active()?1/30:.13));
  for(let i=0;i<ticks;i++)advance(step/ticks,dt/ticks);
  const boss=kraken.active()||giant.active();
  const afloat=s.shipId!=='cutter2'&&!flood.sinking&&!flood.sunk;
  const quiet=ports.state.phase==='sailing'&&!boss&&!combat.active&&!orders.state.battle&&!fte.active()&&
   !orders.state.anchor&&!dive.preparing&&!salvage.ticket&&!salvage.arrival;
  music.update(step>0?dt:0,{available:afloat&&!s.docked&&!dive.active()&&!s.fteOcean&&step>0,
   unlocked:DeckAudio.ready,calm:quiet&&DeckAudio.state.enabled,boss,reset:!afloat,
   paused:paused||DeckSettings.active||document.hidden||dive.state.paused||sceneLab.visible,
   volume:DeckAudio.state.enabled&&!dive.active()?(DeckAudio.state.speaking?.14:.48):0});
  if(dive.state.phase==='swim'){dive.draw();return;}
  krakenView.sea();
  battle.sync(mode);
  if(isPvp&&combat.result)pvp.finish();
  flooding.syncSurface(s);
  const pose=DeckImpact.rock(giant.shipPose(flooding.pose(s)),s.ramPulse);
  // Keep the sea in world space. Apply one rigid transform to every level,
  // crew member and stair, then invert it for pointer input.
  world.root.rotation.set(pose.roll,0,pose.pitch);
  world.root.scale.set(...(motion.state.shipId==='cutter2'?[1,1,1]:motion.state.shipScale||[1,1,1]));
  world.root.position.copy(pivot).multiply(world.root.scale).applyQuaternion(world.root.quaternion).negate().add(pivot);
  world.root.position.y+=pose.heave;
  world.root.updateMatrixWorld(true);inverseRoot.copy(world.root.matrixWorld).invert();
  world.trim(s);
  const atDoor=sim.crew.some(c=>(c.id===6||c.path.some(p=>p.deck===0&&p.x===134))&&c.deck===0&&abs(c.x-139)<22&&abs(c.z)<10);world.door.rotation.y+=((atDoor?Math.PI*.48:0)-world.door.rotation.y)*(1-exp(-dt*6));
  DeckPhysics.step(rudderPhysics,systems.parts.rudder.hp,systems.parts.rudder.progress,step);
  world.rudder.visible=mode==='ship';
  world.rudder.rotation.z=rudderPhysics.angle*.65;
  world.rudder.position.y=-34-rudderPhysics.angle*9;
  world.rudder.rotation.y=-steering.rudder*PI/180;
  world.brokenHelm.visible=systems.steer<1;
  s.enemyLampSpill=duel.all.filter(d=>d.state.active&&d.state.phase!=='rising'&&!(d.state.foe.sink>.9)).flatMap(d=>{const r=DeckTactics.relative(s,d.state.foe),a=(d.state.foe.heading-s.heading)*PI/180;return [-1,1].map(side=>[310+r.x-124*cos(a)-side*45*sin(a),r.z-124*sin(a)+side*45*cos(a),(1-(s.daylight??1))*.65,100]);});
  const hiddenHull=!kraken.state.scripted&&['lift','tear','lost'].includes(kraken.state.phase);
  tracks.traffic(s,voyage.state.ships,duel);
  sea(s,mode!=='ship'&&!flood.sinking,hiddenHull?1:flood.sink,yaw,combat,duel.history,duel.all);
  if(follow)mode=String(visibleDeck(sim.crew[selected]));if(s.fteOcean){follow=false;mode='ship';}
  dolphins.draw(s,mode==='ship'&&!s.docked&&(!s.fteOcean||['intro','helm','handover'].includes(s.fteStage))&&!s.anchored&&!combat.active&&!kraken.active()&&!giant.active()&&!flood.sinking&&!living.fishing.stats.active);
  cameraFrame(dt,snap||encounterLesson.holding()||viewportChanged&&!!blockingDialog());
  if(!!islandShot!==mooringDetail)sizeScene();
  viewportChanged=false;
  fx.draw(step,modules,flood,s,mode);
  peopleFrame();gear.draw(clock,sim.crew,tasks,modules,wind.state,mode);
  world.anchor.haulProgress=Math.max(0,...tasks.filter(t=>t.kind==='patch'&&t.x>430&&t.z>0).map(t=>t.progress||0));
  s.helmOwner=steering.owner;s.helmRudder=steering.rudder;
  for(const [i,grip] of grips.entries())grip.draw(clock,sim.crew[6+i],steering,s.shipId==='cutter2'?cutter.wheel:null);
  salvo.draw(step,mode);
  living.draw(clock,step);crewPresence.draw(clock);
  if(isPvp)pvp?.draw(step,mode,raider);
  else if((giant.active()||kraken.active())&&!combat.active)raider.drawSupport(orders.state.musketFire,mode);
  else duel.all.forEach((encounter,i)=>{if(!raiders[i])raiders[i]=DeckRaider.create(scene,world,sailors);raiders[i].draw(encounter.state,s,mode,sim.crew,tasks)});
  voyageView.draw(mode);petView.draw(mode);
  if(!combat.active&&!flood.sinking&&!kraken.active())for(const c of sim.crew){
    const t=talk.cheerAge(c.id),actor=sailors[c.id],job=tasks[c.id];
    if(t<0||t>=2.3||!actor?.root.visible||c.dead||c.climbing||job?.injured||
       c.id===6&&steering.engaged||c.id===7&&!steering.engaged||
       job?.working||actor.officer?.carry||c.lookoutDuty||c.aerialReturn||job?.transport||
       ['patch','pump','fire','rescue','refit','rest','sleep','sick','treat','pet'].includes(job?.kind))continue;
    const {armL,armR}=actor.parts,k=Math.min(1,t/.17,(2.3-t)/.34);
    const lift=-2.49+.36*sin(t*9+c.id);
    for(const arm of [armL,armR]){
      arm.rotation.x+=(lift-arm.rotation.x)*k;
      arm.rotation.z+=((arm===armL?.36:-.36)-arm.rotation.z)*k;
    }
  }
  for(const c of sim.crew){const b=document.querySelector('#team [data-id="'+c.id+'"]');if(b)b.disabled=!!c.ashore;}
  if(s.fteOcean)fte.sitPose(sailors[6]);
  band.slide(sim.crew);
  band.draw(music.state.id,music.state.kind,music.state.phase==='playing',clock);
  hud.draw();portView.draw();islandsView.draw(mode,fte.harborShips());sitesView.draw(mode);
  cutter.draw(s);
  diveLadder.draw(dive.state,clock);
  current.draw(s,combat,channel,mode,hiddenHull?1:flood.sink);
  lightPort(s,ports.state.docked,islandsView.buildings);
  updateHud();instruments();
  bridge.draw(step);
  living.fishing.cameraFrame(dt);shoreView.draw(clock,dt);
  krakenView.cameraFrame(w,h);
  giantView.cameraFrame(w,h);
  const firingGun=!!(salvage.ticket?.kind==='surface'||salvage.aimPreview)&&mode==='ship';
  const cameraOwner=firingGun?'salvage':giant.active()?'giant':kraken.active()?'kraken':s.fteOcean&&fixedShot()?'pursuit:'+$('helm').classList.contains('folded'):['rail','chat'].includes(s.fteStage)?'rail':s.fteStage==='approach'?'approach':ports.state.docked?'harbor:'+ports.state.docked+':'+shoreView.cameraKey:living.fishing.shot?'fishing:'+living.fishing.shot:cardCamera?'cards':mode+':'+follow+':'+(follow?selected:'');
  cameraDirector.commit(cameraOwner+':'+(islandShot?.id||false)+':'+cameraRevision+':'+Boolean(combat.active&&!combat.result)+':'+$('monitor').classList.contains('folded'),dt,{scripted:snap&&(firingGun||cameraDirector.owner?.startsWith('salvage')||giant.active()||cameraDirector.owner?.startsWith('giant'))||crewShot()>0||dive.active()&&dive.state.phase!=='summary',modal:!!blockingDialog()&&!dive.preparing&&!(ports.state.docked&&['transferCG','nemesisCG','crewCG'].includes(s.fteStage)),harbor:!!ports.state.docked,landing:s.fteStage==='landing',establish:shoreView.shot==='board',progress:shoreView.leadProgress});
  camera.updateMatrixWorld();pvp?.markShips();drawOrderAim();living.projectOverlays();stationDraw();shoreView.drawOverlays();drawSpeech();fte?.controls();if(!galley.draw())fishMission.draw();encounterLesson.draw();
  portLessons.draw();krakenView.controls(w,h);krakenCrew.draw();
  giantView.controls(w,h);
  // Reaction poses decide whether hands are free to load. Resolve the
  // final contact points only once, after every crew director has run.
  duty.draw(clock,sim.crew,tasks,orders.state,s,combat.fullSpeed);
  impactDraw(s,combat,sim.crew,tasks,mode==='ship'&&!flood.sunk);
  for(const [i,m]of sailors.entries()){
   if(!m.root.visible)continue;
   if(m.officer){
    const c=sim.crew[i];
    const walking=c.moving&&!tasks[i]?.injured&&!dive.active();
    if(!m.officer.carry&&!c.dead&&!tasks[i]?.injured&&!c.ashore&&s.shipId!=='cutter2'&&(c.moving||c.recital==='piano'&&music.state.id!==i)&&(DeckRoutes.byPiano(c)||DeckRoutes.pianoLanding(c))){
      band.approach(m,c,clock);
    }
    m.officer.finish({walking,climbing:c.climbing,stairs:walking&&c.climbing&&s.shipId!=='cutter2'?DeckOfficers.flight(c,spread):null});
   }
   const sh=m.shadow,{x,y,z}=m.root.position,small=s.shipId==='cutter2';
   sh.lift=small?.68:.46;sh.slope.set(0,0);
   const width=small?cutter.beam(x):StackShip.slice(-32*visibleDeck(sim.crew[i])).beam(x);
   sh.bounds.set(-38,38,-width-z,width-z);
   if(y-sh.floor>5)sh.mesh.visible=false;
  }
  diveLadder.align(dive.state,camera,w,h,project);
  sitesView.horizon(dive.state,camera);
  drawWrecks(duel.history,s,mode,camera);
  salvageView.draw(mode,w,h);
  const freeWater=mode==='ship'&&!follow&&!s.fteOcean&&!fte.cinematic&&!cardCamera&&
    !dive.active()&&!dive.preparing&&!combat.active&&!kraken.active()&&!giant.active()&&
    !flood.sinking&&!living.fishing.shot&&!encounterLesson.holding()&&
    (!ports.state.docked||shoreView.shot==='free');
  const birdMarker=ports.state.docked?$('shore-captain-marker'):pin;
  seabirds.draw(s,freeWater,sitesView.entries,islandsView.entries,camera,w,h,speechView.shown,birdMarker);
  shipGulls.draw(s,freeWater&&!fte.active()&&!galley.active()&&!flood.sunk&&
    !orders.state.battle&&!duel.all.some(d=>d.state.active&&!d.state.result),
    camera,w,h,speechView.shown,birdMarker);
  // Use this frame's final transforms, including roll, impact recoil and
  // alternate berths. Wrecks and the breaching sequence must stay wet.
  const mask=tracks.cutaway;
  mask.begin();
  if(mode==='ship'){
   if(!hiddenHull&&!flood.sinking)mask.add(world.root,s.shipId);
   if(isPvp){
    const other=duel.seats[1];
    if(other.anchor.visible&&!other.flood.sinking)mask.add(other.world.root,'nemesis');
   }else for(const [i,r] of raiders.entries()){
    const fight=duel.all[i]?.state;
    if(r.anchor.visible&&fight?.active&&fight.phase!=='rising'&&!fight.foe.flood.sinking)mask.add(r.boat.body,'raider');
   }
   voyageView.maskWater(mask);
   mask.add(fte.harborPair?.flagship,'nemesis');
   mask.add(fte.harborPair?.small,'cutter2');
  }
  renderer.render(scene,camera);renderedMode=mode;dive.draw(diveLadder.line(dive.state,project));
}
const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0));
function hit(x,y){
  ray.setFromCamera(new T.Vector2(x/w*2-1,1-y/h*2),camera);
  localRay.copy(ray.ray).applyMatrix4(inverseRoot);
  if(motion.state.shipId==='cutter2'){
    plane.constant=-cutter.deck-.6;
    const p=localRay.intersectPlane(plane,new T.Vector3());
    return p&&cutter.deckHit(p);
  }
  if(mode==='section'&&abs(cos(yaw))>.18){
    const p=localRay.intersectPlane(new T.Plane(new T.Vector3(0,0,1),0),new T.Vector3());
    if(!p)return;
    const height=p.y;
    if(selected===6&&p.x>=76&&p.x<=143&&height>22&&height<57)return {k:-1,x:p.x,z:0};
    const k=clamp(Math.floor((28-height)/32),0,2);
    const {aft,bow}=StackShip.slice(-32*k);
    if(p.x>=aft&&p.x<=bow&&height<=22&&height>=-70)return {k,x:p.x,z:0};
    return;
  }
  if(selected===6&&allowed({deck:0})&&world.levels[0].base.getObjectByName('Captain cabin roof').visible){
    plane.constant=-shipFloor(0)-31;
    const p=localRay.intersectPlane(plane,new T.Vector3());
    if(p&&p.x>=76&&p.x<=141&&abs(p.z)<44)return {k:-1,x:p.x,z:p.z};
  }
  const hits=[];
  for(let k=0;k<3;k++){
    if(mode!=='cut'&&mode!=='section'&&k!==(isSolo()?+mode:0))continue;
    plane.constant=-shipFloor(k);
    const p=localRay.intersectPlane(plane,new T.Vector3());if(!p)continue;
    const {aft,bow,beam}=StackShip.slice(-32*k);
    if(p.x<aft||p.x>bow||abs(p.z)>beam(p.x)+2)continue;
    hits.push({k,x:p.x,z:p.z});
  }
  return hits.sort((a,b)=>abs(a.z)-abs(b.z))[0];
}
// hit() sets the camera ray. Give the deck priority and forward visible
// dock taps to the actual actions, including their tutorial and access gates.
function dockAction(){
  if(!islandShot||ports.market()?.id!==islandShot.id||document.querySelector('dialog[open]'))return null;
  const key=islandsView.serviceAt(islandShot,ray,cutter.root.visible?cutter.root:world.root);
  const action=key&&$({market:'harbor-badge',yard:'shipyard-open',contracts:'boat-expeditions'}[key]);
  return action&&!action.hidden&&!action.disabled?action:null;
}
function clearDockCursor(){
  if(stage.style.cursor==='pointer'){stage.style.cursor='';stage.removeAttribute('title');}
}
function tap(x,y,resident){
  if(isPvp)return;
  if(giantView?.tap(x,y))return;
  if(fte.automatic())return;
  if(krakenView?.tap(x,y)||['approach','landing'].includes(motion.state.fteStage))return;
  if(ports.state.docked){shoreView.tap(x,y,resident);return;}if(motion.state.fteOcean)return;
  if(flood.sinking||duel.locked()||combat.result)return;
  if(cardCamera)return;
  if(isCloseView()&&world.levels[0].base.visible){
    const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(x/w*2-1,1-y/h*2),camera);
    // A passing cat or its floating name must not steal the capstan tap.
    // Keep real deck geometry and selectable crew in the occlusion test.
    const solid=o=>{while(o){if(!o.visible||o.userData.deckCompanion)return false;o=o.parent}return true};
    const hit=ray.intersectObject(world.root,true).find(h=>solid(h.object));
    let o=hit?.object;while(o){if(o===world.capstan){$('quick-anchor').click();return}o=o.parent;}
  }
  if(isCloseView()&&(cutter.root.visible||world.wheel.visible)){
    const screen=project(cutter.root.visible?cutter.wheel.position:world.wheel.position.clone().add(new T.Vector3(0,shipFloor(0),0)));
    if(Math.hypot(x-screen.x,y-screen.y)<max(11,9*scale)){
      if(!steering.engaged&&!steering.approaching)toggleHelm();
      else select(captain.id,true);
      return;
    }
  }
  let best,dist=Infinity;
  for(const c of sim.crew){
    if(!allowed(c))continue;
    const foot=project(feet(c)),top=project(feet(c).add(new T.Vector3(0,22,0)));
    const d=Math.hypot(x-foot.x,y-clamp(y,top.y,foot.y));
    if(d<max(11,6*scale)&&d<dist){best=c;dist=d}
  }
  if(best){select(best.id);return}
  const at=hit(x,y);
  if(!at){dockAction()?.click();return;}
  if(lockedDuty())return;
  if(selected===captain.id&&tendingPilot())return flash('正在给舵手急救');
  if(selected===captain.id&&tasks[6]?.injured)return flash('船长正等待救治');
  if(selected===captain.id)helm.release(false);
  if(selected!==captain.id){flash('船员自主执行岗位；可以定位或跟随');return}
  if(at.k<2&&at.k>=0&&at.z>=7&&at.z<=25&&
      (abs(at.x-196)<15||abs(at.x-406)<15)){
    const c=sim.crew[selected];
    const k=c.deck>at.k?at.k:at.k+1;
    const pair=DeckRoutes.STAIRS.find(pair=>pair[0].y===D[at.k].y&&abs(pair[0].x-at.x)<34);
    if(pair){
      sim.order(selected,k,pair[k-at.k].x,0);revealTrip(c,k);return;
    }
  }
  const goal=sim.order(selected,at.k,round(at.x),round(at.z));
  if(goal)revealTrip(sim.crew[selected],goal.deck);
}
function revealTrip(c,k){
  if(!follow&&mode!=='cut'&&mode!=='section'&&visibleDeck(c)!==max(0,k))view('cut');
  flash(c.name+'  →  '+D[k].name);updateHud();
}
function lockedDuty(){
  if(selected!==captain.id){flash('船员自主执行岗位；可以定位或跟随');return true}
  if(selected===7){flash(mate.name+'负责值舵 · 按 G 让船长接手');return true}
  if(selected!==6&&selected!==7&&(orders.state.phase!=='watch'||sim.crew[selected].captainOrder)){
    flash('正在执行命令 · 任务完成并归岗后可移动');return true;
  }
  return false;
}
function stairs(delta){
  if(flood.sinking||duel.locked()||combat.result||tasks[selected]?.injured)return;
  if(lockedDuty())return;
  const person=sim.crew[selected];
  if(person===captain&&delta===1)helm.release(false);
  const goal=sim.takeStair(delta,selected);
  if(!goal){flash(delta===1?'已经到底舱':'已在最高可达位置');return}
  if(person!==captain)rescue.override(selected);
  keys.clear();revealTrip(person,goal.deck);
}
function setSea(level){
  motion.setSea(level);
  document.querySelectorAll('[data-sea]').forEach(b=>b.setAttribute('aria-pressed',b.classList.toggle('active',+b.dataset.sea===level)));
}
setSea(motion.state.sea);
document.querySelectorAll('[data-sea]').forEach(b=>b.onclick=()=>{voyage.state.autoWeather=false;setSea(+b.dataset.sea)});
for(const id of ['monitor','helm'])$(id+'-toggle').onclick=()=>fold(id,!$(id).classList.contains('folded'));
const control=DamageControl({damage,flooding,rescue,crew:sim.crew,nearSide:()=>cos(yaw)>0?1:-1,flash,
  align(){
    if(mode!=='ship'||follow)view('ship');
    if(abs(cos(yaw))<.4)yaw=cos(yaw)<0?PI-.49:.49;
    spread=0;
  },
  restore(){
    keys.clear();talk.cancel();salvo.reset();
    if(!$('wreck').hidden)orders.reset();
    if(!$('wreck').hidden&&!rescue.state.enabled)$('auto-rescue').click();
    $('wreck').hidden=true;updateHud()
  }
});
const command=DeckCommand({motion,helm,orders,wind,salvo,damage,flood,duel,life,toggleHelm,fire,flash,fold,
  manualInput:turn=>fte.manualInput(turn),isPaused:()=>paused||manual.open});
const bridge=DeckBridge({motion,wind,rescue,crew:sim.crew,portraits,flood,modules,talk,
  flash,selected:()=>selected,openBook:()=>keys.clear(),
  repairSpot(m){
    if(mode!=='ship'||cos(yaw)*m.side<=.1||battle.fleet)return null;
    const p=project(new T.Vector3(m.x,m.y+m.radius+5,m.z+m.side*5));
    return p.x>65&&p.x<w-65&&p.y>95&&p.y<h-100?p:null;
  },
  locate(id){
    if(flood.sinking)return;
    select(id,true);if(!follow)setFollow();
  }
});
let previousBattleView=null;
const battle=DeckBattle({duel,motion,flood,helm,orders,damage,command,bridge,flash,systems,rescue,life,crew:sim.crew,needs:()=>living.routine.state.needs,
  locate(id){select(id,true);if(!follow)setFollow()},
  clearInput(){keys.clear();command.clear()},
  focus(clash){
    // This is a temporary cutaway. Do not overwrite the original orbit
    // when the player pins the overview or boards during the reveal.
    previousBattleView??={mode,selected,yaw,tilt,zoom,panX,panY,follow,inspectingGalley};
    view('ship');
    // Pull back along the same bearing. A half-turn of the camera while
    // holding the wheel would reverse the apparent steering direction.
    if(isPvp)return;
    yaw=clash||combat.melee?(combat.side<0?.07:PI+.07):combat.side<0?.48:PI+.48;
    if(!clash&&combat.foe?.kind==='skeleton'&&combat.side>0)yaw=PI-.48;
    tilt=clash||combat.melee?1.09:.72;
    fold('helm',true);
  },
  closeCamera(restoreView=true){
    const saved=previousBattleView;previousBattleView=null;
    if(restoreView&&saved){
      cameraRevision++;
      ({mode,selected,yaw,tilt,zoom,panX,panY,follow,inspectingGalley}=saved);
      updateHud();
    }
    return mode;
  },
  restore(){
    duel.reset();
    if(steering.engaged||steering.approaching)helm.release();
    orders.reset();control.repair();motion.setSail(1);
    if(!rescue.state.enabled)$('auto-rescue').click();
    steering.rudder=steering.rate=0;
    steering.course=steering.heading;
    wind.setDirection(225);
    if(paused)setPause();
  }
});
const living=DeckLifeView({life,sim,helm,motion,orders,rescue,damage,modules,flood,duel,world,sailors,scene,flash,talk,camera,view,getMode:()=>mode,isCloseView,focusCards,clearInput:()=>{keys.clear();command.clear()}});
const hud=DeckHud({ports,life,living,sim,motion,helm,rescue,duel,channel,flood,voyage,journal,orders,fold,select,flash,clearInput(){keys.clear();command.clear()}});
const music=isPvp?DeckPvpView.soundtrack():DeckMusic({sim,tasks,routine:living.routine,button:DeckAudio.button,
 unlock:DeckAudio.unlock,mute:DeckAudio.mute,audio:DeckAudio.state,isFollowing:id=>follow&&selected===id,
 locate(id){
  if(duel.locked()||combat.result)return;
  select(id,true);if(!follow)setFollow();
  [yaw,tilt]=music.state.kind==='piano'?[.87,.76]:[music.state.kind==='guitar'?-.23:.25,.43];
  zoom=music.state.kind==='piano'?(w<h?1.88:1.46):(w<h?3.23:h<480?1.58:2.35);
  cameraRevision++;
 }});
const portView=DeckPortsView({ports,life,motion,journal,sim,rescue,showCargo:hud.showCargo,clearInput(){keys.clear();command.clear()}});
const shore=DeckShore.create({ports,sim,rescue,onCommand:DeckAudio.command,canSpeak:()=>!talk.busy,
 onEnter(){
  living.routine.social.finish('靠泊上岸');
  for(const c of sim.crew){if(c.recital)continue;living.routine.cancel(c.id);living.jobs.delete(c.id);c.path=[];c.moving=false;c.ordered=true;}
  helm.release(false);keys.clear();command.clear();view('ship');
 },
 onTalk:r=>shoreView.showTalk(r),onArrive:key=>portView.atLocation(key),
 onExit(){
  talk.clearBubbles(DeckTalk.timing.gap);
  portView.panel.close();
  for(const c of sim.crew){if(!c.ashore&&!c.recital){c.ordered=false;c.portAway=false;}}
  view('ship');
 }
});
const ships=DeckShips.create({ports,sim,rescue,motion,orders,wind,notify:flash,onChange(ship){
 // Changing hulls is a berth transfer, not a swept arc through the quay.
 channel.rebase();
 if(motion.state.fteStage==='transfer')Object.assign(helm.state,{heading:180,course:180,rate:0,rudder:0});
 living.routine.social.finish('换船');for(const c of sim.crew){living.routine.cancel(c.id);living.jobs.delete(c.id)}talk.cancel();
 if(shore.state.gathering)shore.transferBerth();
 else{shore.state.port=null;shore.update(0);}
 $('aboard').textContent=sim.crew.filter(c=>!c.ashore).length+' 人';
 $('monitor-toggle').querySelector('span').textContent=ship.name;
 $('wreck').querySelector('strong').textContent=ship.name+' 已沉没';
 DeckLoading.ship(ship.id,ship.name);
 document.title='Aye Aye Captain / 是的，船长 · '+ship.name;
}});
const shipView=DeckShipsView({ships,ports,sim,clearInput(){keys.clear();command.clear()}});
const shoreView=DeckShoreView({shore,ports,sim,rescue,scene,camera,islandsView,sailors,person,renderer,stage,view,clearInput(){keys.clear();command.clear()}});
portView.bindShore(shore);shore.update(0);
motion.state.harborOrderGate=key=>{
 if(['approaching','berthing','anchoring'].includes(ports.state.phase)&&['sail50','sail100','anchor','weigh'].includes(key))return key==='anchor'&&ports.state.phase==='anchoring'||key==='weigh'&&ports.state.phase==='approaching';
 if(ports.state.docked&&['sail50','sail100','weigh'].includes(key))return false;
 if(['weighing','awaiting','berthing','anchoring'].includes(ports.state.phase)&&['sail50','sail100'].includes(key))return false;
 return true;
};
const journalView=DeckJournalView({journal,life,motion,hud,voyage,clearInput(){keys.clear();command.clear()}});
const drawHud=hud.draw;hud.draw=()=>{drawHud();journalView.draw()};
$('spawn-enemy').onclick=()=>{if(!voyage.spawn())flash('当前最多同时三艘敌船');};
const stations=[{id:'sleep',text:'睡觉',place:'船长室',deck:0,x:110,y:198,z:-22},{id:'helm',text:'掌舵',place:'艉楼舵轮',deck:0,x:126,y:144.25,z:-22},{id:'watch',text:'站岗',place:'前甲板',deck:0,x:455,y:198,z:-23},{id:'anchor',text:'抛锚',place:'主甲板前部绞盘',deck:0,y:198,...DeckOrders.anchorCenter}];
const interactions=DeckInteractions({stations,
 state:()=>({close:isCloseView(),blocked:duel.locked()||!!combat.result||flood.sinking||living.fishing.stats.active||!!living.routine.social.state.active?.captain,anchored:motion.state.anchored,anchorBusy:!!orders.state.anchor||['anchor','weigh'].includes(orders.state.pending)||orders.state.queue.some(k=>['anchor','weigh'].includes(k)),helming:steering.engaged||steering.approaching}),
 act(p){
  const currentMode=mode,currentZoom=zoom;select(captain.id,true);if(mode!==currentMode)view(currentMode);zoom=currentZoom;
  if(p.id==='helm'){toggleHelm();return}
  if(p.id==='anchor'){orders.issue(motion.state.anchored?'weigh':'anchor');return}
  helm.release(false);
  if(living.routine.captainAction(p.id)){
   view('0');selected=captain.id;follow=true;tilt=.88;
   flash(p.id==='sleep'?'船长前往自己的舱室休息':'船长前往甲板站岗');
  }else flash('当前紧急任务中，暂不能休息或站岗');
 }});
const speechView=DeckSpeech.create({camera,obstacles:()=>isPvp?[world.root,duel.seats[1].anchor]:[world.root,...raiders.map(r=>r.anchor)],
 framing:()=>({world,sailors,mode,time:motion.state.time,cutter:motion.state.shipId==='cutter2',
   cruise:mode==='ship'&&!ports.state.docked&&!motion.state.fteOcean&&!combat.active&&!giant.active()&&!kraken.active()&&!follow&&!living.fishing.shot})});
function stationDraw(){interactions.draw()}
// Keep the aiming brackets in the tactical view. They carry no ship data.
const orderAimPoint=new T.Vector3();
function drawOrderAim(){
 const mark=$('order-aim'),ship=raiders[duel.active];
 const show=mode==='ship'&&combat.active&&!combat.result&&!duel.locked()&&ship?.anchor.visible&&
   !$('tactical-more').hidden&&!$('switch-foe').hidden&&!combat.foe.flood.sinking&&
   (combat.phase!=='rising'||combat.elapsed>=DeckSkeleton.launch);
 if(!show){if(!mark.hasAttribute('hidden'))mark.setAttribute('hidden','');return}
 const point=ship.boat.body.localToWorld(orderAimPoint.set(0,48,0)).project(camera);
 mark.toggleAttribute('hidden',Math.abs(point.x)>1||Math.abs(point.y)>1||Math.abs(point.z)>1);
 mark.style.transform='translate('+Math.round((1+point.x)*w*.5-16)+'px,'+Math.round((1-point.y)*h*.5-16)+'px)';
}
function drawSpeech(){
 scene.updateMatrixWorld(true);
 if(isPvp){
   const blocked=pvp?.phase!=='live'||mode!=='ship'||flood.sinking||!!combat.result||!!document.querySelector('dialog[open]');
   speechView.draw(blocked?[]:pvp.lines(sailors),blocked);
   return;
 }
 const lines=shore.busy&&!talk.busy?[]:talk.visible;
 const entries=lines.flatMap(e=>{
  if((e.kind==='incoming'||e.kind==='sighted'&&combat.active)&&$('debug').hidden)return [];
  if(duel.all.some(q=>q.state.active&&q.state.phase==='rising')&&!e.command&&!DeckTalk.urgency(e.kind))return [];
  const actor=sailors[e.id];if(!actor||!actor.root.visible)return [];
  const at=(x,y)=>actor.parts.body.localToWorld(new T.Vector3(x,y,0));
  return [{...e,key:'crew-'+e.id,story:e.kind==='passage',head:at(0,inspectingGalley&&mode==='2'?39:24),samples:[at(0,19),at(-3,16),at(3,16)],owner:actor.root,
   color:sim.crew[e.id].color,urgent:!!DeckTalk.urgency(e.kind),priority:DeckTalk.urgency(e.kind)+(e.command?20:0)+(e.kind==='victory'?18:0)+(e.kind==='critical'?30:0)+(cardCamera&&[6,...(living.routine.social.state.active?.actors||[])].includes(e.id)?40:0)}];
 });
 const pursuer=fte.atSea()&&fte.pursuerSpeech();
 if(pursuer)entries.push(pursuer);
 if(!$('debug').hidden)duel.all.forEach((d,i)=>{
  const f=d.state.foe,e=f?.speech,p=e&&f.crew[e.id],head=e&&raiders[i]?.speechHeads.get(e.id);
  if(!d.state.active||mode!=='ship'||!e||f.flood.sinking||e.ttl<=0||!p||p.dead||!head)return;
  const urgent=e.stage.startsWith('fire');
  entries.push({...head,key:'enemy-'+i+'-'+p.id,kind:e.stage,name:'敌舰 · '+p.role,text:e.text,enemy:true,urgent,priority:urgent?100:4,serial:100000+i});
 });
 speechView.draw(entries,crewShot()>0||flood.sinking||!!combat.result||document.querySelector('dialog[open]')!==null);
 talk.shown(speechView.shown.map(e=>e.id));
}
$('ignite').onclick=()=>{
  if(flood.sinking)return;
  if(isSolo()&&+mode!==0)view('0');
  damage.ignite();flash('甲板起火 · 火势会蔓延');
};
$('douse').onclick=()=>{damage.extinguish();flash('火势已扑灭')};
$('reef-drill').onclick=()=>{
  if(flood.sinking||duel.locked()||combat.result)return;
  channel.ahead(motion.state);command.debug(false);view('ship');reset();
  flash(steering.engaged?'船长掌舵 · 请自行绕礁或交还舵手':'前方有礁石 · 观察'+mate.name+'操舵');
};
$('up').onclick=()=>stairs(-1);$('down').onclick=()=>stairs(1);
function magnify(f,x,y){if(ports.state.docked){shoreView.magnify(f,x,y);return;}zoom=clamp(zoom*f,.66,4)}
function selectLayer(next){if(!galley.returningTo(next))view(next)}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>selectLayer(b.dataset.view));
$('release').onclick=()=>{};
$('pause').onclick=setPause;$('follow').onclick=setFollow;
$('plus').onclick=()=>magnify(1.25);$('minus').onclick=()=>magnify(.8);$('fit').onclick=reset;
$('help').onclick=()=>{keys.clear();manual.showModal()};
stage.addEventListener('wheel',e=>{e.preventDefault();if(giant.active()||kraken.active()||fixedShot()||fte.automatic()&&!ports.state.docked)return;magnify(exp(-clamp(e.deltaY,-180,180)*.0018),e.clientX,e.clientY)},{passive:false});
stage.oncontextmenu=e=>e.preventDefault();
const pointers=new Map();
// Mouse: drag orbits, right-drag or Shift-drag pans (unchanged).
// Touch follows the fingers like a held object: one finger turns the ship
// the way the finger moves, two fingers pan with their midpoint and zoom
// around the point between them. After a two-finger gesture the view stays
// locked until every finger has lifted, so a late finger cannot spin it.
let touchLock=false,pinch=null;
const touches=()=>[...pointers.values()].filter(v=>v.touch);
function pinchState(){const [a,b]=touches();return a&&b?{span:Math.hypot(a.x-b.x,a.y-b.y),mx:(a.x+b.x)/2,my:(a.y+b.y)/2}:null}
function zoomAt(f,mx,my){
  const before=scale>0?zoom:1,next=clamp(zoom*f,.66,4);if(next===before)return;
  const base=scale/max(.01,before),s0=base*before,s1=base*next;
  const ox=mx-w/2,oy=my-h/2,k=1/s0-1/s1;
  panX=clamp(panX+ox*k,-280,280);panY=clamp(panY-oy*k,-205,205);zoom=next;
}
stage.onpointerleave=clearDockCursor;
stage.onpointerdown=e=>{
  clearDockCursor();
  if(fixedShot()||fte.automatic()&&!ports.state.docked)return;
  try{stage.setPointerCapture(e.pointerId)}catch{}
  const touch=e.pointerType==='touch';
  pointers.set(e.pointerId,{resident:shoreView.residentAt(e.clientX,e.clientY),x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,pan:!touch&&(e.button!==0||e.shiftKey),moved:false,touch});
  if(pointers.size>1)for(const p of pointers.values())p.moved=true;
  if(touches().length>=2){touchLock=true;pinch=pinchState();if(follow){follow=false;zoom=1}}
};
stage.onpointermove=e=>{
  const p=pointers.get(e.pointerId);
  if(!p){
    if(e.pointerType==='mouse'&&islandShot){
      const action=!hit(e.clientX,e.clientY)&&dockAction();
      if(action){stage.style.cursor='pointer';stage.title=action.textContent;}
      else clearDockCursor();
    }
    return;
  }
  const x=e.clientX,y=e.clientY,dx=x-p.x,dy=y-p.y;
  if(Math.hypot(x-p.sx,y-p.sy)>4)p.moved=true;
  if(!p.moved||kraken.active()||giant.active()||fixedShot()){return}
  if(ports.state.docked){
    p.x=x;p.y=y;
    if(p.touch&&touches().length>=2){const now=pinchState();if(pinch&&now&&pinch.span>0){shoreView.magnify(now.span/pinch.span,now.mx,now.my);shoreView.pan(now.mx-pinch.mx,now.my-pinch.my);}pinch=now;}
    else if(p.pan)shoreView.pan(dx,dy);
    else if(!p.touch||!touchLock)shoreView.rotate(p.touch?-dx:dx,dy);
    return;
  }
  if(p.touch){
    p.x=x;p.y=y;
    if(touches().length>=2){
      const now=pinchState();
      if(pinch&&now){
        if(pinch.span>0)zoomAt(now.span/pinch.span,now.mx,now.my);
        panX=clamp(panX-(now.mx-pinch.mx)/scale,-280,280);
        panY=clamp(panY+(now.my-pinch.my)/scale,-205,205);
      }
      pinch=now;
    }else if(!touchLock){
      yaw-=dx*.008;tilt=clamp(tilt+dy*.005,.14,1.38);
    }
    return;
  }
  if(pointers.size>1||p.pan){
    const q=[...pointers.values()].find(v=>v!==p);
    if(q)magnify(Math.hypot(x-q.x,y-q.y)/max(1,Math.hypot(p.x-q.x,p.y-q.y)));
    if(follow){follow=false;zoom=1}
    panX=clamp(panX-dx/(scale*pointers.size),-280,280);
    panY=clamp(panY+dy/(scale*pointers.size),-205,205);
  }else{
    yaw+=dx*.008;tilt=clamp(tilt+dy*.005,.14,1.38);
  }
  p.x=x;p.y=y;
};
stage.onpointerup=e=>{
  const p=pointers.get(e.pointerId);pointers.delete(e.pointerId);
  pinch=touches().length>=2?pinchState():null;
  if(!touches().length)touchLock=false;
  if(p&&!p.moved&&!p.pan&&!(p.touch&&touchLock)&&!fixedShot())tap(e.clientX,e.clientY,p.resident);
};
stage.onlostpointercapture=stage.onpointercancel=e=>{pointers.delete(e.pointerId);pinch=touches().length>=2?pinchState():null;if(!touches().length)touchLock=false};
addEventListener('keydown',e=>{
 if(giantView?.hotkey(e))return;
 if(e.code.startsWith('Arrow')&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&!e.target.closest?.('input,textarea,select,[contenteditable]')&&!document.querySelector('dialog[open]')&&!dive.active()){
  if(!fixedShot()&&!kraken.active()&&!cardCamera&&!living.fishing.stats.active&&(ports.state.docked||!fte.automatic())){
   e.preventDefault();
   if(!e.repeat){keys.add(e.code);panKeys(1/30);}
  }
  return;
 }
 if(fte.automatic()&&!['Space','KeyB'].includes(e.code))return;
 if(kraken.active()&&!(fte.active()&&e.code==='KeyB')){
  if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||e.target.closest?.('button')&&['Space','Enter'].includes(e.code))return;
  if(!kraken.state.scripted&&/^[1-8]$/.test(e.key)){e.preventDefault();krakenView.shoot(+e.key-1);}
  if(e.code==='Space'&&kraken.state.phase!=='lost'){e.preventDefault();setPause();}
  return;
 }
 if(motion.state.fteActive&&e.code==='KeyR')return;
 if(ports.state.docked&&e.key!==' '&&e.key!=='Escape'&&e.code!=='KeyB')return;
  if(cardCamera&&e.code==='Escape'&&!document.querySelector('dialog[open]')){e.preventDefault();living.routine.social.leaveCaptain();focusCards(false);return}
  if(living.fishing.stats.active&&!document.querySelector('dialog[open]')){if(e.code==='Escape'){e.preventDefault();living.stop();return}if(!['Space','KeyB'].includes(e.code))return}
  if(document.querySelector('dialog[open]'))return;
  if(DeckSettings.active||manual.open||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.target.closest?.('button')&&['Space','Enter'].includes(e.code))return;
  if(['KeyW','KeyA','KeyS','KeyD'].includes(e.code)){
    e.preventDefault();if(!e.repeat){
      keys.add(e.code);
      if(!paused&&['KeyA','KeyD'].includes(e.code))fte.manualInput(e.code==='KeyA'?-1:1);
    }return;
  }
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)setPause();return}
  if(e.repeat)return;
  if(e.code==='Escape'&&!$('monitor').classList.contains('folded')){fold('monitor',true);$('preview-open').focus();return}
  if(e.code==='KeyQ'||e.code==='KeyE')stairs(e.code==='KeyQ'?1:-1);
  if(e.code==='KeyM')$('monitor-toggle').click();
  if(e.code==='KeyH')$('helm-toggle').click();
  if(['KeyJ','KeyK','KeyT','KeyU','KeyI','KeyO','KeyY'].includes(e.code)&&combat.active&&!combat.result&&!$('salvo-mode').hidden&&
     !e.target.closest?.('input,textarea,select,[contenteditable]')){
    const mode=$('tactical-toggle');
    e.preventDefault();
    const ammo=$('ammo-rack').querySelector('[aria-keyshortcuts="'+e.code.slice(3)+'"]');
    if(ammo){
      if(!ammo.classList.contains('active'))ammo.click();
    }else if(e.code==='KeyT')$('rush-order').click();
    else if(e.code==='KeyY'){if(combat.pvp)$('full-speed-order').click()}
    else if(mode.dataset.fire&&!mode.disabled){
      if(e.code==='KeyJ')$('salvo-trigger').click();
      else command.issue(mode.dataset.fire);
    }
    return;
  }

  if(e.code==='KeyG')toggleHelm();
  if(e.code==='KeyB'&&!DeckLoading.opening&&!e.target.closest?.('input,textarea,[contenteditable]'))$('debug-toggle').click();
  if(['KeyZ','KeyX','KeyC'].includes(e.code))command.issue({KeyZ:'sail0',KeyX:'sail50',KeyC:'sail100'}[e.code]);
  if(/^[1-4]$/.test(e.key))selectLayer(['2','1','0','ship'][+e.key-1]);
  if(e.code==='KeyF')setFollow();
  if(e.code==='KeyR')reset();
  if(e.code==='KeyV')manifest(1-watch);
  if(e.key==='?')$('help').click();
  if(e.key==='Escape'){if(!$('debug').hidden)command.debug(false);else if(follow)setFollow();else reset()}
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>{keys.clear();command.clear()});
const encounterURL=new URLSearchParams(location.search);
const practice=encounterURL.has('sandbox')&&encounterURL.has('kraken');
const giantPractice=!practice&&encounterURL.has('sandbox')&&encounterURL.has('giant');
const giantPassage=giantPractice&&encounterURL.get('giant')==='voyage';
const divePreview=!practice&&encounterURL.has('sandbox')&&encounterURL.has('dive');
const battlePreview=!practice&&!divePreview&&encounterURL.has('sandbox')&&encounterURL.has('encounter');
const fishPreview=!practice&&!divePreview&&!battlePreview&&encounterURL.has('sandbox')&&encounterURL.has('fishery');
const preview=DeckSceneLab.preview;
const gullShot=preview&&['fish','route'].includes(DeckSceneLab.scenario)?encounterURL.get('gulls'):null;
const shipGulls=seabirds.aboard=DeckShipGulls.create(world.rig,sim.crew,sailors,tasks,{
 seed:drillSeed||Date.now(),rehearsal:gullShot
});
const sceneLab=DeckSceneLab.mount({clear(){keys.clear();command.clear();pointers.clear();pinch=null;touchLock=false;}});
function krakenAvailable(){
 return !fte.active()&&!galley.active()&&!kraken.active()&&!ports.state.docked&&ports.state.phase==='sailing'&&
  motion.state.shipId!=='cutter2'&&!flood.sinking&&!cardCamera&&!living.fishing.stats.active&&

  !duel.all.some(d=>d.state.active)&&!document.querySelector('dialog[open]')&&life.state.stock.ammo>=16;
}
kraken=DeckKraken.create({motion,modules,
 muzzle:g=>DeckSalvo.muzzle(g.x,g.side,g.deck).applyMatrix4(world.root.matrixWorld),
 canUse:g=>life.state.stock.ammo>0&&!(g.deck===1&&modules.some(p=>p.side===g.side&&p.x===g.x&&p.band===0&&p.grade===2&&!p.patched)),
 onFire(g,q){life.change('ammo',-1,'炮击克拉肯');DeckAudio.command('volley');DeckAudio.naval('cannon',{...q.start,y:q.y0});},
 onHit(arm,q){DeckAudio.naval('splash',{...q.end,y:q.y});},
 onStrike(part,hit){
  damage.hit(part.side,part,2);
  if(hit.kind==='pierce'&&part.grade===2)hit.ingress=flooding.ingress(part.section,part.side,.52);
  hit.casualty=rescue.impact(part,hit);
 },
 onSound:DeckAudio.kraken,
 onPhase(phase,k){
  if(phase==='warning'){
   keys.clear();command.clear();pointers.clear();pinch=null;touchLock=false;
   if(!k.scripted){
    if(mode!=='ship'||follow)view('ship');
    command.debug(false);talk.cancel();
    // Stop off-duty movement before a breach can dispatch these same
    // sailors to a repair. Suspended crew descend before accepting work.
    living.routine.social.finish('克拉肯逼近，立即归岗');
    for(const id of [...living.routine.jobs.keys()])living.routine.cancel(id);
    journal.record('海面出现漩涡，克拉肯逼近。','danger');
   }
  }else if(phase==='lift'&&!k.scripted){
   motion.state.speed=0;
  }
 },
 onEnd(result,scripted){
  if(scripted)return;
  if(result==='escaped'){
   journal.record('击退克拉肯的 '+kraken.state.total+' 根触手，成功脱险。','combat');
   const arm=kraken.state.arms[kraken.state.hits.at(-1)?.arm];
   if(arm)salvage.monster('kraken',kraken.state,DeckTactics.offset(motion.state,arm.x,arm.z));
   celebrate();
  }else if(result==='lost'){
   motion.state.speed=0;journal.record('克拉肯折断了龙骨，船只沉没。','danger');
  }
 }
});
krakenView=DeckKrakenView({scene,camera,world,motion,kraken,paused:()=>paused,pause:setPause,retry:recoverDeparture});
const krakenCrew=DeckKrakenCrew.create({kraken,krakenView,sim,sailors,tasks,camera,world,motion});
function giantAvailable(){
 return !fte.active()&&!galley.active()&&!kraken.active()&&!giant.active()&&!ports.state.docked&&
  ports.state.phase==='sailing'&&motion.state.shipId!=='cutter2'&&!flood.sinking&&!cardCamera&&!dive.active()&&
  !living.fishing.stats.active&&!duel.all.some(d=>d.state.active)&&!document.querySelector('dialog[open]')&&life.state.stock.ammo>=DeckGiant.minimumStock;
}
// Keep the chart, wheel, sail drive, waves and damage live throughout
// the chase. Hold off from docking until the engagement is resolved.
function giantCourse(dt,k){
 const s=motion.state,r=journal.passage,leg=r.state.leg;
 let desired=steering.course;
 if(leg&&k.run?.hit){
  desired=channel.guide(s,steering,wind.state,journal.course(),false);
 }else if(leg){
  const a=r.current(),b=r.goal(),t=r.progress();
  if(t>.70||DeckWorld.dist(s,b)<2240)k.backtrack=true;
  if(t<.26&&DeckWorld.dist(s,a)>1600)k.backtrack=false;
  const sea=r.active()?.sea;
  // With no fairway in an open sea, chase toward open water at the
  // rim and otherwise keep the captain's chosen bearing.
  const point=sea?(DeckWorld.seaRadius(sea,s)>.72?DeckWorld.lane(sea.x,sea.y):
   journal.state.target||DeckTactics.offset(s,1600,0)):
   DeckPassage.point(a,b,k.backtrack?Math.max(.11,t-.19):Math.min(.92,t+.19));
  const direct=DeckJournal.bearing(s,point);
  const windFrom=wind.state.world??wind.state.bearing;
  const tack=Math.abs(((windFrom-direct+540)%360)-180)<55?DeckTactics.bestCourse(windFrom,direct,s.heading):direct;
  desired=channel.guide(s,steering,wind.state,tack,false);
 }
 helm.update(dt,0,s,false,desired);
 s.heading=steering.heading;s.turnRate=steering.rate;
}
giant=DeckGiant.create({motion,modules,stock:()=>life.state.stock.ammo,pose:()=>flooding.pose(motion.state),
 propulsion:()=>damage.state.speedFactor*(1-flood.total)*systems.drive,steer:giantCourse,
 onWave(kind,p){
  if(kind==='land'){DeckAudio.seaEvent('plunge',.83,p);DeckAudio.naval('splash',p);}
  if(kind==='hull')DeckAudio.kraken('surge');
  if(kind==='strike')DeckAudio.kraken('pierce');
  if(kind==='push')steering.heading=motion.state.heading;
 },
 onCall(msg,k){
  msg.audio=msg.key;
  DeckAudio.lookout(msg.audio);
 },
 muzzle:g=>{
  const a=DeckGiant.shipPoint(motion.state,DeckSalvo.muzzle(g.x,g.side,g.deck),giant.shipPose());
  return {...a,x:a.x+310};
 },
 canUse:g=>life.state.stock.ammo>0&&!(g.deck===1&&modules.some(p=>p.side===g.side&&p.x===g.x&&p.band===0&&p.grade===2&&!p.patched)),
 onFire(g,q){
  life.change('ammo',-1,'巨鲨齐射');
  DeckAudio.naval('cannon',{...q.start,y:q.y0});
 },
 onHit(h){DeckAudio.naval(['burn','repel','snare'].includes(h.kind)?'timber':'splash',h.point);},
 onBite(part,hit){
  damage.hit(part.side,part,2);
  const pursuit=hit.kind==='pursuit';
  hit.before=flood.total;
  hit.ingress=DeckGiant.breach(flooding,part,hit.kind);
  hit.after=flood.total;
  // Assign the shock to the nearest uninjured sailor on this ship.
  // Exclude the bridge, crew ashore, reserve berths and existing patients.
  const exposed=sim.crew.filter(c=>c.id!==6&&c.id!==7&&!c.dead&&!c.ashore&&!c.portAway&&!c.shipReserve&&
   !c.recital&&!c.aerialReturn&&!c.lookoutDuty&&tasks[c.id]&&!tasks[c.id].injured&&!tasks[c.id].transport);
  const range=c=>Math.hypot(c.x-part.x,c.z-part.z,(c.deck-2)*40);
  const nearest=exposed.sort((a,b)=>range(a)-range(b))[0];
  if(nearest){
   hit.casualty=rescue.wound(nearest.id,pursuit?'巨鲨追撞，摔伤待救':hit.kind==='body'?'巨鲨横撞，摔伤待救':hit.kind==='tail'?'巨鲨甩尾，震伤待救':'巨鲨咬破船舷，碎木划伤');
   if(hit.casualty!=null)hit.name=nearest.name;
  }
  DeckAudio.naval('timber');DeckAudio.naval('splash');
 },
 onPhase(stage,k){
  if(stage==='stalk'){
   keys.clear();command.clear();pointers.clear();pinch=null;touchLock=false;
   if(mode!=='ship'||follow)view('ship');
   command.debug(false);talk.cancel();living.routine.social.finish('发现巨鲨，回到战位');
   for(const id of [...living.routine.jobs.keys()])living.routine.cancel(id);
   journal.record('船尾出现高耸的背鳍，烬鳃巨鲨正在逼近。','danger');
   if(steering.engaged||steering.approaching)helm.release();
  }
  if(['pass','rush','tail','charge'].includes(stage))DeckAudio.kraken('surge');
  if(['dive','evade','roll','sink'].includes(stage))DeckAudio.kraken('dive');
  if(stage==='roll')steering.rate=steering.rudder=motion.state.turnRate=0;
  if(stage==='impact'){DeckAudio.naval('timber',k.run.hit);DeckAudio.kraken('plunge');}
  if(stage==='founder')DeckAudio.kraken('plunge');
 },
 onEnd(result,k){
  const won=result==='defeated';
  const text=won?'撞角以 '+k.run.hit.speed.toFixed(1)+' 节撞中水线，击败烬鳃巨鲨。':k.reason+'。';
  journal.record(text+'共齐射 '+k.volleys.length+' 轮，消耗 '+k.spent+' 发，受击 '+k.bites.length+' 次，'+k.hurt+' 人次受伤。',won?'combat':'danger');
  if(won)salvage.monster('giant',k,k.run.hit);
  if(!k.practice)flash(text,!won);
 }
});
const giantCrew=DeckGiantCrew({giant,sim,sailors,tasks});
giantView=DeckGiantView({scene,camera,motion,giant,crew:giantCrew,passage:journal.passage,target:()=>journal.state.target,stock:()=>life.state.stock.ammo,paused:()=>paused,pause:setPause,retry:recoverDeparture});
$('spawn-kraken').onclick=()=>{
 const leg=journal.passage.state.leg;
 if(leg?.krakenSeen)return flash('本航段已遭遇过克拉肯。');
 if(krakenAvailable()){if(kraken.start({practice})&&leg)leg.krakenSeen=true;}
 else flash('需在海上自由航行并备有 16 发炮弹。也可选择海怪练习。',true);
};
function practiceStart(){
 const number=Number(encounterURL.get('kraken'));
 Object.assign(ports.state,{docked:null,phase:'sailing',berth:null});
 Object.assign(motion.state,DeckWorld.chartPoint(3920,0),{heading:31,docked:false,anchored:false,harborHold:false,sail:1,targetSail:1,speed:7});
 Object.assign(helm.state,{heading:31,course:31});shore.state.port=null;
 for(const p of sim.crew)p.portAway=false;
 life.state.seconds=12*3600;Object.assign(living.routine.state.meeting,{day:life.state.day,phase:'done'});
 voyage.state.ships.length=0;shore.update(0);
 if(giantPassage){
  for(const c of sim.crew)if(c.id!==6&&c.id!==7&&!c.captainOrder&&c.ordered&&!c.path.length&&c.autonomousOrder==null)sim.release(c.id);
  const r=journal.passage,e=DeckPassage.links.find(v=>v.from.id==='b'&&v.to.feature==='bell');
  r.depart(e.from.id);
  const h=DeckJournal.bearing(e.from,e.to);
  Object.assign(motion.state,DeckPassage.point(e.from,e.to,.17),{heading:h,speed:12});
  Object.assign(helm.state,{heading:h,course:h,owner:7});
  journal.select(e.to);
  if(!r.state.leg)r.commit(e.to);
  // Rehearse the actual second passage, with unrelated patrols disabled.
  r.state.leg.spawned=e.enemies;
 }else if(giantPractice)giant.start({practice:true});
 else kraken.start({practice:true,count:number||undefined});
}
const fte=DeckFTE({rememberChart:()=>!preview&&checkpoint.completeChart(),camera,scene,world,cutter,kraken,sim,helm,motion,orders,ports,ships,shore,portView,life,living,rescue,wind,voyage,journal,duel,talk,view,simulate,
 clearInput(){keys.clear();command.clear()},
 closeDebug(){
  command.debug(false);fold('helm',true);fold('monitor',true);
  pointers.clear();pinch=null;touchLock=false;
 }
});
const encounterLesson=DeckEncounterLesson({fte,duel,motion,orders,prepare(){
  keys.clear();command.clear();command.debug(false);fold('helm',true);fold('monitor',true);
  if(mode!=='ship'||follow)view('ship');
  living.routine.foldMeeting();
 },remember:()=>!preview&&checkpoint.completeEncounter()});
// A patrol with a result can still be leaving the scene. A modal now would
// freeze the exit animation while the button it describes is unavailable.
const diveReady=()=>!paused&&!fte.active()&&!galley.active()&&!giant.active()&&!kraken.active()&&!duel.all.some(q=>q.state.active)&&
   !flood.sinking&&!cardCamera&&!living.fishing.stats.active&&!document.querySelector('dialog[open]');
const fishMission=DeckFishMission({fte,diveReady,motion,life,living,orders,ports,shore,journal,kraken,flood,view,fold,clearInput(){keys.clear();command.clear()}});
const galley=DeckGalley({fte,motion,ports,damage,monitor,living,orders,kraken,flood,journal,sim,tasks,fold,
 clearInput(){keys.clear();command.clear();},
 getView:()=>({mode:['0','1','2','ship'].includes(mode)?mode:'ship',selected,yaw,tilt,zoom,panX,panY,follow,inspecting:inspectingGalley}),
 inspect(){view('2');inspectingGalley=true;yaw=.18;tilt=.84;},
 restore(p){view(p.mode);({selected,yaw,tilt,zoom,panX,panY,follow}=p);updateHud();},
 remember:()=>!preview&&checkpoint.completeGalley()
});
const sitesView=DeckSitesView(scene,motion,journal);
const diveLadder=DeckDiveLadder({world,sailors,sim,motion,cutter,rescue,routine:living.routine});
const salvage=DeckSalvage.create({duel,voyage,life,motion,ports,journal,orders,flood,
 random:DeckSceneLab.salvageDraw,
 enabled:()=>!preview||DeckSceneLab.scenario==='salvage',zone:DeckPassage.zone.id,
 exclusive:()=>fte.active()||galley.active()||giant.active()||kraken.active()||!!cardCamera||
   living.fishing.stats.active||encounterLesson.holding(),
 emit:(kind,data)=>salvageView.event(kind,data)
});
const dive=DeckDiveView({salvage,motion,ports,journal,life,sim,tasks,orders,flash,renderer,rejoin(session){
  if(session.emergency)helm.release(false);
  return diveLadder.rejoin(session);
 },
 guide:fte.guide,recovered:(site,stored)=>!preview&&checkpoint.rememberSalvage(site,stored),
 ready:diveReady,
 prepare(){
  keys.clear();command.clear();command.debug(false);fold('helm',true);fold('monitor',true);
  living.routine.foldMeeting();if(mode!=='ship'||follow||zoom!==1||panX||panY)view('ship');
 }
});
const salvageView=DeckSalvageView({salvage,motion,life,journal,dive,scene,camera,world,cutter,flash,
 overview(){if(mode!=='ship'||follow)view('ship');},
 paused:()=>paused,clear(){keys.clear();command.clear();pointers.clear();pinch=null;touchLock=false;}});
function previewPassage(){
 const shallow=divePreview&&encounterURL.get('dive')===DeckPassage.firstDive.id;
 const route=fishPreview||shallow?DeckPassage.links[0]:DeckPassage.links.find(e=>e.from.id==='a'&&e.to.feature==='green');
 const site=shallow?DeckPassage.firstDive:fishPreview?DeckWorld.targets.fish:route.sites.find(p=>p.kind===encounterURL.get('dive'))||route.sites[0];
 const heading=DeckJournal.bearing(route.from,fishPreview||shallow?site:route.to);
 if(shallow){
  const offer=ports.offers.find(m=>m.id==='fish');
  ports.state.missions.push({...DeckPorts.commission(offer,'a',++ports.state.serial),firstSalvage:true});
 }
 Object.assign(ports.state,{docked:null,phase:'sailing',berth:null});
 const start=battlePreview?DeckPassage.point(route.from,route.to,.445):DeckTactics.offset({...site,heading},fishPreview?-110:-205,0);
 const sail=battlePreview?1:0;
 Object.assign(motion.state,start,{heading,docked:false,anchored:!battlePreview&&!shallow,harborHold:false,sail,targetSail:sail,speed:12*sail});
 Object.assign(helm.state,{heading,course:heading,owner:7});shore.update(0);
 for(const p of sim.crew)p.portAway=false;
 life.state.seconds=11*3600;Object.assign(living.routine.state.meeting,{day:life.state.day,phase:'done'});
 journal.passage.commit(battlePreview?route.to:site);journal.passage.update();
}
const checkpoint=DeckCheckpoint.create({storage:preview?{getItem:()=>null,setItem(){}}:
 {getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v),removeItem:k=>localStorage.removeItem(k)},notify:flash,
 capture:()=>({captainGender:DeckCharacterArt.captainGender,ports:ports.state,ships:ships.state,motion:motion.state,crew:DeckCrewNames.snapshot(sim.crew),life:life.state,journal:journal.state,passage:journal.passage.state,voyage:voyage.state,fleetHistory:duel.history,fte:fte.state,systems:systems.parts,wind:wind.state,flood,modules,damage:damage.snapshot(),rescue:rescue.state,steering:helm.state,routine:living.routine.state}),
 apply(d){
  music.tick(0,{reset:true});
  for(const c of d.crew)if(c.recital){
   delete c.recital;c.ordered=false;c.path=[];c.moving=false;
   Object.assign(d.rescue.tasks[c.id],{kind:'patrol',working:false,action:'自主巡视'});
  }
  if(!d.life.hold){
   d.life.stock=DeckCargo.legacyStock(d.life.stock);
   d.life.hold=DeckCargo.initial(d.life.stock);
  }
  if(!Array.isArray(d.ports.missions))d.ports.missions=d.ports.mission?[d.ports.mission]:[];delete d.ports.mission;
  // Departure files contain absolute copies of the previous quest points.
  for(const m of d.ports.missions){
   const target=m.id==='fish'?DeckWorld.targets.fish:m.id==='pirates'?DeckWorld.targets.pirate:DeckWorld.ports.find(p=>p.id===m.to);
   if(target)m.target={...target};
  }
  const berth=DeckWorld.ports.find(p=>p.id===d.ports.docked);
  if(berth)Object.assign(d.motion,{north:berth.north+(d.ports.fleetOffset||0),east:berth.east});
  const put=DeckCheckpoint.hydrate;orders.reset();duel.reset();talk.cancel();salvo.reset();damage.repair();flooding.reset();
  for(const [target,source]of [[ports.state,d.ports],[ships.state,d.ships],[motion.state,d.motion],[sim.crew,d.crew],[life.state,d.life],[journal.state,d.journal],[journal.passage.state,d.passage],[voyage.state,d.voyage],[duel.history,d.fleetHistory],[systems.parts,d.systems],[wind.state,d.wind],[flood,d.flood],[modules,d.modules],[rescue.state,d.rescue],[helm.state,d.steering],[living.routine.state,d.routine]])put(target,source);
  DeckCrewNames.bind(sim.crew);
  journal.restore();
  journal.passage.restore(d.ports.docked||d.passage.path.at(-1));
  life.cargo.restore();salvage.restore();living.routine.restoreClock();ports.refreshMarkets(true);
  // Geometry comes from the live hull, even for a pre-trim departure.
  for(const m of modules){
   m.y=DeckFlood.heights[m.band];m.radius=DeckFlood.radii[m.band];m.z=m.side*StackShip.slice(m.y).beam(m.x);
  }
  motion.state.gear=systems.parts;damage.restoreSnapshot(d.damage);ports.applyRefit();ports.minCrew=ships.current().min;ports.maxCrew=ships.current().crew;
  helm.state.engaged=false;helm.state.approaching=false;helm.state.rudder=helm.state.rate=0;
  fte.restore(d.fte);shore.state.port=null;shore.update(0,fte.state.stage==='depart');view('ship');reset();
  $('monitor-toggle').querySelector('span').textContent=ships.current().name;
  $('wreck').querySelector('strong').textContent=ships.current().name+' 已沉没';
  document.title='Aye Aye Captain / 是的，船长 · '+ships.current().name;
  const here=journal.passage.siteHere();
  flash('已回到'+(here?.islet?here:journal.passage.current()).name+'，恢复上次停泊的存档。');
 }});
const portLessons=DeckPortLessons({fte,ports,portView,shore,life,checkpoint,
 enabled:!preview,busy:()=>galley.active()||fishMission.guiding||encounterLesson.holding()||ports.inBattle()||
   kraken.active()||giant.active()||dive.active()||dive.preparing||flood.sinking||cardCamera||
   living.fishing.stats.active||salvage.ticket||!$('morning-box').hidden});
ports.beforeLeave=()=>preview||checkpoint.save(ports.state.docked);
// The outer islands have no departure dialog. Save successful yard work at this anchorage.
ports.afterYard=id=>preview||checkpoint.save(id);
let recovering=false;
function manualBerth(){
 const s=motion.state,p=ports.state,r=journal.passage;
 if(preview||DeckLoading.opening||!s.anchored||Math.abs(s.speed)>=.2||s.vortex||orders.state.anchor||
    ports.inBattle()||flood.sinking||flood.sunk||kraken.active()||giant.active()||dive.active()||dive.preparing||
    galley.active()||fishMission.guiding||encounterLesson.holding()||portLessons.step||living.fishing.stats.active||
    salvage.ticket||cardCamera||!['off','done','depart'].includes(fte.state.stage))return null;
 if(p.docked)return p.phase==='moored'&&s.docked?p.docked:null;
 const site=r.siteHere(),place=site?.islet?site:!r.state.leg&&r.current();
 return p.phase==='sailing'&&!s.docked&&place?.boat&&DeckWorld.dist(place,s)<place.r?place.id:null;
}
DeckSettings.attach({berth:manualBerth,checkpoint,resize,clear(){
 keys.clear();command.clear();pointers.clear();pinch=null;touchLock=false;
}});
function recoverDeparture(){if(recovering)return;recovering=true;keys.clear();command.clear();DeckTitle.recover();}
$('restart').textContent='返回上次出航点';$('restart').onclick=recoverDeparture;
let pvp=null;
if(isPvp){
  Object.assign(ports.state,{docked:null,phase:'sailing',berth:null});
  shore.state.port=null;shore.update(0);
  living.routine.state.meeting.phase='done';
  voyage.state.ships.length=0;
  duel.start();
  pvp=DeckPvpView.create({scene,camera,duel,music,paint:paintHull,paused:()=>paused,pause:setPause,
    clear(){keys.clear();command.clear();}});
  battle.sync('ship');
}else if(!preview)checkpoint.restore();
else if(!DeckSceneLab.scenario){
 if(practice||giantPractice)practiceStart();else previewPassage();
}
if(!fte.atSea())DeckLoading.ship(ships.current().id,ships.current().name);
window.DeckDemo={pvp:pvp&&{get phase(){return pvp.phase},arena:DeckPvp.arena,opponent:duel.seats[1]},music,salvage,salvageView,seabirds,giant,giantView,giantCrew,dive,sitesView,checkpoint,portLessons,dolphins,galley:galley.state,kraken,krakenView,krakenCrew,cutter,fte,ships,shipView,world,sim,view,cameraDirector,ports,portView,shore,shoreView,islandsView,advance(seconds){if(!Number.isFinite(seconds)||seconds<0||seconds>600)throw Error('seconds must be between 0 and 600');for(let t=0;t<seconds;t+=.05)advance(Math.min(.05,seconds-t));frame(0,true)},spawnEnemy:()=>!isPvp&&voyage.spawn(true),get pets(){return pets.cats},get orbit(){return {x:camX,y:camY,z:camZ}},get voyage(){return voyage.state},project:p=>project(feet(p)),get interior(){return {roof:world.levels[0].base.getObjectByName('Captain cabin roof').visible,door:world.door.visible,walls:world.levels.map(l=>l.walls.map(({side,mesh})=>({side,cut:mesh.material.clippingPlanes.length>0}))) }},pick:(x,y)=>hit(x,y),get mode(){return mode},get selection(){return selected},
  get life(){return life.state},cargo:life.cargo,journal,get fleet(){return duel.all.map(d=>d.state)},get living(){return [...living.jobs.entries()]},
  get social(){return living.routine.social},get routine(){return living.routine.state},get routineJobs(){return [...living.routine.jobs.entries()]},
  get fishing(){return living.fishing.stats},
  get lighting(){return living.routine.lighting},get routineVisuals(){return living.routine.visuals},
  get crewVisuals(){return sailors.map(m=>({position:m.root.position.toArray(),rotation:m.root.rotation.toArray().slice(0,3),visible:m.root.visible}))},
  get physics(){return world.rig.children.filter(o=>o.name.startsWith('Rigid mast')).map(o=>({name:o.name,...o.userData.physics}))},
  get anchorPhysics(){return {drop:world.anchor.userData.drop,paid:world.anchor.userData.paid,broken:world.anchor.broken,haul:world.anchor.haulProgress}},
  get steering(){return steering},get orders(){return orders.state},get salvo(){return salvo.state},
  get duel(){return combat},get battleHistory(){return duel.history},get rate(){return battle.speed},get fittings(){return systems.parts},
  get navigation(){return channel.state},get spray(){return current.stats},get guns(){return DeckGuns.ship},
  get wheel(){return project(cutter.root.visible?cutter.wheel.position:world.wheel.position.clone().add(new T.Vector3(0,shipFloor(0),0)))},
  get sailing(){return motion.state},get damage(){return damage.state},
  get flood(){return flood},get modules(){return modules},get rescue(){return rescue.state},
  get wind(){return wind.state},get speech(){return talk.active},get speechVisible(){return speechView.shown},say:(id,kind,text)=>talk.speak(id,kind,text),clearSpeech:()=>talk.cancel(),get log(){return talk.log},
  get capstan(){return {angle:world.capstan.rotation.y,position:world.capstan.position.toArray()}},get paused(){return paused||sceneLab.visible||!!(isPvp&&$('pvp-confirm').open)},get pose(){return {yaw,tilt,zoom,scale,spread,follow,panX,panY}},get camera(){return camera},get stats(){return renderer.info.render}};
let prev=performance.now(),contextLost=false;
stage.addEventListener('webglcontextlost',e=>{e.preventDefault();contextLost=true;$('failure').hidden=false;$('failure').textContent='画面资源已暂停，正在恢复；也可刷新页面重试。';});
stage.addEventListener('webglcontextrestored',()=>{contextLost=false;prev=performance.now();resize();$('failure').hidden=true;});
addEventListener('visibilitychange',()=>{prev=performance.now();keys.clear();command.clear()});
function loop(now){
  if(matchMedia('(pointer:coarse)').matches&&now-prev<32){requestAnimationFrame(loop);return}
  const dt=clamp((now-prev)/1000,0,.13);prev=now;
  if(!document.hidden&&!contextLost&&!sceneLab.visible)frame(dt);
  else music.player.mixHidden();
  window.DeckAudio?.update(window.DeckDemo);requestAnimationFrame(loop);
}
frame(0,true);requestAnimationFrame(loop);
DeckLoading.ready().then(()=>{
  fte.begin();
  if(isPvp){pvp.loaded();return;}
  if(DeckSceneLab.scenario){
    if(DeckSceneLab.scenario==='strait'&&encounterURL.get('night')==='1')zoom=.68;
    DeckSceneLab.start(DeckDemo,battle,voyage,damage,duel);
    if(DeckSceneLab.scenario==='route'&&DeckRecital.kinds.includes(encounterURL.get('recital')))music.preview(encounterURL.get('recital'));
    // Only direct rehearsal links start zoomed in. Set the initial
    // framing once and leave the player's camera controls untouched.
    if(gullShot&&DeckSceneLab.scenario==='fish'){
      const frame=DeckShipGulls.framing(gullShot);
      if(frame)[panX,panY,zoom]=frame;
    }
  }
  else if(!preview&&encounterURL.has('sandbox')&&encounterURL.has('lab')){
    command.debug(true);sceneLab.show();
    sceneLab.play(encounterURL.get('play'),encounterURL.get('place')||'');
  }
});
})();
});
