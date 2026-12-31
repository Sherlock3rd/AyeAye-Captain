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
 return {phase:d.pvp.phase,paused:d.paused,time:q.elapsed,result:q.result,history:d.battleHistory.length,
   active:d.fleet.filter(f=>f.active).length,patrol:d.voyage.ships.length,
   seed:q.seed,range:q.range,ammo:[d.life.stock.ammo,b.life.state.stock.ammo],timber:[d.life.stock.timber,b.life.state.stock.timber],
   types:[d.sailing.shipId,b.motion.state.shipId],crew:[d.sim.crew,b.crew].map(list=>list.filter(c=>!c.ashore&&!c.portAway).length),
   masts:[d.physics.length,b.world.rig.children.filter(o=>o.name.startsWith('Rigid mast')).length],
   visible:[d.world.root.visible,b.anchor.visible],shots:[q.fired,q.incoming],hits:[q.hits,q.taken],
   sunk:[d.flood.sunk,b.flood.sunk],water:[d.flood.total,b.flood.total],
   remaining:[d.sailing,b.motion.state].map(s=>DeckPvp.clearance(s)),
   storage:JSON.stringify(Object.entries(localStorage).sort()),checkpoint:d.checkpoint.available,
   unrelated:['#bottom-nav','#debug-toggle','#navigation-bar','#gold-resource','#helm-menu #morning-open','#lighting-commands',
     '#map-open','#crew-speech','#board','[data-order=evade]','#leave','#wreck','#duel-result','#scene-exit',
     '#ship-interactions','#salvage-panel','#harbor-badge','#pvp-port','#notice'].filter(id=>document.querySelector(id)?.getClientRects().length),
   overflow:document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1};
});
async function ready(p){
 await p.waitForFunction(()=>!!window.DeckDemo,null,{timeout:120000});
 await p.locator('#game-loading').waitFor({state:'hidden',timeout:120000});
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
 assert.equal(state.patrol,0);assert.equal(state.active,1);
 assert.ok(state.remaining.every(r=>r>-.0001));
 assert.equal(state.checkpoint,false);
 return state;
}
async function initial(p){
 const state=await verifyHud(p);
 assert.equal(state.phase,'ready');assert.equal(state.time,0);
 assert.deepEqual(state.visible,[true,true]);
 assert.deepEqual(state.crew,[16,16]);assert.deepEqual(state.types,['nemesis','nemesis']);
 assert.deepEqual(state.masts,[3,3]);assert.deepEqual(state.timber,[8,8]);assert.deepEqual(state.ammo,[160,160]);
 assert.deepEqual(state.water,[0,0]);assert.equal(state.history,0);
 await usable(p,['#pvp-start','#pvp-exit']);
 return state;
}
async function start(p){
 await p.locator('#pvp-start').click();await advance(p,3.5);
 assert.equal((await snapshot(p)).phase,'live');
 await usable(p,['#pvp-exit','#pvp-pause','#helm-toggle','#fleet-view','#tactical-toggle','[data-order=engage]','[data-order=ram]']);
}
async function finish(p,original){
 await advance(p,200);
 await p.waitForTimeout(850);
 const end=await verifyHud(p);
 assert.equal(end.phase,'end');
 assert.equal(end.history,1);
 assert.ok(end.shots[1]>0&&end.hits[1]>0);
 assert.equal(end.result,end.sunk[0]?end.sunk[1]?'draw':'wreck':'sunk');
 assert.ok(end.sunk.some(Boolean));
 assert.deepEqual(end.ammo,end.shots.map(n=>160-n));
 assert.equal(end.storage,original.storage);
 await usable(p,['#pvp-start','#pvp-back']);
 await advance(p,10);const frozen=await snapshot(p);assert.equal(frozen.time,end.time);assert.equal(frozen.history,1);
 return end;
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||
  (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),args:['--enable-unsafe-swiftshader']});
 const create=async(width,height,touch)=>{
   const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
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
   await start(d);await advance(d,10);
   const fired=await verifyHud(d);
   assert.ok(fired.shots.every(n=>n>0));await shot(d,'02-exchange');
   // The first volley may miss. Require both sets of impacts before checking the boundary.
   let landed=fired;
   while(landed.time<25&&landed.hits.some(n=>!n)){await advance(d,1);landed=await snapshot(d);}
   assert.ok(landed.hits.every(n=>n>0),JSON.stringify(landed));
   await d.locator('#pvp-pause').click();const t=(await snapshot(d)).time;await d.waitForTimeout(350);
   assert.equal((await snapshot(d)).time,t);
   await d.locator('#fleet-view').click();assert.equal(await d.locator('#fleet-view').getAttribute('aria-pressed'),'false');
   await d.locator('#fleet-view').click();assert.equal(await d.locator('#fleet-view').getAttribute('aria-pressed'),'true');
   await d.locator('#pvp-pause').click();
   await d.locator('#pvp-exit').click();const paused=await snapshot(d);
   await d.waitForTimeout(350);assert.equal((await snapshot(d)).time,paused.time);
   await d.locator('#pvp-stay').click();await advance(d,Math.max(0,32-landed.time));await shot(d,'03-buoys');
   await advance(d,Math.max(0,46-(await snapshot(d)).time));
   const listing=await verifyHud(d);
   assert.equal(listing.result,null);assert.equal(listing.history,0);
   assert.equal(await d.evaluate(()=>document.body.dataset.pvpSinking),'red');
   assert.ok(await d.locator('#maneuvers').isHidden());assert.ok(await d.locator('#pvp-card').isHidden());
   await shot(d,'03-sinking');
   const standard=await finish(d,desktop);assert.equal(standard.result,'sunk');
   checks.push(standard);await shot(d,'04-result');
   await d.locator('#pvp-start').click();
   await d.waitForURL(u=>u.searchParams.get('seed')!=='3',{timeout:120000});await ready(d);
   const fresh=await initial(d);assert.notEqual(fresh.seed,desktop.seed);
   // An injected tie on the same physics tick must not favour the first ship.
   await start(d);
   await d.evaluate(()=>{
     for(const flood of [DeckDemo.flood,DeckDemo.pvp.opponent.flood]){
       Object.assign(flood,{sinking:true,total:1,sink:.99,capsize:1});
     }
     DeckDemo.advance(.5);
   });
   const tie=await verifyHud(d);
   assert.equal(tie.result,'draw');assert.equal(tie.history,1);assert.deepEqual(tie.sunk,[true,true]);
   assert.equal(await d.locator('#pvp-card h1').textContent(),'平局');
   assert.equal(tie.storage,fresh.storage);
   await d.close();

   const p=await create(390,844,true);
   await enter(p,{sandbox:1,seed:35});
   await p.evaluate(()=>{
     localStorage.setItem('ayeaye-departure-v1','unrelated saved voyage');
     localStorage.setItem('ayeaye-catch-journal-v1','old book');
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
   await usable(child,['[data-order=hold]','[data-order=chain]','[data-order=silent]','#tactical-toggle']);
   await verifyHud(child);
   await child.locator('[data-order=hold]').tap();await advance(child,2);
   await usable(child,['#closer','#farther']);await child.locator('#closer').tap();
   assert.equal(await child.evaluate(()=>DeckDemo.duel.hold),58);
   await child.locator('[data-order=silent]').tap();
   await child.locator('#tactical-toggle').tap();await advance(child,3);
   assert.equal(await child.evaluate(()=>DeckDemo.duel.auto),false);
   for(const [width,height] of [[320,568],[844,390],[390,844]]){
     await p.setViewportSize({width,height});await p.waitForTimeout(400);
     await usable(child,['#pvp-exit','#pvp-pause','#helm-toggle','#fleet-view','#tactical-toggle','[data-order=ram]']);
     await verifyHud(child);await shot(p,'07-play-'+width);
     await child.locator('#tactical-toggle').tap();await verifyHud(child);
     await usable(child,['#tactical-toggle','[data-order=chain]']);
     await shot(p,'08-tactics-'+width);await child.locator('#tactical-toggle').tap();
   }
   await child.locator('#helm-toggle').tap();await verifyHud(child);
   await usable(child,['#pilot','[data-order=sail50]']);await shot(p,'09-helm');
   await child.locator('#pilot').tap();
   const takeover=await child.evaluate(()=>{
     const d=DeckDemo;
     for(let i=0;i<16&&!d.steering.engaged;i++)d.advance(.5);
     return {engaged:d.steering.engaged,owner:d.steering.owner,time:d.duel.elapsed,seed:d.duel.seed,water:d.flood.total};
   });
   assert.ok(takeover.engaged&&takeover.owner===6,JSON.stringify(takeover));
   for(const [width,height] of [[320,568],[568,320],[844,390],[390,844]]){
     await p.setViewportSize({width,height});await p.waitForTimeout(400);
     assert.ok(await child.evaluate(()=>{
       const line=document.getElementById('battle-feed').getBoundingClientRect();
       const tiller=document.getElementById('pilot-strip').getBoundingClientRect();
       const camera=document.getElementById('fleet-view').getBoundingClientRect();
       const free=tiller.right<=camera.left||tiller.left>=camera.right||tiller.top>=camera.bottom||tiller.bottom<=camera.top;
       return free&&line.top>=tiller.bottom&&line.bottom<=innerHeight;
     }),'status line above the orders and below the tiller at '+width);
     await shot(p,'10-manual-'+width);
     await usable(child,['[data-turn="-1"]','[data-turn="1"]','#handover','#helm-toggle','#fleet-view']);
   }
   // Re-enable real input and exercise a held turn, not just its layout.
   await child.locator('#pvp-pause').tap();
   const before=await child.evaluate(()=>DeckDemo.steering.rudder),dir=before>0?-1:1;
   const turn=child.locator('[data-turn="'+dir+'"]');
   assert.ok(await turn.isEnabled());
   const button=await turn.boundingBox(),touch=await p.context().newCDPSession(p);
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',
     touchPoints:[{x:button.x+button.width/2,y:button.y+button.height/2}]});
   try{
     // A real enemy can disable the rudder on its first volley. Keep
     // holding through the crew's repair without changing gear or damage.
     const trace=await child.evaluate(dir=>{
       const d=DeckDemo,steps=[];
       for(let i=0;i<16;i++){
         d.advance(.5);
         const hp=d.sailing.gear.rudder.hp,angle=d.steering.rudder;
         steps.push({hp,angle,owner:d.steering.owner});
         if(hp>0&&angle*dir>0||d.flood.sinking)break;
       }
       return steps;
     },dir);
     const last=trace.at(-1);
     assert.ok(last.owner===6&&last.hp>0&&last.angle*dir>0,JSON.stringify({before,dir,trace,takeover}));
   }finally{
     await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
     await touch.detach();
   }
   await child.locator('#handover').tap();
   assert.equal(await child.evaluate(()=>DeckDemo.steering.engaged),false);
   const defeat=await finish(child,phone);assert.equal(defeat.result,'wreck');checks.push(defeat);
   await shot(p,'11-defeat');await child.locator('#pvp-back').tap();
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
