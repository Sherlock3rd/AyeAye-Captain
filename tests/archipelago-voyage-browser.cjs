/* Sail through a real late-game encounter and on to the easternmost island.
 * Earlier legs test navigation only. On the first level-5 fairway force the rare roll,
 * keeping the normal eligibility window, lookout and cannons running. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
 url.searchParams.set('sandbox','1');url.searchParams.set('seed','327');
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[],log=[];
 fs.mkdirSync('artifacts',{recursive:true});page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(15000);
 const shot=tag=>page.screenshot({path:'artifacts/v053-east-'+tag+'.png'});
 try{
  await page.goto(url.href,{timeout:120000,waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.DeckDemo);await page.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
  await page.evaluate(()=>{
   const d=DeckDemo;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;
   d.routine.meeting.phase='done';d.routine.needs.forEach(n=>n.hunger=n.fatigue=0);d.social.state.enabled=false;
   d.advance(15);d.shore.recall();d.advance(90);
  });
  let gotMulti=false;
  const trip=['green','gull','moon','confluence','whitesail','dawntide','channel',
   'turtle','anchor','pipes','fourwinds','cloudgate','dusk','stormgate','black-tower','return'];
  for(const [i,key] of trip.entries()){
   const leg=await page.evaluate(({i,key})=>{
    const d=DeckDemo,r=d.journal.passage,n=DeckPassage.nodes.find(p=>p.feature===key);
    if(!d.journal.select(n))throw Error('could not leave '+r.current().name+' '+r.restriction(n));
    const l=r.state.leg;
    // Two independent encounter timers now run alongside the sentries.
    d.voyage.skeletonWait=3600;
    if(i<8)l.spawned=r.active().enemies;
    if(i<8&&l.kraken)throw Error('early kraken');
    l.kraken=i===8;
    l.giant=false; // Fixed Kraken/traffic fixture. See giant-voyage.cjs for early shark passages.
    window.trial={leg:l,visited:0,seen:false,start:d.sailing.time,maxFoes:0,wave:0};
    return {id:l.id,to:n.id,serial:l.serial,expected:r.active().enemies,basin:!!r.active().sea,danger:l.danger};
   },{i,key});
   let result,captured=false;
   for(let j=0;j<16;j++){
    result=await page.evaluate(({i,multi,captured})=>{
     const d=DeckDemo,r=d.journal.passage,k=d.kraken.state,v=window.trial,leg=v.leg;
     let event='';
     for(let tick=0;tick<110&&r.state.leg&&!d.flood.sinking;tick++){
      const foes=d.fleet.filter(b=>b.active&&!b.result);
      v.maxFoes=Math.max(v.maxFoes,foes.length);
      const active=d.kraken.active();
      if(active&&!v.seen){v.visited++;v.spot=r.progress();}
      v.seen=active;
      if(active){
       if(foes.length||i!==8||!leg.krakenSeen)throw Error('overlapping encounters');
       if(k.phase==='lost')throw Error('lost to kraken');
       if(k.phase==='fight'&&!captured){event='kraken';break;}
       if(k.phase==='fight'&&k.selected==null){
        // Save both rounds of each volley for the telegraphed hull strike.
        const threatened=k.attackers.map(n=>k.arms[n]).filter(a=>a.hp>a.queued&&a.swing);
        const q=threatened.find(a=>a.swing.kind==='pierce')||threatened[0];
        if(q&&v.wave!==k.next&&d.kraken.target(q.id))v.wave=k.next;
       }
      }else if(foes.length){
       if(foes.length>1&&!multi){event='fleet';break;}
       if(!d.duel.tactic&&!d.orders.pending)document.querySelector('[data-order=evade]').click();
      }
      d.advance(active ? .2 : i<8 ? 6 : 2);
     }
     return {event,visited:v.visited,spot:v.spot,seen:leg.krakenSeen,result:v.visited?k.result:null,
      danger:leg.danger,place:r.current().id,alive:!d.flood.sinking,progress:r.progress(),time:d.sailing.time-v.start,
      ships:d.voyage.ships.filter(q=>q.passage===leg.serial).length,spawned:leg.spawned,maxFoes:v.maxFoes,
      leg:r.state.leg?.id,contacts:d.navigation.contacts,ammo:d.life.stock.ammo,active:d.duel.active,task:d.journal.state.status};
    },{i,multi:gotMulti,captured});
    if(result.event==='kraken'){
     await shot('kraken');captured=true;
     assert.ok(!await page.locator('#maneuvers').isVisible());assert.ok(await page.locator('#kraken-ui').isVisible());
    }
    if(result.event==='fleet'){
     gotMulti=true;
     await shot('fleet');
    }
    if(!result.alive||!result.leg)break;
   }
   log.push({...leg,...result});console.log(key,JSON.stringify(result));
   assert.equal(result.place,leg.to);assert.ok(result.alive);
   assert.equal(result.visited,i===8?1:0);assert.equal(result.seen,i===8);
   if(i===8){assert.equal(result.result,'escaped');assert.ok(result.spot>=.37&&result.spot<=.81);}
   if(i>=8){assert.equal(result.spawned,leg.expected);if(!leg.basin)assert.ok(result.maxFoes>0);}
   await page.evaluate(()=>DeckDemo.advance(20));
  }
  assert.equal(await page.evaluate(()=>DeckDemo.journal.passage.state.stage),trip.length);
  assert.ok(!await page.locator('#maneuvers').isVisible());assert.deepEqual(errors,[]);
  await page.locator('#map-open').click();await shot('arrival');
 }catch(err){await shot('failure');throw err}finally{
  fs.writeFileSync('artifacts/v053-east.json',JSON.stringify({log,errors},null,2));await browser.close();
 }
})().catch(err=>{console.error(err);process.exitCode=1});
