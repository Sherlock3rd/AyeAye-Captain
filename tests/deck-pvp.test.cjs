const test=require('node:test'),assert=require('node:assert/strict');
const {match}=require('./support/pvp.cjs');
const P=require('../src/deck-pvp.js'),T=require('../src/deck-tactics.js'),G=require('../src/deck-gunnery.js');
const Flood=require('../src/deck-flood.js'),Helm=require('../src/deck-helm.js');
const dt=1/30;
function run(pair,seconds,check=()=>{}){
  for(let i=0;i<Math.round(seconds/dt)&&!pair.state.result;i++){
    pair.update(dt);
    check(pair);
  }
}
test('the entire flagship stays inside the canyon, even under a manual helm',()=>{
  for(let heading=0;heading<360;heading+=5){
    const s={...T.offset({...P.arena,heading},P.arena.radius*1.4,0),heading,speed:15};
    assert.ok(P.constrain(s));
    assert.ok(P.clearance(s)>-1e-7);
    assert.ok(s.speed<1e-5);
    const bow=T.offset(s,298,0);
    assert.ok(Math.hypot(bow.north-P.arena.north,bow.east-P.arena.east)<P.arena.radius);
    const side={motion:{state:s},flood:{},helm:{state:{engaged:true}},wind:{state:{world:225}}};
    assert.equal(P.course(side,heading),heading);
    side.helm.state.engaged=false;
    const inward=P.course(side,heading);
    assert.ok(Math.cos((inward-heading)*T.rad)<0);
    assert.ok(side.returning);
    side.helm.state.engaged=true;
    assert.equal(P.course(side,heading),heading);
    assert.equal(side.returning,false);
    s.heading=T.norm(heading+180);s.speed=8;
    P.constrain(s);assert.equal(s.speed,8);
  }
});
test('same player-class gunner can hit the aft mast and full length stern of a second nemesis',()=>{
  const draws=[.01,.01,.05,.1];
  const aim=G.aim({ours:true,playerTarget:true,ammo:'chain',side:1,crew:{id:0,aim:80},distance:52,limit:79,random:()=>draws.shift()});
  assert.equal(aim.part,'aft');
  const q={ours:true,playerTarget:true,part:aim.part,aim};
  assert.ok(G.lands(q,{x:aim.column,z:aim.lateral}));
  assert.ok(G.lands({...q,part:'hull'},{x:200,z:40}));
  assert.ok(!G.lands({...q,playerTarget:false,part:'hull'},{x:200,z:40}));
  assert.ok(!G.lands(q,{x:0,z:aim.lateral}));
});
test('the captain starts at the wheel on a reciprocal 240 m approach, in a 2240 m canyon',()=>{
  const pair=match(),[a,b]=pair.seats,h=a.helm.state;
  assert.equal(P.arena.radius,1120*T.metre);
  assert.ok(Math.abs(pair.state.range-240)<1e-6);
  assert.deepEqual(pair.seats.map(s=>s.motion.state.heading),[0,180]);
  assert.ok(pair.seats.every(s=>s.motion.state.speed>0&&s.duel.state.x>0&&Math.abs(s.duel.state.z)<1e-6));
  assert.equal(h.owner,6);assert.equal(h.engaged,true);
  const captain=a.crew[6],mate=a.crew[7];
  for(const [name,value] of Object.entries(Helm.wheel))assert.equal(captain[name],value);
  assert.ok(mate.x<captain.x&&mate.y===captain.y);
  run(pair,4);
  assert.ok(pair.state.range<220&&pair.state.range>180);
  assert.deepEqual(pair.seats.map(s=>s.motion.state.heading),[0,180]);
  assert.equal(h.owner,6);assert.equal(b.helm.state.owner,7);
  pair.update(.2,1);
  assert.ok(h.rudder>0&&h.heading>0);
  assert.ok(P.clearance(a.motion.state)>950*T.metre);
  assert.equal(a.orders.issue('ram'),false);
  assert.equal(h.owner,6);assert.equal(h.engaged,true);
});
test('the AI captain orders an actual turn, attack and incendiary reload without taking the helm',()=>{
  const pair=match(171),bot=pair.seats[1],calls=new Set();
  let rudder=0,turned=0,loaded=false;
  run(pair,27,()=>{
    calls.add(bot.captainCall.key);
    assert.equal(bot.helm.state.owner,7);
    rudder=Math.max(rudder,Math.abs(bot.helm.state.rudder));
    turned=Math.max(turned,Math.abs(bot.motion.state.heading-180));
    loaded||=bot.duel.state.shots.some(q=>q.ammo==='fireball');
  });
  assert.ok(rudder>18&&turned>45);
  for(const key of ['engage','turn','volley','fireball','solid'])assert.ok(calls.has(key),key);
  assert.ok(loaded);
  const human=match(171,{index:0,seed:171});
  assert.equal(human.seats[1].captainCall,undefined);
});
test('both seats engage immediately and a first-frame ceasefire survives the opening order',()=>{
  const pair=match(3),[a,b]=pair.seats;
  for(const side of [a,b]){
    assert.equal(side.duel.state.auto,true);
    assert.equal(side.duel.state.tactic,'engage');
    assert.equal(side.orders.state.pending,'engage');
    assert.equal(side.duel.state.fired,0);
  }
  assert.equal(a.orders.issue('silent'),true);
  run(pair,3);
  assert.equal(a.duel.state.auto,false);
  assert.equal(b.duel.state.auto,true);
  assert.equal(a.duel.state.fired,0);
  for(const seat of pair.seats){
    for(const key of ['port','starboard','both'])assert.equal(seat.orders.issue(key),false);
    assert.ok(!seat.orders.state.manualSide);
  }
});
test('gunners change beams on their own under either fire discipline',()=>{
  const pair=match(3),[a,b]=pair.seats;
  for(const mode of ['silent','autoFire']){
    assert.ok(a.orders.issue(mode));
    for(const beam of [-1,1]){
      Object.assign(b.motion.state,T.offset(a.motion.state,0,beam*80*T.metre));
      run(pair,2.8);
      assert.equal(a.orders.state.side,beam<0?'port':'starboard');
      assert.equal(a.orders.state.manualSide,false);
      assert.equal(a.duel.state.silent,mode==='silent');
    }
  }
});
test('loss of contact, clearing the deck and changing scenario cannot settle a match',()=>{
  const pair=match(35),[a,b]=pair.seats;
  assert.equal(pair.start(),false);assert.equal(pair.begin(),false);
  assert.equal(pair.spawn(),false);assert.equal(pair.encounterAt({}),false);
  for(const side of [a,b]){
    assert.equal(side.motion.state.shipId,'nemesis');
    assert.equal(side.crew.length,16);
    assert.equal(side.modules.length,30);
    assert.equal(side.life.state.stock.timber,32);
    assert.equal(side.life.state.stock.ammo,160);
    assert.deepEqual(Object.keys(side.systems.parts),['aft','main','fore','rudder']);
    for(const order of ['evade','board','castOff']){
      assert.equal(side.orders.issue(order),false);
      assert.equal(side.duel.execute(order),false);
    }
    side.motion.state.anchored=true;
    side.motion.state.speed=0;
  }
  assert.deepEqual(a.crew.map(c=>c.aim),b.crew.map(c=>c.aim));
  for(const name of ['life','modules','systems','flood','orders','helm','crew','wind'])assert.notEqual(a[name],b[name]);
  for(const c of b.crew)c.dead=true;
  a.motion.state.east=P.arena.east+95*T.metre;b.motion.state.east=P.arena.east-95*T.metre;
  run(pair,4);
  assert.ok(pair.state.range>157);
  assert.equal(pair.state.result,null);
  assert.deepEqual(pair.history,[]);
  assert.equal(pair.state.active,true);
});
test('two watches fire, pay independently and settle exactly once on confirmed capsize',()=>{
  const pair=match(3),[a,b]=pair.seats;
  run(pair,1.5);a.helm.release();
  const seen=new Set();
  run(pair,180,()=>{
    for(const [i,side] of pair.seats.entries()){
      assert.ok(P.clearance(side.motion.state)>-1e-6);
      const q=side.duel.state;
      if(q.shots.length&&!seen.has(i)){
        const shot=q.shots[0],station=side.orders.state.stations.find(g=>g.key===shot.gun);
        assert.ok(shot.playerTarget);
        assert.equal(shot.aim.shooter,station.id);
        assert.equal(shot.aim.name,side.crew[station.id].name);
        assert.equal(side.crew[station.id].moving,false);
        seen.add(i);
      }
      if(side.flood.sinking){
        assert.ok(q.result);assert.equal(side.flood.sunk,false);
        assert.equal(P.buoyancy(side.flood),0);
        seen.add('capsize');
      }else assert.ok(P.buoyancy(side.flood)>0);
    }
  });
  assert.equal(seen.size,3);
  assert.ok(pair.state.result==='sunk'||pair.state.result==='wreck');
  assert.notEqual(a.flood.sinking,b.flood.sinking);
  assert.equal(a.duel.state.result,a.flood.sinking?'wreck':'sunk');
  assert.equal(b.duel.state.result,b.flood.sinking?'wreck':'sunk');
  for(const [i,side] of pair.seats.entries()){
    const q=side.duel.state,opponent=pair.seats[1-i].duel.state;
    assert.equal(q.incoming,opponent.fired);
    assert.equal(q.taken,opponent.hits);
    assert.ok(q.hits>0);
    assert.equal(side.life.state.stock.ammo,160-q.fired);
    assert.ok(side.life.state.stock.timber<32);
    assert.ok(!side.orders.issue('engage'));
    assert.equal(q.shots.length,0);
  }
  const end=pair.state.elapsed;
  const shots=pair.state.fired,ammo=a.life.state.stock.ammo;
  pair.continueVoyage();pair.update(5);
  for(let i=0;i<330;i++)pair.after(dt);
  for(const {duel} of pair.seats){
    assert.ok(duel.state.after>=10);
    assert.equal(duel.state.effects.length,0);
    assert.equal(duel.state.foe.flash,0);
  }
  assert.notEqual(a.flood.sunk,b.flood.sunk);
  assert.equal(pair.state.fired,shots);assert.equal(a.life.state.stock.ammo,ammo);
  assert.equal(pair.state.elapsed,end);
  assert.equal(pair.history.length,1);
  assert.equal(pair.history[0].result,pair.state.result);
});
test('each ship has two independent broadside reload clocks',()=>{
  const pair=match(35),[blue,red]=pair.seats;
  // Bow-on ships can both report the same beam while outside the arc.
  const side=blue.duel.state.side,other=red.duel.state.side;
  blue.batteries[side]=2;
  red.batteries[other]=3;
  run(pair,1);
  const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7);
  close(blue.batteries[side],1);
  close(red.batteries[other],2);
  assert.equal(blue.batteries[-side],0);
  assert.equal(red.batteries[-other],0);
  assert.equal(blue.duel.state.reload,blue.batteries[side]);
  assert.equal(red.duel.state.reload,red.batteries[other]);
});
test('a manual captain rams directly and both hulls are constrained after a collision',()=>{
  const pair=match(171),[blue,red]=pair.seats;
  run(pair,2);assert.equal(blue.orders.issue('ram'),false);
  run(pair,2);
  assert.equal(pair.state.tactic,'engage');
  // A head-on contact near the perimeter exercises both the real bow
  // test and the separation step, without relying on a particular AI turn.
  const origin=P.arena.north+P.arena.radius-306;
  blue.motion.state.north=origin-480;red.motion.state.north=origin;
  run(pair,.1,()=>{
    for(const side of pair.seats)assert.ok(P.clearance(side.motion.state)>-1e-6);
  });
  assert.ok(pair.state.rams>=1);assert.ok(red.damage.state.breaches+red.damage.state.patched>0);
});
test('manual manoeuvres keep a free broadside, checks arc, range and cooldown, and honours a later ceasefire',()=>{
  const pair=match(171),[a]=pair.seats,q=pair.state;
  run(pair,2);assert.equal(a.orders.issue('ram'),false);run(pair,3);
  assert.equal(q.auto,true);assert.equal(q.tactic,'engage');assert.equal(a.helm.state.owner,6);
  const gun={side:q.side,ammo:'solid'},saved={range:q.range,off:q.off};
  q.off=0;assert.equal(a.duel.canFire(gun),false);
  q.off=90;q.range=35;assert.equal(a.duel.canFire(gun),false);
  q.off=0;assert.ok(a.duel.canFire(gun));
  assert.equal(a.duel.canFire({...gun,side:-q.side}),false);
  Object.assign(q,saved);
  while(!q.fired&&q.elapsed<35)pair.update(dt);
  assert.ok(q.fired>0);assert.equal(q.tactic,'engage');
  assert.equal(q.shots.length,q.fired);assert.equal(a.life.state.stock.ammo,160-q.fired);
  assert.ok(a.batteries[q.side]>0);assert.equal(a.duel.canFire({side:q.side,ammo:'solid'}),false);
  assert.ok(a.orders.issue('silent'));run(pair,2);assert.equal(q.auto,false);
  const fired=q.fired;assert.equal(a.orders.issue('ram'),false);run(pair,2);
  assert.equal(q.auto,false);assert.equal(q.fired,fired);
});
test('buoyancy maps the actual flood threshold, with recovery up to confirmation',()=>{
  assert.equal(P.buoyancy({total:0}),100);
  assert.equal(P.buoyancy({total:Flood.danger/2}),50);
  assert.equal(P.buoyancy({total:Flood.danger}),1);
  const pair=match(35),[blue]=pair.seats;
  blue.flood.water.fill(.7);
  run(pair,.6);
  assert.equal(P.buoyancy(blue.flood),1);assert.equal(pair.state.result,null);
  blue.flood.water.fill(.2);run(pair,.7);
  assert.ok(P.buoyancy(blue.flood)>50);assert.equal(blue.flood.critical,0);assert.equal(pair.state.result,null);
  blue.flood.water.fill(.7);run(pair,Flood.criticalSeconds-.1);
  assert.equal(pair.history.length,0);run(pair,.2);
  assert.equal(pair.state.result,'wreck');assert.equal(P.buoyancy(blue.flood),0);assert.equal(blue.flood.sunk,false);
});
test('same-tick losses draw immediately, while a later loss cannot revise a score',()=>{
  const pair=match(35);
  for(const side of pair.seats)side.flood.water.fill(.8);
  run(pair,Flood.criticalSeconds+.1);
  assert.equal(pair.history.length,1);assert.equal(pair.history[0].result,'draw');
  assert.deepEqual(pair.log.frames.at(-1).ships.map(s=>s.hp),[0,0]);
  for(const side of pair.seats){
    assert.equal(side.duel.state.result,'draw');
    assert.equal(side.flood.sinking,true);assert.equal(side.flood.sunk,false);
  }
  for(const [a,b,expected] of [[false,false,null],[true,false,'wreck'],[false,true,'sunk'],[true,true,'draw']]){
    assert.equal(P.sinkResult({sinking:a},{sinking:b}),expected);
    assert.equal(P.sinkResult({sunk:a},{sunk:b}),expected);
  }
});
test('the chart preserves first impacts and freezes both ships on the confirmation tick',()=>{
  const pair=match(3),{frames,events}=pair.log;
  assert.equal(frames.length,1);
  for(const [i,p] of frames[0].ships.entries()){
    assert.equal(p.x,0);
    assert.ok(Math.abs(p.y-(i?-120:120))<1e-7);
    assert.equal(p.heading,i?180:0);
  }
  const first=new Map();
  run(pair,360,()=>{
    pair.seats.forEach((s,i)=>{
      for(const key of ['hits','rams']){
        const id=i+key;
        if(s.duel.state[key]&&!first.has(id))first.set(id,pair.state.elapsed);
      }
    });
  });
  assert.ok(pair.state.result);
  assert.ok(first.has('0hits')&&first.has('1hits'));
  assert.equal(events.length,first.size);
  for(const {time,side,stat} of events){
    assert.equal(time,first.get(side+stat));
    assert.ok(frames.find(f=>f.time===time).ships[side][stat]>0);
  }
  assert.ok(frames.every((f,i)=>!i||f.time>frames[i-1].time));
  const last=frames.at(-1);
  assert.equal(last.time,pair.state.elapsed);
  pair.seats.forEach((side,i)=>{
    const q=side.duel.state,ship=last.ships[i],m=side.motion.state;
    assert.equal(ship.hp,P.buoyancy(side.flood));
    assert.equal(ship.timber,side.life.state.stock.timber);
    assert.deepEqual([ship.hits,ship.fired,ship.rams],[q.hits,q.fired,q.rams]);
    assert.equal(ship.x,(m.east-P.arena.east)/T.metre);
    assert.equal(ship.y,(P.arena.north-m.north)/T.metre);
  });
  const snapshot=JSON.stringify(frames);
  for(let i=0;i<330;i++)pair.after(dt);
  assert.equal(JSON.stringify(frames),snapshot);
});
test('the debrief counts distinct casualties by hull, keeping recoveries and reclassifying fatalities',()=>{
  const pair=match(171),{log,seats:[blue,red]}=pair;
  const values=()=>log.frames.at(-1).ships.map(s=>[s.wounded,s.dead]);
  const tasks=blue.rescue.state.tasks;
  assert.deepEqual(values(),[[0,0],[0,0]]);
  blue.crew[2].overboard={stage:'swim'};
  log.record(.01);
  assert.equal(log.frames.length,1,'swimming is not an injury');
  delete blue.crew[2].overboard;
  blue.rescue.wound(0);red.rescue.wound(0);red.rescue.wound(1);
  log.record(.03);
  assert.deepEqual(values(),[[1,0],[2,0]]);
  assert.equal(log.frames.at(-1).time,.03,'between regular chart samples');
  tasks[0].injured=false;
  log.record(.5);
  assert.deepEqual(values(),[[1,0],[2,0]]);
  blue.rescue.wound(0);log.record(.6);
  assert.deepEqual(values(),[[1,0],[2,0]]);
  blue.crew[0].dead=true;
  red.rescue.state.tasks[2].dead=true;
  log.record(.7);
  assert.deepEqual(values(),[[0,1],[2,1]]);
  assert.deepEqual(log.frames[1].ships.map(s=>[s.wounded,s.dead]),[[1,0],[2,0]]);
  assert.deepEqual(match(171).log.frames[0].ships.map(s=>[s.wounded,s.dead]),[[0,0],[0,0]]);
});

