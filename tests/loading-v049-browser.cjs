/* Run after npm run build:pages. Check decoded artwork, then withhold all
   opening artwork until the player can interact. No ship, crew or simulation mocks. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..','artifacts'),live=process.env.GAME_URL;
const files=live?null:new Set(JSON.parse(fs.readFileSync(path.join(root,'pages-files.json'),'utf8')));
const base=new URL(live||'http://127.0.0.1:34129/');
const exe=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(exe)?exe:undefined,args:['--enable-unsafe-swiftshader']});
 const report={cases:[],errors:[]};
 try {
  for(const delay of [false,true])for(const sandbox of [true,false]) {
   const page=await browser.newPage({viewport:{width:1360,height:820}});
   const url=new URL(base);
   if(sandbox)url.searchParams.set('sandbox','1');
   const requests=new Set();let release,held=delay;
   const gate=new Promise(resolve=>{release=()=>{held=false;resolve()}});
   page.on('pageerror',e=>report.errors.push(e.message));
   await page.route('**/*',async r=>{
    const request=new URL(r.request().url());
    if(request.origin!==base.origin)return r.abort();
    const file=request.pathname.slice(base.pathname.lastIndexOf('/')+1)||'index.html';
    if(/\.webp$/.test(file)&&held){requests.add(file);await gate}
    if(live)return r.continue();
    if(!files.has(file))return r.abort();
    return r.fulfill({path:path.join(root,'pages',file)});
   });
   try {
    await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
    if(!sandbox){
     await page.locator('#deck-title[data-ready=true]').waitFor();
     if(await page.locator('#welcome-confirm').isVisible())await page.locator('#welcome-confirm').click();
     await page.locator('#deck-title[data-ready=true] #title-new').click();
     if(delay)await page.locator('input[name=gender][value=female]').check();
     await page.locator('#title-confirm').click();
    }
    await page.waitForFunction(()=>window.DeckDemo?.stats.triangles>0);
    const started=Date.now();
    if(sandbox&&!delay){
     const image=await page.waitForFunction(()=>{
      const img=document.querySelector('#game-loading img'),b=img.getBoundingClientRect();
      return img.complete&&img.naturalWidth>0&&b.width>0&&b.height>0&&
       img.getAttribute('src')===window.DeckShipImages[DeckDemo.ships.state.current]&&
       getComputedStyle(img).visibility==='visible'&&!document.getElementById('game-loading').hidden&&
       {id:img.dataset.loadingShip,width:img.naturalWidth,height:img.naturalHeight};
     },null,{timeout:8000});
     const cover=await image.jsonValue();
     assert.equal(cover.id,'nemesis');
     assert.ok(cover.width>=800&&cover.height>=600);
     await page.screenshot({path:path.join(root,'v050-cover-'+cover.id+(live?'-online':'')+'.png')});
    }
    await page.locator('#game-loading').waitFor({state:'hidden',timeout:8500});
    const afterReady=Date.now()-started;
    if(delay)assert.ok(requests.size>=(sandbox?1:2),'must withhold the actual illustration');
    assert.equal(held,delay);
    if(sandbox) {
     assert.ok(await page.locator('#shore-ship-overview').isHidden());
     await page.locator('#shore-crew-overview').click({timeout:5000});
     assert.ok(await page.locator('#crew-results [data-person]').count()>0);
     await page.locator('#routine-panel .management-header button').click();
    }else{
     assert.equal(await page.evaluate(()=>DeckDemo.ships.state.current),'cutter2');
     assert.ok(await page.locator('#debug-toggle').isVisible());
     assert.ok(await page.evaluate(()=>!document.querySelector('#game-loading img').hasAttribute('src')&&DeckDemo.fte.state.stage==='intro'&&!document.querySelector('dialog[open]')));
    }
    const stalled=requests.size;release();
    await page.evaluate(async sandbox=>{
     if(sandbox)await document.querySelector('#game-loading img').decode();
     else await Promise.all([DeckCharacterArt.entry(6).key,'helm'].map(key=>{const img=new Image();img.src=DeckCharacterArt.urls[key];return img.decode()}));
    },sandbox);
    assert.equal(await page.locator('#game-loading').isVisible(),false);
    report.cases.push({delay,mode:sandbox?'sandbox':'prologue',stalled,afterReady});
   }finally{release();await page.close()}
  }
  assert.deepEqual(report.errors,[]);report.ok=true;
 }finally{
  fs.writeFileSync(path.join(root,'v050-loading'+(live?'-online':'')+'.json'),JSON.stringify(report,null,2));
  await browser.close();
 }
 console.log(report);
})().catch(e=>{console.error(e);process.exitCode=1});
