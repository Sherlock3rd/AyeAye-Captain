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
 const stockHelp=make('p','stock-help','食物按14名日常船员、每小时饥饿增长8、每餐恢复65估算；淡水另计加工需求。少于1游戏日为黄色，零库存为红色。酒不足14次治疗、修材不足12单位、炮弹不足一轮8发时警示。货物无日常消耗；酒、修材、炮弹按事件消耗，不虚构耗尽时间。',$('life-panel'));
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
 $('debug-toggle').title='环境、损管和战斗调试（B）';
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

 let crewId=null,personnelBoard=null;
 const crewOverview=make('button','crew-overview','全员总览',list);crewOverview.onclick=()=>{crewId=null;renderCrew()};
 for(const c of sim.crew){const b=make('button','crew-card-'+c.id,'',list);b.dataset.crew=String(c.id);b.onclick=()=>{crewId=c.id;renderCrew();if(innerWidth<=760)detail.scrollIntoView({block:'start'});else panel.scrollTop=0}}
 const roles={...DeckRoster.ROLES,captain:'船长',helmsman:'舵手'};
 function renderCrew(){
  const values=sim.crew.map(c=>data.morale(r.state.needs[c.id],rescue.state.tasks[c.id]));
  overview.classList.add('person-metrics');overview.innerHTML=DeckPersonnel.metrics(sim,ports,rescue);
  for(const c of sim.crew){const b=$('crew-card-'+c.id);const portrait=document.querySelector('#team [data-id="'+c.id+'"] img')?.src;const face=(portrait?'<img alt="" src="'+portrait+'">':'')+'<span><b>'+c.name+'</b><small>'+(roles[c.role]||c.role)+(c.ashore?' · 离船候补':c.portAway?' · 上岸活动':' · 在船服役')+'</small></span>';if(b.innerHTML!==face)b.innerHTML=face;b.setAttribute('aria-pressed',c.id===crewId);b.title=c.ashore?'已离船，可在港口重新招募':'在船'}
  crewOverview.setAttribute('aria-pressed',crewId===null);
  if(crewId===null){if(!detail.querySelector('#crew-results'))personnelBoard=DeckPersonnel.overview(detail,{sim,ports,rescue,needs:r.state.needs,select(id){crewId=id;renderCrew()},contracts(){panel.close();window.DeckDemo.portView.openCrew()}});else personnelBoard.render();return;}

  const c=sim.crew[crewId],n=r.state.needs[crewId],t=rescue.state.tasks[crewId];
  const portrait=document.querySelector('#team [data-id="'+crewId+'"] img')?.src;
  const meter=(name,value)=>'<div class="crew-meter"><span>'+name+'</span><b>'+Math.round(value)+' / 100</b><meter max="100" value="'+value+'"></meter></div>';
  const j=r.jobs.get(crewId),job=c.ashore?'离船候补':c.portAway?'上岸活动':j?.kind==='rest'&&j.pose==='sleep'?j.name:t?.action||'舵楼值守';
  const html='<div class="dossier-kicker">PERSONNEL / 船员 '+String(crewId+1).padStart(2,'0')+'</div><div class="dossier-person">'+(portrait?'<img alt="'+c.name+'" src="'+portrait+'">':'')+'<div><h3>'+c.name+'</h3><p>'+(roles[c.role]||c.role)+' · '+(c.trait||'沉稳')+'</p><b>'+(t?.injured?'负伤待救':n.sick?'生病待诊':'健康')+'</b></div></div><div class="dossier-stats">'+meter('生活士气',values[c.id])+meter('饥饿',n.hunger)+meter('疲劳',n.fatigue)+meter('瞄准',c.aim??DeckRoster.aim[c.id])+'</div><h4>正在做什么</h4><p>'+job+'</p><progress aria-label="当前行动进度" max="1" value="'+Math.max(0,Math.min(1,t?.progress||0))+'"></progress><p class="muted">'+(c.moving?'正在前往工作位置':t?.working?'正在执行':'等待 / 值守')+'</p><h4>个人档案</h4><p>'+(c.persona||({6:'负责航线和全船指挥。空闲时巡视，疲劳或夜晚回专用船长室休息。',7:'在舵楼值守，船长接手后让出舵轮。'}[crewId])||'职责：'+(roles[c.role]||c.role)+'。性格：'+(c.trait||'沉着')+'。')+'</p><div class="dossier-location">位置：'+(c.ashore?'已离船':c.portAway?'港口岸上':(DeckRoutes.DECKS[c.deck]?.name||'甲板')+' · '+Math.round(c.x)+' / '+Math.round(c.z))+'</div><button id="crew-locate">定位此船员 →</button>';

  if(detail.innerHTML!==html)detail.innerHTML=html;
  $('crew-locate').disabled=!!c.ashore||!!c.portAway;$('crew-locate').onclick=()=>{select(crewId,true);panel.close()};
 }
 const map=make('dialog','chart-panel','<div class="chart-heading"><h2>当前位置 · 海图</h2><button id="chart-close">返回航行</button></div><p id="chart-position"></p><canvas id="chart" width="700" height="500" aria-label="北朝上的海图，显示本船、礁石、敌船、任务点与航行目标"></canvas><p>北朝上 · 青色为本船，珊瑚色为敌船，土黄色为礁石。坐标相对本次出航原点；自动缩放显示任务点与航行目标。</p>');
 mapOpen.onclick=()=>{clearInput();renderMap();map.showModal()};$('chart-close').onclick=()=>map.close();
 for(const id of ['warehouse-open','routine-open'])$(id).addEventListener('click',()=>{clearInput();if(id==='routine-open')renderCrew();draw()});
 let chartTransform=null;
 $('chart').onclick=e=>{
  if(!chartTransform)return;
  const rect=$('chart').getBoundingClientRect(),x=(e.clientX-rect.left)*700/rect.width,y=(e.clientY-rect.top)*500/rect.height;
  const {north,east,scale}=chartTransform,point={north:north+(250-y)/scale,east:east+(x-350)/scale};
  const marker=[...journal.points,...(window.DeckWorld?Object.values(DeckWorld.targets):[])].find(p=>Math.hypot((p.east-point.east)*scale,(p.north-point.north)*scale)<22);
  journal.select(marker||point);renderMap();
 };
 function renderMap(){
  const s=motion.state,m=DeckTactics.metre,ctx=$('chart').getContext('2d');
  const locations=[...(window.DeckWorld?[...DeckWorld.islands,...Object.values(DeckWorld.targets)]:[]),...journal.points,...(journal.state.target?[journal.state.target]:[])];
  const ext=[...locations,s,...voyage.state.ships.filter(q=>q.status!=='resolved').flatMap(q=>[q,...(q.route||[])])],minN=Math.min(...ext.map(p=>p.north-(p.r||0))),maxN=Math.max(...ext.map(p=>p.north+(p.r||0))),minE=Math.min(...ext.map(p=>p.east-(p.r||0))),maxE=Math.max(...ext.map(p=>p.east+(p.r||0)));
  const centerN=(minN+maxN)/2,centerE=(minE+maxE)/2,scale=Math.min(.075,620/Math.max(1,maxE-minE),410/Math.max(1,maxN-minN));
  chartTransform={north:centerN,east:centerE,scale};
  $('chart-position').textContent='北向 '+(s.north/m).toFixed(0)+' 米 · 东向 '+(s.east/m).toFixed(0)+' 米 · 航向 '+Math.round(helm.state.heading)+'° · 航程 '+s.distance.toFixed(2)+' 海里';
  for(let x=0;x<700;x+=10)for(let y=0;y<500;y+=10){if(window.DeckWorld){const e=DeckWorld.environment(centerN+(250-y)/scale,centerE+(x-350)/scale,s.time);ctx.fillStyle='rgb('+Math.round(25+e.roughness*36)+','+Math.round(84-e.rain*33+e.shelter*20)+','+Math.round(103-e.rain*13)+')';}else ctx.fillStyle=voyage.regionAt(centerN+(250-y)/scale,centerE+(x-350)/scale).color;ctx.fillRect(x,y,10,10);}ctx.strokeStyle='#37515a';ctx.lineWidth=1;
  for(let x=0;x<700;x+=50){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,500);ctx.stroke()}
  for(let y=0;y<500;y+=50){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(700,y);ctx.stroke()}
  const at=p=>({x:350+(p.east-centerE)*scale,y:250-(p.north-centerN)*scale});
  for(const [i,rock] of (window.DeckWorld?DeckWorld.obstacles():channel.state.reefs).entries()){
   const p=at(rock),r=Math.max(3,rock.r*scale),land=!!rock.name;
   const outline=f=>{ctx.beginPath();for(let j=0;j<48;j++){const a=j*Math.PI/24,rad=r*f*(land?DeckWorld.coast(rock,a):.65+.18*Math.sin(j*1.7+i));const flip=rock.port==='b'?-1:1,x=p.x+Math.sin(a)*rad*flip,y=p.y-Math.cos(a)*rad*flip;if(j)ctx.lineTo(x,y);else ctx.moveTo(x,y);}ctx.closePath();};
   ctx.fillStyle=land?'#6bafa4':'#82aba0';outline(1.14);ctx.fill();
   ctx.fillStyle=land?'#e0ca92':'#aaa68c';outline(1);ctx.fill();
   if(land){ctx.fillStyle='#7c9967';outline(.76);ctx.fill();ctx.fillStyle='#627b58';outline(.43);ctx.fill();}
   if(rock.name&&!rock.port){ctx.fillStyle='#dce4c6';ctx.font='10px sans-serif';ctx.fillText(rock.name,p.x+r+3,p.y+3);}
  }
  const vessel=(p,color,heading)=>{const q=at(p);ctx.save();ctx.translate(q.x,q.y);ctx.rotate(heading*Math.PI/180);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(7,9);ctx.lineTo(0,5);ctx.lineTo(-7,9);ctx.closePath();ctx.fill();ctx.restore()};
  for(const ship of voyage.state.ships)if(ship.status==='patrol'){if(ship.route){ctx.strokeStyle='#879c70';ctx.setLineDash([3,5]);ctx.beginPath();ship.route.forEach((q,i)=>{const p=at(q);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)});ctx.closePath();ctx.stroke();ctx.setLineDash([]);}vessel(ship,'#dfb06b',ship.heading);const p=at(ship);ctx.fillText(ship.name,p.x+10,p.y);}
  for(const d of duel.all)if(d.state.active&&d.state.foe)vessel(d.state.foe,'#ff947e',d.state.foe.heading||0);
  const target=journal.state.target;
  if(target){const p=at(target);ctx.strokeStyle='#f6d486';ctx.lineWidth=2;ctx.setLineDash([8,6]);ctx.beginPath();const own=at(s);ctx.moveTo(own.x,own.y);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.arc(p.x,p.y,15,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#ffe7a5';ctx.fillText('⚑ 目标',p.x+18,p.y-12)}
  for(const point of journal.points){const p=at(point);ctx.fillStyle=point.id==='b'?'#f6d486':'#b4ddd1';ctx.fillRect(p.x-7,p.y-7,14,14);ctx.font='bold 14px sans-serif';ctx.fillText(journal.state.harborMode?point.name:point.id.toUpperCase()+(point.id==='b'?' · '+(journal.state.mission.status==='completed'?'已交付':'交货点'):' · 装货地'),Math.min(570,p.x+13),p.y+18)}
  if(window.DeckWorld){for(const q of Object.values(DeckWorld.targets)){const p=at(q);ctx.strokeStyle='#f0cf87';ctx.setLineDash([4,4]);ctx.beginPath();ctx.arc(p.x,p.y,q.r*scale,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#f5d798';ctx.font='12px sans-serif';ctx.fillText(q.name,p.x+8,p.y);}}
  vessel(s,'#94efce',helm.state.heading);ctx.fillStyle='#f6dfa5';ctx.font='16px sans-serif';ctx.fillText('N ↑',18,26);const own=at(s);ctx.fillText('本船',own.x+14,own.y-12);
  ctx.fillRect(24,465,100,2);ctx.fillText(Math.round(100/scale/m)+' 米',24,452);
 }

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
 workspace(map,'海域航图','世界坐标 / 海况分区 / 可见船只');map.querySelector('.chart-heading').hidden=true;
 const mapLayout=make('div','map-layout','',map),mapMain=make('div','map-main','',mapLayout),mapSide=make('aside','map-side','',mapLayout);mapMain.append($('chart'));
 mapSide.append($('chart-position'));const weatherControl=make('button','weather-auto','海域天气：自动',mapSide);weatherControl.onclick=()=>{voyage.state.autoWeather=!voyage.state.autoWeather;draw()};
 const mapLegend=make('div','map-regions',voyage.regions.map(r=>'<p><i style="background:'+r.color+'"></i><b>'+r.name+'</b><small>'+DeckMotion.profiles[r.sea]+'</small></p>').join(''),mapSide);
 const encounterList=make('div','map-encounters','',mapSide);
 const behaviorOpen=make('button','behavior-open','行为树调试',$('debug-menu'));
 const behaviorPanel=make('dialog','behavior-panel','');workspace(behaviorPanel,'行为树调试','当前执行节点 / 触发原因 / 工作进度');
 behaviorOpen.setAttribute('aria-controls','behavior-panel');behaviorOpen.setAttribute('aria-haspopup','dialog');
 const behaviorBody=make('div','behavior-body','<p>显示实际任务状态。窗口打开时航行暂停，关闭后继续运行。</p><h3>本船船员</h3>',behaviorPanel);
 behaviorBody.append($('routine-crew'));$('routine-crew').hidden=false;
 make('h3','enemy-behavior-title','敌船船员',behaviorBody);behaviorBody.append($('enemy-jobs'));
 behaviorOpen.onclick=()=>{clearInput();renderBehavior();behaviorPanel.showModal()};
 function renderBehavior(){
  const root=$('routine-crew');root.replaceChildren();
  for(const c of sim.crew){const t=rescue.state.tasks[c.id]||{},row=make('section','behavior-crew-'+c.id,'',root);row.className='behavior-row';
   const title=make('h4','behavior-name-'+c.id,'',row);title.textContent=c.name+' · '+(roles[c.role]||c.role);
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
 function renderStock(){const v=data.supplies(selectedStock,life.state.stock);$('cargo-selected').innerHTML='<h3>'+DeckLife.names[selectedStock]+'</h3><strong>'+v.count+' / '+DeckLife.capacities[selectedStock]+'</strong><p>'+v.remaining+'</p><small>当前库存与最近收支实时同步。</small>';}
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
  if(living.panel.open)$('stock-list').innerHTML='<thead><tr><th>物资</th><th>储量</th><th>预计可用</th></tr></thead><tbody>'+Object.entries(DeckLife.names).map(([key,label])=>{const v=data.supplies(key,life.state.stock);return '<tr data-stock="'+key+'" data-level="'+v.level+'"><td>'+data.icon(key)+label+'</td><td>'+v.count+' / '+DeckLife.capacities[key]+'</td><td>'+v.remaining+(v.level==='low'?' · 不足':'')+'</td></tr>'}).join('')+'</tbody>';
  if(living.panel.open)renderStock();
  if(panel.open)renderCrew();if(behaviorPanel.open)renderBehavior();if(map.open){renderMap();weatherControl.textContent='海域天气：'+(voyage.state.autoWeather?'自动':'手动');encounterList.innerHTML='<h3>海上船只</h3>'+voyage.state.ships.map(s=>'<p><b>'+s.name+'</b><small>'+(s.status==='patrol'?s.intent:({engaged:'交战中',resolved:'已结束'})[s.status])+'</small></p>').join('');}
 }
 return {draw,map};
};
