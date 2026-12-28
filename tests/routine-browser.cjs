const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:1440,height:900}}),report={checks:[],errors:[]};p.on('pageerror',e=>report.errors.push(e.message));
 const wait=f=>p.waitForFunction(f,null,{timeout:45000});
 const shot=async n=>{await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.screenshot({path:'artifacts/routine-'+n+'.png'})};
 const debug=async()=>{if(await p.locator('#debug').isHidden())await p.locator('#debug-toggle').click()};
 const boot=async()=>{await p.goto(process.env.ROUTINE_URL||pathToFileURL(path.resolve('decks.html')).href);await wait(()=>window.DeckDemo?.routine);await p.evaluate(()=>{DeckDemo.life.scale=0;DeckDemo.routine.illnessChance=0});await debug();await p.locator('[data-rate="4"]').click();await p.locator('#debug-close').click()};
 const locate=async id=>{await p.locator('#routine-open').click();await p.locator('#crew-card-'+id).click();await p.locator('#crew-locate').click();await p.keyboard.press('KeyF')};
 const cut=async()=>{await debug();await p.locator('[data-view="cut"]').click();await p.locator('#debug-close').click()};
 const day=async()=>p.evaluate(()=>{DeckDemo.life.seconds=12*3600;DeckDemo.routine.needs.forEach(n=>{n.hunger=0;n.fatigue=0})});
 try{
  await boot();await wait(()=>DeckDemo.routine.meeting.phase==='open');if(await p.locator('#morning-box').isHidden()){await p.locator('#helm-toggle').click();await p.locator('#morning-open').click()}await p.waitForTimeout(600);await shot('meeting');
  const chosen=await p.locator('[data-policy]').first().getAttribute('data-policy');await p.locator('[data-policy]').first().click();assert.equal(await p.evaluate(()=>DeckDemo.routine.policy),chosen);await p.locator('[data-event="no"]').click();await p.locator('#morning-close').click();report.checks.push('early meeting gathers and applies captain decision and event');
  await day();await p.evaluate(()=>{DeckDemo.life.stock.raw=6;DeckDemo.cargo.transfer('pantry:1',2,'galley')});await wait(()=>DeckDemo.routineJobs.some(([id,j])=>j.kind==='cook'&&j.elapsed>2));
  await locate(2);await shot('cooking');
  await wait(()=>DeckDemo.life.ledger.some(r=>r.why==='厨师长备餐'));report.checks.push('cook walks, stirs and pays ingredients');
  await p.keyboard.press('KeyF');await p.locator('[data-view="ship"]').click();
  await debug();await p.locator('#debug-hungry').click();await p.locator('#debug-close').click();await wait(()=>DeckDemo.routineJobs.some(([id,j])=>j.kind==='eat'&&j.elapsed>1));await cut();await shot('eating');await wait(()=>DeckDemo.life.ledger.some(r=>r.why==='船员用餐'));report.checks.push('crew eat and drink on arrival');
  await boot();await day();await p.evaluate(()=>{DeckDemo.life.stock.rum=0;DeckDemo.life.stock.raw=0});await debug();await p.locator('#debug-sickness').click();await p.locator('#debug-close').click();
  await wait(()=>DeckDemo.rescue.tasks.some(t=>t.reason==='治疗用酒不足'));assert.equal(await p.evaluate(()=>DeckDemo.routine.needs[1].sick),true);
  await cut();await shot('medical-shortage');await p.evaluate(()=>DeckDemo.life.stock.rum=2);await wait(()=>!DeckDemo.routine.needs[1].sick);assert.equal(await p.evaluate(()=>DeckDemo.life.stock.rum),1);report.checks.push('sickness visible, rum shortage blocks cure, exactly one bottle paid');
  await boot();await day();await p.evaluate(()=>DeckDemo.life.stock.raw=0);await debug();await p.locator('#debug-tired').click();await p.locator('#debug-close').click();await wait(()=>DeckDemo.routineJobs.filter(([id,j])=>j.kind==='rest').length===14);
  const rest=await p.evaluate(()=>DeckDemo.routineJobs.map(([id,j])=>({id,spot:j.spot,pose:j.pose})));assert.equal(new Set(rest.map(j=>j.spot)).size,14);await wait(()=>DeckDemo.routineJobs.filter(([id,j])=>j.kind==='rest'&&j.elapsed>3).length>=10);await cut();await shot('rest');report.checks.push({rest});
  await boot();await day();await p.evaluate(()=>DeckDemo.life.seconds=0);await wait(()=>DeckDemo.routine.lamps.every(l=>l.lit));await shot('night-lamps');report.checks.push('four lights lit by crew after walking');
  await p.keyboard.press('Space');const frozen=await p.evaluate(()=>JSON.stringify(DeckDemo.routine));await p.waitForTimeout(250);assert.equal(await p.evaluate(()=>JSON.stringify(DeckDemo.routine)),frozen);await p.keyboard.press('Space');
  await boot();await day();await wait(()=>DeckDemo.routineJobs.some(([id,j])=>id===11&&j.kind==='lookout'&&j.elapsed>5));await shot('lookout');
  await locate(11);await p.waitForTimeout(350);await shot('lookout-follow');
  await debug();await p.locator('#debug-mast').click();await wait(()=>!DeckDemo.routineJobs.some(([id,j])=>j.kind==='lookout'));await p.locator('#spawn-enemy').click();await wait(()=>DeckDemo.routineJobs.length===0);report.checks.push('lookout climbs, damaged mast evacuates, combat interrupts routines');
  await boot();await day();await p.setViewportSize({width:390,height:844});await p.locator('#routine-open').click();await shot('mobile-panel');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await p.locator('#routine-crew p').count(),16);await p.locator('#routine-close').click();
  assert.deepEqual(report.errors,[]);report.ok=true;
 }catch(e){report.failure=e.stack;report.state=await p.evaluate(()=>window.DeckDemo&&({routine:DeckDemo.routine,jobs:DeckDemo.routineJobs.map(([id,j])=>[id,j.kind,j.elapsed]),tasks:DeckDemo.rescue.tasks,crew:DeckDemo.sim.crew}));await shot('failure');throw e}
 finally{fs.writeFileSync('artifacts/routine-browser'+(process.env.ROUTINE_URL?'-online':'')+'.json',JSON.stringify(report,null,2));await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
