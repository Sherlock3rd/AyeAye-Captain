const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
const {chromium}=require('playwright');
const fs=require('node:fs');
const out=path.resolve('artifacts',process.env.GAME_URL?'orders-live':'orders-local');
fs.mkdirSync(out,{recursive:true});

const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')));
for(const [k,v] of Object.entries({sandbox:1,scene:'route',origin:'a',seed:35}))url.searchParams.set(k,v);

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const errors=[];
 try{
  for(const touch of [true,false]){
   const sizes=touch?[[390,844],[844,390],[320,568],[568,320]]:[[1440,900]];
   const p=await browser.newPage({hasTouch:touch,isMobile:touch,viewport:{width:sizes[0][0],height:sizes[0][1]}});
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
   await p.waitForFunction(()=>window.DeckDemo&&!DeckLoading.opening,null,{timeout:60000});
   const press=s=>touch?p.locator(s).tap():p.locator(s).click();
   const layers=p.locator('#layers'),toggle=p.locator('#helm-toggle');
   for(const [width,height] of sizes){
    await p.setViewportSize({width,height});
    await layers.waitFor({state:'visible'});
    await press('#layers [data-view="0"]');
    assert.equal(await p.evaluate(()=>DeckDemo.mode),'0');
    await press('#helm-toggle');
    assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    assert.ok(await p.locator('#helm-menu').isVisible());
    assert.equal(await layers.isVisible(),!touch,`layer controls during orders at ${width}x${height}`);
    await p.screenshot({path:path.join(out,'commands-'+width+'.png')});
    await press('#helm-toggle');
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    assert.ok(await layers.isVisible());
    assert.equal(await p.evaluate(()=>DeckDemo.mode),'0');
    await p.screenshot({path:path.join(out,'restored-'+width+'.png')});
    await press('#layers [data-view="ship"]');
    assert.equal(await p.evaluate(()=>DeckDemo.mode),'ship');
    console.log('PASS',width,height,'layer controls and commands');
   }
   await p.close();
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
