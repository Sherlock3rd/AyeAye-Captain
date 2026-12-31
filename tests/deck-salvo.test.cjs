const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('../vendor/three.min.js');
const env=vm.createContext({THREE});env.window=env;
for(const name of ['routes','guns','interior','rig','stairs','ornament','stack','officer-shapes','props','person-shadow',
 'crew-art','crew-acts','musket','crew-shapes','officers','people','fire','damage','salvo','orders','poses','duty','tools']){
  const file=path.join(__dirname,'..','src','deck-'+name+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),env,{filename:file});
}
function setup(surface){
  const scene=new THREE.Scene(),world=env.StackShip.create(scene);
  const sal=env.DeckSalvo.create(world,surface);
  const fx=scene.getObjectByName('Outgoing broadside');
  return {scene,world,sal,fx};
}
function box(mesh,i){
  const e=mesh.instanceMatrix.array,n=i*16;
  return new THREE.Vector3(e[n+12],e[n+13],e[n+14]);
}
const shot=(x,side,ammo='solid')=>({x,side,ammo});

test('a practice round sounds at the muzzle and its real water contact, never on reset',t=>{
 const heard=[];
 env.DeckAudio={naval:(kind,p)=>heard.push([kind,p.y])};
 t.after(()=>{delete env.DeckAudio});
 const {sal}=setup(()=>-54);
 sal.launch([shot(248,1)]);sal.draw(.1,'ship');
 assert.deepEqual(heard,[['cannon',9.5]]);
 sal.draw(2,'ship');
 assert.equal(heard.length,2);assert.equal(heard[1][0],'splash');
 assert.ok(Math.abs(heard[1][1]+54)<.15);
 sal.launch([shot(248,-1)]);sal.reset();sal.draw(3,'ship');
 assert.equal(heard.length,3);assert.equal(heard[2][0],'cannon');
});

test('each assigned muzzle matches the original rendered bore on either side, including roll and pitch',()=>{
  const {sal,fx,world}=setup();
  world.root.rotation.set(.1,0,.04);
  world.root.position.set(-4,6,2);
  for(const side of [-1,1])for(const x of [248,340,226,382]){
    const deck=[226,382].includes(x)?1:0;
    const original=deck?world.levels[0].hull[side>0?1:0]:world.levels[0].cargo;
    const e=original.instanceMatrix.array;
    let face;
    for(let i=0;i<original.count;i++){
      const j=i*16;
      if(e[j]===4&&e[j+5]===3&&e[j+10]===(deck?2:1)&&e[j+12]===x&&
        e[j+13]===(deck?-16.5:9.5)&&e[j+14]*side>0){
        face=box(original,i);face.z+=side*e[j+10]/2;
      }
    }
    assert.ok(face);
    sal.reset();
    sal.launch([{...shot(x,side),deck}]);
    sal.draw(0,'ship');
    assert.ok(fx.visible&&fx.count>30);
    assert.ok(box(fx,0).distanceTo(original.localToWorld(face))<.00005);
  }
});

test('a mixed broadside splits into three arcs, hangs on pause, then hits the actual water',()=>{
  const {sal,fx,world}=setup(()=>-55);
  assert.equal(sal.launch([shot(248,1),shot(340,-1,'fireball'),shot(382,1,'chain')]),3);
  assert.equal(sal.state.active,3);assert.equal(sal.state.fired,3);
  assert.equal(sal.state.lastAmmo,'chain');assert.equal(sal.state.lastVolley,3);
  sal.draw(.4,'ship');
  const visible=()=>fx.instanceMatrix.array.slice(0,fx.count*16);
  const before=visible();
  sal.draw(0,'ship');sal.draw(NaN,'ship');
  assert.deepEqual(visible(),before);
  sal.draw(0,'2');assert.ok(!fx.visible);
  sal.draw(0,'ship');assert.deepEqual(visible(),before);
  // Only the solid shot has hit after .75 s. The chain flies highest.
  world.root.position.y=200;
  sal.draw(.35,'ship');
  assert.equal(sal.state.active,2);assert.equal(sal.state.splashes,1);
  const points=Array.from({length:fx.count},(_,i)=>box(fx,i));
  assert.ok(points.some(p=>p.x<290&&p.z>200&&Math.abs(p.y+55)<2));
  assert.ok(points.some(p=>p.x===340&&p.z<-150&&p.y<0));
  assert.ok(points.some(p=>p.x>=368&&p.z>130&&p.y>-30));
  // This chain shot leaves the lower bore, 26 units below the deck gun.
  sal.draw(.21,'ship');assert.equal(sal.state.active,1);
  sal.draw(.34,'ship');assert.equal(sal.state.splashes,3);
  assert.equal(sal.state.active,0);assert.ok(fx.visible);
  sal.draw(2,'ship');assert.ok(!fx.visible);assert.equal(fx.count,0);
});

