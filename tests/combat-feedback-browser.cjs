/* Run the real hull solver, Web Audio mixer and ship camera, both offline
   and against the deployed build. No UI actions are performed at victory. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const width=Number(process.env.DRILL_WIDTH||1366),touch=width<=480;
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
for(const [k,v] of Object.entries({sandbox:1,scene:'battle',drill:'victory',seed:176}))url.searchParams.set(k,v);
const dir=path.resolve('artifacts','combat-feedback',(process.env.GAME_URL?'web-':'local-')+width);
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||
  (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width,height:touch?844:800},isMobile:touch,hasTouch:touch});
 const report={width,errors:[]},errors=report.errors;
 p.on('pageerror',e=>errors.push(e.message));
 p.on('response',r=>{if(r.status()>=400&&!r.url().includes('favicon'))errors.push(r.status()+' '+r.url().slice(0,155))});
 const shot=name=>p.screenshot({path:path.join(dir,name+'.png'),timeout:60000});
 const state=()=>p.evaluate(()=>{
  const d=DeckDemo,q=d.duel,s=d.sailing;
  const el=id=>document.getElementById(id),visible=id=>el(id).checkVisibility();
  const names=['battle','debug','target','foe-flood','foe-duty','distance','enemy-volley','battle-feed','duel-result','leave','maneuvers','boarding'];
  const w=el('battle').getBoundingClientRect(),title=el('target-name').getBoundingClientRect();
  return {active:q.active,history:d.battleHistory.map(r=>[r.result,!!r.wreck]),sunk:q.foe.flood.sunk,
   paused:d.paused,rate:d.rate,speed:s.speed,sail:s.targetSail,position:[s.north,s.east],anchored:s.anchored,
   duty:el('foe-duty').textContent,feed:el('battle-feed').innerText,order:d.orders.battle,
   sight:Object.fromEntries(names.map(id=>[id,visible(id)])),accessible:w.width>0&&w.left>=0&&w.right<=innerWidth&&
    el('battle').contains(document.elementFromPoint(title.x+title.width/2,title.y+title.height/2)),
   sound:DeckAudio.state.cheers,soundErrors:DeckAudio.state.errors,modals:window.resultsShown,
   chorus:d.log.filter(e=>e.kind==='victory').map(e=>[e.id,e.text]),
   aboard:d.sim.crew.filter(c=>!c.dead&&!c.portAway&&!c.ashore).map(c=>c.id),
   bubbles:d.speechVisible.map(e=>[e.key,e.kind]),line:[...document.querySelectorAll('.crew-bubble:not([hidden])')].map(n=>n.innerText),
   camera:d.mode,ended:document.body.hasAttribute('data-end'),
   toast:el('notice').classList.contains('show')?el('notice').textContent:''};
 });
 const noPanel=s=>{
  for(const key of ['battle','target','foe-flood','foe-duty','distance','enemy-volley','leave','duel-result'])assert.equal(s.sight[key],false,key);
  assert.ok(!s.ended&&!s.modals);assert.ok(!s.bubbles.some(([k])=>k.startsWith('enemy-')));
 };
 try{
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:180000});
  await p.waitForFunction(()=>window.DeckDemo?.duel?.active,null,{timeout:90000});
  await p.evaluate(()=>{
   const d=DeckDemo;if(!d.paused)document.getElementById('pause').click();
   d.life.scale=0;d.voyage.chance=0;
   window.resultsShown=0;
   new MutationObserver(records=>{for(const r of records)if(r.oldValue===null||!r.target.hidden)window.resultsShown++})
    .observe(document.getElementById('duel-result'),{attributes:true,attributeOldValue:true,attributeFilter:['hidden']});
   d.advance(.2);
  });
  await p.locator('#game-loading').waitFor({state:'hidden',timeout:90000});
  const normal=report.normal=await state();noPanel(normal);
  assert.ok(normal.sight.maneuvers&&normal.feed.includes('我舰破口')&&!/敌炮|敌舰|敌船|命中率/.test(normal.feed));
  await shot('sea');
  if(touch)await p.locator('#debug-toggle').tap();else await p.keyboard.press('b');
  await p.locator('#battle').waitFor({state:'visible'});
  await p.waitForFunction(()=>DeckAudio.state.cheerReady,null,{timeout:60000});
  const debug=report.debug=await state();await shot('debug');
  assert.ok(debug.sight.debug&&debug.sight['foe-flood']&&debug.sight['enemy-volley']&&debug.duty&&debug.accessible);
  if(touch)await p.locator('#debug-close').tap();else await p.keyboard.press('Escape');
  await p.locator('#battle').waitFor({state:'hidden'});noPanel(report.closed=await state());
  await p.evaluate(()=>{
   const d=DeckDemo,q=d.duel;
   if(!d.orders.battle)document.getElementById('combat').click();
   for(let i=0;i<28&&!q.foe.flood.sinking;i++)d.advance(.5);
   if(!q.foe.flood.sinking)throw Error('ship never started sinking');
   d.advance(4);
  });
  const before=report.before=await state();noPanel(before);assert.ok(before.active&&before.order&&!before.sunk&&!before.sound&&!before.chorus.length);
  await shot('sinking');
  await p.evaluate(()=>{if(DeckDemo.paused)document.getElementById('pause').click()});
  // The ordinary unpause toast is unrelated to the end of a battle.
  await p.waitForFunction(()=>!document.getElementById('notice').classList.contains('show'));
  await p.evaluate(()=>{
   const d=DeckDemo;
   if(!d.duel.active)throw Error('victory reached before the final approach');
   d.advance(3);
   for(let i=0;i<42&&d.duel.active;i++)d.advance(.1);
   d.advance(.65);
  });
  const win=report.win=await state();await shot('cheer');
  noPanel(win);assert.ok(!win.active&&!win.order&&!win.paused&&!win.sight.maneuvers&&win.sunk);
  assert.deepEqual(win.history,[['sunk',true]]);assert.equal(win.sound,1);
  assert.doesNotMatch(win.toast,/胜利|继续航行|获胜/);
  assert.equal(win.camera,'ship');assert.ok(win.sail>0&&win.speed>0&&!win.anchored);
  assert.ok(win.chorus.length>0);assert.deepEqual(win.soundErrors,[]);
  await p.evaluate(()=>DeckDemo.advance(1.35));const replies=report.replies=await state();await shot('replies');
  assert.ok([...win.bubbles,...replies.bubbles].some(([,kind])=>kind==='victory'),'visible celebratory lines');
  await p.evaluate(()=>DeckDemo.advance(8));const after=report.after=await state();noPanel(after);await shot('sailing');
  assert.equal(after.sound,1);assert.equal(after.order,false);assert.notDeepEqual(after.position,win.position);
  assert.deepEqual(after.chorus.map(([id])=>id).sort((a,b)=>a-b),win.aboard);
  assert.ok(after.bubbles.every(([,kind])=>kind!=='victory'));
  assert.deepEqual(errors,[]);
  console.log({width,crew:after.chorus.length,cheers:after.sound,sail:after.sail,history:after.history,errors});
 }catch(e){await shot('failure').catch(()=>{});throw e}
 finally{fs.writeFileSync(path.join(dir,'checks.json'),JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
