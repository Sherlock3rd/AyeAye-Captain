const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('../vendor/three.min.js');
const env=vm.createContext({THREE});
env.window=env;
for(const file of ['deck-routes','deck-guns','deck-interior','deck-rig','deck-stairs','deck-ornament','deck-stack','deck-officer-shapes','deck-props','deck-fire','deck-damage','deck-tools']){
  const name=path.join(__dirname,'..','src',file+'.js');
  vm.runInContext(fs.readFileSync(name,'utf8'),env,{filename:name});
}
function setup(surfaceAt){
  const scene=new THREE.Scene(),world=env.StackShip.create(scene);
  const modules=[];
  for(const side of [-1,1])for(const [band,y] of [-27,-56,-73].entries()){
    for(const [section,x] of [148,226,304,382,460].entries()){
      modules.push({id:[side,band,section].join('/'),x,y,z:side*env.StackShip.slice(y).beam(x),
        band,section,side,grade:0,patched:false,flow:0});
    }
  }
  const ship=env.DeckDamage.create(scene,world,modules,surfaceAt);
  const site=(band,section=2,side=1)=>modules.find(p=>p.band===band&&p.side===side&&p.section===section);
  return {scene,world,modules,ship,site};
}
// Distance of the outermost occupied voxel on a horizontal ray.
function extent(mesh,x,y){
  const m=new THREE.Matrix4();
  let far=0;
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m);
    const a=m.elements;
    if(Math.abs(a[12]-x)<a[0]/2&&Math.abs(a[13]-y)<a[5]/2)
      far=Math.max(far,Math.abs(a[14])+a[10]/2);
  }
  return far;
}

test('floating planks follow the local travelling surface after landing',()=>{
  let tide=0;
  const water=(x,z)=>-72+tide+8*Math.sin(x*.05+z*.02);
  const {ship,scene,site}=setup(water);
  const m=new THREE.Matrix4(),splinters=scene.getObjectByName('Drifting splinters');
  ship.hit(1,site(2));
  for(let i=0;i<150;i++)ship.update(1/60);
  for(tide of [10,-10]){
    ship.update(1/60);
    assert.ok(splinters.count>10);
    for(let j=0;j<splinters.count;j++){
      splinters.getMatrixAt(j,m);
      const e=m.elements;
      assert.ok(Math.abs(e[13]-water(e[12],e[14]))<.56);
    }
  }
});

test('Default shot crosses both hollow decks, preserving floors, opposite side and visibility',()=>{
  const {world,ship,site}=setup();
  const [upper,lower,keel]=world.levels;
  const fronts=[upper.hull[1],lower.hull[1]];
  const intact=fronts.map(m=>m.count);
  const opposite=upper.hull[0].count,keelCount=keel.hull[1].count;
  const deckMatrix=upper.floor.instanceMatrix.array.slice();
  lower.hull[1].visible=false;
  assert.equal(ship.hit(1),304);
  assert.equal(site(0).grade,2);
  assert.equal(ship.state.repairCost,24);
  assert.equal(ship.state.breaches,1);
  assert.equal(ship.state.fires,0);
  assert.ok(ship.state.speedFactor<1);
  assert.equal(lower.hull[1].visible,false);
  fronts.forEach((mesh,k)=>{
    assert.equal(mesh.children.length,1);
    const rebuilt=mesh.children[0];
    assert.equal(mesh.count,0);
    assert.equal(extent(rebuilt,304.5,k?-5:-21),0);
    assert.ok(extent(rebuilt,304.5,k?-29:-3)>0);
    assert.ok(extent(rebuilt,253,-21)>0);
  });
  assert.equal(opposite,upper.hull[0].count);
  assert.equal(keelCount,keel.hull[1].count);
  assert.deepEqual(upper.floor.instanceMatrix.array,deckMatrix);
  ship.hit(-1);
  assert.deepEqual(Array.from(ship.state.cutSides[0]),[304]);
  assert.deepEqual(Array.from(ship.state.cutSides[1]),[304]);
  ship.state.cutSides[0].pop();
  assert.equal(ship.state.cutSides[0].length,1);
  ship.repair();
  assert.ok(ship.state.cutSides.every(xs=>xs.length===0));
  assert.equal(upper.hull[0].count,opposite);
  assert.equal(lower.hull[1].visible,false);
  fronts.forEach((mesh,k)=>{
    assert.equal(mesh.children.length,0);
    assert.equal(mesh.count,intact[k]);
  });
  assert.equal(ship.state.speedFactor,1);
});

