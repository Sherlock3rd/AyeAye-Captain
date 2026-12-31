const test=require('node:test'),assert=require('node:assert/strict');
const {battle}=require('./support/deck-battle.cjs');
const {match}=require('./support/pvp.cjs');
const T=require('../src/deck-tactics.js');

function approach(b,x=0,z=30){
 const f=b.d.foe;
 Object.assign(f,T.offset(b.s,x*T.metre,z*T.metre),{course:b.s.heading,heading:b.s.heading,speed:b.s.speed,rate:0,reload:30});
 b.step();
}
test('every idle rail and powder hand fires while gunners keep their battery',()=>{
 for(const both of [false,true]){
  const b=battle('practice',.05),tasks=b.rescue.state.tasks;
  b.issue('ready');if(both)b.issue('both');
  const guns=both?8:4;
  assert.ok(b.until(()=>b.o.loaded===guns&&b.o.stationed===14,70));
  assert.equal(b.d.smallarms.length,0);
  const idle=tasks.flatMap((t,id)=>['火枪警戒','供弹待命'].includes(t.action)?[id]:[]);
  assert.equal(idle.length,14-guns);
  approach(b,0,37);approach(b,30,0);
  assert.equal(b.d.smallarms.length,0);
  approach(b);
  assert.deepEqual(b.d.musketFire.map(q=>q.gunner),idle);
  assert.ok(idle.every(i=>tasks[i].weaponReload===6&&tasks[i].shotFlash>0&&Number.isFinite(tasks[i].rifleYaw)));
  assert.ok(b.o.stations.every(g=>g.ready&&!tasks[g.id].rifleYaw));
  assert.equal(b.spent.length,0);
  assert.ok(b.d.foe.crew.some(p=>p.hp<100));
  const count=b.d.smallarms.length;
  for(let i=0;i<60;i++)approach(b);
  assert.equal(b.d.smallarms.length,count);
  assert.ok(b.issue('cover'));b.run(3.5);
  approach(b);assert.equal(b.o.phase,'cover');assert.equal(b.d.smallarms.length,count);
  assert.ok(tasks.every(t=>t.rifleYaw==null));
 }
});
test('an idle watch needs no explicit order, and every other duty has priority',()=>{
 const b=battle('practice',.05),tasks=b.rescue.state.tasks,crew=b.sim.crew;
 const c=crew[0],t=tasks[0];
 b.sim.order(0,0,c.x,c.z);
 approach(b);
 assert.equal(b.o.phase,'watch');assert.ok(b.d.smallarms.some(q=>q.id===0));
 const mark={x:0,z:240},fire=()=>{let fired=false;b.orders.muskets(mark,p=>{if(p.id===0)fired=true;return mark});return fired};
 const reset=()=>{Object.assign(t,{kind:'manual',injured:false,working:false,weaponReload:0,rifleYaw:null});};
 const path=c.path;
 reset();assert.ok(fire());assert.equal(c.path,path);
 for(const kind of ['load','trim','anchor','sail','fire','pump','patch','refit','retreat','rescue','injured','cover','board','descend','treat','giantGun','krakenGun']){
  reset();t.kind=kind;assert.ok(!fire(),kind);
 }
 for(const flag of ['moving','climbing','dead','ashore','portAway','lookoutDuty','aerialReturn','shipReserve','captainOrder','autonomousOrder','recital']){
  reset();c[flag]=true;assert.ok(!fire(),flag);c[flag]=false;
 }
 reset();c.deck=1;assert.ok(!fire());c.deck=0;
 reset();b.rescue.wound(c.id);assert.ok(!fire());
 assert.ok(tasks[6].rifleYaw==null&&tasks[7].rifleYaw==null);
});
test('no exposed target costs no reload, and explicit fire discipline is respected',()=>{
 const b=battle('practice',.05),tasks=b.rescue.state.tasks;
 b.issue('engage');assert.ok(b.until(()=>b.o.stationed===14,50));
 const f=b.d.foe,original=f.crew.map(p=>p.deck);
 Object.assign(b.d,{range:28,off:0,x:0,z:28*T.metre});
 f.crew.forEach(p=>p.deck=1);const reload=f.reload;b.duel.fireMuskets();
 assert.equal(f.reload,reload);assert.ok(tasks.every(t=>!t.weaponReload));
 f.crew.forEach((p,i)=>p.deck=original[i]);
 assert.ok(b.duel.execute('silent'));b.duel.fireMuskets();
 assert.equal(b.d.smallarms.length,0);
 assert.ok(b.duel.execute('autoFire'));b.duel.fireMuskets();
 assert.ok(b.d.smallarms.length>0);
});
test('a simultaneous PvP exchange wounds exposed hands on both clients without settling or consuming cannon ammo',()=>{
 const input={ours:0,theirs:0,oursKeys:[],theirKeys:[]};
 const runs=[0,1].map(index=>{
  const pair=match(220,{seed:220,index});
  const seats=index?pair.seats.slice().reverse():pair.seats;
  const ammo=seats.map(s=>s.life.state.stock.ammo);
  assert.ok(seats.every(side=>side.duel.state.tactic==='engage'&&side.helm.state.owner===6));
  for(let i=0;i<420;i++)pair.update(1/30,input);
  const [a,b]=seats;
  Object.assign(b.motion.state,T.offset(a.motion.state,0,T.metre*28));
  pair.update(1/30,input);
  const shots=seats.map(s=>s.duel.state.musketFire);
  for(const [i,side] of seats.entries()){
   const wounded=side.rescue.state.tasks.flatMap((t,j)=>t.injured&&t.reason.includes('火枪')?[j]:[]);
   const expected=shots[1-i].filter(s=>s.hit).map(s=>s.target).sort((a,b)=>a-b);
   assert.ok(shots[i].length>2&&wounded.length>0);
   assert.deepEqual(wounded,expected);
   assert.ok(wounded.some(id=>shots[i].some(q=>q.gunner===id)));
   assert.ok(shots[i].every(q=>![6,7].includes(q.gunner)&&![6,7].includes(q.target)));
   assert.equal(side.life.state.stock.ammo+side.duel.state.fired,ammo[i]);
  }
  assert.equal(pair.state.result,null);
  assert.equal(pair.history.length,0);
  return {comparison:pair.comparison(),shots};
 });
 assert.deepEqual(runs[0],runs[1]);
});
