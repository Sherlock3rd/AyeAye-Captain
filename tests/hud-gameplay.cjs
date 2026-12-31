/* Live simulation regression through actual captain and debug controls. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:1440,height:900}}),report={checks:[],errors:[]};p.on('pageerror',e=>report.errors.push(e.message));
 const wait=f=>p.waitForFunction(f,null,{timeout:60000});
 const debug=async()=>{if(await p.locator('#debug').isHidden())await p.locator('#debug-toggle').click()};
 const helm=async()=>{if(await p.locator('#helm').evaluate(e=>e.classList.contains('folded')))await p.locator('#helm-toggle').click()};
 const url=new URL(process.env.HUD_URL||pathToFileURL(path.resolve('decks.html')));
 url.searchParams.set('sandbox','1');url.searchParams.set('seed','171');
 const boot=async()=>{
  fs.mkdirSync('artifacts',{recursive:true});p.setDefaultTimeout(9000);
  await p.goto(url.href,{timeout:120000,waitUntil:'domcontentloaded'});await wait(()=>window.DeckDemo);
  await p.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
  await p.evaluate(()=>{const d=DeckDemo;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;d.routine.meeting.phase='done';
   d.routine.needs.forEach(n=>n.hunger=n.fatigue=0);d.social.state.enabled=false;
   d.advance(15);d.shore.recall();d.advance(91);
   if(!d.journal.select(DeckWorld.targets.fish))throw Error('departure failed');
   d.journal.passage.state.leg.spawned=1;
   d.advance(75);d.journal.cancel();});
  for(const id of ['battle','maneuvers','combat','battery'])assert.ok(!await p.locator('#'+id).isVisible(),id);
  await debug();await p.locator('[data-rate="4"]').click();await p.locator('#debug-close').click();
 };
 try{
  await boot();await helm();await p.locator('[data-order="anchor"]').click();await wait(()=>DeckDemo.sailing.anchored&&DeckDemo.sailing.speed<.2);
  assert.equal(await p.locator('[data-order="anchor"]').isHidden(),true);assert.equal(await p.locator('[data-order="weigh"]').isVisible(),true);await p.keyboard.press('3');await p.locator('#captain-fish').click();await wait(()=>DeckDemo.life.fish);await p.locator('#quit-fish').click();await p.keyboard.press('4');await helm();report.checks.push('anchor executes, unavailable reverse command filtered, stopped fishing remains reachable');
  await p.locator('[data-order="weigh"]').click();await wait(()=>!DeckDemo.sailing.anchored);await p.locator('#pilot').click();await wait(()=>DeckDemo.steering.engaged);const h=await p.evaluate(()=>DeckDemo.steering.heading);await p.keyboard.down('d');await p.waitForTimeout(800);await p.keyboard.up('d');assert.notEqual(await p.evaluate(()=>DeckDemo.steering.heading),h);await p.locator('#handover').click();await wait(()=>!DeckDemo.steering.engaged);report.checks.push('helm approach steering and handover');
  await boot();await debug();await p.locator('#encounter').click();if(await p.locator('#debug-close').isVisible())await p.locator('#debug-close').click();await p.locator('[data-order="engage"]').click();await wait(()=>DeckDemo.duel.hits>0&&DeckDemo.duel.incoming>0);assert.ok(await p.evaluate(()=>DeckDemo.life.stock.ammo<160));assert.equal(await p.locator('#monitor-canvas').isVisible(),false);await p.locator('#preview-open').click();assert.equal(await p.locator('#monitor-canvas').isVisible(),true);await p.screenshot({path:'artifacts/hud-live-combat.png'});report.checks.push('real combat hits incoming fire and paid ammo with overview');
  await p.locator('#preview-open').click();await p.locator('#monitor').waitFor({state:'hidden'});await p.locator('#preview-open').click();assert.equal(await p.locator('#monitor-canvas').isVisible(),true);
  await helm();await p.locator('[data-lighting="off"]').click();await wait(()=>DeckDemo.routine.lamps.every(l=>!l.lit));await p.locator('[data-lighting="on"]').click();await wait(()=>DeckDemo.routine.lamps.every(l=>l.lit));report.checks.push('preview toggle and lighting during real battle');
  // The near drill starts a gunnery exchange. Ordinary encounters keep
  // their tactical drawer and manual battery selection outside the arena.
  await boot();await debug();await p.locator('[data-spawn="near"]').click();
  if(await p.locator('#debug-close').isVisible())await p.locator('#debug-close').click();
  await wait(()=>DeckDemo.duel.active&&DeckDemo.duel.auto);
  assert.ok(await p.locator('#bottom-nav').isHidden());
  assert.ok(await p.locator('#monitor-canvas').isHidden());
  await p.locator('#preview-open').click();assert.ok(await p.locator('#monitor-canvas').isVisible());
  assert.equal(await p.locator('#salvo-trigger').textContent(),'自动');
  assert.ok(await p.locator('#salvo-trigger').evaluate(b=>[...b.parentElement.children].every(el=>
    el.getBoundingClientRect().right<=b.getBoundingClientRect().right)),'fire stays at the right in an ordinary encounter');
  await p.locator('#tactical-toggle').click();
  assert.ok(await p.locator('#tactical-more').isVisible()&&await p.locator('#beam-choice').isVisible());
  assert.ok(await p.locator('#full-speed-order').isHidden());
  assert.equal(await p.locator('[data-order="cover"],[data-order="guard"]').count(),0);
  await p.keyboard.press('i');await wait(()=>DeckDemo.orders.ammo==='fireball');
  await p.keyboard.press('t');await wait(()=>DeckDemo.orders.rush.left>0);
  assert.ok(await p.locator('#tactical-more').isVisible()&&await p.locator('#rush-order').isDisabled());
  assert.equal(await p.evaluate(()=>DeckDemo.duel.silent),true);
  await p.screenshot({path:'artifacts/hud-close-combat.png'});
  report.checks.push('close-range preview, ammunition and repair while holding fire');
  report.checks.push('routine navigation yields the dock to the combat controls');
  await boot();await p.locator('#routine-open').click();await wait(()=>/16\s*\/\s*16/.test(document.getElementById('crew-summary').textContent));
  const time=await p.evaluate(()=>DeckDemo.sailing.time);
  await p.waitForFunction(t=>DeckDemo.sailing.time>t,time);
  await p.locator('#routine-panel-header button').click();
  // Dismissing a dialog focuses the button that opened it. Space on
  // that button opens the dialog a second time, so focus the sea first.
  await p.mouse.click(120,250);await p.keyboard.press('Space');await wait(()=>DeckDemo.paused);
  await p.locator('#routine-open').click();
  const frozen=await p.evaluate(()=>DeckDemo.sailing.time);await p.waitForTimeout(300);
  assert.equal(await p.evaluate(()=>DeckDemo.sailing.time),frozen);
  await p.locator('#routine-panel-header button').click();report.checks.push('crew management respects both a running and a paused clock');
  assert.deepEqual(report.errors,[]);report.ok=true;
 }catch(e){report.failure=e.stack;await p.screenshot({path:'artifacts/hud-gameplay-failure.png'});throw e}
 finally{fs.writeFileSync('artifacts/hud-gameplay'+(process.env.HUD_URL?'-online':'')+'.json',JSON.stringify(report,null,2));await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
