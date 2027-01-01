/* Check the real Three.js transforms after animation, including the separate
   head, glove and forearm meshes. A screenshot can conceal a detached grip. */
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),THREE=require('../vendor/three.min.js');
const ctx=vm.createContext({THREE});ctx.window=ctx;
for(const key of ['stack','interior','rig','ornament','guns','routes','stairs','person-shadow',
 'officer-shapes','props','goods','adventure','catch-art','angling','crew-art','crew-acts','musket',
 'crew-shapes','officers','people','poses','tools','orders','duty','crew-presence','rest','routine']){
 const file=require.resolve('../src/deck-'+key+'.js');
 vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
}
const {DeckPoses:P,DeckGuns:G,DeckRoutine:R,DeckMusket:M,DeckAngling,DeckAdventure}=ctx;
const world=ctx.StackShip.create(new THREE.Group());
const sailors=Array.from({length:16},(_,id)=>ctx.DeckPerson(world.root,id));
const working=sailors.filter(m=>m.officer.grip);
const crew=sailors.map((_,id)=>({id,x:0,z:0,deck:0,moving:false}));
const tasks=sailors.map(()=>({})),rescue={state:{tasks,transports:[]}};
const tools=ctx.DeckTools.create(world,sailors),duty=ctx.DeckDuty.create(world,sailors);
const presence=ctx.DeckCrewPresence({world,sailors,sim:{crew},rescue,duel:{state:{side:1}}});
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
function reset(m,t=0){
 P.reset(m);m.officer.display(t,false);
 m.root.position.set(0,0,0);m.root.rotation.set(0,0,0);m.root.visible=true;
}
function near(a,b,title,epsilon=1e-4){
 const d=a.distanceTo(b);
 assert.ok(d<epsilon,title+' missed by '+d+' at '+a.toArray()+' vs '+b.toArray());
}
const point=(obj,local=V())=>obj.localToWorld(local);
const palm=(m,side)=>point(m.root,m.officer.hand(side));
function checkPair(m,handle,y=0,width=4.5){
 assert.ok(handle.visible,handle.name);
 for(const s of [-1,1])near(palm(m,s),point(handle,V(s*width,y,0)),handle.name+' / '+m.officer.id);
}

// Surface contact is expected at the cheek, chest and shoulder. Test against
// cells with all six neighbours present, in the animated part's own frame.
const samples=new Map(),cores=new WeakMap();
function surface(mesh){
 const key=mesh.userData.prop||'musket';
 if(samples.has(key))return samples.get(key);
 const out=[],mat=new THREE.Matrix4();
 if(mesh.isInstancedMesh){
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,mat);
   out.push(V().applyMatrix4(mat));
   for(const x of [-.43,.43])for(const y of [-.43,.43])for(const z of [-.43,.43])
    out.push(V(x,y,z).applyMatrix4(mat));
  }
 }else{
  const pos=mesh.geometry.attributes.position;
  for(let i=0;i<pos.count;i++)out.push(V().fromBufferAttribute(pos,i));
 }
 samples.set(key,out);
 return out;
}
function checkClearance(m,...items){
 const id=m.officer.id;
 if(!m.officer.grip&&id!==7)return;
 if(!cores.has(m)){
  const parts=(id===7?ctx.DeckOfficerShapes.pilot():ctx.DeckCrewShapes.shape(id)).pieces,core={};
  for(const area of ['body','head']){
   const map=parts.get(area);
   core[area]=new Set([...map.keys()].filter(k=>[-1,1,-256,256,-65536,65536].every(n=>map.has(k+n))));
  }
  cores.set(m,core);
 }
 m.root.updateMatrixWorld(true);
 const p=V(),transform=new THREE.Matrix4();
 for(const area of ['body','head']){
  const inv=m.parts[area].children[0].matrixWorld.clone().invert(),cells=cores.get(m)[area];
  for(const root of items)root.traverseVisible(item=>{
   if(!item.userData.prop&&item!==m.gun)return;
   transform.multiplyMatrices(inv,item.matrixWorld);
   for(const v of surface(item)){
    p.copy(v).applyMatrix4(transform);
    const k=ctx.DeckOfficerShapes.keyOf(Math.round(p.x/.35),Math.floor((p.y+(area==='head'?12.25:0))/.35),Math.round(p.z/.35));
    if(cells.has(k))assert.fail(item.name+' penetrated '+area+' of sailor '+id+' at '+p.toArray());
   }
  });
 }
}

