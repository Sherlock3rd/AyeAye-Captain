/* Exercise real mouse and touch gestures against the packaged scene.
   Tests compare every owned object, quantity, ledger and accepted stock. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const dir='artifacts/market-stall';
fs.mkdirSync(dir,{recursive:true});
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
for(const [k,v] of Object.entries({sandbox:1,scene:'trade',place:'sell',seed:327}))url.searchParams.set(k,v);
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true,reducedMotion:'reduce'});
 const errors=[],loc=s=>page.locator(s),click=s=>loc(s).click(),tap=s=>loc(s).tap(),run=fn=>page.evaluate(fn);
 const shot=name=>page.screenshot({path:dir+'/sale-'+name+'.png',animations:'disabled'});
 const state=()=>run(()=>{const d=DeckDemo;return JSON.stringify([d.life.hold,d.life.stock,d.life.ledger,d.ports.state.gold,d.ports.state.markets,d.cargo.revision]);});
 const ship=i=>'#trade-grid [data-stack="main:'+i+'"]',sale=i=>'#trade-counter [data-sale="'+i+'"]';
 const pending=i=>'#trade-shadows [data-purchase="'+i+'"]',tray='#trade-counter',board='#trade-grid';
 const status=()=>run(()=>[...document.querySelectorAll('#trade-counter .sale-piece')].map(e=>
  ['--x','--y','--w','--h'].map(v=>Number(e.style.getPropertyValue(v)))));
 const where=async(s,u=.5,v=.5)=>{
  const r=await loc(s).boundingBox();assert.ok(r,s);
  return [r.x+r.width*u,r.y+r.height*v];
 };
 const cell=(surface,x,y)=>where(surface,(x+.5)/25,(y+.5)/(surface===tray?4:16));
 const move=(a,steps=2)=>page.mouse.move(a[0],a[1],{steps});
 const begin=async(s,u=.16,v=.16)=>{
  const p=await where(s,u,v);
  await move(p);await page.mouse.down();await move([p[0]+8,p[1]+1],1);
 };
 const finish=async to=>{await move(to);await page.mouse.up();};
 const drag=async(s,to,u,v)=>{await begin(s,u,v);await finish(to);};
 const idle=async()=>{
  assert.ok(await loc('#trade-hover').isHidden());assert.equal(await loc('.item-dragging').count(),0);
  assert.equal(await loc('.item-source').count(),0);assert.equal(await loc('#trade-desk').getAttribute('data-drag'),null);
  const prior=await status();await move(await cell(board,17,14));await move(await loc(tray).isVisible()?await cell(tray,11,1):await where('#market-shelf'));
  assert.deepEqual(await status(),prior);assert.ok(await loc('#trade-hover').isHidden());
 };
 const fit=async(width,height)=>{
  await page.setViewportSize({width,height});await loc('#port-panel').evaluate(e=>e.scrollTop=0);
  const r=await run(()=>{
   const $=s=>document.querySelector(s),bounds=s=>$(s).getBoundingClientRect();
   const a=bounds('#trade-grid'),b=bounds('#trade-counter'),p=bounds('#port-panel'),action=bounds('[data-trade]');
   for(const shape of document.querySelectorAll('.offer-shape')){
    const r=shape.getBoundingClientRect(),{w,h}=DeckGoods.get(shape.closest('[data-good]').dataset.good);
    if(!r.width||Math.abs(r.width/w-r.height/h)>.1||r.width/w>a.width/25*1.4+.1)throw Error('货架与货舱格子比例不一致 '+innerWidth+' '+[r.width,w,a.width]);
   }
   const selectors='#trade-desk,#port-panel,#trade-cart,#trade-counter,#trade-grid,#trade-guide,#market-item,#counter-head,#market-shelf,.store-cell,.counter-rail,.cart-line,#trade-dock';
   const overflow=[...document.querySelectorAll(selectors)].filter(e=>{
    const r=e.getBoundingClientRect();return r.width&&(r.left< -1||r.right>innerWidth+1||e.scrollWidth>e.clientWidth+2);
   }).map(e=>e.id||e.className);
   return {overflow,grid:a.width/25-a.height/16,counter:b.width/25-b.height/4,width:a.width-b.width,
    action:[action.top,action.bottom],panel:[p.top,p.bottom],clipped:$('#port-panel').scrollHeight-$('#port-panel').clientHeight};
  });
  await shot(String(width));
  assert.deepEqual(r.overflow,[],width+' '+JSON.stringify(r));
  assert.ok(Math.abs(r.grid)<.01&&Math.abs(r.counter)<.01&&Math.abs(r.width)<1,JSON.stringify(r));
  assert.ok(r.action[0]>=r.panel[0]&&r.action[1]<=r.panel[1]+1,JSON.stringify({width,height,r}));
  console.log('Layout',width,height,JSON.stringify(r));
 };
 page.on('pageerror',e=>errors.push(e.stack));page.setDefaultTimeout(30000);
 try{
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:180000});
  await loc('#game-loading').waitFor({state:'hidden',timeout:120000});await loc(ship(206)).waitFor();
  const before=await state(),[hold,stock,ledger,gold,markets,revision]=JSON.parse(before);
  assert.equal(hold.bins.main.length,400);assert.equal(await loc('#trade-desk [draggable=true]').count(),0);
  await shot('start');
  // Click only inspects. Lifting E or turning the wheel never changes a real item.
  await click(ship(211));await idle();assert.equal(await state(),before);assert.deepEqual(await status(),[]);
  await begin(ship(211));await move(await cell(tray,9,1));await page.keyboard.press('e');
  await move(await cell(tray,10,0));
  const ghost=await loc('#trade-hover').boundingBox(),t=await loc(tray).boundingBox();
  assert.ok(ghost&&Math.abs(ghost.width-t.width*2/25)<1&&Math.abs(ghost.height-t.height)<1);
  assert.ok(Math.abs(ghost.x-t.x-t.width*9/25)<1&&Math.abs(ghost.y-t.y)<1,JSON.stringify({ghost,t}));
  await shot('drag');await page.keyboard.press('Escape');await page.mouse.up();await idle();
  assert.ok(await loc('#port-panel').isVisible());assert.equal(await state(),before);
  for(const mode of ['outside','blur','right']){
   await begin(ship(206));await move(await cell(tray,6,1));
   if(mode==='blur')await run(()=>window.dispatchEvent(new Event('blur')));
   if(mode==='right')await page.mouse.click(...await cell(tray,6,1),{button:'right'});
   if(mode==='outside')await move([2,2]);
   await page.mouse.up();assert.deepEqual(await status(),[],mode);await idle();
  }
  // Grab the bottom-right cell and release it over column four, row three.
  await drag(ship(206),await cell(tray,3,2),.8,.8);assert.deepEqual(await status(),[[2,1,2,2]]);
  await idle();assert.equal(await state(),before);
  await begin(ship(211));await move(await cell(tray,10,1));await page.mouse.wheel(0,100);
  await finish(await cell(tray,10,0));assert.deepEqual(await status(),[[2,1,2,2],[9,0,2,4]]);
  await drag(ship(218),await cell(tray,18,1));
  assert.deepEqual(await status(),[[2,1,2,2],[9,0,2,4],[18,1,2,1]]);
  assert.equal(await loc('#trade-grid [data-restore-sale]').count(),3);
  assert.match(await loc('#cart-confirm').innerText(),/收 116/);await idle();
  assert.equal(await state(),before);await shot('waiting');console.log('Anchors, rotation, cancel, three staged goods and exact 116-coin offer passed');
  await drag(sale(2),await cell(tray,14,2));assert.deepEqual((await status())[2],[14,2,2,1]);
  await drag(sale(2),await cell(tray,9,2));assert.deepEqual((await status())[2],[14,2,2,1]);
  await drag(sale(2),await cell(board,18,8));assert.equal((await status()).length,2);
  assert.ok(await loc(ship(218)).isVisible());assert.equal(await state(),before);
  await click('[data-remove="0"]');assert.match(await loc('#cart-confirm').innerText(),/69/);
  await click('#cart-clear');assert.equal(await state(),before);assert.deepEqual(await status(),[]);
  // A dual-role customer can also supply an item. Dropping directly on
  // the ship must never bypass the common table.
  const visit=async(group,buyer)=>click('#stall-line [data-group="'+group+'"]:has(.'+(buyer?'wants':'brings')+')');
  await drag('[data-good=pepper] .offer-shape',await cell(board,4,12));
  assert.deepEqual(await status(),[]);assert.equal(await state(),before);
  await drag('[data-good=pepper] .offer-shape',await cell(tray,4,1));
  assert.deepEqual(await status(),[[4,1,2,2]]);
  await drag('#trade-counter [data-purchase="0"]',await cell(board,4,12));
  const selected=()=>run(()=>[...document.querySelectorAll('#trade-shadows [data-purchase]')].map(e=>Number(e.dataset.previewAt)));
  assert.deepEqual(await selected(),[304]);await idle();
  await loc(board).click({position:{x:t.width*13.5/25,y:t.width*13.5/25}});assert.deepEqual(await selected(),[304]);
  await drag(pending(0),await cell(board,16,12));assert.deepEqual(await selected(),[316]);
  await drag(pending(0),await where('#market-shelf'));assert.deepEqual(await selected(),[]);
  assert.equal(await state(),before);
  assert.deepEqual(await status(),[]);
  // Select by rectangle, lift the group and undo without a single write.
  const marquee=async()=>{
   await move(await cell(board,5,7));await page.mouse.down();
   await move(await cell(board,20,10));await page.mouse.up();
   assert.equal(await loc('#trade-grid .marked').count(),3);
   assert.match(await loc('#trade-guide').innerText(),/已选 3 件.*收 3 件/);
  };
  await marquee();await shot('selected');await page.keyboard.press('Escape');
  assert.equal(await loc('#trade-grid .marked').count(),0);assert.ok(await loc('#port-panel').isVisible());
  await marquee();await begin(ship(206));await move(await cell(tray,3,1));
  assert.equal(await loc('.batch-preview').count(),3);await shot('batch');
  await page.mouse.up();assert.deepEqual(await status(),[[3,1,2,2],[8,1,4,2],[15,1,2,1]]);
  assert.match(await loc('#cart-confirm').innerText(),/116/);
  assert.equal(await state(),before);await click('#cart-clear');await idle();
  await loc(ship(206)).click({modifiers:['Control']});assert.equal((await status()).length,1);
  await loc(sale(0)).click({modifiers:['Control']});assert.deepEqual(await status(),[]);
  assert.equal(await state(),before);
  // Repeated drops at the same location must not overwrite prior goods.
  for(const i of [206,211,218])await drag(ship(i),await cell(tray,6,1));
  assert.equal((await status()).length,3);assert.equal(await state(),before);
  await click('[data-crate=cask]');
  // An unwanted whole piece may sit on the table without entering the invoice.
  await drag('#trade-bin [data-cell="0"]',await where(tray));
  assert.equal((await status()).length,4);assert.match(await loc('#trade-packing').innerText(),/1 件不收/);
  assert.match(await loc('#cart-confirm').innerText(),/收 116/);
  assert.equal(await loc('.cart-line[data-skipped=true] b').innerText(),'');
  await click('#trade-bin [data-restore-sale="3"]');
  await click('#trade-inventory-close');await click('[data-crate=pantry]');
  const extra=await run(()=>DeckDemo.ports.saleItem('pantry:0').cost);
  await drag('#trade-bin [data-cell="0"]',await where(tray));
  assert.equal((await status()).length,4);assert.ok((await loc('#cart-confirm').innerText()).includes(String(116+extra)));
  await click('#trade-bin [data-restore-sale="3"]');await click('#trade-inventory-close');
  assert.equal(await state(),before);assert.deepEqual((await status()).length,3);
  await click('#port-service-back');await click('#port-choice-service');
  assert.equal(await state(),before);assert.deepEqual(await status(),[]);
  console.log('Reposition, overlapping counter drops, crate sales, item return, cancel and exit passed');
  await page.setViewportSize({width:390,height:844});
  await loc('#port-panel').evaluate(e=>e.scrollTop=0);
  const cdp=await page.context().newCDPSession(page);
  const finger=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{id:3,x:p[0],y:p[1]}]:[]});
  async function swipe(i,x,cancel=false){
   const a=await where(ship(i),.25,.25),end=await cell(tray,x,1);
   await finger('touchStart',a);await finger('touchMove',[a[0],a[1]-17]);
   await finger('touchMove',end);await loc('#trade-hover').waitFor({state:'visible'});
   await finger(cancel?'touchCancel':'touchEnd');await loc('#trade-hover').waitFor({state:'hidden'});
  }
  await swipe(206,3,true);assert.equal(await state(),before);assert.deepEqual(await status(),[]);
  await swipe(206,3);await swipe(211,10);await swipe(218,18);
  assert.equal((await status()).length,3);assert.equal(await state(),before);
  for(const [w,h] of [[320,568],[390,844],[530,320],[568,320],[820,1180],[844,390],[1024,768],[1265,720],[1366,768],[1440,900]])await fit(w,h);
  assert.equal(await loc('[data-trade=confirm]').count(),1);assert.match(await loc('#cart-confirm').innerText(),/116/);
  assert.equal(await state(),before);await idle();
  await click('#cart-confirm');
  const [newHold,newStock,newLedger,newGold,newMarkets,nextRevision]=JSON.parse(await state());
  assert.equal(newGold,gold+116);assert.equal(nextRevision,revision+1);assert.deepEqual(await status(),[]);
  assert.equal(newLedger.length,ledger.length+3);assert.deepEqual(newStock,{...stock,food:stock.food-16});
  for(const i of [206,211,218])hold.bins.main[i]=null;
  delete hold.basis.flag;delete hold.basis.pepper;
  assert.deepEqual(newHold,hold);markets.a.food+=16;markets.a.pepper++;markets.a.flag++;assert.deepEqual(newMarkets,markets);
  assert.ok(await run(()=>DeckCargo.valid(DeckDemo.life.hold,DeckDemo.life.stock)));
  await shot('complete');
  // Switching with a staged order always asks before returning its goods.
  await visit('guild',false);
  await click('[data-good=pepper]');await click('#trade-auto');
  const base=await state();
  await visit('guild',true);await click('.stall-question [data-book-close]');
  assert.ok(await loc('#cart-confirm').isEnabled());assert.equal(await state(),base);
  await click('#cart-confirm');assert.equal(await run(()=>DeckDemo.ports.state.gold),newGold-18);
  assert.equal((await status()).length,0);assert.equal(await run(()=>DeckDemo.cargo.count('cargo')),20);
  await visit('wanderer',true);
  await drag(ship(50),await cell(tray,1,1));assert.equal((await status()).length,1);
  await click('#cart-confirm');assert.equal(await run(()=>DeckDemo.cargo.count('cargo')),19);
  await visit('wanderer',false);
  // Re-check each item on the live ship, even without a prior UI refresh.
  await drag(ship(52),await cell(tray,3,1));await drag(ship(54),await cell(tray,8,1));
  await run(()=>DeckDemo.cargo.move('main:54','main:285'));
  const changed=await state();await click('#cart-confirm');assert.equal(await state(),changed);
  assert.ok(await loc('#cart-confirm').isDisabled());await click('#cart-clear');
  assert.equal(await run(()=>localStorage.getItem(DeckCheckpoint.KEY)),null);
  assert.deepEqual(errors,[]);console.log('Touch cancellation, responsive layout, one settlement, distinct customers and stale-sale rollback passed');
 }catch(e){
  console.error(e,errors);await shot('failure').catch(()=>{});
  console.log(await run(()=>['#port-feedback','#trade-guide','#trade-cart'].map(s=>document.querySelector(s)?.innerText)));
  process.exitCode=1;
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
