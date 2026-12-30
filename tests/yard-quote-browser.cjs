/* Interact with the actual shipwright under a private local test origin. */
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const out='artifacts/yard-quote',file=fs.readFileSync('decks.html','utf8');
fs.mkdirSync(out,{recursive:true});
const url='http://localhost:43427/?sandbox=1&scene=refit&seed=327';
const html=file.replace('window.DeckDemo={','window.shipyardProbe={damage};window.DeckDemo={');
assert.notEqual(html.length,file.length);
const check=[],errors=[];
(async()=>{
 const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
 const browser=await chromium.launch({executablePath:fs.existsSync(chrome)?chrome:undefined,args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 page.setDefaultTimeout(90000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const l=id=>page.locator('#'+id),tap=id=>l(id).tap(),shot=id=>page.screenshot({path:out+'/'+id+'.png'});
 const receipt=()=>page.evaluate(()=>[DeckDemo.ports.state.gold,DeckDemo.ports.repairCost()]);
 const choices=()=>page.locator('#port-choices button').evaluateAll(els=>els.map(e=>e.id.slice(12)));
 async function hit(section){
  await page.evaluate(i=>{
   const d=DeckDemo,o=d.modules.find(m=>m.side>0&&m.band===0&&m.section===i);
   shipyardProbe.damage.hit(1,o,1);d.advance(.1);
  },section);
 }
 try{
  await page.route('**/*',r=>r.request().url()===url?r.fulfill({contentType:'text/html',body:html}):r.abort());
  await page.goto(url,{waitUntil:'domcontentloaded'});await l('refit-upgrade').waitFor();await l('game-loading').waitFor({state:'hidden'});
  assert.equal(await l('port-repair').count(),0);await tap('port-service-back');
  assert.deepEqual(await choices(),['service','paint','quote']);await shot('workshop');
  const gold=(await receipt())[0];
  await tap('port-choice-quote');assert.deepEqual(await choices(),['cancel']);assert.match(await l('port-npc-line').innerText(),/不用修/);
  await tap('port-choice-cancel');await hit(1);const damaged=await receipt();
  assert.ok(damaged[1]>0);assert.deepEqual(await choices(),['service','paint','quote']);
  check.push('full health and damage never expose direct repair in the workshop or refit panel');
  await tap('port-choice-paint');await tap('paint-view');
  await page.locator('[data-fade="1"]').tap();await page.locator('button[data-mode=pattern]').tap();
  await page.locator('button[data-pattern=breakers]').tap();await tap('paint-apply');
  await tap('port-service-back');assert.deepEqual(await receipt(),damaged);
  const boards=()=>page.evaluate(()=>{
   const m=DeckDemo.world.levels[0].hull[1],crack=m.children.find(c=>c.name==='Punctured planks');
   return [m.count,crack?.geometry.getAttribute('coatTag')?.count===crack?.count&&!!crack?.count,!!m.geometry.getAttribute('coatTag')];
  });
  assert.deepEqual(await boards(),[0,true,true]);
  await tap('port-choice-quote');assert.deepEqual(await choices(),['repair','cancel']);
  assert.ok((await l('port-choice-repair').innerText()).includes(damaged[1]+' 金币'));
  await shot('confirm');await tap('port-choice-cancel');assert.deepEqual(await receipt(),damaged);
  await tap('port-choice-quote');await page.keyboard.press('Escape');assert.deepEqual(await choices(),['service','paint','quote']);
  await page.evaluate(()=>DeckDemo.ports.state.gold=1);await tap('port-choice-quote');
  assert.deepEqual(await choices(),['cancel']);assert.match(await l('port-npc-line').innerText(),/还差/);await shot('short');
  await tap('port-choice-cancel');await page.evaluate(v=>DeckDemo.ports.state.gold=v,gold);
  check.push('paint retains cracks, cancellation and insufficient funds cannot charge');
  await tap('port-choice-quote');await hit(3);const changed=await receipt();assert.ok(changed[1]>damaged[1]);
  await tap('port-choice-repair');assert.deepEqual(await receipt(),changed);
  assert.match(await l('port-npc-line').innerText(),/船况有变/);await shot('changed');
  const stale=await l('port-choice-repair').elementHandle();
  await tap('port-choice-repair');await stale.evaluate(b=>b.click());assert.deepEqual(await receipt(),[gold-changed[1],0]);
  assert.deepEqual(await choices(),['service','paint','quote']);assert.ok((await boards())[0]>0);
  assert.equal(await page.evaluate(()=>DeckDemo.ports.state.paintByShip.nemesis.hull.pattern),'breakers');
  await shot('paid');check.push('a changed quote needs fresh confirmation, repair once and keep the finish');
  assert.deepEqual(errors,[]);
 }catch(e){await shot('failure').catch(()=>{});throw e}
 finally{fs.writeFileSync(out+'/result.json',JSON.stringify({check,errors},null,2));await browser.close()}
 console.log(check);
})().catch(e=>{console.error(e);process.exitCode=1})
