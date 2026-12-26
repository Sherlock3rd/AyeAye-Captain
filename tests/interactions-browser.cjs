const{chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[],report={layouts:[]};page.on('pageerror',e=>errors.push(e.message));
 const wait=()=>page.waitForTimeout(350);
 const quick=async id=>{await page.locator('#ship-interact').click();await page.locator('#quick-'+id).click();await wait()};
 async function layout(){return page.evaluate(()=>{
  const blockers=['#navigation-bar','#layers','#monitor:not(.folded)','#helm','#bottom-nav','#debug-toggle'];
  const failures=[],buttons=[...document.querySelectorAll('#station-actions button:not([hidden]),#bottom-nav button')].filter(b=>b.getClientRects().length);
  const overlap=(a,b)=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;
  for(const b of buttons){const r=b.getBoundingClientRect();
   if(r.width<44||r.height<44||r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1)failures.push(b.id+' bounds');
   if(!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))failures.push(b.id+' covered');
   if(b.closest('#station-actions'))for(const sel of blockers)for(const block of document.querySelectorAll(sel))if(block.getClientRects().length&&overlap(r,block.getBoundingClientRect()))failures.push(b.id+' overlaps '+sel);
  }
  for(let i=0;i<buttons.length;i++)for(let j=i+1;j<buttons.length;j++)if(overlap(buttons[i].getBoundingClientRect(),buttons[j].getBoundingClientRect()))failures.push(buttons[i].id+' overlaps '+buttons[j].id);
  return failures;
 })}
 try{
  await page.goto(process.env.INTERACTION_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')).href);await page.waitForFunction(()=>window.DeckDemo);
  await page.evaluate(()=>{DeckDemo.life.scale=0;DeckDemo.life.seconds=43200;DeckDemo.voyage.chance=0;DeckDemo.routine.meeting.phase='done';DeckDemo.routine.meeting.day=DeckDemo.life.day;DeckDemo.routine.illnessChance=0;DeckDemo.routine.fallChance=0});
  for(const [width,height] of [[390,844],[320,568],[844,390],[768,1024],[1440,900],[320,400]]){
   await page.setViewportSize({width,height});await page.evaluate(()=>DeckDemo.view(0));await wait();assert.deepEqual(await layout(),[]);
   await page.locator('#ship-interact').click();assert.equal(await page.locator('#station-dock').isVisible(),true);assert.deepEqual(await layout(),[]);
   await page.screenshot({path:`artifacts/interactions-${width}x${height}.png`});await page.keyboard.press('Escape');assert.equal(await page.locator('#station-dock').isVisible(),false);
   await page.locator('#preview-open').click();await wait();assert.deepEqual(await layout(),[]);await page.locator('#preview-open').click();
   await page.locator('#helm-toggle').click();await wait();assert.deepEqual(await layout(),[]);await page.locator('#helm-toggle').click();
   report.layouts.push({width,height,markersAndDock:true,panelAvoidance:true});
  }
  await page.setViewportSize({width:390,height:844});await page.evaluate(()=>{DeckDemo.view(0);DeckDemo.advance(0)});await wait();
  assert.equal(await page.evaluate(()=>DeckDemo.interior.roof),false);
  const pick=await page.evaluate(()=>{const q=DeckDemo.project({x:110,y:198,z:-22});return DeckDemo.pick(q.x,q.y)});assert.equal(pick.k,0,'Hidden roof must not intercept cabin floor input');report.cabinPick=pick;
  // Rotate to the other side: the near wall must switch, not remain on a fixed side.
  const before=await page.evaluate(()=>DeckDemo.interior.walls[0]);
  await page.mouse.move(60,500);await page.mouse.down();await page.mouse.move(360,500,{steps:12});await page.mouse.up();await wait();
  const after=await page.evaluate(()=>DeckDemo.interior.walls[0]);assert.notDeepEqual(before,after);report.wallRotation={before,after};
  await page.keyboard.press('r');await wait();
  await page.evaluate(()=>{DeckDemo.routine.needs[6].fatigue=95});await quick('sleep');await page.evaluate(()=>DeckDemo.advance(20));
  const sleep=await page.evaluate(()=>DeckDemo.routineJobs.find(([id])=>id===6)?.[1]);assert.equal(sleep?.private,true);assert.equal(await page.evaluate(()=>DeckDemo.interior.roof),false);await page.screenshot({path:'artifacts/interactions-cabin.png'});
  // The bow is off screen while following the cabin; the dock remains usable.
  await quick('watch');await page.evaluate(()=>DeckDemo.advance(20));assert.equal(await page.evaluate(()=>DeckDemo.routineJobs.find(([id])=>id===6)?.[1].kind),'captainWatch');
  await quick('anchor');assert.equal(await page.evaluate(()=>!!DeckDemo.orders.anchor||DeckDemo.orders.pending==='anchor'),true);
  await page.locator('#ship-interact').click();assert.equal(await page.locator('#quick-anchor').isDisabled(),true);await page.keyboard.press('Escape');
  await page.evaluate(()=>DeckDemo.advance(25));assert.equal(await page.evaluate(()=>DeckDemo.sailing.anchored),true);
  await quick('anchor');await page.evaluate(()=>DeckDemo.advance(25));assert.equal(await page.evaluate(()=>DeckDemo.sailing.anchored),false);
  await quick('helm');await page.evaluate(()=>DeckDemo.advance(35));assert.equal(await page.evaluate(()=>DeckDemo.steering.owner),6);assert.equal(await page.evaluate(()=>DeckDemo.interior.roof),true,'Helm needs a visible quarterdeck');
  await quick('helm');await page.evaluate(()=>DeckDemo.advance(6));assert.equal(await page.evaluate(()=>DeckDemo.steering.owner),7);
  // Gameplay actions are unavailable from a hidden deck or distant view.
  await page.evaluate(()=>DeckDemo.view(2));await wait();assert.equal(await page.locator('#ship-interact').isVisible(),false);
  await page.evaluate(()=>DeckDemo.view(0));await quick('watch');await page.evaluate(()=>DeckDemo.advance(20));assert.equal(await page.evaluate(()=>DeckDemo.routineJobs.find(([id])=>id===6)?.[1].kind),'captainWatch');
  await page.evaluate(()=>DeckDemo.view('ship'));await wait();assert.equal(await page.evaluate(()=>DeckDemo.interior.roof),true);assert.ok(await page.evaluate(()=>DeckDemo.interior.walls.every(w=>w.every(x=>!x.cut))));
  // Native keyboard activation must not pause or issue unrelated movement.
  await page.evaluate(()=>DeckDemo.view('0'));await wait();
  const paused=await page.evaluate(()=>DeckDemo.paused);await page.locator('#ship-interact').focus();await page.keyboard.press('Space');assert.equal(await page.locator('#station-dock').isVisible(),true);assert.equal(await page.evaluate(()=>DeckDemo.paused),paused);await page.keyboard.press('Escape');
  await page.locator('#warehouse-open').click();await wait();assert.equal(await page.locator('#station-actions button:visible').count(),0);await page.keyboard.press('Escape');
  assert.deepEqual(errors,[]);report.ok=true;report.actions=['sleep','watch','anchor','weigh','helm','handover','cross-layer'];
 }catch(e){report.failure=e.stack;await page.screenshot({path:'artifacts/interactions-failure.png'});throw e}
 finally{report.errors=errors;fs.writeFileSync('artifacts/interactions-report.json',JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
