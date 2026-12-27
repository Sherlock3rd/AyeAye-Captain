/* First voyage: progression is driven by completed game actions. */
window.DeckFTE=function({sim,helm,motion,orders,ports,ships,shore,portView,life,living,rescue,wind,voyage,journal,duel,talk,view,clearInput}){
 const enabled=!new URLSearchParams(location.search).has('sandbox');
 const state={stage:enabled?'helm':'off',elapsed:0,turn:0,manual:0,countdown:10,granted:false,bought:false,history:[]};
 const s=motion.state,c=sim.crew[6],mate=sim.crew[7],$=id=>document.getElementById(id);
 const seaStages=new Set(['helm','handover','cruise','sail','pull','battle','escape']);
 const active=()=>!['off','done'].includes(state.stage),atSea=()=>seaStages.has(state.stage);
 const panel=document.createElement('section');panel.id='fte-guide';panel.hidden=!enabled;panel.setAttribute('aria-label','新手航程');document.body.append(panel);
 const cg=document.createElement('dialog');cg.id='fte-cg';document.body.append(cg);
 let heading=0,enemy=null,last='',oldScale=life.state.scale;
 function stage(key){talk.cancel();state.stage=key;state.elapsed=0;state.history.push(key);s.fteActive=active();s.fteStage=key;clearInput();draw(true);if(lines[key])talk.speak(lines[key][1].startsWith('船长')?6:7,'helm',lines[key][1].replace(/^(吉布斯|船长)：/,''));}
 function model(id){const ship=DeckShips.byId(id);ships.state.current=id;Object.assign(s,{shipId:id,shipScale:ship.scale,shipSpeed:ship.speed,shipMasts:ship.masts,compactRig:id==='cutter2'});ports.minCrew=ship.min;ports.maxCrew=ship.crew;$('monitor-toggle').querySelector('span').textContent=ship.name;$('wreck').querySelector('strong').textContent=ship.name+' 已沉没';$('aboard').textContent=sim.crew.filter(p=>!p.ashore).length+' 人';document.title='Aye Aye Captain · '+ship.name;}
 function cinematic(kind){
  stage(kind);clearInput();
  const escape=kind==='escapeCG',world=kind==='worldCG';
  const image=escape?window.DeckFTEArt:world?window.DeckFTEArrivalArt:window.DeckFTEGiftArt;
  const title=escape?'甩掉他们了！':world?'风暴之后，晨潮港的灯火':'晨潮港 · 一艘新的船';
  const text=escape?'浪峰挡住了黑帆。吉布斯稳住舵轮，黑帆的炮声渐渐消失。前方仍是大海，晨潮港的灯塔还在航线尽头。':world?'吉布斯：前面就是晨潮港。群岛靠海路相连，黑帆也在航道上讨生活。我们先在这里落脚——酒馆找伙伴，集市备粮水，委托所找下一段航程。船长，靠岸后去领你的船籍，Nemesis 正等着我们。':'港务官：船长，吉布斯，你们终于到了。双人小船就系在旁边吧，这是 Nemesis 的船籍，从现在起她交由你指挥。大船还没有船员，至少要六人才能启航。先去酒馆再招四人，买好粮水，再到委托所接第一份工作。';
  cg.innerHTML='<div class="fte-cg-art"><img src="'+image+'" alt="'+title+'"></div><div class="fte-cg-copy"><small>AYE AYE CAPTAIN / 序航</small><h1>'+title+'</h1><p>'+text+'</p><div><button id="fte-cg-next">'+(kind==='giftCG'?'接过 Nemesis 船籍':'继续')+'</button><button id="fte-cg-skip">跳过镜头</button></div></div>';
  const next=()=>{cg.close();if(escape)cinematic('worldCG');else if(world){arrive();cinematic('giftCG');}else{grant();stage('recruit');}};
  $('fte-cg-next').onclick=$('fte-cg-skip').onclick=next;
  cg.oncancel=e=>{e.preventDefault();next()};cg.showModal();
 }
 function arrive(){
  if(enemy)enemy.status='resolved';s.fteOcean=false;delete s.environment;orders.reset();helm.release(false);model('cutter2');
  Object.assign(ports.state,{docked:'a',phase:'moored',berth:null});Object.assign(s,{north:0,east:0,heading:0,harborHold:false,docked:true,anchored:true,sail:0,targetSail:0,speed:0,sea:0,roughness:0,rain:0});Object.assign(helm.state,{heading:0,course:0,rudder:0,rate:0});
  shore.state.port=null;shore.update(0);view('ship');
 }
 function grant(){if(state.granted)return;state.granted=true;ships.state.owned.push('nemesis');model('nemesis');journal.record('晨潮港交付 Nemesis，吉布斯继续担任大副兼舵手。','harbor');}
 const lines={
 helm:['01 / 船长正在掌舵','吉布斯：船长，这片外海没有岸线可依。你已经握着舵轮了，按 A / D 或下方左右舵键转向，先感受船头如何响应。'],
 handover:['02 / 把舵交给吉布斯','吉布斯：航向稳了。点下方舵轮上的「交舵」，我来接手。你腾出手来，才好照看帆索、下达命令。'],
 cruise:['03 / 留意远处的黑帆','吉布斯：我接稳了。我们去晨潮港领取 Nemesis 的船籍……等等，后方那面黑帆在转向，像是冲我们来的。'],
 sail:['04 / 下达全帆指令','吉布斯：追兵借着风追来了！点「船长命令」，再点「全帆」。我守住舵轮，你到主桅拉索；这条小船只有我们两个人。'],
 pull:['04 / 船长亲自拉索','船长：你稳住方向，我来拉帆！看，发出指令还不算完成，得等我到主桅把帆真正展开。'],
 battle:['05 / 选择战斗指令','吉布斯：帆已经拉满。点「全员战斗准备」查看战斗指令。这艘小船没有炮组，两个人也不能接舷——我们只能选「避战逃离」。'],
 escape:['06 / 冲出追击','船长：不和他们硬拼！吉布斯掌舵，我守住帆索。借这道浪甩开黑帆，撑过十秒就能脱离！'],
 recruit:['09 / 为 Nemesis 招募','吉布斯：小船只要你我，大船至少六人。打开「地点与岛民」去水手酒馆，选招募人手，再查看候选船员、签下四份契约。'],
 supply:['10 / 买入首航补给','吉布斯：现在有六张嘴要吃饭喝水。去集市点「看看货物」，实际买入食物或淡水；食物至少24、淡水至少32再出海。'],
 mission:['11 / 接下第一份工作','吉布斯：群岛之间靠船运转，委托会给我们下一段路。去委托所点「看看有什么工作」，选择适合我们的东行委托。'],
 depart:['12 / 召回、收锚、启航','船长：船、伙伴、粮水和工作都齐了。点「召回登船 · 收锚」，等全员回来，再打开海图选择第一个航点。'],
 done:['首航完成','吉布斯：Nemesis 已经启航。沿着东行航标走，每到一个分岔，由你决定下一段冒险，船长。']};
 function hint(){
  const open=!$('helm').classList.contains('folded');
  if(state.stage==='helm')return '[data-turn]';
  if(state.stage==='handover')return '#handover';
  if(state.stage==='sail')return open?'[data-order="sail100"]':'#helm-toggle';
  if(state.stage==='battle')return state.battleOpen?'#maneuvers [data-order="evade"]':open?'#combat':'#helm-toggle';
  if(['recruit','supply','mission'].includes(state.stage)){
   if($('personnel-confirm'))return '#personnel-confirm';
   if(portView.panel.open){
    if(!$('port-choice-service')?.closest('[hidden]'))return '#port-choice-service';
    if(state.stage==='supply')return '#buy-water-1, #buy-food-1';
    if(state.stage==='mission')return '[id^="accept-"]';
    const hire=[...document.querySelectorAll('[id^="personnel-"]')].find(e=>e.tagName==='BUTTON'&&e.textContent.includes('招募 ·'));
    if(hire)return '#'+hire.id;
    if(document.querySelector('#contract-candidates button')?.getClientRects().length)return '#contract-candidates button';
    return '[data-contract-tab="reserve"]';
   }
   return $('shore-places')?.open?'#shore-go-'+({recruit:'crew',supply:'market',mission:'board'})[state.stage]:'#shore-places summary';
  }
  if(state.stage==='depart'&&$('chart-panel').open)return '#passage-choices button';
  if(state.stage==='depart')return ports.state.docked?'#shore-recall':ports.state.phase==='awaiting'?'#harbor-badge':'#map-open';
  return '';
 }
 function draw(force=false){
  if(!enabled)return;
  const info=lines[state.stage];panel.hidden=!info;if(!info)return;
  const extra=state.stage==='escape'?Math.max(0,state.countdown).toFixed(1)+' 秒':state.stage==='recruit'?sim.crew.filter(p=>!p.ashore).length+' / 6 人':state.stage==='pull'?(c.moving?'走向主桅':Math.round(orders.state.sailProgress*100)+'%'):state.stage==='helm'?Math.min(8,Math.floor(state.turn))+' / 8°':'';
  const key=state.stage+extra;if(force||last!==key){last=key;panel.innerHTML='<div><small>'+info[0]+'</small><strong>'+extra+'</strong></div><p>'+info[1]+'</p>';}
  document.body.dataset.fte=atSea()?'sea':active()?'port':'done';
  document.body.dataset.fteStage=state.stage;
  document.querySelectorAll('.fte-target').forEach(e=>{e.classList.remove('fte-target');e.removeAttribute('aria-describedby')});
  const selector=hint();if(selector)document.querySelectorAll(selector).forEach(e=>{if(e.getClientRects().length&&!e.disabled){e.classList.add('fte-target');e.setAttribute('aria-describedby','fte-guide')}});
  let note=$('fte-port-note');if(!note){note=document.createElement('p');note.id='fte-port-note';$('port-panel')?.prepend(note);}if(note)note.textContent=info[0]+' · '+info[1];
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
   if(state.stage==='battle'&&key==='evade'){talk.speak(6,'evade','吉布斯，保持航向！我守住帆索，我们冲过这道浪！');state.countdown=10;stage('escape');return true;}
   return false;
  }
  return issue(key);
 };
 function wrap(object,name,allow,after){const old=object[name];object[name]=function(...args){if(active()&&!allow(...args)){ports.state.message='请先完成当前教学目标，首航后开放此操作。';return false;}const result=old(...args);if(result&&active())after?.(...args);return result;};}
 wrap(ports,'personnel',(id,hire)=>state.stage==='recruit'&&hire&&sim.crew.filter(p=>!p.ashore).length<6);
 wrap(ports,'trade',(key,n,sell)=>state.stage==='supply'&&!sell&&['food','water'].includes(key),()=>{state.bought=true});
 wrap(ports,'refill',()=>false);wrap(ports,'accept',()=>state.stage==='mission');wrap(ports,'leave',()=>state.stage==='depart');
 for(const name of ['buyRound','upgrade','repair','abandon'])wrap(ports,name,()=>false);
 for(const name of ['buy','equip'])wrap(ships,name,()=>false);
 for(const name of ['start','spawn','encounterAt'])wrap(duel,name,()=>false);
 wrap(voyage,'spawn',()=>false);
 const navigation=journal.select;journal.select=function(...args){if(active()&&state.stage!=='depart')return false;return navigation(...args)};
 function seaUpdate(dt){
  if(!atSea())return;
  const turn=Math.abs(DeckWind.delta(helm.state.heading,heading));heading=helm.state.heading;
  if(state.stage==='helm'&&helm.state.engaged){state.manual+=dt;state.turn+=turn;if(state.manual>=3&&state.turn>=8)stage('handover');}
  else if(state.stage==='handover'&&!helm.state.engaged&&!helm.state.approaching&&helm.state.owner===7)stage('cruise');
  else if(state.stage==='cruise'&&state.elapsed>=12){motion.setSea(5);s.environment={roughness:1,rain:.8,cross:.5,wind:24,source:225};stage('sail');}
  else if(state.stage==='pull'&&!orders.state.sail&&!orders.state.pending&&s.sail>=.999){s.fteCaptainSail=false;rescue.override(6);stage('battle');}
  else if(state.stage==='escape'){state.countdown=Math.max(0,10-state.elapsed);if(state.elapsed>=10-1e-7){state.countdown=0;cinematic('escapeCG');}}
  if(enemy&&enemy.status==='patrol'){
   const a=s.heading*Math.PI/180,range=['helm','handover'].includes(state.stage)?3400:state.stage==='cruise'?Math.max(570,3400-state.elapsed*235):state.stage==='escape'?570+state.elapsed*110:570;
   const target={north:s.north-Math.cos(a)*range,east:s.east-Math.sin(a)*range+190};
   if(state.stage==='escape'){target.north=enemy.north+Math.cos(a)*22*dt;target.east=enemy.east+Math.sin(a)*22*dt;}
   const dn=target.north-enemy.north,de=target.east-enemy.east,d=Math.hypot(dn,de),step=Math.min(d,dt*260);
   if(d>0){enemy.north+=dn/d*step;enemy.east+=de/d*step;}
   const bearing=Math.atan2(de,dn)*180/Math.PI;
   enemy.heading+=Math.max(-dt*12,Math.min(dt*12,DeckWind.delta(bearing,enemy.heading)));enemy.age+=dt;
  }
 }
 function update(dt){
  if(!active())return;state.elapsed+=dt;
  if(atSea()){seaUpdate(dt);draw();return;}
  if(state.stage==='recruit'&&sim.crew.filter(p=>!p.ashore).length>=6){portView.panel.close();stage('supply');}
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
  life.state.scale=0;Object.assign(life.state.stock,{food:24,water:32});voyage.state.ships.length=0;enemy={id:'fte-pirate',name:'远处的黑帆',status:'patrol',heading:0,north:-3400,east:190,age:0};voyage.state.ships.push(enemy);voyage.state.region={id:'prologue',name:'序航 · 无垠大海',sea:0,color:'#386d70'};s.environment={roughness:0,rain:0,cross:0,wind:14,source:225};talk.cancel();talk.setScripted(true);view('ship');draw(true);talk.speak(7,'helm',lines.helm[1].slice(4));
 }
 init();return {state,active,atSea,update,draw,controls,get cinematic(){return cg.open}};
};
