/* Inject only the FTE stop on the isolated sandbox route. Exercise the real
 * outfitter, controls, dive, ship inventory and summary all the way back. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const out='artifacts/dive-first';
fs.mkdirSync(out,{recursive:true});
async function run(browser,touch){
 const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1184,height:760},hasTouch:touch});
 const errors=[],tag=touch?'touch':'desktop';
 const shot=name=>page.screenshot({path:out+'/'+tag+'-'+name+'.png'});
 const go=seconds=>page.evaluate(t=>DeckDemo.advance(t),seconds);
 const click=q=>touch?page.locator(q).tap():page.locator(q).click();
 const read=()=>page.evaluate(()=>{
  const d=DeckDemo,s=d.dive.state;
  return {phase:s.phase,active:d.dive.active(),injured:d.rescue.tasks[6].injured,rum:d.life.stock.rum,rumLedger:d.life.ledger.filter(x=>x.key==='rum'),stored:d.journal.passage.state.salvage['first-salvage'],
   pearls:d.cargo.count('pearl'),gold:d.ports.state.gold,haul:s.haul?.length,missed:s.report?.missed.length,
   emergency:s.emergency,visibleSharks:d.dive.scene.world?.sharks.filter(h=>h.root.visible).length};
 });
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error'&&/shader|webgl|three[.]/i.test(e.text()))errors.push(e.text());});
 page.setDefaultTimeout(25000);
 try{
  const url=pathToFileURL(path.resolve('decks.html'));url.search='sandbox=1&dive=harvest&seed=327';
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
  await page.waitForFunction(()=>window.DeckDemo,null,{timeout:120000});await page.locator('#game-loading').waitFor({state:'hidden',timeout:80000});
  await page.locator('#dive-launch').waitFor();
  await page.evaluate(()=>{
   const d=DeckDemo;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;const r=d.journal.passage,original=r.siteHere,site={...original(),id:'first-salvage',kind:'harvest',name:'银鳞浅滩'};
   r.siteHere=()=>site;window.returnToReef=()=>{r.siteHere=original;};
   d.advance(.1);
  });
  const before=await read();
  const start=async()=>{
   await click('#dive-launch');await page.locator('#dive-outfit[open]').waitFor();
   assert.ok(await page.locator('#dive-mate').inputValue());
   assert.match(await page.locator('#dive-plan').innerText(),/不用买装备/);
   await click('#dive-confirm');await go(4);await page.locator('#first-bed').waitFor();
   const a=await read();
   assert.equal(a.phase,'swim');assert.equal(a.haul,0);assert.equal(a.visibleSharks,0);
   assert.equal(a.stored,undefined);assert.equal(a.gold,before.gold);
   assert.ok(!await page.locator('#dive-collect').isVisible());
   assert.equal(await page.locator('#dive-gauge:visible,#buddy-gauge:visible').count(),2);
   assert.equal(await page.locator('#buddy-air strong').innerText(),await page.evaluate(()=>DeckDemo.dive.state.crew.name));
   assert.match(await page.locator('#buddy-air b').innerText(),/\d+ 秒/);
   assert.equal(await page.evaluate(()=>DeckDemo.dive.state.nodes.length),10);
  };
  const approach=async()=>{
   if(touch){
    const input=await page.context().newCDPSession(page);
    const pad=await page.locator('#dive-stick').boundingBox();
    const x=pad.x+pad.width/2,y=pad.y+pad.height/2;
    const send=(type,dy)=>input.send('Input.dispatchTouchEvent',{type,touchPoints:dy==null?[]:[{x,y:y+dy,id:1}]});
    await send('touchStart',0);await send('touchMove',30);await go(.86);await send('touchEnd');
    await page.waitForFunction(()=>!document.querySelector('#dive-stick i').style.transform);
   }else{
    await page.keyboard.down('s');await go(.86);await page.keyboard.up('s');
   }
   await go(2.2);const a=await read();
   assert.equal(a.haul,1);assert.equal(a.pearls,before.pearls);assert.equal(a.stored,undefined);
   assert.doesNotMatch(await page.locator('#first-swim').innerText(),/立刻返航/);
   assert.equal(await page.locator('#dive-return.fte-target').count(),0);
   await page.locator('#buddy-collect.fte-target').waitFor();
  };
  const land=async()=>{
   // A real finger release must work even if the drag suppresses click.
   if(touch)await page.evaluate(()=>document.querySelector('#dive-return').addEventListener('click',
    e=>e.stopImmediatePropagation(),{capture:true,once:true}));
   await click('#dive-return');await page.waitForFunction(()=>DeckDemo.dive.state.phase==='return');
   await go(1);assert.equal((await read()).stored,undefined);
   await go(16);await page.locator('#dive-finish').waitFor();
  };
  await click('#dive-launch');await page.locator('#dive-outfit[open]').waitFor();
  await shot('gear');await click('#dive-cancel');assert.ok(!(await read()).active);
  await start();await go(4);await shot('bed');
  if(touch){
   for(const [width,height] of [[320,568],[844,390],[390,844]]){
    await page.setViewportSize({width,height});await go(.15);
    const rects=await page.evaluate(()=>['first-bed','first-swim','dive-air','dive-pack','dive-stick','dive-return','buddy-follow','buddy-collect','dive-burst'].map(id=>{
     const {x,y,right,bottom}=document.getElementById(id).getBoundingClientRect();
     return {x,y,right,bottom,id};
    }));
    for(const [i,a] of rects.entries()){
     assert.ok(a.x>=-1&&a.y>=-1&&a.right<=width+1&&a.bottom<=height+1,JSON.stringify(a));
     for(const b of rects.slice(i+1))assert.ok(a.right<=b.x||a.bottom<=b.y||b.right<=a.x||b.bottom<=a.y,a.id+' overlaps '+b.id+' at '+width);
    }
    await shot('bed-'+width);
   }
  }else{
   await page.keyboard.press('e');await go(.12);
   assert.equal(await page.locator('#buddy-collect').getAttribute('aria-pressed'),'true');
   await page.keyboard.press('q');await go(4);
   assert.equal(await page.locator('#buddy-follow').getAttribute('aria-pressed'),'true');
   assert.equal((await read()).haul,0);
   await land();assert.equal((await read()).stored,undefined);await shot('empty');
   await click('#dive-finish');await start();await approach();await go(85);
   const distress=await read();assert.ok(distress.emergency);assert.equal(distress.stored,undefined);assert.equal(distress.pearls,before.pearls);
   assert.ok(distress.injured);assert.match(await page.locator('#dive-summary p').innerText(),/康复后/);
   await shot('emergency');await click('#dive-finish');await go(.1);
   assert.ok(await page.locator('#dive-launch').isDisabled());
   for(let i=0;i<30&&(await read()).injured;i++)await go(3);
   const healed=await read();assert.ok(!healed.injured);const used=healed.rumLedger.slice(0,healed.rumLedger.length-distress.rumLedger.length);
   assert.deepEqual(used.filter(q=>q.why==='伤员包扎').map(q=>q.n),[-1],JSON.stringify(used));
   assert.equal(healed.rum,distress.rum+used.reduce((n,q)=>n+q.n,0));
   assert.equal(healed.stored,undefined);assert.equal(healed.pearls,before.pearls);
   await start();await approach();
   await page.evaluate(()=>{const c=DeckDemo.cargo,room=c.room;c.room=id=>id==='pearl'?0:room(id);window.makeRoom=()=>{c.room=room;};});
   await land();const full=await read();assert.equal(full.missed,1);assert.equal(full.stored,undefined);assert.equal(full.pearls,before.pearls);
   await shot('full');await click('#dive-finish');await page.evaluate(()=>window.makeRoom());await start();
  }
  await approach();await shot('return');await land();const settled=await read();
  assert.ok(settled.active);assert.deepEqual(settled.stored,[0]);assert.equal(settled.pearls,before.pearls+1);
  await shot('stored');await click('#dive-finish');await go(.15);assert.ok(!(await read()).active);
  assert.equal(await page.evaluate(()=>DeckDemo.dive.launch()),false);
  await page.evaluate(()=>{window.returnToReef();DeckDemo.advance(.1);});
  await click('#dive-launch');assert.ok(!await page.locator('.first-brief').count());
  await click('#dive-confirm');await go(4);
  assert.ok(await page.evaluate(()=>DeckDemo.dive.state.sharks.length>0));assert.ok(!await page.locator('#first-swim').isVisible());
  assert.deepEqual(errors,[]);console.log(tag,'first salvage passed',settled);
 }catch(e){await shot('failure');console.error(errors,await read().catch(()=>null));throw e;}
 finally{await page.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{await run(browser,false);await run(browser,true);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
