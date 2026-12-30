/* Public fixed-crew build. Keep the old save roster and independent payroll. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const out=path.resolve('artifacts/personnel');fs.mkdirSync(out,{recursive:true});
const url=new URL(process.env.PERSONNEL_URL||pathToFileURL(path.resolve('decks.html')));
for(const [k,v]of Object.entries({sandbox:1,seed:327,scene:'trade',place:'tavern'}))url.searchParams.set(k,v);
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true,reducedMotion:'reduce'});
 const errors=[],l=s=>page.locator(s),tap=s=>l(s).tap(),ev=f=>page.evaluate(f);
 const roster=()=>ev(()=>DeckDemo.sim.crew.map(c=>[c.id,c.name,!!c.ashore,!!c.shipReserve]));
 const forbidden='#port-tab-crew,#crew-contracts,#contract-candidates,[data-contract-tab],#personnel-confirm,#batch-recruit';
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000);
 try{
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});await l('#game-loading').waitFor({state:'hidden'});
  await l('#tavern-drink').waitFor();const before=await roster();
  assert.deepEqual(await l('#port-choices button').allTextContents(),['喝酒','打听消息']);
  assert.equal(await l(forbidden+',#port-choice-service,#pay-wages').count(),0);
  assert.deepEqual(await ev(()=>{const d=DeckDemo;return [d.portView.openCrew(),d.ports.personnel(8,false),d.ports.recruitBatch([8]),d.ports.state.gold]}),[false,false,false,900]);
  const debt=await ev(()=>{const d=DeckDemo;d.ports.state.gold=0;d.life.day++;d.ports.update();d.portView.render();return d.ports.debt()});
  assert.ok(debt>0);assert.ok(await l('#pay-wages').isDisabled());
  await ev(()=>{DeckDemo.ports.state.gold=900;DeckDemo.portView.render()});
  for(const [width,height] of [[1440,900],[390,844],[844,390],[568,320],[320,568]]){
   await page.setViewportSize({width,height});
   assert.ok(await l('#pay-wages').evaluate(e=>{
    const r=e.getBoundingClientRect();
    return !e.disabled&&r.height>=44&&r.left>=0&&r.top>=0&&r.bottom<=innerHeight&&r.right<=innerWidth&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
   }));
   await page.screenshot({path:path.join(out,'debt-'+width+'.png')});
  }
  await tap('#pay-wages');assert.equal(await l('#pay-wages').count(),0);
  assert.deepEqual(await ev(()=>[DeckDemo.ports.payWages(),DeckDemo.ports.state.gold,DeckDemo.ports.debt()]),[false,900-debt,0]);
  await tap('#port-choice-rumor');await tap('#tavern-drink');assert.equal(await l(forbidden+',#pay-wages').count(),0);
  await tap('#port-close');await tap('#shore-crew-overview');
  assert.equal(await l('#crew-results [data-person]').count(),before.length);
  const [target,name]=before.find(([id])=>id===8);
  assert.equal(name,'毛子');
  await tap('#crew-manifest');await l('#crew-search').fill(name);
  assert.equal(await l('#crew-results [data-person]').count(),1);
  await tap('#crew-card-'+target);assert.equal(await l('#crew-profile h3').innerText(),name);
  await tap('#crew-back');assert.equal(await l('#crew-search').inputValue(),name);
  await l('#crew-search').fill('');await l('#crew-sort').selectOption('aim');
  const best=await ev(()=>Math.max(...DeckDemo.sim.crew.map(c=>DeckRoster.stats(c)[1])));
  const first=Number(await l('#crew-results [data-person]').first().getAttribute('data-person'));
  assert.equal(await page.evaluate(id=>DeckRoster.stats(DeckDemo.sim.crew.find(c=>c.id===id))[1],first),best);
  assert.equal(await l(forbidden).count(),0);assert.deepEqual(await roster(),before);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({ok:true,crew:before.length,debt,balance:900-debt,sizes:5,errors}));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
