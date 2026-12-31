// Sample actual transforms rather than comparing a projected screenshot.
// Ship parenting, nonuniform brig scale and heel matter even on calm water.
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const THREE=require('../vendor/three.min.js'),Tactics=require('../src/deck-tactics.js'),
 Salvage=require('../src/deck-salvage.js'),Ships=require('../src/deck-ships.js');
const env={THREE,DeckSalvage:Salvage,DeckTactics:Tactics,
 DeckWaves:{surface:(s,x,z)=>-72+2*Math.sin(x*.02+s.time)+Math.sin(z*.05)}};
env.window=env;
for(const part of ['stack','salvage-gun','salvage-sea']){
 const name='../src/deck-'+part+'.js';
 vm.runInNewContext(fs.readFileSync(require.resolve(name),'utf8'),env,{filename:name});
}
function setup(id){
 const s={north:0,east:0,heading:0,speed:6,time:8,shipId:id,shipScale:Ships.byId(id).scale};
 const r={wreck:{north:Salvage.gunOrigin(s)+230,east:-139,heading:44},
  salvage:{slots:[0,1].map(slot=>({slot,tier:'surface',taken:false}))}};
 const scene=new THREE.Scene(),root=new THREE.Group(),base=new THREE.Group();
 scene.add(root);root.add(base);
 if(id!=='cutter2')root.scale.set(...s.shipScale);
 const camera=new THREE.OrthographicCamera(-1600,1600,1600,-1600,1,3000);
 camera.position.set(310,1100,100);camera.lookAt(310,-72,0);camera.updateMatrixWorld();
 const state={aimPreview:{r,slots:[0,1]},reason:()=>''},world={root,levels:[{base}]};
 const sea=env.DeckSalvageSea(scene,camera,{state:s},state,world,{deck:-42});
 const get=name=>scene.getObjectByName('Salvage · '+name);
 const v=(...a)=>new THREE.Vector3(...a);
 function frame(){
  const pivot=v(310,-50,0);
  root.rotation.set(.093*Math.sin(s.time),0,.075*Math.cos(s.time));
  root.position.copy(pivot).multiply(root.scale).applyQuaternion(root.quaternion).negate().add(pivot);
  root.position.y-=20;
  root.updateMatrixWorld(true);
  sea.draw([r],true,1280,720);
 }
 frame();
 return {s,r,scene,root,get,state,frame,sea,v};
}
for(const id of ['nemesis','brig8','cutter2']){
 test(id+' | muzzle, line, hook and both sling loads stay clear through a turning pass',()=>{
  const {s,r,scene,root,get,state,frame,sea,v}=setup(id);
  const arc=get('firing sector');
  assert.equal(arc.visible,true);
  const ends=arc.geometry.attributes.position;
  const end=v().fromBufferAttribute(ends,0).lerp(v().fromBufferAttribute(ends,1),.5);
  assert.ok(Math.abs(end.x-310-Salvage.gunOrigin(s))<.001);
  assert.equal(Salvage.aim(s,r,[0,1]).ready,true);
  const matrix=new THREE.Matrix4(),tip=get('muzzle'),hook=get('grapple'),line=get('paid rope');
  const slots=r.salvage.slots,job=state.ticket={kind:'surface',r,items:slots,launch:{...s},time:0,duration:4};
  const boxes=scene.getObjectByName('Salvage afloat').children.find(x=>x.isGroup).children.slice(0,2);
  // Furthest spar/stay is 612 on the two larger hulls, 432 on the cutter.
  const limit=id==='cutter2'?432:612;
  // The bow and spar narrow to a tip. Abeam of it, a point
  // behind the end is clear only when it is outside its cross section.
  const safe=(p,margin=0)=>{
   const local=root.worldToLocal(p.clone());
   const edge=Math.min(id==='cutter2'?45:72,(id==='cutter2'?2:4)+Math.max(0,limit-local.x));
   assert.ok(local.x>limit+margin||Math.abs(local.z)>edge+margin,
    'intersects hull or spar at t='+job.time+', xyz='+local.toArray());
  };
  for(const [heading,z] of [[-32,-139],[107,600],[-107,-600],[90,300],[-90,-300]]){
   s.heading=0;s.north=0;
   r.wreck.east=z;r.wreck.north=Salvage.gunOrigin(s)+z/Math.tan(heading*Math.PI/180);
   assert.ok(Salvage.aim(s,r,[0,1]).ready,'legal angle '+heading);
   state.ticket=null;frame();
   const before=boxes.map(b=>b.position.clone());
   state.ticket=job;job.time=0;frame();
   boxes.forEach((b,i)=>assert.ok(before[i].distanceTo(b.position)<.001,'no teleport'));
   for(let tick=1;tick<100;tick++){
    const t=job.time=tick*.04;s.time=8+t;
    s.heading=(t-1.3>0?(t-1.3)*58:0);
    s.north=65*t;
    frame();assert.equal(arc.visible,false);
    const head=tip.getWorldPosition(v());safe(head);safe(hook.position,2);
    const attached=t>=1.3;
    if(t>.5)assert.equal(line.count,attached?24:22);
    for(let i=0;i<line.count;i++){
     line.getMatrixAt(i,matrix);
     const a=v(0,-.5,0).applyMatrix4(matrix),b=v(0,.5,0).applyMatrix4(matrix);
     safe(a);safe(b);
     if(i===0)assert.ok(a.distanceTo(head)<.002);
     if(i===21)assert.ok(b.distanceTo(hook.position)<.002);
     if(i>=22)assert.ok(b.distanceTo(boxes[i-22].getObjectByName('Salvage · lid eye').getWorldPosition(v()))<.002);
    }
    assert.ok(boxes[0].position.distanceTo(boxes[1].position)>40);
    for(const box of boxes){
     for(const x of [-13,13])for(const y of [-10,10])for(const z of [-11,11])safe(box.localToWorld(v(x,y,z)));
    }
    for(const [w,h] of [[390,844],[1366,768]]){
     const yaw=sea.angle(),a=Math.sin(yaw),b=Math.cos(yaw),c=Math.sin(.74),d=Math.cos(.74);
     const f=sea.framing(w,h,a,b,c,d);
     for(const point of [head,hook.position,...boxes.map(q=>q.position)]){
      const x=point.x-f.x,z=point.z-f.z,y=point.y-f.y;
      const px=(x*b-z*a)*f.fit-f.dx,py=(-(x*a+z*b)*c+y*d)*f.fit-f.dy;
      assert.ok(Math.abs(px)<w/2&&Math.abs(py)<h/2,'in camera bounds');
     }
    }
   }
  }
  state.ticket=null;state.aimPreview=null;
  frame();assert.equal(line.count,0);assert.equal(arc.visible,false);assert.equal(sea.angle(),null);
 });
}

