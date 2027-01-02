const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const THREE=require('../vendor/three.min.js'),motion=require('../src/deck-motion.js');

function fixture(){
 const env=vm.createContext({THREE,DeckMotion:motion,DeckWorld:require('../src/deck-world.js'),
  DeckChannel:require('../src/deck-channel.js'),DeckTactics:require('../src/deck-tactics.js'),
  DeckWaves:require('../src/deck-waves.js')});
 env.window=env;
 for(const name of ['deck-stack','deck-waterline','deck-wake','deck-current','deck-skeleton','deck-skeleton-water','deck-sea']){
  const file=path.resolve(__dirname,'../src',name+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),env,{filename:file});
 }
 const scene=new THREE.Scene(),wake=env.DeckWake(scene),water=env.deckWater(scene,wake);
 const current=env.DeckCurrent.create(scene,{root:new THREE.Group()},wake);
 const uniforms=scene.children.find(m=>m.material?.uniforms?.run).material.uniforms;
 const ship=motion.create(),s=ship.state;
 Object.assign(s,{shipId:'cutter2',fteOcean:true,daylight:1});
 function render(){
  water(s);current.draw(s,{active:false},{state:{reefs:[]}},'ship',0);
  const geometry=wake.breaker.geometry,{position,water:attributes}=geometry.attributes;
  const indices=geometry.index.array.subarray(0,geometry.drawRange.count);
  const span=Math.max(...Array.from(indices,i=>Math.abs(position.getZ(i))));
  return {span,spray:current.stats.sprayHeight,sea:uniforms.run.value,
    bow:attributes.getZ(0),stern:wake.tracks.get('player').at(-1)?.speed};
 }
 return {ship,s,wake,current,render,uniforms,waterline:env.DeckWaterline};
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);

test('ocean, bow sheets and stern foam share scaled, heeled and rotated hulls',()=>{
 const {wake,uniforms,waterline}=fixture(),mask=wake.cutaway,u=mask.uniforms;
 const parent=new THREE.Group(),hull=new THREE.Group();
 parent.rotation.y=1.15;parent.position.set(147,0,-565);parent.add(hull);
 hull.position.set(-12,-24,61);hull.rotation.set(-.21,0,.07);
 for(const [type,i] of [['nemesis',0],['brig8',0],['cutter2',1],['raider',2]]){
  if(type==='brig8')hull.scale.set(.76,.9,.85);
  else hull.scale.setScalar(1);
  mask.begin();mask.add(hull,type);
  const x=i===2?0:310;
  const pt=new THREE.Vector3(x+27,-48,18).applyMatrix4(hull.matrixWorld).applyMatrix4(u.hullFrames.value[0]);
  close(pt.x,27);close(pt.y,-48);close(pt.z,18);
  assert.equal(u.hullBounds.value[0].z,i);
  for(const layer of [uniforms,wake.mesh.material.uniforms,wake.breaker.material.uniforms]){
   assert.equal(layer.hullCount,u.hullCount);assert.equal(layer.hullCount.value,1);
   assert.equal(layer.hullWidths,u.hullWidths);assert.equal(layer.hullFrames,u.hullFrames);
  }
  const atlas=u.hullWidths.value.image;
  const beam=y=>atlas.data[(i*atlas.height/3-y/2)*atlas.width+atlas.width/2]/4;
  assert.ok(beam(-40)>beam(-80));
  if(i)close(beam(-40),i===1?waterline.cutter(-40).beam(0):waterline.raider(-40).beam(0));
 }
 mask.begin();hull.visible=false;mask.add(hull,'raider');
 assert.equal(uniforms.hullCount.value,0);
 hull.visible=true;
 for(let i=0;i<20;i++)mask.add(hull,'raider');
 assert.equal(uniforms.hullCount.value,mask.capacity);
});

test('the water shader, bow sheets, spray and stern distinguish speeds from pilot to fast cruise',()=>{
 const samples=[];
 for(const speed of [3,8,9,12,16,20,22]){
  const {s,ship,render}=fixture();
  s.speed=speed;
  const wind={drive:speed/motion.CRUISE,bearing:225};
  ship.update(1,1,wind);
  close(s.north,speed*motion.UNITS_PER_KNOT);close(s.travel,s.north);
  samples.push(render());
 }
 for(let i=1;i<samples.length;i++)for(const k of Object.keys(samples[i])){
  assert.ok(samples[i][k]>samples[i-1][k],k+' '+JSON.stringify(samples));
 }
 for(const q of samples){close(q.sea,q.bow);close(q.sea,q.stern);}
});

