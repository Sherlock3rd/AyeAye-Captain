/* Live simulation regression through actual captain and debug controls. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:1440,height:900}}),report={checks:[],errors:[]};p.on('pageerror',e=>report.errors.push(e.message));
 const wait=f=>p.waitForFunction(f,null,{timeout:60000});
 const debug=async()=>{if(await p.locator('#debug').isHidden())await p.locator('#debug-toggle').click()};
 const helm=async()=>{if(await p.locator('#helm').evaluate(e=>e.classList.contains('folded')))await p.locator('#helm-toggle').click()};
 const boot=async()=>{await p.goto(process.env.HUD_URL||pathToFileURL(path.resolve('decks.html')).href);await wait(()=>window.DeckDemo);await debug();await p.locator('[data-rate="4"]').click();await p.locator('#debug-close').click()};
 try{
  await boot();await helm();await p.locator('[data-order="anchor"]').click();await wait(()=>DeckDemo.sailing.anchored&&DeckDemo.sailing.speed<.2);
  assert.equal(await p.locator('[data-order="anchor"]').isHidden(),true);assert.equal(await p.locator('[data-order="weigh"]').isVisible(),true);await p.locator('#captain-fish').click();await wait(()=>DeckDemo.life.fish);await p.locator('#quit-fish').click();report.checks.push('anchor executes, unavailable reverse command filtered, stopped fishing remains reachable');
  await p.locator('[data-order="weigh"]').click();await wait(()=>!DeckDemo.sailing.anchored);await p.locator('#pilot').click();await wait(()=>DeckDemo.steering.engaged);const h=await p.evaluate(()=>DeckDemo.steering.heading);await p.keyboard.down('d');await p.waitForTimeout(800);await p.keyboard.up('d');assert.notEqual(await p.evaluate(()=>DeckDemo.steering.heading),h);await p.locator('#handover').click();await wait(()=>!DeckDemo.steering.engaged);report.checks.push('helm approach steering and handover');
  await boot();await debug();await p.locator('#encounter').click();await helm();await p.locator('[data-order="engage"]').click();await wait(()=>DeckDemo.duel.hits>0&&DeckDemo.duel.incoming>0);assert.ok(await p.evaluate(()=>DeckDemo.life.stock.ammo<160));assert.equal(await p.locator('#monitor-canvas').isVisible(),true);await p.screenshot({path:'artifacts/hud-live-combat.png'});report.checks.push('real combat hits incoming fire and paid ammo with overview');
  await p.locator('#preview-open').click();assert.equal(await p.locator('#monitor').isHidden(),true);await p.locator('#preview-open').click();assert.equal(await p.locator('#monitor-canvas').isVisible(),true);
  await p.locator('[data-lighting="off"]').click();await wait(()=>DeckDemo.routine.lamps.every(l=>!l.lit));await p.locator('[data-lighting="on"]').click();await wait(()=>DeckDemo.routine.lamps.every(l=>l.lit));report.checks.push('preview toggle and lighting during real battle');
  await boot();await debug();await p.locator('[data-spawn="near"]').click();await helm();await p.locator('[data-order="board"]').click();await wait(()=>DeckDemo.duel.phase==='boarding');assert.equal(await p.locator('#monitor-canvas').isVisible(),true);await p.locator('[data-order="guard"]').click();await p.screenshot({path:'artifacts/hud-boarding.png'});report.checks.push('boarding overview and legal combat response');
  await p.locator('#routine-open').click();await wait(()=>document.getElementById('crew-summary').textContent.includes('16人'));const time=await p.evaluate(()=>DeckDemo.sailing.time);await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>DeckDemo.sailing.time),time);await p.locator('#routine-panel .management-header button').click();report.checks.push('crew modal pauses boarding and remains accessible');
  assert.deepEqual(report.errors,[]);report.ok=true;
 }catch(e){report.failure=e.stack;await p.screenshot({path:'artifacts/hud-gameplay-failure.png'});throw e}
 finally{fs.writeFileSync('artifacts/hud-gameplay'+(process.env.HUD_URL?'-online':'')+'.json',JSON.stringify(report,null,2));await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
