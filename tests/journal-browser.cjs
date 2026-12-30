const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']}),page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],report={checks:[]};
 page.on('pageerror',e=>errors.push(e.stack));
 try{
  fs.mkdirSync('artifacts',{recursive:true});
  page.setDefaultTimeout(8000);
  const url=new URL(process.env.JOURNAL_URL||pathToFileURL(path.resolve('decks.html')));
  url.searchParams.set('sandbox','1');url.searchParams.set('seed','132');
  await page.goto(url.href,{timeout:120000,waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.DeckDemo,null,{timeout:120000});
  await page.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
  const contracts=await page.evaluate(()=>{
   const d=DeckDemo;d.life.scale=0;d.routine.meeting.phase='done';d.routine.illnessChance=d.routine.fallChance=0;
   d.social.state.enabled=false;d.advance(15);d.shore.go('board');d.advance(35);
   const cargo=d.ports.accept('cargo'),fish=d.ports.accept('fish');
   // Isolate delivery, mission-specific attackers are exercised in the campaign tests.
   const shipment=d.ports.contracts().find(m=>m.id==='cargo');
   if(shipment)shipment.spawned=shipment.enemies;
   document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());
   d.shore.recall();d.advance(95);
   return [cargo,fish,d.ports.state.phase,shipment?.sealed,d.life.stock.cargo,d.ports.state.gold];
  });
  assert.deepEqual(contracts.slice(0,4),[true,true,'awaiting',10]);
  await page.locator('#journal-open').click();await page.locator('#journal-tab-mission').click();
  assert.match(await page.locator('#journal-mission').textContent(),/封存货物 10 箱/);
  await page.screenshot({path:'artifacts/journal-mission-desktop.png'});
  const abandon=page.locator('#journal-abandon-fish');
  await abandon.click();assert.match(await abandon.textContent(),/确认放弃/);
  assert.equal(await page.evaluate(()=>DeckDemo.ports.contracts().length),2);
  await abandon.click();assert.deepEqual(await page.evaluate(()=>DeckDemo.ports.contracts().map(m=>m.id)),['cargo']);
  await page.locator('#journal-contracts').click();await page.screenshot({path:'artifacts/journal-map-desktop.png'});
  assert.equal(await page.locator('#chart-panel [id*=abandon],#chart-cancel').count(),0);
  await page.locator('[data-route=b]').click();
  assert.equal(await page.evaluate(()=>DeckDemo.journal.state.target.id),'b');
  await page.locator('#journal-open').click();await page.locator('#journal-tab-mission').click();
  await page.locator('#journal-cancel').click();assert.equal(await page.evaluate(()=>DeckDemo.journal.state.target),null);
  await page.locator('#journal-contracts').click();await page.locator('[data-route=b]').click();
  const result=await page.evaluate(()=>{
   const d=DeckDemo,r=d.journal.passage;
   // Isolate the journal trip from random ambushes as well as cargo attackers.
   d.voyage.chance=0;d.voyage.skeletonWait=7200;
   Object.assign(r.state.leg,{spawned:r.active().enemies,giant:false,kraken:false});
   d.advance(300);
   if(!d.ports.canDock())console.warn('Arrival state',JSON.stringify({phase:d.ports.state.phase,distance:d.journal.distance(),target:d.journal.state.target?.id,giant:d.giant.active(),kraken:d.kraken.active(),battle:d.duel.active,heading:d.sailing.heading,stop:d.sailing.anchored,speed:d.sailing.speed}));
   const canDock=d.ports.canDock();if(canDock)d.ports.dock();d.advance(430);
   const here=d.ports.state.docked;
   d.shore.go('board');d.advance(35);
   const delivered=d.ports.deliver('cargo'),duplicate=d.ports.deliver('cargo');
   document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());
   return {canDock,here,delivered,duplicate,contacts:d.navigation.contacts,completed:d.ports.state.completed.map(m=>m.id),stock:d.life.stock.cargo,gold:d.ports.state.gold};
  });
  report.delivery=result;console.log(result);
  assert.deepEqual(result,{canDock:true,here:'b',delivered:true,duplicate:false,contacts:0,completed:['cargo'],stock:contracts[4],gold:contracts[5]+650});
  report.checks.push('confirm individual abandonment and cancel a course in the log, select Iron Bay again, deliver 10 sealed crates at the board once');
  await page.evaluate(()=>{DeckDemo.shore.recall();DeckDemo.advance(95);DeckDemo.life.seconds=86390;DeckDemo.life.scale=120;DeckDemo.advance(2);DeckDemo.life.scale=0;});
  await page.locator('#journal-open').click();await page.locator('#journal-tab-log').click();
  assert.equal(await page.locator('#journal-empty').isVisible(),true);
  assert.equal(await page.locator('#journal-events li').count(),0);
  await page.locator('#journal-older').click();
  assert.match(await page.locator('#journal-events').textContent(),/委托完成：封蜡下的贵重货箱/);assert.match(await page.locator('#journal-voyage').textContent(),/本日航程/);
  const rows=await page.locator('#journal-events li').allTextContents();
  assert.equal(rows.filter(s=>s.includes('已系泊铁湾港')).length,1);
  assert.equal(rows.filter(s=>s.includes('委托完成')).length,1);
  assert.doesNotMatch(rows.join(' '),/引航|下达航向|起锚|船锚|收帆|货物不足|海关 · (免检|例行)|通过双灯海峡|新的一日|本日航程/);
  report.events=rows;
  await page.screenshot({path:'artifacts/journal-daily-desktop.png'});await page.locator('#captain-log-close').click();
  for(const [width,height]of [[320,568],[390,844],[844,390]]){
   await page.setViewportSize({width,height});
   const buttons=await page.locator('#bottom-nav>button').evaluateAll(bs=>bs.filter(b=>b.getClientRects().length).map(b=>({id:b.id,x:b.getBoundingClientRect().x,right:b.getBoundingClientRect().right,width:b.getBoundingClientRect().width})));
   for(const b of buttons)assert.ok(b.x>=0&&b.right<=width&&b.width>=40,JSON.stringify(b));
   await page.locator('#journal-open').click();await page.locator('#journal-tab-mission').click();await page.screenshot({path:'artifacts/journal-'+width+'.png'});
   assert.ok(await page.locator('#journal-panel').evaluate(e=>e.scrollWidth<=e.clientWidth+1));await page.locator('#captain-log-close').click();
   await page.locator('#map-open').click();await page.screenshot({path:'artifacts/journal-map-'+width+'.png'});assert.ok(await page.locator('#chart-panel').evaluate(e=>e.scrollWidth<=e.clientWidth+1));await page.locator('#chart-close').click();
  }
  report.checks.push('daily pagination, completed mission, 320/390 portrait and 844 landscape controls');assert.deepEqual(errors,[]);report.ok=true;
 }catch(e){report.failure=e.stack;report.errors=errors;await page.screenshot({path:'artifacts/journal-failure.png'});throw e}finally{fs.writeFileSync('artifacts/journal-browser'+(process.env.JOURNAL_URL?'-online':'')+'.json',JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
