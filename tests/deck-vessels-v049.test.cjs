const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../vendor/three.min.js');
const W=require('../src/deck-world.js'),G=require('../src/deck-harbor-geometry.js');
function fixture(){
 const env=vm.createContext({THREE,DeckWorld:W,DeckHarborGeometry:G,DeckShips:require('../src/deck-ships.js'),
  DeckChannel:require('../src/deck-channel.js'),DeckTactics:require('../src/deck-tactics.js'),
  DeckWaves:require('../src/deck-waves.js')});
 env.window=env;
 for(const f of ['deck-stack','deck-waterline','deck-wake','deck-current','deck-seabirds','deck-scenery','deck-islands-view'])
  vm.runInContext(fs.readFileSync('src/'+f+'.js','utf8'),env,{filename:f});
 const scene=new THREE.Scene(),wake=env.DeckWake(scene);
 const world={root:new THREE.Group(),cutter:{tips:[new THREE.Vector3(),new THREE.Vector3()]}};
 const current=env.DeckCurrent.create(scene,world,wake);
 const motion=require('../src/deck-motion.js').create(),s=motion.state;
 Object.assign(s,{sail:0,speed:7,north:100,east:20,shipId:'cutter2',fteOcean:true,daylight:1,time:2});
 function draw(values={}){
  Object.assign(s,values);
  wake.draw(s,false);current.draw(s,{active:false},{state:{reefs:[]}},'ship',0);
  return {...current.stats};
 }
 return {env,motion,scene,s,wake,current,draw};
}
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);
test('three player hulls and raiders place foam at their own waterlines',()=>{
 const {env,draw}=fixture(),W=env.DeckWaterline;
 const small=draw();assert.equal(small.bow,415);assert.equal(small.stern,209);near(small.beam,W.cutter(-64).beam(0));
 const full=draw({shipId:'nemesis',shipScale:[1,1,1]}),large=env.StackShip.slice(-52);
 near(full.bow,large.bow);near(full.stern,large.aft);near(full.beam,large.beam(310));
 const brig=draw({shipId:'brig8',shipScale:[.76,.9,.85]}),cut=env.StackShip.slice(-50-2/.9);
 near(brig.bow,(cut.bow-310)*.76+310);near(brig.beam,cut.beam(310)*.85);
 assert.ok(full.beam>brig.beam&&brig.beam>small.beam);
 const enemy=W.profile({},true);near(enemy.width,W.raider(-62).beam(0));assert.ok(enemy.bow>small.bow-310);
});
test('wake deposits retain the old course through turns, fade at rest and clear after changing ship or warping',()=>{
 const {s,wake,draw}=fixture();
 draw();const track=wake.tracks.get('player'),stern={...track[0]};
 near(stern.north,s.north-101);near(stern.east,s.east);
 for(let k=1;k<=16;k++)draw({north:100+5*k,time:2+.12*k});
 assert.ok(wake.mesh.geometry.drawRange.count>0);
 draw({time:4.2,heading:90,east:34});
 assert.deepEqual({...track[0]},stern);
 near(track.at(-1).north,s.north);near(track.at(-1).east,s.east-101);
 draw({time:4.8,shipId:'nemesis'});assert.equal(track.length,1);assert.equal(wake.mesh.geometry.drawRange.count,0);
 draw({time:5,east:4750});assert.equal(track.length,1);
 draw({time:5.4,speed:0});assert.equal(track.length,1);assert.equal(wake.breaker.geometry.drawRange.count,0);
 const end=draw({time:18});assert.equal(track.length,0);assert.equal(end.foam,0);assert.equal(end.trail,0);
});
test('spray changes with speed, sea state and head-on contact and stays independent for nearby traffic',()=>{
 const {wake,draw,s}=fixture();
 const slow=draw({speed:2}),fast=draw({speed:9}),storm=draw({roughness:1,squall:1,heave:-24});
 assert.ok(fast.sprayHeight>slow.sprayHeight&&fast.foam>slow.foam);
 assert.ok(storm.sprayHeight>fast.sprayHeight*2&&storm.foam>fast.foam);
 const high=draw({heave:35});assert.ok(high.sprayHeight<storm.sprayHeight);
 const one=wake.breaker.geometry.drawRange.count;assert.ok(one>0);
 const q={id:'red',heading:120,north:s.north+500,east:s.east+10,speed:6};
 const mix=draw({trafficWakes:[q]});
 assert.ok(mix.trafficFoam>0);assert.ok(wake.tracks.has(q.id));
 assert.equal(wake.breaker.geometry.drawRange.count,one*2);
 for(const o of [wake.breaker,wake.mesh])for(const attr of Object.values(o.geometry.attributes))
  assert.ok(attr.array.every(Number.isFinite),o.name+' finite coordinates');
 draw({trafficWakes:[]});assert.equal(wake.tracks.has(q.id),false);
 wake.draw(s,true);assert.equal(wake.mesh.visible,false);assert.equal(wake.breaker.visible,false);
});
test('small sail telltales stay short in a breeze, lengthen in a gale and vanish when the mast breaks',()=>{
 const {draw,s}=fixture();
 const wind={knots:14,bearing:45,yards:[{id:'main',angle:0,x:310},{id:'fore',angle:0,x:420}]};
 const normal=draw({wind,sail:1,shipMasts:['main'],speed:9});
 assert.equal(normal.streaks,4);assert.ok(normal.windLength>0&&normal.windLength<10);
 const gust=draw({wind:{...wind,knots:32}});assert.equal(gust.streaks,8);assert.ok(gust.windLength>normal.windLength*2);
 assert.equal(draw({gear:{main:{hp:0}}}).streaks,0);
 s.gear.main.hp=1;assert.ok(draw().streaks>0);assert.equal(draw({sail:0}).streaks,0);
});
test('both ports and the six offshore terrain types have closed coastlines inside the navigable envelope',()=>{
 assert.equal(W.islands.length,37);
 assert.equal(new Set(W.islands.filter(i=>!i.port).map(W.terrain)).size,6);
 for(const island of W.islands){
  for(let j=0;j<128;j++){
   const a=j*Math.PI/64,k=W.coast(island,a);near(k,W.coast(island,a+Math.PI*2));
   assert.ok(k>.12&&k<=1,island.name+' '+k);
   const r=island.r*k;
   near(W.ground(island,r*Math.cos(a),r*Math.sin(a)),-72,1e-4);
  }
 }
});
test('both towns keep scenery foundations supported and clear of other solids',()=>{
 for(const port of W.ports){
  const island=W.islands.find(q=>q.port===port.id),l=G.layout(port.id);
  assert.equal(l.solids.filter(q=>q.kind==='stall').length,3);
  for(const [i,q]of l.solids.entries()){
   const at=port.id+' '+q.id;
   assert.ok(W.ground(island,q.x,q.z)>=1.4||l.surfaces.some(s=>G.rectDistance(q,s)===0),at);
   for(const t of l.solids.slice(0,i))assert.ok(Math.abs(q.x-t.x)>=(q.w+t.w)*.5||Math.abs(q.z-t.z)>=(q.d+t.d)*.5,at+' overlaps '+t.id);
  }
  // Turning into the square shifts both coordinates for the outer lanes.
  for(const [from,to]of l.edges)if(from==='square'||to==='square'){
   const a=l.nodes[from],b=l.nodes[to];
   for(const lane of [-6,6])for(let i=0;i<=64;i++){
    const t=i/64,x=a.x+(b.x-a.x)*t+lane;
    const z=a.z+(b.z-a.z)*t+lane*(from==='square'?1-t:t);
    assert.ok(G.walkable(port.id,{x,z}),port.id+' '+from+' to '+to+' lane '+lane);
   }
  }
 }
});
test('only occupied berths display ramps and each meets its own deck before and after transfer',()=>{
 const {motion,scene,env,s}=fixture();const view=env.DeckIslandsView(scene,motion);
 s.fteOcean=false;s.docked=true;
 const check=(port,offset,ship,paired,expected)=>{
  const occupied=G.berths(port,offset,ship,paired);view.draw('ship',occupied);
  const active=view.entries.flatMap(e=>(e.gangways||[]).filter(r=>r.visible).map(r=>{
   const collider=r.userData.collider,reach=r.scale.z*collider.d;
   const run=Math.cos(r.rotation.x)*reach,layout=G.layout(e.island.port);
   near(r.position.z-run*.5,layout.nodes.gangway.z);
   near(r.position.z+run*.5,layout.shipZ);
   const drop=reach*Math.sin(r.rotation.x);near(r.position.y+1.65+drop*.5,5);
   return [e.island.port,collider.x,Math.round(drop)];
  }));
  assert.deepEqual(JSON.parse(JSON.stringify(active)),expected);
 };
 check('a',0,'cutter2',true,[['a',0,54],['a',-520,25]]);
 check('a',-520,'nemesis',true,[['a',0,54],['a',-520,25]]);
 check('a',0,'nemesis',true,[['a',0,25],['a',-520,54]]);
 check('a',0,'brig8',false,[['a',0,30]]);
 check('b',-520,'nemesis',true,[['b',0,25]]);
 check('b',0,'cutter2',false,[['b',0,54]]);
 check(null,0,'nemesis',false,[]);
});
test('every outlying island has a distinct profile and animated landmarks advance with game time',()=>{
 const {motion,scene,env,s}=fixture();const view=env.DeckIslandsView(scene,motion);
 const outlying=view.entries.filter(e=>!e.island.port);
 assert.equal(outlying.length,35);
 assert.equal(new Set(outlying.map(e=>e.island.feature)).size,outlying.length);
 s.fteOcean=false;const visit=q=>{s.north=q.north;s.east=q.east;view.draw('ship')};visit(W.ports[1]);
 const fall=scene.getObjectByName('Iron Bay · cascades'),gulls=scene.getObjectByName('Circling gulls');
 const mark=gulls.instanceMatrix.version;
 assert.equal(fall.material.uniforms.clock.value,s.time);
 s.time+=1;visit(W.ports[1]);assert.equal(fall.material.uniforms.clock.value,s.time);
 visit(W.islands.find(i=>i.feature==='gull'));
 assert.ok(gulls.instanceMatrix.version>mark);
 for(const entry of view.entries)entry.g.traverse(obj=>{
  if(obj.geometry)assert.ok(obj.geometry.attributes.position.array.every(Number.isFinite),entry.island.name+' '+obj.name);
  if(obj.isInstancedMesh)assert.ok(obj.instanceMatrix.array.every(Number.isFinite),entry.island.name+' '+obj.name);
 });
});
test('both harbour towers and the signal pier sweep in daylight, brighten after dusk and reuse their lenses',()=>{
 const {motion,scene,env,s}=fixture();const view=env.DeckIslandsView(scene,motion);
 assert.equal(view.beacons.length,3);
 view.draw('ship');assert.ok(view.beacons.every(b=>b.pivot.visible&&b.material.uniforms.brightness.value>0));
 const daylight=view.beacons.map(b=>b.material.uniforms.brightness.value);
 s.daylight=.08;view.draw('ship');const y=view.beacons[0].pivot.rotation.y;
 assert.ok(view.beacons.every((b,i)=>b.pivot.visible&&b.material.uniforms.brightness.value>daylight[i]));
 s.time+=2;view.draw('ship');assert.notEqual(view.beacons[0].pivot.rotation.y,y);
 s.daylight=1;view.draw('ship');assert.deepEqual(view.beacons.map(b=>b.material.uniforms.brightness.value),daylight);
 assert.equal(view.buildings.length,8);
 assert.ok(view.buildings.every(b=>b.id!=='yard'));
 for(const {g,island} of view.entries){
  const works=g.getObjectByName('shipyard');
  const place=env.DeckWorld.roadsteads.find(p=>p.id===island.id);
  assert.equal(!!works,!!place&&place.stage>=2,island.name);
  if(works)assert.ok(works.children.length&&works.userData.port===place.id);
 }
 assert.equal(view.beacons.length,3);
});

