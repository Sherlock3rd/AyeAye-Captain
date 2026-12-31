/* Real market, queue, bargaining, mobile, empty wave and three-day rollover. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
for(const [key,value]of Object.entries({sandbox:1,scene:'trade',place:'stall',seed:327}))url.searchParams.set(key,value);
const dir=process.env.STALL_CHECKS||'artifacts/market-stall';
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true,reducedMotion:'reduce'});
 page.setDefaultTimeout(35000);
 const errors=[],loc=s=>page.locator(s),tap=sel=>loc(sel).tap(),run=fn=>page.evaluate(fn),read=sel=>loc(sel).innerText();
 const shot=name=>page.screenshot({path:path.join(dir,'stall-'+name+'.png'),animations:'disabled'});
 const state=()=>run(()=>{
  const d=DeckDemo,f=d.ports.stall.status();
  return {gold:d.ports.state.gold,goods:d.life.hold,stock:d.ports.state.markets,revision:d.cargo.revision,
   key:f.active?.key,points:{...d.ports.state.stall.points},count:f.count,onlyBuyers:f.onlyBuyers,carriers:f.carriers};
 });
 const menu=async(group,buyer)=>{
  const compact=await loc('#stall-guests').isVisible();
  if(compact)await tap('#stall-guests');
  const selector=(compact?'#stall-book':'#stall-line')+' [data-group="'+group+'"]:has(.'+(buyer?'wants':'brings')+')';
  await loc(selector).first().tap();
 };
 const resize=async(width,height)=>{
  await page.setViewportSize({width,height});
  await loc('#port-panel').evaluate(e=>e.scrollTop=0);
 };
 const check=async name=>{
  const result=await run(()=>{
   const selectors=['#port-panel','#trade-desk','#market-item','#counter-head','#trade-bin','#trade-guide','#stall-book',
    '#stall-rep','#stall-scene .stall-talk','#stall-guests','#trade-dock','.order-head','.queue-head','.order-picks','.stall-terms',
    '#renown-levels','#renown-list','.store-mast','#trade-grid','#market-shelf','#trade-cart'];
   const errors=[];
   for(const e of document.querySelectorAll(selectors.join(','))){
    const r=e.getBoundingClientRect();
    if(r.width&&(r.left< -1||r.right>innerWidth+1||e.scrollWidth>e.clientWidth+2))errors.push([e.id||e.className,r.x,r.width,e.clientWidth,e.scrollWidth]);
   }
   for(const s of ['#port-close','#port-service-back','#stall-renown','#port-refill','#store-diving','#store-quotes','#stall-guests','#stall-decline']){
    const b=document.querySelector(s),r=b?.getBoundingClientRect();
    if(!r?.width||r.y<0||r.bottom>=innerHeight||document.querySelector('#stall-book').open)continue;
    const hit=document.elementFromPoint(r.left+r.width*.5,r.top+r.height*.5);
    if(!b.contains(hit))errors.push([s,'obstructed by',hit?.id||hit?.tagName]);
   }
   return errors;
  });
  if(name)await shot(name);assert.deepEqual(result,[],name+': '+JSON.stringify(result));
 };
 page.on('pageerror',e=>errors.push(e.stack));
 try{
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:180000});
  await loc('#game-loading').waitFor({state:'hidden',timeout:120000});await loc('#stall-queue').waitFor();
  const start=await state();
  assert.deepEqual([start.count,start.onlyBuyers,start.carriers],[10,5,5]);
  assert.equal(await read('#stall-count'),'10');
  assert.match(await read('#stall-queue .stall-time'),/2 天 16 小时/);
  assert.equal(await loc('#trade-board').isVisible(),true);
  assert.equal(await loc('#stall-line button').count(),10);
  assert.equal(await loc('#market-shelf [data-good]').count(),5);
  assert.ok(await loc('#trade-counter').isVisible());await check('both');
  for(const group of ['sailor','guild','noble','underworld','wanderer']){
   await menu(group,true);
   const active=await run(()=>DeckDemo.ports.stall.status().active);
   assert.equal(active.group,group);assert.equal(active.carries,false);
   assert.equal(await loc('#market-shelf [data-good]').count(),0);assert.match(await read('.shelf-heading'),/只收货/);
   assert.match(await read('#counter-info'),new RegExp(String(active.budget)));
   assert.equal((await state()).count,10);await shot('group-'+group);
  }
  await menu('sailor',false);
  const tray=loc('#trade-counter'),ship=i=>loc('[data-stack="main:'+i+'"]');
  await ship(211).dragTo(tray);
  assert.match(await read('#trade-counter [data-skipped=true]'),/不收/);
  assert.equal(await read('.cart-line b'),'');
  assert.ok(await loc('#cart-confirm').isDisabled());assert.equal(await loc('[data-term]:enabled').count(),0);
  assert.doesNotMatch(await loc('#trade-counter [data-skipped=true]').getAttribute('title'),/金/);
  await tap('#store-quotes');assert.equal(await loc('#quote-scroll [data-place=a] td').nth(3).innerText(),'不收');
  await tap('#cargo-prices .hold-x');await tap('#cart-clear');
  await loc('[data-good=water]').dragTo(tray);
  await ship(218).dragTo(tray);await ship(211).dragTo(tray);
  assert.equal(await loc('#trade-counter [data-sale]').count(),2);
  assert.equal(await loc('#trade-counter [data-purchase]').count(),1);
  assert.equal(await read('#cart-confirm'),'确认成交 · 收 20 金');
  assert.match(await read('.order-reckon'),/180 金/);
  await tap('[data-term=press]');assert.match(await read('#cart-confirm'),/收 38 金/);
  assert.match(await read('#stall-rep'),/-4/);assert.match(await read('#stall-rep'),/降至生疏/);
  await tap('[data-term=favor]');assert.match(await read('#cart-confirm'),/收 2 金/);
  assert.match(await read('.order-reckon'),/180 × 10%/);assert.match(await read('.order-reckon'),/-18 金/);
  assert.match(await read('#stall-rep'),/升至熟客/);
  assert.deepEqual(await state(),start);
  await menu('sailor',true);await tap('.stall-question [data-book-close]');
  assert.equal(await loc('.cart-line').count(),3);
  await tap('#stall-decline');await tap('.stall-question [data-book-close]');
  assert.deepEqual(await state(),start);await shot('favor');
  await tap('#cart-confirm');
  const first=await state();
  assert.deepEqual([first.gold,first.count,first.carriers,first.points.sailor,first.revision],[start.gold+2,9,4,8,start.revision+1]);
  assert.deepEqual(first.goods.bins.main[211],start.goods.bins.main[211]);
  assert.equal(first.goods.bins.main[218],null);assert.equal(first.stock.a.flag,start.stock.a.flag);
  assert.equal(first.stock.a.water,0);assert.equal(first.stock.a.food,130);
  assert.match(await read('#port-feedback'),/升至/);
  await tap('#stall-renown');
  for(const [group,n]of [['sailor',2],['guild',1],['noble',1],['underworld',1],['wanderer',1]]){
   await tap('[data-faction="'+group+'"]');
   assert.equal(await loc('#renown-levels li').count(),5);
   assert.equal(await loc('#renown-levels li.earned').count(),n);
  }
  await check('book');await tap('#stall-book [data-book-close]');
  await menu('guild',false);
  assert.equal(await loc('[data-good]:not([data-good=chestKey])').count(),5);
  assert.equal(await loc('[data-good=timber]').count(),2);
  await shot('seller');
  const before=await state();
  await loc('[data-good=timber]').first().tap();await tap('#trade-auto');
  await loc('[data-good=ammo]').first().tap();await tap('#trade-auto');
  assert.equal(await loc('#market-shelf [data-staged=true]').count(),2);
  assert.equal(await loc('.cart-line').count(),2);
  await tap('[data-term=press]');assert.match(await read('#cart-confirm'),/付 155 金/);
  assert.deepEqual(await state(),before);await shot('press');
  await tap('#cart-confirm');
  const second=await state();
  assert.deepEqual([second.gold,second.count,second.carriers,second.points.guild],[before.gold-155,8,3,-4]);
  assert.equal(second.stock.a.timber,before.stock.a.timber-16);
  assert.equal(second.stock.a.ammo,before.stock.a.ammo-64);
  await tap('#stall-renown');await tap('[data-faction=guild]');
  assert.equal(await loc('#renown-levels details[open] .current').count(),1);
  assert.match(await read('#renown-levels details .current'),/生疏/);await check('negative');
  await tap('#stall-book [data-book-close]');
  await tap('#port-service-back');assert.match(await read('#port-npc-line'),/8 位客人/);
  await tap('#port-choice-service');assert.deepEqual(await state(),second);
  await menu('wanderer',true);await tap('[data-pick-from="main:50"]');
  assert.match(await read('#stall-rep'),/\+6/);
  const cart=await state();
  for(const [w,h] of [[1280,720],[1024,768],[960,640],[844,390],[768,1024],[710,420],[568,320],[390,844],[320,568]]){
   await resize(w,h);await check('layout-'+w);
   if(w<=710){
    assert.match(await loc('#trade-dock #cart-confirm').getAttribute('aria-label'),/流浪者声望 \+6/);
    assert.match(await loc('#cart-confirm').evaluate(b=>getComputedStyle(b,'::after').content),/流浪者声望/);
   }
   await tap('#stall-renown');await tap('[data-faction=wanderer]');
   await check(w===320||w===390?'book-'+w:null);
   await tap('#stall-book [data-book-close]');
  }
  await resize(390,844);
  await menu('underworld',false);
  assert.ok(await loc('.stall-question').isVisible());await tap('#stall-accept');
  assert.equal(await loc('.cart-line').count(),0);
  assert.deepEqual((await state()).goods,cart.goods);assert.equal((await state()).gold,cart.gold);
  await tap('#stall-guests');await shot('queue-phone');await tap('#stall-book [data-book-close]');
  console.log('Dual-role table, skipped flag, 100 / 80 gross bargaining, positive and negative reputation, mobile queue passed');
  for(let i=8;i>0;i--){
   await tap('#stall-decline');await tap('#stall-accept');
   const s=await state();assert.equal(s.count,i-1);assert.deepEqual(s.points,second.points);
  }
  await shot('exhausted');assert.equal(await loc('[data-trade]').count(),0);
  await tap('#port-refill');await tap('#bill-cancel');assert.equal((await state()).gold,second.gold);
  await tap('#port-service-back');await tap('#port-choice-service');assert.equal((await state()).count,0);
  await run(()=>{Object.assign(DeckDemo.life,{day:3,seconds:86390});DeckDemo.portView.draw();});
  assert.match(await read('#stall-guests'),/1 分钟/);
  await run(()=>{Object.assign(DeckDemo.life,{day:4,seconds:0});DeckDemo.portView.draw();});
  const fresh=await state();assert.equal(fresh.count,10);assert.deepEqual(fresh.points,second.points);
  assert.match(await read('#stall-guests'),/3 天/);await shot('refresh');
  await resize(1440,900);
  // The first fair had ten visitors and no record in a pre-stall checkpoint.
  // Let a rare carrier actually trade and recover from the bottom tier.
  url.searchParams.set('place','debt');
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:180000});
  await loc('#game-loading').waitFor({state:'hidden',timeout:120000});await loc('#stall-queue').waitFor();
  const rare=await state();assert.equal(rare.points.sailor,-24);
  assert.equal(await loc('#stall-line [data-group=sailor]').count(),1);
  assert.match(await read('#stall-rep'),/抵触/);await check('debt');
  await tap('[data-good=water]');await tap('#trade-auto');
  assert.ok(await loc('[data-term=press]').isDisabled());assert.match(await read('#cart-confirm'),/付 173 金/);
  await tap('[data-term=favor]');await tap('#cart-confirm');
  assert.equal((await state()).points.sailor,-16);
  assert.equal(await run(()=>localStorage.getItem(DeckCheckpoint.KEY)),null);
  assert.deepEqual(errors,[]);
  console.log('Exhaustion, full resupply, countdown, new wave and recovery from the reputation floor passed');
 }catch(error){
  console.error(error,errors);await shot('failure').catch(()=>{});
  console.error(await loc('#port-panel').innerText({timeout:900}).catch(()=>''));process.exitCode=1;
 }finally{await browser.close();}
})();
