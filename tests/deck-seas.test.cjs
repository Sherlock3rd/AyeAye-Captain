const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../src/deck-passage.js'),W=require('../src/deck-world.js');
const trail=p=>{const parent=A.connections.find(e=>e.to===p);return parent?[...trail(parent.from),p.id]:[p.id];};
function start(area,back=false){
 const a=back?area.to:area.from,b=back?area.from:area.to;
 const path=trail(a),motion={state:{north:a.north,east:a.east,anchored:true,speed:0,heading:0}};
 const ports={state:{phase:'sailing'},inBattle:()=>false,sinking:()=>false,contracts:()=>[],expeditions:{pending:()=>true}};
 const journal={state:{target:null},record(){}};
 const orders={state:{},issue(action){if(action==='anchor')motion.state.anchored=true;}};
 const provisions={prepared:0,arrivals:0,connect(){},prepare(){this.prepared++;},issue(){},arrive(){this.arrivals++;}};
 const r=A.create({ports,motion,journal,orders,life:{provisions,change(){return true;}},random:()=>.9});
 Object.assign(r.state,{path:path.slice(),stage:a.stage,visits:Object.fromEntries(path.map(id=>[id,true]))});
 const aim=p=>{
  assert.ok(p);assert.equal(r.restriction(p),'',p.name);assert.equal(r.commit(p),true,p.name);
  motion.state.anchored=false;journal.state.target={id:p.id,north:p.north,east:p.east};
 };
 const sail=(p,speed=9)=>{
  Object.assign(motion.state,{north:p.north,east:p.east,speed});r.update(0);
  if(speed===0)journal.state.target=null;
 };
 return {a,b,r,ports,path,journal,motion,provisions,aim,sail};
}
test('every eastward branch converges twice, crosses both seas and reaches the two final danger levels',()=>{
 const paths=[];
 function visit(n,list){
  const steps=A.connections.filter(e=>e.from===n);
  if(!steps.length){assert.equal(n.feature,'return');paths.push(list);}
  for(const e of steps){
   assert.equal(e.to.stage,n.stage+1);assert.equal(A.link(e.id),e);
   assert.equal(A.between(e.to,n),e);visit(e.to,[...list,e]);
  }
 }
 visit(A.byId('a'),[]);
 assert.ok(paths.length>40);
 for(const path of paths){
  assert.equal(path.length,16);
  assert.deepEqual(path.filter(e=>e.sea).map(e=>e.sea.id),['azure','twilight']);
  assert.deepEqual([3,4,5,6,10,11,12,13].map(i=>path[i].to.id),Array.from({length:8},(_,i)=>'island-'+(18+i)));
  assert.deepEqual(path.filter(e=>e.finalStretch).map(e=>e.danger),[7,8]);
  assert.ok(path.filter(e=>e.finalStretch).every(e=>e.enemies===4));
 }
 for(const e of A.crossings){
  assert.ok(!e.track&&!A.links.includes(e));
  assert.equal(e.sites.length,4);assert.ok(e.sites.every(p=>p.kind!=='strait'&&A.sourceOf(p.id)===e));
  assert.ok(e.distance>25000&&e.sea.rx>14000&&e.sea.ry>14000);
  for(const p of [e.from,e.to,...e.islands,...e.sites]){
   assert.ok(W.seaRadius(e.sea,p)<1);
   assert.ok(W.seaBoundary(e.sea,p).clearance>1500,p.name);
  }
  for(const link of A.links)assert.ok(link.track.points.every(p=>W.seaRadius(e.sea,p)>.85),'no track through a basin');
 }
});
test('a free course crosses the full breadth, can reverse or visit the surveys in arbitrary order and cannot skip a gate',()=>{
 for(const sea of A.crossings)for(const back of [false,true]){
  const {r,b,aim,sail,path,ports,provisions,motion,journal}=start(sea,back);
  const {x,y,rx,ry}=sea.sea,water=W.lane(x,y+.65*ry);
  assert.equal(r.waterTarget(b),null);
  assert.equal(r.waterTarget(W.lane(x,y+1.5*ry)),null);
  assert.equal(r.waterTarget({north:NaN,east:0}),null);
  aim(r.waterTarget(water));sail(water);
  assert.equal(r.active(),sea);assert.ok(r.state.leg.locked);
  assert.equal(r.state.edge,'');assert.ok(W.dist(motion.state,water)<.01);
  const serial=r.state.leg.serial;
  const forbidden=A.nodes.find(n=>n.stage===b.stage+(back?-1:1));
  assert.ok(r.restriction(forbidden));assert.equal(r.commit(forbidden),false);
  const other=A.crossings.find(e=>e!==sea).sea;
  const forged={id:'sea-point',...W.lane(other.x,other.y)};
  assert.ok(r.restriction(forged));assert.equal(r.commit(forged),false);
  ports.inBattle=()=>true;assert.match(r.restriction(b),/交战/);
  sail(W.lane(x+rx*3,y-ry));assert.ok(W.seaRadius(sea.sea,motion.state)<=1.00001);
  ports.inBattle=()=>false;
  for(const site of [sea.sites[3],sea.sites[0],sea.sites[2],sea.sites[1]]){
   assert.ok(r.choices().includes(site));aim(site);
   const route=A.seaCourse(sea.sea,motion.state,site),next=r.ahead(journal.state.target);
   if(route.points.length===2)assert.equal(next,journal.state.target);
   else{
    assert.notEqual(next,journal.state.target);
    assert.ok(route.nearest(next).gap<.01&&W.dist(next,motion.state)>650);
   }
   assert.ok(Math.abs(r.remaining(journal.state.target)-route.length)<.01);sail(site,0);
   assert.equal(r.siteHere(),site);assert.equal(r.state.leg.serial,serial);
  }
  assert.equal(provisions.prepared,1);assert.equal(provisions.arrivals,0);
  aim(b);sail(b,0);assert.equal(r.current(),b);assert.equal(r.active(),undefined);
  assert.equal(provisions.arrivals,1);assert.ok(motion.state.anchored);
  assert.deepEqual(r.state.path,back?path.slice(0,-1):[...path,b.id]);
  assert.deepEqual(A.restoredPath(r.state),r.state.path);
 }
});
test('both shores allow a real turn back without a phantom island, a second bill or a duplicate grant',()=>{
 for(const area of A.crossings)for(const back of [false,true]){
  const {a,b,r,aim,sail,path,provisions,motion}=start(area,back),{x,y}=area.sea;
  const centre=W.lane(x,y);
  aim(b);sail(centre);assert.ok(r.choices().includes(a));
  aim(a);assert.equal(r.goal(),a);assert.equal(r.west(),!back);
  sail(a,0);assert.equal(r.state.saveAt,a.id);
  assert.deepEqual(r.state.path,path);assert.equal(r.state.stage,a.stage);assert.equal(r.active(),undefined);
  assert.ok(motion.state.anchored);assert.equal(provisions.prepared,1);assert.equal(provisions.arrivals,0);
  assert.deepEqual(Object.keys(r.state.visits),path);
  aim(b);assert.equal(r.goal(),b);assert.equal(r.state.leg.serial,2);
 }
});
test('manual sailing enters the water without a target, even away from the direct bearing',()=>{
 for(const area of A.crossings)for(const back of [false,true]){
  const {r,a,motion,sail}=start(area,back),p=W.project(a);
  motion.state.anchored=false;
  sail(W.lane(p.x+(back?-1:1)*1050,p.y+2020));
  assert.equal(r.active(),area);assert.ok(r.state.leg.locked);
  const {x,y,rx,ry}=area.sea;
  for(let i=0;i<144;i++){
   const t=i*Math.PI/72,f=W.seaProfile(area.sea,t);
   const spot=k=>W.lane(x+rx*Math.cos(t)*f*k,y+ry*Math.sin(t)*f*k);
   const inner=spot(.71);
   const moored=area.islands.some(q=>W.dist(inner,q)<q.r);
   const nearLand=W.obstacles().some(q=>W.dist(q,inner)<q.r+580);
   assert.equal(!!r.waterTarget(inner),!moored&&!nearLand);
   sail(inner);assert.equal(r.state.edge,'');
   assert.ok(W.dist(inner,motion.state)<.001);
   assert.equal(r.waterTarget(spot(1.02)),null);
   sail(spot(1.15));assert.ok(W.seaRadius(area.sea,motion.state)<=1.00001);
   assert.ok(r.state.edge);
  }
 }
});
test('old signatures may be restored only along a verified historical trail',()=>{
 const path=['a','b','island-13','island-2','island-0','island-10','island-3','island-14','island-17'];
 const old={chart:2,geography:4,path,stage:8};
 const full=A.restoredPath(old);
 assert.equal(full.length,17);assert.equal(full.at(-1),'island-17');
 for(const bad of [{...old,geography:99},{...old,geography:A.geography},{...old,stage:4},
  {...old,path:path.with(4,'island-5')},{...old,path:path.with(6,'island-22')}]){
  assert.equal(A.restoredPath(bad),null);
 }
});
test('the whole chart and both irregular seas extend eastward, retaining optional interior islands',()=>{
 const former=[651313670.52,755717204.19];
 assert.equal(A.stages.at(-1)[0].name,'拉夫坦路-传说中的大秘宝');
 assert.equal(W.islands.length,W.anchorages.length);
 assert.equal(W.islets.length,9);
 for(const [k,e] of A.crossings.entries()){
  const {polygon}=e.sea;
  let twice=0,left=0,right=0;
  for(let i=0;i<polygon.length;i++){
   const a=polygon[i],b=polygon[(i+1)%polygon.length],c=polygon[(i+2)%polygon.length];
   twice+=a.x*b.y-b.x*a.y;
   if((b.x-a.x)*(c.y-b.y)>(b.y-a.y)*(c.x-b.x))left++;else right++;
   for(const t of [0,.25,.5,.75]){
    const p=W.lane(a.x*(1-t)+b.x*t,a.y*(1-t)+b.y*t);
    assert.ok(Math.abs(W.seaRadius(e.sea,p)-1)<1e-6);
    assert.ok(Math.abs(W.seaBoundary(e.sea,p).clearance)<1e-6);
   }
  }
  assert.ok(left>=6&&right>=2);
  assert.ok(Math.abs(twice/2/former[k]-3*1.18)<.03);
  assert.ok(Math.abs(e.sea.rx/[27200,29100][k]-1.18)<.00001);
  assert.equal(e.sea.ry,[24000,26100][k]);
  assert.ok(A.length>253680*1.16&&A.length<253680*1.22);
  assert.equal(e.islands.length,[4,5][k]);
  const middle=W.lane(e.sea.x,e.sea.y);
  assert.ok(e.islands.some(n=>W.dist(n,middle)<e.sea.rx*.13),'a real anchorage must break up the empty centre');
  for(const p of e.islands){
   const shore=W.islands.find(q=>q.id===p.id);
   assert.ok(shore&&p.islet&&p.boat&&!A.nodes.includes(p));
   assert.equal(A.byId(p.id),p);assert.equal(A.sourceOf(p.id),e);
   assert.ok(W.dist(shore,p)>shore.r+900);
   assert.ok(W.seaBoundary(e.sea,shore).clearance>shore.r+1300);
   assert.ok(!A.connections.some(q=>q.from===p||q.to===p));
   assert.ok([...e.islands,...e.sites,e.from,e.to].every(q=>p===q||W.dist(q,p)>2300));
  }
 }
});
test('islet moorings are reversible stops, never a new main stage or passage into the other sea',()=>{
 for(const area of A.crossings)for(const back of [false,true]){
  const {r,b,aim,sail,path,motion,provisions}=start(area,back);
  const other=A.crossings.find(e=>e!==area);
  const call=[...area.islands].reverse();
  for(const p of [...call,call[0]]){
   assert.ok(r.choices().includes(p));assert.ok(!r.choices().includes(other.islands[0]));
   assert.ok(r.restriction(other.islands[0]));assert.equal(r.commit(other.islands[0]),false);
   assert.equal(r.waterTarget(p),null);
   aim(p);sail(p,0);
   assert.equal(r.siteHere(),p);assert.equal(r.state.stop,p.id);assert.ok(r.state.visits[p.id]);
   assert.equal(r.state.saveAt,p.id);assert.equal(motion.state.anchored,true);
   assert.equal(r.active(),area);assert.deepEqual(r.state.path,path);
   assert.equal(provisions.arrivals,0);assert.equal(provisions.prepared,1);
  }
  aim(b);sail(b,0);assert.equal(r.current(),b);
  assert.equal(provisions.arrivals,1);assert.equal(r.state.leg,null);
 }
});
test('the open-water pilot avoids real land and re-entrant bays without giving the sea a fixed track',()=>{
 let turns=0;
 for(const e of A.crossings){
  const sea=e.sea;
  const dots=sea.polygon.map(v=>W.lane(v.x*.89+sea.x*.11,v.y*.89+sea.y*.11))
   .filter(p=>W.obstacles().every(q=>W.dist(p,q)>q.r+600));
  const marks=[e.from,e.to,...e.sites,...e.islands,...dots];
  const rocks=W.obstacles().filter(q=>W.seaBoundary(sea,q).clearance> -2000);
  for(let i=0;i<marks.length;i++)for(let j=i+1;j<marks.length;j++){
   const a=marks[i],b=marks[j],route=A.seaCourse(sea,a,b);
   assert.ok(W.dist(route.at(0),a)<.01&&W.dist(route.at(1),b)<.01);
   if(route.points.length>2)turns++;
   for(const q of rocks)assert.ok(route.nearest(q).gap>=q.r+550,sea.name+' '+i+' -> '+j+' '+q.name);
   for(let t=0;t<=32;t++)assert.ok(W.seaRadius(sea,route.at(t/32))<=1);
  }
  assert.equal(e.track,undefined);
  assert.equal(A.seaCourse(sea,e.from,e.to).points.length,2);
 }
 assert.ok(turns>40);
});