test('All 38 outer islands clear every connected lane and the outer reef chains',()=>{
 const w=require('../src/deck-world.js'),a=require('../src/deck-passage.js');
 const chartHeight=a.extent.top-a.extent.bottom;
 for(const q of w.islands.filter(i=>!i.port)){
  const {x,y}=w.project(q);
  assert.ok(x-q.r>a.extent.left&&x+q.r<a.extent.right&&Math.abs(y)+q.r<chartHeight/2,q.name);
  assert.ok(w.reefs.every(r=>w.dist(r,q)>=q.r+r.r+180),q.name+' reef overlap');
  // Check the actual fairway segment by segment. The straight chord
  // between ports can now run through an island inside a bend.
  for(const {to,track} of a.links){
   for(let i=1;i<track.points.length;i++){
    const p=track.points[i-1],end=track.points[i];
    const dn=end.north-p.north,de=end.east-p.east;
    const t=Math.max(0,Math.min(1,((q.north-p.north)*dn+(q.east-p.east)*de)/(dn*dn+de*de)));
    assert.ok(Math.hypot(q.north-p.north-t*dn,q.east-p.east-t*de)>q.r+450,q.name+' near '+to.name);
   }
  }
 }
});

test('Hunt patrols retain an offshore approach to the anchorage across all 72 starting bearings',()=>{
 const w=require('../src/deck-world.js'),voyage=require('../src/deck-voyage.js'),target=w.targets.pirate;
 for(let heading=0;heading<360;heading+=5){
  const motion={state:{...target,heading},setSea(){}},duel={all:[],history:[],encounterAt(){return false}};
  const trip=voyage.create({motion,duel,random:()=>0});
  const v=trip.spawn(target);
  assert.ok(v&&w.dist(v,target)>=6000,'No clear approach for heading '+heading);
 }
});