test('a fleet leaves independent foam while coasting, accelerating, turning and stopping',()=>{
 const {s,ship,wake,uniforms,render}=fixture();
 const foe={id:'fast',north:500,east:80,heading:90,speed:8};
 Object.assign(s,{speed:16,sail:0,targetSail:0,trafficWakes:[foe]});
 const first=render();
 assert.ok(first.sea>0&&first.spray>0);
 const track=wake.tracks.get('fast'),source={...track[0]};
 close(uniforms.vesselMotion.value[0].y,source.speed);
 foe.east+=21;ship.update(.5);render();
 close(wake.flow(foe,foe.id),21);
 foe.speed=16;
 render();close(wake.flow(foe,foe.id),21);
 foe.heading=120;foe.north-=3;foe.east+=4;
 ship.update(.1);render();
 close(wake.flow(foe,foe.id),26);
 assert.deepEqual({...track[0]},source);
 assert.equal(wake.breaker.geometry.drawRange.count>0,true);
 s.speed=foe.speed=0;render();
 assert.equal(wake.breaker.geometry.drawRange.count,0);
 assert.ok(wake.mesh.geometry.drawRange.count>0);
 ship.update(12.1);render();
 assert.equal(wake.mesh.geometry.drawRange.count,0);
});

test('high speed wake samples cover a full fading trail within the fixed GPU budget',()=>{
 const {s,ship,wake,render}=fixture();
 s.speed=20;
 for(let i=0;i<840;i++){
  ship.update(1/60,1,{drive:20/motion.CRUISE,bearing:225});wake.update(s);
 }
 render();
 const track=wake.tracks.get('player');
 assert.ok(track.length<=100&&track.length>50);
 const oldest=s.time-track[0].time;
 assert.ok(oldest>11.5&&oldest<=12,'retained '+oldest+' seconds');
 const g=wake.mesh.geometry;
 assert.ok(g.drawRange.count<=g.index.count);
 const indices=g.index.array.subarray(0,g.drawRange.count);
 assert.ok(indices.every(i=>i<g.attributes.position.count));
 assert.ok(g.attributes.position.updateRanges[0].count<g.attributes.position.array.length/10);
});

test('identical PvP hulls use the same transom and emit a curved wake independent of rendering',()=>{
 const run=every=>{
  const {s,wake,waterline}=fixture(),r=Math.PI/180;
  const other={id:'red',kind:'player',shipId:'nemesis',speed:22,north:320,east:400,heading:0};
  Object.assign(s,{shipId:'nemesis',shipScale:[1,1,1],trafficWakes:[other],speed:22});
  const p=waterline.profile(s);
  assert.equal(waterline.profile(other,true),p);
  assert.notEqual(waterline.profile({shipId:'nemesis'},true).type,p.type);
  const arc=[];
  for(let k=0;k<=210;k++){
   s.time=k/30;
   s.heading=other.heading=k<=120?0:(k-120)*.6;
   const a=s.heading*r;
   for(const q of [s,other]){
    q.north+=q.speed*motion.UNITS_PER_KNOT*Math.cos(a)/30;
    q.east+=q.speed*motion.UNITS_PER_KNOT*Math.sin(a)/30;
   }
   wake.update(s,other,other.id);
   if(k%every===0)wake.draw(s,false);
   const row=wake.tracks.get('red').at(-1);
   if(row.time===s.time){
    close(row.north,other.north+p.aft*Math.cos(a));
    close(row.east,other.east+p.aft*Math.sin(a));
    arc.push(row);
   }
  }
  wake.draw(s,false);
  const track=wake.tracks.get('player').filter(q=>q.time>=0);
  assert.equal(track.length,arc.length);assert.ok(track.length>45);
  for(const [i,row] of arc.entries()){
   close(row.north-track[i].north,320);close(row.east-track[i].east,400);
   close(row.speed,track[i].speed);
  }
  assert.equal(arc[0].heading,0);assert.ok(arc.at(-1).heading>.85);
  const mesh=wake.mesh.geometry;
  assert.ok(mesh.drawRange.count>0&&mesh.drawRange.count<=mesh.index.count);
  return arc.map(q=>[q.north,q.east,q.speed,q.time]);
 };
 assert.deepEqual(run(1),run(7));
});
test('a full-speed run spreads wider, persists after braking and leaves no ribbon across a teleport',()=>{
 const {s,wake,waterline}=fixture();
 s.shipId='nemesis';
 const record=(knots,seconds)=>{
  s.speed=knots;
  for(let i=0;i<seconds*30;i++){
   s.time+=1/30;s.north+=knots*motion.UNITS_PER_KNOT/30;wake.update(s);
  }
  wake.draw(s,false);return wake.tracks.get('player').at(-1);
 };
 const slow=record(3,2),cruise=record(16,4),fast=record(22,2);
 assert.ok(fast.speed>cruise.speed*1.25&&cruise.speed>slow.speed);
 assert.ok(wake.spread(fast,2)>wake.spread(cruise,2)&&wake.spread(cruise,2)>wake.spread(slow,2));
 const old={...fast};record(0,3);
 assert.deepEqual({...fast},old);
 assert.equal(wake.breaker.geometry.drawRange.count,0);
 assert.ok(wake.mesh.geometry.drawRange.count>0);
 record(0,10);assert.equal(wake.mesh.geometry.drawRange.count,0);
 assert.equal(waterline.wash({speed:0}),0);
 assert.equal(waterline.wash({speed:22,sink:.5}),0);
 record(12,1);s.east+=1800;
 wake.draw(s,false);assert.equal(wake.mesh.geometry.drawRange.count,0);
 assert.equal(wake.tracks.get('player').length,1);
});

