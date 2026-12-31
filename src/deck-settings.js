/* Local display preferences and player-controlled, independent berth slots. */
window.DeckSettings=(()=>{
 'use strict';
 const $=id=>document.getElementById(id),dialog=$('settings-window'),sound=$('settings-sound'),
  volume=$('settings-volume'),quality=$('settings-quality'),speech=$('settings-speech'),limit=$('speech-limit');
 const KEY='ayeaye-settings-v1';
 const defaults={enabled:true,volume:1,quality:'auto',speech:'auto'};
 const values={...defaults},manual=DeckManualSaves;
 let game=null,tab='general',confirm=null,previous=null,readOnly=false;
 try{
  const saved=JSON.parse(localStorage.getItem(KEY));
  if(saved&&typeof saved.enabled==='boolean')values.enabled=saved.enabled;
  if(Number.isFinite(saved?.volume)&&saved.volume>=0&&saved.volume<=1)values.volume=saved.volume;
  for(const [name,control] of [['quality',quality],['speech',speech]]){
   if([...control.options].some(o=>o.value===saved?.[name]))values[name]=saved[name];
  }
 }catch{readOnly=true;}
 const info=(message,fail=false)=>{
  $('settings-status').textContent=message;
  $('settings-status').classList.toggle('st-alert',fail);
 };
 const hint=()=>info(readOnly?'浏览器未能保存偏好，设置仅在本页生效。':'修改立即生效，偏好保存在当前浏览器。',readOnly);
 function persist(){
  try{localStorage.setItem(KEY,JSON.stringify(values));readOnly=false;}catch{readOnly=true;}
  if(dialog.open&&tab==='general')hint();
 }
 function sync(){
  sound.checked=values.enabled;volume.value=Math.round(values.volume*100);
  $('settings-percent').textContent=volume.value+'%';
  speech.value=limit.value=values.speech;quality.value=values.quality;
  document.body.classList.toggle('quiet-crew',values.speech==='0');
 }
 function apply(){
  const {enabled,volume:level}=values;
  DeckAudio.setEnabled(enabled);DeckAudio.setVolume(level);sync();
 }
 function ratio(surface,w,h){
  const native=window.devicePixelRatio||1,high=values.quality==='high',low=values.quality==='low';
  // Repaint just the visible paper. A phone can use its full pixel density
  // without ever allocating a canvas the size of the entire zoomed chart.
  if(surface==='chart'){
   const target=low?1:Math.min(3,Math.max(2,native));
   return Math.min(target,4096/Math.max(w,h),Math.sqrt((high?7200000:5000000)/(w*h)));
  }
  if(low)return .75;
  const normal=high?Math.min(2,Math.max(1.5,native)):Math.min(native,2);
  if(surface!=='mooring')return normal;
  // At anchor the ship and dock share a wide shot. Raise detail for that
  // shot only, with no extra fill cost during sailing or combat.
  const fine=Math.min(3,Math.max(high?2:1.5,native),4096/Math.max(w,h),Math.sqrt((high?6000000:3200000)/(w*h)));
  return Math.max(normal,fine);
 }
 apply();
 addEventListener('deck-audio-change',e=>{
  // The arena inherits the player's mix. Its own mute button only
  // changes the match document, including when embedded in a port.
  if(DeckSceneLab.scenario==='pvp')return;
  values.enabled=e.detail.enabled;values.volume=e.detail.volume;
  sync();persist();
 });
 sound.onchange=()=>DeckAudio.setEnabled(sound.checked);
 volume.oninput=()=>DeckAudio.setVolume(Number(volume.value)/100);
 quality.onchange=()=>{values.quality=quality.value;persist();game?.resize();};
 limit.addEventListener('change',()=>{values.speech=limit.value;sync();persist();});
 speech.onchange=()=>{values.speech=speech.value;sync();persist();};
 $('settings-defaults').onclick=()=>{
  Object.assign(values,defaults);apply();game?.resize();persist();
  if(!readOnly)info('已恢复默认设置，存档保持不变。');
 };
 const place=()=>game?.berth()||null;
 const shortTime=s=>s?new Date(s).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}):'时间未知';
 function drawSlots(){
  const list=$('settings-slots'),port=place(),preview=DeckSceneLab.preview;
  list.replaceChildren();
  if(preview){info('独立演练不读写航程存档。');return}
  for(const row of manual.list()){
   const item=document.createElement('article');
   item.innerHTML='<b></b><div><strong></strong><small></small></div><button type="button">存档</button><button type="button">读档</button>';
   const [number,copy,save,load]=item.children;
   number.textContent='0'+row.slot;
   copy.firstElementChild.textContent=row.valid?row.portName+' · 第 '+row.day+' 天 · '+(row.captainGender==='female'?'女':'男')+'船长':row.empty?'空存档位':'无法读取';
   copy.lastElementChild.textContent=row.valid?row.shipName+' · '+row.gold+' 金 · '+shortTime(row.savedAt):row.error||'尚未保存航程';
   save.dataset.manualSave=load.dataset.manualLoad=row.slot;
   save.disabled=!port;
   save.hidden=!game;load.disabled=!row.valid;
   save.setAttribute('aria-label','存档到位置 '+row.slot);
   load.setAttribute('aria-label','读取位置 '+row.slot);
   save.onclick=()=>row.empty?run('save',row):ask('save',row);
   load.onclick=()=>ask('load',row);
   list.append(item);
  }
  info(!game?'从手动存档继续航行。请在游戏中保存进度。':port?'已停靠'+DeckPassage.byId(port).name+'。手动存档独立保留。':'仅在港口或靠岛停稳下锚后可存档。');
 }
 function run(action,row){
  const port=place();
  const result=action==='save'?(port?manual.save(row.slot,port,game.checkpoint):{ok:false,error:'请先在港口或岛屿停稳。'}):manual.load(row.slot);
  if(action==='load'&&result.ok){DeckTitle.recover();return;}
  showTab('records');
  if(!result.ok){info(result.error,true);return;}
  info('已保存至手动档位 0'+row.slot+'，自动存档未改动。');
 }
 function ask(action,row){
  confirm=()=>run(action,row);
  const save=action==='save',card=$('settings-ask');
  $('settings-slots').hidden=true;card.hidden=false;
  card.querySelector('h3').textContent=(save?'覆盖':'读取')+'手动存档 0'+row.slot+'？';
  card.querySelector('p').textContent=save?'将替换这个位置原有的记录，其他存档不受影响。':
   '回到'+row.portName+'的第 '+row.day+' 天。当前未保存的进度将丢失。';
  $('settings-confirm').textContent=save?'确认覆盖':'确认读档';
  info(row.valid?row.shipName+' · '+row.gold+' 金 · '+shortTime(row.savedAt):row.error);
  $('settings-cancel').focus();
 }
 function showTab(next){
  if(next==='profile'&&DeckSceneLab.preview)next='general';
  confirm=null;tab=next;
  $('settings-ask').hidden=true;
  $('settings-general').setAttribute('aria-pressed',String(next==='general'));
  $('settings-records').setAttribute('aria-pressed',String(next==='records'));
  $('settings-profile').setAttribute('aria-pressed',String(next==='profile'));
  $('settings-player').hidden=next!=='profile';
  $('settings-prefs').hidden=next!=='general';
  $('settings-slots').hidden=next!=='records';
  if(tab==='profile')DeckProfileView.settings(info);
  else if(tab==='records')drawSlots();else{sync();hint();}
  dialog.querySelector('.st-scroll').scrollTop=0;
 }
 function open(next='general'){
  if(dialog.open)return;
  previous=document.activeElement;game?.clear();showTab(next);
  dialog.showModal();$('settings-'+tab).focus({preventScroll:true});
 }
 DeckProfileView.mount();
 $('settings-profile').onclick=()=>showTab('profile');
 $('settings-general').onclick=()=>showTab('general');
 $('settings-records').onclick=()=>showTab('records');
 $('settings-confirm').onclick=()=>confirm?.();
 $('settings-cancel').onclick=()=>showTab('records');
 $('settings-close').onclick=()=>dialog.close();
 dialog.addEventListener('cancel',e=>{if(confirm){e.preventDefault();showTab('records');}});
 dialog.addEventListener('close',()=>{confirm=null;previous?.focus({preventScroll:true});});
 const gear='<svg viewBox="0 0 32 32" width="24" height="24" aria-hidden="true"><g fill="none" stroke="currentColor"><circle cx="16" cy="16" r="10" stroke-width="4"/><circle cx="16" cy="16" r="4" stroke-width="2.6"/><path d="M16 1v5m0 20v5M1 16h5m20 0h5M5.4 5.4 9 9m14 14 3.6 3.6m-21.2 0L9 23M23 9l3.6-3.6" stroke-width="4.5"/></g></svg>';
 for(const id of ['title-settings','game-settings']){
  const button=$(id);
  button.innerHTML=gear+(id==='title-settings'?'<span>设置</span>':'');
  button.onclick=()=>open();
 }
 const debug=$('debug-toggle'),gearButton=$('game-settings');
 function attach(api){
  game=api;
  if(DeckSceneLab.scenario==='pvp')return;
  gearButton.hidden=false;
  if(!window.CSS?.supports('anchor-name','--debug')||!CSS.supports('left','anchor(right)')){
   const adjust=()=>{const r=debug.getBoundingClientRect();gearButton.style.left=(r.right+6)+'px';gearButton.style.top=r.top+'px';};
   adjust();addEventListener('resize',adjust);
   new MutationObserver(adjust).observe(document.body,{attributes:true,attributeFilter:['class','data-fte','data-fleet']});
  }
 }
 return {attach,open,ratio,get active(){return dialog.open}};
})();
