const {test}=require('node:test'),assert=require('node:assert/strict');
const World=require('../src/deck-world.js'),Dolphins=require('../src/deck-dolphins.js');

test('the first route crosses distinct water and weather with continuous boundaries',()=>{
 const regions=new Set();
 let peakRain=0,peakCross=0,previous;
 const route=require('../src/deck-fairway.js').excursion(World.firstTrack,World.ports[0],World.targets.fish);
 for(let i=0;i<=2050;i++){
  const q=route.at(i/2050),e=World.environment(q.north,q.east,36);
  regions.add(e.region.id);peakRain=Math.max(peakRain,e.rain);peakCross=Math.max(peakCross,e.cross);
  if(previous)for(const key of ['roughness','rain','cross','jade','silver']){
   assert.ok(Math.abs(previous[key]-e[key])<.025,'smooth '+key+' at '+i);
  }
  previous=e;
 }
 for(const name of ['bay','jade','race','shower','silver'])assert.ok(regions.has(name),name);
 assert.ok(peakRain>.65&&peakCross>.8);
 assert.ok(previous.rain<.01);
});

test('a pod surfaces at different times and dives smoothly on the way down',()=>{
 const seen=new Set();
 let together=false,swimming=false;
 for(let i=0;i<5;i++){
  let prev=Dolphins.leap(0,i);
  for(let t=.01;t<=12;t+=.01){
   const d=Dolphins.leap(t,i);
   if(d.h>15)seen.add(i);
   assert.ok(Math.abs(d.h-prev.h)<1.5);
   assert.ok(d.z>100&&d.x<545);
   if(!d.entry&&d.h<18)assert.equal(d.pitch>0,d.h>prev.h);
   prev=d;
  }
 }
 for(let t=0;t<=8;t+=.1){
  const up=[0,1,2,3,4].filter(i=>Dolphins.leap(t,i).h>0).length;
  together||=up>=3;swimming||=up<2;
 }
 assert.equal(seen.size,5);assert.ok(together&&swimming);
});

test('a ship turn does not rotate the school, and a close pass submerges the swimmer until the next safe trough',()=>{
 const school=Dolphins.school(),ship={shipId:'nemesis',north:0,east:0,heading:0,speed:8};
 school.tick(3,ship);
 assert.equal(school.animals.length,5);
 for(const a of school.animals)assert.ok(Dolphins.relative(a,ship).clearance>120);
 const a=school.animals[0],before={...a};
 ship.heading=90;school.tick(.02,ship);
 assert.ok(Math.hypot(a.north-before.north,a.east-before.east)<1.4);
 assert.ok(Math.abs(a.heading-before.heading)<.01);
 assert.ok(Dolphins.relative(a,ship).yaw>1.5);
 ship.north=a.north;ship.east=a.east;school.tick(.02,ship);
 assert.ok(a.diving&&Dolphins.relative(a,ship).depth>70);
 ship.east=a.east-680;ship.north-=200;
 let resumed=false;
 for(let i=0;i<160;i++){
  school.tick(.025,ship);
  if(a.diving)continue;
  const d=Dolphins.relative(a,ship);
  assert.ok(d.clearance>105&&a.arc.h<-14);resumed=true;break;
 }
 assert.ok(resumed);
 ship.anchored=true;school.tick(.1,ship);assert.equal(school.visiting,false);
});
