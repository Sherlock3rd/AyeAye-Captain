// Start at the ordinary title, match an AI opponent and return to the same
// departure. The arena has its own tests for combat and victory conditions.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const home=new URL(process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')));
const version=home.searchParams.get('v')||'arena-test';
home.hash='';home.search='';home.searchParams.set('v',version);
const out=path.resolve(process.env.ARENA_TITLE_OUT||'artifacts/title-arena');
const old=fs.readFileSync(path.join(__dirname,'fixtures/fte-departure.json'),'utf8');
const earlier=JSON.parse(old);
earlier.data.ports.gold=721;
const history=JSON.stringify([{raw:JSON.stringify(earlier),book:'{}'}]);
fs.mkdirSync(out,{recursive:true});

async function run(browser,mobile){
 const width=mobile?390:1440,height=mobile?844:900;
 const ctx=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile});
 const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(45000);p.setDefaultNavigationTimeout(150000);
 const el=s=>p.locator(s);
 const hit=s=>mobile?el(s).tap():el(s).click();
 const shot=tag=>p.screenshot({path:path.join(out,tag+'-'+width+'.png')});
 const title=()=>el('#deck-title[data-ready=true]').waitFor();
 try{
  await p.goto(home.href,{waitUntil:'domcontentloaded'});await title();
  // Use the old, unmodified departure plus a distinct history slot. Let
  // the real editor write the preference in this disposable profile.
  const keys=await p.evaluate(({old,history})=>{
   const {KEY,HISTORY_KEY,CATCH_KEY}=DeckCheckpoint;
   localStorage.setItem(KEY,old);
   localStorage.setItem(HISTORY_KEY,history);
   localStorage.setItem(CATCH_KEY,'{}');
   return [KEY,HISTORY_KEY,CATCH_KEY,'ayeaye-crew-names-v1','ayeaye-settings-v1',...DeckCheckpoint.MANUAL_KEYS];
  },{old,history});
  await p.reload({waitUntil:'domcontentloaded'});await title();
  await hit('#title-crew');await hit('#tc-edit');
  await el('#tc-input').fill('星帆');await hit('#tc-save');await hit('#tc-back');
  await hit('#title-settings');await el('#settings-volume').fill('35');
  if(mobile)await hit('#settings-sound');
  await hit('#settings-close');
  const expected=await p.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),keys);
  assert.equal(JSON.parse(expected[4]).enabled,!mobile);
  assert.equal(JSON.parse(expected[4]).volume,.35);
  assert.equal(expected[0]===old&&expected[1]===history&&expected[2]==='{}',true);
  assert.equal(JSON.parse(expected[3])[6],'星帆');
  async function unchanged(stage){
   const changed=await p.evaluate(({keys,expected})=>
    keys.filter((k,i)=>localStorage.getItem(k)!==expected[i]),{keys,expected});
   assert.deepEqual(changed,[],stage+' changed '+changed.join(', '));
  }
  assert.ok(await el('#title-pvp').isEnabled(),'arena unavailable in this build');
  await hit('#title-pvp');
  await el('body[data-pvp=ready] #pvp-start').waitFor();
  await el('#game-loading').waitFor({state:'hidden'});
  await el('#pvp-lesson[open]').waitFor();
  await hit('#lesson-close');
  const arena=new URL(p.url());
  assert.equal(arena.searchParams.get('v'),home.searchParams.get('v'));
  assert.equal(arena.searchParams.get('scene'),'pvp');
  assert.equal(arena.searchParams.get('sandbox'),'1');
  assert.ok(await el('#deck-title').isHidden());
  assert.equal((await el('#pvp-start').innerText()).trim(),'匹配对手');
  assert.equal(await el('#pvp-back').textContent(),'返回主菜单');
  await unchanged('lobby');await shot('lobby');
  await hit('#pvp-start');
  await el('body[data-pvp=search] #pvp-wait').waitFor();
  await el('body[data-pvp=live] #pvp-ai').waitFor({timeout:95000});
  assert.equal(await el('#pvp-kind').textContent(),'红帆 · AI');
  assert.match(await el('#pvp-ai').innerText(),/浮力 100%/);
  assert.match(await el('#pvp-own').innerText(),/浮力 100%/);
  assert.equal(await p.evaluate(()=>DeckDemo.steering.owner),6);
  assert.ok(await el('#pilot-strip').isVisible());
  assert.match(await el('#pvp-clock').innerText(),/\d+\s*米/);
  assert.equal(await p.evaluate(()=>DeckDemo.checkpoint.available),false);
  // A saved mute remains silent on entry. A local change of mind must
  // not overwrite the parent voyage's mix or any save slot.
  const theme=el('#pvp-bgm');
  assert.equal(await el('#game-settings').isVisible(),false);
  assert.equal(await theme.evaluate(a=>a.paused),mobile);
  if(mobile)await hit('#pvp-sound');
  await p.waitForFunction(()=>document.getElementById('pvp-bgm').currentTime>0);
  assert.ok(await theme.evaluate(a=>a.volume>0&&a.volume<=.39*.35&&a.loop));
  if(!mobile)await hit('#pvp-sound');
  assert.equal(await theme.evaluate(a=>a.paused),!mobile);
  await unchanged('match');await shot('match');
  await hit('#pvp-exit');await hit('#pvp-stay');
  assert.ok(await el('#pvp-confirm').isHidden());
  await hit('#pvp-exit');await hit('#pvp-quit');await title();
  assert.equal(p.url(),home.href);
  assert.equal(await p.evaluate(()=>!!window.DeckDemo),false);
  await unchanged('return');
  assert.deepEqual(await p.evaluate(()=>[DeckAudio.state.enabled,DeckAudio.state.volume]),[!mobile,.35]);
  await hit('#title-load');
  assert.equal(await el('.title-save').count(),2);
  assert.match(await el('.title-save').first().innerText(),/900 金/);
  assert.match(await el('.title-save').last().innerText(),/721 金/);
  await hit('#title-back');await hit('#title-continue');
  await p.waitForFunction(()=>window.DeckDemo&&!DeckLoading.opening);
  assert.deepEqual(await p.evaluate(()=>[DeckDemo.ports.state.gold,DeckDemo.sim.crew[6].name,!!DeckDemo.pvp]),[900,'星帆',false]);
  assert.deepEqual(errors,[]);
  console.log(width,'title -> AI match -> cancel exit -> quit -> title -> original departure OK');
 }catch(e){
  console.error(width,p.url(),errors);await shot('failed').catch(()=>{});throw e;
 }finally{await ctx.close()}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{for(const mobile of [false,true])await run(browser,mobile)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
