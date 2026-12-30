const test=require('node:test'),assert=require('node:assert/strict');
const Routes=require('../src/deck-routes.js'),Recital=require('../src/deck-recital.js');
const stations={piano:{deck:0,x:108,z:10},violin:{deck:0,x:151,z:-24},guitar:{deck:0,x:151,z:-27}};
function setup(prefs={},random=()=>0){
 const sim=Routes.create(Array.from({length:6},(_,id)=>({id,name:'水手'+id })),(deck,x)=>x===151?[0,27]:[-27,27],{stations});
 sim.addCaptain();sim.addHelmsman();
 const tasks=sim.crew.map(()=>({kind:'patrol'})),routine={jobs:new Map(),cancel:i=>routine.jobs.delete(i)};
 const heard=[],options={available:true,unlocked:true,calm:true,volume:.4};
 let done=false,saved;
 const player={start:(k,how)=>{heard.push(k);player.automatic=how.automatic;done=false;},mix:f=>{player.fight=f;},stop(){},failed:()=>false,done:()=>done,title:()=>'',progress:()=>0};
 const m=Recital.create({sim,tasks,routine,stations,player,save:p=>saved={...p},prefs,random});
 function step(dt,e={}){sim.update(dt);m.tick(dt,{...options,...e});}
 return {m,s:m.state,tasks,sim,step,heard,player,finish(){done=true;},prefs:()=>saved};
}
test('musician alone walks through cabin door, then plays to completion even on a fast clock',()=>{
 const {sim,m,s,step,heard,finish}=setup();
 assert.equal(sim.order(0,0,108,10),null);
 m.request('piano');step(0);
 const c=sim.crew[s.id];assert.ok(c.path.some(p=>p.x===134));assert.equal(s.phase,'walking');
 assert.equal(sim.order(c.id,0,320,0),null);
 assert.equal(heard.length,0);step(20);
 assert.equal(s.phase,'playing');assert.deepEqual(heard,['piano']);
 assert.equal(sim.crew[s.id].recital,'piano');
 assert.equal(c.x,108);assert.equal(c.z,10);step(300);assert.equal(s.id,c.id);
 finish();step(.1);assert.equal(s.phase,'idle');assert.equal(c.recital,undefined);
 assert.ok(c.path.some(p=>p.x===145));assert.equal(sim.order(c.id,0,108,10),null);
});
test('first calm voyage after restore starts without a music button; a full song earns a quiet interval',()=>{
 const {m,s,step,heard,player,finish}=setup({},()=>.8);
 m.tick(0,{reset:true});
 for(const env of [{unlocked:false},{available:false},{calm:false},{boss:true},{paused:true}])step(40,env);
 step(2.9);assert.equal(s.id,null);assert.deepEqual(heard,[]);
 step(.2);assert.equal(s.kind,'guitar');assert.equal(s.phase,'walking');
 step(18);assert.deepEqual(heard,['guitar']);assert.equal(player.automatic,true);
 step(80);assert.equal(s.phase,'playing');finish();step(.1);
 assert.equal(s.phase,'idle');assert.equal(s.completed,1);
 step(23);step(50,{calm:false});assert.equal(s.id,null);
 step(25);assert.equal(s.kind,'violin');
 m.setAllowed('violin',false);m.request('piano');step(.1);step(18);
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
 m.request('violin');step(2,{boss:true});assert.equal(player.fight,true);assert.equal(sim.crew[id].z,-27);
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
