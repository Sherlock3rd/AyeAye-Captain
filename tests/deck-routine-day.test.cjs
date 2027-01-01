const {test}=require('node:test'),assert=require('node:assert/strict');
const Routine=require('../src/deck-routine.js'),Life=require('../src/deck-life.js');
const Routes=require('../src/deck-routes.js'),Roster=require('../src/deck-roster.js');
const Rescue=require('../src/deck-rescue.js'),Hud=require('../src/deck-hud-data.js');
globalThis.DeckRoster=Roster;

const brig=[6,7,13,0,1,3,8,9];
function voyage({ids,hour=0,speed=16}={}){
 const sim=Routes.create(Roster.fresh().crew,undefined,{capstan:true});
 sim.addCaptain();sim.addHelmsman();sim.enlist(Roster.reserve());
 if(ids)for(const c of sim.crew)c.ashore=!ids.includes(c.id);
 const life=Life.create();life.state.seconds=hour*3600;
 assert.ok(life.cargo.transfer('pantry:1',12,'galley'));
 const rescue=Rescue.create(sim,null,life.change),tasks=rescue.state.tasks;
 const motion={state:{speed,compactRig:ids?.length===2,gear:{main:{hp:100},aft:{hp:100},fore:{hp:100}}}};
 const flood={water:[0,0,0,0,0]},orders={state:{battle:false}};
 const r=Routine.create({life,sim,tasks,motion,flood,orders,duel:{all:[]},random:()=>.9,wound:rescue.wound});
 r.state.fallChance=r.state.illnessChance=0;
 function run(seconds,check=()=>{}){
  for(let t=0;t<seconds;t+=.125){
   sim.update(.125);rescue.update(.125,[],flood,{state:{firePoints:[]}});
   life.update(.125);r.update(.125);check();
  }
 }
 return {sim,life,rescue,tasks,motion,flood,orders,r,run};
}
test('Meals and separate idle drinks stay on the current deck, with synchronized nearby toasts',()=>{
 const {life,run,r,tasks,sim}=voyage({hour:13});
 r.social.state.enabled=false;life.state.scale=0;
 const rum=life.state.stock.rum,eat=new Set(),drink=new Set();
 let contact=false,solo=false;
 run(150,()=>{
  for(const [id,j] of r.jobs){
   if(!['eat','drink'].includes(j.kind))continue;
   const c=sim.crew[id];
   assert.deepEqual([j.deck,j.x,j.z],[c.deck,c.x,c.z]);
   if(j.kind==='eat'){eat.add(c.deck);assert.equal(j.clink,undefined);continue}
   drink.add(c.deck);assert.equal(j.meal,undefined);
   if(j.clink==null){solo=true;continue}
   const k=r.jobs.get(j.clink);
   assert.equal(k.clink,id);assert.equal(k.side,-j.side);
   assert.equal(k.deck,j.deck);assert.equal(k.elapsed,j.elapsed);
   if(tasks[id].action==='干杯')contact=true;
  }
 });
 assert.equal(eat.size,3);assert.equal(drink.size,3);
 assert.ok(contact&&solo);assert.equal(life.state.stock.rum,rum);
});
test('No rum prevents recreational drinks, and an alarm interrupts them',()=>{
 const {life,run,r,orders}=voyage({hour:13});
 life.state.scale=0;r.social.state.enabled=false;
 const before=life.state.stock.rum,drinking=()=>[...r.jobs.values()].some(j=>j.kind==='drink');
 life.state.stock.rum=0;run(35,()=>assert.ok(!drinking()));
 life.state.stock.rum=before;run(1);assert.ok(drinking());
 orders.state.battle=true;run(.5);assert.ok(!drinking());
 assert.equal(life.state.stock.rum,before);
});
for(const ids of [undefined,brig])test('two complete days at sea, '+(ids?'brig with shore reserves':'full flagship'),()=>{
 const {sim,r,tasks,life,run}=voyage({ids}),crew=sim.crew.filter(c=>!c.ashore&&c.id!==6&&c.id!==7).map(c=>c.id);
 // Avoid random fights. Real movement, emergency dispatch, food and water
 // charges, the morning assembly and the time of day all keep running.
 r.social.state.enabled=false;
 for(const day of [1,2]){
  const start={...life.state.stock},seen=new Set(),observed=new Set();
  run(day===1?719:720,()=>{
   if(life.state.day!==day)return;
   const watch=sim.crew.filter(c=>c.lookoutDuty);
   assert.equal(watch.length,1,'no gaps or double watches');
   for(const [id,j] of r.jobs){
    assert.ok(!sim.crew[id].ashore);
    if(!j.started)continue;
    if(j.slot){
     observed.add(j.slot);
     assert.equal(j.deck,['inventory','cook'].includes(j.kind)?2:0);
     assert.ok(!sim.crew[id].moving&&tasks[id].working);
     assert.ok(Math.hypot(sim.crew[id].x-j.x,sim.crew[id].z-j.z)<3);
    }
    if(j.kind==='rest'&&id!==6)seen.add(j.pose==='sleep'?'sleep':'short rest');
   }
   if(tasks.some(t=>t.kind==='patrol'))seen.add('patrol');
  });
  const d=r.state.daily;
  assert.equal(d.day,day);
  assert.deepEqual(d.shifts.map(v=>v.shift),['早班','晚班']);
  assert.ok(d.shifts.every(v=>v.from!==v.to));
  assert.ok(d.shifts[0].hour>=6&&d.shifts[0].hour<7&&d.shifts[1].hour>=18&&d.shifts[1].hour<19);
  const hasChef=crew.includes(2);
  const expected=['deckAM','clothes','inventory','deckPM'];
  if(hasChef)expected.push('lunch','dinner');
  assert.deepEqual(observed,new Set(expected));
  if(hasChef)assert.deepEqual([d.work.lunch.id,d.work.dinner.id],[2,2]);
  assert.deepEqual(new Set(Object.keys(d.work)),observed);
  assert.ok(d.work.deckAM.hour<12&&d.work.deckPM.hour>=12);
  assert.equal(d.stock.raw,start.raw-(hasChef?2:0));
  assert.deepEqual(seen,new Set(['patrol','sleep','short rest']));
  for(const ids of Object.values(d.meals))assert.deepEqual([...ids].sort((a,b)=>a-b),crew);
  assert.equal(start.raw-life.state.stock.raw,hasChef?4:0);
  assert.equal(start.food-life.state.stock.food,2*Math.ceil(crew.length/2)-(hasChef?4:0));
  assert.equal(start.water-life.state.stock.water,2*Math.ceil(crew.length/2)+(hasChef?2:0));
 }
});

