const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),THREE=require('../vendor/three.min.js');
const ctx=vm.createContext({THREE});ctx.window=ctx;
for(const key of ['stack','person-shadow','officer-shapes','props','crew-art','crew-acts','musket','crew-shapes','officers','people','poses','wheel','dive-figures','waterline','physics','cutter']){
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

test('All sixteen crew share geometry on deck, ashore and in the water',()=>{
 const scene=new THREE.Group();
 for(let id=0;id<16;id++){
  const ship=DeckPerson(scene,id);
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

test('both eight-hand boarding parties use articulated stacks and exact palm sockets',()=>{
 const parent=new THREE.Group(),heads=new Set();
 for(const make of [DeckPerson.raider,DeckPerson.skeleton])for(let id=0;id<8;id++){
  const a=DeckPerson(parent,id,make),b=DeckPerson(parent,id,make);
  for(const key of ['head','body','armL','armR','legL','legR']){
   const joint=a.parts[key],mesh=joint.children[0],geo=mesh.geometry;
   assert.equal(mesh.userData.sharedStack,true);
   assert.equal(geo,b.parts[key].children[0].geometry);
   assert.notEqual(joint,b.parts[key]);
   assert.ok(geo.index.count>90&&geo.attributes.position.count===geo.attributes.color.count);
   assert.ok(geo.attributes.normal.count===geo.attributes.color.count);
  }
  heads.add(a.parts.head.children[0].geometry);
  const bounds=new THREE.Box3().setFromObject(a.parts.legL);
  assert.ok(Math.abs(bounds.min.y)<1e-5);
  assert.ok(new THREE.Box3().setFromObject(a.parts.head).max.y>17);
  for(const side of [-1,1]){
   const arm=a.parts[side<0?'armL':'armR'],point=new THREE.Vector3(1.4*side,10,6.2);
   ctx.DeckMusket.enemyGrip(a,side,point);
   arm.updateMatrix();
   const hand=arm.userData.palm.clone().applyMatrix4(arm.matrix);
   assert.ok(hand.distanceTo(point)<1e-6);
  }
 }
 assert.equal(heads.size,16);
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

test('The female captain keeps the same 64 layers, brim contact and single toss, with a separate cache',()=>{
 const head=m=>m.parts.head.children[0].geometry,scene=new THREE.Group();
 const original=actor(6),preview=DeckOfficers.rig(scene,6,'female');
 assert.equal(preview.root,scene);
 DeckPoses.reset(preview);
 assert.notEqual(head(original),head(preview));
 assert.equal(head(actor(6)),head(original),'preview must not change the voyage');
 const art=DeckOfficerShapes.captain('female'),raised=art.arms(1);
 const layers=new Set();
 for(const cells of art.pieces.values())for(const key of cells.keys())layers.add(DeckOfficerShapes.coords(key)[1]);
 assert.deepEqual([...layers].sort((a,b)=>a-b),Array.from({length:64},(_,i)=>i));
 const [x,y,z]=art.touch,a=raised.coin;
 assert.ok(raised.pieces.get('armL').has(DeckOfficerShapes.keyOf(x,y,z)));
 assert.ok(art.pieces.get('head').has(DeckOfficerShapes.keyOf(x,y,z-1)));
 assert.deepEqual([a.x,a.y,a.z,a.thumb],[16,34.5,9,28.5]);
 assert.ok(raised.pieces.get('armR').has(DeckOfficerShapes.keyOf(a.x,a.thumb-.5,a.z)));
 ctx.DeckCharacterArt={captainGender:'female'};
 try{
  const ship=actor(6),land=actor(6),swim=DeckDiveFigures.swimmer(scene,6);
  assert.equal(head(ship),head(preview));
  assert.equal(head(DeckOfficers.rig(scene,6,'male')),head(original));
  for(const key of ['head','body','armL','armR','legL','legR']){
   const geometry=ship.parts[key].children[0].geometry;
   assert.equal(land.parts[key].children[0].geometry,geometry);
   assert.equal(swim.root.getObjectByName(key).children[0].geometry,geometry);
  }
  let above=false,tosses=0,peak=0,disk;
  for(let i=0;i<850;i++){
   frame(ship,true,.01);
   disk=ship.root.getObjectByName('Jack B female · coin');
   if(disk?.visible){
    if(!above)tosses++;
    assert.ok(Math.abs(disk.position.x-a.x*.35)<1e-6);
    assert.ok(Math.abs(disk.position.z-a.z*.35)<1e-6);
    peak=Math.max(peak,disk.position.y);
   }
   above=!!disk?.visible;
  }
  assert.equal(tosses,1);assert.equal(above,false);
  assert.ok(Math.abs(peak-a.y*.35)<.005);
  disk.geometry.computeBoundingBox();
  const box=disk.geometry.boundingBox,dim=box.getSize(new THREE.Vector3());
  assert.ok(box.getCenter(new THREE.Vector3()).length()<1e-5,'centred flip');
  assert.ok(Math.abs(dim.x-dim.y)<1e-5&&dim.z<dim.x*.25,'thin coin');
 }finally{delete ctx.DeckCharacterArt;}
 assert.equal(head(actor(6)),head(original));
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

test('Officer chest and waist have real depth and separate moving clothing',()=>{
 for(const id of [6,7]){
  const art=id===6?DeckOfficerShapes.captain():DeckOfficerShapes.pilot(),m=actor(id);
  const body=Array.from(art.pieces.get('body').keys(),DeckOfficerShapes.coords);
  for(const y of [19,26]){
   const depth=body.filter(([x,h])=>Math.abs(x)<=1&&h===y).map(p=>p[2]);
   assert.ok(new Set(depth).size>=(id===6?14:18),'no empty core in the torso');
  }
  for(const key of ['tails','tie',id===6?'sheath':'sextant']){
   assert.equal(m.parts[key].parent,m.parts.body);
   assert.ok(art.pieces.get(key).size>0);
  }
 }
});

function eachVertex(mesh,fn){
 const pos=mesh.geometry.getAttribute('position'),point=new THREE.Vector3();
 for(let i=0;i<pos.count;i++)fn(point.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld));
}

test('A support boot stays grounded through walking, running and both gangway slopes',()=>{
 for(const id of [6,7]){
  const m=actor(id),p=m.parts;
  for(const slope of [null,{x:0,z:.24},{x:0,z:-.24},{x:.14,z:.19},{x:-.19,z:-.14}]){
   for(let i=-10;i<=10;i++){
    frame(m,false,0);
    p.legL.rotation.x=i*.085;p.legR.rotation.x=-p.legL.rotation.x;
    p.body.position.y=Math.abs(i)*.072;
    m.officer.finish({walking:true,slope});
    m.root.updateMatrixWorld(true);
    let support=Infinity;
    for(const leg of [p.legL,p.legR])eachVertex(leg.children[0],v=>{
     support=Math.min(support,v.y-(slope?slope.x*v.x+slope.z*v.z:0));
    });
    assert.ok(Math.abs(support)<1e-5,'one planted sole and no corners below the surface');
   }
  }
 }
});

test('Officers place a boot on each tread, reversing direction and leaving the stairs cleanly',()=>{
 for(const id of [6,7]){
  const m=actor(id),p=m.parts,normal=p.legL.children[0].geometry;
  for(const [top,bottom,count] of [[159.25,198,12],[198,238,10],[238,278,10]]){
   for(const dir of [-1,1])for(let i=1;i<count*3;i++){
    const c={climbing:true,y:top+(bottom-top)*i/(3*count),path:[{y:dir===1?bottom:top}]};
    const stairs=DeckOfficers.flight(c);
    assert.equal(stairs.down,dir);assert.equal(stairs.count,count);
    frame(m,false,0);m.officer.finish({walking:true,climbing:true,stairs});
    m.root.updateMatrixWorld(true);
    let planted=false;
    for(const leg of [p.legL,p.legR]){
     const shoe=m.root.getObjectByName(leg.children[0].name+' boot');
     assert.ok(shoe.visible);
     eachVertex(shoe,v=>{
      const k=Math.floor(i/3+dir*v.z/stairs.run);
      const plank=i/3*stairs.rise+(k<0?.4:k>=count?-count*stairs.rise:-(k+.5)*stairs.rise+.36);
      assert.ok(v.y>plank-1e-5);
      if(Math.abs(v.y-plank)<1e-5)planted=true;
     });
    }
    assert.ok(planted,'a planted sole on the correct tread');
   }
  }
  frame(m,false,0);p.legL.rotation.x=p.legR.rotation.x=0;m.officer.finish();
  assert.equal(p.legL.children[0].geometry,normal);assert.equal(p.legL.position.z,0);
  assert.equal(m.root.getObjectByName(p.legL.children[0].name+' boot').visible,false);
 }
});

// The back face of the rim lies 1.0 (cutter) or 1.26 units behind
// the shaft centre. Fingers contact that surface, sleeves stay behind it.
test('Both pairs of hands reach the turning rim while the head, cuffs and chest stay clear',()=>{
 for(const id of [6,7])for(const small of [false,true]){
  const m=actor(id),wheel=new THREE.Group(),c={id,deck:-1,x:118,z:-22};
  if(small){
   wheel.position.set(245,-30.5,-12);m.root.position.set(240,-41.4,-12.1);
   DeckOfficers.cutterPoint(m.root.position,c);
  }else{
   wheel.position.set(126,43,-22);m.root.position.set(118,31,-22);
  }
  const grip=DeckWheel.create({wheel},m,id);
  for(const rudder of [-35,-15,0,15,35]){
   frame(m,false,0);grip.draw(.4,c,{owner:id,rudder},small?wheel:null);
   m.officer.finish();m.root.updateMatrixWorld(true);
   const maxX=mesh=>{
    let x=-Infinity;eachVertex(mesh,p=>x=Math.max(x,p.x));return x-wheel.position.x;
   };
   assert.ok(maxX(m.parts.head.children[0])< -2);
   assert.ok(maxX(m.parts.body.children[0])< -3.8);
   for(const arm of ['armL','armR']){
    const part=key=>m.root.getObjectByName('Helm · '+arm+' · '+key);
    const finger=maxX(part('palm'));
    assert.ok(finger>=(small?-1:-1.26)&&finger<-.5);
    assert.ok(maxX(part('sleeve'))< -1.3);
   }
  }
 }
});

test('The first handover clears the wheel, waiting bench and the posts flanking the seat',()=>{
 const foot=(x,z)=>{
  const p=new THREE.Vector3(240+(x-118)*.397,-41.4,z*.55);
  DeckOfficers.cutterPoint(p,{id:6,x,z,deck:0},'rail');return p;
 };
 const mate=new THREE.Vector3(240-22*.397,-41.4,-12.1);
 DeckOfficers.cutterPoint(mate,{id:7,x:96,z:-22,deck:-1},'rail');
 const pilot=actor(7),parts=pilot.parts,watch={id:7,deck:-1,x:96,z:-22};
 // At the waiting mark, test both the planted toe against the outer
 // turn of rope and the swinging arms against the bench's forward edge.
 pilot.root.position.copy(mate);
 for(const dx of [0,1,-1])for(let i=-6;i<=6;i++){
  const moving=dx!==0;
  if(!moving&&i)continue;
  frame(pilot,false,0);
  pilot.root.rotation.y=DeckOfficers.cutterPilotYaw({...watch,dx,moving},.52);
  parts.legL.rotation.x=parts.armR.rotation.x=i*.11;
  parts.legR.rotation.x=parts.armL.rotation.x=-i*.11;
  parts.body.position.y=Math.abs(i)*.12;
  pilot.officer.finish({walking:moving});pilot.root.updateMatrixWorld(true);
  for(const key of ['armL','armR','legL','legR']){
   eachVertex(parts[key].children[0],v=>{
    if(v.y> -37&&v.y< -35.2)assert.ok(v.x>226.7,'swing clears the bench');
    if(v.y< -40.55&&Math.abs(v.z-20)<.825)assert.ok(v.x<236.175,'boot clears the rope');
   });
  }
 }
 const path=[[118,-22],[135,0],[179,6],[210,27]];
 let prev=foot(...path[0]);
 for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[xx,zz]=path[i];
  for(let step=1;step<=100;step++){
   const p=foot(x+(xx-x)*step/100,z+(zz-z)*step/100);
   assert.ok(p.distanceTo(prev)<1,'no jump across a waypoint');
   assert.ok(Math.abs(p.x-245)>8||p.z>4,'clear the handles before moving forward');
   assert.ok(p.distanceTo(mate)>14);
   prev=p;
  }
 }
 assert.ok(prev.x>282&&prev.x<286);
});

test('Opening cutter rigging clears the pilot and the captain all the way onto the rail',()=>{
 // No canvas is required for the sail texture. Use the actual cutter,
 // rigging buffer, seat animation and articulated character meshes.
 ctx.DeckSailcloth={create:()=>({trim:()=>0})};
 const boat=ctx.DeckCutter({root:new THREE.Group()},[]);
 const lines=boat.ropes.geometry.getAttribute('position');
 const ray=new THREE.Raycaster(),a=new THREE.Vector3(),b=new THREE.Vector3();
 function check(m,label){
  m.officer.finish();m.root.updateMatrixWorld(true);
  const meshes=[];
  m.root.traverseVisible(o=>{if(o.isMesh&&o!==m.shadow.mesh)meshes.push(o)});
  assert.ok(meshes.length>5);
  for(let j=0;j<lines.count;j+=2){
   a.fromBufferAttribute(lines,j);b.fromBufferAttribute(lines,j+1);
   ray.far=a.distanceTo(b);ray.set(a,b.sub(a).normalize());
   const hit=ray.intersectObjects(meshes,false)[0];
   assert.ok(!hit,label+' line '+j/2+' crosses '+hit?.object.name);
  }
 }
 const mate=actor(7),watch={id:7,deck:-1,x:96,z:-22};
 frame(mate,false,0);
 boat.point(mate.root.position.set(watch.x,0,watch.z));
 DeckOfficers.cutterPoint(mate.root.position,watch,'intro');
 mate.root.rotation.y=DeckOfficers.cutterPilotYaw(watch,.52);
 check(mate,'pilot waiting');
 const jack=actor(6),rail={id:6,deck:0,x:210,z:27};
 for(let i=0;i<=30;i++){
  frame(jack,false,0);
  boat.point(jack.root.position.set(rail.x,0,rail.z));
  DeckOfficers.cutterPoint(jack.root.position,rail,'rail');
  boat.sit(jack,i/30,2.5+i/40);
  check(jack,'seating '+i);
 }
});

test('Portrait crew carry their own tools and go straight back to work with clear hands',()=>{
 const group=new THREE.Group();
 for(const id of [0,1,2,3,4,5,8,9,10,11,12,13,14,15]){
  const m=actor(id),other=actor(id);
  const before=m.parts.armL.children[0].geometry;
  const enemy=DeckPerson(group,id,DeckPerson.raider);
  assert.ok(!enemy.officer&&enemy.parts.body.children[0].geometry.attributes.color);
  frame(m,true,30);
  assert.equal(m.officer.age,-1);
  DeckPoses.gesture(m,id,1.3,{id},{},[]);
  m.officer.finish();
  assert.ok(m.officer.posing);
  assert.notEqual(before,m.parts.armL.children[0].geometry);
  assert.equal(before,other.parts.armL.children[0].geometry);
  assert.ok(!m.keepsake?.visible);
  for(const p of [m.parts.armR,m.parts.armL,m.parts.body,m.parts.head]){
   const b=new THREE.Box3().setFromObject(p);
   assert.ok([b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z].every(Number.isFinite));
  }
  frame(m,false,1);
  assert.equal(before,m.parts.armL.children[0].geometry);
  assert.equal(m.officer.posing,false);
  for(const key of ['cat','catTail','tools','segment','bite','leaf2','book','logbook','quill','rifle','plane','foreL','foreR']){
   const gear=m.root.getObjectByName(ctx.DeckCrewShapes.profile(id).label+' · '+key);
   if(gear)assert.equal(gear.visible,false);
  }
  for(const side of [-1,1]){
   const h=DeckPoses.hand(m,id,side);
   assert.ok(side*h.x>2.6&&side*h.x<6.5&&h.y>4&&h.y<8);
  }
 }
});

test('The kitten follows the cap, the orange segment reaches the mouth, and neither is a work prop',()=>{
 function action(m,id,t){
  frame(m,true,0);
  m.officer.pose(t);
  m.officer.finish();
  m.root.updateMatrixWorld(true);
 }
 const girl=actor(14);action(girl,14,1.17);
 const cat=girl.root.getObjectByName('Sixin · cat'),tail=girl.root.getObjectByName('Sixin · catTail');
 assert.equal(cat.parent,girl.parts.head);assert.equal(tail.parent,girl.parts.head);
 const bounds=new THREE.Box3().setFromObject(cat);
 assert.ok(bounds.min.y>16&&bounds.max.y>21);
 const swing=tail.rotation.z;action(girl,14,2.79);
 assert.notEqual(tail.rotation.z,swing);
 const fruit=actor(12);
 action(fruit,12,.06);
 const segment=fruit.root.getObjectByName('Juzi · segment');
 const h=new THREE.Box3().setFromObject(segment).getCenter(new THREE.Vector3()).y;
 assert.ok(segment.visible);
 action(fruit,12,1.34);
 const tip=new THREE.Box3().setFromObject(segment).getCenter(new THREE.Vector3());
 const mouth=fruit.parts.head.localToWorld(new THREE.Vector3(0,37*.35-12.25,10.5*.35));
 assert.ok(tip.y>h+3&&tip.distanceTo(mouth)<1.45);
 action(fruit,12,1.75);assert.equal(segment.visible,false);
 action(fruit,12,3.92);assert.equal(segment.visible,true);
 assert.equal(fruit.parts.ribbon,undefined);
});

test('The capstan bar meets both palms for every build, including small and broad crew',()=>{
 for(let id=0;id<16;id++){
  const m=actor(id);frame(m,false,0);
  const z=m.officer.capstan();
  m.officer.finish();
  assert.ok(Number.isFinite(z)&&z>0);
  for(const side of [-1,1]){
   const hand=DeckPoses.hand(m,id,side);
   assert.ok(Math.abs(hand.z-z)<1e-6&&Math.abs(hand.y-8)<1e-6,id+' misses the bar');
   assert.ok(side*hand.x>0&&side*hand.x<=5);
  }
 }
});

function watchFrame(m,id,t){
 frame(m,true,0);m.officer.pose(t);m.officer.finish();m.root.updateMatrixWorld(true);
 const label=ctx.DeckCrewShapes.profile(id).label;
 return key=>m.root.getObjectByName(label+' · '+key);
}
const cell=(x,y,z)=>new THREE.Vector3(x*.35,y*.35,z*.35);
test('The curled leaf crosses the spine with the fingers, then lies flat before the next line',()=>{
 const m=actor(4);
 for(const t of [0,1.35,1.77,2.05,2.3,2.85,3.54,4.61]){
  const get=watchFrame(m,4,t),outer=get('leaf4');
  for(let i=0;i<4;i++){
   const end=get('leaf'+i).localToWorld(cell(2,0,0)),start=get('leaf'+(i+1)).localToWorld(cell(0,0,0));
   assert.ok(end.distanceTo(start)<1e-6,'paper gap at '+t);
  }
  const corner=outer.localToWorld(cell(2,0,10.96));
  if(t<1.4)assert.ok(corner.x>3);
  if(t>=1.35&&t<=2.3){
   const palm=get('foreR').localToWorld(cell(-5.68,.8,9.12));
   assert.ok(palm.distanceTo(corner)<.68,'fingers separated at '+t);
  }
  if(t===2.3)assert.ok(corner.y>11);
  if(t>3.5)assert.ok(corner.x< -3&&corner.y<9.5);
 }
});

test('Hands stay on the ladle, mallet, medicine, pen, plane, rope, spyglass and rifle through the arc',()=>{
 const cases=[
  [1,'L',[-.13,8.84,3.93],'tools'],[2,'R',[-1.22,7.69,7.34],'tools'],
  [3,'R',[-.74,5.51,6.83],'tools'],[5,'L',[8.07,2.77,7.7],'quill',[8.07,2.77,7.7]],
  [8,'L',[6.13,-4.06,8.69],'plane'],[9,'L',[3.3,7.2,6.38],'tools'],
  [11,'R',[-6.33,13.98,8.76],'tools',[2.38,-1.28,3.43]],[13,'L',[9.64,-5.15,11.99],'cord0'],
  [15,'L',[7.36,-3.02,8.21],'rifle',[-6.84,-4.18,-.85]],
  [15,'R',[-6.31,4.92,8.68],'rifle',[8.17,5.35,-.47]]
 ];
 for(const [id,side,palm,tool,hold=[0,0,0]] of cases){
  const m=actor(id);let first,travel=0;
  for(let i=0;i<=48;i++){
   const get=watchFrame(m,id,i/10);
   const hand=get('fore'+side).localToWorld(cell(...palm)),grip=get(tool).localToWorld(cell(...hold));
   assert.ok(grip.distanceTo(hand)<1e-5,id+' '+tool+' at '+i);
   first??=hand;travel=Math.max(travel,hand.distanceTo(first));
   if(id===11&&i>=13&&i<=35){
    const eye=m.parts.head.localToWorld(cell(4.81,10.94,11.74));
    assert.ok(eye.distanceTo(get(tool).localToWorld(cell(0,0,0)))<1e-5);
   }
  }
  assert.ok(travel>.64,id+' did not move the prop');
 }
});

test('Dialogue preserves the action phase, interruptions stow all gear, and a new watch starts fresh',()=>{
 const m=actor(4);
 const advance=(t,talking)=>{
  frame(m,true,0);
  DeckPoses.gesture(m,4,t,talking?{id:4}:null,{},[]);
  m.officer.finish();
  return m.root.getObjectByName('Kent · leaf4');
 };
 const leaf=advance(123.7,true);
 const flat=leaf.rotation.z;
 advance(125.88,false);
 assert.ok(leaf.rotation.z>flat+1);
 const lifting=leaf.rotation.z;
 advance(125.89,true);
 assert.ok(leaf.rotation.z>lifting&&leaf.rotation.z-lifting<.08);
 frame(m,false,.1);
 assert.equal(leaf.visible,false);
 assert.equal(m.parts.armR.rotation.y,0);
 advance(320.6,true);
 assert.equal(leaf.rotation.z,flat);
 advance(326.1,false);
 assert.equal(m.officer.posing,false);
 assert.equal(leaf.visible,false);
});
