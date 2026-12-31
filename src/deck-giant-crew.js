/* The sailors keep using the ship's route graph and yield to damage control. */
window.DeckGiantCrew=function(options){
 'use strict';
 const {giant,sim,sailors,tasks}=options;
 const k=giant.state,jobs=new Map(),state={stations:[],speaker:null,cheering:[]};
 const present=c=>c&&!c.recital&&!c.ashore&&!c.portAway&&!c.shipReserve&&!c.dead&&!tasks[c.id]?.injured&&!tasks[c.id]?.transport;
 const free=c=>present(c)&&c.id!==6&&c.id!==7&&!c.captainOrder&&!c.aerialReturn&&!c.lookoutDuty&&
   (['patrol','giantGun','idle'].includes(tasks[c.id]?.kind)||tasks[c.id]?.kind==='manual'&&c.autonomousOrder);
 let next=0,session=null;
 function release(id){
  const c=sim.crew[id];
  if(c.path===jobs.get(id).path&&c.autonomousOrder&&free(c))sim.release(id);
  if(tasks[id].kind==='giantGun')Object.assign(tasks[id],{kind:'patrol',action:'自主巡视',working:false,
   progress:0,targetId:null,reason:'回到原岗位'});
  jobs.delete(id);
 }
 function reset(){
  for(const id of jobs.keys())release(id);
  state.stations=[];state.speaker=null;state.cheering=[];session=null;next=0;
 }
 function update(){
  if(!k.active||k.phase==='lost'){reset();return;}
  if(session!==k.history){
   reset();session=k.history;
   if(k.practice)for(const c of sim.crew){
    if(present(c)&&c.id!==6&&c.id!==7&&!c.captainOrder&&c.ordered&&!c.path.length&&c.autonomousOrder==null)sim.release(c.id);
   }
  }
  // Keep the gunners on the open deck until the bow clears the shark.
  // As during loading, medical and repair assignments take precedence.
  const onDeck=giant.firing()||k.wins>=DeckGiant.required&&!k.wasEvading&&k.phase!=='founder';
  for(const [id,v] of jobs)if(!free(sim.crew[id])||sim.crew[id].path!==v.path||!onDeck)release(id);
  if(giant.firing()&&k.elapsed>=next){
   next=k.elapsed+.43;
   const pool=sim.crew.filter(c=>free(c)&&!c.ordered&&!jobs.has(c.id));
   const placed=new Set([...jobs.values()].map(p=>p.gun.key));
   for(const gun of DeckGuns.ship.filter(g=>g.deck===0)){
    if(placed.has(gun.key)||pool.length<2)continue;
    const cost=c=>Math.hypot(c.x-gun.x,c.z-gun.z)+Math.abs(c.deck)*115+({guard:-85,loader:-66,medic:185,carpenter:165}[c.role]||0);
    pool.sort((a,b)=>cost(a)-cost(b));
    const c=pool.shift(),v=sim.order(c.id,0,gun.x,gun.z,{autonomous:true,berth:true});
    if(!v||Math.hypot(v.x-gun.x,v.z-gun.z)>3.1){sim.release(c.id);continue;}
    jobs.set(c.id,{gun,path:c.path});
   }
  }
  state.stations=[];
  for(const [id,{gun:g}] of jobs){
   const c=sim.crew[id],here=!c.moving&&!c.climbing&&c.deck===0&&Math.hypot(c.x-g.x,c.z-g.z)<3.1;
   const loading=giant.firing()&&here&&k.side===g.side&&k.cooldown>.01;
   state.stations.push({id,here,loading,gun:g});
   Object.assign(tasks[id],{kind:'giantGun',targetId:g.key,deck:g.deck,x:g.x,z:g.z,working:here,gunX:g.x,side:g.side,loading,
    progress:loading?1-k.cooldown/DeckGiant.reload:0,action:here?loading?'装填火炮':'炮位待命':'奔向炮位',
    reason:(g.side<0?'左舷':'右舷')+'炮组 · 巨鲨来袭'});
  }
 }
 function assign(call){
  const visible=c=>present(c)&&c.id!==6&&c.deck<=0&&!c.climbing&&sailors[c.id]?.root.visible;
  state.speaker=null;
  if(!call)return;
  if(call.key==='onward'&&visible(sim.crew[7])&&!tasks[7]?.working){
   call.id=7;call.name=sim.crew[7].name;
  }
  if(!visible(sim.crew[call.id])){
   const score=c=>(jobs.has(c.id)?0:c.role==='lookout'?3:c.id===7?5:7)+(c.z*k.side>0?0:1);
   const c=sim.crew.filter(c=>visible(c)&&(!k.run?.hit||!tasks[c.id].working||jobs.has(c.id))).sort((a,b)=>score(a)-score(b))[0];
   if(!c)return;
   call.id=c.id;call.name=c.name;
  }
  if(call.key==='cheer')call.name='甲板众人';
  state.speaker=call.id;
 }
 // A staggered wave of arms travels down the gun line. The sailor giving
 // the all-clear points forward. Never take an injured hand off a task.
 function celebrate(age){
  state.cheering=[];
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>(x=clamp(x),x*x*(3-2*x));
  for(const c of sim.crew){
   const id=c.id,m=sailors[id],job=tasks[id];
   if(!present(c)||c.deck!==0||c.climbing||!m?.root.visible||job?.working&&!jobs.has(id)||
      ['pump','patch','carry','treat','rescue'].includes(job?.kind))continue;
   const lead=state.speaker===id,delay=lead?.27:.71+(id%5)*.097;
   const t=age-delay,raise=ease(t/.39)*(1-ease((age-4.12-(id%4)*.17)/1.34));
   if(raise<.002)continue;
   const beat=Math.sin((6.2+.22*(id%4))*t+id*1.82),whoop=Math.max(0,beat);
   const {armL,armR}=m.parts,pump=raise*(-2.51-.36*beat);
   if(!c.moving){
    DeckPoses.bend(m,-.14*raise,.97+.055*whoop*raise);
    m.root.position.y+=3.9*raise*whoop**2;
    m.root.rotation.z=.083*raise*beat;
   }
   if(m.keepsake)m.keepsake.visible=false;
   const forward=lead&&k.call.key==='onward';
   armL.rotation.x=armL.rotation.x*(1-raise)+pump;
   armR.rotation.x=armR.rotation.x*(1-raise)+(forward?-1.48*raise:raise*(-2.55+.28*beat));
   armL.rotation.z=raise*(.32+.22*beat);armR.rotation.z=-raise*(.31-.19*beat);
   state.cheering.push(id);
  }
 }
 function draw(){
  if(!k.active||k.phase==='lost')return;
  const t=k.elapsed;
  assign(k.call);
  for(const {id,here,loading,gun} of state.stations){
   const m=sailors[id],c=sim.crew[id];
   if(!here||!m?.root.visible||c.moving||c.climbing||!free(c))continue;
   const beat=Math.sin(7.6*t),recoil=k.lastFire?.guns.includes(gun.key)?Math.max(0,1-(t-k.lastFire.at)/.41):0;
   m.braced=!!recoil||!!k.run?.hit;
   m.root.rotation.y=Math.atan2((gun.x-c.x)*.23,gun.side*24);
   DeckPoses.bend(m,.15+(loading?.19+.09*beat:0),1-.18*recoil);
   m.parts.armL.rotation.x=-1.44+(loading?.43*beat:0);m.parts.armR.rotation.x=-1.39-.56*recoil;
  }
  if(k.run?.hit){celebrate(t-k.run.hit.elapsed);return;}
  const id=state.speaker;
  if(id==null||id===7||tasks[id]?.loading||tasks[id]?.rifleYaw!=null||!free(sim.crew[id]))return;
  const arms=sailors[id].parts;
  arms.armL.rotation.x=-2.43+.23*Math.sin(11*t);arms.armL.rotation.z=.27;
 }
 function head(){
  const m=sailors[state.speaker];
  return m?.root.visible?m.parts.body.localToWorld(new THREE.Vector3(0,21,0)):null;
 }
 return {update,reset,draw,head,state};
};
