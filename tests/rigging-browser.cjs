/* Exercise the real helm and order queue. Inspect decoded work loops in
 * the Web Audio graph without changing the user's save or output level. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
url.searchParams.set('sandbox','1');url.searchParams.set('scene','route');
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(chrome)?chrome:undefined,args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1100,height:735}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const wait=fn=>page.waitForFunction(fn,undefined,{timeout:40000});
 const order=key=>page.evaluate(key=>{
  const b=document.querySelector('[data-order="'+key+'"]');
  if(!b||b.disabled)throw Error('Order unavailable: '+key);
  b.click();
 },key);
 const read=()=>page.evaluate(()=>{
  const d=DeckDemo,a=DeckAudio.state,s=d.sailing;
  return {t:s.time,ship:s.shipId,owner:d.steering.owner,helm:d.steering.rudder,heading:s.heading,
   sail:s.sail,target:s.targetSail,anchor:d.orders.anchor,anchored:s.anchored,
   paused:d.paused,calls:a.calls,counts:a.ocean.counts,motion:Object.keys(a.ocean.motion),
   active:work.filter(q=>!q.ended).map(q=>q.key),errors:a.errors};
 });
 try{
  await page.addInitScript(()=>{
   window.work=[];
   const start=AudioBufferSourceNode.prototype.start,connect=AudioNode.prototype.connect,gains=new WeakMap();
   AudioNode.prototype.connect=function(node,...rest){
    if(this instanceof AudioBufferSourceNode&&node instanceof GainNode)gains.set(this,node);
    return connect.call(this,node,...rest);
   };
   AudioBufferSourceNode.prototype.start=function(...args){
    if(this.loop&&this.buffer&&window.DeckSeaAudio){
     const key=Object.keys(DeckSeaAudio.cues.motion).find(k=>DeckSeaAudio.cues.motion[k][0]===this.loopStart);
     if(key){
      const {sampleRate:r}=this.buffer,a=this.buffer.getChannelData(0);
      const from=Math.round(this.loopStart*r),to=Math.round(this.loopEnd*r);
      let delta=0;
      for(let j=0;j<60;j++)delta=Math.max(delta,Math.abs(a[from+j]-a[to+j]));
      const q={key,delta,when:this.context.currentTime,peak:0};
      work.push(q);
      const gain=gains.get(this),meter=this.context.createAnalyser();
      meter.fftSize=4096;gain.connect(meter);
      const buf=new Float32Array(meter.fftSize);
      const id=setInterval(()=>{
       meter.getFloatTimeDomainData(buf);
       for(const value of buf)q.peak=Math.max(q.peak,Math.abs(value));
      },20);
      this.addEventListener('ended',()=>{clearInterval(id);q.ended=this.context.currentTime;meter.disconnect()});
     }
    }
    return start.apply(this,args);
   };
  });
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
  await wait(()=>window.DeckDemo&&!DeckLoading.opening);
  await page.keyboard.press('Shift');
  await wait(()=>DeckAudio.ready&&DeckAudio.state.ocean?.events&&DeckAudio.state.ocean.beds);
  await page.evaluate(()=>{
   const d=DeckDemo,r=d.journal.passage;
   if(r.state.leg)Object.assign(r.state.leg,{spawned:r.active().enemies,giant:false,kraken:false});
   d.journal.cancel();d.life.scale=0;d.routine.meeting.phase='done';
   d.routine.illnessChance=d.routine.fallChance=d.voyage.chance=0;
   if(d.paused)document.getElementById('pause').click();
   DeckAudio.setEnabled(true);DeckAudio.setVolume(1);
  });
  if(!await page.evaluate(()=>DeckDemo.steering.engaged))await page.keyboard.press('g');
  await wait(()=>DeckDemo.steering.engaged);
  await page.evaluate(()=>{work.length=0});
  const before=await read();
  await page.keyboard.down('d');
  await wait(()=>DeckDemo.steering.rudder>34.99&&DeckAudio.state.ocean.counts.wheelStop);
  await wait(()=>!work.some(q=>q.key==='wheel'&&!q.ended));
  const held=await read();
  assert.ok(!held.motion.includes('wheel'));
  assert.equal(held.counts.wheelStop,(before.counts.wheelStop||0)+1);
  await page.keyboard.up('d');
  await wait(()=>DeckDemo.steering.rudder===0&&DeckAudio.state.ocean.counts.wheelCenter);
  const coast=await read();
  assert.notEqual(held.heading,coast.heading);
  assert.equal(coast.counts.wheelCenter,(held.counts.wheelCenter||0)+1);
  await page.keyboard.down('a');
  await wait(()=>DeckDemo.steering.rudder< -34.99);
  await page.keyboard.up('a');
  await wait(()=>DeckDemo.steering.rudder===0&&DeckAudio.state.ocean.counts.wheelCenter>=2);
  const reverse=await read();
  assert.equal(reverse.counts.wheelStop,held.counts.wheelStop+1);
  assert.equal(reverse.counts.wheelCenter,coast.counts.wheelCenter+1);
  await order('sail0');
  await wait(()=>DeckAudio.state.ocean.motion.halyard);
  await page.keyboard.press('Space');
  await wait(()=>DeckDemo.paused&&!DeckAudio.state.ocean.loops&&!work.some(q=>!q.ended));
  await page.keyboard.press('Space');
  await wait(()=>DeckDemo.sailing.sail===0&&DeckAudio.state.ocean.counts.belay);
  await order('sail50');
  await wait(()=>DeckDemo.sailing.sail===.5&&DeckAudio.state.ocean.counts.fill);
  await order('sail100');
  await wait(()=>DeckDemo.sailing.sail===1&&DeckAudio.state.ocean.counts.billow);
  await order('anchor');
  await wait(()=>DeckDemo.sailing.anchored&&DeckAudio.state.ocean.counts.anchor);
  await order('weigh');
  await wait(()=>DeckAudio.state.ocean.motion.capstan);
  await page.evaluate(()=>DeckAudio.setEnabled(false));
  await wait(()=>!DeckAudio.state.ocean.loops&&!work.some(q=>!q.ended));
  await page.evaluate(()=>DeckAudio.setEnabled(true));
  await wait(()=>DeckAudio.state.ocean.motion.capstan);
  await wait(()=>!DeckDemo.sailing.anchored&&DeckAudio.state.ocean.counts.haulLock);
  await wait(()=>!work.some(q=>!q.ended&&q.key!=='brace'));
  const done=await read(),loops=await page.evaluate(()=>work);
  console.log(JSON.stringify({held,coast,reverse,done,loops,errors}));
  assert.deepEqual(errors,[]);assert.deepEqual(done.errors,[]);
  for(const key of ['wheel','halyard','brace','luff','reef','chain','capstan']){
   const samples=loops.filter(q=>q.key===key);
   assert.ok(samples.some(q=>q.peak>.001),'silent '+key);
   assert.ok(samples.every(q=>q.delta<.07),'loop seam '+key);
  }
  for(const key of ['belay','fill','billow','anchor','haulLock'])assert.equal(done.counts[key],1,key);
  assert.ok(done.calls>=before.calls+5);
 }catch(e){
  console.error(JSON.stringify({errors,current:await read().catch(()=>null)}));throw e;
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
