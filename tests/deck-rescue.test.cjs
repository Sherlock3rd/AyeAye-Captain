const test=require('node:test');
const assert=require('node:assert/strict');
const engine=require('../src/deck-roster.js');
const routes=require('../src/deck-routes.js');
const rescue=require('../src/deck-rescue.js');
const flood=require('../src/deck-flood.js');
const Wind=require('../src/deck-wind.js');

const xyz=c=>[c.x,c.y,c.z];
const hole=(section=2,band=2,side=1)=>({
  id:[side,band,section].join('/'),section,band,side,x:148+section*78,z:side*43,
  grade:2,patched:false,flow:band===2?.06:0
});
function setup(brig=false) {
  const sim=routes.create(engine.fresh().crew,k=>k===0?[-24,27]:k===1?[-7,12]:[-6,12]);
  const captain=sim.addCaptain();
  if(brig){
    sim.addHelmsman();sim.enlist(engine.reserve());
    const aboard=new Set([...sim.crew].sort(require('../src/deck-ships.js').compare).slice(0,8));
    for(const c of sim.crew)c.ashore=!aboard.has(c);
  }
  const ai=rescue.create(sim);
  const tasks=ai.state.tasks, people=sim.crew;
  const modules=[], fires=[], extinguished=[], patches=[];
  const water=[0,0,0,0,0], pool={water,sunk:false,sinking:false,
    drain(i,amt){water[i]=Math.max(0,water[i]-amt)}};
  const damage={
    state:{firePoints:fires},
    patch(m){m.patched=true;m.flow=0;patches.push(m.id)},
    extinguish(id){
      const index=fires.findIndex(f=>f.id===id);
      assert.ok(index>=0);fires.splice(index,1);extinguished.push(id);
    }
  };
  function run(seconds,wind) {
    for (let i=0;i<Math.round(seconds*30);i++) {
      sim.update(1/30);
      ai.update(1/30,modules,pool,damage,wind);
    }
  }
  return {sim,ai,people,captain,tasks,modules,water,damage,fires,patches,extinguished,run,pool};
}

test('a voyage has no arena wound limit, even after three complete rescues',()=>{
  const {ai,people,tasks,run}=setup();
  for(let n=0;n<3;n++){
    ai.wound(0);
    assert.ok(tasks[0].injured);
    for(let i=0;i<1500&&tasks[0].injured;i++)run(1/30);
    assert.ok(!tasks[0].injured&&!people[0].dead);
    assert.equal(tasks[0].wounds,undefined);
  }
});

test('when a stretcher bearer dies, the patient can be picked up again',()=>{
  const {ai,tasks,run,people}=setup();
  ai.limitWounds(3);
  ai.wound(0);
  for(let i=0;i<400&&!ai.state.transports.length;i++)run(1/30);
  const trip=ai.state.transports[0],helper=trip.helpers[0];
  tasks[helper].wounds=2;ai.wound(helper);
  run(1/30);
  assert.ok(people[helper].dead&&!ai.state.transports.includes(trip));
  assert.ok(!tasks[0].transport||ai.state.transports.some(t=>t.patient===0));
  for(let i=0;i<1800&&tasks[0].injured;i++)run(1/30);
  assert.ok(!tasks[0].injured);
  assert.equal(tasks[0].wounds,1);
});

test('normal watches and the player remain independent of emergency dispatch',()=>{
  const {sim,people,ai,captain,tasks,run}=setup();
  const from=xyz(people[0]);
  const dest=sim.order(6,-1,113,5);
  assert.equal(tasks.length,6);
  assert.equal(ai.override(6),false);
  run(1);
  assert.notDeepEqual(xyz(people[0]),from);
  assert.ok(tasks.every(t=>t.kind==='patrol'));
  ai.setEnabled(false);ai.reset();run(10);
  assert.deepEqual(xyz(captain),xyz(dest));
});

