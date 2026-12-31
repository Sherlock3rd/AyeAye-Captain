/* Compare normal onboard fires after real shipyard purchases. Only the
   automatic rescue brigade is paused for the timed damage measurements. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const out='artifacts/refit-fire',base=process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')).href;
fs.mkdirSync(out,{recursive:true});
const report={errors:[],runs:[]};
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true});
 p.on('pageerror',e=>report.errors.push(e.message));p.setDefaultTimeout(60000);
 const l=s=>p.locator(s),tap=s=>l(s).tap(),shot=name=>p.screenshot({path:path.join(out,name+'.png')});
 try{
  for(const level of [0,3,6]){
   const query='?sandbox=1&scene=refit&seed=327&place='+(level?'fire':'early');
   await p.goto(new URL(query,base).href,{waitUntil:'domcontentloaded',timeout:120000});
   await l('#game-loading').waitFor({state:'hidden',timeout:120000});
   await l('#refit-detail').waitFor();
   if(!level)await tap('[data-refit-key=fire]');
   assert.equal(await l('#refit-detail').getAttribute('data-refit-detail'),'fire');
   if(level===6)for(let n=3;n<6;n++)await tap('#refit-upgrade');
   const rates=await p.evaluate(()=>[DeckDemo.ports.state.upgrades.fire,DeckDemo.damage.fireGuard,DeckDemo.damage.burnGuard]);
   assert.deepEqual(rates,[level,6*level/100,8*level/100]);
   await tap('#port-close');
   // The free-route yard is at anchor. The crew never went ashore here.
   await l('[data-order=weigh]').evaluate(b=>b.click());
   const spread=8/(1-rates[1]),hole=12/(1-rates[2]),across=16/(1-rates[1]);
   const moments=[...new Set([spread-.02,spread+.02,hole-.02,hole+.02,across-.02,across+.02,12.1])].sort((a,b)=>a-b);
   const result=await p.evaluate(times=>{
    const d=DeckDemo;d.life.scale=0;d.routine.fallChance=d.routine.illnessChance=0;
    d.advance(105);
    if(d.ports.state.docked||d.sailing.anchored||d.ports.shipyard())throw Error('still at the yard');
    d.rescue.enabled=false;
    document.getElementById('ignite').click();
    let prior=0;
    const snapshot=()=>({fires:d.damage.fires,cracks:d.damage.cracks,breaches:d.damage.breaches,
     cost:d.damage.repairCost,grades:d.modules.filter(m=>m.grade).map(m=>[m.side,m.section,m.band,m.grade,m.burned])});
    const data=times.map(t=>{
     d.advance(t-prior);prior=t;
     return {t,...snapshot()};
    });
    document.getElementById('douse').click();
    const out=snapshot();
    d.advance(20);
    return {data,out,after:snapshot(),saved:d.checkpoint.available};
   },moments);
   report.runs.push({level,spread,hole,across,...result});
   for(const s of result.data){
    // At the second spread both the original and its child ignite a dry neighbor.
    assert.equal(s.fires,1+Number(s.t>=spread)+2*Number(s.t>=across),JSON.stringify(s));
    assert.equal(s.breaches,Number(s.t>=hole),JSON.stringify(s));
    assert.equal(s.cracks,0,JSON.stringify(s));
    assert.equal(s.cost,12*s.fires+6*s.cracks+24*s.breaches);
    assert.deepEqual(s.grades,s.t>=hole?[[1,3,0,2,true]]:[]);
   }
   assert.equal(result.out.fires,0);assert.equal(result.out.cost,24);
   assert.deepEqual(result.out,result.after);assert.equal(result.saved,false);
   assert.deepEqual(report.errors,[]);
   console.log('PASS fire level',level,'first spread',spread,'breach',hole,'second spread',across,'extinguished, no heat or duplicate charges');
  }
 }catch(e){await shot('failure').catch(()=>{});throw e}
 finally{fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
