const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const entry=process.env.DEMO_URL||require('url').pathToFileURL(path.resolve('decks.html')).href;
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const errors=[],url=new URL(entry);
 for(const [key,value] of Object.entries({sandbox:1,scene:'route',seed:327}))url.searchParams.set(key,value);
 fs.mkdirSync('artifacts',{recursive:true});
 try{
  for(const [width,height,kind,enemy] of [[1100,680,'piano','kraken'],[390,844,'violin','giant'],[844,390,'guitar','']]){
   const p=await browser.newPage({viewport:{width,height},hasTouch:width<1000});
   p.setDefaultTimeout(65000);
   p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,140));});
   const click=selector=>p.locator(selector)[width<1000?'tap':'click']();
   const shot=label=>p.screenshot({path:'artifacts/music-'+width+'-'+label+'.png'});
   const data=()=>p.evaluate(()=>{const d=DeckDemo,m=d.music,s=m.state,c=d.sim.crew[s.id];return {id:s.id,name:c?.name,title:s.title,phase:s.phase,level:m.player.levels,progress:m.player.progress(),task:d.rescue.tasks[s.id]?.kind,station:c&&[c.x,c.z],boss:s.boss};});
   await p.goto(url.href);await p.waitForFunction(()=>!!window.DeckDemo);await p.locator('#game-loading').waitFor({state:'hidden'});
   await click('#audio-toggle');
   await p.waitForFunction(()=>DeckAudio.ready);
   assert.deepEqual((await data()).level,[0,0]);
   const pick=kind==='piano'?'piano':kind==='violin'?'violin-cove':'guitar-tide';
   const sheet=p.locator('[data-score='+kind+']');
   assert.equal(await sheet.inputValue(),pick);
   assert.equal(await sheet.locator('option').count(),kind==='piano'?4:2);
   assert.ok(await p.locator('#music-panel').evaluate(el=>el.scrollWidth<=el.clientWidth));
   await click('[data-play='+kind+']');
   await p.waitForFunction(()=>DeckDemo.music.state.id!==null);
   await p.evaluate(()=>DeckDemo.advance(13));
   await p.waitForFunction(()=>DeckDemo.music.player.levels[0]>0&&DeckDemo.music.player.progress()>0);
   const first=await data();console.log(width,kind,first);
   assert.equal(first.title,{violin:'月湾小舞曲',guitar:'潮落以后',piano:'舷窗晨光'}[kind]);
   assert.equal(first.task,'recital');assert.ok(![6,7].includes(first.id));
   assert.deepEqual(first.station,await p.evaluate(k=>{const t=DeckInstruments.stations[k];return [t.x,t.z]},kind));
   assert.ok(await p.evaluate(()=>{const r=document.querySelector('#music-panel').getBoundingClientRect();return r.x>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1}));
   await shot('menu');await click('#music-find');await p.waitForTimeout(600);await shot('stage');
   // Playback alone is insufficient: every musician now uses the detailed
   // rig, so the previous officer filter could silently leave props racked.
   await p.waitForFunction(({kind,id})=>{
    const scene=DeckDemo.world.root,label=DeckCrewShapes.profile(id).label;
    const actor=scene.getObjectByName(label+' · body')?.parent.parent;
    if(!actor?.visible)return false;
    if(kind==='piano'){
     const keys=scene.getObjectByName('Piano keys');
     return keys.instanceMatrix.array.some((v,i)=>i%16===13&&v<8.6);
    }
    const held=kind==='guitar'?['Guitar','Strumming arm']:['Violin','Bow'];
    return held.every(name=>actor.getObjectByName(name)?.visible);
   },{kind,id:first.id});
   if(enemy){
    assert.ok(await p.evaluate(k=>DeckDemo[k].start({practice:true}),enemy));
    await p.waitForFunction(()=>DeckDemo.music.player.levels[1]>.1&&DeckDemo.music.player.levels[0]===0);
    await p.evaluate(()=>DeckDemo.advance(4));const fight=await data();console.log('fight',enemy,fight);
    assert.equal(fight.id,first.id);assert.equal(fight.task,'recital');assert.equal(fight.boss,true);
    assert.equal(await p.evaluate(()=>!!DeckDemo.sim.crew[DeckDemo.music.state.id].captainOrder),false);
    await shot('fight');await click('#audio-toggle');
    if(enemy==='kraken'){
     await p.evaluate(()=>DeckDemo.kraken.stop('skipped'));
     await p.waitForFunction(()=>DeckDemo.music.player.levels[0]>0&&DeckDemo.music.player.levels[1]===0);
     assert.ok((await data()).progress>=first.progress);
     await p.waitForFunction(()=>DeckDemo.music.state.completed===1);
     assert.ok(['playing','walking'].includes((await data()).phase));console.log('full song ended and next performance assigned');
    }
   }else await click('#audio-toggle');
   await click('#music-stop');await p.waitForFunction(()=>DeckDemo.music.state.id===null);
   assert.deepEqual((await data()).level,[0,0]);
   await p.waitForFunction(()=>{
    const root=DeckDemo.world.root;
    return !root.getObjectByName('Strumming arm')&&
     ['Violin','Guitar','Bow'].every(name=>root.getObjectByName(name)?.parent.name==='Cabin concert');
   });
   assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('ayeaye.recital.v1'))),{piano:false,violin:false,guitar:false});
   await click('#music-mute');assert.equal(await p.evaluate(()=>DeckAudio.state.enabled),false);
   assert.deepEqual(await p.evaluate(()=>DeckAudio.state.errors),[]);
   await p.close();
  }
  assert.deepEqual(errors,[]);console.log('recital-browser OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