test('Scrape, penetration, patch, reopening and repair mutate the same module',()=>{
  const {world,ship,modules,site}=setup();
  const p=site(1),shell=world.levels[1].hull[1];
  const original=extent(shell,304.5,-23);
  ship.hit(1,p,1);
  const dented=extent(shell.children[0],304.5,-23);
  assert.ok(dented>0&&dented<original);
  assert.equal(p.grade,1);
  assert.equal(ship.state.cracks,1);
  assert.equal(ship.state.repairCost,6);
  assert.equal(ship.state.breaches,0);
  assert.equal(ship.patch(p),false);
  ship.hit(1,p,2);
  assert.equal(p.grade,2);
  assert.equal(extent(shell.children[0],304.5,-23),0);
  assert.equal(ship.state.repairCost,24);
  assert.equal(ship.state.breaches,1);
  p.flow=.7;
  assert.equal(ship.patch(p),true);
  assert.ok(extent(shell.children[0],304.5,-23)>original);
  assert.equal(p.patched,true);
  assert.equal(ship.state.patched,1);
  assert.equal(ship.state.cracks,0);
  assert.equal(ship.state.repairCost,12);
  assert.equal(p.flow,0);
  assert.equal(p.grade,2);
  assert.equal(ship.state.breaches,0);
  assert.equal(ship.patch(p),false);
  ship.hit(1,p,2);
  assert.equal(p.patched,false);
  assert.equal(ship.state.breaches,1);
  assert.equal(ship.state.repairCost,24);
  p.flow=.4;
  ship.repair();
  assert.ok(modules.every(p=>!p.grade&&!p.patched&&!p.flow));
  assert.equal(extent(shell,304.5,-23),original);
});

test('Restoring boards and fires derives the same risks and penalties without a pooled hull value',()=>{
  const {ship,modules}=setup();
  ship.hit(1);ship.hit(-1);ship.ignite();
  const real=structuredClone(modules),snapshot=ship.snapshot(),state={...ship.state};
  assert.equal(state.danger,1);assert.equal(state.repairCost,60);
  assert.ok(!('health' in state)&&!('hp' in state)&&!('health' in snapshot));
  ship.repair();real.forEach((p,i)=>Object.assign(modules[i],p));
  ship.restoreSnapshot({...snapshot,health:0});
  assert.deepEqual({...ship.state},state);
  ship.extinguish();assert.equal(ship.state.repairCost,48);assert.equal(ship.state.danger,1);
  ship.patch(modules.find(p=>p.grade===2));
  assert.equal(ship.state.repairCost,36);assert.equal(ship.state.danger,0);
  assert.ok(ship.state.speedFactor>state.speedFactor);
});
test('All 30 modular apertures survive neighbouring cuts and do not obliterate either keel half',()=>{
  const {world,ship,modules}=setup();
  for(const p of modules)ship.hit(p.side,p,2);
  assert.equal(ship.state.breaches,30);
  assert.equal(ship.state.danger,2);
  assert.equal(ship.state.speedFactor,0);
  for(const p of modules){
    const shell=world.levels[p.band].hull[p.side===1?1:0];
    const rebuilt=shell.children[0];
    assert.ok(extent(rebuilt,p.x+.25,p.y+p.band*32+.25)<1,p.id);
    if(p.band===2)assert.ok(extent(rebuilt,p.x-17.25,-9)>2,p.id);
  }
  for(const p of modules)assert.equal(ship.patch(p),true);
  assert.equal(ship.state.breaches,0);
  for(const p of modules){
    const shell=world.levels[p.band].hull[p.side===1?1:0];
    assert.ok(extent(shell.children[0],p.x+.25,p.y+p.band*32+.25)>=Math.abs(p.z)-2,p.id);
  }
  ship.repair();
  assert.ok(world.levels.every(l=>l.hull.every(m=>m.count>0&&!m.children.length)));
});

function boxes(mesh,start=0){
  const out=[],a=mesh.instanceMatrix.array;
  for(let i=start*16;i<mesh.count*16;i+=16){
    out.push({x:a[i+12],y:a[i+13],z:a[i+14],w:a[i],h:a[i+5],d:a[i+10]});
  }
  return out;
}

