const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../vendor/three.min.js'),DeckWorld=require('../src/deck-world.js');

function flagship(){
  const env=vm.createContext({THREE,DeckWorld});
  env.window=env;
  for(const file of ['deck-routes','deck-guns','deck-interior','deck-rig','deck-stairs','deck-ornament','deck-stack']){
    const path=require.resolve('../src/'+file+'.js');
    vm.runInContext(fs.readFileSync(path,'utf8'),env,{filename:path});
  }
  return env.StackShip.create(new THREE.Scene());
}

// Sample the actual instances around the pilot's feet at 4.45 s of boarding.
// A visible rail cap or post still blocks the passage even if its base is gone.
function blocked(world,side){
  const path=new THREE.Box3(new THREE.Vector3(299.1,6.6,58*side-12),
    new THREE.Vector3(322.9,24,58*side+12));
  const m=new THREE.Matrix4(),box=new THREE.Box3();
  world.root.updateMatrixWorld(true);
  let hit=false;
  world.levels[0].cargo.traverseVisible(o=>{
    if(!o.isInstancedMesh)return;
    o.geometry.computeBoundingBox();
    for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,m);
      box.copy(o.geometry.boundingBox).applyMatrix4(m.premultiply(o.matrixWorld));
      if(box.intersectsBox(path)){hit=true;break}
    }
  });
  return hit;
}

test('Boarding opens the quay-facing rail only and restores it on departure',()=>{
  const world=flagship();
  for(const [id,offset,heading,side] of [['a',-520,180,1],['a',0,0,-1],['b',0,0,1]]){
    const {east,north}=DeckWorld.ports.find(p=>p.id===id);
    const state={east,north:north+offset,heading,docked:true,time:0,sail:0,roughness:0};
    world.trim(state);
    assert.equal(blocked(world,side),false);
    assert.equal(blocked(world,-side),true);
    world.trim({...state,docked:false});
    assert.equal(blocked(world,side),true);
  }
});
