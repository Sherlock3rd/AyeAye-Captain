const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),THREE=require('../vendor/three.min.js');
const document={createElement(){return {getContext(){return {fillRect(){},fillText(){}}}}}};
const ctx=vm.createContext({THREE,document});ctx.window=ctx;
for(const name of ['routes','stack','person-shadow','officer-shapes','crew-art','crew-acts','crew-shapes','officers','people','poses','cat-rest','pet-art','pets']){
 const file=require.resolve('../src/deck-'+name+'.js');
 vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
}
const {DeckPets,DeckPetArt,DeckPerson,DeckPoses,DeckRoutes}=ctx;
function ship(){
 const root=new THREE.Group(),levels=[0,1,2].map(i=>({base:{position:{y:-32*i}}}));
 const model=DeckPets.create(),view=DeckPets.view({root,levels},model);
 const pets=root.children.filter(o=>o.userData.deckCompanion);
 return {model,view,pets,levels};
}
// Transformed vertices, not rotated bounding cubes or the label and shadow.
function bounds(group){
 const box=new THREE.Box3(),v=new THREE.Vector3();
 group.updateWorldMatrix(true,true);
 group.traverseVisible(o=>{
  if(!o.isMesh||o.material.transparent)return;
  const a=o.geometry.getAttribute('position');
  for(let i=0;i<a.count;i++)box.expandByPoint(v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld));
 });
 return box;
}
test('Ship cats share the crew stack finish but keep their breed, scale and separate moving joints',()=>{
 const {model,view,pets}=ship();
 const jack=DeckPerson(new THREE.Group(),6);
 jack.officer.display(0,false);jack.officer.finish({});
 const captain=bounds(jack.root).max.y;
 assert.equal(pets.length,2);
 for(const [i,c] of model.cats.entries()){
  const pet=pets[i],other=ship().pets[i];
  assert.equal(pet.name,i?'陈皮 · 蓝猫':'花生 · 布偶');
  const head=pet.getObjectByName('head');
  assert.equal(head.geometry,other.getObjectByName('head').geometry);
  assert.notEqual(head,other.getObjectByName('head'));
  assert.ok(head.geometry.index.count>300&&head.geometry.attributes.color);
  assert.ok(head.material.vertexColors);
  assert.equal(pet.getObjectByName('tail2').parent.name,'tail1');
  let triangles=0;
  pet.traverse(o=>{if(o.isMesh)triangles+=o.geometry.index.count/3});
  assert.ok(triangles<18000);
  for(const phase of [.1,.48,1.7,2.6,4.2,7.8]){
   Object.assign(c,{phase,heading:0});view.draw('0');
   const box=bounds(pet),size=box.getSize(new THREE.Vector3());
   const ears=bounds(head).max.y;
   assert.ok(ears>captain*.24&&ears<captain*.31);
   assert.ok(Math.abs(box.min.y)<1e-6);
   assert.ok(size.x<6.1&&size.z<12&&size.y<captain*.33);
   assert.equal(pet.getObjectByName('paw').position.y,0);
  }
 }
 assert.ok(bounds(pets[0].getObjectByName('head')).max.y>bounds(pets[1].getObjectByName('head')).max.y);
});

test('Walking paws alternate on the actual planks. Blinking or rubbing does not replace the rig',()=>{
 for(const c of DeckPets.create().cats){
  const r=DeckPetArt.rig(new THREE.Group(),c.breed);
  const head=r.head.geometry,tail=r.tail[2].geometry;
  Object.assign(c,{moving:true,phase:.15});DeckPetArt.pose(r,c);
  const raised=r.legs.map(l=>l.paw.position.y>0);
  assert.equal(raised.filter(Boolean).length,2);
  assert.ok(Math.abs(bounds(r.root).min.y)<1e-5);
  c.phase+=Math.PI/18;DeckPetArt.pose(r,c);
  assert.ok(r.legs.every((l,i)=>(l.paw.position.y>0)!==raised[i]));
  Object.assign(c,{moving:false,playUntil:8,phase:.4});DeckPetArt.pose(r,c);
  assert.equal(r.eyes.geometry,r.shell.blink);
  assert.ok(r.head.rotation.x<-.2&&r.legs.some(l=>l.paw.position.y>1));
  c.fleeing=true;DeckPetArt.pose(r,c);
  assert.ok(r.legs.every(l=>l.paw.position.y===0));
  assert.equal(r.head.geometry,head);assert.equal(r.tail[2].geometry,tail);
 }
});

