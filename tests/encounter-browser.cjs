/* First encounter on the live simulation clock, including a real collision. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const url=new URL(process.env.GAME_URL||require('url').pathToFileURL(path.resolve('decks.html')));
 url.searchParams.set('sandbox','1');url.searchParams.set('seed','171');
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
 const shot=async name=>page.screenshot({path:'artifacts/v053-encounter-'+name+'.png'});
 try{
  fs.mkdirSync('artifacts',{recursive:true});
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});await page.waitForFunction(()=>window.DeckDemo);await page.locator('#game-loading').waitFor({state:'hidden'});
  await page.evaluate(()=>{
   const d=DeckDemo;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;d.routine.meeting.phase='done';
   d.voyage.chance=0;d.advance(10);d.shore.recall();d.advance(70);
   Object.assign(d.ports.state,{phase:'sailing',docked:null});
   Object.assign(d.sailing,DeckWorld.lane(3200,600),{heading:0,docked:false,speed:14,anchored:false,harborHold:false,targetSail:1,sail:1});
   Object.assign(d.steering,{heading:0,course:0,owner:7});d.advance(.05);
   document.getElementById('helm-toggle').click();
  });
  for(const el of ['#battle','#battle-feed','#maneuvers','#combat','#battery','[data-order=engage]'])assert.ok(!await page.locator(el).isVisible(),el);
  await page.evaluate(()=>{
   const d=DeckDemo,p=DeckTactics.offset(d.sailing,200,-590);
   d.voyage.ships.push({id:'sea-drill',name:'双灯海峡劫掠船',...p,guard:true,alertRadius:2450,speed:6,heading:0,age:0,behavior:'intercept',status:'patrol',warned:true,warnedAt:-90});
   d.advance(2);
  });
  await page.locator('#encounter-coach').waitFor({timeout:5000});
  const start=await page.evaluate(()=>{const d=DeckDemo,t=d.duel.elapsed;d.advance(20);return [t,d.duel.elapsed,d.orders.battle]});
  assert.equal(start[0],start[1]);assert.ok(!start[2]);
  for(const [width,height] of [[1440,900],[390,844],[320,568],[844,390]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(210);
   assert.ok(await page.locator('#maneuvers [data-order=engage].fte-target').count());
   assert.ok(!await page.locator('#board').isVisible());
   await shot('guide-'+width);
   await page.locator('#tactical-toggle').click();assert.ok(await page.locator('#combat').isVisible());assert.equal(await page.locator('#board,[data-order=hold]').count(),0);await shot('orders-'+width);
   await page.locator('#tactical-toggle').click();
  }
  await page.setViewportSize({width:1440,height:900});
  await page.locator('[data-order=engage]').click();
  await page.evaluate(()=>DeckDemo.advance(2.2));
  assert.equal(await page.evaluate(()=>DeckDemo.duel.tactic),'engage');assert.ok(!await page.locator('#encounter-coach').isVisible());
  await page.locator('[data-order=ram]').click();
  const sample=await page.evaluate(()=>{
   const d=DeckDemo;
   for(let i=0;i<220&&!d.duel.rams&&d.duel.active;i++)d.advance(.25);
   return {rams:d.duel.rams,holes:d.duel.foe.breaches,water:d.duel.foe.flood.total,t:d.duel.elapsed,orders:d.duel.tactic};
  });
  console.log(sample);await shot('impact');assert.equal(sample.rams,1);assert.ok(sample.holes&&sample.water);
  await page.evaluate(()=>DeckDemo.advance(3.5));await shot('repair');
  await page.evaluate(()=>{const d=DeckDemo;d.advance(150)});
  console.log(await page.evaluate(()=>[DeckDemo.duel.result,DeckDemo.duel.active,DeckDemo.duel.foe?.patched]));
  assert.ok(!await page.locator('#maneuvers').isVisible());
  assert.ok(!await page.locator('#battle').isVisible());
  assert.deepEqual(errors,[]);
 }catch(e){await shot('failure');throw e}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
