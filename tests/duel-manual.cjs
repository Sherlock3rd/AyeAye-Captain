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
    assert.ok(await tab.evaluate(async()=>{
      const images=[...document.images];
      await Promise.all(images.map(img=>{img.loading='eager';return img.decode()}));
      return images.length>=7&&images.every(i=>i.complete&&i.naturalWidth>1000);
    }));
    const pictures=await sel('figure img').count();assert.ok(pictures>=13);
    assert.equal(await tab.getByRole('heading',{name:/峡谷海战.*PvP/}).count(),1);
    assert.ok((await sel('body').innerText()).includes('听令开火'));
    for(const text of ['双港实景','船厂改造','外岛总览','船体与破浪']){
      const target=await sel('nav a').filter({hasText:text}).getAttribute('href');
      assert.ok(await sel(target).count(),text);
    }
    const yard=await sel('nav a').filter({hasText:'船厂改造'}).getAttribute('href');
    assert.match(await sel(yard).innerText(),/船厂改造/);
    assert.match(await sel(yard+' + p').innerText(),/船只改造/);
    assert.match(await sel(yard+' + p + figure img').getAttribute('alt'),/船板硬度/);
    assert.deepEqual(await sel(yard+' ~ .scroll').first().locator('tr td:first-child').allTextContents(),['铁木','锻钢件','风纹帆布']);
    assert.equal(await sel('nav a').first().evaluate(el=>el.href),game);
    assert.ok(await tab.evaluate(()=>Array.from(document.querySelectorAll('nav a[href^="#"]')).every(n=>!!document.querySelector(n.hash))));
    for(const c of crew){
      await sel('#person').selectOption(c.name);
      assert.ok((await sel('#bio').innerText()).includes('瞄准 '+c.aim));
      assert.equal(Object.values(c.lines).flat().length,1000);
      assert.equal(await sel('#total').innerText(),'1–24 / 1000 句');
    }
    await sel('#person').selectOption('毛子');
    await sel('#topic').selectOption('coast-black-tower');
    const tower=crew.find(c=>c.name==='毛子').lines['coast-black-tower'];
    assert.equal(await sel('#results article').count(),tower.length);
    const report=await sel('#results').innerText();
    assert.ok(report.includes('望见黑塔岛')&&tower.every(q=>report.includes(q)));
    await sel('#topic').selectOption('refit');
    await sel('#find').fill('楔子');
    assert.equal(await sel('#results article').count(),1);
    assert.ok((await sel('#results').innerText()).includes('抢修桅舵'));
    assert.ok((await sel('#results').innerText()).includes('马星，楔子削好了！'));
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
    await sel('#deck-title[data-ready=true]').waitFor({timeout:90000});
    assert.equal(tab.url(),game);
    if(await sel('#welcome-confirm').isVisible())await sel('#welcome-confirm').click();
    await sel('#title-new').click();
    await sel('input[name=gender][value=male]').check();
    await sel('#title-confirm').click();
    await tab.waitForFunction(()=>window.DeckDemo?.stats.triangles>0,null,{timeout:90000});
    assert.equal(await tab.evaluate(()=>DeckDemo.sim.crew.length),16);
    // A new player begins at the wheel. Enter the independent harbour
    // sandbox before checking menus that only exist after landing.
    await sel('#game-loading').waitFor({state:'hidden'});
    await tab.evaluate(()=>DeckDemo.advance(9.1));
    await sel('[data-turn="1"].fte-target').waitFor();
    assert.ok(await sel('#fte-briefing').isHidden());
    assert.equal(await tab.evaluate(()=>DeckDemo.ships.state.current),'cutter2');
    const sandbox=new URL(game);sandbox.searchParams.set('sandbox','1');
    await tab.goto(sandbox.href,{timeout:150000,waitUntil:'domcontentloaded'});
    await tab.waitForFunction(()=>window.DeckDemo?.ports.state.docked==='a');
    await sel('#game-loading').waitFor({state:'hidden'});
    await sel('#shore-recall').click();await tab.evaluate(()=>DeckDemo.advance(110));
    await sel('#debug-toggle').click();await sel('#help').click();
    assert.equal(await sel('#manual-guide').isVisible(),Boolean(base));
    if(base)assert.equal(await sel('#manual-guide').evaluate(el=>el.href),book);
    assert.equal(await sel('#manual-gallery').isVisible(),Boolean(base));
    if(base)assert.equal(await sel('#manual-gallery').evaluate(el=>el.href),new URL('fte.html#gallery',game).href);
    await sel('#manual-close').click();assert.ok(await sel('#manual').isHidden());
    await sel('#debug-close').click();await sel('#routine-open').click();
    assert.ok(await sel('#routine-panel').isVisible());assert.equal(await sel('#log-open,#journal').count(),0);
    await tab.screenshot({path:path.join(artifacts,(base?'live':'duel')+'-mobile-crew.png')});
    assert.deepEqual(errors,[]);
    console.log('Handbook & game OK',base?'Pages':'offline',crew.length,'crew,',total,'lines,',pictures,'screenshots, desktop + mobile');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