test('every temporary board, strap and nail clears the four real ports and all leaded windows on 30 sites',()=>{
  const {world,modules,ship}=setup();
  const tools=env.DeckTools.create(world,[]);
  const shells=world.levels.flatMap(({hull},k)=>hull.map(mesh=>{
    const original=boxes(mesh);
    const frames=original.filter(b=>b.d===2 &&
      ((b.w===19 && b.h===15)||(b.w===23 && b.h===17)));
    assert.equal(frames.length,[5,2,0][k]);
    if(k<2){
      assert.equal(frames[0].x,k?109:96);
      assert.equal(frames.at(-1).x,k?135:382);
      assert.ok(frames.some(f=>f.w===23));
      assert.deepEqual(frames.filter(f=>f.w===19).map(f=>f.x),k?[]:[226,382]);
    }
    return {mesh,frames,original};
  }));
  for(const m of modules)ship.hit(m.side,m,2);
  const draw=progress=>tools.draw(0,[],modules.map(m=>({
    kind:'patch',working:true,targetId:m.id,progress
  })),modules,{yards:[]});
  const temporary=mesh=>mesh.children.filter(o=>o.name.startsWith('Shoring ')&&o.visible);
  // Some boards straddle a deck seam and are split across two meshes.
  const earlier=new Map(modules.map(m=>[m.id,0]));
  for(let stage=0;stage<=4;stage++){
    draw(stage*.21);
    const pieces=shells.flatMap(s=>temporary(s.mesh));
    for(const m of modules){
      const count=pieces.filter(b=>b.name.startsWith('Shoring '+m.id+' / '))
        .reduce((n,b)=>n+b.count,0);
      if(!stage) assert.equal(count,0);
      else assert.ok(count>earlier.get(m.id),m.id+' has no new planks in stage '+stage);
      earlier.set(m.id,count);
    }
  }
  const signature=items=>items.map(b=>JSON.stringify(b)).sort();
  for(const s of shells){
    s.cladding=temporary(s.mesh).flatMap(mesh=>boxes(mesh));
    assert.ok(s.cladding.length>0);
    for(const b of s.cladding){
      // Projection along either broadside must miss the entire backing plate,
      // not just a ray through the dark centre of the bore.
      assert.ok(s.frames.every(f=>Math.abs(b.x-f.x)>=(b.w+f.w)/2 ||
        Math.abs(b.y-f.y)>=(b.h+f.h)/2),JSON.stringify(b));
      if(b.h===2 && b.d===2){
        // At the contracting bow and stern each board follows its own
        // supporting strip instead of floating at the module centre's depth.
        assert.ok(s.original.some(o=>o.h===2 && o.d>=5 && o.y===b.y &&
          Math.abs(o.x-b.x)<=(o.w-b.w)/2+.001 &&
          Math.abs(Math.abs(b.z)-Math.abs(o.z)-o.d/2-.8)<.001),JSON.stringify(b));
      }
    }
  }
  for(const m of modules)assert.ok(ship.patch(m));
  draw(1);
  for(const {mesh,original,cladding} of shells){
    const final=mesh.getObjectByName('Punctured planks');
    assert.equal(temporary(mesh).length,0);
    // The complete source buffer includes every shutter, border, barrel
    // and window. Only the non-occluding repair relief may be added.
    for(const attr of ['instanceMatrix','instanceColor']){
      const before=mesh[attr].array;
      assert.deepEqual(final[attr].array.subarray(0,before.length),before);
    }
    assert.deepEqual(signature(boxes(final,original.length)),signature(cladding));
  }
});

test('the four middle deck bores stay clear from either quarter while the adjoining belt is under repair',()=>{
  const {world,ship,modules}=setup();
  const tools=env.DeckTools.create(world,[]);
  const shells=world.levels.slice(0,2).flatMap(({hull},k)=>hull.map(mesh=>{
    const bores=boxes(mesh).filter(b=>b.w===4 && b.h===3 && b.d===2 && b.y===-16.5);
    assert.equal(bores.length,k?0:2);
    // Compare the first visible surface against this ship's original fittings,
    // including the anchor on the bow. Check both fore and aft viewpoints.
    function sightlines(){
      mesh.updateWorldMatrix(true,true);
      return bores.flatMap(b=>[-.7,0,.7].map(dx=>{
        const face=mesh.localToWorld(new THREE.Vector3(b.x,b.y,b.z+Math.sign(b.z)));
        const direction=new THREE.Vector3(dx,-.5,-Math.sign(b.z)).normalize();
        const ray=new THREE.Raycaster(face.addScaledVector(direction,-30),direction,0,31);
        const hit=ray.intersectObject(mesh,true).find(h=>h.object.visible);
        assert.ok(hit,'missing bore at '+b.x);
        return +hit.distance.toFixed(4);
      }));
    }
    return {k,sightlines,intact:sightlines()};
  }));
  for(const band of [0,1]){
    const holes=modules.filter(m=>m.band===band);
    for(const m of holes)ship.hit(m.side,m);
    const draw=()=>tools.draw(0,[],holes.map(m=>({
      kind:'patch',working:true,targetId:m.id,progress:.95
    })),modules,{yards:[]});
    draw();
    for(const s of shells)if(s.k!==band)assert.deepEqual(s.sightlines(),s.intact);
    for(const m of holes)ship.patch(m);
    draw();
    for(const s of shells)assert.deepEqual(s.sightlines(),s.intact);
  }
});

