/* From a fresh browser profile. No connection to the player's account. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const source=process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')).href;
const dir=path.resolve(process.env.CREW_TITLE_OUT||'artifacts/title-crew');
fs.mkdirSync(dir,{recursive:true});
const errors=[],runs=[];
const mobile=[[390,844],[320,568],[568,320],[844,390]];
async function run(browser,touch){
 const ctx=await browser.newContext({isMobile:touch,hasTouch:touch,offline:source.startsWith('file:'),viewport:{width:touch?390:1440,height:touch?844:900}});
 const p=await ctx.newPage(),el=selector=>p.locator(selector);
 const press=async s=>{
  if(!touch)return el(s).click();
  await el(s).tap();
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 };
 const shot=name=>p.screenshot({path:path.join(dir,name+'.png'),animations:'disabled'});
 const name=()=>el('#tc-name').innerText();
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(45000);
 async function open(){
  await el('#deck-title[data-ready=true]').waitFor();
  if(await p.locator('#welcome-confirm').isVisible())await p.locator('#welcome-confirm').click();
  await press('#title-crew');
  await el('#tc-stage').waitFor();
  await p.waitForFunction(()=>document.querySelector('#tc-stage').clientHeight>35);
  assert.ok(await el('#tc-stage').evaluate(c=>!c.hidden&&!!c.getContext('webgl2')));
  assert.equal(await el('#tc-list button').count(),16);
  assert.equal(await p.evaluate(()=>!!window.DeckDemo),false);
 }
 async function checkScreen(width,height){
  await p.setViewportSize({width,height});
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await p.evaluate(()=>document.querySelector('.tc-art').decode());
  const audit=await p.evaluate(()=>{
   const read=sel=>{
    const el=document.querySelector(sel),r=el.getBoundingClientRect();
    return {sel,x:r.left,y:r.top,w:r.width,h:r.height,right:r.right,bottom:r.bottom,
     clickable:el.contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5))};
   };
   return {
    controls:['#tc-back','#tc-edit','#tc-prev','#tc-next','#tc-list button[aria-pressed=true]','#tc-stage'].map(read),
    portrait:read('.tc-art'),
    overflow:document.body.scrollWidth-innerWidth,
    canvas:document.querySelector('#tc-stage').width
   };
  });
  assert.ok(audit.canvas>90&&audit.portrait.h>100&&audit.portrait.w>100&&audit.overflow<=0,JSON.stringify(audit));
  for(const r of audit.controls){
   assert.ok(r.clickable&&r.w>=43&&r.h>=43&&r.x>=-1&&r.y>=-1&&r.right<=width+2&&r.bottom<=height+2,JSON.stringify(r));
  }
  runs.push({width,height,audit});
  await shot('roster-'+width);
 }
 async function edit(value){
  await press('#tc-edit');await el('#tc-input').fill(value);await press('#tc-save');
 }
 try{
  await p.goto(source,{waitUntil:'domcontentloaded',timeout:100000});
  await open();
  assert.equal(await name(),'杰克');
  if(!touch){
   await checkScreen(1440,900);
   const displayed=new Set();
   for(let i=0;i<16;i++){
    const info=await p.evaluate(async()=>{
     const card=document.querySelector('#tc-list [aria-pressed=true]'),id=Number(card.dataset.tcId);
     const img=document.querySelector('.tc-art');
     await img.decode();
     return {id,ok:img.src===DeckCharacterArt.urls[DeckCast[id]],pixels:img.naturalWidth,
      same:document.querySelector('#tc-name').textContent===DeckCrewNames.name(id)};
    });
    assert.ok(info.ok&&info.same&&info.pixels>0,JSON.stringify(info));
    displayed.add(info.id);
    if(info.id===14)await shot('sixin');
    await press('#tc-next');
   }
   assert.equal(displayed.size,16);assert.equal(await name(),'杰克');
   await p.keyboard.press('ArrowLeft');assert.equal(await name(),'隼尾');
   await p.keyboard.press('Home');assert.equal(await name(),'杰克');
   const stage=el('#tc-stage'),b=await stage.boundingBox(),initial=await stage.getAttribute('aria-valuenow');
   await p.mouse.move(b.x+b.width*.4,b.y+b.height/2);await p.mouse.down();
   await p.mouse.move(b.x+b.width*.7,b.y+b.height/2,{steps:4});await p.mouse.up();
   assert.notEqual(await stage.getAttribute('aria-valuenow'),initial);
   await stage.focus();await p.keyboard.press('Home');
   assert.equal(await stage.getAttribute('aria-valuenow'),'0');
   await p.keyboard.press('ArrowRight');assert.equal(await stage.getAttribute('aria-valuenow'),'15');
   await press('[data-tc-id="7"]');assert.equal(await name(),'吉布斯');
   await press('#tc-prev');assert.equal(await name(),'杰克');
   await press('#tc-edit');await el('#tc-input').fill('新名字');await p.keyboard.press('Escape');
   await el('#tc-editor').waitFor({state:'hidden'});assert.equal(await name(),'杰克');
  }else{
   for(const dim of mobile)await checkScreen(...dim);
   await p.setViewportSize({width:390,height:844});
   await press('#tc-next');assert.equal(await name(),'吉布斯');
   await press('#tc-prev');assert.equal(await name(),'杰克');
   const stage=el('#tc-stage'),s=await stage.boundingBox(),x=s.x+s.width/3,y=s.y+s.height/2;
   const initial=await stage.getAttribute('aria-valuenow'),cdp=await ctx.newCDPSession(p);
   const move=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
   await move('touchStart',[{x,y}]);await move('touchMove',[{x:x+60,y}]);
   // Hold briefly at the new heading to finish the drag without a fling.
   await p.waitForTimeout(175);await move('touchEnd',[]);
   assert.notEqual(await stage.getAttribute('aria-valuenow'),initial);
   await press('#tc-next');assert.equal(await name(),'吉布斯');
   await press('#tc-prev');assert.equal(await name(),'杰克');
  }
  await edit('吉布斯');assert.equal(await el('#tc-input').getAttribute('aria-invalid'),'true');
  assert.ok((await el('#tc-editor').boundingBox()).height<305);
  assert.ok((await el('#tc-caption').boundingBox()).height<35);
  await shot('rejected-'+(touch?'phone':'desktop'));
  for(const value of ['','<svg>','一二三四五六七八九']){
   await el('#tc-input').fill(value);await press('#tc-save');
   assert.ok(await el('#tc-editor').isVisible());assert.equal(await name(),'杰克');
  }
  await el('#tc-input').fill('北海远航见习船长');await press('#tc-save');
  assert.equal(await name(),'北海远航见习船长');
  await shot('long-'+(touch?'phone':'desktop'));
  await press('#tc-back');
  assert.equal(await el('#tc-album').count(),0);
  await p.reload({waitUntil:'domcontentloaded',timeout:100000});
  await open();assert.equal(await name(),'北海远航见习船长');
  await press('#tc-edit');await press('#tc-original');assert.equal(await name(),'杰克');
  assert.equal(await p.evaluate(()=>!!window.DeckDemo),false);
  if(touch)await press('#tc-back');else await p.keyboard.press('Escape');
  await el('#title-crew').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS',touch?'touch':'desktop');
 }catch(err){await shot('failure-'+(touch?'phone':'desktop')).catch(()=>{});console.log(errors);throw err}
 finally{await ctx.close()}
}
(async()=>{
 const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(chrome)?chrome:undefined,args:['--enable-unsafe-swiftshader']});
 try{
  await run(browser,false);await run(browser,true);
  fs.writeFileSync(path.join(dir,'checks.json'),JSON.stringify({runs,errors},null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