test('two real infirmary visits, then a third serious wound kills only that sailor for this match',()=>{
  const pair=match(12),[a,b]=pair.seats,{rescue,damage,modules,flood,wind,sim}=a;
  const id=0,sailor=a.crew[id],task=rescue.state.tasks[id],rum=a.life.state.stock.rum;
  const attend=()=>{sim.update(.05);rescue.update(.05,modules,flood,damage,wind)};
  for(const n of [1,2]){
    rescue.wound(id);rescue.wound(id);
    assert.equal(task.wounds,n);assert.ok(task.injured&&!sailor.dead);
    assert.ok(!rescue.rifleHit(id));
    pair.log.record(n);
    for(let tick=0;tick<1200&&task.injured;tick++)attend();
    assert.equal(task.injured,false);assert.equal(task.wounds,n);
    assert.equal(a.life.state.stock.rum,rum-n);
    assert.equal(pair.log.frames.at(-1).ships[0].wounded,1);
  }
  assert.ok(!a.casualty.fatal);assert.match(a.casualty.text,/阵亡/);
  assert.equal(b.rescue.state.tasks[id].wounds,undefined);
  rescue.wound(id);
  pair.log.record(3);
  assert.equal(rescue.wound(id),null);
  assert.equal(task.wounds,3);assert.ok(task.dead&&sailor.dead&&!task.injured);
  assert.ok(a.casualty.fatal);assert.equal(task.kind,'dead');
  assert.equal(sim.order(id,0,270,0),null);
  assert.equal(rescue.override(id),false);assert.equal(rescue.rifleHit(id),false);
  const spot=[sailor.x,sailor.y,sailor.z];
  for(let tick=0;tick<300;tick++)attend();
  assert.deepEqual([sailor.x,sailor.y,sailor.z],spot);
  assert.equal(task.kind,'dead');assert.equal(a.life.state.stock.rum,rum-2);
  assert.equal(rescue.state.transports.length,0);
  const final=pair.log.frames.at(-1).ships[0];
  assert.deepEqual([final.wounded,final.dead],[0,1]);
  b.flood.sinking=true;pair.update(dt);
  assert.deepEqual(pair.history[0].casualties,[{wounded:0,dead:1},{wounded:0,dead:0}]);
  const fresh=match(12).seats[0];
  assert.ok(!fresh.crew[id].dead&&!fresh.rescue.state.tasks[id].wounds);
});

