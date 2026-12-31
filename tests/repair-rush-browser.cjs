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
  const rush=p.locator('#rush-order'),shot=key=>p.screenshot({path:path.resolve(__dirname,'../artifacts/rush-'+(mobile?'mobile-':'')+key+'.png')});
  if(mobile)await p.locator('#tactical-toggle').tap();
  assert.ok(await rush.isVisible());
  await shot('ready');
  if(mobile)await rush.tap();else await p.keyboard.press('t');
  await step(.55);
  await shot('start');
  assert.ok(await p.locator('#tactical-more').isHidden());
  assert.ok(await rush.isDisabled());assert.match(await rush.textContent(),/维修中/);
  assert.equal(await p.locator('[data-order=cover]').count(),0);
  assert.ok(await p.evaluate(()=>DeckDemo.log.some(e=>e.kind==='rush')&&DeckDemo.world.root.getObjectByName('High-speed repair').visible));
  assert.equal(await p.evaluate(()=>DeckDemo.duel.auto),!mobile);
  await step(2);await shot('active');
  await step(8);
  if(mobile)await p.locator('#tactical-toggle').tap();
  await shot('cooldown');assert.match(await rush.textContent(),/冷却 50s/);
  assert.deepEqual(errors,[]);
  await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