test('Trigger and supporting hand stay on the same musket through aim, recoil, reload and walking',()=>{
 const heading=.73;
 for(const m of [...working,sailors[7]]){
  const {id}=m.officer,c=crew[id],gun=m.gun;
  for(const [kick,reload,moving] of [[0,0,false],[.2,6,false],[0,5.5,false],[0,2,false],[0,.9,true]]){
   reset(m);c.moving=moving;
   tasks[id]={kind:'smallarms',rifleYaw:heading,weapon:'musket',weaponReload:reload,shotFlash:kick};
   presence.draw(1.3);m.officer.finish({walking:moving});
   assert.ok(gun.visible);
   checkClearance(m,gun);
   near(palm(m,1),point(gun,M.trigger.clone()),'trigger '+id);
   near(palm(m,-1),point(gun,M.fore.clone()),'forestock '+id);
   const flash=gun.getObjectByName('Musket flash');
   assert.equal(flash.visible,kick>0);
   if(kick){
    near(point(flash),point(gun,M.muzzle.clone()),'muzzle');
    const bore=point(gun,V(0,0,1)).sub(point(gun));
    assert.ok(Math.abs(Math.atan2(bore.x,bore.z)-heading)<1e-6);
    const look=point(m.parts.head,V(0,0,1)).sub(point(m.parts.head));
    assert.ok(Math.abs(Math.atan2(look.x,look.z)-heading)<1e-6,'sight line '+id);
   }
  }
  tasks[id]={};c.moving=false;
  reset(m);presence.draw(2);assert.ok(!gun.visible);
  if(id===7){
   for(const arm of [m.parts.armL,m.parts.armR])assert.ok(arm.children[0].visible);
   m.root.traverseVisible(mesh=>assert.doesNotMatch(mesh.name,/^Musket · arm/));
  }
 }
});

test('All eight gun berths clear the bunks and the rammer meets the breech at full stroke',()=>{
 for(const g of G.ship){
  const post=G.playerPost(g);
  const breech=G.playerBreech(g,ctx.StackShip.slice(g.deck?-16:0).beam(g.x));
  for(const bunk of R.spots.filter(b=>b.pose==='sleep'&&b.deck===g.deck)){
   assert.ok(Math.abs(bunk.x-g.x)>18,'clear barrel and carriage '+g.key);
   assert.ok(Math.abs(bunk.x-post.x)>16,'leave room for both arms '+g.key);
  }
  for(const m of working){
   const id=m.officer.id;
   Object.assign(crew[id],post);
   for(const [progress,type] of [[.01,'solid'],[.3,'chain'],[.54,'solid'],[.56,'rod'],[.6625,'rod'],[.8875,'rod']]){
    reset(m);m.root.position.set(post.x,0,post.z);
    tasks[id]={kind:'load',working:true,side:g.side,deck:g.deck,gunX:g.x,targetId:type,progress};
    duty.draw(.5,crew,tasks);m.officer.finish();
    const grip=m.root.getObjectByName('Duty '+type);
    checkPair(m,grip);
    checkClearance(m,grip);
    if(progress>.6)near(point(grip.head),V(breech.x,breech.y,breech.z),'rammer '+g.key);
   }
   tasks[id]={};
  }
 }
});

