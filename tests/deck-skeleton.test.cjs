const test=require('node:test'),assert=require('node:assert/strict');
const {battle}=require('./support/deck-battle.cjs');
const A=require('../src/deck-passage.js'),V=require('../src/deck-voyage.js'),W=require('../src/deck-world.js');
const T=require('../src/deck-tactics.js'),D=require('../src/deck-duel.js'),K=require('../src/deck-skeleton.js');
const Waves=require('../src/deck-waves.js');
const close=(a,b,tol=.00001)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);

function watch(random=()=>.5){
 const s={...A.zone,heading:33,speed:11,shipId:'nemesis'};
 const calls=[],duel={all:[],history:[],encounterAt:p=>{calls.push(p);return true}};
 const v=V.create({motion:{state:s,setSea(){}},duel,random,onSight:()=>assert.fail('sails spotted underwater')});
 v.state.managed=true;
 return {v,s,duel,calls};
}
test('each mapped haunt launches one skeleton during a crossing and a charted detour remains safe',()=>{
 for(const e of A.crossings){
  const {v,s,calls,duel}=watch(),leg={id:e.id,serial:7,locked:true,danger:e.danger,seen:[],spawned:e.enemies};
  const direct=A.seaCourse(e.sea,e.from,e.to);
  v.state.skeletonWait=6000;
  assert.equal(e.sea.hazards.length,2);
  for(const [i,h] of e.sea.hazards.entries()){
   const inside=W.lane(h.x,h.y),outside=W.lane(h.x+h.r+1,h.y);
   assert.ok(W.dist(h,inside)<.001);
   assert.ok(direct.nearest(h).gap>h.r+900);
   assert.ok(W.seaBoundary(e.sea,h).clearance>h.r+1300);
   for(const p of [...W.obstacles(),...e.islands,...e.sites])assert.ok(W.dist(h,p)>h.r+p.r+1400);
   Object.assign(s,outside);
   v.watch(.1,leg,null,h);assert.equal(calls.length,i);
   Object.assign(s,inside,{anchored:true});
   v.watch(.1,leg,null,h);s.anchored=false;
   duel.all=[{state:{active:true}}];v.watch(.1,leg,null,h);duel.all=[];
   assert.equal(calls.length,i);assert.equal(leg.seen.includes(h.id),false);
   assert.equal(v.watch(.1,leg,null,h),h);
   const ship=calls[i];
   assert.equal(ship.kind,'skeleton');assert.equal(ship.site,h.id);
   assert.equal(ship.passage,leg.serial);assert.equal(ship.squad.count,1);
   assert.equal(leg.raid,undefined);assert.equal(leg.spawned,e.enemies);
   duel.history.push({worldId:ship.id,result:'escape'});v.update(.1);
   v.watch(1,leg,null,h);assert.equal(calls.length,i+1);
   assert.deepEqual(leg.seen,e.sea.hazards.slice(0,i+1).map(q=>q.id));
  }
 }
});
test('a deferred breach does not consume the haunt or interfere with the daily watch',()=>{
 const e=A.crossings[0],h=e.sea.hazards[0],{v,s,duel,calls}=watch();
 const leg={id:e.id,locked:true,seen:[],serial:3,danger:e.danger};
 Object.assign(s,W.lane(h.x,h.y));v.state.skeletonWait=10;
 const ok=duel.encounterAt;duel.encounterAt=()=>false;
 v.watch(1,leg,null,h);
 assert.deepEqual(leg.seen,[]);assert.equal(v.state.skeletonWait,10);
 duel.encounterAt=ok;v.watch(1,leg,null,h);
 assert.equal(calls.length,1);assert.ok(v.state.skeletonWait>=180);
});
test('daily watch runs for 180–600 seconds and one roll out of five summons a pair',()=>{
 assert.equal(K.interval(()=>0),180);assert.equal(K.interval(()=>1),600);
 assert.equal(K.dailySize(()=>.199999),2);assert.equal(K.dailySize(()=>.20),1);
 assert.equal(Array.from({length:1000},(_,i)=>K.dailySize(()=>i/1000)).filter(n=>n===2).length,200);
 for(const [roll,n] of [[0,2],[.199,2],[.2,1],[.99,1]]){
  const {v,s,calls,duel}=watch(()=>roll),wait=180+420*roll;
  v.watch(wait-1,{serial:1});assert.equal(calls.length,0);
  v.watch(1,{serial:2});assert.equal(calls.length,1);
  assert.equal(calls[0].squad.count,n);assert.equal(v.state.skeletonWait,wait);
  s.anchored=true;
  for(let i=0;i<60;i++)v.update(.05);
  assert.equal(calls.length,n);assert.equal(new Set(calls.map(p=>p.id)).size,n);
  for(const p of calls)duel.history.push({worldId:p.id,result:'escape'});
  v.update(.1);assert.equal(v.state.history.length,n);assert.equal(calls[0].squad.sunk,0);
  s.anchored=false;v.watch(wait-1);assert.equal(calls.length,n);
  v.watch(1);assert.equal(calls.length,n+1);
 }
 const {v}=watch();const guard=v.guard(9);assert.ok(guard.contract);assert.notEqual(guard.kind,'skeleton');
});

