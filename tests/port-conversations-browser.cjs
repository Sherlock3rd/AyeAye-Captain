const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],report={checks:[],shots:[]};page.on('pageerror',e=>errors.push(e.message));
 const tick=n=>page.evaluate(n=>DeckDemo.advance(n),n),shot=async n=>{await page.screenshot({path:'artifacts/v033-'+n+'.png'});report.shots.push(n)},close=async()=>{if(await page.locator('#port-panel').isVisible())await page.locator('#port-choice-leave:visible,#port-close:visible').click();};
 try{
  const url=new URL(process.env.HARBOR_URL||require('url').pathToFileURL(path.resolve('decks.html')).href);
  url.searchParams.set('sandbox','1');
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.DeckDemo);await page.locator('#game-loading').waitFor({state:'hidden',timeout:60000});await page.evaluate(()=>{const d=DeckDemo;d.life.scale=0;d.voyage.chance=0;d.routine.illnessChance=d.routine.fallChance=0;d.routine.meeting.phase='done';});await tick(35);await page.waitForTimeout(1800);
  for(const port of ['a','b']){
   if(port==='b'){await page.evaluate(()=>{const d=DeckDemo;d.ports.state.docked='b';d.journal.passage.depart('b');d.shore.state.port=null;Object.assign(d.sailing,{north:DeckWorld.ports[1].north,east:DeckWorld.ports[1].east});});await tick(35);await page.waitForTimeout(1800);}
   for(const key of ['board','market','crew','yard','story']){
    await page.locator('#shore-go-'+key).click();await tick(35);assert.ok(await page.locator('#port-panel').isVisible(),port+key);
    assert.equal(await page.locator('#port-choices button').count(),key==='board'||key==='crew'?2:3);assert.ok(await page.locator('#port-conversation .dialogue-scenery img').evaluate(async i=>{await i.decode();return i.complete&&i.naturalWidth>=1000;}));assert.ok((await page.locator('#port-speaker-name').textContent()).length>3);
    if(key==='crew'){
     const before=await page.evaluate(()=>({gold:DeckDemo.ports.state.gold,f:DeckDemo.routine.needs[0].fatigue}));await page.evaluate(()=>{DeckDemo.routine.needs.forEach(n=>n.hunger=80);DeckDemo.portView.render();});await page.locator('#port-choice-round').click();assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),before.gold-60);assert.equal(await page.evaluate(()=>DeckDemo.routine.needs[0].fatigue),Math.max(0,before.f-8));assert.ok(await page.locator('#port-choice-round').isDisabled());await page.locator('#port-choice-rumor').click();assert.match(await page.locator('#tavern-work').textContent(),/尚未打听/);assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),before.gold-60);
    }else if(key==='story'){
     assert.deepEqual(await page.locator('#port-choices button').evaluateAll(nodes=>nodes.map(n=>n.id)),['port-choice-routes','port-choice-departure','port-choice-leave']);
     await page.locator('#port-choice-routes').click();assert.match(await page.locator('#port-npc-line').textContent(),/铁湾港.*双灯海峡/);
     await page.locator('#port-choice-departure').click();assert.match(await page.locator('#port-npc-line').textContent(),/起锚.*领航员/);
    }
    else if(key==='board'){
     await page.locator('#port-choice-expeditions').click();assert.ok(await page.locator('#expedition-board').isVisible());
     await page.locator('#survey-close').click();
    }else if(key==='market'){
     await page.locator('#port-choice-refill').click();assert.ok(await page.locator('#port-choice-cancel').isVisible());
     await page.locator('#port-choice-cancel').click();
    }else{await page.locator('#port-choice-quote').click();assert.ok((await page.locator('#port-npc-line').textContent()).length>20);}
    // Modal preserves the last displayed camera matrix exactly.
    const before=await page.evaluate(()=>DeckDemo.camera.matrixWorld.elements.slice());await page.waitForTimeout(250);assert.deepEqual(await page.evaluate(()=>DeckDemo.camera.matrixWorld.elements.slice()),before);
    if(port==='a'){await shot(key);}
    if(key==='story'){
     await page.locator('#port-choices').getByRole('button',{name:'离开',exact:true}).click();
     assert.equal(await page.locator('#port-panel[open]').count(),0,port+' keeper leave');
    }else await close();
   }
  }report.checks.push('两港全部五类建筑：立绘加载、NPC、按地点显示选项、对白反馈、请客扣款和疲劳、重复禁用、弹窗镜头锁定');
  for(const size of [{width:390,height:844},{width:320,height:568},{width:844,height:390}]){
   await page.setViewportSize(size);await page.evaluate(()=>DeckDemo.shore.go('crew'));await tick(35);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await page.locator('#port-choice-rumor').click();await page.locator('#port-panel').evaluate(e=>e.scrollTop=0);assert.ok(await page.locator('#port-close').isVisible());await shot('layout-'+size.width);await close();
  }report.checks.push('390×844、320×568、844×390真实按钮点击与无横向溢出');
  await page.setViewportSize({width:1440,height:900});await page.locator('#shore-recall').click();await tick(110);await page.waitForTimeout(1800);assert.equal(await page.evaluate(()=>DeckDemo.ports.state.phase),'awaiting');
  const continuity=await page.evaluate(async()=>{
   const d=DeckDemo,checks=[];for(const mode of ['0','cut','section','2','ship','0','ship']){
    const prev=d.camera.matrixWorld.elements.slice();d.view(mode);d.advance(0);const now=d.camera.matrixWorld.elements.slice();checks.push({mode,firstFrameDelta:Math.max(...now.map((x,i)=>Math.abs(x-prev[i])))});
    await new Promise(r=>setTimeout(r,100));if(!d.camera.projectionMatrix.elements.every(Number.isFinite))throw Error('invalid projection');
   }return checks;
  });assert.ok(continuity.every(x=>x.firstFrameDelta<.00001),JSON.stringify(continuity));report.continuity=continuity;await page.waitForTimeout(1200);await shot('sea');report.checks.push('真实召回离港，快速整船/甲板/分层/剖面切换，首帧矩阵连续且有限');
  assert.deepEqual(errors,[]);report.ok=true;
 }finally{report.errors=errors;fs.writeFileSync('artifacts/v033-browser'+(process.env.HARBOR_URL?'-online':'')+'.json',JSON.stringify(report,null,2));await browser.close();}
 console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1});
