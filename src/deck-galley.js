/* One incident on the first independent voyage. The alarm and the crew
   share the same fire id, even if another fire starts later in the hold. */
window.DeckGalley=function({fte,motion,ports,damage,monitor,living,orders,kraken,flood,journal,sim,tasks,fold,clearInput,getView,inspect,restore,remember}){
 const $=id=>document.getElementById(id),s=motion.state,guide=fte.guide;
 const alarmAt=30,drill=$('galley-drill'),sandbox=new URLSearchParams(location.search).has('sandbox');
 const state={phase:'waiting',elapsed:0,fire:null,burning:0};
 const clip=document.createElement('dialog'),art=DeckCinematicArt.galleyCG;
 clip.id='galley-cg';clip.setAttribute('aria-labelledby','galley-title');
 clip.innerHTML='<img><div><section><small>底舱 · 厨房</small><h2 id="galley-title">厨房失火！</h2><p></p></section><button id="galley-start">查看火情 →</button></div>';
 clip.querySelector('p').textContent='米娅　'+DeckFirstStory.text.galley;
 const image=clip.querySelector('img');image.alt=art.alt;
 const note=document.createElement('aside');note.id='galley-guide';note.hidden=true;
 note.innerHTML='<span role="status"></span><span id="galley-clock" hidden><b></b><progress max="1" value="0" aria-label="扑火进度"></progress></span><button id="galley-skip">跳过引导</button>';
 const timer=note.querySelector('#galley-clock'),work=timer.querySelector('progress');
 document.body.append(clip,note);
 const room=document.createElement('button');room.id='galley-room';room.hidden=true;
 room.setAttribute('aria-label','厨房着火，查看底舱');room.title='厨房着火 · 查看底舱';
 const canvas=$('monitor-canvas'),wrap=document.createElement('div');
 wrap.id='monitor-map';canvas.before(wrap);wrap.append(canvas,room);
 Object.assign(room.style,monitor.roomStyle('厨房'));
 let initial,repeat=false;
 const open=()=>!$('monitor').classList.contains('folded');
 const active=()=>!['waiting','done'].includes(state.phase);
 const holding=()=>['cg','preview','room'].includes(state.phase);
 const serious=()=>ports.inBattle()||orders.state.battle||kraken.active()||flood.sinking;
 const sailing=()=>!fte.active()&&ports.state.phase==='sailing'&&!s.docked&&s.shipId!=='cutter2';
 const busy=()=>serious()||damage.state.fires||living.fishing.stats.active||
   living.routine.social.state.active?.captain||document.querySelector('dialog[open]');
 function finish(){
  state.phase='done';
  note.hidden=room.hidden=true;guide.clear();clip.close();
  if(!repeat){fte.state.galleyDone=true;remember();}
 }
 function show(replaying=false){
  repeat=replaying;state.fire=null;state.burning=0;
  initial={...getView(),preview:open()};
  clearInput();guide.clear();fold('helm',true);
  state.phase='cg';image.src=art.src;clip.showModal();
 }
 // A completed lesson is persistent. Let players revisit the full sequence
 // without resetting the account or changing the departure checkpoint.
 drill.onclick=()=>{
  if(active()||!sailing()||busy())return;
  $('debug-close').click();
  show(true);
 };
 function next(){
  if(state.phase!=='cg')return;
  clip.close();state.fire=damage.igniteGalley();
  if(!state.fire){finish();return;}
  state.phase='preview';
  journal.record('灶台旁冒起浓烟，厨房失火。','ship');
  draw();
 }
 $('galley-start').onclick=next;
 clip.oncancel=e=>{e.preventDefault();next()};
 function returnView(){
  restore(initial);
  fold('monitor',!initial.preview);
 }
 $('galley-skip').onclick=()=>{
  if(getView().inspecting)returnView();
  else if(holding())fold('monitor',!initial.preview);
  finish();
 };
 room.onclick=()=>{
  if(state.phase!=='room')return;
  room.hidden=true;state.phase='watch';guide.clear();fold('monitor',true);
  inspect();draw();
 };
 function tick(dt){
  if(state.phase==='done')return;
  if(state.phase==='waiting'){
   if(fte.state.galleyDone){state.phase='done';return;}
   if(!sailing()||fte.state.stage==='off'&&sandbox)return;
   const meeting=living.routine.state.meeting;
   // A timed-out departure vote hands off to the fire lesson even at anchor.
   // Assembly and travel overlap, so credit the longer interval only once.
   const timedOut=meeting.kind==='departure'&&meeting.phase==='done'&&meeting.remaining===0&&!meeting.eventResult;
   if(timedOut)state.elapsed=Math.max(state.elapsed,meeting.elapsed||0);
   if(timedOut||(!s.anchored&&s.speed>=.7))state.elapsed=Math.min(alarmAt,state.elapsed+dt);
   if(state.elapsed<alarmAt-1e-6)return;
   if(meeting.phase==='open')return;
   if(meeting.phase==='done'&&$('morning-dialogue')?.open)living.routine.foldMeeting();
   if(busy())return;
   show();
  }else if(state.phase==='watch'){
   const fire=damage.state.firePoints.find(f=>f.id===state.fire);
   if(fire)state.burning=fire.age;
   else{state.phase='return';journal.record('厨房的明火已经扑灭。米娅　'+DeckFirstStory.text.fireDone,'ship');}
  }
 }
 function draw(){
  if(!$('debug').hidden){
   const waiting=state.phase==='waiting'&&fte.state.stage==='done'&&!fte.state.galleyDone;
   const text=waiting?'首航厨房失火 · '+(state.elapsed>=alarmAt-1e-6?'等待空闲':Math.ceil(alarmAt-state.elapsed)+' 秒'):'厨房失火演练';
   if(drill.textContent!==text)drill.textContent=text;
   drill.disabled=waiting||active()||!sailing()||!!busy()||living.routine.state.meeting.phase==='open';
  }
  if(!active())return false;
  if(state.phase==='cg')return true;
  if(s.docked||serious()){finish();return false;}
  if(holding())state.phase=open()?'room':'preview';
  const watching=state.phase==='watch',back=state.phase==='return';
  const view=getView();
  // A player who already went back to the original view needn't click twice.
  if(back&&((view.mode===initial.mode&&!view.inspecting)||(!journal.state.target&&s.speed<.7))){finish();return false;}
  room.hidden=state.phase!=='room';
  const worker=tasks.findIndex(t=>t.kind==='fire'&&t.targetId===state.fire);
  const action=worker===-1?'船员正在赶往厨房':sim.crew[worker].name+(tasks[worker].working?'正在扑火':'正在赶往厨房');
  timer.hidden=!watching;
  if(watching){
   const label='已燃烧 '+Math.floor(state.burning)+' 秒';
   if(timer.firstChild.textContent!==label)timer.firstChild.textContent=label;
   work.value=worker<0?0:tasks[worker].progress||0;
  }
  const line=state.phase==='preview'?'打开右上角的船舱预览，查找火点':
   state.phase==='room'?'点击预览中起火的厨房，进入底舱':
   watching?action:initial.mode==='ship'?'火已扑灭！点击全船，返回航行视角':'火已扑灭！点击高亮按钮，返回原视角';
  if(note.firstChild.textContent!==line)note.firstChild.textContent=line;
  note.hidden=!!document.querySelector('dialog[open]');
  $('galley-skip').hidden=back;
  if(note.hidden||watching)guide.clear();
  else guide.point([back?'#layers [data-view="'+initial.mode+'"]':room.hidden?'#preview-open':'#galley-room']);
  return true;
 }
 function returningTo(next){
  if(next!==initial?.mode)return false;
  if(state.phase!=='return'&&!(state.phase==='watch'&&getView().inspecting))return false;
  returnView();
  if(state.phase==='return')finish();
  return true;
 }
 return {state,active,holding,tick,draw,returningTo};
};
