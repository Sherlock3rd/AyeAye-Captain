const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const berth=require('./shipyard-berth.cjs');
fs.mkdirSync('artifacts',{recursive:true});
const exe=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
(async()=>{const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(exe)?exe:undefined,args:['--enable-unsafe-swiftshader']});
const url=new URL(process.env.SHIPS_URL||require('url').pathToFileURL(path.resolve('decks.html')));
const report={ships:[],errors:[],screens:[],online:url.protocol!=='file:'};
const output='artifacts/v051-ships'+(report.online?'-online':'');
url.searchParams.set('sandbox','1');url.searchParams.set('scene','refit');url.searchParams.set('place','fleet');url.searchParams.set('seed','327');
let page;
const snap=async name=>{await page.locator('#game-loading').waitFor({state:'hidden'});const f=output+'-'+name+'.png';await page.screenshot({path:f});report.screens.push(f)};
const health=()=>page.evaluate(()=>{
 const d=DeckDemo,k=d.kraken.state;
 return {check:d.ships.check('nemesis',d.ships.suggest('nemesis')),repair:d.ports.repairCost(),
  kraken:{phase:k.phase,result:k.result,total:k.total,flooding:k.flooding,shots:k.hitCount,
   strikes:k.strikes.map(({kind,at})=>[kind,at]),intercepts:k.intercepts.map(({kind,at})=>[kind,at])},
  rum:d.life.stock.rum,gold:d.ports.state.gold,transports:d.rescue.transports,
  crew:d.sim.crew.filter(c=>!c.ashore).map(c=>({id:c.id,name:c.name,deck:c.deck,x:c.x,z:c.z,
   moving:c.moving,orders:c.ordered,aerial:c.aerialReturn,lookout:c.lookoutDuty,order:c.captainOrder,
   task:d.rescue.tasks[c.id]}))};
});
async function start(){
 // The previous hull may have a valid departure save. Give every purchase
 // its own storage so we can verify the fleet before and after confirmation.
 if(page)await page.close();
 page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.addInitScript(require('./kraken-passage.cjs'));
 page.on('pageerror',e=>report.errors.push(e.message));page.setDefaultTimeout(75000);
 await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
 await page.waitForFunction(()=>window.DeckDemo);
 await page.locator('#game-loading').waitFor({state:'hidden'});
 // The register is intentionally available only in the isolated rehearsal.
 // Start each purchase with the original 900-gold, unmodified fleet.
 await page.locator('#ship-close').click();
 await page.evaluate(()=>{
  const {ships,ports}=DeckDemo;
  if(!DeckSceneLab.fleet||!DeckSceneLab.preview)throw Error('not isolated');
  ships.state.owned=['nemesis'];
  ports.state.gold=900;
  for(const row of Object.values(ports.state.upgradesByShip))Object.assign(row,DeckRefit.initial());
  ports.applyRefit();
 });
 assert.equal(await page.evaluate(()=>DeckDemo.ships.state.current),'nemesis');
 await page.evaluate(()=>{const d=DeckDemo;d.voyage.chance=0;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;d.routine.meeting.phase='done';d.social.state.enabled=false;d.advance(18)});}
