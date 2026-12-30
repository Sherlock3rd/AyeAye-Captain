const {test}=require('node:test'),assert=require('node:assert/strict');
const Routes=require('../src/deck-routes.js'),Orders=require('../src/deck-orders.js');
const {x}=Routes.anchorCenter;
test('main-deck capstan sits ahead of the gangway and behind the fore hatch',()=>{
 assert.equal(Orders.anchorCenter,Routes.anchorCenter);
 assert.ok(x>320+20&&x<387-20);
 assert.deepEqual(Orders.anchorPoint,{deck:0,x,z:-13});
});
test('capstan routes avoid the solid drum in both directions, including stations beside it',()=>{
 for(const [from,to] of [[[x-25,0],[x+35,0]],[[x+35,0],[x-25,0]],[[x,-13],[x,13]],[[x-5,-13],[x-45,0]],[[x-45,0],[x,-13]],[[x+20,0],[x-5,13]],[[273,0],[455,0]],[[455,0],[273,0]]]){
  const sim=Routes.create([],()=>[-27,27],{capstan:true}),c=sim.addCaptain();Object.assign(c,{x:from[0],z:from[1],deck:0,y:198});
  assert.ok(sim.order(6,0,...to));
  for(let n=0;n<400&&c.moving;n++){
   const old={...c};sim.update(.02);
   assert.ok(!(Math.abs(c.x-x)<9&&Math.abs(c.z)<9),JSON.stringify({from,to,x:c.x,z:c.z}));
   assert.ok(Math.hypot(c.x-old.x,c.z-old.z)<=44*.02+1e-6,'no route teleport');
   assert.ok(Math.abs(c.z)<=27);for(const mast of [286,429])assert.ok(Math.hypot(c.x-mast,c.z+10)>=9,'detour clears mast foot');
  }
  assert.equal(c.moving,false);assert.ok(Math.hypot(c.x-to[0],c.z-to[1])<.01);
 }
});
test('manual input stops at the capstan instead of crossing or teleporting through it',()=>{
 const sim=Routes.create([],()=>[-27,27],{capstan:true}),c=sim.addCaptain();Object.assign(c,{x:x-20,z:0,y:198,deck:0});
 sim.steer(1,0,2);assert.ok(c.x<=x-9);assert.equal(c.z,0);
 Object.assign(c,{x,z:18});sim.steer(0,-1,.2);assert.ok(c.z>=13);assert.equal(c.x,x);
 assert.equal(sim.order(6,0,x,0).z,-13,'clicking drum resolves to a free working side');
});

