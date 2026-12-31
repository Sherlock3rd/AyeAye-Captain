/* Close-range checks use the normal encounter simulations. GAME_URL also
   accepts a hosted game and leaves its version query intact. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const game=process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')).href;
const dir=path.resolve('artifacts',process.env.STANDBY_OUT||'standby');
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||
   (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),
   args:['--enable-unsafe-swiftshader']});
 const errors=[],results={};
 try{
  const p=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
  p.setDefaultTimeout(110000);
  p.on('pageerror',e=>errors.push(e.message.slice(0,150)));
  for(const scene of ['battle','giant','kraken']){
   const u=new URL(game);
   for(const [k,v] of Object.entries({sandbox:1,scene,seed:171}))u.searchParams.set(k,v);
   if(scene==='battle')u.searchParams.set('drill','crew');
   await p.goto(u.href,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.DeckDemo&&document.getElementById('game-loading').hidden);
   const shot=results[scene]=await p.evaluate(scene=>{
    const d=DeckDemo,o=d.orders,q=d.duel,t=d.rescue.tasks;
    if(!d.paused)document.querySelector(scene==='battle'?'#pause':'#'+scene+'-pause').click();
    const ammo=d.life.stock.ammo;
    const count=name=>{let n=0;d.world.root.traverseVisible(m=>{if(m.name===name)n++});return n};
    const state=()=>{
     const shots=scene==='battle'?q.musketFire:o.musketFire;
     const ids=shots.filter(z=>z.ours).map(z=>z.gunner);
     const gunners=scene==='giant'?d.giantCrew.state.stations:scene==='kraken'?d.krakenCrew.state.gunners:o.stations;
     return {ids,aiming:t.flatMap((v,i)=>v.rifleYaw!=null?[i]:[]),gunCrew:gunners.map(g=>g.id),
      phase:scene==='battle'?q.phase:d[scene].state.phase,
      hands:count('Crew musket'),flash:count('Musket flash'),blades:count('Boarding cutlass'),
      paid:ammo-d.life.stock.ammo,hits:d.kraken.state.hitCount,wins:d.giant.state.wins,
      jobs:t.map(v=>v.kind),injured:t.flatMap((v,i)=>v.injured?[i]:[])};
    };
    let sample=state();
    for(let i=0;i<165&&!sample.flash;i++){d.advance(.1);sample=state();}
    return sample;
   },scene);
   console.log(scene,JSON.stringify(shot));
   await p.screenshot({path:path.join(dir,scene+'.png')});
   assert.ok(shot.hands>0&&shot.flash>0&&shot.ids.length>0);
   assert.ok(shot.ids.every(id=>id!==6&&id!==7&&!shot.gunCrew.includes(id)));
   assert.equal(shot.blades,0);
   if(scene!=='battle')assert.equal(shot.paid,0);
   if(scene==='giant')assert.equal(shot.wins,0);
   if(scene==='kraken')assert.equal(shot.hits,0);
  }
  assert.deepEqual(errors,[]);
 }finally{
  fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify({results,errors},null,2));
  await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
