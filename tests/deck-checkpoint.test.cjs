const {units}=require('../src/deck-goods.js');
const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../src/deck-checkpoint.js');
function fixture(){return {ports:{docked:'a',phase:'moored',gold:100},ships:{current:'nemesis'},crew:Array.from({length:16},(_,id)=>({id})),motion:{north:0,east:0,anchored:true},flood:{sinking:false,water:[0,0,0,0,0]},modules:Array.from({length:30},(_,id)=>({id})),life:{stock:{food:10}},journal:{},passage:{stage:0,path:['a']},voyage:{ships:[]},fte:{stage:'depart'},rescue:{tasks:[]},systems:{},wind:{},steering:{},routine:{},damage:{fires:[]},fleetHistory:[]};}
test('legacy rest net paths and descents are retired without cancelling an unrelated command or another rail',()=>{
 const data=fixture();let raw,loaded;
 const storage={setItem:(k,v)=>raw=v,getItem:()=>raw};
 for(let i=0;i<4;i++){
  Object.assign(data.crew[i],{deck:0,ordered:true,moving:true,autonomousOrder:true,path:[{x:350,z:24}]});
  data.rescue.tasks.push({kind:i===2?'manual':'rest',targetId:4,deck:0,x:i===3?235:350,z:i===0?-24:24});
 }
 data.crew[1].aerialReturn=true;
 data.rescue.tasks[1].kind='descend';
 data.routine.descents=[{id:1,x:358,z:31,landing:{x:350,z:24}},{id:3,x:235,z:43,landing:{x:235,z:24}}];
 // Seed a pre-change record directly so that the save path cannot sanitize it first.
 raw=JSON.stringify({version:1,port:'a',savedAt:new Date().toISOString(),data});
 const snapshot=raw;
 assert.ok(C.create({storage,apply:d=>loaded=d}).restore());
 assert.equal(raw,snapshot);
 for(const id of [0,1]){
  assert.equal(loaded.rescue.tasks[id].kind,'patrol');assert.equal(loaded.crew[id].ordered,false);
  assert.deepEqual(loaded.crew[id].path,[]);assert.ok(!loaded.crew[id].aerialReturn);
 }
 assert.deepEqual(loaded.routine.descents.map(d=>d.id),[3]);
 for(const id of [2,3])assert.deepEqual(loaded.rescue.tasks[id],data.rescue.tasks[id]);
});
test('a recovered pearl and its lead persist together without checkpointing an entire dive',()=>{
 const Life=require('../src/deck-life.js'),A=require('../src/deck-passage.js'),data=fixture();
 const pearl={id:0,key:'pearl',n:1},site=A.firstDive;
 data.life=Life.create().state;data.passage=A.initial();
 data.ports.missions=[{id:'fish',status:'active',firstSalvage:true}];
 let raw,restored;
 const opts={storage:{setItem:(k,v)=>{raw=v},getItem:()=>raw},capture:()=>data,apply:d=>restored=d};
 const c=C.create(opts);assert.ok(c.save('a'));const before=raw;
 assert.equal(c.rememberSalvage(site,[]),false);
 assert.equal(c.rememberSalvage(A.siteById('harvest-0'),[pearl]),false);
 assert.equal(c.rememberSalvage(site,[{...pearl,id:4}]),false);assert.equal(raw,before);
 data.ports.gold=0;data.life.stock.rum=0;
 assert.ok(c.rememberSalvage(site,[pearl]));const after=raw;
 assert.ok(!c.rememberSalvage(site,[pearl]));assert.equal(raw,after);
 assert.ok(C.create(opts).restore());assert.equal(restored.ports.gold,100);
 assert.deepEqual(restored.passage.salvage[site.id],[0]);assert.equal(restored.passage.leg,null);
 const count=d=>Object.values(d.life.hold.bins).flat().reduce((sum,q)=>sum+(q?.id==='pearl'?units(q):0),0);
 assert.equal(count(restored),count(JSON.parse(before).data)+1);
 assert.equal(restored.life.ledger.filter(q=>q.key==='pearl').length,1);
 assert.equal(restored.life.stock.rum,JSON.parse(before).data.life.stock.rum);
 const bad=JSON.parse(after);for(const invalid of [[10],[0,0],[-1],[1.4],['0']]){bad.data.passage.salvage[site.id]=invalid;assert.equal(C.valid(bad),false);}
});
test('A buddy-only early return and a mixed haul persist exactly the stored ids once',()=>{
 const Life=require('../src/deck-life.js'),A=require('../src/deck-passage.js'),D=require('../src/deck-dive.js');
 for(const ids of [[1],[9,3,1,0],[0,1,2,3,4,5,6,7,8,9]]){
  const data=fixture();data.life=Life.create().state;data.passage=A.initial();
  data.ports.missions=[{id:'fish',status:'active',firstSalvage:true}];
  let raw,reload;const storage={setItem:(k,v)=>raw=v,getItem:()=>raw};
  const opts={storage,capture:()=>data,apply:d=>reload=d},m=C.create(opts);
  assert.ok(m.save('a'));const before=JSON.parse(raw).data;
  const goods=ids.map(id=>({...D.deposits(A.firstDive)[id],who:id===1?9:6}));
  assert.ok(!m.rememberSalvage(A.firstDive,[goods[0],goods[0]]));
  assert.ok(m.rememberSalvage(A.firstDive,goods));assert.ok(!m.rememberSalvage(A.firstDive,goods));
  assert.ok(C.create(opts).restore());assert.deepEqual(reload.passage.salvage[A.firstDive.id],ids);
  const count=(d,key)=>Object.values(d.life.hold.bins).flat().reduce((n,q)=>n+(q?.id===key?units(q):0),0);
  for(const k of new Set(goods.map(q=>q.key)))assert.equal(count(reload,k)-count(before,k),goods.filter(q=>q.key===k).length);
 }
});
test('checkpoint retains last successful departure on failed write and snapshots independently',()=>{
 const data=fixture(),items=new Map(),storage={getItem:k=>items.get(k),setItem:(k,v)=>items.set(k,v)};let restored;
 const c=C.create({storage,capture:()=>data,apply:d=>restored=d});assert.equal(c.save('a'),true);data.ports.gold=0;
 storage.setItem=()=>{throw Error('quota')};assert.equal(c.save('a'),false);assert.equal(c.restore(),true);assert.equal(restored.ports.gold,100);
 const second=C.create({storage,capture:()=>data,apply:d=>restored=d});assert.equal(second.restore(),true);assert.equal(restored.ports.gold,100);
});
test('legacy aggregate values are ignored while real board, water and fire data survive',()=>{
 const data=fixture();
 Object.assign(data.damage,{health:0,hp:17,fires:[{id:'fire-1',cool:null}]});
 data.modules[1].grade=2;data.flood.water[1]=.4;
 let raw=JSON.stringify({version:1,port:'a',data}),restored;
 const c=C.create({storage:{getItem:()=>raw,setItem:(_,v)=>{raw=v}},capture:()=>data,apply:d=>restored=d});
 assert.equal(c.restore(),true);assert.equal(restored.modules[1].grade,2);assert.equal(restored.flood.water[1],.4);
 assert.deepEqual(restored.damage,{fires:data.damage.fires});
 assert.equal(c.save('a'),true);assert.deepEqual(JSON.parse(raw).data.damage,restored.damage);
 assert.equal(data.damage.health,0);
});
test('a departure keeps wrecks, including damaged planks, without respawning a combatant',()=>{
 const data=fixture(),history=[],storage=new Map();
 const snapshot={north:812,east:-340,heading:127,pose:{pitch:-.29,roll:.91,heave:-64},
  broken:['fore'],modules:[{x:310,y:-46,z:-40,side:-1,band:1,grade:2,patched:false}]};
 data.fleetHistory=[{result:'sunk',worldId:'patrol-1'}, // earlier saves have no wreck geometry
  {result:'sunk',worldId:'patrol-2',wreck:snapshot}];
 const load=()=>C.create({storage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
  capture:()=>data,apply:state=>C.hydrate(history,state.fleetHistory)});
 assert.ok(load().save('a'));
 data.fleetHistory.length=0;
 assert.ok(load().restore());assert.equal(history.length,2);
 assert.deepEqual(history[1].wreck,snapshot);assert.equal(history[0].wreck,undefined);
 assert.equal(history[1].active,undefined);
});
test('invalid or incompatible checkpoints are not applied',()=>{
 const good={version:1,port:'a',data:fixture()};assert.equal(C.valid(good),true);
 for(const mutate of [s=>s.version=2,s=>delete s.data.damage,s=>s.data.fte.stage='escape',s=>s.data.passage.stage=22,s=>s.data.life.stock.food=Infinity]){const s=structuredClone(good);mutate(s);assert.equal(C.valid(s),false);}
 for(const raw of ['{',JSON.stringify({...good,version:2})]){const c=C.create({storage:{getItem:()=>raw},capture:fixture,apply:()=>assert.fail('must not restore')});assert.equal(c.restore(),false);assert.ok(c.error);}
});
test('hydrate preserves captured arrays, objects and functions while removing voyage-only state',()=>{
 const stock={food:10},crew=[{id:0,hp:10}],fn=()=>1,target={stock,crew,fn,seaOnly:true};
 C.hydrate(target,{stock:{food:20},crew:[{id:0,hp:30}]});assert.equal(target.stock,stock);assert.equal(target.crew,crew);assert.equal(target.fn,fn);assert.equal(crew[0].hp,30);assert.ok(!('seaOnly'in target));
});

