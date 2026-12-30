/* Browser coverage for the actual game directory, not a mock roster.
   Run after node build-decks.cjs. GAME_URL can point to the built Pages index. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const game=new URL(process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')));
game.searchParams.set('sandbox','1');
game.searchParams.set('seed','327');
const out=path.resolve(__dirname,'../artifacts/crew-book');
fs.mkdirSync(out,{recursive:true});

(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true,reducedMotion:'reduce'});
 const errors=[],checks=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.setDefaultTimeout(45000);
 const el=id=>page.locator('#'+id);
 const hit=id=>page.viewportSize().width>1000?el(id).click():el(id).tap();
 const ids=()=>page.locator('#crew-results [data-person]').evaluateAll(cards=>cards.map(c=>Number(c.dataset.person)));
 const shot=key=>page.screenshot({path:path.join(out,key+'-'+page.viewportSize().width+'.png')});
 async function layout(view){
  const state=await el('routine-panel').evaluate(panel=>{
   const header=panel.querySelector('.management-header').getBoundingClientRect();
   const first=panel.querySelector('.position-person .crew-name,.dossier-person h3')?.getBoundingClientRect();
   const controls=panel.querySelectorAll('button,input,select,summary');
   const short=[...controls].filter(c=>c.clientWidth&&c.getBoundingClientRect().height<43).map(c=>c.id||c.tagName);
   const spill=[...panel.querySelectorAll('#crew-book button,#crew-profile,#crew-summary,.position-title,.crew-name,.crew-state,.person-action')]
    .filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>e.id||e.className);
   const scrollers=[...panel.querySelectorAll('*')].filter(e=>e.clientHeight&&e.scrollHeight>e.clientHeight+2&&/auto|scroll/.test(getComputedStyle(e).overflowY));
   return {fits:panel.scrollWidth<=panel.clientWidth+1,visible:first&&first.top>=header.bottom-1&&first.bottom<=panel.getBoundingClientRect().bottom+1,
    short,spill,nested:scrollers.map(s=>s.id||s.tagName)};
  });
  assert.deepEqual(state,{fits:true,visible:true,short:[],spill:[],nested:[]},view+' at '+page.viewportSize().width+' '+JSON.stringify(state));
 }
 try{
  await page.goto(game.href,{waitUntil:'domcontentloaded',timeout:150000});
  await page.waitForFunction(()=>window.DeckDemo,null,{timeout:120000});
  await el('game-loading').waitFor({state:'hidden',timeout:120000});
  await page.evaluate(()=>{
   const d=DeckDemo;d.voyage.chance=0;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;
   d.routine.meeting.phase='done';d.advance(15);
   if(!d.paused)document.getElementById('pause').click();
  });
  await hit('shore-crew-overview');
  assert.equal(await page.locator('#crew-contracts').count(),0);
  const roster=await page.evaluate(()=>DeckDemo.sim.crew.map(c=>({id:c.id,aim:DeckRoster.stats(c)[1],wage:DeckDemo.ports.wage(c)})));
  assert.equal((await ids()).length,roster.length);
  assert.deepEqual((await ids()).slice(0,2),[6,7]);
  assert.deepEqual(await page.locator('#crew-results h4').allTextContents(),['水手','厨师','医生','木匠','瞭望员']);
  assert.equal(await page.locator('#crew-book [data-art-id]').count(),roster.length);
  for(const [width,height] of [[1440,900],[390,844],[320,568],[844,390],[568,320]]){
   await page.setViewportSize({width,height});
   await el('routine-panel').evaluate(panel=>panel.scrollTop=0);
   await layout('positions');await shot('positions');
   await hit('crew-manifest');await layout('manifest');await shot('manifest');
   await el('crew-search').fill('寡言');
   assert.deepEqual(await ids(),[8]);
   await hit('crew-card-8');await layout('dossier');
   assert.equal(await page.locator('#crew-profile h3').innerText(),'毛子');
   assert.equal(await page.locator('#crew-profile [data-art-id="8"]').count(),1);
   assert.equal(await page.locator('#crew-profile meter').count(),4);
   assert.equal(await page.locator('#crew-profile .skill-radar text').count(),6);
   assert.equal(await page.locator('#crew-profile progress[aria-label="当前行动进度"]').count(),1);
   await shot('dossier');await hit('crew-back');
   assert.equal(await el('crew-manifest').getAttribute('aria-pressed'),'true');
   assert.equal(await el('crew-search').inputValue(),'寡言');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'crew-card-8');
   await el('crew-search').fill('');await hit('crew-positions');
   checks.push([width,height,'positions','manifest','dossier','back']);
  }
  await page.setViewportSize({width:390,height:844});
  await hit('crew-manifest');
  for(const key of ['aim','wage']){
   await el('crew-sort').selectOption(key);
   const expected=roster.slice().sort((a,b)=>key==='aim'?b.aim-a.aim:a.wage-b.wage);
   assert.deepEqual(await ids(),expected.map(c=>c.id));
  }
  await el('crew-search').fill('杰克');assert.deepEqual(await ids(),[6]);
  await el('crew-search').fill('医生');assert.deepEqual(await ids(),[3]);
  await el('crew-filter').selectOption('reserve');
  assert.deepEqual(await ids(),[]);await hit('crew-reset');
  assert.equal((await ids()).length,roster.length);
  assert.equal(await el('crew-sort').inputValue(),'wage');
  // Trigger two distinct warnings in this sandbox and ensure the filter is reversible.
  await page.evaluate(()=>{DeckDemo.ports.state.wages.owed[8]=7;DeckDemo.routine.needs[2].sick=true});
  await el('crew-filter').selectOption('attention');
  assert.deepEqual(await ids(),[2,8]);
  assert.match(await el('crew-card-8').textContent(),/欠薪/);
  assert.match(await el('crew-card-2').textContent(),/生病/);
  await shot('attention');await hit('crew-card-8');
  assert.match(await el('crew-profile').textContent(),/欠薪 7 金币/);
  await hit('crew-back');
  await page.evaluate(()=>{delete DeckDemo.ports.state.wages.owed[8];DeckDemo.routine.needs[2].sick=false});
  await el('crew-filter').selectOption('active');
  assert.equal((await ids()).length,roster.length);
  await hit('crew-card-15');
  await hit('crew-back');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'crew-card-15');
  assert.ok(await el('routine-panel').evaluate(p=>p.scrollTop>0));
  checks.push('sort, aliases, filters, wages, health, keyboard focus and scroll');
  assert.deepEqual(errors,[]);console.log(JSON.stringify({checks,errors}));
 }catch(error){await shot('failure').catch(()=>{});throw error}
 finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
