/* Test the game directly, or check exported launchers via TRADE_PREVIEW_DIR. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const dir=path.resolve(__dirname,'../artifacts/20261229-trade-sell');
require('node:fs').mkdirSync(dir,{recursive:true});
const entry=process.env.TRADE_PREVIEW_DIR;
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true});
 const errors=[],tap=s=>page.locator(s).tap(),shot=name=>page.screenshot({path:path.join(dir,'preview-'+name+'.png'),animations:'disabled'});
 page.on('pageerror',e=>errors.push(e.stack));page.setDefaultTimeout(14000);
 const go=async(name,selector)=>{
  const target=entry?pathToFileURL(path.resolve(entry,name+'.html')):pathToFileURL(path.resolve(__dirname,'../decks.html'));
  if(!entry)target.search='sandbox=1&scene=trade&seed=327&place='+name;
  await page.goto(target.href,{waitUntil:'commit',timeout:120000});
  await page.waitForURL(u=>u.searchParams.get('place')===name,{waitUntil:'domcontentloaded',timeout:120000});
  await page.locator(selector).waitFor({state:'visible',timeout:60000});
  await page.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
  assert.ok(await page.evaluate(()=>DeckSceneLab.preview&&!DeckDemo.checkpoint.available));
  await shot(name);
 };
 try{
  await go('market','#port-choice-refill');
  const gold=await page.evaluate(()=>DeckDemo.ports.state.gold);
  await tap('#port-choice-refill');
  assert.match(await page.locator('#port-npc-line').innerText(),/合计 96 金币/);
  assert.equal(await page.locator('[data-supply-key]').count(),3);
  await shot('quote');await tap('#port-choice-confirm');
  assert.deepEqual(await page.evaluate(()=>[DeckDemo.ports.state.gold,DeckDemo.life.stock.food,DeckDemo.life.stock.water,DeckDemo.life.stock.ammo]),[gold-96,32,40,160]);
  await go('counter','[data-good=flag]');await tap('[data-good=flag]');await tap('#trade-auto');
  await tap('[data-good=pepper]');await tap('#trade-auto');await tap('#cart-buy');
  assert.deepEqual(await page.evaluate(()=>[DeckDemo.ports.state.gold,DeckDemo.cargo.count('flag'),DeckDemo.cargo.count('pepper')]),[gold-100,1,1]);
  const food=i=>'#trade-grid [data-stack="main:'+i+'"]';
  await go('sell',food(206));
  await page.locator(food(206)).dragTo(page.locator('#market-shelf'));
  await page.locator(food(211)).dragTo(page.locator('#market-shelf'));
  assert.equal(await page.locator('#trade-counter [data-sale]').count(),2);
  assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),gold);
  const payout=await page.evaluate(()=>DeckDemo.ports.price('pepper',true)+DeckDemo.ports.price('flag',true));
  await tap('#cart-sell');
  assert.deepEqual(await page.evaluate(()=>[DeckDemo.ports.state.gold,DeckDemo.cargo.count('flag'),DeckDemo.cargo.count('pepper')]),[gold+payout,0,0]);
  await go('merge',food(208));
  const contents=()=>page.evaluate(()=>{const d=DeckDemo;return [d.cargo.location('main:208')?.value,d.cargo.location('main:216')?.value,d.life.stock.food,d.ports.state.gold];});
  assert.deepEqual(await contents(),[40,32,72,gold]);
  await page.locator(food(216)).dragTo(page.locator(food(208)));
  assert.deepEqual(await contents(),[64,8,72,gold]);
  assert.match(await page.locator('#port-feedback').innerText(),/原位剩 8/);
  assert.ok(await page.locator('#trade-hover').isHidden());await shot('merged');
  const grid=page.locator('#trade-grid'),cell=async i=>{
   const rect=await grid.boundingBox();return {x:(i%25+.5)*rect.width/25,y:(Math.floor(i/25)+.5)*rect.height/16};
  };
  await tap('[data-good=pepper]');await grid.tap({position:await cell(280)});
  await page.locator(food(216)).dragTo(page.locator('#trade-shadows [data-purchase="0"]'));
  assert.deepEqual(await contents(),[64,8,72,gold]);
  assert.equal(await page.locator('.cart-line').count(),1);
  await page.locator(food(216)).dragTo(grid,{targetPosition:await cell(292)});
  assert.equal(await page.evaluate(()=>DeckDemo.cargo.location('main:292').value),8);
  await tap('#cart-buy');assert.equal(await page.evaluate(()=>DeckDemo.cargo.location('main:280').id),'pepper');
  await tap(food(292));await tap('#trade-turn');
  assert.equal(await page.evaluate(()=>DeckDemo.cargo.location('main:317')?.value),8);
  await page.setViewportSize({width:390,height:844});
  await go('sell',food(206));
  await tap(food(206));await tap('#trade-auto');await tap(food(211));await tap('#trade-auto');
  assert.equal(await page.locator('#trade-counter [data-sale]').count(),2);
  assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),gold);
  await tap('#cart-sell');assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),gold+payout);
  await go('merge',food(208));await tap(food(216));await tap(food(208));assert.deepEqual(await contents(),[64,8,72,gold]);
  await go('board','#port-choice-expeditions');
  assert.deepEqual(await page.locator('#port-choices button').allTextContents(),['这趟有哪些航道委托？','离开']);
  await tap('#port-choice-expeditions');await tap('.survey-jump');await tap('#accept-cargo');
  assert.equal(await page.evaluate(()=>DeckDemo.ports.contracts()[0].id),'cargo');
  assert.equal(await page.evaluate(()=>localStorage.getItem(DeckCheckpoint.KEY)),null);
  assert.deepEqual(errors,[]);
  console.log('All five local trade entry pages passed. Desktop and touch merges preserve excess and pending cells. Quote 96, cart 100, cargo contract and isolated storage verified.');
 }catch(error){await shot('failure').catch(()=>{});console.error(errors);throw error;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
