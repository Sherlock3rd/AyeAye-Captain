/* Integrate the actual helm, crew, sail jobs, routed gunners, Three hull
   damage and flooding. Only the GPU and the browser event loop are absent. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('../../vendor/three.min.js');
const env=vm.createContext({THREE});env.window=env;
for(const key of ['routes','guns','interior','rig','stairs','ornament','stack','fire','damage','salvo']){
  const file=path.join(__dirname,'../../src/deck-'+key+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),env,{filename:file});
}
const load=k=>require('../../src/deck-'+k+'.js');
function battle(preset='duel',dt=.1,seed=171,createDuel=load('duel').create){
  const scene=new THREE.Scene(),world=env.StackShip.create(scene);
  const flooding=load('flood').create((x,y)=>env.StackShip.slice(y).beam(x));
  const {modules,state:flood}=flooding;
  const motion=load('motion').create(),s=motion.state;
  const wind=load('wind').create();
  const damage=env.DeckDamage.create(scene,world,modules,(x,z)=>load('waves').surface(s,x,z),flood);
  const sim=load('routes').create(load('roster').fresh().crew,(k,x)=>{
    if(k===-1)return [x>119&&x<136?-6:-28,28];
    const radius=env.StackShip.slice(-32*k).beam(x)-10;
    if(k===0)return [[163,286,429].some(n=>Math.abs(x-n)<13)?0:-Math.min(radius,27),Math.min(radius,27)];
    if(k===1)return [178,215,300,381,424].some(n=>Math.abs(x-n)<8)?[-5,6]:[x<146||x>443?-8:-11,Math.min(radius,17)];
    return [x<184||x>402?-5:-9,Math.min(radius,15)];
  });
  const log=[],spent=[],onSpeak=(id,k)=>log.push([id,k,s.time]);
  const helm=load('helm').create(sim,onSpeak),h=helm.state;
  sim.enlist(load('roster').reserve());
  const systems=load('systems').create(false,onSpeak);
  s.gear=systems.parts;
  const rescue=load('rescue').create(sim,systems);
  const orders=load('orders').create({sim,motion,wind,flood,rescue,damage,modules,onSpeak,onVolley:q=>duel.launch(q),
    pay:(key,delta)=>{spent.push([key,delta,s.time]);return true}});
  const channel=load('channel').create(onSpeak);
  const duel=createDuel({motion,helm,wind,orders,damage,flood,rescue,modules,channel,onSpeak,systems,crew:sim.crew,seed});
  const d=duel.state,o=orders.state;
  if(preset)duel.start(preset);
  function step(input=0){
    if(d.result)return;
    sim.update(dt);
    const propulsion=damage.state.speedFactor*(1-flood.total)*systems.drive;
    const target=channel.guide(s,h,wind.state,duel.plan(propulsion),duel.locked()||flood.sinking);
    helm.update(dt,duel.locked()?0:input,s,flood.sinking,target);
    s.heading=h.heading;s.turnRate=h.rate;
    wind.update(dt,s,flood.sinking);
    motion.update(dt,flood.sinking?0:propulsion*d.throttle,wind.state);
    if(!duel.locked()&&!flood.sinking)channel.separate(s);
    flooding.update(dt,s);damage.update(dt);
    rescue.update(dt,modules,flood,damage,orders.state.phase==='cover'||duel.locked()?null:wind);
    orders.update(dt);duel.update(dt);
  }
  function run(seconds,input=0){
    for(let i=0;i<Math.round(seconds/dt)&&!d.result;i++)step(input);
  }
  function until(f,seconds=60){
    for(let i=0;i<seconds/dt&&!f()&&!d.result;i++)step();
    return !!f();
  }
  function status(){
    const n=x=>+x.toFixed(1);
    return [n(s.time),d.result||d.phase,d.tactic,n(d.range),n(d.angle),n(h.heading),n(s.speed),
      n(d.foe?.heading||0),n(d.foe?.speed||0),d.foe?.intent,n(flood.total*100),n((d.foe?.flood.total||0)*100),
      o.loaded,o.stationed,d.fired,d.hits,d.taken];
  }
  return {duel,orders,sim,s,h,d,o,wind,helm,motion,flood,flooding,damage,modules,rescue,log,spent,channel,systems,
    step,run,until,status,issue:orders.issue};
}
module.exports={battle};
if(require.main===module){
  for(const p of process.argv.slice(2)){
    const [preset,...commands]=p.split('/');
    const b=battle(preset);commands.forEach(b.issue);let step=0;
    console.log(p);
    while(!b.d.result&&b.s.time<150){
      b.run(5);
      if(process.env.TRACE||++step%5===0||b.d.result)console.log(b.status().join(' '));
    }
  }
}