test('account reset removes only the local game records including any legacy hold backup',()=>{
 const items=new Map([[C.KEY,'departure'],[C.CATCH_KEY,'collection'],[C.LEGACY_HOLD_KEY,'old hold'],['other-game','unrelated']]);
 const storage={getItem:k=>items.get(k)??null,setItem:(k,v)=>items.set(k,v),removeItem:k=>items.delete(k)};
 const before=[...items].sort();
 for(const fail of ['blocked','silent']){
  const error=C.resetAccount({...storage,removeItem(k){
   if(k!==C.CATCH_KEY)return items.delete(k);
   if(fail==='blocked')throw Error('permission');
  }});
  assert.match(error,/失败/);assert.deepEqual([...items].sort(),before);
 }
 assert.equal(C.resetAccount(storage),'');
 assert.deepEqual([...items],[['other-game','unrelated']]);
 assert.equal(C.resetAccount(storage),'');
});

test('the first chart briefing updates only its completion flag on an existing departure',()=>{
 const data=fixture(),items=new Map(),storage={getItem:k=>items.get(k),setItem:(k,v)=>items.set(k,v)};
 const c=C.create({storage,capture:()=>data});c.completeChart();assert.equal(items.size,0);
 assert.ok(c.save('a'));const expected=JSON.parse(storage.getItem(C.KEY));
 data.ports.gold=0;data.motion.north=5000;c.completeChart();c.completeChart();
 expected.data.fte.chartDone=true;
 assert.deepEqual(JSON.parse(storage.getItem(C.KEY)),expected);
});
test('a completed kitchen lesson persists without saving the current position or cargo',()=>{
 const data=fixture(),items=new Map(),storage={getItem:k=>items.get(k),setItem:(k,v)=>items.set(k,v)};
 const c=C.create({storage,capture:()=>data});assert.ok(c.save('a'));
 const before=JSON.parse(storage.getItem(C.KEY));
 data.ports.gold=1;data.motion.north=3200;data.life.stock.food=0;
 c.completeGalley();
 const after=JSON.parse(storage.getItem(C.KEY));assert.ok(after.data.fte.galleyDone);
 delete after.data.fte.galleyDone;assert.deepEqual(after,before);
 let restored;const copy=C.create({storage,apply:d=>restored=d});
 assert.ok(copy.restore());assert.equal(restored.fte.galleyDone,true);
});

