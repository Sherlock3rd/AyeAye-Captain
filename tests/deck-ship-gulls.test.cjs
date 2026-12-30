const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const T=require('../vendor/three.min.js');
function setup(rehearsal,seed=35){
 const ctx=vm.createContext({THREE:T});ctx.window=ctx;
 for(const id of ['rig','poses','seabirds','ship-gulls']){
  vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../src/deck-'+id+'.js'),'utf8'),ctx,{filename:id});
 }
 const scene=new T.Scene(),root=new T.Group(),rig=new T.Group();
 const group=p=>{const g=new T.Group();p.add(g);return g;};
 scene.add(root);root.add(rig);
 const trim=ctx.deckRig(rig,group,()=>group(rig));
 const crew=[0,1,2,3,4,5,6,7].map(id=>({id,deck:0,ashore:id!==1&&id!==6}));
 const sailors=crew.map(c=>{
  const m=group(root);m.position.set(c.id===6?240:344,0,23);m.rotation.y=.52;
  const parts={armR:group(m),armL:group(m)};
  for(const arm of Object.values(parts))arm.position.y=10;
  return {root:m,parts};
 });
 const tasks=crew.map(()=>({kind:'manual'}));
 const camera=new T.OrthographicCamera(-480,480,260,-260,.1,5000);
 camera.position.set(790,550,1170);camera.lookAt(310,66,0);camera.updateMatrixWorld();
 const ids=['main','fore','aft'];
 const s={time:0,shipId:'nemesis',sail:.85,daylight:1,roughness:.1,gear:Object.fromEntries(ids.map(id=>[id,{hp:100,progress:0}])),
  wind:{yards:ids.map(id=>({id,angle:-29})),bearing:130,load:1}};
 const b=ctx.DeckShipGulls.create(rig,crew,sailors,tasks,{rehearsal,seed});
 function step(t,allow=true,speech=[]){
  s.time=t;trim(s);root.updateMatrixWorld(true);
  b.draw(s,allow,camera,960,520,speech);root.updateMatrixWorld(true);
  return b.current;
 }
 step(0);
 const at=(t,...args)=>step(2.4+t,...args);
 return {B:ctx.DeckShipGulls,crew,sailors,tasks,s,b,step,at,rig,root,camera};
}
const near=(a,b,e=1e-5)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b);
test('natural visitors use 60–120 second intervals, variable stays and no rehearsal shortcuts',()=>{
 const {B,b,step}=setup(undefined);
 for(let seed=0;seed<20;seed++){
  const list=Array.from({length:20},(_,i)=>B.plan(i,seed));
  assert.equal(list.filter(v=>v.kind==='drop').length,2);
  assert.equal(list.filter(v=>v.kind==='play').length,5);
  assert.ok(list.every(v=>v.delay>=60&&v.delay<=120&&v.dwell>=8&&v.dwell<=15));
  assert.deepEqual(B.plan(0,seed,'bogus'),list[0]);
 }
 let t=0;
 for(let i=0;i<20;i++){
  const due=b.next;assert.ok(due-t>=60&&due-t<=120);
  assert.ok(!step(due-.001));const v=step(due);assert.ok(v);
  step(due+4.88);assert.ok(b.group.visible);
  assert.equal(b.mesh.count,v.kind==='play'?2:1);
  step(due+23);assert.ok(!b.group.visible);t=due;
 }
 step(1);assert.ok(b.next>=61&&!b.current);
});
test('webbed feet stay on an actual wind-braced spar through heading and heel changes',()=>{
 const {s,b,at,root,rig}=setup('rest');
 const v=at(3.42),yard=v.yard,old=v.poses[0];
 assert.equal(v.kind,'rest');assert.equal(old.fold,1);assert.equal(old.feet,1);
 for(const angle of [-44,-18,4,27,51]){
  s.wind.yards.find(y=>y.id===yard.id).angle=angle;
  root.scale.set(1.15,1.02,.91);root.rotation.set(.12,-.26,-.07);root.position.set(10,26,-45);
  const q=at(3.42).poses[0],m=new T.Matrix4();b.mesh.getMatrixAt(0,m);
  const ref=rig.getObjectByName('Yards 286').children[0],u=yard.width*.52-4.5;
  const actual=new T.Vector3(0,-3.45,0).applyMatrix4(m).applyMatrix4(rig.matrixWorld);
  const expected=ref.localToWorld(new T.Vector3(286-u*.48,188+u*.035+1.75,-10+u*.88));
  near(actual.distanceTo(expected),0,3e-5);
  if(angle>0)assert.ok(Math.abs(q.x-old.x)>16);
 }
 assert.equal(at(6.2).poses[0].phase,'preen');
 s.gear.main.hp=0;at(6.3);assert.ok(!b.group.visible);
});
test('two staggered landings, independent hops, no clustered feet and no movement while paused',()=>{
 const {b,at}=setup('play');
 assert.equal(at(.35).poses.length,1);
 assert.equal(at(1.5).poses.length,2);
 const heights=[0,0];let alone=0;
 for(let f=0;f<570;f++){
  const v=at(3.1+f*.015),[a,c]=v.poses;
  assert.equal(b.mesh.count,2);assert.ok(b.mesh.geometry.attributes.gesture.array.every(Number.isFinite));
  assert.ok(Math.hypot(a.x-c.x,a.z-c.z)>13);
  if(a.phase==='hop')heights[0]++;
  if(c.phase==='hop')heights[1]++;
  if((a.phase==='hop')!==(c.phase==='hop'))alone++;
 }
 assert.ok(heights.every(n=>n>80)&&alone>140);
 const before=b.mesh.instanceMatrix.array.slice();
 at(3.1+569*.015);assert.deepEqual(b.mesh.instanceMatrix.array,before);
 at(18);assert.equal(b.mesh.count,0);assert.ok(!b.group.visible);
});
test('a visitor begs near a real hand, leaves moving crew alone and never changes a crew order',()=>{
 const {crew,sailors,tasks,b,at}=setup('beg');
 const prior=JSON.stringify([crew,tasks]);
 const mouths=[];
 for(let f=0;f<80;f++){
  const v=at(7.6+f*.041);assert.equal(v.target,1);
  const q=v.poses[0],p=sailors[1].root.position;
  assert.equal(q.phase,'beg');
  const distance=Math.hypot(q.x-p.x,q.z-p.z);
  assert.ok(distance>=14.4&&distance<=20.3);
  assert.ok(b.fx.biscuit.visible&&b.fx.biscuit.position.distanceTo(p)<14);
  assert.ok(q.y>8&&q.y<14);mouths.push(q.call);
  const dir=(p.x-q.x)*Math.cos(q.yaw)-(p.z-q.z)*Math.sin(q.yaw);
  assert.ok(dir>14);
 }
 assert.ok(Math.min(...mouths)<.1&&Math.max(...mouths)>.64);
 assert.equal(JSON.stringify([crew,tasks]),prior);
 crew[1].moving=true;assert.equal(at(11).poses[0].phase,'leave');
 assert.ok(!b.fx.biscuit.visible);
 sailors[1].root.position.set(240,-32,0);at(11.2);
 assert.ok(b.current.poses[0].x>340);
 at(14);assert.ok(!b.group.visible);
 const other=setup('beg');other.tasks[1].injured=true;
 assert.equal(other.at(5).kind,'rest');
});
test('a single dropping falls independently of the turning spar and fades within two seconds',()=>{
 const {s,b,at}=setup('drop');
 assert.equal(at(5.57).poses[0].phase,'tail');assert.ok(!b.fx.drop.visible);
 at(5.75);assert.ok(b.fx.drop.visible);
 const start=b.fx.drop.position.clone();
 s.wind.yards[2].angle=4;
 at(6.21);assert.ok(b.fx.drop.position.y<start.y-25);
 near(start.z,b.fx.drop.position.z);assert.ok(!b.fx.stain.visible);
 at(6.7);const {drop,stain}=b.fx;
 assert.ok(!drop.visible&&stain.visible);
 assert.ok(stain.position.x<136&&stain.position.x>83&&Math.abs(stain.position.z)<39);
 near(stain.position.y,31.33);
 const opacity=stain.material.opacity;
 at(7.97);assert.ok(stain.material.opacity<opacity);
 at(8.55);assert.ok(!drop.visible&&!stain.visible);
});
test('no ship visitors on a broken or absent mast, in storms, in a cutaway or during combat',()=>{
 for(const flags of [{daylight:.08},{rain:.95},{roughness:.81},{giantWeather:{rain:1}},{shipId:'cutter2'},{shipMasts:[]}]){
  const {s,b,at}=setup('drop');
  at(5.95);assert.ok(b.fx.drop.visible);
  Object.assign(s,flags);at(6);assert.ok(!b.group.visible&&!b.fx.drop.visible&&!b.fx.stain.visible);
  assert.equal(b.mesh.count,0);
 }
 const {at,b,step}=setup('play');
 at(4);assert.ok(b.group.visible);at(4.1,false);assert.ok(!b.group.visible);
 at(5);assert.ok(!b.group.visible);
 const next=b.next;step(next,false);assert.ok(!b.current);
});
test('the ship visitor mesh ignores clicks and yields to crew speech',()=>{
 const {b,at,camera,rig}=setup('rest');
 const q=at(3.7).poses[0];
 const v=new T.Vector3(q.x,q.y,q.z).applyMatrix4(rig.matrixWorld).project(camera);
 const ray=new T.Raycaster();ray.setFromCamera(v,camera);
 assert.deepEqual(ray.intersectObject(b.group,true),[]);
 const box={x:(1+v.x)*480-34,y:(1-v.y)*260-20,width:68,height:40};
 at(3.7,true,[{box}]);assert.equal(b.mesh.count,0);
 at(3.7);assert.equal(b.mesh.count,1);
});
