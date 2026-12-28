const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../src/deck-passage.js'),W=require('../src/deck-world.js'),V=require('../src/deck-voyage.js');
function fixture(id){
 const motion={state:{north:0,east:0}},journal={record(){}},life={state:{stock:{water:95,timber:0,raw:0}},capacities:{water:96,timber:40,raw:20},change(k,q){this.state.stock[k]+=q}};
 const ports={state:{phase:'sailing',gold:0,mission:id?{id,status:'active'}:null},ready:()=>false,inBattle:()=>false,sinking:()=>false};
 ports.contracts=()=>ports.state.mission?[ports.state.mission]:[];
 const r=A.create({motion,life,ports,journal,notify(){}});
 const move=p=>{Object.assign(motion.state,{north:p.north,east:p.east});r.update()};
 return {motion,ports,r,life,move};
}
test('all passages point right and chart clicks invert onto clear water',()=>{
 for(let i=0;i<A.stages.length;i++)for(const n of A.stages[i]){
  const {x,y}=A.project(n);assert.ok(W.dist(n,A.world(x,y))<1e-7);
  if(i)assert.ok(A.stages[i-1].every(p=>A.project(p).x<x));
  assert.ok(Math.abs(y)<A.halfWidth(x));assert.ok(W.obstacles().every(q=>W.dist(q,n)>q.r+270));
 }
});
test('custom water, helm and combat cannot skip a gate or go outside the belt',()=>{
 const {r,move,ports,motion}=fixture();
 assert.equal(r.restriction(A.world(812,-1100)),'');
 assert.ok(r.restriction(W.ports[1]));assert.match(r.restriction(W.chartPoint(1600,3000)),/无风/);
 move(W.chartPoint(8000,-5000));const p=A.project(motion.state);
 assert.ok(p.x<=r.bounds().right+.001);assert.ok(Math.abs(p.y)<=A.halfWidth(p.x)+.001);
 assert.equal(r.state.stage,0);
 ports.inBattle=()=>true;move(W.targets.fish);assert.equal(r.state.stage,0);
 ports.inBattle=()=>false;move(W.targets.fish);move(A.world(-1000,0));
 assert.equal(r.state.stage,1);assert.ok(r.restriction(W.ports[0]));
 assert.deepEqual(r.choices().map(p=>p.id),['gate']);
});
test('four paths converge twice, supplies respect capacity and cannot be farmed',()=>{
 for(const i of [0,1])for(const j of [0,1]){
  const {r,move,life,ports}=fixture();
  const route=[A.stages[1][i],A.stages[2][0],A.stages[3][j]];
  for(const n of route){assert.equal(r.restriction(n),'');move(n);move(n)}
  assert.deepEqual(r.state.path,['a',...route.map(n=>n.id)]);assert.equal(life.state.stock.raw,i?0:6);
  assert.equal(life.state.stock.timber,i?8:0);assert.equal(life.state.stock.water,j?96:95);assert.equal(ports.state.gold,j?0:90);
  move(W.ports[1]);assert.equal(r.state.stage,3);ports.state.docked='b';r.update();r.update();
  assert.equal(r.state.stage,4);assert.deepEqual(r.choices(),[]);
 }
});
test('fish and pirate contracts gate the relevant fork only, clearing or abandoning unlocks progress',()=>{
 for(const id of ['fish','pirates'])for(const resolve of ['complete','abandon']){
  const {r,move,ports}=fixture(id);
  if(id==='pirates'){assert.equal(r.choices().length,2);move(A.stages[1][1]);move(A.stages[2][0]);}
  assert.equal(r.choices().length,1);assert.ok(r.restriction(r.next()[1]));
  const n=r.choices()[0];move(n);assert.ok(r.pending());assert.ok(r.restriction(r.next()[0]));
  move(r.next()[0]);assert.equal(r.current().id,n.id);
  if(resolve==='complete')ports.ready=()=>true;else ports.state.mission=null;
  assert.equal(r.pending(),false);assert.equal(r.restriction(r.next()[0]),'');
 }
});
test('hunt patrols enter from beyond sight and reach the anchorage under their own power',()=>{
 const p=W.targets.pirate,motion={state:{...p,heading:0},setSea(){}},duel={all:[],history:[],encounterAt(){return false}};
 const v=V.create({motion,duel,random:()=>.25});v.state.chance=0;
 const ship=v.spawn(p);assert.ok(ship&&W.dist(ship,p)>=6000);ship.rendezvous=p;
 for(let t=0;t<650&&W.dist(ship,p)>1250;t+=.25)v.update(.25);
 assert.ok(W.dist(ship,p)<=1250);assert.ok(ship.warned);
});
test('parallel fish and pirate jobs lock their own stages independently of acceptance order',()=>{
 const {ports,r,move}=fixture();let jobs=[{id:'cargo',status:'active'},{id:'pirates',status:'active'},{id:'fish',status:'active'}];const done=new Set();ports.contracts=()=>jobs;ports.ready=id=>done.has(id);
 assert.deepEqual(r.choices().map(p=>p.id),[W.targets.fish.id]);move(W.targets.fish);assert.ok(r.pending());done.add('fish');assert.equal(r.pending(),false);move(A.stages[2][0]);
 assert.deepEqual(r.choices().map(p=>p.id),[W.targets.pirate.id]);move(W.targets.pirate);assert.ok(r.pending());jobs=jobs.filter(m=>m.id!=='pirates');assert.equal(r.pending(),false);assert.deepEqual(jobs.map(m=>m.id),['cargo','fish']);
});

test('all eight links are physically ten times longer, with matching nautical miles and local arrival radii',()=>{
 const M=require('../src/deck-motion.js');
 const old={a:[0,0],fishing:[2050,1150],wreck:[2050,-1150],gate:[4100,0],pirates:[6150,1120],trade:[6150,-1120],b:[Math.hypot(7200,4300),0]};
 let count=0;
 for(let stage=1;stage<5;stage++)for(const from of A.stages[stage-1])for(const to of A.stages[stage]){
  const [x,y]=old[from.id],[u,v]=old[to.id],expected=Math.hypot(x-u,y-v)*10;
  assert.ok(Math.abs(W.dist(from,to)-expected)<1e-7);
  assert.ok(Math.abs(M.nauticalMiles(W.dist(from,to))-expected/19440)<1e-10);
  count++;
 }
 assert.equal(count,8);assert.equal(M.formatMiles(W.dist(W.ports[0],W.targets.fish)),'1.21 海里');
 assert.equal(M.formatMiles(19440),'1.00 海里');assert.equal(M.formatMiles(360),'0.019 海里');
 const {r,move,motion}=fixture();
 move(W.lane(2050,1150));assert.equal(r.state.stage,0);
 move(W.lane(20500-361,11500));assert.equal(r.state.stage,0);
 move(W.lane(20500-359,11500));assert.equal(r.state.stage,1);
 move(W.lane(30000,A.halfWidth(30000)-10));assert.equal(r.state.edge,'');
 assert.equal(motion.state.beltDrive,undefined);
});