test('island, channel and return approaches leave a clear ascent, flight and landing for each daily hull',()=>{
 for(const e of A.links)for(const reverse of [false,true]){
  const [from,to]=reverse?[e.to,e.from]:[e.from,e.to];
  const {v,s,calls}=watch(()=>.11);
  Object.assign(s,{heading:T.bearing(to.north-from.north,to.east-from.east),speed:13});
  v.state.skeletonWait=0;
  for(let i=25;i<=75&&!calls.length;i++){
   Object.assign(s,A.point(from,to,i/100));
   v.watch(.1);
  }
  v.update(3);
  assert.equal(calls.length,2,from.name+' → '+to.name);
  for(const spawn of calls){
   assert.equal(spawn.kind,'skeleton');assert.ok(!spawn.warned);
   for(let i=0;i<=10;i++){
    const point=T.offset(spawn,spawn.speed*T.knot*K.ready*i/10,0);
    assert.ok(W.obstacles().every(o=>W.dist(o,point)>o.r+240));
    assert.ok(W.ports.every(o=>W.dist(o,point)>W.harborRadius+260));
   }
  }
 }
});

test('entering the marked water from either side commits exactly three unequal beats on one passage',()=>{
 const route=A.haunted;
 assert.equal(A.sourceOf(A.zone.id),route);
 assert.equal(A.siteById(A.zone.id),route.zone);
 const orders=new Set(),beats=new Set();
 for(let seed=1;seed<=64;seed++)for(const back of [true,false]){
  const [a,b]=back?[route.to,route.from]:[route.from,route.to];
  const {v,s,calls}=watch(require('../src/deck-gunnery.js').source(seed)),leg={serial:7,danger:3};
  s.heading=T.bearing(b.north-a.north,b.east-a.east);
  Object.assign(s,A.point(a,b,.36));
  assert.ok(v.reserve(leg,A.zone));leg.spawned=3;v.state.skeletonWait=.02;
  v.watch(20,leg,A.zone);assert.equal(calls.length,0);
  Object.assign(s,A.point(a,b,.44));v.watch(.05,leg,A.zone);
  assert.equal(calls.length,1);assert.equal(leg.raid.site,A.zone.id);
  assert.equal(v.state.skeletonWait,.02);
  for(let i=0;i<200;i++){v.update(.05);v.watch(.05,leg,A.zone);}
  assert.equal(calls.length,3);assert.equal(leg.raid.launched,3);
  assert.equal(new Set(calls.map(q=>q.id)).size,3);
  const [first,second,third]=calls;
  assert.ok(third.at+K.ready<10);assert.ok(second.at>=1&&third.at-second.at>=1);
  assert.ok(Math.abs(third.at-2*second.at)>.55);
  orders.add(calls.map(q=>Math.sign(T.local(s,q).z)).join(','));
  beats.add(second.at<third.at-second.at);
  assert.equal(first.at,0);
  for(const q of calls){
   assert.equal(q.squad,leg.raid);assert.equal(q.passage,leg.serial);
   assert.ok(q.alertedAt>=q.at-.001&&q.alertedAt<=q.at+.051);
  }
 }
 assert.ok(orders.size>2);assert.equal(beats.size,2);
});

test('anchoring, the cutter, teaching and another fight pause the watch and an unavailable pair never rerolls',()=>{
 const {s,v,calls,duel}=watch(()=>.12);v.state.skeletonWait=.05;
 for(const temp of [{anchored:true},{shipId:'cutter2'},{docked:true},{fteActive:true},{speed:0},{vortex:true},W.ports[0]]){
  const saved={...s};Object.assign(s,temp);v.watch(3);assert.equal(calls.length,0);
  for(const k in temp)s[k]=saved[k];
 }
 duel.all.push({state:{active:true}});v.watch(.1);assert.equal(calls.length,0);
 duel.all.length=0;assert.equal(v.state.skeletonWait,.05);
 const guards=[v.guard(2),v.guard(3)];v.watch(.1);assert.equal(calls.length,0);assert.equal(v.state.pendingSize,2);
 guards[0].status='resolved';v.watch(.1);assert.equal(calls.length,1);assert.equal(calls[0].squad.count,2);
 const lane=K.lane(s,-1,p=>T.local(s,p).z>0);
 assert.ok(T.local(s,lane).z>0);assert.equal(K.lane(s,1,()=>false),null);
});

