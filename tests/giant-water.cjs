'use strict';
// Play the same approach against the normal water simulation. Vary only
// starting condition or pump equipment. Never make the sinking decision.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const url=pathToFileURL(path.resolve('decks.html')),browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const errors=[],out=[],dir=path.resolve(process.env.GIANT_OUT||'artifacts/giant-fish/water');fs.mkdirSync(dir,{recursive:true});
 const trials=process.env.PROBE?JSON.parse(process.env.PROBE):[['voyage',0,0],['practice',0,0],['voyage',.34,0],['voyage',0,3],['recover',0,0],['escape',0,0]];
 try{
  const page=await browser.newPage({viewport:{width:1024,height:684},offline:true});
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack.slice(0,448))});
  await page.addInitScript(()=>{const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='loop'?0:raf(f)});
  page.setDefaultTimeout(160000);
  for(const row of trials){
   const [mode,start,bonus,volume,seed=171]=row;
   url.search='sandbox=1&giant='+(mode==='practice'?'1':'voyage')+'&seed='+seed;
   await page.goto(url.href,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.DeckDemo&&!DeckLoading.opening);
   const result=await page.evaluate(([mode,start,bonus,volume,seed])=>{
    const d=DeckDemo,g=d.giant,k=g.state,f=d.flood;
    for(let i=0;i<150&&!k.active;i++)d.advance(.11);
    if(!k.active)throw Error('no encounter');
    if(start){f.water.fill(start);f.total=start;}
    if(bonus)f.pumpBonus=bonus*.2;
    if(volume!=null)DeckGiant.surge.tail=DeckGiant.surge.body=DeckGiant.surge.bite=volume;
    const config={...DeckGiant.surge};
    if(mode==='escape')g.evade();
    const samples=[];let max=0,fail=null,just=0,contact=0;
    for(let n=0;n<580&&k.phase!=='lost'&&k.active;n++){
     const a=k.attack;
     if(g.firing()&&a?.result==='closing'&&!a.locked&&k.elapsed-a.at>.46)
      g.selectAmmo(mode==='recover'&&k.bites.length>=2?a.ammo:a.ammo==='chain'?'fireball':'chain');
     if(mode==='recover'&&k.phase==='window')g.ram();
     d.advance(.24);
     max=Math.max(f.total,max);
     if(f.sinking&&fail==null)fail={at:k.elapsed,total:f.total,bites:k.bites.length};
     if(contact!==k.bites.length||k.elapsed>=just||f.sinking){
      samples.push({t:k.elapsed,phase:k.phase,flood:f.total,holes:d.modules.filter(m=>m.grade===2&&!m.patched).length,patients:k.patients,rate:f.rate,water:[...f.water],pump:f.pumpBonus});
      just=k.elapsed+1;contact=k.bites.length;
     }
    }
    return {mode,start,bonus,seed,config,ship:d.sailing.shipId||d.ships.current().id,fail,result:k.result,post:f.total,max,samples,strikes:k.bites,spent:k.spent};
   },[mode,start,bonus,volume,seed]);
   out.push(result);
   console.log(JSON.stringify(row),result.ship,result.result,result.fail?.bites,result.fail?.at.toFixed(2),result.strikes.map(h=>[+h.at.toFixed(2),+h.before.toFixed(3),+h.after.toFixed(3)]),+result.post.toFixed(3));
   fs.writeFileSync(path.join(dir,'water-balance.json'),JSON.stringify({out,errors},null,1));
  }
  if(!process.env.PROBE){
   for(const r of out){
    if(r.mode==='recover'){assert.equal(r.strikes.length,2);assert.equal(r.result,'defeated');continue;}
    if(r.mode==='escape'){assert.equal(r.strikes.length,3);assert.equal(r.result,'evaded');continue;}
    assert.equal(r.result,'sunk');assert.ok(r.fail.total>=.64);
    if(!r.start&&!r.bonus)assert.equal(r.fail.bites,3);
    if(r.start)assert.ok(r.fail.bites<3);
    if(r.bonus)assert.ok(r.fail.bites>=3);
   }
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