test('The mallet hits its nail, and pump and pail rotate about the hands',()=>{
 for(const m of working){
  const id=m.officer.id,c=crew[id];
  Object.assign(c,{deck:0,z:-12,x:0});
  for(const u of [0,.25,.5,.68,.93]){
   const clock=(3+u-id*.17)/1.58;
   reset(m);tasks[id]={kind:'refit',working:true,targetId:'rudder',x:0,z:0};
   tools.draw(clock,crew,tasks,[],{yards:[]});m.officer.finish();
   const mallet=m.root.getObjectByName('Repair mallet');
   assert.ok(mallet.visible&&mallet.isInstancedMesh);
   checkClearance(m,mallet,m.root.getObjectByName('Repair planks'));
   near(point(mallet),palm(m,1),'mallet');
   if(!u)near(point(mallet,V(0,-4.75,-3.125)),point(m.root,V(4.75,5.25,9)),'nail');
   for(const kind of ['pump','fire']){
    reset(m);
    P.emergency(m,id,c,{kind,working:true,targetId:1},clock,{firePoints:[{id:1,x:2,z:9,deck:0}]});
    m.officer.finish();
    const {bucket,handle}=m.emergency;
    if(kind==='pump')checkPair(m,handle);
    else checkPair(m,bucket,-1.54);
    checkClearance(m,kind==='pump'?handle:bucket);
   }
  }
  tasks[id]={};
 }
});

test('Swabbing, hoisting, bracing, meals and cutlass swings stay outside the crew',()=>{
 for(const m of working){
  const id=m.officer.id,c=crew[id],kit=P.workKit(m);
  const make=key=>ctx.DeckProps.make(m.root,key);
  const meal={bowl:make('bowl'),spoon:make('spoon')};
  for(let i=0;i<=20;i++){
   const clock=5.7*i/20;
   for(const kind of ['deck','flag','clothes']){
    reset(m);c.z=kind==='clothes'?-14:-2;
    P.work(m,id,c,kit,kind,clock,world,null,clock);m.officer.finish();
    checkPair(m,kit.grip);checkClearance(m,kit.root);
   }
   kit.root.visible=false;
   for(const cook of [true,false]){
    reset(m);meal.spoon.visible=false;
    P.meal(m,meal,cook,clock);m.officer.finish();
    checkClearance(m,meal.bowl,meal.spoon);
   }
   meal.bowl.visible=false;
   reset(m);Object.assign(c,{x:266,z:24,deck:0});
   tasks[id]={kind:'sail',working:true,yardId:'main',z:24};
   tools.draw(clock,crew,tasks,[],{yards:[]});m.officer.finish();
   const brace=m.root.getObjectByName('Brace grip');
   checkPair(m,brace);checkClearance(m,brace);
   reset(m);tasks[id]={kind:'boarding',working:true,weapon:'cutlass'};
   presence.draw(clock);m.officer.finish();
   const sword=m.root.getObjectByName('Boarding cutlass');
   assert.ok(sword.visible);
   checkClearance(m,sword);
   tasks[id]={};
  }
 }
});

test('Drinking and meals use separate props, with reachable toasts on either hand',()=>{
 for(const m of working){
  const group=ctx.StackShip.group(m.root),make=key=>ctx.DeckProps.make(group,key);
  const kit={group,bowl:make('bowl'),spoon:make('spoon')};
  for(const gap of [0,13.5,15,17])for(const side of [-1,1]){
   const yaw=.71,rotate=v=>v.applyAxisAngle(V(0,1,0),yaw);
   for(const elapsed of [.38,.95,1.28,1.61,2.1,2.5,3,3.71,4.08]){
    reset(m);m.root.position.copy(rotate(V(-side*gap/2,0,0)));
    P.drink(m,kit,{side,elapsed,gap,yaw,clink:gap?0:null});m.officer.finish();
    const mug=kit.tankard;
    assert.ok(mug.visible&&!kit.bowl.visible&&!kit.spoon.visible);
    checkClearance(m,mug);
    near(point(mug,V(0,-.15,-2.25)),palm(m,side),'tankard handle');
    if(gap&&elapsed===1.61)near(point(mug),rotate(V(-side*1.575,12.55,6.36+Math.max(0,15-gap)*.5)),'rim contact');
    if(elapsed===3)assert.ok(mug.rotation.x<-.75);
   }
  }
  for(const age of [.33,1,3.5,6.4,7.97]){
   reset(m);P.meal(m,kit,false,age);m.officer.finish();
   assert.ok(!kit.tankard.visible&&kit.bowl.visible&&kit.spoon.visible);
   checkClearance(m,kit.bowl,kit.spoon);
  }
  group.visible=false;
 }
});

