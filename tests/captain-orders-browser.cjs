/* Exercise the actual English calls and WebAudio playback on a fresh profile.
 * No changes to system volume or the user's own save. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=new URL(process.env.GAME_URL||require('node:url').pathToFileURL(require('node:path').resolve('decks.html')));
url.searchParams.set('sandbox','1');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.addInitScript(()=>{
   window.played=[];window.tts=0;
   if(window.speechSynthesis)window.speechSynthesis.speak=()=>window.tts++;
   const start=AudioBufferSourceNode.prototype.start;
   AudioBufferSourceNode.prototype.start=function(...args){
    if(this.buffer?.duration>30&&args.length===3){
     const cue=Object.keys(DeckCaptainOrders.cues).find(key=>{const [a,b]=DeckCaptainOrders.cues[key];return a===args[1]&&b===args[2];});
     // The long sea-effects bank also uses offset/duration playback.
     if(!cue)return start.apply(this,args);
     const row={cue,start:this.context.currentTime,offset:args[1],length:args[2],duration:this.buffer.duration};
     this.addEventListener('ended',()=>row.end=this.context.currentTime);window.played.push(row);
    }
    return start.apply(this,args);
   };
  });
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
  await page.waitForFunction(()=>window.DeckDemo&&!DeckLoading.opening,null,{timeout:120000});
  const tick=n=>page.evaluate(n=>DeckDemo.advance(n),n);
  await page.evaluate(()=>{const d=DeckDemo;d.life.scale=0;d.routine.meeting.phase='done';d.voyage.chance=0;d.routine.illnessChance=d.routine.fallChance=0;});
  await page.locator('#shore-recall').click();await page.waitForFunction(()=>DeckAudio.state.voiceAvailable&&window.played.length);
  assert.equal(await page.evaluate(()=>DeckAudio.state.lastCall),'aboard');
  await tick(100);await page.waitForFunction(()=>DeckAudio.state.lastCall==='weigh');
  await page.waitForFunction(()=>!DeckAudio.state.speaking);
  assert.ok(await page.evaluate(()=>played.length===2&&played[0].end<=played[1].start+.02));
  assert.deepEqual(await page.evaluate(()=>played.map(row=>row.cue)),['aboard','weigh']);
  await page.locator('#harbor-badge').click();await page.locator('[data-route="fishing"]').click();
  // This is an isolated audio check. A live first-encounter lesson would
  // pause the voice queue while the test checks the order cues.
  // Boss encounters have a separate ammunition UI and can preempt the captain with lookout calls.
  await page.evaluate(()=>{
   const r=DeckDemo.journal.passage;
   Object.assign(r.state.leg,{spawned:r.active().enemies,giant:false,kraken:false});
   for(const ship of DeckDemo.voyage.ships)ship.status='resolved';
  });
  await tick(95);
  await page.evaluate(()=>{if(!document.querySelector('#morning-box').hidden)document.querySelector('#morning-close').click();});
  const orders=['sail0','sail50','sail100','anchor','weigh','ready','fireball','chain','solid','volley'];
  // End chart guidance before testing orders, so its automatic arrival furl
  // cannot race a manual command in the ship's normal spoken order queue.
  await page.evaluate(()=>{
   DeckDemo.journal.cancel();
   // A guard already posted on the route can interrupt the meeting even
   // with random spawns disabled. Keep the exercise outside its patrol.
   for(const ship of DeckDemo.voyage.ships)ship.status='resolved';
  });
  const verify=async(selector,key)=>{
   const got=await page.evaluate(selector=>{
    const b=document.querySelector(selector);
    if(!b||b.disabled)throw Error('Order unavailable: '+selector);
    DeckAudio.silence();
    const before=played.length;
    b.click();DeckDemo.advance(.1);
    return {last:DeckAudio.state.lastCall,clips:played.slice(before).map(row=>row.cue)};
   },selector);
   assert.deepEqual(got,{last:key,clips:[key]},selector);
  };
  for(const key of orders){
   await verify('[data-order="'+key+'"]',key);
   await tick(key==='solid'?60:key==='ready'?18:key==='anchor'?1.5:10);
  }
  // The stand-down button was retired. Exercise its cue via the normal voice queue
  // and let the crew leave battle stations before calling the meeting.
  await page.evaluate(()=>{DeckAudio.silence();DeckDemo.orders.queue.push('standDown')});
  await tick(12);
  assert.equal(await page.evaluate(()=>DeckDemo.orders.battle),false);
  for(const [id,key]of [['[data-lighting="on"]','lightsOn'],['[data-lighting="off"]','lightsOff'],['#pilot','helm'],['#handover','handover'],['#debug-meeting','meeting']]){
   await verify(id,key);await tick(.15);
  }
  const check=await page.evaluate(()=>{
   const expected=Object.values(DeckCaptainOrders.cues);
   return {calls:expected.length,all:expected.every(([a,b])=>played.some(s=>s.offset===a&&s.length===b&&s.duration>=a+b)),tts,errors:DeckAudio.state.errors};
  });
  assert.deepEqual(check,{calls:17,all:true,tts:0,errors:[]});
  await page.locator('#audio-toggle').click();await page.locator('#music-mute').click();
  assert.ok(await page.evaluate(()=>!DeckAudio.state.enabled&&!DeckAudio.state.speaking&&!DeckAudio.command('ready')));
  assert.deepEqual(errors,[]);console.log(JSON.stringify(check));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
