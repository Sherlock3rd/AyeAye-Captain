const test=require('node:test'),assert=require('node:assert/strict');
const Shore=require('../src/deck-shore'),G=require('../src/deck-harbor-geometry');

function visit(t,{port='a',stage='landing',saved=false}={}){
 const original=global.DeckDemo;
 const fte={state:{stage},active:()=>!['off','done'].includes(fte.state.stage)};
 global.DeckDemo={fte};
 t.after(()=>{if(original)global.DeckDemo=original;else delete global.DeckDemo});
 const sim={crew:Array.from({length:16},(_,id)=>({id,ashore:stage==='landing'&&![6,7].includes(id)})),order(){}};
 const rescue={state:{tasks:sim.crew.map(()=>({}))}};
 const visits=[],ports={state:{docked:port},safe:()=>true,leave(){visits.push('ship');this.state.docked=null;}};
 const shore=Shore.create({sim,rescue,ports,onArrive:k=>visits.push(k)});shore.update(0,saved);
 const [captain,mate]=shore.state.actors.slice(6,8);
 return {shore,sim,ports,fte,visits,captain,mate};
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
for(const dt of [1/60,1/30,.05,.1,.13]){
 test('first shore trips keep the landing, skip only offscreen roads and board within five seconds at dt '+dt,t=>{
  const {shore,sim,ports,fte,visits,captain,mate}=visit(t),s=shore.state;
  function leg(stage,start,end){
   fte.state.stage=stage;start();
   const first=stage==='landing',pair=s.escort;
   let elapsed=0,jumps=0;
   const actors=pair?[captain,mate]:[captain];
   assert.equal(!!s.walkIn,!first);
   while(!end()&&elapsed<6){
    const seconds=first?dt/2:dt,prev=actors.map(a=>({x:a.x,z:a.z}));
    const before=s.walkIn&&{...s.walkIn};
    shore.update(0);
    assert.deepEqual(s.walkIn,before,'pausing must not consume a cut');
    shore.update(seconds);elapsed+=dt;
    if(s.walkIn&&!s.walkIn.cut){
     assert.ok(actors.every((a,i)=>!a.moving&&distance(a,prev[i])===0),'stay still until the destination is clear');
     if(stage!=='world')assert.ok(s.walkIn.pan>=1.5);
     assert.ok(s.walkIn.lead-s.walkIn.pan>=.25);
    }
    const jumped=actors.map((a,i)=>distance(a,prev[i])>190*seconds+.001);
    if(jumped.some(Boolean)){
     jumps++;assert.ok(jumped.every(Boolean));
     assert.ok(!first&&!before.cut&&s.walkIn.cut&&s.walkIn.elapsed>=s.walkIn.lead);
     assert.ok(actors.every(a=>a.path.length&&a.moving));
    }
    if(first)assert.equal(s.walkIn,null);
    if(pair){
     assert.equal(captain.node,mate.node);
     assert.ok(distance(captain,mate)>=24&&distance(captain,mate)<38);
    }
    for(const a of actors)assert.ok(G.walkable('a',a));
    if(s.walkIn)assert.equal(shore.go('dock'),false,'repeated taps cannot restart the lead');
   }
   assert.equal(s.walkIn,null);assert.equal(jumps,first?0:1);
   assert.ok(end()&&elapsed<=5,stage+' took '+elapsed);
   if(first)assert.ok(elapsed>=2.3&&elapsed<2.6);
  }
  leg('landing',()=>{},()=>shore.canUse('dock'));
  leg('tavern',()=>shore.go('crew'),()=>shore.canUse('crew'));
  assert.equal(mate.node,'crewInside');
  leg('returnDock',()=>shore.go('dock'),()=>shore.canUse('dock'));
  ports.state.fleetOffset=-520;shore.transferBerth();shore.welcome(4.3);
  let time=0;while(time<5&&!shore.welcomeReady()){shore.update(dt);time+=dt}
  assert.ok(shore.welcomeReady()&&time<=5);
  sim.crew.forEach(c=>c.ashore=false);shore.finishWelcome(true);
  leg('world',()=>shore.go('board'),()=>shore.canUse('board'));
  assert.equal(captain.node,'boardInside');
  leg('depart',()=>shore.recall(),()=>!s.recalling);
  assert.deepEqual(visits,['crew','board','ship']);
  assert.ok(sim.crew.every(c=>!c.portAway));
 });
}

test('the first crew boards in a single file, and does not disperse while the player reads',t=>{
 const {shore,ports,sim,fte,visits}=visit(t);
 ports.state.fleetOffset=-520;shore.transferBerth();shore.welcome(4.3);
 for(let i=0;i<90;i++)shore.update(.05);
 sim.crew.forEach(c=>c.ashore=false);shore.finishWelcome(true);fte.state.stage='world';
 const order=[];
 for(let i=0;i<700;i++){
  shore.update(.1);
  const line=shore.state.actors.filter(a=>a.id!==6&&sim.crew[a.id].portAway);
  for(const a of line)for(const b of line)if(a.id<b.id)assert.ok(distance(a,b)>=12);
  for(const c of sim.crew)if(!c.portAway&&!order.includes(c.id))order.push(c.id);
 }
 assert.deepEqual(order,[7,0,1,2,3,4,5,8,9,10,11,12,13,14,15]);
 assert.deepEqual(sim.crew.filter(c=>c.portAway).map(c=>c.id),[6]);
 shore.go('board');for(let i=0;i<50;i++)shore.update(.1);
 fte.state.stage='depart';shore.recall();shore.update(.1);const trip=shore.state.walkIn;
 assert.ok(shore.recall());assert.equal(shore.state.walkIn,trip);
 for(let i=0;i<50;i++)shore.update(.1);
 assert.deepEqual(visits,['board','ship']);
});

test('ordinary port walks and an already boarded departure save have no scripted shortcut',t=>{
 for(const port of ['a','b']){
  const {shore,captain}=visit(t,{port,stage:'done'});
  for(let i=0;i<100&&!shore.canUse('dock');i++)shore.update(.05);
  assert.ok(shore.canUse('dock')&&shore.go('crew'));
  for(let i=0;i<100;i++){
   const prev={x:captain.x,z:captain.z};shore.update(.05);
   assert.equal(shore.state.walkIn,null);assert.ok(distance(captain,prev)<=4.251);
  }
  assert.ok(captain.moving&&!shore.canUse('crew'));
 }
 const {shore,visits}=visit(t,{stage:'depart',saved:true});
 assert.ok(shore.recall());assert.equal(shore.state.walkIn,null);
 shore.update(.05);assert.deepEqual(visits,['ship']);
});
