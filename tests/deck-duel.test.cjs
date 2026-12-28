const test=require('node:test'),assert=require('node:assert/strict');
const {battle}=require('./support/deck-battle.cjs');
const T=require('../src/deck-tactics.js');
const Guns=require('../src/deck-guns.js');
const W=require('../src/deck-wind.js');
const {counters,guns,arc}=require('../src/deck-duel.js');
const close=(a,b,e=.001)=>assert.ok(Math.abs(a-b)<e,a+' does not match '+b);
const near=(a,b,e=.001)=>close(W.delta(a,b),0,e);
const idle=o=>!o.pending&&!o.queue.length;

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
  issue('standDown');assert.ok(until(()=>o.phase==='watch'));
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
    assert.ok(until(()=>d.result,80),b.status().join(' '));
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

test('Holding range, chasing and evading produce different track geometry with no automatic cannon in pursuit',()=>{
  const b=battle('practice'),{issue,d,duel,until}=b;
  duel.setRange(300);assert.equal(d.hold,90);duel.setRange(2);assert.equal(d.hold,40);
  duel.setRange(70);issue('hold');issue('silent');
  assert.ok(until(()=>Math.abs(d.range-70)<1,60),b.status().join(' '));
  issue('chase');assert.ok(until(()=>d.range<29,60),b.status().join(' '));
  assert.equal(d.auto,false);assert.equal(d.fired,0);
  const e=battle('duel');e.issue('evade');
  assert.ok(e.until(()=>e.d.result,60));assert.equal(e.d.result,'escape');
  assert.ok(e.d.range>=91&&e.d.escape>=3);
  assert.equal(e.d.fired,0);
});

test('Manual helm commands have priority, and an anchor or furled sails cannot be overridden by a manoeuvre',()=>{
  const b=battle('practice'),{issue,helm,h,d,s,until}=b;
  helm.approach();assert.ok(until(()=>h.engaged));
  issue('chase');b.run(3,1);
  assert.ok(h.rate>5);assert.equal(d.course,null);assert.equal(d.tactic,'chase');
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
