const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),THREE=require('../vendor/three.min.js');
const ctx=vm.createContext({THREE});ctx.window=ctx;
for(const key of ['stack','routes','person-shadow','officer-shapes','crew-art','crew-acts','crew-shapes','officers','people','poses','instruments']){
 const file=require.resolve('../src/deck-'+key+'.js');
 vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
}
const {DeckPerson,DeckPoses,DeckInstruments,DeckCrewShapes,DeckOfficerShapes}=ctx;
const world={root:new THREE.Group(),levels:[{cargo:new THREE.Group()}]};
const sailors=Array.from({length:16},(_,id)=>DeckPerson(world.root,id));
const {draw}=DeckInstruments.create(world,sailors);
function play(id,kind,t){
 const m=sailors[id];
 DeckPoses.reset(m);m.officer.display(t,false);
 draw(id,kind,true,t);m.officer.finish();
 m.root.updateMatrixWorld(true);return m;
}

// Inspect the actual blocks, not only the public wrist target. Measurements
// are in local soundboard coordinates (neck +X, face +Z).
function blocks(mesh,reference){
 const toLocal=reference.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
 mesh.geometry.computeBoundingBox();
 const mat=new THREE.Matrix4();
 return Array.from({length:mesh.count},(_,i)=>{
  mesh.getMatrixAt(i,mat);
  return mesh.geometry.boundingBox.clone().applyMatrix4(mat.premultiply(toLocal));
 });
}
test('The fingers take turns stopping real strings while bow hair and pick touch them',()=>{
 for(const kind of ['violin','guitar']){
  const fiddle=kind==='violin',m=play(0,kind,0),find=name=>m.root.getObjectByName(name);
  const instrument=find(fiddle?'Violin':'Guitar');
  const strings=blocks(instrument,instrument).filter(b=>b.max.x-b.min.x>9&&b.max.z-b.min.z<.1);
  assert.equal(strings.length,fiddle?4:6);
  const stopped=new Set(),sounded=new Set();
  for(let frame=0;frame<72;frame++){
   play(0,kind,frame/60);
   const pads=blocks(find('Fretting arm · grip'),instrument).filter(b=>b.min.z>1.25);
   assert.equal(pads.length,3);
   const pressed=pads.map((p,i)=>{
    const depth=strings[0].max.z-p.min.z;
    assert.ok(depth<.02,'finger goes through the strings');
    if(strings.some(s=>s.intersectsBox(p))){stopped.add(i);return true;}
    return false;
   });
   assert.ok(pressed.includes(true)&&pressed.includes(false),'lift and stop');
   if(fiddle){
    const bow=find('Bow'),hair=blocks(bow,instrument).find(b=>b.max.y-b.min.y>10&&b.max.z-b.min.z<.2);
    assert.ok(hair&&hair.min.x>.2&&hair.max.x<1.3);
    for(const string of strings)assert.ok(string.intersectsBox(hair.clone().expandByScalar(.001)));
   }else{
    const pick=blocks(find('Strumming arm · grip'),instrument).at(-1);
    assert.ok(pick.min.x>.1&&pick.max.x<1.25,'pick over the sound hole');
    strings.forEach((s,i)=>{if(s.intersectsBox(pick))sounded.add(i);});
   }
  }
  assert.equal(stopped.size,3);
  if(!fiddle)assert.equal(sounded.size,6);
 }
});
test('Sample the instrument shell against each performer’s head and jacket voxels',()=>{
 const mat=new THREE.Matrix4(),pt=new THREE.Vector3();
 for(const [id,m] of sailors.entries()){
  if(!DeckCrewShapes.has(id))continue;
  const pieces=DeckCrewShapes.shape(id).pieces;
  for(const kind of ['violin','guitar']){
   // The shift towards the body peaks between the opening beats.
   for(let frame=0;frame<100;frame++){
    const time=.08*frame;
    play(id,kind,time);
    for(const area of ['head','body']){
     const cells=pieces.get(area),part=m.parts[area].children[0];
     for(const name of kind==='violin'?['Violin','Bow']:['Guitar']){
      const mesh=m.root.getObjectByName(name);
      const inv=part.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
      for(let i=0;i<mesh.count;i++){
       mesh.getMatrixAt(i,mat);mat.premultiply(inv);
       for(const x of [-.48,0,.48])for(const y of [-.48,0,.48])for(const z of [-.48,.48]){
        pt.set(x,y,z).applyMatrix4(mat);
        // Shell pivots and voxel stride from deck-officers.
        const yy=pt.y+(area==='head'?12.25:0);
        const key=DeckOfficerShapes.keyOf(Math.round(pt.x/.35),Math.floor(yy/.35),Math.round(pt.z/.35));
        if(cells.has(key))assert.fail(name+' block '+i+' in '+id+' '+area);
       }
      }
     }
    }
   }
  }
  draw(null,null,false,2);
  for(const key of ['armR','armL'])assert.equal(m.parts[key].visible,true);
  assert.ok(!m.root.getObjectByName('Fretting arm'));
 }
});
