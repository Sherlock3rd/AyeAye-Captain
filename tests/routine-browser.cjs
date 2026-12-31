const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:1440,height:900}}),report={checks:[],errors:[]};p.on('pageerror',e=>report.errors.push(e.message));
 fs.mkdirSync('artifacts',{recursive:true});
 const url=new URL(process.env.ROUTINE_URL||pathToFileURL(path.resolve('decks.html')));
 url.searchParams.set('sandbox','1');url.searchParams.set('scene','route');url.searchParams.set('seed','171');
 const tick=n=>p.evaluate(n=>DeckDemo.advance(n),n),click=q=>p.locator(q).click({timeout:15000});
 const shot=async n=>{await tick(0);await p.screenshot({path:'artifacts/routine-'+n+'.png'});console.log(n)};
 const wait=async(check,step=1)=>{
  for(let i=0;i<180;i++){if(await p.evaluate(check))return;await tick(step)}
  throw Error('Simulation did not reach '+check);
 };
 const command=async button=>{
  if(await p.locator('#debug').isHidden())await click('#debug-toggle');
  await click(button);if(await p.locator('#debug').isVisible())await click('#debug-close');
  await tick(0);
 };
 const locate=async id=>{
  await click('#routine-open');await click('#crew-card-'+id);await click('#crew-locate');
  assert.equal(await p.evaluate(()=>DeckDemo.selection),id);await p.keyboard.press('KeyF');
 };
 // Start on the ship. A fresh game opens in the tutorial, where no crew
 // meeting can occur. Keep the voyage still during each stock check.
 const boot=async()=>{
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
  await p.waitForFunction(()=>window.DeckDemo);await p.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
  await p.evaluate(()=>{
   const d=DeckDemo;if(!d.paused)document.querySelector('#pause').click();
   Object.assign(d.sailing,{anchored:true,sail:0,targetSail:0,speed:0});
   const leg=d.journal.passage.state.leg;leg.spawned=DeckPassage.link(leg.id).enemies;leg.kraken=false;
   d.life.scale=d.voyage.chance=d.routine.illnessChance=d.routine.fallChance=0;
   d.life.hold.autoFish=false;d.social.state.enabled=false;d.life.seconds=12*3600;
   d.routine.needs.forEach(n=>{n.hunger=0;n.fatigue=0});
   // Route practice starts with manual station orders. Release the crew
   // before requesting the morning gathering or any automatic duty.
   for(const c of d.sim.crew)if(c.id!==6&&c.id!==7)c.ordered=false;
   d.advance(0);
  });
  assert.ok(await p.evaluate(()=>DeckDemo.paused&&!DeckDemo.sailing.docked));
 };
 try{
  await boot();await command('#debug-meeting');await wait(()=>DeckDemo.routine.meeting.phase==='open');await shot('meeting');
  const card=p.locator('#morning-box [data-policy]:enabled').first(),chosen=await card.getAttribute('data-policy');await card.click();await tick(0);
  assert.equal(await p.evaluate(()=>DeckDemo.routine.policy),chosen);await click('#morning-box [data-event=no]');await tick(0);
  await click('#morning-finish');await tick(0);assert.equal(await p.evaluate(()=>DeckDemo.routine.meeting.phase),'done');report.checks.push('morning decision and event');
  const before=await p.evaluate(()=>{
   const d=DeckDemo;d.life.seconds=12*3600;d.routine.needs.forEach(n=>{n.hunger=0;n.fatigue=0});
   d.life.stock.raw=6;
   const at=d.cargo.bin('pantry').findIndex(c=>c?.id==='raw'&&c.value===6);
   if(at<0||!d.cargo.transfer('pantry:'+at,6,'galley'))throw Error(d.cargo.reason||'fresh fish missing');
   return [d.cargo.reserved('raw'),d.life.stock.food,d.life.stock.water];
  });
  assert.equal(before[0],6);
  await wait(()=>DeckDemo.routineJobs.some(([,j])=>j.kind==='cook'&&j.elapsed>2));
  await locate(await p.evaluate(()=>DeckDemo.routineJobs.find(([,j])=>j.kind==='cook')[0]));await shot('cooking');
  await wait(()=>DeckDemo.life.ledger.some(r=>r.why==='厨师长备餐'));
  assert.deepEqual(await p.evaluate(()=>[DeckDemo.cargo.reserved('raw'),DeckDemo.life.stock.food,DeckDemo.life.stock.water]),[4,before[1]+2,before[2]-1]);
  report.checks.push('whole fish reserved and cook spent exactly two fish and one water');
  await p.keyboard.press('KeyF');await p.evaluate(()=>DeckDemo.view('ship'));await command('#debug-hungry');
  await wait(()=>DeckDemo.routineJobs.some(([,j])=>j.kind==='eat'&&j.elapsed>1));
  await p.evaluate(()=>DeckDemo.view('cut'));await shot('eating');
  await wait(()=>DeckDemo.routine.daily.meals.lunch.length>0);report.checks.push('crew eat prepaid rations on arrival');
  await boot();await p.evaluate(()=>{DeckDemo.life.stock.rum=0;DeckDemo.life.stock.raw=0});
  await command('#debug-sickness');await wait(()=>DeckDemo.rescue.tasks.some(t=>t.reason==='治疗用酒不足'));
  assert.equal(await p.evaluate(()=>DeckDemo.routine.needs[1].sick),true);
  await p.evaluate(()=>DeckDemo.view('cut'));await shot('medical-shortage');await p.evaluate(()=>DeckDemo.life.stock.rum=2);
  await wait(()=>!DeckDemo.routine.needs[1].sick);assert.equal(await p.evaluate(()=>DeckDemo.life.stock.rum),1);
  report.checks.push('rum shortage blocks cure, one portion paid');
  await boot();await p.evaluate(()=>DeckDemo.life.stock.raw=0);
  // Let the hands finish hauling and trimming before the bunk count.
  await tick(40);await wait(()=>DeckDemo.rescue.tasks.every(t=>t.kind!=='trim'&&t.kind!=='sail'));
  await command('#debug-tired');
  // Exercise rest without the later staggered lunch queue. The debug
  // shortcut sets 14:00, which would also start meals in this fixture.
  await p.evaluate(()=>{
   const d=DeckDemo;d.life.seconds=12*3600;
   for(const c of d.sim.crew)if(c.id!==6&&c.id!==7)d.sim.release(c.id);
  });
  // One lookout must stay on duty. Both bridge officers are excluded.
  await wait(()=>DeckDemo.routineJobs.filter(([id,j])=>id!==6&&j.kind==='rest').length===13);
  const rest=await p.evaluate(()=>DeckDemo.routineJobs.filter(([id,j])=>id!==6&&j.kind==='rest').map(([id,j])=>({id,spot:j.spot,pose:j.pose})));
  assert.equal(new Set(rest.map(j=>j.spot)).size,13);
  assert.equal(await p.evaluate(()=>DeckDemo.sim.crew.filter(c=>c.lookoutDuty).length),1);
  await wait(()=>DeckDemo.routineJobs.filter(([,j])=>j.kind==='rest'&&j.elapsed>3).length>=10);await p.evaluate(()=>DeckDemo.view('cut'));await shot('rest');report.checks.push({rest});
  await boot();await p.evaluate(()=>DeckDemo.life.seconds=0);await wait(()=>DeckDemo.routine.lamps.every(l=>l.lit));await shot('night-lamps');
  const frozen=await p.evaluate(()=>JSON.stringify(DeckDemo.routine));await p.waitForTimeout(250);assert.equal(await p.evaluate(()=>JSON.stringify(DeckDemo.routine)),frozen);
  await boot();await wait(()=>DeckDemo.routineJobs.some(([id,j])=>DeckDemo.sim.crew[id].lookoutDuty&&j.kind==='lookout'&&j.elapsed>5));await shot('lookout');
  await locate(await p.evaluate(()=>DeckDemo.sim.crew.find(c=>c.lookoutDuty).id));await shot('lookout-follow');await command('#debug-mast');
  await wait(()=>DeckDemo.routineJobs.every(([,j])=>j.kind!=='lookout'||j.mast!=='main'));
  // The debug button creates a distant patrol. An anchored ship never
  // enters its route. Bring only that patrol within sight, then let
  // the normal encounter, crew and pet controllers handle the alert.
  const count=await p.evaluate(()=>DeckDemo.voyage.ships.length);
  await command('#spawn-enemy');
  report.alertRange=await p.evaluate(count=>{
   const {voyage,sailing}=DeckDemo;
   if(voyage.ships.length!==count+1)throw Error('expected a new patrol');
   const ship=voyage.ships.at(-1);
   const range=Math.hypot(ship.north-sailing.north,ship.east-sailing.east);
   Object.assign(ship,{north:sailing.north+300,east:sailing.east+260,heading:180});
   return range;
  },count);
  await wait(()=>DeckDemo.fleet.some(f=>f.active&&!f.result)&&
   DeckDemo.routineJobs.every(([,j])=>j.kind==='lookout')&&
   DeckDemo.pets.every(c=>c.fleeing&&c.partner==null));
  report.checks.push('lookout leaves a damaged mast, combat interrupts non-watch duties');
  await boot();await p.setViewportSize({width:390,height:844});await click('#routine-open');await shot('mobile-panel');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await click('#crew-positions');
  assert.equal(await p.locator('#crew-results [data-person]').count(),16);await click('#routine-panel .management-header button');
  assert.deepEqual(report.errors,[]);report.ok=true;
 }catch(e){report.failure=e.stack;report.state=await p.evaluate(()=>window.DeckDemo&&({routine:DeckDemo.routine,jobs:DeckDemo.routineJobs.map(([id,j])=>[id,j.kind,j.elapsed]),tasks:DeckDemo.rescue.tasks,crew:DeckDemo.sim.crew}));await shot('failure');throw e}
 finally{fs.writeFileSync('artifacts/routine-browser'+(process.env.ROUTINE_URL?'-online':'')+'.json',JSON.stringify(report,null,2));await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
