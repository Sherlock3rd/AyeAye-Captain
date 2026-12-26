const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{const b=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1440,height:900}}),errors=[],report={};p.on('pageerror',e=>errors.push(e.message));
try{
 await p.goto(process.env.V015_URL||pathToFileURL(path.resolve('decks.html')).href);await p.waitForFunction(()=>window.DeckDemo);
 await p.evaluate(()=>{DeckDemo.life.scale=0;DeckDemo.life.seconds=12*3600;DeckDemo.routine.meeting.phase='done';DeckDemo.routine.illnessChance=0;DeckDemo.routine.fallChance=0;DeckDemo.routine.needs.forEach(n=>{n.hunger=0;n.fatigue=0});DeckDemo.voyage.ships.forEach(s=>s.status='resolved');});
 await p.locator('#debug-toggle').click();await p.locator('[data-rate="4"]').click();await p.locator('#debug-close').click();await p.locator('#helm-toggle').click();await p.locator('[data-order="anchor"]').click();
 await p.waitForFunction(()=>DeckDemo.sailing.anchored&&DeckDemo.sailing.speed===0);
 await p.waitForFunction(()=>DeckDemo.sailing.time>90);
 report.crew=await p.evaluate(()=>DeckDemo.sim.crew.map(c=>({id:c.id,role:c.role,moving:c.moving,x:c.x,z:c.z,deck:c.deck,action:DeckDemo.rescue.tasks[c.id]?.action,job:DeckDemo.routineJobs.find(([id])=>id===c.id)?.[1].kind,legacy:DeckDemo.living.find(([id])=>id===c.id)?.[1].kind})));
 report.choreCount=await p.evaluate(()=>DeckDemo.living.length);assert.ok(report.choreCount>=4);assert.ok(await p.evaluate(()=>DeckDemo.living.filter(([,j])=>j.kind==='fishing').length<=2));
 const idle=report.crew.filter(c=>c.id!==6&&c.id!==7&&!c.moving&&!c.job&&!c.legacy);assert.deepEqual(idle,[]);
 await p.locator('#layers [data-view="0"]').click();await p.locator('#helm-toggle').click();await p.screenshot({path:'artifacts/v015-anchored.png'});
 const before=await p.evaluate(()=>DeckDemo.pets.map(c=>[c.x,c.z]));await p.waitForFunction(a=>DeckDemo.pets.every((c,i)=>Math.hypot(c.x-a[i][0],c.z-a[i][1])>15),before,{timeout:20000});
 await p.evaluate(()=>{DeckDemo.life.seconds=0});await p.locator('#layers [data-view="ship"]').click();await p.locator('#helm-toggle').click();await p.locator('[data-lighting="on"]').click();await p.locator('#helm-toggle').click();await p.waitForFunction(()=>DeckDemo.lighting.spill>0);await p.screenshot({path:'artifacts/v015-soft-night.png'});
 assert.deepEqual(errors,[]);report.errors=errors;report.ok=true;
}catch(e){report.failure=e.stack;await p.screenshot({path:'artifacts/v015-behavior-failure.png'});throw e;}finally{fs.writeFileSync('artifacts/v015-behavior.json',JSON.stringify(report,null,2));await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
