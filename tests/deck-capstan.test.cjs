const {test}=require('node:test'),assert=require('node:assert/strict');
const Routes=require('../src/deck-routes.js'),Roster=require('../src/deck-roster.js');
test('capstan routes avoid the solid drum in both directions, including stations beside it',()=>{
 for(const [from,to] of [[[440,0],[500,0]],[[500,0],[440,0]],[[465,-13],[465,13]],[[460,-13],[420,0]],[[420,0],[465,-13]],[[485,0],[460,13]]]){
  const sim=Routes.create([],()=>[-27,27],{capstan:true}),c=sim.addCaptain();Object.assign(c,{x:from[0],z:from[1],deck:0,y:198});
  assert.ok(sim.order(6,0,...to));
  for(let n=0;n<400&&c.moving;n++){
   const old={...c};sim.update(.02);
   assert.ok(!(Math.abs(c.x-465)<9&&Math.abs(c.z)<9),JSON.stringify({from,to,x:c.x,z:c.z}));
   assert.ok(Math.hypot(c.x-old.x,c.z-old.z)<=44*.02+1e-6,'no route teleport');
   assert.ok(Math.abs(c.z)<=27);if(c.x<443)assert.ok(c.z>=0||c.x<416,'detour clears foremast base');
  }
  assert.equal(c.moving,false);assert.ok(Math.hypot(c.x-to[0],c.z-to[1])<.01);
 }
});
test('manual input stops at the capstan instead of crossing or teleporting through it',()=>{
 const sim=Routes.create([],()=>[-27,27],{capstan:true}),c=sim.addCaptain();Object.assign(c,{x:445,z:0,y:198,deck:0});
 sim.steer(1,0,2);assert.ok(c.x<=456);assert.equal(c.z,0);
 Object.assign(c,{x:465,z:18});sim.steer(0,-1,.2);assert.ok(c.z>=13);assert.equal(c.x,465);
 assert.equal(sim.order(6,0,465,0).z,-13,'clicking drum resolves to a free working side');
});

