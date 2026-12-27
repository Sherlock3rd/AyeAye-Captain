const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[],report={layouts:[]};p.on('pageerror',e=>errors.push(e.message));
 const tick=n=>p.evaluate(n=>DeckDemo.advance(n),n),settle=()=>p.waitForTimeout(220);
 try{
  await p.goto(process.env.NEAR_PLAY_URL||pathToFileURL(path.resolve('decks.html')).href);await p.waitForFunction(()=>window.DeckDemo?.social);await p.keyboard.press('Space');
  await p.evaluate(()=>{const d=DeckDemo;if(d.ports){d.advance(20);d.shore.recall();d.shore.recall();d.advance(120);}d.life.scale=0;d.life.seconds=43200;d.life.stock.raw=0;d.voyage.chance=0;d.routine.meeting.phase='done';d.routine.illnessChance=d.routine.fallChance=0;d.routine.needs.forEach(n=>n.hunger=n.fatigue=0);d.social.state.enabled=false;d.advance(.1)});
  assert.equal(await p.evaluate(()=>DeckDemo.social.start('cards')),true);
  for(let i=0;i<70;i++){await tick(.5);if(await p.evaluate(()=>DeckDemo.social.state.active?.phase==='play'))break;}
  for(const mode of ['ship','cut','section','1','2']){
   await p.evaluate(mode=>DeckDemo.view(mode),mode);await settle();
   assert.equal(await p.locator('#ship-interact').isVisible(),false,mode+' hides launcher');assert.equal(await p.locator('#social-card-join').isVisible(),false);
   await p.evaluate(()=>{document.getElementById('quick-cards').click();document.getElementById('quick-anchor').click()});
   assert.equal(await p.evaluate(()=>DeckDemo.social.state.active.captain),null);assert.equal(await p.evaluate(()=>DeckDemo.orders.pending),null);
  }
  await p.evaluate(()=>DeckDemo.view('0'));await settle();await p.locator('#ship-interact').click();
  await p.evaluate(()=>DeckDemo.view('ship'));await settle();assert.equal(await p.locator('#station-dock').isVisible(),false,'open dock closes on zoom out');
  await p.evaluate(()=>DeckDemo.view('0'));await settle();
  const before=await p.evaluate(()=>({mode:DeckDemo.mode,...DeckDemo.pose}));
  await p.locator('#ship-interact').click();await p.locator('#quick-cards').click();
  for(let i=0;i<80;i++){await tick(.5);if(await p.locator('#cards-odd').isEnabled())break;}
  assert.ok(await p.evaluate(()=>DeckDemo.pose.scale>4));
  await p.locator('#cards-even').click();await tick(.15);assert.ok(await p.evaluate(()=>DeckDemo.social.state.active.result));
  for(const [width,height] of [[1280,800],[390,844],[320,568],[844,390]]){
   await p.setViewportSize({width,height});await tick(.02);await p.waitForTimeout(900);
   const layout=await p.evaluate(()=>{
    const e=DeckDemo.social.state.active;const actors=[...e.actors,6].map(id=>{const c=DeckDemo.sim.crew[id];return {id,head:DeckDemo.project({...c,y:c.y-20})}});
    const panel=document.getElementById('social-cards').getBoundingClientRect();
    return {actors,panel:{left:panel.left,right:panel.right,top:panel.top,bottom:panel.bottom},bubbles:[...document.querySelectorAll('.crew-bubble')].filter(n=>n.checkVisibility()).map(n=>n.textContent),overflow:document.documentElement.scrollWidth>innerWidth,
     buttons:[...document.querySelectorAll('#social-cards button')].filter(n=>n.checkVisibility()).map(n=>{const r=n.getBoundingClientRect();return {id:n.id,hit:n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),fits:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight}})};
   });
   assert.equal(layout.overflow,false);assert.ok(layout.buttons.every(b=>b.hit&&b.fits));
   assert.ok(layout.actors.every(a=>a.head.x>8&&a.head.x<width-8&&a.head.y>70&&a.head.y<height-100),'participants fit camera');
   assert.ok(layout.actors.every(a=>a.head.x<layout.panel.left||a.head.x>layout.panel.right||a.head.y<layout.panel.top-18||a.head.y>layout.panel.bottom),'controls do not cover participants');
   assert.ok(layout.bubbles.length>0,'actual participant speech remains visible');
   await p.screenshot({path:`artifacts/v023-cards-${width}.png`});report.layouts.push({width,height,...layout});
  }
  await p.setViewportSize({width:1280,height:800});await p.locator('#cards-leave').click();await tick(.1);
  assert.equal(await p.locator('#social-cards').isVisible(),false);assert.equal(await p.evaluate(()=>DeckDemo.mode),before.mode);
  assert.equal(await p.evaluate(()=>DeckDemo.pose.yaw),before.yaw);
  await p.locator('#ship-interact').click();await p.locator('#quick-cards').click();await tick(.1);await p.keyboard.press('Escape');await tick(.1);assert.equal(await p.evaluate(()=>DeckDemo.social.state.active.captain),null);
  await p.locator('#ship-interact').click();await p.locator('#quick-cards').click();await tick(.1);await p.evaluate(()=>DeckDemo.view('ship'));await tick(.1);assert.equal(await p.evaluate(()=>DeckDemo.mode),'ship');assert.equal(await p.locator('#social-cards').isVisible(),false);
  assert.deepEqual(errors,[]);report.ok=true;
 }catch(e){report.error=e.stack;await p.screenshot({path:'artifacts/v023-near-failure.png'});throw e}
 finally{report.errors=errors;fs.writeFileSync('artifacts/v023-near-play.json',JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