test('reef occlusion changes the sector; a loose box stays out of a single load and the hull',()=>{
 const {s,r,scene,get,state,frame}=setup('nemesis');
 const arc=get('firing sector'),clear=arc.material.color.getHex();
 state.reason=()=> '射线受阻';frame();assert.notEqual(arc.material.color.getHex(),clear);
 state.reason=()=>'';state.aimPreview=null;
 const boxes=scene.getObjectByName('Salvage afloat').children.find(x=>x.isGroup).children.slice(0,2);
 r.wreck.east=0;r.wreck.heading=90;
 const job=state.ticket={kind:'surface',r,items:r.salvage.slots.slice(0,1),launch:{...s},time:0,duration:3};
 for(let i=1;i<=75;i++){
  job.time=i*.04;s.time=8+job.time;
  frame();
  assert.ok(boxes[0].position.distanceTo(boxes[1].position)>38);
  if(job.time>1.3)assert.equal(get('paid rope').count,23);
 }
 state.ticket=null;
 for(let x=-260;x<=260;x+=10){
  s.north=r.wreck.north-x;frame();
  for(const box of boxes)assert.ok(Math.abs(box.position.z)>85);
 }
});

test('the two inclusive 110-degree edges cast directly to either selected eye',()=>{
 for(const id of ['nemesis','brig8','cutter2'])for(const slot of [0,1]){
  const {s,r,scene,state,frame,get,v}=setup(id);
  const sign=slot?1:-1,beta=110*sign*Math.PI/180;
  r.wreck.heading=0;
  r.wreck.north=Salvage.gunOrigin(s)+300*Math.cos(beta)-26*Math.cos(.91);
  r.wreck.east=300*Math.sin(beta)-sign*26*Math.sin(.91);
  state.aimPreview.slots=[slot];frame();
  const aim=Salvage.aim(s,r,[slot]);
  assert.ok(aim.ready&&Math.abs(aim.eyes[0].angle-110*sign)<1e-6);
  const box=scene.getObjectByName('Salvage afloat').children.find(x=>x.isGroup).children[slot];
  const idle=box.position.clone();
  const job=state.ticket={kind:'surface',r,items:[r.salvage.slots[slot]],launch:{...s},time:0,duration:3};
  for(const t of [0,.43,.7,1.1,1.3,1.6]){
   job.time=t;frame();
   assert.ok(box.position.distanceTo(idle)<.001,'no motion towards bow before reel-in');
   if(t>=1.3){
    const line=get('paid rope'),matrix=new THREE.Matrix4();
    assert.equal(line.count,23);
    line.getMatrixAt(22,matrix);
    const eye=box.getObjectByName('Salvage · lid eye').getWorldPosition(v());
    assert.ok(v(0,.5,0).applyMatrix4(matrix).distanceTo(eye)<.002);
   }
  }
 }
});
