// One day at an island, then one offshore. Drive the same simulation
// ticks as the game, with external encounters and accidental injuries off.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')));
 url.searchParams.set('sandbox','1');
 const out=path.resolve(__dirname,'../artifacts/v051-day'+(process.env.GAME_URL?'-online':'')+'.json');
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1280,height:800}}),report={errors:[]};
 page.on('pageerror',e=>report.errors.push(e.message));
 try{
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>window.DeckDemo);await page.locator('#game-loading').waitFor({state:'hidden'});
  await page.evaluate(()=>{
   const d=DeckDemo;if(!d.paused)document.querySelector('#pause').click();
   d.voyage.chance=0;d.life.scale=0;d.life.seconds=0;
   d.routine.illnessChance=d.routine.fallChance=0;
   if(!d.cargo.transfer('pantry:1',12,'galley'))throw new Error(d.cargo.reason);
   d.social.state.enabled=false;d.advance(15);d.shore.recall();d.advance(90);
  });
  await page.waitForFunction(()=>DeckDemo.ports.state.phase==='awaiting');
  const anchorage=await page.evaluate(()=>DeckDemo.journal.passage.next().find(p=>p.boat).id);
  await page.locator('#map-open').click();await page.locator('[data-route="'+anchorage+'"]').click();
  Object.assign(report,await page.evaluate(()=>{
   const d=DeckDemo,repeated=[],seen={},models={},coverage=new Set(),gaps=[];
   const leg=d.journal.passage.state.leg;
   leg.spawned=DeckPassage.link(leg.id).enemies;leg.kraken=leg.giant=false;
   // Take a baseline after landfall gifts and the completed passage charge.
   d.advance(310);
   const island=d.journal.passage.current();
   if(!island.boat||!d.ports.canTrade())throw Error('not anchored at the island');
   const stores=()=>[d.life.stock.food,d.life.stock.water,d.cargo.reserved('raw')];
   const stay={island:island.name,before:stores()};
   d.life.scale=120;
   d.advance(360);d.advance(359.99);
   stay.after=stores();stay.meals=structuredClone(d.routine.daily.meals);
   stay.work=Object.keys(d.routine.daily.work);
   // Drop anchor outside the island radius, before committing to a new leg.
   const sea=DeckPassage.point(island,DeckWorld.ports[0],(island.r+200)/DeckWorld.dist(island,DeckWorld.ports[0]));
   Object.assign(d.sailing,{north:sea.north,east:sea.east});
   if(d.ports.canTrade())throw Error('still inside the anchorage');
   d.advance(.05); // Cross midnight by a full tick, avoiding clock rounding.
   const initial={...d.life.stock},reserved=d.cargo.reserved('raw');
   const hands=d.sim.crew.filter(c=>!c.ashore&&c.id!==6&&c.id!==7).map(c=>c.id);
   function prop(name,id){
    const o=d.world.root.getObjectByName(name+' '+id);
    if(!o)return null;
    for(let p=o;p;p=p.parent)if(!p.visible)return null;
    const point=o.getWorldPosition(new THREE.Vector3()).project(d.camera);
    return {id,name,screen:point.toArray(),hour:d.life.seconds/3600,actor:d.crewVisuals[id]};
   }
   d.life.scale=120;
   const baseDay=d.life.day;
   for(let i=0;i<180;i++){
    d.advance(i===179?3.95:4);
    const h=d.life.seconds/3600,day=d.routine.daily,watch=d.sim.crew.filter(c=>c.lookoutDuty);
    if(watch.length!==1)gaps.push({h,watch:watch.map(c=>c.id)});
    const slots=new Set();
    for(const [id,j] of d.routineJobs){
     if(j.slot){
      if(slots.has(j.slot)||seen[j.slot])repeated.push([h,j.slot,id]);
      slots.add(j.slot);
      if(j.started&&d.rescue.tasks[id].working)coverage.add(j.slot);
     }
     if(j.kind==='rest'&&j.started&&id!==6)coverage.add(j.pose==='sleep'?'sleep':'rest');
     if(j.kind==='inventory'&&j.started&&!models.inventory){
      d.view('2');d.advance(0);models.inventory=prop('Stores ledger',id);
      d.view('ship');d.advance(0);
     }
     if(j.kind==='lookout'&&watch[0]?.id===id&&j.elapsed>6&&!j.dining){
      const slot=h>=7&&h<17?'day':h>=19?'night':null;
      if(slot&&!models[slot])models[slot]=prop('Watch telescope',id);
     }
    }
    for(const [key,v] of Object.entries(day.work)){
     if(seen[key]&&seen[key].hour!==v.hour)repeated.push([h,key,v.id]);
     seen[key]=v;
    }
    if(d.rescue.tasks.some(t=>t.kind==='patrol'))coverage.add('patrol');
   }
   return {stay,baseDay,hours:d.life.seconds/3600,hands,initial,final:d.life.stock,daily:d.routine.daily,reserved:[reserved,d.cargo.reserved('raw')],
    coverage:[...coverage],repeated,gaps,models,contacts:d.navigation.contacts,
    needs:d.routine.needs.map(n=>({id:n.id,hunger:n.hunger,fatigue:n.fatigue}))};
  }));
  const {daily,hands,initial,final,models}=report;
  assert.deepEqual(report.stay.before,report.stay.after);
  for(const meal of ['lunch','dinner']){
   assert.ok(!report.stay.work.includes(meal));
   assert.deepEqual([...report.stay.meals[meal]].sort((a,b)=>a-b),hands);
  }
  assert.equal(daily.day,report.baseDay);assert.ok(report.hours>23.99);
  assert.equal(hands.length,14);
  assert.deepEqual(report.errors,[]);assert.equal(report.contacts,0);
  assert.deepEqual(report.gaps,[]);assert.deepEqual(report.repeated,[]);
  assert.deepEqual(daily.shifts.map(s=>s.shift),['早班','晚班']);
  assert.ok(daily.shifts[0].hour>=6&&daily.shifts[0].hour<7);
  assert.ok(daily.shifts[1].hour>=18&&daily.shifts[1].hour<19);
  assert.deepEqual(new Set(Object.keys(daily.work)),new Set(['deckAM','clothes','lunch','inventory','deckPM','dinner']));
  assert.ok(daily.work.deckAM.hour<12&&daily.work.deckPM.hour>=12);
  for(const key of [...Object.keys(daily.work),'rest','sleep','patrol'])assert.ok(report.coverage.includes(key),key);
  assert.deepEqual([daily.work.lunch.id,daily.work.dinner.id],[2,2]);
  assert.deepEqual(report.reserved,[12,8]);
  assert.equal(models.inventory.id,daily.work.inventory.id);
  assert.equal(models.day.id,daily.shifts[0].to);assert.equal(models.night.id,daily.shifts[1].to);
  for(const model of Object.values(models)){
   assert.ok(model.actor.visible);assert.ok(model.screen.every(a=>Math.abs(a)<1),model.name+' in view');
  }
  for(const diners of [daily.meals.lunch,daily.meals.dinner])assert.deepEqual([...diners].sort((a,b)=>a-b),hands);
  assert.ok(report.needs.every(n=>n.hunger<65));assert.equal(report.needs[7].fatigue,0);
  assert.equal(final.food,initial.food+4-hands.length);assert.equal(final.water,initial.water-2-hands.length);
  report.ok=true;
  console.log(report.stay.island,report.stay.before,report.stay.after,'then offshore, two watches, six duties, '+2*hands.length+' meals, telescope and ledger visible');
 }catch(e){report.failure=e.stack;throw e}
 finally{fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