test('reopening a repaired cannon station removes that fitting without disturbing its repaired neighbour',()=>{
  const {world,ship,site}=setup();
  const shell=world.levels[0].hull[1];
  const bore=x=>extent(shell.getObjectByName('Punctured planks')||shell,x,-16.5);
  const intact=[bore(226),bore(382)];
  const a=site(0,1),b=site(0,3);
  ship.hit(1,a);ship.hit(1,b);
  assert.equal(bore(226),0);
  assert.equal(bore(382),0);
  ship.patch(a);
  assert.equal(bore(226),intact[0]);
  assert.equal(bore(382),0);
  ship.patch(b);
  assert.deepEqual([bore(226),bore(382)],intact);
  ship.hit(1,b);
  assert.equal(bore(226),intact[0]);
  assert.equal(bore(382),0);
});

test('Fire propagates between adjacent decks on simulation time; individual and all-fire suppression',()=>{
  const {ship,scene,world,site}=setup();
  const flames=scene.getObjectByName('Deck flames');
  assert.equal(flames.parent,world.levels[0].base);
  assert.equal(flames.visible,false);
  assert.ok(ship.ignite());
  const first=ship.state.firePoints[0];
  assert.equal(first.x,350);
  assert.equal(first.deck,0);
  assert.equal(first.age,0);
  assert.ok(flames.count>0);
  ship.update(0);ship.update(NaN);
  assert.equal(ship.state.repairCost,12);
  ship.update(7);
  assert.equal(ship.state.fires,1);
  ship.update(1);
  assert.equal(ship.state.fires,2);
  assert.equal(ship.state.firePoints[0].age,8);
  assert.equal(ship.state.firePoints[1].deck,1);
  ship.update(8);
  assert.equal(ship.state.fires,4);
  assert.equal(ship.state.breaches,1);
  assert.equal(ship.state.repairCost,4*12+24);
  assert.equal(ship.extinguish(first.id),true);
  assert.equal(ship.extinguish(first.id),false);
  assert.equal(ship.state.fires,3);
  ship.extinguish();
  assert.equal(ship.state.firePoints.length,0);
  assert.equal(ship.state.repairCost,24);
  ship.update(.3);
  assert.ok(flames.visible);
  ship.update(5);
  assert.ok(ship.state.speedFactor<1);
  ship.repair();assert.equal(ship.state.speedFactor,1);
  assert.equal(flames.visible,false);
  const low=site(2,4,-1);
  assert.ok(ship.ignite(low));
  assert.equal(ship.state.firePoints[0].deck,2);
  assert.equal(ship.state.firePoints[0].x,low.x);
  assert.ok(ship.state.firePoints[0].z<0);
  const below=scene.getObjectByName('Flames 2');
  assert.equal(below.parent,world.levels[2].base);
  assert.ok(below.visible);
  ship.update(200);
  assert.equal(ship.state.fires,6);
  assert.equal(ship.state.danger,2);
  ship.repair();
  assert.equal(ship.state.repairCost,0);
  assert.equal(ship.state.fires,0);
  assert.equal(below.visible,false);
});

test('Pre-impact tracer has no damage; world-space debris floats, expires, and resets',()=>{
  const {scene,world,ship,site}=setup();
  const debris=scene.getObjectByName('Drifting splinters');
  const shell=scene.getObjectByName('Shot and impact');
  world.root.position.set(10,2,-2);
  world.root.rotation.z=.01;
  assert.equal(ship.aim(-1,site(2,3,-1)),382);
  ship.update(.15);
  assert.ok(shell.visible);
  assert.equal(ship.state.repairCost,0);
  ship.update(.05);
  ship.hit(-1,site(2,3,-1));
  assert.equal(debris.parent,scene);
  assert.ok(debris.count>=24);
  assert.ok(shell.count>50);
  const m=new THREE.Matrix4();
  debris.getMatrixAt(0,m);
  assert.ok(m.elements[14]<-35);
  world.root.position.y=300;
  for(let i=0;i<150;i++)ship.update(1/60);
  debris.getMatrixAt(0,m);
  assert.ok(Math.abs(m.elements[13]+72)<1);
  assert.equal(shell.visible,false);
  ship.update(3);
  assert.equal(debris.visible,false);
  ship.hit(1);
  ship.repair();
  assert.equal(shell.visible,false);
  assert.equal(debris.visible,false);
});

test('the galley lesson stays at the stove, while independent fires still spread',()=>{
 const {ship,site}=setup(),id=ship.igniteGalley();
 assert.ok(id);assert.equal(ship.igniteGalley(),null);
 ship.update(60);
 const [fire]=ship.state.firePoints;
 assert.equal(ship.state.fires,1);assert.equal(fire.id,id);assert.equal(fire.deck,2);
 assert.equal(fire.x,320);assert.equal(fire.z,-22);
 assert.ok(ship.ignite(site(0,0)));
 ship.update(16);assert.ok(ship.state.fires>=3);
 assert.ok(ship.extinguish(id));assert.ok(ship.state.fires>=2);
});
