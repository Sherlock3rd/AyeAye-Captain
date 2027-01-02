/* Emergency jobs share the crew's normal deck routes. The captain never
   joins the dispatch pool. update() runs after the movement tick. */
(function (root) {
'use strict';
const clamp = x => Math.max(0, Math.min(1,x));
const sectionAt = x => Math.max(0, Math.min(4, Math.round((x-148)/78)));
const station = section => 148 + section*78;
const levelFor = m => m.band === 0 ? 1 : 2;
const Fire=root.DeckFire||(typeof require==='function'&&require('./deck-fire.js'));
const Control=root.DeckDamageControl||(typeof require==='function'&&require('./deck-damage-control.js'));
const availableHole=Control.open;
const floorY = deck => 198+40*deck;
const labels = {rescue:'救护',patch:'堵漏',pump:'泵水',fire:'扑火',retreat:'撤离',trim:'调帆'};
labels.refit='抢修';
const preferred = {rescue:'medic',patch:'engineer',pump:'guard',refit:'carpenter'};
const deckhands = new Set(['sailor','navigator','rigger','deckhand']);
const sectionNames = ['艉部','艉中','船中','艏中','艏部'];
const point = c => ({deck:c.deck,x:c.x,z:c.z});
const distance = (c,p) => Math.hypot(c.x-p.x,c.z-p.z,c.y-(p.y??floorY(p.deck)));

function create(sim,systems,pay=()=>true,timber=()=>Infinity,moored=()=>false) {
  const agents = sim.crew.filter(c => c.id!==6&&c.id!==7).map(c => ({
    c, ui:{injured:false}, job:null, saved:null, path:null, manual:0,
    burn:0, soak:0, grace:0, cause:'', hurtAt:0
  }));
  const tasks=agents.map(a=>a.ui);
  // Tasks use actor IDs as keys. The bridge watch has a dedicated
  // controller and must never be recruited for work elsewhere.
  if(agents.length>6)tasks.splice(6,0,...[6,7].map(()=>({kind:'bridge',action:'',reason:'舵楼值守',progress:0})));
  const state = {enabled:true,tasks,transports:[]};
  const dive=(root.DeckDiveRescue||(typeof require==='function'&&require('./deck-dive-rescue.js'))).create(sim,state,pay,moored,id=>{
    // A diving deckhand already has a dispatch record. Reuse it so
    // injuries interrupt their real job and do not create two patients.
    const a=agents.find(v=>v.c.id===id);
    if(!a||a.ui.injured)return false;
    injure(a,'潜水遇险，等待船医救治');
    a.ui.dive={where:a.where};a.ui.action='潜水遇险';
    return true;
  });
  // A driven wedge stays in the plank if its worker is wounded or recalled.
  const control=Control.create();
  let now=0, nextDecision=0, sinking=false, coverUntil=0;
  // Only a duel that opts in has a per-sailor limit. Treatment removes
  // the current injury, never the previous visits to the infirmary.
  let woundLimit=0,onWound;
  function limitWounds(limit,notify){woundLimit=limit;onWound=notify}

  function idle(a) {
    const manual=a.c.ordered || a.manual>now;
    Object.assign(a.ui,{kind:manual?'manual':'patrol',
      action:manual?(a.c.moving?'执行指令':'原地待命'):'自主巡视',
      reason:manual?'遵照船长指令':state.enabled?'岗位值守':'自主救援已暂停',
      working:false,progress:0,targetId:null,deck:a.c.deck,x:a.c.x,z:a.c.z});
  }
  agents.forEach(idle);

  function resume(a) {
    const {saved,c}=a;
    a.job=null; a.path=null; a.saved=null;
    if (saved) sim.order(c.id,saved.deck,saved.x,saved.z);
    else sim.release(c.id);
    idle(a);
  }
  function override(id) {
    const a=agents.find(w=>w.c.id===id);
    if (!a || a.c.dead || a.ui.injured || a.c.overboard) return false;
    a.manual=now+8;
    a.job=null; a.path=null; a.saved=null;
    idle(a);
    nextDecision=now;
    return true;
  }
  // Only a player's destination survives an interruption. The routine
  // planner must be able to reassign a missed meal or watch after a rescue.
  const manualTarget=c=>c.ordered&&!c.captainOrder&&!c.autonomousOrder;
  function remember(a) {
    if (!a.job && manualTarget(a.c)) a.saved=point(a.c.path.at(-1)||a.c);
  }
  function hold(c) {
    // An impact can occur midway along a flight. Preserve that exact point.
    c.path=[]; c.ordered=true; c.moving=false; c.climbing=false;
  }
  function injure(a,reason) {
    if(a.c.dead||a.c.overboard)return null;
    if(a.ui.injured)return a.c.id;
    remember(a);
    a.job=a.path=null; a.manual=0; a.cause=reason; a.hurtAt=now;
    a.where={...point(a.c),y:a.c.y};
    hold(a.c);
    if(woundLimit)a.ui.wounds=(a.ui.wounds||0)+1;
    if(woundLimit&&a.ui.wounds>=woundLimit){
      a.c.dead=true;a.saved=null;
      delete a.c.captainOrder;
      delete a.ui.transport;
      Object.assign(a.ui,{kind:'dead',action:'阵亡',reason,progress:0,
        dead:true,injured:false,working:false,weapon:null,weaponReload:0,rifleYaw:null,
        shotFlash:0,targetId:null,...point(a.c)});
    }else{
      Object.assign(a.ui,{kind:'injured',action:'重伤待救',reason,progress:0,
        injured:true,working:false,targetId:null,...point(a.c)});
    }
    onWound?.(a.c,a.ui.wounds);
    nextDecision=now;
    return a.c.id;
  }
  function wound(id,reason='摔伤，等待救援'){const a=agents.find(a=>a.c.id===id);return a?injure(a,reason):null}
  // A first hit sends the watch behind the bulwark for part of a reload.
  // Reserve the hit now, but keep both crews able to fire on this tick.
  function rifleHit(id){
    const a=agents.find(a=>a.c.id===id);
    if(!a||a.c.dead||now<coverUntil||now<a.grace||a.ui.injured||a.ui.transport)return false;
    coverUntil=now+4;
    return true;
  }
  // The same sailor leaves the watch, catches the trailing line, climbs
  // and returns. No substitute actor, paid treatment or respawn.
  function washOver(side,roll){
    if(agents.some(a=>a.c.overboard))return null;
    const exposed=agents.filter(({c,ui})=>c.deck===0&&c.x>142&&!c.climbing&&!c.ashore&&!c.portAway&&
      !c.dead&&!c.recital&&!c.shipReserve&&!c.lookoutDuty&&!c.aerialReturn&&!ui.injured&&!ui.transport&&
      !state.transports.some(t=>t.helpers.includes(c.id)));
    if(!exposed.length)return null;
    exposed.sort((a,b)=>side*(b.c.z-a.c.z)||a.c.id-b.c.id);
    const a=exposed[Math.floor(roll*Math.min(3,exposed.length))],c=a.c;
    remember(a);hold(c);a.job=null;a.path=null;a.manual=0;
    const railX=Math.max(225,Math.min(369,c.x-26));
    // Step over the rail clear of the mainmast and the two companionways.
    const ladder=side<0&&Math.abs(railX-286)<13?(railX<286?270:302):railX;
    c.overboard={side,ladder,startX:c.x,startZ:c.z,age:0,stage:'flight',progress:0};
    Object.assign(a.ui,{kind:'overboard',action:'被震出船舷',reason:'抓住救生索，游回船边',
      working:false,targetId:null,progress:0,rifleYaw:null,shotFlash:0});
    nextDecision=now;
    return c.id;
  }
  function returnToDeck(a,dt){
    const c=a.c,p=c.overboard;
    p.age+=dt;
    const [stage,action,start,end]=p.age<.88?['flight','被震出船舷',0,.88]:
      p.age<3.68?['swim','游向救生索',.88,3.68]:p.age<5?['haul','攀索靠船',3.68,5]:
      p.age<7.65?['climb','攀爬绳梯',5,7.65]:['vault','翻回甲板',7.65,8.3];
    if(p.stage==='flight'&&stage==='swim')root.DeckAudio?.naval('splash');
    p.stage=stage;p.progress=clamp((p.age-start)/(end-start));
    a.ui.action=action;a.ui.progress=clamp(p.age/8.3);
    if(p.age<8.3-1e-8)return;
    Object.assign(c,{deck:0,y:floorY(0),x:p.ladder,z:p.side*24});
    delete c.overboard;
    a.burn=a.soak=0;a.grace=now+1;resume(a);nextDecision=now;
  }
  function impact(m,hit) {
    if (!m) return null;
    const exposed=agents.filter(a=>!a.c.dead&&!a.c.recital&&!a.c.ashore&&!a.c.overboard&&!a.ui.injured);
    if(hit?.kind==='deck'||hit?.kind==='pierce'){
      // The tentacle strikes in model space, not at the damaged plank's
      // band. Decks are 32 units apart here (40 in the crew route map).
      const deck=Math.round(-hit.y/32);
      const range=c=>Math.hypot(c.x-hit.x,c.z-hit.z,(198-c.y)*.8-hit.y);
      // A bottom opening can lie ~41 units outboard of the walking lane.
      const nearest=exposed.filter(({c})=>c.deck===deck&&!c.portAway&&!c.lookoutDuty&&!c.aerialReturn&&
        c.z*hit.z>=0&&range(c)<=44).sort((a,b)=>range(a.c)-range(b.c))[0];
      if(!nearest)return null;
      return injure(nearest,hit.kind==='deck'?'触手砸伤，等待包扎':'船底被刺穿，碎片划伤，等待包扎');
    }
    if(hit?.kind==='splinters'){
      // Use the projectile's final position, not the centre of its panel.
      // Map the outboard opening to the same walkable lane as a repair.
      const p={deck:hit.y>=0?0:levelFor(m),x:hit.x,z:m.side*Math.min(30,Math.abs(hit.z))};
      const near=exposed.filter(({c,ui,grace})=>c.deck===p.deck&&!c.dead&&!c.shipReserve&&!c.portAway&&
        !c.lookoutDuty&&!c.aerialReturn&&!ui.transport&&grace<=now&&c.z*m.side>=0&&distance(c,p)<=34)
        .sort((a,b)=>distance(a.c,p)-distance(b.c,p))[0];
      return near?injure(near,'炮击受伤，等待包扎'):null;
    }
    // The drill console explicitly requests a casualty at a selected panel.
    const p={deck:levelFor(m),x:m.x,z:m.z??m.side*30};
    const nearest=exposed.sort((a,b)=>distance(a.c,p)-distance(b.c,p))[0];
    return nearest ? injure(nearest,'炮击受伤，等待包扎') : null;
  }
  function setEnabled(value) {
    state.enabled=!!value;
    if (!state.enabled) for (const a of agents) if (a.job && a.job.kind!=='trim') resume(a);
    nextDecision=now;
  }
  function reset() {
    control.reset();
    coverUntil=0;
    dive.clear();
    for(const t of state.transports)for(const id of t.helpers){const a=agents.find(v=>v.c.id===id);if(a)resume(a)}state.transports.length=0;tasks.forEach(t=>delete t.transport);
    systems?.reset();
    for (const a of agents) {
      const fallen=woundLimit&&a.ui.wounds>=woundLimit;
      const owned=a.job || a.ui.injured || a.c.overboard || fallen;
      if(fallen){delete a.c.dead;delete a.ui.dead}
      delete a.ui.wounds;
      delete a.c.overboard;
      delete a.ui.dive;
      a.burn=a.soak=a.grace=a.manual=0;
      a.ui.injured=false;
      if (owned) resume(a);
      else idle(a);
    }
    nextDecision=now;
  }

  // Direct exposure is cumulative. A brief crossing is safe; unprotected
  // crew standing in a fire or a deeply flooded hold can be incapacitated.
  function exposure(a,dt,fires,water) {
    const c=a.c;
    if (a.ui.injured) {
      Object.assign(c,a.where);
      if (c.moving || !c.ordered) hold(c);
      if(!state.transports.some(t=>t.patient===c.id)){a.ui.reason=a.cause;a.ui.progress=0;}
      return;
    }
    if (a.job && c.path!==a.path) override(c.id);
    const fire=Fire.nearby(c,fires);
    const section=sectionAt(c.x);
    const deep=c.deck===2 && water[section]>=.82;
    a.burn=Fire.exposure(a.burn,dt,fire&&a.job?.kind!=='fire'&&a.grace<=now);
    a.soak=Math.max(0,a.soak+dt*(deep?1:-2));
    if (a.grace>now) return;
    if (a.burn>=Fire.burnSeconds) injure(a,'严重烧伤，等待包扎');
    else if (a.soak>=9) injure(a,'落水失力，等待救援');
    else if (state.enabled && a.manual<=now && a.job?.kind!=='retreat' &&
      ((fire && a.burn>=.55) || (deep && a.soak>=1 && !a.job))) {
      const danger=fire ? {source:fire.id} : {section};
      assign(a,{kind:'retreat',id:c.id,deck:c.deck===1?0:1,x:c.x<300?202:403,z:0,
        reason:fire?'避开蔓延的火焰':'底舱积水过深，撤往上层',...danger});
    }
  }

  function same(a,j) {
    return a.job?.kind===j.kind && a.job.id===j.id && (j.kind!=='trim'||a.job.z===j.z);
  }
  function atHole(p,j) {
    // An NPC can stand only as far outboard as the room's furniture permits.
    // A berth displaced to another bay or the opposite side is never valid.
    return p && p.deck===j.deck && Math.abs(p.x-j.x)<=24 && p.z*j.module.side>0;
  }
  const withinReach=(p,j)=>p?.deck===j.deck&&distance(p,j)<=33;
  function approachPatient(c,j,z){
    // A busy gun rail can push the nearest vacant spot several guns away.
    // Step one lane inboard before falling back to a brief shared pickup
    // point, just as carriers share a bed when the infirmary is full.
    const rail=sim.order(c.id,j.deck,j.x,z);
    if(withinReach(rail,j))return rail;
    const inside=j.z-Math.sign(j.z||1)*16;
    const aisle=sim.order(c.id,j.deck,j.x,inside);
    if(withinReach(aisle,j))return aisle;
    return sim.order(c.id,j.deck,j.x,inside,{berth:true});
  }
  function assign(a,j,checkBerth=false) {
    const previous=a.job;
    if (same(a,j) && !(previous.blocked && checkBerth)) {
      if (j.kind==='patch') {
        previous.module=j.module;
        a.ui.reason=previous.blocked?'破口旁有人，等待工位':j.reason;
      }
      if (j.kind==='trim') a.ui.reason=j.reason;
      return true;
    }
    const c=a.c;
    const saved=!previous && manualTarget(c) ? point(c.path.at(-1)||c) : a.saved;
    // order() reserves a position and replaces the path on the actor. If a
    // crowded berth pushes it out of reach, keep its previous path untouched
    // and try another crew member, including one already occupying the berth.
    const before=checkBerth?{...c}:null;
    const inCabin=j.deck===1&&j.x<176&&j.z<-5;
    // Each brace has a dedicated station. A normal reservation can offset
    // the hauler by 16 units into the companionway or onto the mast step.
    const z=inCabin?-4:j.z;
    const berth=j.kind==='rescue'?approachPatient(c,j,z):sim.order(c.id,j.deck,j.x,z,{berth:j.kind==='trim'});
    if (checkBerth && !atHole(berth,j)) {
      Object.assign(c,before);
      return false;
    }
    a.saved=saved;
    a.job=j;
    j.elapsed=0;
    j.started=now;
    j.lastOrder=now;
    j.blocked=j.kind==='patch' && !atHole(berth,j);
    a.path=c.path;
    Object.assign(a.ui,{kind:j.kind,action:'前往'+labels[j.kind],reason:j.reason,
      progress:control.progress(j.module),working:false,targetId:j.id,...point(j)});
    return true;
  }

  // Resolve life-saving work before damage control, then let idle hands tend
  // the sails. A job is keyed by its physical target, not its changing rank.
  function decide(modules,flood,fires,wind) {
    const {water}=flood;
    const sheltered=[];
    const carried=new Set(state.transports.flatMap(t=>t.helpers));
    const free=new Set(agents.filter(a=>!a.c.recital&&!a.c.ashore&&!a.c.overboard&&!a.c.dead&&!a.c.lookoutDuty&&!a.c.aerialReturn&&!carried.has(a.c.id) && !a.ui.injured && a.manual<=now &&
      !(a.manual && !a.job && a.c.ordered && a.c.moving)));
    for (const a of free) {
      const j=a.job;
      if (!flood.sinking && j?.kind==='retreat' && (now-j.started<3 ||
          (j.source!=null ? fires.some(f=>f.id===j.source) : water[j.section]>.58))) {
        // Once clear, an evacuee can pick up a bucket if everyone else is
        // occupied. Do not send them back to the same burning work station.
        if (now-j.started>=3 && !a.burn) sheltered.push(a);
        free.delete(a);
      }
    }
    function dispatch(j) {
      if (j.kind==='fire' && !free.size && sheltered.length) free.add(sheltered.shift());
      if (!free.size) return;
      const cost=a=>{
        if (same(a,j)) return -5000;
        if (j.kind==='trim' && a.job?.kind==='trim' && a.job.id===j.id) return -4500;
        const role=a.c.role;
        const roleBias=role===preferred[j.kind]?-1200:
          j.kind==='trim' && deckhands.has(role)?-200:
          ['medic','engineer'].includes(role)?100:0;
        return distance(a.c,j)+roleBias+(a.job && a.job.kind!=='trim'?230:0)+(j.kind==='trim'&&(a.c.socialEvent||a.c.petInteraction)?4000:0);
      };
      // Anyone already stranded in deep water has to get clear first.
      // Do not recruit that evacuee merely because a pump is nearby.
      const pool=[...free].filter(a=>j.patient?.ui.dive?dive.canLead(a.c):
        j.kind!=='pump'||a.job?.kind==='pump'||a.c.deck!==2||water[sectionAt(a.c.x)]<.82).sort((a,b)=>cost(a)-cost(b));
      if(!pool.length)return;
      let worker=pool.find(a=>assign(a,j,j.kind==='patch'));
      // Keep one responder en route while every spot is temporarily held by
      // patients or manual orders. Reconsider the berth, not the leak, later.
      if (!worker) { worker=pool[0]; assign(worker,j); }
      free.delete(worker);
    }
    function sailsAndWatches() {
      if (wind && !flood.sinking) {
        const hauling=new Set(agents.filter(a=>a.ui.kind==='sail').map(a=>a.ui.yardId));
        const lines=[...new Map(wind.jobs.map(j=>[j.id,{...j,kind:'trim'}])).values()]
          .filter(j=>!hauling.has(j.id));
        const retained=j=>Number([...free].some(a=>a.job?.kind==='trim'&&a.job.id===j.id));
        lines.sort((a,b)=>retained(b)-retained(a)).slice(0,2).forEach(dispatch);
      }
      for (const a of free) if (a.job) resume(a);
    }
    if (!state.enabled) return sailsAndWatches();
    const current=kind=>agents.find(a=>a.job?.kind===kind)?.job;
    const patients=agents.filter(a=>!a.c.ashore&&a.ui.injured&&!state.transports.some(t=>t.patient===a.c.id)).sort((a,b)=>a.hurtAt-b.hurtAt);
    if(dive.waiting())patients.push(dive.patient);
    const patient=patients.find(a=>a.c.id===current('rescue')?.id) ||
      patients.find(a=>a.c.role==='medic') || patients[0];
    const burningPatient=patient && fires.find(f=>f.deck===patient.c.deck && distance(patient.c,f)<24);
    if (patient && !burningPatient) dispatch({kind:'rescue',id:patient.c.id,...point(patient.c),y:patient.c.y,
      patient,reason:patient.c.name+'重伤，先救人'});
    if (flood.sinking) {
      for (const a of free) assign(a,{kind:'retreat',id:'abandon-'+a.c.id,deck:0,
        x:a.c.x<300?183:418,z:0,reason:'无法排水，撤上露天甲板'});
      return;
    }

    const holes=modules.filter(availableHole);

    // Suppress a fire physically covering a casualty or repair site before
    // sending unprotected crew to that same spot. Keep the partial patch.
    const blocking=new Set(burningPatient?[burningPatient.id]:[]);
    const blocked=new Set(holes.filter(m=>{
      const fire=fires.find(f=>f.z*m.side>0&&((f.deck===levelFor(m)&&Math.abs(f.x-m.x)<25)||
        (f.deck===m.band&&f.section===m.section)));
      if (fire) blocking.add(fire.id);
      return !!fire;
    }));
    const rank=f=>(blocking.has(f.id)?500:0)+
      (agents.some(a=>a.job?.kind==='fire' && a.job.id===f.id)?100:0)+Math.min(f.age,90);
    const fireJobs=[...fires].sort((a,b)=>rank(b)-rank(a)).slice(0,2);
    function fight(f) {
      dispatch({kind:'fire',id:f.id,deck:f.deck,x:f.x,z:Math.sign(f.z)*5,
        reason:(['露天甲板','生活甲板','底舱'][f.deck])+
          (blocking.has(f.id)?'火势挡路，先扑火':'起火，阻止蔓延')});
    }
    fireJobs.filter(f=>blocking.has(f.id)).forEach(fight);
    const retained=m=>[...free].some(a=>a.job?.kind==='patch'&&a.job.id===m.id);
    for(const j of control.plan(modules,flood,timber(),retained,m=>blocked.has(m))){
      if(j.kind==='fires')fireJobs.filter(f=>!blocking.has(f.id)).forEach(fight);
      if(j.kind==='patch'){
        const m=j.module;
        dispatch({...j,id:m.id,deck:levelFor(m),x:m.x,z:m.z,
          reason:(m.side>0?'右舷':'左舷')+sectionNames[m.section]+(m.flow>0?'正在进水':'破口待封')});
      }
      if(j.kind==='pump'){
        // A fixed pump station draws from the wettest bay via its manifold.
        dispatch({...j,id:j.slot,deck:2,x:station(2)+(j.slot?29:-29),z:0,
          reason:'排出第'+(Control.wettest(flood)+1)+'段积水'});
      }
    }
    if(systems&&!flood.sinking)Control.refits(systems.jobs(),timber()).forEach(dispatch);
    sailsAndWatches();
  }

  const atInfirmary=p=>p?.deck===1&&p.y===floorY(1)&&Math.abs(p.x-445)<30;
  function takeToInfirmary(c,lead) {
    // Use a free spot first. When resting crew displace the carrier outside
    // the treatment area, route to the actual bed like other berth orders.
    const z=lead?5:15;
    if(!atInfirmary(sim.order(c.id,1,445,z)))sim.order(c.id,1,445,z,{berth:true});
  }

  function work(a,dt,flood,damage,fires,wind) {
    const {job:j,c,ui}=a;
    if (!j) return;
    // A reversal can happen between two dispatch ticks. Re-route before
    // crediting any work, even when the hand was already at the old drum.
    const line=j.kind==='trim'&&!flood.sinking&&wind?.jobs.find(l=>l.id===j.id);
    if(line&&line.z!==j.z){
      assign(a,{...line,kind:'trim'});
      return;
    }
    if ((j.kind==='trim' && !line) ||
        (j.kind==='fire' && !fires.some(f=>f.id===j.id)) ||
        (j.kind==='patch' && !availableHole(j.module)) ||
        (j.kind==='rescue' && !j.patient.ui.injured)) {
      resume(a); nextDecision=now;
      return;
    }
    const close=j.kind==='trim'?c.deck===0&&distance(c,j)<3.1:
      j.kind==='patch'?atHole(c,j):
      j.kind==='rescue'?withinReach(c,j):
      c.deck===j.deck && (j.kind==='retreat' || distance(c,j)<=25);
    if (c.moving || !close) {
      if (!c.moving && j.kind!=='patch' && now-j.lastOrder>1.5) {
        if(j.kind==='rescue')approachPatient(c,j,j.z);
        else sim.order(c.id,j.deck,j.x,j.kind==='trim'?j.z:-j.z,{berth:j.kind==='trim'});
        a.path=c.path; j.lastOrder=now;
      }
      return;
    }
    if(j.kind==='rescue'){
      const patient=j.patient,helper=agents.filter(b=>!b.c.recital&&!b.c.ashore&&!b.c.overboard&&!b.c.dead&&!b.c.portAway&&!b.c.lookoutDuty&&!b.c.aerialReturn&&b!==a&&!b.ui.injured&&b.c.deck===c.deck&&distance(b.c,c)<65&&!state.transports.some(t=>t.helpers.includes(b.c.id))&&!['patch','fire','pump'].includes(b.job?.kind)).sort((u,v)=>distance(u.c,c)-distance(v.c,c))[0];
      const helpers=[a,...(helper?[helper]:[])];
      const t={patient:patient.c.id,helpers:helpers.map(h=>h.c.id),mode:helper?'stretcher':'drag',elapsed:0,phase:'carry'};state.transports.push(t);
      for(const h of helpers){remember(h);h.job=null;h.path=null;takeToInfirmary(h.c,h===a);Object.assign(h.ui,{kind:'rescue',action:helper?'担架抬送伤员':'拖送伤员',reason:patient.c.name+' → 医务舱',targetId:patient.c.id,working:true});}
      return;
    }
    if (j.kind==='retreat') { ui.action='避险待命'; return; }
    ui.working=true;
    ui.action=labels[j.kind];
    if(sim.rush?.left>0&&['patch','pump','refit'].includes(j.kind))dt+=Math.min(dt,sim.rush.left);
    if(j.kind==='fire'||j.kind==='refit')dt=Control.effort(c,j.kind==='refit'?0:5,dt);
    else if(j.kind!=='patch'&&j.kind!=='pump')dt*=root.DeckRoster?.factor(c,j.kind==='rescue'?2:5)||1;
    j.elapsed+=dt;
    if(j.kind==='refit'){
      ui.action='修'+j.part.name;
      ui.progress=systems.work(j.id,dt,c.role==='carpenter'||c.role==='engineer');
      if(ui.progress<1)return;
    } else if (j.kind==='pump') {
      const inlet=Control.wettest(flood);
      Control.pump(flood,j.slot,c,dt);
      ui.reason='排出第'+(inlet+1)+'段积水';
      ui.progress=clamp(1-flood.water[inlet]);
      return;
    } else if (j.kind==='trim') {
      ui.progress=clamp(wind.pull(j.id,dt));
      if (ui.progress<1) return;
    } else {
      const skilled=c.role===preferred[j.kind];
      const seconds=j.kind==='rescue'?(skilled?4:6.5):Control.fireSeconds;
      if(j.kind==='patch'){
        const done=control.patch(j.module,c,dt*(sim.roomWork?.('hold')??1),pay,m=>damage.patch(m));
        ui.progress=done??.99;
        if(done===null)ui.reason='修复材料不足';
      }else ui.progress=clamp(j.elapsed/seconds);
      if (j.kind==='rescue') {
        j.patient.ui.reason=c.name+'正在包扎';
        j.patient.ui.progress=ui.progress;
      }
      if (ui.progress<1) return;
      if (j.kind==='fire') damage.extinguish(j.id);
      if (j.kind==='rescue') {
        const p=j.patient;
        p.ui.injured=false; p.burn=p.soak=0; p.grace=now+5;
        resume(p);
      }
    }
    resume(a); nextDecision=now;
  }

  function update(dt,modules,flood,damage,wind) {
    if (!Number.isFinite(dt) || dt<=0) return;
    if (flood.sunk) {
      for (const a of agents) if (a.job) resume(a);
      return;
    }
    now+=dt;
    for(const a of agents)if(a.c.overboard)returnToDeck(a,dt);
    // Checkpoints store the injury on the task, not the dispatcher.
    for(const a of agents)if(a.ui.dive&&a.where!==a.ui.dive.where){
      a.where=a.ui.dive.where;a.cause='潜水遇险，等待船医救治';
    }
    for(const t of [...state.transports]){
      const patient=t.patient===6||t.patient===7?dive.patient:agents.find(a=>a.c.id===t.patient),helpers=t.helpers.map(id=>agents.find(a=>a.c.id===id));
      if(!state.enabled||!patient?.ui?.injured||helpers.some(h=>h.ui.injured||h.c.dead||h.c.ashore)){
        state.transports.splice(state.transports.indexOf(t),1);
        if(patient?.ui)delete patient.ui.transport;
        for(const h of helpers)if(!h.ui.injured&&!h.c.dead&&!h.c.ashore)resume(h);
        continue;
      }
      const lead=helpers[0].c;
      if(t.phase==='carry'){
        // Docking clears walking orders but must not strand an active carry.
        for(const {c} of helpers)if(!c.moving&&!atInfirmary(c))takeToInfirmary(c,c===lead);
        const p=patient.c,dx=lead.x-p.x,dz=lead.z-p.z,dy=lead.y-p.y,dist=Math.hypot(dx,dy,dz),f=dist?Math.min(1,dt*48*(sim.rush?.pace??1)/dist):1;
        Object.assign(patient.where,{x:p.x+dx*f,z:p.z+dz*f,y:p.y+dy*f,deck:lead.deck});
        patient.ui.transport=t.mode;patient.ui.reason=t.mode==='stretcher'?'两人担架转运':'一人拖送医务舱';
        // The trailing stretcher can be within a few units of the bed
        // while still between decks. Let it finish moving before treating
        // the patient, so a new order starts on a real walking surface.
        if(!lead.moving&&atInfirmary(lead)&&f===1){
          Object.assign(patient.where,point(lead),{y:lead.y});
          t.phase='treat';t.elapsed=0;
        }
      }else{
        t.elapsed+=dt*(sim.roomWork?.('infirmary')??1);
        if(patient===dive.patient){
          if(!dive.dress(t,lead.name))continue;
          dive.clear();
        }else{
          if(patient.ui.dive){
            if(!dive.dress(t,lead.name,patient.ui))continue;
            delete patient.ui.dive;
          }else{
            patient.ui.reason='医务舱包扎';
            if(t.elapsed<6)continue;
            if(!pay('rum',-1,'伤员包扎')){patient.ui.reason='缺少治疗用酒';continue;}
          }
          patient.ui.injured=false;delete patient.ui.transport;
          patient.burn=patient.soak=0;patient.grace=now+5;resume(patient);
        }
        state.transports.splice(state.transports.indexOf(t),1);helpers.forEach(resume);
      }
    }
    dive.update(dt);
    if (sinking!==!!flood.sinking) {sinking=!!flood.sinking;nextDecision=now;}
    const fires=damage.state.firePoints;
    for (const a of agents) if(!a.c.dead&&!a.c.ashore&&!a.c.overboard)exposure(a,dt,fires,flood.water);
    if (now>=nextDecision) {
      decide(modules,flood,fires,wind);
      nextDecision=now+.25;
    }
    for (const a of agents) {
      if (a.c.recital||a.c.ashore||a.c.overboard||a.c.dead||a.ui.injured||state.transports.some(t=>t.helpers.includes(a.c.id))) continue;
      if (a.job) work(a,dt,flood,damage,fires,wind);
      else idle(a);
    }
  }
  return {state,update,impact,wound,limitWounds,rifleHit,washOver,override,setEnabled,reset,dive};
}
const api={create};
if (typeof module!=='undefined' && module.exports) module.exports=api;
else root.DeckRescue=api;
})(typeof window!=='undefined'?window:globalThis);
