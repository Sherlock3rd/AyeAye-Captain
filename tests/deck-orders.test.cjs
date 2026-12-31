const test=require('node:test');
const assert=require('node:assert/strict');
const engine=require('../src/deck-roster.js');
const routes=require('../src/deck-routes.js');
const orders=require('../src/deck-orders.js');
const rescue=require('../src/deck-rescue.js');
const Wind=require('../src/deck-wind.js');
const Motion=require('../src/deck-motion.js');
const Flood=require('../src/deck-flood.js');

const dt=1/30;
function setup(reserves=false){
  const sim=routes.create(engine.fresh().crew,(k,x)=>{
    if(k===-1)return [-28,28];
    if(k===0)return [[163,286,429].some(n=>Math.abs(x-n)<13)?0:-27,27];
    if(k===1)return [178,215,300,381,424].some(n=>Math.abs(x-n)<8)?[-5,6]:[-11,17];
    return [-9,15];
  });
  sim.addCaptain();sim.addHelmsman();
  if(reserves)sim.enlist(engine.reserve());
  const ai=rescue.create(sim),wind=Wind.create(),motion=Motion.create();
  const {state:flood,modules}=Flood.create(()=>45);
  const log=[],shots=[],tasks=ai.state.tasks;
  const damage={state:{firePoints:[]},patch(m){m.patched=true;m.flow=0}};
  const ctl=orders.create({sim,rescue:ai,wind,motion,flood,modules,damage,
    onSpeak:(id,key)=>log.push({id,key,time:motion.state.time}),onVolley:q=>shots.push(q)});
  const {state,issue}=ctl;
  function tick(){
    sim.update(dt);
    wind.update(dt,motion.state);
    motion.update(dt,1,wind.state);
    ai.update(dt,modules,flood,damage,wind);
    ctl.update(dt);
  }
  function run(seconds){
    for(let i=0;i<Math.round(seconds/dt);i++)tick();
  }
  function wait(condition,limit=30){
    for(let i=0;i<Math.round(limit/dt);i++){
      if(condition())return;
      tick();
    }
    assert.ok(condition(),'Timed out: '+JSON.stringify({state,tasks}));
  }
  return {sim,ai,wind,motion,flood,modules,damage,ctl,state,issue,tasks,log,shots,run,wait,tick};
}

test('Automatic stand-down starts the real stowing jobs without a spoken command or delay',()=>{
  const {state,issue,log,wait,tasks,run}=setup(true);
  assert.ok(issue('ready'));wait(()=>state.battle);run(2);
  assert.ok(issue('standDown',{afterBattle:true}));
  assert.equal(state.pending,null);assert.equal(state.battle,false);assert.equal(state.phase,'standDown');
  assert.equal(log.filter(e=>e.key==='standDown').length,0);
  run(.1);assert.ok(tasks.some(t=>t.kind==='standDown'));
  wait(()=>state.phase!=='standDown',90);
  assert.ok(state.stations.every(g=>!g.ready));
});

test('Skipping the cutter chase cancels the captain’s own sail assignment before changing ships',()=>{
  const {sim,motion,ctl,state,issue,wait,tasks}=setup(true);
  Object.assign(motion.state,{sail:.5,targetSail:.5,compactRig:true,compactRigReady:true,fteCaptainSail:true});
  assert.ok(issue('sail100'));
  wait(()=>sim.crew[6].captainOrder);
  assert.equal(state.sail,'sail100');
  assert.equal(tasks[6].kind,'sail');
  ctl.reset();
  assert.equal(state.sail,null);
  assert.ok(!sim.crew[6].captainOrder);
  assert.equal(tasks[6].kind,'bridge');
  assert.equal(tasks[6].working,false);
});