test('rise uses the ocean frame, clears the keel, stays dry and only opens fire after landing',t=>{
 const events=[],old=globalThis.DeckAudio;
 globalThis.DeckAudio={naval:(k,p)=>events.push([k,p])};
 t.after(()=>{if(old)globalThis.DeckAudio=old;else delete globalThis.DeckAudio;});
 const b=battle('skeleton',.05,35),{d,s}=b,f=d.foe;
 const r={...f.rise};assert.equal(d.phase,'rising');assert.equal(f.name,K.name);
 assert.ok(f.pose.heave+166<Waves.mean);assert.equal(f.crew.length,8);
 assert.ok(!b.issue('board')&&!b.issue('ram')&&!b.issue('volley'));
 assert.equal(b.duel.canFire({side:d.side,ammo:'solid'}),false);
 assert.equal(b.duel.execute('ram'),false);assert.equal(b.duel.execute('board'),false);
 b.duel.update(0);b.duel.update(-1);b.duel.update(Infinity);assert.equal(d.elapsed,0);
 const heading=s.heading;s.heading+=66;
 b.duel.update(K.crest);s.heading=heading;
 const peak=T.offset(r,r.run*K.crest,0);
 close(f.north,peak.north);close(f.east,peak.east);
 assert.ok(f.pose.heave-100>Waves.mean);
 assert.ok(f.pose.pitch>.03&&f.pose.pitch<.4);
 assert.ok(f.crew.some(c=>c.moving));assert.equal(f.speech,undefined);
 b.duel.update(K.land-K.crest);assert.equal(d.phase,'rising');
 assert.equal(d.shots.length,0);assert.equal(f.flood.total,0);
 assert.deepEqual(events.map(e=>e[0]),['splash','splash']);
 for(const [i,at]of [K.launch,K.land].entries()){
  const expected=T.offset(r,at*r.run,0);
  close(events[i][1].north,expected.north);close(events[i][1].east,expected.east);
 }
 // The isolated duel steps above bypass the player motion integrator.
 // Bring the helm alongside before checking the broadside warning.
 Object.assign(s,T.offset(s,s.speed*T.knot*K.ready,0));
 b.duel.update(K.ready-K.land+.005);assert.equal(d.phase,'sailing');
 close(f.pose.heave,f.seaPose.heave+Waves.liftFor('raider'));
 assert.equal(f.flood.total,0);assert.equal(f.breaches,0);
 b.run(.7);assert.equal(f.warning,true);assert.equal(d.incoming,0);
 b.until(()=>d.incoming,8);
 assert.ok(d.incoming>0);assert.equal(f.crew.reduce((n,c)=>n+c.attacks,0),d.incoming);
});

test('the same routed crew patch wet planks, work the pumps, fight fire and repair gear',()=>{
 const b=battle('skeleton',.05,7),{d}=b,f=d.foe;
 b.run(5.2);assert.equal(d.phase,'sailing');
 const a=f.hull.hit(1,2,2,2),c=f.hull.hit(-1,2,3,2);f.hull.ignite(1,1);
 b.run(.1);assert.ok(a.flow&&c.flow&&f.flood.total);
 const hands=f.crew.filter(p=>p.node==='patch');
 assert.equal(hands.length,2);assert.equal(new Set(hands.map(p=>p.objective)).size,2);
 assert.ok(hands.every(p=>p.moving&&!p.work));assert.ok(f.crew.some(p=>p.node==='pump'));
 assert.ok(f.crew.some(p=>p.node==='fire'));
 assert.ok(b.until(()=>a.patched&&c.patched&&!f.fire,20));
 assert.ok(f.drained>0&&f.patched>=2&&f.planks<=8);
 const water=f.flood.total;assert.ok(b.until(()=>f.flood.total<water,8));
 Object.assign(f.gear.fore,{hp:0,delay:0,progress:0});
 assert.ok(b.until(()=>f.crew.some(p=>p.node==='repair'),4));
 assert.ok(b.until(()=>f.gear.fore.hp===100,35));
});

