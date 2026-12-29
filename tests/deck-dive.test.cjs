const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../src/deck-dive'),P=require('../src/deck-passage'),G=require('../src/deck-goods');
const site=P.sites.find(s=>s.kind==='harvest'),mate={id:5,name:'水手'};
function fresh(){
 const logs=[],events=[];
 const d=D.create({settle(kept,s){logs.push(kept);return {n:kept.length};},event:k=>events.push(k)});
 assert.ok(d.start(site,mate));d.update(D.transition);
 return {d,s:d.state,logs,events};
}
test('entry, ascent and climbing are distinct and the crew boards before the captain',()=>{
 const d=D.create(),s=d.state;
 assert.equal(D.immersion(s),0);d.start(site,mate);
 const path=[D.immersion(s)];
 for(let i=0;i<60;i++){d.update(D.transition/60);path.push(D.immersion(s));}
 assert.equal(path.at(-1),1);assert.ok(D.entryTime(0)>0&&D.entryTime(0)<D.entryTime(1)&&D.entryTime(1)<1);
 assert.ok(path.every((t,i)=>Number.isFinite(t)&&(!i||t>path[i-1])));
 d.recall();
 assert.ok(s.ascent>D.transition);
 let prev=1;
 for(let i=0;i<60;i++){
  d.update(s.ascent/60);assert.ok(D.immersion(s)<=prev);prev=D.immersion(s);
  assert.ok(D.surfacing(s,1)>=D.surfacing(s,0));
  if(i===56)assert.ok(D.surfacing(s,0)>0&&D.surfacing(s,1)<1);
 }
 assert.deepEqual([D.surfacing(s,1),D.surfacing(s,0)],[1,1]);
 assert.equal(s.phase,'climb');assert.equal(s.report,null);assert.ok(Math.abs(prev-.5)<1e-5);
 d.update(1.1);assert.ok(D.ladder(s,1).rise>0);assert.equal(D.ladder(s,0).rise,0);
 d.update(3.2);assert.equal(D.ladder(s,1).over,1);assert.equal(D.ladder(s,0).over,0);
 assert.equal(s.report,null);d.update(D.climbTime-4.3+.025);
 assert.equal(s.phase,'summary');assert.equal(D.immersion(s),0);
});
test('the short cutter ladder leaves room for the pilot before both characters return to the open deck',()=>{
 const d=D.create(),s=d.state;
 assert.ok(d.start(site,{id:7,name:'吉布斯'},[],null,'cutter2'));
 d.update(D.transition);d.recall();d.update(s.ascent+1.93);
 assert.equal(D.ladder(s,0).rise,0);assert.ok(D.ladder(s,1).rise>.72);
 d.update(2.15);assert.equal(D.ladder(s,1).over,1);assert.equal(D.ladder(s,0).over,0);
 d.update(2.14);assert.equal(D.ladder(s,0).step,1);assert.equal(s.phase,'climb');
 d.update(.3);assert.equal(s.phase,'summary');
});
test('anchorage dives have deterministic salvage, one available companion and cargo-backed rewards',()=>{
 assert.equal(D.air,55);assert.ok(D.air+2*D.transition<60);
 const d=D.create();
 assert.equal(d.start(P.sites.find(s=>s.kind==='fish'),mate),false);
 for(const bad of [null,{id:6},{...mate,dead:true},{...mate,injured:true},{...mate,ashore:true},{...mate,portAway:true}])assert.equal(d.start(site,bad),false);
 for(const p of P.sites.filter(P.divable)){
  const items=D.deposits(p);
  assert.deepEqual(items,D.deposits(p));assert.equal(new Set(items.map(n=>n.id)).size,items.length);
  for(const q of items){assert.ok(q.key==='gold'||G.get(q.key));assert.ok(q.x>30&&q.x<D.width-30&&q.y<=D.seabed(q.x,p)-25,q.key);}
 }
 assert.ok(d.start(site,mate));assert.equal(d.start(site,mate),false);
 assert.equal(d.state.captain.id,6);assert.equal(d.state.crew.id,5);
});
const swim=require('./dive-actions.cjs');
test('only local searches start and the companion cannot claim an item twice',()=>{
 const {d,s}=fresh(),x=s.captain.x;
 assert.equal(d.order,undefined);assert.equal(d.moveTo,undefined);assert.equal(d.room,undefined);
 d.update(.6,1,0);assert.ok(s.captain.x>x+63);assert.ok(s.crew.x>x-61);assert.equal(s.order,'follow');
 assert.equal(s.haul.length,0);assert.equal(s.crew.job,null);
 swim({model:d,aim:{id:0},seconds:6});
 assert.ok(s.haul.some(n=>n.id===0&&n.who===6));assert.equal(s.haul.length,1);
 d.update(1.4);assert.equal(s.haul.length,1);
 d.update(8,-1,0);assert.ok(s.captain.x>=40&&s.captain.y<=D.seabed(s.captain.x)-25);
});
test('a timely ascent uses the displayed air reserve, settles once and preserves prior loot',()=>{
 const {d,s,logs}=fresh();d.update(2.2,0,1);
 assert.ok(s.haul.length>0);const seconds=s.o2,needed=s.reserve;
 assert.ok(d.recall());assert.equal(d.attack(),false);assert.equal(d.recall(),false);d.update(70);
 assert.ok(Math.abs(s.o2-(seconds-needed))<1e-6);assert.equal(s.phase,'summary');assert.equal(logs.length,1);
 assert.deepEqual(logs[0],s.haul);assert.equal(s.crew.y,0);assert.equal(s.captain.y,0);
 const cleared=s.haul.map(v=>v.id);
 assert.ok(d.close());assert.ok(d.start(site,mate,cleared));assert.ok(s.nodes.every(n=>!cleared.includes(n.id)));
 assert.equal(D.create().start(site,mate,D.deposits(site).map(v=>v.id)),false);
});
test('a blackout floats the captain up, loses the whole bag and cannot be paused past zero',()=>{
 const {d,s,logs,events}=fresh();s.sharks=[];s.skeletons=[];d.update(2.2,0,1);d.update(7.8);
 const count=s.haul.length;assert.ok(count>=1);
 assert.ok(d.pause());const state=JSON.stringify(s);d.update(300,1,1);
 assert.equal(JSON.stringify(s),state);assert.equal(d.recall(),false);assert.ok(d.pause());
 d.update(40.3);assert.ok(s.low&&s.critical&&events.includes('warning'));
 d.update(4.7);assert.equal(s.o2,0);assert.ok(s.emergency);assert.equal(s.phase,'return');
 const {x,y}=s.captain;d.update(.9);assert.equal(s.captain.x,x);assert.ok(s.captain.y<y&&s.captain.adrift);
 assert.equal(d.pause(),false);d.update(2);assert.equal(logs.length,0);d.update(15);assert.equal(logs.length,1);
 assert.deepEqual(s.haul,[]);assert.deepEqual(logs[0],[]);assert.equal(s.report.lost,count);
 assert.ok(s.elapsed<=D.air+.001);
});
test('oxygen lost in a hit or while too far from the ship produces the same failed settlement',()=>{
 for(const kind of ['skeleton','shark','late']){
  const {d,s,logs}=fresh();d.update(2.2,0,1);const count=s.haul.length;assert.ok(count>0);
  s.sharks.length=kind==='shark'?1:0;
  if(kind==='late'){
   Object.assign(s.captain,{x:1060,y:4000});Object.assign(s.crew,{x:1020,y:3970});
   s.o2=2;assert.ok(d.recall());assert.equal(s.emergency,false);d.update(1.1);assert.match(s.reason,/途中/);
  }else{
   const a=s.captain;
   s.o2=4;
   if(kind==='shark'){
    Object.assign(s.sharks[0],{x:a.x+72,y:a.y,mode:'strike',vx:-425,vy:0,clock:0});
   }else{
    const e=s.skeletons[0];Object.assign(e,{x:a.x+56,y:a.y,mode:'strike',clock:0,angle:Math.PI});
   }
   d.update(.08);assert.match(s.reason,/袭击/);assert.equal(s.hits,1);
  }
  assert.ok(s.emergency&&s.captain.adrift,kind);assert.equal(s.o2,0);d.update(32);
  assert.equal(s.phase,'summary');assert.deepEqual(logs,[[]]);assert.equal(s.report.lost,count);
 }
});
test('a shark telegraphs before committing, deducts oxygen once, and a timed dash avoids the bite',()=>{
 for(const [avoid,protect] of [[false,false],[true,false],[false,true]]){
  const {d,s,events}=fresh();
  if(!protect)s.crew.attackCooldown=3; // A recovering guard cannot parry this attack.
  Object.assign(s.captain,{x:700,y:470});Object.assign(s.crew,{x:590,y:340});
  s.sharks.length=1;Object.assign(s.sharks[0],{x:932,y:470,dir:-1,cooldown:0});
  s.elapsed=4;d.update(.1);
  assert.equal(s.sharks[0].mode,'warn');assert.ok(events.includes('shark'));
  assert.equal(s.hits,0);d.update(.85);assert.equal(s.hits,0);
  if(avoid){assert.ok(d.dash(0,-1));assert.equal(d.dash(0,-1),false);}
  d.update(1.4);
  assert.equal(s.hits,avoid||protect?0:1);
  assert.equal(s.buddy.swings,protect?1:0);
  assert.ok(Math.abs(s.o2-(D.air-2.35-s.hits*7))<.0001);
  assert.ok(['strike','withdraw'].includes(s.sharks[0].mode));
 }
});
test('a normal dive is stable at slow and fast frame rates and invalid inputs never poison the scene',()=>{
 const {d,s}=fresh();const before=JSON.stringify(s);
 for(const x of [Infinity,NaN,-.2,0])d.update(x,1,0);
assert.equal(d.dash(NaN,1),false);
 assert.equal(JSON.stringify(s),before);
 const second=fresh();
 d.update(6,0,1);for(let i=0;i<360;i++)second.d.update(1/60,0,1);
 assert.ok(Math.abs(s.o2-second.s.o2)<.001);assert.deepEqual(s.haul,second.s.haul);
});