test('wet holes preempt dry repairs; a specialist has to arrive and work before patching',()=>{
  const {ai,run,tasks,people,modules,patches}=setup();
  const dry=hole(1,0), wet=hole(4,2);
  modules.push(dry,wet,{...hole(3),grade:1});
  run(.5);
  assert.equal(tasks[1].kind,'patch');
  assert.equal(tasks[1].targetId,wet.id);
  assert.ok(tasks.some(t=>t.kind==='patch' && t.targetId===dry.id));
  assert.equal(tasks[1].working,false);
  assert.equal(tasks[1].progress,0);
  assert.equal(people[1].moving,true);
  run(6);
  assert.equal(tasks[1].working,true);
  assert.ok(tasks[1].progress>0 && tasks[1].progress<1);
  // The nearer dry site may already be sealed. The distant wet site
  // must still be under repair by the specialist who actually reached it.
  assert.ok(!patches.includes(wet.id));
  run(25);
  // The nearest second responder may finish the dry hole first.
  assert.deepEqual(patches.sort(),[wet.id,dry.id].sort());
  assert.equal(people[1].ordered,false);
  assert.equal(ai.state.tasks[1].kind,'patrol');
});

test('two concurrent leaks retain separate owners despite alternating wave pressure',()=>{
  const {tasks,people,modules,run,patches,water}=setup();
  modules.push(hole(2,1,1),hole(2,1,-1),hole(0,0));
  water[2]=.65;
  let owners;
  for(let i=0;i<45;i++){
    modules[0].flow=i%2?.13:.001;
    modules[1].flow=i%2?.001:.13;
    run(.1);
    const ids=tasks.map(t=>t.kind==='patch'?t.targetId:null);
    if (!owners) owners=ids;
    assert.deepEqual(ids,owners);
    assert.equal(new Set(ids.filter(Boolean)).size,2);
    assert.ok(tasks.some(t=>t.kind==='pump'));
  }
  const checked=new Set();
  for(let n=0;n<600 && patches.length<3;n++){
    run(1/30);
    tasks.forEach((t,i)=>{
      if (t.kind!=='patch' || !t.working) return;
      const m=modules.find(m=>m.id===t.targetId), c=people[i];
      assert.equal(c.deck,m.band===0?1:2);
      assert.ok(c.z*m.side>0 && Math.abs(c.x-m.x)<=24);
      assert.equal(t.z,m.z);
      checked.add(m.id);
    });
  }
  assert.equal(checked.size,3);
  assert.deepEqual(patches.sort(),modules.map(m=>m.id).sort());
});

test('crowded bow slots are handed to a worker within reach rather than looping on the wrong side',()=>{
  for(const side of [-1,1]){
    const {sim,modules,run,patches,people,tasks}=setup();
    sim.order(0,2,455,side*3);
    sim.order(2,2,439,side*3);
    sim.update(20);
    modules.push(hole(4,2,side));
    run(1);
    const id=tasks.findIndex(t=>t.kind==='patch');
    assert.ok(id>=0 && tasks[id].working);
    assert.ok(people[id].z*side>0 && people[id].x>=436);
    run(10);
    assert.deepEqual(patches,[modules[0].id]);
  }
});

test('wounded repairer hands off progress while the medic, pump and fire party act in parallel',()=>{
  const {ai,people,modules,water,fires,run,tasks,patches}=setup();
  modules.push(hole(2));
  run(3.5);
  assert.equal(tasks[1].working,true);
  const before=tasks[1].progress;
  assert.ok(before>0);
  const worker=people[1];
  assert.equal(ai.impact({...modules[0],x:worker.x,z:worker.z}),1);
  modules.push(hole(4));
  water[2]=.72;
  fires.push({id:'burn',deck:0,x:440,z:30,age:1});
  run(.1);
  const replacement=tasks.findIndex(t=>t.targetId===modules[0].id);
  assert.ok(replacement!==1 && replacement>=0);
  assert.ok(tasks[replacement].progress>=before);
  assert.deepEqual(tasks.map(t=>t.kind).sort(),['fire','injured','patch','patch','pump','rescue']);
  run(30);
  assert.deepEqual(patches.sort(),modules.map(m=>m.id).sort());
  assert.equal(tasks[1].injured,false);
});

