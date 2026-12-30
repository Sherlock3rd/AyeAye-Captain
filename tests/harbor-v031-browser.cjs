const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']}),page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],report={checks:[]};page.on('pageerror',e=>errors.push(e.message));
const tick=n=>page.evaluate(n=>DeckDemo.advance(n),n),shot=async name=>page.screenshot({path:'artifacts/v031-'+name+'.png'});
try{
 const game=new URL(process.env.HARBOR_URL||require('url').pathToFileURL(path.resolve('decks.html')));game.searchParams.set('sandbox','1');game.searchParams.set('seed','171');await page.goto(game.href,{timeout:120000,waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.DeckDemo);await page.locator('#game-loading').waitFor({state:'hidden'});await page.evaluate(()=>{const d=DeckDemo;d.life.scale=0;d.voyage.chance=0;d.routine.illnessChance=d.routine.fallChance=0;d.routine.meeting.phase='done';});await tick(35);await page.waitForTimeout(600);
 assert.ok(await page.locator('#ship-time').isVisible());assert.ok(await page.locator('#hud-weather').isVisible());assert.ok(await page.locator('#shore-captain-marker').isVisible());assert.equal(await page.locator('#navigation-bar').count(),1);assert.ok(await page.evaluate(()=>DeckDemo.islandsView.buildings.filter(b=>b.port==='a').every(b=>!b.open)));await shot('overview');
 // A real zoom gesture alone opens every roof, including the lighthouse.
 // Keep the wheel off the port nameplates and wait for each zoom change.
 // WebGL can render slowly while the full dock is being drawn.
 for(let i=0;i<3;i++){
  const before=await page.evaluate(()=>DeckDemo.shoreView.orbit.zoom);
  await page.mouse.move(1190,588);await page.mouse.wheel(0,-180);
  await page.waitForFunction(z=>DeckDemo.shoreView.orbit.zoom>z,before,{timeout:9000});
 }
 await page.waitForFunction(()=>DeckDemo.islandsView.buildings.filter(b=>b.port==='a').every(b=>b.open&&!b.roof.visible));
 assert.ok(await page.evaluate(()=>{const d=DeckDemo;return d.shoreView.orbit.zoom>=1.8&&d.islandsView.buildings.filter(b=>b.port==='a').length===5&&d.islandsView.buildings.filter(b=>b.port==='a').every(b=>b.open&&!b.roof.visible);}));
 await page.evaluate(()=>Object.assign(DeckDemo.shoreView.orbit,{zoom:3,panX:0,panZ:0,tilt:1.15}));await page.waitForTimeout(500);await shot('interiors');
 await page.evaluate(()=>DeckDemo.shoreView.magnify(.5));await page.waitForTimeout(200);assert.ok(await page.evaluate(()=>DeckDemo.islandsView.buildings.filter(b=>b.port==='a').every(b=>b.open)));await page.locator('#shore-camera').click();await page.waitForTimeout(300);assert.ok(await page.evaluate(()=>DeckDemo.islandsView.buildings.every(b=>!b.open)));
 report.checks.push('默认关顶、滚轮近景五栋全开、中景保留、最远重置；顶部时间天气与船长标记');
 await page.locator('#shore-go-market').click();await tick(30);assert.ok(await page.locator('#port-panel').isVisible());assert.equal(await page.evaluate(()=>DeckDemo.shore.state.actors[6].node),'marketInside');
 await page.evaluate(()=>{DeckDemo.life.stock.food=0;DeckDemo.life.stock.water=2;DeckDemo.ports.state.gold=10000;for(const k in DeckDemo.ports.state.markets.a)DeckDemo.ports.state.markets.a[k]=300;});await page.locator('#port-choice-service').click();
 await require('./stall-visit.cjs')(page,'sailor',false);
 assert.equal(await page.locator('[data-good=food]').first().getAttribute('data-level'),'empty');assert.equal(await page.locator('[data-good=water]').first().getAttribute('data-level'),'low');await shot('restock-warning');
 const before=await page.evaluate(()=>({gold:DeckDemo.ports.state.gold,cost:DeckDemo.ports.refillQuote().cost}));
 await page.locator('#port-refill').click();assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),before.gold);
 await page.locator('[data-supply=all]').click();
 assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),before.gold-before.cost);assert.equal(await page.evaluate(()=>DeckDemo.life.stock.food),32);assert.equal(await page.evaluate(()=>DeckDemo.life.stock.water),40);assert.ok(await page.locator('#port-refill').isDisabled());
 await page.evaluate(()=>{DeckDemo.life.stock.water=192;DeckDemo.portView.render(true);});
 await page.locator('[data-good=water]').first().click();await page.locator('#trade-auto').click();
 assert.equal(await page.evaluate(()=>DeckDemo.life.stock.water),192);
 await page.locator('#cart-confirm').click();assert.equal(await page.evaluate(()=>DeckDemo.life.stock.water),256);
 await page.locator('#port-close').click();
 report.checks.push('缺粮和缺水提示、补给确认后扣款一次、达标禁用和超出原淡水上限时整件购买');
 await page.evaluate(()=>Object.assign(DeckDemo.shoreView.orbit,{zoom:3,panX:145,panZ:140,tilt:1.15}));let speakers=null;
 // A two-line encounter can expire while the browser encodes a capture.
 // Read the live pair on the same frame as the visible speech bubble.
 for(let i=0;i<40&&!speakers;i++){
  await tick(1);speakers=await page.evaluate(()=>{
   const c=DeckDemo.shore.state.conversations.at(-1);
   if(!c||![...document.querySelectorAll('.shore-speech')].some(e=>e.getClientRects().length))return null;
   return {a:c.a,b:c.b,lines:c.lines,place:c.place};
  });
 }
 assert.ok(speakers,'natural crew/resident speech should be visible in an open building');
 assert.ok(speakers.a<100&&speakers.b>=100&&speakers.lines.length===2);report.conversation=speakers;
 await shot('conversation');
 assert.ok(await page.evaluate(()=>DeckDemo.shore.converse(102)));await tick(35);assert.ok(await page.locator('#shore-dialogue').isVisible());await page.locator('#shore-talk-close').click();
 for(const viewport of [{width:390,height:844},{width:320,height:568},{width:844,height:390}]){await page.setViewportSize(viewport);await page.locator('#shore-camera').click();await page.waitForTimeout(400);assert.ok(await page.locator('#ship-time').isVisible());assert.ok(await page.locator('#hud-weather').isVisible());assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot('layout-'+viewport.width);}
 report.checks.push('建筑内自然双向对白、村民与船员动作；点击岛民交谈；三种窄屏布局');
 await page.locator('#shore-recall').click();await tick(110);assert.equal(await page.evaluate(()=>DeckDemo.ports.state.phase),'awaiting');assert.ok(await page.locator('#shore-captain-marker').isHidden());assert.ok(await page.locator('#shore-building-labels').isHidden());assert.ok(await page.locator('#ship-time').isVisible());report.checks.push('室内全员召回收锚成功，离港船长高亮与建筑标识关闭');
 assert.deepEqual(errors,[]);report.ok=true;
}finally{report.errors=errors;fs.writeFileSync('artifacts/v031-browser.json',JSON.stringify(report,null,2));await browser.close();}console.log(JSON.stringify(report));})().catch(e=>{console.error(e);process.exitCode=1});
