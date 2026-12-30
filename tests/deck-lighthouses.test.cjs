const test=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),THREE=require('../vendor/three.min.js');
const W=global.DeckWorld=require('../src/deck-world.js');
const A=require('../src/deck-passage.js'),T=require('../src/deck-tactics.js');
const G=global.DeckHarborGeometry=require('../src/deck-harbor-geometry.js');
const Channel=require('../src/deck-channel.js');
const lamp=A.lighthouses.find(q=>q.siteId==='gate'&&q.side===-1);
const heading=lamp.bearing/T.rad;
const start=(ahead,side=0)=>({...T.offset({...lamp,heading},ahead,side),heading,
 speed:11,targetSail:1,waveX:0,waveZ:0,windTurn:0});

test('all straits have two physical lights with clear fairways, stations, islands and sentry positions',()=>{
 const sites=A.sites.filter(p=>p.kind==='strait'),lights=A.lighthouses;
 assert.ok(sites.length>0);assert.equal(lights.length,sites.length*2);
 assert.equal(new Set(lights.map(q=>q.id)).size,lights.length);
 const marks=[...W.obstacles(),...A.nodes,...A.currents,...A.sites.filter(q=>q.kind!=='strait'),A.firstDive];
 for(const e of A.links)for(const from of [e.from,e.to]){
  if(e.zone||!e.track)continue;
  const to=from===e.from?e.to:e.from;
  for(let i=0;i<e.enemies;i++)marks.push({...A.point(from,to,(i+.98)/(e.enemies+1),i%2?440:-460),r:240,id:'sentry '+e.id});
 }
 for(const p of sites){
  const e=A.sourceOf(p.id),pair=lights.filter(q=>q.siteId===p.id);
  assert.deepEqual(pair.map(q=>q.side),[-1,1]);
  for(const q of pair){
   const pos=e.track.nearest(q);
   assert.equal(Math.sign(pos.side),q.side);assert.ok(W.dist(p,e.track.at(pos.t))<p.r);
   if(e.zone)assert.ok(W.dist(q,e.zone)>e.zone.r+600);
   assert.ok(W.obstacles().includes(q));assert.ok(W.obstacles(q).includes(q));
   for(const mark of marks)if(q!==mark)assert.ok(W.dist(q,mark)>q.r+mark.r,q.id+' overlaps '+mark.id);
   for(const route of A.links)if(route.track)assert.ok(route.track.nearest(q).gap>q.r+270,q.id+' blocks '+route.id);
  }
 }
});

test('ship and enemy lookouts steer around the same foundation while a manual wheel stays under captain control',()=>{
 const c=Channel.create(),s=start(-770),w={world:heading+95};
 const auto=c.guide(s,{owner:7,engaged:false},w,heading);
 assert.ok(c.state.avoiding);assert.equal(c.state.hazard,lamp);
 assert.match(c.state.reason,/灯塔/);assert.notEqual(auto,heading);
 assert.notEqual(c.foe(s,heading,w),heading);assert.ok(c.state.enemyAvoiding);
 assert.equal(c.guide(s,{owner:6,engaged:true},w,heading),heading);assert.ok(!c.state.avoiding);
});

test('flagship, brig, cutter and raider collide at bow, stern and beam, then slide free without repeated impacts',()=>{
 for(const shipId of ['nemesis','brig8','cutter2','raider']){
  const foe=shipId==='raider',hull=G.lightHull({shipId},foe);
  const [l,b]=hull,r=lamp.r+b;
  for(const [x,z] of [[-l-r+3,0],[l+r-3,0],[0,r-3],[0,3-r],[0,0]]){
   const c=Channel.create(),s={...start(x,z),shipId};
   assert.ok(G.shipHits(s,0,hull).includes(lamp.id));
   assert.equal(c.separate(s,foe)?.rock,lamp.id);
   assert.ok(s.speed<11);assert.ok(!G.shipHits(s,0,hull).includes(lamp.id));
   assert.ok(Number.isFinite(s.waveX+s.waveZ));
  }
  const c=Channel.create(),s={...start(-l-r-80),shipId};
  assert.equal(c.separate(s,foe),null);
  // Cross the complete foundation in one coarse step to check tunnelling.
  Object.assign(s,T.offset(s,2*(l+r+80),0));
  const hit=c.separate(s,foe);
  assert.equal(hit?.rock,lamp.id);assert.ok(T.local(s,lamp).x>=l+r);
  for(let i=0;i<25;i++){
   assert.equal(c.separate(s,foe),null,'a stationary frame at contact cannot arm a second impact');
   Object.assign(s,T.offset(s,2,0));assert.equal(c.separate(s,foe),null);
   assert.equal(G.shipHits(s,0,hull).length,0);
  }
  for(let i=0;i<180;i++){
   s.heading=heading+Math.min(115,i*1.5);
   Object.assign(s,T.offset(s,3,0));c.separate(s,foe);
   assert.equal(G.shipHits(s,0,hull).length,0);
  }
  assert.ok(W.dist(s,lamp)>l+r+100);
  if(!foe){assert.equal(c.state.contacts,1);assert.ok(!c.state.contact)}
 }
});

test('fixed tower meshes share the physical coordinates across return voyages, camera turns and pooled scene reuse',()=>{
 const env=vm.createContext({THREE,DeckWorld:W,DeckPassage:A,DeckTactics:T});env.window=env;
 for(const id of ['deck-stack','deck-islands-view','deck-sites-view'])
  vm.runInContext(fs.readFileSync('src/'+id+'.js','utf8'),env,{filename:id});
 const s={...start(-250),daylight:1,time:0},scene=new THREE.Scene();
 const view=env.DeckSitesView(scene,{state:s},{passage:{active:()=>null}});
 const visible=()=>[...view.entries.values()].filter(g=>g.visible&&g.light);
 const check=(p,heading)=>{
  Object.assign(s,{north:p.north,east:p.east,heading});view.draw('ship');
  const g=visible().find(g=>g.userData.collider===p);
  assert.ok(g,p.id);assert.ok(W.dist(T.offset(s,g.position.x-310,g.position.z),p)<1e-6);
  assert.ok(Math.abs(g.rotation.y-heading*T.rad+p.bearing)<1e-6);
  assert.equal(g.light.pivot.position.y,125);
  assert.ok(g.light.material.transparent&&!g.light.material.depthWrite&&g.light.material.depthTest);
  const rocks=g.children.filter(c=>c.geometry?.type==='DodecahedronGeometry');
  assert.equal(rocks.length,8);
  assert.equal(Math.max(...rocks.map(c=>Math.hypot(c.position.x,c.position.z)+c.geometry.parameters.radius)),p.r);
  return g;
 };
 const first=check(lamp,heading),day=first.light.material.uniforms.brightness.value,angle=first.light.pivot.rotation.y;
 assert.ok(day>0);
 assert.equal(check(lamp,heading+180),first);assert.equal(first.light.pivot.rotation.y,angle);
 s.time=1.4;s.daylight=.08;check(lamp,heading);
 assert.ok(first.light.material.uniforms.brightness.value>day);assert.notEqual(first.light.pivot.rotation.y,angle);
 for(const p of A.lighthouses){check(p,40);check(p,220)}
 const size=view.entries.size;
 for(const p of A.lighthouses)check(p,15);
 assert.equal(view.entries.size,size);assert.ok(size<A.lighthouses.length);
 view.draw('0');assert.equal(visible().length,0);
 s.fteOcean=true;view.draw('ship');assert.equal(visible().length,0);
});
