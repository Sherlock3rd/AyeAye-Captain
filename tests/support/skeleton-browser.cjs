/* Deterministic rehearsal. Only hold the game's animation callback. All
   orders still pass through the live HUD, simulation and Three renderer. */
const {chromium}=require('playwright');
const path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
async function rehearsal(viewport={width:1440,height:900}){
 const exe=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(exe)?exe:undefined,args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport}),errors=[];
 page.setDefaultTimeout(60000);
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,500));console.error(errors.at(-1))}});
 await page.addInitScript(()=>{
  const raf=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=callback=>callback.name==='loop'?(window.rehearseFrame=callback,0):raf(callback);
  window.runTo=(t,real=false)=>{
   const d=window.DeckDemo;
   if(!window.rehearseClock)window.rehearseFrame(window.rehearseClock=performance.now());
   for(let i=0;i<120&&d.duel.active&&!d.duel.result&&d.duel.elapsed<t-.0001;i++){
    const before=d.duel.elapsed;
    if(real||before<1.75||d.cameraDirector.transitioning){
     window.rehearseFrame(window.rehearseClock+=Math.min(.1,t-before)*1000);
    }else d.advance(t-before);
    if(d.duel.elapsed<before+.000001)break;
   }
  };
 });
 async function open(scene='skeleton',extra={}){
  const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
  url.search=new URLSearchParams({...Object.fromEntries(url.searchParams),sandbox:'1',scene,seed:'171',...extra});
  await page.goto(url.href,{timeout:180000,waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.DeckDemo&&window.rehearseFrame,null,{timeout:90000});
  await page.locator('#game-loading').waitFor({state:'hidden',timeout:90000});
  await page.evaluate(()=>window.rehearseFrame(window.rehearseClock=performance.now()));
 }
 const command=async name=>{
  const choice=page.locator('[data-order="'+name+'"]').first();
  if(!await choice.isVisible())await page.locator('#helm-toggle').click();
  await choice.click();
 };
 return {browser,page,errors,open,command,to:(t,real=false)=>page.evaluate(([t,r])=>runTo(t,r),[t,real])};
}
module.exports={rehearsal};
