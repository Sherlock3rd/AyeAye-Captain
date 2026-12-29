/* The art in the guide must match the playable edition byte for byte.
 * Override both URLs to exercise a published pair of pages. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {createHash}=require('node:crypto');
const {chromium}=require('playwright');
const art=require('../illustrations.cjs');
const game=new URL(process.env.FTE_URL||pathToFileURL(path.resolve('decks.html')));
const guide=new URL(process.env.GALLERY_URL||pathToFileURL(path.resolve('docs/fte-design-v052.html')));
const prefix='artifacts/v052-gallery'+(guide.protocol.startsWith('http')?'-online':'');
const report={pictures:[],views:[],errors:[]};
fs.mkdirSync('artifacts',{recursive:true});

async function checkGame(page){
 game.searchParams.set('sandbox','1');
 await page.goto(game.href,{waitUntil:'domcontentloaded',timeout:180000});
 await page.waitForFunction(()=>window.DeckDemo);
 await page.locator('#game-loading').waitFor({state:'hidden',timeout:40000});
 const results=await page.evaluate(async()=>{
  const pictures=[];
  async function examine(key,url,person=false){
   const image=new Image();image.src=url;await image.decode();
   const bytes=await (await fetch(url)).arrayBuffer();
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
   const info={key,w:image.naturalWidth,h:image.naturalHeight,hash};
   if(person){
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    canvas.width=64;canvas.height=96;ctx.drawImage(image,0,0,64,96);
    const data=ctx.getImageData(0,0,64,96).data;
    let visible=0;for(let i=3;i<data.length;i+=4)if(data[i]>200)visible++;
    info.coverage=visible/(64*96);
    info.transparent=Array.from(data).filter((a,i)=>i%4===3&&a<8).length/(64*96);
   }
   pictures.push(info);
  }
  for(const [key,p] of Object.entries(DeckCinematicArt))await examine(key,p.src);
  for(const [key,url] of Object.entries(DeckPortArt))await examine(key,url);
  for(const [key,url] of Object.entries(DeckShipImages))await examine(key,url);
  for(const [id,key] of Object.entries(DeckCast))await examine(+id,DeckCharacterArt.urls[key],true);
  for(const key of ['captainStorm','helmStorm'])await examine(key,DeckCharacterArt.urls[key],true);
  await examine('escapePortrait',DeckCinematicArt.escapeCG.portraitSrc);
  return {pictures,crew:DeckDemo.sim.crew.map(p=>p.id),ids:Object.keys(DeckCast).map(Number)};
 });
 assert.deepEqual(results.crew,Array.from({length:16},(_,i)=>i));
 assert.deepEqual(results.ids,[...results.crew,100,101,102,103,104,105,106]);
 for(const p of results.pictures){
  let key;
  if(typeof p.key==='number'||p.key.endsWith('Storm')){
   key=art.cast[p.key]||p.key;
   assert.ok(p.w>=1000&&p.h>=1500&&Math.abs(p.w/p.h-2/3)<.035,JSON.stringify(p));
   assert.ok(p.coverage>.12&&p.coverage<.91&&p.transparent>.075,JSON.stringify(p));
  }else if(p.key==='escapePortrait'){
   key=p.key;assert.ok(p.w>=800&&p.h>=1600&&p.w/p.h<.6,JSON.stringify(p));
  }else{
   key=art.story[p.key]?.key||art.places[p.key]||art.vessels[p.key];
   assert.ok(p.w>=1280&&p.w/p.h>1.68&&p.w/p.h<1.86,JSON.stringify(p));
  }
  const file=art.image(key);
  const hash=createHash('sha256').update(Buffer.from(file.split(',')[1],'base64')).digest('hex');
  assert.equal(p.hash,hash,'wrong illustration for '+p.key);
 }
 assert.equal(results.pictures.length,43);
 assert.equal(new Set(results.pictures.map(p=>p.hash)).size,43,'no reused story or cast portraits');
 report.pictures=results.pictures;
}
async function checkGallery(page){
 guide.hash='gallery';
 await page.goto(guide.href,{waitUntil:'domcontentloaded',timeout:180000});
 await page.locator('#gallery').scrollIntoViewIfNeeded();
 const tiles=page.locator('.plate'),large=page.locator('#lightbox');
 assert.equal(await tiles.count(),43);
 const hashes=await tiles.evaluateAll(async items=>{
  const values=[];
  for(const tile of items){
   const image=tile.querySelector('img');
   // Below-the-fold lazy tiles can wait indefinitely until scrolled into view.
   image.loading='eager';
   await image.decode();
   if(+image.getAttribute('width')!==image.naturalWidth||+image.getAttribute('height')!==image.naturalHeight)throw Error('Wrong reserved size: '+image.alt);
   const data=await (await fetch(image.src)).arrayBuffer();
   values.push(Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join(''));
  }
  return values;
 });
 assert.deepEqual(hashes.slice(0,7),report.pictures.slice(0,7).map(p=>p.hash));
 assert.deepEqual(hashes.sort(),report.pictures.map(p=>p.hash).sort());
 const shot=key=>page.screenshot({path:prefix+'-'+key+'.png'});
 async function inspect(index){
  await large.waitFor({state:'visible'});
  const detail=await large.evaluate(async(el,index)=>{
   const image=el.querySelector('img'),tile=document.querySelectorAll('.plate')[index];
   await image.decode();
   const fits=e=>{
    const r=e.getBoundingClientRect();
    return r.width>0&&r.height>0&&r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1;
   };
   return {index,width:innerWidth,height:innerHeight,alt:image.alt,
    matches:image.src===tile.querySelector('img').src&&el.querySelector('p').textContent.includes(tile.querySelector('b').textContent),
    fits:[el,image,...el.querySelectorAll('p,button')].every(fits)&&el.scrollHeight<=el.clientHeight+1};
  },index);
  assert.ok(detail.matches&&detail.alt&&detail.fits,JSON.stringify(detail));
  report.views.push(detail);
 }
 for(const [width,height] of [[1440,900],[390,844],[320,568],[844,390]]){
  await page.setViewportSize({width,height});
  await page.evaluate(async()=>{
   document.getElementById('gallery').scrollIntoView();
   await Promise.all([...document.querySelectorAll('.narrative img')].map(i=>{i.loading='eager';return i.decode()}));
  });
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'gallery overflow '+width);
  await shot('scenes-'+width);
  await tiles.first().click();await inspect(0);
  await page.keyboard.press('ArrowLeft');await inspect(hashes.length-1);
  await page.locator('#next').click();await inspect(0);
  await page.keyboard.press('ArrowRight');await inspect(1);
  await page.keyboard.press('Escape');await large.waitFor({state:'hidden'});
  await tiles.nth(6).click();await inspect(6);await shot('galley-'+width);
  await page.locator('#close').click();await large.waitFor({state:'hidden'});
  await tiles.nth(4).click();await inspect(4);await shot('reunion-'+width);
  await page.locator('#prev').click();await inspect(3);
  await page.locator('#close').click();await large.waitFor({state:'hidden'});
  await page.evaluate(async()=>{
   document.getElementById('cast').scrollIntoView();
   await Promise.all([...document.querySelectorAll('.portraits img')].slice(0,8).map(i=>{i.loading='eager';return i.decode()}));
  });
  if(width===1440||width===390)await shot('crew-'+width);
  await tiles.nth(42).click();await inspect(42);await shot('squall-'+width);
  await page.keyboard.press('Escape');await large.waitFor({state:'hidden'});
  await tiles.nth(25).click();await inspect(25);await shot('carpenter-'+width);
  await page.keyboard.press('Escape');await large.waitFor({state:'hidden'});
 }
}

(async()=>{
 const executable=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(executable)?executable:undefined,args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 page.on('pageerror',e=>report.errors.push(e.message));
 page.setDefaultTimeout(30000);
 try{
  await checkGame(page);
  await checkGallery(page);
  assert.deepEqual(report.errors,[]);report.ok=true;
  console.log(JSON.stringify({ok:true,pictures:report.pictures.length,views:report.views.length}));
 }catch(e){
  report.failure=e.stack;
  await page.screenshot({path:prefix+'-failure.png'}).catch(()=>{});
  throw e;
 }finally{
  fs.writeFileSync(prefix+'.json',JSON.stringify(report,null,2));
  await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
