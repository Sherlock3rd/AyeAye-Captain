const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:1440,height:900}}),report={checks:[],errors:[]};p.on('pageerror',e=>report.errors.push(e.message));
 const url=process.env.ADVENTURE_URL||pathToFileURL(path.resolve('decks.html')).href;
 const wait=f=>p.waitForFunction(f,null,{timeout:45000});
 const shot=async n=>{await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.screenshot({path:'artifacts/adventure-'+n+'.png'})};
 const debug=async()=>{if(await p.locator('#debug').isHidden())await p.locator('#debug-toggle').click()};
 const speed=async n=>{await debug();await p.locator('[data-rate="'+n+'"]').click();await p.locator('#debug-close').click()};
 const helm=async()=>{if(await p.locator('#helm').evaluate(e=>e.classList.contains('folded')))await p.locator('#helm-toggle').click()};
 const boot=async()=>{await p.goto(url);await wait(()=>window.DeckDemo?.routine);await p.evaluate(()=>{DeckDemo.life.scale=0;DeckDemo.routine.illnessChance=0});};
 async function land(id){
  if(id)await p.evaluate(id=>{const d=DeckAdventure.species.find(d=>d.id===id);DeckDemo.life.fish.catch={id,kg:d.minKg,cm:d.minCm}},id);
  await wait(()=>DeckDemo.life.fish?.phase==='bite');await p.locator('#reel-fish').click();await wait(()=>DeckDemo.life.fish?.phase==='fight');
  const box=await p.locator('#reel-fish').boundingBox();await p.mouse.move(box.x+box.width/2,box.y+box.height/2);let held=false;
  for(let i=0;i<220;i++){
   const f=await p.evaluate(()=>({done:DeckDemo.life.fish.done,t:DeckDemo.life.fish.tension,phase:DeckDemo.life.fish.phase}));if(f.done){assert.equal(f.phase,'landed');break}
   if(!held&&f.t<.45){await p.mouse.down();held=true}else if(held&&f.t>.73){await p.mouse.up();held=false}
   if(i===10)await shot('fight');await p.waitForTimeout(100);
  }
  await p.mouse.up();await wait(()=>DeckDemo.life.fish.phase==='landed');await wait(()=>DeckDemo.fishing.celebration>3.2);
 }
 try{
  await boot();await speed(4);await wait(()=>DeckDemo.routine.meeting.phase==='open');await wait(()=>!document.getElementById('morning-box').hidden);assert.equal(await p.locator('.plan-card').count(),3);assert.equal(await p.locator('.plan-card svg').count(),3);await p.waitForTimeout(650);await shot('cards');
  await p.setViewportSize({width:390,height:844});await shot('cards-mobile');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.setViewportSize({width:1440,height:900});
  const chosen=await p.locator('[data-policy]').first().getAttribute('data-policy');await p.locator('[data-policy]').first().click();await wait(()=>!!DeckDemo.routine.meeting.event);await shot('event');const event=await p.evaluate(()=>DeckDemo.routine.meeting.event);await p.locator('[data-event="yes"]').click();await wait(()=>DeckDemo.routine.meeting.phase==='done');assert.equal(await p.evaluate(()=>DeckDemo.routine.policy),chosen);assert.ok(await p.locator('#morning-box').textContent().then(s=>s.includes('同意')));await p.locator('#morning-close').click();report.checks.push({name:'illustrated daily cards and resource event',event:event.id});
  await p.evaluate(()=>{DeckDemo.life.seconds=12*3600;DeckDemo.routine.needs.forEach(n=>{n.hunger=0;n.fatigue=0;n.sick=false})});await helm();await p.locator('[data-order="anchor"]').click();await wait(()=>DeckDemo.sailing.speed<.2);await p.locator('#helm-toggle').click();await speed(1);
  assert.equal(await p.locator('#captain-fish').isVisible(),true);assert.equal(await p.locator('#captain-fish').evaluate(e=>e.parentElement===document.body),true);await shot('entry');
  await p.locator('#captain-fish').click();await wait(()=>!!DeckDemo.life.fish);await shot('cast');await land();await shot('landed');assert.ok(await p.evaluate(()=>Object.keys(DeckDemo.life.collection).length===1));assert.ok(await p.evaluate(()=>DeckDemo.life.ledger.some(v=>v.why==='船长钓鱼')));report.checks.push({name:'actual pointer fishing, visible catch, journal and deposit',catch:await p.evaluate(()=>DeckDemo.life.fish.catch),audience:await p.evaluate(()=>DeckDemo.fishing.audience)});
  await p.locator('#fish-box').getByText('图鉴',{exact:true}).click();assert.equal(await p.locator('#catch-grid button').count(),30);await shot('book');await p.locator('#catch-book-close').click();
  await p.locator('#reel-fish').click();await land('catch-26');await shot('boot');assert.ok(await p.evaluate(()=>DeckDemo.log.some(v=>v.kind==='fishing'&&v.text.includes('靴子'))));report.checks.push('junk catch has its own model and crew line');
  await p.locator('#reel-fish').click();await land('catch-30');await shot('treasure');assert.ok(await p.evaluate(()=>DeckDemo.log.some(v=>v.kind==='fishing'&&v.text.includes('宝匣'))));assert.ok(await p.evaluate(()=>DeckDemo.fishing.audience.length>0));report.checks.push('treasure catch has its own model and cheering crew');
  await p.setViewportSize({width:390,height:844});await shot('fishing-mobile');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.locator('#fish-box').getByText('图鉴',{exact:true}).click();await shot('book-mobile');await p.locator('#catch-book-close').click();await p.setViewportSize({width:844,height:390});await shot('fishing-landscape');await p.setViewportSize({width:1440,height:900});
  await p.locator('#quit-fish').click();assert.equal(await p.evaluate(()=>DeckDemo.fishing.active),false);await wait(()=>document.getElementById('monitor').getBoundingClientRect().width>0);const saved=await p.evaluate(()=>JSON.stringify(DeckAdventure.cleanBook(DeckDemo.life.collection)));await p.reload();await wait(()=>window.DeckDemo?.routine);assert.equal(await p.evaluate(()=>JSON.stringify(DeckDemo.life.collection)),saved);report.checks.push('journal survives reload');
  await p.evaluate(()=>{DeckDemo.life.seconds=12*3600;DeckDemo.routine.meeting.phase='done';DeckDemo.life.scale=0});await speed(4);await helm();await p.locator('[data-order="anchor"]').click();await wait(()=>DeckDemo.sailing.speed<.2);await p.locator('#helm-toggle').click();await speed(1);await p.locator('#captain-fish').click();await wait(()=>!!DeckDemo.life.fish);await p.keyboard.press('KeyB');await p.locator('#spawn-enemy').click();await wait(()=>!DeckDemo.fishing.active);assert.equal(await p.evaluate(()=>DeckDemo.life.fish),null);report.checks.push('combat interrupts fishing and restores HUD');
  assert.deepEqual(report.errors,[]);report.ok=true;
 }catch(e){report.failure=e.stack;report.state=await p.evaluate(()=>window.DeckDemo&&({fish:DeckDemo.life.fish,view:DeckDemo.fishing,crew:DeckDemo.sim.crew.map(c=>({id:c.id,x:c.x,z:c.z,ordered:c.ordered})),meeting:DeckDemo.routine.meeting}));await shot('failure');throw e}
 finally{fs.writeFileSync('artifacts/adventure-browser'+(process.env.ADVENTURE_URL?'-online':'')+'.json',JSON.stringify(report,null,2));await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
