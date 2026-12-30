'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const folder=path.resolve(process.env.TAVERN_PROOF||'artifacts/tavern');
fs.mkdirSync(folder,{recursive:true});
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
for(const [key,val]of Object.entries({sandbox:1,scene:'trade',place:'tavern',seed:327}))url.searchParams.set(key,val);
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:1440,height:900},hasTouch:true,reducedMotion:'reduce'});
 const errors=[],loc=s=>p.locator(s),run=f=>p.evaluate(f),tap=s=>loc(s).tap(),shot=n=>p.screenshot({path:path.join(folder,n+'.png'),animations:'disabled'});
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)});p.setDefaultTimeout(22000);
 const screens=[[1440,900],[390,844],[320,568],[844,390],[568,320]];
 const layout=async name=>{
  for(const [width,height] of screens){
   await p.setViewportSize({width,height});
   const state=await p.evaluate(()=>{
    const dialog=document.querySelector('#cargo-prices[open],#port-panel[open]')?.id;
    const root=document.querySelector('#cargo-prices[open]')||document.getElementById(dialog);
    const missed=[];
    for(const e of root.querySelectorAll('button,select,#port-overview,#port-title,.tavern-greeting,.news-head,#news-note,.tavern-foot p,#quote-scroll')){
     const r=e.getBoundingClientRect();if(!r.width)continue;
     const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
     if(r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||(!e.matches('select')&&e.scrollWidth>e.clientWidth+1)||!e.contains(hit))missed.push([e.id||e.className,Math.round(r.bottom),e.scrollWidth-e.clientWidth,hit?.id]);
    }
    return missed;
   });
   await shot(name+'-'+width);console.log(name,width,JSON.stringify(state));
   if(state.length)errors.push([name,width,state]);
  }
  await p.setViewportSize({width:1440,height:900});
 };
 try{
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
  await loc('#game-loading').waitFor({state:'hidden',timeout:100000});await loc('#tavern-drink').waitFor();
  const state=()=>run(()=>{const d=DeckDemo,t=d.ports.tavern;return [d.ports.state.gold,t.known().map(r=>r.id),t.roundQuote(d.routine.needs).before]});
  const before=await state();console.log('start',before);
  await layout('round');
  await tap('#port-choice-round');
  const after=await state();assert.equal(after[0],before[0]-60);assert.ok(after[2]>before[2]);assert.ok(await loc('#port-choice-round').isDisabled());
  await shot('cheers');await tap('#port-choice-rumor');await layout('blank');
  assert.equal(await loc('.news-sheet').count(),0);assert.equal((await state())[0],840);
  assert.equal(await loc('#tavern-work select').count(),0);
  assert.equal(await loc('#news-offer').getAttribute('data-island'),'island-4');
  assert.match(await loc('#news-offer').innerText(),/有效 3 天/);await tap('#news-buy');
  assert.deepEqual((await state()).slice(0,2),[820,['island-4']]);assert.ok(await loc('#news-buy').isDisabled());
  await layout('letter');await tap('#tavern-drink');await tap('#port-choice-rumor');
  assert.equal(await loc('.news-sheet').getAttribute('data-island'),'island-4');
  assert.match(await loc('.news-head strong').innerText(),/第 4 日 .* 到期/);assert.ok(await loc('#news-buy').isDisabled());
  assert.deepEqual(await loc('#port-choices button').allTextContents(),['喝酒','打听消息']);
  assert.equal(await loc('#port-choice-service,#contract-candidates,#port-tab-crew').count(),0);
  await tap('#tavern-drink');assert.ok(await loc('#port-choice-round').isDisabled());
  assert.equal(await loc('#pay-wages').count(),0);
  await tap('#port-close');
  await run(()=>{const d=DeckDemo;d.shore.go('market');d.advance(40)});
  await tap('#port-choice-service');await tap('#store-quotes');
  assert.deepEqual(await loc('#quote-origin option').evaluateAll(list=>list.map(i=>i.value)),['a','island-4']);
  await loc('#quote-origin').selectOption('island-4');await layout('market');
  await tap('#cargo-prices .hold-x');await tap('#port-close');
  const payroll=await run(()=>{const d=DeckDemo;d.life.day++;d.ports.refreshMarkets();d.advance(.5);return d.ports.dailyWages()});
  const afterPayroll=await state();assert.equal(afterPayroll[0],820-payroll);
  await tap('#shore-warehouse');await loc('[data-do=quotes]:visible').first().tap();
  await loc('#quote-origin').selectOption('island-4');assert.match(await loc('.news-sheet').innerText(),/到期/);
  assert.deepEqual((await state()).slice(0,2),[820-payroll,['island-4']]);
  await run(()=>{const d=DeckDemo,r=d.ports.tavern.known()[0];d.life.scale=0;d.life.day=r.day+r.days;d.life.seconds=r.seconds-1;});
  await p.waitForFunction(()=>document.querySelector('#cargo-prices .news-mast small')?.textContent==='第 4 日');
  assert.equal(await loc('#quote-origin').inputValue(),'island-4');await shot('one-second-left');
  await run(()=>DeckDemo.life.seconds++);
  await p.waitForFunction(()=>!document.querySelector('#cargo-prices [data-island="island-4"],#quote-origin option[value="island-4"]'));
  assert.deepEqual((await state())[1],[]);await shot('expired');await tap('#cargo-prices .hold-x');
  await p.keyboard.press('Escape');if(await loc('#life-panel').isVisible())await p.keyboard.press('Escape');
  await run(()=>{const d=DeckDemo;d.shore.go('crew');d.advance(46);});await tap('#port-choice-rumor');
  assert.equal(await loc('#news-offer').getAttribute('data-island'),'island-8');
  assert.equal(await loc('#news-island,#tavern-work table').count(),0);
  const cash=(await state())[0];await shot('next');await tap('#news-buy');
  assert.deepEqual((await state()).slice(0,2),[cash-20,['island-8']]);
  await shot('second');assert.deepEqual(errors,[]);
  console.log('Tavern morale, fixed crew, single fixed neighbour, exact expiry, live local prices, next offer and five viewports passed');
 }catch(e){console.error(e,errors);await shot('failure').catch(()=>{});process.exitCode=1}
 finally{await b.close()}
})();
