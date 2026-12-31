const test=require('node:test'),assert=require('node:assert/strict');
const {match}=require('./support/pvp.cjs');
const P=require('../src/deck-pvp.js'),T=require('../src/deck-tactics.js'),G=require('../src/deck-gunnery.js');
const dt=1/30;
function run(pair,seconds,check=()=>{}){
  for(let i=0;i<Math.round(seconds/dt)&&!pair.state.result;i++){
    pair.update(dt);
    check(pair);
  }
}
test('the entire flagship stays inside the buoy ring, even under a manual helm',()=>{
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
test('loss of contact, clearing the deck and changing scenario cannot settle a match',()=>{
  const pair=match(35),[a,b]=pair.seats;
  assert.equal(pair.start(),false);assert.equal(pair.begin(),false);
  assert.equal(pair.spawn(),false);assert.equal(pair.encounterAt({}),false);
  for(const side of [a,b]){
    assert.equal(side.motion.state.shipId,'nemesis');
    assert.equal(side.crew.length,16);
    assert.equal(side.modules.length,30);
    assert.equal(side.life.state.stock.timber,8);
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
test('two real player watches trade broadsides, pay independently and stop after exactly one sinking',()=>{
  const pair=match(),[a,b]=pair.seats;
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
      if(side.flood.sinking&&!side.flood.sunk&&!pair.seats[1-i].flood.sunk){
        assert.equal(q.result,null);
        seen.add('capsize');
      }
    }
  });
  assert.equal(seen.size,3);
  assert.ok(pair.state.result==='sunk'||pair.state.result==='wreck');
  assert.notEqual(a.flood.sunk,b.flood.sunk);
  assert.equal(a.duel.state.result,a.flood.sunk?'wreck':'sunk');
  assert.equal(b.duel.state.result,b.flood.sunk?'wreck':'sunk');
  for(const [i,side] of pair.seats.entries()){
    const q=side.duel.state,opponent=pair.seats[1-i].duel.state;
    assert.equal(q.incoming,opponent.fired);
    assert.equal(q.taken,opponent.hits);
    assert.ok(q.hits>0);
    assert.equal(side.life.state.stock.ammo,160-q.fired);
    assert.ok(side.life.state.stock.timber<8);
    assert.ok(!side.orders.issue('engage'));
    assert.equal(q.shots.length,0);
  }
  const end=pair.state.elapsed;
  pair.continueVoyage();pair.update(5);
  assert.equal(pair.state.elapsed,end);
  assert.equal(pair.history.length,1);
  assert.equal(pair.history[0].result,pair.state.result);
});
test('each ship has two independent broadside reload clocks',()=>{
  const pair=match(35),[blue,red]=pair.seats;
  const side=blue.duel.state.side;
  blue.batteries[side]=2;
  red.batteries[-side]=3;
  run(pair,1);
  const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7);
  close(blue.batteries[side],1);
  close(red.batteries[-side],2);
  assert.equal(blue.batteries[-side],0);
  assert.equal(red.batteries[side],0);
  assert.equal(blue.duel.state.reload,blue.batteries[side]);
  assert.equal(red.duel.state.reload,red.batteries[-side]);
});
test('a player can order a ram and both hulls are constrained after a collision',()=>{
  const pair=match(171),[blue,red]=pair.seats;
  run(pair,2);assert.ok(blue.orders.issue('ram'));
  run(pair,32,()=>{
    for(const side of pair.seats)assert.ok(P.clearance(side.motion.state)>-1e-6);
  });
  assert.ok(pair.state.rams>=1);assert.ok(red.damage.state.breaches+red.damage.state.patched>0);
});
test('ships in the same sinking tick share a single draw after capsizing',()=>{
  const pair=match(35);
  for(const side of pair.seats)Object.assign(side.flood,{sinking:true,total:1,sink:.9,capsize:1});
  run(pair,.5);
  assert.equal(pair.history.length,0);
  run(pair,1);
  assert.equal(pair.history.length,1);
  assert.equal(pair.history[0].result,'draw');
  for(const side of pair.seats)assert.equal(side.duel.state.result,'draw');
});
test('no win on the first flood alarm and no first-seat bias for simultaneous loss',()=>{
  for(const [a,b,expected] of [[false,false,null],[true,false,'wreck'],[false,true,'sunk'],[true,true,'draw']]){
    assert.equal(P.sinkResult({sinking:true,sunk:a},{sinking:true,sunk:b}),expected);
  }
});
