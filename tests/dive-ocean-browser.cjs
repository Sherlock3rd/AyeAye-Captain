/* Dive from the boat to the last cache with real keyboard events.
 * No teleport, state injection or fast travel. The clock only controls
 * rendering speed so that WebGL performance can't affect the route. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const out='artifacts/dive-ocean';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:1280,height:720}}),trace=[],errors=[];
 p.setDefaultTimeout(90000);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|THREE\./i.test(m.text()))errors.push(m.text());});
 const shot=name=>p.screenshot({path:out+'/'+name+'.png'});
 const step=dt=>p.evaluate(t=>{
  const d=DeckDemo;d.advance(t);
  const s=d.dive.state,a=s.captain,c=d.dive.scene.camera,goal=s.nodes.find(q=>q.id===33);
  return {x:a.x,y:a.y,phase:s.phase,area:s.area,band:s.band,depth:s.depth,air:s.o2,reserve:s.reserve,
   elapsed:s.elapsed,rate:s.rate,cam:c.y,goal:[goal.x,goal.y],bank:d.ports.state.gold,hits:s.hits,
   found:s.haul.map(q=>q.id),ledger:d.journal.passage.state.salvage[s.site.id]||[],emergency:s.emergency,
   stored:s.report?.stored.map(q=>q.id),gold:s.report?.stored.filter(q=>q.key==='gold').reduce((sum,q)=>sum+q.n,0)};
 },dt).then(row=>{trace.push(row);return row;});
 try{
  const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')).href);
  url.search='sandbox=1&scene=outfit&place=harvest-1&seed=171';
  const start=new Date('2026-12-28T12:00:00Z');
  await p.clock.install({time:start});await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:180000});
  await p.locator('#game-loading').waitFor({state:'hidden'});await p.locator('#dive-confirm').waitFor({state:'visible'});
  for(const role of ['captain','crew']){
   await p.click('[data-diver='+role+'][data-slot="0"]');
   for(const id of ['tank','valve','fins'])await p.click('[data-equip='+id+']');
  }
  await shot('gear');await p.click('#dive-confirm');await p.clock.pauseAt(new Date(+start+600000));
  let r=await step(2.15);
  assert.ok(r.air>85&&r.depth<10);const startGold=r.bank,visited=new Set([r.band]);
  assert.equal(await p.locator('#dive-collect,[data-room],#dive-leave').count(),0);
  await shot('layer-0');await p.keyboard.down('s');
  for(let k=0;k<125&&r.y<3900;k++){
   const last=r;r=await step(.32);
   assert.equal(r.area,'sea');assert.equal(r.phase,'swim');
   assert.ok(Math.abs(r.y-last.y)<122&&Math.abs(r.cam-last.cam)<122,'continuous swim');
   if(!visited.has(r.band)){
    visited.add(r.band);await shot('layer-'+r.band);
    console.log('entered',r.band,'depth',r.depth.toFixed(1),'air',r.air.toFixed(1));
   }
  }
  await p.keyboard.up('s');assert.deepEqual([...visited],[0,1,2,3,4]);
  const keys=new Set();
  const change=async requested=>{
   for(const key of keys)if(!requested.includes(key)){await p.keyboard.up(key);keys.delete(key);}
   for(const key of requested)if(!keys.has(key)){await p.keyboard.down(key);keys.add(key);}
  };
  for(let i=0;i<100&&!r.found.includes(33);i++){
   const dx=r.goal[0]-r.x,dy=r.goal[1]-r.y;
   const x=dx>33?'d':dx<-33?'a':'',y=dy>30?'s':dy<-30?'w':'';
   await change(x+y);
   r=await step(.14);
   assert.equal(r.phase,'swim');assert.ok(r.air>r.reserve);
   if(!x&&!y&&!r.found.includes(33)&&i%8===0)await shot('cache');
  }
  await change('');
  console.log('at the bottom',r);
  assert.ok(r.found.includes(33)&&r.depth>130);
  assert.equal(r.bank,startGold);assert.deepEqual(r.ledger,[]);
  await shot('bottom');await p.keyboard.press('r');
  let up=await step(1.25);assert.equal(up.phase,'return');assert.ok(up.air<r.air&&up.depth<r.depth);
  await shot('up');up=await step(14);
  assert.equal(up.phase,'summary');assert.equal(up.emergency,false);assert.ok(up.stored.includes(33));
  assert.ok(up.ledger.includes(33));assert.ok(up.gold>=240);assert.equal(up.bank,startGold+up.gold);
  await shot('safe');await p.keyboard.press('Enter');assert.equal((await step(.1)).phase,'idle');
  assert.deepEqual(errors,[]);console.log('5 bands, automatic search, 240 gold cache, safe ascent and settlement passed');
 }catch(e){console.error(errors,trace.at(-1));await shot('failure').catch(()=>{});throw e;}
 finally{fs.writeFileSync(out+'/descent.json',JSON.stringify(trace,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
