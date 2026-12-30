/* One real sailor owns the station. Song completion is driven by audio,
   independent of voyage speed, rendering rate and the simulation clock. */
(function(root){
'use strict';
const names={piano:'钢琴',violin:'小提琴',guitar:'吉他'},kinds=Object.keys(names);
const tunes={piano:'舷窗晨光',violin:'水手的圆舞',guitar:'远港来信'};
const battles={piano:'破晓齐射',violin:'穿越浪尖',guitar:'迎风突围'};
function create({sim,tasks,routine,stations,player,save=()=>{},prefs={},random=Math.random}){
 const allowed=Object.fromEntries(kinds.map(k=>[k,prefs[k]!==false]));
 const state={allowed,id:null,kind:null,phase:'idle',pending:null,boss:false,title:'',completed:0,notice:''};
 // Wait for a few seconds of ordinary, audible sailing, including after
 // restoring a checkpoint. A full intermission belongs after a performance.
 const firstDelay=3;
 let timer=firstDelay,last=null,lastKind=null,job=null;
 function release(completed=false){
  if(job){
   const c=job.c,t=tasks[c.id];
   delete c.recital;
   if(t.kind==='recital')Object.assign(t,{kind:'patrol',working:false,action:'自主巡视',reason:'岗位值守',progress:0});
   if(!c.dead&&!c.ashore&&!c.portAway&&!t.injured&&c.path===job.path)sim.release(c.id);
   last=c.id;lastKind=state.kind;
   if(completed)state.completed++;
   player.stop();
  }
  job=null;timer=completed?24+random()*24:firstDelay;
  Object.assign(state,{id:null,kind:null,phase:'idle',boss:false,title:''});
 }
 function setAllowed(kind,on){
  if(!kinds.includes(kind))return;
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
  setAllowed(k,true);
  state.notice='';
  state.pending=k;
 }
 function recruit(k,automatic=false){
  const desk=stations[k];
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
  const cost=c=>Math.abs(c.x-desk.x)+Math.abs(c.z-desk.z)+130*Math.abs(c.deck)+(last===c.id?500:0);
  for(const c of sim.crew.filter(willing).sort((a,b)=>cost(a)-cost(b))){
   routine.cancel(c.id);
   if(c.aerialReturn)continue;
   c.recital=k;
   const goal=sim.order(c.id,desk.deck,desk.x,desk.z,{autonomous:true,recital:true,berth:true});
   if(!goal){delete c.recital;continue;}
   job={c,desk,path:c.path,normalDone:false,automatic};
   Object.assign(state,{kind:k,id:c.id,phase:'walking',pending:null,notice:''});
   return true;
  }
  return false;
 }
 function tick(dt,env){
  if(env.reset){state.pending=null;release();return;}
  if(!job){
   if(!env.available||!env.unlocked||env.paused)return;
   if(!state.pending&&env.calm&&!env.boss){
    const list=kinds.filter(k=>allowed[k]);
    if(!list.length)return;
    timer-=dt;
    if(timer<=0){
     const choices=list.length>1?list.filter(k=>k!==lastKind):list;
     if(!recruit(choices[Math.floor(random()*choices.length)],true))timer=1.5;
    }
   }
   if(!job&&(!state.pending||!recruit(state.pending)))return;
  }
  const {c,desk}=job,t=tasks[c.id];
  if(c.dead||c.ashore||c.portAway||t.injured||c.path!==job.path){release();return;}
  if(state.phase==='walking'&&!c.moving&&c.deck===desk.deck&&Math.hypot(c.x-desk.x,c.z-desk.z)<1){
   state.phase='playing';
   player.start(state.kind,{automatic:job.automatic});
  }
  if(state.phase==='playing'){
   if(player.failed()){release();state.notice='乐曲加载失败，请重新点选';return;}
   state.boss=!!env.boss;
   job.normalDone=job.normalDone||player.done();
   if(!state.boss&&job.normalDone){release(true);return;}
   player.mix(state.boss,env.paused,env.volume);
   state.title=state.boss?battles[state.kind]:player.title()||tunes[state.kind];
  }
  Object.assign(t,{kind:'recital',action:(state.phase==='walking'?'前往':'演奏')+names[state.kind],
   reason:state.title||'船长室',working:state.phase==='playing',targetId:null,progress:player.progress()});
 }
 return {state,request,cancel,setAllowed,tick};
}
// Keep the normal take at its exact sample position during a boss encounter.
// The second take is preloaded on arrival and looped for the whole fight.
function mixer(bank){
 let normal,boss,failed=false,last=0,level=0,title='',active=0;
 const custom={},starting=new WeakSet();
 const scores={
  piano:new Map([['piano',tunes.piano],['la-campanella','钟'],['lawrence','圣诞快乐，劳伦斯先生'],['the-crave','The Crave']]),
  violin:new Map([['violin-cove','月湾小舞曲'],['violin',tunes.violin]]),
  guitar:new Map([['guitar-tide','潮落以后'],['guitar',tunes.guitar]])
 };
 // Keep each manual choice separate from voluntary rotations and local files.
 const chosen={},rotation={};
 for(const k of kinds){
  for(const key of scores[k].keys())if(!bank[key])scores[k].delete(key);
  rotation[k]=Array.from(scores[k].keys());
  chosen[k]=rotation[k][0];
 }
 let playingUrl=null;
 function stop(){
  for(const a of [normal,boss])if(a){a.onerror=null;a.pause();a.removeAttribute('src');a.load();}
  if(playingUrl){URL.revokeObjectURL(playingUrl);playingUrl=null;}
  normal=boss=null;active++;failed=false;level=0;
 }
 function start(k,{automatic=false}={}){
  stop();
  const queue=rotation[k];
  const piece=automatic?queue[0]:chosen[k];
  const local=piece==='local'?custom[k]:null;
  if(queue.length>1&&queue[0]===piece)queue.push(queue.shift());
  // Keep the playing file alive even if a different score is queued.
  if(local)playingUrl=URL.createObjectURL(local.file);
  normal=new Audio(playingUrl||bank[piece]);boss=new Audio(bank[k+'-boss']);
  title=local?.name||scores[k].get(piece)||tunes[k];boss.loop=true;
  normal.volume=boss.volume=0;last=performance.now();
  for(const a of [normal,boss]){
   a.preload='auto';a.onerror=()=>{failed=true;};a.load();
  }
 }
 function play(a){
  if(!a.paused||a.ended||starting.has(a))return;
  const token=active;starting.add(a);
  a.play().catch(e=>{if(active===token&&e.name!=='AbortError')failed=true;}).finally(()=>starting.delete(a));
 }
 function mix(fight,paused,volume){
  const now=performance.now(),step=Math.min(.2,(now-last)/1000)/.62;last=now;
  if(paused){normal.pause();boss.pause();return;}
  const target=fight?boss:normal;
  play(target);
  if(!target.paused&&target.readyState>=2)level=fight?Math.min(1,level+step):Math.max(0,level-step);
  for(const [a,gain] of [[normal,Math.cos(level*Math.PI/2)],[boss,Math.sin(level*Math.PI/2)]]){
   a.volume=volume*gain;
   if(gain<.00001&&a!==target)a.pause();
  }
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
 return {start,mix,stop,attach,select,scores,chosen,mixHidden(){normal?.pause();boss?.pause()},title:()=>title,failed:()=>failed,done:()=>!!normal?.ended,
  progress:()=>normal?.duration?normal.currentTime/normal.duration:0,
  get levels(){return [normal,boss].map(a=>a&&!a.paused?a.volume:0)}};
}
const api={create,mixer,names,kinds};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckRecital=api;
})(typeof window!=='undefined'?window:globalThis);
