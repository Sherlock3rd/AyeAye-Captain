/* Compare all pixels of the chart as well as its HTML overlays.
   The sandbox chart signs one ruin by default. Replace only the test ledger
   between opens, leaving the ship, heading, weather and layout unchanged. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
url.search='sandbox=1&scene=chart&seed=327';
const dir='artifacts/salvage-chart';
fs.mkdirSync(dir,{recursive:true});
async function run(browser,width){
 const page=await browser.newPage({viewport:{width,height:width===390?844:900},hasTouch:width===390});
 const errors=[],checks=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
  await page.locator('#game-loading').waitFor({state:'hidden',timeout:90000});
  await page.locator('#chart-panel[open]').waitFor({timeout:60000});
  await page.mouse.move(0,0);
  const overview=!!await page.locator('#chart-overview').count();
  const diveIds=['harvest-0','ruin-0','wreck-0'];
  const listed=()=>page.locator('#passage-choices button').evaluateAll(all=>all.map(e=>e.dataset.route).sort());
  const isDive=id=>/^(wreck-|ruin-|harvest-|first-salvage)/.test(id);
  const initial=await listed();
  assert.deepEqual(initial.filter(isDive),['ruin-0']);
  assert.ok(initial.includes('fishing')&&initial.includes('b'));
  const ordinary=initial.filter(id=>!isDive(id));
  const raster=()=>page.evaluate(async()=>{
   const c=document.getElementById('chart'),data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   const hash=await crypto.subtle.digest('SHA-256',data);
   return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
  });
  const shot=name=>page.screenshot({path:dir+'/'+width+'-'+name+'.png'});
  const settle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  const inspect=async(state,expected)=>{
   await page.evaluate(({state,diveIds})=>{
    const d=DeckDemo,r=d.journal.passage;
    if(!d.paused)document.getElementById('pause').click();
    document.getElementById('chart-close').click();
    r.state.jobs={};r.state.salvage={};
    if(state==='archive'){
     for(const q of DeckExpeditions.catalogue.values())if(DeckPassage.divable(q.site))r.state.salvage[q.id]=q.targets.slice();
     r.state.salvage['first-salvage']=[0];
    }
    if(!['archive','before'].includes(state)){
     for(const id of diveIds){
      const q=DeckExpeditions.get(id);
      r.state.jobs[id]={from:'a',paid:state==='paid'?1:0,caught:0,serial:0};
      if(state!=='signed')r.state.salvage[id]=q.targets.slice(0,state==='partial'&&id==='harvest-0'?1:q.need);
     }
    }
    document.getElementById('map-open').click();
   },{state,diveIds});
   await settle();
   assert.deepEqual(await listed(),ordinary.concat(expected).sort(),state);
   const labels=await page.locator('#passage-choices [data-commission]').evaluateAll(els=>els.map(el=>el.getAttribute('aria-label')));
   assert.equal(labels.length,expected.length);
   if(overview)assert.equal(await page.locator('#chart-key').isVisible(),state==='partial');
   if(state==='partial'&&overview)assert.match(labels[0],/已打捞 1\/2/);
   const summary=await page.locator('#chart-target').textContent();
   if(!expected.length)assert.doesNotMatch(summary,/沉船|遗迹|打捞|珊瑚扇礁|银鳞浅滩/);
   const leg=await raster();
   if(state!=='archive'&&state!=='paid')await shot(state);
   let all;
   if(overview){
    await page.locator('#chart-overview').evaluate(b=>b.click());await settle();
    assert.equal(await page.locator('#chart-panel').getAttribute('data-view'),'overview');
    all=await raster();
    if(state==='signed'||state==='done')await shot(state+'-overview');
    await page.locator('#chart-overview').evaluate(b=>b.click());await settle();
   }
   checks.push({state,labels,summary,leg,all});
   return {leg,all};
  };
  const base=await inspect('before',[]);
  assert.deepEqual(await inspect('archive',[]),base,'historical loot alone must leave no trace on either chart');
  const signed=await inspect('signed',diveIds),partial=await inspect('partial',['harvest-0']);
  for(const view of overview?['leg','all']:['leg']){
   assert.notEqual(base[view],signed[view]);assert.notEqual(base[view],partial[view]);assert.notEqual(partial[view],signed[view]);
  }
  assert.deepEqual(await inspect('done',[]),base,'hide the actual artwork and the controls before claiming at port');
  assert.deepEqual(await inspect('paid',[]),base,'closing and reopening a settled chart must not reveal old dives');
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({width,overview,initial,checks:checks.map(q=>[q.state,q.leg.slice(0,10),q.all?.slice(0,10)])}));
 }catch(e){await page.screenshot({path:dir+'/'+width+'-failure.png'}).catch(()=>{});throw e}
 finally{fs.writeFileSync(dir+'/'+width+'.json',JSON.stringify({checks,errors},null,2));await page.close()}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:['--enable-unsafe-swiftshader','--disable-accelerated-2d-canvas']});
 try{for(const w of [390,1440])await run(browser,w)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
