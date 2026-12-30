const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
fs.mkdirSync('artifacts',{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']}),page=await browser.newPage({viewport:{width:1440,height:900}}),report={ports:[],screens:[],errors:[]};
 page.on('pageerror',e=>report.errors.push(e.message));page.setDefaultTimeout(60000);
 try{
  await page.goto(process.env.DOCKING_URL||require('url').pathToFileURL(path.resolve('decks.html')).href+'?sandbox=1&seed=327');await page.waitForFunction(()=>window.DeckDemo);await page.locator('#game-loading').waitFor({state:'hidden'});
  await page.evaluate(()=>{const d=DeckDemo;d.voyage.chance=0;d.voyage.skeletonWait=7200;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;d.routine.meeting.phase='done';d.social.state.enabled=false;d.advance(35);d.shore.recall();d.advance(100)});
  assert.equal(await page.evaluate(()=>DeckDemo.ports.state.phase),'awaiting');
  // Fixture placement isolates threshold and handover; full natural routes are tested separately.
  for(const id of ['a','b']){
   await page.evaluate(id=>{const d=DeckDemo,p=DeckWorld.ports.find(p=>p.id===id);d.journal.cancel();d.ports.state.docked=null;d.ports.state.phase='sailing';d.journal.passage.depart(id);Object.assign(d.sailing,{north:p.north-501,east:p.east,heading:0,speed:0,sail:0,targetSail:0,anchored:false,docked:false,harborHold:false});Object.assign(d.steering,{heading:0,course:0,engaged:false,approaching:false});d.advance(.1)},id);
   await page.waitForTimeout(150);assert.ok(await page.locator('#harbor-badge').isHidden(),id+' outside threshold');
   await page.evaluate(()=>{DeckDemo.sailing.north+=2;DeckDemo.advance(.1)});await page.waitForFunction(()=>!document.getElementById('harbor-badge').hidden);
   assert.match(await page.locator('#harbor-badge').textContent(),/停靠/);assert.equal(await page.evaluate(()=>DeckDemo.ports.state.phase),'sailing');
   // Retreating from the zone removes the affordance again.
   await page.evaluate(()=>{DeckDemo.sailing.north-=3;DeckDemo.advance(.1)});await page.waitForFunction(()=>document.getElementById('harbor-badge').hidden);
   await page.evaluate(()=>{DeckDemo.sailing.north+=3;DeckDemo.advance(.1)});await page.waitForFunction(()=>!document.getElementById('harbor-badge').hidden);
   if(id==='a')for(const [width,height]of [[1440,900],[390,844]]){
    await page.setViewportSize({width,height});await page.waitForTimeout(250);
    const box=await page.locator('#harbor-badge').boundingBox();assert.ok(box&&box.x>=0&&box.y>=0&&box.x+box.width<=width&&box.y+box.height<=height);
    const file='artifacts/v036-dock-'+width+'.png';await page.screenshot({path:file});report.screens.push(file);
   }
   await page.evaluate(()=>{DeckDemo.journal.state.target={id:'custom',north:5000,east:0};DeckDemo.steering.engaged=true;});
   await page.locator('#harbor-badge').click();
   assert.equal(await page.evaluate(()=>DeckDemo.steering.engaged),false);
   assert.ok(await page.locator('#harbor-badge').isDisabled());
   const handover=await page.evaluate(()=>{const d=DeckDemo;return{hold:d.sailing.harborHold,target:d.journal.state.target,repeat:d.ports.dock(),sail:d.sailing.harborOrderGate('sail100'),anchor:d.sailing.harborOrderGate('anchor'),nav:d.journal.select({north:d.sailing.north+400,east:d.sailing.east})}});
   assert.deepEqual(handover,{hold:true,target:null,repeat:false,sail:false,anchor:false,nav:false});
   const result=await page.evaluate(id=>{const d=DeckDemo;let hits=0,reversed=0,maxStep=0,samples=0;const original=d.ports.update;d.ports.update=function(dt){const s=d.sailing,before={north:s.north,east:s.east,heading:s.heading},pilot=dt>0&&['approaching','berthing'].includes(d.ports.state.phase);original(dt);if(pilot){samples++;const dn=s.north-before.north,de=s.east-before.east,a=before.heading*Math.PI/180;maxStep=Math.max(maxStep,Math.hypot(dn,de));if(dn*Math.cos(a)+de*Math.sin(a)<-.001)reversed++;if(DeckHarborGeometry.shipHits(s).length)hits++;}};
    try{for(let i=0;i<30&&d.ports.state.docked!==id;i++)d.advance(10);}finally{d.ports.update=original;}
    return{id,phase:d.ports.state.phase,docked:d.ports.state.docked,anchored:d.sailing.anchored,hits,reversed,maxStep,samples};},id);
   assert.equal(result.docked,id);assert.equal(result.phase,'moored');assert.equal(result.anchored,true);assert.equal(result.hits,0);assert.equal(result.reversed,0);assert.ok(result.maxStep<7&&result.samples>50);assert.equal(await page.evaluate(()=>DeckDemo.ports.state.pilotTime<5.5),true);report.ports.push(result);
   await page.waitForTimeout(150);assert.ok(await page.locator('#harbor-badge').isHidden());
  }
  // Sail a real route and deliberately wait after arrival before clicking dock.
  await page.goto(require('url').pathToFileURL(path.resolve('decks.html')).href+'?sandbox=1&seed=327');await page.waitForFunction(()=>window.DeckDemo);await page.locator('#game-loading').waitFor({state:'hidden'});
  const waiting=await page.evaluate(()=>{const d=DeckDemo;d.routine.needs.forEach(n=>n.hunger=n.fatigue=0);d.voyage.chance=0;d.voyage.skeletonWait=7200;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;d.routine.meeting.phase='done';d.social.state.enabled=false;d.advance(35);d.shore.recall();d.advance(100);
   if(!d.journal.select(DeckWorld.ports[1]))throw Error('cannot sail to Iron Bay');
   // Keep normal navigation and the stop at the berth, excluding combat encounters.
   const route=d.journal.passage;Object.assign(route.state.leg,{spawned:route.active().enemies,kraken:false,giant:false});
   for(let k=0;k<40&&d.journal.state.target;k++)d.advance(12);if(d.journal.state.target)throw Error('route stalled '+JSON.stringify({status:d.journal.state.status,phase:d.ports.state.phase,contacts:d.navigation.contacts,speed:d.sailing.speed,anchored:d.sailing.anchored,distance:DeckWorld.dist(d.sailing,DeckWorld.ports[1])}));
   d.advance(30);return{contacts:d.navigation.contacts,phase:d.ports.state.phase,canDock:d.ports.canDock(),distance:DeckWorld.dist(d.sailing,DeckWorld.ports[1])};});
  assert.equal(waiting.contacts,0);assert.equal(waiting.phase,'sailing');assert.equal(waiting.canDock,true);assert.ok(waiting.distance<=500);report.waiting=waiting;
  await page.locator('#harbor-badge').click();await page.evaluate(()=>{for(let i=0;i<40&&!DeckDemo.ports.state.docked;i++)DeckDemo.advance(12)});assert.equal(await page.evaluate(()=>DeckDemo.ports.state.docked),'b');
  assert.deepEqual(report.errors,[]);report.ok=true;
 }finally{fs.writeFileSync('artifacts/v036-docking-browser.json',JSON.stringify(report,null,2));await browser.close();}
 console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1});
