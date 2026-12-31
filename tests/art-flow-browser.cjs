const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{chromium}=require('playwright');
const exe=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
(async()=>{const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(exe)?exe:undefined,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],report={checks:[]};page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000);
try{
 const url=new URL(process.env.ART_URL||require('url').pathToFileURL(path.resolve('decks.html')));
 url.searchParams.set('sandbox','1');
 await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
 await page.waitForFunction(()=>window.DeckDemo);
 await page.locator('#game-loading').waitFor({state:'hidden'});
 await page.evaluate(()=>{const d=DeckDemo;d.life.scale=0;d.voyage.chance=0;d.routine.illnessChance=d.routine.fallChance=0;d.routine.meeting.phase='done';d.advance(35)});
 assert.equal(await page.locator('#team .character-art').count(),await page.evaluate(()=>DeckDemo.sim.crew.length));
 assert.ok(await page.evaluate(async()=>{
  await Promise.all(Object.values(DeckCharacterArt.urls).map(async src=>{
   const i=new Image();i.src=src;await i.decode();if(i.naturalWidth<1000)throw Error('Invalid portrait');
  }));
  return [...document.querySelectorAll('#team .character-art')].every(e=>{
   const expected=DeckCharacterArt.urls[DeckCast[e.dataset.artId]];
   return !!expected&&getComputedStyle(e).backgroundImage.includes(expected);
  });
 }));
 await page.evaluate(()=>DeckLoading.show('正在准备船只与港口…',()=>new Promise(r=>setTimeout(r,500))));
 // Hold only the test job until the screenshot is taken. A slow capture must
 // not finish the job before we check that the loading cover is visible.
 await page.evaluate(()=>{
  const pending=new Promise(resolve=>{window.finishCoverTest=resolve;});
  DeckLoading.show('正在准备船只与港口…',()=>pending);
 });
 assert.ok(await page.locator('#game-loading').isVisible());
 await page.screenshot({path:'artifacts/v049-art-loading.png'});
 assert.ok(await page.locator('#game-loading').isVisible());
 await page.evaluate(()=>{window.finishCoverTest();delete window.finishCoverTest;});
 await page.locator('#game-loading').waitFor({state:'hidden'});report.checks.push('加载原画、资源就绪淡出、重复加载');
 for(const port of ['a','b']){
  if(port==='b'){await page.evaluate(()=>{const d=DeckDemo;d.ports.state.docked='b';d.journal.passage.depart('b');Object.assign(d.sailing,{north:DeckWorld.ports[1].north,east:DeckWorld.ports[1].east});d.advance(35)});}
  for(const key of ['board','market','crew','yard','story']){
   await page.evaluate(key=>{DeckDemo.shore.go(key);DeckDemo.advance(35)},key);
   assert.ok(await page.locator('#port-conversation').isVisible());assert.ok(await page.locator('#port-content').isHidden());assert.equal(await page.locator('#port-content button').count(),0);assert.equal(await page.locator('#port-choices button').count(),key==='board'||key==='crew'?2:3);
   if(key==='board'){
    await page.locator('#port-choice-expeditions').click();
    assert.ok(await page.locator('#expedition-board').isVisible());
    await page.locator('#survey-close').click();
   }else if(key==='crew'){
    assert.deepEqual(await page.locator('#port-choices button').allTextContents(),['喝酒','打听消息']);
    assert.equal(await page.locator('#port-choice-service,#contract-candidates').count(),0);
    assert.equal(await page.locator('.tavern-host .character-art').count(),1);
    if(port==='a')await page.screenshot({path:'artifacts/v049-art-dialogue.png'});
    await page.locator('#port-choice-rumor').click();await page.locator('#tavern-drink').click();
   }else if(key!=='story'){
    await page.locator('#port-choice-service').click();assert.ok(await page.locator('#port-conversation').isHidden());assert.ok(await page.locator('#port-content').isVisible());
    if(key==='market'){await page.evaluate(()=>{DeckDemo.life.stock.food=1;DeckDemo.ports.state.gold=2000;DeckDemo.portView.render()});await require('./stall-visit.cjs')(page,'sailor',false);await page.locator('[data-good=food]').first().click();await page.locator('#trade-auto').click();await page.locator('#cart-confirm').click();assert.equal(await page.evaluate(()=>DeckDemo.life.stock.food),65);}
    await page.locator('#port-service-back').click();assert.ok(await page.locator('#port-content').isHidden());await page.locator('#port-choice-service').click();await page.keyboard.press('Escape');assert.ok(await page.locator('#port-conversation').isVisible());
   }else{
    assert.deepEqual(await page.locator('#port-choices button').allTextContents(),['请教附近航路','怎样安全离港？','离开']);
    await page.locator('#port-choice-departure').click();
    assert.match(await page.locator('#port-npc-line').textContent(),/起锚.*领航员/);
   }
   await page.locator(['board','market','story'].includes(key)?'#port-choice-leave':'#port-close').click();
   assert.equal(await page.locator('#port-panel[open]').count(),0,port+' '+key);
  }
 }report.checks.push('两港五建筑先对话后服务、返回、Escape、真实购物和酒馆原画');
 for(const size of [{width:320,height:568},{width:390,height:844},{width:844,height:390}]){await page.setViewportSize(size);await page.evaluate(()=>{DeckDemo.shore.go('crew');DeckDemo.advance(35)});await page.locator('#port-choice-rumor').click();assert.ok(await page.locator('#port-content').isHidden());await page.screenshot({path:'artifacts/v049-art-mobile-'+size.width+'.png'});assert.equal(await page.locator('#port-choice-service,#contract-candidates').count(),0);await page.locator('#tavern-drink').click();assert.ok(await page.locator('#port-choice-round').isVisible());assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.locator('#port-close').click();}
 await page.setViewportSize({width:1440,height:900});await page.locator('#shore-crew-overview').click();assert.equal(await page.locator('#crew-contracts').count(),0);const crewIds=await page.evaluate(()=>DeckDemo.sim.crew.map(c=>c.id));assert.ok(crewIds.length);for(const i of crewIds){await page.locator('#crew-card-'+i).click();assert.equal(await page.locator('#crew-detail [data-art-id="'+i+'"]').count(),1);await page.locator('#crew-back').click();}await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
 for(const id of [100,101,102,103,104,105,106]){await page.evaluate(id=>DeckDemo.shoreView.showTalk(DeckDemo.shore.state.residents.find(r=>r.id===id)),id).catch(async()=>{await page.evaluate(id=>{DeckDemo.shore.converse(id);DeckDemo.advance(40)},id)});await page.waitForFunction(()=>document.querySelector('#shore-dialogue').open);assert.equal(await page.locator('#shore-talk-art [data-art-id="'+id+'"]').count(),1);await page.locator('#shore-talk-close').click();}
 report.checks.push('三种移动尺寸、全员档案、7类岛民原画');
 await page.locator('#shore-recall').click();await page.locator('#shore-recall').click();await page.evaluate(()=>DeckDemo.advance(110));await page.locator('#game-loading').waitFor({state:'hidden'});assert.equal(await page.evaluate(()=>DeckDemo.ports.state.phase),'awaiting');
 assert.deepEqual(errors,[]);report.ok=true;
}finally{report.errors=errors;fs.writeFileSync('artifacts/v049-art-browser'+(process.env.ART_URL?'-online':'')+'.json',JSON.stringify(report,null,2));await browser.close();}console.log(JSON.stringify(report));})().catch(e=>{console.error(e);process.exitCode=1});
