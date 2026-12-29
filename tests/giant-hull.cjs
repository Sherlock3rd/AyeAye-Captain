'use strict';
// Check real leaks and injury assignment with the normal rescue AI enabled.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const dir=path.resolve(process.env.GIANT_OUT||'artifacts/giant-fish/hull');
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const errors=[],report={};
 try{
  for(const plan of ['chase','no-repel','solid','leaking']){
   const page=await browser.newPage({viewport:{width:1280,height:800},offline:true});
   page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack.slice(0,550))});
   await page.addInitScript(()=>{const loop=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='loop'?0:loop(f)});
   const url=pathToFileURL(path.resolve('decks.html'));url.search='sandbox=1&giant=1&seed=171';
   await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
   await page.waitForFunction(()=>window.DeckDemo&&!DeckLoading.opening,null,{timeout:150000});
   const advance=async(t)=>page.evaluate(t=>{
    const d=DeckDemo,g=d.giant,k=g.state;
    if(window.fail&&g.firing()&&k.attack?.result==='closing'&&!k.attack.locked)
     g.selectAmmo(k.attack.ammo==='chain'?'fireball':'chain');
    d.advance(t);
    return {at:k.elapsed,phase:k.phase,spent:k.spent,progress:k.evaded,order:k.wasEvading,wins:k.wins,sinking:d.flood.sinking,attacks:k.attacks,side:k.side,bites:k.bites,collisions:k.collisions,move:d.sailing.travel,kraken:d.kraken.state.phase,
     hp:d.modules.filter(m=>m.grade&&!m.patched).length,flood:d.flood.total,sink:d.flood.sink,dead:d.flood.sunk,patients:d.rescue.tasks.filter(t=>t.injured).length,
     weather:d.sailing.giantWeather,water:d.flood.water,result:k.result,burned:k.burned,landings:k.landings,logs:k.history.slice(-4)};
   },t);
   const capture=async name=>page.screenshot({path:path.join(dir,'hull-'+plan+'-'+name+'.png')});
   let status=await advance(0),steps=[];
   if(plan==='leaking')await page.evaluate(()=>{const d=DeckDemo;d.flood.water.fill(.61);d.flood.total=.61;});
   if(plan==='chase'||plan==='leaking'){
    if(plan==='chase'){
     await page.locator('[data-shell=fireball]').click();
     await advance(15.61);
    }
    await page.locator('#giant-evade').click();
   }else if(plan==='no-repel')await page.evaluate(()=>{window.fail=true});
   let count=0,founder=false;
   for(let n=0;n<111;n++){
    const dt=plan==='no-repel'||plan==='solid'?(n===0?2.9:status.phase==='founder'?2.4:.68):n===0?5.93:1.03;
    status=await advance(dt);
    steps.push(status);
    if(count!==status.bites.length||status.phase==='founder'&&!founder||status.result){
     count=status.bites.length;
     console.log(plan,status.at.toFixed(2),status.phase,'strikes',count,'injuries',status.patients,'flood',status.flood.toFixed(3),'holes',status.hp,'sink',status.sink.toFixed(2));
     if(count<5||status.result||status.phase==='founder')await capture(status.phase+'-'+n);
     if(status.phase==='founder')founder=true;
    }
    if(status.result||plan==='solid'&&count===3)break;
   }
   report[plan]=steps;await page.close();
  }
  for(const [plan,trace] of Object.entries(report)){
   const s=trace.at(-1);
   assert.equal(s.kraken,'idle');
   for(const h of s.bites){
    assert.ok(h.error<.001&&h.ingress>0&&h.after>h.before&&h.name&&h.casualty!=null,JSON.stringify(h));
   }
   if(plan==='chase'){
    assert.equal(s.result,'evaded');assert.equal(s.collisions,3);assert.equal(s.landings.length,1);assert.ok(s.landings[0].first);
    assert.ok(Math.abs(s.progress-20)<.01);assert.ok(s.flood>0&&s.patients>0);
    assert.equal(new Set(s.bites.map(h=>h.module)).size,3);assert.ok(s.bites.every(h=>h.kind==='pursuit'));
   }else if(plan==='solid'){
    assert.ok(s.bites.length>=2);
    assert.ok(s.bites.every(h=>['body','tail'].includes(h.kind)));
    assert.equal(s.attacks[0].result,'hit');assert.equal(s.attacks[1].result,'interrupted');
    assert.equal(s.attacks[2].result,'hit');assert.ok(s.wins>=1);assert.equal(s.burned,0);
    assert.equal(s.bites.length,s.attacks.filter(a=>a.result==='hit').length);
   }else{
    assert.equal(s.result,'sunk');assert.ok(s.dead);assert.equal(s.sink,1);
    if(plan==='leaking')assert.ok(s.collisions<3);
    else{
     assert.deepEqual(s.bites.map(h=>h.kind),['body','bite','tail']);
     assert.ok(s.bites[1].after<.64);assert.ok(trace.some(v=>v.sinking&&v.flood>=.64));
     assert.ok(s.bites.every((h,i)=>Math.abs(h.at-s.attacks[i].contact)<1e-5));
     assert.ok(trace.some(v=>v.phase==='founder'&&v.sink>0&&v.sink<1));
    }
   }
  }
  assert.deepEqual(errors,[]);
 }finally{fs.writeFileSync(path.join(dir,'damage.json'),JSON.stringify({report,errors},null,1));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
