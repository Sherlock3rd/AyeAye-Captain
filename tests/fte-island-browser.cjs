/* Exercise the actual debug button, including while orders and sea effects
 * are live. No saved fixture or direct assignment of a tutorial stage. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const entry=new URL(process.env.FTE_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')).href);
entry.searchParams.set('play','voyage');const url=entry.href;
const out=path.resolve(__dirname,'../artifacts/fte-20261229');
fs.mkdirSync(out,{recursive:true});
const report={skips:[],sweeps:[],views:[],errors:[]};

// Advance the simulation between real commands. The global pause keeps
// each intermediate beat available even on slow software WebGL devices.
function reach(beat){
 const d=DeckDemo,click=s=>document.querySelector(s).click(),tick=n=>d.advance(n);
 function until(stage,seconds){
  tick(seconds);
  for(let i=0;i<30&&d.fte.state.stage!==stage;i++)tick(.5);
  if(d.fte.state.stage!==stage||document.querySelector('#fte-briefing[open]'))
   throw Error('Expected '+stage+' without a briefing, got '+d.fte.state.stage);
 }
 if(!d.paused)click('#pause');
 if(beat==='intro')return;
 until('helm',9.1);
 if(beat==='helm')return;
 click('#pause');tick(0);click('[data-turn="1"]');click('#pause');until('handover',10.1);
 click('#handover');until('sail',32);
 if(beat==='sail')return;
 click('#helm-toggle');click('[data-order=sail100]');until('pull',5.1);
 if(beat==='pull')return;
 until('battle',12);
 if(beat==='battle')return;
 click('[data-order=evade]');until('escape',5.1);
 if(beat==='escape'){tick(3);return;}
 until('kraken',9.5);
 if(beat==='kraken'){tick(8);return;}
 if(beat==='approach'||beat==='landing'){
  until('escapeCG',12);
  for(let i=0;i<3;i++)click('#fte-cg-next');
  tick(beat==='landing'?4:.2);
 }
}
async function checkSweep(p,selector,key){
 await p.locator(selector+'.fte-target').waitFor();
 const result=await p.evaluate(selector=>{
  const target=document.querySelector(selector),i=[...document.querySelectorAll('.fte-target')].indexOf(target);
  const ring=document.querySelectorAll('.guide-ring')[i],large=ring.querySelector('.guide-sweep');
  const anim=large.getAnimations()[0];anim.pause();
  const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
  const sample=t=>{anim.currentTime=t;return rect(large)};
  const start=sample(0),mid=sample(440),round=getComputedStyle(large).borderTopLeftRadius,end=sample(1050),dest=rect(ring);
  const r=target.getBoundingClientRect();
  const hit=target.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  anim.currentTime=440;
  return {start,mid,round,end,dest,hit,viewport:[innerWidth,innerHeight],
   count:anim.effect.getTiming().iterations,canClick:getComputedStyle(large).pointerEvents==='none'};
 },selector);
 const {viewport:[w,h],start,mid,end,dest}=result;
 assert.deepEqual(start,[8,8,w-16,h-16]);
 assert.ok(start[2]>mid[2]&&mid[2]>end[2]&&start[3]>mid[3]&&mid[3]>end[3]);
 assert.equal(result.round,'50%');assert.deepEqual(end,dest);assert.ok(result.hit&&result.canClick);assert.equal(result.count,1);
 report.sweeps.push({key,...result});
 await p.screenshot({path:path.join(out,key+'-sweep.png')});
 await p.evaluate(()=>document.querySelectorAll('.guide-sweep').forEach(e=>e.getAnimations().forEach(a=>a.finish())));
}
async function firstJob(p){
 const step=()=>p.evaluate(()=>DeckDemo.fte.state.stage),tick=n=>p.evaluate(n=>DeckDemo.advance(n),n);
 const tap=selector=>p.locator(selector).tap();
 const next=async stage=>{
  assert.equal(await step(),stage);
  for(let i=0;i<30&&await step()===stage;i++)await tap('#fte-cg-next');
  assert.notEqual(await step(),stage);
 };
 await tap('#fte-briefing-next');
 await checkSweep(p,'#shore-go-crew','tavern');
 await tap('#shore-go-crew');await tick(25);
 await checkSweep(p,'#port-choice-inheritance','inheritance');
 await tap('#port-choice-inheritance');await next('giftCG');await tick(30);
 await tap('#fte-briefing-next');
 // Deliberately leave the office well beyond the edge of the free camera.
 await p.evaluate(()=>{const v=DeckDemo.shoreView;v.rotate(300,70);v.magnify(3);v.pan(-1200,810)});
 await tap('#shore-transfer');await tick(6.2);
 await next('transferCG');await next('nemesisCG');await tick(6);
 await next('crewCG');assert.equal(await step(),'world');
 await p.waitForFunction(()=>DeckDemo.shoreView.shot==='board'&&DeckDemo.cameraDirector.transitioning);
 assert.ok(await p.locator('#shore-go-board').isHidden());
 assert.ok(await p.locator('#fte-guide').isHidden());
 assert.ok(await p.locator('#shore-camera').isHidden());
 await checkSweep(p,'#shore-go-board','board');
 const orbit=()=>p.evaluate(()=>({...DeckDemo.shoreView.orbit}));
 const before=await orbit();
 await p.keyboard.press('ArrowRight');await p.mouse.wheel(0,260);
 await p.mouse.move(75,300);await p.mouse.down();await p.mouse.move(170,330,{steps:3});await p.mouse.up();
 const session=await p.context().newCDPSession(p);
 const touch=(type,points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points});
 await touch('touchStart',[{x:125,y:310},{x:210,y:310}]);
 await touch('touchMove',[{x:70,y:350},{x:265,y:340}]);await touch('touchEnd',[]);
 assert.deepEqual(await orbit(),before);
 for(const [width,height]of [[320,568],[667,375],[844,390],[1440,900],[390,844]]){
  await p.setViewportSize({width,height});
  // CSS reflows before the next mobile render projects the harbor sign.
  // Wait until that projection has caught up to the requested orientation.
  await p.waitForFunction(([w,h])=>{
   const sign=document.querySelector('#shore-go-board.fte-target'),r=sign?.getBoundingClientRect();
   return innerWidth===w&&innerHeight===h&&document.querySelector('#stage').clientWidth===w&&
    r&&Math.abs(r.x+r.width/2-w/2)<.05*w&&!DeckDemo.cameraDirector.transitioning;
  },[width,height]);
  const v=await p.evaluate(()=>{
   const d=DeckDemo,sign=document.querySelector('#shore-go-board'),r=sign.getBoundingClientRect();
   const a=d.shore.locations.board,door=d.shoreView.point(a.x,a.z,7).project(d.camera);
   const x=r.x+r.width/2,y=r.y+r.height/2;
   return {width:innerWidth,height:innerHeight,x,y,door:[door.x,door.y],
    hit:sign.contains(document.elementFromPoint(x,y)),shot:d.shoreView.shot,
    other:document.querySelectorAll('.shore-building-label:not([hidden])').length-1};
  });
  report.views.push(v);
  assert.ok(v.hit&&v.shot==='board'&&!v.other&&Math.abs(v.x/width-.5)<.05&&Math.abs(v.y/height-.5)<.23&&
   v.door.every(k=>Math.abs(k)<.2),JSON.stringify(v));
  await p.screenshot({path:path.join(out,'office-'+width+'.png')});
 }
 await tap('#shore-go-board');await tick(.3);
 assert.equal(await p.evaluate(()=>DeckDemo.shoreView.shot),'walk');await tick(.25);
 assert.equal(await p.evaluate(()=>DeckDemo.shoreView.shot),'free');
 await p.keyboard.press('ArrowRight');assert.notDeepEqual(await orbit(),before);
 await tick(30);
 assert.equal(await p.evaluate(()=>DeckDemo.journal.passage.charted(DeckPassage.firstDive)),false);
 await tap('#port-choice-world');await next('worldCG');
 assert.equal(await p.evaluate(()=>DeckDemo.journal.passage.firstSalvage()),'pending');
 assert.equal(await step(),'depart');
 assert.deepEqual(await p.evaluate(()=>DeckDemo.ports.contracts().map(q=>q.id)),['fish']);
 await tap('#shore-recall');await tick(65);
 assert.deepEqual(await p.evaluate(()=>[DeckDemo.ports.state.phase,DeckDemo.navigation.contacts]),['awaiting',0]);
 await tap('#harbor-badge');
 await require('./chart-lesson.cjs')(p,tap,async key=>{
  // The portrait and dialogue sheet must not share a horizontal offset.
  for(const [width,height]of [[320,568],[568,320],[667,375],[844,390],[390,844]]){
   await p.setViewportSize({width,height});
   await p.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[width,height]);
   assert.ok(await p.evaluate(()=>{
    const copy=document.querySelector('#fte-briefing .dialogue-words');
    const next=document.querySelector('#fte-briefing-next'),r=next.getBoundingClientRect();
    return copy.scrollHeight<=copy.clientHeight+1&&copy.scrollWidth<=copy.clientWidth+1&&
     next.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   }),key+' overflows or cannot advance at '+width+'x'+height);
   if(width===390||width===667)await p.screenshot({path:path.join(out,key+'-'+width+'.png')});
  }
 });
 await checkSweep(p,'#passage-choices [data-route=first-salvage]','salvage');
 await tap('#chart-close');await tap('#harbor-badge');
 assert.ok(await p.locator('#fte-briefing').isHidden());
 await p.reload({waitUntil:'domcontentloaded',timeout:120000});
 await p.waitForFunction(()=>window.DeckDemo&&document.querySelector('#game-loading').hidden);
 assert.deepEqual(await p.evaluate(()=>[DeckDemo.fte.state.stage,DeckDemo.shoreView.shot,DeckDemo.ships.state.current,
  DeckDemo.sim.crew.filter(c=>!c.ashore).length,DeckDemo.ports.contracts().map(m=>m.id)]),['depart','free','nemesis',16,['fish']]);
 assert.ok(await p.evaluate(()=>DeckDemo.fte.state.chartDone));
 assert.equal(await p.evaluate(()=>DeckDemo.journal.passage.required().id),'first-salvage');
 if(new URL(url).searchParams.get('fte')==='trial'){
  assert.deepEqual(await p.evaluate(()=>[DeckCheckpoint.KEY,DeckCheckpoint.CATCH_KEY,
   JSON.parse(localStorage.getItem('ayeaye-departure-v1')).savedAt,localStorage.getItem('ayeaye-catch-journal-v1')]),
   ['ayeaye-departure-v1-fte-trial','ayeaye-catch-journal-v1-fte-trial',require('./fixtures/fte-departure.json').savedAt,'original book']);
  report.trialIsolated=true;
 }
 await tap('#debug-toggle');assert.ok(await p.locator('#fte-skip-island').isHidden());
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:['--enable-unsafe-swiftshader']});
 try{
  for(const beat of ['pull','battle','escape','kraken','approach','landing','sail','helm','intro']){
   const mobile=['intro','battle','pull'].includes(beat);
   const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1120,height:680},
    isMobile:mobile,hasTouch:mobile,reducedMotion:'no-preference'});
   p.on('pageerror',e=>report.errors.push(e.message));p.setDefaultTimeout(20000);
   const hit=s=>mobile?p.locator(s).tap():p.locator(s).click();
   if(beat==='pull'&&new URL(url).searchParams.get('fte')==='trial')await p.addInitScript(old=>{
    if(localStorage.getItem('ayeaye-departure-v1')===null){
     localStorage.setItem('ayeaye-departure-v1',JSON.stringify(old));
     localStorage.setItem('ayeaye-catch-journal-v1','original book');
    }
   },require('./fixtures/fte-departure.json'));
   await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
   await p.waitForFunction(()=>window.DeckDemo&&document.querySelector('#game-loading').hidden);
   await p.evaluate(reach,beat);
   assert.equal(await p.evaluate(()=>DeckDemo.fte.state.stage),beat);
   if(beat==='pull')assert.ok(await p.evaluate(()=>DeckDemo.sim.crew[6].captainOrder));
   if(beat==='battle')await checkSweep(p,'#maneuvers [data-order=evade]','evade');
   if(beat==='helm'){
    await p.evaluate(()=>{document.getElementById('pause').click();DeckDemo.advance(0)});
    await checkSweep(p,'[data-turn="-1"]','port');
    await checkSweep(p,'[data-turn="1"]','starboard');
   }
   const stock=await p.evaluate(()=>DeckDemo.life.stock);
   if(mobile)await hit('#debug-toggle');else await p.keyboard.press('b');
   await p.locator('#fte-focus').waitFor({state:'hidden'});
   if(beat==='intro')await p.screenshot({path:path.join(out,'debug.png')});
   await hit('#fte-skip-island');await p.locator('#fte-briefing[open]').waitFor();
   const result=await p.evaluate(()=>{
    const d=DeckDemo,s=d.sailing,q=d.shore.state;
    document.querySelector('#fte-skip-island').click();
    return {stage:d.fte.state.stage,once:d.fte.state.history.filter(k=>k==='tavern').length,
     berth:[d.ports.state.docked,d.ports.state.phase,s.anchored,s.speed,s.shipId],
     company:[q.escort,q.actors[6].node,q.actors[7].node,q.actors.filter(a=>a.veteran).length],
     stock:d.life.stock,gold:d.ports.state.gold,contacts:d.navigation.contacts,
     stale:!!(s.fteOcean||s.fteCaptainSail||s.vortex||d.kraken.active()||d.fte.performance.state.active||
      d.orders.pending||d.orders.sail||d.orders.anchor||d.voyage.ships.some(a=>a.status!=='resolved')||
      d.rescue.tasks[6].kind==='sail'||d.sim.crew.some(c=>c.captainOrder)||!document.querySelector('#debug').hidden||
      !document.querySelector('#fte-skip-island').hidden||localStorage.getItem(DeckCheckpoint.KEY))};
   });
   assert.deepEqual(result,{stage:'tavern',once:1,berth:['a','moored',true,0,'cutter2'],
    company:[true,'dock','dock',14],stock,gold:900,contacts:0,stale:false});
   report.skips.push(beat);console.log('Landed from',beat);
   if(beat==='pull')await firstJob(p);
   await p.close();
  }
  assert.deepEqual(report.errors,[]);report.ok=true;
 }catch(e){
  report.failure=e.stack;
  const p=browser.contexts().at(-1)?.pages()[0];
  if(p)await p.screenshot({path:path.join(out,'failed.png')}).catch(()=>{});
  throw e;
 }finally{
  fs.writeFileSync(path.join(out,'island.json'),JSON.stringify(report,null,2));await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
