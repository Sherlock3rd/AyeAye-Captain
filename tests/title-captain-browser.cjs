/* Isolated profiles only. The menu, manual and history paths all need to
 * choose a captain before constructing the live rig and decoding orders. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const base=process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')).href;
const out=path.resolve(process.env.CAPTAIN_OUT||'artifacts/title-captain');
const old=fs.readFileSync(path.join(__dirname,'fixtures/fte-departure.json'),'utf8');
const newer=JSON.parse(old);
newer.data.captainGender='female';newer.data.ports.gold=1250;
const female=JSON.stringify(newer);
fs.mkdirSync(out,{recursive:true});

async function check(browser,mobile){
 const width=mobile?390:1440,height=mobile?844:900;
 const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
  reducedMotion:'reduce',offline:base.startsWith('file:')});
 const page=await ctx.newPage(),errors=[];
 page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push(e.message));
 const $=s=>page.locator(s),hit=s=>mobile?$(s).tap():$(s).click();
 const shot=tag=>page.screenshot({path:path.join(out,tag+'-'+page.viewportSize().width+'.jpg'),quality:92});
 const saved=()=>page.evaluate(()=>localStorage.getItem(DeckCheckpoint.KEY));
 const radio=gender=>'input[name=gender][value='+gender+']';
 const title=async()=>{
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:150000});
  await $('#deck-title[data-ready=true]').waitFor();
  if(await page.locator('#welcome-confirm').isVisible())await page.locator('#welcome-confirm').click();
  assert.equal(await page.evaluate(()=>!!window.DeckDemo),false);
 };
 // Observe the real data URL or sound file, not just the selected radio.
 await page.addInitScript(()=>{
  const get=window.fetch;
  window.banks=[];
  window.fetch=function(url,...args){
   if(window.DeckCaptainOrders){
    if(url===DeckCaptainOrders.src)banks.push('male');
    if(url===DeckCaptainOrders.femaleSrc)banks.push('female');
   }
   return get.call(this,url,...args);
  };
 });
 const opened=async(gender,reset=false)=>{
  await page.waitForFunction(()=>window.DeckDemo&&!DeckLoading.opening,null,{timeout:120000});
  assert.ok(await $('#deck-title').isHidden());
  if(reset)await page.keyboard.press('Shift');
  await page.waitForFunction(()=>DeckAudio.state.voiceAvailable||DeckAudio.state.errors.length);
  assert.deepEqual(await page.evaluate(()=>{
   const d=DeckDemo,art=DeckCharacterArt;
   return [art.captainGender,art.entry(6).key,art.stormCaptain,d.sim.crew[6].name,
    d.sim.crew.length,!!d.world.root.getObjectByName('Jack B female · head'),
    !!d.world.root.getObjectByName('Jack B · head'),banks,DeckAudio.state.errors];
  }),[gender,gender==='female'?'captainFemale':'captain',gender==='female'?'captainStormFemale':'captainStorm',
   '海风',16,gender==='female',gender==='male',[gender],[]]);
 };
 try{
  await title();await hit('#title-crew');
  await hit('button[data-captain=female]');
  assert.equal(await $('.tc-art').evaluate(i=>i.src===DeckCharacterArt.urls.captainFemale),true);
  await hit('#tc-next');assert.ok(await $('.tc-variants').isHidden());
  await hit('#tc-prev');assert.equal(await $('button[data-captain=female]').getAttribute('aria-pressed'),'true');
  await hit('#tc-edit');await $('#tc-input').fill('海风');await hit('#tc-save');await hit('#tc-back');
  assert.deepEqual(await page.evaluate(()=>[DeckCharacterArt.captainGender,window.banks]),['male',[]]);
  await hit('#title-new');
  assert.ok(await $(radio('male')).isChecked());
  assert.deepEqual(await $('.captain-caption b').allTextContents(),['海风','海风']);
  if(mobile)await hit(radio('female'));else await page.keyboard.press('ArrowRight');
  assert.ok(await $(radio('female')).isChecked());
  assert.equal(await saved(),null);
  await shot('selection');
  if(mobile)await hit('#title-confirm');else await page.keyboard.press('Enter');
  await opened('female');assert.equal(await saved(),null);
  assert.equal(await page.evaluate(()=>DeckDemo.fte.state.stage),'intro');
  const voice=await page.evaluate(()=>{
   DeckAudio.silence();
   return [DeckAudio.command('helm'),DeckAudio.state.speaking,Object.keys(DeckCaptainOrders.cues).length];
  });
  assert.deepEqual(voice,[true,'helm',18]);
  console.log(width,'PASS preview, alias, fresh voyage, actor and voice');
  // Start from two distinct departures at the same harbour.
  await page.evaluate(({old,female})=>{
   localStorage.setItem(DeckCheckpoint.KEY,female);
   localStorage.setItem(DeckCheckpoint.HISTORY_KEY,JSON.stringify([{raw:old,book:null}]));
  },{old,female});
  await title();await hit('#title-new');
  assert.ok(await $(radio('female')).isChecked());
  await hit(radio('male'));
  for(const [w,h] of mobile?[[320,568],[568,320],[width,height]]:[[width,height]]){
   await page.setViewportSize({width:w,height:h});
   await shot('restart');
   assert.ok(await $('#title-confirm').evaluate(b=>b.getBoundingClientRect().bottom<=innerHeight+1));
  }
  if(mobile)await hit('#title-back');else await page.keyboard.press('Escape');
  assert.equal(await saved(),female);
  await hit('#title-crew');assert.equal(await $('button[data-captain=female]').getAttribute('aria-pressed'),'true');
  await hit('button[data-captain=male]');await hit('#tc-back');await hit('#title-continue');
  await opened('female');assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),1250);
  assert.ok(await page.evaluate(()=>DeckDemo.checkpoint.save('a')));
  assert.equal(JSON.parse(await saved()).data.captainGender,'female');
  await hit('#game-settings');await hit('#settings-records');
  await hit('[data-manual-save="2"]');
  await $('[data-manual-load="2"]:enabled').waitFor();
  assert.equal(await page.evaluate(()=>DeckManualSaves.list()[1].captainGender),'female');
  await shot('manual');
  console.log(width,'PASS cancelled restart, continue, automatic and manual saves');
  await title();await hit('#title-load');await shot('history');
  const legacy=page.locator('.title-save').filter({hasText:'男船长'});
  assert.equal(await legacy.count(),1);
  assert.match(await $('.title-save').first().innerText(),/女船长/);
  await legacy.click();await opened('male');
  assert.equal(await saved(),old);
  await title();await hit('#title-load');await hit('#title-manual-saves');
  await hit('[data-manual-load="2"]');await hit('#settings-confirm');
  await page.waitForURL(/play=voyage/,{waitUntil:'domcontentloaded',timeout:150000});
  await opened('female',true);
  assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),1250);
  assert.equal(JSON.parse(await saved()).data.captainGender,'female');
  assert.deepEqual(errors,[]);
  console.log(width,'PASS legacy male, historical selection, manual reload and bank after navigation');
 }catch(error){
  console.error(width,errors);await shot('failed').catch(()=>{});throw error;
 }finally{await ctx.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{for(const mobile of [false,true])await check(browser,mobile);}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
