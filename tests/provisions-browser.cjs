/* A repeatable consumption trial. Use real helm orders, shore transfers, meals,
   island gifts and wages. Suppress optional events and combat for this baseline. */
'use strict';
const {chromium}=require('playwright');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
url.searchParams.set('sandbox','1');url.searchParams.set('seed','171');
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
async function verifyRestore(browser){
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 const old=JSON.parse(fs.readFileSync(path.resolve('tests/fixtures/fte-departure.json'),'utf8'));
 const {life,routine,ports}=old.data;
 life.day=ports.wages.lastDay=4;life.seconds=10*3600;life.scale=0;
 delete life.managedNeeds;
 Object.assign(routine.needs[0],{hunger:25,fatigue:18,immune:5});
 const legacy=new URL(url);legacy.searchParams.delete('sandbox');
 try{
  await page.addInitScript(state=>localStorage.setItem('ayeaye-departure-v1',JSON.stringify(state)),old);
  await page.goto(legacy.href,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.DeckDemo);
  await page.locator('#game-loading').waitFor({state:'hidden'});
  await page.locator('#shore-recall').click();
  const sample=await page.evaluate(()=>{
   const d=DeckDemo;
   for(let i=0;i<30&&d.ports.state.phase!=='awaiting';i++)d.advance(2);
   const record=()=>{const n=d.routine.needs[0];return [n.hunger,n.fatigue,n.immune,d.life.stock.food,d.life.stock.water];};
   const initial=record();
   d.life.seconds+=3600;d.advance(.2);
   return {phase:d.ports.state.phase,initial,later:record(),managed:d.life.managedNeeds};
  });
  console.log('Day four',sample);
  assert.equal(sample.phase,'awaiting');
  assert.equal(sample.managed,true);
  assert.deepEqual(sample.initial,[25,18,5,life.stock.food,life.stock.water]);
  assert.deepEqual(sample.later,[30,24,4,life.stock.food,life.stock.water]);
 }finally{await page.close();}
}
async function run(browser,hour,route){
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  // Step the simulation ourselves, independent of frame timing and machine load.
  await page.addInitScript(()=>{
   const native=requestAnimationFrame.bind(window);
   window.requestAnimationFrame=cb=>cb.name==='loop'?0:native(cb);
  });
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.DeckDemo);
  await page.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
  const result=await page.evaluate(({hour,route})=>{
   const d=DeckDemo,chart=d.journal.passage;
   if(!d.paused)document.querySelector('#pause').click();
   d.advance(33);
   d.social.state.enabled=false;d.routine.illnessChance=d.routine.fallChance=0;
   d.routine.meeting.phase='done';
   // Isolate the time spent walking to the first berth from sailing costs.
   d.life.scale=0;d.shore.recall();d.advance(95);
   d.life.seconds=hour*3600;d.life.scale=120;
   const snap=()=>({
    island:chart.current().name,food:d.life.stock.food,water:d.life.stock.water,
    portions:d.cargo.kitchen().total,pots:d.cargo.kitchen().batches,
    day:d.life.day,gold:d.ports.state.gold,range:d.ports.endurance().regular
   });
   const stops=[snap()];
   for(const dest of route){
    d.routine.meeting.day=d.life.day;d.routine.meeting.phase='done';
    if(d.ports.state.docked){d.shore.recall();d.advance(95);}
    const node=chart.next().find(n=>(n.feature||n.id)===dest);
    if(!node||!d.journal.select(node))throw Error('Route unavailable: '+dest);
    const leg=chart.state.leg;
    d.voyage.skeletonWait=1100; // Independent of the route's patrols.
    leg.spawned=DeckPassage.link(leg.id).enemies;leg.kraken=leg.giant=false;
    let landed=false;
    // Advance in batches offshore and check every two game minutes near port.
    for(let elapsed=0;elapsed<1000;){
     const distance=DeckWorld.dist(d.sailing,node);
     const step=distance>5000?40:distance>1300?10:1;
     d.advance(step);elapsed+=step;
     if(!node.boat&&!d.ports.state.docked&&d.ports.state.phase==='sailing'&&d.ports.canDock())d.ports.dock();
     if(chart.current().id===node.id&&d.sailing.anchored&&
        (node.boat?!d.orders.anchor&&d.ports.canTrade():d.ports.state.phase==='moored')){
      landed=true;break;
     }
    }
    if(!landed)throw Error('Failed to dock at '+dest+' '+chart.state.notice+' '+JSON.stringify({
     phase:d.ports.state.phase,distance:DeckWorld.dist(d.sailing,node),speed:d.sailing.speed,
     anchored:d.sailing.anchored,giant:d.giant.active(),target:d.journal.state.target?.id,status:d.journal.state.status
    }));
    stops.push({...snap(),meals:leg.stores.meals});
   }
   return {stops,notice:chart.state.notice,wages:d.ports.dailyWages()};
  },{hour,route});
  const {stops,notice,wages}=result;
  assert.deepEqual(errors,[]);
  assert.equal(wages,79);
  assert.deepEqual([stops[0].food,stops[0].water,stops[0].range],[32,40,3]);
  const islands=route[0]==='green';
  for(const [i,s] of stops.entries()){
   assert.equal(s.gold,900-(s.day-1)*wages);
   // The three provisioned ingredients are used in order (2, 3, 5).
   // Account for cooked food and one water per pot separately from passage costs.
   assert.equal(s.portions,[0,5,8,10][s.pots]);
   if(i)assert.ok(s.pots<=stops[i-1].pots);
   else assert.equal(s.pots,3);
   if(islands&&i){
    // A noon departure can cross both lunch and dinner on the first leg.
    // Every first visit gives two water, independent of the time at anchor.
    const prev=stops[i-1];
    assert.ok(s.meals<=14);
    const cooked=prev.portions-s.portions,pots=prev.pots-s.pots;
    assert.equal(s.food,prev.food+cooked-Math.max(10,s.meals));
    assert.equal(s.water,prev.water-pots-Math.max(12,s.meals)+2);
    assert.equal(s.range,Math.floor(Math.min(s.food/10,s.water/12)));
   }else if(i<route.length)assert.ok(s.range>=1,JSON.stringify(stops));
  }
  const last=stops.at(-1);
  assert.equal(last.range,0,JSON.stringify(stops));
  assert.match(notice,/粮水不足一趟/);
  if(islands&&hour===12){
   assert.equal(stops[1].meals,14);
   // Depending on where the chef is when we anchor, the last pot of
   // saltfish may still be reserved. It ties up 5 portions and costs 1 water.
   assert.ok(last.pots<=1);
   assert.deepEqual([stops[2].range,last.food+last.portions,last.water-last.pots],[1,8,5]);
  }
  assert.ok(last.food>0&&last.water>0,'no missed ration on the last leg');
  assert.ok(last.food-(10-last.portions)<=8&&last.water+(3-last.pots)<=12);
  console.log(hour+'h',stops.map(s=>s.island+' '+s.food+'/'+s.water+' ('+s.portions+' 份待烹)').join(' -> '));
 }finally{await page.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(chrome)?chrome:undefined,args:['--enable-unsafe-swiftshader']});
 try{
  await verifyRestore(browser);
  for(const hour of [8,12,18]){
   await run(browser,hour,['b','a']);
   await run(browser,hour,['green','gull','moon']);
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
