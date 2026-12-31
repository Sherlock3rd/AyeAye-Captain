'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../vendor/three.min.js'),W=require('../src/deck-world.js'),A=require('../src/deck-passage.js');
const G=require('../src/deck-harbor-geometry.js'),waves=require('../src/deck-waves.js');
const env=vm.createContext({THREE,DeckWorld:W,DeckHarborGeometry:G,DeckWaves:waves,DeckTactics:require('../src/deck-tactics.js'),
 DeckWind:require('../src/deck-wind.js')});
env.window=env;
for(const file of ['deck-channel','deck-seabirds','deck-scenery','deck-islands-view']){
 vm.runInContext(fs.readFileSync('src/'+file+'.js','utf8'),env,{filename:file});
}
const {hypot,cos,sin,PI}=Math;

test('the service models follow the 35 actual trade anchorages and float above water, inside their physical bounds',()=>{
 const scene=new THREE.Scene(),motion=require('../src/deck-motion.js').create(),s=motion.state;
 const view=env.DeckIslandsView(scene,motion);
 const v=new THREE.Vector3(),m=new THREE.Matrix4(),instance=new THREE.Matrix4();
 const places=W.anchorages.filter(q=>q.boat);
 assert.equal(W.waterfronts.length,places.length);
 for(const {island,g,waterfront:b}of view.entries){
  const port=places.find(p=>p.id===island.id);
  if(island.port){assert.ok(!b);continue;}
  assert.ok(port&&b,island.name);
  assert.equal(b.market.userData.port,port.id);
  assert.equal(b.boats.length,port.shipyard?3:4);
  assert.equal(!!b.board,!port.islet);
  assert.equal(!!b.yard,!!port.shipyard);
  if(b.yard)assert.equal(b.yard.userData.port,port.id);
  g.updateMatrixWorld(true);
  // Check the real vertices, including instanced planks, lamps and spars.
  let land=Infinity,overshoot=-Infinity;
  b.g.traverse(o=>{
   if(!o.isMesh)return;
   const pos=o.geometry.attributes.position;
   for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
    if(o.isInstancedMesh){o.getMatrixAt(j,instance);m.multiplyMatrices(o.matrixWorld,instance)}else m.copy(o.matrixWorld);
    for(let k=0;k<pos.count;k++){
     v.fromBufferAttribute(pos,k).applyMatrix4(m);
     land=Math.min(land,hypot(v.x,v.z)-island.r*W.coast(island,Math.atan2(v.z,v.x)));
     let outside=Infinity;
     for(const q of b.plan.floats)outside=Math.min(outside,hypot(v.x+island.north-q.north,v.z+island.east-q.east)-q.r);
     overshoot=Math.max(overshoot,outside);
    }
   }
  });
  assert.ok(land>0,island.name+' grounded '+land);
  assert.ok(overshoot<=0,island.name+' beyond collision by '+overshoot);
 }
 for(const p of places){
  Object.assign(s,{fteOcean:false,speed:0,anchored:true,north:p.north,east:p.east,heading:p.stage*31});
  const dock=view.mooring(p.id),{water}=dock;
  for(const t of [1,8]){
   s.time=t;view.draw('ship');water.g.parent.updateWorldMatrix(true,true);
   assert.ok(water.g.visible&&water.g.parent.visible,p.name);
   for(const o of [...water.boats,water.yard].filter(Boolean)){
    o.getWorldPosition(v);
    assert.ok(Math.abs(v.y-waves.surface(s,v.x,v.z))<1e-5,p.name+' off the waterline');
   }
  }
  // Aim at the actual canvas and the posted papers along each default
  // approach. A pennant used to steal taps from the rear merchant.
  const rel=Math.atan2(-dock.x,-dock.z)-dock.angle,offset=Math.atan2(sin(rel),cos(rel));
  const ray=new THREE.Raycaster(),ship=new THREE.Group();
  for(const [slant,pitch]of [[.67,.56],[.81,.56],[0,.74]]){
   const yaw=dock.angle+Math.max(-.84,Math.min(.84,offset+(offset>.28?-slant:slant)));
   const direction=new THREE.Vector3(-sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch));
   const check=(m,x,y,z,key)=>{
    const origin=m.localToWorld(v.set(x,y,z)).addScaledVector(direction,-4000);
    ray.set(origin,direction);
    assert.equal(view.serviceAt(dock,ray,ship),key,p.name+' '+key+' '+slant);
   };
   for(const boat of water.boats)check(boat,-10,65,0,'market');
   if(water.board)check(water.board,0,58,7,'contracts');
   if(water.yard)check(water.yard,91,112,-59,'yard');
  }
 }
 s.fteOcean=true;view.draw('ship');assert.ok(view.entries.every(e=>!e.g.visible));
});

