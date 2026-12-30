/* Each enemy owns a complete encounter, ballistics, repair team and crew. */
window.DeckFleet={create(options){
 const all=[],history=[];let active=0,line=[];
 const sharedOrders=options.orders;
 function make(){let encounter;encounter=DeckDuel.create({...options,orders:{...sharedOrders,connect(){},cancelQueue(){if(all[active]===encounter)sharedOrders.cancelQueue()},volley:()=>sharedOrders.volley()}});return encounter}
 all.push(make());
 const state=new Proxy({}, {get:(_,key)=>all[active].state[key],set:(_,key,v)=>(all[active].state[key]=v,true),ownKeys:()=>Reflect.ownKeys(all[active].state),getOwnPropertyDescriptor:(_,key)=>Object.hasOwn(all[active].state,key)?{enumerable:true,configurable:true,value:all[active].state[key]}:undefined});
 const api={state,all,history,get active(){return active},
  start(preset){for(const d of all)d.reset();active=0;return all[0].start(preset)},
  reset(){for(const d of all)d.reset();active=0},
  continueVoyage(){
   for(const d of all)if(d.state.active&&d.state.result){
    Object.assign(d.state,{active:false,result:null,phase:'idle',melee:null,throttle:1,tactic:null,course:null});
   }
   if(!all.some(d=>d.state.active)&&sharedOrders.state.battle)sharedOrders.issue('standDown',{afterBattle:true});
  },
  encounterAt(ship){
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
  select(i){if(!all[i]?.state.active||all[i].state.result||all[active].locked()||all[i].locked())return false;all[active].state.auto=false;all[active].state.tactic=null;sharedOrders.cancelQueue();active=i;return true},
  update(dt){
   const selected=all[active].state,tactic=selected.tactic;
   const squad=selected.foe?.squad;
   if(squad?.count>1){
    squad.target=selected.foe.ordinal;
    const order=tactic||selected.foe.nextOrder;
    squad.engaged=!!order&&order!=='evade';
   }
   // The ship can break contact with the entire group. Only the selected
   // duel ever issues helm commands, boards or fires the player's battery.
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
   for(const d of all)if(d.state.active){
    d.update(dt);
    const q=d.state;
    if(q===selected&&q.foe.squad&&q.foe.flood.sinking&&tactic)q.foe.nextOrder=tactic;
    if(q.result&&!q.recorded){
     const record={seed:q.seed,result:q.result,worldId:q.worldId,elapsed:q.elapsed};
     const squad=q.foe.squad;
     if(squad){
      record.site=squad.site;
      if(q.result==='sunk')squad.sunk++;
     }
     if(q.result==='sunk'&&q.foe.hull)record.wreck=q.foe.hull.wreck();
     history.push(record);q.recorded=true;q.endedAt=options.motion.state.time;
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
    const next=all.findIndex(d=>d.state.active&&!d.state.result);
    const order=tactic||selected.foe?.nextOrder;
    if(next>=0&&api.select(next)&&['engage','hold','evade'].includes(order)&&all[active].state.tactic!==order)all[active].execute(order);
   }
  }
 };
 for(const key of ['execute','plan','permit','launch','canFire','locked','standDown','setRange','chance'])api[key]=(...args)=>all[active][key](...args);
 sharedOrders.connect(api);return api;
}};
