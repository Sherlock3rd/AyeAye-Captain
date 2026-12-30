const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const T=require('../vendor/three.min.js'),DeckMotion=require('../src/deck-motion.js');
const ctx={THREE:T,DeckMotion,DeckTactics:require('../src/deck-tactics.js'),DeckWaves:require('../src/deck-waves.js')};
ctx.window=ctx;vm.createContext(ctx);
for(const file of ['deck-marine','deck-fish-leaps','deck-seabirds']){
 vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../src/'+file+'.js'),'utf8'),ctx,{filename:file});
}
const {DeckSeabirds:B,DeckFishLeaps:F,DeckTactics:A}=ctx;
const near=(a,b,eps=1e-5)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);
function setup(){
 const s=DeckMotion.create().state,scene=new T.Scene(),bird=B.create(scene);
 Object.assign(s,{speed:0,anchored:true,shipId:'nemesis',daylight:1});
 const site=new T.Group(),camera=new T.OrthographicCamera(-750,750,480,-480,.1,4400);
 camera.position.set(310,1420,258);camera.lookAt(310,0,0);camera.updateMatrixWorld();
 site.position.set(407,-72,342);site.leaps=true;scene.add(site);
 const sites=new Map([['fish0',site]]);
 const draw=(active=true)=>bird.draw(s,active,sites,[],camera,1500,960,[]);
 return {s,scene,bird,camera,site,sites,draw};
}
test('gulls and gliders have distinct wing silhouettes, asynchronous wrists and no per-frame geometry replacement',()=>{
 const {s,bird,draw}=setup(),fish=bird.fish.geometry,sea=bird.sea.geometry;
 for(const [mesh,span]of [[fish,30],[sea,37.5]]){
  mesh.computeBoundingBox();near(mesh.boundingBox.max.z-mesh.boundingBox.min.z,span);
  for(const attr of Object.values(mesh.attributes))assert.ok(attr.array.every(Number.isFinite));
 }
 const counts=new Set();
 for(let n=0;n<60;n++){
  s.time=n*.17;draw();
  assert.equal(bird.fish.geometry,fish);
  assert.ok(bird.fish.count<=5&&bird.sea.count===0);
  assert.ok(fish.attributes.wingPose.array.every(Number.isFinite));
  counts.add(bird.fish.count);
 }
 assert.ok(counts.has(5));
 const poses=Array.from({length:8},(_,i)=>B.wings(.5,i,false));
 assert.equal(new Set(poses.map(q=>q[0].toFixed(4))).size,8);
 assert.ok(poses.some(q=>Math.abs(q[0]-q[1])>.3));
});
test('both divers reach the chosen leap endpoint 0.28 s after its landing, including reverse courses',()=>{
 const {site,s}=setup();
 for(const heading of [-2.91,-.1,0,.57,Math.PI])for(let round=0;round<6;round++)for(const i of [0,1]){
  site.rotation.y=heading;
  s.time=(round*3+i)*F.period+F.landing(i*2)+.28;
  const fish=F.sample(i*2,s.time),q=B.fishBird(s,site,i),a=Math.cos(heading),b=Math.sin(heading);
  near(q.x,site.position.x+a*fish.endX+b*fish.endZ);
  near(q.z,site.position.z-b*fish.endX+a*fish.endZ);
  near(q.h+(.49*Math.cos(q.pitch)+6.09*Math.sin(q.pitch))*[1.1,.95][i],0,.34);
  near(fish.dunk,.28);
  assert.ok(q.fold>.8);
  s.time+=.22;
  const lift=B.fishBird(s,site,i);assert.ok(lift.h>q.h&&lift.lift>0&&lift.splash);
  near(lift.splash.x,q.x);near(lift.splash.z,q.z);
  s.time+=.19;assert.ok(!B.fishBird(s,site,i).splash);
 }
});
test('feeding passes join without teleports, even when the fish change direction',()=>{
 let previous,contacts=0;
 for(let n=0;n<=9000;n++){
  const flock=Array.from({length:5},(_,i)=>B.foraging(n*.01,i));
  if(previous)flock.forEach(({x,z,h},i)=>{
   const p=previous[i];
   assert.ok(Math.hypot(x-p.x,z-p.z,h-p.h)<1.7);
  });
  const diving=flock.filter(q=>q.h<42);
  assert.ok(diving.length<=1);
  if(diving.length)contacts++;
  previous=flock;
 }
 assert.ok(contacts>300);
});
test('a turn changes only the coordinate transform of offshore birds, and open water stays quiet between visits',()=>{
 const s={heading:66,speed:14,north:6814,east:-207,time:12},track=B.crossing();
 track(s);s.time+=4;
 function absolute(){return track(s).map(q=>A.offset(s,q.x-310,q.z));}
 const initial=absolute();
 for(const heading of [115,180,359,0,46]){
  s.heading=heading;s.north+=15;s.east-=14;
  absolute().forEach((q,i)=>{near(q.north,initial[i].north);near(q.east,initial[i].east);});
 }
 s.time=31;assert.equal(track(s).length,0);
 s.time=52;assert.equal(track(s)[0].alpha,0);
});
test('storms, night, cutaways and leaving the fishery remove the birds and the entire water effect',()=>{
 const {s,site,bird,draw}=setup();
 s.time=F.landing(0)+.42;draw();
 const spray=bird.water.getObjectByName('Salt spray'),marks=bird.water.getObjectByName('Surface shadows and ripples');
 assert.equal(spray.count,10);assert.ok(marks.visible);
 const empty=()=>{for(const item of [bird.fish,bird.sea,marks,spray])assert.equal(item.visible,false,item.name);};
 draw(false);empty();draw();assert.ok(bird.fish.visible);
 for(const values of [{roughness:1},{rain:1},{daylight:.08},{giantWeather:{rain:.98}}]){
  const original={...s};Object.assign(s,values);draw();empty();
  Object.assign(s,original,{giantWeather:null});
 }
 s.rain=.62;draw();assert.ok(bird.fish.count<5);s.rain=0;
 s.time+=.41;draw();assert.equal(spray.visible,false);
 site.visible=false;draw();empty();
});
test('port and landmark colonies stay on the parent clock and reset after bad weather',()=>{
 for(const port of [true,false]){
  const parent=new T.Group();B.roost(parent,[4,10,-120],2,port);
  const {birds,fly}=parent.userData;
  assert.equal(parent.children.length,1);assert.equal(birds.count,port?4:8);
  fly({time:3});const first=birds.instanceMatrix.array.slice();
  fly({time:3});assert.deepEqual(birds.instanceMatrix.array,first);
  fly({time:4});assert.notDeepEqual(birds.instanceMatrix.array,first);
  fly({time:4,rain:1});assert.equal(birds.visible,false);
  fly({time:3});assert.deepEqual(birds.instanceMatrix.array,first);
 }
});
test('hull, sails and projected speech or captain markers exclude even a low crossing bird',()=>{
 const {s,camera}=setup(),mask=B.guard(s,camera,1500,960,[]);
 assert.equal(mask(310,20,0),0);assert.equal(mask(163,140,15),0);
 assert.equal(mask(655,18,230),1);
 const v=new T.Vector3(655,18,230).project(camera);
 const box={x:(1+v.x)*750-19,y:(1-v.y)*480-12,width:38,height:24};
 assert.equal(B.guard(s,camera,1500,960,[box])(655,18,230),0);
});
