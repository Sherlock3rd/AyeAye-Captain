// Exercise the actual offline decode and Web Audio output, including a
// muted interval. The measurement tap is silent and needs no microphone.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
url.searchParams.set('play','voyage');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(chrome)?chrome:undefined,args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:780,height:530}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',msg=>{if(msg.type()==='error'&&!msg.text().includes('favicon.ico'))errors.push(msg.text().slice(0,360))});
 try{
  await page.addInitScript(()=>{
   const connect=AudioNode.prototype.connect;
   AudioNode.prototype.connect=function(...args){
    const c=this.context;
    if(args[0]===c.destination&&this instanceof GainNode&&!window.meter){
     const node=c.createAnalyser();node.fftSize=4096;
     connect.call(this,node);
     window.meter=()=>{
      const samples=new Float32Array(node.fftSize);node.getFloatTimeDomainData(samples);
      return {peak:samples.reduce((m,x)=>Math.max(m,Math.abs(x)),0),
       rms:Math.sqrt(samples.reduce((a,x)=>a+x*x,0)/samples.length)};
     };
    }
    return connect.call(this,...args);
   };
   const start=AudioBufferSourceNode.prototype.start;
   window.seams={};
   AudioBufferSourceNode.prototype.start=function(...args){
    if(this.loop&&this.buffer?.numberOfChannels===2&&this.buffer.duration>100){
     const {sampleRate:rate,numberOfChannels:channels}=this.buffer;
     let gap=0,delta=0;
     const from=Math.round(this.loopStart*rate),to=Math.round(this.loopEnd*rate);
     for(let c=0;c<channels;c++){
      const a=this.buffer.getChannelData(c);
      gap=Math.max(gap,Math.abs(a[from]-a[to-1]));
      // The cue is guarded on both sides by the same samples. Measure
      // against the continuation before the next cue, even after resampling.
      for(let j=0;j<50;j++)delta=Math.max(delta,Math.abs(a[from+j]-a[to+j]));
     }
     window.seams[this.loopStart]={gap,delta,channels};
    }
    return start.apply(this,args);
   };
  });
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.DeckDemo);
  await page.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
  await page.keyboard.press('Shift');
  await page.waitForFunction(()=>DeckAudio.ready&&DeckAudio.state.ocean?.beds&&DeckAudio.state.ocean.events);
  const startup=await page.evaluate(()=>{
   const d=DeckDemo;
   if(d.paused)document.getElementById('pause').click();
   DeckAudio.setEnabled(true);DeckAudio.setVolume(1);
   return {paused:d.paused,ship:d.sailing.shipId};
  });
  assert.equal(startup.paused,false);
  await page.waitForFunction(()=>DeckAudio.state.ocean.loops>0&&meter().rms>.0001);
  const report=await page.evaluate(async()=>{
   const a=DeckAudio,o=a.state.ocean,real=DeckDemo,m=DeckMotion.create(),s=m.state;
   const d={sailing:s,sim:{crew:[]},fleet:[],orders:{},pose:{yaw:.25},ports:{state:{}},dive:{state:{phase:'idle'},active:()=>false}};
   const update=a.update;
   // Isolate the mixer from random encounters and input during the sequence.
   a.update=()=>update(d);
   const present=async(ms=300)=>{
    await new Promise(r=>setTimeout(r,ms));update(d);
    return {levels:o.levels,loops:o.loops,voices:o.voices,duck:o.duck,...meter()};
   };
   Object.assign(s,{shipId:'cutter2',wind:{bearing:35,knots:12}});
   const calm=await present(1000);
   Object.assign(s,{time:.8,roughness:1,sea:2,rain:1,squall:.9,wind:{bearing:195,knots:31}});
   const gale=await present(850);
   s.time=2.5;await present();
   const storm=await present(650);
   a.command('ready');const speech=await present(180);
   const emitted=a.seaEvent('mast',.68,{x:-180,z:60});
   const duplicate=a.seaEvent('mast',.68,{x:-180,z:60});
   const active=await present(100);
   a.setEnabled(false);const muted=await present(350);
   const blocked=a.seaEvent('grapple');
   a.setEnabled(true);
   d.dive.state.phase='swim';const dive=await present(950);
   d.dive.state.phase='idle';s.packet=1;
   s.packetTime=4.6;s.time=4;await present();
   s.packetTime=5.4;s.time=4.8;const crest=await present(400);
   d.paused=true;const paused=await present(360);
   d.paused=false;const resumed=await present(550);
   a.update=update;update(real);
   return {calm,gale,storm,speech,emitted,duplicate,active,muted,blocked,dive,crest,paused,resumed,
    counts:o.counts,seams:window.seams,errors:a.state.errors};
  });
  console.log(JSON.stringify({startup,report,errors}));
  assert.deepEqual(errors,[]);assert.deepEqual(report.errors,[]);
  assert.ok(report.calm.rms>.0001&&report.storm.rms>.0001);
  assert.equal(report.calm.levels.rain,0);assert.ok(report.gale.levels.rain>.5);
  assert.ok(report.speech.duck<report.storm.duck);
  assert.equal(report.emitted,true);assert.equal(report.duplicate,false);
  assert.ok(report.active.voices>0);assert.equal(report.blocked,false);
  for(const p of [report.muted,report.paused]){
   assert.equal(p.loops,0);assert.equal(p.voices,0);assert.ok(p.peak<.0001);
  }
  assert.ok(report.dive.levels.deep>0&&report.dive.levels.wind===0&&report.dive.rms>.0001);
  assert.ok(report.resumed.loops>0&&report.resumed.rms>.0001);
  assert.equal(report.counts.thunder,1);assert.equal(report.counts.plunge,1);
  assert.equal(Object.keys(report.seams).length,8);
  for(const {channels,delta} of Object.values(report.seams)){
   assert.equal(channels,2);assert.ok(delta<.07,'audible loop seam '+delta);
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
