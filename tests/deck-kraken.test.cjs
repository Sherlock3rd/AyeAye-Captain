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
test('every five seconds a deck and a pierce threat each land on their own panel',()=>{
 const b=game(),d=b.state;b.update(3.99);assert.equal(d.phase,'warning');
 b.update(.01);assert.equal(d.phase,'rise');assert.equal(b.target(0),false);
 b.update(1.6);assert.equal(d.phase,'fight');assert.equal(d.remaining,60);
 for(let i=1;i<=11;i++){
  b.update(.99);assert.deepEqual(d.attackers,[]);b.update(.01);
  assert.equal(new Set(d.attackers).size,2);
  const expected=d.attackers.map(id=>d.arms[id].swing);
  assert.deepEqual(expected.map(p=>p.kind),['deck','pierce']);
  b.update(3.99);assert.equal(d.strikes.length,2*(i-1));b.update(.01);
  assert.equal(d.strikes.length,2*i);
  d.strikes.slice(-2).forEach((hit,j)=>{
   const p=expected[j];assert.equal(hit.at,i*5);
   assert.equal(hit.module,p.target);assert.equal(hit.band,j?2:0);
   assert.deepEqual([hit.x,hit.y,hit.z],[310+p.x,p.y,p.z]);
  });
 }
 b.update(4.99);assert.equal(d.phase,'fight');b.update(.01);
 assert.equal(d.phase,'lift');assert.equal(d.remaining,0);assert.equal(b.target(1),false);
 b.update(Kraken.lift);assert.equal(d.phase,'tear');b.update(Kraken.tear);assert.equal(d.phase,'lost');
 b.update(60);assert.deepEqual(b.ended,[['lost',false]]);assert.equal(b.damaged.length,22);
});
test('switching targets retains reload, a dead attacker is never replaced during the warning',()=>{
 const b=game(),d=b.state;b.update(6.6);const [deck,pierce]=d.attackers;
 assert.ok(b.target(pierce));const old={...d.shots[0].end};b.motion.state.heading+=18;
 b.update(.05);assert.deepEqual(d.shots[0].end,old);
 for(let i=0;i<5;i++){assert.ok(b.target(deck));assert.ok(b.target(pierce));}
 b.update(2.14);assert.equal(b.fired.length,1);assert.equal(d.pending,pierce);
 b.update(.01);assert.equal(b.fired.length,2);assert.equal(b.target(pierce),false);
 b.update(.7);assert.deepEqual(d.attackers,[deck]);assert.equal(d.intercepts[0].kind,'pierce');
 b.update(1.1);assert.deepEqual(d.strikes.map(e=>e.arm),[deck]);
 assert.equal(b.fired.length,2);
});
test('the captain can stop every piercing strike by prioritizing it, 4–8 arms',()=>{
 for(let n=4;n<=8;n++){
  const b=game(n),d=b.state;b.update(6.6);
  for(let i=0;i<n;i++){
   const id=d.attackers.at(-1),a=d.arms[id];assert.ok(b.target(id));
   assert.equal(a.hp,2);assert.equal(d.shots.length,1);
   assert.equal(Guns.ship.find(g=>g.key===d.shots[0].gun).side,a.side);
   b.update(3);assert.equal(a.hp,0);assert.equal(b.target(a.id),false);
   if(i<n-1)b.update(2);
  }
  assert.equal(d.phase,'retreat');assert.equal(b.fired.length,2*n);
  assert.equal(d.strikes.filter(e=>e.kind==='pierce').length,0);
  const count=b.damaged.length;b.update(90);
  assert.equal(b.damaged.length,count);assert.deepEqual(b.ended,[['escaped',false]]);
 }
});
test('critical flooding starts the finale immediately and cancels pending strikes and reloads',()=>{
 const b=game();b.update(6.6);b.target(0);assert.ok(b.overwhelm());assert.equal(b.state.phase,'lift');
 assert.equal(b.state.shots.length,0);assert.ok(!b.overwhelm());b.update(20);
 assert.equal(b.damaged.length,0);assert.deepEqual(b.ended,[['lost',false]]);
});
test('the story sinks only the pursuer, with no battle or damage to the cutter',()=>{
 const b=game(0);assert.equal(b.start({scripted:true}),false);
 b.start({scripted:true,enemy:{id:'fte-pirate'},count:6});
 b.update(12);assert.deepEqual(b.state.history.map(e=>e.key),['warning','rise','lift','tear','idle']);
 assert.deepEqual(b.ended,[['pursuer',true]]);assert.equal(b.fired.length+b.damaged.length,0);
});
test('one successful roll per late leg, no repeats on re-aim, tutorial, port or unarmed hull',()=>{
 const b=game(0,()=>.99999),s=b.motion.state,A=require('../src/deck-passage.js');
 const e=A.links.find(l=>l.danger===5),leg={danger:4,kraken:true,krakenSeen:false};
 const p={state:{leg},progress:()=>.52};
 Object.assign(s,A.point(e.from,e.to,.52));
 assert.equal(b.natural(true),false);assert.equal(b.natural(true,p),false);
 leg.danger=5;s.fteActive=true;assert.equal(b.natural(true,p),false);
 s.fteActive=false;s.shipId='cutter2';assert.equal(b.natural(true,p),false);
 s.shipId='nemesis';leg.kraken=false;assert.equal(b.natural(true,p),false);
 leg.kraken=true;assert.equal(b.natural(false,p),false);assert.ok(b.natural(true,p));assert.equal(b.state.total,8);
 b.stop('escaped');assert.equal(b.natural(true,p),false);
 s.docked=true;b.natural(true,p);s.docked=false;assert.equal(b.natural(true,p),false);
 p.state.leg={danger:6,kraken:true};assert.equal(b.natural(true,p),true);
});

test('sound cues follow game time and keep an intercepted attack pose until it sinks',()=>{
 function script(step){
  const cues=[],k=Kraken.create({motion:{state:{}},modules:[],onSound:cue=>cues.push(cue)});
  k.start({scripted:true,count:6,enemy:{}});
  while(k.active()){k.update(0);k.update(step);}
  return cues;
 }
 for(const dt of [.017,.15,18])assert.deepEqual(script(dt),['surge','strain','tear','plunge']);
 const b=game();b.update(6.61);const a=b.state.arms[b.state.attackers[0]],gesture=a.swing;
 b.target(a.id);b.update(2.9);
 assert.equal(a.hp,0);assert.equal(a.lastSwing,gesture);assert.equal(a.swing,null);
 assert.ok(!a.submerged);b.update(.72);assert.ok(a.submerged);
});
