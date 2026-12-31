'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {battle}=require('./support/deck-battle.cjs');
const {match}=require('./support/pvp.cjs');
const arena=()=>match(171,{index:0,seed:171});
const neutral={ours:0,theirs:0,oursKeys:[],theirKeys:[]};
const boost=seat=>seat.orders.issue('fullSpeed');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b);
function run(pair,seconds){
 for(let i=0;i<Math.round(seconds*10);i++)pair.update(.1,neutral);
}

test('full speed is immediate, PvP only and independent per ship on the match clock',()=>{
 const solo=battle('practice');
 solo.issue('engage');solo.run(2);
 assert.equal(boost(solo),false);
 const pair=arena(),[a,b]=pair.seats;
 assert.ok(boost(a));
 const timer=()=>a.duel.state.fullSpeed;
 assert.equal(timer().left,10);assert.equal(timer().cooldown,60);
 assert.equal(b.duel.state.fullSpeed.cooldown,0);
 assert.equal(boost(a),false);
 pair.update(0,neutral);
 pair.update(5); // Online match stalled waiting for the next input frame.
 assert.equal(timer().left,10);assert.equal(timer().cooldown,60);
 run(pair,1);assert.ok(boost(b));
 // Hold both ships out of range so the cooldown can run to completion.
 for(const seat of pair.seats)assert.ok(seat.orders.issue('anchor'));
 run(pair,9);
 assert.ok(pair.seats.every(s=>s.motion.state.anchored&&s.motion.state.speed===0));
 assert.equal(timer().left,0);close(timer().cooldown,50);
 close(b.duel.state.fullSpeed.left,1);
 run(pair,49.9);close(timer().cooldown,.1);
 run(pair,.1);assert.equal(timer().cooldown,0);
 assert.equal(boost(a),false);assert.ok(a.motion.state.anchored);
 for(const seat of pair.seats)seat.motion.setAnchor(false);
 assert.ok(boost(a));assert.equal(boost(b),false);
 assert.equal(pair.state.result,null);
});

test('full speed multiplies the sailing target by 1.45 without a jump in velocity',()=>{
 const normal=arena(),fast=arena();
 const a=normal.seats[0].motion.state,b=fast.seats[0].motion.state;
 // From rest the same hull inertia applies the same fraction of each target.
 a.speed=b.speed=0;
 assert.ok(boost(fast.seats[0]));assert.equal(b.speed,0);
 run(normal,.1);run(fast,.1);
 assert.ok(a.speed>0);
 close(b.speed,1.45*a.speed);
 run(normal,9.9);run(fast,9.9);
 a.speed=b.speed=0;
 run(normal,.1);run(fast,.1);
 close(b.speed,a.speed);
});

test('full speed adds fifty points to existing heavy-hit resistance for ten seconds',()=>{
 const pair=arena(),[a]=pair.seats,{damage,modules}=a;
 damage.state.hullGuard=.2;
 const panel=modules.find(m=>m.side===1&&m.band===0&&m.section===2);
 function hit(guardSeed){
  damage.repair();damage.restoreSnapshot({...damage.snapshot(),guardSeed});
  damage.hit(1,panel,2);
  return panel.grade;
 }
 // The first replay draws for these seeds straddle 70% (0.69997 and 0.70036).
 assert.equal(hit(1197),2);
 damage.repair();
 assert.ok(boost(a));
 assert.equal(hit(1197),1);assert.equal(hit(1198),2);
 run(pair,10);
 close(damage.state.hullGuard,.2);assert.equal(hit(1197),2);
});
