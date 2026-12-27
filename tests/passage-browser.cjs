const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],report={routes:[],screens:[],errors},prefix='artifacts/v034-'+(process.env.GAME_URL?'online-':'');
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.setDefaultTimeout(15000);
 const go=async(code)=>{await page.goto(process.env.GAME_URL||require('url').pathToFileURL(path.resolve('decks.html')).href);await page.waitForFunction(()=>window.DeckDemo);await page.evaluate(()=>{const d=DeckDemo;d.voyage.chance=0;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;d.routine.meeting.phase='done';d.routine.needs.forEach(n=>n.hunger=n.fatigue=0);d.social.state.enabled=false;d.advance(15)});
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
   const result=await page.evaluate(()=>{const d=DeckDemo,j=d.journal;return [j.select(DeckWorld.ports[1]),j.select(DeckPassage.world(1000,2700)),j.select(DeckPassage.world(3950,100)),d.ports.state.phase]});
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
    await page.mouse.click(box.x+box.width*3050/(8386+1950),box.y+box.height*(.5-1150/10336*1000/600));
   }else await page.locator('[data-route="'+id+'"]').click();
   assert.equal(await page.locator('#chart-panel').isVisible(),false);
   const state=await page.evaluate(i=>{const d=DeckDemo,r=d.journal.passage;
    for(let k=0;k<35;k++){
     d.advance(12);if(i===3&&d.ports.canDock())d.ports.dock();
     if(i===3?d.ports.state.docked==='b':!d.journal.state.target)break;
    }
    return {path:r.state.path,contacts:d.navigation.contacts,phase:d.ports.state.phase,stage:r.state.stage,status:d.journal.state.status};
   },i);
   console.log(code,id,state.stage,state.status);assert.equal(state.contacts,0);assert.equal(state.stage,i+1);assert.equal(state.path.at(-1),id);
   if(i===3){assert.equal(state.phase,'moored');report.routes.push(state.path);if(code==="11"){await page.evaluate(()=>DeckDemo.advance(35));await page.locator("#shore-places summary").click();await page.locator("#shore-go-board").click();await page.evaluate(()=>DeckDemo.advance(35));await page.locator("#port-choice-service").click();await page.locator("#port-deliver").click();assert.equal(await page.evaluate(()=>DeckDemo.ports.state.completed[0]?.id),"cargo");report.cargoDelivered=true}}
  }
 }
 await go();await chart();
 const box=await page.locator('#chart').boundingBox();await page.mouse.click(box.x+box.width*.20,box.y+box.height*.50);
 assert.equal(await page.evaluate(()=>DeckDemo.journal.state.target?.id),'custom');
 const boundary=await page.evaluate(()=>{const d=DeckDemo,r=d.journal.passage;d.advance(36);d.journal.cancel();Object.assign(d.sailing,DeckPassage.world(2900,-3000));d.advance(.1);const p=DeckPassage.project(d.sailing);return [r.state.stage,p.x<=r.bounds().right+.01,Math.abs(p.y)<=DeckPassage.halfWidth(p.x)+.01]});
 assert.deepEqual(boundary,[0,true,true]);report.boundary=boundary;
 assert.deepEqual(errors,[]);report.ok=true;
 }finally{fs.writeFileSync(prefix+'browser.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});