test('continuous reloads preserve in-flight rounds and reset discards all plumes',()=>{
  const {sal,fx}=setup();
  const both=[shot(248,1),shot(226,-1),shot(226,1),shot(382,-1),shot(340,-1),shot(382,1)];
  assert.equal(sal.launch([shot(180,1),shot(304,1),shot(456,-1)]),0,'no retired or decorative ports');
  for(let i=0;i<4;i++){
    sal.launch(both);sal.draw(.12,'ship');
  }
  assert.equal(sal.state.active,24);assert.equal(sal.state.lastVolley,6);
  assert.equal(sal.launch([]),0);
  assert.equal(sal.launch([null,shot(NaN,1),shot(340,0),shot(226,1,'unknown')]),0);
  sal.draw(1,'ship');assert.equal(sal.state.splashes,24);assert.ok(fx.visible);
  sal.launch(both);
  sal.reset();sal.draw(.1,'ship');
  assert.equal(sal.state.lastAmmo,null);
  assert.equal(sal.state.active+sal.state.fired+sal.state.splashes,0);
  assert.equal(fx.count,0);assert.equal(fx.visible,false);
});

test('the working anchor pays out, reverses and remains a solid body after cathead damage',()=>{
  const {world,scene}=setup();
  const duty=env.DeckDuty.create(world,[]);
  const chain=world.anchor.getObjectByName('Anchor chain');
  const run=(anchor,anchorProgress,anchored)=>duty.draw(0,[],[],{anchor,anchorProgress},{anchored});
  run(null,0,false);assert.equal(chain.visible,false);
  run('anchor',.25,false);assert.equal(chain.count,12);
  assert.equal(world.anchor.stock.position.y,-24);
  run(null,0,true);assert.equal(chain.count,48);
  for(let i=0;i<chain.count;i++){
    const p=box(chain,i);
    if(Math.abs(p.y+48.5)<5)assert.ok(p.x>477);
  }
  run('weigh',.75,true);assert.equal(world.anchor.stock.position.y,-24);
  const bow={id:'bow',side:1,section:4,band:0,x:460,y:-27,z:48,grade:0};
  const damage=env.DeckDamage.create(scene,world,[bow]);
  damage.hit(1,bow);run(null,0,true);assert.equal(world.anchor.visible,true);
  damage.patch(bow);run(null,0,true);assert.equal(world.anchor.visible,true);
  world.levels[0].hull[1].visible=false;
  run(null,0,true);assert.equal(world.anchor.visible,false);
  run(null,0,false);assert.equal(world.anchor.stock.position.length(),0);
});

test('loading, public sail orders and emergency work release the previous pose and tools',()=>{
  const {world}=setup();
  const hand=env.DeckPerson(world.root,0),{root,parts}=hand;
  const hands=[hand],crew=[{x:248,z:24}];
  const duty=env.DeckDuty.create(world,hands),gear=env.DeckTools.create(world,hands);
  function pose(job){
    env.DeckPoses.reset(hand);hand.officer.display(1,false);
    gear.draw(1,crew,[job],[],{yards:[]});
    duty.draw(1,crew,[job],{},{});
    hand.officer.finish();
  }
  const gun={kind:'load',gunX:248,side:1,working:true,deck:0};
  for(const targetId of ['solid','chain','fireball']){
    pose({...gun,targetId,progress:.25});
    assert.ok(root.getObjectByName('Duty '+targetId).visible);
    pose({...gun,targetId,progress:.75});
    assert.equal(root.getObjectByName('Duty '+targetId).visible,false);
    assert.equal(root.getObjectByName('Duty rod').visible,true);
  }
  pose({kind:'sail',yardId:'main',working:true,progress:.5});
  assert.equal(root.getObjectByName('Duty rod').visible,false);
  const brace=root.getObjectByName('Brace grip');
  assert.ok(brace.visible);
  for(const s of [-1,1])assert.ok(hand.officer.hand(s).distanceTo(brace.position.clone().setX(s*4.5))<1e-4);
  assert.ok(root.children.some(o=>o.isInstancedMesh&&o.visible));
  pose({kind:'injured',injured:true});
  assert.equal(parts.body.rotation.x,0);assert.equal(parts.legL.scale.y,1);
  assert.ok(!root.children.some(o=>o.isInstancedMesh&&o.visible));
});
