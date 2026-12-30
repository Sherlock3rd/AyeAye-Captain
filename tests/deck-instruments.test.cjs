const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),THREE=require('../vendor/three.min.js');
const ctx=vm.createContext({THREE});ctx.window=ctx;
for(const key of ['stack','interior','rig','ornament','guns','routes','stairs','person-shadow','officer-shapes','officers','people','poses','instruments']){
 const file=require.resolve('../src/deck-'+key+'.js');
 vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
}
const {StackShip,DeckPerson,DeckPoses,DeckInstruments,DeckRoutes}=ctx;
function setUp(){
 const world=StackShip.create(new THREE.Group());
 const sailors=Array.from({length:16},(_,id)=>DeckPerson(world.root,id));
 const {draw}=DeckInstruments.create(world,sailors);
 const get=name=>world.root.getObjectByName(name);
 function play(id,kind,t){
  const m=sailors[id],s=DeckInstruments.stations[kind];
  DeckPoses.reset(m);
  m.root.position.set(s.x,0,s.z);
  draw(id,kind,true,t);
  return m;
 }
 return {world,sailors,get,draw,play};
}
function bounds(mesh,obstacle){
 mesh.updateWorldMatrix(true,false);
 if(!mesh.isInstancedMesh)return new THREE.Box3().setFromObject(mesh);
 // Transform individual blocks, not the empty corners of a rotated violin.
 const box=new THREE.Box3(),matrix=new THREE.Matrix4();
 mesh.geometry.computeBoundingBox();
 for(let i=0;i<mesh.count;i++){
  mesh.getMatrixAt(i,matrix);
  const part=mesh.geometry.boundingBox.clone().applyMatrix4(matrix.premultiply(mesh.matrixWorld));
  if(obstacle&&part.intersectsBox(obstacle)){
   const local=obstacle.clone().applyMatrix4(matrix.invert());
   assert.ok(!mesh.geometry.boundingBox.intersectsBox(local),mesh.name+' block '+i+' hits the mizzen step');
  }
  box.union(part);
 }
 return box;
}

test('The upright fits under the roof, away from the berth, and the rack leaves the full door swing clear',()=>{
 const {world,get}=setUp();
 const cabin=get('Cabin concert'),piano=bounds(get('Upright piano'));
 assert.equal(cabin.parent,world.levels[0].cargo);
 assert.ok(piano.min.y===0&&piano.max.y<27&&piano.min.z>12&&piano.max.z<32);
 assert.ok(piano.min.x>94&&piano.max.x<137);
 const {piano:seat,violin,guitar}=DeckInstruments.stations;
 assert.equal(DeckRoutes.privateRoom(seat.deck,seat.x,seat.z),true);
 for(const s of [violin,guitar]){
  assert.ok(!DeckRoutes.privateRoom(s.deck,s.x,s.z));
  assert.ok(s.z>=DeckRoutes.DECKS[0].minZ&&s.z<-14);
 }
 const fixture=['String rack','Violin','Guitar','Bow'].map(name=>bounds(get(name)));
 for(let i=0;i<=12;i++){
  world.door.rotation.y=Math.PI*.48*i/12;
  const door=bounds(world.door);
  for(const b of fixture)assert.ok(!b.intersectsBox(door));
 }
});

test('A walking player leaves the rack untouched. Transfer and cancellation restore the exact sleeve and rack',()=>{
 const {get,sailors,draw,play}=setUp();
 const cabin=get('Cabin concert'),bow=get('Bow'),guitar=get('Guitar'),violin=get('Violin');
 draw(0,'guitar',false,1);
 assert.equal(guitar.parent,cabin);
 const first=play(0,'guitar',0);
 assert.equal(guitar.parent,first.root);
 assert.equal(first.parts.armR.visible,false);
 const next=play(1,'guitar',1);
 assert.equal(guitar.parent,next.root);
 assert.equal(first.parts.armR.visible,true);
 play(1,'violin',2);
 assert.equal(next.parts.armR.visible,true);
 assert.equal(guitar.parent,cabin);
 assert.equal(violin.parent,next.root);
 assert.equal(bow.parent,next.root);
 assert.ok(!get('Strumming arm'));
 draw(null,null,false,3);
 for(const obj of [violin,bow,guitar])assert.equal(obj.parent,cabin);
 for(const id of [6,7,55]){
  draw(id,'guitar',true,3);
  assert.equal(guitar.parent,cabin);
 }
 assert.equal(sailors[6].parts.armR.visible,true);
});

test('The keyboard follows both wrists and releases all keys, including after a direct instrument change',()=>{
 const {get,play}=setUp();
 const keys=get('Piano keys'),rest=keys.instanceMatrix.array.slice();
 const seen=new Set();
 for(let i=0;i<60;i++){
  play(0,'piano',i/30);
  const a=keys.instanceMatrix.array;
  for(let k=0;k<keys.count;k++)if(a[16*k+13]<rest[16*k+13])seen.add(k);
 }
 assert.ok(Math.min(...seen)<12&&Math.max(...seen)>12&&seen.size>2);
 play(0,'guitar',2);
 assert.deepEqual(keys.instanceMatrix.array,rest);
});

test('Every ordinary sailor bows and strums at the correct anchors without moving the feet or striking the door',()=>{
 const {play,get,sailors,draw}=setUp();
 const bow=get('Bow'),violin=get('Violin'),guitar=get('Guitar');
 const mast=new THREE.Box3(new THREE.Vector3(159,6,-14),new THREE.Vector3(167,13,-6));
 for(const [id,m] of sailors.entries()){
  if(m.officer)continue;
  const elbows=[];
  for(let t=0;t<2;t+=.12){
   play(id,'violin',t);
   const hand=DeckPoses.hand(m,id);
   assert.ok(hand.distanceTo(bow.position)<1e-5);
   assert.ok(bounds(bow,mast).max.z<-9&&bounds(violin,mast).max.z<-9);
   const bridge=new THREE.Vector3(.23,0,1.34).applyQuaternion(violin.quaternion).add(violin.position);
   const alongBow=bridge.sub(hand).applyQuaternion(bow.quaternion.clone().invert());
   assert.ok(Math.hypot(alongBow.y,alongBow.z)<1e-5&&alongBow.x<0&&alongBow.x>-11.7);
   play(id,'guitar',t);
   const handR=DeckPoses.hand(m,id);
   const palm=get('Strumming arm').children.at(-1);
   assert.ok(handR.distanceTo(palm.position)<1e-5);
   elbows.push(handR.sub(guitar.position).applyQuaternion(guitar.quaternion.clone().invert()).y);
   const {x,z}=DeckInstruments.stations.guitar;
   assert.deepEqual(m.root.position.toArray(),[x,0,z]);
  }
  assert.ok(Math.min(...elbows)<-.9&&Math.max(...elbows)>.9);
  draw(null,null,false,2);
 }
});
