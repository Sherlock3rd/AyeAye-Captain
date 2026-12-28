const {test}=require('node:test'),assert=require('node:assert/strict');
const Routine=require('../src/deck-routine.js'),Life=require('../src/deck-life.js'),Routes=require('../src/deck-routes.js'),Roster=require('../src/deck-roster.js');
function fixture(){
 const sim=Routes.create(Roster.fresh().crew);sim.addCaptain();sim.addHelmsman();sim.enlist(Roster.reserve());
 const life=Life.create(),tasks=sim.crew.map(()=>({kind:'patrol'})),motion={state:{gear:{main:{hp:100},aft:{hp:100},fore:{hp:100}}}},flood={},duel={all:[]},orders={state:{battle:false}};
 const r=Routine.create({life,sim,tasks,motion,flood,duel,orders,random:()=>1});life.state.seconds=12*3600;r.state.meeting.day=1;r.state.meeting.phase='done';r.state.needs.forEach(n=>{n.hunger=0;n.fatigue=0});
 function run(seconds){for(let t=0;t<seconds;t+=.1){sim.update(.1);life.update(.1);r.update(.1)}}
 return {r,life,sim,tasks,motion,flood,orders,run};
}

test('an alarm owns a descending crew member until a safe landing, even after a stair order',()=>{
 const {r,sim}=fixture(),c=sim.crew[4];
 Object.assign(c,{x:286,y:Routes.DECKS[0].y,z:0,deck:0,moving:false,path:[]});
 r.jobs.set(4,{kind:'lookout',x:286,z:2,height:241,mast:'main',elapsed:20,started:true,path:c.path});
 sim.order(4,2,400,0);
 for(let n=0;n<200&&c.y===Routes.DECKS[0].y;n++)sim.update(.05);
 assert.notEqual(c.y,Routes.DECKS[0].y);
 r.cancel(4);assert.equal(c.aerialReturn,true);sim.release(4);
 for(let n=0;n<5;n++){r.advanceDescents(1);sim.update(1);assert.equal(c.moving,false);}
 r.advanceDescents(5);assert.equal(c.y,Routes.DECKS[0].y);assert.equal(c.deck,0);
 assert.equal(c.aerialReturn,undefined);assert.ok(c.path.length);
 sim.update(20);assert.equal(c.deck,2);
});

test('harbor descent completes independently of offshore routine scheduling',()=>{
 const {r,sim,tasks}=fixture(),c=sim.crew[0];c.moving=false;
 r.jobs.set(0,{kind:'lookout',x:286,z:2,height:241,mast:'main',elapsed:20,started:true});
 r.cancel(0);assert.equal(c.aerialReturn,true);assert.equal(r.state.descents.length,1);
 r.advanceDescents(1);assert.equal(c.aerialReturn,true);assert.equal(tasks[0].kind,'descend');
 r.advanceDescents(10);assert.equal(c.aerialReturn,undefined);assert.equal(r.state.descents.length,0);assert.equal(tasks[0].kind,'patrol');assert.equal(r.jobs.size,0);
});
test('night lights require movement and work; dawn resets; no paused progress',()=>{
 const {r,life,run}=fixture();life.state.seconds=0;r.update(.1);assert.ok(r.jobs.size);assert.equal(r.state.lamps.filter(l=>l.deck===0&&l.x>=140&&l.lit).length,0);r.update(0);assert.equal(r.state.lamps.filter(l=>l.deck===0&&l.x>=140&&l.lit).length,0);run(35);assert.equal(r.state.lamps.filter(l=>l.lit).length,14);life.state.seconds=12*3600;run(.1);assert.ok(r.state.lamps.every(l=>!l.lit));
});
test('cooking and eating happen at stations, pay once and do not double-charge periodic rations',()=>{
 const {r,life,run}=fixture();assert.ok(life.cargo.transfer('pantry:1',2,'galley'));const raw=life.state.stock.raw;r.state.needs[4].hunger=90;run(1);assert.equal(life.state.stock.raw,raw);run(30);assert.ok(life.state.stock.raw<raw);assert.ok(r.state.needs[4].hunger<65);assert.ok(life.state.ledger.some(e=>e.why==='船员用餐'));assert.ok(!life.state.ledger.some(e=>e.why==='六小时补给'));
});
test('illness waits for the medic, shortage blocks cure and rum is charged once',()=>{
 const {r,life,run}=fixture();life.state.stock.rum=0;r.infect(1);run(50);assert.equal(r.state.needs[1].sick,true);assert.ok([...r.jobs.values()].some(j=>j.kind==='treat'));life.state.stock.rum=2;run(20);assert.equal(r.state.needs[1].sick,false);assert.equal(life.state.stock.rum,1);assert.ok(r.state.needs[1].immune>0);
});
test('thirteen distinct resting places are reserved and fatigue recovers',()=>{
 const {r,life,run}=fixture();life.state.stock.raw=0;r.state.needs.forEach(n=>n.fatigue=95);run(.2);const j=[...r.jobs.values()].filter(j=>j.kind==='rest');assert.equal(j.length,13);assert.equal(new Set(j.map(j=>j.spot)).size,13);assert.ok(j.every(j=>j.pose==='sleep'));assert.ok(j.every(j=>j.deck===1));run(40);assert.ok(r.state.needs.filter(n=>n.id!==6&&n.id!==7&&n.id!==11).every(n=>n.fatigue<75));
});
test('morning assembly waits for arrival, decisions are single-use, and combat interrupts',()=>{
 const {r,life,orders,run}=fixture();life.state.day=2;life.state.seconds=7*3600;run(.2);assert.equal(r.state.meeting.phase,'gathering');assert.equal(r.decide('rations'),false);for(let t=0;t<300&&r.state.meeting.phase!=='open';t++)run(.1);assert.equal(r.state.meeting.phase,'open');life.state.stock.food=0;assert.equal(r.decide('rations'),false);assert.equal(r.decide('care'),true);assert.equal(r.decide('care'),false);assert.equal(r.state.policy,'care');life.state.day=3;life.state.seconds=7*3600;run(.2);orders.state.battle=true;run(.2);assert.equal(r.jobs.size,1);assert.ok([...r.jobs.values()].every(j=>j.kind==='lookout'));assert.equal(r.state.meeting.phase,'deferred');
});
test('lookout is an actual job and evacuates a broken main mast',()=>{
 const {r,motion,run}=fixture();run(10);assert.equal(r.jobs.get(11)?.kind,'lookout');motion.state.gear.main.hp=0;run(.2);assert.ok(r.state.descents.some(d=>d.id===11));assert.equal(r.jobs.get(0)?.height,195);
});
test('hourly illness rolls honor immunity and cannot infect the bridge watch',()=>{
 const {r,life,run}=fixture();r.state.illnessChance=2;r.state.needs[1].immune=10;life.state.seconds+=3600;run(.1);assert.equal(r.state.needs[0].sick,true);assert.equal(r.state.needs[1].sick,false);assert.equal(r.state.needs[6].sick,false);assert.equal(r.state.needs[7].sick,false);
});
test('captain lighting modes override day and night and work in combat; invalid mode is rejected',()=>{
 const {r,life,orders,run}=fixture();assert.equal(r.state.lighting,'auto');
 assert.equal(r.setLighting('invalid'),false);assert.equal(r.state.lighting,'auto');
 r.setLighting('on');run(1);assert.ok(r.state.lamps.every(l=>l.lit));
 life.state.seconds=0;r.setLighting('off');run(5);assert.ok(r.state.lamps.every(l=>!l.lit));
 orders.state.battle=true;r.setLighting('auto');run(1);assert.ok(r.state.lamps.every(l=>l.lit));
 life.state.seconds=12*3600;run(1);assert.ok(r.state.lamps.every(l=>!l.lit));
 life.state.seconds=0;run(1);assert.ok(r.state.lamps.every(l=>l.lit));
});

