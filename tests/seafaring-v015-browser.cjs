const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1440,height:900}}),errors=[],report={};p.on('pageerror',e=>errors.push(e.message));
 try{
 await p.goto(process.env.V015_URL||pathToFileURL(path.resolve('decks.html')).href);await p.waitForFunction(()=>window.DeckDemo);
 await p.evaluate(()=>{DeckDemo.life.scale=0;DeckDemo.life.seconds=12*3600;DeckDemo.routine.meeting.phase='done';DeckDemo.routine.illnessChance=0;DeckDemo.routine.fallChance=0;});
 for(const [w,h]of [[1440,900],[390,844],[320,568],[844,390],[768,1024]]){
  await p.setViewportSize({width:w,height:h});await p.locator('#layers [data-view="ship"]').click();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const overlap=await p.evaluate(()=>{const a=document.querySelector('#navigation-bar').getBoundingClientRect(),b=document.querySelector('#layers').getBoundingClientRect();return Math.min(a.right,b.right)>Math.max(a.left,b.left)&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)});assert.equal(overlap,false);
  await p.screenshot({path:'artifacts/v015-ui-'+w+'.png'});
  await p.locator('#preview-open').click();assert.ok(await p.locator('#monitor-canvas').isVisible());await p.keyboard.press('Escape');
 }
 await p.setViewportSize({width:1440,height:900});await p.locator('#layers [data-view="0"]').click();await p.screenshot({path:'artifacts/v015-deck.png'});
 const cats=await p.evaluate(()=>DeckDemo.pets.map(c=>({...c})));assert.deepEqual(cats.map(c=>c.name),['花生','陈皮']);
 await p.locator('#layers [data-view="ship"]').click();
 await p.evaluate(()=>{DeckDemo.sailing.north=1400;DeckDemo.sailing.east=400;});
 await p.waitForFunction(()=>document.querySelector('#notice').classList.contains('alarm'));
 await p.waitForFunction(()=>getComputedStyle(document.querySelector('#notice')).opacity==='1');assert.equal(await p.locator('#notice').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(165, 35, 43)');report.warning=await p.locator('#notice').textContent();await p.screenshot({path:'artifacts/v015-warning.png'});
 await p.evaluate(()=>{DeckDemo.sailing.north=2500;DeckDemo.sailing.east=500;});await p.waitForFunction(()=>DeckDemo.duel.active);
 await p.waitForFunction(()=>Math.abs(DeckDemo.orbit.x-322)<2&&Math.abs(DeckDemo.orbit.z)<2);
 report.orbit=await p.evaluate(()=>DeckDemo.orbit);await p.screenshot({path:'artifacts/v015-encounter.png'});
 assert.ok(await p.evaluate(()=>DeckDemo.pets.every(c=>c.invincible&&!c.combatant)&&DeckDemo.sim.crew.length===16));
 report.errors=errors;assert.deepEqual(errors,[]);report.ok=true;
 }catch(e){report.failure=e.stack;await p.screenshot({path:'artifacts/v015-failure.png'});throw e;}finally{fs.writeFileSync('artifacts/v015-browser'+(process.env.V015_URL?'-online':'')+'.json',JSON.stringify(report,null,2));await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
