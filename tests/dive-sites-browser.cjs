/* Enter the wrecks and ruins by swimming, not by placing the diver on
 * a marker. Test seals, collision-free controls and the voyage ledger. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const dir='artifacts/dive-sites';
fs.mkdirSync(dir,{recursive:true});
async function play(browser,id){
 const kind=id.split('-')[0],p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
 const errors=[];p.setDefaultTimeout(60000);
 p.on('pageerror',e=>errors.push(e.message));
 const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
 url.search='sandbox=1&seed=171&scene='+kind+'&place='+id;
 const tap=async selector=>{
  const r=await p.locator(selector).boundingBox();assert.ok(r,selector);
  await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);await step(.01);
 };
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
   const issues=[],items=visible('#dive-air,#dive-pack,#dive-controls button,#dive-margin,#dive-puzzle,#dive-stick,#dive-alert');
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
  // A visual-viewport resize may land *after* the last game frame.
  // Simulate that second event and inspect the composited image before
  // another animation frame gets a chance to hide a cleared WebGL buffer.
  await p.evaluate(()=>window.dispatchEvent(new Event('resize')));
  const png=await shot(width+'x'+height);
  const sky=await p.evaluate(async source=>{
   const image=new Image();image.src='data:image/png;base64,'+source;await image.decode();
   const c=document.createElement('canvas');c.width=80;c.height=60;
   const g=c.getContext('2d');g.drawImage(image,0,0,80,60);
   const data=g.getImageData(0,0,80,60).data;let empty=0;
   for(let i=0;i<data.length;i+=4){
    if(data[i]>154&&data[i+1]>198&&data[i+2]>205&&data[i+2]-data[i]>24)empty++;
   }
   return empty/(80*60);
  },png.toString('base64'));
  assert.ok(sky<.20,'cleared world at '+width+'×'+height+' '+sky);
  assert.deepEqual(issues,[],id+' '+width+'x'+height+' '+JSON.stringify(issues));
 }
 try{
  const start=new Date('2026-12-29T04:00:00Z');
  await p.clock.install({time:start});await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:180000});
  await p.waitForFunction(()=>window.DeckDemo);
  await p.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
  await p.clock.pauseAt(new Date(+start+600000));await step(0);
  assert.equal((await state()).site,id);assert.equal(await p.locator('#dive-collect,#dive-rooms').count(),0);
  await p.keyboard.press('e');await step(.2);assert.equal((await state()).area,'sea');
  await p.evaluate(require('./dive-actions.cjs'),{seconds:24,solve:false,stopNear:kind==='wreck'});
  const here=await state();assert.equal(here.area,'sea');assert.equal(here.progress,0);
  if(kind==='wreck')assert.equal(here.room,'captain',JSON.stringify(here));
  else assert.ok(here.section,JSON.stringify(here));
  for(const [w,h] of [[320,460],[320,523],[320,568],[480,320],[667,375],[844,345],[1366,768],[390,844]])await layout(w,h);
  await tap('#dive-pause');const paused=await state();await step(17);assert.deepEqual(await state(),paused);
  await tap('#dive-resume');
  if(kind==='wreck'){
   await step(3);
   const searched=await state();assert.ok(searched.haul.includes(6),JSON.stringify(searched));
   assert.equal(searched.area,'sea');assert.equal(searched.room,'captain');await shot('captain');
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
   assert.equal((await state()).area,'sea');assert.deepEqual((await state()).haul.filter(n=>n<12).sort((a,b)=>a-b),[1,6,10]);
   assert.ok(await p.locator('#dive-puzzle').isHidden());
  }
  const found=await state();assert.equal(found.progress,found.need);assert.equal(found.ready,false);
  assert.deepEqual(found.registered,[]);
  await tap('#dive-return');await step(16);
  const report=await state();assert.equal(report.phase,'summary');assert.ok(report.ready);
  await tap('#dive-finish');assert.equal((await state()).phase,'idle');
  assert.deepEqual(errors,[]);console.log(id,'8 layouts, touch, pause, marked find and settlement passed',report.registered);
 }catch(e){await shot('failure').catch(()=>{});console.error(errors,await state().catch(()=>null));throw e;}
 finally{await p.close()}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{for(const id of ['wreck-1','ruin-1','ruin-2'])await play(browser,id)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
