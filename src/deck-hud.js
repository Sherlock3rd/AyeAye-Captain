/* Rearrange existing controls so their original behavior and keyboard actions stay connected. */
window.DeckHud=function({life,living,sim,motion,helm,rescue,duel,channel,flood,fold,select,flash,clearInput}){
 const $=id=>document.getElementById(id),data=DeckHudData,r=living.routine;
 document.body.classList.add('captain-hud');
 const make=(tag,id,html,parent=document.body)=>{const e=document.createElement(tag);e.id=id;e.innerHTML=html;parent.append(e);return e};
 const nav=make('div','bottom-nav','');nav.className='panel';nav.setAttribute('aria-label','舰船管理');
 nav.append($('warehouse-open'),$('routine-open'));$('routine-open').textContent='船员';
 const mapOpen=make('button','map-open','地图',nav);
 $('life-panel').querySelector('h2').textContent='舰船仓库';
 const stockHelp=make('p','stock-help','食物按14名日常船员、每小时饥饿增长8、每餐恢复65估算；淡水另计加工需求。少于1游戏日为黄色，零库存为红色。酒不足14次治疗、修材不足12单位、炮弹不足一轮8发时警示。货物无日常消耗；酒、修材、炮弹按事件消耗，不虚构耗尽时间。',$('life-panel'));
 $('life-panel').insertBefore(stockHelp,$('stock-list'));
 const layers=$('layers');
 const oldNav=document.querySelector('header nav');oldNav.id='debug-views';$('debug-menu').prepend(oldNav);
 const ship=oldNav.querySelector('[data-view="ship"]');
 const nodes=[layers.querySelector('[data-view="2"]'),layers.querySelector('[data-view="1"]'),layers.querySelector('[data-view="0"]'),ship];
 ['底舱','生活层','甲板','全船'].forEach((name,i)=>{
  const b=nodes[i],label=(i+1)+' · '+name;
  b.innerHTML='<span class="lv-glyph" aria-hidden="true"><i></i><i></i><i></i></span><span class="lv-key" aria-hidden="true">'+(i+1)+'</span><span class="lv-name">'+name+'</span>';
  b.classList.add('lv','lv-'+i);b.setAttribute('aria-label',label);b.title=label+'（快捷键 '+(i+1)+'）';layers.append(b);
 });
 const lvMark=document.createElement('span');lvMark.className='lv-mark';lvMark.setAttribute('aria-hidden','true');lvMark.textContent='层级';layers.prepend(lvMark);
 const compass=make('section','hud-compass','');compass.className='panel';compass.setAttribute('aria-label','指北针');compass.append($('heading-row'));
 for(const n of [...$('helm-toggle').childNodes])if(n.nodeType===3&&n.textContent.includes('节'))n.textContent='';
 const bearing=make('small','compass-north','N · 北',$('heading-row'));
 const preview=make('button','preview-open','船舱预览 · 收起',compass);preview.setAttribute('aria-expanded','true');
 preview.onclick=()=>fold('monitor',!$('monitor').classList.contains('folded'));
 const status=$('life-toolbar');status.classList.add('panel');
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
 const controls=make('section','crew-controls','',panel);controls.append($('team'),$('focus'),$('log-open'));
 $('log-open').addEventListener('click',()=>panel.close());
 let crewId=6;
 for(const c of sim.crew){const b=make('button','crew-card-'+c.id,'',list);b.dataset.crew=String(c.id);b.onclick=()=>{crewId=c.id;renderCrew();detail.scrollIntoView({block:'nearest'})}}
 const roles={...DeckRoster.ROLES,captain:'船长',helmsman:'舵手'};
 function renderCrew(){
  const values=sim.crew.map(c=>data.morale(r.state.needs[c.id],rescue.state.tasks[c.id]));
  overview.textContent='全船生活士气 '+Math.round(values.reduce((a,b)=>a+b,0)/values.length)+' / 100 · '+sim.crew.length+'人 · 生病 '+r.state.needs.filter(n=>n.sick).length+'人 · 受伤 '+rescue.state.tasks.filter(t=>t.injured).length+'人';
  for(const c of sim.crew){const b=$('crew-card-'+c.id);b.textContent=c.name+' · '+(roles[c.role]||c.role)+' · 士气 '+values[c.id];b.setAttribute('aria-pressed',c.id===crewId)}
  const c=sim.crew[crewId],n=r.state.needs[crewId],t=rescue.state.tasks[crewId];
  const html='<h3>'+c.name+' · '+(roles[c.role]||c.role)+'</h3><p>生活士气 '+values[c.id]+' / 100 · '+(n.sick?'生病':'健康')+(t?.injured?' · 受伤':'')+' · 饥饿 '+Math.round(n.hunger)+' · 疲劳 '+Math.round(n.fatigue)+'</p><p>能力：瞄准 '+(c.aim??DeckRoster.aim[c.id])+' / 100 · 职责 '+(roles[c.role]||c.role)+' · 性格 '+(c.trait||'值守')+'</p><p>当前：'+(t?.action||'舵楼值守')+'；'+(t?.reason||'保持岗位')+'</p><small>生活士气由饥饿、疲劳、疾病、伤势与事件心情共同决定；接舷战斗士气以交锋面板为准。</small><button id="crew-locate">定位此船员</button>';
  if(detail.innerHTML!==html)detail.innerHTML=html;
  $('crew-locate').onclick=()=>{select(crewId,true);panel.close()};
 }
 const map=make('dialog','chart-panel','<div class="chart-heading"><h2>当前位置 · 海图</h2><button id="chart-close">返回航行</button></div><p id="chart-position"></p><canvas id="chart" width="700" height="500" aria-label="北朝上的附近海图，显示本船、礁石和敌船"></canvas><p>北朝上 · 青色为本船，珊瑚色为敌船，土黄色为礁石。坐标相对本次出航原点；仅展示当前附近海域。</p>');
 mapOpen.onclick=()=>{clearInput();renderMap();map.showModal()};$('chart-close').onclick=()=>map.close();
 for(const id of ['warehouse-open','routine-open'])$(id).addEventListener('click',()=>{clearInput();draw()});
 function renderMap(){
  const s=motion.state,m=DeckTactics.metre,ctx=$('chart').getContext('2d'),scale=.075;
  $('chart-position').textContent='北向 '+(s.north/m).toFixed(0)+' 米 · 东向 '+(s.east/m).toFixed(0)+' 米 · 航向 '+Math.round(helm.state.heading)+'° · 航程 '+s.distance.toFixed(2)+' 海里';
  ctx.fillStyle='#0c293a';ctx.fillRect(0,0,700,500);ctx.strokeStyle='#37515a';ctx.lineWidth=1;
  for(let x=0;x<700;x+=50){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,500);ctx.stroke()}
  for(let y=0;y<500;y+=50){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(700,y);ctx.stroke()}
  const at=p=>({x:350+(p.east-s.east)*scale,y:250-(p.north-s.north)*scale});
  for(const rock of channel.state.reefs){const p=at(rock);ctx.fillStyle='#b69a62';ctx.beginPath();ctx.arc(p.x,p.y,Math.max(3,rock.r*scale),0,Math.PI*2);ctx.fill()}
  const vessel=(p,color,heading)=>{const q=at(p);ctx.save();ctx.translate(q.x,q.y);ctx.rotate(heading*Math.PI/180);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(7,9);ctx.lineTo(0,5);ctx.lineTo(-7,9);ctx.closePath();ctx.fill();ctx.restore()};
  for(const d of duel.all)if(d.state.active&&d.state.foe)vessel(d.state.foe,'#ff947e',d.state.foe.heading||0);
  vessel(s,'#94efce',helm.state.heading);ctx.fillStyle='#f6dfa5';ctx.font='16px sans-serif';ctx.fillText('N ↑',18,26);ctx.fillText('本船',365,255);
  ctx.fillRect(24,465,100,2);ctx.fillText(Math.round(100/scale/m)+' 米',24,452);
 }
 let last=0;
 function draw(){
  $('hud-speed').textContent=motion.state.speed.toFixed(1)+' 节';
  const sea=motion.state.sea,night=life.daylight<.2;
  $('hud-weather').textContent=(sea>=2?'☂':night?'☾':'☀')+' '+DeckMotion.profiles[sea];$('hud-weather').title='天气与海况';
  const open=!$('monitor').classList.contains('folded');preview.textContent=open?'船舱预览 · 收起':'船舱预览 · 展开';preview.setAttribute('aria-expanded',open);
  $('maneuvers').hidden=!duel.state.active||!!duel.state.result;
  $('lighting-state').textContent=({on:'开灯',off:'关灯',auto:'自动'})[r.state.lighting];
  lights.querySelectorAll('button').forEach(b=>{b.hidden=!!duel.state.result||flood.sinking||b.dataset.lighting===r.state.lighting});
  if(performance.now()-last<200)return;last=performance.now();
  if(living.panel.open)$('stock-list').innerHTML='<thead><tr><th>物资</th><th>储量</th><th>预计可用</th></tr></thead><tbody>'+Object.entries(DeckLife.names).map(([key,label])=>{const v=data.supplies(key,life.state.stock);return '<tr data-stock="'+key+'" data-level="'+v.level+'"><td>'+data.icon(key)+label+'</td><td>'+v.count+'</td><td>'+v.remaining+(v.level==='low'?' · 不足':'')+'</td></tr>'}).join('')+'</tbody>';
  if(panel.open)renderCrew();if(map.open)renderMap();
 }
 return {draw,map};
};