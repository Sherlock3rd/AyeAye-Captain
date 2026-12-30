const test=require('node:test'),assert=require('node:assert/strict');
const Routes=require('../src/deck-routes.js'),Helm=require('../src/deck-helm.js');
const Motion=require('../src/deck-motion.js'),Roster=require('../src/deck-roster.js');
const Systems=require('../src/deck-systems.js'),Flood=require('../src/deck-flood.js');
const {offset}=require('../src/deck-tactics.js');
const {battle}=require('./support/deck-battle.cjs');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b);

test('sound and patched boards can resist a breach, but a second impact penetrates the crack',()=>{
 const {damage,modules,d}=battle('practice'),part=modules.find(m=>m.side===1&&m.band===2&&m.section===3);
 assert.ok(!('guardSeed' in damage.snapshot()));
 const snapshot={...damage.snapshot(),guardSeed:0};
 for(const bad of ['0',-1,4294967296,1.5,{},null,undefined]){
  damage.restoreSnapshot({...snapshot,guardSeed:bad});
  assert.ok(!('guardSeed' in damage.snapshot()));
 }
 function hit(guard){
  damage.repair();damage.restoreSnapshot(snapshot);damage.state.hullGuard=guard;
  damage.hit(1,part,2);
  return part.grade;
 }
 // For the saved hull seed, the first draw is between .16 and .24.
 assert.equal(hit(0),2);assert.equal(damage.snapshot().guardSeed,0);
 const chips=damage.snapshot().seed;
 assert.equal(hit(.16),2);assert.equal(damage.snapshot().seed,chips);
 assert.equal(hit(.24),1);
 assert.equal(damage.state.breaches,0);assert.equal(damage.state.cracks,1);
 assert.equal(damage.state.repairCost,6);
 const replay=damage.snapshot().guardSeed;
 assert.notEqual(replay,0);assert.equal(hit(.24),1);assert.equal(damage.snapshot().guardSeed,replay);
 damage.hit(1,part,1);assert.equal(part.grade,2);
 assert.equal(damage.snapshot().guardSeed,replay);
 assert.ok(damage.patch(part));assert.equal(part.patched,true);
 damage.restoreSnapshot(snapshot);damage.hit(1,part,2);
 assert.equal(part.grade,1);assert.equal(part.patched,false);
 damage.hit(1,part,2);assert.equal(part.grade,2);
 damage.repair();assert.equal(damage.state.hullGuard,.24);
 damage.hit(1,part,1);assert.equal(part.grade,1);
 assert.equal(d.foe.hull.hit(1,2,3,2).grade,2);
 assert.equal(d.foe.hull.flooding.ingress(3,1,.52),.52);
});

test('mast fittings reduce incoming damage, preserve drive and survive repairs without protecting the rudder or enemy',()=>{
 const ship=Systems.create(),enemy=Systems.create(true);
 for(const level of [0,1,2,3,4,5,6]){
  ship.mastGuard=.06*level;ship.reset();
  for(const m of ['aft','main','fore'])ship.damage(m,100);
  near(ship.drive,.06*level);
  ship.damage('rudder',100);assert.equal(ship.steer,0);
  ship.reset();ship.damage('main',64);near(ship.parts.main.hp,100-64*(1-.06*level));
  ship.work('main',20,true);assert.equal(ship.parts.main.hp,100);
  ship.damage('main',100,true);assert.equal(ship.parts.main.hp,0);
 }
 enemy.damage('main',100);assert.equal(enemy.parts.main.hp,0);
});

test('the duel resolves chain and solid shots against the fittings of the struck ship alone',()=>{
 const {duel,d,s,damage,systems}=battle('practice');
 systems.mastGuard=.36;damage.state.hullGuard=.48;
 damage.restoreSnapshot({...damage.snapshot(),guardSeed:0});
 for(const ours of [true,false]){
  const target=ours?d.foe:s;
  for(const [part,ammo,band,x,z] of [['main','chain',0,ours?-41:-24,0],['hull','solid',2,0,30]]){
   d.shots.push({ours,part,ammo,band,start:s,end:offset(target,x,z),aim:{lateral:z},
    age:0,duration:.001,y:0,y0:0,burst:1,index:0,id:d.shots.length+1});
  }
 }
 duel.update(.002);
 assert.equal(d.records.length,4);assert.ok(d.records.every(r=>r.hit));
 near(systems.parts.main.hp,36);assert.equal(d.foe.gear.main.hp,0);
 assert.equal(damage.state.cracks,1);assert.equal(damage.state.breaches,0);
 assert.ok(d.history.some(e=>e.text.includes('加固船板挡下重击')));
 assert.equal(d.foe.modules.filter(m=>m.grade===2).length,1);
});

test('each of the five fitted bays cuts only its own ingress across ship sizes and both sides',()=>{
 const shapes=[['nemesis',[1,1,1]],['brig8',[.76,.9,.85]],['cutter2',[.48,.78,.64]]];
 for(const [shipId,shipScale] of shapes){
  const sea={shipId,shipScale,roll:0,pitch:0,heave:0};
  function sample(guards){
   const hull=Flood.create(()=>36);
   hull.state.bayGuard=guards;
   for(const panel of hull.modules)panel.grade=2;
   // Fix the head for one step so trim and wave feedback do not mask cross-bay effects.
   hull.update(1/30,sea,()=>24);
   return hull;
  }
  const base=sample();
  for(let i=0;i<5;i++){
   const guards=[0,0,0,0,0];guards[i]=.08*(i+2);
   const {modules,state}=sample(guards);
   let rate=0;
   for(const [n,m] of modules.entries()){
    assert.ok(m.flow>0);
    near(m.flow,base.modules[n].flow*(1-guards[m.section]));
    rate+=m.flow;
   }
   near(state.rate,rate/5);near(state.total,state.rate/30);
   assert.ok(state.total<base.state.total);
  }
 }
});

