// Run node tests/build-player-demo.cjs after building the game.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const base=pathToFileURL(path.resolve(__dirname,'../artifacts/player-preview/decks.html')).href;
const directory=path.resolve('artifacts/player-mail');
const check=fs.readFileSync(path.resolve(__dirname,'../decks.html'),'utf8');
for(const snippet of ['DeckMailDemo','sailor@example.invalid','mail-verify'])assert.equal(check.includes(snippet),false);
fs.mkdirSync(directory,{recursive:true});
async function run(browser){
 const errors=[],network=[];
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,offline:true});
 const page=await context.newPage(),$=id=>page.locator('#'+id);
 page.setDefaultTimeout(25000);
 page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
 page.on('pageerror',e=>errors.push(e.message));
 const shot=tag=>page.screenshot({path:path.join(directory,tag+'.png')});
 const open=async extra=>{
  await page.goto(base+'?menu=profile&mailDemo=1'+extra,{waitUntil:'domcontentloaded',timeout:90000});
  await $('settings-player').waitFor();
  assert.equal(await $('profile-mode').textContent(),'本机游客');
  assert.equal(await $('mail-address').textContent(),'sailor@example.invalid');
 };
 try{
  await open('');
  const initial=await page.evaluate(()=>{localStorage.setItem(DeckCheckpoint.KEY,'demo-unchanged');return JSON.stringify(localStorage)});
  await shot('guest');
  await $('mail-send').tap();
  assert.ok(await $('mail-send').isDisabled());
  const code=(await $('mail-hint').textContent()).match(/[0-9]{6}/)[0];
  for(const [width,height] of [[320,568],[568,320],[844,390],[390,844],[1440,900]]){
   await page.setViewportSize({width,height});
   await $('mail-code').scrollIntoViewIfNeeded();
   assert.ok(await $('mail-code').evaluate(i=>i.clientWidth>=88));
   assert.ok(await page.locator('.st-scroll').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
   assert.ok(await $('mail-hint').evaluate(n=>n.getBoundingClientRect().bottom<=n.closest('.st-scroll').getBoundingClientRect().bottom+1));
   await shot('code-'+width);
  }
  await page.setViewportSize({width:390,height:844});
  await $('mail-code').fill('000000');
  await page.locator('#mail-verify button').tap();
  assert.match(await $('mail-result').textContent(),/有误/);
  await $('mail-code').fill(code);await $('mail-code').press('Enter');
  assert.match(await $('profile-mode').textContent(),/已登录/);
  assert.equal(await $('mail-hint').textContent(),'');
  await shot('verified');
  await $('settings-close').tap();await $('title-profile').tap();
  assert.ok(await $('mail-exit').isVisible());await $('mail-exit').tap();
  assert.equal(await $('profile-mode').textContent(),'本机游客');
  assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)),initial);
  console.log('PASS immutable test inbox, invalid code, login, logout, exact local storage preservation and 5 layouts');
  for(const quota of ['daily','total','last']){
   await open('&quota='+quota);
   if(quota==='last')await $('mail-send').tap();
   assert.ok(await $('mail-send').isDisabled());
   const hint=await $('mail-hint').textContent();
   assert.match(hint,quota==='total'?/累计免费额度/:/今日免费额度/);
   await shot('quota-'+quota);
   if(quota==='last'){
    await $('mail-code').fill(hint.match(/[0-9]{6}/)[0]);
    await page.locator('#mail-verify button').tap();
    assert.ok(await $('mail-exit').isVisible());
   }
   console.log('PASS quota',quota);
  }
  await open('');assert.equal(await $('mail-verify').isVisible(),false);
  await $('settings-close').tap();await $('title-new').tap();
  await $('title-confirm').waitFor();
  assert.equal(await page.locator('.captain-choice input[type=text]').count(),0);
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log('PASS no network, refresh returns to guest, no login gate');
 }catch(e){await shot('error');throw e;}finally{await context.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{await run(browser);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