test('The captain calls sail orders before work, releases the anchor quickly and weighs it with hands',()=>{
  const {sim,motion,ctl,state,issue,tasks,log,run,wait}=setup();
  const ship=motion.state;
  assert.ok(issue('sail0'));
  assert.deepEqual(log,[{id:6,key:'sail0',time:0}]);
  assert.equal(ctl.planned().sail,0);
  for(const step of [0,NaN,-1,Infinity])ctl.update(step);
  run(.95);
  assert.equal(log.length,1);
  assert.equal(ship.targetSail,1);
  assert.ok(!tasks.some(t=>t.kind==='sail'));
  wait(()=>tasks.some(t=>t.kind==='sail'));
  const actor=tasks.findIndex(t=>t.kind==='sail');
  assert.equal(actor,log[1].id);
  assert.ok(log[1].time>=1&&actor<6&&sim.crew[actor].moving);
  assert.equal(ship.targetSail,1);
  wait(()=>state.sailProgress>.4);
  assert.equal(tasks[actor].working,true);
  assert.equal(ship.targetSail,1);
  wait(()=>ship.targetSail===0);
  for(const target of [.5,1]){
    issue(target===1?'sail100':'sail50');
    wait(()=>ship.targetSail===target);
  }
  assert.equal(issue('weigh'),false);
  assert.ok(issue('anchor'));
  assert.equal(issue('anchor'),false);
  wait(()=>state.anchorProgress>.45);
  assert.ok(!tasks.some(t=>t.kind==='anchor'));
  assert.equal(ship.anchored,false);
  wait(()=>ship.anchored);
  run(4);
  assert.equal(ship.speed,0);
  issue('weigh');
  wait(()=>state.anchorProgress>.7);
  assert.equal(ship.anchored,true);
  wait(()=>!ship.anchored);
  run(3);
  assert.ok(ship.speed>3);
});

test('Voice queue allows quick battle and ammo commands, firing consumes only loaded guns and reloads',()=>{
  const {ctl,state,issue,tasks,log,shots,sim,run,wait}=setup();
  assert.ok(!issue('volley')&&!issue('port')&&!issue('bad'));
  const initial=sim.crew.slice(6).map(c=>[c.x,c.y,c.z]);
  for(const key of ['ready','chain','port'])assert.ok(issue(key));
  assert.equal(state.battle,false);
  assert.deepEqual(state.queue,['chain','port']);
  assert.deepEqual(ctl.planned(),{battle:true,phase:'ready',ammo:'chain',side:'port',anchor:false,sail:1});
  run(1.3);
  assert.equal(state.phase,'ready');
  assert.deepEqual(ctl.volley(),[]);
  wait(()=>state.side==='port'&&state.loaded===4&&state.stationed===6);
  assert.deepEqual(log.filter(t=>t.id===6).map(t=>t.key),['ready','chain','port']);
  for(const key of ['ready','chain','port']){
    const posts=log.filter(t=>t.key===key);
    assert.ok(posts[0].id===6&&posts[1].id<6&&posts[1].time-posts[0].time>=1);
  }
  assert.equal(state.stationed,6);
  assert.ok(tasks.every(t=>t.kind==='battle'&&t.side===-1&&t.progress===1));
  assert.ok(sim.crew.slice(0,6).every(c=>c.z<0&&!c.moving));
  issue('volley');run(.9);
  assert.deepEqual(shots,[]);
  wait(()=>shots.length);
  assert.equal(shots[0].length,4);
  assert.equal(new Set(shots[0].map(g=>g.key)).size,4);
  assert.deepEqual(log.filter(t=>t.key==='volley').map(t=>t.id),[6,4]);
  assert.ok(shots[0].every(q=>q.side===-1&&q.ammo==='chain'));
  assert.deepEqual(ctl.volley(),[]);
  wait(()=>state.loaded===4);
  issue('fireball');
  wait(()=>state.ammo==='fireball');
  assert.equal(state.loaded,0);
  wait(()=>state.loaded===4);
  issue('starboard');
  wait(()=>state.side==='starboard'&&state.loaded===4);
  const other=ctl.volley();
  assert.equal(other.length,4);
  assert.ok(other.every(q=>q.side===1&&q.ammo==='fireball'));
  assert.deepEqual(sim.crew.slice(6).map(c=>[c.x,c.y,c.z]),initial);
});

