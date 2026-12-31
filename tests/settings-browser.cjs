/* Settings and manual saves in a fresh profile per device. Exercise only
 * game controls for buying, saving and loading. Server and offline builds
 * run the same test. Version parameters are retained across navigation. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const base=new URL(process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')));
const out=path.resolve(process.env.SETTINGS_OUT||'artifacts/settings-browser');
fs.mkdirSync(out,{recursive:true});
const results={runs:[],errors:[]};
const persist=()=>fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(results,null,2));
const save=i=>'button[data-manual-save="'+i+'"]',load=i=>'button[data-manual-load="'+i+'"]';
const sizes=[[320,568],[568,320],[844,390],[390,844]];
const navigation={waitUntil:'domcontentloaded',timeout:150000};
function address(query=''){
 const u=new URL(base),v=u.searchParams.get('v');
 u.search='';u.hash='';
 if(v)u.searchParams.set('v',v);
 for(const [k,val] of new URLSearchParams(query))u.searchParams.set(k,val);
 return u.href;
}
async function exercise(browser,mobile){
 const width=mobile?390:1440,height=mobile?844:900;
 const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,reducedMotion:'reduce'});
 const p=await ctx.newPage();
 p.setDefaultTimeout(35000);
 const run={width,height,checks:[],images:[]};
 results.runs.push(run);
 p.on('pageerror',e=>results.errors.push({width,error:e.message}));
 const el=s=>p.locator(s);
 const hit=s=>mobile?el(s).tap():el(s).click();
 const tick=n=>p.evaluate(n=>DeckDemo.advance(n),n);
 const shot=async key=>{
  const name=key+'-'+p.viewportSize().width+'.png';
  await p.screenshot({path:path.join(out,name)});run.images.push(name);
 };
 const pass=key=>{console.log(width,'PASS',key);run.checks.push(key);persist()};
 const title=async()=>{
  await p.goto(address(),navigation);
  await el('#deck-title[data-ready=true]').waitFor();
  if(await p.locator('#welcome-confirm').isVisible())await p.locator('#welcome-confirm').click();
  assert.equal(await p.evaluate(()=>!!window.DeckDemo),false);
 };
 const ready=async()=>{
  await p.waitForFunction(()=>window.DeckDemo&&!DeckLoading.opening,null,{timeout:120000});
  assert.ok(await el('#deck-title').isHidden());
 };
 const records=async()=>{
  await hit('#settings-records');await el('#settings-slots').waitFor();
  assert.equal(await el('[data-manual-save]').count(),3);
  assert.equal(await el('[data-manual-load]').count(),3);
 };
 const close=async()=>{await hit('#settings-close');await el('#settings-window').waitFor({state:'hidden'})};
 const open=async(fromTitle=false)=>{
  if(!fromTitle){
   await el('#game-settings').waitFor();
   const covered=await p.evaluate(()=>{
    const gear=document.getElementById('game-settings'),r=gear.getBoundingClientRect();
    const overlap=['hud-compass','debug-toggle'].filter(id=>{
     const q=document.getElementById(id).getBoundingClientRect();
     return Math.min(r.right,q.right)>Math.max(r.left,q.left)&&Math.min(r.bottom,q.bottom)>Math.max(r.top,q.top);
    });
    if(!gear.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))overlap.push('gear blocked');
    return overlap;
   });
   assert.deepEqual(covered,[],'gear must be reachable and clear of the compass and debug control');
  }
  await hit(fromTitle?'#title-settings':'#game-settings');
  await el('#settings-window[open] #settings-prefs').waitFor();
  assert.equal(await el('#settings-general').getAttribute('aria-pressed'),'true');
 };
 const prefs=()=>p.evaluate(()=>{
  const input=id=>document.getElementById('settings-'+id);
  return {enabled:input('sound').checked,volume:Number(input('volume').value)/100,
   quality:input('quality').value,speech:input('speech').value};
 });
 const runtime=async wanted=>{
  await p.waitForFunction(w=>{
   const a=DeckAudio.state,r=document.getElementById('stage').width/innerWidth;
   return a.enabled===w.enabled&&Math.abs(a.volume-w.volume)<.001&&
    (w.quality==='high'?r>=1.49:Math.abs(r-(w.quality==='low'?.75:Math.min(2,devicePixelRatio)))<.01);
  },wanted);
  return p.evaluate(()=>({enabled:DeckAudio.state.enabled,volume:DeckAudio.state.volume,
   pixelRatio:document.getElementById('stage').width/innerWidth}));
 };
 const stored=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ayeaye-settings-v1')));
 const slots=()=>p.evaluate(()=>DeckCheckpoint.MANUAL_KEYS.map(k=>localStorage.getItem(k)));
 const active=()=>p.evaluate(()=>localStorage.getItem(DeckCheckpoint.KEY));
 const state=()=>p.evaluate(()=>{
  const d=DeckDemo,s=d.ports.state;
  return {port:s.docked,phase:s.phase,gold:s.gold,food:d.life.stock.food,water:d.life.stock.water,
   ship:d.ships.state.current,crew:d.sim.crew.length};
 });
 const restore=async(i,expected)=>{
  const raw=(await slots())[i-1];
  await hit(load(i));await el('#settings-ask').waitFor();
  await Promise.all([p.waitForEvent('framenavigated',{predicate:f=>f===p.mainFrame(),timeout:90000}),hit('#settings-confirm')]);
  await p.waitForLoadState('domcontentloaded');await ready();
  assert.deepEqual(await state(),expected,'loaded berth, ship, gold and inventory');
  assert.equal(await active(),raw,'manual load sets the active departure');
  assert.ok(await el('#settings-window').isHidden());
 };
 const fits=async()=>{
  const bad=await p.evaluate(()=>{
   const dialog=document.getElementById('settings-window'),b=dialog.getBoundingClientRect(),bad=[];
   if(b.top<-.5||b.left<-.5||b.right>innerWidth+.5||b.bottom>innerHeight+.5)bad.push('outside viewport');
   for(const e of [dialog,...dialog.querySelectorAll('.st-scroll,button,select,input,h2,.st-top,.st-tabs,#settings-status')]){
    const r=e.getBoundingClientRect();
    if(!r.width)continue;
    if(e.scrollWidth>e.clientWidth+2||r.left<b.left-.5||r.right>b.right+.5)bad.push(e.id||e.tagName);
    if(!e.closest('.st-scroll')&&(r.top<b.top-.5||r.bottom>b.bottom+.5))bad.push(e.id||e.tagName);
    if(e.matches('#settings-close,#settings-general,#settings-records')&&
       !e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))bad.push('blocked '+e.id);
   }
   return bad;
  });
  assert.deepEqual(bad,[],'settings layout '+JSON.stringify(p.viewportSize())+' '+bad.join(', '));
 };
 const resize=async(w,h)=>{
  await p.setViewportSize({width:w,height:h});
  await p.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[w,h]);
 };
 try{
  await title();await open(true);
  assert.deepEqual(await prefs(),{enabled:true,quality:'auto',speech:'auto',volume:1});
  await el('#settings-volume').fill('35');await hit('#settings-sound');
  await el('#settings-quality').selectOption('low');await el('#settings-speech').selectOption('2');
  const quiet={enabled:false,volume:.35,quality:'low',speech:'2'};
  assert.deepEqual(await prefs(),quiet);assert.deepEqual(await stored(),quiet);
  for(const [w,h] of mobile?sizes:[[width,height]]){
   await resize(w,h);await fits();await shot('preferences');
   await records();await fits();
   for(const i of [1,2,3])assert.ok(await el(save(i)).isDisabled()&&await el(load(i)).isDisabled());
   await hit('#settings-general');
  }
  await close();assert.deepEqual(await slots(),[null,null,null]);
  pass('title preferences, empty slots and viewport bounds');
  await p.goto(address('sandbox=1&seed=35'),navigation);await ready();
  run.quiet=await runtime(quiet);
  // Prepare a shortage for a real purchase. Keep random activities from
  // changing stores while the player walks to the counter or reads a quote.
  await p.evaluate(()=>{
   const d=DeckDemo;d.routine.meeting.phase='done';d.routine.illnessChance=d.routine.fallChance=0;
   d.social.state.enabled=false;d.advance(22);
   if(!d.cargo.exchange({food:-3,water:-4},'补给前'))throw Error(d.cargo.reason);
   d.advance(0);
  });
  await open();assert.deepEqual(await prefs(),quiet);
  await hit('#settings-sound');await el('#settings-volume').fill('60');
  await el('#settings-quality').selectOption('high');await el('#settings-speech').selectOption('0');
  const loud={enabled:true,volume:.6,quality:'high',speech:'0'};
  run.loud=await runtime(loud);assert.deepEqual(await stored(),loud);
  await el('#settings-quality').selectOption('auto');
  const normal={...loud,quality:'auto'};run.normal=await runtime(normal);
  await records();
  const before=run.before=await state(),original=await active();
  assert.equal(before.port,'a');assert.equal(before.phase,'moored');
  for(const i of [1,2]){await hit(save(i));assert.ok(await el(load(i)).isEnabled());}
  const initial=await slots();
  assert.ok(initial[0]&&initial[1]&&!initial[2]);assert.equal(await active(),original);
  await shot('dock');await close();
  pass('mute, volume and renderer resolution, two independent manual saves');
  await hit('#shore-go-market');await tick(38);await hit('#port-choice-refill');
  const cost=await p.evaluate(()=>DeckDemo.ports.refillQuote().cost);
  assert.ok(cost>0);assert.deepEqual(await state(),before);
  await hit('#port-choice-confirm');await hit('#port-choice-leave');
  const after=run.after=await state();
  assert.equal(after.gold,before.gold-cost);assert.ok(after.food>before.food&&after.water>before.water);
  if(mobile)await resize(320,568);
  await open();await records();await fits();
  await hit(save(1));await fits();await shot('overwrite');await hit('#settings-cancel');
  assert.deepEqual(await slots(),initial);
  await hit(save(2));await hit('#settings-confirm');await hit(save(3));
  const committed=await slots();
  assert.equal(committed[0],initial[0]);assert.notEqual(committed[1],initial[1]);
  for(const raw of committed.slice(1))assert.equal(JSON.parse(raw).data.ports.gold,after.gold);
  assert.equal(await active(),original);
  await hit(load(1));await hit('#settings-cancel');
  assert.deepEqual(await state(),after);assert.deepEqual(await slots(),committed);
  await fits();await shot('slots');await restore(1,before);
  assert.deepEqual(await slots(),committed);assert.deepEqual(await stored(),normal);
  if(mobile)await resize(width,height);
  pass('port refill, cancel overwrite, confirm overwrite, cancel load and restore prior supplies');
  await p.evaluate(()=>{
   const d=DeckDemo;d.routine.meeting.phase='done';d.voyage.chance=0;
   d.routine.illnessChance=d.routine.fallChance=0;d.advance(22);
  });
  await hit('#shore-recall');await tick(110);
  await el('#game-loading').waitFor({state:'hidden'});
  await hit('#harbor-badge');await hit('#passage-choices button:first-child');
  for(let i=0;i<18&&await p.evaluate(()=>DeckDemo.ports.state.phase!=='sailing');i++)await tick(10);
  assert.equal(await p.evaluate(()=>DeckDemo.ports.state.phase),'sailing');
  await open();await records();await fits();
  for(const i of [1,2,3])assert.ok(await el(save(i)).isDisabled());
  await shot('sailing');assert.deepEqual(await slots(),committed);
  pass('ordinary voyage blocks writes after actual departure');
  await title();await open(true);assert.deepEqual(await prefs(),normal);await close();
  await hit('#title-load');await hit('#title-manual-saves');await el('#settings-slots').waitFor();
  for(const i of [1,2,3])assert.ok(await el(load(i)).isEnabled());
  assert.match(await el('#settings-slots').innerText(),new RegExp(after.gold+' 金'));
  await shot('menu-load');await restore(2,after);
  assert.deepEqual(await slots(),committed);await runtime(normal);
  assert.equal(await p.evaluate(()=>document.body.classList.contains('quiet-crew')),true);
  await open();await hit('#settings-sound');
  await runtime({...normal,enabled:false});await hit('#settings-defaults');
  const defaults={enabled:true,volume:1,speech:'auto',quality:'auto'};
  assert.deepEqual(await prefs(),defaults);assert.deepEqual(await stored(),defaults);
  await runtime(defaults);await close();
  assert.deepEqual(await slots(),committed);
  pass('title load restored post-purchase checkpoint, preferences reset independently');
  // This fixture only sets the anchored position. Use the actual UI to
  // save there, then check the active island and service after reloading.
  await p.evaluate(require('./shipyard-berth.cjs'),'island-13');
  const anchored=run.anchored=await state();
  assert.equal(anchored.port,null);assert.equal(anchored.phase,'sailing');
  await open();await records();await hit(save(3));await hit('#settings-confirm');
  const latest=await slots();assert.deepEqual(latest.slice(0,2),committed.slice(0,2));
  assert.equal(JSON.parse(latest[2]).port,'island-13');await shot('anchorage');
  await restore(3,anchored);
  assert.deepEqual(await p.evaluate(()=>[DeckDemo.journal.passage.current().id,
   DeckDemo.sailing.anchored,DeckDemo.ports.shipyard()?.id]),['island-13',true,'island-13']);
  pass('anchored island reload preserves shipyard access');
  const main=await active();
  await p.goto(address('sandbox=1&scene=route&origin=a&seed=35'),navigation);await ready();
  assert.equal(await p.evaluate(()=>DeckSceneLab.preview),true);
  await open();await hit('#settings-records');
  assert.equal(await el('[data-manual-save],[data-manual-load]').count(),0);
  assert.match(await el('#settings-status').innerText(),/演练/);
  await shot('practice');assert.deepEqual(await slots(),latest);assert.equal(await active(),main);
  pass('practice hides slots and leaves manual and automatic data intact');
  run.ok=true;
 }catch(e){
  run.failure=e.message;
  run.context=await p.evaluate(()=>({
   status:document.getElementById('settings-status')?.innerText,
   dialogs:Array.from(document.querySelectorAll('dialog[open]'),d=>d.id),
   stage:window.DeckDemo?.fte.state.stage,phase:window.DeckDemo?.ports.state.phase,
   settings:window.DeckSettings?.active,ratio:document.getElementById('stage')?.width/innerWidth
  })).catch(()=>null);
  await shot('failed').catch(()=>{});
  console.error(width,run.context,e.stack);throw e;
 }finally{persist();await ctx.close()}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{
  for(const mobile of [true,false])await exercise(browser,mobile);
  assert.deepEqual(results.errors,[]);results.ok=true;
  console.log('Settings and manual saves passed on desktop and touch.');
 }finally{persist();await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