test('a fatal wound vacates a loaded gun before the firing pass and removes its shooter',()=>{
  const pair=match(8),a=pair.seats[0];
  for(let i=0;i<600&&!a.orders.state.loaded;i++)pair.update(dt);
  const g=a.orders.state.stations.find(g=>g.ready);
  assert.ok(g);const id=g.id,t=a.rescue.state.tasks[id];
  t.wounds=2;a.rescue.wound(id);
  assert.ok(t.dead&&!g.ready);assert.equal(g.id,null);
  assert.ok(!a.orders.volley().some(shot=>shot.id===id));
  run(pair,3);
  assert.ok(!a.orders.state.stations.some(g=>g.id===id));
  assert.equal(a.crew[id].moving,false);assert.equal(t.kind,'dead');
  assert.ok(!a.rescue.state.transports.some(r=>r.patient===id||r.helpers.includes(id)));
});

test('the confirmation tick includes new casualties and freezes the match record',()=>{
  const pair=match(3),[blue,red]=pair.seats;
  blue.rescue.wound(0);
  red.flood.sinking=true;red.rescue.wound(2);red.rescue.wound(4);
  pair.update(dt);
  assert.equal(pair.state.result,'sunk');
  const counts=[{wounded:1,dead:0},{wounded:2,dead:0}];
  assert.deepEqual(pair.history[0].casualties,counts);
  blue.rescue.wound(1);pair.after(dt);pair.log.record(5);
  assert.deepEqual(pair.log.frames.at(-1).ships.map(({wounded,dead})=>({wounded,dead})),counts);
  assert.deepEqual(pair.history[0].casualties,counts);
});

test('recap sampling stays bounded and keeps both crews’ milestones in long matches',()=>{
  const {log,seats}=match(35);
  for(let i=1;i<=8100;i++){
    if(i===3)for(const seat of seats)seat.duel.state.rams++;
    if(i===7)seats[1].rescue.wound(5);
    if(i===2003)seats[0].duel.state.hits++;
    log.record(i*.5);
  }
  log.record(4050.03,'draw');
  assert.ok(log.frames.length<=1800);
  assert.equal(log.frames[0].time,0);
  assert.equal(log.frames.at(-1).time,4050.03);
  assert.equal(log.frames.find(f=>f.time===3.5).ships[1].wounded,1);
  assert.deepEqual(log.events.map(e=>[e.time,e.side,e.stat]),[[1.5,0,'rams'],[1.5,1,'rams'],[1001.5,0,'hits']]);
  for(const e of log.events)assert.ok(log.frames.some(f=>f.time===e.time&&f.marked));
});
