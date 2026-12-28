const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),{pathToFileURL}=require('node:url'),path=require('node:path');
fs.mkdirSync('artifacts',{recursive:true});
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']}),p=await b.newPage(),errors=[],report={};p.on('pageerror',e=>errors.push(e.message));try{
const url=new URL(process.env.SHORE_URL||pathToFileURL(path.resolve('decks.html')));
url.searchParams.set('sandbox','1');url.searchParams.set('seed','171');
const load=async()=>{
 await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});await p.waitForFunction(()=>window.DeckDemo);
 await p.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
};
await load();
report.personnel=await p.evaluate(()=>{
 const d=DeckDemo;d.voyage.chance=0;d.life.scale=0;d.routine.meeting.phase='done';d.routine.meeting.day=1;
 d.routine.illnessChance=d.routine.fallChance=0;d.social.state.enabled=false;d.advance(20);
 d.shore.go('crew');d.advance(35);const dismissed=d.ports.personnel(8,false);d.portView.panel.close();
 d.shore.go('board');d.advance(35);const passenger=d.ports.accept('passengers'),survey=d.ports.expeditions.accept('ruin-0');
 d.portView.panel.close();d.shore.recall();d.advance(95);
 return {dismissed,passenger,survey,ashore:d.sim.crew[8].ashore,visible:d.crewVisuals[8].visible,task:d.rescue.tasks[8],
  jobs:d.routineJobs.some(([id])=>id===8),legacy:d.living.some(([id])=>id===8),phase:d.ports.state.phase};
});
assert.ok(report.personnel.dismissed&&report.personnel.ashore);assert.equal(report.personnel.visible,false);assert.equal(report.personnel.jobs,false);assert.equal(report.personnel.legacy,false);assert.equal(report.personnel.task.working,false);
assert.equal(report.personnel.phase,'awaiting');assert.ok(report.personnel.passenger&&report.personnel.survey);
// A real passenger mission now spawns a distant patrol, which must sail
// into line of sight and be reported by the lookout before it can fight.
report.encounter=await p.evaluate(()=>{
 const d=DeckDemo,m=d.ports.state.mission,r=d.journal.passage;
 if(!d.journal.select(DeckPassage.siteById('ruin-0')))throw Error(d.ports.state.message);
 for(let t=0;t<110&&!d.fleet.some(f=>f.active);t++)d.advance(5);
 const patrol=d.voyage.ships.find(s=>m.shipIds.includes(s.id));
 return {spawned:m.spawned,fleet:d.fleet.filter(f=>f.active).map(f=>({id:f.worldId,name:f.foe.name,range:f.range})),
  stock:d.life.stock.cargo,patrol:patrol&&{id:patrol.id,name:patrol.name,warned:patrol.warned,status:patrol.status,distance:DeckWorld.dist(patrol,d.sailing)},
  stop:r.state.stop,survey:d.ports.expeditions.active('ruin-0')};
});
assert.equal(report.encounter.spawned,1);assert.equal(report.encounter.fleet.length,1);
assert.match(report.encounter.fleet[0].name,/委托袭击船/);
assert.equal(report.encounter.fleet[0].id,report.encounter.patrol.id);
assert.ok(report.encounter.survey&&report.encounter.patrol.warned);
await p.screenshot({path:'artifacts/harbor-ambush.png'});
// Sample a storm on a later passage instead of a fixed old map coordinate.
url.searchParams.set('origin','island-0');url.searchParams.set('leg','island-0>island-10');
url.searchParams.set('scene','route');await load();
report.weather=await p.evaluate(()=>{
 const d=DeckDemo,r=d.journal.passage,e=r.active();
 r.state.leg.kraken=false;r.state.leg.spawned=e.enemies;
 Object.assign(d.sailing,DeckPassage.point(e.from,e.to,.5));d.advance(8);
 return {rough:d.sailing.roughness,rain:d.sailing.rain,wind:d.wind.knots,cross:d.sailing.cross};
});assert.ok(report.weather.rough>.7);assert.ok(report.weather.wind>19);assert.deepEqual(errors,[]);report.ok=true;
}finally{fs.writeFileSync('artifacts/harbors-gameplay.json',JSON.stringify({...report,errors},null,2));await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
