'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../src/deck-salvage.js'),Cargo=require('../src/deck-cargo.js');
const G=require('../src/deck-stowage.js'),Dive=require('../src/deck-dive.js');
function harness(stock={timber:12,ammo:58}){
 const life={state:{day:1,ledger:[],stock:{...stock},seconds:3600}};
 life.cargo=Cargo.create(life.state);
 const duel={all:[],history:[]},voyage={state:{ships:[]}},motion={state:{north:0,east:0,heading:0,speed:0,anchored:true,time:0}};
 const notices=[],ports={state:{phase:'sailing',gold:37}},flood={},journal={state:{days:[{day:1,events:[]}],target:null},
  passage:{state:{leg:{serial:8,krakenSeen:true,giantSeen:true}}},record(text,kind){this.state.days[0].events.push({text,kind});},
  visitWreck(r,kind){this.state.target={id:'salvage-'+r.worldId,wreck:kind};return true;},cancel(){this.state.target=null;},
  select(t){this.state.target=t;return true;}};
 const orders={state:{},planned:()=>({anchor:motion.state.anchored,sail:0}),issue:(id)=>{if(id==='anchor')motion.state.anchored=true;return true;}};
 let enabled=true;
 const model=A.create({duel,voyage,life,motion,ports,flood,journal,orders,zone:'skeleton-sea',enabled:()=>enabled,
  emit:(type,p)=>notices.push([type,p])});
 const ship=(n=2,result='sunk',extra={})=>{
  const worldId=extra.id||'gate-'+n,foe={name:'赤隼号',ordinal:extra.ordinal,squad:extra.squad};
  const r={worldId,result,site:extra.site};
  if(result==='sunk'&&!extra.noHull)r.wreck={north:extra.distance??100,east:0,heading:14,kind:extra.kind};
  if(!extra.detached)voyage.state.ships.push({id:worldId,status:'engaged'});
  duel.history.push(r);model.note(r,{foe,practice:!!extra.practice});return r;
 };
 const step=t=>{motion.state.time+=t;model.tick(t);};
 const arrive=(...args)=>{const r=ship(...args);step(.04);return r;};
 return {model,duel,voyage,life,cargo:life.cargo,s:motion.state,orders,ports,flood,journal,notices,step,ship,arrive,
  enable:e=>enabled=e};
}
test('only sunk voyage hulls qualify, including mixed outcomes. Group waits for later hulls',()=>{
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
test('distinct real-distance cutoffs on either side of the gun and dive radii',()=>{
 const h=harness(),a=h.arrive(),m=h.model;
 assert.equal(A.range,.036*5.4*3600);assert.equal(A.gunRange,.045*5.4*3600);
 for(const kind of ['surface','cabin']){
  a.wreck.north=A.limit(kind);assert.equal(m.reason(a,kind),'');
  a.wreck.north+=.001;assert.ok(m.reason(a,kind));
 }
 a.wreck.north=735;assert.equal(m.beginDive(m.diveSite(a)),null);assert.ok(m.hoist(a,[0]));
 m.cancel();h.s.speed=.7;assert.equal(m.hoist(a,[0]),false);
 h.s.speed=.699;h.s.anchored=false;assert.ok(m.reason(a));
 h.s.anchored=true;h.orders.state.anchor='weigh';assert.ok(m.reason(a));h.orders.state.anchor=null;
 h.journal.state.target={id:'b'};assert.ok(m.reason(a));assert.ok(m.steer(a,'cabin'));
 h.s.north=100;h.journal.state.target=null;h.step(1);assert.equal(m.arrival,null);assert.ok(m.resume());assert.equal(h.journal.state.target.id,'b');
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
 for(const cut of [h=>h.model.cancel(),h=>h.flood.sinking=true,h=>h.s.vortex=true,h=>h.s.anchored=false,h=>h.s.speed=.7,
    h=>h.s.north=5000,h=>h.orders.state.anchor='weigh',h=>h.ports.state.phase='approaching',h=>h.journal.state.target={id:'a'},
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
  if(kind==='kraken')assert.equal(r.salvage.slots[0].bin,'main');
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