test('Cover seeks nearby shelter, side orders return to guns, stand-down secures them and restores all watches',()=>{
  const {sim,state,issue,tasks,ctl,wait,ai}=setup();
  issue('ready');issue('both');
  const visited=new Set();
  wait(()=>{
    for(const t of tasks)if(t.kind==='load'&&t.working)visited.add([t.deck,t.gunX,t.side].join('/'));
    return state.loaded===8&&state.stationed===6;
  });
  assert.equal(visited.size,8);
  const p=sim.crew.map(c=>({...c}));
  issue('cover');
  wait(()=>state.covered===6);
  assert.ok(tasks.every((t,i)=>t.kind==='cover'&&p[i].deck===t.deck&&Math.abs(p[i].x-t.x)<55));
  assert.equal(ai.impact({x:304,band:0,side:1}),null);
  assert.equal(state.loaded,0);
  assert.equal(issue('volley'),false);
  assert.deepEqual(ctl.volley(),[]);
  issue('both');wait(()=>state.loaded===8&&state.stationed===6);
  assert.equal(state.stations.filter(g=>g.side===1).length,4);
  issue('standDown');
  wait(()=>state.phase==='standDown');
  assert.equal(state.battle,false);
  assert.ok(tasks.every(t=>['收炮','收弹','返回炮位'].includes(t.action)));
  assert.deepEqual(ctl.volley(),[]);
  wait(()=>tasks.some(t=>t.action==='返回岗位'));
  wait(()=>state.phase==='watch');
  assert.ok(sim.crew.slice(0,6).every(c=>!c.ordered&&!c.captainOrder));
  assert.ok(tasks.every(t=>t.kind==='patrol'));
  assert.equal(state.stations.length,0);
});

test('A damaged port blocks fire, sealing it restores its own loading cycle, rescue and trimming preempt battle',()=>{
  const {state,issue,modules,wind,tasks,ctl,ai,wait}=setup();
  issue('ready');issue('both');wait(()=>state.loaded===8);
  const hit=modules.find(m=>m.side===1&&m.section===1&&m.band===0);
  ai.setEnabled(false);
  hit.grade=2;
  const fired=ctl.volley();
  assert.equal(fired.length,7);
  assert.ok(!fired.some(q=>q.x===226&&q.side===1));
  wait(()=>state.loaded===7);
  assert.equal(state.blocked,1);
  ai.setEnabled(true);
  wait(()=>tasks.some(t=>t.kind==='patch'&&t.working));
  wait(()=>hit.patched);
  assert.ok(state.loaded<8);
  wait(()=>state.loaded===8);
  assert.ok(ctl.volley().some(q=>q.side===1&&q.x===226&&q.deck===1));
  wind.setDirection(90);
  wait(()=>tasks.some(t=>t.kind==='trim'&&t.working));
  assert.ok(state.stationed<6);
  wait(()=>!wind.jobs.length&&state.loaded===8,55);
  assert.ok(wind.state.trim>.99);
});

test('Standing down under cover requires a return to loaded guns before unloading',()=>{
  const {state,issue,tasks,wait}=setup();
  issue('ready');issue('both');wait(()=>state.loaded===8);
  issue('cover');wait(()=>state.covered===6);
  issue('standDown');wait(()=>state.phase==='standDown');
  assert.ok(tasks.some(t=>t.action==='返回炮位'));
  assert.ok(state.stations.every(g=>g.ammo&&!g.ready));
  wait(()=>tasks.some(t=>t.action==='收炮'&&t.working));
  wait(()=>state.phase==='watch');
  assert.ok(tasks.every(t=>t.kind==='patrol'));
});

