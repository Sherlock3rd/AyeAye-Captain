const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 fs.mkdirSync('artifacts',{recursive:true});
 const report={routes:[],screens:[],errors:[],observations:[]},errors=report.errors,prefix='artifacts/v051-passage-'+(process.env.GAME_URL?'online-':'');
 const url=new URL(process.env.GAME_URL||require('url').pathToFileURL(path.resolve('decks.html')));url.searchParams.set('sandbox','1');
 let page;
 const go=async(code)=>{
  if(page)await page.close();
  page=await browser.newPage({viewport:{width:1440,height:900}});
  await page.addInitScript(require('./kraken-passage.cjs'));
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.setDefaultTimeout(30000);
  await page.goto(url.href,{timeout:180000,waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.DeckDemo);await page.locator('#game-loading').waitFor({state:'hidden'});
  await page.evaluate(()=>{const d=DeckDemo;d.voyage.chance=0;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;d.routine.meeting.phase='done';d.routine.needs.forEach(n=>n.hunger=n.fatigue=0);d.social.state.enabled=false;d.advance(15)});
 if(code==='11'||code==='10'){
  await page.locator('#shore-places summary').click();await page.locator('#shore-go-board').click();await page.evaluate(()=>DeckDemo.advance(35));
  await page.locator('#port-choice-service').click();await page.locator(code==='11'?'#accept-cargo':'#accept-fish').click();
  await page.locator('#port-map').click();
  assert.ok(await page.locator('#passage-choices button').first().isDisabled());
  if(code==='10')assert.equal(await page.locator('#passage-choices button').count(),1);
  await page.locator('#chart-panel .management-header button').click();await page.locator('#port-close').click();
 }
 await page.evaluate(()=>{const d=DeckDemo;d.shore.recall();d.advance(90)});await page.waitForFunction(()=>DeckDemo.ports.state.phase==='awaiting')};
 const chart=async()=>{await page.locator('#map-open').click();await page.waitForSelector('#chart-panel[open]')};
 try{
 for(const code of ['00','11','10','01']){
  await go(code);await chart();
  if(code==='10'){
   assert.equal(await page.locator('[data-route="wreck"]').count(),0);
   await page.locator('#passage-release').click();await page.locator('#passage-release').click();
   assert.equal(await page.locator('#passage-choices button').count(),2);
  }
  if(code==='00'){
   for(const [width,height]of [[1440,900],[320,568],[390,844],[844,390]]){
    await page.setViewportSize({width,height});await page.waitForTimeout(250);
    const fit=await page.evaluate(()=>['chart-panel','map-main','passage-choices','map-side'].every(id=>{const el=document.getElementById(id);return el.scrollWidth<=el.clientWidth+2}));
    await page.screenshot({path:prefix+width+'.png'});assert.ok(fit,'layout '+width);report.screens.push(width);
   }
   await page.setViewportSize({width:1440,height:900});
   const result=await page.evaluate(()=>{const d=DeckDemo,j=d.journal;return [j.select(DeckWorld.ports[1]),j.select(DeckWorld.chartPoint(1000,2700)),j.select(DeckWorld.chartPoint(3950,100)),d.ports.state.phase]});
   assert.deepEqual(result,[false,false,false,'awaiting']);
   const box=await page.locator('#chart').boundingBox();await page.mouse.click(box.x+box.width*.52,box.y+box.height*.03);
   assert.match(await page.locator('#passage-note').textContent(),/无风带/);
  }
  const names=[+code[0]?'wreck':'fishing','gate',+code[1]?'trade':'pirates','b'];
  for(const [i,id]of names.entries()){
   if(i)await chart();
   if(i===2&&code==='00')await page.screenshot({path:prefix+'gate.png'});
   if(i===0&&code==='00'){
    const box=await page.locator('#chart').boundingBox();
    const target=await page.evaluate(()=>{
     const a=DeckPassage,{x,y}=a.project(a.stages[1][0]),span=a.extent.right-a.extent.left;
     return [(x-a.extent.left)/span,.5-y/span*1000/600+46/600];
    });
    await page.mouse.click(box.x+box.width*target[0],box.y+box.height*target[1]);
   }else await page.locator('[data-route="'+id+'"]').click();
   assert.equal(await page.locator('#chart-panel').isVisible(),false);
   const state=await page.evaluate(i=>{const d=DeckDemo,r=d.journal.passage;
    for(let k=0;k<200;k++){
     d.advance(5);window.finishSeaEncounter();if(i===3&&d.ports.canDock())d.ports.dock();
     if(i===3?d.ports.state.docked==='b':!d.journal.state.target)break;
    }
    const observations=d.log.filter(e=>e.kind.startsWith('coast-')).map(e=>[e.serial,e.kind,e.name,e.text]);
    return {path:r.state.path,contacts:d.navigation.contacts,phase:d.ports.state.phase,stage:r.state.stage,status:d.journal.state.status,observations};
   },i);
   for(const [serial,kind,name,text] of state.observations)if(!report.observations.some(e=>e.code===code&&e.serial===serial))report.observations.push({code,serial,kind,name,text});
   console.log(code,id,state.stage,state.status);assert.equal(state.contacts,0);assert.equal(state.stage,i+1);assert.equal(state.path.at(-1),id);
   if(i===3){assert.equal(await page.evaluate(()=>window.passageEncounters.length),1,'one Kraken per passage');assert.equal(state.phase,'moored');report.routes.push(state.path);if(code==="11"){await page.evaluate(()=>DeckDemo.advance(35));await page.locator("#shore-places summary").click();await page.locator("#shore-go-board").click();await page.evaluate(()=>DeckDemo.advance(35));await page.locator("#port-choice-service").click();await page.locator("#port-deliver").click();assert.equal(await page.evaluate(()=>DeckDemo.ports.state.completed[0]?.id),"cargo");report.cargoDelivered=true}}
  }
 }
 await go();await chart();
 const box=await page.locator('#chart').boundingBox();await page.mouse.click(box.x+box.width*.17,box.y+box.height*.50);
 assert.equal(await page.evaluate(()=>DeckDemo.journal.state.target?.id),'custom');
 const boundary=await page.evaluate(()=>{const d=DeckDemo,r=d.journal.passage;d.advance(36);d.journal.cancel();Object.assign(d.sailing,DeckWorld.chartPoint(2900,-3000));d.advance(.1);const p=DeckPassage.project(d.sailing);return [r.state.stage,p.x<=r.bounds().right+.01,Math.abs(p.y)<=DeckPassage.halfWidth(p.x)+.01]});
 assert.deepEqual(boundary,[0,true,true]);report.boundary=boundary;
 assert.ok(report.observations.length>0,'No landmark was recognised across four voyages');
 assert.deepEqual(errors,[]);report.ok=true;
 }finally{fs.writeFileSync(prefix+'browser.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
