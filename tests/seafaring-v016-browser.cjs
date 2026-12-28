const path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 async function station(id){if(await p.locator('#station-'+id).isVisible())await p.locator('#station-'+id).click();else{await p.locator('#ship-interact').click();await p.locator('#quick-'+id).click()}}
 const b=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[],report={};p.on('pageerror',e=>errors.push(e.stack));
 try{
 await p.goto(process.env.V016_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')).href);await p.waitForFunction(()=>window.DeckDemo);
 await p.evaluate(()=>{DeckDemo.life.scale=0;DeckDemo.life.seconds=12*3600;DeckDemo.routine.meeting.day=DeckDemo.life.day;DeckDemo.routine.meeting.phase='done';DeckDemo.routine.illnessChance=0;DeckDemo.routine.fallChance=0;DeckDemo.voyage.chance=0;});
 report.layouts=[];
 for(const [w,h]of [[390,844],[320,568],[844,390],[768,1024],[1440,900],[320,400]]){
  await p.setViewportSize({width:w,height:h});await p.waitForTimeout(150);
  const data=await p.evaluate(()=>({width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,scale:DeckDemo.pose.scale,buttons:['bottom-nav','navigation-bar','view-dock'].map(id=>{const q=document.getElementById(id).getBoundingClientRect();return {id,x:q.x,y:q.y,right:q.right,bottom:q.bottom}})}));
  assert.equal(data.overflow,false);assert.ok(data.scale>0);for(const q of data.buttons){assert.ok(q.x>=0&&q.y>=0&&q.right<=w+1&&q.bottom<=h+1,JSON.stringify(q));}report.layouts.push(data);
  await p.screenshot({path:'artifacts/v016-ui-'+w+'x'+h+'.png'});
 }
 await p.setViewportSize({width:390,height:844});await p.reload();await p.waitForFunction(()=>window.DeckDemo);
 await p.evaluate(()=>{DeckDemo.life.scale=0;DeckDemo.life.seconds=12*3600;DeckDemo.routine.meeting.day=DeckDemo.life.day;DeckDemo.routine.meeting.phase='done';DeckDemo.routine.illnessChance=0;DeckDemo.routine.fallChance=0;DeckDemo.voyage.chance=0;DeckDemo.advance(110)});
 assert.equal(await p.evaluate(()=>DeckDemo.voyage.ships.length),0);
 report.lookout=await p.evaluate(()=>{const c=DeckDemo.sim.crew.find(c=>c.lookoutDuty);return {id:c?.id,moving:c?.moving,job:DeckDemo.routineJobs.find(([id])=>id===c?.id),visual:DeckDemo.crewVisuals[c?.id]}});
 assert.ok(report.lookout.job&&report.lookout.job[1].elapsed>=6);assert.ok(report.lookout.visual.position[1]>190);
 await p.locator('#layers [data-view="0"]').click();await p.waitForTimeout(350);await p.screenshot({path:'artifacts/v016-stations.png'});
 assert.ok(await p.locator('#station-sleep').isVisible());await p.locator('#station-sleep').click();await p.evaluate(()=>DeckDemo.advance(20));
 report.sleep=await p.evaluate(()=>({actor:DeckDemo.sim.crew[6],job:DeckDemo.routineJobs.find(([id])=>id===6)}));
 assert.ok(report.sleep.job&&report.sleep.job[1].private);
 await station('watch');await p.evaluate(()=>DeckDemo.advance(16));assert.equal(await p.evaluate(()=>DeckDemo.routineJobs.find(([id])=>id===6)?.[1].kind),'captainWatch');
 await station('anchor');await p.evaluate(()=>DeckDemo.advance(20));assert.equal(await p.evaluate(()=>DeckDemo.sailing.anchored),true);
 report.capstan=await p.evaluate(()=>DeckDemo.capstan);assert.ok(Math.abs(report.capstan.angle)>.1);
 await station('anchor');await p.evaluate(()=>DeckDemo.advance(20));assert.equal(await p.evaluate(()=>DeckDemo.sailing.anchored),false);
 await station('helm');await p.evaluate(()=>DeckDemo.advance(25));assert.equal(await p.evaluate(()=>DeckDemo.steering.owner),6);
 await station('helm');await p.evaluate(()=>DeckDemo.advance(5));assert.equal(await p.evaluate(()=>DeckDemo.steering.owner),7);
 // Noncaptain selection must not create a new manual route from a deck click.
 await p.locator('#routine-open').click();await p.locator('#crew-card-1').click();await p.locator('#crew-locate').click();assert.equal(await p.evaluate(()=>DeckDemo.selection),1);
 const old=await p.evaluate(()=>JSON.stringify(DeckDemo.sim.crew[1].path));await p.locator('#pause').evaluate(e=>e.click());await p.mouse.click(220,450);assert.equal(await p.evaluate(()=>JSON.stringify(DeckDemo.sim.crew[1].path)),old);await p.locator('#pause').evaluate(e=>e.click());
 await p.locator('#layers [data-view="ship"]').click();await p.setViewportSize({width:1440,height:900});
 await p.evaluate(()=>{DeckDemo.spawnEnemy();DeckDemo.advance(5)});
 assert.ok(await p.evaluate(()=>DeckDemo.fleet.some(d=>d.active)));report.warning=await p.locator('#notice').textContent();
 assert.ok(report.warning.includes('瞭望员'));report.battleLookout=await p.evaluate(()=>DeckDemo.sim.crew.filter(c=>c.lookoutDuty).map(c=>({id:c.id,job:DeckDemo.routineJobs.find(([id])=>id===c.id)})));assert.ok(report.battleLookout[0].job);
 await p.evaluate(()=>{DeckDemo.life.seconds=0;DeckDemo.advance(3)});await p.screenshot({path:'artifacts/v016-night-enemy.png'});
 report.enemy=await p.evaluate(()=>({crew:DeckDemo.duel.foe.crew.map(c=>({id:c.id,node:c.node,action:c.action})),speech:DeckDemo.duel.foe.speech}));assert.ok(report.enemy.speech);
 await p.evaluate(()=>{DeckDemo.spawnEnemy();DeckDemo.spawnEnemy();DeckDemo.advance(6)});assert.equal(await p.evaluate(()=>DeckDemo.fleet.filter(d=>d.active).length),3);
 // Set a real world collision through the same physics tick, no mocked damage.
 const collision=await p.evaluate(()=>{const s=DeckDemo.sailing,f=DeckDemo.duel.foe;s.north=0;s.east=0;s.heading=0;s.speed=11;DeckDemo.steering.heading=0;f.north=340;f.east=0;f.heading=180;f.speed=8;DeckDemo.duel.lastCollision=-10;const before=DeckDemo.damage.repairCost;DeckDemo.advance(.05);return {before,after:DeckDemo.damage.repairCost,enemy:f.breaches};});assert.ok(collision.after>collision.before);report.collision=collision;
 // Loss/restoration must keep the loop and HUD alive.
 await p.evaluate(()=>{const gl=document.getElementById('stage').getContext('webgl2');window.loss=gl.getExtension('WEBGL_lose_context');loss.loseContext()});await p.waitForTimeout(200);assert.ok(await p.locator('#failure').isVisible());await p.evaluate(()=>loss.restoreContext());await p.waitForTimeout(700);assert.ok(await p.locator('#failure').isHidden());
 const frame=await p.evaluate(()=>DeckDemo.stats.frame);await p.waitForTimeout(150);assert.ok(await p.evaluate(()=>DeckDemo.stats.frame)>frame);
 assert.deepEqual(errors,[]);report.ok=true;
 }catch(e){report.error=e.stack;report.errors=errors;await p.screenshot({path:'artifacts/v016-browser-failure.png'});throw e;}finally{fs.writeFileSync('artifacts/v016-browser-report.json',JSON.stringify(report,null,2));await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