test('the new moorings leave every fairway and arrival clear',()=>{
 for(const {id,floats}of W.waterfronts){
  const place=W.anchorages.find(p=>p.id===id);
  for(const q of floats){
   assert.ok(W.obstacles(place).includes(q));
   assert.ok(W.dist(place,q)>q.r+580,place.name);
   for(const e of A.links){
    if(e.sea)continue;
    const points=e.track.points;
    for(let i=1;i<points.length;i++){
     const a=points[i-1],b=points[i],dn=b.north-a.north,de=b.east-a.east;
     const x=q.north-a.north,z=q.east-a.east;
     const t=Math.max(0,Math.min(1,(x*dn+z*de)/(dn*dn+de*de)));
     assert.ok(hypot(x-t*dn,z-t*de)>q.r+450,place.name+' blocks '+e.id);
    }
   }
  }
 }
});

test('all hull sizes stop at the floating works, and both lookouts can steer clear',()=>{
 for(const {angle,floats}of W.waterfronts){
  const heading=env.DeckTactics.norm(270-angle*180/PI);
  for(const f of floats){
   const bow=(shipId,range)=>({shipId,heading,speed:11,targetSail:1,anchored:false,waveX:0,waveZ:0,windTurn:0,
    north:f.north+range*sin(angle),east:f.east+range*cos(angle)});
   for(const shipId of ['nemesis','brig8','cutter2','raider']){
    const foe=shipId==='raider',hull=G.lightHull({shipId},foe),calls=[];
    const ch=env.DeckChannel.create((id,kind,line)=>calls.push({kind,line}));
    const range=f.r+hull[0]+hull[1],ship=bow(shipId,range-2);
    assert.equal(G.shipHits(bow(shipId,range+2),0,hull).length,0);
    assert.ok(G.shipHits(ship,0,hull).includes(f.id),f.id);
    assert.equal(ch.separate(ship,foe)?.rock,f.id);
    assert.ok(!G.shipHits(ship,0,hull).includes(f.id));
    assert.equal(ch.separate(ship,foe),null);
    assert.equal(calls.length,foe?0:1);
    if(!foe){
     assert.equal(ch.state.lastContact,f.id);assert.equal(calls[0].kind,'shoal');
     assert.match(calls[0].line,/浮码头/);
    }
   }
   const ship=bow('nemesis',660),calls=[],ch=env.DeckChannel.create((id,kind,line)=>calls.push({kind,line})),wind={source:heading+135,world:heading+135,veer:0};
   const course=ch.guide(ship,{owner:7,engaged:false},wind,heading);
   assert.ok(ch.state.avoiding&&ch.state.hazard.kind==='float',f.id);
   assert.notEqual(course,heading);assert.equal(calls[0].kind,'reef');assert.match(calls[0].line,/浮码头/);
   assert.notEqual(ch.foe(ship,heading,wind),heading);
   assert.equal(ch.guide(ship,{owner:6,engaged:true},wind,heading),heading);
  }
 }
});
