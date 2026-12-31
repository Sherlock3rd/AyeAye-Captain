'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const G=require('../src/deck-giant.js'),Motion=require('../src/deck-motion.js'),Flood=require('../src/deck-flood.js'),Guns=require('../src/deck-guns.js');
const T=require('../src/deck-tactics.js'),C=require('../src/deck-giant-course.js');
function make(opts={}){
 const motion=Motion.create(),f=Flood.create(()=>54),s=motion.state;
 Object.assign(s,{speed:7,heading:32,shipId:'nemesis',north:115,east:201,...opts.sea});
 let stock=opts.ammo??40;
 const game=G.create({motion,modules:f.modules,pose:()=>f.pose(s),stock:()=>stock,random:()=>.1,
  muzzle:g=>{const a=G.shipPoint(s,Guns.playerMuzzle(g,54),f.pose(s));return {...a,x:a.x+310}},
  onFire:(g,q)=>{stock--;assert.equal(g.side,q.side);assert.ok(q.angle<=42)},
  onBite:(m,h)=>{assert.equal(m.side,h.side);h.ingress=f.ingress(m.section,m.side,.39);},
  ...opts.extra});
 const k=game.state;
 const until=(key,timeout=60)=>{
  const deadline=k.elapsed+timeout;
  while(k.phase!==key&&k.elapsed<deadline&&k.active&&k.phase!=='lost')game.update(.06);
  assert.equal(k.phase,key,JSON.stringify({expected:key,phase:k.phase,spent:k.spent,history:k.history,ammo:k.ammo}));
 };
 const stun=(side=-1)=>{
  game.start({side,ammo:'fireball'});
  while(k.phase!=='window'&&k.elapsed<90){
   const a=k.attack;
   if(a?.result==='closing'&&!a.locked&&k.elapsed-a.at>.84)game.selectAmmo(a.ammo);
   game.update(.08);
  }
  assert.equal(k.phase,'window');assert.equal(k.wins,G.required);assert.ok(k.snared&&k.burned&&k.stopped);
 };
 return {game,motion,k,s,f,until,stun,stock:()=>stock};
}
test('during the first approach the lookout calls for fire shot, with no aim or shoot command',()=>{
 const {game,k,s,until,stock}=make();game.start();const n={...s};
 assert.equal(game.fire,undefined);assert.equal(game.target,undefined);
 until('pass');assert.equal(k.spent,0);assert.equal(k.call.want,'fireball');assert.match(k.call.text,/船长.*燃烧弹/);
 assert.equal(game.selectAmmo('chain'),true);assert.match(k.call.text,/船长.*燃烧弹/);
 game.update(.42);game.selectAmmo('fireball');until('leap');
 assert.equal(k.burned,1);assert.equal(k.spent,4);assert.equal(stock(),36);
 assert.ok(s.speed>2&&s.distance>n.distance&&Math.hypot(s.north-n.north,s.east-n.east)>150);
});
test('the action, not an anatomical selection, determines the ammunition',()=>{
 for(const ammo of Object.keys(G.rounds)){
  assert.equal(G.effect('pass',ammo),ammo==='fireball'?'burn':'glance');
  assert.equal(G.effect('rush',ammo),ammo==='solid'?'repel':'glance');
 }
 assert.equal(G.effect('tail','chain'),'snare');assert.equal(G.effect('tail','solid'),'glance');
 assert.equal(G.effect('tail','fireball'),'glance');
});
test('all nine ammunition/move pairs resolve exactly once with a fresh, hidden grace period',()=>{
 assert.equal(G.choiceSeconds,1.5);
 for(const ammo of ['solid','fireball','chain']){
  const {game,k,until}=make();game.start({ammo:'solid'});
  for(const [move,phase,want] of [['pass','pass','fireball'],['rush','leap','solid'],['tail','tail','chain']]){
   until(phase);const a=k.attack;
   assert.equal(a.ammo,want);assert.equal(a.phase,move);
   assert.ok(Math.abs(a.lockAt-a.at-G.choiceSeconds)<1e-7);
   if(k.ammo!==want){assert.equal(k.call.want,want);assert.ok(k.call.text.includes(G.rounds[want].name));}
   const before=k.bites.length,wins=k.wins;
   game.update(1.499-k.time);assert.ok(game.selectAmmo(ammo));assert.equal(a.locked,false);
   game.update(.001);assert.equal(a.locked,true);assert.equal(a.selected,ammo);
   assert.equal(game.selectAmmo(ammo==='chain'?'solid':'chain'),false);
   until(ammo===want?'flinch':'bite');
   assert.equal(k.wins,wins+(want===ammo?1:0));assert.equal(k.bites.length,before+(want===ammo?0:1));
   assert.ok(a.volley);assert.equal(a.outcome,G.effect(move,ammo));assert.ok(k.hits.at(-1).connected===4);
   if(want!==ammo){
    assert.ok(Math.abs(a.contact-a.struckAt)<1e-6);assert.ok(k.bites.at(-1).error<.001);
   }
   until('dive');assert.equal(k.bites.length,before+(want===ammo?0:1));
  }
  assert.equal(k.volleys.length,3);assert.equal(k.spent,12);assert.equal(k.bites.length,2);
 }
});
test('input changes reset the full reload, repeated taps leave it alone and a locked round cannot be replaced',()=>{
 const {game,k,until}=make();game.start();until('pass');
 game.update(.36);assert.ok(game.selectAmmo('chain'));assert.equal(k.cooldown,G.reload);
 game.update(.44);const left=k.cooldown;assert.ok(game.selectAmmo('chain'));assert.equal(k.cooldown,left);
 assert.ok(game.selectAmmo('fireball'));assert.equal(k.cooldown,G.reload);
 game.update(.87);assert.equal(game.selectAmmo('solid'),false);assert.equal(k.reloads.length,2);
 until('flinch');assert.ok(k.lastFire.at-k.reloads.at(-1).at>=G.reload);
 assert.ok(game.selectAmmo('solid'));assert.equal(k.cooldown,G.reload);until('leap');assert.equal(k.ammo,'solid');
});
test('arc-line-arc links preserve the entry and exit tangents, even across the angular seam',()=>{
 for(const a of [-3.13,-2,-.04,.4,1.7,3.13])for(const b of [-3.13,-1.7,0,1.82,3.13]){
  for(const dx of [-910,-240,0,43,820]){
   const p={x:12,z:-49,angle:a},q={x:dx,z:121,angle:b};
   const track=C.join(p,q),end=C.at(track,track.length);
   assert.ok(Math.hypot(q.x-end.x,q.z-end.z)<1e-5);assert.ok(Math.abs(C.wrap(q.angle-end.angle))<1e-7);
   for(const v of track.legs){
    assert.ok(Math.abs(v.k)<=1/C.radius);
    const start=C.at(track,v.start),np=C.at(track,v.start+.01);
    assert.ok(Math.abs(C.wrap(Math.atan2(np.z-start.z,np.x-start.x)-start.angle))<.0001);
   }
  }
 }
});
test('entry wave travels through the sea before pushing and yawing the hull on either beam',()=>{
 for(const id of ['brig8','nemesis'])for(const side of [-1,1]){
  const events=[],{game,k,until,s}=make({sea:{shipId:id},extra:{onWave:kind=>events.push(kind)}});
  game.start({side,ammo:'fireball'});until('leap');game.selectAmmo('solid');game.update(1.72);
  assert.ok(game.rig().y>200);assert.ok(s.giantWake.strength<.03);
  game.update(1.66);const wave=k.landings[0];assert.ok(wave);
  const before={...s};assert.equal(wave.first,null);
  assert.equal(s.giantWake.rings.length>=3,true);
  const ring=s.giantWake.rings.find(v=>v.a>23);assert.ok(ring);
  const W=require('../src/deck-waves.js');
  assert.ok(W.displaced(s.giantWake,ring.x+ring.r,ring.z)>12);
  until('flinch');game.update(1.3);assert.ok(wave.first>wave.at+2&&wave.first<wave.at+4.3);
  assert.ok(wave.slip*side<=-70&&wave.yaw*side<=-5);
  const actual=T.local(before,s);assert.ok(actual.z*side<-60);
  assert.equal(events[0],'land');assert.equal(events[1],'hull');
  assert.ok(Math.abs((s.heading-before.heading)-wave.yaw)<1e-6);
  console.log(id,side,'wave delay',wave.first-wave.at,'slip',wave.slip/T.metre,'yaw',wave.yaw);
 }
});
test('physical contact takes an order even after all five automatic fires and a missed window',()=>{
 for(const side of [-1,1]){
  const {game,k,stun,until,s}=make();assert.equal(game.ram(),false);
  stun(side);assert.ok(k.active&&s.speed>0);assert.equal(k.spent,20);assert.equal(k.volleys.length,5);assert.ok(k.stopped>=1);
  game.update(10.1);assert.equal(k.phase,'dive');assert.equal(k.result,null);
  until('window');assert.equal(k.wins,5);assert.equal(k.spent,20);
  assert.equal(game.ram(),true);assert.equal(game.ram(),false);assert.equal(game.evade(),false);
  game.update(2.95);assert.equal(k.phase,'charge');assert.equal(k.result,null);
  until('impact');assert.ok(k.run.hit.speed>=G.wound.speed);assert.ok(k.run.hit.age>3);
  until('idle');assert.equal(k.result,'defeated');assert.equal(s.giantWake,undefined);
 }
});
test('late ram and a lateral miss leave the shark in combat, and an anchored hull cannot ram',()=>{
 const {stun,game,k,s,until}=make();stun();s.anchored=true;assert.equal(game.ram(),false);s.anchored=false;
 assert.ok(game.ram());Object.assign(k.run,T.offset(k.run,0,93));game.update(5.5);
 assert.equal(k.result,null);assert.equal(k.misses,1);assert.equal(k.phase,'dive');
 until('window');assert.equal(k.spent,20);
 assert.ok(game.ram());until('idle');assert.equal(k.result,'defeated');
});
test('a glancing or missing volley never buys another attempt, and hit count alone cannot sink a ship',()=>{
 const {game,k,until}=make({ammo:0});game.start();
 for(let n=1;n<=5;n++){
  until('bite');assert.equal(k.bites.length,n);assert.equal(k.spent,0);
  assert.equal(k.attack.result,'hit');assert.equal(k.result,null);
  assert.ok(k.bites.at(-1).error<.001);
  until('dive');
 }
 assert.ok(k.active);assert.equal(game.evade(),true);
});
test('a breach distributes a finite pulse over the damaged bay and available neighbours',()=>{
 const f=Flood.create(()=>54),plank=f.modules.find(p=>p.band===2&&p.section===2);
 f.ingress(2,plank.side,.984);
 const amount=()=>f.state.water.reduce((s,a)=>s+a,0);
 const start=amount(),admitted=G.breach(f,plank,'body');
 assert.ok(Math.abs(admitted-G.surge.body)<1e-6);
 assert.ok(Math.abs(amount()-start-admitted)<1e-6);
 assert.ok(f.state.water[1]>0&&f.state.water[3]>0);
 assert.ok(G.surge.pursuit<G.surge.body);
 for(let i=0;i<6;i++)G.breach(f,plank,'tail');
 assert.equal(G.breach(f,plank,'bite'),0);assert.ok(f.state.water.every(a=>a===1));
});
test('the ram deflects the shark and the hull keeps moving through the celebration',()=>{
 for(const side of [-1,1]){
  const {game,k,s,until,stun}=make();stun(side);assert.ok(game.ram());until('impact');
  const order=k.run.hit.travel;
  let minSpeed=s.speed,displacement=0;
  while(game.active()){
   const d=s.travel;game.update(.025);
   assert.ok(s.travel>d);minSpeed=Math.min(s.speed,minSpeed);
   if(k.active)displacement=Math.max(displacement,-game.rig().z*k.run.flank);
  }
  assert.ok(minSpeed>10&&s.travel-order>300);assert.ok(displacement>345);
  assert.deepEqual(k.calls.slice(-3).map(a=>a.key),['victory','cheer','onward']);
  assert.equal(k.result,'defeated');
 }
});
test('matching batteries fire together, each shell is debited but the effect is only applied once',()=>{
 for(const side of [-1,1])for(const disabled of [false,true]){
  const {game,k,stock}=make({extra:{canUse:g=>!disabled||g.x!==226}});
  const n=disabled?3:4;
  game.start({side,ammo:'fireball'});assert.equal(k.cooldown,G.reload);
  game.update(G.timing.stalk+G.firingLine.pass+.06);assert.equal(k.shots.length,n);
  assert.equal(new Set(k.shots.map(q=>q.at)).size,1);
  assert.equal(new Set(k.shots.map(q=>q.gun)).size,n);
  assert.ok(k.shots.every(q=>q.side===side&&q.ammo==='fireball'&&q.volley===1&&q.angle<=42));
  assert.equal(stock(),40-n);assert.equal(k.spent,n);assert.equal(k.burned,0);
  assert.equal(game.selectAmmo('chain'),false);
  game.update(1.11);assert.equal(k.burned,1);assert.equal(k.hits[0].connected,n);
  assert.equal(k.contacts.length,n);assert.equal(k.hits.length,1);
  assert.equal(k.ammo,'fireball');assert.equal(k.hits[0].ammo,'fireball');
  assert.ok(game.selectAmmo('solid'));assert.equal(k.cooldown,G.reload);
  game.update(G.reload+.1);assert.equal(k.spent,n);assert.ok(k.cooldown===0);
 }
});
test('three physical pursuit strikes and twenty seconds are required to escape, including during a leap',()=>{
 for(const start of [0,4.19,6.01,7.1,7.9,8.3,9.2,10.11,11.4,12.35,14.52,15.78,17.31,18.65,20.04]){
  const {game,k,s}=make();game.start({ammo:'fireball'});game.update(start);
  const air=k.phase==='leap',before=k.bites.length,spent=k.spent;
  assert.ok(game.evade());assert.equal(game.evade(),false);
  assert.ok(!game.selectAmmo('solid'));assert.ok(!game.ram());
  game.update(5.77);assert.equal(k.collisions,0);assert.equal(k.result,null);
  if(air)assert.ok(k.landings.length===1);
  game.update(.05);assert.equal(k.collisions,1);assert.equal(k.bites.length,before+1);
  game.update(6.2);assert.equal(k.collisions,2);assert.equal(k.result,null);
  game.update(6.13);assert.equal(k.collisions,3);assert.equal(k.phase,'clear');assert.equal(k.result,null);
  assert.equal(k.bites.length,before+3);
  for(const [i,h] of k.bites.slice(-3).entries()){
   assert.equal(h.kind,'pursuit');assert.ok(h.error<1e-5);
   assert.ok(Math.abs(h.elapsedChase-G.collisions[i])<.0001);assert.ok(h.ingress>0);
  }
  game.update(1.84);assert.ok(k.active);game.update(.02);
  assert.equal(k.result,'evaded');assert.equal(k.evaded,20);assert.equal(k.spent,spent);
  assert.equal(k.active,false);assert.equal(s.giantWake,undefined);
 }
});
test('no partial salvo and no free ammunition under shortages',()=>{
 const {game,k,stock,until}=make({ammo:3});game.start();until('bite');assert.equal(stock(),3);
 assert.equal(k.volleys.length,0);assert.equal(k.bites.length,1);assert.ok(game.evade());
});
test('the squall shades the water gradually, keeps route weather, then fades through ordinary travel',()=>{
 const {game,k,s}=make({sea:{environment:{jade:.5,roughness:.16,rain:.03,cross:.15},roughness:.16,rain:.03}});
 const W=require('../src/deck-waves.js');
 game.start({ammo:'fireball'});const initial={...s.giantWeather};assert.equal(initial.shade,0);
 let maxStep=0,prev=0;
 for(let n=0;n<420;n++){game.update(.02);const a=s.giantWeather;maxStep=Math.max(maxStep,Math.abs(a.shade-prev));prev=a.shade;}
 assert.ok(prev>.65&&maxStep<.012);assert.equal(s.roughness,.16);assert.equal(s.rain,.03);assert.ok(W.params(s).r>.52);
 game.evade();game.update(20);assert.equal(k.result,'evaded');assert.ok(s.giantWeather.shade>.4);
 game.update(2.14);assert.equal(s.giantWeather.rain,0);assert.ok(s.giantWeather.swell>0);
 game.update(5.25);assert.equal(s.giantWeather,undefined);assert.equal(W.params(s).r,.16);
 assert.equal(s.environment.jade,.5);
});
test('swept contact rejects a graze, wrong heading, reverse, slow, submerged or unordered approach',()=>{
 const s={heading:0,speed:13,shipId:'brig8'},r={north:0,east:0,heading:0,ordered:true,y:-69,flank:1};
 const a={north:-90,east:0,y:-69},b={north:50,east:0,y:-69};
 assert.ok(G.contact(s,r,a,b));
 for(const mod of [{speed:6.99},{heading:13},{heading:347},{anchored:true},{harborHold:true},{shipId:'cutter2'}])assert.equal(G.contact({...s,...mod},r,a,b),null);
 assert.equal(G.contact(s,{...r,ordered:false},a,b),null);
 assert.equal(G.contact(s,r,b,a),null);assert.equal(G.contact(s,r,{...a,north:-3},b),null);
 for(const p of [{east:52},{y:-179},{y:-10}])assert.equal(G.contact(s,r,{...a,...p},{...b,...p}),null);
});
test('no first-leg shark roll, guaranteed second leg, later rolls, Kraken priority and eligibility',()=>{
 let random=0;
 const {game,k,s}=make({extra:{random:()=>{random++;return .41}}});
 globalThis.DeckWorld={inHarbor:()=>false,obstacles:()=>[]};
 const route={state:{leg:{danger:1}},progress:()=>.19};
 try{
  for(let i=0;i<50;i++)assert.equal(game.natural(true,route),false);
  assert.equal(random,0);
  route.state.leg.giant=true;
  assert.equal(game.natural(true,route),false);
  route.state.leg={danger:2};
  assert.ok(game.natural(true,route));assert.equal(route.state.giantMet,true);
  assert.equal(k.metAt,.19);game.evade();game.update(20.1);
  assert.equal(game.natural(true,route),false);
  route.state.leg={danger:5,kraken:true};assert.equal(game.natural(true,route),false);
  assert.equal(random,0);
  route.state.leg={danger:3};
  for(let i=0;i<50;i++)assert.equal(game.natural(true,route),false);
  assert.equal(random,1);
  route.state.leg={danger:3,giant:true};
  const skip=()=>assert.equal(game.natural(true,route),false);
  s.anchored=true;skip();s.anchored=false;s.fteActive=true;skip();s.fteActive=false;
  s.shipId='cutter2';skip();s.shipId='brig8';s.docked=true;skip();s.docked=false;
  route.progress=()=>.18;skip();route.progress=()=>.24;
  assert.equal(game.natural(false,route),false);assert.ok(game.natural(true,route));
  assert.ok(G.chance*(1-.22)>.22);
 }finally{delete globalThis.DeckWorld;}
});
test('both Morningtide branches stay quiet, all four second crossings get a single shark without a draw',t=>{
 const P=require('../src/deck-passage.js'),W=require('../src/deck-world.js');
 const saved=globalThis.DeckWorld;globalThis.DeckWorld=W;
 t.after(()=>{if(saved)globalThis.DeckWorld=saved;else delete globalThis.DeckWorld});
 const first=P.links.filter(e=>e.from.stage===0),second=P.links.filter(e=>e.from.stage===1);
 assert.equal(first.length,2);assert.equal(second.length,4);
 for(const e of [...first,...second]){
  const {game,motion,k,s}=make({extra:{random:()=>assert.fail('unexpected encounter draw on '+e.id)}});
  const contracts=[];
  const r=P.create({motion,ports:{contracts:()=>contracts},journal:{state:{}}});
  Object.assign(s,e.from,{speed:10,anchored:false,docked:false,shipId:'nemesis'});
  if(e.from.stage===1){
   r.state.stage=1;r.state.path.push(e.from.id);r.state.visits[e.from.id]=true;
   // A previous client could already have rolled a shark on its first leg.
   r.state.giantMet=true;
  }
  // A choice change can increment serial before the ship commits to a channel.
  const other=r.next().find(n=>n!==e.to);
  assert.ok(r.commit(other));assert.ok(r.commit(e.to));
  const leg=r.state.leg;assert.equal(leg.serial,2);
  if(e.id==='a>b'){
   contracts.push({id:'fish',status:'active',firstSalvage:true});
   assert.ok(r.commit(P.firstDive));assert.ok(r.commit(W.targets.fish));assert.ok(r.commit(e.to));
   assert.equal(leg,r.state.leg);
  }
  let count=0;
  for(let i=10;i<83;i++){
   const p=P.point(e.from,e.to,i/100),q=P.point(e.from,e.to,(i+1)/100);
   Object.assign(s,p,{heading:Math.atan2(q.east-p.east,q.north-p.north)*180/Math.PI});
   assert.equal(game.natural(false,r),false);
   if(!game.natural(true,r))continue;
   count++;assert.equal(e.to.stage,2,e.id);
   assert.ok(k.metAt>=.19&&k.metAt<=.72);
   assert.equal(leg.giantSeen,true);
   game.evade();game.update(20.1);
  }
  assert.equal(count,e.from.stage,e.id);
  if(!count)assert.equal(leg.giant,undefined);
 }
});
test('an ineligible second-leg encounter remains available after resuming and rearming',t=>{
 const saved=globalThis.DeckWorld;globalThis.DeckWorld={inHarbor:()=>false,obstacles:()=>[]};
 t.after(()=>{if(saved)globalThis.DeckWorld=saved;else delete globalThis.DeckWorld});
 let ammo=G.minimumStock-1;
 const {game,s}=make({extra:{stock:()=>ammo,random:()=>assert.fail('not a roll')}});
 const route={state:{leg:{danger:2,to:'island-7'}},progress:()=>.25};
 assert.equal(game.natural(true,route),false);
 ammo++;s.anchored=true;assert.equal(game.natural(true,route),false);
 s.anchored=false;assert.equal(game.natural(false,route),false);
 assert.equal(route.state.leg.giantSeen,undefined);
 assert.ok(game.natural(true,route));assert.equal(route.state.leg.giantSeen,true);
});
test('actual sinking is a loss even with no timer',()=>{
 const {game,k}=make();game.start();game.update(3);assert.ok(game.overwhelm());
 assert.equal(k.phase,'founder');assert.equal(game.evade(),false);assert.equal(game.ram(),false);
 game.update(10);assert.equal(k.result,null);assert.ok(game.sunk());
 assert.equal(k.phase,'lost');assert.equal(k.result,'sunk');assert.equal(game.evade(),false);assert.equal(game.ram(),false);
});