test('interrupted tasks retry in their window and a pause or rewound clock cannot pay twice',()=>{
 const {life,r,run,orders}=voyage({hour:11});life.state.scale=0;r.social.state.enabled=false;
 r.state.needs.forEach(n=>n.fatigue=n.hunger=0);
 run(8);
 const cook=[...r.jobs.values()].find(j=>j.kind==='cook');
 assert.ok(cook&&cook.elapsed>0&&cook.elapsed<10);
 const before=JSON.stringify(r.state);r.update(0);assert.equal(JSON.stringify(r.state),before);
 orders.state.battle=true;run(30);
 assert.ok([...r.jobs.values()].every(j=>j.kind==='lookout'));
 assert.deepEqual(r.state.daily.work,{});assert.equal(life.state.stock.raw,12);
 orders.state.battle=false;run(60);
 const completed=structuredClone(r.state.daily.work);
 assert.ok(completed.lunch&&completed.clothes&&completed.deckAM);
 assert.equal(life.state.stock.raw,10);
 life.state.seconds=12.8*3600;run(45);
 assert.equal(r.state.daily.meals.lunch.length,14);
 life.state.seconds=11*3600;run(45);
 assert.deepEqual(r.state.daily.work,completed);assert.equal(life.state.stock.raw,10);
 life.state.seconds=12.8*3600;run(45);
 assert.equal(life.state.stock.food,27);
});

