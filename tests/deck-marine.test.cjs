// Exercise the actual scene geometry with the same Three.js as the offline
// game. There is no WebGL or DOM dependency in the wildlife posing code.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const T=require('../vendor/three.min.js'),DeckWaves=require('../src/deck-waves.js');
const ctx={THREE:T,DeckWaves,DeckAdventure:require('../src/deck-adventure.js'),StackShip:{group(parent){const n=new T.Group();parent.add(n);return n;}}};
ctx.window=ctx;
vm.createContext(ctx);
for(const f of ['deck-officer-shapes','deck-officers','deck-catch-art','deck-marine','deck-dolphins','deck-fish-leaps']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',f+'.js'),'utf8'),ctx,{filename:f+'.js'});
}
const {DeckMarine:M,DeckDolphins:D,DeckFishLeaps:F}=ctx;
const put=(s,t)=>Object.assign(s,{time:t,travel:41*t,north:41*t});
function ocean(){
 return {shipId:'nemesis',heading:0,roughness:.13,speed:8,east:0};
}
const dive={clock:2.12,site:{id:'harvest-0',kind:'harvest'},captain:{x:401,y:219},crew:{x:487,y:247},sharks:[{x:861,y:465}]};
const full={x:0,y:0,w:2050,h:2490};
const attrs=m=>Array.from(m.geometry.getAttribute('position').array);
const matrices=m=>Array.from(m.instanceMatrix.array.slice(0,m.count*16));
function valid(parent){
 parent.updateMatrixWorld(true);
 parent.traverseVisible(m=>{
  if(!m.isMesh)return;
  if(m.isInstancedMesh){
   assert.ok(m.count>0&&m.count<=m.instanceMatrix.count,m.name);
   assert.ok(matrices(m).every(Number.isFinite),m.name);
  }
  const pos=m.geometry.getAttribute('position'),limit=m.geometry.drawRange.count;
  assert.ok(!Number.isFinite(limit)||limit<=pos.count,m.name);
  assert.ok(m.matrixWorld.elements.every(Number.isFinite));
  for(const a of Object.values(m.geometry.attributes))assert.ok(a.array.every(Number.isFinite),m.name);
 });
}
test('the pod leaves water-following traces and hides the entire school at anchor or in a storm',()=>{
 const scene=new T.Group(),pod=D.create(scene),s=ocean();
 const trace=scene.getObjectByName('Surface shadows and ripples');
 let seen=0;
 for(let i=0;i<163;i++){
  put(s,i/20);pod.tick(.05,s);pod.draw(s,true);
  if(!trace.visible)continue;
  const pos=trace.geometry.getAttribute('position');
  assert.ok(trace.geometry.drawRange.count<=pos.count);
  if(i%11===0){
   valid(scene);seen++;
   for(let k=0;k<trace.geometry.drawRange.count;k+=13){
    const gap=pos.getY(k)-DeckWaves.surface(s,pos.getX(k),pos.getZ(k));
    assert.ok(Math.abs(gap-.69)<.001||Math.abs(gap-.92)<.001,'lift '+gap);
   }
  }
 }
 assert.ok(seen>6);
 s.roughness=1;pod.draw(s,true);assert.equal(pod.visible,false);
 s.roughness=.1;s.anchored=true;pod.tick(.05,s);pod.draw(s,true);assert.equal(pod.visible,false);
});
test('a fishing ground rotates around its own origin without moving a leap off the local water',()=>{
 const site=new T.Group(),s=ocean();site.position.set(1064,-32,196);site.rotation.y=1.21;
 const {fish,draw,school}=F.create(site),c=Math.cos(site.rotation.y),v=Math.sin(site.rotation.y);
 let seen=0;
 for(let i=0;i<124;i++){
  put(s,i/20);draw(s);
  if(i%8===0)valid(site);
  for(const [index,m]of fish.entries()){
   const q=F.sample(index,s.time);assert.equal(m.a.visible,q.jump);
   if(!q.jump)continue;
   seen++;
   const x=site.position.x+q.x*c+q.z*v,z=site.position.z-q.x*v+q.z*c;
   const height=DeckWaves.surface(s,x,z)+q.h+2;
   assert.ok(Math.abs(m.a.position.y+site.position.y-height)<.001);
  }
 }
 assert.ok(seen>66);assert.equal(school.name,'银鳞跃水');
 site.position.set(310,0,0);site.rotation.y=0;draw(put(s,0));
 assert.equal(fish[0].a.visible,false);
});
test('twilight rays and lantern shoals yield to shallows, ruins and wrecks without orphaned tails',()=>{
 const scene=new T.Group(),draw=M.shoals(scene),s=structuredClone(dive);
 const group=name=>scene.getObjectByName(name);
 const ray=group('Twilight ray'),tails=group('Forked tails');
 const counts=()=>['Reef shoals','Copper pennants','Lantern shoals'].reduce((n,id)=>n+group(id).count,0);
 draw(s,full);valid(scene);
 assert.ok(group('Lantern shoals').count&&group('Copper pennants').count&&ray.visible);
 assert.equal(counts(),tails.count);
 const tail=matrices(tails),fins=attrs(ray);
 draw(s,full);assert.deepEqual(matrices(tails),tail);assert.deepEqual(attrs(ray),fins);
 s.clock+=.31;draw(s,full);
 assert.notDeepEqual(matrices(tails),tail);assert.notDeepEqual(attrs(ray),fins);
 // Leave room for the outer members and their avoidance motion. The
 // shoal is culled as a group and carries a 180-unit vertical margin.
 draw(s,{...full,h:610});assert.equal(ray.visible,false);assert.equal(group('Lantern shoals').count,0);
 for(const kind of ['wreck','ruin']){
  s.site={id:kind+'-6',kind};draw(s,full);
  assert.equal(ray.visible,false);assert.equal(group('Lantern shoals').count,0);
  assert.equal(counts(),tails.count);valid(scene);
 }
 assert.deepEqual(s.captain,dive.captain);assert.deepEqual(s.sharks,dive.sharks);
});
test('bell pulsing, trailing arms and kelp movement pause with the dive clock and cull outside the habitat',()=>{
 const scene=new T.Group(),s=structuredClone(dive),jellies=M.jellyfish(scene);
 const garden=M.garden(scene,[[76,-2,-706,50,1],[242,-38,-1434,45,3]],[[312,-171,-2010,.92,3]],s.site);
 const draw=view=>{jellies(s,view);garden(s.clock,view)};
 draw(full);valid(scene);
 const named=n=>scene.getObjectByName(n),veil=named('Trailing arms'),dome=named('Bell jellies'),bed=named('Kelp beds');
 assert.equal(veil.geometry.drawRange.count,660*dome.count);
 assert.equal(bed.count,10);assert.ok(named('Deep corals').visible&&dome.visible);
 const state=()=>[attrs(veil),matrices(dome),matrices(bed)];
 const first=state();draw(full);assert.deepEqual(state(),first);
 s.clock+=.68;draw(full);state().forEach((part,i)=>assert.notDeepEqual(part,first[i]));
 draw({...full,h:450});
 assert.equal(veil.visible||dome.visible||bed.visible||named('Deep corals').visible,false);
 assert.equal(veil.geometry.drawRange.count,0);
 s.site.kind='wreck';draw(full);assert.equal(dome.visible,false);
});
test('shoal, prawn, jelly and reef geometry remains bounded across the full survey',()=>{
 const scene=new T.Group(),s=structuredClone(dive),draw=M.shoals(scene),bells=M.jellyfish(scene);
 const shrimp=M.shrimp(ctx.StackShip.group(scene)),node={id:14,x:782,y:1360};
 for(let i=0;i<29;i++){
  s.site.id='harvest-'+i;s.clock=i*8.47;
  draw(s,full);bells(s,full);shrimp.swim(node,s.clock);valid(scene);
  assert.equal(shrimp.children[0].count,9);
  assert.deepEqual(shrimp.position.toArray(),[node.x,-node.y,0]);
 }
});


test('schools and bells populate the five depth bands across survey sites',()=>{
 const scene=new T.Group(),s=structuredClone(dive),draw=M.shoals(scene,4600),bells=M.jellyfish(scene,4600);
 for(const kind of ['harvest','ruin','wreck']){
  s.site.kind=kind;
  for(const y of [1380,2400,3500]){
   const view={x:-200,y,w:2500,h:900};draw(s,view);bells(s,view);valid(scene);
   assert.ok(scene.getObjectByName('Lantern shoals').count>0);
   assert.ok(scene.getObjectByName('Bell jellies').count>0);
  }
 }
});
