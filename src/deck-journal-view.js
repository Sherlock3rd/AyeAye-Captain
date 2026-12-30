window.DeckJournalView=function({journal,life,motion,hud,voyage,clearInput}){
 const $=id=>document.getElementById(id),s=journal.state;
 const make=(tag,id,parent,html='')=>{const e=document.createElement(tag);e.id=id;e.innerHTML=html;parent.append(e);return e};
 const button=make('button','journal-open',$('bottom-nav'),DeckCargoArt.icon('hudLog'));
 button.className='hud-icon';button.title='船长日志';button.setAttribute('aria-label','船长日志');
 const panel=make('dialog','journal-panel',document.body);panel.className='management';
 panel.innerHTML='<div class="management-header"><div><small>NEMESIS / CAPTAIN’S LOG</small><h2>船长日志</h2><p>航行大事 / 当前任务 / 遭遇记录</p></div><button id="captain-log-close" aria-label="关闭船长日志">关闭 ×</button></div><p id="journal-voyage"></p><div id="journal-tabs" role="tablist"><button id="journal-tab-log" role="tab" aria-controls="journal-log">航行大事</button><button id="journal-tab-mission" role="tab" aria-controls="journal-mission">当前任务</button></div><section id="journal-log" role="tabpanel" aria-labelledby="journal-tab-log"><div id="journal-pages"><button id="journal-older">← 上一页</button><b id="journal-day"></b><button id="journal-newer">下一页 →</button></div><p id="journal-empty" class="journal-note">今日暂无大事件。</p><ol id="journal-events"></ol><section id="journal-encounters"><h3>海域遭遇记录</h3><div id="journal-encounter-list"></div></section></section><section id="journal-mission" role="tabpanel" aria-labelledby="journal-tab-mission" hidden><small>运输委托 / TEST VOYAGE</small><h3>首航委托 · A → B</h3><p>从地点 A 运送 10 箱货物至地点 B。货物开局已装入舰船仓储；抵达并减速后自动交货。</p><div id="mission-state"></div><p id="mission-stock"></p><div class="journal-actions"><button id="mission-navigate">导航至地点 B</button><button id="mission-chart">在地图查看任务点</button><button id="mission-deliver">交付货物</button></div><p class="journal-note">本日志记录本次航程；刷新或重新开始会重置。查看日志和地图时暂停航行。</p></section>';
 let tab='log',pageDay=null,pages=[];
 const time=t=>t>=86400?'日终':String(Math.floor(t/3600)).padStart(2,'0')+':'+String(Math.floor(t/60)%60).padStart(2,'0');
 function refresh(){
  $('journal-voyage').textContent='第 '+life.state.day+' 日 · '+voyage.state.region.name+' · 航程 '+motion.state.distance.toFixed(2)+' 海里 · '+motion.state.speed.toFixed(1)+' 节';
  const encounters=$('journal-encounter-list');encounters.replaceChildren();
  for(const h of voyage.state.history){const p=document.createElement('p');p.textContent=h.name+'：'+(DeckDuel.results[h.result]||h.result);encounters.append(p)}
  if(!encounters.childElementCount)encounters.textContent='暂无已结算遭遇';
  $('journal-log').hidden=tab!=='log';$('journal-mission').hidden=tab!=='mission';
  for(const t of ['log','mission']){$('journal-tab-'+t).setAttribute('aria-selected',String(tab===t));$('journal-tab-'+t).tabIndex=tab===t?0:-1}
  pages=journal.pages();
  const page=pages.find(d=>d.day===pageDay)||pages[0];pageDay=page.day;
  const i=pages.indexOf(page);$('journal-day').textContent='第 '+page.day+' 日';$('journal-older').disabled=i===pages.length-1;$('journal-newer').disabled=i===0;
  if(tab==='log'&&Number.isFinite(page.miles))$('journal-voyage').textContent='第 '+page.day+' 日 · 本日航程 '+page.miles.toFixed(2)+' 海里';
  $('journal-empty').hidden=page.events.length>0;
  const events=$('journal-events');events.replaceChildren();
  for(const row of [...page.events].reverse()){const li=document.createElement('li'),stamp=document.createElement('time'),text=document.createElement('span');stamp.textContent=time(row.time);text.textContent=row.text;li.dataset.kind=row.kind;li.append(stamp,text);events.append(li)}
  if(s.harborMode){
   const r=journal.passage,ports=window.DeckDemo.ports,holder=$('journal-mission');
   holder.innerHTML='<h3>东行航程 · '+r.state.stage+' / '+(DeckPassage.stages.length-1)+'</h3><p>'+r.state.path.map(id=>DeckPassage.byId(id).name).join(' → ')+'</p><h3>港口委托</h3><p>'+window.DeckDemo.portView.missionText(ports.contracts())+'</p>';
   const actions=make('div','journal-course',holder);actions.className='journal-actions';
   make('button','journal-contracts',actions,'查看群岛海图').onclick=()=>{panel.close();$('map-open').click()};
   if(s.target)make('button','journal-cancel',actions,'取消导航至'+s.target.name).onclick=()=>{journal.cancel();refresh()};
   for(const m of ports.contracts()){
    const b=make('button','journal-abandon-'+m.id,actions,'放弃「'+m.name+'」');
    b.onclick=()=>{if(!b.dataset.confirm){b.dataset.confirm='1';b.textContent='确认放弃「'+m.name+'」';return;}ports.abandon(m.id);refresh()};
   }
   const jobs=ports.expeditions;
   const signed=jobs.assignments();
   if(signed.length){
    make('h3','',holder,'航道委托');
    const tip=jobs.routeNote();
    if(tip)make('p','journal-route-note',holder,tip);
   }
   for(const q of signed){
    const box=make('section','journal-site-'+q.id,holder);box.className='journal-survey';
    make('b','',box,jobs.report(q.id)+' · '+q.reward+' 金币');
    const from=DeckPassage.byId(jobs.entry(q.id).from),to=jobs.target(q.id);
    make('p','',box,from.name+' → '+to.name+(to.boat?'商艇':'委托所')+'交付 · '+q.objective+'。');
    const row=make('div','',box);row.className='journal-actions';
    if(jobs.payable(q.id))make('button','',row,'前往交付').onclick=()=>{panel.close();window.DeckDemo.portView.surveys.open();};
    const b=make('button','journal-drop-'+q.id,row,'放弃这份委托');
    b.onclick=()=>{if(!b.dataset.confirm){b.dataset.confirm='1';b.textContent='确认放弃「'+q.site.name+'」';return;}jobs.abandon(q.id);refresh();};
   }
   return;
  }
  const m=s.mission,done=m.status==='completed';$('mission-state').textContent=done?'委托完成 · 第 '+m.completedDay+' 日交付':'进行中 · 货物已装船 → 航行至 B → 减速交付';
  $('mission-stock').textContent='仓储货物：'+life.state.stock.cargo+' 箱 / 本任务需 '+m.quantity+' 箱'+(!done&&life.state.stock.cargo<m.quantity?' · 货物不足':'');
  $('mission-navigate').disabled=done;$('mission-deliver').disabled=done||DeckJournal.distance(motion.state,m.to)>240||motion.state.speed>=.7||life.state.stock.cargo<m.quantity;
 }
 button.onclick=()=>{clearInput();pageDay=life.state.day;refresh();panel.showModal()};$('captain-log-close').onclick=()=>panel.close();
 for(const t of ['log','mission'])$('journal-tab-'+t).onclick=()=>{tab=t;refresh()};
 $('journal-tabs').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();tab=e.key==='Home'?'log':e.key==='End'?'mission':tab==='log'?'mission':'log';refresh();$('journal-tab-'+tab).focus()}};
 $('journal-older').onclick=()=>{pageDay=pages[pages.findIndex(d=>d.day===pageDay)+1]?.day||pageDay;refresh()};
 $('journal-newer').onclick=()=>{pageDay=pages[pages.findIndex(d=>d.day===pageDay)-1]?.day||pageDay;refresh()};
 $('mission-navigate').onclick=()=>{if(journal.select(s.mission.to))panel.close();refresh()};
 $('mission-chart').onclick=()=>{panel.close();$('map-open').click()};
 $('mission-deliver').onclick=()=>{journal.deliver();refresh()};

 const manifest=make('p','cargo-contract',$('cargo-detail'));manifest.className='journal-note';
 const status=make('button','navigation-target',document.body);status.onclick=()=>{$('map-open').click()};
 function draw(){
  const d=journal.distance(),label=s.target?s.target.name+' · '+DeckMotion.formatMiles(d):s.status;
  manifest.textContent=s.harborMode?'委托封存货物与旅客登记在港口事务，不参与普通贸易。':s.mission.status==='completed'?'A → B 运输委托已交付 10 箱货物。':'A → B 运输委托：10 箱货物已装船，计入上方“货物”库存。';
  const r=journal.passage,ports=window.DeckDemo?.ports,phase=ports?.state.phase;
  const local=r?.siteHere();
  const report=local===DeckPassage.firstDive?'银鳞浅滩 · 带回任意一件收获':local&&ports.expeditions?.report(local.id);
  const hint=phase==='sailing'&&r&&(r.state.edge||(!s.target&&!ports.canDock()&&
    (report||(r.pending()?'处理委托 · '+r.required().name:!r.active()&&r.state.stage===DeckPassage.stages.length-1?'抵达'+r.current().name+' · 群岛航程完成':'打开海图 · '+(r.required()?.name||r.goal()?.name||r.current().name)))));
  status.hidden=!s.target&&!hint;status.textContent=hint||label;status.title=s.status+' · 点击查看海图';
 }
 return {draw,refresh,panel};
};
