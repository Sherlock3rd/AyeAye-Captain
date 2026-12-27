/* First voyage: progression is driven by completed game actions. */
window.DeckFTE=function({sim,helm,motion,orders,ports,ships,shore,portView,life,living,rescue,wind,voyage,journal,duel,talk,view,clearInput}){
 const enabled=!new URLSearchParams(location.search).has('sandbox');
 const state={stage:enabled?'helm':'off',elapsed:0,turn:0,manual:0,countdown:10,granted:false,bought:false,history:[]};
 const s=motion.state,c=sim.crew[6],mate=sim.crew[7],$=id=>document.getElementById(id);
 const seaStages=new Set(['helm','handover','cruise','sail','pull','battle','escape']);
 const active=()=>!['off','done'].includes(state.stage),atSea=()=>seaStages.has(state.stage);
 const panel=document.createElement('section');panel.id='fte-guide';panel.hidden=!enabled;panel.setAttribute('aria-label','新手航程');document.body.append(panel);
 const cg=document.createElement('dialog');cg.id='fte-cg';document.body.append(cg);
 const copy={helm:['01 / 亲自掌舵','先熟悉自己的双人小船。点击接舵，使用 A / D 或屏幕左右键转向。','前往舵轮'],handover:['02 / 学会交接','转向完成！把舵轮交给吉布斯，你可以腾出手指挥。','让吉布斯掌舵'],cruise:['03 / 海面上的黑帆','吉布斯保持航向。稍作航行，留意船后方……',''],sail:['04 / 风暴中的帆令','海盗正在追来！此处顺浪逃生：下达全帆指令，船长亲自去拉索。','下令：半帆 → 全帆'],pull:['04 / 船长亲自拉帆','吉布斯掌舵，船长前往主桅拉索。等帆完全展开。',''],battle:['05 / 战斗指令','这艘小船无法抗衡追兵。打开战斗指令，选择逃离。','打开战斗指令'],escape:['06 / 冲出巨浪','保持全帆，吉布斯正带你冲出追击范围。',''],recruit:['09 / 招募船员','Nemesis 至少需要 6 人。去酒馆招募 4 名船员，每人 120 金币。','前往水手酒馆'],supply:['10 / 采购补给','去集市实际买入补给，确保食物 ≥24、淡水 ≥32。','前往集市'],mission:['11 / 接取委托','去委托所选择一项东行委托。完成后就能带领船员出航。','前往委托所'],depart:['12 / 再次启航','召回全员、收锚，再在航海图选择第一个航点。','召回登船'],done:['首航完成','现在，你是 Nemesis 的船长。东行航路由你选择。','收起提示']};
 let heading=0,enemy=null,last='',oldScale=life.state.scale;
 function stage(key){state.stage=key;state.elapsed=0;state.history.push(key);s.fteActive=active();clearInput();draw(true);}
 function model(id){const ship=DeckShips.byId(id);ships.state.current=id;Object.assign(s,{shipId:id,shipScale:ship.scale,shipSpeed:ship.speed,shipMasts:ship.masts,compactRig:id==='cutter2'});ports.minCrew=ship.min;ports.maxCrew=ship.crew;$('monitor-toggle').querySelector('span').textContent=ship.name;$('wreck').querySelector('strong').textContent=ship.name+' 已沉没';$('aboard').textContent=sim.crew.filter(p=>!p.ashore).length+' 人';document.title='Aye Aye Captain · '+ship.name;}
 function cinematic(kind){
  stage(kind);clearInput();
  const escape=kind==='escapeCG',world=kind==='worldCG';
  const image=escape||world?(window.DeckFTEArt||DeckShipImages.cutter2):DeckShipImages.nemesis;
  const title=escape?'甩掉他们了！':world?'群岛之间，海路就是命脉':'晨潮港 · 一艘新的船';
  const text=escape?'浪峰挡住了黑帆。吉布斯稳住舵轮，你们终于冲进了港湾外的晨光。':world?'吉布斯：岛屿散落在这片海上，商船与海盗共用狭窄的航路。港口能招募伙伴、补充物资，也能接到去往下一座岛的委托。沿着海图向东，新的航道会逐段打开。':'港务官：你们从风暴里活着回来了。码头上的 Nemesis 已交由你指挥——船籍在这里。招齐伙伴、备足补给，再带她启航吧。';
  cg.innerHTML='<div class="fte-cg-art"><img src="'+image+'" alt="'+title+'"></div><div class="fte-cg-copy"><small>AYE AYE CAPTAIN / 序航</small><h1>'+title+'</h1><p>'+text+'</p><div><button id="fte-cg-next">'+(kind==='giftCG'?'接过 Nemesis 船籍':'继续')+'</button><button id="fte-cg-skip">跳过镜头</button></div></div>';
  const next=()=>{cg.close();if(escape)cinematic('worldCG');else if(world){arrive();cinematic('giftCG');}else{grant();stage('recruit');}};
  $('fte-cg-next').onclick=$('fte-cg-skip').onclick=next;
  cg.oncancel=e=>{e.preventDefault();next()};cg.showModal();
 }
 function arrive(){
  if(enemy)enemy.status='resolved';orders.reset();helm.release(false);model('cutter2');
  Object.assign(ports.state,{docked:'a',phase:'moored',berth:null});Object.assign(s,{north:0,east:0,heading:0,harborHold:false,docked:true,anchored:true,sail:0,targetSail:0,speed:0,sea:0,roughness:0,rain:0});Object.assign(helm.state,{heading:0,course:0,rudder:0,rate:0});
  shore.state.port=null;shore.update(0);view('ship');
 }
 function grant(){if(state.granted)return;state.granted=true;ships.state.owned.push('nemesis');model('nemesis');journal.record('晨潮港交付 Nemesis，吉布斯继续担任大副兼舵手。','harbor');}
 function action(){
  if(state.stage==='helm'){helm.approach();view('ship');}
  else if(state.stage==='handover')helm.release(true);
  else if(state.stage==='sail')orders.issue('sail100');
  else if(state.stage==='battle'){state.battleOpen=true;draw(true);}
  else if(state.stage==='recruit')shore.go('crew');
  else if(state.stage==='supply')shore.go('market');
  else if(state.stage==='mission')shore.go('board');
  else if(state.stage==='depart'){if(ports.state.docked)shore.recall();else if(ports.state.phase==='awaiting')$('map-open').click();}
  else if(state.stage==='done')panel.hidden=true;
 }
 function draw(force=false){
  if(!enabled){panel.hidden=true;return;}
  const info=copy[state.stage];if(!info){panel.hidden=true;return;}panel.hidden=false;
  const count=sim.crew.filter(p=>!p.ashore).length;
  const extra=state.stage==='escape'?Math.max(0,state.countdown).toFixed(1)+' 秒':state.stage==='recruit'?count+' / 6 人':state.stage==='pull'?(c.moving?'前往主桅':Math.round(orders.state.sailProgress*100)+'%'):state.stage==='helm'?Math.min(8,Math.floor(state.turn))+' / 8°':'';
  const key=state.stage+extra+state.battleOpen;if(!force&&last===key)return;last=key;
  panel.innerHTML='<div><small>'+info[0]+'</small><strong>'+extra+'</strong></div><p>'+info[1]+'</p>'+(info[2]?'<button id="fte-action">'+info[2]+'</button>':'')+(state.stage==='battle'&&state.battleOpen?'<div class="fte-tactics"><button disabled title="双人小船没有可用炮组">交战 · 火力不足</button><button disabled title="两人无法进行接舷战">接舷 · 人手不足</button><button id="fte-evade">逃离</button></div>':'');
  if($('fte-action'))$('fte-action').onclick=action;if($('fte-evade'))$('fte-evade').onclick=()=>orders.issue('evade');
  document.body.dataset.fte=atSea()?'sea':active()?'port':'done';
  let note=$('fte-port-note');if(!note){note=document.createElement('p');note.id='fte-port-note';$('port-panel')?.prepend(note);}if(note)note.textContent=info[0]+' · '+info[1]+(extra?' '+extra:'');
 }
 const issue=orders.issue;orders.issue=function(key){
  if(!active())return issue(key);
  if(atSea()){
   if(state.stage==='sail'&&key==='sail100'){s.fteCaptainSail=true;helm.release(true);if(!issue(key))return false;stage('pull');return true;}
   if(state.stage==='battle'&&key==='evade'){talk.speak(6,'evade');state.countdown=10;stage('escape');return true;}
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
  else if(state.stage==='cruise'&&state.elapsed>=8){enemy={id:'fte-pirate',name:'追击的黑帆',status:'patrol',heading:s.heading,north:s.north-550,east:s.east+280};voyage.state.ships.push(enemy);motion.setSea(5);s.environment={roughness:1,rain:.8,cross:.5,wind:24,source:225};stage('sail');talk.speak(7,'sighted','黑帆追来了！船长，顺浪升满帆！');}
  else if(state.stage==='pull'&&!orders.state.sail&&!orders.state.pending&&s.sail>=.999){s.fteCaptainSail=false;rescue.override(6);stage('battle');}
  else if(state.stage==='escape'){state.countdown=Math.max(0,10-state.elapsed);if(state.elapsed>=10-1e-7){state.countdown=0;cinematic('escapeCG');}}
  if(enemy&&enemy.status==='patrol'){const a=s.heading*Math.PI/180,d=state.stage==='escape'?550+state.elapsed*45:550;enemy.north=s.north-Math.cos(a)*d;enemy.east=s.east-Math.sin(a)*d+280;enemy.heading=s.heading;}
 }
 function update(dt){
  if(!active())return;state.elapsed+=dt;
  if(atSea()){seaUpdate(dt);draw();return;}
  if(state.stage==='recruit'&&sim.crew.filter(p=>!p.ashore).length>=6){portView.panel.close();stage('supply');}
  else if(state.stage==='supply'&&state.bought&&life.state.stock.food>=24&&life.state.stock.water>=32){portView.panel.close();stage('mission');}
  else if(state.stage==='mission'&&ports.state.mission){portView.panel.close();stage('depart');}
  else if(state.stage==='depart'&&ports.state.phase==='sailing'&&journal.state.target){life.state.scale=oldScale;stage('done');journal.record('完成初次航行教学，Nemesis 正式启航。','harbor');}
  draw();
 }
 function init(){if(!enabled)return;
  s.fteActive=true;mate.name='吉布斯';orders.reset();for(const p of sim.crew){living.routine.cancel(p.id);living.jobs.delete(p.id);p.ashore=![6,7].includes(p.id);p.shipReserve=false;p.portAway=false;p.path=[];p.moving=false;p.ordered=p.ashore;rescue.override(p.id);Object.assign(rescue.state.tasks[p.id],{kind:p.ashore?'ashore':'patrol',working:false});}
  ships.state.owned=['cutter2'];model('cutter2');Object.assign(ports.state,{docked:null,phase:'sailing',gold:900,berth:null});shore.state.port=null;
  Object.assign(s,{docked:false,harborHold:false,anchored:false,north:900,east:800,heading:0,sail:.5,targetSail:.5,speed:4,sea:0});
  Object.assign(helm.state,{heading:0,course:0,engaged:false,approaching:false,owner:7});Object.assign(c,{x:118,z:0,deck:-1,y:159.25,path:[],moving:false});
  life.state.scale=0;Object.assign(life.state.stock,{food:24,water:32});voyage.state.region={id:'prologue',name:'港湾外海',sea:0,color:'#386d70'};view('ship');draw(true);
 }
 init();return {state,active,atSea,update,draw,get cinematic(){return cg.open}};
};