test('unused issued meals survive restore for one watch, with no rewrite of inventory or accepted fees',()=>{
 const data=fixture(),P=require('../src/deck-provisions.js');
 Object.assign(data.life,{day:2,seconds:7300,mess:{left:4,until:2*86400+7300+21600}});
 data.routine.illnessChance=.035;data.ports.missions=[{id:'fish',reward:180}];
 let restored;const raw=()=>JSON.stringify({version:1,port:'a',data});
 const load=()=>C.create({storage:{getItem:raw},apply:d=>restored=d}).restore();
 assert.ok(load());assert.deepEqual(restored.life,data.life);
 assert.equal(restored.routine.illnessChance,P.illnessChance);
 assert.equal(restored.ports.missions[0].reward,180);
 assert.equal(data.routine.illnessChance,.035);
 data.routine.illnessChance=0;assert.ok(load());assert.equal(restored.routine.illnessChance,0);
 for(const value of [null,{left:4},{left:2.5,until:1},{left:-1,until:0},{left:13,until:1},{left:3,until:99999999}]){
  data.life.mess=value;assert.equal(load(),false);
 }
});

test('departure restores real diving equipment and rejects overcommitted tools',()=>{
 const G=require('../src/deck-dive-gear.js'),source=fixture(),kit=G.initial();
 assert.ok(C.valid({version:1,port:'a',data:source})); // A prior departure.
 kit.owned.tank=1;kit.mate=8;G.set(kit,'captain',0,'tank');G.set(kit,'crew',1,'knife');
 source.ports.diveGear=kit;
 let raw,loaded;
 const storage={getItem:()=>raw,setItem:(_,text)=>{raw=text;}};
 const c=C.create({storage,capture:()=>source,apply:data=>{loaded=data;}});
 assert.ok(c.save('a'));kit.mate=3;kit.owned.net=2;
 assert.ok(C.create({storage,capture:()=>source,apply:data=>{loaded=data;}}).restore());
 assert.equal(loaded.ports.diveGear.mate,8);assert.equal(loaded.ports.diveGear.owned.net,0);
 assert.equal(loaded.ports.diveGear.crew[1],'knife');
 for(const corrupt of [k=>k.crew[2]='tank',k=>k.captain.push(null),k=>k.owned.knife=-1,k=>k.mate=6]){
  const copy=JSON.parse(raw);corrupt(copy.data.ports.diveGear);assert.equal(C.valid(copy),false);
 }
});