try{
 await start();await page.locator('#shore-crew-overview').click();assert.deepEqual(await page.locator('#crew-results [data-person]').evaluateAll(es=>es.slice(0,2).map(e=>e.dataset.person)),['6','7']);const titles=(await page.locator('.position-title').allTextContents()).join(' ');for(const profession of ['水手','厨师','医生','木匠','瞭望员'])assert.ok(titles.includes(profession));await page.locator('#routine-panel .management-header button').click();
 await page.locator('#shore-ship-overview').click();assert.equal(await page.locator('[data-ship]').count(),3);assert.ok(await page.locator('.ship-detail>.ship-portrait').evaluate(async e=>{await e.decode();return e.complete&&e.naturalWidth>0}));
 for(const [width,height]of [[1440,900],[390,844],[320,740],[844,390]]){await page.setViewportSize({width,height});await page.locator('[data-ship="cutter2"]').click();await snap('management-'+width);assert.ok(await page.locator('#ship-panel').evaluate(e=>e.scrollWidth<=e.clientWidth+2));await page.locator('#ship-buy').click();await page.locator('#ship-cancel').click();assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),900);}
 await page.locator('#ship-close').click();
 for(const [id,count]of [['brig8',8],['cutter2',2]]){
  await start();await page.setViewportSize({width:1440,height:900});
  await page.evaluate(berth,'island-13');await page.locator('#shipyard-open').click();
  await page.locator('#port-choice-service').click();await page.locator('[data-refit-key=mainDeck]').click();
  await page.locator('#refit-upgrade').click();await page.locator('#port-close').click();
  const deck=()=>page.evaluate(()=>[DeckDemo.ports.state.upgrades.mainDeck,DeckDemo.sim.roomPace?.(0,260)??1]);
  assert.deepEqual(await deck(),[1,1.06]);await page.evaluate(berth,'a');await page.locator('#shore-ship-overview').click();await page.locator('[data-ship="'+id+'"]').click();
  const before=await page.evaluate(()=>({gold:DeckDemo.ports.state.gold,wages:DeckDemo.ports.dailyWages(),stock:{...DeckDemo.life.stock}}));
  await page.locator('#ship-buy').click();await page.locator('#ship-confirm').click();assert.equal(await page.evaluate(()=>DeckDemo.ships.state.current),'nemesis');
  const paid=await page.evaluate(()=>DeckDemo.ports.state.gold);assert.equal(paid,before.gold-(id==='brig8'?600:300));
  assert.equal(await page.evaluate(id=>DeckDemo.ships.buy(id),id),false);assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),paid);
  assert.equal(await page.locator('[data-embark]:checked').count(),count);await page.locator('#ship-equip').click();await page.locator('#ship-cancel').click();assert.equal(await page.evaluate(()=>DeckDemo.sim.crew.filter(c=>!c.ashore).length),16);
  await page.locator('#ship-equip').click();await page.locator('#ship-confirm').click();assert.equal(await page.evaluate(()=>DeckDemo.ships.state.current),id);assert.equal(await page.evaluate(()=>DeckDemo.sim.crew.filter(c=>!c.ashore).length),count);assert.equal(await page.evaluate(()=>DeckDemo.ports.dailyWages()),before.wages);assert.deepEqual(await page.evaluate(()=>DeckDemo.life.stock),before.stock);
  assert.deepEqual(await deck(),[0,1]);
  await snap(id+'-equipped');await page.locator('#ship-close').click();await page.evaluate(()=>DeckDemo.advance(25));await page.locator('#shore-recall').click();
  const departure=await page.evaluate(()=>{const d=DeckDemo;for(let i=0;i<30&&d.ports.state.phase!=='awaiting';i++)d.advance(10);return {phase:d.ports.state.phase,crew:d.sim.crew.filter(c=>!c.ashore).length,anchor:d.sailing.anchored,scale:d.world.root.scale.toArray()};});assert.equal(departure.phase,'awaiting',id+JSON.stringify(departure));assert.equal(departure.anchor,false);assert.equal(departure.crew,count);
  assert.ok(await page.locator('#shore-ship-overview').isHidden());assert.equal(await page.evaluate(()=>DeckDemo.ships.equip('nemesis',DeckDemo.ships.suggest('nemesis'))),false);
  const voyage=await page.evaluate(()=>{
    const d=DeckDemo,legs=[];
    // Iron Bay is now the first waypoint. Sail out through the first open
    // sea to the first dangerous waters and retrace that trail to the port.
    const route=['b','bell','palms','confluence','whitesail','dawntide','channel','tails','firs'];
    for(const i of [...route,...route.slice(0,-1).reverse()]){
      const dest=DeckPassage.nodes.find(p=>(p.feature||p.id)===i);
      const r=d.journal.passage;
      if(!d.journal.select(dest))throw Error('route denied '+i+' '+[r.restriction(dest),d.ports.state.phase,r.current().id,d.ports.state.message].join(' '));
      // Offer one Kraken encounter to both vessels, keeping independent
      // patrols out of this embarkation and return trip.
      Object.assign(r.state.leg,{spawned:r.active().enemies,giant:false,kraken:i==='firs'});
      d.voyage.skeletonWait=60000;
      for(let k=0;k<400&&d.journal.state.target&&!d.navigation.contacts&&!d.flood.sinking;k++){d.advance(5);window.finishSeaEncounter();}
      d.advance(12);
      if(i==='b'&&!legs.length){
       // Record the intermediate port before ordering the next leg.
       if(!d.ports.dock())throw Error('cannot dock at Iron Bay '+d.ports.state.message);
       for(let n=0;n<45&&!d.ports.state.docked;n++)d.advance(10);
       d.advance(25);
       if(d.ports.state.docked!=='b'||!d.shore.recall())throw Error('cannot depart Iron Bay');
       d.advance(115);
      }
      const s=d.sailing;
      legs.push({id:dest.id,...DeckWorld.project(s),heading:s.heading,speed:s.speed,distance:DeckWorld.dist(s,dest),contacts:d.navigation.contacts});
      if(d.journal.state.target||d.navigation.contacts)throw Error('navigation '+i+' '+JSON.stringify({
        legs,helm:d.steering,hazard:d.navigation.hazard?.id,orders:d.orders,wind:d.wind.world,sail:s.sail,targetSail:s.targetSail
      }));
    }
    return {legs,encounters:window.passageEncounters,contacts:d.navigation.contacts,phase:d.ports.state.phase,canDock:d.ports.canDock(),distance:DeckWorld.dist(d.sailing,DeckWorld.ports[1]),crew:d.sim.crew.filter(c=>!c.ashore).length};
  });
  assert.equal(voyage.contacts,0);assert.equal(voyage.canDock,true);await snap(id+'-sailing');
  await page.locator('#harbor-badge').click();const arrival=await page.evaluate(()=>{const d=DeckDemo;for(let i=0;i<50&&!d.ports.state.docked;i++)d.advance(10);return {port:d.ports.state.docked,phase:d.ports.state.phase,anchor:d.sailing.anchored};});assert.equal(arrival.port,'b',id+JSON.stringify(arrival));assert.equal(arrival.anchor,true);await page.evaluate(()=>DeckDemo.advance(25));
  assert.equal(voyage.encounters.length,id==='brig8'?1:0);
  if(await page.evaluate(()=>DeckDemo.ports.repairCost()>0)){
   assert.equal(await page.locator('#shore-go-yard').count(),0);
   await page.evaluate(berth,'island-13');await page.locator('#shipyard-open').click();
   const [cost,gold]=await page.evaluate(()=>[DeckDemo.ports.repairCost(),DeckDemo.ports.state.gold]);
   await page.locator('#port-choice-quote').click();
   assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),gold);
   await page.locator('#port-choice-repair').click();
   assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),gold-cost);
   assert.equal(await page.evaluate(()=>DeckDemo.ports.repairCost()),0);
   await page.locator('#port-close').click();await page.evaluate(berth,'b');
  }
  const ready=await health();assert.equal(ready.check,'',JSON.stringify(ready));assert.deepEqual(await deck(),[0,1]);
  await page.locator('#shore-ship-overview').click();await page.locator('[data-ship="nemesis"]').click();assert.equal(await page.locator('[data-embark]:checked').count(),16);await page.locator('#ship-equip').click();await page.locator('#ship-confirm').click();assert.equal(await page.evaluate(()=>DeckDemo.sim.crew.filter(c=>!c.ashore).length),16);assert.deepEqual(await deck(),[1,1.06]);report.ships.push({id,count,departure,voyage,arrival,restored:16});
 }
 assert.deepEqual(report.errors,[]);report.ok=true;
}catch(e){report.state=await health();report.failure=e.stack;await snap('failure');throw e;}finally{fs.writeFileSync(output+'.json',JSON.stringify(report,null,2));await browser.close();}console.log(JSON.stringify(report));})().catch(e=>{console.error(e);process.exitCode=1});
