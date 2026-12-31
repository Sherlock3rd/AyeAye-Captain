const test=require('node:test'),assert=require('node:assert/strict');
const {battle}=require('./support/deck-battle.cjs');
const T=require('../src/deck-tactics.js');
const Guns=require('../src/deck-guns.js');
const W=require('../src/deck-wind.js');
const {counters,guns,arc}=require('../src/deck-duel.js');
const close=(a,b,e=.001)=>assert.ok(Math.abs(a-b)<e,a+' does not match '+b);
const near=(a,b,e=.001)=>close(W.delta(a,b),0,e);
const idle=o=>!o.pending&&!o.queue.length;

test('each broadside reports actual muzzle exits and a single impact at each resolved point',t=>{
 const heard=[];
 const old=globalThis.DeckAudio;
 t.after(()=>{if(old)globalThis.DeckAudio=old;else delete globalThis.DeckAudio;});
 globalThis.DeckAudio={naval:(kind,p)=>heard.push({kind,p})};
 const b=battle('practice',1/30,1),d=b.d;
 b.issue('engage');b.issue('chain');
 assert.ok(b.until(()=>d.shots.length>0));
 const launched=d.shots.slice();
 assert.equal(heard.length,launched.length);
 for(const [i,q] of launched.entries()){
  assert.equal(heard[i].kind,'cannon');
  assert.deepEqual(heard[i].p,{...q.start,y:q.y0});
 }
 assert.ok(b.until(()=>d.shots.length===0));
 assert.equal(heard.length,2*launched.length);
 const resolved=heard.slice(launched.length);
 assert.ok(resolved.some(e=>e.kind==='splash')&&resolved.some(e=>e.kind==='timber'));
 for(const {kind,p} of resolved){
  assert.equal(kind,p.kind==='splash'?'splash':'timber');
  assert.ok([p.north,p.east,p.y].every(Number.isFinite));
 }
 b.run(.3);
 assert.equal(heard.length,2*launched.length,'no duplicate impacts on later frames');
});

test('a ram requires an unanchored, armed bow with a closing angle and physical contact',()=>{
 const s={north:0,east:0,heading:0,speed:9},f={north:300,east:0,heading:90,speed:0};
 const hit=T.ramContact(s,f);
 assert.equal(hit.north,270);assert.equal(hit.speed,9);assert.equal(hit.side,1);
 for(const change of [{speed:1},{heading:180},{anchored:true},{shipId:'cutter2'}])assert.equal(T.ramContact({...s,...change},f),undefined);
 for(const change of [{north:320},{north:235},{east:215},{heading:0,north:414,speed:10}])assert.equal(T.ramContact(s,{...f,...change}),undefined);
 assert.ok(T.ramContact({...s,shipScale:[.8,.8,.8]},{...f,north:250}));
});

test('a moving ram can catch a turning stern, but cannot hit a hull it is swinging away from',()=>{
 const s={north:0,east:0,heading:0,speed:7,turnRate:6};
 const f={north:270,east:42,heading:0,speed:3,rate:0};
 const hit=T.ramContact(s,f);
 assert.equal(hit.speed,4);
 assert.equal(hit.side,-1);
 assert.equal(T.ramContact({...s,turnRate:-6},f),undefined);
 assert.equal(T.ramContact({...s,turnRate:0},f),undefined);
 assert.equal(T.ramContact(s,{...f,east:51}),undefined);
 assert.equal(T.ramContact(s,{...f,speed:8}),undefined);
});

test('two repairers keep different breaches across changing tides and the pump empties actual water',()=>{
 const b=battle('practice'),f=b.d.foe;
 const first=f.hull.hit(1,2,1,2),second=f.hull.hit(-1,2,3,2);
 b.run(.3);
 const team=f.crew.filter(p=>p.node==='patch');
 assert.equal(team.length,2);assert.equal(new Set(team.map(p=>p.objective)).size,2);
 const assigned=team.map(p=>p.objective);
 assert.ok(f.crew.some(p=>p.node==='pump'));
 for(let i=0;i<23;i++){
  first.flow=i%2?1:0;second.flow=1-first.flow;b.run(.1);
  for(let k=0;k<2;k++)assert.equal(team[k].objective,assigned[k]);
 }
 assert.equal(f.patched,0);b.run(6);
 assert.equal(f.patched,2);assert.equal(f.planks,8);assert.equal(f.breaches,0);
 assert.ok(first.patched&&second.patched&&f.drained>.1&&!f.flood.sinking);
 const water=f.flood.total;b.run(3);assert.ok(f.flood.total<water);
});

