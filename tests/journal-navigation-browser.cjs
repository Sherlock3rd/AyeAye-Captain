/* The chart can no longer order an arbitrary ocean coordinate. The four
 * historical open-water clicks remain negative cases, then use real stops. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await b.newPage(),report=[],errors=[];
 p.on('pageerror',e=>errors.push(e.message));fs.mkdirSync('artifacts',{recursive:true});
 const url=new URL(process.env.JOURNAL_URL||pathToFileURL(path.resolve('decks.html')));
 url.searchParams.set('sandbox','1');url.searchParams.set('seed','111');
 try{
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});await p.waitForFunction(()=>window.DeckDemo,null,{timeout:120000});
  await p.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
  await p.evaluate(()=>{
   const d=DeckDemo;d.life.scale=0;d.routine.meeting.phase='done';d.routine.illnessChance=d.routine.fallChance=0;
   d.routine.needs.forEach(n=>n.hunger=n.fatigue=0);d.social.state.enabled=false;
   // Dive waypoints only appear on the chart while their surveys are active.
   d.advance(15);d.shore.go('board');d.advance(35);
   for(const id of ['wreck-1','harvest-1'])if(!d.ports.expeditions.accept(id))throw Error('survey unavailable: '+id);
   d.portView.panel.close();d.shore.recall();d.advance(95);
  });
  const rejected=await p.evaluate(()=>{
   const j=DeckDemo.journal;
   return [{north:-1600,east:-1600},{north:2700,east:0},{north:120,east:0},{north:0,east:1500},
    DeckWorld.targets.gate,DeckPassage.stages.at(-1)[0]].map(p=>j.select(p));
  });
  assert.deepEqual(rejected,Array(6).fill(false));
  for(const id of ['wreck-1','harvest-1','island-4']){
   await p.locator('#map-open').click();
   await p.locator('[data-route="'+id+'"]').click();
   const result=await p.evaluate(id=>{
    const d=DeckDemo,j=d.journal,r=j.passage,leg=r.state.leg,s=d.sailing;
    if(j.state.target?.id!==id)throw Error('chart did not select '+id);
    // Hold combat out of this navigation-only run. All three targets must
    // share the same state even if a player pauses at each dive site.
    leg.spawned=r.active().enemies;
    const target=j.state.target,start=s.time;
    for(let i=0;i<65&&j.state.target&&s.time-start<300;i++)d.advance(5);
    d.advance(10);
    return {id,serial:leg.serial,arrivals:j.state.arrivals,status:j.state.status,speed:s.speed,contacts:d.navigation.contacts,
     stop:r.siteHere()?.id||r.current().id,goal:r.goal()?.id||r.current().id,anchored:s.anchored,distance:DeckWorld.dist(target,s)};
   },id);
   report.push(result);console.log(id,result.status,result.distance.toFixed(1));
   assert.equal(result.arrivals,report.length);assert.equal(result.serial,1);
   assert.equal(result.stop,id);assert.equal(result.contacts,0);
   assert.equal(result.goal,'island-4');assert.ok(result.speed<.7);assert.ok(result.distance<375);
  }
  assert.equal(report.at(-1).anchored,true);assert.deepEqual(errors,[]);
 }finally{
  fs.writeFileSync('artifacts/journal-navigation.json',JSON.stringify(report,null,2));await b.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
