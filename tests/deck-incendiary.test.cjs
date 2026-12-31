'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../src/deck-gunnery.js');
const {offset}=require('../src/deck-tactics.js');
const {battle}=require('./support/deck-battle.cjs');
const {match}=require('./support/pvp.cjs');

// Hold the gunner, sea, bearing and hit location constant across ammunition.
function aim({ammo='fireball',roll=.1,height=.5,penetration=.5,ours=true,peer=false,modules}={}){
 const draws=[roll,.9,.5,height,penetration,.5];
 return G.aim({ours,ammo,side:1,crew:{id:0,aim:65},distance:60,limit:98,
   roughness:.3,rate:2,off:10,modules,playerTarget:peer||!ours,random:()=>draws.shift()});
}

test('incendiaries gain ten accuracy points, subject to the normal hit ceiling',()=>{
 const base=aim({ammo:'solid'}).chance;
 assert.ok(Math.abs(aim().chance-base-.1)<1e-10);
 assert.equal(aim({ammo:'solid',roll:base+.05}).part,'miss');
 assert.equal(aim({roll:base+.05}).part,'hull');
 assert.equal(G.chance(100,0,98,0,0,0,'fireball'),.97);
});

test('three quarters of side hits roll full penetration while deck hits stay light',()=>{
 for(const [height,band,heavy] of [[.1,0,0],[.5,1,75],[.9,2,75]]){
  let count=0;
  for(let i=0;i<100;i++){
   const q=aim({height,penetration:i/100});
   assert.equal(q.band,band);
   if(q.grade===2)count++;
  }
  assert.equal(count,heavy);
 }
});

// Resolve one shot at the target's current position. Keep the normal roll,
// plate lookup, armour, damage, ignition and flooding checks in the loop.
function land(duel,target,options){
 const d=duel.state,a=aim(options);
 const shot={ours:options.ours,playerTarget:options.peer,ammo:'fireball',aim:a,
  part:a.part,band:a.band,end:offset(target,a.column,a.lateral),y:a.y,
  age:0,duration:.001,burst:1,index:0,id:d.records.length+1};
 d.shots.push(shot);
 duel.update(.002);
 assert.equal(d.records[0].id,shot.id);
 assert.ok(d.records[0].hit);
 return a;
}

for(const target of ['brig','player','peer']){
 test('fire reaches a dry compartment only after breaching the '+target+' hull',()=>{
  const peer=target==='peer',ours=target!=='player';
  const [shooter,victim]=peer?match().seats:[battle('practice')];
  const duel=shooter.duel,foe=duel.state.foe;
  const ship=victim||(ours?foe:shooter);
  const fires=()=>ship.damage?ship.damage.state.firePoints:ship.fires;
  const hit=(height,penetration)=>land(duel,ours?foe:shooter.s,{ours,peer,modules:ship.modules,height,penetration});
  const plate=band=>ship.modules.find(m=>m.section===2&&m.side===1&&m.band===band);
  hit(.5,.9);
  assert.equal(plate(1).grade,1);
  assert.equal(fires().length,0);
  hit(.5,.9);
  assert.equal(plate(1).grade,2);
  assert.equal(fires().length,1);
  const fire=fires()[0];
  assert.equal(fire.section,2);assert.equal(fire.deck,1);assert.ok(fire.z>0);

  ship.flood.water[2]=.25;
  hit(.9,.3);
  assert.equal(plate(2).grade,2);
  assert.equal(fires().length,1,'water in the hold prevents ignition');
  hit(.1,.8);
  assert.equal(plate(0).grade,1);
  assert.ok(fires().some(f=>f.deck===0&&f.section===2));
 });
}

test('armour can stop a heavy incendiary before it ignites the interior',()=>{
 const b=battle('practice');
 b.damage.state.hullGuard=1;
 const hit=()=>land(b.duel,b.s,{ours:false,modules:b.modules,penetration:.25});
 assert.equal(hit().grade,2);
 assert.equal(b.damage.state.cracks,1);
 assert.equal(b.damage.state.fires,0);
 hit();
 assert.equal(b.damage.state.breaches,1);
 assert.equal(b.damage.state.firePoints[0].deck,1);
 b.damage.update(1.99);
 assert.equal(b.damage.state.fires,1);
 b.damage.update(.01);
 assert.equal(b.damage.state.fires,2);
 assert.ok(b.damage.state.firePoints.some(p=>p.deck===2&&p.section===2));
});