test('wiping the boarding party releases the lines but grants no capture, water or victory',()=>{
 const b=battle('skeleton',.05,171),{d}=b,f=d.foe;
 b.run(5.1);assert.ok(b.issue('board'));assert.ok(b.until(()=>d.phase==='boarding',45));
 for(let i=0;i<5&&d.melee;i++){
  const {enemy,round}=d.melee;
  assert.ok(b.issue(D.counters[enemy]));
  assert.ok(b.until(()=>!d.melee||d.melee.round>round,8));
 }
 assert.equal(f.crew.filter(p=>p.dead).length,8);
 assert.equal(d.phase,'sailing');assert.ok(f.abandoned&&!b.duel.locked());assert.equal(d.melee,null);
 assert.equal(f.flood.total,0);assert.equal(d.result,null);assert.ok(!b.issue('board'));
 assert.equal(d.tactic,'engage');assert.equal(d.auto,true);
 const shots=d.incoming;assert.ok(b.until(()=>f.flood.sinking,80));
 assert.equal(d.incoming,shots);assert.equal(d.result,null);assert.equal(f.sunk,false);
 b.run(8);assert.ok(f.sink>.7&&f.sink<1);assert.equal(d.result,null);
 b.run(3);assert.equal(d.result,'sunk');assert.equal(f.flood.sunk,true);
 const wreck=JSON.parse(JSON.stringify(f.hull.wreck()));assert.equal(wreck.kind,'skeleton');
 assert.ok(wreck.modules.some(m=>m.band===2)&&!wreck.crew&&!wreck.traffic);
});

test('a real musket hit on the last skeleton breaks off the approach without capturing',()=>{
 const b=battle('skeleton',.05,171),{d}=b,f=d.foe;
 b.run(5.1);assert.ok(b.issue('board'));
 // Leave one exposed gunner within one musket hit of defeat. The range, approach,
 // weapon station, shot and abandonment all run through normal orders.
 const gunner=f.crew.find(p=>p.id<4&&p.deck===0);
 assert.ok(gunner);
 for(const c of f.crew){c.dead=c!==gunner;c.hp=c.dead?0:8}
 assert.ok(b.until(()=>d.smallarms.length>0,40));
 assert.equal(d.smallarms[0].target,'骷髅船');
 assert.equal(gunner.hp,0);assert.ok(f.crew.every(c=>c.dead));
 assert.ok(f.abandoned&&d.auto&&!d.melee);assert.equal(d.tactic,'engage');
 assert.equal(d.result,null);assert.equal(f.flood.total,0);assert.equal(d.fired,0);
});

test('a stalled bow against an unmanned hull breaks contact and physically rams the waterline',()=>{
 for(const step of [.1,.05]){
  const b=battle('skeleton',step,171),{d}=b,f=d.foe;
  b.run(5.1);
  // Isolate this manoeuvre. Real boarding and the last musket kill are
  // covered above. No damage or momentum is assigned to either hull.
  for(const c of f.crew){c.dead=true;c.hp=0}
  b.run(.1);assert.ok(f.abandoned&&b.issue('ram'));
  assert.ok(b.until(()=>d.ramRunup,75),b.status().join(' '));
  assert.equal(d.fired,0);assert.equal(d.rams,0);assert.equal(f.flood.total,0);
  assert.ok(b.until(()=>d.rams===1,80),b.status().join(' '));
  assert.ok(f.modules.some(m=>m.band===2&&m.grade===2));
  assert.ok(f.flood.total>0&&!d.result);assert.equal(d.fired,0);
  assert.equal(d.tactic,'engage');
 }
});

test('dry damage, leaving and a normal capture are distinct',()=>{
 const b=battle('skeleton',.1,1),{d}=b,f=d.foe;
 b.run(5.1);
 for(const c of f.crew){c.dead=true;c.hp=0;}
 for(let k=0;k<20;k++){
  f.hull.hit(1,0,k%5,2);b.duel.update(.1);
 }
 assert.equal(f.flood.total,0);assert.equal(d.result,null);assert.equal(f.abandoned,true);
 assert.equal(f.breaches,5);assert.equal(f.warning,false);
 assert.ok(b.issue('evade'));assert.ok(b.until(()=>d.result,80));assert.equal(d.result,'escape');
 b.duel.start('duel');assert.equal(d.foe.kind,undefined);assert.equal(d.foe.rise,undefined);
 d.foe.crew.forEach(p=>p.dead=true);b.duel.update(.05);assert.equal(d.result,'captured');
});
