/* Exercise actual pointer captures, animation and the realtime frame loop.
 * Manual stepping alone cannot catch a modal which accidentally pauses time. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),fs=require('node:fs'),path=require('node:path');
const address=process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')).href;
const fixture=require('./fixtures/fte-departure.json');
fixture.data.fte.chartDone=true;
fixture.data.ports.missions=fixture.data.ports.missions.filter(m=>m.id==='fish');
fs.mkdirSync('artifacts',{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const errors=[],results=[];
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 p.setDefaultTimeout(16000);
 p.on('pageerror',e=>errors.push(e.message));
 const tick=n=>p.evaluate(n=>DeckDemo.advance(n),n);
 const pause=v=>p.evaluate(v=>{if(DeckDemo.paused!==v)document.querySelector('#pause').click()},v);
 const shot=label=>p.screenshot({path:'artifacts/ui-'+p.viewportSize().width+'-'+label+'.png'});
 const click=selector=>p.locator(selector).click();
 const hold=async(selector,action)=>{
  const b=p.locator(selector);await b.scrollIntoViewIfNeeded();const r=await b.boundingBox();
  await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down();
  await action?.();
  const down=await b.boundingBox();assert.ok(down,selector);
  for(const f of ['x','y','width','height'])assert.ok(Math.abs(down[f]-r[f])<.6,selector+' moved '+JSON.stringify({r,down}));
  await p.mouse.up();
 };
 try{
  await p.addInitScript(file=>localStorage.setItem('ayeaye-departure-v1',JSON.stringify(file)),fixture);
  const resume=async()=>{
   await p.waitForFunction(()=>window.DeckDemo||document.querySelector('#deck-title[data-ready=true]'));
   if(await p.locator('#title-continue').isVisible())await click('#title-continue');
   await p.waitForFunction(()=>window.DeckDemo);
   await p.locator('#game-loading').waitFor({state:'hidden'});
  };
  await p.goto(address,{waitUntil:'domcontentloaded',timeout:120000});await resume();
  await pause(true);await p.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning);
  assert.equal(await p.locator('#shore-places').count(),0);
  assert.deepEqual(await p.locator('#gold-resource [data-resource]').evaluateAll(e=>e.map(n=>n.dataset.resource)),['gold','food','water','ammo','timber','morale']);
  assert.equal(await p.locator('#gold-resource [data-resource] img.cargo-pixel').count(),6);
  assert.ok(await p.locator('#gold-resource [data-resource=morale]').isVisible());
  assert.doesNotMatch(await p.locator('#hold-hud').getAttribute('title'),/鱼饵/);
  const harbor=await p.evaluate(()=>({...DeckDemo.shoreView.orbit}));
  await p.keyboard.down('ArrowRight');await p.waitForFunction(x=>Math.abs(DeckDemo.shoreView.orbit.panX-x)>8,harbor.panX);
  await p.keyboard.up('ArrowRight');
  await click('#shore-camera');
  await click('#shore-recall');await tick(5);await click('#harbor-badge');await click('[data-route=fishing]');
  await tick(19);assert.equal(await p.evaluate(()=>DeckDemo.fte.state.stage),'done');
  await tick(4);await p.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning);
  assert.equal(await p.evaluate(()=>DeckDemo.dolphins.visible),true);await shot('pod');
  const origin=await p.evaluate(()=>[DeckDemo.sailing.heading,DeckDemo.sim.crew[6].x,DeckDemo.sim.crew[6].z]);
  for(const [key,field,sign] of [['Right','panX',1],['Down','panY',-1],['Left','panX',-1],['Up','panY',1]]){
   const before=await p.evaluate(field=>DeckDemo.pose[field],field);
   await p.keyboard.press('Arrow'+key);
   assert.ok((await p.evaluate(field=>DeckDemo.pose[field],field)-before)*sign>0,'tap pans '+key);
  }
  assert.deepEqual(await p.evaluate(()=>[DeckDemo.sailing.heading,DeckDemo.sim.crew[6].x,DeckDemo.sim.crew[6].z]),origin);
  await tick(7);assert.equal(await p.evaluate(()=>DeckDemo.routine.meeting.phase),'open');
  const card=await p.locator('.plan-card').first().elementHandle(),timer=p.locator('#morning-timer progress');
  const start=await timer.evaluate(e=>e.value);await tick(3);
  assert.equal(await card.evaluate(b=>b.isConnected),true,'countdown keeps original cards');
  assert.ok(await timer.evaluate(e=>e.value)<start-2.9);await shot('meeting');await tick(11);
  assert.deepEqual(await p.evaluate(()=>[DeckDemo.routine.meeting.phase,DeckDemo.routine.meeting.decision]),['done',null]);
  await click('#warehouse-open');await tick(7);
  assert.equal(await p.evaluate(()=>DeckDemo.galley.phase),'waiting','no CG covering the active inventory');
  assert.ok(await p.evaluate(()=>Math.abs(DeckDemo.galley.elapsed-30)<.01),'alarm stays queued at 30s');
  await p.keyboard.press('Escape');await tick(.1);
  await require('./galley-flow.cjs')(p,tick,shot);
  for(const [width,height]of [[1440,900],[390,844],[320,568],[844,390],[568,320]]){
   await p.setViewportSize({width,height});await tick(0);
   if(width<=600){
    const clearance=await p.evaluate(()=>document.querySelector('#notice').getBoundingClientRect().top-document.querySelector('#navigation-target').getBoundingClientRect().bottom);
    assert.ok(clearance>=4,'leave space for navigation messages on '+width+'px screens, gap '+clearance);
   }
   for(const b of ['#preview-open','#layers [data-view="2"]','#layers [data-view="ship"]']){
    await hold(b,async()=>{await p.waitForTimeout(120)});
    if(b==='#preview-open'){
     await p.locator('#monitor').waitFor();await p.waitForFunction(()=>getComputedStyle(document.querySelector('#monitor')).opacity==='1');
     const fit=await p.evaluate(()=>{
      const el=document.querySelector('#layers'),monitor=document.querySelector('#monitor'),canvas=document.querySelector('#monitor-canvas'),rect=canvas.getBoundingClientRect();
      return el.scrollWidth<=el.clientWidth&&el.scrollHeight<=el.clientHeight&&rect.left>=0&&rect.bottom<innerHeight&&monitor.scrollHeight<=monitor.clientHeight+1;
     });assert.ok(fit,'full preview '+width);
     await shot('preview');await click('#preview-open');
    }else{
     await p.waitForFunction(()=>DeckDemo.cameraDirector.owner.startsWith(DeckDemo.mode+':')&&!DeckDemo.cameraDirector.transitioning);
     await p.locator('#deck-blend').waitFor({state:'hidden'});
    }
   }
  }
  await p.setViewportSize({width:1440,height:900});await tick(0);
  for(const [button,panel]of [['routine','routine'],['warehouse','life'],['map','chart'],['journal','journal']]){
   await click('#'+button+'-open');await p.locator('#'+panel+'-panel[open]').waitFor();
   const origin=await p.evaluate(()=>DeckDemo.sailing.distance);
   await p.waitForTimeout(320);assert.equal(await p.evaluate(()=>DeckDemo.sailing.distance),origin,'manual pause honored');
   await pause(false);await p.waitForFunction(x=>DeckDemo.sailing.distance>x+.0005,origin);
   if(button==='routine'){
    const c=await p.locator('#crew-card-6').elementHandle();
    await hold('#crew-card-6',()=>p.waitForTimeout(500));
    await p.locator('#crew-back').waitFor();await click('#crew-back');
    assert.ok(await c.evaluate(b=>b.isConnected));
   }
   if(button==='warehouse'){
    // The footer is sticky. Scroll far enough that a real pointer hits the row.
    await p.locator('#stock-list [data-stock=timber]').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await p.locator('#stock-list [data-stock=timber]').click({trial:true});
    await hold('#stock-list [data-stock=timber]',()=>p.waitForTimeout(420));
    assert.match(await p.locator('#cargo-selected').textContent(),/材/);
   }
   await pause(true);await p.keyboard.press('Escape');
   results.push([button,await p.evaluate(()=>DeckDemo.sailing.distance)-origin]);
  }
  await tick(35);
  assert.equal(await p.evaluate(()=>DeckDemo.galley.phase),'done');
  const save=await p.evaluate(()=>localStorage.getItem(DeckCheckpoint.KEY));
  await p.keyboard.press('b');await click('#galley-drill');
  await p.locator('#galley-cg[open]').waitFor();
  await require('./galley-flow.cjs')(p,tick,shot);
  assert.equal(await p.evaluate(()=>localStorage.getItem(DeckCheckpoint.KEY)),save,'a drill does not replace the departure save');
  // Reload the original departure fixture. An alert may also arrive while
  // the captain is looking at a different deck with the preview open.
  for(const skip of [true,false]){
   await p.reload({waitUntil:'domcontentloaded'});await resume();
   await pause(true);await click('#shore-recall');await tick(5);
   await click('#harbor-badge');await click('[data-route=fishing]');await tick(19);
   await click('#layers [data-view="1"]');await click('#preview-open');await tick(33);
   await click('#galley-start');await click('#galley-room.fte-target');
   assert.equal(await p.evaluate(()=>DeckDemo.mode),'2');
   if(skip){
    await click('#galley-skip');
    assert.equal(await p.evaluate(()=>DeckDemo.damage.fires),1,'skipping does not put out the fire');
   }else{
    await tick(24);await p.locator('#layers [data-view="1"].fte-target').waitFor();
    await p.keyboard.press('2');
   }
   assert.deepEqual(await p.evaluate(()=>[DeckDemo.mode,DeckDemo.galley.phase]),['1','done']);
   assert.equal(await p.locator('#preview-open').getAttribute('aria-expanded'),'true');
   await tick(24);assert.equal(await p.evaluate(()=>DeckDemo.damage.fires),0);
  }
  assert.deepEqual(errors,[]);console.log('Live miles travelled in management panels',results);
 }catch(e){await shot('failure');console.error(errors);throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