test('a surviving hand takes over for the carpenter, and cannot spend a plank twice',()=>{
 const b=battle('practice'),f=b.d.foe;
 f.crew[7].dead=true;f.planks=1;
 f.hull.hit(1,1,1,2);f.hull.hit(-1,1,3,2);b.run(.6);
 assert.equal(f.crew.filter(p=>p.node==='patch'&&!p.dead).length,1);
 b.run(13);assert.equal(f.patched,1);assert.equal(f.planks,0);assert.equal(f.breaches,1);
 assert.ok(!f.crew.some(p=>p.node==='patch'));
});

test('Eight distinct physical barrels per ship, two on each side of each deck',()=>{
  assert.equal(Guns.ship.length,8);
  assert.equal(new Set(Guns.ship.map(g=>g.key)).size,8);
  for(const s of [-1,1]){
    for(const k of [0,1]){
      const group=Guns.row(k,s);
      assert.equal(group.length,2);
      assert.equal(new Set(group.map(g=>g.enemy)).size,2);
      for(const g of group){
        const p=Guns.playerMuzzle(g,58),e=Guns.enemyMuzzle(g);
        assert.equal(p.x,g.x);assert.equal(e.x,g.enemy);
        assert.equal(Math.sign(p.z),s);assert.equal(Math.sign(e.z),s);
        assert.equal(p.y,k?-16.5:9.5);assert.equal(e.y,k?-41.5:-8.5);
      }
    }
  }
  assert.equal(Guns.battery('both').length,8);
  assert.equal(Guns.battery('port').length,4);
  assert.ok(T.ownMax>T.enemyMax&&T.ownMax<T.enemyMax*1.12);
  for(const heading of [0,33,90,185,270,359.5]){
    const vessel={heading,north:3119,east:-21};
    const p=T.local(vessel,T.offset(vessel,176,-81));
    close(p.x,176);close(p.z,-81);
  }
});

test('The voice queue precedes manoeuvre. A silent broadside leads the moving brig and consumes just the facing battery',()=>{
  const b=battle('practice'),{issue,d,o,s,run,until,log}=b;
  assert.ok(issue('engage'));assert.ok(issue('silent'));
  run(.9);assert.equal(d.tactic,null);assert.equal(o.battle,false);
  assert.ok(log.find(([id,k])=>id===6&&k==='engage'));
  assert.ok(until(()=>o.loaded===4&&!d.auto&&idle(o)));
  assert.equal(d.fired,0);assert.equal(o.side,'port');
  const voices=log.filter(([id,k])=>k==='engage');
  assert.equal(voices[0][0],6);assert.equal(voices[1][0],7);
  assert.ok(voices[1][2]-voices[0][2]>=1);
  issue('both');assert.ok(until(()=>idle(o)&&o.loaded===8));
  let atLaunch;
  assert.ok(issue('volley'));assert.ok(until(()=>{
    if(d.shots.length)return true;
    atLaunch={...d.foe};return false;
  }));
  assert.equal(d.shots.length,4);assert.equal(d.fired,4);assert.equal(d.foe.breaches,0);assert.ok(!('hp' in d.foe));
  assert.equal(o.stations.filter(g=>g.ammo&&g.side===1).length,4);
  assert.equal(new Set(d.shots.map(q=>q.gun)).size,4);
  for(const q of d.shots){
    assert.ok(q.ours&&q.side===-1&&q.duration>q.age);
    const from=T.local(s,q.start),gun=Guns.ship.find(g=>g.key===q.gun);
    close(from.x,gun.x-310,.1);assert.ok(from.z< -60);
    // A turning brig travels an arc. Compare against small independent
    // integration steps from the instant of firing, not the next frame.
    const predicted={...atLaunch},dt=q.duration/100;
    for(let i=0;i<100;i++){
      predicted.heading+=predicted.rate*dt;
      Object.assign(predicted,T.offset(predicted,predicted.speed*T.knot*dt,0));
    }
    const landing=T.local(predicted,q.end);
    close(landing.x,q.aim.column,.1);
    close(landing.z,q.aim.lateral,.1);
  }
  assert.ok(until(()=>d.records.length===4));
  assert.equal(d.hits,3);assert.equal(d.records.filter(r=>r.part==='miss').length,1);
  assert.ok(d.records.every(r=>r.skill===b.sim.crew[r.shooter].aim));
  assert.equal(d.foe.breaches,d.foe.modules.filter(m=>m.grade===2).length);assert.ok(d.foe.breaches>0);
  assert.ok(!issue('volley'),'reload cooldown');
  assert.equal(d.incoming,0);
});

