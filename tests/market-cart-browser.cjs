/* Use native pointer events against the built game and compare the exact
   ship layout with the order shown at the merchant before payment. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
url.searchParams.set('sandbox','1');url.searchParams.set('seed','327');
const dir='artifacts/market-stall';
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce',hasTouch:true}),errors=[];
 const loc=s=>page.locator(s),click=s=>loc(s).click(),tap=s=>loc(s).tap(),run=fn=>page.evaluate(fn);
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'}),grid=loc('#trade-grid');
 const state=()=>run(()=>JSON.stringify([DeckDemo.ports.state.gold,DeckDemo.ports.state.markets.a,DeckDemo.life.hold,DeckDemo.life.ledger]));
 const snapshot=()=>run(()=>[...document.querySelectorAll('#trade-shadows .trade-shadow.in')].map(e=>[Number(e.dataset.previewAt),...['--w','--h'].map(k=>Number(e.style.getPropertyValue(k))),e.querySelector('b')?.textContent||null]));
 const point=async(x,y)=>{
  const {width,height}=await grid.boundingBox();
  return {x:width*(x+.5)/25,y:height*(y+.5)/16};
 };
 const idle=async()=>{
  const r=await grid.boundingBox(),prev=await snapshot();
  await page.mouse.move(r.x+r.width*.35,r.y+r.height*.58,{steps:4});
  await page.mouse.move(r.x+r.width*.72,r.y+r.height*.81,{steps:4});
  assert.equal(await loc('#trade-hover').isVisible(),false);
  assert.equal(await loc('#trade-desk').getAttribute('data-drag'),null);
  assert.deepEqual(await snapshot(),prev);
 };
 const checkCrate=async(sel,child,cols,rows,w,h)=>{
  const r=await loc(sel).boundingBox(),a=await loc(sel+' '+child).boundingBox();
  assert.ok(r.width>0&&Math.abs(r.width/cols-r.height/rows)<1,JSON.stringify(r));
  assert.ok(Math.abs(a.width-r.width*w/cols)<4&&Math.abs(a.height-r.height*h/rows)<4,JSON.stringify({r,a,w,h}));
 };
 const fit=async(width,height,sel,name)=>{
  await page.setViewportSize({width,height});await page.waitForTimeout(100);
  const bad=await page.evaluate(q=>[...document.querySelectorAll(q)].filter(e=>{
   const r=e.getBoundingClientRect();
   return r.width&&(r.left<-1||r.right>innerWidth+1||e.scrollWidth>e.clientWidth+2);
  }).map(e=>e.id||e.className),sel);
  await shot(name+'-'+width);assert.deepEqual(bad,[],name+' '+width+' '+JSON.stringify(bad));
 };
 page.on('pageerror',e=>errors.push(e.stack));page.setDefaultTimeout(22000);
 try{
  await page.goto(url.href,{timeout:120000,waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.DeckDemo,null,{timeout:60000});await loc('#game-loading').waitFor({state:'hidden',timeout:60000});
  await run(()=>{const d=DeckDemo;d.life.scale=0;d.routine.meeting.phase='done';d.social.state.enabled=false;d.routine.illnessChance=d.routine.fallChance=0;d.advance(22);d.ports.state.gold=3000;});
  await click('#shore-go-market');await run(()=>DeckDemo.advance(38));await click('#port-choice-service');
  const visit=async(group,buyer)=>click('#stall-line [data-group="'+group+'"]:has(.'+(buyer?'wants':'brings')+')');
  await visit('underworld',false);
  const initial=await state();
  await idle();await click('[data-good=pepper]');await idle();
  assert.equal(await loc('#trade-qty,#stack-qty,[data-max],[data-amount],#market-item input').count(),0);
  assert.equal(await loc('#cart-confirm').isDisabled(),true);
  assert.equal(await loc('[data-good=food] .price-tag').innerText(),'256 金');
  const tray=loc('#trade-counter'),piece=i=>loc('#trade-counter [data-purchase="'+i+'"]');
  const stage=async sel=>{
   const slot=await tray.boundingBox();
   await loc(sel).dragTo(tray,{sourcePosition:{x:4,y:4},targetPosition:{x:slot.width*.25,y:slot.height*.2}});
  };
  await stage('[data-good=pepper]');
  assert.deepEqual(await snapshot(),[]);assert.equal(await piece(0).count(),1);
  await piece(0).dragTo(grid,{sourcePosition:{x:4,y:4},targetPosition:await point(8,9)});
  assert.deepEqual(await snapshot(),[[233,2,2,null]]);await idle();
  await stage('[data-good=flag]');
  await piece(1).dragTo(grid,{sourcePosition:{x:4,y:4},targetPosition:await point(16,9)});
  assert.deepEqual(await snapshot(),[[233,2,2,null],[241,4,2,null]]);await click('#trade-turn');
  assert.deepEqual(await snapshot(),[[233,2,2,null],[241,2,4,null]]);await idle();
  await grid.click({position:await point(10,13)});assert.equal(await loc('.cart-line').count(),2);
  assert.equal(await state(),initial);
  await click('[data-good=food]');await click('#trade-auto');assert.equal(await loc('.cart-line').count(),3);
  await click('[data-remove="2"]');assert.equal(await loc('.cart-line').count(),2);
  await loc('[data-good=water]').first().click();await click('#trade-auto');await click('[data-crate=cask]');
  await piece(2).click();await click('#trade-bin [data-cell="13"]');await click('#trade-turn');
  await checkCrate('#trade-bin','[data-cell="13"]',5,6,2,1);
  assert.equal(await loc('.cart-line').count(),3);assert.equal(await state(),initial);
  await shot('cart-open-crate');
  const fitSel='#port-panel,#trade-desk,#market-browse,#trade-grid,#trade-guide,#market-item,#trade-cart,.cart-line,#cart-confirm,#trade-bin,#trade-inventory';
  for(const [w,h] of [[320,568],[390,844],[568,320],[844,390],[1366,768],[1440,900]]){
   await fit(w,h,fitSel,'cart');await checkCrate('#trade-bin','[data-cell="13"]',5,6,2,1);
  }
  await click('#trade-inventory-close');await shot('cart-main');await idle();
  const lines=await run(()=>{const e=document.querySelector('#cart-lines');return [e.scrollHeight,e.clientHeight];});
  assert.ok(lines[1]>0&&await loc('#cart-lines .cart-line').count()===3,JSON.stringify(lines));
  await loc('#cart-lines .cart-line').first().scrollIntoViewIfNeeded();
  await loc('#cart-lines .cart-line').last().scrollIntoViewIfNeeded();
  const bill=await run(()=>{const p=DeckDemo.ports;return p.price('pepper')+p.price('flag')+64*p.price('water');});
  assert.ok((await loc('#cart-confirm').innerText()).includes(String(bill)));
  await click('#cart-confirm');assert.equal(await loc('.cart-line').count(),0);
  const [gold,stock]=JSON.parse(initial);
  const placed=await run(()=>{const d=DeckDemo;return {money:d.ports.state.gold,stock:d.ports.state.markets.a,items:['main:233','main:241','cask:13'].map(d.cargo.location),valid:DeckCargo.valid(d.life.hold,d.life.stock)};});
  assert.equal(placed.money,gold-bill);
  assert.deepEqual(placed.items,[{id:'pepper'},{id:'flag',rot:true},{id:'water',value:64,rot:true}]);
  assert.ok(placed.valid);assert.deepEqual(placed.stock,{...stock,pepper:stock.pepper-1,flag:stock.flag-1,water:stock.water-64});
  await visit('sailor',false);
  assert.equal(await loc('[data-trade=confirm]').isDisabled(),true);
  console.log('Desktop native drag, idle cursor, collision, multiple goods, rotation and atomic purchase passed');
  await loc('[data-good=food]').first().click();await click('#trade-auto');
  const rest=loc('[data-good=food][data-staged=false]');
  assert.equal(await rest.locator('.price-tag').innerText(),'64 金');
  assert.match(await rest.innerText(),/16/);
  assert.match(await loc('#cart-confirm').innerText(),/256/);await rest.click();await click('#trade-auto');
  assert.equal(await loc('.cart-line').count(),2);assert.match(await loc('#cart-confirm').innerText(),/320/);
  await shot('full-and-tail');await click('[data-remove="0"]');
  assert.equal(await loc('.cart-line').count(),1);assert.match(await loc('#cart-confirm').innerText(),/64/);
  assert.match(await loc('#cart-lines').innerText(),/16份/);await click('#cart-clear');
  await run(()=>{if(!DeckDemo.cargo.receive([{id:'water',n:32,placement:{to:'main:310',rot:true}}],'打捞'))throw Error(DeckDemo.cargo.reason);});
  await click('[data-crate=cask]');await click('#trade-organize');
  await checkCrate('#bin-grid','[data-slot="cask:13"]',5,6,2,1);
  await click('[data-slot="cask:13"]');await page.keyboard.press('r');
  assert.deepEqual(await run(()=>DeckDemo.cargo.location('cask:18')),{id:'water',value:64});
  await checkCrate('#bin-grid','[data-slot="cask:13"]',5,6,1,2);
  await shot('warehouse-open-crate');
  await loc('[data-slot="cask:13"]').dragTo(loc('[data-slot="cask:22"]'),{sourcePosition:{x:5,y:5}});
  assert.deepEqual(await run(()=>DeckDemo.cargo.location('cask:27')),{id:'water',value:64});
  assert.equal(await run(()=>DeckDemo.cargo.location('cask:13')),null);
  assert.equal(await loc('#stack-qty,[data-do=less],[data-do=half],[data-do=all],[data-do=more]').count(),0);
  await loc('[data-slot="main:310"]').dragTo(loc('[data-slot="cask:0"]'),{sourcePosition:{x:5,y:5}});
  assert.deepEqual(await run(()=>['cask:0','main:310'].map(DeckDemo.cargo.location)),[{id:'water',value:64},{id:'water',value:8,rot:true}]);
  assert.match(await loc('#hold-status').innerText(),/原位剩 8/);await shot('overflow-merge');
  await click('#hold-market');
  if(await loc('#trade-inventory-close').isVisible())await click('#trade-inventory-close');
  await visit('noble',true);
  const sale=await run(()=>[DeckDemo.ports.state.gold,DeckDemo.life.stock.water]);
  await click('[data-stack="main:310"]');await click('#trade-auto');assert.match(await loc('#cart-confirm').innerText(),/收 8 金/);
  await click('#cart-confirm');assert.deepEqual(await run(()=>[DeckDemo.ports.state.gold,DeckDemo.life.stock.water,DeckDemo.cargo.location('main:310')]),[sale[0]+8,sale[1]-8,null]);
  await visit('wanderer',false);
  await page.setViewportSize({width:390,height:844});
  if(await loc('#trade-inventory-close').isVisible())await tap('#trade-inventory-close');
  const touched=await state();
  const cdp=await page.context().newCDPSession(page);
  const finger=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:['touchEnd','touchCancel'].includes(type)?[]:[{id:2,x,y}]});
  async function dragOffer(cancel){
   await loc('#port-panel').evaluate(panel=>panel.scrollTop=0);
   const a=await loc('[data-good=pepper] .offer-well').boundingBox();
   const g=await tray.boundingBox(),to={x:g.width*9.5/25,y:g.height*1.5/4};
   const x=a.x+a.width/2,y=a.y+a.height/2;
   await finger('touchStart',x,y);await finger('touchMove',x,y+15);
   await finger('touchMove',g.x+to.x,g.y+to.y);
   await loc('#trade-hover').waitFor({state:'visible'});
   await finger(cancel?'touchCancel':'touchEnd');
   await loc('#trade-hover').waitFor({state:'hidden'});
  }
  await dragOffer(true);assert.deepEqual(await snapshot(),[]);assert.equal(await piece(0).count(),0);
  await dragOffer(false);assert.deepEqual(await snapshot(),[]);assert.equal(await piece(0).count(),1);await idle();
  await piece(0).tap();await grid.tap({position:await point(9,11)});
  assert.deepEqual(await snapshot(),[[284,2,2,null]]);
  await tap('#cart-clear');assert.equal(await state(),touched);
  await loc('#port-panel').evaluate(panel=>panel.scrollTop=0);
  await tap('[data-good=pepper]');await tray.tap({position:{x:30,y:16}});
  await piece(0).tap();await grid.tap({position:await point(9,11)});
  assert.deepEqual(await snapshot(),[[284,2,2,null]]);await tap('#trade-shadows [data-purchase="0"]');
  assert.deepEqual(await snapshot(),[[284,2,2,null]]);await loc('[data-good=barley]').first().tap();await tap('#trade-auto');
  await piece(1).tap();await grid.tap({position:await point(12,11)});
  assert.deepEqual(await snapshot(),[[284,2,2,null],[287,2,1,null]]);
  await tap('[data-good=water]');await tap('#trade-auto');assert.equal(await loc('.cart-line').count(),3);
  await loc('#cart-confirm').scrollIntoViewIfNeeded();await shot('cart-touch');
  await tap('#cart-clear');assert.equal(await state(),touched);await idle();
  await tap('[data-good=pepper]');await tap('#trade-auto');await tap('#port-service-back');
  await tap('#port-choice-service');assert.equal(await loc('.cart-line').count(),0);assert.equal(await state(),touched);
  const funds=await run(()=>{
   const d=DeckDemo;d.life.stock.food=30;d.life.stock.water=40;d.portView.render(true);return d.ports.state.gold;
  });
  await tap('#port-refill');assert.match(await loc('[data-supply=all]').innerText(),/确认补给.*8 金/);
  await run(()=>{DeckDemo.life.stock.food=31;DeckDemo.life.stock.water=38;});
  const changed=await state();await tap('[data-supply=all]');assert.equal(await state(),changed);
  assert.match(await loc('#provision-bill [role=alert]').innerText(),/清单有变/);
  await tap('[data-supply=all]');assert.equal(await run(()=>DeckDemo.ports.state.gold),funds-8);
  assert.equal(await run(()=>DeckDemo.ports.refillQuote().cost),0);
  await run(()=>{
   const d=DeckDemo,c=d.cargo;d.life.stock.water=0;
   if(!c.receive(Array.from({length:15},(_,i)=>({id:'water',n:i<2?32:64})),'试装'))throw Error(c.reason);
   if(!c.exchange({ring:c.room('ring')},'填满主仓'))throw Error(c.reason);
   d.ports.state.markets.a.water=64;d.portView.render(true);
  });
  const water=loc('[data-good=water]');
  assert.equal(await water.getAttribute('data-fit'),'false');assert.match(await water.getAttribute('title'),/放不下/);
  await water.tap();await tap('#trade-auto');assert.ok(await loc('#cart-confirm').isDisabled());
  assert.match(await loc('#trade-packing').innerText(),/连续仓格/);
  await run(()=>{const d=DeckDemo;if(!d.cargo.move('cask:1','cask:0'))throw Error(d.cargo.reason);d.portView.render(true);});
  assert.equal(await water.getAttribute('data-fit'),'true');assert.ok(await loc('#cart-confirm').isEnabled());
  console.log('Six sizes, crate geometry, separate goods, full/tail pricing, overflow, whole sale, touch drag/cancel and exit passed');
  assert.deepEqual(errors,[]);
 }catch(e){
  await shot('cart-failure');
  console.log(await run(()=>[document.querySelector('#port-feedback')?.innerText,document.querySelector('#hold-status')?.innerText,document.querySelector('#trade-guide')?.innerText,document.querySelector('#trade-cart')?.innerText]),errors);
  throw e;
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
