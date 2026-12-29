// Exercise the actual resource consumers on a fresh ship. Advance the game
// clock explicitly so a slow renderer cannot skip the captain's bite window.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const report={errors:[],checks:[]};
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const url=new URL(process.env.LIFE_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')));
 url.searchParams.set('seed','35');url.searchParams.set('sandbox','1');
 fs.mkdirSync('artifacts',{recursive:true});
 let p;
 const tick=seconds=>p.evaluate(n=>DeckDemo.advance(n),seconds);
 const click=sel=>p.locator(sel).click({timeout:9000});
 const shot=name=>p.screenshot({path:'artifacts/life-'+name+'.png'});
 const wait=async(fn,limit=60,step=1)=>{
  for(let i=0;i<limit;i+=step){if(await p.evaluate(fn))return;await tick(step);}
  assert.ok(await p.evaluate(fn),String(fn));
 };
 const debug=async()=>{if(await p.locator('#debug').isHidden())await click('#debug-toggle');};
 const helm=async key=>{
  const selector='[data-order="'+key+'"]';
  if(!await p.locator(selector).isVisible())await click('#helm-toggle');
  await click(selector);
 };
 const boot=async(width=1440,height=900)=>{
  if(p)await p.close();
  p=await b.newPage({viewport:{width,height}});
  p.on('pageerror',e=>report.errors.push(e.message));
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
  await p.waitForFunction(()=>window.DeckDemo);
  await p.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
  await p.evaluate(()=>{
   const d=DeckDemo;if(!d.paused)document.querySelector('#pause').click();
   d.life.scale=0;d.voyage.chance=0;d.social.state.enabled=false;
   d.routine.meeting.phase='done';d.routine.illnessChance=d.routine.fallChance=0;d.advance(33);
  });
 };
 const anchor=async()=>{
  await click('#shore-recall');await tick(105);await click('#harbor-badge');await click('#passage-choices button:first-child');
  await wait(()=>DeckDemo.ports.state.phase==='sailing',180,10);
  await p.evaluate(()=>{
   const l=DeckDemo.journal.passage.state.leg;
   l.spawned=DeckPassage.link(l.id).enemies;l.kraken=false;
  });
  await tick(30);await helm('anchor');await tick(25);
  assert.ok(await p.evaluate(()=>DeckDemo.sailing.speed<.2&&DeckDemo.sailing.anchored));
 };
 const verify=async()=>assert.ok(await p.evaluate(()=>DeckCargo.valid(DeckDemo.life.hold,DeckDemo.life.stock)));
 const binCount=key=>p.evaluate(k=>DeckDemo.cargo.bin(k).reduce((sum,c)=>sum+DeckGoods.units(c),0),key);
 try{
  await boot();await click('#shore-warehouse');
  assert.equal(await p.locator('#stock-list tr').count(),7);await shot('warehouse');
  await click('[data-stock=raw]');assert.equal(await p.locator('#stack-qty').count(),0);await click('[data-do=reserve]');
  assert.equal(await p.evaluate(()=>DeckDemo.cargo.reserved('raw')),12);
  assert.deepEqual(await p.evaluate(()=>{const s=DeckDemo.life.stock;return [s.raw,s.water,s.food,s.bait];}),[12,40,32,10]);
  await click('#warehouse-close');await verify();await anchor();
  await p.evaluate(()=>{DeckDemo.view('0');DeckDemo.advance(1);});
  await wait(()=>DeckDemo.routineJobs.length>4&&DeckDemo.living.length>0,55);
  await click('#captain-fish');await wait(()=>DeckDemo.life.fish?.phase==='bite',50,.25);
  assert.equal(await p.evaluate(()=>DeckDemo.life.stock.bait),9);
  await click('#reel-fish');
  const r=await p.locator('#reel-fish').boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2);
  let down=false;
  for(let i=0;i<130;i++){
   const f=await p.evaluate(()=>DeckDemo.life.fish);if(!f||f.done)break;
   const next=f.tension<.35?true:f.tension>.62?false:down;
   if(next!==down){if(next)await p.mouse.down();else await p.mouse.up();down=next;}
   await tick(.2);
  }
  await p.mouse.up();assert.equal(await p.evaluate(()=>DeckDemo.life.fish?.phase),'landed');await click('#quit-fish');
  await wait(()=>DeckDemo.life.ledger.some(r=>r.key==='raw'&&r.n>0&&r.why==='船员钓鱼'));
  assert.equal(await p.evaluate(()=>DeckDemo.life.stock.bait),9);await verify();
  report.checks.push({name:'warehouse-fishing-crew',raw:await p.evaluate(()=>DeckDemo.life.stock.raw),jobs:await p.evaluate(()=>DeckDemo.living)});
  await shot('fishing');await debug();await click('#debug-night');await click('#debug-close');
  await p.evaluate(()=>{DeckDemo.life.scale=120;DeckDemo.advance(0);});
  assert.equal(await p.evaluate(()=>DeckDemo.life.seconds),0);await shot('night');
  await p.keyboard.press('Space');await p.waitForFunction(()=>DeckDemo.life.seconds>0);
  await p.keyboard.press('Space');const t=await p.evaluate(()=>DeckDemo.life.seconds);
  await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>DeckDemo.life.seconds),t);
  report.checks.push({name:'night-and-pause'});
  await boot();await anchor();await debug();await click('#debug-mast');
  await wait(()=>DeckDemo.physics[1].angle>.7,35,.35);await shot('mast-down');
  await wait(()=>DeckDemo.fittings.main.hp===100&&DeckDemo.physics[1].angle<.01,90,.5);
  const wood=await binCount('lumber');assert.ok(wood<=78);await verify();
  report.checks.push({name:'mast-fall-haul-and-resource',wood});
  await click('#debug-anchor');await wait(()=>DeckDemo.anchorPhysics.drop>20,20,.4);await shot('anchor-down');
  await wait(()=>!DeckDemo.anchorPhysics.broken&&DeckDemo.anchorPhysics.drop<1,90,.5);
  const timber=await binCount('lumber');assert.ok(timber<wood);await verify();
  report.checks.push({name:'anchor-drop-and-repair',timber});

  // The patrol button now creates distant vessels. Bring their initial
  // positions into broadside range with room for the initial course change.
  // All three ships must complete a real reload and fire on their own.
  for(let i=0;i<4;i++)await click('#spawn-enemy');
  const n=await p.evaluate(()=>{
   const d=DeckDemo;
   d.voyage.ships.forEach((q,i)=>{
    const pos=DeckTactics.offset(d.sailing,[-490,60,420][i],[560,-750,570][i]);
    Object.assign(q,pos,{heading:d.sailing.heading+[42,0,-54][i],speed:2});
   });
   return d.voyage.ships.length;
  });
  assert.equal(n,3);await tick(5);await wait(()=>DeckDemo.fleet.filter(d=>d.active).length===3);
  const crew=()=>p.evaluate(()=>DeckDemo.fleet.map(d=>d.foe.crew.map(c=>[c.x,c.z])));
  const before=await crew();
  await debug();await p.locator('#enemy-targets button').nth(1).click();await tick(.1);
  assert.match(await p.locator('#enemy-targets button').nth(1).innerText(),/^目标/);
  await click('[data-rate="4"]');await click('#debug-close');await helm('engage');
  await wait(()=>DeckDemo.duel.hits>0&&DeckDemo.fleet.every(d=>d.incoming>0),150,2);
  assert.notDeepEqual(before,await crew());await shot('fleet');await verify();
  const ammo=await binCount('powder');assert.ok(ammo<160);assert.equal(ammo,await p.evaluate(()=>DeckDemo.life.stock.ammo));
  report.checks.push({name:'fleet-target-crew-combat',ammo,fleet:await p.evaluate(()=>DeckDemo.fleet.map(d=>({shots:d.incoming,hits:d.hits,scars:d.foe.scars?.length,crew:d.foe.crew.map(c=>c.action)})))});
  await boot(390,844);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot('mobile');
  await click('#shore-warehouse');await shot('mobile-warehouse');await click('#warehouse-close');
  assert.deepEqual(report.errors,[]);report.ok=true;
  console.log(report.checks.map(({jobs,fleet,...summary})=>summary));
 }catch(e){
  report.failure=e.stack;await shot('failure').catch(()=>{});
  console.error(await p.evaluate(()=>{const d=DeckDemo;return {routine:d.routineJobs.length,tools:d.living.length,stock:{...d.life.stock},
   phase:d.ports.state.phase,orders:d.orders.pending,ships:d.fleet.map(f=>[f.incoming,f.hits,f.result])};}).catch(()=>report.errors));
  throw e;
 }finally{fs.writeFileSync('artifacts/life-browser.json',JSON.stringify(report,null,2));await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
