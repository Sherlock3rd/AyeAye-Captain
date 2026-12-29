/* Exercise both new interiors from the same direct rehearsal links as the
 * scene selector, with touch input, keyboard controls and narrow layouts. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const dir='artifacts/dive-sites';
fs.mkdirSync(dir,{recursive:true});
async function play(browser,id){
 const kind=id.split('-')[0],p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
 const errors=[];p.setDefaultTimeout(15000);
 p.on('pageerror',e=>errors.push(e.message));
 const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
 url.search='sandbox=1&seed=171&scene='+kind+'&place='+id;
 const tap=selector=>p.locator(selector).tap();
 const shot=label=>p.screenshot({path:dir+'/'+id+'-'+label+'.png'});
 const step=seconds=>p.evaluate(t=>DeckDemo.advance(t),seconds);
 const state=()=>p.evaluate(()=>{
  const d=DeckDemo,s=d.dive.state;
  return {phase:s.phase,site:s.site.id,area:s.area,room:s.room,air:s.o2,haul:s.haul.map(q=>q.id),
   progress:s.survey.progress,need:s.survey.need,ready:d.ports.expeditions.ready(s.site.id),
   registered:d.journal.passage.state.salvage[s.site.id]||[],section:s.puzzle?.mode};
 });
 async function layout(width,height){
  await p.setViewportSize({width,height});await step(.05);
  const issues=await p.evaluate(()=>{
   const visible=sel=>Array.from(document.querySelectorAll(sel)).filter(el=>el.getClientRects().length);
   const bounds=el=>el.getBoundingClientRect();
   const issues=[],items=visible('#dive-air,#dive-pack,#dive-controls button,#dive-rooms,#dive-puzzle,#dive-stick,#dive-alert');
   for(const [i,el] of items.entries()){
    const r=bounds(el);
    if(r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1)issues.push('outside '+el.id);
    for(const other of items.slice(i+1)){
     const b=bounds(other);
     if(r.left<b.right-1&&r.right>b.left+1&&r.top<b.bottom-1&&r.bottom>b.top+1)issues.push(el.id+' overlaps '+other.id);
    }
   }
   for(const b of visible('#dive-hud button')){
    const r=bounds(b);
    for(const c of b.children){
     if(!c.getClientRects().length)continue;
     const v=bounds(c);
     if(v.left<r.left-1||v.right>r.right+1||v.top<r.top-1||v.bottom>r.bottom+1)issues.push('overflow '+b.outerHTML.slice(0,65));
    }
   }
   return issues;
  });
  await shot(width+'x'+height);
  assert.deepEqual(issues,[],id+' '+width+'x'+height+' '+JSON.stringify(issues));
 }
 try{
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
  await p.waitForFunction(()=>window.DeckDemo);
  await p.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
  assert.equal((await state()).site,id);await tap('#dive-collect');await step(6.5);
  assert.equal((await state()).area,kind==='wreck'?'cabin':'puzzle');
  assert.deepEqual((await state()).haul,[]);
  if(kind==='wreck')await tap('[data-room="captain"]');
  for(const [w,h] of [[320,523],[320,568],[844,345],[1366,768],[390,844]])await layout(w,h);
  await tap('#dive-pause');const paused=await state();await step(17);assert.deepEqual(await state(),paused);
  await tap('#dive-resume');
  if(kind==='wreck'){
   for(const key of ['sickbay','gun','cargo','captain']){
    await tap('[data-room="'+key+'"]');await step(.15);assert.equal((await state()).room,key);
    await shot(key);
   }
   await tap('#dive-collect');await step(5);assert.deepEqual((await state()).haul,[6]);
   await tap('#dive-leave');assert.equal((await state()).area,'sea');
  }else{
   const reading=await p.locator('.rubbing span').allTextContents(),mode=(await state()).section;
   const press=async i=>{await tap('[data-seal="'+i+'"]');await step(.09);};
   const symbol=i=>p.locator('[data-seal="'+i+'"] b').textContent();
   if(mode==='dial'){
    for(let i=0;i<3;i++)for(let n=0;n<2&&!(await symbol(i)).includes(reading[i]);n++)await press(i);
   }else{
    if(mode==='reverse')reading.reverse();
    const moves=reading.map(x=>['日','月','星'].indexOf(x));
    await press((moves[0]+1)%3);
    assert.equal((await state()).progress,0);assert.match(await p.locator('.seal-feedback').innerText(),/顺序不对/);
    for(const i of moves)await press(i);
   }
   assert.equal((await state()).area,'sea');assert.deepEqual((await state()).haul.sort((a,b)=>a-b),[1,6,10]);
  }
  const found=await state();assert.equal(found.progress,found.need);assert.equal(found.ready,false);
  assert.deepEqual(found.registered,[]);
  await tap('#dive-return');await step(13);
  const report=await state();assert.equal(report.phase,'summary');assert.ok(report.ready);
  await tap('#dive-finish');assert.equal((await state()).phase,'idle');
  assert.deepEqual(errors,[]);console.log(id,'5 layouts, touch, pause, marked find and settlement passed',report.registered);
 }catch(e){await shot('failure').catch(()=>{});console.error(errors,await state().catch(()=>null));throw e;}
 finally{await p.close()}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{for(const id of ['wreck-1','ruin-1','ruin-2'])await play(browser,id)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
