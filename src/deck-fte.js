/* First voyage: progression is driven by completed game actions. */
// A first *armed* encounter has a separate pause. Keep the scripted escape
// and repeatable debug drills out of the saved lesson.
window.DeckEncounterLesson=function({fte,duel,motion,orders,prepare,remember}){
 const note=document.getElementById('encounter-coach'),bar=document.getElementById('maneuvers');
 note.querySelector('p').textContent=DeckFirstStory.text.enemy;
 const live=()=>duel.state.active&&!duel.state.result&&!duel.locked();
 const holding=()=>!note.hidden&&live();
 function done(){
  if(note.hidden)return;
  note.hidden=true;fte.guide.clear();fte.state.encounterDone=true;remember();
 }
 document.getElementById('skip-encounter').onclick=done;
 bar.addEventListener('click',e=>{
  if(!holding()||!e.target.closest('[data-order]'))return;
  if([orders.state.pending,...orders.state.queue].some(k=>DeckDuel.tactics.includes(k)))done();
 });
 function tick(){
  if(!note.hidden||fte.active()||fte.state.encounterDone||!live()||!duel.state.worldId||
    duel.all.some(d=>d.state.active&&d.state.phase==='rising')||
    motion.state.shipId==='cutter2'||motion.state.docked||duel.state.tactic)return;
  prepare();note.hidden=false;
 }
 function draw(){
  if(note.hidden)return;
  if(!live()){note.hidden=true;fte.guide.clear();return;}
  fte.guide.point(['#maneuvers [data-order="engage"]']);
 }
 return {tick,draw,holding};
};
window.DeckFTE=function({rememberChart,camera,scene,world,cutter,kraken,sim,helm,motion,orders,ports,ships,shore,portView,life,living,rescue,wind,voyage,journal,duel,talk,view,clearInput,simulate,closeDebug}){
 const enabled=!new URLSearchParams(location.search).has('sandbox');
 const state={stage:enabled?'intro':'off',elapsed:0,turn:0,manual:0,countdown:10,granted:false,joined:false,bought:false,history:[]};
 const copy=DeckFirstStory.text;
 const exposure=5;
 const s=motion.state,c=sim.crew[6],mate=sim.crew[7],$=id=>document.getElementById(id);
 const seaStages=new Set(['intro','helm','handover','rail','chat','weather','cruise','sail','pull','battle','escape','kraken']);
 const active=()=>!['off','done'].includes(state.stage),atSea=()=>seaStages.has(state.stage);
 const canSkip=()=>atSea()||state.stage==='approach'||state.stage==='landing';
 const skip=document.createElement('button');
 skip.type='button';skip.id='fte-skip-island';skip.textContent='跳过海上教学 · 直接上岛';
 skip.title='前往晨潮港码头，从酒馆引导继续';skip.onclick=skipToIsland;
 if(enabled)$('debug-menu').prepend(skip);
 const panel=document.createElement('section');panel.id='fte-guide';panel.hidden=!enabled;panel.setAttribute('aria-label','新手航程');document.body.append(panel);
 const evade=document.querySelector('#maneuvers [data-order="evade"]'),evadeTitle=evade.title;
 const guide=DeckTutorial();
 const cg=document.createElement('dialog');cg.id='fte-cg';document.body.append(cg);
 const briefing=document.createElement('dialog');briefing.id='fte-briefing';briefing.setAttribute('aria-label','船上交谈');document.body.append(briefing);
 briefing.oncancel=e=>e.preventDefault();
 function brief(){
  const info=lines[state.stage];if(!info?.[1]||state.stage==='done')return;
  const id=info[2];clearInput();talk.cancel();
  const place={tavern:'harbor',switch:'harbor',mission:'board'}[state.stage];
  DeckDialogueWindow.mount(briefing,{
   kind:'brief',id,name:speaker(id),
   art:place&&DeckPortArt[place],artAlt:place==='board'?'委托所':'码头与广场',
   text:info[1],tap:true,
   onNext(){clearInput();briefing.close();draw(true)}
  });
  briefing.showModal();draw(true);
 }
 // All routes into the chart (including the harbor badge) go through
 // map-open. Keep the real chart underneath the conversation.
 $('map-open').addEventListener('click',()=>{
  if(!active()||atSea()||state.chartDone||briefing.open||cg.open||!$('chart-panel').open)return;
  clearInput();talk.cancel();guide.clear();panel.hidden=true;
  const pages=[
   ['金色虚线',copy.chart0],
   ['漩涡',copy.chart1],
   ['无风带',journal.passage.firstSalvage()==='pending'?copy.chart2:
     '再往外就是无风带，升满帆也走不动。'+(journal.passage.required()?.id==='fishing'?
      '这趟先去银鳞渔场，钓够三尾鱼，再去铁湾港交差。':'咱们沿着航道走，别往海图边上跑。')]
  ];
  function show(i){
   const [focus,text]=pages[i];
   DeckDialogueWindow.mount(briefing,{kind:'brief',id:7,name:'吉布斯',text,focus,tap:true,
    onNext(){
     if(i+1<pages.length){show(i+1);return;}
     clearInput();briefing.close();delete briefing.dataset.chart;
     state.chartDone=true;rememberChart();draw(true);
    }
   });
  }
  briefing.dataset.chart='true';show(0);briefing.showModal();
 });
 const performance=DeckFTEChase({scene,camera});
 let heading=0,enemy=null,last='',oldScale=life.state.scale;
 // Bring the next illustrated scene into the HTTP cache during the walk
 // or sailing beat that precedes it. Standalone artwork is already local.
 function prepareScene(key){
  if(!document.getElementById('game-loading')?.dataset.faces)return;
  const next={
   handover:['escapeCG','deck','helmStorm',DeckCharacterArt.stormCaptain],escapeCG:['eve','harbor','crew'],tavern:['giftCG'],
   returnDock:['transferCG'],transfer:['nemesisCG'],nemesisCG:['crewCG','carpenter'],
   crewCG:['commissioner','board'],world:['worldCG']
  };
  for(const id of next[key]||[]){
   const image=new Image();image.fetchPriority='low';
   const plate=DeckCharacterArt.cinematic(id);
   image.src=plate?.portraitSrc&&matchMedia(plate.portraitMedia).matches?plate.portraitSrc:
    plate?.src||DeckPortArt[id]||DeckCharacterArt.urls[id];
  }
 }
 function stage(key){guide?.clear();briefing.close();talk.cancel();state.stage=key;state.elapsed=0;state.committed=false;state.history.push(key);s.fteActive=active();s.fteStage=key;clearInput();draw(true);brief();prepareScene(key);}
 function model(id){const ship=DeckShips.byId(id);ships.state.current=id;Object.assign(s,{shipId:id,shipScale:ship.scale,shipSpeed:ship.speed,shipMasts:ship.masts,compactRig:id==='cutter2'});ports.minCrew=ship.min;ports.maxCrew=ship.crew;ports.applyRefit?.();$('monitor-toggle').querySelector('span').textContent=ship.name;$('wreck').querySelector('strong').textContent=ship.name+' 已沉没';$('aboard').textContent=sim.crew.filter(p=>!p.ashore).length+' 人';document.title='Aye Aye Captain · '+ship.name;}
 // Keep dialogue names paired with the portrait IDs used by this edition.
 function speaker(id){
  if(id===6)return '杰克 · 船长';
  if(id===100)return '米拉 · 委托官';
  if(id===102)return '伊芙';
  return sim.crew[id].name;
 }
 const story={
  escapeCG:{lines:[
   [7,copy.escapeCG0],
   [6,copy.escapeCG1]
  ]},
  giftCG:{lines:[
   [102,copy.giftCG0],
   [6,copy.giftCG1],
   [102,copy.giftCG2],
   [102,copy.giftCG3]
  ]},
  transferCG:{lines:[
   [7,copy.transferCG0],
   [6,copy.transferCG1]
  ]},
  nemesisCG:{lines:[
   [7,copy.nemesisCG0],
   [6,copy.nemesisCG1],
   [7,copy.nemesisCG2],
   [6,copy.nemesisCG3],
   [7,copy.nemesisCG4],
   [6,copy.nemesisCG5],
   [7,copy.nemesisCG6],
   [6,copy.nemesisCG7]
  ]},
  crewCG:{lines:[
   [8,copy.crewCG0],
   [7,copy.crewCG1],
   [102,copy.crewCG2],
   [6,copy.crewCG3],
   [10,copy.crewCG4],
   [13,copy.crewCG5],
   [2,copy.crewCG6],
   [6,copy.crewCG7],
   [2,copy.crewCG8],
   [6,copy.crewCG9],
   [2,copy.crewCG10],
   [6,copy.crewCG11],
   [2,copy.crewCG12],
   [6,copy.crewCG13],
   [2,copy.crewCG14],
   [2,copy.crewCG15],
   [6,copy.crewCG16],
   [7,copy.crewCG17],
   [6,copy.crewCG18],
   [7,copy.crewCG19,'和大伙儿'],
   [12,copy.crewCG20]
  ]},
  worldCG:{lines:[
   [100,copy.worldCG0],
   [6,copy.worldCG1],
   [100,copy.worldCG2],
   [100,copy.worldCG3],
   [7,copy.worldCG4]
  ]}
 };
 // A painting interrupts the dialogue after this many lines. The moored
 // Nemesis is already an empty location, so it serves as scenery only.
 const staging={
  escapeCG:{place:'deck',alt:'风暴中的小船',after:2},
  giftCG:{place:'crew',alt:'水手酒馆',after:2},
  transferCG:{place:'harbor',alt:'码头与广场',after:0},
  nemesisCG:{place:'nemesis'},
  crewCG:{place:'harbor',alt:'码头与广场',after:1},
  worldCG:{place:'board',alt:'委托所',after:2}
 };
 function cinematic(kind){portView.panel.close();stage(kind);clearInput();let page=0;const def=story[kind],plate=DeckCharacterArt.cinematic(kind);cg.className='illustration-cg';
 const {place,alt,after}=staging[kind],scenery=place==='nemesis'?plate.src:DeckPortArt[place];
 let shown=false;
 function render(){
  if(!shown&&page===after){shown=true;DeckDialogueWindow.showEvent(cg,plate,render);return;}
  if(page===def.lines.length){finish();return;}
  const [id,line,chorus]=def.lines[page],last=page===def.lines.length-1;
  const action={giftCG:'领取船籍',crewCG:'接受伙伴归队',worldCG:'接下捕鱼委托'}[kind];
  const confirm=last&&!!action,label=confirm?action:last?'继续航程':'继续';
  const portrait=kind==='escapeCG'?(id===7?'helmStorm':DeckCharacterArt.stormCaptain):null;
  DeckDialogueWindow.mount(cg,{kind:'story',art:scenery,artAlt:alt||plate.alt,portrait,
    id,name:chorus?speaker(id)+' · '+chorus:speaker(id),text:line,title:plate.title,
    focus:kind==='worldCG'?({2:'三尾鲜鱼',3:'银鳞浅滩',4:'月湾珍珠'})[page]:undefined,
    label,showLabel:confirm,tap:!confirm,onNext:next});
 }
 function next(){page++;render();}
 function finish(){cg.close();if(kind==='escapeCG'){arrive();}else if(kind==='worldCG'){if(ports.accept('fish')||ports.contracts().some(m=>m.id==='fish'))stage('depart');else stage('mission');}else if(kind==='giftCG'){grant();portView.panel.close();stage('returnDock');shore.go('dock');}else if(kind==='transferCG')cinematic('nemesisCG');else if(kind==='nemesisCG'){shore.welcome(4.3);stage('welcome');}else{joinCrew();shore.finishWelcome(true);portView.panel.close();stage('world');}}
 cg.oncancel=e=>e.preventDefault();render();cg.showModal();}
 let harborPair=null;
 function harborShips(){
  const approaching=state.stage==='approach';
  const occupied=DeckHarborGeometry.berths(approaching?'a':ports.state.docked,ports.state.fleetOffset,ships.state.current,enabled);
  const other=occupied[1];if(approaching)occupied.shift();
  if(!other){
   if(harborPair)harborPair.flagship.visible=harborPair.small.visible=false;
   return occupied;
  }
  if(!harborPair){const dockShip=StackShip.create(scene),flagship=dockShip.root;dockShip.trim({...s,shipMasts:['aft','main','fore'],sail:0,time:0,roughness:0});flagship.name='Nemesis · 等待继承';for(const child of [...flagship.children])if(child.name==='Two-person open cutter'||child.type==='PointLight')flagship.remove(child);flagship.scale.set(1,1,1);const small=DeckCutter.model().root;small.name='初始双人小船 · 保留泊位';scene.add(small);harborPair={flagship,small};}
  const small=other.id==='cutter2',root=small?harborPair.small:harborPair.flagship;
  harborPair.flagship.visible=!small;harborPair.small.visible=small;
  const a=s.heading*Math.PI/180,turn=a-(other.x?Math.PI:0),dx=other.x-s.north,dz=-s.east;
  root.rotation.y=turn;
  root.position.set(310+dx*Math.cos(a)+dz*Math.sin(a)-310*Math.cos(turn),DeckWaves.liftFor(other.id),dz*Math.cos(a)-dx*Math.sin(a)+310*Math.sin(turn));
  return occupied;
 }

 function arrive(){
  enemy.status='resolved';s.fteOcean=false;delete s.environment;orders.reset();helm.release(false);model('cutter2');
  // The cutter enters the pilot's checked curve just off the quay. The normal
  // anchor order and gangway walk must both finish before the tavern line.
  Object.assign(ports.state,{docked:null,phase:'sailing',berth:null,fleetOffset:0});
  Object.assign(s,{north:-45,east:5.5,heading:346,harborHold:false,docked:false,anchored:false,sail:0,targetSail:0,speed:.55,sea:0,roughness:0,rain:0,packet:0,cross:0});
  Object.assign(helm.state,{heading:s.heading,course:s.heading,rudder:0,rate:0});
  shore.state.port=null;view('ship');stage('approach');
  ports.dock();
 }
 function skipToIsland(){
  if(!canSkip()||DeckLoading.opening||document.querySelector('dialog[open]'))return;
  closeDebug();clearInput();
  if(atSea()){
   performance.stop();performance.state.shots.length=0;
   if(kraken.active()&&kraken.state.scripted)kraken.stop('skipped');
   delete s.vortex;s.fteCaptainSail=false;
   arrive();
  }
  // Run the real pilot, anchor and gangway without rendering the trip.
  // Bound the work if the route is ever blocked. The normal FTE then resumes.
  for(let i=0;i<100&&canSkip();i++)simulate(.05);
  DeckAudio.silence();
  if(state.stage==='tavern')$('notice').classList.remove('show');
 }
 function grant(){if(state.granted)return;state.granted=true;if(!ships.state.owned.includes('nemesis'))ships.state.owned.push('nemesis');journal.record('伊芙交来父亲的船籍。搬完行李，去 Nemesis 上翻那本航海日志。','story');}
 function joinCrew(){if(state.joined)return;state.joined=true;for(const p of sim.crew){p.shipReserve=false;p.ashore=false;p.portAway=false;rescue.override(p.id);Object.assign(rescue.state.tasks[p.id],{kind:'patrol',working:false});}journal.record('十六个人齐了。去委托所接单，往铁湾港找那艘也见过第二次日落的红鱼帆船。','story');}
 const lines={
 helm:['掌稳航向',copy.helm,7],
 handover:['交舵',copy.handover,6],
 cruise:['黑帆正在逼近'],
 sail:['升起全帆',copy.sail,7],
 pull:['拉紧帆索',copy.pull,6],
 battle:['避开交战',copy.battle,7],
 escape:['冲出炮线',copy.escape,6],
 tavern:['水手酒馆',copy.tavern,7],
 switch:['搬上 Nemesis',copy.switch,7],
 welcome:['老朋友归队'],
 // Crew and commission paintings already close with Gibbs' next lead.
 // Resume control directly instead of stacking a second speech over the cut.
 world:['寻找委托官'],
 mission:['第一份工作',copy.mission,6],
 depart:['前往银鳞渔场'],
 done:['首航完成']};
 const carriers=[];
 const transferProgress=()=>Math.min(1,state.elapsed/4.5);
 function startTransfer(){
  if(state.stage!=='switch'||!shore.canUse('dock')||ships.state.transfer?.complete)return false;
  ships.state.transfer={from:'A',to:'B',moved:[],complete:false,inventory:{...life.state.stock}};
  for(const id of [6,7]){const a=shore.state.actors[id];Object.assign(a,{node:'dock',path:[],moving:false,kind:'transfer',wait:99,action:'搬运行李'});sim.crew[id].portAway=true;
   carriers.push({id,fromX:a.x,fromZ:a.z});}
  shore.beginTransfer();stage('transfer');return true;
 }
 function transferTick(dt){
  const u=transferProgress(),ease=Math.min(1,u*6);
  // The muster and both carriers share the same six-beat choreography.
  shore.gather(u*6,dt);
  // A short acceleration and a soft stop, with a level walking pace in between.
  const pace=u<.1?u*u/.18:u>.9?1-(1-u)**2/.18:(u-.05)/.9;
  const quay=DeckHarborGeometry.layout('a').quayZ;
  for(const {id,fromX,fromZ}of carriers){
   const a=shore.state.actors[id],mate=id===7;
   // Pass the obstacles on the water side of the quay. Stop on opposite
   // sides of the gangway so the two can leave in different directions.
   const x=-520*pace+fromX*(1-ease)+(mate?24:0)*ease;
   const z=fromZ*(1-ease)+(quay+20)*ease-(mate?1:27)*Math.max(0,(u-.77)/.23);
   a.stride+=Math.hypot(x-a.x,z-a.z)*.14;
   Object.assign(a,{x,z,moving:u<1,heading:-Math.PI/2,wait:99});sim.crew[id].portAway=true;
  }
  if(u<1)return;
  const t=ships.state.transfer;t.moved=['food','water','timber','luggage'];
  if(!ships.equip('nemesis',[6,7])){state.transferError=ships.state.message;return;}
  t.complete=true;carriers.length=0;cinematic('transferCG');
 }

 // Alternatives are tried in order. Leave the screen clear during travel,
 // a conversation, loading, or while the requested action is already running.
 function hint(){
  if(briefing.open||cg.open||!active()||DeckLoading.opening||state.committed)return;
  const open=!$('helm').classList.contains('folded'),step=state.stage;
  if(step==='helm'&&!state.touched)return ['[data-turn]'];
  if(step==='handover')return helm.state.engaged?['#handover']:null;
  if(step==='sail')return [open?'[data-order="sail100"]':'#helm-toggle'];
  if(step==='battle')return ['#maneuvers [data-order="evade"]'];
  if(step==='switch')return ['#shore-transfer'];
  if(['tavern','world','mission'].includes(step)){
   if(portView.panel.open){
    if(step==='world')return ['#port-choice-world'];
    if(step==='tavern')return ['#port-choice-inheritance'];
    return ['#port-choice-service','#accept-fish'];
   }
   const place=step==='tavern'?'crew':'board';
   if(shore.state.walkIn||shore.state.actors[6]?.moving||window.DeckDemo.cameraDirector.transitioning)return;
   if(window.DeckDemo.shoreView.shot==='board')return ['#shore-go-board'];
   return ['#shore-go-'+place,'#shore-camera'];
  }
  if(step==='depart'){
   if(shore.state.recalling)return;
   if(ports.state.docked){
    if(portView.panel.open)return;
    return ['#shore-recall'];
   }
   if(ports.state.phase==='awaiting')return $('chart-panel').open?
    ['#passage-choices [data-route="'+journal.passage.required()?.id+'"]','#passage-choices button']:['#harbor-badge','#map-open'];
  }
 }
 const waits={approach:['引航员接管'],landing:['正在上岸'],returnDock:['返回码头'],transfer:['搬运行李']};
 function automatic(){
  if(!active())return false;
  const step=state.stage;
  if(['intro','rail','chat','weather','cruise','pull','escape','kraken','approach','landing','returnDock','transfer','welcome'].includes(step))return true;
  if(step==='handover'&&!helm.state.engaged||state.committed)return true;
  if(['tavern','world','mission'].includes(step)&&(shore.state.walkIn||shore.state.actors[6]?.moving||shore.state.pendingService))return true;
  return step==='depart'&&(shore.state.urgent||!ports.state.docked&&ports.state.phase!=='awaiting');
 }
 function draw(force=false){
  if(!enabled)return;
  const step=state.stage,info=lines[step]||waits[step];
  document.body.classList.toggle('fte-auto',automatic());
  if(document.body.dataset.fteStage!==step){
   skip.hidden=!canSkip();
   evade.title=step==='battle'?'双人小船没有炮组，趁顺风甩开黑帆':evadeTitle;
   document.body.dataset.fte=atSea()?'sea':active()?'port':'done';
   document.body.dataset.fteStage=step;
  }
  if(!info||!active()||DeckLoading.opening||briefing.open||cg.open){
   if(!panel.hidden)panel.hidden=true;
   guide.clear();return;
  }
  const walking=shore.state.walkIn||shore.state.actors[6]?.moving;
  let target=info[0],extra='';
  if(step==='escape')extra=Math.max(0,state.countdown).toFixed(1)+' 秒 · '+s.speed.toFixed(1)+' 节';
  if(step==='transfer')extra=Math.round(transferProgress()*100)+'%';
  if(step==='pull')extra=c.moving?'走向主桅':Math.round(orders.state.sailProgress*100)+'%';
  if(state.committed)target=step==='sail'?'船长正在拉帆':'避开敌舰炮线';
  if(step==='helm'){
   target=state.touched?'自由掌舵':'轻点左舵或右舵';
   extra=state.touched?Math.max(0,10-state.manual).toFixed(1)+' 秒':'';
  }
  if(step==='approach'){
   target=({approaching:'引航员接管 · 收帆',berthing:'自动靠泊 · 晨潮港',anchoring:'正在下锚',moored:'放下跳板'})[ports.state.phase]||'驶入晨潮港';
  }
  if(step==='depart'&&journal.passage.firstSalvage()==='pending')target='前往银鳞浅滩打捞';
  if(step==='depart'&&shore.state.recalling)target='船员正在登船';
  if(step==='depart'&&!ports.state.docked&&ports.state.phase!=='awaiting')target=ports.state.phase==='weighing'?'正在起锚':'领航离港';
  if(walking&&['world','tavern'].includes(step))target='前往'+target;
  const key=step+target+extra;
  if(force||last!==key){
   last=key;panel.innerHTML='<div><small>'+target+'</small><strong>'+extra+'</strong></div>';
  }
 }
 function controls(){
  if(!enabled)return;
  performance.draw(s,enemy,atSea());
  subtitle();
  if(!active()){panel.hidden=true;return;}
  for(const button of document.querySelectorAll('[data-order]')){
   const key=button.dataset.order,allowed=!state.committed&&(state.stage==='sail'&&key==='sail100'||state.stage==='battle'&&key==='evade');
   if(atSea()){button.disabled=!allowed;button.hidden=false;}
  }
  if(atSea()){
   $('pilot').disabled=state.stage!=='handover';$('handover').disabled=state.stage!=='handover';
   $('battle').hidden=true;$('maneuvers').hidden=state.stage!=='battle'||state.committed||briefing.open;
  }
  draw();
  const selector=hint();
  // Let the camera lead the eye to the sign before the ring appears.
  const framingOffice=state.stage==='world'&&window.DeckDemo.shoreView.shot==='board';
  panel.hidden=framingOffice||DeckLoading.opening||!!document.querySelector('dialog[open]')||
   !!selector&&state.stage!=='helm'||!(lines[state.stage]||waits[state.stage]);
  guide.point(selector,state.stage==='helm');
 }
 const issue=orders.issue;orders.issue=function(key,...args){
  if(!active())return issue(key,...args);
  if(atSea()){
   if(state.committed||briefing.open)return false;
   if(state.stage==='sail'&&key==='sail100'){s.fteCaptainSail=true;helm.release(true);if(!issue(key))return false;commitAction();return true;}
   if(state.stage==='battle'&&key==='evade'){talk.speak(6,'evade',copy.evade);commitAction();return true;}
   return false;
  }
  return issue(key);
 };
 function wrap(object,name,allow,after){const old=object[name];object[name]=function(...args){if(active()&&!allow(...args)){ports.state.message='请先完成当前教学目标，首航后开放此操作。';return false;}const result=old(...args);if(result&&active())after?.(...args);return result;};}
 wrap(ports,'personnel',(id,hire)=>state.stage==='recruit'&&hire&&sim.crew.filter(p=>!p.ashore).length<8);
 wrap(ports,'trade',(key,n,sell)=>state.stage==='supply'&&!sell&&['food','water'].includes(key),()=>{state.bought=true});
 wrap(shore,'go',key=>key==='dock'||state.stage==='depart'&&key==='board'||key===({tavern:'crew',crew:'crew',world:'board',mission:'board'})[state.stage]);wrap(shore,'recall',()=>state.stage==='depart');
 wrap(ports,'refill',()=>false);
 wrap(ports,'accept',()=>['mission','depart','worldCG'].includes(state.stage),id=>{
  if(id!=='fish')return;
  const m=ports.contracts().find(q=>q.id==='fish');
  m.firstSalvage=true;
 });
 wrap(ports,'leave',()=>state.stage==='depart');
 for(const name of ['buyRound','upgrade','repair','abandon'])wrap(ports,name,()=>false);
 wrap(ships,'buy',()=>false);wrap(ships,'equip',(id)=>state.stage==='transfer'&&id==='nemesis'&&ships.state.transfer?.moved.length===4);
 for(const name of ['start','spawn','encounterAt'])wrap(duel,name,()=>false);
 wrap(voyage,'spawn',()=>false);
 const navigation=journal.select;journal.select=function(...args){if(active()&&state.stage!=='depart')return false;return navigation(...args)};
 function commitAction(){
  state.committed=true;guide.clear();
  if(!$('helm').classList.contains('folded'))$('helm-toggle').click();
 }
 // A short tap must still move the wheel when it begins and ends
 // between renders. Holding a key remains fully analog after the tap.
 let pulse=0,pulseTime=0;
 function manualInput(direction){
  if(state.stage!=='helm'||!helm.state.engaged||briefing.open||cg.open||DeckLoading.opening||!direction)return;
  state.touched=true;pulse=direction;pulseTime=.2;guide.clear();
 }
 function helmInput(input,dt){
  if(state.stage!=='helm')return 0;
  if(input&&!state.touched)manualInput(input);
  const turn=input||(pulseTime>0?pulse:0);pulseTime=Math.max(0,pulseTime-dt);
  return turn;
 }
 const caption=document.createElement('aside');
 caption.id='fte-caption';caption.setAttribute('aria-live','polite');caption.hidden=true;
 caption.innerHTML='<b></b><span></span>';document.body.append(caption);
 // Only the prologue has authored timestamps. Keep the original sea shot,
 // pause/debug behaviour and text fallback for all subsequent dialogue.
 const opening=[
  [0,'小杰克',copy.introIsland],
  [3,'小吉布斯',copy.introAsk+'　小杰克　'+copy.introAnswer],
  [5,'父亲的信',copy.introLetter]
 ];
 function subtitle(){
  if(state.stage==='intro'&&!DeckLoading.opening){
   const [at,who,words]=opening.findLast(([start])=>state.elapsed>=start);
   if(caption.dataset.serial!=='intro-'+at){
    caption.dataset.serial='intro-'+at;
    caption.firstChild.textContent=who;
    caption.lastChild.textContent=words;
   }
   caption.hidden=!!document.querySelector('dialog[open]');
   return;
  }
  // A small viewport, an occluding sail or a user setting can hide a
  // world-space bubble. Story beats still need to be readable in that case.
  const line=talk.visible.find(q=>q.kind==='passage');
  caption.hidden=!line||!!document.querySelector('dialog[open],.crew-bubble[data-kind=passage]:not([hidden])');
  if(caption.hidden)return;
  // Once a sail or a HUD element forces a subtitle, finish this line here.
  // A moving occluder must not shuttle the same words between two anchors.
  caption.dataset.serial=String(line.serial);
  DeckSpeech.animate(caption,line.serial,line.age,line.remaining);
  if(caption.lastChild.textContent!==line.text){
   caption.firstChild.textContent=speaker(line.id).split(' · ')[0];caption.lastChild.textContent=line.text;
  }
 }
 const say=(id,text)=>{talk.cancel();talk.speak(id,'passage',text);talk.shown([id]);};
 const {beat}=DeckTalk.timing,windAt=.9;
 const chat=[
  [0,6,copy.chat0],
  [beat,7,copy.chat1],
  [2*beat,6,copy.chat2]
 ];
 const chatEnd=chat.length*beat-windAt;
 function handover(){
  if(state.stage!=='handover'||!helm.state.engaged||briefing.open)return false;
  // Leave on the input frame. The joke plays during the walk to the rail.
  helm.release(false);
  state.seating=0;
  sim.order(6,0,210,27,{cutterRail:true});
  stage('rail');say(7,copy.rail);
  return true;
 }
 function sitPose(m){
  const f=state.stage==='rail'&&state.seating?Math.min(1,state.seating/.75):state.stage==='chat'?1:state.stage==='weather'?Math.max(0,1-state.elapsed/.8):0;
  if(!f)return;
  cutter.sit(m,f,state.elapsed);
 }
 function blackSail(dt){
  // Close the gap in the cutter's frame. The derivative reaches zero
  // before the first order, without snapping or changing course at the end.
  const u=state.stage==='cruise'?Math.min(1,state.elapsed/7):1,remain=(1-u)**3;
  const x=-360-670*remain,z=-170-105*remain;
  const closing=(3/7)*Math.hypot(670,105)*(1-u)**2;
  Object.assign(enemy,DeckTactics.offset(s,x,z),{heading:s.heading,speed:s.speed+closing/DeckTactics.knot,age:enemy.age+dt});
  state.entry={x,z,closing};
 }
 function seaUpdate(dt){
  if(!atSea())return;
  if(state.stage==='kraken'){
   kraken.update(dt);
   if(!kraken.active()){
    enemy.status='resolved';journal.record('克拉肯撕碎黑帆追兵。小船趁乱驶向晨潮港。','danger');
    cinematic('escapeCG');
   }
   return;
  }
  const ready=state.elapsed>=exposure-1e-7;
  const turn=Math.abs(DeckWind.delta(helm.state.heading,heading));heading=helm.state.heading;
  const t=state.elapsed+1e-7;
  // Show the bright shelf from the cutter, then let the surface darken
  // and the cross-swell build during the last exchange before the squall.
  if(['intro','helm','handover','rail','chat'].includes(state.stage)){
   const opening=state.stage==='intro'?Math.min(1,t/5):1,run=state.manual/10;
   const chop=state.stage==='chat'?Math.min(1,t/chatEnd):0;
   Object.assign(s.environment,{jade:.74*opening*(1-run),silver:.74*run*(1-chop),
    roughness:.12*run+.34*chop*chop,cross:.43*chop,wind:14+4*chop});
  }
  if(state.stage==='intro'){
   if(t>=9)stage('helm');
  }else if(state.stage==='helm'&&helm.state.engaged&&state.touched){
   if(state.manual===0)say(6,copy.home);
   if(state.manual<beat&&state.manual+dt>=beat)say(7,copy.ship);
   state.manual=Math.min(10,state.manual+dt);state.turn+=turn;
   if(state.manual>=10-1e-7){state.manual=10;stage('handover');}
  }else if(state.stage==='rail'&&!c.moving&&!c.path.length){
   state.seating+=dt;
   if(state.seating>=.75&&t>=beat){stage('chat');state.line=0;say(...chat[0].slice(1));}
  }else if(state.stage==='chat'){
   if(chat[state.line+1]?.[0]<=t)say(...chat[++state.line].slice(1));
   if(t>=chatEnd){
    stage('weather');motion.setSea(5);s.environment={roughness:1,rain:.8,cross:.5,wind:24,source:225};
   }
  }else if(state.stage==='weather'){
   if(t>=windAt&&!state.squall){state.squall=true;say(7,copy.wind);}
   if(t>=windAt+beat){stage('cruise');enemy.status='patrol';voyage.state.ships.push(enemy);say(7,copy.black);}
  }else if(state.stage==='cruise'&&t>=7.5)stage('sail');
  else if(state.stage==='sail'&&state.committed&&ready)stage('pull');
  else if(state.stage==='battle'&&state.committed&&ready){
   state.countdown=10;performance.start(s,enemy);stage('escape');return;
  }
  else if(state.stage==='pull'&&ready&&!orders.state.sail&&!orders.state.pending&&s.sail>=.999){s.fteCaptainSail=false;rescue.override(6);stage('battle');}
  else if(state.stage==='escape'){
   if(state.elapsed<=dt)say(7,copy.shadow);
   if(state.elapsed-dt<beat&&state.elapsed>=beat)say(6,copy.swim);
   state.countdown=Math.max(0,10-state.elapsed);if(state.elapsed>=10-1e-7){state.countdown=0;performance.stop();enemy.speed=0;kraken.start({scripted:true,enemy,count:6});stage('kraken');return;}}
  if(enemy?.status==='patrol'){
   if(state.stage==='escape')state.range=performance.tick(dt,s,enemy,state.elapsed).range;
   else blackSail(dt);
  }
 }
 function update(dt){
  if(!active()||briefing.open||cg.open||DeckLoading.opening)return;state.elapsed+=dt;
  if(atSea()){seaUpdate(dt);draw();return;}
  if(state.stage==='approach'&&ports.state.phase==='moored'&&s.anchored){shore.update(0);stage('landing');}
  else if(state.stage==='landing'&&shore.canUse('dock')&&shore.state.actors[7]?.node==='dock'&&!shore.state.actors[7].moving)stage('tavern');
  else if(state.stage==='returnDock'&&shore.canUse('dock')&&shore.state.actors[7]?.node==='dock'&&!shore.state.actors[7].moving)stage('switch');
  else if(state.stage==='transfer')transferTick(dt);
  else if(state.stage==='welcome'&&shore.welcomeReady()&&state.elapsed>=shore.state.welcome.duration+.3)cinematic('crewCG');
  else if(state.stage==='mission'&&state.elapsed>=exposure-1e-7&&ports.state.mission){portView.panel.close();stage('depart');}
  else if(state.stage==='depart'&&ports.state.phase==='sailing'&&journal.state.target){
   life.state.scale=oldScale;talk.setScripted(false);stage('done');
   living.routine.beginMeeting('departure');
   journal.record('完成初次航行教学，船员在甲板集合，准备启航会议。','story');
  }
  draw();
 }
 function init(){if(!enabled)return;
  s.fteActive=true;s.fteOcean=true;s.fteStage='intro';mate.name='吉布斯';orders.reset();for(const p of sim.crew){living.routine.cancel(p.id);living.jobs.delete(p.id);p.ashore=![6,7].includes(p.id);p.shipReserve=false;p.portAway=false;p.path=[];p.moving=false;p.ordered=p.ashore;rescue.override(p.id);Object.assign(rescue.state.tasks[p.id],{kind:p.ashore?'ashore':'patrol',working:false});}
  ships.state.owned=['cutter2'];model('cutter2');Object.assign(ports.state,{docked:null,phase:'sailing',gold:900,berth:null});shore.state.port=null;
  Object.assign(s,{docked:false,harborHold:false,anchored:false,north:0,east:0,heading:0,sail:.5,targetSail:.5,speed:4,sea:0});
  Object.assign(helm.state,{heading:0,course:0,engaged:true,approaching:false,owner:6});Object.assign(c,{x:118,z:-22,deck:-1,y:159.25,path:[],moving:false,ordered:true});Object.assign(mate,{x:96,z:-22,deck:-1,y:159.25,path:[],moving:false,ordered:true});
  life.state.seconds=12*3600;life.state.scale=0;voyage.state.ships.length=0;enemy={id:'fte-pirate',name:'远处的黑帆',status:'waiting',heading:0,north:0,east:0,age:0};voyage.state.region={id:'prologue',name:'序航 · 无垠大海',sea:0,color:'#386d70'};s.environment={roughness:0,rain:0,cross:0,wind:14,source:225};talk.cancel();talk.setScripted(true);view('ship');draw(true);
 }
 init();return {guide,pursuit:(w,h,helmOpen)=>performance.shot(s,enemy,state.stage,state.elapsed,w,h,helmOpen),automatic,manualInput,helmInput,handover,sitPose,begin(){if(enabled&&state.stage==='intro'&&!state.history.length)stage('intro');},restore(saved){guide?.clear();cg.close();briefing.close();Object.assign(state,saved);if(active())life.state.scale=0;s.fteActive=active();s.fteOcean=false;s.fteStage=state.stage;talk.cancel();talk.setScripted(active());model(ships.state.current);draw(true);},startTransfer,transferProgress,worldIntro(){if(state.stage!=='world'||!shore.canUse('board'))return false;cinematic('worldCG');return true;},performance,reunion(){if(state.stage!=='crew'||!shore.canUse('crew'))return false;cinematic('crewCG');return true;},inherit(){if(state.stage!=='tavern'||!shore.canUse('crew'))return false;cinematic('giftCG');return true;},harborShips,get harborPair(){return harborPair},state,active,atSea,update,draw,controls,get cinematic(){return cg.open||briefing.open}};
};
