/* Real early passages. The first two sail with the game's own encounter
 * rules, then test an intentional evasion on the next leg.
 * Measure the ammo spent before island stores are credited. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1280,height:800},offline:true}),errors=[],log=[];
 const dir=path.resolve(process.env.GIANT_OUT||'artifacts/giant-fish','voyage');fs.mkdirSync(dir,{recursive:true});
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack.slice(0,425))});
 page.setDefaultTimeout(150000);
 const e=(f,a)=>page.evaluate(f,a);
 const shot=n=>page.screenshot({path:path.join(dir,n+'.png')});
 try{
  const url=pathToFileURL(path.resolve('decks.html'));url.search='sandbox=1&seed=327';
  await page.addInitScript(()=>{const native=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='loop'?0:native(f)});
  await page.goto(url.href,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.DeckDemo&&!DeckLoading.opening);
  await e(()=>{
   const d=DeckDemo;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;
   d.routine.meeting.phase='done';d.routine.needs.forEach(n=>n.hunger=n.fatigue=0);d.social.state.enabled=false;
   d.advance(15);d.shore.recall();d.advance(90);
  });
  for(const key of ['green','gull','moon']){
   const first=await e(key=>{
    const d=DeckDemo,r=d.journal.passage,n=DeckPassage.nodes.find(p=>p.feature===key);
    if(!d.journal.select(n))throw Error('could not sail from '+r.current().name+' '+r.restriction(n));
    const l=r.state.leg;
    if(l.kraken)throw Error('Unexpected Kraken roll');
    l.spawned=r.active().enemies;
    // Isolate the shark voyage from unrelated daily patrols after it ends.
    // The patrol timer must also stay suspended during the encounter.
    d.voyage.skeletonWait=600;
    if(key==='moon')l.giant=true;
    else if(l.giant!==undefined)throw Error('early encounter was forced');
    window.legRef=l;window.seenAt=null;window.afterFight=null;window.fightWasActive=false;window.pullAway=false;
    return {key,from:r.current().id,to:n.id,danger:l.danger,ammo:d.life.stock.ammo};
   },key);
   let before='',status;
   for(let j=0;j<52;j++){
    status=await e(key=>{
     const d=DeckDemo,r=d.journal.passage,b=d.giant,k=b.state;
     const last=k.phase;
     for(let i=0;i<80&&r.state.leg&&!d.flood.sinking;i++){
      if(d.kraken.active()||d.fleet.some(q=>q.active))throw Error('overlap');
      if(k.active){
       if(seenAt==null)window.seenAt=r.progress();
       window.fightWasActive=true;
       if(key==='moon'){
        if(!pullAway){document.getElementById('giant-evade').click();window.pullAway=true;}
       }else if(k.phase==='window'&&k.time>.56){
        document.getElementById('giant-ram').click();
       }else if(b.firing()){
        const round=k.attack,a=round?.ammo;
        if(round?.result==='closing'&&!round.locked&&k.elapsed-round.at>.61&&k.ammo!==a)document.querySelector('#giant-ui [data-shell="'+a+'"]').click();
       }
      }
      const patrolBefore=k.active?d.voyage.skeletonWait:null;
      d.advance(!k.active?3.1:k.phase==='evade'?1.12:.26);
      if(patrolBefore!==null&&k.active&&d.voyage.skeletonWait!==patrolBefore)throw Error('patrol clock advanced during shark encounter');
      if(fightWasActive&&!k.active&&!afterFight)window.afterFight={spent:k.spent,ammo:d.life.stock.ammo,
       result:k.result,speed:k.run?.hit?.speed,evaded:k.evaded,travel:d.sailing.travel-k.travelAtStart,
       progress:r.progress(),bites:k.bites.length,hits:k.bites,injuries:k.hurt,water:k.flooding,landings:k.landings,remaining:d.journal.state.target?.id};
      if(last!==k.phase)break;
     }
     const haul=d.salvage.list().filter(q=>q.worldId==='giant-'+legRef.serial)
      .flatMap(q=>q.salvage.slots.map(s=>s.id));
     return {afterFight,haul,phase:k.phase,seen:!!legRef.giantSeen,spot:seenAt,active:k.active,progress:r.progress(),at:r.current().id,
      target:r.state.leg?.id,spent:k.spent,ammo:d.life.stock.ammo,result:k.result,speed:k.run?.hit?.speed,kraken:d.kraken.state.phase,
      contacts:d.navigation.contacts,sunk:d.flood.sinking,sail:d.sailing.targetSail};
    },key);
    if(status.phase!==before){console.log(key,status.phase,status.spot,status.result);before=status.phase;
     if(status.phase==='pass'||status.phase==='window'||status.phase==='impact')await shot(key+'-'+status.phase+'-'+j);
    }
    if(!status.target||status.sunk)break;
   }
   log.push({...first,status});
   assert.ok(!status.sunk);assert.equal(status.at,first.to);assert.equal(status.contacts,0);assert.equal(status.kraken,'idle');
   assert.equal(status.seen,key!=='green');
   assert.deepEqual(status.haul,key==='gull'?['pearl','sharkMeat']:[]);
   if(key!=='green'){
    const f=status.afterFight;assert.ok(f);assert.equal(f.remaining,first.to);
    assert.ok(status.spot>=.19&&status.spot<.49);assert.ok(f.progress>status.spot&&f.travel>340);
    assert.equal(f.ammo,first.ammo-f.spent);
    if(key==='gull'){
     assert.equal(first.danger,2);assert.equal(f.result,'defeated');assert.equal(f.spent,20);assert.equal(f.bites,0);
     assert.ok(f.speed>=7);assert.ok(f.landings.length>0);assert.ok(f.landings[0].deflection>=3.9);
    }else{
     assert.equal(f.result,'evaded');assert.equal(f.evaded,20);assert.equal(f.bites,3);assert.equal(f.injuries,3);assert.ok(f.water>0);assert.ok(f.hits.every(h=>h.ingress>0&&h.error<.001&&h.casualty!=null));assert.equal(f.spent,0);
    }
   }
   await e(()=>DeckDemo.advance(20));
  }
  assert.ok(await page.locator('#giant-ui').isHidden());await shot('arrival');assert.deepEqual(errors,[]);
  console.log('Real voyage passed',JSON.stringify(log));
 }catch(err){await shot('failure').catch(()=>{});throw err}
 finally{fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify({log,errors},null,1));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
