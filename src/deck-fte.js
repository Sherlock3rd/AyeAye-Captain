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
  briefing.innerHTML='<small id="fte-briefing-title">'+info[0]+'</small><div class="fte-briefing-body">'+DeckCharacterArt.html(captain?6:7,'fte-guide-portrait')+'<div class="fte-briefing-copy"><b>'+(captain?'船长':'吉布斯')+'</b><p>'+info[1].replace(/^(吉布斯|船长)：/,'')+'</p></div></div><footer><span>对话结束后继续航程</span><button id="fte-briefing-next" autofocus>继续 ▸</button></footer>';
  $('fte-briefing-next').onclick=()=>{clearInput();briefing.close();draw(true);};
  briefing.showModal();draw(true);
 }
 const performance=DeckFTEChase({scene,camera});
 let heading=0,enemy=null,last='',oldScale=life.state.scale;
 function stage(key){briefing.close();talk.cancel();state.stage=key;state.elapsed=0;state.history.push(key);s.fteActive=active();s.fteStage=key;clearInput();draw(true);brief();}
 function model(id){const ship=DeckShips.byId(id);ships.state.current=id;Object.assign(s,{shipId:id,shipScale:ship.scale,shipSpeed:ship.speed,shipMasts:ship.masts,compactRig:id==='cutter2'});ports.minCrew=ship.min;ports.maxCrew=ship.crew;$('monitor-toggle').querySelector('span').textContent=ship.name;$('wreck').querySelector('strong').textContent=ship.name+' 已沉没';$('aboard').textContent=sim.crew.filter(p=>!p.ashore).length+' 人';document.title='Aye Aye Captain · '+ship.name;}
 const actorNames={6:'船长',7:'吉布斯',102:'伊芙',8:'砚青 · 老船员'};
 const story={
 escapeCG:{cg:true,art:()=>DeckFTEArt,title:'黑帆留在浪后',lines:[[7,'甩开了！全帆把速度提起来，他们的炮弹全落在航迹后面。'],[6,'父亲的船还在晨潮港等我。我们活着到了，吉布斯。']]},
 worldCG:{art:()=>DeckFTEHarborArt,title:'晨潮港 · 父亲的约定',lines:[[7,'这里有三个泊位。我们的双人小船停 A，父亲留下的 Nemesis 停 B，C 还空着。'],[6,'先去酒馆找伊芙取船籍，再沿码头把物资搬过去。换好船后，我们再请老伙伴归队。']]},
 giftCG:{art:()=>DeckFTETavernArt,title:'伊芙的托付',lines:[[102,'你终于来了。这是你父亲留下的船籍，Nemesis 就在 B 泊位。'],[6,'我会照顾好她，也会照顾愿意跟我出航的人。'],[102,'先把 A 泊位小船的粮水和行李搬到 B 泊位。老伙伴们在这里等你，换好船再来见他们。']]},
 crewCG:{cg:true,art:()=>DeckFTERecruitArt,title:'旧日的伙伴 · 新的船长',lines:[[8,'船籍和物资都交接好了。阿砾、米娅、闻舟，还有我，愿意陪你再走一程。'],[6,'欢迎归队。父亲的航程停在这里，我们的航程从今天开始。'],[7,'六个人到齐了。再招两位伙伴、备好粮水，才能接下第一份出航委托。']]}
 };
 function cinematic(kind){portView.panel.close();stage(kind);clearInput();let page=0;const def=story[kind];cg.className=def.cg?'illustration-cg':'scene-dialogue';
 function render(){const [id,line]=def.lines[page];cg.innerHTML='<div class="fte-scene-art"><img src="'+def.art()+'" alt="'+def.title+'"></div><div class="fte-scene-heading"><small>序航 / '+(def.cg?'CG':'剧情')+'</small><h1>'+def.title+'</h1></div><div class="story-dialogue">'+(def.cg?'':DeckCharacterArt.html(id,'story-bust'))+'<div class="story-copy"><b>'+actorNames[id]+'</b><p>'+line+'</p><button id="fte-cg-next">'+(page<def.lines.length-1?'继续':kind==='giftCG'?'领取船籍':kind==='crewCG'?'接受伙伴归队':'继续航程')+' ▸</button><small>'+(page+1)+' / '+def.lines.length+'</small></div></div>';document.getElementById('fte-cg-next').onclick=next;}
 function next(){if(++page<def.lines.length){render();return;}cg.close();if(kind==='escapeCG')cinematic('worldCG');else if(kind==='worldCG'){arrive();stage('tavern');}else if(kind==='giftCG'){grant();portView.panel.close();stage('switch');}else{joinCrew();portView.panel.close();stage('recruit');}}
 cg.oncancel=e=>e.preventDefault();render();cg.showModal();}
 let harborPair=null;
 function harborShips(){if(!harborPair){const flagship=StackShip.create(scene).root;flagship.name='Nemesis · 等待继承';for(const child of [...flagship.children])if(child.name==='Two-person open cutter'||child.type==='PointLight')flagship.remove(child);flagship.scale.set(1,1,1);flagship.position.set(-410,0,-20);flagship.rotation.set(0,0,0);scene.add(flagship);const small=cutter.root.clone(true);small.name='初始双人小船 · 保留泊位';small.position.set(-410,0,-20);small.scale.set(1,1,1);scene.add(small);harborPair={flagship,small};}
 const at=ports.state.docked==='a',offset=ports.state.fleetOffset||0;harborPair.flagship.position.x=-410-offset;harborPair.small.position.x=-offset;harborPair.flagship.visible=at&&ships.state.current==='cutter2';harborPair.small.visible=at&&ships.state.current!=='cutter2';}
  function arrive(){
  if(enemy)enemy.status='resolved';s.fteOcean=false;delete s.environment;orders.reset();helm.release(false);model('cutter2');
  Object.assign(ports.state,{docked:'a',phase:'moored',berth:null});Object.assign(s,{north:0,east:0,heading:0,harborHold:false,docked:true,anchored:true,sail:0,targetSail:0,speed:0,sea:0,roughness:0,rain:0});Object.assign(helm.state,{heading:0,course:0,rudder:0,rate:0});
  shore.state.port=null;shore.update(0);view('ship');
 }
 function grant(){if(state.granted)return;state.granted=true;if(!ships.state.owned.includes('nemesis'))ships.state.owned.push('nemesis');journal.record('伊芙交还船籍，先迁移物资，再邀请老船员。','harbor');}
 function joinCrew(){if(state.joined)return;state.joined=true;for(const id of [1,2,3,8]){const p=sim.crew[id];p.shipReserve=false;p.ashore=false;rescue.override(id);}journal.record('伊芙交还父亲留下的 Nemesis 船籍，四位老船员在换船后正式归队。 ','harbor');}
 const lines={
 helm:['01 / 船长正在掌舵','吉布斯：船长，这片外海没有岸线可依。你已经握着舵轮了，按 A / D 或下方左右舵键转向，先感受船头如何响应。'],
 handover:['02 / 把舵交给吉布斯','吉布斯：航向稳了。点下方舵轮上的「交舵」，我来接手。你腾出手来，才好照看帆索、下达命令。'],
 cruise:['03 / 留意远处的黑帆','吉布斯：我接稳了。我们去晨潮港领取你父亲留下的 Nemesis 和老伙伴。伊芙替你保管着船籍……等等，后方有黑帆追来！'],
 sail:['04 / 下达全帆指令','吉布斯：追兵借着风追来了！点「船长命令」，再点「全帆」。我守住舵轮，你到主桅拉索；这条小船只有我们两个人。'],
 pull:['04 / 船长亲自拉索','船长：你稳住方向，我来拉帆！看，发出指令还不算完成，得等我到主桅把帆真正展开。'],
 battle:['05 / 选择战斗指令','吉布斯：帆已经拉满。点「全员战斗准备」查看战斗指令。这艘小船没有炮组，两个人也不能接舷——我们只能选「避战逃离」。'],
 escape:['06 / 冲出追击','船长：不和他们硬拼！吉布斯掌舵，我守住帆索。借这道浪甩开黑帆，撑过十秒就能脱离！'],
 tavern:['07 / 与故人重逢','吉布斯：我们已从双人小船下岸，Nemesis 就停在旁边。打开「地点与岛民」，去水手酒馆找伊芙领取船籍，先换船，再邀请老船员。'],
 switch:['08 / 第一次更换船只','吉布斯：船籍收好了。点「船只检查」，选 B 泊位，清点 A 泊位小船的物资，再沿码头搬过去。两条船一直停在港内。'],
 crew:['09 / 邀请老伙伴','吉布斯：物资已搬到 B 泊位，Nemesis 是我们的新船了。回酒馆邀请老伙伴，完成归队后再招募新船员。'],
 recruit:['10 / 为 Nemesis 招募','吉布斯：四位老伙伴归队，Nemesis 已有六人。去酒馆招募人手，查看统一六维图；可勾选两名水手，点击「确认批量招募」，凑齐八人。'],
 supply:['11 / 买入首航补给','吉布斯：现在有八张嘴要吃饭喝水。去集市点「看看货物」，实际买入食物或淡水；食物至少24、淡水至少32再出海。'],
 mission:['12 / 接下第一份工作','吉布斯：群岛之间靠船运转，委托会给我们下一段路。去委托所点「看看有什么工作」，选择适合我们的东行委托。'],
 depart:['13 / 召回、收锚、启航','船长：船、伙伴、粮水和工作都齐了。点「召回登船 · 收锚」，等全员回来，再打开海图选择第一个航点。'],
 done:['首航完成','吉布斯：Nemesis 已经启航。沿着东行航标走，每到一个分岔，由你决定下一段冒险，船长。']};
 function hint(){
  const open=!$('helm').classList.contains('folded');
  if(state.stage==='helm')return '[data-turn]';
  if(state.stage==='handover')return '#handover';
  if(state.stage==='sail')return open?'[data-order="sail100"]':'#helm-toggle';
  if(state.stage==='battle')return state.battleOpen?'#maneuvers [data-order="evade"]':open?'#combat':'#helm-toggle';
  if(state.stage==='switch')return $('ship-panel')?.open?($('ship-complete-transfer')?'#ship-complete-transfer':$('ship-confirm')?'#ship-confirm':ships.state.current==='cutter2'&&document.querySelector('[data-ship="nemesis"][aria-pressed="true"]')?'#ship-equip':'[data-ship="nemesis"]'):'#shore-ship-overview';
  if(['tavern','crew','recruit','supply','mission'].includes(state.stage)){
   if($('personnel-confirm'))return '#personnel-confirm';
   if(portView.panel.open){
    if(state.stage==='tavern')return '#port-choice-inheritance';if(state.stage==='crew')return '#port-choice-reunion';
    if(state.stage==='recruit'&&$('batch-confirm')&&!$('batch-confirm').disabled)return '#batch-confirm';
    if(!$('port-choice-service')?.closest('[hidden]'))return '#port-choice-service';
    if(state.stage==='supply')return '#buy-water-1, #buy-food-1';
    if(state.stage==='mission')return '[id^="accept-"]';
    const hire=[...document.querySelectorAll('[id^="personnel-"]')].find(e=>e.tagName==='BUTTON'&&e.textContent.includes('招募 ·'));
    if(hire)return '#'+hire.id;
    if(document.querySelector('#contract-candidates button')?.getClientRects().length)return '#contract-candidates button';
    return '[data-contract-tab="reserve"]';
   }
   return $('shore-places')?.open?'#shore-go-'+({tavern:'crew',crew:'crew',recruit:'crew',supply:'market',mission:'board'})[state.stage]:'#shore-places summary';
  }
  if(state.stage==='depart'&&$('chart-panel').open)return '#passage-choices button';
  if(state.stage==='depart')return ports.state.docked?'#shore-recall':ports.state.phase==='awaiting'?'#harbor-badge':'#map-open';
  return '';
 }
 function draw(force=false){
  if(!enabled)return;
  const info=lines[state.stage];panel.hidden=!info;if(!info)return;
  const extra=state.stage==='escape'?Math.max(0,state.countdown).toFixed(1)+' 秒 · '+s.speed.toFixed(1)+' 节 · 距离 '+Math.round(state.range||0)+' 单位':state.stage==='recruit'?sim.crew.filter(p=>!p.ashore).length+' / 8 人':state.stage==='pull'?(c.moving?'走向主桅':Math.round(orders.state.sailProgress*100)+'%'):state.stage==='helm'?Math.min(8,Math.floor(state.turn))+' / 8°':'';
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
 wrap(ports,'refill',()=>false);wrap(ports,'accept',()=>state.stage==='mission');wrap(ports,'leave',()=>state.stage==='depart');
 for(const name of ['buyRound','upgrade','repair','abandon'])wrap(ports,name,()=>false);
 wrap(ships,'buy',()=>false);wrap(ships,'equip',(id)=>state.stage==='switch'&&id==='nemesis'&&ships.state.transfer?.moved.length===4);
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
   if(state.stage==='cruise'&&!state.entry&&state.elapsed>=1){camera.updateMatrixWorld();const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(-1.6,0),camera);const p=new THREE.Vector3();ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),p);const distance=Math.hypot(p.x-310,p.z),padding=Math.max(1,2600/distance),x=(p.x-310)*padding,z=p.z*padding;enemy.north=s.north+x*Math.cos(a)-z*Math.sin(a);enemy.east=s.east+x*Math.sin(a)+z*Math.cos(a);state.entry={north:enemy.north-s.north,east:enemy.east-s.east};}
   if(!state.entry)return;
   const u=Math.max(0,Math.min(1,(state.elapsed-1)/10));const destination={north:-360*Math.cos(a)-170*Math.sin(a),east:-360*Math.sin(a)+170*Math.cos(a)};
   const target=state.stage==='cruise'?{north:s.north+state.entry.north*(1-u)+destination.north*u,east:s.east+state.entry.east*(1-u)+destination.east*u}:{north:s.north+destination.north,east:s.east+destination.east};
   if(state.stage==='escape'){const chase=performance.tick(dt,s,enemy,state.elapsed);state.range=chase.range;return;}
    const dn=target.north-enemy.north,de=target.east-enemy.east,d=Math.hypot(dn,de),step=Math.min(d,dt*260);
   if(d>0){enemy.north+=dn/d*step;enemy.east+=de/d*step;}
   const bearing=Math.atan2(de,dn)*180/Math.PI;
   enemy.speed=step/Math.max(dt,.001)/5.4;enemy.heading+=Math.max(-dt*12,Math.min(dt*12,DeckWind.delta(bearing,enemy.heading)));enemy.age+=dt;
  }
 }
 function update(dt){
  if(enabled)harborShips();performance.draw(s,enemy,atSea());if(!active()||briefing.open||cg.open)return;state.elapsed+=dt;
  if(atSea()){seaUpdate(dt);draw();return;}
  if(state.stage==='switch'&&ships.state.current==='nemesis'){document.getElementById('ship-panel')?.close();stage('crew');}
  else if(state.stage==='recruit'&&sim.crew.filter(p=>!p.ashore).length>=8){portView.panel.close();stage('supply');}
  else if(state.stage==='supply'&&state.bought&&life.state.stock.food>=24&&life.state.stock.water>=32){portView.panel.close();stage('mission');}
  else if(state.stage==='mission'&&ports.state.mission){portView.panel.close();stage('depart');}
  else if(state.stage==='depart'&&ports.state.phase==='sailing'&&journal.state.target){life.state.scale=oldScale;talk.setScripted(false);stage('done');journal.record('完成初次航行教学，Nemesis 正式启航。','harbor');}
  draw();
 }
 function init(){if(!enabled)return;
  s.fteActive=true;s.fteOcean=true;s.fteStage='helm';mate.name='吉布斯';orders.reset();for(const p of sim.crew){living.routine.cancel(p.id);living.jobs.delete(p.id);p.ashore=![6,7].includes(p.id);p.shipReserve=false;p.portAway=false;p.path=[];p.moving=false;p.ordered=p.ashore;rescue.override(p.id);Object.assign(rescue.state.tasks[p.id],{kind:p.ashore?'ashore':'patrol',working:false});}
  ships.state.owned=['cutter2'];model('cutter2');Object.assign(ports.state,{docked:null,phase:'sailing',gold:900,berth:null});shore.state.port=null;
  Object.assign(s,{docked:false,harborHold:false,anchored:false,north:0,east:0,heading:0,sail:.5,targetSail:.5,speed:4,sea:0});
  Object.assign(helm.state,{heading:0,course:0,engaged:true,approaching:false,owner:6});Object.assign(c,{x:118,z:-22,deck:-1,y:159.25,path:[],moving:false,ordered:true});Object.assign(mate,{x:96,z:-22,deck:-1,y:159.25,path:[],moving:false,ordered:true});
  life.state.scale=0;Object.assign(life.state.stock,{food:24,water:32});voyage.state.ships.length=0;enemy={id:'fte-pirate',name:'远处的黑帆',status:'patrol',heading:0,north:-3400,east:190,age:0};voyage.state.ships.push(enemy);voyage.state.region={id:'prologue',name:'序航 · 无垠大海',sea:0,color:'#386d70'};s.environment={roughness:0,rain:0,cross:0,wind:14,source:225};talk.cancel();talk.setScripted(true);view('ship');draw(true);brief();
 }
 init();return {performance,reunion(){if(state.stage!=='crew'||!shore.canUse('crew'))return false;cinematic('crewCG');return true;},inherit(){if(state.stage!=='tavern'||!shore.canUse('crew'))return false;cinematic('giftCG');return true;},get harborPair(){return harborPair},state,active,atSea,update,draw,controls,get cinematic(){return cg.open||briefing.open}};
};
