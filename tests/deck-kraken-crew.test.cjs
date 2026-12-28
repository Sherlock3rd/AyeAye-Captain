const {test}=require('node:test'),assert=require('node:assert/strict');
const Crew=require('../src/deck-kraken-crew.js');
const Routes=require('../src/deck-routes.js'),Roster=require('../src/deck-roster.js');
function drill(){
 const sim=Routes.create(Roster.fresh().crew);
 sim.addCaptain();sim.addHelmsman();sim.enlist(Roster.reserve());
 const tasks=sim.crew.map(()=>({kind:'patrol'}));
 const k={active:true,practice:true,phase:'warning',elapsed:0,time:0,clock:0,remaining:60,
  attackers:[],arms:[{id:0,side:-1,hp:2},{id:1,side:1,hp:2}],strikes:[],intercepts:[],selected:null,reloadTime:2.2};
 const crew=Crew.create({kraken:{state:k},sim,tasks});
 function advance(t,phase=k.phase){
  k.phase=phase;k.elapsed=k.time=k.clock=t;crew.update(.1);
  return crew.state.current?.kind;
 }
 return {sim,tasks,k,crew,advance};
}
test('Drill sends hands to stations, yields to rescue orders, leaves manual paths and helm intact',()=>{
 const {sim,tasks,k,crew,advance}=drill();
 for(const c of sim.crew)c.ordered=true;
 tasks[0].kind='pump';tasks[1].injured=true;
 advance(.1);
 const ids=crew.state.gunners.map(g=>g.id);
 assert.ok(ids.length>=4);assert.ok(!ids.some(i=>[0,1,6,7].includes(i)));
 const [a,b]=ids;
 sim.order(a,1,300,5);const manual=sim.crew[a].path;
 tasks[b].kind='patch';sim.order(b,0,230,-8,{autonomous:true});const emergency=sim.crew[b].path;
 advance(.2);
 assert.ok(!crew.state.gunners.some(g=>g.id===a||g.id===b));
 assert.equal(tasks[b].kind,'patch');
 k.active=false;crew.update(0);
 assert.equal(crew.state.gunners.length,0);
 assert.equal(sim.crew[a].path,manual);assert.equal(sim.crew[b].path,emergency);
 assert.ok(!tasks.some(t=>t.kind==='krakenGun'));
});
test('First voyage and paused frames never dispatch or interrupt anyone',()=>{
 const {k,crew,tasks,advance}=drill();
 k.scripted=true;advance(.5);
 k.scripted=false;crew.update(0);
 assert.equal(crew.state.calls.length,0);assert.ok(tasks.every(t=>t.kind==='patrol'));
});
test('Crew responds to changing sides, manual focus, real reload, hits, blocks, victory and defeat',()=>{
 const {k,crew,advance}=drill();
 assert.equal(advance(.1),'warning');assert.equal(advance(2.4),'stations');
 assert.equal(advance(4.1,'rise'),'rise');
 k.attackers=[1];k.arms[1].swing={kind:'pierce',at:10};
 assert.equal(advance(6.2,'fight'),'danger');assert.match(crew.state.current.text,/右舷2号/);
 k.selected=0;assert.equal(advance(6.3),'aim');assert.match(crew.state.current.text,/左舷1号/);
 k.lastFire={arm:0,gun:crew.state.gunners[0].gun,at:8};k.cooldown=2.2;
 assert.equal(advance(8.1),'fire');assert.equal(crew.state.gunners.filter(g=>g.loading).length,1);
 k.strikes.push({arm:1,side:1,kind:'deck',at:10});assert.equal(advance(10),'strike');
 k.strikes.push({arm:0,side:-1,kind:'pierce',at:13});assert.equal(advance(13),'breach');
 k.intercepts.push({arm:1,kind:'pierce',at:17});assert.equal(advance(17),'intercept');
 assert.equal(advance(19,'retreat'),'retreat');assert.equal(crew.state.gunners.length,0);
 assert.equal(advance(66,'lift'),'lift');assert.equal(advance(68,'tear'),'tear');
 assert.equal(advance(71,'lost'),undefined);
});
test('A crew bubble shifts around fire controls or hides on crowded screens',()=>{
 const box=Crew.place(200,170,120,30,400,300,[{left:130,right:270,top:90,bottom:180}]);
 assert.ok(box&&box.top>180);
 assert.equal(Crew.place(200,170,120,30,400,300,[{left:0,right:400,top:0,bottom:300}]),null);
});
test('Tutorial pursuer runs before capture, freezes on the hoist and stops calling at the break',()=>{
 const THREE=require('../vendor/three.min.js');
 global.DeckKraken=require('../src/deck-kraken.js');
 global.DeckPoses={bend(m,a,rise){m.angle=a;m.rise=rise}};
 try{
  const people=Array.from({length:8},()=>({root:new THREE.Group(),parts:Object.fromEntries(
   ['armL','armR','legL','legR'].map(key=>[key,new THREE.Group()]))}));
  const boat={people,floor:x=>x<-98?8:-18};
  Crew.pursuit(boat,1);
  const positions=people.map(p=>p.root.position.x);
  assert.deepEqual(new Set(people.map(p=>p.root.userData.krakenReaction)),new Set(['rush','brace']));
  assert.ok(people.every(p=>p.parts.armL.rotation.x<-1&&p.parts.armR.rotation.x<-1));
  Crew.pursuit(boat,1.25);
  assert.notDeepEqual(people.map(p=>p.root.position.x),positions);
  Crew.pursuit(boat,5.6);const frozen=people.map(p=>p.root.position.toArray());
  Crew.pursuit(boat,7.5);
  assert.ok(people.every(p=>p.root.userData.krakenReaction==='brace'&&p.rise<.75));
  assert.deepEqual(people.map(p=>p.root.position.toArray()),frozen);
  const calls=[['warning',.7],['warning',3],['rise',1],['lift',2]].map(args=>Crew.pursuitLine(...args));
  assert.ok(calls.every(([id,name])=>people[id].root.visible&&name.startsWith('黑帆')));
  assert.equal(new Set(calls.map(c=>c[0])).size,4);
  assert.match(calls.at(-1)[2],/救命/);assert.equal(Crew.pursuitLine('tear',0),null);
 }finally{delete global.DeckKraken;delete global.DeckPoses}
});