test('Spoons sit in the hand, open upwards and reach the moving lip on both sides',()=>{
 for(const m of working){
  const group=ctx.StackShip.group(m.root),make=key=>ctx.DeckProps.make(group,key);
  const kit={group,bowl:make('bowl'),spoon:make('spoon')},id=m.officer.id;
  const side=id%2?-1:1;
  for(let i=0;i<=50;i++){
   const beat=i*.04,age=(beat+2.04-.49*(id%4))/(1+.035*(id%3));
   reset(m);P.meal(m,kit,false,age);m.officer.finish();
   const spoon=kit.spoon;
   near(point(spoon,V(0,-.3,0)),palm(m,side),'thumb on spoon '+id);
   assert.ok(V(0,0,1).applyQuaternion(spoon.quaternion).y>.7);
   assert.equal(spoon.scale.y,4.8);
   if(beat>=.92&&beat<=1.08){
    const lip=point(m.parts.head,m.officer.lip.clone());
    near(point(spoon,V(0,.5,0)),lip,'spoon at lip '+id,.25);
   }
   if(kit.food?.visible)near(point(kit.food),point(spoon,V(0,1.4/4.8,.22)),'food in scoop');
   checkClearance(m,spoon);
  }
  group.visible=false;
 }
});

test('Painted ship faces do not compete for the same depth at overlapping pixels',()=>{
 const meshes=world.levels.flatMap(l=>[l.cargo,l.stairs,l.floor,...l.hull,...l.walls.map(w=>w.mesh)]).filter(Boolean);
 world.rig.traverse(m=>{if(m.isInstancedMesh&&m.instanceColor)meshes.push(m)});
 for(const mesh of meshes){
  const matrix=mesh.instanceMatrix.array,colors=mesh.instanceColor.array;
  for(let a=0;a<3;a++)for(const sign of [-1,1]){
   const u=(a+1)%3,v=(a+2)%3,planes=new Map();
   for(let i=0;i<mesh.count;i++){
    const p=16*i,depth=matrix[p+12+a]+sign*matrix[p+5*a]/2;
    const key=Math.round(depth*1000),plane=planes.get(key)||[];
    for(const j of plane){
     const overlap=b=>matrix[p+5*b]+matrix[16*j+5*b]-2*Math.abs(matrix[p+12+b]-matrix[16*j+12+b]);
     if(overlap(u)<.001||overlap(v)<.001)continue;
     for(let c=0;c<3;c++)assert.equal(colors[i*3+c],colors[j*3+c],
      'coplanar colours at '+[mesh.name,i,j,a,depth]);
    }
    plane.push(i);planes.set(key,plane);
   }
  }
 }
});

test('Each bunk has a separate quilt, and stacked furniture never paints the same volume twice',()=>{
 const bunks=R.spots.filter(p=>p.pose==='sleep'&&p.deck===1);
 const printed=[];
 ctx.deckFurnish((deck,x,z,y,w,d,h,ink)=>{
  if(deck===1&&x>=235&&x<=367&&Math.abs(z)>=19&&Math.abs(z)<=31||
     deck===2&&x>=310&&x<=330&&z>=-35&&z<=-19&&y>=9)
    printed.push({deck,x,z,y,w,d,h,ink});
 });
 for(const spot of bunks){
  assert.ok(printed.some(b=>b.deck===1&&Math.abs(b.x-spot.x)<10&&
   Math.abs(b.z-spot.bedZ)<5&&b.y+b.h===spot.height+1));
 }
 const pot=printed.filter(b=>b.deck===2);
 assert.ok(pot.some(p=>p.ink==='#d95122')&&pot.some(p=>p.ink==='#91a6ac'));
 const active=[];
 for(const a of printed.sort((a,b)=>a.x-a.w/2-(b.x-b.w/2))){
  for(let i=active.length-1;i>=0;i--){
   const b=active[i];
   if(b.x+b.w/2<=a.x-a.w/2){active.splice(i,1);continue}
   if(a.deck===b.deck&&2*Math.abs(a.z-b.z)<a.d+b.d)
    assert.ok(a.y+a.h<=b.y||b.y+b.h<=a.y,'overlapping slices at '+[a.x,a.z,a.y]);
  }
  active.push(a);
 }
});