test('a fire blocking a repair berth is suppressed first instead of making every responder evacuate',()=>{
  const {ai,modules,fires,extinguished,run,tasks,patches,water}=setup();
  modules.push(hole(0,0,-1),hole(2,2,1));
  water[2]=.27;
  ai.impact(modules[0]);
  fires.push({id:'deck',x:350,z:25,deck:0,age:5},
             {id:'berth',x:304,z:23,deck:2,age:4});
  run(.5);
  assert.ok(tasks.some(t=>t.kind==='fire' && t.targetId==='berth'));
  assert.ok(!tasks.some(t=>t.kind==='patch' && t.targetId===modules[1].id));
  run(44);
  assert.deepEqual(extinguished.sort(),['berth','deck']);
  assert.deepEqual(patches.sort(),modules.map(m=>m.id).sort());
  assert.ok(tasks.every(t=>t.kind==='patrol'));
});

test('manual orders interrupt trimming, paused or sinking ships cannot pull, and rescue toggle leaves trimming on',()=>{
  const {sim,ai,run,tasks,people,pool,damage,modules}=setup();
  const progress=new Map(), pulled=[];
  const wind={jobs:[
    {id:'main',x:266,deck:0,z:-24,reason:'转主帆'},
    {id:'fore',x:362,deck:0,z:-24,reason:'转前帆'},
    {id:'aft',x:229,deck:0,z:24,reason:'转后帆'}
  ],pull(id,dt){
    const worker=tasks.findIndex(t=>t.kind==='trim' && t.targetId===id);
    const c=people[worker],rope=this.jobs.find(j=>j.id===id);
    assert.ok(c && rope && c.deck===0 && !c.moving);
    assert.ok(Math.hypot(c.x-rope.x,c.z-rope.z)<3.1);
    const value=(progress.get(id)||0)+dt*.2;
    progress.set(id,value);pulled.push(id);
    if(value>=1)this.jobs=this.jobs.filter(j=>j.id!==id);
    return Math.min(1,value);
  }};
  ai.setEnabled(false);
  run(.1,wind);
  assert.ok(tasks[0].kind==='trim');
  assert.equal(tasks.filter(t=>t.kind==='trim').length,2);
  assert.ok(tasks.some(t=>t.action==='前往调帆'));
  assert.equal(pulled.length,0);
  // Wait for a real arrival. The first watch starts at x=148 and x=460.
  for(let t=0;t<120&&!pulled.length;t++)run(1/30,wind);
  const actor=tasks.findIndex(t=>t.kind==='trim' && t.working);
  assert.ok(actor>=0 && tasks[actor].progress>0);
  const length=pulled.length;
  ai.update(0,modules,pool,damage,wind);
  assert.equal(pulled.length,length);
  assert.ok(ai.override(actor));
  sim.order(actor,1,136);
  run(1,wind);
  assert.equal(tasks[actor].kind,'manual');
  assert.ok(tasks.some(t=>t.kind==='trim'));
  const before=pulled.length;
  pool.sinking=true;run(1,wind);
  assert.equal(pulled.length,before);
  assert.ok(tasks.every(t=>t.kind!=='trim'));
});