test('daily cards offer three legal choices, events exhaust a 30 card bag and cannot double-charge',()=>{
 const {r,life,orders}=fixture(),ids=[];
 for(let day=2;day<=31;day++){
  life.state.day=day;life.state.seconds=7*3600;r.beginMeeting();const m=r.state.meeting;
  assert.equal(m.cards.length,3);assert.equal(new Set(m.cards.map(v=>v.id)).size,3);m.phase='open';
  assert.equal(r.decide('missing'),false);assert.equal(r.decide('rest'),true);ids.push(m.event.id);
  if(day===2){const pending=m.event.id;life.state.day=3;assert.equal(r.beginMeeting(),false);assert.equal(m.event.id,pending);life.state.day=2}
  for(const k of Object.keys(life.state.stock))life.state.stock[k]=Math.floor(Life.capacities[k]/2);
  if(day===2){orders.state.battle=true;assert.equal(r.resolveEvent(true),false);orders.state.battle=false}
  assert.equal(r.resolveEvent(true),true);const after=JSON.stringify(life.state.stock);assert.equal(r.resolveEvent(true),false);assert.equal(JSON.stringify(life.state.stock),after);
 }
 assert.equal(new Set(ids).size,30);
});

test('unanswered votes expire once, release the assembly and never select a default',()=>{
 for(const followUp of [false,true]){
  const {r,life,run}=fixture(),m=r.state.meeting;
  r.beginMeeting('departure');
  for(let t=0;t<400&&m.phase!=='open';t++)run(.1);
  assert.equal(m.phase,'open');assert.equal(m.remaining,15);
  run(5);assert.ok(m.remaining<11&&m.remaining>9);
  if(followUp){assert.equal(r.decide('care'),true);assert.equal(m.remaining,15)}
  const stock={...life.state.stock};
  run(15.1);assert.equal(m.phase,'done');assert.equal(m.remaining,0);
  assert.equal(m.decision,followUp?'care':null);assert.equal(m.event,null);
  assert.equal(r.decide('rest'),false);assert.equal(r.resolveEvent(true),false);
  assert.equal(r.state.policy,followUp?'care':'normal');
  assert.equal(life.state.stock.rum,stock.rum);
  assert.ok(![...r.jobs.values()].some(j=>j.kind==='meeting'));
  run(2);assert.equal(m.phase,'done');
  life.state.day++;life.state.seconds=7*3600;run(.2);assert.equal(m.phase,'gathering');
 }
});
