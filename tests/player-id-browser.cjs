/* The ID screen precedes the first ordinary title visit only. Test with
 * disposable browser profiles, never the player's real browser data. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const base=process.env.GAME_URL||pathToFileURL(path.join(__dirname,'../decks.html')).href;
const out=path.resolve(process.env.PROFILE_OUT||'artifacts/player-id');
const old=fs.readFileSync(path.join(__dirname,'fixtures/fte-departure.json'),'utf8');
fs.mkdirSync(out,{recursive:true});
async function check(browser,mobile){
 const width=mobile?390:1440,height=mobile?844:900;
 const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
  reducedMotion:'reduce',offline:base.startsWith('file:')});
 const page=await ctx.newPage(),errors=[];
 page.setDefaultTimeout(35000);
 page.on('pageerror',e=>errors.push(e.message));
 const $=s=>page.locator(s),hit=s=>mobile?$(s).tap():$(s).click();
 const shot=tag=>page.screenshot({path:path.join(out,'profile-qa-'+tag+'-'+page.viewportSize().width+'.png')});
 const visit=async(menu='')=>{
  const url=new URL(base);
  if(menu)url.searchParams.set('menu',menu);
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
 };
 const menuReady=async()=>{
  await $('#title-profile').waitFor();
  assert.equal(await page.evaluate(()=>!!window.DeckDemo),false);
  assert.ok(await $('#settings-window').isHidden());
  assert.ok(await $('.title-front').isVisible());
  assert.ok(await $('#profile-welcome').isHidden());
 };
 const title=async()=>{await visit();await menuReady();};
 const welcome=async()=>{
  await $('#profile-welcome').waitFor();
  for(const s of ['.title-front','#title-new','#title-profile','#title-settings','#settings-window'])
   assert.ok(await $(s).isHidden(),s+' visible before player confirmation');
  assert.equal(await page.evaluate(()=>!!window.DeckDemo),false);
 };
 const ready=()=>page.waitForFunction(()=>window.DeckDemo&&!DeckLoading.opening,null,{timeout:120000});
 const name=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ayeaye-profile-v1'))?.name??null);
 const gameData=()=>page.evaluate(()=>{
  const c=DeckCheckpoint;
  return [c.KEY,c.HISTORY_KEY,c.RECOVERY_KEY,c.CATCH_KEY,...c.MANUAL_KEYS,'ayeaye-crew-names-v1']
   .map(k=>localStorage.getItem(k));
 });
 const close=async()=>{await hit('#settings-close');await $('#settings-window').waitFor({state:'hidden'});};
 const savedAs=async value=>{
  assert.equal(await name(),value);
  assert.ok((await $('#title-profile').textContent()).includes(value));
 };
 const fits=async selectors=>{
  const blocked=await page.evaluate(selectors=>selectors.filter(s=>{
   const e=document.querySelector(s),r=e.getBoundingClientRect();
   return !r.width||!r.height||r.top<-.5||r.bottom>innerHeight+.5||r.left<-.5||r.right>innerWidth+.5||
    !e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  }),selectors);
  assert.deepEqual(blocked,[],'outside or covered at '+JSON.stringify(page.viewportSize())+' '+blocked);
 };
 const roll=async(input,button)=>{
  const before=await $(input).inputValue();
  await hit(button);
  const after=await $(input).inputValue();
  assert.ok(after.trim()&&after!==before);
 };
 const readable=async selector=>{
  const size=await $(selector).evaluate(e=>{
   const container=e.closest('.st-scroll')||e.closest('#profile-welcome')||e.closest('#title-panel');
   const r=e.getBoundingClientRect(),style=getComputedStyle(e);
   return {textWidth:r.width-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight),
    overflow:container.scrollWidth-container.clientWidth};
  });
  assert.ok(size.textWidth>=96&&size.overflow<=1,
   selector+' unreadable at '+page.viewportSize().width+': '+JSON.stringify(size));
 };
 const sizes=mobile?[[320,568],[568,320],[844,390],[width,height]]:[[width,height]];
 const resize=async(w,h)=>{
  await page.setViewportSize({width:w,height:h});
  await page.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[w,h]);
 };
 try{
  await visit();await welcome();
  const empty=await gameData();
  assert.equal(await name(),null);
  assert.ok((await $('#welcome-name').inputValue()).trim());
  for(const [w,h] of sizes){
   await resize(w,h);await welcome();
   await fits(['#welcome-name','#welcome-roll','#welcome-confirm']);
   await readable('#welcome-name');
   await roll('#welcome-name','#welcome-roll');await shot('welcome');
  }
  await page.keyboard.press('Escape');await welcome();
  await $('#welcome-name').fill('  ');await hit('#welcome-confirm');await welcome();
  await $('#welcome-name').fill('风'.repeat(17));await hit('#welcome-confirm');await welcome();
  assert.equal(await name(),null);
  await roll('#welcome-name','#welcome-roll');
  if(!mobile)await $('#welcome-name').fill('云端水手');
  const chosen=await $('#welcome-name').inputValue();
  if(mobile)await hit('#welcome-confirm');else await $('#welcome-name').press('Enter');
  await menuReady();await savedAs(chosen);
  assert.deepEqual(await gameData(),empty);
  await title();await savedAs(chosen);
  await page.evaluate(()=>localStorage.removeItem('ayeaye-profile-v1'));
  if(!mobile){
   for(const [menu,selector] of [['new','#title-confirm'],['crew','#tc-back'],['profile','#profile-name'],['records','#settings-slots']]){
    await visit(menu);await $(selector).waitFor();
    assert.ok(await $('#profile-welcome').isHidden(),menu+' blocked by first visit');
    assert.equal(await name(),null);
    assert.deepEqual(await gameData(),empty);
   }
   console.log(width,'PASS direct links with an empty browser profile');
  }
  console.log(width,'PASS welcome before menu, invalid ID, random or keyboard confirmation and refresh');
  assert.equal(await name(),null);
  await page.evaluate(old=>{
   localStorage.setItem(DeckCheckpoint.KEY,old);
   localStorage.setItem(DeckCheckpoint.MANUAL_KEYS[1],old);
   if(!DeckCrewNames.set(6,'海风').ok)throw Error('crew alias not set');
  },old);
  await title();
  const initial=await gameData();
  assert.equal(initial[0],old);
  assert.ok(await $('#title-continue').isEnabled());
  if(mobile)await hit('#title-profile');
  else{await $('#title-profile').focus();await page.keyboard.press('Enter');}
  assert.equal(await $('#settings-profile').getAttribute('aria-pressed'),'true');
  await roll('#profile-name','#profile-roll');await close();
  assert.equal(await name(),null);
  await hit('#title-profile');
  await $('#profile-name').fill('   ');await hit('#profile-save');
  assert.equal(await name(),null);
  assert.ok(await $('#settings-status.st-alert').isVisible());
  const label='听风寻宝'.repeat(4);
  await $('#profile-name').fill(label);await hit('#profile-save');await close();
  await title();await savedAs(label);
  for(const [w,h] of sizes){
   await resize(w,h);
   await fits(['#title-profile','#title-settings','#title-new','#title-continue']);
   await shot('home');
   await hit('#title-profile');
   await fits(['#settings-close','#settings-profile','#profile-name','#profile-roll']);
   await readable('#profile-name');
   assert.equal(await $('#profile-name').inputValue(),label);
   await $('#profile-name').fill('未保存');await close();
   await hit('#title-new');
   await fits(['#title-back','#title-confirm',
    'input[name=gender][value=male]','input[name=gender][value=female]']);
   assert.equal(await $('.captain-choice input[type=text],#new-profile-name,#new-profile-roll').count(),0);
   assert.deepEqual(await $('.captain-caption b').allTextContents(),['海风','海风']);
   await shot('new');await hit('#title-back');
   await savedAs(label);
  }
  assert.deepEqual(await gameData(),initial);
  console.log(width,'PASS old save skips welcome, cancelled edit, keyboard/touch rename, 16-character ID and captain layout');
  if(!mobile){
   await hit('#title-profile');
   await $('#profile-name').fill('旧输入');
   const other=await ctx.newPage();
   await other.goto(base,{waitUntil:'domcontentloaded',timeout:150000});
   await other.locator('#title-profile').click();
   await other.locator('#profile-name').fill('同航');
   await other.locator('#profile-save').click();
   await other.close();
   await page.waitForFunction(()=>document.querySelector('#title-profile').textContent.includes('同航'));
   await hit('#profile-save');await savedAs('同航');
   assert.ok(await $('#settings-status.st-alert').isVisible());
   await close();
   await hit('#title-profile');await $('#profile-name').fill(label);await hit('#profile-save');await close();
   await hit('#title-new');
   await page.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
     if(key===DeckCheckpoint.HISTORY_KEY)throw new DOMException('full','QuotaExceededError');
     return set.call(this,key,value);
    };
   });
   await hit('#title-confirm');
   assert.ok(await $('#title-warning').isVisible());
   assert.equal(await name(),label);
   assert.deepEqual(await gameData(),initial);
   await title();
   console.log(width,'PASS stale profile warning and atomic restart on unavailable storage');
  }
  await hit('#title-new');
  assert.equal(await page.evaluate(()=>!!window.DeckDemo),false);
  assert.equal(await name(),label);
  assert.deepEqual(await gameData(),initial);
  await hit('input[name=gender][value=female]');
  await hit('#title-confirm');await ready();
  assert.equal(await name(),label);
  assert.deepEqual(await page.evaluate(()=>[DeckCharacterArt.captainGender,DeckDemo.sim.crew[6].name]),['female','海风']);
  const started=await gameData();
  assert.equal(started[0],null);
  assert.equal(JSON.parse(started[1])[0].raw,old);
  assert.deepEqual(started.slice(4),initial.slice(4));
  // The prologue masks the HUD. Resume the archived departure to test
  // the real settings button in port, without bypassing that restriction.
  await title();await savedAs(label);
  await hit('#title-continue');await ready();
  const resumed=await gameData();
  assert.equal(resumed[0],old);
  assert.equal(await name(),label);
  assert.deepEqual(await page.evaluate(()=>[DeckCharacterArt.captainGender,DeckDemo.sim.crew[6].name]),['male','海风']);
  await hit('#game-settings');await hit('#settings-profile');
  await readable('#profile-name');
  assert.equal(await $('#profile-name').inputValue(),label);
  await $('#profile-name').fill('浮光二号');await hit('#profile-save');
  assert.equal(await name(),'浮光二号');
  await shot('ingame');await close();
  assert.equal(await page.evaluate(()=>DeckDemo.sim.crew[6].name),'海风');
  assert.deepEqual(await gameData(),resumed);
  await title();await savedAs('浮光二号');
  assert.deepEqual(errors,[]);
  console.log(width,'PASS new voyage retains ID, in-game rename, manual and historical data, legacy resume');
 }catch(e){
  console.error(width,errors);await shot('failed').catch(()=>{});throw e;
 }finally{await ctx.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{for(const mobile of [false,true])await check(browser,mobile);}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
