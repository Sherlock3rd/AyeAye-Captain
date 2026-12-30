/* This browser suite uses the real dock, grid, market, checkpoint, chart and
   helm. For the one trade circuit, disable encounters and fix the market day
   to compare the displayed quote with the actual amount settled. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
url.searchParams.set('sandbox','1');url.searchParams.set('seed','171');
fs.mkdirSync('artifacts',{recursive:true});
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const report={checks:[],errors:[]};
const prefix='artifacts/cargo-'+(process.env.GAME_URL?'web-':'');
async function ready(p){
 await p.waitForFunction(()=>window.DeckDemo);
 await p.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
 await p.evaluate(()=>{if(!DeckDemo.paused)document.querySelector('#pause').click();});
}
async function play(browser,touch=false){
 const p=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1440,height:900},hasTouch:touch});
 const tick=n=>p.evaluate(n=>DeckDemo.advance(n),n),click=sel=>touch?p.locator(sel).tap():p.locator(sel).click();
 const shot=name=>p.screenshot({path:prefix+(touch?'touch-':'')+name+'.png'});
 const value=fn=>p.evaluate(fn),view=async(width,height)=>{
  await p.setViewportSize({width,height});await tick(0);await p.waitForTimeout(90);
 };
 const check=(ok,label)=>{assert.ok(ok,label);report.checks.push((touch?'touch ':'desktop ')+label);};
 const fits=async(...selectors)=>{
  const overflow=await p.evaluate(sels=>sels.flatMap(sel=>{
   const e=document.querySelector(sel);if(!e||e.offsetWidth===0)return [sel+' missing'];
   const r=e.getBoundingClientRect();
   return e.clientWidth+1<e.scrollWidth||r.x<0||r.right>innerWidth+1?[sel+' '+[r.x,r.width,e.scrollWidth,e.clientWidth]]:[];
  }),selectors);
  assert.deepEqual(overflow,[]);
 };
 p.on('pageerror',e=>report.errors.push(String(e.stack)));
 p.setDefaultTimeout(18000);
 try{
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});await ready(p);
  await tick(33);
  check(await value(()=>DeckDemo.life.stock.bait===10&&DeckDemo.life.hold.bins.main.length===400),'new ship cargo and 10 captain bait');
  await click('#shore-warehouse');await fits('#life-panel','#hold-grid','#hold-open','#cargo-detail','#cargo-endurance');
  assert.equal(await p.locator('#cargo-endurance').innerText(),'普通 3 趟 · 长途 2 趟');
  assert.equal(await p.locator('#hold-range').count(),1,'the existing gunnery range keeps its own control');
  await click('#cargo-endurance');await fits('#hold-routes','.hold-route-list');await shot('routes');
  const lines=await p.locator('.hold-route-list div').allInnerTexts();
  assert.ok(lines.some(t=>/绿脊岛\s*普通\s*熟食 10\s*淡水 12/.test(t)));
  assert.ok(lines.some(t=>/铁湾港\s*长途\s*熟食 12\s*淡水 14/.test(t)));
  await click('#cargo-endurance');assert.ok(await p.locator('#hold-routes').isHidden());
  const grid=await value(()=>{
   const box=document.querySelector('#hold-grid'),q=box.getBoundingClientRect();
   return {n:box.querySelectorAll('[data-slot]').length,aspect:q.width/q.height,
    crates:[...box.querySelectorAll('[data-kind=box]')].map(e=>{
     const r=e.getBoundingClientRect();return [e.dataset.item,Math.round(r.width*25/q.width),Math.round(r.height*16/q.height)];
    }),occupied:DeckCargo.used(DeckDemo.cargo.bin('main'))};
  });
  assert.equal(grid.n,400);assert.ok(Math.abs(grid.aspect-25/16)<.01);
  assert.deepEqual(grid.crates,['pantry','cask','lumber','powder','secret','galley'].map(k=>[k,4,2]));
  check(await value(()=>new Set(DeckGoods.list.map(g=>DeckCargoArt.src(g.id))).size===107),'all 107 catalogue icons distinct');
  await shot('warehouse');
  const original=await value(()=>DeckDemo.life.hold);
  await click('#hold-find');await p.locator('#hold-query').fill('熟食');
  assert.equal(await p.locator('#hold-found').innerText(),'1 / 1');
  await p.locator('#hold-query').fill('食物');
  assert.match(await p.locator('#hold-found').innerText(),/^1 \/ 1[56]$/);
  assert.ok(await p.locator('#hold-grid [data-item=pantry].hold-match').isVisible());
  assert.equal(await p.locator('#bin-grid .hold-match').count(),15);
  await click('#hold-next');assert.match(await p.locator('#hold-found').innerText(),/^2 \/ 1[56]$/);
  await p.locator('#hold-query').fill('不存在');assert.equal(await p.locator('#hold-found').innerText(),'无匹配');
  await p.locator('#hold-query').fill('酒水');assert.ok(await p.locator('#hold-grid [data-item=rum].hold-match').isVisible());
  await p.locator('#hold-query').fill('船长鱼饵');assert.equal(await p.locator('#cargo-selected h3').innerText(),'船长鱼饵');
  if(touch)await click('#hold-end-find');else await p.keyboard.press('Escape');
  assert.ok(await p.locator('#hold-find').isVisible());assert.deepEqual(await value(()=>DeckDemo.life.hold),original);
  check(await p.locator('#hold-grid .hold-match').count()===0,'locate items in crates and on deck without moving them');
  assert.equal(await p.locator('#stack-qty,[data-do=half],[data-do=less]').count(),0);
  const cancelAt=async slot=>{
   const before=await value(()=>DeckDemo.life.hold);
   assert.ok(await p.locator('#cargo-selected .hold-stack-actions').isVisible());
   await click('[data-slot="'+slot+'"][data-kind=empty]');
   assert.equal(await p.locator('#cargo-layout [data-slot][aria-pressed=true],#cargo-selected .hold-stack-actions').count(),0);
   assert.deepEqual(await value(()=>DeckDemo.life.hold),before);
  };
  await cancelAt('main:233');
  await click('[data-slot="pantry:0"]');await click('[data-do=move]');
  await click('[data-slot="main:233"]');
  assert.deepEqual(await value(()=>[DeckDemo.cargo.location('main:233').value,DeckDemo.life.stock.bait,DeckDemo.cargo.location('pantry:0')]),[10,10,null]);
  await cancelAt('main:255');
  await click('[data-slot="main:233"]');await cancelAt('pantry:0');
  check(true,'empty main and crate slots clear selection without moving items, explicit move still places them');
  await click('[data-slot="main:233"]');
  await click('[data-do=transfer]');assert.equal(await value(()=>DeckDemo.cargo.location('pantry:0').value),10);
  if(!touch){
   await p.locator('[data-slot="pantry:0"]').dragTo(p.locator('[data-slot="main:255"]'));
   assert.equal(await value(()=>DeckDemo.cargo.location('main:255')?.value),10);
   await p.locator('[data-slot="main:255"]').dragTo(p.locator('#hold-grid [data-item=pantry]'));
   assert.equal(await value(()=>DeckDemo.cargo.location('pantry:0')?.value),10);
   await click('[data-item=lumber]');await click('[data-do=module]');await click('[data-slot="main:215"]');
   await p.keyboard.press('r');assert.equal(await value(()=>DeckDemo.cargo.location('main:215')?.rot),true);
   await click('[data-do=module]');await p.locator('[data-slot="main:399"]').hover();
   assert.ok(await p.locator('#hold-preview.blocked').isVisible());await click('[data-slot="main:399"]');
   assert.equal(await value(()=>DeckDemo.cargo.location('main:215')?.box),'lumber');
   await click('[data-do=compact]');await click('[data-stock=timber]');assert.match(await p.locator('#cargo-selected').innerText(),/修复材料/);
   await click('[data-do=arm]');await click('[data-do=cancel]');assert.equal(await value(()=>DeckDemo.life.stock.timber),80);
   await click('[data-do=log]');await click('[data-do=close-log]');
  }else{
   await click('#hold-zoom');assert.equal(await value(()=>document.querySelector('#grid-scroll').scrollWidth>800),true);
   await click('#hold-zoom');
  }
  check(await value(()=>DeckCargo.valid(DeckDemo.life.hold,DeckDemo.life.stock)),touch?'whole transfer and zoom':'whole transfer, rotate and drag');
  await click('#hold-grid [data-item=galley]');
  await fits('#bin-grid','#galley-note','#galley-pick');
  assert.equal(await p.locator('#galley-pick [data-ingredient]').count(),10);
  assert.doesNotMatch(await p.locator('#galley-pick').innerText(),/鱼饵|熟食|菜种/);
  await click('[data-ingredient="pantry:1"]');await cancelAt('galley:0');
  await click('[data-ingredient="pantry:1"]');
  await click('[data-do=reserve]');
  assert.ok(await p.locator('#bin-grid[data-bin=galley] [data-item=raw]').isVisible());
  assert.match(await p.locator('#galley-note').innerText(),/厨师长.*米娅/);
  assert.deepEqual(await value(()=>[DeckDemo.cargo.reserved('raw'),DeckDemo.life.stock.raw,DeckDemo.life.stock.water,DeckDemo.life.stock.food]),[12,12,40,32]);
  await shot('galley');await click('[data-do=reclaim]');
  assert.equal(await value(()=>DeckDemo.cargo.reserved('raw')),0);
  if(!touch){
   await p.locator('#bin-grid [data-item=raw]').dragTo(p.locator('#hold-grid [data-item=galley]'));
   assert.equal(await value(()=>DeckDemo.cargo.reserved('raw')),12);
   await click('[data-do=reclaim]');
  }
  await value(()=>{DeckDemo.life.stock.raw=2;});await tick(0);
  await click('[data-stock=raw]');await click('[data-do=reserve]');
  await value(()=>{if(!DeckDemo.cargo.exchange({raw:10},'船员钓鱼'))throw Error(DeckDemo.cargo.reason);});await tick(0);
  await click('#hold-grid [data-item=galley]');await click('#bin-grid [data-item=raw]');
  assert.equal(await value(()=>DeckDemo.cargo.reserved('raw')),2);
  check(await value(()=>!DeckDemo.cargo.cook&&DeckDemo.cargo.available('raw')===10),'set aside food for the chef without cooking or spending water');
  await click('#hold-craft');
  assert.ok(await p.locator('#craft-view').isVisible());await shot('craft');
  await click('[data-list=all]');assert.equal(await p.locator('#craft-list [data-product]').count(),10);
  assert.equal(await p.locator('#cook-food,[data-start=food],[data-product=food]').count(),0);
  assert.ok(await p.locator('[data-start=scroll]').isDisabled());await click('[data-list=ready]');
  await click('#make-bait');assert.equal(await value(()=>DeckDemo.life.stock.bait),14);
  assert.deepEqual(await value(()=>[DeckDemo.life.stock.raw,DeckDemo.cargo.reserved('raw')]),[11,2]);
  for(const key of ['cabbage','ale','flag'])await click('[data-start='+key+']');
  assert.equal(await value(()=>Object.keys(DeckDemo.life.hold.jobs).length),3);
  const remaining=await value(()=>DeckDemo.life.hold.jobs.garden.left);await p.waitForTimeout(180);
  assert.equal(await value(()=>DeckDemo.life.hold.jobs.garden.left),remaining);
  await tick(21);await shot('work');await tick(25);
  assert.equal(await p.locator('[data-collect]').count(),3);
  await click('#hold-craft');assert.ok(await p.locator('#craft-view').isHidden());
  await click('#hold-risk');assert.ok(await p.locator('[data-collect=workshop]').isVisible());
  if(!touch){
   await click('#warehouse-close');await tick(0);
   assert.equal(await p.locator('#hold-hud b').innerText(),'!');
   await click('#hold-hud');
   assert.ok(await p.locator('[data-collect=workshop]').isVisible());
  }
  for(const key of ['garden','brewer','workshop'])await click('[data-collect='+key+']');
  check(await value(()=>DeckDemo.cargo.count('flag')===2&&DeckDemo.cargo.count('ale')===4&&DeckDemo.cargo.count('cabbage')===6),'simultaneous crafting and single harvest');
  assert.equal(await p.locator('[data-do=transfer]').innerText(),'藏入暗格');
  await click('[data-item=pantry]');await click('#hold-grid [data-item=cabbage] >> nth=0');
  assert.equal(await p.locator('#cargo-selected [data-do=use]').count(),0);
  assert.ok(await p.locator('#cargo-selected [data-do=reserve]').isVisible());
  await click('[data-item=pantry]');await click('#hold-risk');
  assert.equal(await p.locator('#cargo-selected h3').innerText(),'禁色船旗');
  await click('[data-do=transfer]');assert.deepEqual(await value(()=>DeckDemo.cargo.risk()),{exposed:1,hidden:1});
  await click('#hold-risk');await click('[data-do=transfer]');
  assert.deepEqual(await value(()=>DeckDemo.cargo.risk()),{exposed:0,hidden:2});
  await click('[data-do=arm]');await click('[data-do=discard]');
  assert.deepEqual(await value(()=>DeckDemo.cargo.risk()),{exposed:0,hidden:1});
  await click('#hold-risk');assert.match(await p.locator('#hold-status').innerText(),/30%.*45%/);
  if(!touch){
   const time=await value(()=>DeckDemo.life.hold.jobs.garden?.left);
   assert.equal(time,undefined);
   await click('#hold-craft');await click('[data-start=mint]');await click('#warehouse-close');
   await tick(21);
   assert.equal(await p.locator('#hold-hud b').innerText(),'1');
   await click('#hold-hud');await click('[data-collect=garden]');await click('#hold-craft');
   check(await value(()=>DeckDemo.cargo.count('mint')===3),'HUD opens risky lots first and then completed work');
  }
  await click('[data-do=quotes]:visible >> nth=0');await fits('#cargo-prices','#quote-scroll');await click('#cargo-prices .hold-x');
  await click('#hold-market');await tick(35);await click('#port-choice-service');
  const visit=(id,buyer)=>require('./stall-visit.cjs')(p,id,buyer,touch);
  await visit('sailor',false);
  await fits('#port-panel','#market-browse','#market-shelf','#market-item');
  const checkCounter=async()=>{
   const report=await value(()=>{
    const keys=DeckTrade.catalogue(DeckDemo.ports.market().id);
    const stock=DeckDemo.ports.state.markets[DeckDemo.ports.market().id];
    const grid=document.querySelector('#trade-grid').getBoundingClientRect();
    const cells=[...document.querySelectorAll('#market-shelf [data-good]')];
    const lots=DeckDemo.ports.stall.status().lots;
    return {count:lots.length,unique:new Set(cells.map(b=>b.dataset.lot)).size,ratio:grid.width/grid.height,
     valid:keys.every(key=>Object.hasOwn(stock,key))&&lots.length===cells.length&&cells.every((b,i)=>{
      const g=DeckGoods.get(b.dataset.good);
      const rect=b.querySelector('.offer-shape').getBoundingClientRect();
      return keys.includes(g.id)&&lots[i].id===g.id&&lots[i].lot===b.dataset.lot&&b.title.includes(g.w+'×'+g.h+' 格')&&
       rect.width>0&&Math.abs(rect.width/rect.height-g.w/g.h)<.01&&rect.width<=b.clientWidth+1&&
       rect.width<=grid.width*g.w/25*1.45+1&&rect.height<=grid.height*g.h/16*1.45+1;
     })};
   });
   assert.ok(report.valid&&report.count>=2&&report.count<=10&&report.count===report.unique&&Math.abs(report.ratio-25/16)<.01,JSON.stringify(report));
  };
  await checkCounter();await shot('counter');
  await click('[data-crate=galley]');assert.equal(await p.locator('[data-ship-good=raw]').count(),0);
  await click('#trade-galley');assert.ok(await p.locator('#bin-grid[data-bin=galley]').isVisible());
  await click('#hold-market');await visit('sailor',true);await click('#sell-list');
  check(await p.locator('#ship-stacks [data-ship-good=raw]').count()===1&&/9尾/.test(await p.locator('#ship-stacks').innerText()),'shop cannot sell the chef’s reserved fish');
  check(true,'seller lots preserve their actual quantities and physical proportions');
  await visit('guild',false);await click('[data-good=pepper]');await click('#trade-auto');
  await shot('market');
  await click('#store-quotes');await click('#quote-sort');await shot('prices');
  const markets=await value(()=>DeckTrade.places.map(p=>p.id).sort());
  assert.equal(markets.length,37);
  assert.deepEqual(await p.locator('#quote-scroll tbody tr').evaluateAll(rows=>rows.map(r=>r.dataset.place).sort()),markets);
  const deltas=await p.locator('#quote-scroll tbody tr td:last-child').allTextContents();
  const quoted=deltas.filter(t=>t!=='—');
  assert.equal(quoted.length,markets.length-1);assert.ok(quoted.every((v,i)=>!i||Number(v)<=Number(quoted[i-1])));
  assert.equal(await p.locator('#quote-scroll [data-place=a] td').nth(3).innerText(),'不收');
  assert.equal(await p.locator('#quote-scroll [data-place=b] td').nth(2).innerText(),'—');
  assert.equal(await p.locator('#quote-origin option[value=b]').count(),0);
  assert.ok(await p.locator('#quote-origin option[value=a]').count());
  await click('#cargo-prices .hold-x');assert.equal(await p.locator('.cart-line').count(),1);
  const predicted=async direction=>{
   const label=await p.locator('#trade-packing').innerText();
   assert.ok(label.includes('成交后主仓')&&await p.locator('#cart-confirm').isEnabled(),label);
   return Number(label.match(/(\d+)\s*\//)[1]);
  };
  const packed=await predicted('买入后');
  const gold=await value(()=>DeckDemo.ports.state.gold);
  await click('#cart-confirm');assert.equal(await value(()=>DeckDemo.ports.state.gold),gold-18);
  assert.equal(await value(()=>DeckDemo.cargo.count('pepper')),1);
  assert.equal(await value(()=>DeckCargo.used(DeckDemo.cargo.bin('main'))),packed);
  // This seller brought just one pepper. Load five from a previous trip
  // separately for the six-piece roadstead sale and checkpoint below.
  await value(()=>{if(!DeckDemo.cargo.exchange({pepper:5},'前次航程样品'))throw Error(DeckDemo.cargo.reason);});
  await visit('underworld',false);await click('[data-good=flag]');
  const usedBeforeFlag=await value(()=>DeckCargo.used(DeckDemo.cargo.bin('main')));
  const board=p.locator('#trade-grid');
  const point=async(x,y)=>{
   const b=await board.boundingBox();
   return {x:b.width*(x+.5)/25,y:b.height*(y+.5)/16};
  };
  const place=async(x,y)=>{
   const position=await point(x,y);
   if(touch)await board.tap({position});else await board.click({position});
  };
  const unspent=await value(()=>DeckDemo.ports.state.gold);
  await place(24,15);assert.ok(await p.locator('#cart-confirm').isDisabled());
  assert.equal(await value(()=>DeckDemo.ports.state.gold),unspent);
  await click('#trade-auto');
  const piece=p.locator('#trade-counter [data-purchase="0"]');
  if(touch){await piece.tap();await place(16,10);}
  else await piece.dragTo(board,{sourcePosition:{x:4,y:4},targetPosition:await point(16,10)});
  const orientation=()=>value(()=>{const el=document.querySelector('#trade-shadows [data-preview-at="266"]');return el?['--x','--y','--w','--h'].map(k=>Number(el.style.getPropertyValue(k))):[];});
  assert.deepEqual(await orientation(),[16,10,4,2]);await click('#trade-turn');
  assert.deepEqual(await orientation(),[16,10,2,4]);await shot('placing');
  assert.equal(await value(()=>DeckDemo.ports.state.gold),unspent);
  const illicit=await predicted('买入后');
  assert.equal(illicit,usedBeforeFlag+8);await click('#cart-confirm');
  assert.equal(await value(()=>DeckCargo.used(DeckDemo.cargo.bin('main'))),illicit);
  assert.deepEqual(await value(()=>DeckDemo.cargo.location('main:266')),{id:'flag',rot:true});
  check(await value(()=>DeckDemo.ports.state.gold)===unspent-82,'edge rejection, free preview and rotated purchase exactly where placed');
  // The inspection fixture needs two more flags, independent of this seller.
  await value(()=>{if(!DeckDemo.cargo.exchange({flag:2},'前次航程样品'))throw Error(DeckDemo.cargo.reason);DeckDemo.portView.render(true);});
  assert.deepEqual(await value(()=>DeckDemo.cargo.risk()),{hidden:1,exposed:3});
  await click('#store-hold');assert.equal(await p.locator('#cargo-selected h3').innerText(),'禁色船旗');await shot('smuggling');
  await click('[data-do=arm]');await click('[data-do=discard]');await click('#hold-market');
  await p.waitForFunction(()=>document.querySelector('#store-hold').innerText.includes('! 2'));
  assert.deepEqual(await value(()=>DeckDemo.cargo.risk()),{hidden:1,exposed:2});
  await visit('sailor',false);await click('#sell-list');await p.locator('#market-search').fill('黑胡椒');
  assert.equal(await p.locator('#ship-stacks [data-ship-good]').count(),6);
  assert.ok(await p.locator('#market-shelf').isVisible());
  await p.locator('#market-search').fill('啤酒');
  assert.equal(await p.locator('[data-ship-good=ale]').count(),4);await click('[data-ship-good=ale] >> nth=0');
  assert.equal(await p.locator('#trade-counter [data-purchase]').count(),0);
  const afterSell=await predicted('卖出后');
  assert.equal(await p.locator('#trade-qty').count(),0);await click('#cart-confirm');
  check(await value(()=>DeckCargo.used(DeckDemo.cargo.bin('main')))===afterSell,'buy and sell forecasts match the final grid');
  check(await value(()=>DeckDemo.cargo.count('ale')===3),'buy, discard one large item, return to store, search, sell a single item and inspect prices');
  await visit('noble',true);assert.equal(await p.locator('[data-good=ale]').count(),0);
  await click('[data-crate=cask]');const countWater=await value(()=>DeckDemo.life.stock.water);
  await click('#ship-stacks [data-ship-good=water] >> nth=0');await click('#trade-auto');
  await click('#trade-inventory-close');
  if(!touch){
   const from=await value(()=>DeckDemo.cargo.bin('main').findIndex(a=>a?.id==='rum'));
   const total=await value(()=>DeckDemo.life.stock.rum);
   await p.locator('[data-at="'+from+'"]').dragTo(p.locator('#trade-counter'));
   assert.equal(await value(()=>DeckDemo.life.stock.rum),total);
   assert.equal(await p.locator('#trade-counter [data-sale]').count(),2);
  }
  await click('#cart-confirm');
  if(!touch)check(await value(()=>DeckDemo.life.stock.rum)===0,'drag ship cargo to the same buyer and confirm the sale');
  assert.equal(await value(()=>DeckDemo.life.stock.water),0);assert.ok(countWater>0);
  await visit('wanderer',false);await checkCounter();
  await click('[data-good=water] >> nth=0');await click('#trade-auto');await click('#cart-confirm');
  check(await value(()=>DeckDemo.life.stock.water)===64,'open a crate, sell an entire water item then replenish with one full item');
  await visit('noble',false);
  const funds=await value(()=>{
   const d=DeckDemo,c=d.cargo,s=d.life.stock;
   if(!c.exchange({food:5-s.food,water:11-s.water,ammo:-20},'试航补给'))throw Error(c.reason);
   d.portView.render(true);return d.ports.state.gold;
  });
  assert.match(await p.locator('#store-range').innerText(),/粮水不足/);
  assert.equal(await p.locator('[data-good=food]').first().getAttribute('data-level'),'low');
  await click('[data-good=water] >> nth=0');await click('#trade-auto');
  assert.match(await p.locator('#trade-balance').innerText(),/粮水不足/);await click('#cart-clear');
  await click('#store-range');await fits('#provision-bill','#provision-bill table');
  assert.match(await p.locator('[data-supply=essentials]').innerText(),/166/);
  assert.equal(await p.locator('#provision-bill tbody tr').count(),7);
  await shot('bill');await click('#bill-close');assert.equal(await value(()=>DeckDemo.ports.state.gold),funds);
  await click('#store-range');await click('[data-supply=essentials]');
  assert.deepEqual(await value(()=>[DeckDemo.ports.state.gold,DeckDemo.life.stock.food,DeckDemo.life.stock.water,DeckDemo.life.stock.ammo]),[funds-166,32,40,140]);
  assert.match(await p.locator('#store-range').innerText(),/普通 3 趟 · 长途 2 趟/);
  const rest=await value(()=>DeckDemo.ports.refillQuote().cost);
  assert.ok(rest>=40);await click('#port-refill');
  assert.equal(await value(()=>DeckDemo.ports.state.gold),funds-166);
  await click('#bill-cancel');await click('#port-refill');await click('[data-supply=all]');
  assert.equal(await value(()=>DeckDemo.ports.state.gold),funds-166-rest);
  assert.ok(await p.locator('#port-refill').isDisabled());
  check(await value(()=>DeckDemo.cargo.reserved('raw')===2),'preview the bill, top up essentials, then pay only for other missing supplies');
  if(touch){
   for(const [width,height] of [[320,568],[844,390],[568,320],[390,844]]){
    await view(width,height);await fits('#port-panel','#market-browse','#market-shelf','#market-item','#trade-grid');
    await checkCounter();await fits('.store-mast','#store-range');
    await click('#store-range');await fits('#provision-bill','#provision-bill table');await click('#bill-close');
    await click('#store-hold');await fits('#life-panel','#hold-grid','#hold-open','#cargo-detail','#cargo-endurance');
    await click('#hold-craft');await fits('#craft-view','#craft-list');await shot('fit-'+width);
    await click('#hold-market');
   }
   // Isolated squares cannot hold a 4×2 flag even though the
   // total number of empty cells exceeds its area. Confirm no payment.
   // Replenish the finite guest list on the next fair, then test storage.
   await value(()=>{DeckDemo.life.day+=3;DeckDemo.ports.refreshMarkets();DeckDemo.portView.render(true);});
   await visit('underworld',false);
   const exact=await value(()=>{
    const d=DeckDemo,c=d.cargo;
    if(!c.exchange({ring:c.room('ring')},'铺满主仓'))throw Error(c.reason);
    for(let i=200;i<400;i+=2){
     const a=c.location('main:'+i);
     if(a?.id==='ring')c.discard('main:'+i);
    }
    d.portView.render(true);
    return {gold:d.ports.state.gold,used:DeckCargo.used(c.bin('main'))};
   });
   assert.ok(exact.used<390&&exact.used>=300);
   await click('[data-good=flag] >> nth=0');
   assert.equal(await p.locator('[data-good=flag]').first().getAttribute('data-fit'),'false');
   assert.match(await p.locator('[data-good=flag]').first().getAttribute('title'),/放不下/);
   assert.match(await p.locator('#trade-packing').innerText(),/连续仓格/);
   assert.ok(await p.locator('#cart-confirm').isDisabled());await shot('fragmented');
   assert.equal(await value(()=>DeckDemo.ports.state.gold),exact.gold);
   await click('#store-hold');await click('[data-do=compact]');await click('#hold-market');
   await p.locator('[data-good=flag][data-fit=true]').first().waitFor({state:'visible'});
   await click('#trade-auto');check(await p.locator('#cart-confirm').isEnabled(),'fragmented free space blocks checkout until cargo is compacted');
   await click('#port-service-back');assert.ok(await p.locator('#port-conversation').isVisible());
   await click('#port-choice-leave');return;
  }
  await click('#port-close');
  await p.evaluate(()=>{
   const d=DeckDemo;d.life.scale=0;d.life.stock.bait=0;d.routine.illnessChance=d.routine.fallChance=0;
   d.routine.meeting.phase='done';d.routine.needs.forEach(n=>n.hunger=n.fatigue=0);d.social.state.enabled=false;
   d.cargo.start('tomato');d.cargo.advance(155);d.shore.recall();d.advance(100);
  });
  const saved=await value(()=>JSON.parse(localStorage.getItem(DeckCheckpoint.KEY)));
  assert.ok(saved&&saved.port==='a'&&saved.data.life.stock.bait===0);
  await p.reload({waitUntil:'domcontentloaded',timeout:100000});await ready(p);
  const state=await value(()=>({hold:DeckDemo.life.hold,markets:DeckDemo.ports.state.markets,stock:DeckDemo.life.stock}));
  assert.deepEqual(state.hold,saved.data.life.hold);assert.deepEqual(state.stock,saved.data.life.stock);
  assert.deepEqual(state.markets,saved.data.ports.markets);
  assert.deepEqual(await value(()=>DeckDemo.ports.state.stall),saved.data.ports.stall);
  check(state.hold.jobs.garden.left===4345,'departure restores exact layout, ongoing job, market quantities and zero bait');
  await p.evaluate(()=>{
   const d=DeckDemo;d.life.scale=0;d.routine.meeting.phase='done';d.shore.recall();d.advance(95);
  });
  const island=await value(()=>DeckWorld.roadsteads.find(p=>p.feature==='green').id);
  await click('#map-open');
  await click('[data-route="'+island+'"]');
  const active=await value(()=>DeckDemo.ports.provisionRoutes());
  assert.equal(active.length,1);
  assert.deepEqual([active[0].id,active[0].active,active[0].food,active[0].water],[island,true,10,12]);
  const result=await p.evaluate(()=>{
   const d=DeckDemo,leg=d.journal.passage.state.leg;
   // Exercise the actual trade passage without a random battle tutorial
   // pausing the clock before docking. Patrols have their own timer.
   leg.spawned=DeckPassage.link(leg.id).enemies;leg.kraken=false;leg.giant=false;
   d.voyage.skeletonWait=600;d.advance(300);
   return {id:d.journal.passage.current().id,anchored:d.sailing.anchored,trade:d.ports.canTrade(),check:d.ports.state.customs};
  });
  assert.equal(result.id,island);assert.ok(result.anchored&&result.trade);assert.equal(!!result.check,false);
  await shot('merchant-boat');await click('#harbor-badge');await visit('sailor',false);await checkCounter();await shot('island-shop');
  assert.equal(await p.locator('#market-shelf [data-good=pepper]').count(),0);
  const before=await value(()=>DeckDemo.ports.state.gold);
  await visit('sailor',true);await click('#sell-list');
  for(let i=0;i<6;i++)await click('[data-ship-good=pepper] >> nth=0');
  assert.equal(await p.locator('#trade-counter [data-sale]').count(),6);
  assert.equal(await value(()=>DeckDemo.ports.state.gold),before);
  const bid=await value(()=>{
   const d=DeckDemo,g=d.ports.stall.status().active;
   return 6*DeckStall.bid(g,{id:'pepper',n:1,unit:d.ports.price('pepper',true)}).value;
  });
  await click('#cart-confirm');
  assert.equal(await value(()=>DeckDemo.ports.state.gold),before+bid);
  check(await value(()=>DeckDemo.cargo.count('pepper')===0),'real sailing and settlement at Green Ridge roadstead');
  await click('#port-close');
  await p.evaluate(()=>{DeckDemo.view('0');DeckDemo.advance(3);});
  await click('#captain-fish');assert.ok(await p.locator('#make-bait').isVisible());
  await click('#make-bait');await click('#warehouse-close');
  assert.equal(await value(()=>DeckDemo.life.stock.bait),4);await click('#captain-fish');
  for(let i=0;i<40&&!await value(()=>!!DeckDemo.life.fish);i++)await tick(.4);
  assert.equal(await value(()=>DeckDemo.life.stock.bait),3);await shot('captain-bait');
  await tick(8);assert.equal(await value(()=>DeckDemo.life.fish?.phase),'escaped');
  assert.equal(await value(()=>DeckDemo.life.stock.bait),3);await click('#quit-fish');
  check(true,'empty bait leads to crafting, and a missed cast consumes one captain bait');
  await click('#map-open');await click('[data-route=a]');
  await p.evaluate(()=>{
   const d=DeckDemo,leg=d.journal.passage.state.leg;
   leg.spawned=DeckPassage.link(leg.id).enemies;leg.kraken=false;leg.giant=false;
   d.voyage.skeletonWait=600;d.advance(310);
  });
  assert.ok(await value(()=>DeckDemo.ports.canDock()));await click('#harbor-badge');
  // Select the inspection outcome only. Do not call the customs or inventory
  // settlement functions from the test.
  await p.evaluate(()=>{
   const old=Math.random;
   try{
    const d=DeckDemo;Math.random=()=>.18;
    for(let i=0;i<44&&!d.ports.state.docked;i++)d.advance(10);
   }finally{Math.random=old;}
  });
  const receipt=await value(()=>DeckDemo.ports.state.customs);
  assert.equal(receipt?.checked,true);assert.equal(receipt?.visit,1);assert.deepEqual(receipt?.seized,{flag:2});
  assert.deepEqual(await value(()=>DeckDemo.cargo.risk()),{hidden:1,exposed:0});
  await shot('customs');await click('#customs-receipt');
  assert.ok(await p.locator('.hold-drawer').isVisible());
  assert.match(await p.locator('#hold-log-tip').innerText(),/查收.*禁色船旗 × 2.*暗格保住 1 件/);
  await click('[data-do=close-log]');await click('#warehouse-close');
  await tick(15);assert.equal(await value(()=>DeckDemo.ports.state.customs.visit),1);
  check(true,'return passage, staged docking and single customs receipt protect the hidden lot');
 }catch(err){
  await shot('ui-failure').catch(()=>{});
  console.error(await value(()=>({open:[...document.querySelectorAll('dialog[open]')].map(n=>n.id),
   phase:window.DeckDemo?.ports.state.phase,paused:window.DeckDemo?.paused,market:window.DeckDemo?.ports.market()?.name,
   message:window.DeckDemo?.ports.state.message,errors:document.querySelector('#game-loading')?.innerText?.slice(0,120)})).catch(()=>null));
  throw err;
 }finally{await p.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(chrome)?chrome:undefined,args:['--enable-unsafe-swiftshader']});
 try{
  await play(browser);await play(browser,true);assert.deepEqual(report.errors,[]);
 }finally{
  console.log(report);fs.writeFileSync(prefix+'ui.json',JSON.stringify(report,null,2));
  await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
