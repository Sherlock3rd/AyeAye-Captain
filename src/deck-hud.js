/* Rearrange existing controls so their original behavior and keyboard actions stay connected. */
window.DeckHud=function({ports,life,living,sim,motion,helm,rescue,duel,channel,flood,voyage,journal,orders,fold,select,flash,clearInput}){
 const $=id=>document.getElementById(id),data=DeckHudData,r=living.routine;
 document.body.classList.add('captain-hud');
 const make=(tag,id,html,parent=document.body)=>{const e=document.createElement(tag);e.id=id;e.innerHTML=html;parent.append(e);return e};
 const nav=make('div','bottom-nav','');nav.className='panel';nav.setAttribute('aria-label','舰船管理');
 nav.append($('warehouse-open'),$('routine-open'));$('routine-open').textContent='船员';
 const mapOpen=make('button','map-open','地图',nav);
 const icon=(paths)=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+paths+'</svg>';
 const iconButton=(button,name,art)=>{button.innerHTML=art;button.setAttribute('aria-label',name);button.title=name;button.classList.add('hud-icon')};
 iconButton($('warehouse-open'),'仓库',data.icon('cargo'));
 iconButton($('routine-open'),'船员',icon('<circle cx="9" cy="7" r="3"/><path d="M3 21v-4a6 6 0 0 1 12 0v4M17 4a3 3 0 0 1 0 6m1 3a5 5 0 0 1 3 5v3"/>'));
 iconButton(mapOpen,'地图',icon('<path d="m2 5 6-3 8 3 6-3v17l-6 3-8-3-6 3ZM8 2v17M16 5v17"/>'));
 $('life-panel').querySelector('h2').textContent='舰船仓库';
 const stockHelp=make('p','stock-help','按在船普通船员每日两餐估算，烹饪另计鲜食和淡水。余量不足一天标黄，用尽标红。治疗用酒不足每人一份、修材不足 12 单位或炮弹不足 8 发时提示。货物没有日常消耗。',$('life-panel'));
 $('life-panel').insertBefore(stockHelp,$('stock-list'));
 const layers=$('layers');
 const oldNav=document.querySelector('header nav');oldNav.id='debug-views';$('debug-menu').prepend(oldNav);
 const ship=oldNav.querySelector('[data-view="ship"]');
 const nodes=[layers.querySelector('[data-view="2"]'),layers.querySelector('[data-view="1"]'),layers.querySelector('[data-view="0"]'),ship];
 ['底舱','生活层','甲板','全船'].forEach((name,i)=>{
  const b=nodes[i],label=(i+1)+' · '+name;
  b.innerHTML=i===3?icon('<use href="#i-hull"/>'):icon([5,11,17].map((y,level)=>'<rect x="3" y="'+y+'" width="18" height="3" rx="1" class="'+(level===2-i?'deck-lit':'deck-dim')+'"/>').join(''));
  b.classList.add('lv','lv-'+i);b.setAttribute('aria-label',label);b.title=label+'（快捷键 '+(i+1)+'）';layers.append(b);
 });
 iconButton($('debug-toggle'),'调试',icon('<path d="m14 4 6 6M3 21l9-9M14 4a6 6 0 0 0-7 7L2 16l6 6 5-5a6 6 0 0 0 7-7l-4 3-5-5Z"/>'));
 $('debug-toggle').title='调试控制台（B）';
 $('debug-toggle').setAttribute('aria-controls','debug');
 $('debug-toggle').setAttribute('aria-keyshortcuts','B');
 $('helm-toggle').setAttribute('aria-label','船长命令');
 $('helm-toggle').querySelector('use').setAttribute('href','#i-helm');
 const compass=make('section','hud-compass','');compass.className='panel';compass.setAttribute('aria-label','指北针');compass.append($('heading-row'));
 for(const n of [...$('helm-toggle').childNodes])if(n.nodeType===3&&n.textContent.includes('节'))n.textContent='';
 const bearing=make('small','compass-north','N · 北',$('heading-row'));
 const viewDock=make('section','view-dock','');viewDock.setAttribute('aria-label','舰船视图');viewDock.append(layers,$('monitor'));
 const preview=make('button','preview-open','',layers);
 iconButton(preview,'展开船舱预览',icon('<use href="#i-section"/>'));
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
 status.prepend(speed);$('helm-menu').prepend($('morning-open'));document.body.append($('captain-fish'));
 const tools=document.querySelector('header .tools');$('debug-menu').prepend(tools);tools.append($('controls'),$('stairs'));
 $('helm-menu').prepend($('maneuvers'));
 const lights=make('div','lighting-commands','<div class="legend">船灯 <b id="lighting-state">自动</b></div><div class="row"><button data-lighting="on">开灯</button><button data-lighting="off">关灯</button><button data-lighting="auto">自动</button></div>',$('helm-menu'));
 lights.querySelectorAll('button').forEach(b=>b.onclick=()=>{if(r.setLighting(b.dataset.lighting))flash('船灯：'+b.textContent);draw()});
 const panel=r.panel;panel.querySelector('h2').textContent='全船船员';
 panel.insertBefore($('routine-close'),panel.firstChild);
 const overview=make('section','crew-summary','',panel);panel.insertBefore(overview,$('routine-overview'));
 const list=make('div','crew-roster','',panel);panel.insertBefore(list,$('routine-crew'));
 const detail=make('section','crew-detail','',panel);panel.insertBefore(detail,$('routine-crew'));
 $('routine-crew').hidden=true;
 const controls=make('section','crew-controls','',panel);controls.append($('team'),$('focus'));

 let crewId=null,personnelBoard=null,overviewScroll=0,lastProfile='';
 const directory=document.createElement('div'),profile=document.createElement('div');
 profile.id='crew-profile';
 const crewOverview=make('button','crew-overview','全员总览',list);
 crewOverview.onclick=()=>{
  const returning=crewId!==null;
  crewId=null;renderCrew();panel.scrollTop=returning?overviewScroll:0;
 };
 function showCrew(id){
  if(crewId===null)overviewScroll=panel.scrollTop;
  crewId=id;renderCrew();
  panel.scrollTop+=detail.getBoundingClientRect().top-panel.querySelector('.management-header').getBoundingClientRect().bottom;
 }
 for(const c of sim.crew){const b=make('button','crew-card-'+c.id,'',list);b.dataset.crew=String(c.id);b.onclick=()=>showCrew(c.id)}
 function renderCrew(){
  const values=sim.crew.map(c=>data.morale(r.state.needs[c.id],rescue.state.tasks[c.id]));
  overview.classList.add('person-metrics');overview.innerHTML=DeckPersonnel.metrics(sim,ports,rescue);
  for(const c of sim.crew){const b=$('crew-card-'+c.id);const face=DeckCharacterArt.html(c.id,'person-face',c.name)+'<span><b>'+c.name+'</b><small>'+DeckRoster.title(c)+(c.ashore?' · 离船候补':c.portAway?' · 上岸活动':' · 在船服役')+'</small></span>';if(b.innerHTML!==face)b.innerHTML=face;b.setAttribute('aria-pressed',c.id===crewId);b.title=c.ashore?'已离船，可在港口重新招募':'在船'}
  crewOverview.setAttribute('aria-pressed',crewId===null);
  // Keep the original directory and its query, filters and tab when viewing a
  // profile. Only one occupies the dialog, so there is one scrolling surface.
  const page=crewId===null?directory:profile;
  if(detail.firstElementChild!==page)detail.replaceChildren(page);
  if(crewId===null){
   if(!personnelBoard)personnelBoard=DeckPersonnel.overview(directory,{sim,ports,rescue,needs:r.state.needs,select:showCrew,contracts(){panel.close();window.DeckDemo.portView.openCrew()}});
   else personnelBoard.render();
   return;
  }

  const c=sim.crew[crewId],n=r.state.needs[crewId],t=rescue.state.tasks[crewId];
  const meter=(name,value)=>'<div class="crew-meter"><span>'+name+'</span><b>'+Math.round(value)+' / 100</b><meter max="100" value="'+value+'"></meter></div>';
  const j=r.jobs.get(crewId),job=c.ashore?'离船候补':c.portAway?'上岸活动':j?.kind==='rest'&&j.pose==='sleep'?j.name:t?.action||'舵楼值守';
  const html='<div class="dossier-kicker">PERSONNEL / 船员 '+String(crewId+1).padStart(2,'0')+'</div><div class="dossier-person">'+DeckCharacterArt.html(c.id,'person-face',c.name)+'<div><h3>'+c.name+'</h3><p>'+DeckRoster.title(c)+' · '+(c.trait||'沉稳')+'</p><b>'+(t?.injured?'负伤待救':n.sick?'生病待诊':'健康')+'</b></div></div><div class="dossier-stats">'+meter('生活士气',values[c.id])+meter('饥饿',n.hunger)+meter('疲劳',n.fatigue)+meter('战斗',DeckRoster.stats(c)[1])+'</div>'+DeckPersonnel.radar(c)+'<h4>正在做什么</h4><p>'+job+'</p><progress aria-label="当前行动进度" max="1" value="'+Math.max(0,Math.min(1,t?.progress||0))+'"></progress><p class="muted">'+(c.moving?'正在前往工作位置':t?.working?'正在执行':'等待 / 值守')+'</p><h4>个人档案</h4><p>'+(c.persona||({6:'负责航线和全船指挥。空闲时巡视，疲劳或夜晚回专用船长室休息。',7:'在舵楼值守，船长接手后让出舵轮。'}[crewId])||'职责：'+DeckRoster.title(c)+'。性格：'+(c.trait||'沉着')+'。')+'</p><div class="dossier-location">位置：'+(c.ashore?'已离船':c.portAway?'港口岸上':(DeckRoutes.DECKS[c.deck]?.name||'甲板')+' · '+Math.round(c.x)+' / '+Math.round(c.z))+'</div><button id="crew-locate">定位此船员 →</button>';

  if(lastProfile!==html){profile.innerHTML=html;lastProfile=html;}
  $('crew-locate').disabled=!!c.ashore||!!c.portAway;$('crew-locate').onclick=()=>{select(crewId,true);panel.close()};
 }
 const map=make('dialog','chart-panel','<div class="chart-heading"><h2>当前位置 · 海图</h2><button id="chart-close">返回航行</button></div><p id="chart-position"></p><canvas id="chart" width="700" height="500" aria-label="北朝上的海图，显示本船、礁石、敌船、任务点与航行目标"></canvas><p>两侧无风带限制通行。</p>');
 mapOpen.onclick=()=>{clearInput();renderMap();map.showModal()};$('chart-close').onclick=()=>map.close();
 for(const id of ['warehouse-open','routine-open'])$(id).addEventListener('click',()=>{clearInput();if(id==='routine-open')renderCrew();draw()});
 function renderMap(){atlas.draw()}
 function workspace(dialog,title,subtitle){dialog.classList.add('management');const header=make('div',dialog.id+'-header','<div><small>NEMESIS / 航行管理</small><h2>'+title+'</h2><p>'+subtitle+'</p></div><button aria-label="关闭'+title+'">关闭 ×</button>',dialog);header.className='management-header';header.querySelector('button').onclick=()=>dialog.close();dialog.prepend(header);return header;}
 workspace(panel,'船员议事厅','职位部署 / 全员名册 / 人物档案');
 panel.querySelector(':scope > h2').hidden=true;$('routine-close').hidden=true;
 const crewLayout=make('div','crew-layout','',panel);crewLayout.append(list,detail);panel.insertBefore(crewLayout,$('routine-overview'));
 $('routine-overview').hidden=true;controls.hidden=true;

 workspace(living.panel,'舰船仓库','物资目录 / 储备评估 / 收支记录');
 living.panel.querySelector(':scope > h2').hidden=true;$('warehouse-close').hidden=true;
 const cargoLayout=make('div','cargo-layout','',living.panel),cargoMain=make('div','cargo-main','',cargoLayout),cargoDetail=make('aside','cargo-detail','',cargoLayout);
 cargoMain.append($('stock-list'));cargoDetail.append(stockHelp,$('cleanliness'),$('cook-food'));cargoDetail.append(make('div','cargo-selected',''));
 const cargoHistory=living.panel.querySelector('details');if(cargoHistory)cargoDetail.append(cargoHistory);
 workspace(map,'东行航海图','晨潮港 → 双灯海峡 → 铁湾港');map.querySelector('.chart-heading').hidden=true;
 const mapLayout=make('div','map-layout','',map),mapMain=make('div','map-main','',mapLayout),mapSide=make('aside','map-side','',mapLayout);mapMain.append($('chart'));
 mapSide.append($('chart-position'));const weatherControl=make('button','weather-auto','海域天气：自动',mapSide);weatherControl.onclick=()=>{voyage.state.autoWeather=!voyage.state.autoWeather;draw()};
 const mapLegend=make('div','map-regions',voyage.regions.map(r=>'<p><i style="background:'+r.color+'"></i><b>'+r.name+'</b><small>'+DeckMotion.profiles[r.sea]+'</small></p>').join(''),mapSide);
 const encounterList=make('div','map-encounters','',mapSide);
 const atlas=DeckAtlas({map,journal,ports,motion,helm,voyage,duel});
 const behaviorOpen=make('button','behavior-open','行为树调试',$('debug-menu'));
 const resetButton=make('button','reset-account','重置账号',$('debug-menu'));
 $('sim-rate').after(behaviorOpen,resetButton);
 resetButton.setAttribute('aria-haspopup','dialog');
 resetButton.setAttribute('aria-controls','reset-account-panel');
 const resetPanel=make('dialog','reset-account-panel',
  '<small>本地存档</small><h2 id="reset-account-title">重置账号并重回首航？</h2>'+
  '<p id="reset-account-text">将结束本局，删除此浏览器中的出航存档和渔获图鉴。船只、船员、金币和委托进度都会重置。此操作无法撤销。</p>'+
  '<p id="reset-account-error" role="alert" hidden></p><div><button id="reset-account-cancel" autofocus>取消</button>'+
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
  if(location.search===entry.search)location.reload();else location.replace(entry.href);
 };
 make('p','debug-note','战斗和损管调试在自由航行时开放。',$('debug-menu'));
 // A battle reset or broken mast can strand the tutorial boat. Keep the
 // safe tools live and ignore scripted clicks on unavailable controls too.
 $('debug').addEventListener('click',event=>{
  if(!(motion.state.fteActive||ports.state.docked))return;
  if(event.target.closest('#debug-title,#pause,#help,#speech-options,#sim-rate,#behavior-open,#reset-account'))return;
  event.preventDefault();event.stopImmediatePropagation();
 },true);
 const behaviorPanel=make('dialog','behavior-panel','');workspace(behaviorPanel,'行为树调试','当前执行节点 / 触发原因 / 工作进度');
 behaviorOpen.setAttribute('aria-controls','behavior-panel');behaviorOpen.setAttribute('aria-haspopup','dialog');
 const behaviorBody=make('div','behavior-body','<p>显示实际任务状态。窗口打开时航行暂停，关闭后继续运行。</p><h3>本船船员</h3>',behaviorPanel);
 behaviorBody.append($('routine-crew'));$('routine-crew').hidden=false;
 make('h3','enemy-behavior-title','敌船船员',behaviorBody);behaviorBody.append($('enemy-jobs'));
 behaviorOpen.onclick=()=>{clearInput();renderBehavior();behaviorPanel.showModal()};
 function renderBehavior(){
  const root=$('routine-crew');root.replaceChildren();
  for(const c of sim.crew){const t=rescue.state.tasks[c.id]||{},row=make('section','behavior-crew-'+c.id,'',root);row.className='behavior-row';
   const title=make('h4','behavior-name-'+c.id,'',row);title.textContent=c.name+' · '+DeckRoster.title(c);
   const node=make('p','behavior-node-'+c.id,'',row);node.textContent='执行节点：'+(t.kind||'bridge')+' → '+(t.action||'值守');
   const reason=make('p','behavior-reason-'+c.id,'',row);reason.textContent='原因：'+(t.reason||'保持岗位');
   const state=make('p','behavior-state-'+c.id,'',row);state.textContent=(c.moving?'移动中':t.working?'执行中':'等待 / 值守')+' · 进度 '+Math.round(Math.max(0,Math.min(1,t.progress||0))*100)+'%';
  }
  $('enemy-jobs').replaceChildren();
  for(const d of duel.all)if(d.state.active&&d.state.foe){const title=document.createElement('h4');title.textContent=d.state.foe.name||'敌船';$('enemy-jobs').append(title);for(const c of d.state.foe.crew){const p=document.createElement('p');p.textContent='敌员'+(c.id+1)+'：'+(c.action||'值守');$('enemy-jobs').append(p)}}
  if(!$('enemy-jobs').childElementCount)$('enemy-jobs').textContent='当前没有可查看的敌船';
 }
 let selectedStock='food';
 $('stock-list').onclick=e=>{const row=e.target.closest('[data-stock]');if(row){selectedStock=row.dataset.stock;renderStock()}};
 const diners=()=>sim.crew.filter(c=>!c.ashore&&c.id!==6&&c.id!==7).length;
 function renderStock(){const v=data.supplies(selectedStock,life.state.stock,diners());$('cargo-selected').innerHTML='<h3>'+DeckLife.names[selectedStock]+'</h3><strong>'+v.count+' / '+DeckLife.capacities[selectedStock]+'</strong><p>'+v.remaining+'</p><small>当前库存与最近收支实时同步。</small>';}
 let last=0;
 function draw(){
  $('view-label').textContent=({ship:'全船',0:'甲板',1:'生活层',2:'底舱',cut:'剖面'})[document.querySelector('#layers .active')?.dataset.view]||'全船';
  $('hud-speed').textContent=motion.state.speed.toFixed(1)+' 节';
  const sea=motion.state.sea,night=life.daylight<.2;
  $('hud-weather').textContent=(sea>=2?'☂':night?'☾':'☀')+' '+DeckMotion.profiles[sea]+' · '+voyage.state.region.name;$('hud-weather').title='天气与海况';
  const open=!$('monitor').classList.contains('folded');preview.setAttribute('aria-expanded',open);preview.setAttribute('aria-label',open?'收起船舱预览':'展开船舱预览');preview.title=(open?'收起':'展开')+'船舱预览（M）';
  $('maneuvers').hidden=!duel.state.active||!!duel.state.result;
  $('lighting-state').textContent=({on:'开灯',off:'关灯',auto:'自动'})[r.state.lighting];
  lights.querySelectorAll('button').forEach(b=>{b.hidden=!!duel.state.result||flood.sinking||b.dataset.lighting===r.state.lighting});
  if(performance.now()-last<200)return;last=performance.now();
  if(living.panel.open)$('stock-list').innerHTML='<thead><tr><th>物资</th><th>储量</th><th>预计可用</th></tr></thead><tbody>'+Object.entries(DeckLife.names).map(([key,label])=>{const v=data.supplies(key,life.state.stock,diners());return '<tr data-stock="'+key+'" data-level="'+v.level+'"><td>'+data.icon(key)+label+'</td><td>'+v.count+' / '+DeckLife.capacities[key]+'</td><td>'+v.remaining+(v.level==='low'?' · 不足':'')+'</td></tr>'}).join('')+'</tbody>';
  if(living.panel.open)renderStock();
  if(panel.open)renderCrew();if(behaviorPanel.open)renderBehavior();if(map.open){renderMap();weatherControl.textContent='海域天气：'+(voyage.state.autoWeather?'自动':'手动');encounterList.innerHTML='<h3>海上船只</h3>'+voyage.state.ships.map(s=>'<p><b>'+s.name+'</b><small>'+(s.status==='patrol'?s.intent+' · '+DeckMotion.formatMiles(DeckWorld.dist(s,motion.state)):({engaged:'交战中',resolved:'已结束'})[s.status])+'</small></p>').join('');}
 }
 return {draw,map};
};