test('Cats stay on the correct deck and keep nameplates outside petting and cutaway views',()=>{
 const {model,view,pets,levels}=ship();
 const c=model.cats[0],pet=pets[0],label=pet.children.find(o=>o.isSprite);
 for(let k=0;k<3;k++){
  Object.assign(c,{y:198+40*k,deck:k});
  for(const m of ['ship','cut','section','0','1','2']){
   view.draw(m);
   assert.equal(pet.visible,m==='section'||m==='cut'||m==='ship'&&k===0||m===String(k));
   assert.equal(label.visible,m===String(k));
   assert.ok(pet.position.y===-32*k);
  }
 }
 Object.assign(c,{phase:1,playUntil:2});view.draw('2');
 assert.ok(pet.visible&&!label.visible);
 c.phase=3;view.draw('2');assert.ok(label.visible);
 levels[0].base.position.y=160;levels[1].base.position.y=48;
 Object.assign(c,{deck:1,y:218,path:[DeckRoutes.STAIRS[0][1]]});view.draw('cut');
 assert.equal(pet.position.y,104);
 assert.ok(bounds(pet).getSize(new THREE.Vector3()).y<13);
});

test('Paws, belly and tail clear steps on the way up and down, including the landings',()=>{
 const {model,view,pets}=ship(),v=new THREE.Vector3();
 for(const [i,c] of model.cats.entries())for(const sign of [-1,1]){
  const pet=pets[i];
  for(const u of [.05,.2,.51,.74,3.05,3.68,5.5,7.4,8.1,9.6,9.9]){
   Object.assign(c,{phase:u,moving:true,y:198+4*u,deck:Math.round(u/10),x:0,z:0,
    path:[{y:sign>0?238:198}],heading:sign*Math.PI/2});
   view.draw('section');pet.updateWorldMatrix(true,true);
   assert.equal(pet.getObjectByName('Paw shadow').visible,false);
   pet.traverseVisible(o=>{
    if(!o.isMesh||o.material.transparent)return;
    const a=o.geometry.getAttribute('position');
    let clearance=Infinity;
    for(let j=0;j<a.count;j++){
     v.fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld);
     const k=Math.floor(u+v.x/2.6);
     const top=k<0?0:k>=10?-32:-(k+.5)*3.2+.3;
     clearance=Math.min(clearance,v.y-top);
    }
    assert.ok(clearance>=-.04,c.name+' '+o.name+' on stair '+u+' '+clearance);
   });
  }
 }
});

test('A patrol stop offers a greeting before a detour to sleep, and a busy sailor never blocks the nap',()=>{
 for(const accepts of [true,false]){
  const model=DeckPets.create(),cat=model.cats[1];
  Object.assign(cat,{x:330,z:-23,node:5,phase:35,cooldown:0,wait:0});
  const crew=[{id:0,deck:0,y:198,x:359,z:-22,path:[]}],tasks=[{kind:'patrol'}];
  const offers=[];
  const context={crew,tasks,interact(id,visitor){
   offers.push([id,visitor.name]);
   if(accepts)tasks[id].kind='pet';
   return accepts;
  }};
  model.update(.05,context);
  assert.deepEqual(offers,[[0,cat.name]]);
  assert.equal(cat.partner,accepts?0:undefined);
  for(let i=0;i<160&&!cat.nap&&!cat.playUntil;i++)model.update(.05,context);
  if(accepts){
   assert.equal(cat.state,'蹭手');assert.equal(cat.nap,null);
   assert.ok(cat.playUntil>cat.phase&&Math.hypot(cat.x-crew[0].x,cat.z-crew[0].z)<=12);
  }else{
   assert.ok(cat.nap&&!cat.playUntil);
   assert.equal(cat.path.length,0);
  }
 }
});

test('Cats approach the sailor’s new reserved berth before playing',()=>{
 const model=DeckPets.create(),cat=model.cats[0];
 const person={id:0,deck:0,y:198,x:254,z:13,path:[]};
 const tasks=[{kind:'patrol'}];
 Object.assign(cat,{cooldown:0,wait:0});
 model.update(.05,{crew:[person],tasks,interact(){
  tasks[0].kind='pet';person.path.push({deck:0,x:260,y:198,z:13});return true;
 }});
 assert.equal(cat.partner,0);assert.equal(cat.path.at(-1).x,260);
 Object.assign(person,person.path.pop());
 for(let i=0;i<160;i++)model.update(.05,{crew:[person],tasks});
 assert.equal(cat.state,'蹭手');assert.equal(Math.hypot(cat.x-person.x,cat.z-person.z),11);
 assert.equal(cat.heading,0);
});

