/* Real UI regressions. Rehearsals pin a draw, never bypass extraction or settlement. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
const out=process.env.HAUL_OUT||'artifacts/trade-haul';
fs.mkdirSync(out,{recursive:true});
async function check(browser,scene,width,height){
 const touch=width<1000,errors=[];
 const p=await browser.newPage({viewport:{width,height},hasTouch:touch,offline:url.protocol==='file:',reducedMotion:'reduce'});
 p.setDefaultTimeout(28000);p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,144));});
 const el=s=>p.locator(s),read=s=>el(s).innerText();
 const tick=n=>p.evaluate(n=>DeckDemo.advance(n),n);
 const press=async s=>{const node=el(s);await node.waitFor({state:'visible'});if(touch)await node.tap();else await node.click();await tick(0);};
 const shot=name=>p.screenshot({path:path.join(out,scene+'-'+width+'-'+name+'.png'),animations:'disabled'});
 const totals=()=>p.evaluate(()=>{
  const d=DeckDemo,c=d.cargo;
  return {gold:d.ports.state.gold,key:c.count('chestKey'),box:c.count('captainChest'),sealed:c.count('pilotChest'),
   sun:c.count('sunMedal'),ruby:c.count('ruby'),coffer:c.count('catch-30'),arm:c.count('krakenArm'),steak:c.count('sharkMeat')};
 });
 const bounds=async selectors=>{
  const problems=await p.evaluate(sel=>[...document.querySelectorAll(sel)].flatMap(b=>{
   const r=b.getBoundingClientRect();
   return r.width&&(r.left< -2||r.right>innerWidth+2||b.scrollWidth>b.clientWidth+2)?
    [[b.id||b.className,r.x,r.right,b.scrollWidth,b.clientWidth]]:[];
  }),selectors);
  assert.deepEqual(problems,[]);
 };
 const routes={shop:'scene=trade&place=haul',fish:'scene=fish&drill=coffer',treasure:'scene=salvage&drill=treasure',kraken:'scene=salvage&drill=kraken',giant:'scene=salvage&drill=giant'};
 const target=new URL(url);target.search='sandbox=1&seed=171&'+routes[scene];
 await p.addInitScript(()=>{
  const raf=requestAnimationFrame.bind(window);
  window.requestAnimationFrame=f=>f.name==='loop'?(window.haulFrame=f,0):raf(f);
 });
 try{
  console.log('BEGIN',scene,width);
  await p.goto(target.href,{waitUntil:'domcontentloaded',timeout:180000});
  await p.waitForFunction(()=>window.DeckDemo&&window.haulFrame&&!DeckLoading.opening,undefined,{timeout:120000});
  await tick(.06);
  if(scene==='shop'){
   const key='#market-shelf [data-good=chestKey]';
   const start=await totals();assert.equal(start.box,1);assert.equal(start.key,0);assert.equal(start.steak,1);
   assert.ok(await el(key).isVisible());
   assert.match(await read('#stall-line'),/售钥匙/);
   await shot('seller');
   await press('#store-quotes');
   const keyQuote=el('#quote-scroll tr[data-item=chestKey] td');
   assert.equal(await keyQuote.nth(1).innerText(),'1');assert.equal(await keyQuote.nth(2).innerText(),'18');
   await press('#cargo-prices .hold-x');
   if(touch){await press(key);await press('#trade-auto');}
   else{await el(key).dragTo(el('#trade-counter'));await tick(.04);}
   assert.match(await read('#cart-confirm'),/付 18 金/);
   assert.deepEqual(await totals(),start);await press('#cart-confirm');
   const bought=await totals();assert.equal(bought.gold,start.gold-18);assert.equal(bought.key,1);
   await press('#store-quotes');await el('#quote-item').selectOption('chestKey');
   assert.equal(await keyQuote.nth(2).innerText(),'—');await press('#cargo-prices .hold-x');
   await press('[data-crate=galley]');await press('#trade-galley');
   await bounds('#life-panel,#galley-note,#galley-pick,#bin-grid,#cargo-selected');
   assert.match(await read('#galley-note'),/10 份熟食/);
   assert.match(await read('#galley-note'),/黄心薯 .*2 份熟食/);
   assert.deepEqual(await el('#bin-grid [data-item]:not([data-item=""]) b').allInnerTexts(),['2份','3份','5份']);
   await shot('galley');
   await press('#bin-grid [data-item=saltfish]');
   assert.match(await read('#cargo-selected'),/食物值 5.*5 份熟食/);
   await press('#hold-grid [data-item=captainChest]');
   const open='#cargo-selected [data-do=unlock]';
   assert.match(await read(open),/消耗 1 把钥匙/);
   assert.ok(await el(open).evaluate(b=>{
    const r=b.getBoundingClientRect(),x=r.left+r.width/2;
    return r.top>=0&&r.bottom<=innerHeight&&b.contains(document.elementFromPoint(x,r.bottom-3));
   }),'open action covered');
   await bounds('#life-panel,#cargo-selected,.hold-stack-actions');
   await shot('locked');await press(open);
   const after=await totals();
   assert.deepEqual(after,{...bought,box:0,key:0,sun:1,ruby:bought.ruby+1});
   assert.match(await read('#hold-status'),/日轮金章.*红榴石/);await shot('rewards');
   await press('#hold-grid [data-item=pilotChest]');await press(open);
   assert.match(await read('#hold-status'),/缺少宝箱钥匙/);assert.deepEqual(await totals(),after);
   await press('#hold-grid [data-item=catch-30]');assert.match(await read(open),/使用.*100/);
   await press(open);assert.deepEqual(await totals(),{...after,coffer:0,gold:after.gold+100});
   await press('#hold-grid [data-item=krakenArm]');
   assert.match(await read('#cargo-selected'),/食物值 64.*64 份熟食.*基价 260 金/);await press('[data-do=reserve]');
   assert.match(await read('#galley-note'),/74 份熟食[\s\S]*64 份熟食/);
   await bounds('#life-panel,#galley-note,#cargo-selected');await shot('rare');
   await press('#hold-market');
   // The next visitor buys food. No change of ownership until the order is paid.
   if(await el('#trade-inventory-close').isVisible())await press('#trade-inventory-close');
   const steak=el('[data-stack="main:355"]').first(),prev=await totals();
   assert.ok(await p.evaluate(()=>DeckDemo.ports.stall.status().active.needs.includes('food')));
   if(touch){await steak.tap();await press('#trade-auto');}
   else{await steak.dragTo(el('#trade-counter'));await tick(0);}
   const payout=Number((await read('#cart-confirm')).match(/收 (\d+) 金/)?.[1]);assert.ok(payout>=144);
   assert.deepEqual(await totals(),prev);await shot('steak');await press('#cart-confirm');
   assert.deepEqual(await totals(),{...prev,steak:0,gold:prev.gold+payout});console.log('STEAK',payout);
   if(await el('#stall-guests').isVisible())await press('#stall-guests');
   const visitor=await p.evaluate(()=>DeckDemo.ports.stall.status().list.find(v=>v.needs.includes('lux')&&v.group==='noble').name);
   const line=el((await el('#stall-book[open]').count()?'#stall-book':'#stall-line')+' [data-group=noble]').filter({hasText:visitor});
   await line.click();await tick(.05);
   const offer=el('[data-stack="main:208"]').first();
   if(touch){await offer.tap();await press('#trade-auto');}
   else{await offer.dragTo(el('#trade-counter'));await tick(0);}
   assert.match(await read('#cart-confirm'),/收 \d+ 金/);
   const sealed=await totals();assert.equal(sealed.sealed,1);await shot('sale');
   await press('#cart-confirm');
   const end=await totals();assert.equal(end.sealed,0);assert.ok(end.gold>sealed.gold);assert.equal(end.key,0);
   console.log('SALE',end.gold-sealed.gold,'GOLD',end.gold);
  }else if(scene==='fish'){
   const start=await totals();await press('#captain-fish');
   for(let i=0;i<90&&!await p.evaluate(()=>DeckDemo.life.fish?.phase==='bite');i++)await tick(.25);
   assert.equal(await p.evaluate(()=>DeckDemo.life.fish?.phase),'bite');
   await press('#reel-fish');await tick(.05);
   const r=await el('#reel-fish').boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2);
   let down=false;
   for(let i=0;i<100;i++){
    const f=await p.evaluate(()=>DeckDemo.life.fish);if(!f||f.done)break;
    const next=f.tension<.36?true:f.tension>.62?false:down;
    if(next!==down){if(next)await p.mouse.down();else await p.mouse.up();down=next;}
    await tick(.2);
   }
   await p.mouse.up();await tick(2.2);
   assert.equal((await totals()).coffer,start.coffer+1);
   assert.match(await read('#fishing-caption'),/沉银宝匣.*主仓/);
   await shot('landed');await press('#quit-fish');await press('#warehouse-open');
   assert.equal(await read('#cargo-selected h3'),'沉银宝匣');
   const button=await el('[data-do=unlock]').boundingBox();
   assert.ok(button.y>=0&&button.y+button.height<=height,'claim is visible on first opening');
   await shot('receipt');
   await press('[data-do=unlock]');const used=await totals();
   assert.equal(used.gold,start.gold+100);assert.equal(used.coffer,start.coffer);assert.equal(used.key,start.key);
   assert.match(await read('#hold-status'),/100 金币/);await shot('coins');
  }else{
   const monster=scene==='kraken'||scene==='giant';
   const [code,id,name,value,price]=scene==='giant'?['steak','sharkMeat','巨鲨肉',40,180]:['arm','krakenArm','克拉肯腕足',64,260];
   await tick(monster?1.5:6);
   const start=await totals();await press('#salvage-open');
   const report=await read('#salvage-panel');
   if(monster){
    assert.ok(report.includes(name));assert.ok(report.includes('可做 '+value+' 份熟食 · 基价 '+price+' 金'));
   }else assert.match(report,/船长宝箱[\s\S]*钥匙/);
   await shot('manifest');
   const steer=await el('#salvage-panel [data-act=steer]').count();
   await press('#salvage-panel [data-act='+(steer?'steer':'hoist')+']');
   if(steer)await p.evaluate(()=>{
    for(let i=0;i<480&&DeckDemo.salvage.arrival;i++)DeckDemo.advance(.2);
   });
   assert.ok(await p.evaluate(()=>!!DeckDemo.salvage.ticket));
   await tick(5);
   const end=await totals();assert.equal(end.gold,start.gold);
   assert.ok(monster?end[code]===start[code]+1:end.box===start.box+1);
   await shot('stowed');await press('#salvage-close');await press('#warehouse-open');
   if(monster)await press('#hold-grid [data-item=pantry]');
   await press(monster?'#bin-grid [data-item='+id+']':'#hold-grid [data-item=captainChest]');
   assert.match(await read('#cargo-selected'),monster?new RegExp('食物值 '+value+'.*'+value+' 份熟食.*基价 '+price+' 金'):/缺少钥匙/);
   await shot('hold');
  }
  assert.deepEqual(errors,[]);console.log('PASS',scene,width);
 }catch(e){
  console.error(scene,width,errors,await totals().catch(()=>null));
  await shot('error').catch(()=>{});throw e;
 }finally{await p.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const args=process.argv.slice(2);
 try{
  for(const name of args.length?args:['shop','shop:390','fish','treasure','kraken','giant']){
   const [scene,w]=name.split(':'),width=Number(w)||1440;
   await check(browser,scene,width,({320:568,390:844,844:390})[width]||900);
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
