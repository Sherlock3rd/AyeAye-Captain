// Use the real game loop. No time stepping, teleportation or direct orders.
const {chromium}=require('playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const {execFileSync}=require('node:child_process');
const record=process.argv.includes('--record');
(async()=>{
  const root=path.resolve(__dirname,'..'),size={width:1440,height:864};
  fs.mkdirSync(path.join(root,'artifacts'),{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),
    headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
  const report={errors:[],network:[]};
  const ctx=await browser.newContext({viewport:size,recordVideo:record?{dir:path.join(root,'artifacts','3c-recording'),size}:undefined});
  await ctx.setOffline(true);
  const p=await ctx.newPage(),epoch=Date.now();
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:52000});
  const click=s=>p.locator(s).click({timeout:10000}),key=k=>p.keyboard.press(k);
  const take=name=>p.screenshot({path:path.join(root,'artifacts','wind-'+name+'.png')});
  const elapse=async seconds=>wait(t=>DeckDemo.sailing.time>=t,(await p.evaluate(()=>DeckDemo.sailing.time))+seconds);
  p.on('pageerror',e=>report.errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});
  p.on('request',r=>{if(/^(https?|wss?):/i.test(r.url()))report.network.push(r.url())});
  let file,start;
  try{
    await p.goto(pathToFileURL(path.join(root,'decks.html')).href);
    await wait(()=>window.DeckDemo?.stats.triangles>0);
    start=(Date.now()-epoch)/1000+.15;
    await wait(()=>['patrol','chat'].includes(DeckDemo.speech?.kind));
    await elapse(.5);await take('watch');
    // Hold position to isolate trim from the mate's course correction
    // when the lookout spots a reef. The channel is exercised separately.
    await click('[data-order="anchor"]');await wait(()=>DeckDemo.sailing.anchored);
    await click('#debug-toggle');await click('[data-wind="90"]');await click('#debug-close');
    await wait(()=>DeckDemo.wind.trim<.8&&DeckDemo.rescue.tasks.some(t=>t.kind==='trim'&&t.working));
    report.trim=await p.evaluate(()=>({efficiency:DeckDemo.wind.trim,actors:DeckDemo.rescue.tasks.map((t,i)=>t.kind==='trim'?i:null).filter(i=>i!==null)}));
    assert.ok(report.trim.actors.length>0);
    await take('turn');
    await click('[data-yard="fore"]');
    await elapse(.69);await take('haul');
    await key('1');
    await wait(()=>DeckDemo.wind.bearing>89.9&&DeckDemo.wind.bearing<90.1&&DeckDemo.wind.yards.every(y=>y.angle>54&&!y.unfinished));
    report.angles=await p.evaluate(()=>DeckDemo.wind.yards.map(y=>y.angle));
    assert.ok(await p.evaluate(()=>DeckDemo.wind.trim>.99&&DeckDemo.log.some(e=>e.kind==='trim')));
    await take('ready');
    await click('[data-order="weigh"]');await wait(()=>!DeckDemo.sailing.anchored);
    await click('#debug-toggle');
    await click('[data-sea="3"]');await elapse(2.7);await take('cross');
    await click('[data-sea="4"]');await wait(()=>DeckDemo.sailing.squall>.8);
    report.squall=await p.evaluate(()=>({wind:DeckDemo.wind.bearing,rain:DeckDemo.sailing.rain}));
    assert.ok(report.squall.rain>.5&&Math.abs(report.squall.wind-90)>20);
    await take('squall');
    await click('[data-sea="5"]');await click('[data-wind="225"]');
    await wait(()=>DeckDemo.sailing.packetTime>=5.85);await take('peak');
    await elapse(1.6);await click('[data-sea="0"]');await elapse(1.7);
    await click('#strike');await elapse(.6);
    await click('[data-band="0"][data-section="1"]');await click('#strike');
    await wait(()=>DeckDemo.rescue.tasks.filter(t=>t.kind==='patch').length===2);
    report.crew=await p.evaluate(()=>DeckDemo.rescue.tasks.map((t,i)=>t.kind==='patch'?{id:i,name:DeckDemo.sim.crew[i].name,site:t.targetId}:null).filter(Boolean));
    assert.notEqual(report.crew[0].site,report.crew[1].site);
    await elapse(.95);await take('two');
    await wait(()=>DeckDemo.rescue.tasks.some(t=>t.kind==='patch'&&t.working&&t.progress>.16));
    await click('#dispatch');await elapse(.93);
    assert.ok(await p.evaluate(()=>DeckDemo.pose.follow&&![6,7].includes(DeckDemo.selection)));
    await take('hammer');await elapse(1.18);
    await key('1');await elapse(.8);await take('shoring');
    await wait(()=>DeckDemo.modules.filter(m=>m.patched).length===2);
    report.sealed=await p.evaluate(()=>DeckDemo.log.filter(e=>e.kind==='sealed'));
    assert.equal(report.sealed.length,2);await elapse(1.2);await take('mended');
    await key('l');assert.equal(await p.locator('#log-open,#journal').count(),0);
    assert.ok(await p.evaluate(()=>DeckDemo.log.length>5));await elapse(1.15);
    assert.deepEqual(report.errors,[]);assert.deepEqual(report.network,[]);
    fs.writeFileSync(path.join(root,'artifacts','wind-browser.json'),JSON.stringify(report,null,2)+'\n');
    console.log('Wind browser checks passed',report);
    if(record)file=await p.video().path();
  }catch(e){
    console.log(report,await p.evaluate(()=>window.DeckDemo&&[DeckDemo.wind,DeckDemo.rescue,DeckDemo.log.slice(0,6)]));
    await take('failure').catch(()=>{});throw e;
  }finally{await ctx.close();await browser.close()}
  if(file)execFileSync('ffmpeg',['-loglevel','error','-y','-ss',start.toFixed(2),'-i',file,'-an','-pix_fmt','yuv420p','-c:v','libx264','-crf','21','-preset','veryfast','-movflags','+faststart',path.join(root,'wind.mp4')],{stdio:'inherit'});
})().catch(error=>{console.error(error);process.exitCode=1});
