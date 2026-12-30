// Run offline with a silent WAV. No user recording is required or saved.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
function silence(seconds){
 const n=8000*seconds,buf=Buffer.alloc(44+n,128);
 buf.write('RIFF');buf.writeUInt32LE(36+n,4);buf.write('WAVEfmt ',8);
 buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(1,22);
 buf.writeUInt32LE(8000,24);buf.writeUInt32LE(8000,28);
 buf.writeUInt16LE(1,32);buf.writeUInt16LE(8,34);buf.write('data',36);buf.writeUInt32LE(n,40);
 return buf;
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const errors=[];
  const p=await browser.newPage({offline:true,viewport:{width:390,height:844},hasTouch:true});
  p.setDefaultTimeout(75000);
  p.on('pageerror',e=>errors.push(e.message));
  const open=async file=>{
   const u=pathToFileURL(path.resolve(file));u.search='sandbox=1&scene=route&seed=327';
   await p.goto(u.href);await p.waitForFunction(()=>!!window.DeckDemo);
   await p.locator('#game-loading').waitFor({state:'hidden'});
   await p.locator('#audio-toggle').tap();
   await p.waitForFunction(()=>DeckAudio.ready);
  };
  const sheet=p.locator('#music-sheet'),file=p.locator('#music-panel input[type=file]');
  const hint=p.locator('#music-panel details small');
  const playing=async title=>{
   await p.waitForFunction(()=>DeckDemo.music.state.id!==null);
   await p.evaluate(()=>DeckDemo.advance(16));
   await p.waitForFunction(t=>DeckDemo.music.state.title===t&&DeckDemo.music.player.progress()>0&&DeckDemo.music.player.levels[0]>0,title);
  };
  await open(process.env.RECITAL_GAME||'decks.html');
  assert.equal(await sheet.locator('option').count(),4);
  const reminder=p.locator('#music-panel summary span');
  assert.ok(await reminder.isHidden());
  assert.match(await sheet.locator('[value=lawrence]').innerText(),/劳伦斯先生/);
  assert.equal(await sheet.locator('[value=the-crave]').textContent(),'The Crave · 1分47秒');
  await p.locator('#music-panel').screenshot({path:'artifacts/recital-import-menu.png'});
  await p.locator('#music-panel summary').tap();
  await file.setInputFiles({name:'The Crave.ncm',mimeType:'application/octet-stream',buffer:Buffer.alloc(8)});
  assert.match(await hint.innerText(),/NCM/);
  assert.equal(await p.evaluate(()=>DeckDemo.music.state.id),null);
  assert.equal(await p.evaluate(()=>DeckDemo.music.state.pending),null);
  await file.setInputFiles({name:'Ennio Morricone,Amedeo Tommasi - The Crave.wav',mimeType:'audio/wav',buffer:silence(12)});
  await playing('The Crave');
  assert.ok(await reminder.isHidden());
  assert.equal(await sheet.inputValue(),'local');
  assert.equal(await sheet.locator('option:checked').textContent(),'The Crave · 本地');
  const id=await p.evaluate(()=>DeckDemo.music.state.id);
  await file.setInputFiles({name:'broken.mp3',mimeType:'audio/mpeg',buffer:Buffer.alloc(20)});
  await p.waitForFunction(()=>document.querySelector('#music-panel details small').textContent.includes('无法读取'));
  assert.equal(await sheet.inputValue(),'local');assert.equal(await p.evaluate(()=>DeckDemo.music.state.id),id);
  assert.equal(await p.evaluate(()=>DeckDemo.music.state.pending),null);
  await sheet.selectOption('la-campanella');
  assert.equal(await p.evaluate(()=>DeckDemo.music.state.title),'The Crave');
  await p.waitForFunction(()=>DeckDemo.music.state.completed===1);
  await playing('钟');
  await p.locator('#music-stop').tap();
  await sheet.selectOption('local');await playing('The Crave');
  await p.locator('#music-stop').tap();
  assert.deepEqual(await p.evaluate(()=>DeckDemo.music.player.levels),[0,0]);
  console.log('Touch, silent WAV: rejected NCM + corrupt MP3, original queue intact, completed, Liszt, reselect, cancel OK');
  await open(process.env.RECITAL_GAME||'decks.html');
  assert.equal(await sheet.locator('option').count(),4);
  assert.ok(await reminder.isHidden());
  assert.equal(await sheet.inputValue(),'piano');
  assert.deepEqual(await p.evaluate(()=>DeckDemo.music.state.allowed),{piano:false,violin:false,guitar:false});
  console.log('Session-only recording removed on reload, opt-out retained');
  {
   await p.setViewportSize({width:1100,height:680});
   await sheet.selectOption('the-crave');await playing('The Crave');
   await p.locator('#music-panel').screenshot({path:'artifacts/recital-the-crave.png'});
   const before=await p.evaluate(()=>[DeckDemo.music.state.id,DeckDemo.music.player.progress()]);
   assert.ok(await p.evaluate(()=>DeckDemo.kraken.start({practice:true})));
   await p.waitForFunction(()=>DeckDemo.music.player.levels[1]>.1&&DeckDemo.music.player.levels[0]===0);
   assert.equal(await p.evaluate(()=>DeckDemo.music.state.title),'破晓齐射');
   await p.evaluate(()=>DeckDemo.kraken.stop('skipped'));
   await p.waitForFunction(()=>DeckDemo.music.player.levels[0]>0&&DeckDemo.music.player.levels[1]===0);
   assert.equal(await p.evaluate(()=>DeckDemo.music.state.id),before[0]);
   assert.equal(await p.evaluate(()=>DeckDemo.music.state.title),'The Crave');
   assert.ok(await p.evaluate(()=>DeckDemo.music.player.progress())>=before[1]);
   await p.waitForFunction(()=>DeckDemo.music.state.completed===1,null,{timeout:160000});
   console.log('Desktop, built-in The Crave: selection, boss transition, same musician, resume & completion OK');
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
