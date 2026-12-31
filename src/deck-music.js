/* The music button opens a non-modal shipboard menu. A checkmark allows
   voluntary performances. Tapping the name also requests the next tune. */
window.DeckMusic=({sim,tasks,routine,locate,isFollowing,button,unlock,mute,audio})=>{
 const {names,kinds}=DeckRecital,key='ayeaye.recital.v1';
 let prefs={};
 try{prefs=JSON.parse(localStorage.getItem(key))||{}}catch{}
 const player=DeckRecital.mixer(DeckAudioData);
 const recital=DeckRecital.create({sim,tasks,routine,stations:DeckInstruments.stations,player,prefs,
  save:p=>{try{localStorage.setItem(key,JSON.stringify(p))}catch{}}});
 const panel=document.createElement('section'),s=recital.state;
 panel.id='music-panel';panel.hidden=true;panel.setAttribute('aria-label','船上演奏');
 const icons={
  piano:'<rect x="2" y="4" width="24" height="19" rx="2"/><path d="M2 10h24M7 10v13m5-13v13m5-13v13m5-13v13"/><path stroke-width="3" d="M7 11v5m5-5v5m10-5v5"/>',
  violin:'<path d="M10 12Q9 6 14 7L19 12Q20 17 14 16Q15 20 11 23Q6 25 3 19Q2 14 7 14ZM9 18L23 3M21 3l3 3M15 25L26 11"/>',
  guitar:'<path d="M9 11Q9 6 15 8L20 13Q22 19 16 19Q14 26 7 24Q1 22 3 16Q4 12 9 11ZM15 12L24 3M21 4L24 7"/><circle cx="12" cy="15" r="2.5"/>'
 };
 panel.innerHTML='<header>船上演奏<button id="music-close" aria-label="收起演奏菜单">×</button></header>'+
  '<div class="music-status" role="status"></div><button id="music-find">跟随演奏者</button>'+
  '<div class="music-hint">点奏可排下一曲　勾选乐器随机接奏</div>'+
  kinds.map(k=>'<div class="music-row" data-key="'+k+'"><button data-play="'+k+'"><svg viewBox="0 0 28 28" aria-hidden="true">'+icons[k]+'</svg><b>'+names[k]+'</b><small>'+DeckRecital.locations[k]+'</small></button><label><input type="checkbox" data-auto="'+k+'" aria-label="允许自发演奏'+names[k]+'"></label></div>').join('')+
  kinds.map(k=>'<label class="music-sheet">'+names[k]+'曲<select id="music-'+(k==='piano'?'sheet':k)+'" data-score="'+k+'" aria-label="'+names[k]+'曲"></select></label>').join('')+
  '<div class="music-bar"><button id="music-stop">取消演奏</button><button id="music-mute"></button></div>'+
  '<details><summary>自选本地曲目<span> · 《The Crave》需导入音频</span></summary><div class="music-files"><select aria-label="演奏乐器">'+kinds.map(k=>'<option value="'+k+'">'+names[k]+'</option>').join('')+'</select><button id="music-import">选曲并演奏</button></div><input type="file" accept="audio/*,.mp3,.wav,.m4a" hidden><small role="status">请选择可播放的音频，仅本次游戏使用，不上传文件。</small></details>';
 document.body.append(panel);
 const el=q=>panel.querySelector(q),status=el('.music-status'),find=el('#music-find');
 button.setAttribute('aria-controls',panel.id);
 function show(open){
  panel.hidden=!open;
  button.setAttribute('aria-expanded',String(open));
  if(open){const rect=button.getBoundingClientRect();panel.style.setProperty('--music-top',Math.max(8,Math.min(rect.bottom+6,innerHeight-507))+'px');paint();}
 }
 let available=false,followInvite=null,watch=null;
 function paint(){
  if(panel.hidden)return;
  for(const k of kinds){
   el('[data-auto="'+k+'"]').checked=s.allowed[k];
   el('[data-play="'+k+'"]').setAttribute('aria-pressed',String(s.kind===k||s.pending===k));
  }
  find.hidden=s.id===null||!available||s.boss;
  let label=s.notice||'只听环境声';
  if(s.kind)label=sim.crew[s.id].name+' · '+(s.phase==='walking'?'正前往'+names[s.kind]:s.boss?'迎战 · '+s.title:'正在演奏《'+s.title+'》');
  if(s.pending)label=(s.kind?label+' · 下一曲':available?'等待空闲船员 · ':'出海后演奏 · ')+names[s.pending];
  if(status.textContent!==label)status.textContent=label;
  const caption=audio.enabled?'全部静音':'开启声音';
  if(el('#music-mute').textContent!==caption)el('#music-mute').textContent=caption;
 }
 button.title='声音与船上演奏';button.setAttribute('aria-label',button.title);
 button.onclick=()=>{unlock().catch(()=>{});show(panel.hidden);};
 el('#music-close').onclick=()=>show(false);
 find.onclick=()=>{if(s.id!==null){watch=s.id;locate(s.id);}show(false);};
 el('#music-mute').onclick=()=>{mute();paint();};
 const file=el('input[type=file]'),hint=el('details small'),defaultHint=hint.textContent;
 function renderScores(){
  el('summary span').hidden=player.scores.piano.has('the-crave')||player.scores.piano.get('local')==='The Crave';
  const labels={'la-campanella':'李斯特《钟》 · 4分11秒',lawrence:'圣诞快乐，劳伦斯先生 · 4分47秒','the-crave':'The Crave · 1分47秒','violin-cove':'月湾小舞曲 · 1分00秒','guitar-tide':'潮落以后 · 1分14秒'};
  for(const k of kinds){
   const sheet=el('[data-score="'+k+'"]');
   sheet.replaceChildren();
   for(const [key,name] of player.scores[k])sheet.add(new Option(key==='local'?name+' · 本地':labels[key]||name,key));
   sheet.value=player.chosen[k];
  }
 }
 renderScores();
 let probe=null;
 function clearProbe(){
  hint.textContent=defaultHint;
  if(!probe)return;
  probe.oncanplay=probe.onerror=null;
  URL.revokeObjectURL(probe.src);
  probe.removeAttribute('src');probe.load();probe=null;
 }
 el('#music-stop').onclick=()=>{clearProbe();recital.cancel();paint();};
 for(const k of kinds){
  el('[data-auto="'+k+'"]').onchange=e=>{clearProbe();recital.setAllowed(k,e.target.checked);paint();};
  el('[data-play="'+k+'"]').onclick=()=>{clearProbe();recital.request(k);paint();};
  el('[data-score="'+k+'"]').onchange=e=>{clearProbe();player.select(k,e.target.value);recital.request(k);paint();};
 }
 el('#music-import').onclick=()=>file.click();
 file.onchange=()=>{
  const track=file.files[0];if(!track)return;
  file.value='';clearProbe();
  const k=el('.music-files select').value;
  if(/\.ncm$/i.test(track.name)){hint.textContent='无法播放 NCM，请选择可直接播放的 MP3、WAV 或 M4A。';return;}
  // Validate before replacing a playable file or calling a crew member.
  hint.textContent='正在检查音频…';
  probe=new Audio();
  probe.oncanplay=()=>{
   clearProbe();player.attach(k,track);
   renderScores();
   recital.request(k);paint();
  };
  probe.onerror=()=>{clearProbe();hint.textContent='无法读取音频，请检查文件或换用 MP3、WAV 或 M4A。';};
  probe.preload='auto';probe.src=URL.createObjectURL(track);
 };
 document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!button.contains(e.target))show(false);},true);
 document.addEventListener('keydown',e=>{if(!panel.hidden&&e.key==='Escape'){e.stopImmediatePropagation();show(false);button.focus();}},true);
 window.addEventListener('resize',()=>{if(!panel.hidden)show(true);});
 show(false);
 // Instrument performances use HTML media independently of the WebAudio bus.
 function syncOutput(){player.setOutput(audio.enabled?audio.volume:0);paint();}
 window.addEventListener('deck-audio-change',syncOutput);
 syncOutput();
 return {...recital,player,
  // Only a direct rehearsal link asks for this. The normal menu still
  // waits for the player to explicitly choose the follow camera.
  preview(kind){
   show(true);
   el('[data-play="'+kind+'"]').addEventListener('click',()=>{
    unlock().catch(()=>{});
    followInvite=kind;
   },{once:true});
  },
  update(dt,env){
  available=env.available;
  recital.tick(dt,panel.hidden||s.kind||s.completed?env:{...env,calm:false});
  if(watch!==null){
   if(!isFollowing(watch)||s.id===null||s.boss)watch=null;
   else if(watch!==s.id){watch=s.id;locate(s.id);}
  }
  if(followInvite){
   if(panel.hidden||s.kind&&s.kind!==followInvite||!s.kind&&!s.pending)followInvite=null;
   else if(s.kind===followInvite&&s.id!==null){
    followInvite=null;watch=s.id;locate(s.id);show(false);
   }
  }
  if(!panel.hidden&&!button.getClientRects().length)show(false);
  paint();
 }};
};