test('Wrong side, bow-on and out-of-range orders never waste a loaded round',()=>{
  const b=battle('practice'),{d,issue,o,until}=b;
  issue('ready');issue('starboard');
  assert.ok(until(()=>idle(o)&&o.loaded===4));
  assert.equal(d.side,-1);assert.equal(issue('volley'),false);
  assert.equal(b.orders.volley().length,0);assert.equal(o.loaded,4);
  issue('engage');b.run(3);
  assert.equal(o.side,'starboard');assert.equal(d.fired,0);
  const g=o.stations[0],actual={range:d.range,side:d.side,off:d.off};
  d.side=g.side;d.off=arc+.1;assert.equal(b.duel.canFire(g),false);
  d.off=0;d.range=guns.solid.range+1;assert.equal(b.duel.canFire(g),false);
  Object.assign(d,actual);
  issue('port');assert.ok(until(()=>d.hits>0));
  issue('standDown');
  // This encounter can end while a pump hand is still walking back.
  // The battle fixture freezes at the result, unlike the sailing watch.
  if(!until(()=>o.phase==='watch')){
    assert.equal(d.result,'lost');
    for(let i=0;i<150&&o.phase!=='watch';i++){
      b.sim.update(.1);b.rescue.update(.1,b.modules,b.flood,b.damage);b.orders.update(.1);
    }
  }
  assert.equal(o.phase,'watch');
  assert.equal(d.tactic,null);assert.equal(d.auto,false);
  assert.equal(o.manualSide,false);
  const fired=d.fired;b.run(4);assert.equal(d.fired,fired);
});

test('Normal battle uses actual crew and hull damage, then freezes the result at several frame rates',()=>{
  for(const dt of [1/30,.08,.13]){
    const b=battle('duel',dt,35),{d,o,issue,until}=b;
    issue('engage');
    assert.ok(until(()=>d.foe.warning,20));assert.equal(d.incoming,0);
    assert.ok(until(()=>d.incoming>0));
    const incoming=d.shots.filter(q=>!q.ours);
    assert.equal(incoming.length,4);assert.equal(d.taken,0);
    for(const q of incoming){
      assert.ok(Number.isFinite(q.start.north)&&Number.isFinite(q.end.east));
      assert.equal(q.side,1);
      assert.ok(q.part==='hull'?q.y<=-27:q.part==='miss'?q.y===-72:q.part==='rudder'?q.y===-50:q.y>30);
    }
    assert.ok(until(()=>d.taken>0));
    assert.ok(b.damage.state.repairCost>0&&b.modules.some(m=>m.grade===2));
    // Separate the time to loss of control from the ten-second roll.
    assert.ok(until(()=>d.foe.flood.sinking,80),b.status().join(' '));
    assert.equal(d.result,null);
    assert.ok(until(()=>d.result,11),b.status().join(' '));
    assert.equal(d.result,'sunk');assert.equal(d.foe.flood.sunk,true);assert.ok(d.foe.flood.total>=.64);
    assert.equal(d.shots.length,0);assert.ok(idle(o));
    const stats=[d.hits,d.taken,d.fired,d.foe.flood.total,d.elapsed];
    for(const t of [0,NaN,-3,.1,4])b.duel.update(t);
    assert.deepEqual([d.hits,d.taken,d.fired,d.foe.flood.total,d.elapsed],stats);
    assert.equal(issue('chase'),false);
  }
});