test('mooring interrupts preparation, covers lunch and allows normal dinner service after departure',()=>{
 const {life,r,run}=voyage({hour:11});
 life.state.scale=0;r.social.state.enabled=false;
 r.state.needs.forEach(n=>n.fatigue=n.hunger=0);
 let staying=false;
 life.provisions.setIslandStay(()=>staying);
 const stores=()=>['raw','food','water'].map(k=>life.state.stock[k]);
 run(8);assert.ok([...r.jobs.values()].some(j=>j.kind==='cook'&&j.elapsed>0));
 staying=true;run(30);
 assert.ok(![...r.jobs.values()].some(j=>j.kind==='cook'));
 life.state.seconds=12.8*3600;run(60);
 assert.equal(r.state.daily.meals.lunch.length,14);
 assert.ok(!r.state.daily.work.lunch);assert.deepEqual(stores(),[12,32,40]);
 staying=false;life.state.seconds=18.8*3600;run(75);
 assert.ok(r.state.daily.work.dinner);assert.equal(r.state.daily.meals.dinner.length,14);
 assert.deepEqual(stores(),[10,27,32]);
});

test('empty stores do not complete meals or cooking and replenishing stores permits a retry',()=>{
 const {life,r,run}=voyage({hour:12.75});life.state.scale=0;r.social.state.enabled=false;
 life.state.stock.water=0;run(40);
 assert.equal(life.state.stock.raw,12);assert.ok(!r.state.daily.work.lunch);
 assert.equal(r.state.daily.meals.lunch.length,0);assert.equal(life.state.stock.food,32);
 life.state.stock.water=8;run(70);
 assert.ok(r.state.daily.work.lunch);assert.equal(r.state.daily.meals.lunch.length,14);
 assert.equal(life.state.stock.water,0);assert.equal(life.state.stock.food,27);
});

test('two-person cutter keeps both officers on deck and leaves reserves and stores alone',()=>{
 const {life,r,run,sim}=voyage({ids:[6,7]});
 const stock={...life.state.stock},need={...r.state.needs[2]};
 run(720,()=>assert.equal(r.jobs.size,0));
 assert.deepEqual(life.state.stock,stock);assert.deepEqual(r.state.needs[2],need);
 assert.equal(sim.crew[6].deck,0);assert.equal(sim.crew[7].deck,-1);
});

test('older departures without a schedule resume and leave the bridge in its own controller',()=>{
 const {r,run}=voyage({hour:10});
 delete r.state.daily;
 r.state.needs[6].hunger=r.state.needs[7].hunger=r.state.needs[7].fatigue=100;
 run(90);
 assert.ok(r.state.daily.work.deckAM);
 assert.equal(r.state.needs[6].hunger,0);
 assert.equal(r.state.needs[7].hunger,0);assert.equal(r.state.needs[7].fatigue,0);
});

test('urgent trim releases an autonomous destination but restores a manual one',()=>{
 for(const autonomous of [true,false]){
  const {sim,rescue,flood,tasks}=voyage({ids:[6,7,14]});
  const person=sim.crew[14],goal=sim.order(14,1,310,-9,{autonomous});
  const wind={jobs:[{id:'main',deck:0,x:286,z:2}],pull(){this.jobs=[];return 1}};
  let called=false;
  for(let t=0;t<25;t+=.125){
   sim.update(.125);rescue.update(.125,[],flood,{state:{firePoints:[]}},wind);
   if(tasks[14].kind==='trim')called=true;
  }
  assert.ok(called);assert.equal(person.ordered,!autonomous);
  if(!autonomous)assert.deepEqual([person.x,person.z],[goal.x,goal.z]);
 }
});