test('a saved anchorage moves with its island exactly once and keeps the survey ledger',()=>{
 const W=require('../src/deck-world.js'),A=require('../src/deck-passage.js');
 // The first valid trail to every old island, before either basin existed.
 const prev={4:'a',13:'b',7:'b',8:4,2:13,1:7,6:8,0:2,5:6,10:0,11:0,12:5,3:10,9:11,15:12,14:3,16:9,17:14};
 const history=id=>{
  if(id==='a')return ['a'];
  const from=id==='b'?'a':prev[id.slice(7)];
  return [...history(typeof from==='number'?'island-'+from:from),id];
 };
 for(const geography of [undefined,3,4])for(const n of W.roadsteads.filter(p=>!p.gateway)){
  const old=(geography===4?W.archived:geography===3?W.previous:W.former).get(n.id);
  const data=fixture(),path=history(n.id),salvage={'ruin-0':[1,4]};
  Object.assign(data.passage,{chart:2,geography,stage:path.length-1,path,salvage,jobs:{}});
  Object.assign(data.ports,{docked:null,phase:'sailing'});
  Object.assign(data.motion,{north:old.north+37,east:old.east-56});
  const raw={version:1,port:n.id,data};
  let restored,stored=JSON.stringify(raw);
  const load=()=>C.create({storage:{getItem:()=>stored,setItem:(k,v)=>{stored=v}},capture:()=>restored,apply:d=>{restored=d}});
  const first=load();assert.equal(first.restore(),true,n.name);
  assert.ok(W.dist(restored.motion,{north:n.north+37,east:n.east-56})<.001,n.name);
  const expanded=restored.passage.path;
  assert.equal(expanded.length,n.stage+1);assert.equal(restored.passage.stage,n.stage);
  assert.deepEqual(expanded.filter(id=>!A.byId(id).gateway),path);
  assert.ok(expanded.every((id,i)=>!i||A.link(expanded[i-1]+'>'+id)));
  assert.deepEqual(restored.passage.salvage,salvage);
  assert.equal(restored.passage.geography,A.initial().geography);
  const here={...restored.motion};
  assert.ok(first.save(n.id));assert.ok(load().restore());assert.deepEqual(restored.motion,here);
  assert.deepEqual(restored.passage.path,expanded);
  data.passage.geography=A.initial().geography;
  if(W.dist(n,data.motion)>=n.r)assert.equal(C.valid(raw),false,'current saves cannot use previous locations');
  delete data.passage.geography;
  Object.assign(data.motion,{north:old.north+99999,east:old.east-99999});
  assert.equal(C.valid(raw),false,'unknown locations cannot be moved');
 }
});
test('prior preview anchorages retain their sea, supplies and danger marks on a local upgrade',()=>{
 const A=require('../src/deck-passage.js'),W=require('../src/deck-world.js'),Life=require('../src/deck-life.js');
 const trail=p=>{const e=A.connections.find(q=>q.to===p);return e?[...trail(e.from),p.id]:[p.id];};
 for(const [id,old] of W.previewMoorings){
  const n=A.byId(old.to),e=A.sourceOf(n.id),path=trail(e.from),data=fixture();
  Object.assign(data.motion,{north:old.north+23,east:old.east-41,docked:false});
  Object.assign(data.ports,{docked:null,phase:'sailing'});
  data.life=Life.create().state;
  const leg={id:e.id,serial:4,to:e.to.id,back:false,locked:true,seen:[e.sea.hazards[0].id],spawned:2,
   stores:{food:12,water:14,paidFood:6,paidWater:7,meals:2,step:2,long:true}};
  data.passage={...A.initial(),geography:5,path,stage:path.length-1,stop:id,visits:{[id]:true},leg,serial:4};
  const raw={version:1,port:id,data};
  let restored;
  const load=()=>C.create({storage:{getItem:()=>JSON.stringify(raw)},apply:d=>restored=d});
  const c=load();assert.ok(c.restore(),id);assert.equal(c.info.port,n.id);
  assert.ok(W.dist(restored.motion,{north:n.north+23,east:n.east-41})<.001);
  assert.equal(restored.passage.stop,n.id);assert.deepEqual(restored.passage.leg,leg);
  assert.deepEqual(restored.passage.path,path);
  data.passage.leg.id=A.crossings.find(q=>q!==e).id;assert.equal(load().available,false);
  data.passage.leg.id=e.id;data.motion.north+=45000;assert.equal(load().available,false);
 }
});
test('only a moored island inside the saved sea may retain a crossing and its partially issued provisions',()=>{
 const A=require('../src/deck-passage.js'),Life=require('../src/deck-life.js');
 const trail=p=>{const e=A.connections.find(q=>q.to===p);return e?[...trail(e.from),p.id]:[p.id];};
 for(const e of A.crossings)for(const back of [false,true])for(const p of e.islands){
  const start=back?e.to:e.from,target=back?e.from:e.to,data=fixture(),path=trail(start);
  const leg={id:e.id,serial:3,to:target.id,back,locked:true,danger:e.danger,seen:[],spawned:2,
   stores:{food:12,water:14,paidFood:6,paidWater:7,meals:2,step:2,long:true}};
  data.life=Life.create().state;
  data.passage={...A.initial(),path,stage:path.length-1,stop:p.id,visits:{[p.id]:true},leg,serial:3};
  Object.assign(data.ports,{docked:null,phase:'sailing'});
  Object.assign(data.motion,{north:p.north,east:p.east,docked:false});
  let raw,restored;
  const opts={capture:()=>data,storage:{setItem(k,s){raw=s;},getItem(){return raw;}},apply:d=>restored=d};
  const c=C.create(opts);
  assert.ok(c.save(p.id),p.name);assert.ok(C.create(opts).restore());
  assert.deepEqual(restored.passage.leg,leg);assert.deepEqual(restored.passage.path,path);
  assert.equal(restored.passage.stop,p.id);
  const prev=raw;
  for(const invalid of [{to:start.id},{back:!back},{id:A.connections[0].id},{locked:false},{serial:4},{stores:{...leg.stores,step:5}}]){
   data.passage.leg={...leg,...invalid};assert.equal(c.save(p.id),false);assert.equal(raw,prev);
  }
  data.passage.leg=leg;data.passage.stop='';assert.equal(c.save(p.id),false);
  data.passage.stop=p.id;data.motion.north+=2000;assert.equal(c.save(p.id),false);
 }
});
test('only an old berth occupied by a new floating dock is moved, after validation',()=>{
 const A=require('../src/deck-passage.js'),G=require('../src/deck-harbor-geometry.js');
 const p=A.byId('island-28'),e=A.sourceOf(p.id),data=fixture();
 const trail=p=>{const edge=A.connections.find(q=>q.to===p);return edge?[...trail(edge.from),p.id]:[p.id];};
 const path=trail(e.from),leg={id:e.id,serial:3,to:e.to.id,back:false,locked:true,seen:[],spawned:2,
  stores:{food:12,water:14,paidFood:6,paidWater:7,meals:2,step:2,long:true}};
 data.passage={...A.initial(),path,stage:path.length-1,stop:p.id,visits:{[p.id]:true},leg,serial:3};
 Object.assign(data.ports,{docked:null,phase:'sailing'});
 Object.assign(data.motion,{north:85196.90593776845,east:47799.98020136055,heading:90,speed:0,docked:false});
 const record={version:1,port:p.id,data},raw=JSON.stringify(record);
 assert.ok(C.valid(record));
 assert.ok(G.shipHits(data.motion).some(id=>id.startsWith('float-island-28-')));
 let loaded;
 const c=C.create({storage:{getItem:()=>raw,setItem:()=>assert.fail('unexpected write')},apply:d=>loaded=d});
 assert.ok(c.restore());
 assert.equal(loaded.motion.north,p.north);assert.equal(loaded.motion.east,p.east);
 assert.deepEqual(G.shipHits(loaded.motion),[]);assert.equal(loaded.motion.heading,90);
 assert.deepEqual(loaded.passage.leg,leg);assert.deepEqual(loaded.passage.path,path);
 assert.equal(loaded.ports.gold,data.ports.gold);
 Object.assign(data.motion,{north:p.north+95,east:p.east-118});
 const clear=C.readDeparture(JSON.stringify(record));
 assert.equal(clear.data.motion.north,data.motion.north);assert.equal(clear.data.motion.east,data.motion.east);
 data.motion.north+=2000;
 assert.throws(()=>C.readDeparture(JSON.stringify(record)),/invalid departure/);
});
test('the wider map preserves the anchorage and trail from the nine-islet preview',()=>{
 const A=require('../src/deck-passage.js'),W=require('../src/deck-world.js'),Life=require('../src/deck-life.js');
 const trail=p=>{const e=A.connections.find(q=>q.to===p);return e?[...trail(e.from),p.id]:[p.id];};
 assert.equal(W.previewStops.size,35);
 for(const [id,old] of W.previewStops){
  const place=A.byId(id),sea=place.islet&&A.sourceOf(id);
  const path=trail(sea?sea.to:place),data=fixture();
  Object.assign(data.motion,{north:old.north-81,east:old.east+106,docked:false});
  Object.assign(data.ports,{docked:null,phase:'sailing'});data.life=Life.create().state;
  const p=data.passage={...A.initial(),geography:5,path,stage:path.length-1,visits:{[id]:true}};
  if(sea){
   p.stop=id;p.serial=4;
   p.leg={id:sea.id,serial:4,to:sea.from.id,back:true,locked:true,seen:[sea.sea.hazards[1].id],spawned:2,
    stores:{food:12,water:14,paidFood:6,paidWater:7,meals:2,step:2,long:true}};
  }
  const saved=JSON.stringify({version:1,port:id,data});
  let updated;
  const load=C.create({storage:{getItem:()=>saved},apply:d=>updated=d});
  assert.ok(load.restore(),id);
  assert.ok(W.dist(updated.motion,{north:place.north-81,east:place.east+106})<.001,id);
  assert.deepEqual(updated.passage.path,path);
  assert.equal(updated.passage.geography,A.geography);
  assert.deepEqual(updated.passage.leg,p.leg);
 }
});

