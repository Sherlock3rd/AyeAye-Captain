/* Run the actual voyage only after a destination is selected. A title visit
 * must never advance the tutorial, start the renderer or load a departure. */
window.DeckTitle=(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const title=$('deck-title'),front=title.querySelector('.title-front'),panel=$('title-panel');
 const options=[...title.querySelectorAll('.title-choice')],note=$('title-note');
 const saves=DeckTitleSaves;
 const direct=title.hidden;
 let start,active,tab='',lastChoice,records=[],ready=false;
 const url=()=>{
  const u=new URL(location.href),v=u.searchParams.get('v');
  u.search='';u.hash='';
  if(v)u.searchParams.set('v',v);
  return u;
 };
 function recover(){
  if(direct)return location.reload();
  const u=url();u.searchParams.set('play','voyage');location.replace(u.href);
 }
 function gameControls(){
  const manual=$('manual'),leave=$('title-leave');
  $('title-home').onclick=()=>{
   leave.hidden=false;$('title-stay').focus();
  };
  manual.addEventListener('close',()=>leave.hidden=true);
  $('title-stay').onclick=()=>{leave.hidden=true;$('title-home').focus();};
  $('title-exit').onclick=()=>{
   const u=url();
   if(location.href===u.href)location.reload();else location.replace(u.href);
  };
 }
 const where=row=>row.portName+'　·　第 '+row.day+' 天';
 function highlight(button){
  if(!button||button.disabled)return;
  for(const b of options)b.classList.toggle('picked',b===button);
  active=button;
 }
 function refresh(){
  const status=saves.status();
  records=saves.list();
  $('title-continue').disabled=!records.length;
  note.toggleAttribute('data-error',!!status.error);
  note.textContent=status.error||(records.length?where(records[0]):'首次离港时自动存档');
  if(!active||active.disabled)highlight(records.length?$('title-continue'):$('title-new'));
 }
 function back(){
  panel.hidden=true;panel.replaceChildren();tab='';front.hidden=false;
  title.removeAttribute('data-screen');refresh();
  (lastChoice?.disabled?active:lastChoice)?.focus({preventScroll:true});
 }
 function show(kind){
  lastChoice=active;front.hidden=true;tab=kind;title.dataset.screen=kind;
  panel.hidden=false;panel.replaceChildren();
 }
 function box(kind,heading,copy){
  show(kind);
  const section=document.createElement('section');
  section.className='title-box';
  section.setAttribute('role','dialog');section.setAttribute('aria-labelledby','title-heading');
  section.innerHTML='<div class="title-trim" aria-hidden="true">✦</div><h2 id="title-heading"></h2><p class="title-intro"></p><div class="title-body"></div><p id="title-warning" role="alert" hidden></p><div class="title-actions"><button type="button" id="title-back">返回</button></div>';
  section.querySelector('h2').textContent=heading;
  section.querySelector('.title-intro').textContent=copy;
  panel.append(section);
  $('title-back').onclick=back;
  $('title-back').focus({preventScroll:true});
  return section.querySelector('.title-body');
 }
 function message(error){
  if(!tab){refresh();note.toggleAttribute('data-error',true);note.textContent=error;return;}
  const tag=$('title-warning');tag.textContent=error;tag.hidden=false;
 }
 function launch(action){
  if(!ready)return;
  const result=action();
  if(!result.ok)return message(result.error);
  ready=false;
  window.removeEventListener('storage',refresh);
  document.removeEventListener('keydown',keys);
  title.hidden=true;document.body.classList.remove('at-title');
  panel.replaceChildren();start();
  title.querySelector('img').removeAttribute('src');
 }
 function fresh(){
  const state=saves.status();
  if(!state.hasProgress&&!state.error)return launch(()=>saves.newGame());
  const text=state.error||(records.some(r=>r.current)?
   '当前航程将存入历史记录。最多保留三份历史存档，超过时会替换最早的一份。':
   '当前渔获图鉴将重新开始。已有的出航记录仍可在加载游戏中选择。');
  box('new','开始新游戏？',text);
  $('title-back').textContent='取消';
  const ok=document.createElement('button');ok.type='button';ok.id='title-confirm';
  ok.textContent='确认启航';ok.onclick=()=>launch(()=>saves.newGame());
  panel.querySelector('.title-actions').append(ok);
 }
 function load(){
  const rows=saves.list(),status=saves.status();
  const body=box('load','加载游戏',rows.length?'选择出航记录，从上次停靠的地方继续。':
    status.error||'还没有出航记录。首次离港时会自动存档。');
  const manual=document.createElement('button');
  manual.type='button';manual.id='title-manual-saves';manual.textContent='手动存档';
  manual.onclick=()=>DeckSettings.open('records');
  panel.querySelector('.title-actions').append(manual);
  for(const row of rows){
   const item=document.createElement('button');
   item.type='button';item.className='title-save';item.dataset.save=row.id;
   item.innerHTML='<span class="title-place"></span><span class="title-day"></span><span class="title-ship"></span><time></time>';
   item.children[0].textContent=row.portName;
   item.children[1].textContent=(row.current?'当前　':'')+'第 '+row.day+' 天';
   item.children[2].textContent=row.shipName+' · '+row.gold+' 金';
   const dt=item.querySelector('time');
   if(row.savedAt){
    dt.dateTime=row.savedAt;
    dt.textContent=new Date(row.savedAt).toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
   }
   item.onclick=()=>launch(()=>saves.load(row.id));
   body.append(item);
  }
  if(rows.length)body.firstElementChild.focus({preventScroll:true});
  if(rows.length&&status.error)message(status.error);
 }
 function keys(e){
  if(DeckSettings.active||e.target.closest?.('#title-settings'))return;
  if(tab){
   if(tab!=='crew'&&e.key==='Escape'){e.preventDefault();back();}
   return;
  }
  if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing||!ready)return;
  const diff=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0;
  if(diff||e.key==='Home'||e.key==='End'){
   const all=options.filter(b=>!b.disabled);
   const index=diff?(all.indexOf(active)+diff+all.length)%all.length:e.key==='Home'?0:all.length-1;
   e.preventDefault();all[index].focus({preventScroll:true});
  }
  if(e.key==='Enter'&&!options.includes(e.target)){e.preventDefault();active?.click();}
 }
 function enter(run){
  gameControls();
  if(direct)return run();
  start=run;
  const pvp=$('title-pvp'),arena=!!window.DeckPvpView?.launcher;
  pvp.querySelector('small').textContent=arena?'AI 对战':'筹备中';
  pvp.setAttribute('aria-disabled',String(!arena));
  pvp.onclick=()=>{
   if(!arena){
    box('arena','PvP 竞技场','竞技场正在整备，将与对战模式一起开放。');return;
   }
   const u=url();u.searchParams.set('sandbox','1');u.searchParams.set('scene','pvp');
   location.assign(u.href);
  };
  $('title-new').onclick=fresh;
  $('title-continue').onclick=()=>launch(()=>saves.load(records[0]?.id));
  $('title-load').onclick=load;
  $('title-crew').onclick=()=>{show('crew');DeckTitleCrew.open(panel,back);};
  for(const button of options){
   button.onfocus=()=>highlight(button);
   button.onpointerenter=()=>highlight(button);
   button.onpointerdown=()=>highlight(button);
  }
  window.addEventListener('storage',refresh);
  document.addEventListener('keydown',keys);
  ready=true;refresh();title.dataset.ready='true';
  const page=new URLSearchParams(location.search).get('menu');
  if(page==='crew')$('title-crew').click();
  if(page==='settings'||page==='records')DeckSettings.open(page==='records'?'records':'general');
 }
 return {enter,recover};
})();