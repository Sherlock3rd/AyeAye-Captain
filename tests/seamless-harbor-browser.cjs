const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{
 fs.mkdirSync('artifacts',{recursive:true});
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']}),page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],report={checks:[]};page.on('pageerror',e=>errors.push(e.message));
 const snap=()=>page.evaluate(()=>({phase:DeckDemo.ports.state.phase,docked:DeckDemo.ports.state.docked,speed:DeckDemo.sailing.speed,anchor:DeckDemo.sailing.anchored,sail:DeckDemo.sailing.sail,north:DeckDemo.sailing.north,east:DeckDemo.sailing.east,away:DeckDemo.sim.crew.filter(c=>c.portAway).length,order:DeckDemo.orders,contacts:DeckDemo.channel?.contacts}));
 async function advance(n){await page.evaluate(n=>DeckDemo.advance(n),n);}
 async function until(phase,limit=120){for(let t=0;t<limit;t+=2){if((await snap()).phase===phase)return;await advance(2);}throw Error('phase timeout '+phase+' '+JSON.stringify(await snap()));}
 try{
  await page.goto(process.env.HARBOR_URL||pathToFileURL(path.resolve('decks.html')).href);await page.waitForFunction(()=>window.DeckDemo);await advance(18);
  for(let i=0;i<12;i++){await page.waitForTimeout(100);assert.ok(await page.evaluate(()=>DeckDemo.camera.projectionMatrix.elements.every(Number.isFinite)),'transition matrix must remain finite');}
  const models=await page.evaluate(()=>DeckDemo.islandsView.entries.map(e=>e.g.uuid));
  assert.equal((await snap()).docked,'a');assert.ok(await page.locator('#shore-toolbar').isVisible());assert.ok(!await page.locator('#port-open').isVisible());
  await page.screenshot({path:'artifacts/v027-harbor.png'});
  const base=await page.evaluate(()=>({...DeckDemo.shoreView.orbit}));await page.mouse.move(800,350);await page.mouse.wheel(0,-180);assert.ok(await page.evaluate(b=>DeckDemo.shoreView.orbit.zoom>b.zoom,base));
  await page.mouse.move(800,350);await page.mouse.down();await page.mouse.move(950,390,{steps:12});await page.mouse.up();assert.notEqual(await page.evaluate(()=>DeckDemo.shoreView.orbit.yaw),base.yaw);await page.locator('#shore-camera').click();
  report.checks.push('同一岛屿模型、岛心旋转、镜头高度及缩放');
  await page.locator('#shore-places summary').click();await page.locator('#shore-go-market').click();await advance(20);assert.ok(await page.locator('#port-panel').isVisible());await page.locator('#buy-water-1').click();await page.locator('#port-close').click();
  for(const size of [{width:390,height:844},{width:320,height:740},{width:844,height:390}]){await page.setViewportSize(size);await page.waitForTimeout(100);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.ok(await page.locator('#shore-recall').isVisible());await page.screenshot({path:'artifacts/v027-harbor-'+size.width+'.png'});}
  await page.setViewportSize({width:1440,height:900});await page.locator('#shore-recall').click();assert.equal((await snap()).docked,'a');await until('awaiting');
  const waiting=await snap();assert.equal(waiting.away,0);assert.equal(waiting.anchor,false);assert.equal(waiting.sail,0);await advance(45);const held=await snap();assert.equal(held.phase,'awaiting');assert.equal(held.north,waiting.north);assert.equal(held.east,waiting.east);assert.equal(held.sail,0);
  report.checks.push('召回全员 → 实际绞盘收锚 → 不自动升帆，原位等待船长');
  await page.locator('#harbor-badge').click();await page.locator('[data-route=fishing]').click();await advance(40);assert.equal((await snap()).phase,'sailing');assert.ok((await snap()).sail>0);report.checks.push('选定航点才扬帆航行');
  // Controlled approach setup isolates the harbor procedure from random sea encounters.
  await page.evaluate(()=>{const d=DeckDemo;d.journal.cancel();for(const i of [1,2,3]){Object.assign(d.sailing,DeckPassage.stages[i][0]);d.ports.update();}Object.assign(d.sailing,{north:7200,east:4000,speed:0,sail:0,targetSail:0});});await advance(.1);
  assert.ok(await page.locator('#harbor-badge').isVisible());await page.locator('#harbor-badge').click();assert.ok(['approaching','berthing'].includes((await snap()).phase));assert.equal((await snap()).docked,null);assert.ok((await snap()).east<4300);
  await until('moored',240);assert.equal((await snap()).docked,'b');assert.equal((await snap()).anchor,true);await advance(18);assert.ok((await snap()).away>5);
  for(let i=0;i<12;i++){await page.waitForTimeout(100);assert.ok(await page.evaluate(()=>DeckDemo.camera.projectionMatrix.elements.every(Number.isFinite)));}
  assert.deepEqual(await page.evaluate(()=>DeckDemo.islandsView.entries.map(e=>e.g.uuid)),models,'must reuse the same world models');
  await page.screenshot({path:'artifacts/v027-ironbay.png'});report.checks.push('临近港口按钮 → 自动驶抵 → 靠齐泊位 → 实际抛锚 → 船员下船，跨状态复用同一模型');
  await page.locator('#shore-recall').click();await until('awaiting');
  assert.ok(await page.evaluate(()=>{const d=DeckDemo;return !d.journal.select(DeckWorld.targets.fish)&&d.journal.select(DeckPassage.world(7800,1100));}));await advance(60);assert.ok(!await page.locator('#harbor-badge').isVisible());assert.ok(!await page.locator('#port-open').isVisible());report.checks.push('离港远海隐藏停靠及常驻港口委托入口');
  assert.deepEqual(errors,[]);report.ok=true;
 }finally{report.errors=errors;fs.writeFileSync('artifacts/v027-browser.json',JSON.stringify(report,null,2));await browser.close();}
 console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1});
