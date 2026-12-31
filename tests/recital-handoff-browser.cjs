// Observe native audio elements and seek near the end of each take. Ended,
// performance, deployment and boarding all use the normal game clock.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1100,height:680}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(90000);
 const read=()=>page.evaluate(()=>{
  const d=DeckDemo,m=d.music,s=m.state,c=d.sim.crew[s.id];
  return {id:s.id,kind:s.kind,phase:s.phase,title:s.title,completed:s.completed,volume:m.player.levels[0],
   position:c&&[c.x,c.z],reserved:d.sim.crew.filter(c=>c.recital).map(c=>[c.id,c.recital]),follow:d.pose.follow};
 });
 const seek=left=>page.evaluate(n=>{
  const live=window.takes.find(a=>!a.paused&&a.duration>0&&!a.loop&&a.volume>0);
  if(!live)throw Error('Missing live performance');
  live.currentTime=live.duration-n;
 },left);
 const click=selector=>page.locator(selector).click();
 const hear=async n=>{
  await page.waitForFunction(n=>{
   const {state:s,player:p}=DeckDemo.music;
   return s.completed===n&&s.phase==='playing'&&p.levels[0]>0&&p.progress()>0;
  },n);
  const v=await read();console.log(n,v);return v;
 };
 try{
  await page.addInitScript(()=>{
   localStorage.setItem('ayeaye.recital.v1',JSON.stringify({piano:false,violin:true,guitar:false}));
   window.takes=[];
   window.Audio=new Proxy(window.Audio,{construct(Target,args){
    const a=new Target(...args);window.takes.push(a);return a;
   }});
  });
  const src=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
  src.search='sandbox=1&scene=route&seed=327';
  await page.goto(src.href);await page.waitForFunction(()=>window.DeckDemo&&!DeckLoading.opening);
  await page.locator('#game-loading').waitFor({state:'hidden'});
  // A normal user gesture unlocks audio. No performance request yet.
  await page.mouse.move(500,260);await page.mouse.down();await page.mouse.move(532,260);await page.mouse.up();
  const first=await hear(0);
  assert.equal(first.kind,'violin');assert.deepEqual(first.position,[316,16]);assert.equal(first.follow,false);
  await seek(.9);
  const second=await hear(1);
  assert.equal(second.id,first.id);assert.notEqual(second.title,first.title);
  assert.equal(second.reserved.length,1);
  await click('#audio-toggle');await click('#music-find');
  await click('#audio-toggle');await click('[data-play=guitar]');await click('#music-close');
  await seek(11.9);
  await page.waitForFunction(()=>DeckDemo.sim.crew.filter(c=>c.recital).length===2);
  const wait=await read();console.log('overlap',wait);
  assert.equal(wait.id,first.id);assert.equal(wait.completed,1);
  const third=await hear(2);
  assert.equal(third.kind,'guitar');assert.deepEqual(third.position,[468,-16]);
  assert.notEqual(third.id,first.id);assert.equal(third.follow,true);assert.equal(third.reserved.length,1);
  await click('#audio-toggle');await click('#music-stop');await click('#music-close');
  assert.deepEqual((await read()).reserved,[]);assert.deepEqual(errors,[]);
  console.log('PASS native audio encore and handoff');
 }catch(e){
  console.error(e,await read().catch(()=>null),errors);fs.mkdirSync('artifacts',{recursive:true});
  await page.screenshot({path:'artifacts/handoff-error.png'});throw e;
 }finally{await browser.close()}
})().catch(()=>{process.exitCode=1});
