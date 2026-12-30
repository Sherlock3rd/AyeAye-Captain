/* Real-time lens rotation and an intentional scrape against a foundation.
   The rehearsal runs in an isolated document, including the collision. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
url.search='sandbox=1&seed=327&scene=strait&place=gate';
const dir='artifacts/lighthouses';
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const executablePath=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(executablePath)?executablePath:undefined,
  args:['--enable-unsafe-swiftshader']});
 const errors=[],report={errors};
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  page.setDefaultTimeout(120000);
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errors.push(m.text().slice(0,520))});
  const shot=key=>page.screenshot({path:dir+'/'+key+'.png'});
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.DeckDemo&&DeckDemo.journal.passage.active());
  await page.locator('#game-loading').waitFor({state:'hidden'});
  // Zoom out once to include both physical banks at the standard ship angle.
  await page.mouse.move(720,450);await page.mouse.wheel(0,180);
  await page.evaluate(()=>{
   const d=DeckDemo;if(!d.paused)document.getElementById('pause').click();
   d.life.scale=0;d.life.seconds=11*3600;
   const s=d.sailing,[a,b]=DeckPassage.lighthouses.filter(q=>q.siteId==='gate');
   const mid={north:(a.north+b.north)/2,east:(a.east+b.east)/2};
   for(let i=0;i<40&&DeckTactics.local(s,mid).x>50;i++)d.advance(.65);
  });
  const inspect=()=>page.evaluate(()=>{
   const d=DeckDemo,s=d.sailing;
   const towers=[...d.sitesView.entries.values()].filter(g=>g.visible&&g.userData.collider?.siteId==='gate');
   return {day:s.daylight,time:s.time,contacts:d.navigation.contacts,lights:towers.map(g=>{
    const c=g.userData.collider,l=g.light,p=l.pivot.getWorldPosition(new THREE.Vector3()).project(d.camera);
    return {id:c.id,x:p.x,y:p.y,turn:l.pivot.rotation.y,power:l.material.uniforms.brightness.value,
     gap:DeckWorld.dist(c,DeckTactics.offset(s,g.position.x-310,g.position.z))};
   })};
  });
  for(const [width,height] of [[1440,900],[390,844]]){
   await page.setViewportSize({width,height});
   for(const hour of [11,21]){
    await page.evaluate(hour=>{
     const d=DeckDemo;d.life.seconds=hour*3600;d.advance(.06);
    },hour);
    const id=width+'-'+hour,live=report[id]=await inspect();
    assert.equal(live.contacts,0);assert.equal(live.lights.length,2);
    assert.ok(live.lights.every(q=>q.power>0&&q.gap<1e-6&&Math.abs(q.x)<1&&Math.abs(q.y)<1));
    await shot(id);
   }
   const day=report[width+'-11'],dark=report[width+'-21'];
   assert.ok(dark.lights.every((q,i)=>q.power>day.lights[i].power));
  }
  // The lens can reverse between two frames and revisit the same angle.
  // Sample on both sides of a possible turning point in simulated time.
  const sweep=report.sweep=[report['390-21']];
  for(let i=0;i<2;i++){
   await page.evaluate(()=>DeckDemo.advance(.45));
   sweep.push(await inspect());
  }
  for(const lamp of sweep[0].lights){
   const turns=sweep.map(frame=>frame.lights.find(q=>q.id===lamp.id).turn);
   assert.ok(Math.max(...turns)-Math.min(...turns)>.025);
  }
  report.clear=await page.evaluate(()=>{
   const d=DeckDemo;d.advance(25);
   return {contacts:d.navigation.contacts,seen:d.journal.passage.state.leg?.seen,target:d.journal.state.target?.id};
  });
  assert.deepEqual(report.clear,{contacts:0,seen:['gate'],target:'b'});
  await page.setViewportSize({width:1440,height:900});
  report.impact=await page.evaluate(()=>{
   const d=DeckDemo,s=d.sailing,l=DeckPassage.lighthouses.find(q=>q.siteId==='gate'&&q.side<0);
   const heading=l.bearing/DeckTactics.rad,[length,beam]=DeckHarborGeometry.lightHull(s);
   d.life.seconds=11*3600;d.journal.cancel();
   // Start just outside the stern-to-bow capsule. No target and no canvas
   // keep the lookout from turning away before contact.
   Object.assign(s,DeckTactics.offset({...l,heading},-length-beam-l.r-4,0),
    {heading,speed:9,sail:0,targetSail:0,anchored:false,turnRate:0});
   Object.assign(d.steering,{heading,course:heading,rate:0,rudder:0});
   d.advance(.4);
   return {contacts:d.navigation.contacts,speed:s.speed,distance:DeckWorld.dist(s,l),blocked:DeckHarborGeometry.shipHits(s)};
  });
  await shot('impact');
  assert.equal(report.impact.contacts,1);assert.deepEqual(report.impact.blocked,[]);assert.ok(report.impact.speed<5);
  report.recovery=await page.evaluate(()=>{
   const d=DeckDemo,l=DeckPassage.lighthouses.find(q=>q.siteId==='gate'&&q.side<0);
   const helm=d.journal.select(DeckWorld.ports[1]);
   d.advance(30);
   return {helm,contacts:d.navigation.contacts,distance:DeckWorld.dist(d.sailing,l),blocked:DeckHarborGeometry.shipHits(d.sailing)};
  });
  assert.ok(report.recovery.helm&&report.recovery.distance>report.impact.distance+350);
  assert.equal(report.recovery.contacts,1);assert.deepEqual(report.recovery.blocked,[]);
  assert.deepEqual(errors,[]);
 }finally{
  fs.writeFileSync(dir+'/report.json',JSON.stringify(report,null,2));await browser.close();
 }
 console.log('Dual lights in two layouts, day and night, passage and impact recovery passed');
})().catch(e=>{console.error(e);process.exitCode=1});
