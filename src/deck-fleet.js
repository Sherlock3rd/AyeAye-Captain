/* Each enemy owns a complete encounter, ballistics, repair team and crew. */
window.DeckFleet={create(options){
 const all=[],history=[];let active=0,line=[];
 const sharedOrders=options.orders,o=sharedOrders.state;
 // Cooldown belongs to the player's port/starboard guns, never to the
 // targeted hull. Switching focus cannot reload a battery.
 const batteries={'-1':0,1:0};
 function clearGuns(){batteries[-1]=batteries[1]=0}
 function available(d){
  const q=d.state;
  return q.active&&!q.result&&!q.foe.flood.sinking&&!d.locked();
 }
 function battery(){
  let port=false,starboard=false;
  for(const d of all){
   const q=d.state;
   if(!available(d)||q.phase!=='sailing'||q.off>62)continue;
   if(q.side<0)port=true;else starboard=true;
  }
  return port&&starboard?'both':port?'port':starboard?'starboard':null;
 }
 function target(g){
  if(!state.active||state.result||all[active].locked()||options.flood.sinking)return null;
  let best=null;
  for(const d of all){
   if(!available(d)||!d.canFire(g))continue;
   if(d===all[active])return d;
   if(!best||d.state.range<best.state.range)best=d;
  }
  return best;
 }
 function launch(shots){
  const salvos=new Map();
  for(const g of shots){
   const d=target(g);
   if(!d)continue;
   if(!salvos.has(d))salvos.set(d,[]);
   salvos.get(d).push(g);
  }
  let fired=false;
  for(const [d,group] of salvos)if(d.launch(group))fired=true;
  return fired;
 }
 function fireControl(dt){
  const auto=state.active&&state.auto&&!options.flood.sunk;
  const left=auto&&target({side:-1}),right=auto&&target({side:1});
  for(const d of all)if(d.state.active&&!d.state.result&&d.state.phase==='sailing'){
   d.freeFire(dt,d===left||d===right);
   d.state.reload=batteries[d.state.side];
  }
 }
 function make(){let encounter;encounter=DeckDuel.create({...options,batteries,orders:{...sharedOrders,connect(){},cancelQueue(){if(all[active]===encounter)sharedOrders.cancelQueue()},volley:side=>sharedOrders.volley(side)}});return encounter}
 all.push(make());
 const state=new Proxy({}, {get:(_,key)=>all[active].state[key],set:(_,key,v)=>(all[active].state[key]=v,true),ownKeys:()=>Reflect.ownKeys(all[active].state),getOwnPropertyDescriptor:(_,key)=>Object.hasOwn(all[active].state,key)?{enumerable:true,configurable:true,value:all[active].state[key]}:undefined});
 const api={state,all,history,get active(){return active},
  battery,launch,cooldown:side=>batteries[side],
  canFire(g){return !state.active||!!target(g)},
  permit(key,p){
   if(key==='volley'&&state.active)return o.stations.some(g=>g.ready&&target(g));
   return all[active].permit(key,p);
  },
  start(preset){api.reset();return all[0].start(preset)},
  reset(){for(const d of all)d.reset();active=0;clearGuns()},
  continueVoyage(){
   for(const d of all)if(d.state.active&&d.state.result){
    Object.assign(d.state,{active:false,result:null,phase:'idle',melee:null,throttle:1,tactic:null,course:null});
   }
   if(!all.some(d=>d.state.active)&&sharedOrders.state.battle)sharedOrders.issue('standDown',{afterBattle:true});
  },
  encounterAt(ship){
   if(!all.some(d=>d.state.active))clearGuns();
   let d=all.find(d=>!d.state.active);
   if(!d){if(all.filter(d=>d.state.active).length>=3)return false;d=make();all.push(d)}
   const target=all[active].state,keep=target.active&&!target.result;
   if(!d.start(ship.kind==='skeleton'?'skeleton':'duel',ship.name,ship))return false;
   if(ship.squad)Object.assign(d.state.foe,{squad:ship.squad,ordinal:ship.ordinal});
   // The patrol divides the passage's repair stores before diving.
   // Each hull still consumes its own planks, with its own repair team.
   const stores=6+2*(ship.danger||1);
   d.state.foe.planks=Math.ceil(stores/(ship.squad?.count||1));
   Object.assign(d.state,DeckTactics.relative(options.motion.state,d.state.foe));
   d.state.line=ship.heading;d.state.worldId=ship.id;
   if(!keep)active=all.indexOf(d);
   return true;
  },
  spawn(){if(all.filter(d=>d.state.active).length>=3)return false;let d=all.find((d,i)=>i!==active&&!d.state.active);if(!d){d=make();all.push(d)}d.start('duel');const i=all.indexOf(d);const pos=DeckTactics.offset(options.motion.state,1000+i*400,(i%2?1:-1)*(1700+i*300));Object.assign(d.state.foe,pos);Object.assign(d.state,DeckTactics.relative(options.motion.state,d.state.foe));options.onEvent?.('瞭望员警报：远处又有敌舰正在接近！');return true},
  select(i){
   if(!all[i]?.state.active||all[i].state.result||all[active].locked()||all[i].locked())return false;
   const silent=state.silent;
   all[active].state.auto=false;all[active].state.tactic=null;sharedOrders.cancelQueue();
   active=i;state.silent=silent;if(silent)state.auto=false;
   return true;
  },
  update(dt){
   if(!(dt>0&&Number.isFinite(dt)))return;
   for(const side of [-1,1])batteries[side]=Math.max(0,batteries[side]-dt);
   const selected=all[active].state,tactic=selected.tactic,free=selected.auto;
   const squad=selected.foe?.squad;
   if(squad?.count>1){
    squad.target=selected.foe.ordinal;
    const order=tactic||selected.foe.nextOrder;
    squad.engaged=!!order&&order!=='evade';
   }
   // The ship can break contact with the entire group. Only the selected
   // duel issues helm commands or boards. Both batteries may fire.
   for(const d of all){
    const q=d.state;
    if(d===all[active]||!q.active||q.result||d.locked())continue;
    if(tactic==='evade'&&q.tactic!=='evade'){
     Object.assign(q,{tactic:'evade',changed:q.elapsed,escape:0,auto:false,course:null,escapeCourse:null});
     q.foe.sternChase=0;q.foe.brokeOff=false;
    }else if(tactic!=='evade'&&q.tactic==='evade'){
     q.tactic=null;q.escape=0;q.escapeCourse=null;
    }
   }
   const sailing=all.filter(d=>d.state.active&&!d.state.result&&d.state.phase!=='rising');
   const ships=sailing.filter(d=>d.state.phase==='sailing'&&!d.state.foe.abandoned&&!d.state.foe.flood.sinking).map(d=>d.state.foe);
   if(ships.length!==line.length||ships.some((f,i)=>line[i]!==f)){
    for(const f of line)f.station=null;
    line=ships;
    if(line.length>1){
     const slots=DeckTactics.stations(options.motion.state,line);
     line.forEach((f,i)=>{f.station=slots[i]});
    }
   }
   const traffic=[options.motion.state,...sailing.map(d=>d.state.foe)];
   for(const f of traffic.slice(1))Object.defineProperty(f,'traffic',{value:traffic,writable:true,configurable:true,enumerable:false});
   for(const d of all)if(d.state.active)d.update(dt);
   // Give the selected hull first refusal. A hand reloads once per shot
   // regardless of how many other ships are passing the same rail.
   if(selected.active&&!selected.result)all[active].fireMuskets();
   for(const d of all)if(d!==all[active]&&available(d))d.fireMuskets();
   for(const d of all)if(d.state.active){
    const q=d.state;
    if(q===selected&&!q.result&&q.foe.flood.sinking){
     // The sinking model stays in focus until it reaches the seabed.
     // Keep the other beam fighting during those ten seconds.
     if(tactic)q.foe.nextOrder=tactic;
     if(!q.result&&all.some(other=>other!==d&&available(other)))q.auto=free;
    }
    if(q.result&&!q.recorded){
     const record={seed:q.seed,result:q.result,worldId:q.worldId,elapsed:q.elapsed};
     const squad=q.foe.squad;
     if(squad){
      record.site=squad.site;
      if(q.result==='sunk')squad.sunk++;
     }
     if(q.result==='sunk'&&q.foe.hull)record.wreck=q.foe.hull.wreck();
     history.push(record);q.recorded=true;q.endedAt=options.motion.state.time;
     options.onRecord?.(record,q);
    }
   }
   // Resolve the group once, after every ship (including its wreck) is in history.
   // A lost contact is a safe return to sailing, never a victory over the fleet.
   const group=all.filter(d=>d.state.active);
   if(group.length&&!options.flood.sinking&&!options.flood.sunk&&group.every(d=>d.state.result)){
    if(group.every(d=>['sunk','captured','escape','lost'].includes(d.state.result))){
     const won=group.every(d=>['sunk','captured'].includes(d.state.result));
     api.continueVoyage();
     options.onClear?.(won);
    }else if(group.every(d=>options.motion.state.time-(d.state.endedAt||0)>4))api.continueVoyage();
   }
   const afloat=all.filter(d=>d.state.active&&!d.state.result&&d.state.phase!=='rising'&&!d.state.foe.flood.sinking&&!d.locked());
   for(let pass=0;pass<2;pass++)for(let i=0;i<afloat.length;i++)for(let j=i+1;j<afloat.length;j++){
    const a=afloat[i].state.foe,b=afloat[j].state.foe,hit=DeckTactics.separate(a,b,121,86),now=options.motion.state.time;
    if(hit&&hit.speed>.7&&now-(a.lastImpact??-10)>2&&now-(b.lastImpact??-10)>2){
     for(const f of [a,b]){
      const contact=DeckTactics.local(f,f===a?b:a);
      f.lastImpact=now;f.hull.impact(contact.x,contact.z<0?-1:1,hit.speed);
     }
    }
   }
   for(const d of afloat)Object.assign(d.state,DeckTactics.relative(options.motion.state,d.state.foe));
   if(['sunk','captured','lost','escape'].includes(all[active].state.result)){
    const next=all.findIndex(available),order=tactic||selected.foe?.nextOrder;
    const remaining=next>=0?next:all.findIndex(d=>d.state.active&&!d.state.result);
    if(remaining>=0&&api.select(remaining)){
     if(['engage','evade'].includes(order)&&state.tactic!==order)api.execute(order);
     state.auto=free;
    }
   }
   fireControl(dt);
  }
 };
 for(const key of ['execute','plan','locked','standDown','chance'])api[key]=(...args)=>all[active][key](...args);
 sharedOrders.connect(api);return api;
}};
