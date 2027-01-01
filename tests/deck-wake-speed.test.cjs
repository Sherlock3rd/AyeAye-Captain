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
 return {ship,s,wake,render,uniforms,waterline:env.DeckWaterline};
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);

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
  const track=wake.tracks.get('player');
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