test('real wind orders finish all three yards and resume interrupted trimming after damage control',()=>{
  const {ai,run,tasks,modules,water,fires,people}=setup(), wind=Wind.create();
  const sea={sea:0,time:0,roughness:0,sail:1,targetSail:1};
  wind.setDirection(90);wind.update(4,sea);
  assert.equal(wind.jobs.length,3);
  run(2,wind);
  const interrupted=wind.state.yards.map(y=>y.angle);
  const casualty=people[2];
  ai.impact({...hole(1,0),x:casualty.x,z:casualty.z});
  modules.push(hole(0),hole(4));
  water[1]=.4;
  fires.push({id:'f',deck:1,x:438,z:-28,age:3});
  run(.4,wind);
  assert.equal(tasks.filter(t=>t.kind==='trim').length,0);
  assert.deepEqual(wind.state.yards.map(y=>y.angle),interrupted);
  run(50,wind);
  assert.equal(wind.jobs.length,0);
  assert.equal(wind.state.trim,1);
  assert.ok(tasks.every(t=>t.kind==='patrol'));
});

test('a casualty stays on the original step until the medic can actually reach it',()=>{
  const {sim,ai,people,tasks,run}=setup();
  sim.takeStair(1,0);
  sim.update((62+16+20)/44);
  const victim=people[0], at=xyz(victim);
  assert.equal(victim.climbing,true);
  assert.equal(ai.impact({...hole(1,0),x:victim.x,z:victim.z}),0);
  assert.equal(ai.override(0),false);
  run(1);
  assert.deepEqual(xyz(victim),at);
  assert.equal(tasks[0].injured,true);
  assert.equal(tasks[3].kind,'rescue');
  assert.equal(tasks[3].progress,0);
  let seen=false;
  for(let n=0;n<600 && tasks[0].injured;n++){
    if(!ai.state.transports.length)assert.deepEqual(xyz(victim),at);
    if (tasks[3].working) {
      seen=true;
      assert.ok(ai.state.transports.some(t=>t.patient===0));
    }
    run(1/30);
  }
  assert.ok(seen);
  assert.equal(tasks[0].injured,false);
  run(10);
  assert.equal(victim.deck,1);
  assert.equal(people[3].ordered,false);
});

test('Kraken deck blows use the tip, not the plank below, and never select distant crew',()=>{
  const {ai,tasks,people}=setup(),panel=hole(2,0);
  const hit={x:304,y:0,z:32,kind:'deck'};
  const stand=(id,deck,x,z)=>Object.assign(people[id],{deck,x,z,y:198+deck*40});
  stand(0,0,340,24);stand(1,1,304,32);stand(2,0,304,-6);
  stand(3,0,304,22);stand(4,0,380,27);stand(5,0,310,25);
  people[5].ashore=true;
  assert.equal(ai.impact(panel,hit),3);
  assert.match(tasks[3].reason,/触手砸伤/);
  assert.equal(ai.impact(panel,hit),0);
  assert.equal(ai.impact(panel,hit),null);
  // The cabin below the raised helm is not exposed.
  stand(4,0,148,21);
  assert.equal(ai.impact(hole(0,0),{...hit,x:148,y:28}),null);
  assert.equal(ai.impact(hole(0,0),{...hit,x:148}),4);
  assert.equal(ai.impact(panel),1);
  assert.equal(tasks[1].reason,'炮击受伤，等待包扎');
});

test('a hull pierce injures only nearby personnel in the hold on the breached side',()=>{
  const {ai,tasks,people}=setup(),panel=hole(2,2,-1);
  const hit={x:304,y:-73,z:-50,kind:'pierce'};
  for(const c of people)Object.assign(c,{deck:1,y:238,x:304,z:-8});
  Object.assign(people[0],{deck:2,y:278,x:304,z:-9});
  Object.assign(people[1],{deck:2,y:278,x:304,z:13});
  Object.assign(people[2],{deck:2,y:278,x:420,z:-9});
  assert.equal(ai.impact(panel,hit),0);
  assert.match(tasks[0].reason,/船底被刺穿/);
  assert.equal(ai.impact(panel,hit),null);
});

