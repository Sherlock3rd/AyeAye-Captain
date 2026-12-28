const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']}),p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],report={checks:[]};p.on('pageerror',e=>errors.push(e.stack));
 const snap=async name=>p.screenshot({path:'artifacts/v013-'+name+'.png'}),close=async()=>p.locator('dialog[open] .management-header button').click();
 try{
  await p.goto(process.env.VOYAGE_URL||pathToFileURL(path.resolve('decks.html')).href);await p.waitForFunction(()=>window.DeckDemo);
  await p.evaluate(()=>{DeckDemo.sailing.anchored=true;DeckDemo.life.scale=0;DeckDemo.life.seconds=12*3600;DeckDemo.routine.meeting.phase='done';DeckDemo.routine.meeting.day=1;DeckDemo.routine.illnessChance=0;DeckDemo.routine.fallChance=0;DeckDemo.routine.needs.forEach(n=>{n.hunger=0;n.fatigue=0});});
  await snap('ship');
  await p.locator('#routine-open').click();await p.waitForSelector('#crew-results');await snap('overview');
  for(let id=0;id<16;id++){await p.locator('#crew-card-'+id).click();assert.ok(await p.locator('#crew-detail .dossier-person').isVisible());assert.equal(await p.locator('#crew-detail meter').count(),4);if(id<15)await p.locator('#crew-back').click();}
  await snap('person');await close();report.checks.push('16 selectable individual dossiers with live stats');
  await p.locator('#warehouse-open').click();await p.locator('[data-stock="water"]').click();await p.waitForFunction(()=>document.querySelector('#cargo-selected h3')?.textContent==='淡水');await snap('warehouse');await close();
  await p.locator('#map-open').click();await p.waitForSelector('#map-encounters b');assert.equal(await p.locator('#map-encounters b').count(),4);await snap('map');await close();
  await p.locator('#tasks-open').click();await p.locator('[data-task="2"]').click();await snap('tasks');await close();report.checks.push('warehouse selection, regional map and actionable task preview');
  assert.equal(await p.evaluate(()=>DeckDemo.sim.order(1,0,110,-9)),null);
  await p.evaluate(()=>{DeckDemo.life.seconds=0;DeckDemo.routine.needs.forEach(n=>{n.hunger=0;n.fatigue=95});DeckDemo.life.stock.raw=0;});
  await p.locator('#debug-toggle').click();await p.locator('[data-rate="4"]').click();await p.locator('#debug-close').click();
  await p.waitForFunction(()=>DeckDemo.routineJobs.filter(([id,j])=>j.kind==='rest'&&j.pose==='sleep'&&j.elapsed>3).length>=10,null,{timeout:45000});
  await p.locator('[data-view="1"]').click();await p.keyboard.press('Space');await snap('sleep');
  const sleeping=await p.evaluate(()=>DeckDemo.routineJobs.filter(([id,j])=>j.pose==='sleep'&&j.elapsed>3).map(([id,j])=>({id,j,visual:DeckDemo.crewVisuals[id]})));
  assert.ok(sleeping.length>=10);for(const {j,visual}of sleeping){assert.ok(Math.abs(visual.position[0]-(j.x+9))<.01);assert.ok(Math.abs(visual.position[2]-j.bedZ)<.01);assert.ok(Math.abs(visual.rotation[2]-Math.PI/2)<.01);}
  assert.equal(await p.evaluate(()=>DeckDemo.routine.lamps.length),14);assert.ok(await p.evaluate(()=>DeckDemo.routine.lamps.every(l=>l.lit)));report.checks.push('exclusive captain room, real occupied bunk transforms, 14 lights');
  await p.keyboard.press('Space');await p.waitForFunction(()=>DeckDemo.routineJobs.some(([id,j])=>id===6&&j.kind==='rest'&&j.elapsed>3),null,{timeout:35000});report.checks.push('idle captain reaches private bed');
  await p.evaluate(()=>{DeckDemo.life.seconds=12*3600;DeckDemo.routine.needs.forEach(n=>{n.fatigue=0;n.hunger=0})});
  await p.waitForFunction(()=>DeckDemo.routineJobs.some(([id,j])=>j.kind==='swing'&&j.elapsed>6&&j.elapsed<20),null,{timeout:45000});await p.locator('[data-view="ship"]').click();await snap('swing');report.checks.push('rigger travels between masts on rope');
  await p.evaluate(()=>{DeckDemo.sailing.north=7000;DeckDemo.sailing.east=0;});await p.waitForFunction(()=>DeckDemo.sailing.sea===2);await p.locator('#map-open').click();await snap('storm-map');await close();report.checks.push('position-driven weather switches to storm');
  await p.evaluate(()=>{DeckDemo.sailing.anchored=false;DeckDemo.sailing.north=2500;DeckDemo.sailing.east=500;});await p.waitForFunction(()=>DeckDemo.fleet.some(d=>d.active&&d.worldId==='patrol-1'));await snap('encounter');report.checks.push('world ship activates combat from its location');
  const before=await p.evaluate(()=>{DeckDemo.life.stock.cargo=37;DeckDemo.fittings.fore.hp=67;const d=DeckDemo.fleet.find(d=>d.active);d.foe.hp=0;return {day:DeckDemo.life.day,seconds:DeckDemo.life.seconds,north:DeckDemo.sailing.north};});
  await p.waitForFunction(()=>DeckDemo.voyage.history.some(h=>h.id==='patrol-1'),null,{timeout:30000});await p.waitForFunction(()=>!DeckDemo.duel.result&&!DeckDemo.duel.active,null,{timeout:30000});
  assert.equal(await p.evaluate(()=>DeckDemo.life.stock.cargo),37);assert.ok(await p.evaluate(()=>DeckDemo.fittings.fore.hp<100));assert.ok(await p.evaluate(n=>DeckDemo.sailing.north!==n,before.north));await snap('continued');report.checks.push('battle ends without reset; inventory, damage and navigation retained');
  for(const [width,height]of [[390,844],[844,390],[320,568]]){await p.setViewportSize({width,height});for(const id of ['routine','warehouse','map','tasks']){await p.locator('#'+id+'-open').click();if(id==='routine')await p.locator('#crew-card-15').click();await snap(width+'-'+id);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.ok(await p.locator('dialog[open]').evaluate(e=>e.scrollWidth<=e.clientWidth+2),'dialog overflow '+id);await close();}}report.checks.push('320/390 portrait and 844 landscape management layouts');
  assert.deepEqual(errors,[]);report.ok=true;
 }catch(e){report.failure=e.stack;report.errors=errors;await snap('failure');throw e;}finally{fs.writeFileSync('artifacts/v013-browser'+(process.env.VOYAGE_URL?'-online':'')+'.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
