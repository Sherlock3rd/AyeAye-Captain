/* Verify the actual exported handbook, including the Pages return path. */
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
const assert=require('node:assert/strict'),{crew,total}=require('../build-crew.cjs');
const root=path.join(__dirname,'..'),base=process.env.DUEL_URL;
const game=base?new URL('index.html',base).href:pathToFileURL(path.join(root,'decks.html')).href;
const book=base?new URL('manual.html',game).href:pathToFileURL(path.join(root,'docs/duel.html')).href;
const artifacts=path.join(root,'artifacts');
fs.mkdirSync(artifacts,{recursive:true});
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||
    (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),
    args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
  const ctx=await browser.newContext({viewport:{width:1366,height:768}});
  if(!base)await ctx.setOffline(true);
  const errors=[];
  ctx.on('request',r=>{if(/^https?:/.test(r.url())&&(!base||new URL(r.url()).origin!==new URL(base).origin))errors.push('Unexpected request '+r.url())});
  ctx.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+' '+r.url())});
  ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  try{
    const tab=await ctx.newPage();
    const res=await tab.goto(book,{timeout:60000});
    if(base)assert.equal(res.status(),200);
    const sel=q=>tab.locator(q);
    assert.equal(await sel('#person option').count(),17);
    assert.equal(await sel('#total').innerText(),'1–24 / '+total+' 句');
    assert.ok(await tab.evaluate(()=>Array.from(document.images).length>=7&&[...document.images].every(i=>i.complete&&i.naturalWidth>1000)));
    assert.equal(await sel('nav a').first().evaluate(el=>el.href),game);
    assert.ok(await tab.evaluate(()=>Array.from(document.querySelectorAll('nav a[href^="#"]')).every(n=>!!document.querySelector(n.hash))));
    for(const c of crew){
      await sel('#person').selectOption(c.name);
      assert.ok((await sel('#bio').innerText()).includes('瞄准 '+c.aim));
      assert.equal(await sel('#total').innerText(),'1–24 / '+Object.values(c.lines).flat().length+' 句');
    }
    await sel('#person').selectOption('砚青');
    await sel('#topic').selectOption('refit');
    await sel('#find').fill('木刺');
    assert.equal(await sel('#results article').count(),1);
    assert.ok((await sel('#results').innerText()).includes('抢修桅舵'));
    await sel('#find').fill('绝无此台词000');
    assert.equal(await sel('#total').innerText(),'没有匹配的台词');
    await sel('#find').fill('');await sel('#topic').selectOption('');
    await sel('#next').click();assert.match(await sel('#total').innerText(),/^25–48/);
    await sel('#prev').click();
    await tab.evaluate(()=>scrollTo(0,0));
    for(const width of [1366,390]){
      await tab.setViewportSize({width,height:844});
      assert.ok(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await tab.screenshot({path:path.join(artifacts,(base?'live':'duel')+'-manual-'+width+'.png')});
    }
    await sel('nav a').first().click({timeout:50000});
    await tab.waitForFunction(()=>window.DeckDemo?.stats.triangles>0);
    assert.equal(tab.url(),game);
    assert.equal(await tab.evaluate(()=>DeckDemo.sim.crew.length),16);
    await sel('#shore-recall').click();await tab.evaluate(()=>DeckDemo.advance(110));
    await sel('#debug-toggle').click();await sel('#help').click();
    assert.equal(await sel('#manual-guide').isVisible(),Boolean(base));
    if(base)assert.equal(await sel('#manual-guide').evaluate(el=>el.href),book);
    await sel('#manual-close').click();assert.ok(await sel('#manual').isHidden());
    await sel('#debug-close').click();await sel('#routine-open').click();
    assert.ok(await sel('#routine-panel').isVisible());assert.equal(await sel('#log-open,#journal').count(),0);
    await tab.screenshot({path:path.join(artifacts,(base?'live':'duel')+'-mobile-crew.png')});
    assert.deepEqual(errors,[]);
    console.log('Handbook & game OK',base?'Pages':'offline',crew.length,'crew,',total,'lines, 9 screenshots, desktop + mobile');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