test('an eight-person brig intercepting eight piercing arms can still tend its casualties',t=>{
  const Kraken=require('../src/deck-kraken.js'),Crew=require('../src/deck-kraken-crew.js');
  const Guns=require('../src/deck-guns.js');
  let seed=103849,casualties=0,peak=0;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let trial=0;trial<24;trial++){
    const {sim,ai,tasks,run,damage,pool,modules}=setup(true);
    modules.push(...flood.create(()=>50).modules);
    run(random()*20);
    const kraken=Kraken.create({motion:{state:{north:0,east:0,heading:0,speed:4}},modules,random,
      muzzle:g=>Guns.playerMuzzle(g,50),
      onStrike(panel,hit){
        panel.grade=2;panel.patched=false;
        if(ai.impact(panel,hit)!=null)casualties++;
        peak=Math.max(peak,tasks.filter(p=>p.injured).length);
      }});
    const crew=Crew.create({kraken,sim,tasks}),k=kraken.state;
    kraken.start({count:8});
    for(let i=0;i<750&&kraken.active();i++){
      const arm=k.attackers.find(id=>k.arms[id].swing.kind==='pierce')??(k.alive===1?k.attackers[0]:null);
      if(arm!=null&&k.selected!==arm)kraken.target(arm);
      kraken.update(.1);crew.update(.1);sim.update(.1);ai.update(.1,modules,pool,damage);
    }
    assert.equal(k.result,'escaped');
    assert.equal(k.hitCount,16);
    assert.equal(k.strikes.length,7);
    assert.ok(k.strikes.every(e=>e.kind==='deck'));
    run(45);
    assert.equal(tasks.filter(p=>p.injured).length,0,'trial '+trial);
    assert.equal(ai.state.transports.length,0);
  }
  assert.ok(casualties>0&&peak<6);
  t.diagnostic('24 brig encounters, '+casualties+' injuries, '+peak+' simultaneous injuries at most');
});

test('carriers can reach the infirmary even when nearby resting positions are reserved',()=>{
  const {sim,ai,run,tasks,people}=setup();
  for(const [id,x] of [[1,429],[2,445],[4,461]])sim.order(id,1,x,5,{berth:true});
  people[5].ashore=true;
  run(15);
  ai.wound(0);
  for(let i=0;i<400&&!ai.state.transports.length;i++)run(1/30);
  const trip=ai.state.transports[0];
  assert.equal(trip?.phase,'carry');
  assert.equal(trip.helpers[0],3);
  run(25);
  assert.equal(tasks[0].injured,false);
  assert.equal(ai.state.transports.length,0);
});

test('a packed gun rail still lets the medic collect a musket casualty from the aisle',()=>{
  for(const side of [-1,1]){
    const {ai,people,tasks,run}=setup();
    for(const [id,x] of [315,296,340,177,276,364].entries()){
      Object.assign(people[id],{deck:0,x,y:198,z:side*24,path:[],moving:false,ordered:true});
    }
    ai.wound(0,'火枪负伤，等待包扎');
    run(.1);
    assert.equal(tasks[3].kind,'rescue');
    const pickup=people[3].path.at(-1);
    assert.ok(pickup&&Math.hypot(pickup.x-315,pickup.z-side*24)<=33,'reserve a reachable pickup');
    let carried=false,treated=false;
    for(let tick=0;tick<30*24&&tasks[0].injured;tick++){
      run(1/30);
      const trip=ai.state.transports.find(t=>t.patient===0);
      if(trip?.phase==='carry')carried=true;
      if(trip?.phase==='treat')treated=true;
    }
    assert.ok(carried&&treated);
    assert.equal(tasks[0].injured,false);
    assert.equal(ai.state.transports.length,0);
  }
});