test('A hurt anchor operator is replaced, then rescued. Abandoning ship clears pending and active assignments',()=>{
  const {state,issue,ai,sim,ctl,tasks,flood,motion,wait,tick}=setup();
  issue('ready');issue('both');issue('anchor');
  wait(()=>motion.state.anchored);issue('weigh');
  wait(()=>state.anchorCrew>=2);
  const actor=state.anchorHands[0];ai.wound(actor);
  assert.ok(tasks[actor].injured);
  tick();assert.ok(!state.anchorHands.includes(actor));
  wait(()=>tasks.some((t,i)=>i!==actor&&t.kind==='anchor'));
  wait(()=>!motion.state.anchored,45);
  wait(()=>state.loaded===8,90);
  issue('chain');issue('volley');
  flood.sinking=true;tick();
  assert.deepEqual(ctl.volley(),[]);
  assert.equal(state.pending,null);
  assert.equal(state.queue.length,0);
  assert.ok(!issue('anchor'));
  assert.ok(!sim.crew.some(c=>c.captainOrder));
  flood.sinking=false;ai.reset();ctl.reset();
  assert.ok(!state.battle&&!motion.state.anchored);
});

test('Crowded posts, mid-climb reversals and simultaneous duty orders settle without duplicate workers',()=>{
  for(const [deck,x,z] of [[1,304,14],[1,226,-11],[0,476,24],[0,429,19],[0,248,24]]){
    const {sim,state,issue,wind,motion,tasks,ctl,wait,run}=setup();
    sim.order(6,deck,x,z);
    run(10);
    assert.ok(!sim.crew[6].moving);
    for(const key of ['ready','cover','standDown','ready','anchor','sail50','fireball','starboard']){
      assert.ok(issue(key));
    }
    run(4);wind.setDirection(90);
    wait(()=>!state.pending&&!state.queue.length&&!state.sail&&!state.anchor&&
      !wind.jobs.length&&state.loaded===4&&state.stationed===6,60);
    assert.equal(motion.state.targetSail,.5);
    assert.ok(motion.state.anchored);
    assert.equal(state.ammo,'fireball');
    assert.ok(tasks.every(t=>t.kind==='battle'&&t.side===1));
    assert.equal(new Set(ctl.volley().map(q=>q.x)).size,4);
    issue('weigh');issue('standDown');
    wait(()=>state.phase==='watch'&&!motion.state.anchored,45);
    assert.ok(tasks.every(t=>t.kind==='patrol'));
  }
});