function explore(id,cleared=[]){
 const model=D.create(),place=P.sites.find(p=>p.id===id);
 assert.ok(model.start(place,mate,cleared));model.update(D.transition);
 return {model,s:model.state};
}
test('all four broken decks are in a single coordinate system, and old searches stay open',()=>{
 const {model:d,s}=explore('wreck-1',[1,5]);
 assert.equal(s.gates.length,0);assert.equal(s.area,'sea');assert.equal(s.room,null);
 assert.equal(d.press(0),false);assert.ok(!D.targets(s).some(q=>q.id===1||q.id===5));
 const sea=s.interactables;
 for(const [room,id] of [['cargo',0],['captain',6],['sickbay',7],['gun',4]]){
  const q=sea.find(f=>f.id===id);assert.equal(q.room,room);
  Object.assign(s.captain,{x:q.x,y:q.y});d.update(.1);
  assert.equal(s.room,room);assert.ok(q.work>0);assert.equal(s.captain.job,id);
  d.update(2.3);assert.equal(s.area,'sea');assert.equal(s.interactables,sea);
  assert.ok(q.taken&&s.haul.some(item=>item.id===id));assert.equal(s.puzzle,null);
 }
 assert.equal(new Set(s.haul.map(q=>q.id)).size,s.haul.length);
 assert.ok(d.recall());d.update(16);assert.ok(s.report.kept.length>=4);
});
test('a seal is an inline puzzle. A wrong answer resets and swimming away keeps the vault locked',()=>{
 const {model:d,s}=explore('ruin-0');
 assert.ok(!D.targets(s).some(q=>q.sealed));
 s.sharks=[];s.skeletons=[];
 swim({model:d,seconds:12,aim:{id:-1},solve:false});assert.ok(s.puzzle);
 assert.equal(s.area,'sea');assert.equal(d.press(3),false);
 const first=s.puzzle.clue[0];
 d.press(first);assert.equal(s.puzzle.step,1);
 d.press(first);assert.ok(s.puzzle.wrong);assert.equal(s.puzzle.step,0);
 assert.ok(!s.haul.some(n=>n.id<12));
 d.update(1.7,0,-1);assert.ok(!s.puzzle);assert.equal(d.press(0),false);
 assert.equal(s.sealCount,0);
 const modes=new Set();
 for(const gate of s.gates){
  Object.assign(s.captain,{x:gate.x,y:gate.y,vx:0,vy:0});d.update(.4);
  assert.ok(s.puzzle);assert.equal(s.puzzle.gate.id,gate.id);
  const {clue,mode,dials}=s.puzzle;modes.add(mode);
  const moves=mode==='dial'?clue.flatMap((v,j)=>Array((v+3-dials[j])%3).fill(j)):
   mode==='reverse'?clue.slice().reverse():clue;
  const {x,y}=s.captain;
  for(const n of moves)assert.ok(d.press(n));
  assert.deepEqual([s.captain.x,s.captain.y],[x,y]);
  assert.equal(s.area,'sea');assert.equal(d.press(0),false);d.update(.55);assert.equal(s.puzzle,null);
 }
 assert.equal(modes.size,3);assert.equal(s.sealCount,3);
 assert.equal(s.haul.filter(q=>q.id<12).length,12);assert.equal(new Set(s.haul.map(q=>q.id)).size,s.haul.length);
});
test('a paused or abandoned seal cannot be triggered again until the diver leaves its radius',()=>{
 const {model:d,s}=explore('ruin-1');
 Object.assign(s.captain,{x:1000,y:940});d.update(.35);assert.ok(s.puzzle);
 d.pause();const seconds=s.o2;assert.equal(d.press(0),false);assert.equal(d.leave(),false);d.update(64);assert.equal(s.o2,seconds);
 d.pause();assert.ok(d.leave());d.update(.8);assert.equal(s.puzzle,null);
 d.update(1.3,1,0);d.update(1.6,-1,0);assert.ok(s.puzzle);
 s.o2=.1;d.update(.25);assert.equal(s.phase,'return');assert.ok(s.emergency);assert.equal(s.puzzle,null);
 d.update(16);assert.equal(s.report.kept.length,0);
});
