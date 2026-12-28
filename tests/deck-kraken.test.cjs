const test=require('node:test'),assert=require('node:assert/strict');
const Kraken=require('../src/deck-kraken.js'),Guns=require('../src/deck-guns.js');
global.DeckWorld=require('../src/deck-world.js');
function game(count=6,random=()=>.25){
 const modules=[-1,1].flatMap(side=>[0,1,2].flatMap(band=>[148,226,304,382,460].map((x,section)=>({
  side,band,x,section,y:[-27,-56,-73][band],z:side*54,id:[side,band,section].join('/')
 }))));
 const motion={state:{north:10,east:80,heading:43,speed:7,shipId:'nemesis'}},damaged=[],ended=[],fired=[];
 const fight=Kraken.create({modules,motion,random,muzzle:g=>Guns.playerMuzzle(g,54),
  onStrike:p=>damaged.push(p),onEnd:(...a)=>ended.push(a),onFire:g=>fired.push(g)});
 if(count)fight.start({count});return {...fight,motion,damaged,ended,fired};
}
test('warning then rise precede the one-minute limit, one arm hits its matching panel every five seconds',()=>{
 const b=game(),d=b.state;b.update(3.99);assert.equal(d.phase,'warning');
 b.update(.01);assert.equal(d.phase,'rise');assert.equal(b.target(0),false);
 b.update(1.6);assert.equal(d.phase,'fight');assert.equal(d.remaining,60);
 for(let i=1;i<=11;i++){
  b.update(4.8);assert.equal(b.damaged.length,i-1);
  const a=d.arms[d.attacker],p=a.swing;b.update(.2);
  assert.equal(d.strikes.length,i);assert.equal(d.strikes.at(-1).at,5*i);
  const hit=b.damaged.at(-1);assert.equal(hit.id,p.target);assert.equal(hit.side,a.side);
  assert.deepEqual([hit.x,hit.y,hit.z],[310+p.x,p.y,p.z]);
 }
 b.update(4.99);assert.equal(d.phase,'fight');b.update(.01);
 assert.equal(d.phase,'lift');assert.equal(d.remaining,0);assert.equal(b.target(1),false);
 b.update(Kraken.lift);assert.equal(d.phase,'tear');b.update(Kraken.tear);assert.equal(d.phase,'lost');
 b.update(60);assert.deepEqual(b.ended,[['lost',false]]);assert.equal(b.damaged.length,11);
});
test('four to eight arms, brief reload, impacts after flight, no overkill or extra attacks after escape',()=>{
 for(let n=4;n<=8;n++){
  const b=game(n),d=b.state;b.update(5.6);
  assert.equal(d.arms.length,n);
  for(const a of d.arms){
   assert.ok(b.target(a.id));assert.ok(b.target(a.id));
   assert.equal(a.hp,2);assert.equal(b.target(a.id),false);
   assert.ok(d.shots.every(q=>Guns.ship.find(g=>g.key===q.gun).side===a.side));
   const old={...d.shots[0].end};b.motion.state.heading+=12;b.update(.07);assert.deepEqual(d.shots[0].end,old);
   b.update(1.6);assert.equal(a.hp,0);assert.equal(b.target(a.id),false);
  }
  assert.equal(d.phase,'retreat');assert.equal(b.fired.length,2*n);
  const strikes=b.damaged.length;b.update(90);
  assert.equal(b.damaged.length,strikes);assert.equal(d.phase,'idle');
  assert.deepEqual(b.ended,[['escaped',false]]);
 }
});
test('the story sinks only the pursuer, with no battle or damage to the cutter',()=>{
 const b=game(0);assert.equal(b.start({scripted:true}),false);
 b.start({scripted:true,enemy:{id:'fte-pirate'},count:6});
 b.update(12);assert.deepEqual(b.state.history.map(e=>e.key),['warning','rise','lift','tear','idle']);
 assert.deepEqual(b.ended,[['pursuer',true]]);assert.equal(b.fired.length+b.damaged.length,0);
});
test('one encounter per passage in deep water, never during the tutorial or on an unarmed vessel',()=>{
 const b=game(0,()=>.99999),s=b.motion.state;
 Object.assign(s,DeckWorld.lane(5050,-350),{fteActive:true});assert.equal(b.natural(true),false);
 s.fteActive=false;s.shipId='cutter2';assert.equal(b.natural(true),false);
 s.shipId='nemesis';assert.equal(b.natural(false),false);assert.ok(b.natural(true));assert.equal(b.state.total,8);
 b.stop('escaped');assert.equal(b.natural(true),false);
 s.docked=true;b.natural(true);s.docked=false;assert.equal(b.natural(true),true);
});
