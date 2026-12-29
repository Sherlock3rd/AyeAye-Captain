// Start with an actual departure checkpoint and use both meeting clocks.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const url=new URL(process.env.FTE_URL||pathToFileURL(path.resolve('decks.html')));
url.searchParams.set('fte','trial');url.searchParams.set('seed','35');
const out='artifacts/galley-timeout'+(process.env.FTE_URL?'-online':'');
fs.mkdirSync(out,{recursive:true});
const fixture=structuredClone(require('./fixtures/fte-departure.json'));
fixture.data.ports.missions=fixture.data.ports.missions.filter(m=>m.id==='fish');
fixture.data.ports.missions[0].firstSalvage=true;
fixture.data.fte.chartDone=true;
async function run(browser,choice,touch,anchor){
 const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1440,height:900},hasTouch:touch,isMobile:touch});
 const errors=[],shot=key=>page.screenshot({path:out+'/'+choice+'-'+key+'.png'});
 page.on('pageerror',e=>errors.push(e.message));
 const press=s=>touch?page.locator(s).tap():page.locator(s).click();
 const tick=t=>page.evaluate(t=>DeckDemo.advance(t),t);
 const state=()=>page.evaluate(()=>{
  const d=DeckDemo,m=d.routine.meeting;
  return {meeting:m.phase,decision:m.decision,remaining:m.remaining,proposal:m.event?.id,result:m.eventResult,
   anchored:d.sailing.anchored,phase:d.galley.phase,elapsed:d.galley.elapsed,done:!!d.fte.state.galleyDone,
   dialogs:[...document.querySelectorAll('dialog[open]')].map(e=>e.id)};
 });
 try{
  await page.addInitScript(file=>{
   const key='ayeaye-departure-v1-fte-trial';
   if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(file));
  },fixture);
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:180000});
  await page.waitForFunction(()=>window.DeckDemo&&document.getElementById('game-loading').hidden,null,{timeout:120000});
  await page.evaluate(()=>{if(!DeckDemo.paused)document.getElementById('pause').click()});
  await press('#shore-recall');await tick(5);await press('#harbor-badge');await press('[data-route=first-salvage]');
  await tick(20);assert.equal((await state()).meeting,'gathering');
  if(anchor){
   if(!await page.locator('[data-order=anchor]').isVisible())await press('#helm-toggle');
   await press('[data-order=anchor]');await tick(2);assert.equal((await state()).anchored,true);
  }
  for(let i=0;i<10&&(await state()).meeting==='gathering';i++)await tick(2);
  assert.equal((await state()).meeting,'open');
  let plan=null;
  if(choice!=='cards'){
   if(choice==='late')await tick((await state()).remaining-1);
   const card=page.locator('[data-policy]:enabled').first();
   plan=await card.getAttribute('data-policy');if(touch)await card.tap();else await card.click();
   await tick(0);assert.ok((await state()).proposal);
   if(choice==='reply'){await press('[data-event=no]');await tick(0);await press('#morning-close');}
  }
  if(choice!=='reply'){
   await tick((await state()).remaining-.25);
   const end=await state();assert.equal(end.meeting,'open');assert.equal(end.phase,'waiting');
   await tick(.5);
   const expired=await state();assert.equal(expired.meeting,'done');assert.equal(expired.decision,plan);
   assert.equal(expired.proposal,undefined);assert.equal(expired.result,null);
   assert.ok(await page.locator('#morning-box').isHidden());
   if(choice==='late')assert.equal(expired.phase,'cg','overdue fire follows the second timeout immediately');
  }
  if(choice==='reply'){
   const settled=await state();assert.ok(settled.result);assert.equal(settled.decision,plan);
   await tick(29.75-settled.elapsed);assert.equal((await state()).phase,'waiting');
   await tick(.5);
  }else if(choice==='proposal'){
   await press('#warehouse-open');await tick(9);
   const queued=await state();assert.equal(queued.phase,'waiting');assert.equal(queued.elapsed,30);
   await press('#warehouse-close');await tick(.1);
  }else if(choice==='cards'){
   const expired=await state();assert.ok(expired.elapsed>15&&expired.elapsed<30);
   await tick(29.75-expired.elapsed);assert.equal((await state()).phase,'waiting');
   await tick(.5);
  }
  console.log(choice,JSON.stringify(await state()));
  assert.equal((await state()).phase,'cg');assert.deepEqual((await state()).dialogs,['galley-cg']);
  assert.equal((await state()).done,false);
  assert.equal((await state()).elapsed,30);
  await shot('alarm');
  if(choice==='late')await require('./galley-flow.cjs')(page,tick,shot);
  else{await press('#galley-start');await press('#galley-skip');}
  await tick(35);assert.equal((await state()).phase,'done');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem(DeckCheckpoint.KEY)).data.fte.galleyDone),true);
  assert.deepEqual(errors,[]);console.log(choice,'passed');
 }catch(e){console.error(choice,await state().catch(()=>null),errors);await shot('failure').catch(()=>{});throw e;}
 finally{await page.close();}
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  await run(b,'cards',false,true);
  await run(b,'late',true,true);
  await run(b,'proposal',false,false);
  await run(b,'reply',true,false);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
