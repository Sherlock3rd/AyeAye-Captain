/* Each enemy owns a complete encounter, ballistics, repair team and crew. */
window.DeckFleet={create(options){
 const all=[];let active=0;
 const sharedOrders=options.orders;
 function make(){let encounter;encounter=DeckDuel.create({...options,orders:{...sharedOrders,connect(){},cancelQueue(){if(all[active]===encounter)sharedOrders.cancelQueue()},volley:()=>sharedOrders.volley()}});return encounter}
 all.push(make());
 const state=new Proxy({}, {get:(_,key)=>all[active].state[key],set:(_,key,v)=>(all[active].state[key]=v,true),ownKeys:()=>Reflect.ownKeys(all[active].state),getOwnPropertyDescriptor:(_,key)=>Object.hasOwn(all[active].state,key)?{enumerable:true,configurable:true,value:all[active].state[key]}:undefined});
 const api={state,all,get active(){return active},
  start(preset){for(const d of all)d.reset();active=0;return all[0].start(preset)},
  reset(){for(const d of all)d.reset();active=0},
  spawn(){if(all.filter(d=>d.state.active).length>=3)return false;let d=all.find((d,i)=>i!==active&&!d.state.active);if(!d){d=make();all.push(d)}d.start('duel');const i=all.indexOf(d);const pos=DeckTactics.offset(options.motion.state,(-35+i*33)*DeckTactics.metre,(i%2?1:-1)*(58+i*12)*DeckTactics.metre);Object.assign(d.state.foe,pos);return true},
  select(i){if(!all[i]?.state.active||all[active].locked()||all[i].locked())return false;all[active].state.auto=false;sharedOrders.cancelQueue();active=i;return true},
  update(dt){
   const tactic=all[active].state.tactic;
   for(const d of all)if(d.state.active)d.update(dt);
   const afloat=all.filter(d=>d.state.active&&!d.state.result&&!d.locked());
   for(let pass=0;pass<2;pass++)for(let i=0;i<afloat.length;i++)for(let j=i+1;j<afloat.length;j++)DeckTactics.separate(afloat[i].state.foe,afloat[j].state.foe);
   for(const d of afloat)Object.assign(d.state,DeckTactics.relative(options.motion.state,d.state.foe));
   if(['sunk','captured','lost','escape'].includes(all[active].state.result)){
    const next=all.findIndex(d=>d.state.active&&!d.state.result);
    if(next>=0){api.select(next);if(['engage','hold'].includes(tactic))all[active].execute(tactic)}
   }
  }
 };
 for(const key of ['execute','plan','permit','launch','canFire','locked','standDown','setRange','chance'])api[key]=(...args)=>all[active][key](...args);
 sharedOrders.connect(api);return api;
}};
