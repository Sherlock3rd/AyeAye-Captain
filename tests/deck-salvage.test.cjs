'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../src/deck-salvage.js'),Cargo=require('../src/deck-cargo.js');
const G=require('../src/deck-stowage.js'),Dive=require('../src/deck-dive.js');
function harness(stock={timber:12,ammo:58},random=()=>0){
 const life={state:{day:1,ledger:[],stock:{...stock},seconds:3600}};
 life.cargo=Cargo.create(life.state);
 const duel={all:[],history:[]},voyage={state:{ships:[]}},motion={state:{north:0,east:0,heading:0,speed:0,anchored:true,time:0}};
 const notices=[],ports={state:{phase:'sailing',gold:37}},flood={},journal={state:{days:[{day:1,events:[]}],target:null},
  passage:{state:{leg:{serial:8,krakenSeen:true,giantSeen:true}}},record(text,kind){this.state.days[0].events.push({text,kind});},
  visitWreck(r,kind){this.state.target={id:'salvage-'+r.worldId,wreck:kind};return true;},cancel(){this.state.target=null;},
  select(t){this.state.target=t;return true;}};
 const orders={state:{},planned:()=>({anchor:motion.state.anchored,sail:0}),issue:(id)=>{if(id==='anchor')motion.state.anchored=true;return true;}};
 let enabled=true;
 const model=A.create({duel,voyage,life,motion,ports,flood,journal,orders,zone:'skeleton-sea',random,enabled:()=>enabled,
  emit:(type,p)=>notices.push([type,p])});
 const ship=(n=2,result='sunk',extra={})=>{
  const worldId=extra.id||'gate-'+n,foe={name:'赤隼号',ordinal:extra.ordinal,squad:extra.squad,...extra.position};
  const r={worldId,result,site:extra.site};
  if(result==='sunk'&&!extra.noHull)r.wreck={north:extra.distance??560,east:0,heading:14,kind:extra.kind};
  if(!extra.detached)voyage.state.ships.push({id:worldId,status:'engaged'});
  duel.history.push(r);model.note(r,{foe,practice:!!extra.practice});return r;
 };
 const step=t=>{motion.state.time+=t;model.tick(t);};
 const arrive=(...args)=>{const r=ship(...args);step(.04);return r;};
 return {model,duel,voyage,life,cargo:life.cargo,s:motion.state,orders,ports,flood,journal,notices,step,ship,arrive,
  enable:e=>enabled=e};
}
test('missing capture coordinates produce no claim and the group waits for later hulls',()=>{
 const h=harness(),m=h.model;
 h.duel.all.push({state:{active:true}});
 const a=h.ship(2),b=h.ship(3,'captured'),c=h.ship(4,'lost'),e=h.ship(5,'escape');
 h.step(12);assert.equal(m.list().length,0);assert.equal(h.notices.length,0);
 h.duel.all[0].state.active=false;
 const last={status:'patrol',squad:{}};h.voyage.state.ships.push(last);h.step(.05);assert.equal(m.list().length,0);
 last.status='resolved';h.step(.05);
 assert.deepEqual(m.list(),[a]);assert.ok([b,c,e].every(r=>!r.salvage));assert.equal(h.notices.length,1);
 assert.equal(h.journal.state.days[0].events.length,1);
 assert.match(h.journal.state.days[0].events[0].text,/击沉 1 艘 · 俘获 1 艘 · 脱离 2 艘/);
});
test('practice, tutorial, failure, missing hull and detached contacts yield no claim',()=>{
 for(const extra of [{practice:true},{noHull:true},{detached:true},{id:'sim-1'}]){
  const h=harness();h.arrive(2,'sunk',extra);assert.deepEqual(h.model.list(),[]);
 }
 for(const outcome of ['wreck','overrun']){
  const h=harness();const won=h.ship(6);h.arrive(7,outcome);assert.ok(!won.salvage);assert.deepEqual(h.model.list(),[]);
 }
 const h=harness();h.enable(false);h.arrive();h.enable(true);h.s.fteOcean=true;h.arrive(3);assert.deepEqual(h.model.list(),[]);
});
test('only the first flagship of the fixed shoal grants the bell, even on another crossing',()=>{
 const h=harness(),extra={kind:'skeleton',site:'skeleton-sea',squad:{count:3}};
 for(const n of [3,2,1])h.ship(n,'sunk',{...extra,ordinal:n});
 h.step(.05);h.arrive(7,'sunk',{...extra,ordinal:1});
 assert.deepEqual(h.model.list().map(r=>r.salvage.table),['C','C','D','C']);
 assert.equal(h.model.diveSite(h.duel.history[2]).prize.key,'bell');
});
test('each new ship victory rolls once, one quarter carry a chest, old surface and cabin claims remain stable',()=>{
 const outcomes=new Set(),chests=new Set();
 for(const result of ['sunk','captured']){
  let boxes=0;
  for(let i=0;i<12;i++){
   let calls=0;
   const h=harness({},()=>{calls++;return (i+.5)/12;});
   const r=h.arrive(6,result,{position:{north:560,east:20,heading:14}});
   const m=h.model,c=h.cargo;
   assert.equal(calls,1);assert.equal(r.salvage.v,2);assert.equal(r.salvage.roll,i);
   assert.equal(A.valid(r),true);assert.equal(A.remaining(r,'surface').length,2);
   assert.equal(A.remaining(r,'cabin').length,result==='sunk'?1:0);
   if(result==='sunk')assert.equal(m.diveSite(r).prize.key,'silk');
   else{assert.equal(r.wreck,undefined);assert.equal(m.diveSite(r),null);}
   const [one,two]=A.remaining(r,'surface'),before=[c.count(one.id),c.count(two.id)];
   outcomes.add(one.id);outcomes.add(two.id);
   if(two.id.endsWith('Chest')){boxes++;chests.add(two.id);}
   const bad=structuredClone(r);bad.salvage.roll=(i+1)%12;assert.equal(A.valid(bad),false);
   bad.salvage.roll=-1;assert.equal(A.valid(bad),false);
   const old=structuredClone(r);h.duel.history[0]=old;m.restore();
   assert.equal(m.hoist(r,[0]),false);assert.equal(m.hoist(old,[0,1]),true);h.step(4);
   assert.deepEqual([c.count(one.id),c.count(two.id)],[before[0]+one.n,before[1]+two.n]);
   m.restore();assert.equal(m.hoist(old,[0,1]),false);assert.equal(calls,1);
   assert.ok(Cargo.valid(c.hold,h.life.state.stock));assert.equal(h.ports.state.gold,37);
  }
  assert.equal(boxes,3);
 }
 for(const id of ['cargo','porcelain','rice','tideBrooch','sunMedal','giltSextant'])assert.ok(outcomes.has(id),id);
 assert.equal(chests.size,3);
});
test('a legacy wreck and already collected Kraken shrimp stay unchanged when loaded',()=>{
 const h=harness(),r=h.arrive();
 r.salvage.v=1;delete r.salvage.roll;
 assert.ok(h.model.monster('kraken',{result:'escaped',alive:0},{north:20,east:90}));
 const k=h.voyage.state.flotsam[0];
 assert.equal(k.salvage.slots[1].id,'krakenArm');
 k.salvage.v=1;Object.assign(k.salvage.slots[1],{id:'shrimp',taken:true,bin:'pantry'});
 const before=structuredClone([r,k]);h.model.restore();
 assert.deepEqual(h.model.list(),before);assert.equal(h.model.hoist(k,[1]),false);
 assert.equal(h.cargo.count('krakenArm'),0);
});
test('loading an old shark victory keeps its original fish and never replaces it with steak',()=>{
 const h=harness(),where={north:550,east:60};
 assert.ok(h.model.monster('giant',{result:'defeated',run:{hit:where}},where));
 const r=h.voyage.state.flotsam[0];
 r.salvage.v=1;r.salvage.slots[1].id='raw';h.model.restore();
 assert.deepEqual(h.model.list(),[r]);assert.ok(h.model.hoist(r,[1]));h.step(4);
 assert.equal(h.cargo.count('raw'),1);assert.equal(h.cargo.count('sharkMeat'),0);
 h.model.restore();assert.equal(h.model.hoist(r,[1]),false);
});
test('a lost engagement, practice and escape grant no captured freight or second chance',()=>{
 let calls=0;const h=harness({},()=>{calls++;return .99;});
 const extra={position:{north:2,east:3,heading:4}};
 h.arrive(1,'escape',extra);h.arrive(2,'lost',extra);h.arrive(3,'captured',{...extra,practice:true});
 assert.equal(calls,0);
 const won=h.ship(4,'captured',extra);h.arrive(5,'wreck');
 assert.deepEqual(h.model.list(),[]);assert.ok(!won.flotsam&&!won.salvage);
});
test('distinct real-distance cutoffs on either side of the gun and dive radii',()=>{
 const h=harness(),a=h.arrive(),m=h.model;
 assert.equal(A.range,.036*5.4*3600);assert.equal(A.gunRange,.045*5.4*3600);
 a.wreck.north=A.range;assert.equal(m.reason(a,'cabin'),'');
 a.wreck.north+=.001;assert.ok(m.reason(a,'cabin'));
 a.wreck.heading=0;
 a.wreck.north=A.gunOrigin(h.s)+Math.sqrt(A.gunRange**2-(26*Math.sin(.91))**2)-26*Math.cos(.91);
 assert.equal(m.reason(a),'');a.wreck.north+=.001;assert.ok(m.reason(a));
 a.wreck.north=735;assert.equal(m.beginDive(m.diveSite(a)),null);assert.ok(m.hoist(a,[0]));
 m.cancel();a.wreck.north=600;
 h.s.speed=.7;assert.equal(m.reason(a),'');assert.ok(m.reason(a,'cabin'));
 h.s.speed=.699;h.s.anchored=false;assert.equal(m.reason(a),'');assert.ok(m.reason(a,'cabin'));
 h.s.anchored=true;h.orders.state.anchor='weigh';assert.equal(m.reason(a),'');assert.ok(m.reason(a,'cabin'));h.orders.state.anchor=null;
 h.journal.state.target={id:'b'};assert.equal(m.reason(a),'');assert.ok(m.reason(a,'cabin'));assert.ok(m.steer(a,'cabin'));
 h.s.north=100;h.journal.state.target=null;h.step(1);assert.equal(m.arrival,null);assert.ok(m.resume());assert.equal(h.journal.state.target.id,'b');
});
test('individual eyes, scaled bows and the cast travel all gate the gun sector',()=>{
 const h=harness(),r=h.arrive(),s=h.s,m=h.model;
 for(const [shipId,scale,origin] of [['nemesis',1,321],['brig',.8,321*.8],['cutter2',1,132]]){
  Object.assign(s,{shipId,shipScale:[scale,1,1],speed:0,heading:90});
  assert.equal(A.gunOrigin(s),origin);
  const a=A.gunHalf*Math.PI/180;
  Object.assign(r.wreck,{heading:90,east:origin+300*Math.cos(a)-26*Math.cos(.91),north:-300*Math.sin(a)});
  assert.equal(m.reason(r,'surface',[1]),'');
  assert.match(m.reason(r,'surface',[0]),/扇区/);
  assert.equal(m.hoist(r,[0,1]),false);
  r.wreck.north=0;r.wreck.east=origin+60;
  assert.equal(m.reason(r),'');s.speed=14;
  assert.equal(m.hoist(r,[0]),false,'crossing under the bow during the cast');
  r.wreck.east=-300;
  assert.equal(m.hoist(r,[1]),false,'no direct astern shot');
 }
});
test('both beams and the extra twenty degrees aft fire without changing course',()=>{
 const h=harness(),r=h.arrive(),m=h.model,s=h.s;
 assert.equal(A.gunHalf,110);
 const place=(degrees,radius)=>{
  const a=degrees*Math.PI/180;
  Object.assign(r.wreck,{heading:0,north:A.gunOrigin(s)+radius*Math.cos(a)-26*Math.cos(.91),
   east:radius*Math.sin(a)+26*Math.sin(.91)});
 };
 s.speed=15;s.anchored=false;
 for(const shipId of ['nemesis','cutter2']){
  s.shipId=shipId;
  for(const side of [1,-1]){
   for(const deg of [90,105,110]){
    place(side*deg,345);assert.ok(m.steer(r,'surface',[0]));
    assert.equal(m.arrival,null);assert.equal(m.ticket.launch.heading,0);
    assert.ok(Math.abs(A.aim(s,r,[0]).eyes[0].angle-side*deg)<1e-6);m.cancel();
   }
   place(side*110.01,345);assert.equal(m.hoist(r,[0]),false);
   place(side*90,35);assert.equal(m.hoist(r,[0]),false,'inside muzzle sweep');
   place(side*90,A.gunRange+.01);assert.match(m.reason(r,'surface',[0]),/射程/);
  }
 }
});
test('a selected astern crate waits for a clear turn, and crew meals do not cancel it',()=>{
 const h=harness(),r=h.arrive(),s=h.s,m=h.model;
 const route={id:'b'};
 h.journal.endGunRun=()=>h.journal.state.target=route;
 let blocked=true;
 h.journal.gunBlocked=()=>blocked;
 Object.assign(s,{heading:180,anchored:false,speed:6});
 assert.ok(m.steer(r,'surface',[1]));h.step(2);assert.equal(m.ticket,null);
 assert.ok(h.cargo.exchange({water:1},'首航补给'));
 s.heading=70;h.step(2);assert.ok(m.arrival);assert.equal(m.ticket,null);
 s.heading=0;h.step(2);assert.match(m.reason(r),/受阻/);assert.ok(m.arrival);
 blocked=false;h.step(.2);
 assert.deepEqual(m.ticket.items.map(q=>q.slot),[1]);assert.equal(h.journal.state.target,route);
 assert.equal(m.ticket.launch.heading,0);assert.ok(h.cargo.exchange({water:-1},'饮水'));
 h.step(3);assert.equal(h.cargo.count('ammo'),64);assert.equal(h.cargo.count('timber'),12);
});
test('manual helm takeover cancels automatic aim before any hook or credit',()=>{
 const h=harness(),r=h.arrive(),m=h.model;h.s.heading=180;
 h.journal.endGunRun=()=>h.journal.state.target=null;
 h.journal.gunOverride=()=>true;
 assert.ok(m.steer(r,'surface',[0]));h.s.heading=0;h.step(.05);
 assert.equal(m.arrival,null);assert.equal(m.ticket,null);
 h.step(8);assert.equal(h.cargo.count('timber'),12);
});
test('the shot locks near the limit and follows the hull without cancelling the original route',()=>{
 const h=harness(),m=h.model,r=h.arrive(2,'sunk',{distance:A.gunOrigin(h.s)+A.gunRange-26});
 const course=h.journal.state.target={id:'b',north:-9000,east:1980};
 h.orders.issue=()=>assert.fail('Do not order the sails or anchor for a surface shot');
 Object.assign(h.s,{anchored:false,speed:16,sail:1,heading:0});
 assert.equal(m.beginDive(m.diveSite(r)),null);
 assert.ok(m.hoist(r,[0]));h.step(.35);h.s.north=-33;
 h.s.heading=220;h.step(1.7);h.s.north=-240;
 assert.equal(h.cargo.count('timber'),12);assert.ok(m.ticket);assert.equal(h.journal.state.target,course);
 h.step(1);assert.equal(h.cargo.count('timber'),16);assert.equal(m.ticket,null);
 assert.equal(m.hoist(r,[1]),false);assert.deepEqual(A.remaining(r).map(q=>q.slot),[1,2]);
 assert.equal(h.s.speed,16);assert.equal(h.s.anchored,false);assert.equal(h.journal.state.target,course);
});
test('a captain can steer and change sail or raise the anchor during an active tow',()=>{
 const h=harness(),r=h.arrive(),m=h.model;
 assert.ok(m.hoist(r,[0,1]));h.step(.9);h.orders.state.anchor='weigh';h.step(1.1);
 Object.assign(h.s,{speed:7,sail:.5,anchored:false,heading:66});h.orders.state.anchor=null;
 h.journal.state.target={id:'b'};h.step(2);
 assert.equal(h.cargo.count('timber'),16);assert.equal(h.cargo.count('ammo'),64);
 assert.equal(m.beginDive(m.diveSite(r)),null);assert.equal(h.journal.state.target.id,'b');
});
test('off-range order keeps selected slots and restores the original course without another passage commit',t=>{
 const saved=globalThis.DeckSalvage;globalThis.DeckSalvage=A;
 t.after(()=>{if(saved===undefined)delete globalThis.DeckSalvage;else globalThis.DeckSalvage=saved;});
 for(const action of ['reach','cancel','redirect','repack']){
  const h=harness(),m=h.model,r=h.arrive(2,'sunk',{distance:A.gunOrigin(h.s)+A.gunRange+270});
  Object.assign(h.s,{anchored:false,speed:13,sail:1,heading:0,distance:0});
  h.voyage.state.region={id:'local'};h.orders.planned=()=>({sail:1,anchor:false});
  h.orders.issue=()=>assert.fail('No helm order should change the anchor or canvas');
  const journal=require('../src/deck-journal.js').create({
   life:h.life,motion:{state:h.s},helm:{state:{}},channel:{reefs:()=>[],state:{contacts:0}},
   voyage:h.voyage,duel:h.duel,orders:h.orders,flood:h.flood});
  const course=journal.state.target={id:'b',name:'原航点',north:8000,east:5000};
  journal.passage={active:()=>true,commit(){assert.fail('An existing voyage must not be re-committed')}};
  Object.assign(h.journal,journal);
  const selection=[1];
  assert.equal(m.hoist(r,selection),false);assert.equal(m.steer(r,'surface',[2]),false);
  assert.ok(m.steer(r,'surface',selection));selection.push(0);
  assert.equal(journal.state.target.wreck,'surface');journal.update();h.step(.05);
  assert.equal(m.ticket,null);assert.ok(m.arrival);
  if(action==='cancel')m.cancel();
  if(action==='redirect')journal.state.target={id:'manual',north:9900,east:2200};
  if(action==='repack')h.cargo.compact();
  h.s.north=300;journal.update();h.step(.1);
  assert.equal(m.arrival,null);
  if(action==='redirect')assert.equal(journal.state.target.id,'manual');
  else assert.equal(journal.state.target,course);
  if(action==='reach')assert.deepEqual(m.ticket.items.map(q=>q.slot),[1]);
  else assert.equal(m.ticket,null);
  h.step(4);
  assert.equal(h.cargo.count('ammo'),action==='reach'?64:58);assert.equal(h.cargo.count('timber'),12);
  assert.equal(h.s.anchored,false);
 }
});
test('whole crates merge, receive exactly once, join the same battle receipt and never change gold',()=>{
 const h=harness(),r=h.arrive(),m=h.model,c=h.cargo;
 const quote=A.quote(c,A.remaining(r,'surface'));
 assert.equal(quote.used,0);assert.deepEqual(quote.places.map(p=>[p.key,p.merge]),[['lumber',true],['powder',true]]);
 assert.ok(!m.hoist(r,[]));assert.ok(!m.hoist(r,[0,0]));assert.ok(!m.hoist(r,[2]));assert.ok(m.hoist(r,[0,1]));
 assert.equal(m.hoist(r,[0]),false);h.step(3.99);assert.equal(c.count('ammo'),58);
 h.step(.01);h.step(60);assert.equal(c.count('timber'),16);assert.equal(c.count('ammo'),64);assert.equal(h.ports.state.gold,37);
 assert.deepEqual(A.remaining(r).map(q=>q.slot),[2]);assert.equal(m.hoist(r,[0]),false);
 assert.deepEqual(h.journal.state.days[0].events.map(q=>q.text),['海战结束 · 击沉 1 艘 · 已打捞 2 件']);
 assert.ok(Cargo.valid(c.hold,h.life.state.stock));
});
test('interruption and revision changes never part-credit a batch',()=>{
 for(const cut of [h=>h.model.cancel(),h=>h.flood.sinking=true,h=>h.s.vortex=true,
    h=>h.ports.state.phase='approaching',h=>h.duel.history[0].wreck.north=NaN,
    h=>h.duel.all.push({state:{active:true}}),h=>h.cargo.compact()]){
  const h=harness(),r=h.arrive(),m=h.model;assert.ok(m.hoist(r,[0,1]));h.step(1);cut(h);h.step(30);
  assert.equal(m.ticket,null);assert.equal(h.cargo.count('timber'),12);assert.equal(h.cargo.count('ammo'),58);
  assert.equal(A.remaining(r).length,3);
 }
});
test('fragmentation, compaction, and shared trial placements match real storage',()=>{
 const h=harness(),c=h.cargo,bin=c.bin('main'),initialCanvas=c.count('canvas'),r=h.arrive(3),items=A.remaining(r,'surface');
 for(let i=0;i<400;i++){
  const hole=[10,12,14].includes(Math.floor(i/25))&&i%25%2||i>=398;
  if(!hole&&c.owner(i)<0)bin[i]={id:'seeds'};
 }
 c.restore();const before=JSON.stringify(c.hold);
 const trial=A.quote(c,items);assert.equal(G.MAIN-G.used(c.bin('main')),38);
 assert.deepEqual(trial.fit.map(q=>q.id),['cargo']);assert.deepEqual(trial.miss.map(q=>q.id),['canvas']);
 assert.equal(h.model.hoist(r,[0,1]),false);
 const preview=c.previewCompact('main');assert.ok(preview);assert.equal(JSON.stringify(c.hold),before);
 assert.equal(A.quote(c,items,preview.bins).miss.length,0);
 assert.ok(h.model.hoist(r,[0]));h.step(3);
 assert.equal(G.MAIN-G.used(c.bin('main')),36);assert.equal(h.model.hoist(r,[1]),false);
 const after=c.previewCompact('main');assert.ok(c.compact());assert.deepEqual(c.hold.bins,after.bins);
 assert.ok(h.model.hoist(r,[1]));h.step(3);assert.equal(c.count('canvas'),initialCanvas+1);
});
test('two containers with room for three each cannot take a single six-round crate',()=>{
 const h=harness({ammo:125}),c=h.cargo;
 const powder=c.bin('powder'),main=c.bin('main');
 for(let i=0;i<powder.length;i+=2)powder[i]={id:'ammo',value:i<4?61:64};
 for(let i=0;i<main.length;i++)if(c.owner(i)<0)main[i]={id:'seeds'};
 assert.ok(c.restore());const r=h.arrive();
 assert.equal(c.bin('powder').filter(q=>q?.value===61).length,2);
 assert.equal(h.model.hoist(r,[1]),false);
 assert.equal(r.salvage.slots[1].taken,false);
});
test('a dynamic wreck contains exactly one existing fixture, with no extra outdoor nodes or coins',()=>{
 for(const [id,extra,expected] of [[2,{},['cargo',11,'silk']],[3,{},['captain',5,'pearl']],[4,{kind:'skeleton'},['gun',9,'cargo']],
    [5,{kind:'skeleton',site:'skeleton-sea',squad:{count:3},ordinal:1},['gun',9,'bell']]]){
  const h=harness(),r=h.arrive(id,'sunk',extra),site=h.model.diveSite(r);
  const nodes=Dive.deposits(site);assert.equal(nodes.length,1);
  const q=nodes[0];assert.deepEqual([q.room,q.id,q.key],expected);
  assert.ok(q.fixture);assert.ok(q.time>0);assert.equal(q.n,1);
  assert.equal(h.model.beginDive({...site,prize:{...site.prize,n:99}}),null);
  const job=h.model.beginDive(site);assert.ok(job);assert.equal(h.model.beginDive(site),null);
  assert.equal(h.model.returnDive(job,[]),null);assert.ok(h.model.diveSite(r));
  const next=h.model.beginDive(site);assert.equal(h.model.returnDive(job,[q]),null);
  assert.equal(h.model.returnDive(next,[q,q]),null);
  const retry=h.model.beginDive(site);assert.ok(h.model.returnDive(retry,[q]));
  assert.equal(h.model.returnDive(retry,[q]),null);assert.equal(h.model.diveSite(r),null);
  assert.equal(h.cargo.count(q.key),1);assert.equal(h.ports.state.gold,37);
  if(q.key==='bell')assert.equal(r.salvage.slots[2].bin,'main');
 }
});
test('post-battle searches have double reach inside the correct room only',()=>{
 const h=harness(),r=h.arrive(),site=h.model.diveSite(r);
 const normal=Dive.deposits({id:'wreck-1',kind:'wreck'}).find(q=>q.fixture);
 assert.equal(Dive.radius(normal),91);
 for(const [gap,room,within] of [[142,'cargo',true],[192,'cargo',false],[142,null,false]]){
  const d=Dive.create();assert.ok(d.start(site,{id:5,name:'水手'}));d.update(Dive.transition);
  const s=d.state,q=s.nodes[0];assert.equal(Dive.radius(q),2*Dive.radius(normal));
  Object.assign(s.captain,{x:q.x-gap,y:q.y});s.room=room;
  d.update(.015);assert.equal(q.work>0,within);
 }
});
test('loss, invalid catch or a changed hold never touches earlier receipts or later retries',()=>{
 const h=harness(),m=h.model,r=h.arrive();m.hoist(r,[0]);h.step(4);
 const site=m.diveSite(r),q=Dive.deposits(site)[0],job=m.beginDive(site);
 h.cargo.compact();assert.equal(m.returnDive(job,[q]),null);assert.equal(h.cargo.count('silk'),0);
 assert.equal(m.returnDive(m.beginDive(site),[{...q,id:9}]),null);
 assert.ok(m.diveSite(r));assert.equal(h.cargo.count('timber'),16);
 assert.deepEqual(A.remaining(r).map(q=>q.slot),[1,2]);
});
test('monster victories only, no synthetic hull, no cabin, no double claim on the same passage',()=>{
 for(const kind of ['kraken','giant']){
  const h=harness(),m=h.model,where={north:550,east:60};
  const k=kind==='kraken'?{result:'escaped',alive:0}:{result:'defeated',run:{hit:where}};
  for(const patch of [{scripted:true},{practice:true},{active:true},{result:'lost'},{result:'evaded'},kind==='kraken'?{alive:2}:{run:null}]){
   assert.equal(m.monster(kind,{...k,...patch},where),false);
  }
  h.journal.record('胜利','combat');assert.ok(m.monster(kind,k,where));
  const r=m.list()[0];assert.deepEqual(h.duel.history,[]);assert.equal(r.wreck,undefined);
  assert.equal(A.remaining(r,'surface').length,2);assert.equal(A.remaining(r,'cabin').length,0);
  assert.equal(m.diveSite(r),null);assert.equal(m.beginDive({prize:{worldId:r.worldId}}),null);
  assert.ok(m.hoist(r,[0,1]));h.step(4);assert.equal(A.remaining(r).length,0);
  assert.equal(m.monster(kind,k,where),false);assert.match(h.journal.state.days[0].events[0].text,/2 \/ 2/);
  if(kind==='kraken'){
   assert.equal(r.salvage.slots[0].bin,'main');assert.equal(h.cargo.count('krakenArm'),1);
   assert.equal(h.cargo.count('shrimp'),0);
  }else{
   assert.equal(h.cargo.count('sharkMeat'),1);assert.equal(h.cargo.count('raw'),0);
  }
  h.voyage.state.flotsam=structuredClone(h.voyage.state.flotsam);m.restore();
  assert.equal(m.monster(kind,k,where),false);assert.equal(m.hoist(m.list()[0],[0]),false);
 }
});
test('departure restore is a single timeline. Old, corrupt and duplicate records are quarantined',()=>{
 const h=harness(),r=h.arrive(),m=h.model;
 assert.ok(m.hoist(r,[0]));h.step(3);const snap=structuredClone({records:h.duel.history,hold:h.cargo.hold});
 assert.ok(m.hoist(r,[1]));h.step(3);assert.equal(h.cargo.count('ammo'),64);
 h.duel.history.splice(0,1,...snap.records);h.life.state.hold=snap.hold;h.cargo.restore();m.restore();
 const old=m.list()[0];assert.equal(h.cargo.count('ammo'),58);assert.equal(h.cargo.count('timber'),16);
 assert.equal(m.hoist(old,[0]),false);assert.equal(m.hoist(r,[1]),false);assert.equal(m.hoist(old,[1]),true);
 m.restore();assert.equal(m.ticket,null);h.step(6);assert.equal(h.cargo.count('ammo'),58);
 for(const damage of [r=>delete r.salvage,r=>delete r.wreck,r=>r.salvage.v=8,r=>r.worldId='test-3',
    r=>r.salvage.slots[1].id='gold',r=>r.salvage.slots[1].n=999,r=>r.salvage.slots[1].taken='false',
    r=>r.salvage.slots[1].slot=2,r=>r.wreck.north=NaN]){
  const changed=structuredClone(old);damage(changed);assert.deepEqual(A.recoverable([changed]),[]);
 }
 assert.deepEqual(A.recoverable([r,old]),[]);assert.deepEqual(A.recoverable([{},null,old]),[old]);
});
