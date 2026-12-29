/* Real first commission from an old departure save. The crew-only run uses
 * a touch-sized layout. The other run also lands a fish at the rail. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
fs.mkdirSync('artifacts',{recursive:true});
const base=new URL(process.env.GAME_URL||require('node:url').pathToFileURL(path.resolve('decks.html')));
base.searchParams.set('seed','35');
const fixture=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/fte-departure.json'),'utf8'));
fixture.data.ports.missions=fixture.data.ports.missions.filter(m=>m.id==='fish');
async function run(b,width,crewOnly){
 const p=await b.newPage({viewport:{width,height:crewOnly?844:900}}),errors=[];
 const prefix='artifacts/v053-fish-'+(process.env.GAME_URL?'online-':'')+width+'-';
 const action=q=>p.locator(q).click({timeout:10000}),shot=t=>p.screenshot({path:prefix+t+'.png'});
 const tick=n=>p.evaluate(n=>DeckDemo.advance(n),n);
 const wait=async(fn,seconds=60,step=1)=>{
  for(let i=0;i<=seconds;i+=step){if(await p.evaluate(fn))return;await tick(step);}
  await shot('timeout');throw Error(fn.toString());
 };
 const goal=()=>p.evaluate(()=>DeckDemo.ports.state.mission);
 const target=async selector=>{await p.locator(selector+'.fte-target').waitFor({timeout:7000});await action(selector)};
 const pos=()=>p.evaluate(()=>[DeckDemo.sailing.north,DeckDemo.sailing.east]);
 p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.addInitScript(q=>localStorage.setItem('ayeaye-departure-v1',JSON.stringify(q)),fixture);
  await p.goto(base.href,{waitUntil:'domcontentloaded',timeout:150000});await p.waitForFunction(()=>window.DeckDemo);
  await p.locator('#game-loading').waitFor({state:'hidden'});
  assert.ok(await p.evaluate(()=>DeckDemo.shore.state.readyToSail&&DeckDemo.sim.crew.every(c=>!c.portAway)));
  assert.equal(await p.evaluate(()=>DeckDemo.life.stock.bait),10,'old records receive captain bait');
  // A crew-only voyage must still finish with no bait in the captain's box.
  if(crewOnly)await p.evaluate(()=>{DeckDemo.life.stock.bait=0;});
  await action('#shore-recall');await wait(()=>DeckDemo.ports.state.phase==='awaiting',40,2);
  await target('#harbor-badge');await require('./chart-lesson.cjs')(p,undefined,undefined,'fishing');await target('[data-route="fishing"]');
  await require('./galley-flow.cjs')(p,tick,shot);
  await wait(()=>!!document.querySelector('#fte-briefing[data-fish=anchor][open]'),750,24);
  assert.equal(await p.evaluate(()=>DeckDemo.navigation.contacts),0);
  const shoal=await p.evaluate(()=>{
   const g=DeckDemo.sitesView.entries.get('fish0'),sea=DeckDemo.sailing,seen=new Set();
   let most=0;
   for(let i=0;i<120;i++){
    g.leaps.draw({...sea,time:sea.time+DeckFishLeaps.period*i/120});
    const air=g.leaps.fish.filter(f=>f.a.visible);
    most=Math.max(most,air.length);
    for(const f of air)if(Number.isFinite(f.a.position.y))seen.add(f.a.name);
   }
   g.leaps.draw(sea);
   return [g.visible,seen.size,most];
  });
  assert.deepEqual(shoal,[true,4,2],'a small school jumps outside the hull at the fishery');
  await shot('arrival');await action('#fte-briefing-next');await tick(3);
  const before=await pos();await tick(5);const after=await pos();
  const drift=Math.hypot(before[0]-after[0],before[1]-after[1]);assert.ok(drift>8);
  assert.equal((await goal()).caught,0);
  if(!await p.locator('[data-order="anchor"]').isVisible())await target('#helm-toggle');
  await shot('drop');await target('[data-order="anchor"]');await tick(.75);
  assert.equal(await p.evaluate(()=>DeckDemo.sailing.anchored),true);
  await wait(()=>!!document.querySelector('#fte-briefing[data-fish=invite][open]'),8,.25);
  await shot('invite');await action('#fte-briefing-next');await tick(1.5);
  const held=await pos();await tick(.25);assert.deepEqual(await pos(),held);
  await shot('fish');assert.ok(await p.locator('#fish-watch progress').isVisible());
  if(!crewOnly){
   // Use the simulation clock for the two-second bite window. Capturing
   // large software-rendered screenshots must not advance the fishing line.
   await p.evaluate(()=>{if(!DeckDemo.paused)document.querySelector('#pause').click()});
   await target('#captain-fish');await wait(()=>DeckDemo.life.fish?.phase==='bite',40,.25);
   await shot('bite');const box=await p.locator('#reel-fish').boundingBox();
   await target('#reel-fish');await tick(.05);
   assert.deepEqual(await p.locator('#reel-fish').boundingBox(),box,'reel control stays under the pointer');
   await p.mouse.move(box.x+box.width/2,box.y+box.height/2);
   let prev=false;
   for(let i=0;i<100;i++){
    const f=await p.evaluate(()=>DeckDemo.life.fish);if(!f||f.done)break;
    const next=f.tension<.35?true:f.tension>.62?false:prev;
    if(next!==prev){if(next)await p.mouse.down();else await p.mouse.up();prev=next;}
    await tick(.2);
   }
   await p.mouse.up();await shot('landed');assert.equal(await p.evaluate(()=>DeckDemo.life.fish?.phase),'landed');await action('#quit-fish');
   await p.evaluate(()=>{if(DeckDemo.paused)document.querySelector('#pause').click()});
  }else await tick(10);
  await shot('progress');
  await wait(()=>!!document.querySelector('#fte-briefing[data-fish=deliver][open]'),120,2);
  const m=await goal();assert.equal(m.caught,3);assert.equal(m.crewCaught+(m.captainCaught||0),3);
  assert.ok(m.crewCaught>=2);if(crewOnly)assert.equal(m.crewCaught,3);
  assert.equal(await p.evaluate(()=>DeckDemo.life.stock.bait),crewOnly?0:9,'only the captain spends special bait');
  await shot('completed');await action('#fte-briefing-next');await tick(.2);
  await target('#map-open');await shot('chart');
  assert.deepEqual(await p.locator('#passage-choices button').evaluateAll(b=>b.map(v=>v.dataset.route)),['b']);
  assert.equal(await p.locator('#map-encounters,#map-side,#weather-auto').count(),0);
  assert.doesNotMatch(await p.locator('#chart-panel').innerText(),/伏击|海盗|警戒|劫掠/);
  // A guard and its alert radius must have no effect even on canvas pixels.
  assert.equal(await p.evaluate(()=>{
   const d=DeckDemo,g=d.voyage.ships.find(s=>s.guard),c=document.querySelector('#chart');
   if(!g||g.behavior!=='waiting')return -1;
   const q=document.querySelector('[data-route=b]'),ctx=c.getContext('2d');
   const snapshot=()=>{q.dispatchEvent(new Event('focus'));return ctx.getImageData(0,0,c.width,c.height).data};
   const first=snapshot(),saved={north:g.north,east:g.east,alertRadius:g.alertRadius};
   try{
    Object.assign(g,DeckWorld.lane(19600,-2900),{alertRadius:8000});
    const next=snapshot();let changed=0;
    for(let i=0;i<first.length;i++)if(next[i]!==first[i])changed++;
    return changed;
   }finally{Object.assign(g,saved);q.dispatchEvent(new Event('blur'));}
  }),0);
  // Keep screenshots and WebGL frame time out of the escort encounter.
  await p.evaluate(()=>{if(!DeckDemo.paused)document.querySelector('#pause').click()});
  await target('#passage-choices [data-route="b"]');
  const enemy=()=>p.evaluate(()=>{
   const d=DeckDemo,ships=d.voyage.ships.filter(s=>s.guard);if(ships.length!==1)return null;
   const s=ships[0];
   return {status:s.status,behavior:s.behavior,distance:DeckWorld.dist(s,d.sailing),radius:s.alertRadius,
    speed:s.speed,moved:Math.hypot(s.north-s.spawnNorth,s.east-s.spawnEast),alert:s.warned,shots:d.duel.incoming};
  });
  let watched=false,intercept=false;
  for(let i=0;i<145;i++){
   await tick(4);const q=await enemy();assert.ok(q);
   if(q.behavior==='waiting'){assert.ok(q.distance>=q.radius-2&&!q.speed&&!q.moved&&!q.alert);watched=true;}
   if(q.behavior==='intercept'&&q.moved>10)intercept=true;
   if(q.status==='engaged')break;
  }
  assert.ok(watched&&intercept);assert.equal((await enemy()).status,'engaged');
  await shot('guide');const elapsed=await p.evaluate(()=>DeckDemo.duel.elapsed);
  await tick(8);assert.equal(await p.evaluate(()=>DeckDemo.duel.elapsed),elapsed);
  await target('#maneuvers [data-order="engage"]');await tick(2);
  assert.equal(await p.evaluate(()=>DeckDemo.duel.tactic),'engage');
  await wait(()=>DeckDemo.duel.incoming>0,40,1);await shot('battle');
  console.log({width,drift,crew:m.crewCaught,captain:m.captainCaught||0,volley:(await enemy()).shots});
  await deliver(p,tick,wait,action,shot);
  assert.deepEqual(errors,[]);
 }catch(e){console.error(await p.evaluate(()=>{const d=DeckDemo;return [d.fte.state.stage,d.galley.phase,d.ports.state.phase,d.journal.state.status,d.duel.tactic,d.duel.elapsed,d.sailing.speed,d.journal.passage.state.stop,d.life.stock.bait,document.querySelector('dialog[open]')?.id]}).catch(err=>err.message));console.error(errors.slice(0,4));await shot('failure').catch(()=>{});throw e;}finally{await p.close();}
}
async function deliver(p,tick,wait,action,snap){
 await action('body > #maneuvers [data-order="evade"]');await tick(2);
 await wait(()=>!DeckDemo.duel.active,180,3);

 await wait(()=>DeckDemo.ports.canDock(),300,4);
 assert.equal(await p.evaluate(()=>DeckDemo.kraken.state.phase),'idle');
 assert.equal(await p.evaluate(()=>DeckDemo.navigation.contacts),0);
 assert.equal(await p.evaluate(()=>DeckDemo.journal.passage.state.leg.seen.includes('gate')),true);
 await snap('port-approach');await action('#harbor-badge');
 await wait(()=>DeckDemo.ports.state.docked==='b',600,16);
 assert.deepEqual(await p.evaluate(()=>DeckDemo.journal.passage.state.path),['a','b']);
 await tick(5);await snap('ironbay');
 await action('#shore-go-board');await tick(36);await snap('commissioner');
 await action('#port-choice-deliver.fte-target');
 const reward='#expedition-board #port-deliver.fte-target';
 await p.locator(reward).waitFor({timeout:7000});await snap('reward');
 const gold=await p.evaluate(()=>DeckDemo.ports.state.gold);await action(reward);await tick(.1);
 assert.deepEqual(await p.evaluate(()=>[DeckDemo.ports.state.gold,DeckDemo.ports.state.completed.at(-1).id,DeckDemo.ports.state.missions.length]),[gold+180,'fish',0]);
 console.log('Delivered to Iron Bay for 180 gold');

}
(async()=>{
 // Keep the chart on one Canvas2D rasterizer for the strict pixel comparison.
 // Chrome can otherwise switch rasterizers after reading the first snapshot.
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader','--disable-accelerated-2d-canvas']});
 try{await run(b,1440,false);await run(b,390,true)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
