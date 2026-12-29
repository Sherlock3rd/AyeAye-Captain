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
test('the captain steers and the crew follows, then searches independently on a single order',()=>{
 const {d,s}=fresh(),x=s.captain.x;
 d.update(.6,1,0);assert.ok(s.captain.x>x+63);assert.ok(s.crew.x>x-61);assert.equal(s.order,'follow');
 assert.ok(d.order(0));d.update(.05);
 assert.notEqual(s.captain.job,s.crew.job);assert.notEqual(s.crew.job,null);
 d.update(7);
 assert.ok(s.haul.some(n=>n.who===6));assert.ok(s.haul.some(n=>n.who===s.crew.id));
 assert.equal(s.haul.length,new Set(s.haul.map(h=>h.id)).size);
 assert.equal(d.order(0),false);
 const slot=s.crew.job;
 if(slot!==null){assert.ok(d.order(slot));assert.equal(s.crew.job,null);}
 d.moveTo(-800,1600);assert.equal(s.captain.job,null);d.update(6);
 assert.ok(s.captain.x>=40&&s.captain.y<=D.seabed(s.captain.x,site)-25);
});
test('an immediate return stops all oxygen consumption and settles exactly once, including repeat visits',()=>{
 const {d,s,logs}=fresh();d.order();d.update(6);
 assert.ok(s.haul.length>=2);const seconds=s.o2;
 assert.ok(d.recall());assert.equal(d.order(),false);assert.equal(d.recall(),false);d.update(70);
 assert.equal(s.o2,seconds);assert.equal(s.phase,'summary');assert.equal(logs.length,1);
 assert.deepEqual(logs[0],s.haul);assert.equal(s.crew.y,0);assert.equal(s.captain.y,0);
 const cleared=s.haul.map(v=>v.id);
 assert.ok(d.close());assert.ok(d.start(site,mate,cleared));assert.ok(s.nodes.every(n=>!cleared.includes(n.id)));
 assert.equal(D.create().start(site,mate,D.deposits(site).map(v=>v.id)),false);
});
test('the emergency ascent uses a shared oxygen limit and cannot be paused past zero',()=>{
 const {d,s,logs,events}=fresh();s.sharks=[];d.order();d.update(10);
 assert.ok(d.pause());const state=JSON.stringify(s);d.update(300,1,1);
 assert.equal(JSON.stringify(s),state);assert.ok(d.pause());
 d.update(40.3);assert.ok(s.low&&s.critical&&events.includes('warning'));
 d.update(4.7);assert.equal(s.o2,0);assert.ok(s.emergency);assert.equal(s.phase,'return');
 assert.equal(d.pause(),false);d.update(3);assert.equal(logs.length,0);d.update(10);assert.equal(logs.length,1);assert.ok(s.haul.length>=2);
 assert.equal(logs[0].length,Math.ceil(s.haul.length/2));assert.equal(s.report.lost,Math.floor(s.haul.length/2));
 assert.ok(s.elapsed<=D.air+.001);
});
test('a shark telegraphs before committing, deducts oxygen once, and a timed dash avoids the bite',()=>{
 for(const avoid of [false,true]){
  const {d,s,events}=fresh();
  Object.assign(s.captain,{x:700,y:470});Object.assign(s.crew,{x:590,y:340});
  s.sharks.length=1;Object.assign(s.sharks[0],{x:932,y:470,dir:-1,cooldown:0});
  s.elapsed=4;d.update(.1);
  assert.equal(s.sharks[0].mode,'warn');assert.ok(events.includes('shark'));
  assert.equal(s.hits,0);d.update(.85);assert.equal(s.hits,0);
  if(avoid){assert.ok(d.dash(0,-1));assert.equal(d.dash(0,-1),false);}
  d.update(1.4);
  assert.equal(s.hits,avoid?0:1);
  assert.ok(Math.abs(s.o2-(D.air-2.35-s.hits*7))<.0001);
  assert.ok(['strike','withdraw'].includes(s.sharks[0].mode));
 }
});
test('a normal dive is stable at slow and fast frame rates and invalid inputs never poison the scene',()=>{
 const {d,s}=fresh();const before=JSON.stringify(s);
 for(const x of [Infinity,NaN,-.2,0])d.update(x,1,0);
 assert.equal(d.moveTo(NaN,8),false);assert.equal(d.dash(NaN,1),false);
 assert.equal(JSON.stringify(s),before);
 const second=fresh();
 for(const game of [d,second.d])game.order();
 d.update(6);for(let i=0;i<360;i++)second.d.update(1/60);
 assert.ok(Math.abs(s.o2-second.s.o2)<.001);assert.deepEqual(s.haul,second.s.haul);
});