test('Anchor release is immediate on a busy voice queue, with no winch crew',()=>{
 const {sim,state,issue,motion,run,log}=setup();
 for(const c of sim.crew)c.ashore=true;
 issue('ready');issue('both');issue('anchor');
 assert.equal(state.anchor,'anchor');assert.equal(log.at(-1).key,'anchor');
 run(.2);const first=state.anchorProgress;run(.2);
 assert.ok(first>0&&Math.abs(state.anchorProgress-4*first)<1e-6);
 run(.2);assert.ok(!motion.state.anchored);run(.1);assert.ok(motion.state.anchored);
 assert.equal(state.anchorCrew,0);
});
for(const n of [1,2,3,4,6])test('A capstan with '+n+' available hands counts only crew in position and has four bars',()=>{
 const {sim,state,issue,motion,run,wait}=setup(),target=Math.min(4,n);
 for(const c of sim.crew)if(c.id>=n&&c.id<6)c.ashore=true;
 issue('anchor');run(1);issue('weigh');
 wait(()=>state.anchor==='weigh');
 assert.equal(state.anchorProgress,0);
 wait(()=>state.anchorCrew===target);
 assert.equal(new Set(state.anchorHands).size,target);
 // The last hand can arrive with less than half a second left. Check the
 // exact work of every frame including the one that finishes the haul.
 for(let frame=0;frame<15&&motion.state.anchored;frame++){
   const expected=state.anchorProgress+dt*target/12;
   run(dt);
   assert.equal(motion.state.anchored,expected<1-1e-9);
   assert.ok(Math.abs(state.anchorProgress-(motion.state.anchored?expected:0))<1e-6);
 }
 wait(()=>!motion.state.anchored);assert.equal(state.anchorCrew,0);
 assert.ok(!sim.crew.some(c=>c.captainOrder));
});
test('The fourth bar goes to the nearer walking route, not a sailor two decks below it',()=>{
 const {sim,state,issue,run,wait}=setup(true);
 issue('anchor');run(1);
 const x=orders.anchorCenter.x;
 const at={0:[0,x,-13],1:[0,x+13,0],2:[0,x,13],9:[0,x-113,0],12:[2,x-32,6]};
 for(const c of sim.crew){
  if(!at[c.id]){if(c.id!==6&&c.id!==7)c.ashore=true;continue}
  const [deck,x,z]=at[c.id];
  Object.assign(c,{deck,x,z,y:routes.DECKS[deck].y,ordered:true,path:[],moving:false,climbing:false});
 }
 issue('weigh');
 wait(()=>state.anchorCrew===4);
 assert.deepEqual([...state.anchorHands].sort((a,b)=>a-b),[0,1,2,9]);
 assert.ok(!sim.crew[12].captainOrder);
});
test('Releasing a partly recovered anchor stops hauling immediately and clears each bar',()=>{
 const {sim,state,issue,motion,run,wait}=setup();
 issue('anchor');run(1);issue('weigh');
 wait(()=>state.anchorProgress>.42);
 const before=state.anchorProgress;
 assert.ok(issue('anchor'));assert.ok(Math.abs(state.anchorProgress+before-1)<1e-6);
 assert.equal(state.anchorCrew,0);assert.ok(!sim.crew.some(c=>c.captainOrder));
 run(1);assert.equal(state.anchor,null);assert.ok(motion.state.anchored);
});

test('a reserved musician neither joins battle nor blocks a stand-down',()=>{
 const {sim,issue,run,state}=setup();
 const c=sim.crew[0];c.recital='violin';c.ordered=true;
 issue('ready');run(5);assert.ok(!c.captainOrder);
 issue('standDown');run(45);
 assert.equal(state.phase,'watch');assert.ok(!c.captainOrder);
});

test('Mizzen work uses the pulling side for trim and the closest free side for reefing',()=>{
  const {sim,wind,tasks,issue,wait,tick,state}=setup(true);
  const aft=wind.state.yards.find(y=>y.id==='aft'),p=aft.stations.find(b=>b.side===1);
  // Earlier departure checkpoints contain the mast pivot and no station.
  const old=JSON.parse(JSON.stringify(wind.state));
  assert.ok(!old.yards.some(y=>Object.hasOwn(y,'station')));
  require('../src/deck-checkpoint.js').hydrate(wind.state,old);
  assert.equal(aft.x,163);
  assert.ok(aft.stations.includes(p));
  assert.deepEqual([p.deck,p.x,p.z],[0,229,24]);
  const ready=kind=>tasks.findIndex(t=>t.kind===kind&&t.working&&(kind==='sail'?t.yardId:t.targetId)==='aft');
  const atPost=kind=>{
    wait(()=>ready(kind)>=0);
    const c=sim.crew[ready(kind)];
    assert.deepEqual([c.deck,c.x,c.z,c.moving],[0,p.x,p.z,false]);
  };
  wind.setDirection(90);
  atPost('trim');
  const angle=aft.angle;
  tick();assert.ok(Math.abs(Math.abs(aft.angle-angle)-26*dt)<1e-6);
  wait(()=>!wind.jobs.length);
  sim.order(0,0,p.x,p.z,{berth:true});wait(()=>!sim.crew[0].moving);
  assert.ok(issue('sail50'));atPost('sail');
  const progress=state.sailProgress;tick();
  assert.ok(Math.abs(state.sailProgress-progress-dt)<1e-6);
  wait(()=>!state.sail);
});
