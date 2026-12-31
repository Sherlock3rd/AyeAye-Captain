const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),THREE=require('../vendor/three.min.js');
const ctx=vm.createContext({THREE});ctx.window=ctx;
for(const name of ['routes','guns','stairs','stack','rig','ornament','interior','person-shadow','officer-shapes','props','crew-art','crew-acts','crew-shapes','officers','people','poses','tools','wind']){
 const file=require.resolve('../src/deck-'+name+'.js');
 vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
}
test('Three yards lead onto both rails and every hauler holds the bar clear of the rotating drums',()=>{
 const w=ctx.StackShip.create(new THREE.Group()),wind=ctx.DeckWind.create().state;
 const people=Array.from({length:16},(_,id)=>ctx.DeckPerson(w.root,id));
 const tools=ctx.DeckTools.create(w,people);
 const pos=w.rig.children.find(o=>o.isLineSegments).geometry.getAttribute('position');
 const crew=people.map(()=>({moving:false})),tasks=people.map(()=>({}));
 const stations=ctx.DeckRoutes.braces;
 assert.equal(stations.length,6);
 for(const id of ['main','aft','fore'])for(const side of [-1,1]){
  const {x,z,drumX,drumZ}=stations.find(s=>s.id===id&&s.side===side);
  const drum=w.root.getObjectByName('Brace drum '+id+(side<0?' port':' starboard'));
  assert.deepEqual(drum.position.toArray(),[drumX,6,drumZ]);
  assert.ok(side*drumZ>side*z&&side*z>0);
  // At the forward stations even the corner of a rotating block must
  // clear the iron hoops on the adjacent barrel at X=372.
  if(id==='fore'){
   const rot=drum.children[0],mat=new THREE.Matrix4();
   rot.geometry.computeBoundingBox();
   for(let i=0;i<rot.count;i++){
    rot.getMatrixAt(i,mat);
    const box=rot.geometry.boundingBox.clone().applyMatrix4(mat);
    for(const a of [box.min.x,box.max.x])for(const b of [box.min.z,box.max.z])
     assert.ok(Math.hypot(a,b)+5.75<Math.abs(372-drumX));
   }
  }
  const ends=[];
  for(let i=1;i<pos.count;i+=2)if(pos.getX(i)===drumX&&pos.getZ(i)===drumZ&&pos.getY(i)===7)ends.push(i);
  assert.equal(ends.length,1);
  const tip=ends[0]-1;
  assert.ok((pos.getZ(tip)+10)*side>0&&pos.getY(tip)>100);
  const lead=new THREE.Vector3().fromBufferAttribute(pos,tip);
  const pulley=new THREE.Vector3(drumX,7,drumZ);
  for(const [i,m] of people.entries()){
   if(i===6||i===7)continue;
   Object.assign(crew[i],{x,z});
   for(let n=0;n<=12;n++){
    const t=n/12;
    m.root.position.set(x,0,z);ctx.DeckPoses.reset(m);m.officer.display(t,false);
    tasks[i]=n%2?{kind:'trim',working:true,targetId:id,z}:{kind:'sail',working:true,yardId:id,progress:t};
    tools.draw(t,crew,tasks,[],wind,'ship');m.officer.finish();
    const grip=m.root.getObjectByName('Brace grip'),rope=m.root.getObjectByName('Brace hauling line');
    assert.ok(grip.visible&&rope.visible);
    m.root.updateMatrixWorld(true);
    const bar=new THREE.Box3().setFromObject(grip);
    assert.ok(bar.distanceToPoint(pulley)>4.5,JSON.stringify([id,side,i,n,bar]));
    assert.ok(rope.localToWorld(new THREE.Vector3(0,0,.5)).distanceTo(pulley)<.26);
    for(const hand of [-1,1]){
     const palm=m.root.localToWorld(m.officer.hand(hand).clone());
     assert.ok(palm.distanceTo(pulley)>6&&bar.distanceToPoint(palm)<.02,JSON.stringify([id,side,i,n,palm,bar]));
    }
    if(n%6===0){
     const ray=new THREE.Raycaster(pulley,lead.clone().sub(pulley).normalize(),0,lead.distanceTo(pulley));
     assert.equal(ray.intersectObjects([m.parts.head,m.parts.body],true).length,0);
    }
   }
   tasks[i]={};
  }
 }
 const gear=Object.fromEntries(wind.yards.map(y=>[y.id,{hp:100}]));
 for(const shipMasts of [['main','fore'],['aft','main','fore']]){
  w.trim({time:1,sail:1,roughness:0,gear,wind,shipMasts});
  for(const station of stations){
   const drum=w.root.getObjectByName('Brace drum '+station.id+(station.side<0?' port':' starboard'));
   assert.equal(drum.visible,shipMasts.includes(station.id));
  }
 }
});
