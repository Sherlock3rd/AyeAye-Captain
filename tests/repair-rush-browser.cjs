const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),args:['--enable-unsafe-swiftshader']});
 try{
 for(const mobile of [false,true]){
  const p=await browser.newPage({viewport:mobile?{width:393,height:852}:{width:1280,height:760},isMobile:mobile,hasTouch:mobile});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve(__dirname,'../decks.html')).href+'?sandbox=1&scene=battle&drill=both&seed=171',{timeout:90000});
  await p.waitForFunction(()=>window.DeckDemo?.duel?.active);
  await p.locator('#game-loading').waitFor({state:'hidden',timeout:90000});
  const step=t=>p.evaluate(t=>DeckDemo.advance(t),t);
  await p.evaluate(()=>{
   const d=DeckDemo;
   if(!d.paused)document.querySelector('#pause').click();
   d.duel.practice=true;d.life.scale=0;
   document.querySelector('#engage-order').click();
   d.advance(1.7);d.clearSpeech();
  });
  assert.ok(await p.locator('#full-speed-order').isHidden());
  await p.keyboard.press('y');assert.equal(await p.evaluate(()=>DeckDemo.duel.fullSpeed),undefined);
  const rush=p.locator('#rush-order'),shot=key=>p.screenshot({path:path.resolve(__dirname,'../artifacts/rush-'+(mobile?'mobile-':'')+key+'.png')});
  if(mobile){
   await p.locator('#tactical-toggle').tap();
   await p.locator('#tactical-more').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
  }
  assert.ok(await rush.isVisible());
  const origin=await rush.boundingBox();
  await shot('ready');
  if(mobile)await rush.tap();else await p.keyboard.press('t');
  await step(.55);
  await shot('start');
  assert.equal(await p.locator('#tactical-more').isVisible(),mobile);
  assert.deepEqual(await rush.boundingBox(),origin);
  assert.ok(await rush.isDisabled());assert.match(await rush.textContent(),/维修中/);
  assert.match(await rush.textContent(),/冷却 60s/);
  assert.equal(await p.locator('[data-order=cover]').count(),0);
  assert.ok(await p.evaluate(()=>DeckDemo.log.some(e=>e.kind==='rush')&&DeckDemo.world.root.getObjectByName('High-speed repair').visible));
  assert.equal(await p.evaluate(()=>DeckDemo.duel.auto),!mobile);
  await step(2);await shot('active');
  await step(8);
  assert.equal(await p.locator('#tactical-more').isVisible(),mobile);
  assert.deepEqual(await rush.boundingBox(),origin);
  await shot('cooldown');assert.match(await rush.textContent(),/冷却 50s/);
  // Open or closed, the drawer stays where the player left it. In the
  // browser, the combat stat can differ from the legacy aim field.
  if(!mobile)await p.keyboard.press('k');
  assert.ok(await p.evaluate(()=>DeckDemo.duel.silent));
  if(mobile)await p.locator('#ammo-rack [data-order=fireball]').tap();
  else{
   for(const [key,ammo] of [['o','chain'],['u','solid'],['i','fireball']]){
    await p.keyboard.press(key);await step(1.8);
    assert.equal(await p.evaluate(()=>DeckDemo.orders.ammo),ammo);
    assert.ok(await p.locator('#tactical-more').isHidden());
   }
  }
  const ready=await p.evaluate(()=>{
   const d=DeckDemo,button=document.getElementById('salvo-trigger');
   for(let n=0;n<120&&button.disabled;n++)d.advance(.25);
   return !button.disabled&&d.orders.ammo==='fireball';
  });
  assert.ok(ready);
  if(mobile)await p.locator('#salvo-trigger').tap();else await p.keyboard.press('j');
  assert.ok(await p.evaluate(()=>{
   const shots=DeckDemo.fleet.flatMap(d=>d.shots).filter(q=>q.ours&&q.ammo==='fireball');
   return shots.length>0&&shots.every(q=>q.aim.skill===DeckRoster.stats(DeckDemo.sim.crew[q.aim.shooter])[1]);
  }));
  assert.equal(await p.locator('#tactical-more').isVisible(),mobile);
  assert.deepEqual(errors,[]);
  await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
