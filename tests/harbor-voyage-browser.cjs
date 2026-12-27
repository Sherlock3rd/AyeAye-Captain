const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{fs.mkdirSync('artifacts',{recursive:true});const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']}),page=await browser.newPage(),errors=[],report={};page.on('pageerror',e=>errors.push(e.message));try{
 await page.goto(process.env.HARBOR_URL||pathToFileURL(path.resolve('decks.html')).href);await page.waitForFunction(()=>window.DeckDemo);
 await page.evaluate(()=>{const d=DeckDemo;d.voyage.chance=0;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;d.routine.meeting.phase='done';d.routine.needs.forEach(n=>n.hunger=n.fatigue=0);d.social.state.enabled=false;d.advance(15);d.shore.recall();d.advance(90);});
 assert.equal(await page.evaluate(()=>DeckDemo.ports.state.phase),'awaiting');
 report.legs=[];
 for(const id of ['b']){
  await page.evaluate(()=>{const d=DeckDemo;for(const i of [1,2,3]){
    if(!d.journal.select(DeckPassage.stages[i][0]))throw Error('cannot choose '+i);
    for(let k=0;k<24&&d.journal.state.target;k++)d.advance(15);
    if(d.journal.passage.state.stage!==i||d.navigation.contacts)throw Error('failed leg '+i);
  }});
  assert.ok(await page.evaluate(id=>DeckDemo.journal.select(DeckWorld.ports.find(p=>p.id===id)),id));
  let done=false;
  for(let n=0;n<55;n++){
   const state=await page.evaluate(id=>{const d=DeckDemo;d.advance(30);if(d.ports.canDock()&&d.ports.nearest().id===id)d.ports.dock();return {docked:d.ports.state.docked,phase:d.ports.state.phase,contacts:d.navigation.contacts,north:d.sailing.north,east:d.sailing.east,speed:d.sailing.speed,target:d.journal.state.target,status:d.journal.state.status};},id);
   if(n%10===0)console.log(id,n,state.phase,Math.round(state.north),Math.round(state.east));
   assert.equal(state.contacts,0,'route must not touch terrain');
   if(state.docked===id){report.legs.push({...state,seconds:(n+1)*30});done=true;break;}
   if(n===54)throw Error('voyage did not dock '+JSON.stringify(state));
  }
  assert.ok(done);await page.evaluate(()=>{DeckDemo.advance(15);DeckDemo.shore.recall();DeckDemo.advance(100)});assert.equal(await page.evaluate(()=>DeckDemo.ports.state.phase),'awaiting');
 }
 assert.deepEqual(errors,[]);report.ok=true;
 }finally{report.errors=errors;fs.writeFileSync('artifacts/v027-voyage.json',JSON.stringify(report,null,2));await browser.close();}console.log(JSON.stringify(report));})().catch(e=>{console.error(e);process.exitCode=1});
