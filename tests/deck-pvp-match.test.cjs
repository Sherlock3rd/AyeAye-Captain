'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {create,waitMs}=require('../src/deck-pvp-match.js');
const {match}=require('./support/pvp.cjs');
function pool(deliver=msg=>msg){
 let time=0,serial=0;
 const bus=new Map(),pending=[],intervals=new Set();
 function make(seed){
   const events=[],loss=[],progress=[];
   const link=create({seed,onSearch:t=>progress.push(t),onMatch:g=>events.push(g),onLoss:r=>loss.push(r),now:()=>time,
     identify:()=>String(++serial).padStart(24,'0'),
     schedule:fn=>{intervals.add(fn);return fn},unschedule:fn=>intervals.delete(fn),
     connect(id,receive){
       bus.set(id,receive);
       return {close:()=>bus.delete(id),send(msg){
         for(const [key,fn] of bus)if(key!==id&&(!msg.to||msg.to===key))pending.push(()=>fn(deliver(msg)));
       }};
     }});
   return {link,events,progress,loss};
 }
 function flush(){while(pending.length)pending.shift()();}
 function advance(ms){time+=ms;for(const pulse of intervals)pulse();flush();}
 return {make,advance,flush,pending,intervals};
}
test('older clients cannot join a battle with incompatible death rules',()=>{
 for(const step of ['offer','accept']){
   const room=pool(msg=>msg.type===step?{...msg,rules:undefined}:msg);
   const a=room.make(13),b=room.make(47);
   a.link.search();b.link.search();room.flush();
   assert.deepEqual([...a.events,...b.events],[]);
   assert.match([...a.loss,...b.loss].join(),/战斗版本不同/);
   a.link.close();b.link.close();
 }
});
test('both peers agree on repeat injuries, the exact fatality and the surviving crew',()=>{
 const [left,right]=[0,1].map(index=>match(index?55:41,{seed:41,index}));
 const [a,b]=[left.seats[0],right.seats[1]];
 const id=1;
 for(const n of [1,2,3]){
   for(const {rescue} of [a,b]){
     const task=rescue.state.tasks[id];
     if(n>1)task.injured=false;
     rescue.wound(id);rescue.wound(id);
     assert.equal(task.wounds,n);
     assert.equal(!!task.dead,n===3);
   }
   assert.equal(left.comparison(),right.comparison());
   left.log.record(n);right.log.record(n);
 }
 assert.ok(a.crew[id].dead&&b.crew[id].dead);
 assert.ok(!left.seats[1].crew[id].dead&&!right.seats[0].crew[id].dead);
 assert.equal(left.log.frames.at(-1).ships[0].dead,1);
 assert.equal(right.log.frames.at(-1).ships[1].dead,1);
});
test('a solo search has no opponent until 30s, then falls back once',()=>{
 const room=pool(),{link,events,progress}=room.make(7);
 assert.equal(waitMs,30000);
 link.search();room.advance(29999);assert.equal(link.mode,'search');
 assert.equal(progress.at(-1),29.999);assert.deepEqual(events,[]);
 room.advance(1);assert.equal(link.mode,'search');assert.deepEqual(events,[]);
 room.advance(1);assert.equal(link.mode,'ai');room.advance(60000);
 assert.deepEqual(events,[null]);assert.equal(room.intervals.size,0);
 assert.equal(link.command('helm'),false);link.close();assert.equal(link.mode,'off');
});
test('cancel and retry discard the first deadline and late offers',()=>{
 const room=pool(),a=room.make(3),b=room.make(5);
 a.link.search();room.advance(29500);b.link.search();
 assert.ok(room.pending.length);
 a.link.close();b.link.close();a.link.search();room.advance(2000);
 assert.deepEqual(b.events,[]);assert.deepEqual(a.events,[]);
 room.advance(27999);assert.equal(a.link.mode,'search');room.advance(2);
 assert.equal(a.link.mode,'ai');assert.equal(room.intervals.size,0);
});
test('a player who arrives at 29.999s displaces the fallback; leaving is never a sinking',()=>{
 const room=pool(),a=room.make(47),b=room.make(35);
 a.link.search();room.advance(29999);b.link.search();room.flush();
 assert.deepEqual(a.events,[{index:0,seed:47}]);assert.deepEqual(b.events,[{index:1,seed:47}]);
 room.advance(1000);assert.equal(a.link.mode,'player');
 a.link.close();room.flush();assert.equal(b.loss.length,1);
 assert.equal(b.link.mode,'off');assert.equal(room.intervals.size,0);
});
test('two simultaneous pairs do not share input and the odd player stays in queue',()=>{
 const room=pool(),players=Array.from({length:5},(_,i)=>room.make(i+1));
 for(const p of players)p.link.search();
 room.flush();room.advance(500);room.advance(2500);room.advance(500);
 const active=players.filter(p=>p.link.game);
 assert.equal(active.length,4);
 const first=active[0],other=active.find(p=>p!==first&&p.link.game.seed===first.link.game.seed);
 assert.ok(other);
 const checksum=()=>'*';
 for(const key of ['fireball','cover','port','starboard','both','engage','rush','fullSpeed'])first.link.command(key);
 for(const p of active)assert.equal(p.link.advance(p===first?1:0,checksum),null);
 room.flush();
 for(const p of active){
   const input=p.link.advance(0,checksum);
   assert.deepEqual(input.theirKeys,p===other?['fireball','rush','fullSpeed']:[]);
   assert.equal(input.theirs,p===other?1:0);
 }
 const solo=players.find(p=>!p.link.game);
 for(const p of active)p.link.close();
 room.advance(30000);assert.deepEqual(solo.events,[null]);
});
test('the countdown is not a lost connection, but a genuinely late first packet is reported',()=>{
 const room=pool(),a=room.make(71),b=room.make(72);
 a.link.search();b.link.search();room.flush();room.advance(3500);
 assert.ok(!a.link.stalled&&!b.link.stalled);
 assert.equal(a.link.advance(0,()=>''),null);
 room.advance(1500);assert.ok(!a.link.stalled);
 room.advance(110);assert.ok(a.link.stalled&&!b.link.stalled);
 assert.ok(b.link.advance(0,()=>''));room.flush();
 assert.ok(!a.link.stalled&&a.link.advance(0,()=>''));
 a.link.close();b.link.close();
});
test('a delayed or missing input pauses both the simulation and further shots',()=>{
 const room=pool(),a=room.make(8),b=room.make(9);
 a.link.search();b.link.search();room.flush();
 assert.equal(a.link.advance(-1,()=>''),null);
 room.advance(1900);assert.ok(a.link.stalled);
 assert.equal(a.link.advance(0,()=>''),null);
 room.advance(29000);assert.ok(a.loss.length);assert.ok(b.loss.length);
 assert.ok(!a.events.includes(null)&&!b.events.includes(null));
 assert.equal(room.intervals.size,0);
});
test('full speed belongs to one hull and repeat inputs cannot renew its 10s boost or 60s cooldown',()=>{
 const room=pool(),a=room.make(177),b=room.make(33);
 a.link.search();b.link.search();room.flush();
 const left=match(23,a.link.game),right=match(17,b.link.game);
 const boost=(pair,i)=>pair.seats[i].duel.state.fullSpeed;
 // Send the same order during the boost and again after it wears off.
 const presses=[45,75,360];
 let sent=0,start;
 for(let i=0;i<375;i++){
   if(presses.includes(i))a.link.command('fullSpeed');
   let one=a.link.advance(0,left.comparison),two=b.link.advance(0,right.comparison);room.flush();
   one??=a.link.advance(0,left.comparison);two??=b.link.advance(0,right.comparison);room.flush();
   assert.deepEqual(one.oursKeys,two.theirKeys);
   sent+=one.oursKeys.filter(k=>k==='fullSpeed').length;
   left.update(1/30,one);right.update(1/30,two);room.advance(33);
   const own=boost(left,0),remote=boost(right,1);
   assert.equal(own.left,remote.left);assert.equal(own.cooldown,remote.cooldown);
   assert.equal(boost(left,1).cooldown,0);assert.equal(boost(right,0).cooldown,0);
   if(sent){
     start??=i;
     const elapsed=(i-start)/30;
     assert.ok(Math.abs(own.left-Math.max(0,10-elapsed))<.034);
     assert.ok(Math.abs(own.cooldown-(60-elapsed))<.034);
   }
   assert.equal(left.comparison(),right.comparison());
 }
 assert.equal(sent,presses.length);
 assert.equal(boost(left,0).left,0);
 a.link.close();b.link.close();
});
test('two different local seeds reproduce opposite sides of a complete player match',()=>{
 const room=pool(),a=room.make(177),b=room.make(33);
 a.link.search();b.link.search();room.flush();
 const pairs=[match(23,a.link.game),match(17,b.link.game)];
 const [left,right]=pairs;
 assert.deepEqual(left.seats.map(s=>s.helm.state.owner),[6,6]);
 for(const ship of [...left.seats,...right.seats]){
   assert.ok(ship.crew.every(c=>c.ordered&&!c.lookoutDuty&&!c.moving&&!c.path.length),
     'no port or patrol routine can move one crew before the first order');
 }
 assert.deepEqual(right.seats.map(s=>s.motion.state.heading),[180,0]);
 assert.equal(left.comparison(),right.comparison());
 for(let i=0;i<9000&&!left.state.result;i++){
   if(i===18)a.link.command('rush');
   if(i===30)a.link.command('chain');
   if(i===90)a.link.command('solid');
   if(i===111)a.link.command('fullSpeed');
   if(i===120)b.link.command('fullSpeed');
   // Each client uses its own helm and the shared sighting. Close
   // first, then turn to expose starboard.
   const input=(p,j)=>{
     const q=pairs[j].state,s=pairs[j].seats[0].motion.state;
     const goal=Math.max(0,Math.min(115,(93-q.range)*2.35));
     const error=((q.angle-goal+540)%360)-180-s.turnRate*1.15;
     return p.link.advance(Math.abs(error)<4?0:Math.sign(error),pairs[j].comparison);
   };
   let one=input(a,0),two=input(b,1);room.flush();
   one??=input(a,0);two??=input(b,1);room.flush();
   assert.ok(one&&two);
   left.update(1/30,one);right.update(1/30,two);
   if(i===117){
     assert.ok(left.seats[0].duel.state.fullSpeed.left>0);
     assert.equal(left.seats[0].duel.state.fullSpeed.left,right.seats[1].duel.state.fullSpeed.left);
     assert.equal(right.seats[0].duel.state.fullSpeed.left,0);
   }
   if(i===24){
     assert.ok(left.seats[0].orders.state.rush.left>0);
     assert.equal(left.seats[0].orders.state.rush.left,right.seats[1].orders.state.rush.left);
     assert.equal(right.seats[0].orders.state.rush.left,0);
   }
   assert.equal(left.comparison(),right.comparison());
   room.advance(33);
 }
 assert.ok(left.state.result&&right.state.result);
 assert.equal(left.state.result,right.seats[1].duel.state.result);
 assert.equal(left.history[0].elapsed,right.history[0].elapsed);
 assert.equal(left.state.hits,right.state.taken);
 assert.ok(left.state.fired+right.state.fired>0);
 assert.deepEqual(left.log.frames.at(-1).ships,[...right.log.frames.at(-1).ships].reverse());
 assert.deepEqual(a.loss,[]);assert.deepEqual(b.loss,[]);
});
