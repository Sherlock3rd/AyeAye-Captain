/* Exercise the same entry links on the standalone game and GitHub Pages.
   Passing GAME_URL selects the web build and leaves the version query intact. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const base=process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')).href;
const width=Number(process.env.DRILL_WIDTH||1240),mobile=width<=480;
const out=path.resolve('artifacts','combat-drills',(process.env.GAME_URL?'web-':'offline-')+width);
fs.mkdirSync(out,{recursive:true});

(async()=>{
 const browser=await chromium.launch({headless:true,
  executablePath:process.env.CHROME_PATH||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),
  args:['--enable-unsafe-swiftshader']});
 const errors=[],report={width};
 try{
  const p=await browser.newPage({viewport:{width,height:mobile?844:750},hasTouch:mobile,isMobile:mobile});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errors.push(m.text().slice(0,300))});
  p.on('response',r=>{if(r.status()>=400&&!r.url().includes('favicon'))errors.push(r.status()+' '+r.url().slice(0,185))});
  const shot=name=>p.screenshot({path:path.join(out,name+'.png')});
  async function start(drill){
   const url=new URL(base);
   for(const [k,v] of Object.entries({sandbox:1,scene:'battle',drill,seed:drill==='both'?171:176}))url.searchParams.set(k,v);
   await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
   await p.waitForFunction(()=>window.DeckDemo?.duel?.active,null,{timeout:90000});
   await p.evaluate(()=>{
    const d=DeckDemo;
    if(!d.paused)document.querySelector('#pause').click();
    d.voyage.chance=0;d.life.scale=0;
    const f=d.duel.foe;
    window.observeBattle=dt=>{
     d.advance(dt);
     const seen=[];
     d.world.root.parent.traverseVisible(o=>{if(/musket|dressing|bandaged|enemy wreck/i.test(o.name))seen.push(o.name)});
     return {elapsed:+d.duel.elapsed.toFixed(2),range:+d.duel.range.toFixed(1),sink:f.sink,total:f.flood.total,
      ended:!d.duel.active,sunk:f.flood.sunk,result:d.duel.result,shots:f.rifleShots,hits:f.rifleHits,treated:f.treated,medicine:f.medicine,seen,
      injured:d.rescue.tasks.filter(t=>t?.injured&&t.reason.includes('火枪')).length,
      hud:document.querySelector('#foe-duty').innerText};
    };
   });
   await p.locator('#game-loading').waitFor({state:'hidden',timeout:90000});
   assert.equal(await p.locator('#remove-duel').count(),0);
  }
  const step=dt=>p.evaluate(dt=>observeBattle(dt),dt);
  await start('crew');
  const early=report.early=await step(.4);
  assert.ok(early.seen.includes('Field dressing')&&early.seen.filter(s=>s==='Enemy musket').length===2);
  let action=early;
  for(let i=0;i<46&&!action.shots;i++)action=await step(.1);
  report.action=action;await shot('crossfire');
  assert.ok(action.hits===1&&action.injured===1);
  assert.ok(await p.locator('#battle').isHidden());
  await p.keyboard.press('b');
  assert.ok((await step(0)).hud.includes('包扎'));
  await p.keyboard.press('Escape');
  assert.ok(await p.locator('#battle').isHidden());
  const late=report.late=await step(5.3);await shot('treated');
  assert.ok(late.shots===2&&late.treated===1&&late.medicine===3&&late.seen.includes('Bandaged sailor'));
  await step(4);await shot('line');
  await start('seabed');
  let listing=await step(.3);
  for(let i=0;i<24&&!listing.sink;i++)listing=await step(.5);
  assert.ok(listing.sink>0);
  const mid=report.mid=await step(4);await shot('going-down');
  const below=report.below=await step(5);await shot('submerged');
  const settled=report.settled=await step(1.4);await shot('settled');
  const after=report.after=await step(5);await shot('voyage');
  assert.ok(mid.sink>.3&&mid.sink<.6&&below.sink>.85&&settled.seen.includes('Enemy wreck')&&after.ended&&after.seen.includes('Enemy wreck'));
  assert.ok(settled.sunk&&settled.ended&&!settled.result);
  assert.ok(await p.locator('#duel-result').isHidden());
  assert.equal(await p.getByText('敌舰已移除',{exact:false}).count(),0);
  await start('both');
  report.pair=await p.evaluate(()=>{
   const d=DeckDemo,q=d.duel,f=q.foe,cut=m=>m.filter(p=>p.grade===2).map(p=>[p.section,p.band]);
   const initial={own:cut(d.modules),other:cut(f.modules),stock:[d.life.stock.timber,f.planks]};
   // Isolate the initial breaches from any subsequent cannon fire.
   q.practice=true;
   const rows=[];
   for(let i=0;i<17;i++){
    d.advance(i?2:0);
    rows.push({water:[d.flood.total,f.flood.total],holes:[d.damage.breaches,f.breaches],
     wood:[d.life.stock.timber,f.planks],pump:[d.rescue.tasks.filter(c=>c.kind==='pump').length,f.crew.filter(c=>c.node==='pump').length],
     patch:[d.rescue.tasks.filter(c=>c.kind==='patch').length,f.crew.filter(c=>c.node==='patch').length],shots:[q.fired,q.incoming]});
   }
   return {initial,rows};
  });
  const {initial,rows}=report.pair,end=rows.at(-1);
  assert.deepEqual(initial.own,[[1,2],[3,2]]);assert.deepEqual(initial.own,initial.other);
  assert.deepEqual(end.holes,[0,0]);assert.deepEqual(end.wood,initial.stock.map(n=>n-2));
  for(const i of [0,1]){
   assert.ok(Math.max(...rows.map(r=>r.water[i]))>.04&&end.water[i]<.02);
   assert.ok(rows.some(r=>r.pump[i]>0)&&rows.some(r=>r.patch[i]===2));
  }
  assert.ok(rows.every(q=>q.shots.every(n=>n===0)));
  assert.deepEqual(errors,[]);
  console.log({width,shots:late.shots,hits:late.hits,treated:late.treated,settled:settled.sunk,kept:after.seen,holes:end.holes,errors});
 }finally{
  fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({...report,errors},null,2));
  if(errors.length)console.error(errors);
  await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
