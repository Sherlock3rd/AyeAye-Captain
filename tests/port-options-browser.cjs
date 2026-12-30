/* The merchant and commissioner share a conversation shell. Test both pages
   of each conversation, including a stale bill and both reward ledgers. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
url.searchParams.set('sandbox','1');url.searchParams.set('seed','327');
const dir='artifacts/20261229-trade-items';
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce',hasTouch:true}),errors=[];
 const tap=q=>page.locator(q).tap(),run=fn=>page.evaluate(fn);
 const go=async tab=>{
  await tap('#shore-go-'+tab);await run(()=>DeckDemo.advance(38));
  await page.locator('#port-panel[open]').waitFor();
  assert.ok(await page.locator('#port-close').isHidden());
 };
 const choices=async expected=>assert.deepEqual(await page.locator('#port-choices button').allTextContents(),expected);
 const market=['摆摊','完全补给','离开'],office=['这趟有哪些航道委托？','离开'];
 const snap=async name=>{
  for(const [width,height] of [[320,568],[390,844],[568,320],[844,390],[1440,900]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(110);
   const missed=await run(()=>Array.from(document.querySelectorAll('#port-choices button,#port-npc-line,.refill-lines>span,.dialogue-caption')).filter(e=>{
    const r=e.getBoundingClientRect();
    return r.width&& (r.left<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||r.top<-.5||e.scrollWidth>e.clientWidth+1||
     e.tagName==='BUTTON'&&!e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
   }).map(e=>e.id||e.textContent));
   await page.screenshot({path:dir+'/'+name+'-'+width+'.png'});assert.deepEqual(missed,[],name+width+JSON.stringify(missed));
  }
 };
 const state=()=>run(()=>JSON.stringify([DeckDemo.ports.state.gold,DeckDemo.ports.state.markets.a,DeckDemo.life.hold,DeckDemo.life.ledger]));
 page.on('pageerror',e=>errors.push(e.stack));page.setDefaultTimeout(8500);
 try{
  await page.goto(url.href,{timeout:120000,waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.DeckDemo,null,{timeout:60000});await page.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
  await run(()=>{const d=DeckDemo;d.life.scale=0;d.routine.meeting.phase='done';d.social.state.enabled=false;d.routine.illnessChance=d.routine.fallChance=0;d.advance(22);});
  await go('board');await choices(office);await snap('board');
  await tap('#port-choice-expeditions');assert.equal(await page.locator('#survey-routes [data-branch=pay]').count(),0);
  await page.screenshot({path:dir+'/routes.png'});
  await tap('.survey-jump');await tap('#accept-fish');await tap('#accept-passengers');
  await tap('#survey-close');await choices(office);await tap('#port-choice-leave');
  assert.ok(await page.locator('#port-panel').isHidden());
  await go('market');await choices(market);await snap('market');
  assert.match(await page.locator('#port-npc-line').innerText(),/10 位客人.*5 位也带了货.*5 位只收货.*3 天/);
  await run(()=>{const d=DeckDemo;d.ports.state.gold=1500;for(const key in d.ports.refillTargets)d.life.stock[key]=0;});
  const blank=await state();await tap('#port-choice-refill');await choices(['确认补给','暂不补给']);
  assert.equal(await state(),blank);
  assert.equal(await page.locator('.refill-lines>span').count(),7);
  const quote=await run(()=>DeckDemo.ports.refillQuote());
  assert.ok((await page.locator('#port-npc-line').innerText()).includes('合计 '+quote.cost+' 金币'));
  for(const item of quote.items)assert.match(await page.locator('[data-supply-key='+item.key+']').innerText(),new RegExp('× '+item.quantity+'\\s*单价 '+item.unit+'\\s*小计 '+item.cost+' 金币'));
  await snap('bill');await tap('#port-choice-cancel');await choices(market);assert.equal(await state(),blank);
  await tap('#port-choice-refill');await page.keyboard.press('Escape');await choices(market);assert.equal(await state(),blank);
  await tap('#port-choice-refill');await run(()=>DeckDemo.life.stock.food=1);const changed=await state();
  await tap('#port-choice-confirm');assert.equal(await state(),changed);await choices(['确认补给','暂不补给']);
  assert.match(await page.locator('#port-npc-line').innerText(),/清单有变/);
  const fresh=await run(()=>DeckDemo.ports.refillQuote());await tap('#port-choice-confirm');await choices(market);
  assert.equal(await run(()=>DeckDemo.ports.state.gold),1500-fresh.cost);assert.equal(await run(()=>DeckDemo.ports.refillQuote().cost),0);
  await tap('#port-choice-refill');await choices(['返回']);await tap('#port-choice-cancel');
  await run(()=>{DeckDemo.life.stock.food=0;DeckDemo.ports.state.gold=0;});
  const low=await state();await tap('#port-choice-refill');await choices(['返回']);assert.match(await page.locator('#port-npc-line').innerText(),/还差/);
  await tap('#port-choice-cancel');assert.equal(await state(),low);
  await tap('#port-choice-service');assert.ok(await page.locator('#port-close').isVisible());
  await tap('#port-service-back');await choices(market);assert.ok(await page.locator('#port-close').isHidden());
  await tap('#port-choice-leave');console.log('Both dialogues, 5 viewports, market confirmation, cancellation, price changes, empty and unaffordable bills passed');
  await run(()=>{const d=DeckDemo;d.ports.state.mission.caught=3;});
  await go('board');await choices(office);await tap('#port-choice-leave');
  await run(()=>{
   const d=DeckDemo,r=d.journal.passage,b=DeckPassage.byId('b');
   d.ports.state.docked='b';r.depart('b');Object.assign(d.sailing,{north:b.north,east:b.east});
   d.shore.state.port=null;d.advance(35);
   const job=DeckExpeditions.get('wreck-0');
   r.state.jobs[job.id]={from:'a',caught:0,serial:0,paid:0};r.state.salvage[job.id]=job.targets.slice();
  });
  await page.locator('#game-loading').waitFor({state:'hidden'});await page.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning);
  await go('board');await choices([office[0],'交付委托，领取报酬','离开']);await snap('delivery');
  await tap('#port-choice-expeditions');assert.equal(await page.locator('[data-branch=pay][aria-pressed=true]').count(),0);await tap('#survey-close');
  await tap('#port-choice-deliver');await page.screenshot({path:dir+'/delivery-list.png'});
  const expected=await run(()=>DeckDemo.ports.state.gold+DeckDemo.ports.contracts().reduce((n,m)=>n+m.reward,0)+DeckExpeditions.get('wreck-0').reward);
  await tap('#port-deliver');await tap('#port-deliver');await tap('#survey-close');await page.locator('#port-choice-deliver').waitFor();
  await tap('#port-choice-deliver');await tap('[data-claim-site="wreck-0"]');
  assert.equal(await run(()=>DeckDemo.ports.state.gold),expected);
  assert.equal(await page.locator('[data-branch=pay]').count(),0);
  await tap('#survey-close');await page.locator('#port-choice-deliver').waitFor({state:'detached'});await choices(office);
  await tap('#port-choice-leave');assert.deepEqual(errors,[]);console.log('Port and survey payouts, wrong port, mixed and exhausted delivery passed');
 }catch(e){await page.screenshot({path:dir+'/failure.png'});console.log(errors);throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
