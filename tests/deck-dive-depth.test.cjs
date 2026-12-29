const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../src/deck-dive'),G=require('../src/deck-dive-gear'),A=require('../src/deck-passage'),J=require('../src/deck-expeditions');
const site=A.siteById('harvest-1'),mate={id:3,name:'副手'};
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y);
function packed(captain=[],crew=[]){
 const kit=G.initial();
 for(const q of G.catalogue)kit.owned[q.id]=2;
 for(const [role,items]of Object.entries({captain,crew}))items.forEach((q,i)=>assert.ok(G.set(kit,role,i,q)));
 kit.mate=mate.id;return kit;
}
function dive(kit=G.initial(),cleared=[],place=site){
 const events=[],model=D.create({event:key=>events.push(key)}),s=model.state;
 assert.ok(model.start(place,mate,cleared,null,'nemesis',kit));
 model.update(D.transition);s.sharks=[];s.skeletons=[];
 return {d:model,s,a:s.captain,b:s.crew,events};
}
test('locker allows one captain and one current buddy, with three unique slots each',()=>{
 const k=G.initial();
 assert.ok(G.valid(k));assert.ok(G.valid(undefined));assert.ok(!G.valid(null));
 assert.ok(G.set(k,'captain',0,'knife'));
 for(const args of [['captain',1,'knife'],['crew',0,'knife'],['captain',3,'fins'],['other',0,'fins'],['captain',2,'pick'],['crew',-1,'pick']])
  assert.equal(G.set(k,...args),false);
 assert.ok(G.set(k,'captain',0,null));assert.ok(G.set(k,'crew',0,'knife'));
 const both=packed(['tank','valve','fins'],['tank','valve','fins']);
 assert.equal(G.count(both,'tank'),2);assert.equal(G.bonuses(both).reserve,32);
 for(const mutate of [q=>q.captain.push(null),q=>q.crew[0]='nether',q=>q.mate=6,q=>q.mate=99,q=>q.owned.tank=1,
   q=>q.owned.valve=99,q=>q.captain[2]='tank',q=>q.third=[],q=>delete q.owned.pick]){
  const bad=G.copy(both);mutate(bad);assert.ok(!G.valid(bad));
 }
});
test('transactions require market access and never spend or duplicate assigned equipment',()=>{
 const state={gold:400};let access=false;
 const locker=G.create({state,access:()=>access,log:()=>true,bad:()=>false});
 const take=(id,action='buy')=>locker.trade(id,action);
 assert.equal(take('tank'),false);assert.equal(state.gold,400);
 access=true;assert.ok(take('tank'));assert.equal(state.gold,220);
 const draft=G.copy(locker.locker());assert.ok(G.set(draft,'captain',0,'tank'));assert.ok(locker.save(draft));
 draft.captain[0]=null;assert.equal(take('tank','sell'),false);
 assert.ok(take('tank'));assert.equal(state.gold,40);
 assert.equal(take('pick'),false);assert.equal(take('tank'),false);
 assert.ok(take('tank','sell'));assert.equal(state.gold,148);
 assert.equal(take('tank','sell'),false);assert.equal(take('pick','sell'),false);
 assert.equal(take('foo'),false);assert.equal(take('pick','gift'),false);assert.equal(state.gold,148);
 const stale=G.copy(locker.locker());stale.owned.net=1;assert.equal(locker.save(stale),false);
 assert.equal(locker.locker().owned.net,0);
});
test('one stroke brings the captain into reach, and no input is needed to finish',()=>{
 const {d,s}=dive();d.update(.8,0,1);
 assert.ok(s.captain.working&&s.nodes[0].work>0);
 assert.equal(d.order,undefined);d.update(1.5);
 assert.ok(s.haul.some(q=>q.id===0&&q.who===6));
 d.update(4.5);assert.equal(s.haul.length,1,'idle play cannot search distant items');
});
test('a companion searches independently only when close and no item is duplicated',()=>{
 const {s,a,b,d}=dive();
 Object.assign(a,{x:s.nodes[0].x,y:s.nodes[0].y});
 Object.assign(b,{x:s.nodes[1].x,y:s.nodes[1].y});
 d.update(3);
 assert.equal(new Set(s.haul.map(q=>q.id)).size,s.haul.length);
 assert.ok(s.haul.some(q=>q.who===b.id));assert.ok(s.haul.some(q=>q.who===a.id));
});
test('wreck, ruin and gathering grounds use one continuous water column and local interactions',()=>{
 for(const kind of ['wreck','ruin','harvest']){
  const {a,d,s}=dive(undefined,[],A.siteById(kind+'-1'));
  assert.equal(s.limit,4600);
  assert.equal(d.moveTo,undefined);assert.equal(d.room,undefined);
  const target=kind==='ruin'?s.gates[0]:s.nodes[0];
  Object.assign(a,{x:target.x,y:target.y});d.update(3);
  assert.equal(s.area,'sea');
  if(kind==='ruin'){assert.ok(s.puzzle);assert.ok(!s.haul.some(q=>q.id<12));}
  else assert.ok(s.haul.some(q=>q.id===0));
  assert.ok(D.seabed(a.x,s.site)>3800);
 }
});
test('every reef keeps old IDs and places optional catches below the original bottom',()=>{
 for(const p of A.sites.filter(q=>q.kind==='harvest')){
  const nodes=D.deposits(p),job=J.get(p.id);
  assert.equal(nodes.length,34);assert.equal(nodes.filter(q=>q.id>=12).length,22);
  for(const q of nodes){
   assert.ok(q.y<D.seabed(q.x,p)-24);
   if(q.id>11)assert.ok(q.y>D.height);
  }
  assert.ok(job.targets.filter(id=>id<12&&!nodes[id].tool).length>=job.need);
  assert.deepEqual(job.targets,nodes.filter(n=>n.key===job.icon).map(n=>n.id));
  assert.ok(nodes.some(q=>D.band(q.y)===2&&!q.tool));
  const {s}=dive(undefined,Array.from({length:12},(_,i)=>i),p);assert.equal(s.nodes.length,22);
 }
});
test('reef guidance follows equipped tools and accepts a net carried only by the buddy',()=>{
 const job=J.get(site.id);
 for(const kit of [G.initial(),packed([],['net'])]){
  const d=D.create(),s=d.state;
  assert.ok(d.start(site,mate,[],job,'nemesis',kit));d.update(D.transition+.1);
  const school=s.nodes.find(n=>n.id===14),net=kit.crew.includes('net');
  assert.equal(school.marked,net);assert.ok(s.nodes.find(n=>n.id===3).marked);
  if(!net)continue;
  Object.assign(s.captain,{x:1000,y:1545});Object.assign(s.crew,{x:930,y:1520});
  s.sharks=[];s.skeletons=[];Object.assign(s.captain,{x:school.x,y:school.y});
  d.update(4);
 assert.equal(s.haul.find(n=>n.id===14)?.who,mate.id);
  assert.equal(s.survey.progress,1);assert.ok(!s.nodes.some(n=>n.marked));
 }
});
test('both depths and both personal regulators feed a single oxygen meter',()=>{
 const {a,b,s,d}=dive(packed(['tank','valve'],['tank']));
 near(s.airMax,87);near(s.o2,87);near(s.rate,.88);
 assert.equal(D.band(25*31),0);assert.equal(D.band(25*31+.01),1);
 assert.equal(D.band(48*31),1);assert.equal(D.band(48*31+.01),2);
 Object.assign(a,{x:1340,y:1550});Object.assign(b,{x:1220,y:1290});
 d.update(.04);near(s.rate,(2.1*.76+1.45)*.5);near(s.o2,87-s.rate*.04);
 a.y=b.y=1830;d.update(.3);near(s.rate,2.1*.88);near(s.seconds,s.o2/s.rate);
 assert.ok(s.deepest>58);
 const left=s.o2,need=s.reserve;d.recall();d.update(14);near(s.o2,left-need);
});
test('fins affect only the wearer, and equipped effects are snapshotted at entry',()=>{
 const plain=dive(),kit=packed(['fins','valve','tank']),fast=dive(kit);
 kit.captain.fill(null);
 for(const {a,d,s} of [plain,fast]){const x=a.x;d.update(.8,1,0);s.moved=a.x-x;}
 near(fast.s.moved/plain.s.moved,1.3);near(fast.s.rate,.88);near(fast.s.airMax,71);
 near(fast.b.gear.speed,1);near(fast.a.gear.speed,1.3);
});
test('exclusive deep finds require the right wearer and can be delegated to a buddy',()=>{
 for(const [id,tool]of [[12,'knife'],[13,'pick'],[14,'net']]){
  for(const who of ['none','captain','crew']){
   const {s,d,a,b}=dive(packed(who==='captain'?[tool]:[],who==='crew'?[tool]:[]));
   const q=s.nodes.find(q=>q.id===id);
   for(const diver of [a,b])Object.assign(diver,{x:q.x,y:q.y});
   d.update(4);
   const hauled=s.haul.filter(row=>row.id===id);
   if(who==='none'){assert.equal(hauled.length,0);assert.ok(!q.taken);}
   else{assert.equal(hauled.length,1);assert.equal(hauled[0].who,who==='crew'?mate.id:6);}
  }
 }
});
test('a spring clears the warning once, pausing costs nothing and zero air forces a rescue',()=>{
 const {d,s,a,b,events}=dive();s.o2=11;d.update(.1);assert.ok(s.low&&!s.critical);
 const q=s.springs[0];a.x=b.x=q.x;a.y=b.y=q.y;
 d.update(.1);assert.ok(!s.low&&!s.critical&&q.spent);assert.ok(s.o2>24&&s.o2<25);
 const old=s.o2;d.update(1);near(old-s.o2,1.45);
 s.o2=7;d.update(.05);assert.ok(s.low&&s.critical);
 assert.equal(events.filter(e=>e==='warning').length,2);assert.ok(d.pause());
 const left=s.o2;d.update(25);near(s.o2,left);d.pause();d.update(5);
 assert.equal(s.phase,'return');assert.ok(s.emergency);
});
test('deep currents move an idle diver without running on the sailing clock',()=>{
 for(const q of D.streams){
  const {d,a}=dive();Object.assign(a,{x:q.x,y:q.y});d.update(.5);
  near(a.y-q.y,q.vy*.5);
 }
});
test('a long dive with tanks really lasts longer than the original reserve',()=>{
 const {d,s}=dive(packed(['tank','valve'],['tank','valve']));
 d.update(90);assert.equal(s.phase,'swim');near(s.o2,87-90*.76);near(s.elapsed,90);
 d.update(26);assert.ok(s.emergency);assert.equal(s.phase,'return');
});