test('a stretcher finishing the last step onto the infirmary floor leaves a routable sailor',()=>{
  const {sim,ai,run,tasks,people}=setup();
  const p=people[0],lead=people[3];
  // The carrier has reached the bed, the patient is still trailing on
  // an incline. Near the bed is not the same as standing on its deck.
  Object.assign(lead,{x:445,y:238,z:5,deck:1,ordered:true,moving:false,path:[]});
  Object.assign(p,{x:441,y:237,z:4,deck:1});
  ai.wound(p.id);
  const trip={patient:p.id,helpers:[lead.id],mode:'drag',elapsed:0,phase:'carry'};
  ai.state.transports.push(trip);
  run(1/30);
  assert.equal(trip.phase,'carry');
  run(.2);
  assert.equal(trip.phase,'treat');
  assert.deepEqual(xyz(p),[445,238,5]);
  run(6.2);
  assert.equal(tasks[p.id].injured,false);
  assert.ok(sim.order(p.id,0,338,10));
  run(10);
  assert.equal(p.deck,0);
  assert.equal(p.y,routes.DECKS[0].y);
});

test('clearing movement at port entry resumes the carry without skipping travel or bandaging',()=>{
  const {ai,run,tasks,people}=setup();
  ai.wound(0);
  for(let i=0;i<400&&!ai.state.transports.length;i++)run(1/30);
  const trip=ai.state.transports[0];
  assert.equal(trip?.phase,'carry');
  const lead=people[trip.helpers[0]];
  assert.ok(lead.moving);
  for(const c of people)Object.assign(c,{path:[],moving:false,ordered:true});
  const at=xyz(lead);
  run(1/30);
  assert.deepEqual(xyz(lead),at);
  assert.ok(lead.moving);
  for(let i=0;i<450&&trip.phase==='carry';i++)run(1/30);
  assert.equal(trip.phase,'treat');
  assert.equal(lead.deck,1);
  assert.ok(Math.abs(lead.x-445)<30);
  run(5);
  assert.equal(tasks[0].injured,true);
  run(1.1);
  assert.equal(tasks[0].injured,false);
  assert.equal(ai.state.transports.length,0);
});

test('when the medic is down, another worker can save them; repeated hits spare the captain',()=>{
  const {ai,tasks,people,captain,run}=setup();
  const medic=people[3];
  assert.equal(ai.impact({...hole(4,0),x:medic.x,z:medic.z}),3);
  run(.1);
  assert.equal(tasks.filter(t=>t.kind==='rescue').length,1);
  run(22);
  assert.equal(tasks[3].injured,false);
  const hits=Array.from({length:6},()=>ai.impact(hole()));
  assert.deepEqual([...hits].sort(),[0,1,2,3,4,5]);
  assert.equal(ai.impact(hole()),null);
  assert.ok(tasks.every(t=>t.injured));
  assert.deepEqual(xyz(captain),[244,198,8]);
  ai.reset();
  assert.ok(tasks.every(t=>!t.injured));
});

test('fire parties work separately, extinguish by id and stand down after suppression',()=>{
  const {tasks,fires,run,extinguished}=setup();
  fires.push({id:'a',x:345,z:29,deck:0,age:7},{id:'b',x:160,z:-29,deck:1,age:3},
    {id:'c',x:270,z:25,deck:2,age:2});
  run(1);
  assert.equal(tasks.filter(t=>t.kind==='fire').length,2);
  assert.deepEqual(extinguished,[]);
  run(38);
  assert.deepEqual(extinguished.sort(),['a','b','c']);
  assert.ok(tasks.every(t=>t.kind==='patrol'));
});

test('disabled emergency work does not prevent injury and reset restores the crew',()=>{
  const {ai,sim,tasks,fires,run,modules,water}=setup();
  ai.setEnabled(false);
  fires.push({id:'large',deck:0,x:148,z:20,age:9});
  sim.order(0,0,148,0);
  modules.push(hole());
  water[2]=.42;
  run(5);
  assert.equal(tasks[0].injured,true);
  assert.equal(tasks[0].action,'重伤待救');
  assert.equal(modules[0].patched,false);
  assert.equal(water[2],.42);
  ai.reset();
  assert.equal(tasks[0].injured,false);
  assert.equal(ai.state.enabled,false);
});

