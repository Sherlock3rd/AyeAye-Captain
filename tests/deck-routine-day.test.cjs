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
  assert.deepEqual(observed,new Set(['deckAM','clothes','lunch','inventory','deckPM','dinner']));
  assert.deepEqual(new Set(Object.keys(d.work)),observed);
  assert.ok(d.work.deckAM.hour<12&&d.work.deckPM.hour>=12);
  assert.equal(d.stock.raw,start.raw-2);
  assert.deepEqual(seen,new Set(['patrol','sleep','short rest']));
  for(const ids of Object.values(d.meals))assert.deepEqual([...ids].sort((a,b)=>a-b),crew);
  assert.equal(start.raw-life.state.stock.raw,4);
  assert.equal(start.food-life.state.stock.food,crew.length*2-4);
  assert.equal(start.water-life.state.stock.water,crew.length*2+2);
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
 assert.equal(life.state.stock.food,52);
});

test('empty stores do not complete meals or cooking and replenishing stores permits a retry',()=>{
 const {life,r,run}=voyage({hour:12.75});life.state.scale=0;r.social.state.enabled=false;
 life.state.stock.water=0;run(40);
 assert.equal(life.state.stock.raw,12);assert.ok(!r.state.daily.work.lunch);
 assert.equal(r.state.daily.meals.lunch.length,0);assert.equal(life.state.stock.food,64);
 life.state.stock.water=15;run(70);
 assert.ok(r.state.daily.work.lunch);assert.equal(r.state.daily.meals.lunch.length,14);
 assert.equal(life.state.stock.water,0);assert.equal(life.state.stock.food,52);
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

test('stock estimates use two meals per working sailor and two pots per ship',()=>{
 const stock={food:28,water:30,raw:4};
 for(const key of ['food','water','raw']){
  assert.equal(Hud.supplies(key,stock,14).hours,24);
  assert.equal(Hud.supplies(key,stock,0).remaining,'无日常消耗');
 }
 assert.equal(Hud.supplies('food',stock,6).hours,56);
});