function checkLadder(m,step){
 const {post}=step,pos=V();
 m.root.updateMatrixWorld(true);
 const inv=world.root.matrixWorld.clone().invert();
 for(const area of ['body','head']){
  const mesh=m.parts[area].children[0],attr=mesh.geometry.attributes.position;
  const matrix=inv.clone().multiply(mesh.matrixWorld);
  for(let i=0;i<attr.count;i++){
   pos.fromBufferAttribute(attr,i).applyMatrix4(matrix);
   if(pos.y<post.height){
    if(pos.x>post.ladderX-.675)assert.fail(area+' reaches a ladder rung for '+m.officer.id);
   }else if(pos.y<post.height+16.29){
    const dx=Math.abs(pos.x-post.railX(post.height));
    const dz=Math.abs(Math.abs(pos.z-post.z)-post.railAt(post.height));
    if(Math.max(dx,dz)<(pos.y<post.height+15.6?.5:.675))
     assert.fail(area+' intersects the landing post for '+m.officer.id);
   }
  }
 }
}

test('Relief watches pass on opposite sides and the drawn eyepiece follows the eye',()=>{
 for(const mast of ['fore','main']){
  const sample=(shift,elapsed)=>R.aerial({kind:'lookout',mast,shift,elapsed});
  const a=sample('早班',6),b=sample('晚班',6);
  assert.ok(Math.abs(a.z-b.z)>12);assert.equal(a.height,a.post.height);
  for(const m of working){
   const o=m.officer,scope=P.telescope(m.root,o.id);
   const times=[0,1.2,4.9,5.02,5.14,5.2,5.23,5.32,5.4,5.46,5.5,5.54,5.58,5.68,6,11];
   for(const shift of ['早班','晚班'])for(const elapsed of shift==='早班'?times:[...times].reverse()){
    const step=sample(shift,elapsed);
    reset(m);scope.visible=false;m.root.position.set(step.x,step.height,step.z);
    P.lookout(m,o.id,step,elapsed,scope);o.finish();
    assert.equal(scope.visible,elapsed>=6);
    if(step.step<.7)checkLadder(m,step);
    if(step.climbing||step.step<.16){
     let holding=false;
     for(const s of [-1,1]){
      const p=o.hand(s),h=step.height+p.y,dx=step.post.railX(h)-step.x-p.z;
      assert.ok(dx>=-.001&&dx<=1.121);
      if(Math.abs(dx)<.001)holding=true;
      assert.ok(Math.abs(p.x-s*step.post.railAt(h))<.001);
     }
     assert.ok(holding,'one hand supports the climber');
    }else if(scope.visible){
     const head=m.parts.head;
     checkClearance(m,scope);
     near(point(scope),point(head,o.eye.clone().sub(head.position)),'eyepiece');
     near(point(scope,V(.68,-.64,1.67)),palm(m,1),'telescope grip');
    }
   }
   scope.visible=false;
  }
 }
});