test('Chain aims high, slows the brig, then burning shot sets a persistent deck fire',()=>{
  const b=battle('practice'),{issue,d,until}=b;
  issue('engage');issue('chain');
  assert.ok(until(()=>d.shots.length>0));
  assert.ok(d.shots.every(q=>q.ammo==='chain'));
  assert.ok(d.shots.some(q=>q.y>30&&[-41,72].includes(q.aim.column)));
  assert.ok(d.shots.some(q=>q.aim.roll>=q.aim.chance&&q.part==='miss'));
  assert.ok(until(()=>d.foe.rig<55));const initial=d.foe.speed;
  issue('silent');b.run(5);
  assert.ok(d.foe.speed<initial);assert.ok(d.foe.flood.total<.1);
  issue('fireball');assert.ok(until(()=>b.o.ammo==='fireball'&&b.o.loaded===4));
  assert.ok(issue('volley'));assert.ok(until(()=>d.foe.fire));
  b.run(2);assert.ok(d.foe.fires.some(p=>p.age>1));assert.equal(d.foe.flood.total,0);
});

test('Holding, ramming and evading use different manoeuvres and fire discipline',()=>{
  const b=battle('practice'),{issue,d,duel,until}=b;
  duel.setRange(300);assert.equal(d.hold,90);duel.setRange(2);assert.equal(d.hold,40);
  duel.setRange(70);issue('hold');issue('silent');
  assert.ok(until(()=>Math.abs(d.range-70)<1,60),b.status().join(' '));
  assert.equal(issue('chase'),false);assert.ok(issue('ram'));
  assert.ok(until(()=>d.tactic==='ram',4));assert.equal(d.auto,false);assert.equal(d.fired,0);
  assert.ok(until(()=>d.rams===1,100),b.status().join(' '));
  assert.ok(d.foe.breaches>0&&d.foe.flood.total>0);
  assert.equal(d.tactic,'engage');assert.equal(d.auto,true);assert.equal(issue('ram'),false);
  b.run(3);assert.equal(d.rams,1);
  const e=battle('duel');e.issue('evade');
  assert.ok(e.until(()=>e.d.result,60));assert.equal(e.d.result,'escape');
  assert.ok(e.d.range>=91&&e.d.escape>=3);
  assert.equal(e.d.fired,0);
});

test('a pursuer clears a turning stern during evasion and resumes pursuit in open water',()=>{
 const {s,d}=battle('duel'),f=d.foe;
 Object.assign(s,{north:420,east:-130,heading:0,speed:8,turnRate:12});
 Object.assign(f,{north:0,east:0,heading:0,speed:12,rate:0,course:0});
 Object.assign(d,{elapsed:18,changed:1,tactic:'evade'});
 const wind={world:170,knots:20};
 T.advanceFoe(.05,d,s,wind);
 assert.equal(f.avoidingShip,true);
 assert.ok(f.rate>0);
 s.east=-1200;
 T.advanceFoe(.05,d,s,wind);
 assert.equal(f.avoidingShip,false);
 assert.equal(f.intent,'拦截');
 assert.ok(!d.result);
});

test('an evasion with a plotted mark steers past an incoming bow and keeps making progress',()=>{
 const s={north:0,east:0,heading:0,targetSail:1,speed:14},mark={north:6300,east:0};
 for(const east of [130,-130,590]){
  const d={active:true,phase:'sailing',foe:{north:915,east,heading:180,speed:8},tactic:'evade'};
  T.guidance(d,s,{world:175},{owner:7},1,mark);
  const turn=W.delta(d.course,s.heading);
  assert.ok(Math.abs(turn)<75);
  if(east===590)near(turn,0);else assert.ok(turn*east<0);
  assert.equal(d.throttle,1);
  T.guidance(d,s,{world:175},{owner:7,engaged:true},1,mark);
  assert.equal(d.course,null);
 }
});

test('Manual helm commands have priority, and an anchor or furled sails cannot be overridden by a manoeuvre',()=>{
  const b=battle('practice'),{issue,helm,h,d,s,until}=b;
  helm.approach();assert.ok(until(()=>h.engaged));
  issue('ram');b.run(3,1);
  assert.ok(h.rate>5);assert.equal(d.course,null);assert.equal(d.tactic,'ram');
  const heading=h.heading;b.run(.4);assert.ok(h.heading>heading);
  helm.release();assert.ok(until(()=>h.owner===7&&d.course!=null));
  issue('anchor');assert.ok(until(()=>s.anchored&&s.speed===0));
  assert.equal(d.course,null);const pos=[s.north,s.east];b.run(2);
  assert.deepEqual([s.north,s.east],pos);
  issue('sail0');assert.ok(until(()=>s.sail===0));
  issue('weigh');assert.ok(until(()=>!s.anchored));b.run(2);
  assert.equal(s.speed,0);assert.equal(d.course,null);
});

