/* Run with node tests/dive-return-weather-browser.cjs or set GAME_URL for Pages. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
const game=process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../decks.html'));

async function check(browser,scenario,viewport){
 const rescue=scenario==='rescue',entry=scenario==='outfit',mobile=viewport.width<600,url=new URL(game),errors=[];
 url.searchParams.set('sandbox','1');url.searchParams.set('scene',scenario);url.searchParams.set('seed',entry?'171':'35');
 if(entry)url.searchParams.set('place','harvest-1');
 const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile});
 page.setDefaultTimeout(90000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',msg=>{if(msg.type()==='error'&&/WebGLProgram|Shader Error/.test(msg.text()))errors.push(msg.text().slice(0,400))});
 // Freeze the live loop, including while waiting for the first WebGL frame.
 // Explicit advances still run the normal simulation and draw the scene.
 if(!entry)await page.addInitScript(()=>{
  function hold(){
   if(!window.DeckDemo?.dive.active())return requestAnimationFrame(hold);
   if(!DeckDemo.paused)document.getElementById('pause').click();
  }
  requestAnimationFrame(hold);
 });
 const sample=seconds=>page.evaluate(dt=>{
  const d=DeckDemo,s=d.sailing,v=d.dive.state,scene=d.world.root.parent;
  d.advance(dt);
  const rain=scene.children.find(o=>o.material?.uniforms?.rain&&o.material.uniforms.slant);
  const ocean=scene.getObjectByName('Ocean surface').material.uniforms;
  return {phase:v.phase,emergency:!!v.emergency,paused:d.paused,diveTime:v.clock,
   simulation:[s.time,s.weatherTime,d.life.seconds,s.distance,s.north,s.east],
   drops:rain.visible&&rain.material.uniforms.rain.value,clock:rain.material.uniforms.clock.value,
   ocean:ocean.clock.value,band:ocean.bands.value[2],seaTime:DeckWaves.time(s),
   heights:[[332,67],[277,78],[397,-65]].map(([x,z])=>DeckWaves.surface(s,x,z))};
 },seconds);
 const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-5,scenario+' expected '+y+', got '+x);
 const moving=(a,b,dt)=>{
  assert.ok(a.drops>0&&b.drops>0,'rain must be drawn');
  near(b.clock-a.clock,dt);near(a.ocean,a.clock);near(b.ocean,b.clock);
  assert.notEqual(a.band,b.band,'ocean shader must receive a new wave phase');
  assert.ok(a.heights.some((h,i)=>Math.abs(h-b.heights[i])>.001),'water beside the ladder must move');
 };
 try{
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(entry=>entry?window.DeckDemo?.dive.preparing:window.DeckDemo?.paused&&DeckDemo.dive.active(),entry);
  await page.locator('#game-loading').waitFor({state:'hidden'});
  if(entry){
   // The outfit dialog blocks simulation steps. Check its background on
   // real animation frames before freezing the loop for precise sampling.
   await page.evaluate(()=>{DeckDemo.sailing.rain=.8});
   const ready=await sample(0);
   await page.waitForFunction(t=>DeckWaves.time(DeckDemo.sailing)>t+.05,ready.seaTime);
   await page.evaluate(()=>document.getElementById('pause').click());
   const held=await sample(0);
   assert.ok(held.paused&&held.clock>ready.clock,'weather must move during preparation');
   assert.deepEqual(held.simulation,ready.simulation);
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
   assert.deepEqual(await sample(0),held,'paused preparation must stay still');
   // Confirmation requires an unpaused voyage. Hold the first entry frame
   // in the same task so a slow renderer cannot skip the waterline.
   await page.evaluate(()=>{
    const pause=document.getElementById('pause');
    pause.click();document.getElementById('dive-confirm').click();pause.click();
   });
   const frames=[await sample(0)];
   assert.equal(frames[0].phase,'enter');
   near(frames[0].clock,held.clock);
   for(const dt of [.34,.43,.17,.39,.54]){
    const frame=await sample(dt);
    assert.equal(frame.phase,'enter');
    moving(frames.at(-1),frame,dt);
    assert.deepEqual(frame.simulation,ready.simulation);
    frames.push(frame);
   }
   const swim=await sample(.21);
   assert.equal(swim.phase,'swim');
   const duration=await page.evaluate(()=>DeckDive.transition);
   near(swim.seaTime-held.seaTime,duration);
   near((await sample(.5)).seaTime,swim.seaTime);
   await page.locator('#dive-return').click();
   const back=await sample(0);
   assert.equal(back.phase,'return');near(back.clock,swim.seaTime);
   assert.deepEqual(back.simulation,ready.simulation);
   console.log(JSON.stringify({scenario,viewport,ready,held,frames,swim,back}));
  }
  const start=await page.evaluate(()=>{
   const d=DeckDemo,v=d.dive.state;
   // Leave the scripted skeleton attack and oxygen loss intact.
   for(let i=0;i<100&&v.phase==='swim';i++)d.advance(.1);
   d.sailing.rain=.8; // Ensure the real rain pass is visible even in clear weather.
   return {phase:v.phase,left:v.ascent-v.clockPhase,emergency:!!v.emergency};
  });
  assert.equal(start.phase,'return');assert.equal(start.emergency,rescue);
  assert.ok(start.left>.8,JSON.stringify(start));
  const a=await sample(start.left-.8),b=await sample(.45);
  assert.equal(a.phase,'return');assert.equal(b.phase,'return');moving(a,b,.45);
  const c=await sample(.75),d=await sample(1.25);
  assert.equal(c.phase,'climb');assert.equal(d.phase,'climb');moving(b,c,.75);moving(c,d,1.25);
  assert.ok(d.paused);
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  assert.deepEqual(await sample(0),d,'paused boarding must stay still');
  const summary=await sample(7);
  assert.equal(summary.phase,'summary');assert.equal(summary.emergency,rescue);
  near(summary.clock-d.clock,summary.diveTime-d.diveTime);
  for(const frame of [b,c,d,summary])assert.deepEqual(frame.simulation,a.simulation,'voyage must stay frozen');
  await page.locator('#dive-finish').click();
  const deck=await sample(0);
  assert.equal(deck.phase,'idle');near(deck.clock,summary.clock);
  near(deck.band,summary.band);deck.heights.forEach((h,i)=>near(h,summary.heights[i]));
  const sailed=await sample(.25);
  near(sailed.simulation[0]-deck.simulation[0],.25);moving(deck,sailed,.25);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({scenario,viewport,return:[a,b],climb:[c,d],summary,deck,sailed}));
 }finally{await page.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{
  await check(browser,'outfit',{width:1440,height:900});
  await check(browser,'outfit',{width:390,height:844});
  await check(browser,'ladder',{width:1440,height:900});
  await check(browser,'rescue',{width:390,height:844});
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