test('Every eligible sailor can reach both crowns while keeping boots at the assigned station',()=>{
 const {model,view,pets}=ship(),crew=new THREE.Group();
 for(let id=0;id<16;id++){
  if(id===6||id===7)continue;
  const m=DeckPerson(crew,id);
  for(const [i,c] of model.cats.entries())for(const angle of [0,Math.PI/2,Math.PI]){
   const person={id,x:11*Math.sin(angle),z:11*Math.cos(angle),deck:0};
   Object.assign(c,{x:0,z:0,heading:angle,phase:1+angle,playUntil:8});
   view.draw('0');
   m.root.position.set(person.x,0,person.z);DeckPoses.reset(m);m.officer.display(0,false);
   DeckPetArt.stroke(m,person,c,3);m.officer.finish({});
   const palm=m.root.localToWorld(DeckPoses.hand(m,id));
   const head=pets[i].getObjectByName('head');
   const local=head.worldToLocal(palm);
   assert.ok(Math.abs(local.x)<1&&local.y>11&&local.y<14&&Math.abs(local.z)<4);
   assert.deepEqual(m.root.position.toArray(),[person.x,0,person.z]);
  }
 }
});

test('The nose and whisker pads form one solid muzzle in profile',()=>{
 const {model,view,pets}=ship();
 view.draw('0');
 for(const pet of pets){
  const head=pet.getObjectByName('head');
  head.updateWorldMatrix(true,false);
  // A ray through each nose cell enters the head exactly once.
  for(const [x,y] of [[-1,-2],[0,-2],[1,-2],[0,-3],[0,-4]]){
   const point=new THREE.Vector3(x+.12,y+.45,25).applyMatrix4(head.matrixWorld);
   const into=new THREE.Vector3(0,0,-1).transformDirection(head.matrixWorld);
   const hits=new THREE.Raycaster(point,into).intersectObject(head,false);
   assert.equal(hits.length,1,pet.name+' muzzle '+x+','+y);
  }
 }
});

const poses=['prone','curl','cover','side','belly'];
const restAt=(kind,age,hold=false)=>({kind,age,duration:19,hold});
function catRig(c){return DeckPetArt.rig(new THREE.Group(),c.breed)}
function drawCat(r,c,nap){
 Object.assign(c,{phase:13+(nap?.age||0),nap});DeckPetArt.pose(r,c);
}

test('The five naps bend the same two coats, keep their feet on the deck and do not grow geometry per frame',()=>{
 for(const c of DeckPets.create().cats){
  const r=catRig(c),standing=r.body.geometry;
  let bed,wristCount=0;
  for(const kind of poses){
   for(const age of [.06,.45,.9,1.35,2.16,2.88,3.44,3.78,4.12,4.67,5.15,6.05,7.5,10,11,13.75,15.5,16.6,17.6,18.21,18.97]){
    drawCat(r,c,restAt(kind,age));
    bed??=r.body.geometry;
    assert.notEqual(bed,standing);
    assert.equal(r.body.geometry,bed);
    assert.equal(bed.attributes.position.usage,THREE.DynamicDrawUsage);
    const box=bounds(r.root),size=box.getSize(new THREE.Vector3());
    assert.ok(Math.abs(box.min.y)<1e-5,c.name+' '+kind+' at '+age);
    assert.ok(size.x<10&&size.y<8&&size.z<14,c.name+' '+kind+' '+size.toArray());
    if(age>2.2&&age<17)assert.equal(r.eyes.geometry,r.shell.blink);
    let triangles=0;
    r.root.traverseVisible(o=>{if(o.isMesh)triangles+=o.geometry.index.count/3});
    assert.ok(triangles<18000,c.name+' '+triangles);
   }
   assert.ok(bed.attributes.normal.array.every(Number.isFinite));
   wristCount=Math.max(wristCount,r.root.children.filter(o=>o.name==='wrist').length);
  }
  assert.equal(wristCount,2);
  const count=r.root.children.length;
  for(const kind of poses)drawCat(r,c,restAt(kind,6,true));
  assert.equal(r.root.children.length,count);
  assert.equal(r.head.geometry,r.shell.head);
 }
});