test('estimates charge water only for stocked galley batches, raw cargo has no automatic consumption',()=>{
 const stock={food:14,water:16,raw:4};
 for(const key of ['food','water']){
  assert.equal(Hud.supplies(key,stock,14,{ready:true,batches:4,water:30}).hours,24);
  assert.equal(Hud.supplies(key,stock,0).remaining,'无日常消耗');
 }
 assert.equal(Hud.supplies('raw',stock,14).hours,null);
 assert.ok(Hud.supplies('water',stock,14).hours>24);
 assert.ok(Hud.supplies('water',stock,14,{ready:true,batches:1,water:2}).hours>24);
 assert.equal(Hud.supplies('food',stock,6).hours,56);
});

test('the chef waits for permission, cancels when food is reclaimed, then uses the new selection exactly once',()=>{
 const {life,r,run,sim}=voyage({hour:11});const c=life.cargo;
 life.state.scale=0;r.social.state.enabled=false;
 r.state.needs.forEach(n=>n.fatigue=n.hunger=0);
 for(const [i,a] of c.bin('galley').entries())if(a&&a.id!=='raw')assert.ok(c.discard('galley:'+i));
 assert.ok(c.transfer('galley:0',12,'pantry'));
 run(30);
 assert.equal(c.reserved('raw'),0);assert.ok(!r.state.daily.work.lunch);
 assert.equal(life.state.stock.food,32);assert.equal(life.state.stock.raw,12);
 assert.ok(c.transfer('pantry:1',12,'galley'));
 for(let i=0;i<80&&!(r.jobs.get(2)?.kind==='cook'&&r.jobs.get(2).elapsed>0);i++)run(.25);
 assert.equal(r.jobs.get(2)?.kind,'cook');assert.ok(r.jobs.get(2).started);
 assert.ok(c.transfer('galley:0',12,'pantry'));
 run(30);
 assert.ok(!r.state.daily.work.lunch);
 assert.equal(life.state.stock.raw,12);assert.equal(life.state.stock.water,40);
 assert.ok(c.exchange({tomato:3},'菜圃收货'));
 const bin=['pantry','main'].find(k=>c.bin(k).some(a=>a?.id==='tomato'));
 const at=c.bin(bin).findIndex(a=>a?.id==='tomato');
 assert.ok(c.transfer(bin+':'+at,1,'galley'));
 run(60);
 assert.equal(r.state.daily.work.lunch.id,sim.crew.find(life.isChef).id);
 assert.equal(life.state.stock.food,34);assert.equal(life.state.stock.water,39);
 assert.equal(life.state.stock.raw,12);assert.equal(c.count('tomato'),2);
 assert.equal(c.reserved('tomato'),0);
 assert.deepEqual(life.state.ledger.filter(e=>e.why==='厨师长备餐').map(e=>[e.key,e.n]),[['food',2],['water',-1],['tomato',-1]]);
});
test('nobody replaces a chef who is ashore or has changed jobs',()=>{
 for(const change of [{ashore:true},{profession:'sailor'},{portAway:true}]){
  const {life,r,run,sim}=voyage({hour:11});life.state.scale=0;r.social.state.enabled=false;
  Object.assign(sim.crew[2],change);run(50);
  assert.equal(r.state.daily.work.lunch,undefined);
  assert.equal(life.cargo.reserved('raw'),12);
  assert.equal(life.state.stock.water,40);assert.equal(life.state.stock.food,32);
 }
});

test('restoring a later sailing day neither replays missed watches nor activates the old six-hour food drain',()=>{
 const {life,r,orders}=voyage({hour:8});
 const s=life.state,n=r.state.needs[0];
 orders.state.battle=true; // Hold tasks still while crossing the hour.
 Object.assign(s,{day:4,seconds:15*3600+3599,consumed:21599});
 delete s.managedNeeds;
 Object.assign(n,{hunger:25,fatigue:18,immune:5});
 const stock={...s.stock};
 r.restoreClock();r.update(.1);
 assert.deepEqual([n.hunger,n.fatigue,n.immune],[25,18,5]);
 life.update(.1);r.update(.1);
 assert.deepEqual([n.hunger,n.fatigue,n.immune],[30,24,4]);
 assert.deepEqual({...s.stock},stock);
 r.update(.1);assert.deepEqual([n.hunger,n.fatigue,n.immune],[30,24,4]);
});
