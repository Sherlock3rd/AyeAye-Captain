const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),THREE=require('../vendor/three.min.js');
const ctx=vm.createContext({THREE});ctx.window=ctx;
for(const key of ['stack','person-shadow','officer-shapes','officers','people','poses','wheel','dive-figures']){
 const file=require.resolve('../src/deck-'+key+'.js');
 vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
}
const {DeckOfficerShapes,DeckOfficers,DeckPerson,DeckPoses,DeckWheel,DeckDiveFigures}=ctx;
const actor=id=>DeckPerson(new THREE.Group(),id);
const coin=m=>m.root.getObjectByName('Jack B · coin');
function frame(m,free,dt){
 DeckPoses.reset(m);
 m.parts.armL.rotation.x=m.parts.armR.rotation.x=0;
 DeckOfficers.tick(m,free,dt);
 m.officer.display(0,free);
}

test('Only the captain and pilot change, including on shore and in the water',()=>{
 const scene=new THREE.Group();
 for(let id=0;id<16;id++){
  const ship=DeckPerson(scene,id);
  if(id!==6&&id!==7){
   assert.equal(ship.officer,undefined);
   assert.ok(ship.parts.armL.children[0].isInstancedMesh);
   continue;
  }
  const land=DeckPerson(scene,id),diver=DeckDiveFigures.swimmer(scene,id);
  assert.notEqual(ship.officer,land.officer);
  for(const key of ['head','body','armL','armR','legL','legR']){
   const part=ship.parts[key],other=land.parts[key],swim=diver.root.getObjectByName(key);
   assert.notEqual(part,other);
   assert.equal(part.children[0].geometry,other.children[0].geometry);
   assert.equal(part.children[0].geometry,swim.children[0].geometry);
   assert.ok(part.children[0].geometry.index.count>90);
  }
  const bounds=new THREE.Box3().setFromObject(ship.parts.legL);
  assert.ok(Math.abs(bounds.min.y)<1e-6);
  assert.ok(new THREE.Box3().setFromObject(ship.parts.body).max.y<=22.5);
  const custom=DeckPerson(scene,id,(_,box)=>box('body',0,0,0,1,1,1,'#fff'));
  assert.equal(custom.officer,undefined,'a custom enemy paint function takes precedence');
 }
});

test('Jack B keeps the original brim contact and vertical toss, with no idle coin',()=>{
 const m=actor(6),art=DeckOfficerShapes.captain(),raised=art.arms(1);
 const [x,y,z]=art.touch;
 assert.ok(raised.pieces.get('armL').has(DeckOfficerShapes.keyOf(x,y,z)));
 assert.ok(art.pieces.get('head').has(DeckOfficerShapes.keyOf(x,y,z-1)));
 const a=raised.coin;
 assert.deepEqual([a.x,a.y,a.z,a.thumb],[16,34.5,9,28.5]);
 assert.ok(raised.pieces.get('armR').has(DeckOfficerShapes.keyOf(a.x,a.thumb-.5,a.z)));
 const neutral=m.parts.armL.children[0].geometry;
 for(let i=0;i<40;i++)frame(m,true,.1);
 assert.equal(m.officer.age,-1);assert.equal(coin(m),undefined);
 for(let i=0;i<10&&m.officer.age<0;i++)frame(m,true,.1);
 assert.equal(m.officer.count,1);
 let shown=false,tosses=0,peak=0,frames=0;
 for(let i=0;i<3000;i++){
  frame(m,true,.01);
  const c=coin(m);
  if(c?.visible){
   if(!shown)tosses++;
   assert.ok(Math.abs(c.position.x-a.x*.35)<1e-6);
   assert.ok(Math.abs(c.position.z-a.z*.35)<1e-6);
   assert.equal(m.parts.armR.rotation.x,0);
   peak=Math.max(peak,c.position.y);frames++;
  }
  shown=!!c?.visible;
 }
 assert.equal(tosses,1);assert.ok(frames>=80&&frames<=83);
 assert.ok(Math.abs(peak-a.y*.35)<.005);
 assert.equal(m.parts.armL.children[0].geometry,neutral);
 assert.equal(m.officer.count,1);
});

test('A hit, order or speech cancels the gesture immediately and cannot retrigger it',()=>{
 const m=actor(6),neutral=m.parts.armL.children[0].geometry;
 for(let i=0;i<60&&!coin(m)?.visible;i++)frame(m,true,.1);
 assert.ok(coin(m).visible);
 const time=m.officer.age;
 frame(m,true,0);assert.equal(m.officer.age,time);
 frame(m,false,0);
 assert.equal(coin(m).visible,false);assert.equal(m.officer.age,-1);
 assert.equal(m.parts.armL.children[0].geometry,neutral);
 for(let i=0;i<450;i++)frame(m,i%15!==0,.2);
 assert.equal(m.officer.count,1);
 for(let i=0;i<30;i++)frame(m,true,.2);
 assert.equal(m.officer.count,2);
});

test('Watch change uses the sculpted sleeves on both hands and returns the same resting arms',()=>{
 for(const id of [6,7]){
  const m=actor(id),wheel=new THREE.Group();wheel.position.set(126,43,-22);
  const grip=DeckWheel.create({wheel},m,id);
  const person={deck:-1,x:118,z:-22};
  for(const rudder of [0,-32,32]){
   grip.draw(0,person,{owner:id,rudder});
   for(const [key,side] of [['armL',-1],['armR',1]]){
    assert.equal(m.parts[key].visible,false);
    const palm=m.root.getObjectByName('Helm · '+key+' · palm');
    const target=new THREE.Vector3(side*7.15*Math.cos(wheel.rotation.x),12+side*7.15*Math.sin(wheel.rotation.x),6.45);
    assert.ok(target.distanceTo(palm.position)<1e-6);
   }
  }
  grip.draw(0,person,{owner:null,rudder:0});
  assert.ok(m.parts.armL.visible&&m.parts.armR.visible);
  if(id===7){
   const rest=m.parts.armL.children[0].geometry;
   for(let i=0;i<98;i++)frame(m,true,.1);
   assert.notEqual(m.parts.armL.children[0].geometry,rest);
   assert.equal(coin(m),undefined);
   frame(m,false,0);assert.equal(m.parts.armL.children[0].geometry,rest);
  }
 }
});