test('Casting, reeling and landing keep the crank, guides, leader and catch connected on both sides',()=>{
 ctx.DeckWaves={surface:()=>-48};
 for(const m of [...working,sailors[6]]){
  const id=m.officer.id,rig=DeckAngling.create(m.root,id===6);
  const get=name=>rig.root.getObjectByName(name);
  const handle=get('Fishing pole'),knob=get('Reel crank'),line=get('Fishing line');
  const hook=get('Fish hook'),bob=get(id===6?'Fishing float':'Crew float');
  const cane=Array.from({length:7},(_,i)=>get('Cane joint '+i));
  for(const rod of [handle,knob,...cane,bob,hook])assert.ok(rod.isInstancedMesh&&rod.count>1);
  for(const x of id===6?[350]:[198,307,367,456]){
   const sign=x===198||x===456?-1:1;
   const rail=ctx.StackShip.slice(0).beam(x)-28;
   for(const [phase,age,progress,lift] of [
    ['cast',0,0,0],['cast',1,0,0],['waiting',2,0,0],['bite',3.9,0,0],
    ['fight',4.5,.1,0],['fight',6.9,.42,0],['fight',12,.92,0],
    ['landed',14,1,.12],['landed',15,1,.55],['landed',16,1,1],['escaped',14,.8,0]
   ]){
    reset(m);m.root.position.set(x,0,26*sign);m.root.rotation.y=sign>0?0:Math.PI;
    const f={phase,age,progress,catch:{id:'catch-09',cm:230},tension:progress===.1?0:.82};
    rig.draw(m,id,{},age,f,lift);m.officer.finish();
    near(palm(m,1),point(handle),'rod '+id);
    checkClearance(m,handle,knob);
    near(palm(m,-1),point(knob,V(-.74,.6,0)),'crank '+id);
    const attr=line.geometry.attributes.position;
    const knot=k=>point(line,V().fromBufferAttribute(attr,k));
    near(knot(attr.count-1),point(hook),'leader');
    near(knot(attr.count-3),point(bob),'float');
    if(phase==='waiting')assert.ok(point(bob).distanceTo(point(hook))>4);
    assert.equal(rig.specimen.visible,age>=1.5&&phase!=='escaped');
    if(['fight','landed','bite'].includes(phase))near(point(hook),point(rig.specimen),'catch');
    if(phase==='landed'&&lift===1)assert.ok(point(hook).y>30&&rig.specimen.position.z<rail+2);
    if(phase==='escaped')assert.ok(!hook.visible);
    for(const [i,piece] of cane.entries()){
     if(i)near(point(cane[i-1],V(0,0,6.08)),point(piece),'ferrule '+i);
     if(i%2===0)near(knot(2+i/2),point(piece,V(0,(Math.round(4.16-i*.46)+3)*.16,5.84)),'eyelet');
     for(let z=0;z<=6;z++){
      const p=point(piece,V(0,0,z));
      if(Math.abs(p.z*sign-26-rail)<4)
       assert.ok(p.y-.9>ctx.StackShip.railHeight(x)+4.65,'clear the rail at '+x+' for '+id);
     }
    }
   }
  }
  m.root.remove(rig.root);
 }
});

test('The catch catalogue has independent animated parts and shares immutable geometry',()=>{
 const catalogue=DeckAdventure.species;
 assert.equal(catalogue.length,30);
 const bodies=new Set();
 for(const [i,d] of catalogue.entries()){
  const a=ctx.DeckCatchArt.create(new THREE.Group(),d);
  const b=ctx.DeckCatchArt.create(new THREE.Group(),d);
  assert.equal(a.parts.body.geometry,b.parts.body.geometry);
  bodies.add(a.parts.body.geometry);
  const bounds=new THREE.Box3().setFromObject(a.root),size=bounds.getSize(V());
  assert.ok(Math.min(size.x,size.y,size.z)>2,d.name);
  a.play(.16,1.3);
  if(i<16){
   assert.ok(Math.abs(a.parts.tail.rotation.y)>.1,d.name);
   assert.equal(b.parts.tail.rotation.y,0);
  }
  if(i===16||i===17)assert.notEqual(a.parts.clawL.rotation.z,a.parts.clawR.rotation.z);
  if(i===18||i===19)assert.notEqual(a.parts.arm0.rotation.z,a.parts.arm1.rotation.z);
 }
 assert.equal(bodies.size,30);
});

