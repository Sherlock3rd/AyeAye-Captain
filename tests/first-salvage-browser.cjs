const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const runShallow=require('./first-salvage-flow.cjs');
const entry=new URL(process.env.FTE_URL||pathToFileURL(path.resolve('decks.html')));
const early=process.argv.includes('--buddy')?'buddy':process.argv.includes('--captain')?'captain':'';
const out=path.resolve('artifacts/first-salvage'+(early?'-'+early:''));fs.mkdirSync(out,{recursive:true});
async function run(browser,{touch,preview}){
 const width=touch?390:1440,height=touch?844:900;
 const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
 p.setDefaultTimeout(35000);
 const url=new URL(entry);url.search=(preview?'sandbox=1&dive=first-salvage':'fte=trial')+'&seed=35';
 const errors=[],report={width,preview,errors};
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',e=>{if(e.type()==='error'&&/WebGL|three\.|shader/i.test(e.text()))errors.push(e.text())});
 const press=s=>touch?p.locator(s).tap():p.locator(s).click();
 const tick=t=>p.evaluate(n=>DeckDemo.advance(n),t);
 const wait=async(fn,n=60,t=5)=>{
  for(let i=0;i<n;i++){if(await p.evaluate(fn))return;await tick(t)}
  throw Error('Did not reach '+fn);
 };
 const shot=k=>p.screenshot({path:path.join(out,width+'-'+k+'.png')});
 const ready=async()=>{await p.waitForFunction(()=>window.DeckDemo&&document.getElementById('game-loading').hidden,null,{timeout:120000})};
 const depart=async()=>{
  await press('#shore-recall');await wait(()=>DeckDemo.ports.state.phase==='awaiting',60,2);
  await press('#harbor-badge');
 };
 try{
  const fixture=structuredClone(require('./fixtures/fte-departure.json'));
  const {ports,fte}=fixture.data;
  ports.missions=ports.missions.filter(m=>m.id==='fish');ports.missions[0].firstSalvage=true;
  fte.galleyDone=true;
  await p.addInitScript(({preview,fixture})=>{
   localStorage.setItem('ayeaye-departure-v1','untouched');
   localStorage.setItem('ayeaye-catch-journal-v1','untouched');
   const key='ayeaye-departure-v1-fte-trial';
   if(!preview&&!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(fixture));
  },{preview,fixture});
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});await ready();
  if(!preview){
   await depart();await require('./chart-lesson.cjs')(p,press);
   await shot('first-chart');
   await press('[data-route=first-salvage].fte-target');
   await wait(()=>document.querySelector('#fte-briefing[data-fish=salvage][open]')!==null,65,9);
  }
  report.dive=await runShallow(p,{touch,retry:touch&&!early,early,shot,saved:!preview});
  if(!preview){
   await wait(()=>document.querySelector('#fte-briefing[data-fish=anchor][open]')!==null,65,9);
   await shot('fishery');
   await p.reload({waitUntil:'domcontentloaded',timeout:120000});await ready();
   assert.deepEqual(await p.evaluate(()=>[DeckDemo.journal.passage.firstSalvage(),DeckDemo.cargo.count('pearl'),
    DeckDemo.journal.passage.required().id,DeckDemo.ports.state.docked]),['done',report.dive.after.pearls,'fishing','a']);
   await depart();await p.locator('[data-route=fishing].fte-target').waitFor();
   assert.equal(await p.locator('[data-route=first-salvage]').count(),0);
   assert.equal(await p.locator('#fte-briefing[open]').count(),0);
   await shot('restored');report.restored=true;
  }
  assert.deepEqual(await p.evaluate(()=>['ayeaye-departure-v1','ayeaye-catch-journal-v1'].map(k=>localStorage.getItem(k))),['untouched','untouched']);
  if(preview)assert.equal(await p.evaluate(()=>localStorage.getItem('ayeaye-departure-v1-fte-trial')),null);
  assert.deepEqual(errors,[]);console.log(JSON.stringify(report));
 }catch(e){
  report.failure=e.stack;report.state=await p.evaluate(()=>{
   const d=window.DeckDemo,r=d?.journal.passage,v=d?.dive.state;
   return {stage:d?.fte.state.stage,phase:d?.ports.state.phase,target:d?.journal.state.target?.id,first:r?.firstSalvage(),site:r?.state.stop,
    dialog:document.querySelector('dialog[open]')?.id,brief:document.querySelector('#fte-briefing[open]')?.innerText,
    swimming:v?.phase,position:[v?.captain?.x,v?.captain?.y],haul:v?.haul,guide:[...document.querySelectorAll('.fte-target')].map(q=>q.id||q.dataset.route)};
  }).catch(()=>null);console.error(JSON.stringify(report.state),errors);await shot('failure').catch(()=>{});throw e;
 }finally{fs.writeFileSync(path.join(out,width+'-report.json'),JSON.stringify(report,null,2));await p.close()}
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{
  if(!process.argv.includes('--saved'))await run(browser,{touch:true,preview:true});
  if(!process.argv.includes('--preview'))await run(browser,{touch:false,preview:false});
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
