window.DeckJournalView=function({journal,life,motion,hud,voyage,clearInput}){
 const $=id=>document.getElementById(id),s=journal.state;
 const make=(tag,id,parent,html='')=>{const e=document.createElement(tag);e.id=id;e.innerHTML=html;parent.append(e);return e};
 const button=make('button','journal-open',$('bottom-nav'),'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 3h15v18H4ZM8 3v18M11 7h5M11 11h5M11 15h3"/></svg>');
 button.className='hud-icon';button.title='船长日志';button.setAttribute('aria-label','船长日志');
 const panel=make('dialog','journal-panel',document.body);panel.className='management';
 panel.innerHTML='<div class="management-header"><div><small>NEMESIS / CAPTAIN’S LOG</small><h2>船长日志</h2><p>每日航行 / 当前任务 / 遭遇记录</p></div><button id="captain-log-close" aria-label="关闭船长日志">关闭 ×</button></div><p id="journal-voyage"></p><div id="journal-tabs" role="tablist"><button id="journal-tab-log" role="tab" aria-controls="journal-log">每日航行</button><button id="journal-tab-mission" role="tab" aria-controls="journal-mission">当前任务</button></div><section id="journal-log" role="tabpanel" aria-labelledby="journal-tab-log"><div id="journal-pages"><button id="journal-older">← 前一天</button><b id="journal-day"></b><button id="journal-newer">后一天 →</button></div><ol id="journal-events"></ol><section id="journal-encounters"><h3>海域遭遇记录</h3><div id="journal-encounter-list"></div></section></section><section id="journal-mission" role="tabpanel" aria-labelledby="journal-tab-mission" hidden><small>运输委托 / TEST VOYAGE</small><h3>首航委托 · A → B</h3><p>从地点 A 运送 10 箱货物至地点 B。货物开局已装入舰船仓储；抵达并减速后自动交货。</p><div id="mission-state"></div><p id="mission-stock"></p><div class="journal-actions"><button id="mission-navigate">导航至地点 B</button><button id="mission-chart">在地图查看任务点</button><button id="mission-deliver">交付货物</button></div><p class="journal-note">本日志记录本次航程；刷新或重新开始会重置。查看日志和地图时暂停航行。</p></section>';
 let tab='log',pageDay=null;
 const time=t=>t>=86400?'日终':String(Math.floor(t/3600)).padStart(2,'0')+':'+String(Math.floor(t/60)%60).padStart(2,'0');
 function refresh(){
  $('journal-voyage').textContent='第 '+life.state.day+' 日 · '+voyage.state.region.name+' · 航程 '+motion.state.distance.toFixed(2)+' 海里 · '+motion.state.speed.toFixed(1)+' 节';
  const encounters=$('journal-encounter-list');encounters.replaceChildren();
  for(const h of voyage.state.history){const p=document.createElement('p');p.textContent=h.name+'：'+(DeckDuel.results[h.result]||h.result);encounters.append(p)}
  if(!encounters.childElementCount)encounters.textContent='暂无已结算遭遇';
  $('journal-log').hidden=tab!=='log';$('journal-mission').hidden=tab!=='mission';
  for(const t of ['log','mission']){$('journal-tab-'+t).setAttribute('aria-selected',String(tab===t));$('journal-tab-'+t).tabIndex=tab===t?0:-1}
  const page=s.days.find(d=>d.day===pageDay)||s.days[0];pageDay=page.day;
  const i=s.days.indexOf(page);$('journal-day').textContent='第 '+page.day+' 日';$('journal-older').disabled=i===s.days.length-1;$('journal-newer').disabled=i===0;
  const events=$('journal-events');events.replaceChildren();
  for(const row of [...page.events].reverse()){const li=document.createElement('li'),stamp=document.createElement('time'),text=document.createElement('span');stamp.textContent=time(row.time);text.textContent=row.text;li.dataset.kind=row.kind;li.append(stamp,text);events.append(li)}
  if(s.harborMode){$('journal-mission').innerHTML='<h3>东行航程 · '+journal.passage.state.stage+'/4</h3><p>'+journal.passage.state.path.map(id=>DeckPassage.nodes.find(p=>p.id===id).name).join(' → ')+'</p><h3>港口委托</h3><p>'+window.DeckDemo.portView.missionText(window.DeckDemo.ports.state.mission)+'</p><button id="journal-contracts">查看东行海图</button>';$('journal-contracts').onclick=()=>{panel.close();$('map-open').click()};return;}
  const m=s.mission,done=m.status==='completed';$('mission-state').textContent=done?'委托完成 · 第 '+m.completedDay+' 日交付':'进行中 · 货物已装船 → 航行至 B → 减速交付';
  $('mission-stock').textContent='仓储货物：'+life.state.stock.cargo+' 箱 / 本任务需 '+m.quantity+' 箱'+(!done&&life.state.stock.cargo<m.quantity?' · 货物不足':'');
  $('mission-navigate').disabled=done;$('mission-deliver').disabled=done||DeckJournal.distance(motion.state,m.to)>240||motion.state.speed>=.7||life.state.stock.cargo<m.quantity;
 }
 button.onclick=()=>{clearInput();pageDay=life.state.day;refresh();panel.showModal()};$('captain-log-close').onclick=()=>panel.close();
 for(const t of ['log','mission'])$('journal-tab-'+t).onclick=()=>{tab=t;refresh()};
 $('journal-tabs').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();tab=e.key==='Home'?'log':e.key==='End'?'mission':tab==='log'?'mission':'log';refresh();$('journal-tab-'+tab).focus()}};
 $('journal-older').onclick=()=>{pageDay=s.days[s.days.findIndex(d=>d.day===pageDay)+1]?.day||pageDay;refresh()};
 $('journal-newer').onclick=()=>{pageDay=s.days[s.days.findIndex(d=>d.day===pageDay)-1]?.day||pageDay;refresh()};
 $('mission-navigate').onclick=()=>{if(journal.select(s.mission.to))panel.close();refresh()};
 $('mission-chart').onclick=()=>{panel.close();$('map-open').click()};
 $('mission-deliver').onclick=()=>{journal.deliver();refresh()};

 const navigation=make('section','chart-navigation',$('map-side'),'<h3>航行目标</h3><p id="chart-target"></p><div class="journal-actions"><button id="chart-cancel">取消导航</button></div><p>青色为本船与已走航线，金色为可选航标。点亮区内可自由选点，抵达航标后向右推进。两侧无风带不可穿越。</p>');
 $('map-side').prepend(navigation);
 $('chart-cancel').onclick=()=>{journal.cancel();draw()};
 const manifest=make('p','cargo-contract',$('cargo-detail'));manifest.className='journal-note';
 const status=make('button','navigation-target',document.body);status.onclick=()=>{$('map-open').click()};
 function draw(){
  const d=journal.distance(),label=s.target?s.target.name+' · '+Math.round(d/DeckTactics.metre)+' 米':s.status;
  $('chart-target').textContent=label+(s.target?' · '+s.status:'');$('chart-cancel').disabled=!s.target;
  manifest.textContent=s.harborMode?'委托封存货物与旅客登记在港口事务，不参与普通贸易。':s.mission.status==='completed'?'A → B 运输委托已交付 10 箱货物。':'A → B 运输委托：10 箱货物已装船，计入上方“货物”库存。';
  const r=journal.passage,phase=window.DeckDemo?.ports.state.phase;
  const hint=phase==='sailing'&&r&&(r.state.edge||(!s.target&&r.state.stage<4&&(r.pending()?'处理委托 · '+r.current().name:r.state.stage===3&&window.DeckDemo.ports.canDock()?'':'打开海图 · '+DeckPassage.titles[r.state.stage])));
  status.hidden=!s.target&&!hint;status.textContent='⚑ '+(hint||label);status.title=s.status+' · 点击查看海图';
 }
 return {draw,refresh,panel};
};