test('both ships already under sail enter with a fading approach at the actual stern and speed',()=>{
 const {s,wake,waterline,current}=fixture();
 Object.assign(s,{shipId:'nemesis',arenaSea:true,north:0,east:0,heading:0,time:0,speed:9,travel:0,roughness:0});
 const foe={id:'red',kind:'player',shipId:'nemesis',north:2520,east:0,heading:180,speed:9,travel:0};
 const draw=()=>{
  s.trafficWakes=[foe];wake.draw(s,false);
  current.draw(s,{active:false},{state:{reefs:[]}},'ship',0);
 };
 draw();
 const blue=wake.tracks.get('player'),red=wake.tracks.get('red');
 assert.ok(blue.length>40&&blue.length<=100);
 assert.equal(blue.length,red.length);
 const last=blue.length-1;
 for(const [i,track] of [blue,red].entries()){
  const end=track[last],first=track[0];
  close(first.distance,0);
  assert.ok(-first.time>=wake.duration(first.speed));
  close(end.north,i?foe.north-waterline.profile(s).aft:waterline.profile(s).aft);
  close(end.east,0);close(end.travel,0);close(end.time,0);
  for(const q of track){
   close(q.north-end.north,(i?-1:1)*q.time*9*motion.UNITS_PER_KNOT);
   close(q.distance-end.distance,q.time*9*motion.UNITS_PER_KNOT);
  }
 }
 const g=wake.mesh.geometry,split=blue.length*13;
 assert.equal(g.drawRange.count,last*12*6*2);
 assert.equal(wake.breaker.geometry.drawRange.count,2*2*18*5*6);
 assert.ok(g.index.array.subarray(0,g.drawRange.count/2).every(i=>i<split));
 assert.ok(g.index.array.subarray(g.drawRange.count/2,g.drawRange.count).every(i=>i>=split));
 const initial=current.stats.foam;
 assert.ok(initial>0);assert.equal(current.stats.trafficFoam,initial);
 wake.update(s,foe,foe.id);draw();
 assert.equal(blue.length,last+1);assert.equal(red.length,last+1);
 assert.equal(s.travel,0);assert.equal(foe.travel,0);
 // The joining captain is moved to the other end of the chart at kickoff.
 Object.assign(s,{north:2520,heading:180});
 Object.assign(foe,{north:0,heading:0});
 draw();
 assert.equal(blue.length,last+1);assert.equal(red.length,last+1);
 assert.ok(blue.every(q=>q.north>s.north));
 assert.ok(red.every(q=>q.north<foe.north));
 assert.equal(g.drawRange.count,last*12*6*2);
 wake.draw({...s,sink:.8},false);
 current.draw(s,{active:false},{state:{reefs:[]}},'ship',.8);
 assert.equal(g.drawRange.count,last*12*6,'the afloat ship keeps its wake');
 assert.equal(wake.breaker.geometry.drawRange.count,1080);
 assert.equal(current.stats.foam,0);assert.ok(current.stats.trafficFoam>0);
 s.speed=foe.speed=0;s.time=.1;draw();
 assert.equal(wake.breaker.geometry.drawRange.count,0);
 assert.ok(current.stats.foam>0);assert.equal(current.stats.trafficFoam,current.stats.foam);
 s.time=12.1;draw();
 assert.equal(g.drawRange.count,0);
 assert.equal(current.stats.trafficFoam,0);assert.equal(current.stats.foam,0);
});

