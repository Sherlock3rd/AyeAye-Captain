const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../src/deck-passage.js'),W=require('../src/deck-world.js'),V=require('../src/deck-voyage.js');
const Motion=require('../src/deck-motion.js'),Trade=require('../src/deck-trade.js');
function fixture(ids=[],random=()=>.1){
 const motion={state:{north:0,east:0,heading:0,speed:0},setSea(){}},events=[],journal={state:{target:null},record:t=>events.push(t)};
 const life={state:{stock:{water:190,timber:0,ammo:0}},cargo:{room:k=>({water:192,timber:160,ammo:320})[k]-life.state.stock[k]},change(k,q){this.state.stock[k]+=q;return true}};
 const missions=ids.map(id=>({id,status:'active',ready:false}));
 const ports={state:{phase:'sailing',gold:0},ready:id=>missions.find(m=>m.id===id).ready,inBattle:()=>false,sinking:()=>false,contracts:()=>missions};
 const voyage=V.create({motion,duel:{all:[],history:[],encounterAt:()=>false},random});
 const orders={state:{},issue:k=>{if(k==='anchor')motion.state.anchored=true;}};
 const r=A.create({motion,life,ports,journal,voyage,orders,random});
 const move=(p,speed=0)=>{Object.assign(motion.state,{north:p.north,east:p.east,speed});r.update()};
 const aim=p=>{assert.equal(r.restriction(p),'',p.name);assert.equal(r.commit(p),true);motion.state.anchored=false;};
 return {motion,ports,missions,r,life,move,aim,events,voyage,journal};
}
test('28 real islands, 35 fairways, two open seas and a reachable eastern landfall from every branch',()=>{
 assert.equal(A.nodes.length,28);assert.equal(A.links.length,35);assert.equal(A.crossings.length,2);
 assert.equal(new Set(A.nodes.map(n=>n.id)).size,28);
 assert.equal(A.stages.length,17);
 assert.ok(A.nodes.every(p=>p.stage===0||A.connections.some(e=>e.to===p)));
 assert.ok(A.nodes.every(p=>p.stage===16||A.connections.some(e=>e.from===p)));
 assert.ok(A.currents.length>4);
 for(const n of A.nodes){
  const {x,y}=W.project(n);assert.ok(W.dist(n,A.world(x,y))<1e-7);
  assert.ok(y<A.extent.top&&y>A.extent.bottom);
  assert.ok(W.obstacles().every(q=>W.dist(q,n)>q.r+270),n.name);
  assert.ok(Trade.places.some(p=>p.id===n.id&&W.dist(n,p)<.01),n.name);
 }
 for(const e of A.links){
  assert.ok(A.project(e.to).x>A.project(e.from).x);
  assert.equal(e.to.stage,e.from.stage+1);
  assert.ok(e.distance<=17000);
  assert.ok(e.sites.length);
  for(const p of e.sites)assert.ok(!A.byId(p.id)&&W.obstacles().every(q=>W.dist(q,p)>q.r+270));
  for(const t of [0,.33,.99,1])assert.ok(Math.abs(A.along(A.point(e.from,e.to,t),e.from,e.to)-t)<.000001);
 }
 assert.deepEqual(new Set(A.sites.map(p=>p.kind)),new Set(['fish','strait','hunt','harvest','wreck','ruin']));
 assert.equal(A.sites.filter(A.divable).length,87);
 assert.equal(new Set(A.sites.map(p=>p.name)).size,A.sites.length);
});
test('a variable number of stops sits on both sides of each fairway, clear of land, eddies and other stops',()=>{
 const stops=A.sites.filter(p=>A.divable(p)||p.kind==='fish');
 assert.equal(stops.length,116);
 assert.equal(new Set(stops.map(s=>s.id)).size,116);
 const counts=A.links.map(e=>e.sites.filter(p=>stops.includes(p)).length);
 assert.deepEqual([...new Set(counts)].sort(),[2,3,4,5,6]);
 assert.deepEqual(counts.slice(0,4),[3,5,2,6]);
 assert.ok(counts.filter(n=>n!==4).length>20);
 for(const e of A.links){
  const from=e.from,to=e.to,visits=e.sites.filter(p=>stops.includes(p));
  assert.ok(visits.length>=2&&visits.length<=6);
  const sides=new Set();
  for(const p of visits){
   const t=A.along(p,from,to),axis=A.point(from,to,t);
   assert.ok(t>0&&t<1,p.name);
   assert.equal(A.sourceOf(p.id),e);
   const offset=W.dist(axis,p);
   assert.ok(offset>0&&offset+360<A.radius,p.name+' must allow room to stop');
   sides.add(Math.sign((p.east-axis.east)*(to.north-from.north)-(p.north-axis.north)*(to.east-from.east)));
   const {x,y}=W.project(p);
   assert.ok(x>A.extent.left+p.r&&x<A.extent.right-p.r&&y>A.extent.bottom+p.r&&y<A.extent.top-p.r);
   assert.ok(W.obstacles().every(q=>W.dist(q,p)>q.r+p.r),p.name+' on land');
   assert.ok(A.currents.every(q=>W.dist(q,p)>q.r+302+360),p.name+' in current');
   assert.ok(stops.every(q=>p===q||W.dist(q,p)>q.r+p.r),p.name+' overlaps another stop');
  }
  assert.deepEqual(sides,new Set([-1,1]),e.id);
  for(const back of [false,true]){
   const {r,aim,move,ports}=fixture();
   const signed=new Set(visits.filter(A.divable).map(p=>p.id));
   ports.expeditions={pending:id=>signed.has(id)};
   const [a,b]=back?[to,from]:[from,to];
   r.state.path=back?[b.id,a.id]:[a.id];r.state.stage=a.stage;
   move(a);
   for(const p of visits.slice().sort((p,q)=>A.along(p,a,b)-A.along(q,a,b))){
    aim(p);move(p);assert.equal(r.siteHere(),p);assert.equal(r.goal(),b);
    assert.equal(r.state.edge,'');assert.equal(r.state.leg.serial,1);
   }
  }
 }
 assert.deepEqual(A.links[0].sites.slice(-3),[W.targets.fish,W.targets.gate,W.targets.pirate]);
});
test('first fishery and survey commission are at mid-passage on opposite banks',()=>{
 const e=A.links[0],fish=W.targets.fish,ruin=A.siteById('ruin-0');
 const u=e.track.nearest(fish),v=e.track.nearest(ruin);
 assert.ok(Math.abs(u.t-.5)<1e-6&&Math.abs(v.t-.5)<.035);
 assert.ok(u.side*v.side<0&&W.dist(ruin,fish)>fish.r+ruin.r);
 const {r,motion,journal,aim}=fixture();
 const miles=r.remaining(fish);
 assert.ok(miles>W.dist(e.from,fish)&&Math.abs(miles/e.distance-.5)<.02);
 assert.ok(Motion.nauticalMiles(miles)>.42&&Motion.nauticalMiles(miles)<.46);
 assert.equal(fish.r,650);
 aim(e.to);journal.state.target=e.to;
 const start=r.remaining(e.to);
 assert.ok(Math.abs(e.distance-start)<5);
 for(const t of [.1,.4,.6,.85]){
  Object.assign(motion.state,e.track.at(t));
  assert.ok(Math.abs(r.remaining(e.to)-start*(1-t))<30);
  assert.ok(e.track.nearest(r.ahead(e.to)).t>t);
 }
});
test('short runs and long sweeps have reversible curved tracks with clearance past real shoals',()=>{
 const F=require('../src/deck-fairway.js');
 let before=0,after=0,bends=0,shallow=0,wide=0;
 for(const e of A.links){
  const {from,to,track}=e;
  before+=e.rationBasis;after+=e.distance;
  assert.ok(e.distance>e.rationBasis&&e.distance>W.dist(from,to),e.id);
  const chord=F.path([from,to]);
  const bow=track.points.map(p=>chord.nearest(p).side);
  const depth=Math.max(...bow.map(Math.abs));
  if(depth<500)shallow++;
  if(depth>2300)wide++;
  assert.ok(depth>100,e.id);
  if(Math.min(...bow)<-140&&Math.max(...bow)>140)bends++;
  for(const t of [.13,.37,.5,.89]){
   const mark=A.point(from,to,t,600);
   assert.ok(W.dist(mark,A.point(to,from,1-t,-600))<.001,e.id);
   assert.ok(Math.abs(A.along(mark,to,from)+A.along(mark,from,to)-1)<1e-6);
  }
  for(const rock of W.shoals)assert.ok(track.nearest(rock).gap>rock.r+350,e.id+' '+rock.id);
  for(const c of A.currents)assert.ok(track.nearest(c).gap>c.r+290,e.id+' '+c.id);
 }
 // Compare only like-for-like island pairs. New transfer legs are
 // provisioned from their original chord before the chart was extended.
 const previous=new Map(A.sites.map(p=>A.previousRoute(p.id,4)).filter(Boolean).map(e=>[e.id,e]));
 assert.equal(previous.size,29);
 const oldDistance=[...previous.values()].reduce((sum,{from,to})=>sum+W.dist(W.former.get(from.id),W.former.get(to.id)),0);
 assert.ok(after>before&&after>oldDistance*1.25);assert.ok(bends>=8);
 const earlier=A.links.filter(e=>!e.from.gateway&&!e.to.gateway);
 assert.equal(earlier.length,21);
 for(const e of earlier)assert.ok(e.distance>e.rationBasis);
 assert.ok(shallow>=4&&wide>=6);
 const miles=A.links.map(e=>e.distance);
 assert.ok(Math.max(...miles)>1.9*Math.min(...miles));
 assert.ok(W.shoals.length>=12);
 for(const rock of W.shoals){
  assert.ok(W.obstacles().includes(rock));
  assert.ok(A.links.some(e=>F.path([e.from,e.to]).nearest(rock).gap<1));
 }
});
test('currents hold a manual helm and combat inside a branch, only outer boundaries are windless',()=>{
 const {motion,r,ports,move,aim}=fixture();
 const direct=A.links[0],south=A.links[1];
 assert.match(r.restriction(A.world(400,A.extent.top+20)),/无风/);
 assert.match(r.restriction(A.world(A.extent.right+20,3)),/无风/);
 assert.match(r.restriction(A.stages[8][1]),/相连/);
 aim(direct.to);move(A.point(direct.from,direct.to,.4),12);
 assert.match(r.restriction(south.to),/海流/);
 ports.inBattle=()=>true;move(south.to,15);
 assert.match(r.state.edge,/海流/);
 r.update(0);assert.match(r.state.edge,/海流/);
 const pos=motion.state;
 assert.ok(W.dist(A.point(direct.from,direct.to,r.progress()),pos)<=A.radius+.001);
 assert.equal(r.state.stage,0);
 move(A.world(-4090,0));assert.match(r.state.edge,/无风/);
 ports.inBattle=()=>false;move(A.point(direct.from,direct.to,.9),10);
 assert.equal(r.state.edge,'');assert.equal(r.state.stage,0);
});
test('a fixed trail prevents shortcutting and never pays out a second time',()=>{
 const {r,life,aim,move,ports,motion}=fixture();
 const first=A.links[1].to,second=A.links.find(e=>e.from===first).to;
 aim(first);move(first,6);assert.equal(r.state.stage,0);
 move(first);assert.equal(r.current(),first);assert.equal(motion.state.anchored,true);
 assert.deepEqual(life.state.stock,{ammo:50,timber:10,water:192});
 aim(second);move(second);assert.deepEqual(r.state.path,['a',first.id,second.id]);
 const supplies={...life.state.stock};
 aim(first);assert.equal(r.west(),true);move(first);
 assert.deepEqual(life.state.stock,supplies);assert.equal(r.current(),first);
 aim(W.ports[0]);move(W.ports[0]);assert.equal(r.dockable(),'a');assert.equal(r.state.stage,1);
 ports.state.docked='a';r.update();assert.deepEqual(r.state.path,['a']);assert.equal(r.state.leg,null);
});
test('each visible vortex has a physical barrier, but all courses and their stopping sites remain clear',()=>{
 for(const c of A.currents)for(const e of A.links){
  const nearest=A.point(e.from,e.to,A.along(c,e.from,e.to));
  assert.ok(W.dist(nearest,c)>c.r+360,e.id);
  for(const s of e.sites)assert.ok(W.dist(s,c)>c.r+360,s.name);
 }
 const {r,motion,aim,move}=fixture(),e=A.links[0],c=A.currents[0];
 aim(e.to);
 const mid=A.point(e.from,e.to,A.along(c,e.from,e.to));
 move(A.point(mid,c,(W.dist(mid,c)-c.r-40)/W.dist(mid,c)),13);
 assert.match(r.state.edge,/海流/);assert.ok(W.dist(motion.state,c)>=c.r+91);
 const d=W.dist(motion.state,mid);r.update(.2);
 assert.ok(W.dist(motion.state,mid)<d);
 motion.state.anchored=true;const held={...motion.state};r.update(.2);assert.deepEqual(motion.state,held);
});
test('unmet contract patrols no longer occupy slots after reaching the destination port',()=>{
 const {ports,aim,move,r,voyage}=fixture(['fish']);
 aim(W.targets.fish);move(W.targets.fish);ports.contracts()[0].ready=true;
 const guard=voyage.guard(1);assert.ok(guard);aim(W.ports[1]);
 assert.equal(guard.status,'patrol');
 ports.state.docked='b';r.update();
 assert.equal(guard.status,'resolved');
});
test('the first dive uses a temporary, collision-free stop before the fishery; an empty dive cannot unlock fishing',()=>{
 const {r,missions,aim,move}=fixture(['fish']);
 const p=A.firstDive,e=A.links[0];
 assert.equal(A.siteById(p.id),p);assert.equal(A.sourceOf(p.id),e);
 assert.ok(!A.sites.includes(p));assert.ok(!r.stops(e).includes(p));
 assert.equal(r.firstSalvage(),null);assert.ok(!r.charted(p));assert.ok(!r.commit(p));
 assert.ok(A.along(p,e.from,e.to)<A.along(W.targets.fish,e.from,e.to));
 for(const q of [...e.sites,...A.currents,...W.obstacles()])assert.ok(W.dist(p,q)>p.r+q.r,q.name||q.id);
 missions[0].firstSalvage=true;
 assert.equal(r.firstSalvage(),'pending');assert.ok(r.charted(p));assert.ok(r.stops(e).includes(p));
 assert.deepEqual(r.choices(),[p]);assert.match(r.restriction(W.targets.fish),/先去银鳞浅滩/);
 aim(p);move(p);assert.equal(r.siteHere(),p);assert.ok(r.pending());
 r.state.salvage[p.id]=[];r.state.salvage['harvest-0']=[0];
 assert.deepEqual(r.choices(),[p]);assert.equal(r.firstSalvage(),'pending');
 r.state.salvage[p.id]=[1];assert.equal(r.firstSalvage(),'done','the companion’s jade is enough');
 assert.ok(!r.charted(p));assert.ok(!r.stops(e).includes(p));assert.equal(r.siteHere(),null);
 assert.equal(r.commit(p),false);assert.deepEqual(r.choices(),[W.targets.fish]);
 aim(W.targets.fish);move(W.targets.fish);assert.equal(r.siteHere().id,'fishing');
 assert.equal(r.state.leg.serial,1);missions[0].ready=true;assert.deepEqual(r.choices(),[W.ports[1]]);
});
test('fish to port is one course with a through-strait, not a gate waypoint',()=>{
 const {r,ports,missions,aim,move,events}=fixture(['fish']);
 assert.deepEqual(r.choices(),[W.targets.fish]);aim(W.targets.fish);move(W.targets.fish);
 assert.equal(r.siteHere().id,'fishing');assert.equal(r.pending(),true);assert.equal(r.state.stage,0);
 assert.match(r.restriction(W.ports[1]),/委托/);
 missions[0].ready=true;assert.deepEqual(r.choices(),[W.ports[1]]);
 aim(W.ports[1]);move(W.targets.gate,14);move(W.targets.gate,12);
 assert.equal(r.state.leg.serial,1);assert.equal(r.goal().id,'b');assert.equal(r.state.stage,0);
 assert.equal(events.filter(s=>s.includes('通过双灯海峡')).length,1);
 move(W.ports[1]);assert.equal(r.dockable(),'b');
 ports.state.docked='b';r.update();assert.equal(r.state.stage,1);assert.deepEqual(r.state.path,['a','b']);
});
test('parallel fish and pirate jobs use their actual sites regardless of acceptance order',()=>{
 for(const order of [['fish','pirates'],['pirates','fish']]){
  const {missions,r,aim,move}=fixture(order);
  aim(W.targets.fish);move(W.targets.fish);missions.find(m=>m.id==='fish').ready=true;
  assert.deepEqual(r.choices(),[W.targets.pirate]);aim(W.targets.pirate);move(W.targets.pirate);
  assert.equal(r.pending(),true);missions.splice(missions.findIndex(m=>m.id==='pirates'),1);
  assert.deepEqual(r.choices(),[W.ports[1]]);
 }
});
test('optional dive stops keep their destination and the same encounter roll',()=>{
 let draws=0;const {r,move,aim,ports}=fixture([],()=>{draws++;return .08});
 const route=A.links[1];
 const stops=route.sites.filter(p=>p.kind!=='strait').sort((a,b)=>A.along(a,route.from,route.to)-A.along(b,route.from,route.to));
 const signed=new Set(stops.filter(A.divable).map(p=>p.id));
 ports.expeditions={pending:id=>signed.has(id)};
 for(const p of stops){aim(p);move(p);assert.equal(r.siteHere().id,p.id);assert.equal(r.state.leg.serial,1);assert.equal(r.goal(),route.to);}
 assert.equal(draws,0);assert.equal(r.state.leg.kraken,false);
 aim(route.to);move(route.to);
 while(r.state.stage<8){
  const p=r.next().find(n=>n.stage>r.state.stage);
  aim(p);move(p);assert.equal(draws,0);
 }
 const next=r.available().find(e=>e.to.stage===9);
 aim(next.to);move(A.point(next.from,next.to,.32),7);aim(next.to);
 assert.equal(draws,1);assert.ok(r.state.leg.kraken);
 r.state.leg.krakenSeen=true;aim(next.to);assert.ok(r.state.leg.krakenSeen);assert.equal(draws,1);
});
test('danger and finite ambush budgets rise eastwards and do not grow while waiting',()=>{
 const {r,voyage,aim,move,ports}=fixture();
 const counts=[];
 while(r.current().stage<16){
  const from=r.current(),to=r.next().find(n=>n.stage>from.stage);
  aim(to);
  const e=r.active(),serial=r.state.leg.serial;
  assert.equal(e.danger,[0,1,2,3,4,4,4,4,4,5,6,7,7,7,7,7,8][to.stage]);
  for(let i=0;i<19;i++){
   move(A.point(from,to,(i+1)*.05),14);
   for(const ship of voyage.state.ships)ship.status='resolved';
  }
  assert.equal(voyage.state.ships.filter(s=>s.passage===serial).length,e.enemies,e.id);
  counts.push(e.enemies);move(to);
  if(!to.boat){ports.state.docked=to.id;r.update();ports.state.docked=null;}
 }
 const spare=fixture();spare.voyage.state.chance=1;
 spare.move(W.lane(1950,-500),9);spare.voyage.update(600);
 assert.ok(!spare.voyage.state.ships.some(q=>!q.guard));
 assert.deepEqual(counts,[1,1,3,2,2,2,2,2,3,3,4,4,2,4,4,4]); // the third crossing is the fixed fleet
});
test('each sentry slot can deploy from either end of every channel without spawning inside land or a harbor',()=>{
 for(const e of A.connections)for(const back of [false,true]){
  const {move,aim,r,voyage}=fixture();
  const [a,b]=back?[e.to,e.from]:[e.from,e.to];
  r.state.path=back?[b.id,a.id]:[a.id];r.state.stage=a.stage;
  move(a);aim(b);
  for(let step=1;step<=19;step++){
   move(A.point(a,b,step/20),14);
   for(const q of voyage.state.ships)q.status='resolved';
  }
  const guards=voyage.state.ships;
  assert.equal(guards.length,e.enemies,a.id+' to '+b.id);
  for(const q of guards){
   assert.ok(q.guard&&q.danger===e.danger);
   assert.ok(W.obstacles().every(n=>W.dist(n,q)>n.r+240));
   assert.ok(W.ports.every(n=>W.dist(n,q)>W.harborRadius+260));
  }
 }
});
test('hunt patrols enter from beyond sight and reach the anchorage under their own power',()=>{
 const p=W.targets.pirate,motion={state:{...p,heading:0},setSea(){}},duel={all:[],history:[],encounterAt(){return false}};
 const v=V.create({motion,duel,random:()=>.25});v.state.chance=0;
 const ship=v.spawn(p);assert.ok(ship&&W.dist(ship,p)>=6000);ship.rendezvous=p;
 for(let t=0;t<650&&W.dist(ship,p)>1250;t+=.25)v.update(.25);
 assert.ok(W.dist(ship,p)<=1250);assert.ok(ship.warned);
});