test('Grapple depends on closing and matching, then only mustered hands can fight',()=>{
  const b=battle(),{d,o,issue,until}=b;
  issue('board');b.run(5);assert.equal(d.phase,'sailing');assert.ok(d.range>23);
  assert.ok(until(()=>d.phase==='grapple'));assert.ok(d.range<=23);
  assert.equal(issue('volley'),false);assert.equal(issue('assault'),false);
  assert.ok(until(()=>d.phase==='boarding'));assert.ok(o.stationed>=2);
  const count=d.fired,enemy=d.incoming;
  assert.equal(issue('cover'),false);
  while(!d.result){
    const {round,enemy}=d.melee;
    assert.ok(issue(counters[enemy]));
    assert.equal(issue('guard'),false);
    assert.equal(d.melee.choice,null);
    assert.ok(until(()=>d.melee.choice,2));
    assert.equal(issue('assault'),false);
    assert.ok(until(()=>d.result||d.melee.round>round,7));
    assert.ok(round<=5);
  }
  assert.equal(d.result,'captured');assert.equal(d.melee.red,0);
  assert.equal(d.fired,count);assert.equal(d.incoming,enemy);
});

test('Losing the deck, breaking away, being disabled and spawning a new target are distinct outcomes',()=>{
  const defeat=battle('near');defeat.issue('board');defeat.run(35);
  assert.equal(defeat.d.result,null);assert.ok(defeat.d.melee.blue>0);assert.ok(defeat.sim.crew.some(c=>!c.dead));
  const retreat=battle('near');retreat.issue('board');
  assert.ok(retreat.until(()=>retreat.d.phase==='boarding'));
  assert.ok(retreat.issue('castOff'));retreat.run(2);
  assert.equal(retreat.d.phase,'sailing');assert.equal(retreat.d.tactic,'evade');
  assert.equal(retreat.d.melee,null);
  assert.ok(retreat.until(()=>retreat.d.result,95));assert.equal(retreat.d.result,'escape');
  const lost=battle('duel',.1,35);lost.rescue.setEnabled(false);lost.run(200);
  assert.equal(lost.d.result,'wreck');
  assert.ok(lost.flood.sunk);
  const b=battle();b.issue('engage');assert.ok(b.until(()=>b.d.fired>0));
  b.duel.reset();assert.equal(b.d.active,false);
  assert.equal(b.d.shots.length,0);assert.equal(b.d.foe,null);
  assert.equal(b.issue('engage'),false);
  assert.ok(b.duel.start('far'));assert.ok(b.d.range>106&&b.d.side===1);
  assert.equal(b.d.result,null);assert.equal(b.d.fired,0);
});

test('Course correction clears a real reef and resumes the watch without stealing a manual wheel',()=>{
  for(const wind of [225,90,45,315,180,135,270,55]){
    const b=battle(null,.08),{channel,h,s}=b;
    b.wind.setDirection(wind);
    channel.ahead(s);b.step();assert.ok(channel.state.avoiding);
    b.run(6);
    near(b.wind.state.world,wind);near(b.wind.state.bearing+h.heading,wind);
    assert.ok(Math.abs(W.delta(h.heading,0))>4);
    assert.ok(b.until(()=>channel.state.passed>0,65),'reef in wind '+wind);
    assert.equal(channel.state.contacts,0);
    assert.ok(b.until(()=>!channel.state.avoiding&&Math.abs(W.delta(h.heading,0))<.1,24));
    near(h.heading,0,.11);assert.equal(channel.state.contacts,0);
  }
  const b=battle(null);b.helm.approach();assert.ok(b.until(()=>b.h.engaged));
  b.channel.ahead(b.s);b.run(4);
  assert.equal(b.channel.state.avoiding,false);assert.ok(b.channel.state.hazard);
  near(b.h.heading,0);
  assert.ok(b.until(()=>b.channel.state.contact,20));assert.ok(b.s.speed<require('../src/deck-motion.js').CRUISE*.56);
  assert.equal(b.channel.state.contacts,1);
});
