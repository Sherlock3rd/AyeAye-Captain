const test=require('node:test'),assert=require('node:assert/strict');
const Routes=require('../src/deck-routes.js'),Recital=require('../src/deck-recital.js');
const stations={piano:Routes.piano,violin:{deck:0,x:316,z:16},guitar:{deck:0,x:468,z:-16}};
function setup(prefs={},random=()=>0){
 const sim=Routes.create(Array.from({length:6},(_,id)=>({id,name:'水手'+id })),()=>[-27,27],{stations});
 sim.addCaptain();sim.addHelmsman();
 const tasks=sim.crew.map(()=>({kind:'patrol'})),routine={jobs:new Map(),cancel:i=>routine.jobs.delete(i)};
 const heard=[],options={available:true,unlocked:true,calm:true,volume:.4};
 let done=false,saved;
 const player={start:(k,how)=>{heard.push(k);player.automatic=how.automatic;done=false;},mix:f=>{player.fight=f;},stop(){},failed:()=>false,done:()=>done,title:()=>'',progress:()=>0};
 const m=Recital.create({sim,tasks,routine,stations,player,save:p=>saved={...p},prefs,random});
 function step(dt,e={}){sim.update(dt);m.tick(dt,{...options,...e});}
 return {m,s:m.state,tasks,sim,step,heard,player,finish(){done=true;},prefs:()=>saved};
}
test('musician walks around the helm steps to the deck bench, then plays to completion even on a fast clock',()=>{
 const {sim,m,s,step,heard,finish}=setup();
 assert.equal(sim.order(0,0,108,10),null);
 m.request('piano');step(0);
 const c=sim.crew[s.id];assert.ok(c.path.every(p=>p.x>140));assert.ok(c.path.some(p=>p.x>171&&p.z>29));assert.equal(s.phase,'walking');
 assert.equal(sim.order(c.id,0,320,0),null);
 assert.equal(heard.length,0);step(20);
 assert.equal(s.phase,'playing');assert.deepEqual(heard,['piano']);
 assert.equal(sim.crew[s.id].recital,'piano');
 assert.equal(c.x,stations.piano.x);assert.equal(c.z,stations.piano.z);assert.equal(Routes.pianoSeat(c),1);step(300);assert.equal(s.id,c.id);
 finish();step(.1,{calm:false});assert.equal(s.phase,'idle');assert.equal(c.recital,undefined);
 assert.ok(c.path.some(p=>p.x>171&&p.z>29));assert.equal(sim.order(c.id,0,108,10),null);
});
test('first calm voyage after restore starts without a music button and allows an immediate encore',()=>{
 const {m,s,step,heard,player,finish}=setup({},()=>.8);
 m.tick(0,{reset:true});
 for(const env of [{unlocked:false},{available:false},{calm:false},{boss:true},{paused:true}])step(40,env);
 step(2.9);assert.equal(s.id,null);assert.deepEqual(heard,[]);
 step(.2);assert.equal(s.kind,'guitar');assert.equal(s.phase,'walking');
 step(18);assert.deepEqual(heard,['guitar']);assert.equal(player.automatic,true);
 step(80);assert.equal(s.phase,'playing');const id=s.id;
 finish();step(.1);
 assert.equal(s.phase,'playing');assert.equal(s.completed,1);
 assert.equal(s.id,id);assert.deepEqual(heard,['guitar','guitar']);
 m.request('piano');step(.1);assert.equal(s.pending,'piano');
 finish();step(.1);assert.notEqual(s.id,id);step(18);
 assert.equal(s.kind,'piano');assert.equal(player.automatic,false);
});
test('the volunteer waits for a free hand instead of taking the helm or interrupting a player order',()=>{
 const {m,s,sim,tasks,step}=setup({violin:false,guitar:false});
 for(const c of sim.crew)if(c.id<6)tasks[c.id].injured=true;
 tasks[1].injured=false;sim.order(1,0,152,0);sim.update(35);
 assert.equal(sim.crew[1].moving,false);assert.equal(sim.crew[1].autonomousOrder,false);
 m.tick(3.1,{available:true,calm:true,unlocked:true});assert.equal(s.id,null);
 tasks[2].injured=false;step(1.6);assert.equal(s.id,2);
 m.cancel();step(100);assert.equal(s.id,null);
});
test('unassigned stationary hands from the harbor can play on the route rehearsal',()=>{
 const {m,s,sim,tasks}=setup();
 for(const c of sim.crew){
  Object.assign(c,{ordered:true,moving:false,path:[]});
  tasks[c.id].kind='manual';
 }
 m.tick(3.1,{available:true,calm:true,unlocked:true});
 assert.ok(Number.isInteger(s.id)&&s.id<6);
});
test('boss holds the performer and queued tune until the encounter ends',()=>{
 const {sim,m,s,step,heard,player,finish}=setup();
 m.request('guitar');step(0);step(15);const id=s.id;
 m.request('violin');step(2,{boss:true});assert.equal(player.fight,true);assert.equal(sim.crew[id].z,stations.guitar.z);
 finish();step(90,{boss:true});assert.equal(s.id,id);assert.equal(sim.crew[id].recital,'guitar');
 step(.1);assert.equal(s.completed,1);step(.1);step(18);assert.deepEqual(heard,['guitar','violin']);
 m.setAllowed('violin',false);assert.equal(s.phase,'idle');
});
test('automatic performances respect unlock, opt-out, pending staff and saved preferences',()=>{
 const {m,s,step,tasks,prefs}=setup({violin:false,piano:false});
 step(110,{unlocked:false});step(110,{calm:false});assert.equal(s.phase,'idle');
 for(const t of tasks)t.injured=true;
 step(60);assert.equal(s.id,null);tasks[2].injured=false;
 step(15,{boss:true,calm:false});assert.equal(s.id,null);
 step(11);step(15);assert.equal(s.id,2);assert.equal(s.kind,'guitar');
 m.cancel();step(400);assert.equal(s.phase,'idle');
 assert.deepEqual(prefs(),{piano:false,violin:false,guitar:false});
 m.request('violin');step(1);assert.equal(s.kind,'violin');m.tick(0,{reset:true});
 assert.equal(s.id,null);assert.equal(prefs().violin,true);
});

