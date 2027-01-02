/* Runs against the single-file game by default. Set GAME_URL for the
   locally served pages build. Browser storage belongs to a fresh context. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const url=process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')).href;
const out=path.resolve('artifacts',process.env.GAME_URL?'pvp-web':'pvp-offline');
fs.mkdirSync(out,{recursive:true});
const errors=[],checks=[];
const advance=(frame,t)=>frame.evaluate(t=>DeckDemo.advance(t),t);
const snapshot=frame=>frame.evaluate(()=>{
 const d=DeckDemo,b=d.pvp.opponent,q=d.duel;
 const ship=b.anchor.getWorldPosition(new THREE.Vector3()).project(d.camera);
 const theme=document.getElementById('pvp-bgm');
 return {phase:d.pvp.phase,paused:d.paused,time:q.elapsed,result:q.result,history:d.battleHistory.length,
   casualties:d.battleHistory.at(-1)?.casualties,
   active:d.fleet.filter(f=>f.active).length,patrol:d.voyage.ships.length,
   seed:q.seed,range:q.range,ammo:[d.life.stock.ammo,b.life.state.stock.ammo],timber:[d.life.stock.timber,b.life.state.stock.timber],
   types:[d.sailing.shipId,b.motion.state.shipId],crew:[d.sim.crew,b.crew].map(list=>list.filter(c=>!c.ashore&&!c.portAway).length),
   masts:[d.physics.length,b.world.rig.children.filter(o=>o.name.startsWith('Rigid mast')).length],
   visible:[d.world.root.visible,b.anchor.visible],shots:[q.fired,q.incoming],hits:[q.hits,q.taken],
   heading:[d.sailing.heading,b.motion.state.heading],owner:d.steering.owner,auto:q.auto,
   overview:document.body.hasAttribute('data-fleet'),offscreen:Math.abs(ship.x)>1||Math.abs(ship.y)>1,
   sinking:[d.flood.sinking,b.flood.sinking],hp:[...document.querySelectorAll('#pvp-score i')].map(el=>+el.getAttribute('aria-valuenow')),
   sound:{paused:theme.paused,loop:theme.loop,track:theme.getAttribute('src')===DeckPvpTheme,errors:DeckAudio.state.errors},
   sunk:[d.flood.sunk,b.flood.sunk],danger:DeckFlood.danger,water:[d.flood.total,b.flood.total],
   remaining:[d.sailing,b.motion.state].map(s=>DeckPvp.clearance(s)),
   storage:JSON.stringify(Object.entries(localStorage).sort()),checkpoint:d.checkpoint.available,
   unrelated:['#bottom-nav','#debug-toggle','#navigation-bar','#gold-resource','#helm-menu #morning-open','#lighting-commands',
     '#map-open','#handover','#pilot','[data-order=ram]','[data-order=hold]','[data-order=standDown]','#board','[data-order=evade]','#leave','#wreck','#duel-result','#scene-exit',
     '#music-panel','#audio-toggle','#ship-interactions','#salvage-panel','#harbor-badge','#pvp-port','#notice'].filter(id=>document.querySelector(id)?.getClientRects().length),
   overflow:document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1};
});
async function ready(p){
 await p.waitForFunction(()=>!!window.DeckDemo,null,{timeout:120000});
 await p.locator('#game-loading').waitFor({state:'hidden',timeout:120000});
 if(await p.locator('#pvp-lesson[open]').count())await p.locator('#lesson-close').click();
}
async function enter(p,query){
 const u=new URL(url);for(const [k,v]of Object.entries(query))u.searchParams.set(k,v);
 await p.goto(u.href,{waitUntil:'domcontentloaded',timeout:120000});await ready(p);
}
const shot=(p,name)=>p.screenshot({path:path.join(out,name+'.png'),timeout:45000});
async function usable(p,selectors){
 const misses=await p.evaluate(ids=>ids.filter(id=>{
   const b=document.querySelector(id),r=b?.getBoundingClientRect();
   return !r||r.width<24||r.height<22||r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1||
     !b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
 }),selectors);
 assert.deepEqual(misses,[],'covered, tiny or clipped controls: '+misses.join(', '));
}
async function verifyHud(p){
 const state=await snapshot(p);
 assert.deepEqual(state.unrelated,[]);
 assert.equal(state.overflow,false);
 assert.equal(state.sound.track,true);assert.equal(state.sound.loop,true);assert.deepEqual(state.sound.errors,[]);
 assert.deepEqual(state.hp,state.water.map((v,i)=>state.sinking[i]?0:Math.max(1,Math.round(100*(1-v/state.danger)))));
 assert.equal(state.patrol,0);assert.equal(state.active,1);
 assert.ok(state.remaining.every(r=>r>-.0001));
 assert.equal(state.checkpoint,false);
 return state;
}
async function initial(p){
 const state=await verifyHud(p);
 assert.equal(state.phase,'ready');assert.equal(state.time,0);
 assert.ok(await p.locator('#pilot-strip').isHidden()&&await p.locator('#maneuvers').isHidden());
 assert.equal(state.offscreen,true);assert.equal(state.overview,false);
 assert.equal(state.owner,6);assert.deepEqual(state.heading,[0,180]);
 assert.equal(Math.round(state.range),240);assert.deepEqual(state.hp,[100,100]);
 assert.equal(state.sound.paused,true);assert.equal(await p.locator('#music-panel').count(),0);
 assert.deepEqual(state.visible,[true,true]);
 assert.deepEqual(state.crew,[16,16]);assert.deepEqual(state.types,['nemesis','nemesis']);
 assert.deepEqual(state.masts,[3,3]);assert.deepEqual(state.timber,[32,32]);assert.deepEqual(state.ammo,[160,160]);
 assert.deepEqual(state.water,[0,0]);assert.equal(state.history,0);
 await usable(p,['#pvp-start','#pvp-exit']);
 assert.ok(await p.locator('#pvp-heading').isVisible());
 assert.equal(await p.locator('#pvp-heading').textContent(),'海上对决');
 assert.equal((await p.locator('#pvp-start').innerText()).trim(),'匹配对手');
 assert.ok(!(await p.locator('.pv-duo').first().innerText()).includes('AI'));
 assert.ok(await p.locator('#pvp-score').isHidden());
 assert.equal(await p.locator('#pvp-sheet .pv-flag:visible').count(),2);
 return state;
}
async function queue(p){
 const waiting=await snapshot(p);
 assert.equal(waiting.phase,'search');assert.equal(waiting.time,0);
 assert.equal(waiting.history,0);assert.equal(waiting.sound.paused,true);
 assert.ok(await p.locator('#pvp-countdown').isHidden());
 assert.equal((await p.locator('#pvp-start').innerText()).trim(),'取消匹配');
 assert.ok(await p.locator('#pvp-search-bar').isVisible());
 // The simulation clock must not shortcut a real matchmaking deadline.
 await advance(p,60);
 assert.equal((await snapshot(p)).phase,'search');
 await p.waitForFunction(()=>DeckDemo.pvp.phase==='match',null,{timeout:65000});
 const ms=await p.evaluate(()=>window.waitMeasurements.at(-1));
 assert.ok(ms>=29980,'AI appeared too early: '+ms);
 assert.equal(await p.locator('#pvp-kind').textContent(),'红帆 · AI');
 assert.ok(await p.locator('#pvp-countdown').isVisible());
 console.log('AI matched after',ms,'ms');
}
async function replay(p,previous){
 await p.locator('#pvp-start').click();
 await p.waitForURL(u=>u.searchParams.get('seed')!==String(previous.seed),{timeout:120000});
 await ready(p);
 await queue(p);
 const next=await verifyHud(p);
 assert.notEqual(next.seed,previous.seed);
 assert.equal(next.phase,'match','one action starts a fresh countdown');
 assert.equal(next.time,0);assert.equal(next.history,0);
 assert.deepEqual(next.shots,[0,0]);assert.deepEqual(next.hp,[100,100]);
 assert.equal(next.storage,previous.storage);
 assert.equal(await p.evaluate(()=>location.hash),'');
 assert.ok(await p.locator('#pvp-countdown').isVisible());
 assert.ok(await p.locator('#pvp-card').isHidden());
 return next;
}
async function report(p,end){
 await usable(p,['#pvp-start','#pvp-back','#pvp-track']);
 assert.ok(await p.locator('#pvp-heading').isVisible());
 assert.ok(await p.locator('#pvp-score').isHidden());
 const stats=await p.locator('#pvp-tally>div').evaluateAll(rows=>
    rows.map(row=>Array.from(row.querySelectorAll('b'),el=>el.textContent)));
 assert.deepEqual(stats[0],end.hp.map(n=>n+'%'));
 assert.deepEqual(stats[1],end.hits.map((n,i)=>n+' / '+end.shots[i]));
 assert.deepEqual(stats[2],end.hits.map((n,i)=>end.shots[i]?Math.round(100*n/end.shots[i])+'%':'—'));
 const losses=end.casualties.map(({wounded,dead})=>wounded+' 伤 · '+dead+' 亡');
 assert.deepEqual(stats[4],losses);
 assert.deepEqual(stats[5],end.timber.map(String));
 assert.equal(await p.locator('#pvp-tally span').nth(4).textContent(),'船员伤亡');
 await p.locator('#pvp-track').click();
 await usable(p,['#pv-close','#pv-play','#pv-slider','.pv-events button:last-child']);
 assert.equal(await p.locator('#pv-separation').innerText(),'240 米');
 for(const i of [0,1])assert.equal(await p.locator('#pv-loss-'+i).innerText(),'0 伤 · 0 亡');
 await p.locator('#pv-play').click();
 await p.waitForFunction(()=>document.getElementById('pv-slider').valueAsNumber>0);
 await p.locator('.pv-events button:last-child').click();
 assert.equal(await p.locator('#pv-play').textContent(),'重放');
 for(const i of [0,1]){
   assert.equal(await p.locator('#pv-water-'+i).innerText(),end.hp[i]?'浮力 '+end.hp[i]+'%':'已下沉');
   assert.equal(await p.locator('#pv-hit-'+i).innerText(),'命中 '+end.hits[i]+' 发');
   assert.equal(await p.locator('#pv-loss-'+i).innerText(),losses[i]);
 }
 assert.equal(await p.locator('#pv-slider').evaluate(e=>e.valueAsNumber),Math.round(end.time*1000));
 await p.locator('#pv-slider').press('ArrowLeft');
 assert.equal(await p.locator('#pv-slider').evaluate(e=>e.valueAsNumber),Math.max(0,Math.round(end.time*1000)-1000));
 await p.locator('.pv-events button:first-child').click();
 assert.equal(await p.locator('#pv-slider').evaluate(e=>e.valueAsNumber),0);
 await p.locator('#pv-close').click();await p.locator('#pvp-review').waitFor({state:'detached'});
 assert.equal((await snapshot(p)).time,end.time);
}
async function checkCrew(p){
 assert.ok(await p.locator('#helm-toggle').isHidden());
 assert.ok(await p.locator('#helm').isHidden());
 assert.ok(await p.locator('#battle-crew').isVisible());
 const info=await p.evaluate(()=>{
   const d=DeckDemo,box=document.getElementById('battle-crew'),feed=box.parentElement;
   const fit=el=>el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1;
   const ready=d.sim.crew.filter(c=>!c.dead&&!c.overboard&&!d.rescue.tasks[c.id]?.injured).length;
   return {value:box.textContent,expected:'健康 '+ready+'/16',fit:fit(box)&&fit(feed)&&fit(feed.firstElementChild)};
 });
 assert.equal(info.value,info.expected);
 assert.ok(info.fit,JSON.stringify(info));
}
async function checkActionRow(p){
 const ids=['#rush-order','#full-speed-order','#tactical-toggle','#salvo-trigger'];
 const boxes=await Promise.all(ids.map(id=>p.locator(id).boundingBox()));
 for(const [i,b] of boxes.entries()){
   assert.ok(b&&Math.abs(b.y-boxes[0].y)<1,ids[i]+' must stay on the action row');
   if(i)assert.ok(boxes[i-1].x+boxes[i-1].width<=b.x,ids[i]+' is out of order');
 }
 assert.ok(boxes[3].width>=boxes[2].width*1.18,'fire must have the widest tap area on the right');
 return boxes;
}
async function start(p){
 await p.locator('#pvp-start').click();
 await queue(p);
 assert.ok(await p.locator('#pilot-strip').isHidden());
 await advance(p,3.5);
 const opening=await snapshot(p);
 assert.equal(opening.phase,'live');assert.equal(opening.owner,6);assert.equal(opening.auto,true);
 assert.equal(await p.evaluate(()=>DeckDemo.duel.tactic),'engage');
 assert.ok(await p.locator('#engage-order').isHidden());
 assert.equal(await p.locator('#salvo-trigger').textContent(),'自动');
 await checkActionRow(p);
 assert.ok(await p.locator('[data-order=ram]').isHidden()&&await p.locator('#handover').isHidden());
 assert.ok(opening.offscreen&&!opening.overview&&opening.range<240);
 assert.ok(await p.locator('#tactical-more').isHidden());
 await usable(p,['[data-turn="-1"]','[data-turn="1"]','#pvp-sound']);
 await checkCrew(p);
 await usable(p,['#pvp-exit','#pvp-pause','#fleet-view','#tactical-toggle','#salvo-trigger','[data-order=chain]']);
}
async function finish(p,original){
 for(let i=0;i<9&&!(await snapshot(p)).result;i++)await advance(p,60);
 await p.waitForTimeout(850);
 const end=await verifyHud(p);
 assert.equal(end.phase,'end',JSON.stringify(end));
 assert.equal(end.history,1);
 assert.ok(end.shots[1]>0&&end.hits[1]>0);
 assert.equal(end.result,end.sinking[0]?end.sinking[1]?'draw':'wreck':'sunk');
 assert.ok(end.sinking.some(Boolean));assert.equal(end.sound.paused,true);
 assert.ok(await p.locator('#maneuvers').isHidden()&&await p.locator('#pilot-strip').isHidden());
 assert.deepEqual(end.ammo,end.shots.map(n=>160-n));
 assert.equal(end.storage,original.storage);
 await usable(p,['#pvp-start','#pvp-back']);
 await advance(p,11);const frozen=await snapshot(p);
 assert.deepEqual(frozen.sunk,end.sinking);assert.deepEqual(frozen.shots,end.shots);
 assert.deepEqual(frozen.hp,end.hp);assert.equal(frozen.time,end.time);assert.equal(frozen.history,1);
 return end;
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||
  (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),args:['--enable-unsafe-swiftshader']});
 const create=async(width,height,touch)=>{
   const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
   await p.addInitScript(()=>{
     let start;
     window.waitMeasurements=[];
     new MutationObserver(()=>{
       if(document.body?.dataset.pvp==='search')start=performance.now();
       if(document.body?.dataset.pvp==='match')window.waitMeasurements.push(performance.now()-start);
     }).observe(document,{subtree:true,attributeFilter:['data-pvp']});
   });
   p.setDefaultTimeout(45000);
   p.on('pageerror',e=>errors.push(e.stack.slice(0,850)));
   p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errors.push(m.text().slice(0,500))});
   p.on('response',r=>{if(r.status()>=400&&!r.url().includes('favicon'))errors.push(r.status()+' '+r.url().slice(0,160))});
   return p;
 };
 try{
   const d=await create(1366,768,false);
   await enter(d,{sandbox:1,scene:'pvp',seed:3});
   const desktop=await initial(d);await shot(d,'01-ready');
   await d.locator('#pvp-start').click();
   assert.ok(await d.locator('#pvp-wait').isVisible());await shot(d,'01-queue');
   await d.locator('#pvp-start').click();
   assert.equal((await initial(d)).seed,desktop.seed);
   await start(d);
   await d.waitForFunction(()=>document.getElementById('pvp-bgm').currentTime>0);
   await shot(d,'01-opening');
   await d.locator('#pvp-sound').click();assert.ok((await snapshot(d)).sound.paused);
   await d.locator('#pvp-sound').click();
   await d.waitForFunction(()=>!document.getElementById('pvp-bgm').paused);
   await d.locator('#pvp-pause').click();const t=(await snapshot(d)).time;await d.waitForTimeout(350);
   assert.equal((await snapshot(d)).time,t);assert.ok((await snapshot(d)).sound.paused);
   assert.deepEqual(await d.locator('#ammo-rack kbd:visible').allTextContents(),['U','I','O']);
   assert.equal(await d.locator('#salvo-trigger').getAttribute('aria-keyshortcuts'),'J');
   assert.equal(await d.locator('#tactical-toggle').getAttribute('aria-keyshortcuts'),'K');
   assert.ok(await d.locator('#salvo-trigger').isDisabled());
   await d.keyboard.press('j');
   assert.deepEqual((await snapshot(d)).ammo,[160,160]);
   // A tall display cutout moves the entire HUD, including the radar
   // and transient notices, below the score and tool row.
   const safe=await d.context().newCDPSession(d),size=d.viewportSize();
   try{
     await d.setViewportSize({width:393,height:852});
     await safe.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:59,bottom:34,left:0,right:0}});
     await d.waitForFunction(()=>document.getElementById('pvp-score').getBoundingClientRect().top>=59);
     assert.ok(await d.evaluate(()=>{
       const box=id=>document.getElementById(id).getBoundingClientRect();
       return box('pvp-radar').top>box('pvp-score').bottom&&box('pvp-alert').top>box('pvp-tools').bottom&&
         box('pilot-strip').bottom<=innerHeight-34;
     }));
     await d.setViewportSize({width:568,height:320});
     await safe.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:0,bottom:20,left:28,right:28}});
     await d.waitForFunction(()=>document.getElementById('pilot-strip').getBoundingClientRect().left>=28);
     const clearTools=selector=>d.evaluate(selector=>{
       const rect=q=>document.querySelector(q).getBoundingClientRect();
       const tools=rect('#pvp-tools'),view=rect(selector),radar=rect('#pvp-radar');
       return view.width>0&&tools.right<=innerWidth-28&&rect('#pvp-sound').height>=40&&
         (view.top>tools.bottom||view.right<tools.left)&&view.left>radar.right;
     },selector);
     assert.ok(await clearTools('#battle-feed'),'sound control must clear the reload status');
     await usable(d,['#salvo-trigger','#tactical-toggle']);
     await d.locator('#tactical-toggle').click();
     assert.ok(await d.locator('#tactical-more').isHidden());
     await usable(d,['#rush-order','#full-speed-order']);
     await checkCrew(d);
     await d.locator('#tactical-toggle').click();
     await checkCrew(d);
     await shot(d,'01-landscape-insets');
   }finally{
     await safe.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:0,bottom:0,left:0,right:0}});
     await safe.detach();await d.setViewportSize(size);
   }
   await d.keyboard.press('g');
   assert.equal((await snapshot(d)).owner,6);
   assert.ok(await d.locator('#handover').isHidden());
   assert.ok(await d.locator('#pvp-weather').isVisible());
   assert.ok((await d.locator('#pvp-range').innerText()).match(/距界 \d+ 米/));
   assert.equal(await d.locator('#auto-fire').innerText(),'自由开火');
   await advance(d,Math.max(0,6-t));
   assert.equal(await d.evaluate(()=>DeckDemo.duel.tactic),'engage');
   assert.equal(await d.evaluate(()=>DeckDemo.duel.auto),true);
   assert.deepEqual((await snapshot(d)).shots,[0,0]);
   await advance(d,12);await d.waitForTimeout(1200);
   assert.equal((await snapshot(d)).overview,true);
   assert.equal((await snapshot(d)).offscreen,false);
   await d.locator('#fleet-view').click();assert.equal(await d.locator('#fleet-view').getAttribute('aria-pressed'),'false');
   await d.locator('#fleet-view').click();assert.equal(await d.locator('#fleet-view').getAttribute('aria-pressed'),'true');
   await d.locator('#pvp-pause').click();
   await d.locator('#pvp-exit').click();const paused=await snapshot(d);
   await d.waitForTimeout(350);assert.equal((await snapshot(d)).time,paused.time);
   assert.ok((await snapshot(d)).sound.paused);
   await d.locator('#pvp-stay').click();
   await advance(d,Math.max(0,34-(await snapshot(d)).time));
   const fired=await verifyHud(d);
   assert.equal(await d.evaluate(()=>DeckDemo.duel.tactic),'engage');
   assert.ok(fired.shots.every(n=>n>0),JSON.stringify(fired));await shot(d,'02-exchange');
   // The longer arena gives the captain a choice about the next pass.
   assert.equal((await snapshot(d)).owner,6);
   const standard=await finish(d,desktop);
   assert.ok(standard.hits.every(n=>n>0));
   checks.push(standard);await shot(d,'04-result');
   await report(d,standard);
   const fresh=await replay(d,desktop);
   // Hold fire while the gunners load, then switch back without advancing
   // the paused clock. Only J can have fired the volley on this frame.
   await advance(d,3.5);await d.locator('#pvp-pause').click();
   await d.keyboard.press('k');
   assert.ok(await d.locator('#tactical-more').isHidden()&&await d.locator('[data-order=engage]').isHidden());
   assert.match(await d.locator('#salvo-trigger').textContent(),/^开火/);
   await d.evaluate(()=>{
     const g=DeckDemo,other=g.pvp.opponent;
     while(!g.orders.loaded&&g.duel.elapsed<16)g.advance(.25);
     const beam=g.orders.side==='port'?-1:1;
     Object.assign(other.motion.state,DeckTactics.offset(g.sailing,0,beam*DeckTactics.metre*68));
     g.advance(.05);
   });
   assert.equal((await snapshot(d)).auto,false);
   await d.keyboard.press('k');
   assert.ok(await d.locator('#tactical-more').isHidden()&&await d.locator('#salvo-trigger').isEnabled());
   assert.equal(await d.locator('#salvo-trigger').textContent(),'自动');
   await d.keyboard.press('j');
   const volley=await snapshot(d);
   assert.ok(volley.auto&&volley.shots[0]>0);
   assert.equal(volley.ammo[0],160-volley.shots[0]);
   await d.keyboard.press('j');
   assert.equal((await snapshot(d)).ammo[0],volley.ammo[0]);
   // The effect underline ends after ten seconds. Both cooldowns continue
   // without changing slots, even if the captain switches fire discipline.
   const skills=['#rush-order','#full-speed-order'].map(id=>d.locator(id));
   const positions=()=>checkActionRow(d);
   const readyPositions=await positions();
   await d.keyboard.press('t');await d.keyboard.press('y');
   await advance(d,.5);await d.locator('#tactical-toggle').click();
   for(const b of skills){
     assert.ok(await b.isDisabled());assert.match(await b.textContent(),/中冷却 60s/);
   }
   assert.deepEqual(await positions(),readyPositions);
   assert.ok(await d.locator('#tactical-more').isHidden());
   await advance(d,10);
   for(const b of skills)assert.match(await b.textContent(),/冷却 50s/);
   assert.deepEqual(await positions(),readyPositions);
   await d.keyboard.press('k');
   // A sustained critical level ends a match on the confirmation tick.
   // Brief flooding still allows a repair and the last buoyancy point.
   await d.evaluate(()=>{DeckDemo.pvp.opponent.flood.water.fill(.75);DeckDemo.advance(.6)});
   const crisis=await verifyHud(d);
   assert.equal(crisis.result,null);assert.equal(crisis.hp[1],1);
   await d.evaluate(()=>{DeckDemo.pvp.opponent.flood.water.fill(.15);DeckDemo.advance(.5)});
   assert.ok((await snapshot(d)).hp[1]>1);
   await d.evaluate(()=>{DeckDemo.pvp.opponent.flood.water.fill(.75);DeckDemo.advance(1.3)});
   const win=await verifyHud(d);
   assert.equal(win.result,'sunk');assert.equal(win.hp[1],0);
   assert.equal(win.sunk[1],false);assert.equal(win.sinking[1],true);assert.equal(win.history,1);
   assert.equal(await d.locator('#pvp-card h1').innerText(),'胜利');
   await usable(d,['#pvp-start','#pvp-back']);await shot(d,'03-confirmed');
   await advance(d,11);assert.equal((await snapshot(d)).time,win.time);
   await report(d,win);
   await replay(d,fresh);await advance(d,3.5);
   await d.locator('#pvp-pause').click();
   // Bring the two loaded beams together. Leave the crew, rifle rolls,
   // damage and rescue on the real simulation, including the red models.
   const exchange=await d.evaluate(()=>{
     const game=DeckDemo,other=game.pvp.opponent,s=game.sailing,q=game.duel;
     const ready=t=>t.filter(j=>j.kind==='smallarms'&&j.working).length;
     while(q.elapsed<21&&(ready(game.rescue.tasks)<3||ready(other.rescue.state.tasks)<3))game.advance(.1);
     const flank=game.orders.side==='port'?-1:1;
     const heading=DeckTactics.norm(s.heading+(game.orders.side===other.orders.state.side?180:0));
     Object.assign(other.motion.state,DeckTactics.offset(s,0,flank*DeckTactics.metre*28),{heading});
     Object.assign(other.helm.state,{heading,course:heading});
     game.advance(.03);
     return [[game.world,q,game.rescue],[other.world,other.duel.state,other.rescue.state]].map(([world,state,rescue])=>{
       let armed=0,flashes=0;
       world.root.traverseVisible(o=>{if(o.name==='Crew musket')armed++;if(o.name==='Musket flash')flashes++;});
       const fired=state.musketFire.filter(z=>z.ours);
       // A hand hit in the same exchange drops the weapon immediately.
       // The free tracer still travels even if that gun is no longer held.
       const standing=fired.filter(z=>!rescue.tasks[z.gunner].injured).length;
       return {armed,flashes,standing,fired:fired.length,hits:fired.filter(z=>z.hit).length,
        hurt:rescue.tasks.filter(t=>t.injured&&t.reason.includes('火枪')).length};
     });
   });
   console.log('Rifles',exchange);
   await checkCrew(d);
   for(const [i,r] of exchange.entries()){
     assert.ok(r.armed>=r.flashes&&r.fired>=3,JSON.stringify(exchange));
     assert.equal(r.flashes,r.standing);
     assert.equal(r.hits,exchange[1-i].hurt);
   }
   await shot(d,'03-muskets');
   await d.evaluate(()=>{
     for(const flood of [DeckDemo.flood,DeckDemo.pvp.opponent.flood])flood.water.fill(.8);
     DeckDemo.advance(1.3);
   });
   const tie=await verifyHud(d);
   assert.equal(tie.result,'draw');assert.equal(tie.history,1);
   assert.deepEqual(tie.sinking,[true,true]);assert.deepEqual(tie.sunk,[false,false]);
   assert.equal(await d.locator('#pvp-card h1').textContent(),'平局');
   await report(d,tie);
   assert.equal(tie.storage,fresh.storage);
   await d.close();

   const p=await create(390,844,true);
   await enter(p,{sandbox:1,seed:35});
   await p.evaluate(()=>{
     localStorage.setItem('ayeaye-departure-v1','unrelated saved voyage');
     localStorage.setItem('ayeaye-catch-journal-v1','old book');
     localStorage.setItem('ayeaye-pvp-lesson-v1','1');
     if(!DeckDemo.paused)document.getElementById('pause').click();
   });
   const campaign=()=>p.evaluate(()=>JSON.stringify([DeckDemo.sailing.time,DeckDemo.ports.state.gold,
     DeckDemo.life.stock,DeckDemo.sim.crew.map(c=>[c.x,c.z,c.ashore,c.path]),DeckDemo.journal.state, Object.entries(localStorage).sort()]));
   const saved=await campaign();
   await usable(p,['#pvp-port','#shore-recall','#shore-crew-overview','#shore-warehouse']);
   await shot(p,'05-port');await p.locator('#pvp-port').tap();
   const child=await p.locator('#pvp-window iframe').elementHandle().then(el=>el.contentFrame());await ready(child);
   const phone=await initial(child);await shot(p,'06-phone');
   await start(child);
   // Resize and screenshot time varies enormously on software WebGL. Freeze
   // the live clock and step only the orders, before the first broadsides
   // can damage the rudder or interrupt a captain walking to the wheel.
   await child.locator('#pvp-pause').tap();
   assert.equal((await snapshot(child)).paused,true);
   await child.locator('#tactical-toggle').tap();
   await usable(child,['[data-order=chain]','#salvo-trigger','#rush-order','#full-speed-order','#tactical-toggle']);
   await verifyHud(child);
   assert.equal(await child.locator('#auto-fire').innerText(),'听令开火');
   assert.ok(await child.locator('#tactical-more').isHidden());await advance(child,3);
   assert.equal(await child.evaluate(()=>DeckDemo.duel.auto),false);
   const wheel=['[data-turn="-1"]','[data-turn="1"]'];
   for(const [width,height] of [[320,568],[568,320],[844,390],[390,844]]){
     await p.setViewportSize({width,height});await p.waitForTimeout(400);
     await checkCrew(child);
     await usable(child,['#pvp-exit','#pvp-pause','#fleet-view','#tactical-toggle','#salvo-trigger']);
     assert.ok(await child.evaluate(()=>{
       const box=id=>document.getElementById(id).getBoundingClientRect();
       const guns=box('maneuvers'),wheel=box('pilot-strip'),ammo=box('ammo-rack'),fire=box('salvo-trigger');
       const controls=['salvo-trigger','tactical-toggle','rush-order','full-speed-order'].map(id=>document.getElementById(id));
       return controls.every(b=>b.scrollHeight<=b.clientHeight+1&&b.scrollWidth<=b.clientWidth+1)&&
         guns.height<=72&&Math.abs(ammo.top-fire.top)<1&&
         (guns.bottom+2<=wheel.top||wheel.right+2<=guns.left)&&
         Math.min(ammo.height,fire.height,document.querySelector('[data-turn]').getBoundingClientRect().height)>=40;
     }),'compact magazine must share the firing row and clear the helm at '+width);
     await verifyHud(child);await shot(p,'07-play-'+width);
     const slots=()=>checkActionRow(child);
     const before=await slots();
     assert.doesNotMatch(await child.locator('#rush-order').textContent(),/自动/);
     await child.locator('#tactical-toggle').tap();await verifyHud(child);
     assert.deepEqual(await slots(),before);
     assert.ok(await child.locator('#beam-choice').isHidden());
     assert.ok(await child.locator('#tactical-more').isHidden());
     assert.match(await child.locator('#rush-order').textContent(),/自动/);
     assert.ok(await child.locator('#engage-order').isHidden());
     assert.equal(await child.locator('#salvo-trigger').textContent(),'自动');
     assert.equal(await child.locator('#ammo-rack kbd:visible').count(),0);
     await usable(child,[...wheel,'#pvp-sound','#tactical-toggle','#salvo-trigger','[data-order=chain]','#rush-order','#full-speed-order']);
     await checkCrew(child);
     assert.ok(await child.locator('#handover').isHidden());
     await child.locator('#tactical-toggle').tap();
     await checkCrew(child);
     assert.ok(await child.locator('#tactical-more').isHidden());
     assert.deepEqual(await slots(),before);
     await shot(p,'08-crew-'+width);
   }
   await p.keyboard.press('g');await advance(child,1);
   assert.equal(await child.evaluate(()=>DeckDemo.steering.owner),6);
   await checkCrew(child);await verifyHud(child);
   assert.ok(await child.locator('#pilot').isHidden());await shot(p,'09-crew');
   for(const [width,height] of [[320,568],[568,320],[844,390],[390,844]]){
     await p.setViewportSize({width,height});await p.waitForTimeout(400);
     assert.ok(await child.evaluate(()=>{
       const line=document.getElementById('battle-feed').getBoundingClientRect();
       const tiller=document.getElementById('pilot-strip').getBoundingClientRect();
       const camera=document.getElementById('fleet-view').getBoundingClientRect();
       const free=tiller.right<=camera.left||tiller.left>=camera.right||tiller.top>=camera.bottom||tiller.bottom<=camera.top;
       return free&&line.bottom<=innerHeight&&(line.bottom<=tiller.top||line.left>=tiller.right);
     }),'status and tiller must not overlap at '+width);
     await shot(p,'10-manual-'+width);
     await usable(child,['[data-turn="-1"]','[data-turn="1"]','#fleet-view']);
   }
   // Re-enable real input and exercise a held turn, not just its layout.
   await child.locator('#pvp-pause').tap();
   const touch=await p.context().newCDPSession(p);
   const point=async(s,id)=>{
     const b=await child.locator(s).boundingBox();
     return {id,x:b.x+b.width/2,y:b.y+b.height/2};
   };
   const send=(type,...touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints});
   const right=await point('[data-turn="1"]',11);
   const tapSecond=async s=>{
     const finger=await point(s,22);
     await send('touchStart',right,finger);await send('touchEnd',finger);
   };
   await send('touchStart',right);
   try{
     await advance(child,.35);await tapSecond('#tactical-toggle');
     await usable(child,[...wheel,'[data-order=chain]']);
     assert.deepEqual(await point('[data-turn="1"]',11),right);
     await tapSecond('[data-order=chain]');await advance(child,1.9);
     assert.equal(await child.evaluate(()=>DeckDemo.orders.ammo),'chain');
     assert.ok(await child.evaluate(()=>DeckDemo.steering.owner===6&&DeckDemo.steering.rudder>0));
     await shot(p,'10-held-ammo');
     await tapSecond('#rush-order');
     assert.ok(await child.locator('#tactical-more').isHidden());
     await checkCrew(child);
     await advance(child,.2);
     assert.ok(await child.evaluate(()=>DeckDemo.steering.rudder>0));
   }finally{
     await send('touchEnd');await touch.detach();
   }
   await advance(child,.85);
   assert.ok(await child.evaluate(()=>Math.abs(DeckDemo.steering.rudder)<1));
   assert.equal(await child.evaluate(()=>DeckDemo.steering.engaged),true);
   await child.locator('#tactical-toggle').tap();
   assert.equal(await child.evaluate(()=>DeckDemo.duel.silent),true);
   assert.ok(await child.locator('#tactical-more').isHidden());
   const defeat=await finish(child,phone);assert.equal(defeat.result,'wreck');checks.push(defeat);
   await shot(p,'11-defeat');await report(child,defeat);await child.locator('#pvp-back').tap();
   await p.locator('#pvp-window').waitFor({state:'hidden'});
   assert.equal(await campaign(),saved);
   assert.equal(await p.locator('#pvp-window iframe').count(),0);
   await p.close();

   const tutorial=await create(390,844,true);
   await enter(tutorial,{seed:35});await tutorial.keyboard.press('b');await usable(tutorial,['#pvp-open']);
   await tutorial.locator('#pvp-open').tap();
   const sub=await tutorial.locator('#pvp-window iframe').elementHandle().then(el=>el.contentFrame());await ready(sub);
   const here=await tutorial.evaluate(()=>[DeckDemo.sailing.time,DeckDemo.fte.state.stage]);
   await initial(sub);await start(sub);await advance(sub,4);
   assert.deepEqual(await tutorial.evaluate(()=>[DeckDemo.sailing.time,DeckDemo.fte.state.stage]),here);
   await sub.locator('#pvp-exit').tap();await sub.locator('#pvp-quit').tap();
   await tutorial.locator('#pvp-window').waitFor({state:'hidden'});
   assert.equal(await tutorial.evaluate(()=>DeckDemo.sailing.shipId),'cutter2');
   assert.deepEqual(errors,[]);
   console.log('PvP gameplay, mobile orders, replay, port, prologue and storage checks passed',checks);
 }finally{
   fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify({checks,errors},null,2));
   if(errors.length)console.error(errors);
   await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
