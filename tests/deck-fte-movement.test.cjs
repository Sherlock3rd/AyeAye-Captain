const test=require('node:test'),assert=require('node:assert/strict');
const Routes=require('../src/deck-routes'),Helm=require('../src/deck-helm'),Roster=require('../src/deck-roster');
const S=require('../src/deck-shore'),G=require('../src/deck-harbor-geometry');

test('cutter handover clears the wheel before Gibbs moves and never uses the Nemesis stairs',()=>{
 for(const dt of [1/60,.05,.1]){
  const sim=Routes.create(Roster.fresh().crew,undefined,{capstan:true}),helm=Helm.create(sim);
  const sea={fteOcean:true,fteStage:'rail',heading:0,speed:3,sail:.5},[c,m]=sim.crew.slice(6,8);
  Object.assign(c,{deck:-1,x:118,y:159.25,z:-22,ordered:true});
  Object.assign(m,{deck:-1,x:96,y:159.25,z:-22,ordered:true});
  Object.assign(helm.state,{engaged:true,owner:6});
  helm.release(false);
  sim.order(6,0,210,27,{cutterRail:true});
  assert.ok(c.moving&&!c.climbing);assert.equal(helm.state.owner,null);
  let start=null,takeover=null;
  for(let t=0;t<3;t+=dt){
   const old=c.x;sim.update(dt);helm.update(dt,0,sea);
   assert.equal(c.deck,0);assert.ok(!c.climbing&&c.x>=old);
   if(c.x<154)assert.equal(m.x,96);
   if(m.x>96&&start===null)start=t+dt;
   if(helm.state.owner===7&&takeover===null)takeover=t+dt;
   if(c.moving)assert.ok(c.x>old);
   if(t===0)assert.ok(c.x>118);
  }
  assert.ok(start>.85&&takeover>start&&takeover<1.65,JSON.stringify({dt,start,takeover}));
  assert.deepEqual([c.moving,c.x,c.z,m.x,helm.state.owner],[false,210,27,118,7]);
 }
});

test('Morningtide keeps the pair apart in both directions, including the gangway and tavern threshold',t=>{
 const saved=global.DeckDemo;
 global.DeckDemo={fte:{state:{stage:'landing'},active:()=>true}};
 t.after(()=>{if(saved)global.DeckDemo=saved;else delete global.DeckDemo});
 for(const dt of [1/60,.05,.1]){
  global.DeckDemo.fte.state.stage='landing';
  const sim={crew:Array.from({length:16},(_,id)=>({id,ashore:![6,7].includes(id)})),order(){}};
  const rescue={state:{tasks:sim.crew.map(()=>({}))}},ports={state:{docked:'a'},safe:()=>true};
  const visits=[],shore=S.create({sim,rescue,ports,onArrive:key=>visits.push(key)});
  shore.update(0);
  const [captain,gibbs]=shore.state.actors.slice(6,8),eve=shore.state.residents.find(a=>a.home==='crew');
  const check=()=>{
   const gap=Math.hypot(captain.x-gibbs.x,captain.z-gibbs.z);
   assert.ok(gap>=24&&gap<=38,[dt,captain.node,gibbs.node,gap].join(' '));
   for(const a of [captain,gibbs]){
    assert.ok(G.walkable('a',a),[a.id,a.x,a.z].join(' '));
    assert.ok(Math.hypot(a.x-eve.x,a.z-eve.z)>20,'leave space for Eve');
   }
  };
  check();
  for(const stop of ['dock','crew','dock']){
   if(captain.node!=='ship')assert.ok(shore.go(stop));
   for(let seconds=0;seconds<16&&!shore.canUse(stop);seconds+=dt){
    shore.update(dt);check();
    assert.equal(captain.node,gibbs.node);
   }
   assert.ok(shore.canUse(stop),'arrive at '+stop);
   assert.equal(captain.node,stop==='crew'?'crewInside':'dock');
   assert.ok(!captain.moving&&!gibbs.moving);check();
   if(stop==='crew')assert.ok(captain.z<-30&&gibbs.z<-30);
  }
  assert.deepEqual(visits,['crew']);
  // The captain can head to the first contract immediately or after a pause.
  ports.state.fleetOffset=-520;shore.transferBerth();shore.welcome();
  for(let time=0;time<5.5;time+=dt)shore.update(dt);
  assert.ok(shore.welcomeReady());sim.crew.forEach(c=>c.ashore=false);shore.finishWelcome();
  global.DeckDemo.fte.state.stage='world';
  assert.ok(shore.go('board'));
  for(let time=0;time<18;time+=dt){
   shore.update(dt);
   if(sim.crew[7].portAway)assert.ok(Math.hypot(captain.x-gibbs.x,captain.z-gibbs.z)>=24);
  }
  assert.ok(shore.canUse('board'));assert.deepEqual(visits,['crew','board']);
 }
});
