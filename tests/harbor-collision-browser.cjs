const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']}),page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],report={legs:[]};page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(process.env.HARBOR_URL||require('url').pathToFileURL(path.resolve('decks.html')).href);await page.waitForFunction(()=>window.DeckDemo);
  await page.evaluate(()=>{const d=DeckDemo;d.voyage.chance=0;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;d.routine.meeting.phase='done';d.routine.needs.forEach(n=>n.hunger=n.fatigue=0);d.social.state.enabled=false;d.advance(30);});
  await page.waitForTimeout(2700);await page.screenshot({path:'artifacts/v030-harbor-a.png'});
  for(const key of ['board','market','crew','yard','story']){await page.locator('#shore-places summary').click();await page.locator('#shore-go-'+key).click();await page.evaluate(()=>DeckDemo.advance(30));assert.ok(await page.evaluate(key=>DeckDemo.shore.canUse(key),key));if(await page.locator('#port-panel').isVisible())await page.locator('#port-close').click();}
  await page.evaluate(()=>Object.assign(DeckDemo.shoreView.orbit,{panX:230,panZ:30,zoom:3.5,tilt:.65}));await page.waitForTimeout(600);await page.screenshot({path:'artifacts/v030-yard-close.png'});
  for(const id of ['b']){
   await page.locator('#shore-recall').click();await page.evaluate(()=>DeckDemo.advance(100));assert.equal(await page.evaluate(()=>DeckDemo.ports.state.phase),'awaiting');
   await page.evaluate(()=>{const d=DeckDemo;for(const i of [1,2,3]){
    if(!d.journal.select(DeckPassage.stages[i][0]))throw Error('cannot choose '+i);
    for(let k=0;k<24&&d.journal.state.target;k++)d.advance(15);
    if(d.journal.passage.state.stage!==i||d.navigation.contacts)throw Error('failed leg '+i);
  }});
  assert.ok(await page.evaluate(id=>DeckDemo.journal.select(DeckWorld.ports.find(p=>p.id===id)),id));
   let done=false,samples=0;
   for(let n=0;n<60;n++){
    const data=await page.evaluate(id=>{const d=DeckDemo;let reversed=0,hits=0,samples=0;const original=d.ports.update;
     d.ports.update=function(dt){const s=d.sailing,before={north:s.north,east:s.east,heading:s.heading},pilot=dt>0&&['berthing','departing'].includes(d.ports.state.phase);original(dt);if(pilot){samples++;const a=before.heading*Math.PI/180;if((s.north-before.north)*Math.cos(a)+(s.east-before.east)*Math.sin(a)<-.001)reversed++;if(DeckHarborGeometry.shipHits(s).length)hits++;}};
     try{d.advance(20);}finally{d.ports.update=original;}if(d.ports.canDock()&&d.ports.nearest().id===id)d.ports.dock();
     return{docked:d.ports.state.docked,phase:d.ports.state.phase,contacts:d.navigation.contacts,reversed,hits,samples};},id);
    assert.equal(data.reversed,0,'pilot must move bow-first');assert.equal(data.hits,0,'pilot hull overlaps a solid');assert.equal(data.contacts,0,'voyage contacts');samples+=data.samples;
    if(data.docked===id){done=true;report.legs.push({id,seconds:(n+1)*20,samples,contacts:0,reversed:0});break;}
   }
   assert.ok(done,id+' did not dock');assert.ok(samples>100);await page.evaluate(()=>{DeckDemo.advance(35);DeckDemo.shoreView.reset();});await page.waitForTimeout(2700);await page.screenshot({path:'artifacts/v030-harbor-'+id+'-arrived.png'});
  }
  // A straight commanded motion through the pier must be stopped before penetration.
  const blocked=await page.evaluate(()=>{const c=DeckChannel.create(),p={north:0,east:180,heading:270,speed:6,waveX:0,waveZ:0,windTurn:0};c.separate(p);let min=Infinity;for(let i=0;i<50;i++){p.east-=5;c.separate(p);min=Math.min(min,p.east);if(DeckHarborGeometry.shipHits(p).length)return false;}return c.state.contacts>0&&min>0;});assert.ok(blocked);
  assert.deepEqual(errors,[]);report.ok=true;
 }finally{report.errors=errors;fs.writeFileSync('artifacts/v030-browser.json',JSON.stringify(report,null,2));await browser.close();}
 console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1});
