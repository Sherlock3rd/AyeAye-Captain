const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../src/deck-passage.js'),E=require('../src/deck-expeditions.js'),D=require('../src/deck-dive.js');
function trail(p){
 const e=A.connections.find(e=>e.to===p);
 return e?[...trail(e.from),p.id]:[p.id];
}
function setup(e=A.links[0],back=false){
 const from=back?e.to:e.from,to=back?e.from:e.to;
 const motion={state:{north:from.north,east:from.east,anchored:true,speed:0}},events=[];
 const life={state:{day:5,catchEvents:[],catchSerial:0}},journal={state:{target:null},record:line=>events.push(line)};
 const ports={state:{phase:'sailing',gold:200},contracts:()=>[],market:()=>r.current(),inBattle:()=>false,sinking:()=>false};
 const orders={issue:k=>{if(k==='anchor')motion.state.anchored=true;}};
 const r=A.create({motion,life,ports,journal,orders});
 Object.assign(r.state,{path:back?[...trail(to),from.id]:trail(from),stage:from.stage});
 const j=ports.expeditions=E.create({ports,passage:r,life,motion,journal,access:()=>motion.state.anchored});
 function land(){
  assert.equal(r.commit(to),true);
  Object.assign(motion.state,{north:to.north,east:to.east,anchored:true});
  ports.state.docked=to.boat?null:to.id;r.update();
  assert.equal(r.current(),to);
 }
 function fish(p,changes={}){
  life.state.catchEvents.push({fish:true,north:p.north,east:p.east,anchored:true,source:'crew',...changes,serial:++life.state.catchSerial});
  j.tick();
 }
 return {r,j,motion,life,ports,journal,events,from,to,land,fish};
}
test('the bell patrol must be sunk in one passage and repeat visits cannot collect another reward',()=>{
 const {j,r,land,ports,to}=setup(A.haunted),id=A.zone.id;
 assert.ok(j.accept(id));assert.equal(j.next(),A.zone);
 assert.ok(r.commit(A.zone));assert.equal(r.goal(),to);
 r.state.leg.raid={sunk:2};j.tick();assert.equal(j.progress(id),0);
 r.state.leg.raid={site:id,sunk:2};j.tick();j.tick();
 assert.equal(j.progress(id),2);assert.equal(j.ready(id),false);
 assert.ok(j.report(id).includes('2 / 3'));assert.equal(j.claim(id),false);
 r.state.leg.raid={site:id,sunk:1};j.tick();assert.equal(j.progress(id),1);
 r.state.leg.raid.sunk=3;j.tick();assert.ok(j.ready(id));assert.equal(j.claim(id),false);
 land();assert.ok(j.claim(id));assert.equal(ports.state.gold,460);
 assert.equal(j.claim(id),false);assert.equal(j.accept(id),false);
 assert.ok(E.valid(JSON.parse(JSON.stringify(r.state.jobs))));
});
test('Each passage offers one named commission per stop in both directions, paid only at the opposite island',()=>{
 assert.equal(E.catalogue.size,117);
 assert.equal(new Set([...E.catalogue.values()].map(q=>q.title)).size,E.catalogue.size);
 for(const e of A.connections)for(const back of [false,true]){
  const {j,r,to,from,ports,land,fish}=setup(e,back),route=j.local().find(q=>q.route===e);
  const stops=e.sites.filter(p=>A.divable(p)||p.kind==='fish');
  if(e===A.haunted)stops.push(A.zone);
  assert.equal(route.to,to);assert.equal(route.offers.length,stops.length);
  assert.deepEqual(new Set(route.offers.map(q=>q.id)),new Set(stops.map(p=>p.id)));
  let distance=-1,total=0;
  for(const q of route.offers){
   const t=A.along(q.site,from,to);
   assert.ok(t>distance&&t<1);distance=t;
   assert.equal(q.route,e);assert.equal(A.sourceOf(q.id),e);assert.ok(q.need>0&&q.reward>0);
   assert.equal(r.charted(q.site),!A.divable(q.site),'only fisheries start visible');
   if(A.divable(q.site))assert.ok(!r.choices().includes(q.site));
   assert.ok(j.accept(q.id));assert.ok(r.charted(q.site));assert.equal(j.target(q.id),to);assert.ok(j.pending(q.id));
   assert.equal(j.accept(q.id),false);
   total+=q.reward;
  }
  assert.equal(j.next(),route.offers[0].site);
  assert.equal(j.assignments().length,stops.length);
  for(const q of route.offers){
   assert.ok(r.choices().includes(q.site));assert.ok(r.commit(q.site));
   r.state.stop=q.id;
   if(q.site.kind==='fish'){
    for(let k=0;k<q.need;k++)fish(q.site);
   }else if(q.site===A.zone){
    r.state.leg.raid={site:q.id,sunk:q.need};j.tick();
   }else{
    r.state.salvage[q.id]=q.targets.slice(0,q.need-1);
    assert.equal(r.charted(q.site),true,'unfinished '+q.id);
    r.state.salvage[q.id]=q.targets.slice(0,q.need);
    assert.equal(r.charted(q.site),false,'recovered '+q.id);
    assert.equal(r.choices().includes(q.site),false);
   }
   assert.equal(j.progress(q.id),q.need);assert.ok(j.ready(q.id));assert.equal(j.claim(q.id),false);
  }
  assert.ok(E.valid(r.state.jobs));land();assert.equal(j.deliverable().length,stops.length);
  for(const q of route.offers){
   assert.equal(j.claim(q.id),true);assert.equal(j.claim(q.id),false);
   assert.equal(r.charted(q.site),!A.divable(q.site));assert.equal(j.entry(q.id).paid,5);assert.equal(j.abandon(q.id),false);assert.equal(j.accept(q.id),false);
  }
  assert.equal(ports.state.gold,200+total);assert.equal(j.assignments().length,0);
  assert.ok(E.valid(r.state.jobs));
 }
});
test('dropping an underwater lead removes its target, without losing a partial haul',()=>{
 const {r,j,journal}=setup(),q=E.get('harvest-0');
 assert.equal(A.divable(A.byId('wreck')),false);
 assert.equal(r.charted({id:'wreck'}),true);
 r.state.salvage[q.id]=[q.targets[0]];
 assert.ok(!r.charted(q.site));
 assert.ok(j.accept(q.id));assert.ok(j.pending(q.id));assert.ok(r.charted(q.site));
 journal.state.target=q.site;journal.cancel=()=>{journal.state.target=null;};
 assert.ok(j.abandon(q.id));assert.equal(journal.state.target,null);
 assert.ok(!r.charted(q.site));assert.ok(!r.choices().includes(q.site));
 assert.ok(j.accept(q.id));assert.equal(j.progress(q.id),1);assert.ok(r.charted(q.site));
});
test('Iron Bay contracts defer the Green Ridge branch without losing signed jobs or blocking a stop on the way',()=>{
 const {r,j,ports}=setup();
 const contracts=[];ports.contracts=()=>contracts;ports.ready=()=>false;
 assert.ok(j.accept('ruin-1'));assert.ok(j.accept('fish-1'));assert.ok(j.accept('wreck-0'));
 assert.equal(j.routeNote(),'');assert.match(j.routeNote(true),/铁湾港.*绿脊岛.*2 份.*晨潮港/);
 contracts.push({id:'fish',status:'active'});
 assert.equal(r.contractRoute(),A.links[0]);
 assert.match(j.routeNote(),/已接.*铁湾港.*绿脊岛.*2 份/);
 assert.deepEqual(j.local().map(g=>g.to.id),['b']);
 assert.deepEqual(r.choices().map(p=>p.id),['fishing','wreck-0']);
 assert.equal(j.next().id,'wreck-0');
 contracts.pop();
 assert.equal(j.routeNote(),'');assert.equal(j.assignments().length,3);
 assert.equal(j.pending('ruin-1'),true);assert.ok(r.choices().includes(E.get('ruin-1').site));
});
const swim=require('./dive-actions.cjs');
function completeDive(q,r,j){
 const {id}=q,kind=q.site.kind;
 const model=D.create({settle(items){r.state.salvage[id].push(...items.map(x=>x.id));}});
 const s=model.state;
 let visited=false;
 for(let attempt=0;attempt<3&&!j.ready(id);attempt++){
  assert.ok(model.start(q.site,{id:9,name:'水手'},r.state.salvage[id],q));
  model.update(D.transition+.1);
  const before=j.progress(id);
  assert.ok(s.nodes.some(n=>n.marked),id);
  const goal=D.targets(s).find(n=>n.marked);
  assert.ok(goal&&goal.marked,id);
  if(kind==='wreck'){
   const name=D.rooms[goal.room][0];
   assert.ok(q.objective.includes(name)&&q.objective.includes(goal.fixture),q.id);
   visited=true;
  }
  if(kind==='ruin'){
   assert.ok(goal.gate&&goal.name==='主机关');
   const row=['顺读石刻','倒读石刻','转盘对齐石刻'][Number(q.id.split('-')[1])%3];
   assert.ok(q.objective.includes(row));visited=true;
  }
  swim({model,seconds:48});
  if(kind==='ruin')assert.ok(s.sealCount>0,id);
  assert.equal(j.progress(id),before,'Only returned goods count toward '+id);
  if(model.playing())model.recall();
  model.update(18);assert.ok(!s.emergency,id+' '+s.reason);assert.equal(s.phase,'summary');assert.equal(model.close(),true);
 }
 assert.equal(visited,kind!=='harvest',id);
 assert.ok(j.ready(id),id+' '+q.objective);
 assert.equal(new Set(r.state.salvage[id]).size,r.state.salvage[id].length);
}
test('All 87 dive orders can be completed by following the cabin, mechanism or reef instructions under real dive conditions',()=>{
 for(const q of E.catalogue.values()){
  if(!A.divable(q.site))continue;
  const {r,j}=setup(q.route),id=q.id;
  assert.ok(j.accept(id));r.state.salvage[id]=[];
  const deposits=D.deposits(q.site);
  for(const n of q.targets)assert.ok(deposits[n]&&deposits[n].id===n,q.title);
  completeDive(q,r,j);
 }
});
test('Two-part cabin and mechanism commissions still recognize earlier finds at the same site',()=>{
 for(const id of ['wreck-5','ruin-3','ruin-4'])for(const first of E.get(id).targets){
  const q=E.get(id),{j,r,land}=setup(q.route);
  r.state.salvage[id]=[first];
  assert.ok(j.accept(id));assert.equal(j.progress(id),1);assert.ok(j.pending(id));
  assert.ok(j.abandon(id));assert.ok(j.accept(id));assert.equal(j.progress(id),1);
  completeDive(q,r,j);
  land();assert.ok(j.claim(id));assert.equal(j.claim(id),false);
 }
});
test('Every submerged building has a named job, valid geometry and clear water above its loot',()=>{
 const build=require('../src/deck-dive-landmark.js'),titles=new Set(),styles=new Set();
 const dive=require('../src/deck-dive.js');
 for(const q of E.catalogue.values()){
  if(q.site.kind!=='ruin')continue;
  titles.add(q.title);styles.add(q.landmark);
  const spots=dive.deposits(q.site),side=+q.id.split('-')[1]%2?-1:1;
  assert.ok((spots[11].x-spots[6].x)*side<0,q.site.name+' crate should hang away from the tower');
  for(const n of spots)assert.ok(n.y>70&&n.y<dive.seabed(n.x)-24,q.site.name);
  if(q.landmark==='bell')continue;
  let count=0;
  build((x,z,y,w,d,h,c)=>{
   assert.ok([x,z,y,w,d,h].every(Number.isFinite)&&w>0&&d>0&&h>0&&c,q.site.name);
   assert.ok(z+d/2<0);count++;
  },q.landmark,{a:spots[6].x+side*167,y:-spots[6].y-21,z:-178,side,colors:['a','b','c','d','e']});
  assert.ok(count>0);
 }
 assert.equal(titles.size,29);assert.equal(styles.size,19);
});
test('all 29 reef jobs accept deep samples, mixed depths and old finds, with one payment per job',()=>{
 const fields=Array.from(E.catalogue.values()).filter(q=>q.site.kind==='harvest');
 assert.equal(fields.length,29);
 for(const q of fields){
  const {j,r,land}=setup(q.route),deep=q.targets.filter(id=>id>=12),old=q.targets.filter(id=>id<12);
  assert.ok(old.length>=q.need&&deep.length>=q.need);
  r.state.salvage[q.id]=[deep[0],deep[0]];
  assert.ok(j.accept(q.id));assert.equal(j.progress(q.id),1);
  r.state.salvage[q.id]=old.slice(0,q.need);assert.ok(j.ready(q.id));
  r.state.salvage[q.id]=[deep[0],...old.slice(0,q.need-1)];assert.ok(j.ready(q.id));
  r.state.salvage[q.id]=deep;assert.equal(j.progress(q.id),q.need);assert.ok(j.ready(q.id));
  land();assert.ok(j.claim(q.id));assert.equal(j.claim(q.id),false);
 }
});
test('A sample belongs to its own site, survives re-signing and only counts when safely stored',()=>{
 const {j,r,motion,ports,from}=setup(),id='harvest-0';
 motion.state.anchored=false;assert.equal(j.accept(id),false);motion.state.anchored=true;
 ports.inBattle=()=>true;assert.equal(j.accept(id),false);ports.inBattle=()=>false;
 assert.equal(j.accept('ruin-15'),false);assert.equal(j.accept('gate'),false);
 assert.ok(j.accept(id));assert.equal(j.entry(id).from,from.id);
 r.state.salvage['harvest-8']=[0,2,4,8];assert.equal(j.progress(id),0);
 r.state.salvage[id]=[0,1,3];assert.equal(j.progress(id),1);
 assert.ok(j.abandon(id));assert.ok(j.accept(id));assert.equal(j.progress(id),1);
 r.state.salvage[id].push(2);assert.ok(j.ready(id));assert.equal(j.claim(id),false);
});
test('A fish survey counts each fresh anchored catch, excludes drift and cargo, and ignores other fisheries',()=>{
 const {j,r,fish,life}=setup(),q=E.get('fishing'),p=q.site;
 fish(p);assert.ok(j.accept(q.id));r.state.stop=p.id;
 fish(p,{anchored:false});fish(p,{fish:false});fish(E.get('fish-1').site);
 assert.equal(j.progress(q.id),0);fish(p);j.tick();assert.equal(j.progress(q.id),1);
 assert.equal(j.abandon(q.id),true);assert.equal(j.accept(q.id),true);assert.equal(j.progress(q.id),0);
 fish(p,{source:'captain'});fish(p);fish(p);
 assert.equal(j.progress(q.id),q.need);assert.ok(j.ready(q.id));assert.ok(life.state.catchSerial>q.need);
});
test('An incoming fishing pilot can correct a long stop before the survey watch drops anchor',()=>{
 const {j,r,motion,journal}=setup(A.links[1]),q=E.get('fish-1'),p=q.site;
 assert.ok(j.accept(q.id));assert.ok(r.commit(p));journal.state.target=p;
 Object.assign(motion.state,{north:p.north+460,east:p.east,speed:.3,anchored:false});r.update();
 assert.equal(motion.state.anchored,false);assert.equal(r.state.stop,'');
 motion.state.north=p.north+170;r.update();
 assert.equal(motion.state.anchored,true);assert.equal(r.state.stop,q.id);
});
test('Only valid commission ids, adjacent origins, bounded counts and receipts survive a checkpoint',()=>{
 const row={from:'a',caught:0,serial:24,paid:0};
 assert.ok(E.valid(undefined));assert.ok(E.valid({}));assert.ok(E.valid({'ruin-0':row}));
 for(const book of [[],null,{gate:row},{'wreck-0':{...row,from:'island-4'}},{fishing:{...row,caught:5}},
  {fishing:{...row,serial:-1}},{'harvest-0':{...row,paid:-4}},{fishing:{...row,caught:1.1}}]){
  assert.equal(E.valid(book),false,JSON.stringify(book));
 }
});
test('edition 3 and 4 signatures retain both delivery directions even across a new sea',()=>{
 for(const edition of [3,4]){
  const moved=[...E.catalogue.values()].filter(q=>q.route!==A.previousRoute(q.id,edition));
  assert.equal(moved.length,edition===3?47:37);
  for(const q of moved)for(const back of [false,true]){
   const old=A.previousRoute(q.id,edition),{r,j,from,to,ports,motion}=setup(old,back);
   const item={from:from.id,caught:q.site.kind==='fish'?q.need:0,serial:2,paid:0};
   r.state.jobs[q.id]=item;r.state.salvage[q.id]=q.targets.slice();
   r.state.geography=edition;
   assert.ok(E.valid(r.state.jobs,edition),q.id);
   A.relocate({passage:r.state},from);
   assert.ok(E.valid(r.state.jobs));assert.ok(item.prior);
   assert.ok(j.ready(q.id));assert.equal(j.target(q.id),to);
   // Reaching the original client still requires a valid trail. A retired
   // direct link must not be reintroduced just to cash a signature.
   if(!A.between(from,to))assert.equal(r.commit(to),false);
   assert.equal(j.claim(q.id),false);
   r.state.path=trail(to);r.state.stage=to.stage;
   motion.state.north=to.north;motion.state.east=to.east;
   ports.state.docked=to.boat?null:to.id;
   assert.equal(j.claim(q.id),true);assert.equal(j.claim(q.id),false);
   A.relocate({passage:r.state},to);
   assert.equal(j.claim(q.id),false);assert.equal(item.paid,5);
   const fresh=setup(q.route,back);
   assert.ok(fresh.j.accept(q.id));assert.equal(fresh.j.target(q.id),fresh.to);
  }
 }
});
