const {test}=require('node:test');
const assert=require('node:assert/strict');
const Pets=require('../src/deck-pets.js');
const Routine=require('../src/deck-routine.js');
const Life=require('../src/deck-life.js');
const Routes=require('../src/deck-routes.js');
const Roster=require('../src/deck-roster.js');
const Rescue=require('../src/deck-rescue.js');
const Systems=require('../src/deck-systems.js');

function watch(){
 const sim=Routes.create(Roster.fresh().crew,null,{capstan:true});
 sim.addCaptain();sim.addHelmsman();sim.enlist(Roster.reserve());
 const {crew}=sim,life=Life.create(),orders={state:{}},motion={state:{speed:5}};
 const rescue=Rescue.create(sim,Systems.create(false,()=>{})),{tasks}=rescue.state;
 const flood={water:[],sinking:false},damage={state:{firePoints:[]}};
 const pets=Pets.create(),[peanut,peel]=pets.cats;
 const lines=[];
 life.state.scale=0;life.state.seconds=12*3600;
 const r=Routine.create({life,sim,tasks,motion,flood,orders,duel:{all:[]},
  random:()=>1,socialSay:(id,text)=>lines.push([id,text])});
 r.state.needs.forEach(n=>{n.hunger=n.fatigue=0});
 r.social.state.enabled=false;
 const context={crew,tasks,interact:r.requestPet};
 function tick(dt=.05){
  sim.update(dt);rescue.update(dt,[],flood,damage,null);r.update(dt);
  pets.update(dt,{...context,danger:orders.state.battle||flood.sinking});
 }
 function until(f,time){
  for(let i=0;i<time*20;i++){tick();if(f())return true}
  return false;
 }
 return {sim,crew,life,orders,motion,rescue,tasks,r,pets,peanut,peel,
  sixin:crew[14],juzi:crew[12],lines,tick,until};
}

test('Sixin goes to the cat on another deck and only strokes once both have arrived',()=>{
 const {sixin,r,peanut,tasks,tick,until,lines}=watch();
 assert.equal(sixin.name,'四心');
 assert.ok(until(()=>peanut.partner===14,6));
 assert.equal(tasks[14].action,'去找花生');
 assert.equal(r.jobs.get(14).deck,peanut.deck);
 assert.notEqual(sixin.deck,peanut.deck);
 assert.ok(sixin.path.some(p=>p.deck===peanut.deck));
 let climbed=false;
 for(let n=0;n<400&&!r.jobs.get(14)?.started;n++){
  assert.equal(r.jobs.get(14).elapsed,0);
  assert.equal(tasks[14].working,false);
  if(sixin.climbing)climbed=true;
  tick();
 }
 assert.ok(climbed);
 assert.equal(peanut.state,'蹭手');assert.equal(tasks[14].action,'陪花生玩耍');
 assert.equal(sixin.deck,peanut.deck);
 assert.ok(Math.abs(Math.hypot(sixin.x-peanut.x,sixin.z-peanut.z)-11)<.01);
 assert.ok(lines.some(([id,line])=>id===14&&line.includes(peanut.name)));
 assert.ok(until(()=>r.state.events.some(e=>e.includes('四心陪花生')),8));
 assert.ok(!sixin.petInteraction);
});

test('A sleeping Huasheng is left in peace. Sixin can seek Chenpi when Juzi is away',()=>{
 const {peanut,peel,juzi,pets,sixin,tasks,until}=watch();
 juzi.ashore=true;
 Object.assign(peanut,{x:459,z:14,wait:0,nextNap:0});
 pets.update(.05);
 assert.ok(peanut.nap);
 assert.ok(until(()=>peel.partner===14,6));
 assert.equal(tasks[14].action,'去找陈皮');
 assert.ok(peanut.nap&&!peanut.nap.rising);
 assert.ok(until(()=>peel.state==='蹭手',20));
 assert.equal(peel.partner,sixin.id);
});