test('a close captain can start collecting if the buddy is still swimming to the find',()=>{
 const {d,s,a,b}=dive(),q=s.nodes[0];b.job=q.id;s.order='collect';
 a.x=q.x;a.y=q.y;b.x=155;b.y=400;
 d.update(.1);assert.equal(a.job,q.id);assert.notEqual(b.job,q.id);
 d.update(1.7);assert.equal(s.haul.filter(t=>t.id===q.id).length,1);
 assert.equal(s.haul.find(t=>t.id===q.id).who,6);
});
test('new depth announcements never replace a low-air warning',()=>{
 const {d,s,a,b}=dive();
 a.y=b.y=920;d.update(.04);assert.match(s.message,/暮光带.*1.45/);
 a.y=b.y=1620;d.update(.04);assert.match(s.message,/夜光海沟.*2.1/);
 const critical=dive();critical.s.o2=6;critical.a.y=critical.b.y=1640;critical.d.update(.04);
 assert.match(critical.s.message,/立刻返航/);assert.equal(critical.s.critical,true);
});

test('return budget matches actual pressure and exhaustion for both divers at each band',()=>{
 for(const y of [340,775,1490,2543,3511,4270]){
  for(const delta of [-.5,-.001,0,.001,.5]){
   const {s,d,a,b}=dive(packed(['valve'],['tank']));
   Object.assign(a,{x:1111,y});Object.assign(b,{x:976,y:y-60});
   d.update(.01);
   const cost=s.reserve;s.o2=cost+delta;assert.ok(d.recall());
   d.update(21);assert.equal(s.phase,'summary');assert.equal(s.emergency,delta<0);near(s.o2,Math.max(0,delta));
  }
 }
});
test('a continuous descent reaches all five layers from every type of dive site',()=>{
 for(const kind of ['wreck','ruin','harvest']){
  const {s,d}=dive(packed(['tank','valve','fins'],['tank','valve','fins']),[],A.siteById(kind+'-1'));
  const layers=new Set(),world=s.interactables;
  for(let k=0;k<355&&s.captain.y<3985;k++){
   const y=s.captain.y;
   d.update(.1,0,1);
   assert.equal(s.phase,'swim');assert.equal(s.area,'sea');assert.equal(s.interactables,world);
   assert.ok(Math.abs(s.captain.y-y)<36);layers.add(s.band);
  }
  assert.deepEqual([...layers],[0,1,2,3,4]);
  assert.ok(s.deepest>128,kind+' '+s.deepest);
  assert.ok(s.o2>s.reserve);d.recall();d.update(18);assert.equal(s.emergency,false);
 }
});
