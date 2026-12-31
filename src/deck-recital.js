/* One real sailor owns the station. Song completion is driven by audio,
   independent of voyage speed, rendering rate and the simulation clock. */
(function(root){
'use strict';
const names={piano:'钢琴',violin:'小提琴',guitar:'吉他'},kinds=Object.keys(names);
const locations={piano:'甲板 · 船长室门外',violin:'甲板中央',guitar:'前甲板'};
const tunes={piano:'舷窗晨光',violin:'水手的圆舞',guitar:'远港来信'};
const battles={piano:'破晓齐射',violin:'穿越浪尖',guitar:'迎风突围'};
function create({sim,tasks,routine,stations,player,save=()=>{},prefs={},random=Math.random}){
 const allowed=Object.fromEntries(kinds.map(k=>[k,prefs[k]!==false]));
 const state={allowed,id:null,kind:null,phase:'idle',pending:null,boss:false,title:'',completed:0,notice:''};
 // Only the first volunteer waits for ordinary sailing and an audio unlock.
 const firstDelay=3;
 let timer=firstDelay,job=null,plan=null;
 const pick=list=>list[Math.floor(random()*list.length)];
 const automaticKind=()=>pick(kinds.filter(k=>allowed[k]));
 function lost(slot){
  const {c,path}=slot;
  return c.dead||c.ashore||c.portAway||tasks[c.id].injured||c.path!==path;
 }
 function dismiss(slot){
  const {c}=slot,t=tasks[c.id];
  delete c.recital;
  if(t.kind==='recital')Object.assign(t,{kind:'patrol',working:false,action:'自主巡视',reason:'岗位值守',progress:0});
  if(!lost(slot))sim.release(c.id);
 }
 function clearPlan(){
  if(plan?.next)dismiss(plan.next);
  plan=null;
 }
 function release(completed=false){
  clearPlan();
  if(job){
   dismiss(job);
   if(completed)state.completed++;
   player.stop();
  }
  job=null;timer=completed?0:firstDelay;
  Object.assign(state,{id:null,kind:null,phase:'idle',boss:false,title:''});
 }
 function setAllowed(kind,on){
  if(!kinds.includes(kind))return;
  if(!on&&plan?.kind===kind)clearPlan();
  allowed[kind]=!!on;
  if(!on&&state.pending===kind)state.pending=null;
  if(!on&&state.kind===kind)release();
  save(allowed);
 }
 function cancel(){
  for(const k of kinds)allowed[k]=false;
  state.pending=null;state.notice='';release();save(allowed);
 }
 function request(k){
  if(!kinds.includes(k))return;
  if(plan&&plan.kind!==k)clearPlan();
  setAllowed(k,true);
  state.notice='';
  state.pending=k;
 }
 function book(k,automatic){
  const desk=stations[k];
  // A replacement must wait until the previous player clears the side aisle.
  if(k==='piano'&&sim.crew.some(c=>!c.ashore&&!c.portAway&&(sim.byPiano?.(c)||sim.pianoLanding?.(c))))return false;
  // Only interrupt an ordinary walk or light housework. Never a watch,
  // medical duty, a climbing animation, the pilot or the captain.
  const willing=c=>{
   const t=tasks[c.id],j=routine.jobs.get(c.id);
   return t&&c.id!==6&&c.id!==7&&!c.dead&&!c.ashore&&!c.portAway&&!c.shipReserve&&
    !c.captainOrder&&!c.lookoutDuty&&!c.aerialReturn&&!c.climbing&&!c.petInteraction&&
    // A route rehearsal inherits the dock's stationary hold (ordered only).
    // Real orders set autonomousOrder explicitly false, even after arrival.
    !(automatic&&c.ordered&&(c.autonomousOrder===false||!c.autonomousOrder&&(c.moving||c.path.length)))&&
    !t.injured&&!t.transport&&!t.dive&&!c.recital&&
    (!j&&!t.working&&['patrol','idle','manual'].includes(t.kind)||
      j&&!j.social&&!j.relief&&!j.mast&&['deck','clothes','flag','inventory'].includes(j.kind));
  };
  const cost=c=>Math.abs(c.x-desk.x)+Math.abs(c.z-desk.z)+130*Math.abs(c.deck);
  const hands=sim.crew.filter(willing).sort((a,b)=>cost(a)-cost(b));
  // Draw from nearby volunteers so the next passage starts promptly.
  if(automatic&&hands.length>1){
   const i=Math.floor(random()*Math.min(hands.length,3));
   [hands[0],hands[i]]=[hands[i],hands[0]];
  }
  for(const c of hands){
   routine.cancel(c.id);
   if(c.aerialReturn)continue;
   c.recital=k;
   const goal=sim.order(c.id,desk.deck,desk.x,desk.z,{autonomous:true,recital:true,berth:true});
   if(!goal){delete c.recital;continue;}
   return {c,desk,path:c.path,normalDone:false,automatic};
  }
  return null;
 }
 function assign(k,next){
  job=next;
  Object.assign(state,{kind:k,id:job.c.id,phase:'walking',pending:null,notice:''});
 }
 function start(){
  state.phase='playing';
  job.normalDone=false;
  player.start(state.kind,{automatic:job.automatic});
 }
 // Send the next musician ahead using remaining audio time, never game time.
 // Only the active player holds an instrument. A boss frees the waiting hand.
 function prepare(env){
  if(env.paused||!env.unlocked)return;
  if(env.boss||!env.calm||!env.available){clearPlan();return;}
  if(plan?.next&&lost(plan.next))clearPlan();
  if(plan||!(player.remaining?.()<=12))return;
  const kind=state.pending||automaticKind();
  if(!kind)return;
  const next=kind!==state.kind?book(kind,!state.pending):null;
  plan={kind,next};
  if(next)Object.assign(tasks[next.c.id],{kind:'recital',action:'准备接奏'+names[kind],
   reason:locations[kind],working:false,targetId:null,progress:0});
 }
 function encore(env){
  const automatic=!state.pending;
  const k=state.pending||(env.calm&&(plan?.kind||automaticKind()));
  if(!k||!env.available||!env.unlocked){release(true);return;}
  // A lone volunteer can continue if all the other hands are working.
  const next=k!==state.kind&&(plan?.next||book(k,automatic));
  plan=null;
  if(next){
   next.automatic=automatic;
   release(true);assign(k,next);return;
  }
  if(k!==state.kind&&!automatic){release(true);return;}
  state.completed++;
  state.pending=null;
  job.automatic=automatic;
  start();
 }
 function tick(dt,env){
  if(env.reset){state.pending=null;release();return;}
  if(!job){
   if(!env.available||!env.unlocked||env.paused)return;
   const automatic=!state.pending;
   if(automatic){
    if(!env.calm||env.boss||!kinds.some(k=>allowed[k]))return;
    timer-=dt;
    if(timer>0)return;
   }
   const k=state.pending||automaticKind();
   const next=book(k,automatic);
   if(!next){timer=.5;return;}
   assign(k,next);
  }
  if(lost(job)){release();return;}
  const {c,desk}=job;
  if(state.phase==='walking'&&!c.moving&&c.deck===desk.deck&&Math.hypot(c.x-desk.x,c.z-desk.z)<1){
   start();
  }
  if(state.phase==='playing'){
   if(player.failed()){release();state.notice='乐曲加载失败，请重新点选';return;}
   state.boss=!!env.boss;
   prepare(env);
   job.normalDone=job.normalDone||player.done();
   if(!state.boss&&job.normalDone&&!env.paused){
    encore(env);
    if(!job)return;
    if(job.c!==c){tick(0,env);return;}
   }
   player.mix(state.boss,env.paused,env.volume);
   state.title=state.boss?battles[state.kind]:player.title()||tunes[state.kind];
  }
  Object.assign(tasks[c.id],{kind:'recital',action:(state.phase==='walking'?'前往':'演奏')+names[state.kind],
   reason:state.title||locations[state.kind],working:state.phase==='playing',targetId:null,progress:player.progress()});
 }
 return {state,request,cancel,setAllowed,tick};
}
// Keep the normal take at its exact sample position during a boss encounter.
// The second take is preloaded on arrival and looped for the whole fight.
function mixer(bank,random=Math.random){
 let normal,boss,failed=false,last=0,level=0,title='',active=0;
 let output=1,sceneVolume=0;
 const custom={},starting=new WeakSet();
 const scores={
  piano:new Map([['piano',tunes.piano],['la-campanella','钟'],['lawrence','圣诞快乐，劳伦斯先生'],['the-crave','The Crave']]),
  violin:new Map([['violin-cove','月湾小舞曲'],['violin',tunes.violin]]),
  guitar:new Map([['guitar-tide','潮落以后'],['guitar',tunes.guitar]])
 };
 // Keep each manual choice separate from voluntary rotations and local files.
 const chosen={},rotation={},previous={};
 for(const k of kinds){
  for(const key of scores[k].keys())if(!bank[key])scores[k].delete(key);
  rotation[k]=Array.from(scores[k].keys());
  chosen[k]=rotation[k][0];
 }
 let playingUrl=null;
 function stop(){
  for(const a of [normal,boss])if(a){a.onerror=null;a.pause();a.removeAttribute('src');a.load();}
  if(playingUrl){URL.revokeObjectURL(playingUrl);playingUrl=null;}
  normal=boss=null;active++;failed=false;level=sceneVolume=0;
 }
 function start(k,{automatic=false}={}){
  stop();
  const queue=rotation[k];
  const choices=queue.length>1?queue.filter(key=>key!==previous[k]):queue;
  const piece=automatic?choices[Math.floor(random()*choices.length)]:chosen[k];
  const local=piece==='local'?custom[k]:null;
  previous[k]=piece;
  // Keep the playing file alive even if a different score is queued.
  if(local)playingUrl=URL.createObjectURL(local.file);
  normal=new Audio(playingUrl||bank[piece]);boss=new Audio(bank[k+'-boss']);
  title=local?.name||scores[k].get(piece)||tunes[k];boss.loop=true;
  normal.volume=boss.volume=0;normal.muted=boss.muted=output===0;last=performance.now();
  for(const a of [normal,boss]){
   a.preload='auto';a.onerror=()=>{failed=true;};a.load();
  }
 }
 function play(a){
  if(!a.paused||a.ended||starting.has(a))return;
  const token=active;starting.add(a);
  a.play().catch(e=>{if(active===token&&e.name!=='AbortError')failed=true;}).finally(()=>starting.delete(a));
 }
 // Master changes apply immediately to both sides of an existing crossfade,
 // even if simulation frames are suspended. Never start a take from here.
 function applyLevels(target){
  if(!normal)return;
  const volume=sceneVolume*output;
  for(const [a,gain] of [[normal,Math.cos(level*Math.PI/2)],[boss,Math.sin(level*Math.PI/2)]]){
   a.volume=volume*gain;
   if(a.muted!==(volume===0))a.muted=volume===0;
   if(target&&gain<.00001&&a!==target)a.pause();
  }
 }
 function setOutput(value){output=value;applyLevels();}
 function mix(fight,paused,volume){
  const now=performance.now(),step=Math.min(.2,(now-last)/1000)/.62;last=now;
  if(paused){normal.pause();boss.pause();return;}
  const target=fight?boss:normal;
  play(target);
  if(!target.paused&&target.readyState>=2)level=fight?Math.min(1,level+step):Math.max(0,level-step);
  sceneVolume=volume;applyLevels(target);
 }
 function select(k,key){
  if(scores[k]?.has(key))chosen[k]=key;
 }
 function attach(k,file){
  if(!kinds.includes(k)||!file)return;
  let name=file.name.replace(/\.[^.]+$/,'');
  if(k==='piano'){
   if(/(?:^|\s*[-–—]\s*)the[ _-]+crave$/i.test(name.trim()))name='The Crave';
  }
  scores[k].set('local',name);
  chosen[k]='local';
  custom[k]={file,name};
 }
 return {start,mix,setOutput,stop,attach,select,scores,chosen,mixHidden(){normal?.pause();boss?.pause()},title:()=>title,failed:()=>failed,done:()=>!!normal?.ended,
  remaining:()=>normal?.duration?normal.duration-normal.currentTime:Infinity,
  progress:()=>normal?.duration?normal.currentTime/normal.duration:0,
  get levels(){return [normal,boss].map(a=>a&&!a.paused?a.volume:0)}};
}
const api={create,mixer,names,kinds,locations};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckRecital=api;
})(typeof window!=='undefined'?window:globalThis);