function explore(id,cleared=[]){
 const model=D.create(),place=P.sites.find(p=>p.id===id);
 assert.ok(model.start(place,mate,cleared));model.update(D.transition);
 assert.equal(model.order(6),false,'cannot take a sealed or indoor item from open water');
 assert.ok(model.order());model.update(6);
 return {model,s:model.state};
}
test('only fixtures in the occupied cabin can be searched and the companion cannot bypass a door',()=>{
 const {model:d,s}=explore('wreck-1');
 assert.equal(s.area,'cabin');assert.equal(s.room,'cargo');
 assert.equal(d.order(6),false);assert.equal(d.room('missing'),false);assert.equal(d.press(0),false);
 d.update(2);assert.equal(s.haul.length,0);
 assert.ok(d.room('captain'));assert.ok(d.order(6));d.update(4.5);
 assert.equal(d.order(6),false);assert.deepEqual(s.haul.map(n=>n.id),[6]);
 assert.ok(d.order(5));assert.ok(d.room('sickbay'));d.update(4);
 assert.equal(s.haul.length,1);assert.ok(d.leave());assert.equal(d.leave(),false);
 d.order();d.update(1);assert.equal(s.area,'cabin');
 d.room('captain');assert.equal(d.order(6),false);
 assert.ok(d.recall());assert.equal(s.area,'sea');d.update(15);assert.equal(s.report.kept.length,1);
});
test('a wrong seal sequence resets, walking away gives nothing, and every vault opens only once',()=>{
 const {model:d,s}=explore('ruin-0');
 assert.equal(s.area,'puzzle');assert.equal(d.press(3),false);assert.equal(d.dash(),false);
 assert.equal(d.order(),false);assert.equal(d.moveTo(54,123),false);
 const first=s.puzzle.clue[0];
 d.press(first);assert.equal(s.puzzle.step,1);
 d.press(first);assert.ok(s.puzzle.wrong);assert.equal(s.puzzle.step,0);assert.equal(s.haul.length,0);
 assert.ok(d.leave());assert.ok(d.order());d.update(1);
 const modes=new Set();
 for(let i=0;i<3;i++){
  // A shark can knock the captain off course between side vaults.
  for(let t=0;t<80&&s.area==='sea'&&d.playing();t++){
   if(s.captain.job==null&&!s.captain.hurt)assert.ok(d.order());
   d.update(.25);
  }
  assert.equal(s.area,'puzzle');
  const {gate,clue,mode,dials}=s.puzzle;modes.add(mode);
  const moves=mode==='dial'?clue.flatMap((v,j)=>Array((v+3-dials[j])%3).fill(j)):
   mode==='reverse'?clue.slice().reverse():clue;
  for(const n of moves)assert.ok(d.press(n));
  assert.equal(s.area,'sea');assert.equal(d.press(0),false);assert.equal(d.order(gate.id),false);
 }
 assert.equal(modes.size,3);assert.equal(s.sealCount,3);
 assert.equal(s.haul.length,12);assert.equal(new Set(s.haul.map(q=>q.id)).size,12);
 assert.equal(d.order(),false);
});
test('air runs out inside either activity and a paused or abandoned puzzle grants no treasure',()=>{
 for(const id of ['wreck-1','ruin-1']){
  const {model:d,s}=explore(id),seconds=s.o2;
  d.pause();assert.equal(d.press(0),false);assert.equal(d.room('captain'),false);
  assert.equal(d.leave(),false);d.update(64);assert.equal(s.o2,seconds);
  d.pause();d.update(seconds+.1);
  assert.equal(s.phase,'return');assert.equal(s.area,'sea');assert.ok(s.emergency);
  d.update(14);assert.equal(s.report.kept.length,0);
 }
});
