'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../src/deck-gunnery.js'),Guns=require('../src/deck-guns.js');
const Systems=require('../src/deck-systems.js'),T=require('../src/deck-tactics.js');
const {match}=require('./support/pvp.cjs');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' vs '+b);

test('only fully broken target masts add accuracy, up to two and 97% overall',()=>{
 const ship=Systems.create();
 const chance=(ammo='solid')=>G.chance(55,65,98,.4,0,0,ammo,ship.parts);
 const base=chance();
 ship.damage('rudder',100);ship.damage('main',99);
 close(chance(),base);
 ship.damage('main',1);close(chance(),base+.08);
 ship.damage('aft',100);close(chance(),base+.16);
 ship.damage('fore',100);close(chance('fireball'),base+.16+.10);
 close(G.chance(75,20,98,0,0,0,'solid',ship.parts),.97);
 for(const key of ['main','aft','fore'])ship.work(key,20);
 close(chance(),base);
});

test('a dismasted player is easier for a patrol to hit with the same roll',()=>{
 const ship=Systems.create(),crew=G.enemy[0];
 const roll=G.chance(crew.aim,70,106)+.04;
 function shot(){
  const draws=[roll,.1,.2,.3,.4];
  return G.aim({ours:false,ammo:'solid',side:1,crew,distance:70,limit:106,
   rigging:ship.parts,random:()=>draws.shift()});
 }
 assert.equal(shot().part,'miss');
 ship.damage('main',100);
 assert.notEqual(shot().part,'miss');
});

test('both PvP previews and shots use the opposing rig at launch',()=>{
 const pair=match(),[blue,red]=pair.seats;
 Object.assign(red.motion.state,T.offset(blue.motion.state,0,80*T.metre));
 pair.update(1/30);
 const guns=pair.seats.map(({duel})=>({...Guns.find(248,duel.state.side),id:2,ammo:'fireball'}));
 const base=pair.seats.map(({duel},i)=>duel.chance(guns[i]));
 blue.systems.damage('aft',100);
 red.systems.damage('main',100);red.systems.damage('fore',100);
 for(const [i,{duel}] of pair.seats.entries()){
  const preview=duel.chance(guns[i]);
  close(preview,base[i]+(i===0 ? .16 : .08));
  assert.ok(duel.launch([guns[i]]));
  const {aim}=duel.state.shots[0];
  close(aim.chance,preview);
  assert.equal(aim.part==='miss',aim.roll>=preview);
 }
 red.systems.work('main',20);
 close(blue.duel.chance(guns[0]),base[0]+.08);
 close(blue.duel.state.shots[0].aim.chance,base[0]+.16);
});