test('Pianist approaches from the stair landing and clears the bench on cancel, including a mid-sit reversal',()=>{
 for(const at of ['approach','settling','playing']){
  const {m,s,sim,step}=setup({violin:false,guitar:false});
  m.request('piano');step(0);
  const pianist=sim.crew[s.id];
  const doorAndSteps=p=>p.deck===0&&p.x<=171&&p.z>7&&p.z<24.3;
  const check=()=>{
   assert.ok(!doorAndSteps(pianist)&&!Routes.privateRoom(pianist.deck,pianist.x,pianist.z));
   if(Routes.byPiano(pianist)&&pianist.x>162&&pianist.x<167)assert.ok(Routes.pianoSlide(pianist)>.99);
  };
  let stop=false;
  for(let i=0;i<1000;i++){
   step(.02);check();
   const k=Routes.pianoSeat(pianist);
   if(at==='approach'?Routes.pianoSlide(pianist)>.99:at==='settling'?k>.3&&k<.7:s.phase==='playing'){stop=true;break;}
  }
  assert.ok(stop,at);
  m.cancel();
  for(let i=0;i<200&&Routes.byPiano(pianist);i++){step(.02);check();}
  assert.ok(!Routes.byPiano(pianist)&&pianist.x>171&&pianist.z>=0);
  assert.equal(Routes.pianoSeat(pianist),0);
  assert.equal(s.id,null);
 }
});

test('random handoff walks a second volunteer into place before the last bar, then starts on completion',()=>{
 const {s,sim,m,player,step,heard,finish,tasks}=setup({},()=>.45);
 m.request('guitar');step(.1);step(16);
 const first=s.id;
 player.remaining=()=>15;step(.1);
 assert.equal(sim.crew.filter(c=>c.recital).length,1);
 player.remaining=()=>11;step(.1);
 const next=sim.crew.find(c=>c.recital==='violin');
 assert.ok(next&&next.id!==first&&next.moving);
 assert.equal(tasks[next.id].working,false);
 step(11);
 assert.equal(next.x,stations.violin.x);assert.equal(next.z,stations.violin.z);
 assert.equal(s.id,first);assert.deepEqual(heard,['guitar']);
 finish();step(.01);
 assert.equal(s.phase,'playing');assert.equal(s.id,next.id);assert.equal(tasks[next.id].working,true);
 assert.equal(sim.crew[first].recital,undefined);assert.deepEqual(heard,['guitar','violin']);
 assert.ok(player.automatic);assert.equal(s.completed,1);
});
test('a staged hand is released on a boss, a cancellation or a different request',()=>{
 const {s,m,sim,player,step,finish,heard}=setup({},()=>.45);
 m.request('piano');step(.1);step(20);const id=s.id;
 player.remaining=()=>8;step(.1);
 const booked=()=>sim.crew.filter(c=>c.recital);
 assert.equal(booked().length,2);
 step(.1,{boss:true});assert.deepEqual(booked().map(c=>c.id),[id]);
 step(.1);assert.equal(booked().length,2);
 m.request('piano');assert.equal(booked().length,1);
 finish();step(.1);assert.deepEqual(heard,['piano','piano']);assert.equal(s.id,id);
 assert.equal(sim.crew[id].moving,false);assert.equal(player.automatic,false);
 step(.1);m.setAllowed('violin',false);assert.equal(booked().length,1);
 m.cancel();step(100);assert.equal(booked().length,0);
});
test('a sole available sailor continues rather than dropping the last voice',()=>{
 const {m,sim,s,tasks,step,finish,heard}=setup({},()=>0);
 m.request('guitar');step(.1);step(22);
 for(const c of sim.crew)if(c.id!==s.id)tasks[c.id].injured=true;
 const id=s.id;
 for(let i=0;i<3;i++){finish();step(.1);assert.equal(s.id,id);}
 assert.deepEqual(heard,Array(4).fill('guitar'));
 m.cancel();step(25);assert.equal(s.id,null);
});