test('departure stores only paid market letters, morale and round dates, and accepts older empty ledgers',()=>{
 const data=fixture(),Life=require('../src/deck-life.js'),Tavern=require('../src/deck-tavern.js');
 const T=require('../src/deck-trade.js'),life=Life.create(),state=data.ports;
 data.life=life.state;data.routine.needs=data.crew.map(c=>({hunger:24,fatigue:28}));
 const t=Tavern.create({state,life,access:()=>true,sim:{crew:data.crew},rescue:{state:data.rescue},log:()=>true,bad:()=>false});
 let raw,restored;
 const make=()=>C.create({storage:{setItem:(k,v)=>{raw=v},getItem:()=>raw},capture:()=>data,apply:d=>restored=d});
 assert.ok(make().save('a'));const old=raw;
 const id=T.boats[0].id;
 assert.ok(t.inquire(id));assert.ok(t.buyRound(data.routine.needs));
 const quote=structuredClone(t.read(id));life.state.day++;T.replenish(state,life.state.day);
 assert.ok(make().save('a'));assert.ok(make().restore());
 assert.deepEqual(restored.ports.marketLetters,{[id]:quote});assert.equal(restored.ports.rounds.a,1);
 assert.equal(restored.ports.gold,20);assert.equal(restored.routine.needs[0].spirit,8);
 const reload=(s,l)=>Tavern.create({state:s,life:{state:l},access:()=>true,log:()=>true,bad:()=>false});
 const copy=reload(restored.ports,restored.life);
 assert.deepEqual(copy.known(),[quote]);assert.equal(copy.letterQuote().ready,false);
 const legacy=structuredClone(restored);delete legacy.ports.marketLetters[id].days;
 assert.ok(Tavern.valid(legacy.ports.marketLetters,legacy.life.day));
 const prev=reload(legacy.ports,legacy.life);
 assert.equal(prev.read(id).day,1);legacy.life.day=4;
 assert.equal(prev.read(id),null);assert.equal(prev.letterQuote().id,'island-8');
 for(const item of [r=>r.days=2,r=>r.days=8,r=>r.days=3.5,r=>r.source='b',r=>r.day=3,r=>r.goods.food.left=-1,r=>r.id='b',r=>r.source=id,r=>r.seconds=86400]){
  const s=JSON.parse(raw);item(s.data.ports.marketLetters[id]);
  assert.equal(C.valid(s),false);
 }
 life.state.day=1+quote.days;assert.ok(make().save('a'));assert.ok(make().restore());
 const expired=reload(restored.ports,restored.life);assert.deepEqual(expired.known(),[]);
 assert.equal(expired.letterQuote().id,'island-8');assert.equal(restored.ports.gold,20);
 raw=old;assert.ok(make().restore());assert.equal(restored.ports.marketLetters,undefined);
});
