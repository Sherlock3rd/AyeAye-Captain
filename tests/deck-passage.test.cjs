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
test('20 real islands, 29 connected links and a reachable eastern landfall from every branch',()=>{
 assert.equal(A.nodes.length,20);assert.equal(A.links.length,29);
 assert.equal(new Set(A.nodes.map(n=>n.id)).size,20);
 assert.equal(A.stages.length,9);
 assert.ok(A.nodes.every(p=>p.stage===0||A.links.some(e=>e.to===p)));
 assert.ok(A.nodes.every(p=>p.stage===8||A.links.some(e=>e.from===p)));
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
test('mileage on the original fishery leg is halved in physics and nautical mile displays',()=>{
 const p=W.targets.fish,d=W.dist(W.ports[0],p),old=Math.hypot(2050,1150)*10;
 assert.equal(W.routeScale,5);assert.ok(Math.abs(d*2-old)<1e-7);
 assert.ok(Math.abs(Motion.nauticalMiles(d)*2-Motion.nauticalMiles(old))<1e-8);
 assert.equal(p.r,650);
});
test('currents hold a manual helm and combat inside a branch, only outer boundaries are windless',()=>{
 const {motion,r,ports,move,aim}=fixture();
 const direct=A.links[0],south=A.links[1];
 assert.match(r.restriction(A.world(400,A.extent.top+20)),/无风/);
 assert.match(r.restriction(A.world(A.extent.right+20,3)),/无风/);
 assert.match(r.restriction(A.stages[5][1]),/相连/);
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
 let draws=0;const {r,move,aim}=fixture([],()=>{draws++;return .08});
 const route=A.links[1];
 const stops=route.sites.filter(p=>p.kind!=='strait').sort((a,b)=>A.along(a,route.from,route.to)-A.along(b,route.from,route.to));
 for(const p of stops){aim(p);move(p);assert.equal(r.siteHere().id,p.id);assert.equal(r.state.leg.serial,1);assert.equal(r.goal(),route.to);}
 assert.equal(draws,0);assert.equal(r.state.leg.kraken,false);
 aim(route.to);move(route.to);
 while(r.state.stage<4){
  const p=r.next().find(n=>n.stage>r.state.stage);
  aim(p);move(p);assert.equal(draws,0);
 }
 const next=r.available().find(e=>e.to.stage===5);
 aim(next.to);move(A.point(next.from,next.to,.32),7);aim(next.to);
 assert.equal(draws,1);assert.ok(r.state.leg.kraken);
 r.state.leg.krakenSeen=true;aim(next.to);assert.ok(r.state.leg.krakenSeen);assert.equal(draws,1);
});
test('danger and finite ambush budgets rise eastwards and do not grow while waiting',()=>{
 const {r,voyage,aim,move,ports}=fixture();
 const counts=[];
 while(r.current().stage<8){
  const from=r.current(),to=r.next().find(n=>n.stage>from.stage);
  aim(to);
  const e=r.active(),serial=r.state.leg.serial;
  assert.equal(e.danger,to.stage);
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
 assert.deepEqual(counts,[1,1,3,2,3,3,4,4]); // the third crossing is the fixed fleet
});
test('each sentry slot can deploy from either end of every channel without spawning inside land or a harbor',()=>{
 for(const e of A.links)for(const back of [false,true]){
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
