const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']}),page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],report={checks:[]};
 page.on('pageerror',e=>errors.push(e.stack));
 try{
  await page.goto(process.env.JOURNAL_URL||pathToFileURL(path.resolve('decks.html')).href);await page.waitForFunction(()=>window.DeckDemo);
  await page.evaluate(()=>{DeckDemo.voyage.chance=0;DeckDemo.life.scale=0;DeckDemo.routine.meeting.phase='done';DeckDemo.routine.meeting.day=1;DeckDemo.routine.illnessChance=0;DeckDemo.routine.fallChance=0;});
  await page.locator('#journal-open').click();await page.locator('#journal-tab-mission').click();
  assert.match(await page.locator('#mission-stock').textContent(),/20 箱/);
  await page.screenshot({path:'artifacts/journal-mission-desktop.png'});
  await page.locator('#mission-chart').click();await page.screenshot({path:'artifacts/journal-map-desktop.png'});
  const clickPoint=await page.evaluate(()=>{const s=DeckDemo.sailing,scale=Math.min(.075,...DeckDemo.journal.points.map(p=>Math.min(300/Math.max(1,Math.abs(p.east-s.east)),195/Math.max(1,Math.abs(p.north-s.north))))),r=document.querySelector('#chart').getBoundingClientRect();return {x:(350+(1300-s.east)*scale)*r.width/700,y:(250-(700-s.north)*scale)*r.height/500}});
  await page.locator('#chart').click({position:clickPoint});assert.equal(await page.evaluate(()=>DeckDemo.journal.state.target.id),'custom');await page.locator('#chart-cancel').click();assert.equal(await page.evaluate(()=>DeckDemo.journal.state.target),null);
  await page.locator('#chart-to-b').click();
  assert.equal(await page.evaluate(()=>DeckDemo.journal.state.target.id),'b');
  await page.locator('#chart-panel .management-header button').click();
  const trace=[];
  for(let i=0;i<45;i++){
   trace.push(await page.evaluate(()=>{DeckDemo.advance(10);return {time:DeckDemo.sailing.time,n:DeckDemo.sailing.north,e:DeckDemo.sailing.east,speed:DeckDemo.sailing.speed,heading:DeckDemo.sailing.heading,dist:DeckDemo.journal.distance(),status:DeckDemo.journal.state.status,mission:DeckDemo.journal.state.mission.status,sail:DeckDemo.orders.sail,pending:DeckDemo.orders.pending,queue:DeckDemo.orders.queue,contacts:DeckDemo.navigation.contacts}}));
   if(trace.at(-1).mission==='completed')break;
  }
  report.trace=trace;console.log(JSON.stringify(trace));
  assert.equal(trace.at(-1).mission,'completed','real simulation must reach B and deliver');
  assert.equal(await page.evaluate(()=>DeckDemo.life.stock.cargo),10);
  assert.equal(await page.evaluate(()=>DeckDemo.journal.deliver()),false);
  assert.equal(await page.evaluate(()=>DeckDemo.life.stock.cargo),10);
  assert.equal(trace.at(-1).contacts,0,'default route avoids reefs');
  report.checks.push('map water click and cancellation; real helmsman + sail crew reach B, reduce speed, deliver exactly 10 crates once, no reef contact');
  await page.evaluate(()=>{DeckDemo.life.seconds=86390;DeckDemo.life.scale=120;DeckDemo.advance(1)});
  await page.locator('#journal-open').click();await page.locator('#journal-tab-log').click();await page.locator('#journal-older').click();
  assert.match(await page.locator('#journal-events').textContent(),/完成 A → B/);assert.match(await page.locator('#journal-events').textContent(),/本日航程/);
  await page.screenshot({path:'artifacts/journal-daily-desktop.png'});await page.locator('#captain-log-close').click();
  for(const [width,height]of [[320,568],[390,844],[844,390]]){
   await page.setViewportSize({width,height});
   const buttons=await page.locator('#bottom-nav>button').evaluateAll(bs=>bs.filter(b=>!b.hidden).map(b=>({id:b.id,x:b.getBoundingClientRect().x,right:b.getBoundingClientRect().right,width:b.getBoundingClientRect().width})));
   for(const b of buttons)assert.ok(b.x>=0&&b.right<=width&&b.width>=40,JSON.stringify(b));
   await page.locator('#journal-open').click();await page.locator('#journal-tab-mission').click();await page.screenshot({path:'artifacts/journal-'+width+'.png'});
   assert.ok(await page.locator('#journal-panel').evaluate(e=>e.scrollWidth<=e.clientWidth+1));await page.locator('#captain-log-close').click();
   await page.locator('#map-open').click();await page.screenshot({path:'artifacts/journal-map-'+width+'.png'});assert.ok(await page.locator('#chart-panel').evaluate(e=>e.scrollWidth<=e.clientWidth+1));await page.locator('#chart-panel .management-header button').click();
  }
  report.checks.push('daily pagination, completed mission, 320/390 portrait and 844 landscape controls');assert.deepEqual(errors,[]);report.ok=true;
 }catch(e){report.failure=e.stack;report.errors=errors;await page.screenshot({path:'artifacts/journal-failure.png'});throw e}finally{fs.writeFileSync('artifacts/journal-browser'+(process.env.JOURNAL_URL?'-online':'')+'.json',JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
