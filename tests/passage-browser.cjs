/* Visit every connection under the real helm, sails, weather, collision,
   market and checkpoint systems. SAIL_BACK=1 covers both directions.
   SAIL_EVADE=1 includes patrols and vessel avoidance in the time budget. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const evade=process.env.SAIL_EVADE==='1';
const A=require('../src/deck-passage.js'),prefix='artifacts/v053-'+(evade?'evade-':'')+(process.env.GAME_URL?'online-':'')+(process.env.SAIL_BACK?'roundtrip-':'');
fs.mkdirSync('artifacts',{recursive:true});
const url=new URL(process.env.GAME_URL||require('node:url').pathToFileURL(path.resolve('decks.html')));
url.searchParams.set('sandbox','1');url.searchParams.set('seed','171');
const routes=[
 ['b','bell','palms','tails','red-rock','fangs','crown','return'],
 ['green','wreck','shell','tails','firs','watch','black-tower','return'],
 ['green','gull','moon','turtle','anchor','pipes','black-tower','return'],
 ['b','wreck','shell','turtle','anchor','watch','crown','return'],
 ['b','wreck','shell','turtle','firs','fangs','crown','return'],
 ['b','wreck','palms','tails','firs','fangs','crown','return'],
 ['b','a']
].map(stops=>stops.length<3?stops:[
 ...stops.slice(0,3),'confluence','whitesail','dawntide','channel',
 ...stops.slice(3,6),'fourwinds','cloudgate','dusk','stormgate',...stops.slice(6)
]);
const report={runs:[],errors:[]};
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 let p;
 const shot=name=>p.screenshot({path:prefix+name+'.png'});
 try{
 for(const [index,ids] of routes.entries()){
  if(p)await p.close();
  p=await b.newPage({viewport:{width:1440,height:900}});
  p.setDefaultTimeout(75000);
  p.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)});
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
  await p.waitForFunction(()=>window.DeckDemo);await p.locator('#game-loading').waitFor({state:'hidden'});
  await p.evaluate(()=>{
   const d=DeckDemo;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;
   d.routine.meeting.phase='done';d.routine.needs.forEach(n=>n.hunger=n.fatigue=0);d.social.state.enabled=false;
   d.advance(15);d.shore.recall();d.advance(92);
   const j=d.journal,update=j.update;
   j.update=function(){const was=j.state.arrivals;update();if(was!==j.state.arrivals)window.arrivedAt=d.sailing.time};
  });
  const log=[];
  report.runs.push(log);
  const itinerary=process.env.SAIL_BACK&&ids.length>2?[...ids,...ids.slice(0,-1).reverse(),'a']:ids;
  for(const [stage,id] of itinerary.entries()){
   const node=A.nodes.find(q=>(q.feature||q.id)===id);
   await p.locator('#map-open').click();
   if(!index&&!stage){
    assert.equal(await p.locator('#map-side,#map-encounters,#weather-auto,#passage-release,#chart-cancel').count(),0);
    assert.equal(await p.locator('#passage-choices [data-route=gate]').count(),0);
    for(const kind of ['wreck','ruin','harvest'])
      assert.equal(await p.locator('#passage-choices [data-route^="'+kind+'-"]').count(),0,'unsigned dives stay off the map');
    for(const [width,height]of [[320,568],[390,844],[844,390],[1440,900]]){
     await p.setViewportSize({width,height});await p.waitForTimeout(200);
     const rect=await p.locator('#chart-panel').boundingBox();
     assert.ok(rect.x>=-1&&rect.y>=-1&&rect.x+rect.width<=width+1&&rect.y+rect.height<=height+1,'map fits '+width);
     for(const sel of ['#chart-target','#chart-weather','#chart-close','[data-route=fishing]']){
      const box=await p.locator(sel).boundingBox();assert.ok(box&&box.width>0&&box.y>=0&&box.y+box.height<=height+1,sel+' '+width);
     }
     await shot('map-'+width);
    }
    assert.deepEqual(await p.evaluate(()=>{
     const d=DeckDemo,j=d.journal;
     return [j.select(DeckPassage.stages.at(-1)[0]),j.select(DeckWorld.lane(400,DeckPassage.extent.top+1000)),j.select(DeckWorld.targets.gate),d.ports.state.phase];
    }),[false,false,false,'awaiting']);
   }
   if(!index&&stage===5)await shot('map-east');
   await p.locator('[data-route="'+node.id+'"]').click();
   assert.equal(await p.locator('#chart-panel').isVisible(),false);
   const result=await p.evaluate(({id,evade})=>{
    const d=DeckDemo,j=d.journal,r=j.passage,s=d.sailing,ps=d.ports.state,t=s.time,leg=r.state.leg;
    if(!leg||j.state.target?.id!==id)return {error:'wrong target',id,target:j.state.target,ps:ps.phase};
    const basin=!!r.active().sea;
    leg.kraken=false;leg.giant=false;window.arrivedAt=null;
    let foes=0;
    if(evade){
     for(let n=0;n<(basin?355:76)&&!d.flood.sinking&&r.state.leg&&window.arrivedAt==null;n++){
      if(d.duel.active&&!d.duel.result&&!d.duel.tactic&&!d.orders.pending)document.querySelector('[data-order=evade]').click();
      d.advance(4);foes=Math.max(foes,d.fleet.filter(q=>q.active&&!q.result).length);
     }
     d.advance(18);
    }else{
     // This run measures the helm alone. The evasion run above and
     // skeleton-fleet-browser cover the two independent encounter clocks.
     d.voyage.skeletonWait=basin?1800:600;
     leg.spawned=DeckPassage.link(leg.id).enemies;
     if(basin){
      for(let i=0;i<140&&window.arrivedAt==null;i++)d.advance(10);
      d.advance(18);
     }else d.advance(300);
    }
    const run={foes,spawned:leg.spawned,id:leg.id,back:leg.back,from:leg.back?DeckPassage.link(leg.id).to.id:r.state.path.at(-2),goal:id,seconds:window.arrivedAt==null?null:+(window.arrivedAt-t).toFixed(1),
     status:j.state.status,contacts:d.navigation.contacts,distance:Math.round(DeckWorld.dist(s,DeckPassage.byId(id))),speed:+s.speed.toFixed(2),seen:leg.seen};
    if(!DeckPassage.byId(id).boat&&d.ports.canDock()){
     run.pilot=d.ports.dock();d.advance(420);
    }
    run.place=r.current().id;run.trade=d.ports.canTrade();run.anchored=s.anchored;run.port=ps.docked;
    run.saved=JSON.parse(localStorage.getItem('ayeaye-departure-v1'))?.port;
    return run;
   },{id:node.id,evade});
   log.push(result);console.log(index,node.name,result.seconds,result.contacts);
   assert.equal(result.error,undefined,JSON.stringify(result));
   const surveyed=A.link(result.id);
   if(evade)assert.ok((surveyed.sea||result.foes>0)&&result.spawned===surveyed.enemies,JSON.stringify(result));
   assert.ok(result.seconds!=null&&result.seconds<=(surveyed.sea?1400:300),JSON.stringify(result));
   assert.equal(result.contacts,0,JSON.stringify(result));assert.equal(result.place,node.id,JSON.stringify(result));
   assert.equal(result.anchored,true);
   if(node.boat){
    assert.equal(result.saved,node.id);assert.equal(result.trade,true);
    if(index===1&&stage===0)await shot('roadstead');
   }else{
    assert.equal(result.port,id);assert.equal(result.pilot,true);
    if(stage<itinerary.length-1)await p.evaluate(()=>{DeckDemo.shore.recall();DeckDemo.advance(90)});
   }
  }
  if(index===0&&!process.env.SAIL_BACK){
   await p.reload({waitUntil:'domcontentloaded',timeout:120000});
   await p.waitForFunction(()=>window.DeckDemo);await p.locator('#game-loading').waitFor({state:'hidden'});
   // Dropping anchor commits the checkpoint. The hull can still be
   // shedding the last fraction of a knot when the page first paints.
   const landing=await p.evaluate(()=>({anchored:DeckDemo.sailing.anchored,speed:DeckDemo.sailing.speed,
    savedSpeed:JSON.parse(localStorage.getItem('ayeaye-departure-v1')).data.motion.speed}));
   assert.ok(landing.anchored&&landing.speed<.7,JSON.stringify(landing));
   await p.waitForFunction(()=>DeckDemo.sailing.speed<.2,null,{timeout:5000});
   console.log('Anchored arrival on reload',landing);
   const restore=await p.evaluate(()=>[DeckDemo.journal.passage.state.stage,DeckDemo.journal.passage.current().feature,DeckDemo.sailing.anchored,DeckDemo.ports.canTrade()]);
   assert.deepEqual(restore,[A.stages.length-1,'return',true,true]);await shot('landfall');
  }
 }
 const measured=report.runs.flat();
 assert.equal(new Set(measured.map(e=>e.id)).size,A.connections.length);
 if(process.env.SAIL_BACK)assert.equal(new Set(measured.filter(e=>e.back).map(e=>e.id)).size,A.connections.length);
 console.log({fairways:A.links.length,seas:A.crossings.length,runs:measured.length,slowest:Math.max(...measured.map(e=>e.seconds))});
 assert.deepEqual(report.errors,[]);
 }catch(err){await shot('passage-failure');throw err;}
 finally{fs.writeFileSync(prefix+'passage.json',JSON.stringify(report,null,2));await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
