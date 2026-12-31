const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),THREE=require('../vendor/three.min.js');
const ctx=vm.createContext({THREE});ctx.window=ctx;
for(const key of ['stack','interior','rig','ornament','guns','routes','stairs','person-shadow','officer-shapes','props','crew-art','crew-acts','musket','crew-shapes','officers','people','poses','instruments','tools','orders','duty']){
 const file=require.resolve('../src/deck-'+key+'.js');
 vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
}
const {StackShip,DeckPerson,DeckPoses,DeckInstruments,DeckRoutes}=ctx;
function setUp(){
 const world=StackShip.create(new THREE.Group());
 const sailors=Array.from({length:16},(_,id)=>DeckPerson(world.root,id));
 const {draw,approach,slide}=DeckInstruments.create(world,sailors);
 const get=name=>world.root.getObjectByName(name);
 function play(id,kind,t){
  const m=sailors[id],s=DeckInstruments.stations[kind];
  DeckPoses.reset(m);m.officer.display(t,false);
  m.root.position.set(s.x,0,s.z);
  draw(id,kind,true,t);m.officer.finish();
  return m;
 }
 return {world,sailors,get,draw,play,approach,slide};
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

test('The deck upright and bench clear the helm steps, cabin wall, door swing and rack',()=>{
 const {world,get}=setUp();
 const cabin=get('Cabin concert'),piano=bounds(get('Upright piano'));
 assert.equal(cabin.parent,world.levels[0].cargo);
 const bench=bounds(get('Piano bench'));
 for(const b of [piano,bench]){
  assert.ok(b.min.y===0&&b.min.z>24.1&&b.max.z<47);
  assert.ok(b.min.x>142&&b.max.x<171);
 }
 assert.ok(bench.min.x>piano.max.x&&bench.max.y>4);
 const {piano:seat,violin,guitar}=DeckInstruments.stations;
 assert.equal(DeckRoutes.privateRoom(seat.deck,seat.x,seat.z),false);
 for(const s of [violin,guitar]){
  assert.ok(!DeckRoutes.privateRoom(s.deck,s.x,s.z));
  assert.ok(s.deck===0&&Math.abs(s.z)>=15&&Math.abs(s.z)<=DeckRoutes.DECKS[0].maxZ);
  for(const x of [163,210,248,286,340,352,392,429])assert.ok(Math.abs(s.x-x)>20);
 }
 assert.ok(violin.x>286&&violin.x<340&&guitar.x>429&&guitar.x<500);
 const fixture=['Upright piano','Piano bench','String rack','Violin','Guitar','Bow'].map(name=>bounds(get(name)));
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
 assert.equal(next.parts.armR.visible,false);
 assert.ok(get('Bowing arm'));
 assert.equal(guitar.parent,cabin);
 assert.equal(violin.parent,next.root);
 assert.equal(bow.parent,next.root);
 assert.ok(!get('Strumming arm'));
 draw(null,null,false,3);
 assert.equal(next.parts.armR.visible,true);assert.ok(!get('Bowing arm'));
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
 for(let id=0;id<16;id++){
  if(id===6||id===7)continue;
  const seen=new Set();
  for(let i=0;i<60;i++){
   const m=play(id,'piano',i/30);
   const a=keys.instanceMatrix.array;
   for(let k=0;k<keys.count;k++)if(a[16*k+13]<rest[16*k+13]){
    const palm=DeckPoses.hand(m,id,k<12?-1:1);
    const height=a[k*16+13]+.26;
    assert.ok(Math.abs((k-12)*.61-palm.x)<=.306&&Math.abs(palm.z-7.31)<=1.8,'wrist over key '+id);
    assert.ok(palm.y>height&&palm.y-height<1.7,'palm over depressed key '+id);
    seen.add(k);
   }
  }
  assert.ok(Math.min(...seen)<12&&Math.max(...seen)>12&&seen.size>2,'two-handed playing '+id);
 }
 play(0,'guitar',2);
 assert.deepEqual(keys.instanceMatrix.array,rest);
});

test('Every sailor supports the neck with the left hand and bows or picks with the right without stepping',()=>{
 const {play,get,sailors,draw}=setUp();
 const bow=get('Bow'),violin=get('Violin'),guitar=get('Guitar');
 const local=(mesh,p)=>p.clone().sub(mesh.position).applyQuaternion(mesh.quaternion.clone().invert()).divide(mesh.scale);
 for(const [id,m] of sailors.entries()){
  if(id===6||id===7)continue;
  const bowStroke=[],strum=[];
  for(const kind of ['violin','guitar'])for(let i=0;i<48;i++){
   play(id,kind,i/24);
   const {x,z}=DeckInstruments.stations[kind];
   assert.deepEqual(m.root.position.toArray(),[x,0,z]);
   assert.equal(m.root.rotation.y,0);
   const left=DeckPoses.hand(m,id,1),right=DeckPoses.hand(m,id,-1);
   assert.ok(left.distanceTo(get('Fretting arm · grip').position)<1e-5);
   assert.ok(left.x>0&&left.x>right.x,'neck on the player’s left '+id);
   const neck=local(kind==='violin'?violin:guitar,left);
   assert.ok(Math.abs(neck.y+1.12)<1e-5);
   if(kind==='violin'){
    assert.ok(neck.x>4.5&&neck.x<5.4&&Math.abs(neck.z-.37)<1e-5,'violin fingerboard '+id);
    assert.ok(right.distanceTo(bow.position)<1e-5&&right.distanceTo(get('Bowing arm · grip').position)<1e-5);
    const contact=new THREE.Vector3(.63,0,1.315).multiply(violin.scale).applyQuaternion(violin.quaternion).add(violin.position);
    const p=local(bow,contact);
    assert.ok(Math.hypot(p.y,p.z)<1e-5&&p.x<-.85&&p.x>-11.5);
    bowStroke.push(p.x);
   }else{
    assert.ok(neck.x>6.9&&neck.x<8.1&&Math.abs(neck.z-.62)<1e-5,'guitar fretboard '+id);
    assert.ok(right.distanceTo(get('Strumming arm · grip').position)<1e-5);
    strum.push(local(guitar,right).y);
   }
  }
  assert.ok(Math.max(...bowStroke)-Math.min(...bowStroke)>5.4);
  assert.ok(Math.min(...strum)<-1.4&&Math.max(...strum)>1.5);
  draw(null,null,false,2);
 }
});

test('Every repair hammer, loading tray and ramrod follows the new wrists after a personal gesture',()=>{
 const {world,sailors}=setUp();
 const tools=ctx.DeckTools.create(world,sailors),duty=ctx.DeckDuty.create(world,sailors);
 const crew=sailors.map((_,id)=>({id,x:292,z:1,moving:false})),tasks=sailors.map(()=>({}));
 const wind={yards:[]};
 for(const [id,m] of sailors.entries()){
  if(id===6||id===7)continue;
  m.officer.pose(1);
  for(let step=0;step<=10;step++){
   const t=step/10;
   DeckPoses.reset(m);m.officer.display(t,false);
   assert.equal(m.officer.posing,false);
   tasks[id]={kind:'refit',working:true,targetId:'rudder',x:320};
   tools.draw(t,crew,tasks,[],wind,'ship');m.officer.finish();
   const mallet=m.root.getObjectByName('Repair mallet');
   assert.ok(mallet.visible);
   assert.ok(mallet.position.distanceTo(m.officer.hand(1))<1e-5,'hammer '+id);
   const face=new THREE.Vector3(0,-4.75,-3.125).applyQuaternion(mallet.quaternion).add(mallet.position);
   assert.ok(face.y>=5.25-1e-5,'striking face through the nail '+id);
   DeckPoses.reset(m);m.officer.display(t,false);
   tasks[id]={kind:'load',working:true,deck:0,side:1,gunX:305,targetId:'solid',progress:t};
   tools.draw(t,crew,tasks,[],wind,'ship');duty.draw(t,crew,tasks);m.officer.finish();
   assert.equal(mallet.visible,false);
   const prop=m.root.getObjectByName(t>.55?'Duty rod':'Duty solid');
   const center=m.officer.hand(-1).lerp(m.officer.hand(1),.5);
   assert.ok(prop.visible&&prop.position.distanceTo(center)<1e-5,'loading '+id);
  }
  tasks[id]={};
 }
});

test('All fourteen pianists sit with soles on the planks, hips on the cushion and no stool in the stairwell',()=>{
 const {sailors,get,play,slide,draw}=setUp();
 const bench=get('Piano bench'),deck=DeckInstruments.stations.piano;
 slide([deck]);
 const rest=bounds(bench),rear=rest.max.x;
 assert.ok(rest.min.x>=deck.x&&rest.min.z>24.1&&rear<171);
 for(const [id,m] of sailors.entries()){
  if(id===6||id===7)continue;
  const oldLeg=m.parts.legL.children[0].geometry;
  play(id,'piano',.42);
  assert.equal(m.officer.seat,1);
  const feet=m.root.children.filter(child=>child.visible&&child.name.endsWith(' boot'));
  assert.equal(feet.length,2);
  for(const boot of feet){
   const b=bounds(boot);
   assert.ok(Math.abs(b.min.y)<1e-5&&b.max.x<rest.min.x,'boot meets floor clear of bench '+id);
  }
  for(const leg of [m.parts.legL,m.parts.legR]){
   assert.ok(leg.rotation.x<-1.2);
   const thigh=bounds(leg.children[0]);
   assert.ok(thigh.min.x<rest.min.x&&thigh.max.x>rest.min.x);
   assert.ok(thigh.min.y<rest.max.y+.6&&thigh.max.y>rest.max.y);
  }
  draw(null,null,false,0);
  DeckPoses.reset(m);m.officer.display(1,false);m.officer.finish();
  assert.equal(m.officer.seat,0);
  assert.equal(m.parts.legL.children[0].geometry,oldLeg);
  assert.ok(feet.every(boot=>!boot.visible));
  assert.equal(m.parts.legL.scale.z,1);
 }
});
