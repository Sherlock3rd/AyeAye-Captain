/* The bridge cannot be recruited for ship repairs. Either officer can
 * still be a patient. Keep the position and first-aid clock on the
 * actual task so a checkpoint can resume a carry or a dressing. */
(function(root){
'use strict';
const dressing=6,prolonged=18;
function victim(s){
 const buddy=s.crew?.id;
 if(s.victimId===6||s.victimId!=null&&s.victimId===buddy)return s.victimId;
 return s.crew?.adrift&&!s.captain?.adrift?buddy??6:6;
}
function create(sim,state,pay,moored=()=>false,woundCrew=()=>false){
 const officer=()=>state.tasks[7]?.dive?7:6;
 const patient={get c(){return sim.crew[officer()];},get ui(){return state.tasks[officer()];},get where(){return this.ui.dive.where;}};
 const active=()=>!!patient.ui?.injured&&!!patient.ui.dive;
 const waiting=()=>active()&&!patient.ui.dive.cutter&&!state.transports.some(t=>t.patient===patient.c.id);
 const medic=member=>(member.profession||member.role)==='medic';
 const alive=member=>member&&!member.dead&&!member.ashore&&!state.tasks[member.id]?.dead;
 function hold(){
  const {c,ui}=patient;
  Object.assign(c,ui.dive.where);
  if(c.path.length)c.path=[];
  c.moving=c.climbing=false;c.ordered=true;
 }
 function wound(session,landing){
  const id=victim(session),c=sim.crew[id],ui=state.tasks[id];
  if(!session.emergency||!ui||!alive(c)||ui.injured)return false;
  if(id!==6&&id!==7)return woundCrew(id);
  const cutter=session.shipId==='cutter2';
  const post={deck:c.deck,x:c.x,y:c.y,z:c.z};
  const where=id===7&&landing?landing:post;
  Object.assign(ui,{kind:'injured',injured:true,working:false,action:'潜水遇险',progress:0,
   reason:cutter?id===7?'等待船长急救':'等待大副急救':'等待船医救治',targetId:null,...where,
   dive:{where,cutter,elapsed:0,...(id===7?{post}:{})}});
  hold();
  return true;
 }
 function clear(){
  const {c,ui}=patient;
  if(!ui?.dive)return;
  if(ui.dive.post)Object.assign(c,ui.dive.post);
  delete ui.dive;delete ui.transport;
  Object.assign(ui,{kind:'bridge',injured:false,working:false,action:'待命',reason:'等待指令',
   progress:0,targetId:null,deck:c.deck,x:c.x,y:c.y,z:c.z});
  sim.release(c.id);
 }
 // If a ship carries a doctor, keep their place even when they are
 // treating another injury. Ordinary ships can also sail without one.
 function canLead(member){
  if(!alive(member))return false;
  return medic(member)||!sim.crew.some(other=>alive(other)&&!state.tasks[other.id].injured&&medic(other));
 }
 function dress(clock,by,ui=patient.ui){
  const fallback=ui.dive.cutter||moored();
  const dry=clock.elapsed>=dressing&&!pay('rum',-1,'伤员包扎');
  if(clock.elapsed>=dressing&&!dry)return true;
  // Time waiting for supplies at sea is not time spent giving extended
  // first aid in port, where an injured captain cannot visit the market.
  if(dry&&!fallback)clock.elapsed=dressing;
  ui.progress=Math.min(1,clock.elapsed/(dry&&fallback?prolonged:dressing));
  ui.reason=dry?fallback?by+'持续急救 · 缺少治疗用酒':'缺少治疗用酒':by+'正在包扎';
  return dry&&fallback&&clock.elapsed>=prolonged;
 }
 function update(dt){
  if(!active())return;
  const {c,ui}=patient;
  hold();
  if(!state.enabled){ui.reason='自主救援已暂停';return;}
  if(!ui.dive.cutter){
   if(waiting()){delete ui.transport;ui.reason='等待船医救治';ui.progress=0;}
   return;
  }
  // The cutter needs both officers to get underway. Whoever climbed
  // the ladder must treat their partner at the rail before sailing.
  const mate=sim.crew[c.id===7?6:7];
  if(!alive(mate)||state.tasks[mate.id].injured||mate.portAway){ui.reason=c.id===7?'等待船长急救':'等待大副急救';return;}
  ui.dive.elapsed+=dt;
  if(dress(ui.dive,mate.name))clear();
 }
 return {patient,active,waiting,canLead,wound,clear,dress,update,victim};
}
const api={create,victim};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.DeckDiveRescue=api;
})(typeof window==='undefined'?globalThis:window);
