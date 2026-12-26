const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage(),errors=[],report={checks:[]};p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 try{
 await p.goto(process.env.V014_URL||pathToFileURL(path.resolve('decks.html')).href);await p.waitForFunction(()=>window.DeckDemo);
 await p.evaluate(()=>{DeckDemo.life.scale=0;DeckDemo.life.seconds=12*3600;DeckDemo.routine.meeting.phase='done';DeckDemo.routine.illnessChance=0;DeckDemo.routine.fallChance=0;DeckDemo.sailing.anchored=true;});
 for(const [width,height]of [[1440,900],[390,844],[320,568],[844,390],[768,1024]]){
  await p.setViewportSize({width,height});await p.locator('[data-view="ship"]').first().click();
  assert.equal(await p.locator('#monitor-canvas').isVisible(),false);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  for(const id of ['hud-compass','hud-speed','ship-time','hud-weather','layers'])assert.ok(await p.locator('#'+id).isVisible());
  for(const mode of ['0','1','2','ship']){await p.locator('#layers [data-view="'+mode+'"]').click();assert.equal(await p.evaluate(()=>DeckDemo.mode),mode);}
  await p.screenshot({path:'artifacts/v014-ui-'+width+'.png'});
  await p.locator('#preview-open').click();assert.ok(await p.locator('#monitor-canvas').isVisible());
  const rect=await p.locator('#monitor').boundingBox();assert.ok(rect.x>=0&&rect.x+rect.width<=width+1);await p.keyboard.press('Escape');
  const contentOverlap=await p.evaluate(()=>{const a=document.querySelector('#life-toolbar').getBoundingClientRect(),b=document.querySelector('#layers').getBoundingClientRect();return Math.min(a.right,b.right)>Math.max(a.left,b.left)+1&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+1});assert.equal(contentOverlap,false);
 }
 report.checks.push('5 viewport layouts, real layer clicks, preview open and Escape close');
 await p.setViewportSize({width:1440,height:900});
 assert.equal(await p.evaluate(()=>DeckDemo.sim.order(1,0,110,-9)),null);
 await p.evaluate(()=>{DeckDemo.life.seconds=0;DeckDemo.routine.needs[6].fatigue=95;DeckDemo.routine.needs.forEach(n=>n.hunger=0);});
 await p.waitForFunction(()=>DeckDemo.routineJobs.some(([id,j])=>id===6&&j.kind==='rest'&&j.elapsed>2),null,{timeout:45000});
 assert.equal(await p.evaluate(()=>DeckDemo.sim.crew[6].deck),0);
 await p.locator('#layers [data-view="0"]').click();await p.screenshot({path:'artifacts/v014-cabin.png'});
 report.checks.push('captain rests in the existing deckhouse; other crew denied entry');
 await p.locator('#layers [data-view="ship"]').click();await p.locator('#helm-toggle').click();
 await p.locator('[data-lighting="on"]').click();await p.waitForFunction(()=>DeckDemo.lighting.spill>0);
 const on=await p.evaluate(()=>({light:DeckDemo.lighting,spill:DeckDemo.sailing.lampSpill}));
 assert.ok(on.light.outlets.some(o=>o.material==='glass'&&o.transmission>0));assert.ok(on.light.outlets.filter(o=>o.material==='timber').every(o=>o.transmission===0));
 await p.locator('#helm-toggle').click();await p.screenshot({path:'artifacts/v014-night-on.png'});
 await p.locator('#helm-toggle').click();await p.locator('[data-lighting="off"]').click();await p.waitForFunction(()=>DeckDemo.lighting.spill===0);assert.ok(await p.evaluate(()=>DeckDemo.sailing.lampSpill.every(p=>p[2]===0)));await p.locator('#helm-toggle').click();await p.screenshot({path:'artifacts/v014-night-off.png'});
 report.checks.push('glass transmits, opaque timber blocks, lamps and water spill extinguish together');
 assert.deepEqual(errors,[]);report.ok=true;
 }catch(e){report.failure=e.stack;report.errors=errors;await p.screenshot({path:'artifacts/v014-failure.png'});throw e;}finally{fs.writeFileSync('artifacts/v014-browser'+(process.env.V014_URL?'-online':'')+'.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
