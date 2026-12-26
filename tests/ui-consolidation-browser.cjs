const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:390,height:844}}),errors=[],report={checks:[]};p.on('pageerror',e=>errors.push(e.message));
 const show=()=>p.waitForFunction(()=>!document.getElementById('captain-fish').hidden);
 const hide=()=>p.waitForFunction(()=>document.getElementById('captain-fish').hidden);
 const fixture=()=>p.evaluate(()=>{const d=DeckDemo;d.life.scale=0;d.voyage.chance=0;d.routine.meeting.phase='done';d.routine.meeting.day=d.life.day;d.routine.illnessChance=d.routine.fallChance=0;d.sailing.anchored=true;d.sailing.speed=0;d.sailing.targetSail=d.sailing.sail=0;d.orders.battle=false;d.orders.anchor=null;d.orders.pending=null;d.orders.queue.length=0;d.rescue.tasks[6].injured=false;d.routine.needs[6].sick=false;});
 try{
  await p.goto(pathToFileURL(path.resolve('decks.html')).href);await p.waitForFunction(()=>window.DeckDemo);await fixture();
  await p.keyboard.press('Space');assert.equal(await p.evaluate(()=>DeckDemo.paused),true);
  assert.equal(await p.locator('#tasks-open,#tasks-panel,#station-actions,#station-wires').count(),0);
  assert.deepEqual(await p.locator('#bottom-nav>button').evaluateAll(bs=>bs.map(b=>b.id)),['ship-interact','warehouse-open','routine-open','map-open','journal-open']);
  for(const mode of ['ship','1','2','section','cut']){await p.evaluate(mode=>DeckDemo.view(mode),mode);await hide()}
  await p.evaluate(()=>DeckDemo.view('cut'));await p.mouse.move(170,380);await p.mouse.wheel(0,-450);await p.mouse.wheel(0,-450);await show();
  await p.evaluate(()=>DeckDemo.view('0'));await show();
  await p.evaluate(()=>DeckDemo.view(0));
  for(const [key,value,reset] of [['anchored',false,true],['speed',.2,0]]){await p.evaluate(({key,value})=>DeckDemo.sailing[key]=value,{key,value});await hide();await p.evaluate(({key,value})=>DeckDemo.sailing[key]=value,{key,value:reset});await show()}
  for(const [key,value,reset] of [['battle',true,false],['anchor',{type:'weigh'},null],['pending','weigh',null]]){await p.evaluate(({key,value})=>DeckDemo.orders[key]=value,{key,value});await hide();await p.evaluate(({key,value})=>DeckDemo.orders[key]=value,{key,value:reset});await show()}
  await p.evaluate(()=>DeckDemo.orders.queue.push('weigh'));await hide();await p.evaluate(()=>DeckDemo.orders.queue.length=0);await show();
  await p.evaluate(()=>DeckDemo.rescue.tasks[6].injured=true);await hide();await p.evaluate(()=>DeckDemo.rescue.tasks[6].injured=false);await show();
  await p.evaluate(()=>DeckDemo.routine.needs[6].sick=true);await hide();await p.evaluate(()=>DeckDemo.routine.needs[6].sick=false);await show();
  await p.evaluate(()=>DeckDemo.flood.sinking=true);await hide();await p.evaluate(()=>DeckDemo.flood.sinking=false);await show();
  report.checks.push('fishing: near-view, anchor, speed, battle preparation, anchor work/pending/queue, injury, sickness, sinking gates');
  await p.locator('#captain-fish').click();await p.waitForFunction(()=>DeckDemo.fishing.active);await hide();assert.equal(await p.locator('#fish-box').isVisible(),true);
  await p.evaluate(()=>DeckDemo.advance(30));await p.waitForFunction(()=>!!DeckDemo.life.fish);
  await p.evaluate(()=>{DeckDemo.sailing.anchored=false;DeckDemo.advance(.1)});await p.waitForFunction(()=>!DeckDemo.fishing.active);assert.equal(await p.locator('#fish-box').isVisible(),false);
  await fixture();await p.evaluate(()=>DeckDemo.view(0));await show();await p.locator('#captain-fish').click();await p.waitForFunction(()=>DeckDemo.fishing.active);await p.keyboard.press('Escape');await p.waitForFunction(()=>!DeckDemo.fishing.active);
  report.checks.push('fishing opens, reaches actual fishing state, stops on anchor release, Escape exits');
  await p.evaluate(()=>DeckDemo.voyage.history.push({name:'验收遭遇',result:'victory'}));
  await p.locator('#journal-open').click();await hide();assert.match(await p.locator('#journal-voyage').textContent(),/航程/);assert.match(await p.locator('#journal-encounter-list').textContent(),/验收遭遇/);
  await p.locator('#journal-tab-mission').click();assert.equal(await p.locator('#journal-mission').isVisible(),true);await p.locator('#mission-chart').click();assert.equal(await p.locator('#chart-panel').isVisible(),true);await p.keyboard.press('Escape');
  await p.locator('#routine-open').click();assert.equal(await p.locator('.crew-table button').count(),16);assert.equal(await p.locator('#routine-panel #routine-crew').count(),0);
  await p.locator('#crew-card-1').click();assert.equal(await p.locator('#crew-detail progress').count(),1);assert.match(await p.locator('#crew-detail').textContent(),/正在做什么/);
  await p.locator('#crew-locate').click();assert.equal(await p.evaluate(()=>DeckDemo.selection),1);
  await p.locator('#debug-toggle').click();await p.locator('#behavior-open').click();assert.equal(await p.locator('#behavior-panel .behavior-row').count(),16);assert.match(await p.locator('#behavior-panel').textContent(),/执行节点：/);
  await p.keyboard.press('Escape');assert.equal(await p.locator('#behavior-panel').isVisible(),false);assert.equal(await p.locator('#behavior-open').evaluate(e=>e===document.activeElement),true);
  await p.locator('#debug-close').click();report.checks.push('one journal entry, both tabs, map handoff, crew activity and progress, locate, debug button and Escape focus');
  for(const [width,height] of [[320,568],[390,844],[768,1024],[844,390],[1440,900]]){
   await p.setViewportSize({width,height});await p.evaluate(()=>DeckDemo.view(0));await show();
   assert.equal(await p.locator('#station-actions button:visible').count(),0);
   const failures=await p.evaluate(()=>[...document.querySelectorAll('#bottom-nav>button,#captain-fish')].flatMap(b=>{const r=b.getBoundingClientRect();return r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1||!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))?[b.id]:[]}));assert.deepEqual(failures,[]);
   await p.screenshot({path:`artifacts/ui-v020-${width}-deck.png`});
   for(const [open,panel,close] of [['journal-open','journal-panel','#captain-log-close'],['routine-open','routine-panel','#routine-panel .management-header button'],['debug-toggle',null,null]]){
    await p.locator('#'+open).click();if(!panel)continue;
    assert.ok(await p.locator('#'+panel).evaluate(e=>e.scrollWidth<=e.clientWidth+1));await p.screenshot({path:`artifacts/ui-v020-${width}-${panel}.png`});await p.locator(close).click();
   }
   await p.locator('#behavior-open').click();assert.ok(await p.locator('#behavior-panel').evaluate(e=>e.scrollWidth<=e.clientWidth+1));await p.screenshot({path:`artifacts/ui-v020-${width}-behavior.png`});await p.locator('#behavior-panel .management-header button').click();await p.locator('#debug-close').click();
   report.checks.push(`${width}x${height}: no world actions; fishing and nav hit targets; journal, crew and debug windows fit`);
  }
  await p.locator('#debug-toggle').click();await p.locator('#encounter').click();await p.waitForFunction(()=>DeckDemo.duel.active);await hide();if(await p.locator('#debug').isHidden())await p.locator('#debug-toggle').click();await p.locator('#behavior-open').click();assert.match(await p.locator('#enemy-jobs').textContent(),/敌员1/);await p.keyboard.press('Escape');await p.locator('#debug-close').click();
  await p.reload();await p.waitForFunction(()=>window.DeckDemo);await hide();assert.equal(await p.locator('#behavior-panel').isVisible(),false);assert.deepEqual(errors,[]);report.ok=true;
 }catch(e){report.failure=e.stack;await p.screenshot({path:'artifacts/ui-v020-failure.png'});throw e}
 finally{report.errors=errors;fs.writeFileSync('artifacts/ui-v020-report.json',JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
