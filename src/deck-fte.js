/* First voyage: progression is driven by completed game actions. */
window.DeckFTE=function({camera,scene,world,cutter,sim,helm,motion,orders,ports,ships,shore,portView,life,living,rescue,wind,voyage,journal,duel,talk,view,clearInput}){
 const enabled=!new URLSearchParams(location.search).has('sandbox');
 const state={stage:enabled?'helm':'off',elapsed:0,turn:0,manual:0,countdown:10,granted:false,joined:false,bought:false,history:[]};
 const s=motion.state,c=sim.crew[6],mate=sim.crew[7],$=id=>document.getElementById(id);
 const seaStages=new Set(['helm','handover','cruise','sail','pull','battle','escape']);
 const active=()=>!['off','done'].includes(state.stage),atSea=()=>seaStages.has(state.stage);
 const panel=document.createElement('section');panel.id='fte-guide';panel.hidden=!enabled;panel.setAttribute('aria-label','新手航程');document.body.append(panel);
 const cg=document.createElement('dialog');cg.id='fte-cg';document.body.append(cg);
 const briefing=document.createElement('dialog');briefing.id='fte-briefing';briefing.setAttribute('aria-labelledby','fte-briefing-title');document.body.append(briefing);
 briefing.oncancel=e=>e.preventDefault();
 function brief(){
  const info=lines[state.stage];if(!info||state.stage==='done')return;
  const captain=info[1].startsWith('船长');clearInput();talk.cancel();
  DeckDialogueWindow.mount(briefing,{
   kind:'brief',id:captain?6:7,name:captain?'船长':'吉布斯',title:info[0],
   text:info[1].replace(/^(吉布斯|船长)：/,''),tip:actions[state.stage]||'继续航程',tap:true,
   onNext(){clearInput();briefing.close();draw(true)}
  });
  briefing.showModal();draw(true);
 }
 const performance=DeckFTEChase({scene,camera});
 let heading=0,enemy=null,last='',oldScale=life.state.scale;
 // Bring the next illustrated scene into the HTTP cache during the walk
 // or sailing beat that precedes it. Standalone artwork is already local.
 function prepareScene(key){
  if(!document.getElementById('game-loading')?.dataset.faces)return;
  const next={
   handover:['escapeCG'],escapeCG:['crew','eve'],tavern:['giftCG'],
   returnDock:['transferCG'],transfer:['nemesisCG'],nemesisCG:['crewCG','carpenter'],
   crewCG:['board','commissioner'],world:['worldCG']
  };
  for(const id of next[key]||[]){
   const image=new Image();image.fetchPriority='low';
   image.src=DeckCinematicArt[id]?.src||DeckPortArt[id]||DeckCharacterArt.urls[id];
  }
 }
 function stage(key){briefing.close();talk.cancel();state.stage=key;state.elapsed=0;state.history.push(key);s.fteActive=active();s.fteStage=key;clearInput();draw(true);brief();prepareScene(key);}
 function model(id){const ship=DeckShips.byId(id);ships.state.current=id;Object.assign(s,{shipId:id,shipScale:ship.scale,shipSpeed:ship.speed,shipMasts:ship.masts,compactRig:id==='cutter2'});ports.minCrew=ship.min;ports.maxCrew=ship.crew;$('monitor-toggle').querySelector('span').textContent=ship.name;$('wreck').querySelector('strong').textContent=ship.name+' 已沉没';$('aboard').textContent=sim.crew.filter(p=>!p.ashore).length+' 人';document.title='Aye Aye Captain · '+ship.name;}
 const actorNames={6:'船长',7:'吉布斯',102:'伊芙',8:'砚青 · 老船员',100:'米拉 · 委托官'};
 const story={
 escapeCG:{lines:[[7,'看！灯塔亮了。他们不敢追进晨潮港。'],[6,'那就回家。父亲留下的船……我终于能亲眼看看了。']]},
 giftCG:{lines:[[102,'门一响，我还以为又是你父亲。你连推门的样子都像他。'],[6,'伊芙，好久不见。我来接 Nemesis，也来接他留下的伙伴。'],[102,'船籍替你收着呢。她就在隔壁泊位，老伙计们也一个不少。先把行李安顿好，我叫他们过来。']]},
 transferCG:{lines:[[7,'小船上最后一箱也搬过来了。粮水、工具，还有你的行李，一样没落。'],[6,'这只箱子小时候怎么也抬不动。现在倒觉得……有点轻了。']]},
 nemesisCG:{lines:[[7,'她一直在等这一天。船舱收拾好了，船长。'],[6,'父亲，我接住她了。接下来的航程，我会自己走。']]},
 crewCG:{lines:[[102,'看见你把行李搬好了，我就带大家过来了。老伙计们，船长在这儿呢！'],[8,'厨房、药箱和工具都准备好了。十六个人，一个不少，随时可以归队，船长。'],[6,'欢迎回来。今后这条船上，每个人都要平安归航。'],[7,'粮水已经装好。去见见米拉吧，港里的第一份工作正等着我们。']]},
 worldCG:{lines:[[100,'晨潮港靠来往的船活着。有人送粮，有人带药，也有人替远方捎一句平安。'],[6,'父亲也是这样走过这些岛的？'],[100,'是啊。先替我去银鳞渔场钓三尾鲜鱼，带到铁湾港。这份委托我给你留好了。其他工作也在旁边，想顺路多接几份，就自己挑。'],[7,'两侧无风，别离航标太远。沿途选哪条路，听你的，船长。']]}
 };
 function cinematic(kind){portView.panel.close();stage(kind);clearInput();let page=0;const def=story[kind],plate=DeckCinematicArt[kind];cg.className='illustration-cg';
 function render(){
  const [id,line]=def.lines[page],last=page===def.lines.length-1;
  const action={giftCG:'领取船籍',crewCG:'接受伙伴归队',worldCG:'接下捕鱼委托'}[kind];
  const confirm=last&&!!action,label=confirm?action:last?'继续航程':'继续';
  DeckDialogueWindow.mount(cg,{kind:'story',art:plate.src,artAlt:plate.alt,illustration:true,
    id,name:actorNames[id],text:line,title:plate.title,page:(page+1)+' / '+def.lines.length,
    label,showLabel:confirm,tap:!confirm,onNext:next});
 }
 function next(){if(++page<def.lines.length){render();return;}cg.close();if(kind==='escapeCG'){arrive();stage('landing');}else if(kind==='worldCG'){stage('mission');ports.accept('fish');if(ports.contracts().some(m=>m.id==='fish'))stage('depart');}else if(kind==='giftCG'){grant();portView.panel.close();shore.go('dock');stage('returnDock');}else if(kind==='transferCG')cinematic('nemesisCG');else if(kind==='nemesisCG'){shore.welcome();stage('welcome');}else{joinCrew();shore.finishWelcome();portView.panel.close();stage('world');}}
 cg.oncancel=e=>e.preventDefault();render();cg.showModal();}
 let harborPair=null;
 function harborShips(){
  const occupied=DeckHarborGeometry.berths(ports.state.docked,ports.state.fleetOffset,ships.state.current,enabled);
  const other=occupied[1];
  if(!other){
   if(harborPair)harborPair.flagship.visible=harborPair.small.visible=false;
   return occupied;
  }
  if(!harborPair){const dockShip=StackShip.create(scene),flagship=dockShip.root;dockShip.trim({...s,shipMasts:['aft','main','fore'],sail:0,time:0,roughness:0});flagship.name='Nemesis · 等待继承';for(const child of [...flagship.children])if(child.name==='Two-person open cutter'||child.type==='PointLight')flagship.remove(child);flagship.scale.set(1,1,1);const small=DeckCutter.model().root;small.name='初始双人小船 · 保留泊位';scene.add(small);harborPair={flagship,small};}
  const small=other.id==='cutter2',root=small?harborPair.small:harborPair.flagship;
  harborPair.flagship.visible=!small;harborPair.small.visible=small;
  const a=s.heading*Math.PI/180,turn=a-(other.x?Math.PI:0),dx=other.x-s.north,dz=-s.east;
  root.rotation.y=turn;
  root.position.set(310+dx*Math.cos(a)+dz*Math.sin(a)-310*Math.cos(turn),0,dz*Math.cos(a)-dx*Math.sin(a)+310*Math.sin(turn));
  return occupied;
 }

  function arrive(){
  if(enemy)enemy.status='resolved';s.fteOcean=false;delete s.environment;orders.reset();helm.release(false);model('cutter2');
  Object.assign(ports.state,{docked:'a',phase:'moored',berth:null});Object.assign(s,{north:0,east:0,heading:0,harborHold:false,docked:true,anchored:true,sail:0,targetSail:0,speed:0,sea:0,roughness:0,rain:0});Object.assign(helm.state,{heading:0,course:0,rudder:0,rate:0});
  shore.state.port=null;shore.update(0);view('ship');
 }
 function grant(){if(state.granted)return;state.granted=true;if(!ships.state.owned.includes('nemesis'))ships.state.owned.push('nemesis');journal.record('伊芙交还船籍，先迁移物资，再邀请老船员。','harbor');}
 function joinCrew(){if(state.joined)return;state.joined=true;for(const p of sim.crew){p.shipReserve=false;p.ashore=false;p.portAway=false;rescue.override(p.id);Object.assign(rescue.state.tasks[p.id],{kind:'patrol',working:false});}journal.record('Nemesis 十六位船员全员归位，准备领取第一份委托。','harbor');}
 const lines={
 helm:['01 / 掌稳航向','吉布斯：浪从左边过来了，船长。轻轻带一点舵，别让船头横在浪里。'],
 handover:['02 / 把舵交给吉布斯','吉布斯：这手感越来越像样了。把舵交给我吧，你去看看前面的帆索。'],
 cruise:['03 / 远处的黑帆','吉布斯：过了这片海，就是晨潮港。伊芙还替你留着窗边的位置……等一下，后面那面黑帆！'],
 sail:['04 / 升起全帆','吉布斯：他们冲我们来了！风正好，升满帆，别让他们咬住船尾！'],
 pull:['04 / 拉紧帆索','船长：舵交给你，我去拉索。再撑一下——帆就要吃满风了！'],
 battle:['05 / 避开交战','吉布斯：炮口转过来了！我们这条小船扛不住，趁速度起来，甩开他们！'],
 escape:['06 / 冲向灯火','船长：稳住，别回头！灯塔就在前面，我们一定能冲过去。'],
 tavern:['07 / 去水手酒馆','吉布斯：脚踩在岸上，心才放下来。看，蓝屋顶的水手酒馆。去见伊芙吧，她等你很久了。'],
 switch:['08 / 搬上 Nemesis','吉布斯：行李都在栈桥边了。你抬那一头，我抬这头，咱们搬去隔壁的 Nemesis。'],
 welcome:['09 / 码头迎接','吉布斯：看，伊芙带着老伙伴们过来了。就在码头等他们吧。'],
 world:['10 / 第一份委托','吉布斯：这回甲板上总算热闹起来了。去委托所找米拉，听听港里有什么好消息。'],
 mission:['11 / 接下工作','船长：先从眼前这段海路开始。把委托拿来吧，我们会把事情办好。'],
 depart:['12 / 首份委托已接取','吉布斯：三尾鲜鱼，送到铁湾港，记下了。还想接别的工作，就看看旁边的委托；准备好了再叫大家回船。'],
 done:['首航完成','吉布斯：是，船长。下一段航程，听你的。']};
 const actions={helm:'按 A / D 或左右舵键，调整船头方向',handover:'点击「交舵」',cruise:'观察海面与后方来船',sail:'点击「船长命令」→「全帆」',pull:'等待船长完成拉索',battle:'点击「全员战斗准备」→「避战逃离」',escape:'保持全帆，冲出追击',tavern:'点击场景中的「水手酒馆」',switch:'点击「搬运行李 · 登上 Nemesis」',welcome:'等待伊芙与老船员抵达码头',world:'点击「委托所」',mission:'点击「看看有什么工作」，接受一份委托',depart:'可在委托所追加其他委托，或召回登船出航'};
 let cargo=[];
 function startTransfer(){
  if(state.stage!=='switch'||!shore.canUse('dock')||ships.state.transfer?.complete)return false;
  ships.state.transfer={from:'A',to:'B',moved:[],complete:false,inventory:{...life.state.stock}};
  for(const id of [6,7]){const a=shore.state.actors[id];Object.assign(a,{x:0,z:DeckHarborGeometry.layout('a').quayZ+20,node:'dock',path:[],moving:false,kind:'transfer',wait:99,action:'搬运行李'});sim.crew[id].portAway=true;
   const crate=new THREE.Mesh(new THREE.BoxGeometry(15,9,11),new THREE.MeshLambertMaterial({color:'#e0ad62'}));crate.name='搬运物资箱';scene.add(crate);cargo.push({id,crate});}
  stage('transfer');return true;
 }
 function transferTick(){
  const u=Math.min(1,state.elapsed/6),x=-520*u;
  for(const {id,crate}of cargo){const a=shore.state.actors[id];Object.assign(a,{x:x+(id===7?24:0),z:DeckHarborGeometry.layout('a').quayZ+20,node:'dock',path:[],moving:false,heading:-Math.PI/2,stride:state.elapsed*8,wait:99});sim.crew[id].portAway=true;const p=window.DeckDemo.shoreView.point(a.x-10,a.z,17+Math.abs(Math.sin(state.elapsed*8)));if(p)crate.position.copy(p);}
  if(u<1)return;
  const t=ships.state.transfer;t.moved=['food','water','timber','luggage'];
  if(!ships.equip('nemesis',[6,7])){state.transferError=ships.state.message;return;}
  t.complete=true;for(const {crate}of cargo){scene.remove(crate);crate.geometry.dispose();crate.material.dispose();}cargo=[];cinematic('transferCG');
 }

 function hint(){
  const open=!$('helm').classList.contains('folded');
  if(state.stage==='helm')return '[data-turn]';
  if(state.stage==='handover')return '#handover';
  if(state.stage==='sail')return open?'[data-order="sail100"]':'#helm-toggle';
  if(state.stage==='battle')return state.battleOpen?'#maneuvers [data-order="evade"]':open?'#combat':'#helm-toggle';
  if(state.stage==='switch')return '#shore-transfer';
  if(['tavern','crew','world','mission'].includes(state.stage)){
   if($('personnel-confirm'))return '#personnel-confirm';
   if(portView.panel.open){
    if(state.stage==='world')return '#port-choice-world';if(state.stage==='tavern')return '#port-choice-inheritance';if(state.stage==='crew')return '#port-choice-reunion';
    if(state.stage==='recruit'&&$('batch-confirm')&&!$('batch-confirm').disabled)return '#batch-confirm';
    if(!$('port-choice-service')?.closest('[hidden]'))return '#port-choice-service';
    if(state.stage==='supply')return '#buy-water-1, #buy-food-1';
    if(state.stage==='mission')return '[id^="accept-"]';
    const hire=[...document.querySelectorAll('[id^="personnel-"]')].find(e=>e.tagName==='BUTTON'&&e.textContent.includes('招募 ·'));
    if(hire)return '#'+hire.id;
    if(document.querySelector('#contract-candidates button')?.getClientRects().length)return '#contract-candidates button';
    return '[data-contract-tab="reserve"]';
   }
   const place=({tavern:'crew',crew:'crew',world:'board',mission:'board'})[state.stage];return $('shore-places')?.open?'#shore-go-'+place:'.shore-building-label[data-place="'+place+'"]';
  }
  if(state.stage==='depart'&&$('chart-panel').open)return '#passage-choices button';
  if(state.stage==='depart')return ports.state.docked?'#shore-recall':ports.state.phase==='awaiting'?'#harbor-badge':'#map-open';
  return '';
 }
 function draw(force=false){
  if(!enabled)return;
  const info=lines[state.stage]||({landing:['07 / 正在上岸'],returnDock:['08 / 返回码头'],transfer:['08 / 搬运行李']})[state.stage];panel.hidden=!info;if(!info)return;
  const extra=state.stage==='escape'?Math.max(0,state.countdown).toFixed(1)+' 秒 · '+s.speed.toFixed(1)+' 节 · 距离 '+Math.round(state.range||0)+' 单位':state.stage==='transfer'?Math.min(100,Math.round(state.elapsed/6*100))+'%':state.stage==='pull'?(c.moving?'走向主桅':Math.round(orders.state.sailProgress*100)+'%'):state.stage==='helm'?Math.min(8,Math.floor(state.turn))+' / 8°':'';
  const key=state.stage+extra;if(force||last!==key){last=key;panel.innerHTML='<div><small>'+info[0]+'</small><strong>'+extra+'</strong></div>';}
  document.body.dataset.fte=atSea()?'sea':active()?'port':'done';
  document.body.dataset.fteStage=state.stage;
  document.querySelectorAll('.fte-target').forEach(e=>{e.classList.remove('fte-target');e.removeAttribute('aria-describedby')});
  const selector=briefing.open||cg.open?'':hint();if(selector)document.querySelectorAll(selector).forEach(e=>{if(e.getClientRects().length&&!e.disabled){e.classList.add('fte-target');e.setAttribute('aria-describedby','fte-guide')}});
  panel.hidden=!!document.querySelector('dialog[open]')||state.stage==='done';
 }
 function controls(){
  if(!enabled||!active())return;
  for(const button of document.querySelectorAll('[data-order]')){
   const key=button.dataset.order,allowed=state.stage==='sail'&&key==='sail100'||state.stage==='battle'&&(key==='ready'||state.battleOpen&&key==='evade');
   if(atSea()){button.disabled=!allowed;button.hidden=false;}
  }
  if(atSea()){
   $('pilot').disabled=state.stage!=='handover';$('handover').disabled=state.stage!=='handover';
   $('battle').hidden=true;$('maneuvers').hidden=!(state.stage==='battle'&&state.battleOpen);
   if(state.stage==='battle'&&state.battleOpen){$('instruction').textContent='双人小船没有炮组，只能避战逃离。';}
  }
  draw();
 }
 const issue=orders.issue;orders.issue=function(key){
  if(!active())return issue(key);
  if(atSea()){
   if(state.stage==='sail'&&key==='sail100'){s.fteCaptainSail=true;helm.release(true);if(!issue(key))return false;stage('pull');return true;}
   if(state.stage==='battle'&&key==='ready'){state.battleOpen=true;draw(true);return true;}
   if(state.stage==='battle'&&key==='evade'){talk.speak(6,'evade','吉布斯，保持航向！我守住帆索，我们冲过这道浪！');state.countdown=10;performance.start(s,enemy);stage('escape');if(!$('helm').classList.contains('folded'))$('helm-toggle').click();return true;}
   return false;
  }
  return issue(key);
 };
 function wrap(object,name,allow,after){const old=object[name];object[name]=function(...args){if(active()&&!allow(...args)){ports.state.message='请先完成当前教学目标，首航后开放此操作。';return false;}const result=old(...args);if(result&&active())after?.(...args);return result;};}
 wrap(ports,'personnel',(id,hire)=>state.stage==='recruit'&&hire&&sim.crew.filter(p=>!p.ashore).length<8);
 wrap(ports,'trade',(key,n,sell)=>state.stage==='supply'&&!sell&&['food','water'].includes(key),()=>{state.bought=true});
 wrap(shore,'go',key=>key==='dock'||state.stage==='depart'&&key==='board'||key===({tavern:'crew',crew:'crew',world:'board',mission:'board'})[state.stage]);wrap(shore,'recall',()=>state.stage==='depart');
 wrap(ports,'refill',()=>false);wrap(ports,'accept',()=>['mission','depart'].includes(state.stage));wrap(ports,'leave',()=>state.stage==='depart');
 for(const name of ['buyRound','upgrade','repair','abandon'])wrap(ports,name,()=>false);
 wrap(ships,'buy',()=>false);wrap(ships,'equip',(id)=>state.stage==='transfer'&&id==='nemesis'&&ships.state.transfer?.moved.length===4);
 for(const name of ['start','spawn','encounterAt'])wrap(duel,name,()=>false);
 wrap(voyage,'spawn',()=>false);
 const navigation=journal.select;journal.select=function(...args){if(active()&&state.stage!=='depart')return false;return navigation(...args)};
 function seaUpdate(dt){
  if(!atSea())return;
  if(state.stage==='cruise'&&state.elapsed>=5){motion.setSea(5);s.environment={roughness:1,rain:.8,cross:.5,wind:24,source:225};}
  const turn=Math.abs(DeckWind.delta(helm.state.heading,heading));heading=helm.state.heading;
  if(state.stage==='helm'&&helm.state.engaged){state.manual+=dt;state.turn+=turn;if(state.manual>=3&&state.turn>=8)stage('handover');}
  else if(state.stage==='handover'&&!helm.state.engaged&&!helm.state.approaching&&helm.state.owner===7)stage('cruise');
  else if(state.stage==='cruise'&&state.elapsed>=12){motion.setSea(5);s.environment={roughness:1,rain:.8,cross:.5,wind:24,source:225};stage('sail');}
  else if(state.stage==='pull'&&!orders.state.sail&&!orders.state.pending&&s.sail>=.999){s.fteCaptainSail=false;rescue.override(6);stage('battle');}
  else if(state.stage==='escape'){state.countdown=Math.max(0,10-state.elapsed);if(state.elapsed>=10-1e-7){state.countdown=0;cinematic('escapeCG');}}
  if(enemy&&enemy.status==='patrol'){
   const a=s.heading*Math.PI/180;
   if(state.stage==='cruise'&&!state.entry&&state.elapsed>=1){const x=-2800,z=-900;enemy.north=s.north+x*Math.cos(a)-z*Math.sin(a);enemy.east=s.east+x*Math.sin(a)+z*Math.cos(a);enemy.heading=s.heading;state.entry={north:enemy.north-s.north,east:enemy.east-s.east};}
   if(!state.entry)return;
   const u=Math.max(0,Math.min(1,(state.elapsed-1)/10));const destination={north:-360*Math.cos(a)+170*Math.sin(a),east:-360*Math.sin(a)-170*Math.cos(a)};
   const target=state.stage==='cruise'?{north:s.north+state.entry.north*(1-u)+destination.north*u,east:s.east+state.entry.east*(1-u)+destination.east*u}:{north:s.north+destination.north,east:s.east+destination.east};
   if(state.stage==='escape'){const chase=performance.tick(dt,s,enemy,state.elapsed);state.range=chase.range;return;}
    const dn=target.north-enemy.north,de=target.east-enemy.east,d=Math.hypot(dn,de),step=Math.min(d,dt*260);
   if(d>0){enemy.north+=dn/d*step;enemy.east+=de/d*step;}
   const bearing=Math.atan2(de,dn)*180/Math.PI;
   enemy.speed=step/Math.max(dt,.001)/5.4;enemy.heading=bearing;enemy.age+=dt;
  }
 }
 function update(dt){
  performance.draw(s,enemy,atSea());if(!active()||briefing.open||cg.open)return;state.elapsed+=dt;
  if(atSea()){seaUpdate(dt);draw();return;}
  if(state.stage==='landing'&&shore.canUse('dock'))stage('tavern');
  else if(state.stage==='returnDock'&&shore.canUse('dock'))stage('switch');
  else if(state.stage==='transfer')transferTick();
  else if(state.stage==='welcome'&&shore.welcomeReady())cinematic('crewCG');
  else if(state.stage==='mission'&&ports.state.mission){portView.panel.close();stage('depart');}
  else if(state.stage==='depart'&&ports.state.phase==='sailing'&&journal.state.target){
   life.state.seconds=8*3600;life.state.scale=oldScale;talk.setScripted(false);stage('done');
   // Docking suppressed today's meeting; release the guard at tutorial handover.
   Object.assign(living.routine.state.meeting,{day:-1,phase:'waiting',decision:null,event:null,eventResult:null});
   living.routine.beginMeeting();journal.record('完成初次航行教学，早上八点启航，船员开始第一次早会。','harbor');
  }
  draw();
 }
 function init(){if(!enabled)return;
  s.fteActive=true;s.fteOcean=true;s.fteStage='helm';mate.name='吉布斯';orders.reset();for(const p of sim.crew){living.routine.cancel(p.id);living.jobs.delete(p.id);p.ashore=![6,7].includes(p.id);p.shipReserve=false;p.portAway=false;p.path=[];p.moving=false;p.ordered=p.ashore;rescue.override(p.id);Object.assign(rescue.state.tasks[p.id],{kind:p.ashore?'ashore':'patrol',working:false});}
  ships.state.owned=['cutter2'];model('cutter2');Object.assign(ports.state,{docked:null,phase:'sailing',gold:900,berth:null});shore.state.port=null;
  Object.assign(s,{docked:false,harborHold:false,anchored:false,north:0,east:0,heading:0,sail:.5,targetSail:.5,speed:4,sea:0});
  Object.assign(helm.state,{heading:0,course:0,engaged:true,approaching:false,owner:6});Object.assign(c,{x:118,z:-22,deck:-1,y:159.25,path:[],moving:false,ordered:true});Object.assign(mate,{x:96,z:-22,deck:-1,y:159.25,path:[],moving:false,ordered:true});
  life.state.seconds=8*3600;life.state.scale=0;Object.assign(life.state.stock,{food:24,water:32});voyage.state.ships.length=0;enemy={id:'fte-pirate',name:'远处的黑帆',status:'patrol',heading:0,north:-3400,east:190,age:0};voyage.state.ships.push(enemy);voyage.state.region={id:'prologue',name:'序航 · 无垠大海',sea:0,color:'#386d70'};s.environment={roughness:0,rain:0,cross:0,wind:14,source:225};talk.cancel();talk.setScripted(true);view('ship');draw(true);brief();
 }
 init();return {restore(saved){cg.close();briefing.close();Object.assign(state,saved);if(active()){life.state.seconds=8*3600;life.state.scale=0;}s.fteActive=active();s.fteOcean=false;s.fteStage=state.stage;talk.cancel();talk.setScripted(active());model(ships.state.current);draw(true);},startTransfer,worldIntro(){if(state.stage!=='world'||!shore.canUse('board'))return false;cinematic('worldCG');return true;},performance,reunion(){if(state.stage!=='crew'||!shore.canUse('crew'))return false;cinematic('crewCG');return true;},inherit(){if(state.stage!=='tavern'||!shore.canUse('crew'))return false;cinematic('giftCG');return true;},harborShips,get harborPair(){return harborPair},state,active,atSea,update,draw,controls,get cinematic(){return cg.open||briefing.open}};
};
