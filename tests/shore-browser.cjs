const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']}),page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],report={checks:[]};page.on('pageerror',e=>errors.push(e.message));
fs.mkdirSync('artifacts',{recursive:true});page.setDefaultTimeout(12000);
const tick=n=>page.evaluate(n=>DeckDemo.advance(n),n);
const press=s=>page.locator(s).click();
try{
 const url=new URL(process.env.SHORE_URL||pathToFileURL(path.resolve('decks.html')));
 url.searchParams.set('sandbox','1');url.searchParams.set('seed','327');
 await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});await page.waitForFunction(()=>window.DeckDemo);
 await page.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
 await page.evaluate(()=>{
  const d=DeckDemo;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;
  d.routine.meeting.phase='done';d.social.state.enabled=false;d.advance(20);
 });
 assert.ok(await page.locator('#shore-toolbar').isVisible());assert.ok(!await page.locator('#bottom-nav').isVisible());assert.equal(await page.evaluate(()=>DeckDemo.ports.trade('water',1)),false);
 assert.ok(await page.evaluate(()=>DeckDemo.sim.crew.filter(c=>c.portAway).length>5));assert.ok(await page.evaluate(()=>[1,3,4].every(id=>!DeckDemo.sim.crew[id].portAway)));report.checks.push('港口专用 UI、远程交易拒绝、上岸与留守分流');
 async function go(id){await page.locator('#shore-go-'+id).click();assert.ok(!await page.locator('#port-panel').isVisible());await tick(35);assert.ok(await page.locator('#port-panel').isVisible());assert.ok(await page.evaluate(k=>DeckDemo.shore.canUse(k),id));await press(id==='board'?'#port-choice-expeditions':'#port-choice-service');}
 async function close(){await page.locator('#port-close').click();}
 await page.screenshot({path:'artifacts/v025-harbor.png'});
 await go('market');await require('./stall-visit.cjs')(page,'sailor',false);const before=await page.evaluate(()=>({gold:DeckDemo.ports.state.gold,water:DeckDemo.life.stock.water}));await press('[data-good=water]');await press('#trade-auto');await press('#cart-confirm');assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),before.gold-128);assert.equal(await page.evaluate(()=>DeckDemo.life.stock.water),before.water+64);assert.ok(!await page.locator('#port-tabs').isVisible());await close();report.checks.push('船长实际沿路抵达集市，买卖守恒，无跨地点服务标签');
 await go('crew');await page.evaluate(()=>{DeckDemo.ports.state.gold=0;DeckDemo.life.day++;DeckDemo.ports.update();DeckDemo.portView.render()});const debt=await page.evaluate(()=>DeckDemo.ports.debt());assert.ok(debt>0);assert.equal(await page.evaluate(()=>DeckDemo.ports.personnel(8,false)),false);await page.evaluate(()=>{DeckDemo.ports.state.gold=1000;DeckDemo.portView.render()});await page.locator('#pay-wages').click();assert.equal(await page.evaluate(()=>DeckDemo.ports.debt()),0);assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),1000-debt);await page.evaluate(()=>DeckDemo.ports.update());assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),1000-debt);await page.locator('#candidate-8').click();await page.locator('#personnel-8').click();await page.locator('#personnel-confirm').click();assert.ok(await page.evaluate(()=>DeckDemo.sim.crew[8].ashore));await page.locator('#personnel-8').click();await page.locator('#personnel-confirm').click();assert.ok(!await page.evaluate(()=>DeckDemo.sim.crew[8].ashore));await page.screenshot({path:'artifacts/v025-payroll.png'});await close();report.checks.push('工资自动计提、欠薪不透支、补发幂等、欠薪禁止解雇、重新雇佣');
 await go('board');
 await press('[data-branch="a>island-4"]');
 await press('[data-accept-site=ruin-1]');await press('[data-branch="a>b"]');
 await press('.survey-jump');
 await page.locator('#survey-contracts .contract-note').filter({hasText:/铁湾港.*绿脊岛.*1 份/}).waitFor({state:'visible'});
 await press('#accept-cargo');assert.equal(await page.evaluate(()=>DeckDemo.ports.state.mission.sealed),10);
 await press('[data-branch="a>b"]');
 assert.equal(await page.locator('[data-branch="a>island-4"]').count(),0);
 assert.match(await page.locator('#survey-feedback').innerText(),/已接.*铁湾港.*绿脊岛.*1 份/);
 await press('[data-accept-site=wreck-0]');await press('#survey-close');await press('#port-choice-leave');
 await go('yard');await press('[data-refit-key=pumps]');assert.equal(await page.evaluate(()=>DeckDemo.ports.state.upgrades.pumps),0);await press('#refit-upgrade');assert.equal(await page.evaluate(()=>DeckDemo.ports.state.upgrades.pumps),1);await close();report.checks.push('地点委托与船厂改造');
 for(const size of [{width:390,height:844},{width:320,height:740},{width:844,height:390}]){await page.setViewportSize(size);await page.evaluate(()=>DeckDemo.advance(.1));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.ok(await page.locator('#shore-go-market').isVisible());await page.screenshot({path:'artifacts/v025-shore-'+size.width+'.png'});}
 await page.setViewportSize({width:1440,height:900});await page.locator('#shore-recall').click();assert.equal(await page.evaluate(()=>DeckDemo.ports.state.docked),'a');await tick(95);assert.equal(await page.evaluate(()=>DeckDemo.ports.state.docked),null);assert.ok(await page.evaluate(()=>DeckDemo.sim.crew.every(c=>!c.portAway)));assert.ok(await page.locator('#bottom-nav').isVisible());report.checks.push('三种窄屏无溢出，鸣钟召回全员后起航并恢复航海 UI');
 await press('#journal-open');await press('#journal-tab-mission');
 assert.match(await page.locator('#journal-route-note').innerText(),/铁湾港.*绿脊岛.*1 份/);
 assert.match(await page.locator('#journal-site-ruin-1').innerText(),/晨潮港 → 绿脊岛/);
 await press('#journal-abandon-cargo');await press('#journal-abandon-cargo');
 assert.equal(await page.locator('#journal-route-note').count(),0);
 assert.equal(await page.locator('.journal-survey').count(),2);
 await press('#captain-log-close');await press('#map-open');
 assert.equal(await page.locator('[data-route=ruin-1][data-commission=true]').count(),1);
 assert.equal(await page.locator('[data-route=wreck-0][data-commission=true]').count(),1);
 await press('[data-route=b]');
 report.checks.push('跨航道委托保留，日志说明绕行，解约后两条航道恢复');
 // Keep this leg focused on the pilot. harbors-gameplay covers pursuit.
 await page.evaluate(()=>{
  const d=DeckDemo,r=d.journal.passage;r.state.leg.spawned=r.active().enemies;
  r.state.leg.kraken=false;r.state.leg.giant=false;d.voyage.skeletonWait=600;
  d.advance(300);if(!d.ports.dock())throw Error('Iron Bay refused docking: '+d.ports.state.message+' · '+d.ports.state.phase);
  d.advance(420);
 });
 await page.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
 await page.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning);
 assert.equal(await page.evaluate(()=>DeckDemo.ports.state.docked),'b');await go('market');await close();
 await go('yard');await press('[data-refit-key=pumps]');
 assert.equal(await page.evaluate(()=>DeckDemo.ports.state.upgrades.pumps),1);
 assert.match(await page.locator('#refit-detail').innerText(),/20%.*40%/s);await close();
 await page.screenshot({path:'artifacts/v025-ironbay.png'});report.checks.push('第二港靠泊与地点交互');assert.deepEqual(errors,[]);report.ok=true;
}catch(e){await page.screenshot({path:'artifacts/v053-port-access-error.png'}).catch(()=>{});throw e;}
finally{report.errors=errors;fs.writeFileSync('artifacts/v025-browser.json',JSON.stringify(report,null,2));await browser.close();}console.log(JSON.stringify(report));})().catch(e=>{console.error(e);process.exitCode=1});