test('Landed catches swing clear of the cane, the raised bow rail and its brass caps',()=>{
 ctx.DeckWaves={surface:()=>-48};
 const {slice,railHeight}=ctx.StackShip;
 const rails=Array.from({length:77},(_,i)=>{
  const x=80+6*i;
  return {z:slice(0).beam(x)-2,h:railHeight(x)+(i%3?1.5:4.65)};
 });
 const v=V(),p=V(),toBoat=new THREE.Matrix4();
 // The captain can reel in every catalogue entry. Use the actual crew
 // catch selection and sizes at the forward fishing station.
 for(const [id,x,side] of [[6,350,1],[13,456,-1]]){
  const m=sailors[id],rig=DeckAngling.create(m.root,id===6);
  const cane=Array.from({length:7},(_,i)=>rig.root.getObjectByName('Cane joint '+i));
  const pool=id===6?DeckAdventure.species:[0,1,2,3,4,7,10,13].map(i=>DeckAdventure.species[i]);
  for(const d of pool){
   const cm=id===6?d.maxCm:d.minCm+.4*(d.maxCm-d.minCm);
   const f={phase:'landed',age:15,progress:1,tension:.91,catch:{id:d.id,cm}};
   for(let i=0;i<26;i++){
    reset(m);m.root.position.set(x,0,side*26);m.root.rotation.y=side>0?0:Math.PI;
    rig.draw(m,id,{},22.1+.59*i,f,Math.min(1,.65+.035*i));m.officer.finish();
    m.root.updateMatrixWorld(true);
    const toCane=cane.map(o=>o.matrixWorld.clone().invert());
    const inv=world.root.matrixWorld.clone().invert();
    for(const part of rig.specimen.children){
     const attr=part.geometry.attributes.position;
     toBoat.multiplyMatrices(inv,part.matrixWorld);
     for(let j=0;j<attr.count;j++){
      v.fromBufferAttribute(attr,j).applyMatrix4(toBoat);
      const rail=rails[Math.round((v.x-80)/6)];
      if(v.y<rail.h&&Math.abs(v.z*side-rail.z)<3.15)assert.fail(part.name+' meets rail');
      if(Math.abs((v.x-x)*side-1.7)>1)continue;
      for(let k=0;k<cane.length;k++){
       p.fromBufferAttribute(attr,j).applyMatrix4(part.matrixWorld).applyMatrix4(toCane[k]);
       const dz=p.z-Math.max(0,Math.min(6.08,p.z));
       if(p.x*p.x+p.y*p.y+dz*dz<(.9-.069*k)**2)assert.fail(part.name+' meets joint '+k);
      }
     }
    }
   }
  }
  m.root.remove(rig.root);
 }
});

test('Stretcher handles stay in both hands across each flight and a drag mat clears its landings',()=>{
 for(const [a,b] of ctx.DeckRoutes.STAIRS)for(const mode of ['stretcher','drag']){
  const patient=sailors[6],helpers=mode==='drag'?[3]:[9,3];
  rescue.state.transports=[{patient:6,helpers,mode,phase:'carry'}];
  tasks[6]={injured:true};
  for(let k=0;k<=24;k++){
   const u=k/24,x=a.x+u*(b.x-a.x),y=a.y+u*(b.y-a.y),floor=-(y-198)*.8;
   Object.assign(crew[6],{x,y,z:a.z});
   for(const id of [6,...helpers])reset(sailors[id]);
   patient.shadow.floor=floor;patient.root.position.set(x,floor+3,a.z);
   presence.draw(u);
   const frame=world.root.getObjectByName(mode==='drag'?'dragMat':'stretcher');
   assert.ok(frame.visible);
   if(mode==='drag'){
    for(let dx=-13;dx<=13;dx++){
     const p=point(frame,V(dx,-.5,0));
     const f=Math.min(1,Math.max(0,(p.x-a.x)/(b.x-a.x)));
     assert.ok(p.y>=-(a.y-198)*.8-32*f-.01,'drag mat at '+u);
    }
   }else helpers.forEach((id,i)=>{
    const m=sailors[id],end=i?-1:1;
    m.officer.finish();
    for(const s of [-1,1])near(palm(m,s),point(frame,V(end*15,0,end*s*4.5)),'stretcher '+id);
   });
  }
 }
 rescue.state.transports=[];tasks[6]={};
});
