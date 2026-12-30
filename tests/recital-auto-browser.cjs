// No music requests, clock overrides, mocked audio or autoplay policy flags.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const entry=new URL(process.env.GAME_URL||pathToFileURL(path.join(__dirname,'../decks.html')));
for(const [k,v] of Object.entries({sandbox:1,scene:'route',seed:327}))entry.searchParams.set(k,v);
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(chrome)?chrome:undefined,
  args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:1100,height:680}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(90000);
 const read=()=>p.evaluate(()=>{
  const d=window.DeckDemo,m=d?.music,s=m?.state,c=d?.sim.crew[s?.id];
  if(!m)return {ready:false};
  return {unlocked:DeckAudio.ready,menu:!document.querySelector('#music-panel').hidden,
   id:s.id,kind:s.kind,phase:s.phase,title:s.title,pending:s.pending,notice:s.notice,
   allowed:s.allowed,boss:s.boss,levels:m.player.levels,progress:m.player.progress(),
   name:c?.name,task:d.rescue.tasks[s.id]?.kind,station:c&&[c.deck,c.x,c.z],
   port:d.ports.state.phase,time:d.sailing.time,paused:d.paused,audioErrors:DeckAudio.state.errors};
 });
 try{
  await p.goto(entry.href,{waitUntil:'domcontentloaded',timeout:180000});
  await p.waitForFunction(()=>!!window.DeckDemo?.music);
  await p.locator('#game-loading').waitFor({state:'hidden'});
  await p.waitForFunction(()=>DeckDemo.ports.state.phase==='sailing'&&!DeckDemo.paused);
  const before=await read();
  assert.equal(before.unlocked,false);
  assert.equal(before.menu,false);assert.equal(before.id,null);assert.equal(before.phase,'idle');
  assert.deepEqual(before.levels,[0,0]);
  console.log('Before ordinary input',entry.href,before);
  // Drag the unobstructed sea to rotate the camera. The menu stays closed.
  const point=await p.evaluate(()=>{
   for(const y of [245,320,385,440])for(const x of [430,570,675,315]){
    if([0,20,40].every(dx=>document.elementFromPoint(x+dx,y)?.id==='stage'))return {x,y};
   }
  });
  assert.ok(point,'no exposed game canvas');
  await p.mouse.move(point.x,point.y);await p.mouse.down();
  await p.mouse.move(point.x+40,point.y,{steps:3});await p.mouse.up();
  await p.waitForFunction(()=>DeckAudio.ready);
  await p.waitForFunction(()=>DeckDemo.music.state.id!==null);
  const hired=await read();
  console.log('Volunteer',hired);
  assert.ok(![null,6,7].includes(hired.id));assert.equal(hired.menu,false);
  assert.equal(hired.pending,null);assert.ok(hired.allowed[hired.kind]);
  await p.waitForFunction(()=>{
   const m=DeckDemo.music;
   return m.state.phase==='playing'&&m.player.levels[0]>0&&m.player.progress()>0;
  });
  const first=await read();
  await p.waitForFunction(n=>DeckDemo.music.player.progress()>n,first.progress);
  const live=await read();
  console.log('Audible performance',live);
  assert.equal(live.id,hired.id);assert.equal(live.kind,hired.kind);
  assert.equal(live.phase,'playing');assert.equal(live.task,'recital');
  assert.ok(live.title&&live.progress>first.progress&&live.levels[0]>0);
  assert.equal(live.menu,false);assert.equal(live.boss,false);
  assert.deepEqual(live.station,await p.evaluate(k=>{
   const t=DeckInstruments.stations[k];return [t.deck,t.x,t.z];
  },live.kind));
  // First use of music controls is to opt out. Wait longer than the first
  // volunteer delay in real game time, with neither pause nor a menu open.
  await p.locator('#audio-toggle').click();
  await p.locator('#music-stop').click();
  await p.locator('#music-close').click();
  const off=await read(),disabled={piano:false,violin:false,guitar:false};
  assert.deepEqual(off.allowed,disabled);assert.equal(off.id,null);
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('ayeaye.recital.v1'))),disabled);
  await p.waitForFunction(t=>{
   const d=DeckDemo,s=d.music.state;
   if(s.id!==null||s.phase!=='idle'||s.pending||d.sim.crew.some(c=>c.recital))throw Error('Restarted after cancel');
   return d.sailing.time>=t+6&&!d.paused;
  },off.time);
  const after=await read();
  assert.equal(after.menu,false);assert.equal(after.phase,'idle');assert.deepEqual(after.levels,[0,0]);
  assert.deepEqual(after.audioErrors,[]);assert.deepEqual(errors,[]);
  console.log('recital-auto-browser OK',after);
 }catch(e){
  console.error('Automatic recital failed',await read().catch(()=>null),errors);throw e;
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
