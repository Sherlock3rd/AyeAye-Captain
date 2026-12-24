const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],report={checks:[]};p.on('pageerror',e=>errors.push(e.message));
 const url=process.env.HUD_URL||pathToFileURL(path.resolve('decks.html')).href;
 const shot=async name=>p.screenshot({path:'artifacts/hud-'+name+'.png'});
 const panelsClear=async()=>assert.deepEqual(await p.evaluate(()=>{
  const ids=['layers','life-toolbar','hud-compass','monitor','helm','bottom-nav'];const overlaps=[];
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
   const a=document.getElementById(ids[i]).getBoundingClientRect(),b=document.getElementById(ids[j]).getBoundingClientRect();
   if(a.width&&a.height&&b.width&&b.height&&Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)overlaps.push([ids[i],ids[j]]);
  }return overlaps;
 }),[]);
 const openHelm=async()=>{if(await p.locator('#helm').evaluate(e=>e.classList.contains('folded')))await p.locator('#helm-toggle').click()};
 try{
  await p.goto(url);await p.waitForFunction(()=>window.DeckDemo);await p.evaluate(()=>{DeckDemo.life.scale=0;DeckDemo.routine.illnessChance=0});
  assert.deepEqual(await p.locator('#bottom-nav button').allTextContents(),['仓库','船员','地图']);
  for(const [label,mode] of [['1 · 底舱','2'],['2 · 生活层','1'],['3 · 甲板','0'],['4 · 全船','ship']]){await p.getByRole('button',{name:label,exact:true}).click();assert.equal(await p.evaluate(()=>DeckDemo.mode),mode)}
  await p.keyboard.press('1');assert.equal(await p.evaluate(()=>DeckDemo.mode),'2');await p.keyboard.press('4');
  assert.equal(await p.locator('#monitor-canvas').isVisible(),true);await panelsClear();await shot('desktop');report.checks.push('bottom navigation and four layer mappings');
  await p.locator('#warehouse-open').click();await p.waitForSelector('[data-stock="food"] svg');assert.equal(await p.locator('[data-stock]').count(),7);
  await p.evaluate(()=>{DeckDemo.life.stock.food=1;DeckDemo.life.stock.water=0});await p.waitForSelector('[data-stock="water"][data-level="empty"]');assert.equal(await p.locator('[data-stock="food"]').getAttribute('data-level'),'low');await shot('warehouse');await p.locator('#warehouse-close').click();report.checks.push('seven icons, estimates, yellow shortage, red exhausted');
  await p.locator('#routine-open').click();await p.waitForSelector('#crew-card-15');await p.locator('#crew-card-1').click();await p.waitForFunction(()=>document.querySelector('#crew-detail').textContent.includes('阿砾'));assert.match(await p.locator('#crew-detail').textContent(),/瞄准 72/);assert.match(await p.locator('#crew-summary').textContent(),/16人/);await shot('crew');await p.locator('#routine-close').click();
  await p.locator('#map-open').click();assert.match(await p.locator('#chart-position').textContent(),/北向 .* 米/);assert.equal(await p.locator('#chart').isVisible(),true);await shot('map');await p.locator('#chart-close').click();report.checks.push('crew morale and individual ability, live local chart');
  await openHelm();assert.equal(await p.evaluate(()=>DeckDemo.routine.lighting),'auto');await p.locator('[data-lighting="on"]').click();await p.waitForFunction(()=>DeckDemo.routine.lamps.every(l=>l.lit));await p.locator('[data-lighting="off"]').click();await p.waitForFunction(()=>DeckDemo.routine.lamps.every(l=>!l.lit));await p.evaluate(()=>DeckDemo.life.seconds=0);await p.locator('[data-lighting="auto"]').click();await p.waitForFunction(()=>DeckDemo.routine.lamps.every(l=>l.lit));report.checks.push('on off auto lighting obeyed');
  await p.locator('#debug-toggle').click();await p.locator('#encounter').click();if(await p.locator('#debug-close').isVisible())await p.locator('#debug-close').click();await p.waitForFunction(()=>DeckDemo.duel.active);assert.equal(await p.locator('#monitor-canvas').isVisible(),true);await openHelm();assert.equal(await p.locator('#helm-menu button[data-order]:disabled:visible').count(),0);await p.locator('[data-order="engage"]').click();await shot('battle');report.checks.push('combat overview and available commands');
  await p.setViewportSize({width:390,height:844});await shot('mobile-battle');await openHelm();assert.equal(await p.locator('[data-order="engage"]').isVisible(),true);await shot('mobile-command');await p.locator('#helm-toggle').click();assert.equal(await p.locator('#monitor-canvas').isVisible(),true);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.locator('#routine-open').click();await p.locator('#crew-card-15').click();await shot('mobile-crew');await p.locator('#routine-close').click();
  await p.locator('#map-open').click();await shot('mobile-map');await p.locator('#chart-close').click();report.checks.push('390px combat management and chart');
  await panelsClear();await p.setViewportSize({width:844,height:390});await panelsClear();await shot('landscape');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await p.locator('#monitor-canvas').isVisible(),true);
  assert.deepEqual(errors,[]);report.ok=true;
 }catch(e){report.failure=e.stack;report.errors=errors;await shot('failure');throw e}
 finally{fs.writeFileSync('artifacts/hud-browser'+(process.env.HUD_URL?'-online':'')+'.json',JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
