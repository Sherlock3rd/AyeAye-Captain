const test=require('node:test'),assert=require('node:assert/strict');
const Routes=require('../src/deck-routes.js'),Recital=require('../src/deck-recital.js');
const stations={piano:{deck:0,x:108,z:10},violin:{deck:0,x:151,z:-24},guitar:{deck:0,x:151,z:-27}};
function setup(prefs={}){
 const sim=Routes.create(Array.from({length:6},(_,id)=>({id,name:'水手'+id })),(deck,x)=>x===151?[0,27]:[-27,27],{stations});
 sim.addCaptain();sim.addHelmsman();
 const tasks=sim.crew.map(()=>({kind:'patrol'})),routine={jobs:new Map(),cancel:i=>routine.jobs.delete(i)};
 const heard=[],options={available:true,unlocked:true,calm:true,volume:.4};
 let done=false,saved;
 const player={start:k=>{heard.push(k);done=false;},mix:f=>{player.fight=f;},stop(){},failed:()=>false,done:()=>done,title:()=>'',progress:()=>0};
 const m=Recital.create({sim,tasks,routine,stations,player,save:p=>saved={...p},prefs,random:()=>0});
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
 assert.equal(c.x,108);assert.equal(c.z,10);step(300);assert.equal(s.id,c.id);
 finish();step(.1);assert.equal(s.phase,'idle');assert.equal(c.recital,undefined);
 assert.ok(c.path.some(p=>p.x===145));assert.equal(sim.order(c.id,0,108,10),null);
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