test('manual rerouting is respected and disabling the response releases only AI-owned jobs',()=>{
  const {sim,ai,tasks,run,modules,people}=setup();
  modules.push(hole(4));
  run(.5);
  assert.equal(tasks[1].kind,'patch');
  assert.equal(ai.override(1),true);
  const dest=sim.order(1,2,193,-5);
  const path=people[1].path;
  run(1);
  assert.equal(tasks[1].kind,'manual');
  assert.equal(people[1].path,path);
  assert.ok(tasks.some(t=>t.kind==='patch'));
  ai.setEnabled(false);
  run(6);
  assert.deepEqual(xyz(people[1]),xyz(dest));
  assert.equal(people[1].ordered,true);
  assert.ok(tasks.every(t=>!t.working));
  assert.equal(modules[0].patched,false);
});

test('non-responders evacuate a deep hold and no one pumps from another deck',()=>{
  const {sim,people,tasks,run,water,pool}=setup();
  sim.order(2,2,300,0);
  sim.update(10);
  water[2]=.96;
  run(.5);
  assert.equal(water[2],.96);
  run(1);
  assert.equal(tasks[2].kind,'retreat');
  run(8);
  assert.ok(water[2]<.96);
  assert.ok(people[2].deck!==2);
  pool.sinking=true;
  run(15);
  assert.ok(people.slice(0,6).every(c=>c.deck===0));
  assert.ok(tasks.every(t=>!t.working));
});

test('real flood simulation: stopping the fire leaves time to seal five holes, but requires supplies',()=>{
  for(const [count,supply] of [[1,1],[5,5],[5,0]]){
    const {sim,damage}=setup(), hull=flood.create(()=>43);
    let planks=supply;
    const ai=rescue.create(sim,null,(key,n)=>{
      assert.equal(key,'timber');assert.equal(n,-1);assert.ok(planks>0);planks--;return true;
    },()=>planks);
    const sea={pitch:0,roll:0,heave:0};
    const low=hull.modules.filter(m=>m.band===2 && m.side===-1);
    for(const section of [2,1,3,0,4].slice(0,count))low[section].grade=2;
    let max=0;
    for(let i=0;i<1200 && !hull.state.sunk;i++){
      sim.update(.1);
      hull.update(.1,sea,()=>-72);
      ai.update(.1,hull.modules,hull.state,damage);
      max=Math.max(max,hull.state.total);
    }
    if(supply){
      assert.equal(low.filter(m=>m.patched).length,count);
      assert.equal(planks,0);
      assert.ok(max>.02 && hull.state.total<.002);
      assert.equal(hull.state.sunk,false);
    }else{
      assert.ok(low.every(m=>!m.patched));
      assert.equal(hull.state.sunk,true);
    }
  }
});

test('splinters only reach a nearby hand on the struck side of the same deck',()=>{
  const {ai,people,tasks}=setup(),panel=hole(2,0);
  const hit={kind:'splinters',x:298,y:-16,z:54};
  for(const c of people)Object.assign(c,{deck:1,x:390,y:238,z:10});
  Object.assign(people[0],{deck:0,x:298,y:198,z:23});
  Object.assign(people[1],{deck:2,x:298,y:278,z:15});
  Object.assign(people[2],{x:298,z:-3});
  Object.assign(people[3],{x:298,portAway:true});
  assert.equal(ai.impact(panel,hit),null);
  assert.equal(tasks.filter(t=>t.injured).length,0);
  people[3].portAway=false;assert.equal(ai.impact(panel,hit),3);
  assert.equal(ai.impact(panel,hit),null);
  assert.equal(ai.impact(panel,{...hit,y:3}),0);
  assert.equal(ai.impact(hole(2,2),{...hit,y:-53}),1);
});
test('four seconds of musket cover are shared across volleys and reset between fights',()=>{
  const {ai,run}=setup();
  assert.ok(ai.rifleHit(0));assert.ok(!ai.rifleHit(5));run(3.9);
  assert.ok(!ai.rifleHit(5));run(.2);assert.ok(ai.rifleHit(5));
  ai.reset();assert.ok(ai.rifleHit(0));
});
