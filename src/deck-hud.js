/* Rearrange existing controls so their original behavior and keyboard actions stay connected. */
window.DeckHud=function({ports,life,living,sim,motion,helm,rescue,duel,channel,flood,voyage,journal,orders,fold,select,flash,clearInput}){
 const $=id=>document.getElementById(id),data=DeckHudData,r=living.routine;
 document.body.classList.add('captain-hud');
 const make=(tag,id,html,parent=document.body)=>{const e=document.createElement(tag);e.id=id;e.innerHTML=html;parent.append(e);return e};
 const nav=make('div','bottom-nav','');nav.className='panel';nav.setAttribute('aria-label','舰船管理');
 nav.append($('warehouse-open'),$('routine-open'));$('routine-open').textContent='船员';
 const mapOpen=make('button','map-open','地图',nav);
 const pixel=DeckCargoArt.icon;
 const iconButton=(button,name,art)=>{button.innerHTML=art;button.setAttribute('aria-label',name);button.title=name;button.classList.add('hud-icon')};
 iconButton($('warehouse-open'),'仓库',DeckCargoArt.icon('main'));
 iconButton($('routine-open'),'船员',pixel('hudCrew'));
 iconButton(mapOpen,'地图',pixel('hudMap'));

 const layers=$('layers');
 const oldNav=document.querySelector('header nav');oldNav.id='debug-views';$('debug-menu').prepend(oldNav);
 const ship=oldNav.querySelector('[data-view="ship"]');
 const nodes=[layers.querySelector('[data-view="2"]'),layers.querySelector('[data-view="1"]'),layers.querySelector('[data-view="0"]'),ship];
 ['底舱','生活层','甲板','全船'].forEach((name,i)=>{
  const b=nodes[i],label=(i+1)+' · '+name;
  b.innerHTML=pixel(['hudLow','hudMiddle','hudTop','hudShip'][i]);
  b.classList.add('lv','lv-'+i);b.setAttribute('aria-label',label);b.title=label+'（快捷键 '+(i+1)+'）';layers.append(b);
 });
 iconButton($('debug-toggle'),'调试',pixel('hudTools'));
 $('debug-toggle').title='调试控制台（B）';
 $('debug-toggle').setAttribute('aria-controls','debug');
 $('debug-toggle').setAttribute('aria-keyshortcuts','B');
 // The console and the enemy readout share a single visibility boundary.
 $('debug-title').after($('battle'));
 $('helm-toggle').setAttribute('aria-label','船长命令');
 $('helm-toggle').querySelector('svg').outerHTML=pixel('hudHelm');
 const compass=make('section','hud-compass','');compass.className='panel';compass.setAttribute('aria-label','指北针');compass.append($('heading-row'));
 for(const n of [...$('helm-toggle').childNodes])if(n.nodeType===3&&n.textContent.includes('节'))n.textContent='';
 const bearing=make('small','compass-north','N · 北',$('heading-row'));
 const viewDock=make('section','view-dock','');viewDock.setAttribute('aria-label','舰船视图');viewDock.append(layers,$('monitor'));
 const preview=make('button','preview-open','',layers);
 iconButton(preview,'展开船舱预览',pixel('hudPreview'));
 preview.setAttribute('aria-controls','monitor');preview.setAttribute('aria-expanded','false');
 preview.onclick=()=>fold('monitor',!$('monitor').classList.contains('folded'));
 $('monitor-toggle').setAttribute('aria-label','收起船舱预览');
 const hint=make('p','preview-hint','点舱室切层 · 点船员定位',$('monitor'));
 fold('monitor',true);
 const status=$('life-toolbar');status.classList.add('panel');
 const navigation=make('section','navigation-bar','');navigation.setAttribute('aria-label','航行状态');navigation.append(compass,status);
 const brand=make('div','bridge-brand','<b>NEMESIS</b><small>航行指挥台</small>',navigation);navigation.prepend(brand);
 const viewLabel=make('span','view-label','全船',layers);layers.prepend(viewLabel);
 const speed=make('strong','hud-speed','',status),weather=make('span','hud-weather','',status);
 const resources=make('section','gold-resource','');
 resources.setAttribute('aria-label','舰船资源');
 const counters=Object.entries({gold:'金币',food:'熟食',water:'淡水',ammo:'弹药',timber:'维修材料',morale:'士气'}).map(([key,name])=>{
  const item=document.createElement('span');
  item.dataset.resource=key;
  item.innerHTML=pixel(key==='morale'?'hudMorale':key)+'<small>'+name+'</small><b></b>';
  resources.append(item);
  return {key,name,item,value:item.lastElementChild};
 });
 function drawResources(){
  const morale=data.crewMorale(sim.crew,r.state.needs,rescue.state.tasks),range=ports.endurance();
  for(const {key,name,item,value} of counters){
   const count=String(key==='gold'?ports.state.gold:key==='morale'?morale:life.state.stock[key]);
   const supply=key==='food'||key==='water';
   const hint=key==='morale'?'全员平均士气 '+count+' / 100':name+' '+count+(supply?' · '+range.label+'。'+range.detail:'');
   if(item.title===hint)continue;
   value.textContent=count;
   item.title=hint;
   if(supply)item.classList.toggle('low',range.free[key]<range.normal[key]);
   item.setAttribute('aria-label',item.title);
   item.classList.toggle('empty',key==='morale'?morale<45:count==='0');
  }
 }
 status.prepend(speed);$('helm-menu').prepend($('morning-open'));document.body.append($('captain-fish'));
 const tools=document.querySelector('header .tools');$('debug-menu').prepend(tools);tools.append($('controls'),$('stairs'));
 // Both the chase and armed encounters use the same bottom action bar.
 $('tactical-guns').append($('prepare-battle'),$('battery'));
 const lights=make('div','lighting-commands','<div class="legend">船灯 <b id="lighting-state">自动</b></div><div class="row"><button data-lighting="on">开灯</button><button data-lighting="off">关灯</button><button data-lighting="auto">自动</button></div>',$('helm-menu'));
 lights.querySelectorAll('button').forEach(b=>b.onclick=()=>{if(r.setLighting(b.dataset.lighting))flash('船灯：'+b.textContent);draw()});
 const panel=r.panel;panel.querySelector('h2').textContent='全船船员';
 panel.insertBefore($('routine-close'),panel.firstChild);
 const overview=make('section','crew-summary','',panel);panel.insertBefore(overview,$('routine-overview'));
 const crewLayout=make('div','crew-layout','',panel);panel.insertBefore(crewLayout,$('routine-overview'));
 const back=make('button','crew-back','← 返回船员列表',crewLayout);
 const detail=make('section','crew-detail','',crewLayout);
 $('routine-crew').hidden=true;
 const controls=make('section','crew-controls','',panel);controls.append($('team'),$('focus'));

 let crewId=null,personnelBoard=null,overviewScroll=0,lastMetrics='';
 const directory=document.createElement('div'),profile=document.createElement('div');
 profile.id='crew-profile';
 back.onclick=()=>{
  const id=crewId;
  crewId=null;renderCrew();panel.scrollTop=overviewScroll;
  ($('crew-card-'+id)||$('crew-search')).focus({preventScroll:true});
 };
 function showCrew(id){
  overviewScroll=panel.scrollTop;
  crewId=id;renderCrew();panel.scrollTop=0;
  back.focus({preventScroll:true});
 }
 function buildProfile(c){
  const bars=['生活士气','饥饿','疲劳','战斗'].map(name=>`<div class="crew-meter">
   <span>${name}</span> <b></b><meter aria-label="${name}" max="100"></meter></div>`).join('');
  profile.innerHTML=`<div class="dossier-person">
    <div class="crew-plate">${DeckCharacterArt.html(c.id,'person-face',c.name)}</div>
    <div class="crew-identity">
     <p class="crew-rank"></p><h3></h3><b class="crew-health"></b>
     <p class="crew-terms"></p><p class="dossier-location"></p>
     <button id="crew-locate">${pixel('hudCompass','crew-icon')}定位此船员</button>
    </div>
   </div>
   <div class="dossier-stats">${bars}</div>
   <div class="dossier-bio"><h4>正在做什么</h4><p class="crew-job"></p>
    <progress aria-label="当前行动进度" max="1"></progress><p class="muted"></p>
    <h4>个人档案</h4><p class="crew-story"></p>
   </div>
   <div class="crew-abilities"><h4>六维能力</h4>${DeckPersonnel.radar(c)}</div>`;
  profile.querySelector('h3').textContent=c.name;
  profile.querySelector('.crew-rank').textContent=c.name==='船长'?'水手':DeckRoster.title(c);
  profile.querySelector('.crew-story').textContent=c.persona||({6:'负责航线和全船指挥。空闲时巡视，疲劳或夜晚回专用船长室休息。',7:'在舵楼值守，船长接手后让出舵轮。'}[c.id])||'职责：'+DeckRoster.title(c)+'。性格：'+(c.trait||'沉着')+'。';
  profile.querySelector('#crew-locate').onclick=()=>{select(c.id,true);panel.close()};
 }
 function refreshProfile(c){
  // Never replace the active button while a moving crew member changes deck or assignment.
  const n=r.state.needs[c.id],t=rescue.state.tasks[c.id],j=r.jobs.get(c.id);
  const write=(el,value)=>{if(el.textContent!==value)el.textContent=value};
  const away=c.ashore||c.portAway,owed=ports.state.wages.owed[c.id]||0;
  const health=profile.querySelector('.crew-health');
  write(health,t?.injured?'负伤待救':n.sick?'生病待诊':'健康');
  health.classList.toggle('needs-care',!!(t?.injured||n.sick));
  write(profile.querySelector('.crew-terms'),(c.trait||'沉稳')+' · '+ports.wage(c)+' 金币 / 日'+(owed?' · 欠薪 '+owed+' 金币':''));
  write(profile.querySelector('.dossier-location'),'位置：'+(c.shipReserve?'留港待命':c.ashore?'已离船':c.portAway?'港口岸上':(DeckRoutes.DECKS[c.deck]?.name||'甲板')+' · '+Math.round(c.x)+' / '+Math.round(c.z)));
  $('crew-locate').disabled=!!away;
  const values=[data.morale(n,t),n.hunger,n.fatigue,DeckRoster.stats(c)[1]];
  profile.querySelectorAll('.crew-meter').forEach((row,i)=>{
   const bar=row.querySelector('meter'),v=values[i];
   write(row.querySelector('b'),Math.round(v)+' / 100');
   if(bar.value!==v)bar.value=v;
  });
  write(profile.querySelector('.crew-job'),away?DeckPersonnel.status(c,rescue):j?.kind==='rest'&&j.pose==='sleep'?j.name:t?.action||'舵楼值守');
  const progress=profile.querySelector('progress'),value=Math.max(0,Math.min(1,t?.progress||0));
  if(!progress.hasAttribute('value')||progress.value!==value)progress.value=value;
  write(profile.querySelector('.muted'),away?'返回船上后可定位':c.moving?'正在前往工作位置':t?.working?'正在执行':'等待 / 值守');
 }
 function renderCrew(){
  back.hidden=crewId===null;
  const ship=DeckShips.byId(motion.state.shipId)?.name||'nemesis';
  if(crewVessel.textContent!==ship)crewVessel.textContent=ship;
  const metrics=DeckPersonnel.metrics(sim,ports,rescue);
  if(lastMetrics!==metrics){
   overview.innerHTML=metrics;lastMetrics=metrics;
   overview.lastElementChild.classList.toggle('needs-care',ports.debt()>0);
  }
  // Detach the directory while a profile is open to preserve filters and keep just one scroll surface.
  const page=crewId===null?directory:profile;
  if(detail.firstElementChild!==page){
   detail.replaceChildren(page);
   if(page===profile)buildProfile(sim.crew[crewId]);
  }
  if(crewId===null){
   if(!personnelBoard)personnelBoard=DeckPersonnel.overview(directory,{sim,ports,rescue,needs:r.state.needs,select:showCrew,contracts(){panel.close();window.DeckDemo.portView.openCrew()}});
   else personnelBoard.render();
  }else refreshProfile(sim.crew[crewId]);
 }
 const map=make('dialog','chart-panel',`
  <header id="chart-panel-header">
   <h2>${pixel('hudRose','chart-seal')}群岛海图</h2>
   <div><small>当前目标</small><strong id="chart-target"></strong></div>
   <div id="chart-outlook"><small>预估天气</small><strong id="chart-weather"></strong></div>
   <button id="chart-overview" type="button" aria-pressed="false" aria-controls="map-layout"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/></svg><span>总览</span></button>
   <button id="chart-close" aria-label="关闭海图">×</button>
  </header>
  <div id="map-layout"><div id="map-main">
   <canvas id="chart" aria-label="从晨潮港向东出发。选择相连的岛屿或航道两侧的渔场、探险点和采集点。"></canvas>
   <div id="passage-choices" role="group" aria-label="可选航点"></div>
  </div></div>
  <footer id="chart-tools">
   <strong id="chart-leg"></strong>
   <span id="chart-hint">拖动海图 · 滚轮或双指缩放</span>
   <div id="chart-zoom" role="group" aria-label="海图缩放">
    <button id="chart-out" type="button" aria-label="缩小海图">−</button>
    <output id="chart-scale" aria-live="off"></output>
    <button id="chart-in" type="button" aria-label="放大海图">+</button>
   </div>
   <button id="chart-locate" type="button" title="回到当前航段"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.5"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/></svg>定位</button>
  </footer>`);
 map.setAttribute('aria-label','群岛海图');
 mapOpen.onclick=()=>{clearInput();map.showModal();atlas.open()};$('chart-close').onclick=()=>map.close();
 for(const id of ['warehouse-open','routine-open'])$(id).addEventListener('click',()=>{clearInput();if(id==='routine-open'){crewId=null;renderCrew();panel.scrollTop=0;}draw()});
 function renderMap(){atlas.draw()}
 function workspace(dialog,title,subtitle){dialog.classList.add('management');const header=make('div',dialog.id+'-header','<div><small>NEMESIS / 航行管理</small><h2>'+title+'</h2><p>'+subtitle+'</p></div><button aria-label="关闭'+title+'">关闭 ×</button>',dialog);header.className='management-header';header.querySelector('button').onclick=()=>dialog.close();dialog.prepend(header);return header;}
 const crewHeader=workspace(panel,'船员议事厅','');
 const crewVessel=crewHeader.querySelector('small');
 crewHeader.insertAdjacentHTML('afterbegin',pixel('hudCrew','crew-icon'));
 overview.classList.add('person-metrics');
 crewHeader.querySelector('button').before(overview);
 panel.setAttribute('aria-label','船员议事厅');
 panel.querySelector(':scope > h2').hidden=true;$('routine-close').hidden=true;
 $('routine-overview').hidden=true;controls.hidden=true;

 const cargoView=DeckCargoView({life,living,sim,ports,motion,resources,clearInput});
 const atlas=DeckAtlas({map,journal,ports,motion});
 const behaviorOpen=make('button','behavior-open','行为树调试',$('debug-menu'));
 const resetButton=make('button','reset-account','重置账号',$('debug-menu'));
 $('sim-rate').after(behaviorOpen,resetButton);
 resetButton.setAttribute('aria-haspopup','dialog');
 resetButton.setAttribute('aria-controls','reset-account-panel');
 const resetPanel=make('dialog','reset-account-panel',
  '<small>本地存档</small><h2 id="reset-account-title">重置账号并重回首航？</h2>'+
  '<p id="reset-account-text">将结束本局，删除此浏览器中的手动存档、历史与当前出航存档和渔获图鉴。船只、船员、金币和委托进度都会重置。此操作无法撤销。</p>'+
  '<p id="reset-account-error" role="alert" hidden></p><div><button id="reset-account-cancel"'+(top===window?' autofocus':'')+'>取消</button>'+
  '<button id="reset-account-confirm">确认重置</button></div>');
 resetPanel.setAttribute('aria-labelledby','reset-account-title');
 resetPanel.setAttribute('aria-describedby','reset-account-text');
 const resetError=$('reset-account-error');
 resetButton.onclick=()=>{clearInput();resetError.hidden=true;resetPanel.showModal()};
 $('reset-account-cancel').onclick=()=>resetPanel.close();
 $('reset-account-confirm').onclick=()=>{
  let error;
  try{error=DeckCheckpoint.resetAccount(localStorage)}
  catch{error='无法访问本地存档，请检查浏览器权限。'}
  if(error){resetError.textContent=error;resetError.hidden=false;return;}
  const entry=new URL(location.href);
  entry.searchParams.delete('sandbox');entry.searchParams.delete('kraken');entry.hash='';
  entry.searchParams.set('play','voyage');
  if(location.search===entry.search)location.reload();else location.replace(entry.href);
 };
 make('p','debug-note','战斗和损管调试在自由航行时开放。',$('debug-menu'));
 // A battle reset or broken mast can strand the tutorial boat. Keep the
 // safe tools live and ignore scripted clicks on unavailable controls too.
 $('debug').addEventListener('click',event=>{
  if(!(motion.state.fteActive||ports.state.docked))return;
  if(event.target.closest('#debug-title,#pause,#help,#speech-options,#sim-rate,#behavior-open,#reset-account,#scene-debug-open,#pvp-open,#fte-skip-island'))return;
  event.preventDefault();event.stopImmediatePropagation();
 },true);
 const behaviorPanel=make('dialog','behavior-panel','');workspace(behaviorPanel,'行为树调试','当前执行节点 / 触发原因 / 工作进度');
 behaviorOpen.setAttribute('aria-controls','behavior-panel');behaviorOpen.setAttribute('aria-haspopup','dialog');
 const behaviorBody=make('div','behavior-body','<p>显示实际任务状态。窗口打开时航行暂停，关闭后继续运行。</p>',behaviorPanel);
 make('h3','enemy-behavior-title','敌舰与船员',behaviorBody);behaviorBody.append($('enemy-jobs'));
 make('h3','own-behavior-title','本船船员',behaviorBody);
 behaviorBody.append($('routine-crew'));$('routine-crew').hidden=false;
 behaviorOpen.onclick=()=>{clearInput();renderBehavior();behaviorPanel.showModal()};
 function renderBehavior(){
  const root=$('routine-crew');root.replaceChildren();
  for(const c of sim.crew){const t=rescue.state.tasks[c.id]||{},row=make('section','behavior-crew-'+c.id,'',root);row.className='behavior-row';
   const title=make('h4','behavior-name-'+c.id,'',row);title.textContent=c.name+' · '+DeckRoster.title(c);
   const node=make('p','behavior-node-'+c.id,'',row);node.textContent='执行节点：'+(t.kind||'bridge')+' → '+(t.action||'值守');
   const reason=make('p','behavior-reason-'+c.id,'',row);reason.textContent='原因：'+(t.reason||'保持岗位');
   const state=make('p','behavior-state-'+c.id,'',row);state.textContent=(c.moving?'移动中':t.working?'执行中':'等待 / 值守')+' · 进度 '+Math.round(Math.max(0,Math.min(1,t.progress||0))*100)+'%';
  }
  const enemies=$('enemy-jobs');enemies.replaceChildren();
  if($('debug').hidden)return;
  for(const [i,d] of duel.all.entries()){
   const {active,foe:f,phase,result}=d.state;
   if(!active||!f)continue;
   const row=make('section','enemy-decision-'+i,'',enemies);row.className='enemy-decision';
   const title=make('h4','enemy-name-'+i,'',row);
   title.textContent=(f.name||'敌船')+' '+(f.ordinal||i+1)+' · '+(f.station?.role||'单舰')+' · '+f.speed.toFixed(1)+' 节';
   const paused=result?'战斗结束':f.flood.sinking?'船体下沉':f.abandoned?'无人操舵':
    phase==='rising'?'正在出水':null;
   const helm=make('p','enemy-helm-'+i,'',row),guns=make('p','enemy-fire-'+i,'',row);
   helm.textContent='操舵 → '+(paused||f.maneuver?.node||f.intent)+' · '+(paused?'暂停机动':f.maneuver?.reason||'等待接敌');
   const side=f.gunSide===-1?'左舷':f.gunSide===1?'右舷':'';
   guns.textContent=paused?'炮组 → 停火 · '+paused:side+'炮组 → '+(f.fireNode||'备战')+' · '+(f.fireReason||'前往炮位');
   const team=make('p','enemy-crew-'+i,'',row);team.className='enemy-posts';
   for(const c of f.crew){
    const post=document.createElement('span');
    post.textContent='敌员'+(c.id+1)+'：'+(c.action||'值守');
    team.append(post);
   }
  }
  if(!enemies.childElementCount)enemies.textContent='当前没有可查看的敌船';
 }

 let last=0;
 function draw(){
  drawResources();cargoView.draw();
  $('view-label').textContent=({ship:'全船',0:'甲板',1:'生活层',2:'底舱',cut:'剖面'})[document.querySelector('#layers .active')?.dataset.view]||'全船';
  $('hud-speed').textContent=motion.state.speed.toFixed(1)+' 节';
  const sea=motion.state.sea,night=life.daylight<.2;
  const weather=$('hud-weather'),symbol=sea===2||sea===4?'rain':sea>=2?'weather':night?'moon':'sun';
  if(weather.dataset.sky!==symbol)weather.dataset.sky=symbol;
  weather.textContent=DeckMotion.profiles[sea]+' · '+voyage.state.region.name;weather.title='天气与海况';
  const open=!$('monitor').classList.contains('folded');preview.setAttribute('aria-expanded',open);preview.setAttribute('aria-label',open?'收起船舱预览':'展开船舱预览');preview.title=(open?'收起':'展开')+'船舱预览（M）';
  $('prepare-battle').hidden=!duel.state.active||!!duel.state.result||orders.planned().battle;
  $('tactical-toggle').disabled=motion.state.fteStage==='battle';
  $('maneuvers').hidden=!duel.state.active||!!duel.state.result||duel.locked();
  $('lighting-state').textContent=({on:'开灯',off:'关灯',auto:'自动'})[r.state.lighting];
  lights.querySelectorAll('button').forEach(b=>{b.hidden=!!duel.state.result||flood.sinking||b.dataset.lighting===r.state.lighting});
  if(performance.now()-last<200)return;last=performance.now();

  if(panel.open)renderCrew();if(behaviorPanel.open)renderBehavior();if(map.open)renderMap();
 }
 return {draw,map,showCargo:cargoView.show};
};
