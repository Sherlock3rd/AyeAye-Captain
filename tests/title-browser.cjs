// Exercise the normal home page (including upgrades from a real departure).
// All localStorage operations are restricted to disposable browser profiles.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const url=process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')).href;
const out=path.resolve(process.env.MENU_OUT||'artifacts/title');
const old=fs.readFileSync(path.join(__dirname,'fixtures/fte-departure.json'),'utf8');
fs.mkdirSync(out,{recursive:true});
async function check(browser,mobile){
 const width=mobile?390:1440,height=mobile?844:900;
 const ctx=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile});
 const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(40000);
 const el=s=>p.locator(s);
 const hit=s=>mobile?el(s).tap():el(s).click();
 const shot=tag=>p.screenshot({path:path.join(out,tag+'-'+width+'.png')});
 const saved=()=>p.evaluate(()=>localStorage.getItem(DeckCheckpoint.KEY));
 const opened=async()=>{
  await p.waitForFunction(()=>window.DeckDemo&&!window.DeckLoading.opening);
  assert.ok(await el('#deck-title').isHidden());
 };
 const title=async()=>{
  await el('#deck-title[data-ready=true]').waitFor();
  if(await p.locator('#welcome-confirm').isVisible())await p.locator('#welcome-confirm').click();
  await p.evaluate(()=>document.querySelector('.title-art').decode());
  assert.equal(await p.evaluate(()=>!!window.DeckDemo),false);
 };
 const load=async()=>{await p.goto(url,{waitUntil:'domcontentloaded',timeout:150000});await title();};
 try{
  await load();assert.equal(await saved(),null);
  assert.equal(await el('.title-choice').count(),5);
  assert.ok(await el('#title-continue').isDisabled());
  await shot('menu');
  for(const [w,h] of (mobile?[[320,568],[568,320],[844,390],[width,height]]:[[width,height]])){
   await p.setViewportSize({width:w,height:h});
   await p.waitForFunction(w=>innerWidth===w,w);
   const fits=await el('.title-choice').evaluateAll(arr=>arr.every(b=>{
    const r=b.getBoundingClientRect();
    return r.height>=47.9&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&
     b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
   }));
   assert.ok(fits,'all menu buttons reachable at '+w);
   await hit('#title-load');assert.equal(await el('.title-save').count(),0);
   await hit('#title-back');
  }
  if(!mobile){
   await p.keyboard.press('Home');await p.keyboard.press('ArrowDown');
   assert.ok(await el('#title-load:focus').count());await p.keyboard.press('Enter');
   await el('#title-back').waitFor();await p.keyboard.press('Escape');
  }
  await hit('#title-crew');await hit('#tc-edit');
  await el('#tc-input').fill('海风');await hit('#tc-save');await hit('#tc-back');
  await hit('#title-new');await hit('#title-confirm');await opened();
  assert.equal(await p.evaluate(()=>DeckDemo.fte.state.stage),'intro');
  assert.equal(await p.evaluate(()=>DeckDemo.sim.crew[6].name),'海风');
  assert.equal(await saved(),null);
  await p.evaluate(s=>localStorage.setItem(DeckCheckpoint.KEY,s),old);await load();
  assert.equal(await saved(),old);assert.ok(await el('#title-continue.picked').count());
  await hit('#title-new');await hit('#title-back');assert.equal(await saved(),old);
  await hit('#title-continue');await opened();
  assert.deepEqual(await p.evaluate(()=>[DeckDemo.ports.state.gold,DeckDemo.sim.crew[6].name]),[900,'海风']);
  assert.equal(await p.evaluate(()=>{
   const d=DeckDemo;d.ports.state.gold=1012;return d.checkpoint.save('a');
  }),true);
  assert.equal(JSON.parse(await saved()).data.ports.gold,1012);
  if(!await el('#help').isVisible())await hit('#debug-toggle');
  await hit('#help');await hit('#title-home');await hit('#title-stay');
  await hit('#title-home');await shot('exit');await hit('#title-exit');await title();
  await hit('#title-load');assert.equal(await el('.title-save').count(),2);
  assert.match(await el('.title-save').nth(0).innerText(),/1012 金/);
  assert.match(await el('.title-save').nth(1).innerText(),/900 金/);await shot('saves');
  await hit('.title-save:nth-child(2)');await opened();
  assert.equal(await p.evaluate(()=>DeckDemo.ports.state.gold),900);
  await load();await hit('#title-new');await shot('restart');await hit('#title-confirm');await opened();
  assert.equal(await p.evaluate(()=>DeckDemo.fte.state.stage),'intro');
  assert.equal(await saved(),null);
  await load();await hit('#title-load');
  assert.equal(await el('.title-save').count(),2);await hit('#title-back');
  await p.evaluate(()=>localStorage.setItem(DeckCheckpoint.KEY,'broken'));
  await load();assert.match(await el('#title-note').innerText(),/无法读取/);
  await hit('#title-new');assert.match(await el('.title-intro').innerText(),/无法读取/);
  await hit('#title-back');assert.equal(await saved(),'broken');
  await hit('#title-continue');await opened();
  assert.equal(await p.evaluate(()=>DeckDemo.ports.state.gold),900);
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem(DeckCheckpoint.RECOVERY_KEY)).raw),'broken');
  assert.deepEqual(errors,[]);
  console.log(width,'menu, edit, new, continue, historical save, manual, damage recovery OK');
 }catch(e){
  console.error(width,p.url(),errors);
  await shot('failed').catch(()=>{});throw e;
 }finally{await ctx.close()}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{for(const mobile of [false,true])await check(browser,mobile)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
