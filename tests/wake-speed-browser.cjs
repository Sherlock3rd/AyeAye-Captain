// The FTE uses a straight heading and fixed wind before the first turn.
// Select test hull factors to hold precise speeds without bypassing motion.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
const prefix='artifacts/v051-wake';
fs.mkdirSync('artifacts',{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(chrome)?chrome:undefined,args:['--enable-unsafe-swiftshader']});
 const report={errors:[],samples:[],screens:[]};
 const page=await browser.newPage({viewport:{width:1360,height:824}});
 page.on('pageerror',e=>report.errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon.ico'))report.errors.push(m.text().slice(0,550))});
 const shot=async name=>{const file=prefix+'-'+name+'.png';await page.screenshot({path:file});report.screens.push(file)};
 const open=async()=>{
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>window.DeckDemo||document.querySelector('#deck-title[data-ready="true"]'));
  if(await page.locator('#welcome-confirm').isVisible())await page.locator('#welcome-confirm').click();
  if(await page.locator('#title-new').isVisible()){
   await page.locator('#title-new').click();
   await page.locator('input[name=gender][value="male"]').check();
   await page.locator('#title-confirm').click();
  }
  await page.waitForFunction(()=>window.DeckDemo);
  await page.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
  await page.evaluate(()=>{if(!DeckDemo.paused)document.getElementById('pause').click()});
 };
 const near=(x,y)=>assert.ok(Math.abs(x-y)<.0001,x+' vs '+y);
 try{
  await open();await page.evaluate(()=>DeckDemo.advance(9.1));
  assert.equal(await page.evaluate(()=>DeckDemo.fte.state.stage),'helm');
  assert.ok(await page.locator('#fte-briefing').isHidden());
  for(const speed of [3,8,12,16,20]){
   const sample=await page.evaluate(speed=>{
    const d=DeckDemo,s=d.sailing,scene=d.world.root.parent;
    Object.assign(s,{sail:1,targetSail:1,speed,shipSpeed:speed/DeckMotion.CRUISE});
    const {travel,distance,north,east}=s;
    d.advance(6);
    const crest=scene.getObjectByName('Waterline · curling bow sheets');
    const sea=scene.children.find(m=>m.material?.uniforms?.run);
    return {speed:s.speed,hud:document.getElementById('hud-speed').textContent,
      knotsFromPosition:Math.hypot(s.north-north,s.east-east)/6/DeckMotion.UNITS_PER_KNOT,
      knotsFromTravel:(s.travel-travel)/6/DeckMotion.UNITS_PER_KNOT,
      knotsFromDistance:(s.distance-distance)*3600/6,
      height:d.spray.sprayHeight,foam:d.spray.foam,trail:d.spray.trail,
      crest:crest.geometry.attributes.water.getZ(0),run:sea.material.uniforms.run.value};
   },speed);
   const last=report.samples.at(-1);
   report.samples.push(sample);
   for(const key of ['speed','knotsFromPosition','knotsFromTravel','knotsFromDistance'])near(sample[key],speed);
   assert.equal(sample.hud,speed.toFixed(1)+' 节');
   near(sample.crest,sample.run);
   assert.ok(sample.trail&&sample.foam&&sample.crest>0);
   if(last)assert.ok(sample.height>last.height&&sample.crest>last.crest);
   if([3,16].includes(speed))await shot('cutter-'+speed);
  }
  await page.setViewportSize({width:390,height:844});
  await shot('cutter-20-mobile');
  report.stop=await page.evaluate(()=>{
   const d=DeckDemo,s=d.sailing;
   Object.assign(s,{sail:0,targetSail:0,speed:0});d.advance(12.1);
   return {...d.spray};
  });
  for(const key of ['sprayHeight','foam','trail'])assert.equal(report.stop[key],0);
  await page.setViewportSize({width:1360,height:824});
  url.searchParams.set('sandbox','1');
  await open();
  await page.evaluate(()=>{
   const d=DeckDemo;
   d.voyage.chance=0;d.life.scale=0;d.routine.meeting.phase='done';
   d.routine.illnessChance=d.routine.fallChance=0;
   d.advance(15);d.shore.recall();d.advance(90);
  });
  await page.locator('#map-open').click();
  await page.locator('[data-route="fishing"]').click();
  for(const key of ['pilot','half','cruise']){
   const q=await page.evaluate(key=>{
    const d=DeckDemo,s=d.sailing;
    if(key==='pilot')d.advance(1);
    if(key==='half'){
     for(let i=0;i<70&&s.sail<.5;i++)d.advance(1);
    }
    if(key==='cruise'){
     for(let i=0;i<150&&s.sail<1;i++)d.advance(1);
     d.advance(8);
    }
    const {north,east,travel,distance}=s;
    d.advance(.05);
    return {phase:d.ports.state.phase,knots:s.speed,hud:document.getElementById('hud-speed').textContent,
     inHarbor:DeckWorld.inHarbor(s),sail:s.sail,positionStep:Math.hypot(s.north-north,s.east-east),
     travelStep:s.travel-travel,distanceStep:(s.distance-distance)*3600*DeckMotion.UNITS_PER_KNOT,
     contacts:d.navigation.contacts,travel:s.travel,height:d.spray.sprayHeight,trail:d.spray.trail};
   },key);
   report[key]=q;
   if(key!=='half')assert.equal(q.phase,key==='pilot'?'departing':'sailing');
   assert.equal(q.hud,q.knots.toFixed(1)+' 节');
   assert.equal(q.inHarbor,key!=='cruise');
   if(key!=='pilot')assert.equal(q.sail,key==='half'?.5:1);
   near(q.distanceStep,q.travelStep);
   assert.ok(Math.abs(q.positionStep-q.travelStep)<.001);
   assert.ok(q.knots>0&&q.trail&&q.height>0);assert.equal(q.contacts,0);
   await shot('flagship-'+key);
  }
  for(const field of ['knots','height'])assert.ok(report.cruise[field]>report.half[field]&&report.half[field]>report.pilot[field]);
  assert.deepEqual(report.errors,[]);
  report.ok=true;
 }catch(e){report.failure=e.stack;await shot('failure').catch(()=>{});throw e}
 finally{fs.writeFileSync(prefix+'.json',JSON.stringify(report,null,2));await browser.close()}
 console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1});