test('Chenpi crosses decks to Juzi, lingers during work and honours a real order',()=>{
 const pets=Pets.create(),c=pets.cats[1],tasks=[];
 const p={id:12,deck:2,x:398,y:278,z:6,path:[],ordered:true,autonomousOrder:true};
 const near={id:0,deck:0,x:372,y:198,z:-18,path:[]};
 tasks[0]={kind:'patrol'};tasks[12]={kind:'inventory',working:true};
 const offers=[],context={crew:[near,p],tasks,interact(id,cat){
  if(c!==cat)return false;
  offers.push(id);tasks[id]={kind:'pet'};return true;
 }};
 let stair=false,beside=0;
 for(let i=0;i<360;i++){
  const {x,y,z}=c;
  pets.update(.05,context);
  if(c.state==='上下梯')stair=true;
  if(c.state==='陪着橘子')beside+=.05;
  assert.ok(Math.hypot(c.x-x,c.y-y,c.z-z)<=.801);
 }
 assert.ok(stair&&beside>2);
 assert.equal(c.deck,p.deck);assert.ok(Math.hypot(c.x-p.x,c.z-p.z)<=22);
 assert.deepEqual(offers,[]);assert.equal(tasks[12].kind,'inventory');
 tasks[12]={kind:'manual'};p.autonomousOrder=false;
 for(let i=0;i<20;i++)pets.update(.05,context);
 assert.deepEqual(offers,[]);
 p.ordered=false;tasks[12]={kind:'patrol'};
 pets.update(.05,context);
 assert.deepEqual(offers,[12]);assert.equal(c.partner,12);
});

test('Chenpi waits beside the spare flag, clear of the brush and the capstan',()=>{
 for(const x of [366,396]){
  const pets=Pets.create(),cat=pets.cats[1],tasks=[];
  const juzi={id:12,deck:0,x,y:198,z:-23,path:[],ordered:true,autonomousOrder:true};
  tasks[12]={kind:'flag',working:true};
  let watched=0;
  for(let i=0;i<300;i++){
   pets.update(.05,{crew:[juzi],tasks,interact(){assert.fail('reserved hands')}});
   if(cat.state==='陪着橘子'){
    assert.ok(Math.abs(cat.x-x)>=14);
    assert.ok(Math.abs(cat.x-Routes.anchorCenter.x)>13);
    assert.ok(Math.hypot(cat.x-x,cat.z-juzi.z)<22);
    watched++;
   }
  }
  assert.ok(watched>100);
 }
});

test('Chenpi chooses Juzi over a nearer idle sailor and never interrupts reserved hands',()=>{
 const p={id:12,deck:0,x:430,y:198,z:-18,ordered:false,path:[]};
 for(const flags of [{},{recital:'violin'},{captainOrder:true},{portAway:true},{ashore:true},
  {aerialReturn:true},{lookoutDuty:true},{shipReserve:true},{dead:true},{ordered:true,autonomousOrder:false}]){
  const pets=Pets.create(),c=pets.cats[1];
  Object.assign(c,{wait:0,cooldown:0,phase:8});
  const tasks=[];tasks[12]={kind:'patrol'};tasks[0]={kind:'patrol'};
  const called=[],crew=[{...p,...flags},{...p,id:0,x:375}];
  const context={tasks,crew,interact(id,cat){
   if(cat!==c)return false;
   called.push(id);tasks[id]={kind:'pet'};return true;
  }};
  for(let n=0;n<100&&!called.length;n++)pets.update(.05,context);
  if(!Object.keys(flags).length)assert.deepEqual(called,[12]);
  else assert.ok(!called.includes(12),JSON.stringify(flags));
 }
});

test('Orders, injuries and alerts end the approach or the stroke without a false completion',()=>{
 for(const kind of ['manual','wound','battle']){
  const {peanut,sixin,sim,r,orders,rescue,tick,until}=watch();
  assert.ok(until(()=>peanut.partner===14,6));
  if(kind!=='manual')assert.ok(until(()=>r.jobs.get(14)?.started,22));
  if(kind==='manual')sim.order(14,1,335,-9);
  if(kind==='wound')rescue.wound(14);
  if(kind==='battle')orders.state.battle=true;
  tick();
  assert.ok(!sixin.petInteraction&&!r.jobs.has(14),kind);
  assert.ok(peanut.partner!==14&&!(peanut.playUntil>peanut.phase),kind);
  assert.ok(!r.state.events.some(e=>e.includes('四心陪花生')));
  if(kind==='manual')assert.equal(sixin.autonomousOrder,false);
  if(kind==='battle')assert.ok(peanut.fleeing);
 }
});