test('Chin, folded paw, tummy and tail follow the pose on both flanks',()=>{
 for(const c of DeckPets.create().cats){
  const r=catRig(c),pawYs=()=>r.legs.map(l=>bounds(l.paw).getCenter(new THREE.Vector3()).y);
  drawCat(r,c,restAt('sit',4,true));
  const seated=r.head.position.y;
  drawCat(r,c,restAt('prone',6,true));
  assert.ok(seated>r.head.position.y*2);
  assert.ok(pawYs().every(y=>y<1));
  const tip=()=>r.tail[2].localToWorld(new THREE.Vector3(0,0,-10));
  drawCat(r,c,restAt('side',6,true));const long=tip().z;
  drawCat(r,c,restAt('curl',6,true));assert.ok(tip().z-long>3);
  assert.ok(Math.abs(r.head.rotation.y)>.8);
  drawCat(r,c,restAt('cover',6));
  const near=r.legs.find(l=>l.end>0&&l.s===(c.breed==='蓝猫'?1:-1));
  assert.ok(near.lower.visible);
  const cover=bounds(near.paw).getCenter(new THREE.Vector3());
  const face=r.head.worldToLocal(cover.clone());
  assert.ok(Math.abs(face.x)>2&&Math.abs(face.x)<7&&face.y>0&&face.y<5&&face.z>10&&face.z<15);
  drawCat(r,c,restAt('cover',12.2));
  assert.ok(bounds(near.paw).getCenter(new THREE.Vector3()).y<cover.y);
  drawCat(r,c,restAt('belly',5.22));
  assert.ok(pawYs().every(y=>y>2.5));
  const before=bounds(near.paw).getCenter(new THREE.Vector3());
  drawCat(r,c,restAt('belly',8));
  assert.ok(bounds(near.paw).getCenter(new THREE.Vector3()).z>before.z+2);
 }
});

test('Waking restores the walking skeleton, including leg turns, whiskers and the shadow',()=>{
 const signature=r=>{
  const parts=[];r.root.updateWorldMatrix(true,true);
  r.root.traverseVisible(o=>{if(o.isMesh)parts.push([o.name,o.matrixWorld.toArray()])});
  return parts;
 };
 for(const c of DeckPets.create().cats){
  const r=catRig(c);
  for(const kind of poses)for(const mode of ['walk','play','alarm','idle']){
   Object.assign(c,{moving:false,fleeing:false,playUntil:0});
   drawCat(r,c,restAt(kind,5.34));
   const same=signature(r);DeckPetArt.pose(r,c);assert.deepEqual(signature(r),same);
   Object.assign(c,{phase:.68,moving:mode==='walk',playUntil:mode==='play'?3:0,
    fleeing:mode==='alarm',nap:mode==='idle'?null:c.nap});
   const fresh=catRig(c);DeckPetArt.pose(r,c);DeckPetArt.pose(fresh,c);
   assert.equal(r.body.geometry,r.shell.body);assert.equal(r.eyes.geometry,fresh.eyes.geometry);
   assert.deepEqual(signature(r),signature(fresh));
  }
 }
});

test('Both companions finish all the sleep poses clear of traffic, without moving in their sleep',()=>{
 const m=DeckPets.create(),seen=m.cats.map(()=>new Set());
 for(let i=0;i<8200;i++){
  const before=m.cats.map(c=>[c.deck,c.x,c.y,c.z]);m.update(.1);
  for(const [j,c] of m.cats.entries()){
   if(!c.nap)continue;
   assert.deepEqual([c.deck,c.x,c.y,c.z],before[j]);
   assert.ok(!c.moving&&!c.fleeing&&!c.path.length&&c.partner==null);
   assert.equal(c.y,DeckRoutes.DECKS[c.deck].y);
   assert.ok(Math.abs(c.z)>10);
   if(c.nap.age>=5.2)seen[j].add(c.nap.kind);
  }
 }
 for(const s of seen)assert.deepEqual([...s].sort(),poses.slice().sort());
});

test('Naps respect a reserved spot, pause, a passing sailor, an unfinished approach and a battle alarm',()=>{
 const m=DeckPets.create(),c=m.cats[0];
 const place={deck:1,x:245,z:12,y:238};
 const ready=()=>Object.assign(c,place,{wait:0,nextNap:0,nap:null,nextSeek:0,path:[],node:1});
 ready();
 m.update(.1,{crew:[{deck:1,x:245,z:-10,y:238,path:[place]}]});
 assert.equal(c.nap,null);
 ready();m.update(.1);m.update(.35);
 assert.ok(c.nap);
 const paused=JSON.stringify(c);
 m.update(0);assert.equal(JSON.stringify(c),paused);
 m.update(.05,{crew:[place]});assert.ok(c.nap.age<.35);
 m.update(.1,{crew:[place]});assert.equal(c.nap,null);
 assert.equal(c.naps,0);
 ready();m.update(.05);m.update(6);
 assert.ok(c.nap);
 m.update(.05,{danger:true});assert.equal(c.nap,null);assert.ok(c.fleeing);
 // A path abandoned before a sailor comes within reach must not show a rub.
 const other=DeckPets.create(),p=other.cats[0];
 Object.assign(p,{partner:0,path:[],wait:0});
 other.update(.1,{crew:[{id:0,x:p.x+42,z:p.z,deck:0,y:198}],tasks:[{kind:'pet'}]});
 assert.ok(p.path.length&&!p.playUntil);
});