test('distant patrols and secondary contacts carry the same trail into combat and through focus switches',()=>{
 const {s,wake,current}=fixture();
 Object.assign(s,{time:2,heading:0,north:0,east:0,speed:0});
 const patrol={id:'outbound',status:'patrol',north:5200,east:0,speed:8,heading:90};
 const waiting={...patrol,id:'waiting',behavior:'waiting'};
 const ships=[patrol,waiting];
 const duel={all:[{state:{active:true,foe:{north:0,east:4800,speed:6,heading:45}}}],active:0,
  get state(){return this.all[this.active].state}};
 const draw=()=>{
  wake.updateTraffic(s,ships,duel);
  wake.traffic(s,ships,duel);
  const trafficWakes=wake.contacts(s,duel.state);
  wake.draw({...s,trafficWakes},false);
  current.draw(s,duel.state,{state:{reefs:[]}},'ship',0);
  return trafficWakes.map(q=>q.id);
 };
 assert.deepEqual(Array.from(draw()),['outbound','combat-main']);
 const track=wake.tracks.get(patrol.id),other=wake.tracks.get('combat-main');
 assert.ok(!wake.tracks.has('waiting'));assert.ok(track.length>20&&other.length>20);
 const last=track.at(-1);
 assert.ok(wake.mesh.geometry.drawRange.count>0);
 assert.equal(wake.breaker.geometry.drawRange.count,2160);
 patrol.status='engaged';s.time+=.25;
 duel.all.push({state:{active:true,worldId:patrol.id,foe:{...patrol,east:12}}});
 duel.active=1;
 assert.deepEqual(Array.from(draw()),['combat-main','outbound']);
 assert.equal(wake.tracks.get(patrol.id),track);
 assert.equal(wake.tracks.get('combat-main'),other);
 assert.equal(track.at(-2),last);close(track.at(-1).east-last.east,12);
 for(const {state} of duel.all)state.foe.speed=0;
 s.time+=.2;draw();
 assert.equal(wake.breaker.geometry.drawRange.count,0);
 assert.ok(current.stats.trafficFoam>0,'stern foam from both distant, coasting brigs');
 const all=current.stats.trafficFoam;
 duel.all[0].state.result='sunk';draw();
 assert.ok(current.stats.trafficFoam>0&&current.stats.trafficFoam<all);
 assert.ok(!wake.tracks.has('combat-main'));
 duel.state.phase='rising';draw();
 assert.equal(current.stats.trafficFoam,0);assert.equal(wake.mesh.geometry.drawRange.count,0);
});

test('outlying arena wash sits on the same sea triangles at both rims',()=>{
 const waves=require('../src/deck-waves.js'),grid=waves.sampler(),{s}=fixture();
 Object.assign(s,{arenaSea:true,roughness:.85,time:41});
 const {xs,zs}=waves.axes(true);
 assert.ok(xs.at(-1)>22000&&zs[0]<-22000);
 grid.begin();
 for(const [i,j] of [[1,1],[xs.length-3,zs.length-3],[xs.length-3,1],[1,zs.length-3]]){
  const x=xs[i]*.6+xs[i+1]*.4,z=zs[j]*.7+zs[j+1]*.3;
  const h=waves.mean+.3*waves.sample(s,xs[i],zs[j])+.4*waves.sample(s,xs[i+1],zs[j])+.3*waves.sample(s,xs[i],zs[j+1]);
  close(waves.surface(s,310+x,z),h);
  close(grid.surface(s,310+x,z),h);
 }
});