test('bay sealing also limits forced ingress, independently of pumps, reset, dry panels and bulkhead transfer',()=>{
 const hull=Flood.create(()=>36),{state}=hull;
 state.bayGuard=[.48,0,0,0,.24];
 near(hull.ingress(0,-1,.52),.52*.52);near(hull.ingress(1,1,.52),.52);
 near(state.imbalance[0],-state.water[0]);near(state.imbalance[1],state.water[1]);
 state.pumpBonus=.2;near(state.drain(0,.1),.12);
 hull.reset();near(hull.ingress(4,1,.5),.38);
 const still={heave:0,pitch:0,roll:0};
 hull.update(.1,still,()=>-100);
 assert.ok(state.water[3]>0);near(state.total,.38/5);assert.equal(state.rate,0);
 const panel=hull.modules.find(m=>m.section===4&&m.band===2);
 panel.grade=2;panel.patched=true;
 hull.update(.1,still,()=>24);assert.equal(state.rate,0);
 panel.patched=false;hull.update(.1,still,()=>24);assert.ok(state.rate>0);
});

const cuts={'-1':[],0:[140,219,382],1:[178,215,381,424],2:[300,381]};
const pace=fn=>Object.assign(fn,{cuts});
const aboard=()=>Routes.create(Roster.fresh().crew);

test('a single long order and many short steps use local speeds in both directions without changing the destination',()=>{
 for(const direction of [-1,1]){
  for(const count of [1,180]){
   const sim=aboard(),c=sim.addCaptain();
   sim.roomPace=pace((deck,x)=>deck===0&&x>=219&&x<382?1.36:1);
   Object.assign(c,{x:direction>0?190:411,z:0});
   const target=sim.order(c.id,0,direction>0?450:150,0,{berth:true});
   const dt=(29+163/1.36+20)/44;
   for(let n=0;n<count;n++)sim.update(dt/count);
   near(c.x,direction>0?402:199);assert.ok(c.moving);
   assert.equal(c.path.at(-1),target);
   sim.update(5);assert.equal(c.moving,false);assert.equal(c.x,target.x);
  }
 }
});

test('both flights of each stairwell and the raised helm use their own pace on the way down and back',()=>{
 for(const [upper,lower,room] of [
  [[0,210],[1,184],'aft'],[[1,184],[2,210],'aft'],
  [[0,392],[1,418],'fore'],[[1,418],[2,392],'fore'],
  [[-1,139],[0,171],'helm']
 ]){
  for(const [from,to]of [[upper,lower],[lower,upper]]){
   const sim=aboard(),c=sim.addCaptain(),[start,sx]=from,[end,ex]=to;
   const sy=Routes.DECKS[start].y,ey=Routes.DECKS[end].y;
   Object.assign(c,{x:sx,y:sy,z:16,deck:start});
   sim.roomPace=pace((deck,x)=>{
    const active=room==='helm'?deck===-1:deck===1&&(room==='aft'?x>=178&&x<215:x>=381&&x<424);
    return active?1.24:1;
   });
   assert.ok(sim.takeStair(end-start));
   const dt=Math.hypot(ey-sy,ex-sx)/(44*1.24);
   sim.update(dt*.6);near(c.y,sy+(ey-sy)*.6);
   sim.update(dt*.4);near(c.y,ey);near(c.x,ex);
  }
 }
});

test('fitted floors speed up both patrol and manual movement but still respect obstacles and stop when cleared',()=>{
 const sim=aboard(),captain=sim.addCaptain(),crew=sim.crew[0];
 sim.roomPace=pace((deck,x)=>deck===0&&x<382?1.18:1);
 sim.update(.4);near(crew.x,148+26*1.18*.4);
 sim.steer(1,0,.5);near(captain.x,244+44*1.18*.5);
 sim.steer(-1,0,10);assert.ok(captain.x>215&&captain.x<=216);
 sim.steer(0,-1,8/44/1.18);near(captain.z,0);
 sim.steer(1,0,20);near(captain.x,509);
 sim.roomPace=null;sim.steer(-1,0,.5);near(captain.x,487);
});

test('holding a direction samples the fitted deck only up to its doorway, including on the way back',()=>{
 const sim=aboard(),c=sim.addCaptain();
 sim.roomPace=pace((deck,x)=>deck===0&&x>=219&&x<382?1.3:1);
 Object.assign(c,{x:343,z:0});
 const time=(39/1.3+19)/44;
 sim.steer(1,0,time);near(c.x,401);
 sim.steer(-1,0,time);near(c.x,343);
});

test('the helm fitting also affects the mate moving aside for the captain',()=>{
 const sim=aboard(),helm=Helm.create(sim),{state}=Motion.create();
 const [captain,mate]=sim.crew.slice(6);
 sim.roomPace=pace(deck=>deck===-1?1.3:1);
 Object.assign(captain,{deck:-1,x:118,y:Routes.DECKS[-1].y,z:-22});
 helm.update(.1,0,state);near(mate.x,118-.1*49*1.3);
});
