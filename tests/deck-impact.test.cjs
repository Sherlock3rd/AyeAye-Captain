const test=require('node:test'),assert=require('node:assert/strict');
const {match}=require('./support/pvp.cjs'),{battle}=require('./support/deck-battle.cjs');
const T=require('../src/deck-tactics.js'),Impact=require('../src/deck-impact.js'),Waves=require('../src/deck-waves.js');
const neutral={ours:0,theirs:0,oursKeys:[],theirKeys:[]},dt=1/30;
function step(pair,seconds,input){
  for(let i=0;i<Math.round(seconds/dt)&&!pair.state.result;i++)pair.update(dt,input);
}
function contact(a,b){
  const s=a.motion.state;
  Object.assign(a.helm.state,{heading:0,course:0,rudder:0,rate:0});
  Object.assign(s,{speed:16,heading:0,turnRate:0});
  Object.assign(b.helm.state,{heading:180,course:180,rudder:0,rate:0});
  b.motion.setAnchor(true);
  Object.assign(b.motion.state,{...T.offset(s,480,0),speed:0,heading:180,turnRate:0});
}
test('the AI skipper waits for a firing pass, lines up, boosts and actually strikes',()=>{
  const pair=match(3),[ours,red]=pair.seats,d=red.duel.state;
  let ram,boost;
  for(let i=0;i<45/dt&&!d.rams;i++){
    pair.update(dt);
    const call=red.captainCall;
    if(call.key==='ram'&&!ram)ram=call;
    if(call.key==='fullSpeed'&&!boost){
      boost=call;
      assert.ok(ram&&ram.at<boost.at);
      assert.ok(d.fired>0&&d.tactic==='ram'&&d.x>0&&d.off>45);
      assert.ok(!red.returning&&!d.ramRunup&&d.range<112);
      assert.match(boost.text,/全速冲撞/);
      assert.equal(d.fullSpeed.line,boost.text);
      assert.ok(d.fullSpeed.cooldown>59);
    }
  }
  assert.ok(boost&&d.rams===1&&d.fullSpeed.left>0);
  assert.ok(red.motion.state.ramPulse.speed>=6);
  assert.equal(ours.duel.state.fullSpeed.cooldown,0);
  assert.equal(red.orders.issue('fullSpeed'),false);
  const remaining=d.fullSpeed.cooldown;
  step(pair,.5);
  assert.ok(Math.abs(d.fullSpeed.cooldown-remaining+.5)<.001);
});
test('the AI can close a stern chase without spending the boost on a distant passing course',()=>{
  const pair=match(171),[blue,red]=pair.seats;
  step(pair,3);
  assert.ok(red.orders.issue('ram'));
  const s=red.motion.state,b=blue.motion.state,d=red.duel.state;
  Object.assign(b,T.offset(s,152*T.metre,0));
  s.speed=12;
  step(pair,1.8);
  assert.equal(d.tactic,'ram');
  assert.ok(d.range>112&&d.fullSpeed.cooldown===0);
  Object.assign(blue.helm.state,{heading:s.heading,course:s.heading,rudder:0,rate:0});
  Object.assign(b,T.offset(s,152*T.metre,0),{heading:s.heading,speed:9});
  s.speed=9;
  step(pair,.2);
  assert.ok(d.range>112&&d.fullSpeed.left>0);
  assert.equal(red.captainCall.key,'fullSpeed');
});
test('the impact is one jolt per hull, including when both bows strike on a single tick',()=>{
  const origin={east:0,north:0,heading:0,time:40},hit={speed:16,north:270,east:0};
  let losses=0;
  const rescue={washOver(){losses++;return 2}};
  const p=Impact.strike(origin,hit,8,1,rescue,0,true);
  assert.equal(p.lost,2);
  assert.equal(Impact.strike(origin,hit,8,1,rescue,180,false),p);
  assert.equal(losses,1);
  assert.ok(Impact.jolt({...p,age:.31},4)>.85);
  assert.equal(Impact.jolt({...p,age:1},4),0);
  const pose={roll:0,pitch:0,heave:0};
  assert.notDeepEqual(Impact.rock(pose,{...p,age:.12}),pose);
  assert.deepEqual(pose,{roll:0,pitch:0,heave:0});
  assert.equal(Impact.rock(pose,{...p,age:2}),pose);
});
test('separate seeded rolls give a low chance only on high-speed rams',()=>{
  const base={east:0,north:0,heading:0,time:0},hit={north:0,east:48};
  const rate=(speed,attacking)=>{
    let lost=0;
    const rescue={washOver(side,choice){assert.equal(side,-1);assert.ok(choice>=0&&choice<1);lost++;return 4}};
    for(let i=0;i<5000;i++)Impact.strike({...base},{...hit,speed},i,1,rescue,90,attacking);
    return lost/5000;
  };
  assert.equal(rate(5.999,true),0);
  for(const frequency of [rate(6,true),rate(15,false)])assert.ok(Math.abs(frequency-.12)<.02,frequency);
  const effect=attacking=>Impact.strike({...base},{...hit,speed:10},8,1,null,90,attacking);
  assert.notEqual(effect(true).seed,effect(false).seed);
  assert.deepEqual(effect(true),effect(true));
});
test('two network seats agree on every overboard stage, work lock, recovery and wave position',()=>{
  const left=match(31,{index:0,seed:8}),right=match(77,{index:1,seed:8});
  const [ours,foe]=left.seats,mirror=right.seats[1];
  const run=t=>{
    for(const p of [left,right])step(p,t,neutral);
    assert.equal(left.comparison(),right.comparison());
    assert.deepEqual(ours.crew.map(c=>c.overboard),mirror.crew.map(c=>c.overboard));
  };
  run(4);
  contact(ours,foe);contact(mirror,right.seats[0]);
  run(dt);
  const s=ours.motion.state,p=s.ramPulse,hit=foe.motion.state.ramPulse;
  assert.ok(p.attacking&&!hit.attacking&&p.speed>=6);
  assert.deepEqual([p.north,p.east],[hit.north,hit.east]);
  const c=ours.crew[p.lost],job=ours.rescue.state.tasks[c.id];
  assert.ok(c.id!==6&&c.id!==7);
  assert.equal(ours.rescue.washOver(1,.2),null);
  assert.equal(ours.rescue.wound(c.id),null);
  assert.equal(ours.rescue.override(c.id),false);
  assert.equal(ours.sim.order(c.id,0,333,0),null);
  const age=c.overboard.age;
  left.update(1);
  assert.equal(c.overboard.age,age,'no new frame, no advancement');
  for(const [delta,stage] of [[0,'flight'],[1,'swim'],[3,'haul'],[1.5,'climb'],[2.4,'vault']]){
    run(delta);
    assert.equal(c.overboard.stage,stage);
    assert.equal(job.kind,'overboard');
    assert.equal(job.working,false);
    assert.ok(!ours.orders.state.stations.some(g=>g.crew===c.id));
    if(stage==='swim'){
      const at=T.local(s,p);
      assert.ok(Math.hypot(at.x-p.x,at.z-p.z)<.001);
      const x=p.x+p.age*132;
      assert.ok(Waves.sample(s,x,p.z)-Waves.sample({...s,ramPulse:null},x,p.z)>6);
    }
  }
  assert.ok(!s.ramPulse);
  run(.5);
  assert.ok(!c.overboard&&ours.crew[c.id]===c&&!job.injured);
  assert.equal(c.deck,0);
  assert.notEqual(job.kind,'overboard');
  assert.ok([ours,foe].every(side=>!side.captainCall&&!side.duel.state.fullSpeed.cooldown));
});
test('a glancing collision in a regular battle hits at the rail without a bow ram',()=>{
  const b=battle('practice',dt,912),{s,h,d}=b;
  b.run(2);
  Object.assign(h,{heading:0,course:0,rudder:0,rate:0});
  Object.assign(s,{speed:0,heading:0,turnRate:0});
  Object.assign(d.foe,{...T.offset(s,0,223),speed:12,heading:270,course:270,rate:0});
  b.step();
  assert.equal(d.rams,0);
  assert.ok(s.ramPulse.speed>6);
  assert.ok(Math.abs(s.ramPulse.dz-1)<.02&&Math.abs(s.ramPulse.dx)<.02);
  assert.ok(s.ramPulse.z>45&&s.ramPulse.z<55);
});
test('a regular battle has the same impact and return without the arena skill',()=>{
  const b=battle('practice',dt,8),{s,h,d}=b;
  assert.equal(b.issue('ram'),true);b.run(2);
  Object.assign(h,{heading:0,course:0,rudder:0,rate:0});
  Object.assign(s,{speed:16,heading:0,turnRate:0});
  Object.assign(d.foe,{...T.offset(s,420,0),speed:0,heading:180,course:180,rate:0});
  b.step();
  assert.equal(d.rams,1);assert.equal(s.ramPulse,d.ramPulse);
  assert.ok(b.log.some(([id,key])=>key==='overboard'&&id===s.ramPulse.lost));
  assert.equal(b.issue('fullSpeed'),false);
  b.run(9);
  assert.ok(!s.ramPulse&&!b.sim.crew.some(c=>c.overboard));
});
test('an interrupted personal order resumes and the ladder stays clear of the mainmast',()=>{
  const {sim,rescue,damage,flood,modules}=battle(null);
  const c=sim.crew[0];
  for(const other of sim.crew)if(other!==c)other.lookoutDuty=true;
  Object.assign(c,{deck:0,x:312,z:-20,y:198});
  sim.order(c.id,0,346,10);
  const target={...c.path.at(-1)};
  assert.equal(rescue.washOver(-1,0),c.id);
  assert.ok(Math.abs(c.overboard.ladder-286)>=13);
  for(let tick=0;tick<249;tick++)rescue.update(dt,modules,flood,damage);
  assert.ok(!c.overboard&&c.ordered);
  assert.deepEqual(c.path.at(-1),target);
  c.climbing=true;
  assert.equal(rescue.washOver(-1,0),null);
  c.climbing=false;
  assert.equal(rescue.washOver(1,0),c.id);
  rescue.reset();
  assert.ok(!c.overboard);
  assert.notEqual(rescue.state.tasks[c.id].kind,'overboard');
});

test('the bot closes a parallel chase outside solid-shot range, even if its broadside bears',()=>{
 const pair=match(300),[blue,red]=pair.seats,d=red.duel.state,s=red.motion.state;
 step(pair,3); // Let the opening engage order reach the watch first.
 Object.assign(s,{heading:58,speed:13});
 Object.assign(red.helm.state,{heading:58,course:58});
 Object.assign(blue.motion.state,T.offset(s,620,1070),{heading:58,speed:13});
 Object.assign(blue.helm.state,{heading:58,course:58});
 Object.assign(d,T.relative(s,blue.motion.state),{elapsed:58,changed:38,bursts:0,tactic:'engage'});
 assert.ok(d.off<42&&d.range>106&&d.range<120);
 step(pair,3);
 assert.equal(d.tactic,'ram');
 assert.equal(red.helm.state.owner,7);
 assert.equal(blue.helm.state.owner,6);
});