test('An inherited harbour hold is free, but a real player order, fatigue or meal is not',()=>{
 const {sim,sixin,life,peanut,r,tasks}=watch();
 Object.assign(sixin,{ordered:true,moving:false,path:[]});
 tasks[14].kind='manual';
 sim.order(14,sixin.deck,sixin.x,sixin.z);
 assert.equal(sixin.autonomousOrder,false);
 assert.equal(r.requestPet(14,peanut),false);
 delete sixin.autonomousOrder;
 r.state.needs[14].fatigue=85;
 assert.equal(r.requestPet(14,peanut),false);
 r.state.needs[14].fatigue=0;
 life.state.seconds=13*3600;
 assert.equal(r.requestPet(14,peanut),false);
 life.state.seconds=12*3600;
 assert.ok(r.requestPet(14,peanut));
});

test('The daily dispatcher books a tired watchkeeper for rest before a cat can approach',()=>{
 const {r,sixin,peanut,peel,tick}=watch();
 r.state.needs[sixin.id].fatigue=56;
 for(let i=0;i<60;i++)tick();
 assert.equal(r.jobs.get(sixin.id).kind,'rest');
 assert.ok(!sixin.petInteraction&&peanut.partner!==sixin.id&&peel.partner!==sixin.id);
});

test('Pausing does not age a visit. Cancelling it frees both sides before the next pet tick',()=>{
 const {r,pets,peel,until,tasks,crew}=watch();
 assert.ok(until(()=>peel.partner===12&&r.jobs.get(12)?.started,35));
 const job=r.jobs.get(12),snapshot=structuredClone([job,peel]);
 pets.update(0,{crew,tasks,interact:r.requestPet});r.update(0);
 assert.deepEqual([job,peel],snapshot);
 r.cancel(12);
 assert.ok(!crew[12].petInteraction);
 assert.equal(peel.partner,null);assert.ok(!peel.playUntil);
 assert.ok(!r.state.events.some(e=>e.includes('橘子陪陈皮')));
});

test('A blocked rendezvous has a deadline even if the sailor never reaches the destination',()=>{
 const {r,sixin,peanut,until}=watch();
 assert.ok(until(()=>peanut.partner===14,6));
 assert.ok(sixin.moving);
 for(let i=0;i<250;i++)r.update(.1);
 assert.notEqual(r.jobs.get(14)?.kind,'pet');
 assert.equal(peanut.partner,null);assert.ok(!sixin.petInteraction);
 assert.ok(!r.state.events.some(e=>e.includes('四心陪花生')));
});

test('On a quiet watch Sixin finds both cats and Chenpi spends the most time near Juzi',()=>{
 const {tick,crew,peel,pets,r}=watch();
 const seconds=crew.map(()=>0),plays={},naps=[0,0];
 for(let i=0;i<7200;i++){
  tick();
  for(const p of crew)if(Math.abs(p.y-peel.y)<.5&&Math.hypot(p.x-peel.x,p.z-peel.z)<=32)seconds[p.id]+=.05;
  for(const [j,c] of pets.cats.entries())if(c.nap)naps[j]+=.05;
  for(const [id,j] of r.jobs)if(j.kind==='pet'&&j.started){
   const c=j.companion,p=crew[id];
   assert.equal(c.partner,id);assert.equal(p.deck,c.deck);
   assert.ok(!p.moving&&!c.moving&&Math.hypot(c.x-p.x,c.z-p.z)<=12);
   if(j.elapsed===.05){const key=id+'-'+c.name;plays[key]=(plays[key]||0)+1}
  }
 }
 assert.ok(plays['14-花生']&&plays['14-陈皮'],JSON.stringify(plays));
 assert.ok(plays['12-陈皮']>=2,JSON.stringify(plays));
 assert.ok(seconds[12]>=90&&seconds[12]===Math.max(...seconds),JSON.stringify(seconds));
 assert.ok(naps.every(t=>t>10));
});
