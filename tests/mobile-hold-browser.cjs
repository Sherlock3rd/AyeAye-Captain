// Check the built game. Long-press menus are not synthesized by every headless
// browser, so also deliver the cancelable events while a real finger is down.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
const source=process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../decks.html'));
const errors=[];
async function nativeActions(locator){
 return locator.evaluate(el=>['contextmenu','selectstart','dragstart'].map(type=>
  !el.dispatchEvent(new Event(type,{bubbles:true,cancelable:true}))));
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||
  (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),
  args:['--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844},reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(45000);
  const at=s=>p.locator(s);
  async function open(query){
   const u=new URL(source);u.search=query;
   await p.goto(u.href,{waitUntil:'domcontentloaded',timeout:120000});
   if(query.includes('sandbox'))await at('#game-loading').waitFor({state:'hidden'});
  }
  const cdp=await p.context().newCDPSession(p);
  const finger=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[{...point,id:1}]:[]});
  async function point(s,rx=.5,ry=.5){
   const r=await at(s).boundingBox();assert.ok(r,s);
   return {x:r.x+r.width*rx,y:r.y+r.height*ry};
  }
  const check=async(s,blocked=true)=>assert.deepEqual(await nativeActions(at(s)),Array(3).fill(blocked),s);
  const hold=async(s,pos)=>{
   await finger('touchStart',pos);
   await p.waitForTimeout(750);
   await check(s);
   assert.equal(await p.evaluate(()=>getSelection().toString()),'');
  };
  await open('menu=crew');
  await at('#tc-stage').waitFor();
  for(const s of ['#tc-name','.tc-art','#tc-list button:first-child img','#tc-edit svg','#manual-guide'])await check(s);
  const canvas='#tc-stage',a=await point(canvas,.25);
  const before=await at(canvas).getAttribute('aria-valuenow');
  await hold(canvas,a);
  await finger('touchMove',await point(canvas,.7));await finger('touchEnd');
  assert.notEqual(await at(canvas).getAttribute('aria-valuenow'),before);
  await at('#tc-edit').tap();
  await check('#tc-input',false);
  await at('#tc-input').fill('小船长');
  assert.deepEqual(await at('#tc-input').evaluate(el=>{
   el.setSelectionRange(1,3);return [getComputedStyle(el).userSelect,el.value.slice(el.selectionStart,el.selectionEnd)];
  }),['text','船长']);
  await at('#tc-save').tap();assert.equal(await at('#tc-name').innerText(),'小船长');
  console.log('Portrait, SVG, link, hold and rotate, native name editing passed');

  await open('sandbox=1&scene=trade&place=sell&seed=327');
  const item='#trade-grid [data-stack="main:206"]';
  await at(item).waitFor();await check('#market-search',false);
  const start=await point(item,.25,.25),end=await point('#trade-counter',3.5/25,1.5/4);
  for(const cancel of [true,false]){
   await hold(item,start);
   await finger('touchMove',{x:start.x,y:start.y-17});
   await finger('touchMove',end);
   await at('#trade-hover').waitFor({timeout:8000});
   await check('#port-panel');
   await finger(cancel?'touchCancel':'touchEnd');
   await at('#trade-hover').waitFor({state:'hidden'});
   assert.equal(await at('.item-dragging,.item-source').count(),0);
   assert.equal(await at('#trade-counter .sale-piece').count(),cancel?0:1);
  }
  console.log('Long hold before and during cargo drag, cancel, release and search passed');

  await p.setViewportSize({width:844,height:390});
  await open('sandbox=1&scene=route&origin=a&seed=35');
  await check('#stage');
  await at('[data-view="0"]').tap();
  await at('#ship-interact').tap();await at('#quick-helm').tap();
  await p.evaluate(()=>DeckDemo.advance(7));
  const right='[data-turn="1"]';
  await at(right).waitFor();
  await hold(right,await point(right));
  assert.ok(await p.evaluate(()=>DeckDemo.steering.rudder>0));
  await finger('touchEnd');
  await p.waitForFunction(()=>DeckDemo.steering.rudder===0);
  console.log('Touch steering and release passed in landscape');

  const desktop=await browser.newPage();
  desktop.on('pageerror',e=>errors.push(e.message));
  await desktop.goto(String(source),{waitUntil:'domcontentloaded',timeout:120000});
  await desktop.locator('#deck-title[data-ready=true]').waitFor();
  if(await desktop.locator('#welcome-confirm').isVisible())await desktop.locator('#welcome-confirm').click();
  assert.deepEqual(await nativeActions(desktop.locator('#title-crew')),[false,false,false]);
  assert.deepEqual(errors,[]);
  console.log('Desktop default menu preserved, no page errors');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
