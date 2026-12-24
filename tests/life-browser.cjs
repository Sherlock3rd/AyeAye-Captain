const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const report={errors:[],checks:[]},b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:1440,height:900}});p.on('pageerror',e=>report.errors.push(e.message));
 const url=process.env.LIFE_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')).href;
 const boot=async()=>{await p.goto(url+'?seed=35');await p.waitForFunction(()=>window.DeckDemo?.stats.triangles>0);};
 const wait=async(f,t=45000)=>p.waitForFunction(f,null,{timeout:t});
 const debug=async()=>{if(await p.locator('#debug').isHidden())await p.locator('#debug-toggle').click()};
 const shot=async name=>p.screenshot({path:'artifacts/life-'+name+'.png'});
 try{
  await boot();await p.locator('#warehouse-open').click();assert.equal(await p.locator('#stock-list tr').count(),7);await shot('warehouse');
  await p.locator('#cook-food').click();assert.equal(await p.evaluate(()=>DeckDemo.life.stock.raw),10);await p.locator('#warehouse-close').click();
  await debug();await p.locator('[data-rate="4"]').click();await p.locator('#debug-close').click();
  await p.locator('[data-order="anchor"]').click();await wait(()=>DeckDemo.sailing.speed<.2);await wait(()=>DeckDemo.living.length>4);
  await p.locator('#captain-fish').click();await wait(()=>DeckDemo.life.fish?.age>3.6);
  await p.locator('#reel-fish').click();await wait(()=>document.getElementById('fish-status').textContent.includes('钓获'),3000);
  await p.locator('#quit-fish').click();const raw=await p.evaluate(()=>DeckDemo.life.stock.raw);await wait(()=>DeckDemo.life.ledger.some(r=>r.key==='raw'&&r.n>0&&r.why==='船员钓鱼'));
  report.checks.push({name:'warehouse-fishing-crew',raw,jobs:await p.evaluate(()=>DeckDemo.living)});await shot('fishing');
  await debug();await p.locator('#debug-night').click();await p.locator('#debug-close').click();await shot('night');
  await p.locator('#pause').click();const t=await p.evaluate(()=>DeckDemo.life.seconds);await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>DeckDemo.life.seconds),t);await p.locator('#pause').click();report.checks.push({name:'night-and-pause'});
  await boot();await debug();await p.locator('#debug-mast').click();await wait(()=>DeckDemo.physics[1].angle>.7);await shot('mast-down');
  await wait(()=>DeckDemo.fittings.main.hp===100);await wait(()=>DeckDemo.physics[1].angle<.01);assert.ok(await p.evaluate(()=>DeckDemo.life.stock.timber<=78));report.checks.push({name:'mast-fall-haul-and-resource'});
  await p.locator('#debug-anchor').click();await wait(()=>DeckDemo.anchorPhysics.drop>20);await shot('anchor-down');await wait(()=>!DeckDemo.anchorPhysics.broken);await wait(()=>DeckDemo.anchorPhysics.drop<1);report.checks.push({name:'anchor-drop-and-repair'});
  await p.locator('#spawn-enemy').click();await p.locator('#spawn-enemy').click();await p.locator('#spawn-enemy').click();await p.locator('#spawn-enemy').click();
  await wait(()=>DeckDemo.fleet.filter(d=>d.active).length===3);
  const before=await p.evaluate(()=>DeckDemo.fleet.map(d=>d.foe.crew.map(c=>[c.x,c.z])));await p.waitForTimeout(2000);const after=await p.evaluate(()=>DeckDemo.fleet.map(d=>d.foe.crew.map(c=>[c.x,c.z])));assert.notDeepEqual(before,after);
  await p.locator('#enemy-targets button').nth(1).click();await wait(()=>document.querySelectorAll('#enemy-targets button')[1].textContent.startsWith('目标'));
  await p.locator('[data-rate="4"]').click();await p.locator('#debug-close').click();await p.locator('[data-order="engage"]').click();
  await wait(()=>DeckDemo.duel.hits>0,60000);await wait(()=>DeckDemo.fleet.every(d=>d.incoming>0),60000);await shot('fleet');
  report.checks.push({name:'fleet-target-crew-combat',fleet:await p.evaluate(()=>DeckDemo.fleet.map(d=>({shots:d.incoming,hits:d.hits,scars:d.foe.scars.length,crew:d.foe.crew.map(c=>c.action)}))),ammo:await p.evaluate(()=>DeckDemo.life.stock.ammo)});
  assert.ok(await p.evaluate(()=>DeckDemo.life.stock.ammo<160));
  await boot();await p.setViewportSize({width:390,height:844});await p.waitForTimeout(500);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot('mobile');
  await p.locator('#warehouse-open').click();await shot('mobile-warehouse');await p.locator('#warehouse-close').click();
  assert.deepEqual(report.errors,[]);report.ok=true;
 }catch(e){report.failure=e.stack;await shot('failure');throw e}
 finally{fs.writeFileSync('artifacts/life-browser.json',JSON.stringify(report,null,2));await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
