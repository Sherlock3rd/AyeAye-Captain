const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],report={checks:[]};p.on('pageerror',e=>errors.push(e.message));
 const url=new URL(process.env.HUD_URL||pathToFileURL(path.resolve('decks.html')));
 url.searchParams.set('sandbox','1');url.searchParams.set('seed','171');
 fs.mkdirSync('artifacts',{recursive:true});p.setDefaultTimeout(8500);
 const shot=async name=>p.screenshot({path:'artifacts/hud-'+name+'.png'});
 const panelsClear=async()=>assert.deepEqual(await p.evaluate(()=>{
  const ids=['layers','life-toolbar','monitor','helm','bottom-nav'];const overlaps=[];
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
   const a=document.getElementById(ids[i]).getBoundingClientRect(),b=document.getElementById(ids[j]).getBoundingClientRect();
   if(a.width&&a.height&&b.width&&b.height&&Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)overlaps.push([ids[i],ids[j]]);
  }return overlaps;
 }),[]);
 const openHelm=async()=>{if(await p.locator('#helm').evaluate(e=>e.classList.contains('folded')))await p.locator('#helm-toggle').click()};
 try{
  await p.goto(url.href,{timeout:120000,waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.DeckDemo);
  await p.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
  await p.evaluate(()=>{const d=DeckDemo;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;d.routine.meeting.phase='done';
   d.routine.needs.forEach(n=>n.hunger=n.fatigue=0);d.social.state.enabled=false;
   d.advance(15);d.shore.recall();d.advance(91);
   if(!d.journal.select(DeckWorld.targets.fish))throw Error('departure failed');
   d.journal.passage.state.leg.spawned=1;
   d.advance(75);d.journal.cancel();});
  for(const id of ['battle','maneuvers','combat','battery'])assert.ok(!await p.locator('#'+id).isVisible(),id);
  assert.deepEqual(await p.locator('#bottom-nav button:visible').evaluateAll(buttons=>buttons.map(b=>b.getAttribute('aria-label'))),['仓库','船员','地图','船长日志']);
  for(const [label,mode] of [['1 · 底舱','2'],['2 · 生活层','1'],['3 · 甲板','0'],['4 · 全船','ship']]){await p.getByRole('button',{name:label,exact:true}).click();assert.equal(await p.evaluate(()=>DeckDemo.mode),mode)}
  await p.keyboard.press('1');assert.equal(await p.evaluate(()=>DeckDemo.mode),'2');await p.keyboard.press('4');
  assert.equal(await p.locator('#monitor-canvas').isVisible(),false);await p.locator('#preview-open').click();await panelsClear();await shot('desktop');report.checks.push('bottom navigation and four layer mappings');
  await p.locator('#warehouse-open').click();
  const cells=await p.evaluate(()=>DeckDemo.life.hold.bins.main.length);
  assert.ok(cells>0);assert.ok((await p.locator('#hold-cap').innerText()).endsWith(' / '+cells));
  assert.ok(await p.locator('[data-kind="box"]').count()>=5);
  await shot('warehouse');await p.locator('#warehouse-close').click();
  assert.equal(await p.locator('#gold-resource [data-resource]').count(),6);
  await p.evaluate(()=>{DeckDemo.life.stock.food=1;DeckDemo.life.stock.water=0});
  await p.waitForSelector('[data-resource="water"].empty');assert.equal(await p.locator('[data-resource="food"] b').textContent(),'1');
  await p.evaluate(()=>{DeckDemo.life.stock.food=64;DeckDemo.life.stock.water=96});
  report.checks.push('cargo grid, hold capacity, resource counters and depleted water warning');
  await p.locator('#routine-open').click();await p.waitForSelector('#crew-card-15');await p.locator('#crew-card-1').click();
  const skill=await p.evaluate(()=>DeckRoster.stats(DeckDemo.sim.crew[1])[1]);
  assert.match(await p.locator('#crew-detail').textContent(),/马星/);
  assert.match(await p.locator('#crew-detail').textContent(),new RegExp('战斗\\s*'+skill+'\\s*/\\s*100'));
  assert.match(await p.locator('#crew-summary').textContent(),/16\s*\/\s*16/);await shot('crew');await p.locator('#routine-panel-header button').click();
  await p.locator('#map-open').click();assert.ok(await p.locator('#chart-target').isVisible());
  assert.match(await p.locator('#chart-weather').textContent(),/节/);assert.ok(await p.locator('#chart').isVisible());
  await shot('map');await p.locator('#chart-close').click();
  report.checks.push('crew strength, individual ability, live island chart, forecast and current course');
  await openHelm();assert.equal(await p.evaluate(()=>DeckDemo.routine.lighting),'auto');await p.locator('[data-lighting="on"]').click();await p.waitForFunction(()=>DeckDemo.routine.lamps.every(l=>l.lit));await p.locator('[data-lighting="off"]').click();await p.waitForFunction(()=>DeckDemo.routine.lamps.every(l=>!l.lit));await p.evaluate(()=>DeckDemo.life.seconds=0);await p.locator('[data-lighting="auto"]').click();await p.waitForFunction(()=>DeckDemo.routine.lamps.every(l=>l.lit));report.checks.push('on off auto lighting obeyed');
  await p.locator('#helm-toggle').click();
  await p.setViewportSize({width:390,height:844});
  await p.locator('#routine-open').click();await p.locator('#crew-card-15').click();await shot('mobile-crew');await p.locator('#routine-panel-header button').click();
  await p.locator('#map-open').click();await shot('mobile-map');await p.locator('#chart-close').click();
  await panelsClear();await p.setViewportSize({width:844,height:390});await panelsClear();await shot('landscape');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  for(const [width,height] of [[320,568],[390,844],[768,1024],[844,390],[1440,900]]){
   await p.setViewportSize({width,height});
   await panelsClear();
   const layout=await p.locator('#layers').evaluate(e=>({direction:getComputedStyle(e).flexDirection,width:e.getBoundingClientRect().width,buttons:[...e.querySelectorAll('button')].map(b=>({x:b.getBoundingClientRect().x,y:b.getBoundingClientRect().y,width:b.getBoundingClientRect().width,height:b.getBoundingClientRect().height,hit:b.contains(document.elementFromPoint(b.getBoundingClientRect().x+22,b.getBoundingClientRect().y+22))}))}));
   assert.equal(layout.direction,height>width?'column':'row');
   assert.ok(layout.buttons.every(b=>b.width>=44&&b.height>=44&&b.hit),'touch targets must remain visible and unobstructed');
   if(height>width)assert.ok(layout.width<=56,'portrait layers should occupy a narrow rail');
   for(const [label,mode] of [['1 · 底舱','2'],['2 · 生活层','1'],['3 · 甲板','0'],['4 · 全船','ship']]){
    const button=p.getByRole('button',{name:label,exact:true});await button.click();assert.equal(await p.evaluate(()=>DeckDemo.mode),mode);assert.equal(await button.getAttribute('aria-pressed'),'true');
   }
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await shot('compact-'+width+'x'+height);
  }
  report.checks.push('five viewport sizes: portrait vertical icons, horizontal landscape, touch hit targets, all layer mappings and no panel overlap');
  await p.locator('#debug-toggle').click();await p.locator('#encounter').click();
  if(await p.locator('#debug-close').isVisible())await p.locator('#debug-close').click();
  await p.waitForFunction(()=>DeckDemo.duel.active);assert.ok(!await p.locator('#bottom-nav').isVisible());
  const commands=p.locator('#maneuvers .tactical-grid [data-order]:visible');
  assert.deepEqual(await commands.evaluateAll(bs=>bs.map(b=>b.dataset.order)),['engage','ram','evade']);
  assert.ok(!await p.locator('#battery').isVisible());await p.locator('[data-order="engage"]').click();await shot('battle');
  await p.setViewportSize({width:390,height:844});await shot('mobile-battle');
  await p.locator('#tactical-toggle').click();await p.locator('#tactical-close').waitFor({state:'visible'});await shot('mobile-command');
  await p.locator('#tactical-close').click();assert.ok(!await p.locator('#tactical-more').isVisible());
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  report.checks.push('compact tactical commands replace the navigation dock only in battle and expand on demand');
  assert.deepEqual(errors,[]);report.ok=true;
 }catch(e){report.failure=e.stack;report.errors=errors;await shot('failure');throw e}
 finally{fs.writeFileSync('artifacts/hud-browser'+(process.env.HUD_URL?'-online':'')+'.json',JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
