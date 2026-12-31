const {test}=require('node:test'),assert=require('node:assert/strict');
const Routine=require('../src/deck-routine.js'),Life=require('../src/deck-life.js'),Routes=require('../src/deck-routes.js'),Roster=require('../src/deck-roster.js'),Rest=require('../src/deck-rest.js');
function fixture(){
 const sim=Routes.create(Roster.fresh().crew);sim.addCaptain();sim.addHelmsman();sim.enlist(Roster.reserve());
 const life=Life.create(),tasks=sim.crew.map(()=>({kind:'patrol'})),motion={state:{gear:{main:{hp:100},aft:{hp:100},fore:{hp:100}}}},orders={state:{battle:false}},wounds=[],lines=[],coos=[];
 const routine=Routine.create({sim,life,tasks,motion,orders,flood:{},duel:{all:[]},random:()=>.25,onCoo:id=>coos.push(id),wound:(id,reason)=>wounds.push({id,reason}),socialSay:(id,text)=>lines.push({id,text})});
 life.state.seconds=12*3600;life.state.stock.raw=0;routine.state.meeting.phase='done';routine.state.illnessChance=0;routine.state.needs.forEach(n=>n.fatigue=n.hunger=0);routine.social.state.enabled=false;
 function run(time){for(let t=0;t<time;t+=.1){sim.update(.1);routine.update(.1)}}
 return {routine,sim,life,tasks,orders,wounds,lines,coos,run,social:routine.social};
}
test('events reserve two healthy crew; duplicate starts, invalid bets and premature bets do nothing',()=>{
 const f=fixture();assert.equal(f.social.start('cards'),true);assert.equal(f.social.start('brawl'),false);assert.equal(f.social.guess('odd'),null);f.run(20);
 assert.equal(f.social.state.active.phase,'play');assert.equal(f.social.join(),true);assert.equal(f.social.join(),false);f.run(20);
 assert.equal(f.social.guess('invalid'),null);const first=f.social.guess('odd');assert.equal(first.card,3);assert.equal(first.loser,f.social.state.active.actors[0]);assert.equal(f.social.guess('even'),null);
 assert.equal(f.social.nextRound(),false);f.run(2.2);assert.equal(f.social.nextRound(),true);const second=f.social.guess('even');assert.equal(second.won,false);assert.equal(second.loser,6);
 assert.deepEqual(f.coos.slice(-2),[first.loser,6]);
});
test('an unattended card table has a real loser and coos once before the captain joins',()=>{
 const f=fixture();assert.ok(f.social.start('cards'));f.run(36);
 const e=f.social.state.active;
 assert.ok(e.actors.includes(e.loser));assert.deepEqual(f.coos,[e.loser]);
 assert.ok(f.lines.some(l=>l.id===e.loser&&l.text.includes('咕咕')));
 assert.ok(f.social.join());assert.equal(e.crewResult,null);assert.equal(e.result,null);
});
test('battle and replaced work stop encounters, release reservations and cannot injure anyone afterwards',()=>{
 const f=fixture();f.social.start('brawl');f.run(4);f.orders.state.battle=true;f.run(30);assert.equal(f.social.state.active,null);assert.equal(f.wounds.length,0);assert.ok(f.sim.crew.every(c=>!c.socialEvent));
 const g=fixture();g.social.start('cards');g.run(1);const id=g.social.state.active.actors[0];g.tasks[id].kind='fire';g.run(.2);assert.equal(g.social.state.active,null);
});
test('brawl chooses exactly one nonfatal rescue casualty and romance ends without gameplay penalties',()=>{
 const f=fixture();f.social.start('brawl');f.run(38);assert.equal(f.wounds.length,1);assert.ok([4,10].includes(f.wounds[0].id));assert.equal(f.social.state.last.loser,f.wounds[0].id);
 const g=fixture(); // Isolate romance from the cook's scheduled midday meal.
 for(const [i,a] of g.life.cargo.bin('galley').entries())if(a)assert.ok(g.life.cargo.discard('galley:'+i));
 const stock=JSON.stringify(g.life.state.stock);g.social.start('romance');g.run(50);assert.equal(g.social.state.active,null);assert.equal(g.wounds.length,0);assert.equal(JSON.stringify(g.life.state.stock),stock);assert.ok(g.lines.length>=4);
});
test('no event starts during medical rescue or hunger; paused encounters do not advance',()=>{
 const f=fixture();f.tasks[1].injured=true;assert.equal(f.social.start('cards'),false);f.tasks[1].injured=false;f.routine.state.needs.forEach(n=>n.hunger=90);assert.equal(f.social.start('cards'),false);
 const g=fixture();g.social.start('brawl');const state=JSON.stringify(g.social.state);g.social.update(0);assert.equal(JSON.stringify(g.social.state),state);
});
test('all outdoor rest poses ascend and return continuously; no outdoor stool pose remains',()=>{
 const outdoor=Routine.spots.filter(s=>s.deck===0);assert.equal(outdoor.length,6);
 assert.deepEqual(new Set(outdoor.map(p=>p.pose)),new Set(['rail','ram']));
 assert.equal(Rest.target({pose:'net',x:350,z:24}),null);
 assert.ok(!Routine.spots.some(s=>s.deck===0&&s.x===350));
 for(const p of outdoor){const j={...p,landing:{x:p.x,z:p.z},elapsed:0};assert.equal(Rest.sample(j).height,0);j.elapsed=4;assert.ok(Rest.sample(j).height>0);j.elapsed=18;assert.equal(Rest.sample(j).height,0);assert.equal(Rest.sample(j).x,p.x);assert.equal(Rest.sample(j).z,p.z);}
});
test('rest overflow uses existing seats and cabins without blocking any of the six brace stations',()=>{
 const f=fixture();f.run(.1);f.routine.state.needs.forEach(n=>n.fatigue=60);
 const seen=new Set();
 for(let step=0;step<120;step++){
  f.run(.1);
  const jobs=[...f.routine.jobs.values()].filter(j=>j.kind==='rest'&&!j.private);
  assert.equal(new Set(jobs.map(j=>j.spot)).size,jobs.length);
  for(const j of jobs){
   seen.add(j.pose);assert.notEqual(j.pose,'net');
   if(j.deck===0)for(const b of Routes.braces){
    assert.ok(Math.hypot(j.x-b.x,j.z-b.z)>16);
    assert.ok(Math.hypot(j.x-b.drumX,j.z-b.drumZ)>16);
   }
  }
 }
 for(const pose of ['ram','rail','lie','lean'])assert.ok(seen.has(pose),pose);
});
test('an emergency assigned before routine cancellation still dismounts from the current rest point',()=>{
 const f=fixture();f.run(.1);f.routine.state.needs[4].fatigue=60;f.run(14);const j=f.routine.jobs.get(4);assert.equal(j.kind,'rest');assert.ok(j.elapsed>3);
 const before=Rest.sample(j);f.sim.order(4,1,400,0);f.tasks[4].kind='fire';f.routine.cancel(4);const d=f.routine.state.descents.find(d=>d.id===4);assert.ok(d,JSON.stringify({j,before,descents:f.routine.state.descents}));assert.equal(d.height,before.height);f.run(4);assert.equal(!!f.sim.crew[4].aerialReturn,false);
});
