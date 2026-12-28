const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});const report={checks:[],errors:[]};
try{for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:width===390?844:900}});page.on('pageerror',e=>report.errors.push(e.message));
 const base=process.env.CHECKPOINT_URL||require('url').pathToFileURL(path.resolve('decks.html')).href;
 await page.goto(base+(base.includes('?')?'&':'?')+'sandbox',{waitUntil:'domcontentloaded',timeout:90000});
 await page.waitForFunction(()=>window.DeckDemo);await page.locator('#game-loading').waitFor({state:'hidden'});
 const leave=async()=>{await page.evaluate(()=>{const d=DeckDemo;d.life.scale=0;d.voyage.chance=0;d.shore.recall();});for(let i=0;i<45&&await page.evaluate(()=>DeckDemo.ports.state.docked);i++)await page.evaluate(()=>DeckDemo.advance(10));assert.equal(await page.evaluate(()=>DeckDemo.ports.state.docked),null);};
 assert.ok(await page.evaluate(()=>{
  const d=DeckDemo;d.ports.locationGate=()=>true;d.ports.accept('fish');d.ports.state.gold=723;d.life.stock.rum=21;
  return d.ports.expeditions.accept('ruin-0')&&d.ports.expeditions.accept('fishing');
 }));
 await leave();assert.ok(await page.evaluate(()=>DeckDemo.checkpoint.available));
 const first=await page.evaluate(()=>JSON.parse(localStorage.getItem(DeckCheckpoint.KEY)));
 assert.equal(first.port,'a');assert.equal(first.data.ports.gold,723);assert.equal(first.data.life.stock.rum,21);assert.equal(first.data.ports.missions[0].id,'fish');
 assert.deepEqual(Object.keys(first.data.passage.jobs),['ruin-0','fishing']);
 // Mutate voyage results and sink through the real flood animation.
 await page.evaluate(()=>{DeckDemo.ports.expeditions.abandon('ruin-0');DeckDemo.journal.passage.state.jobs.fishing.caught=2;});
 await page.evaluate(()=>{const d=DeckDemo;d.ports.state.gold=1;d.life.stock.rum=0;d.ports.state.mission.status='failed';d.sailing.north+=1900;d.flood.sinking=true;});
 await Promise.all([page.waitForEvent('domcontentloaded'),page.evaluate(()=>DeckDemo.advance(11))]);
 await page.waitForFunction(()=>window.DeckDemo?.ports.state.docked==='a');await page.locator('#game-loading').waitFor({state:'hidden'});
 const restored=await page.evaluate(()=>({gold:DeckDemo.ports.state.gold,rum:DeckDemo.life.stock.rum,mission:DeckDemo.ports.state.mission.status,sunk:DeckDemo.flood.sunk,position:[DeckDemo.sailing.north,DeckDemo.sailing.east],fte:DeckDemo.fte.state.stage,damaged:DeckDemo.damage.breaches}));
 assert.equal(restored.gold,723);assert.equal(restored.rum,21);assert.equal(restored.mission,'active');assert.equal(restored.sunk,false);assert.deepEqual(restored.position,[first.data.motion.north,first.data.motion.east]);
 assert.deepEqual(await page.evaluate(()=>DeckDemo.journal.passage.state.jobs),first.data.passage.jobs);
 await page.screenshot({path:'artifacts/v046-'+width+'-recovered.png'});
 // Migrate a pre-v0.46 save with the legacy single contract field.
 await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem(DeckCheckpoint.KEY));s.data.ports.mission=s.data.ports.missions[0];delete s.data.ports.missions;delete s.data.passage.jobs;localStorage.setItem(DeckCheckpoint.KEY,JSON.stringify(s));});
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.DeckDemo?.ports.state.docked==='a');
 assert.deepEqual(await page.evaluate(()=>DeckDemo.ports.contracts().map(m=>m.id)),['fish']);
 assert.equal(await page.evaluate(()=>DeckDemo.ports.expeditions.assignments().length),0);
 // A new departure from the other island supersedes the old checkpoint.
 if(width===390)assert.equal(await page.evaluate(()=>{const d=DeckDemo;d.ports.state.gold=1400;return d.ships.buy('brig8')&&d.ships.equip('brig8',d.ships.suggest('brig8'));}),true);
 await page.evaluate(()=>{const d=DeckDemo,p=DeckWorld.ports[1];d.journal.passage.depart('b');Object.assign(d.ports.state,{docked:'b',phase:'moored',fleetOffset:0,gold:812});Object.assign(d.sailing,{north:p.north,east:p.east,heading:0,anchored:true,docked:true});d.steering.heading=d.steering.course=0;d.shore.state.port=null;d.shore.update(0);});
 await leave();assert.equal(await page.evaluate(()=>DeckDemo.checkpoint.info.port),'b');
 await page.evaluate(()=>{DeckDemo.ports.state.gold=0;DeckDemo.life.stock.rum=0;});await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.DeckDemo?.ports.state.docked==='b');assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),812);
 assert.equal(await page.evaluate(()=>DeckDemo.ships.state.current),width===390?'brig8':'nemesis');
 assert.ok(await page.evaluate(()=>!document.querySelector('dialog[open]')),'old tutorial overlays are closed');
 // A blocked localStorage write must not spend/leave or erase the last good save.
 const failure=await page.evaluate(()=>{const d=DeckDemo,raw=localStorage.getItem(DeckCheckpoint.KEY),original=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('quota')};for(const c of d.sim.crew)c.portAway=false;const result=d.ports.leave();Storage.prototype.setItem=original;return {result,port:d.ports.state.docked,same:raw===localStorage.getItem(DeckCheckpoint.KEY)};});
 assert.deepEqual(failure,{result:false,port:'b',same:true});
 await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem(DeckCheckpoint.KEY));delete s.data.damage;localStorage.setItem(DeckCheckpoint.KEY,JSON.stringify(s));});await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.DeckDemo);assert.equal(await page.evaluate(()=>DeckDemo.checkpoint.available),false);assert.ok(await page.evaluate(()=>DeckDemo.checkpoint.error));
 report.checks.push({width,firstPort:first.port,restored,secondPort:'b',writeFailure:failure,corruptRejected:true});await page.close();
}assert.deepEqual(report.errors,[]);report.ok=true;
}finally{fs.writeFileSync('artifacts/v046-checkpoint'+(process.env.CHECKPOINT_URL?'-online':'')+'.json',JSON.stringify(report,null,2));await browser.close();}console.log(JSON.stringify(report));})().catch(e=>{console.error(e);process.exitCode=1;});
