/* Two real browser documents, two helms, one result. GAME_URL may point
   to the standalone room launcher. Independent contexts then exercise
   the relay instead of the same-browser transport. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const game=process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')).href;
const room=new URL(game).pathname==='/pvp-room.html';
const cloud=new URL(game).hostname==='sherlock3rd.github.io';
const pool=cloud?require('node:crypto').randomBytes(8).toString('hex'):null;
const out=path.resolve('artifacts',process.env.PAIR_OUT||(cloud?'pvp-pair-cloud':room?'pvp-pair-room':'pvp-pair'));
fs.mkdirSync(out,{recursive:true});
const errors=[],trace=[];
const snap=p=>p.evaluate(()=>{
 const d=DeckDemo,s=d.duel,f=d.pvp.opponent;
 return {phase:d.pvp.phase,kind:document.getElementById('pvp-kind').innerText,
  elapsed:s.elapsed,result:s.result,history:d.battleHistory.length,owner:d.steering.owner,
  tactic:s.tactic,selected:!!document.querySelector('[data-order=engage].active[aria-pressed=true]'),
  rifles:[s.smallarms.length,f.duel.state.smallarms.length],
  shots:[s.fired,s.incoming],hits:[s.hits,s.taken],ammo:[d.orders.ammo,f.orders.state.ammo],
  rudder:[d.steering.rudder,f.helm.state.rudder],heading:[d.sailing.heading,f.motion.state.heading],
  pos:[d.sailing,f.motion.state].map(o=>[o.north,o.east]),hp:[d.flood.total,f.flood.total],
  label:document.getElementById('pvp-reason').textContent,
  sound:!document.getElementById('pvp-bgm').paused,pause:!!document.getElementById('pvp-pause').offsetWidth};
});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||
  (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),
  args:['--enable-unsafe-swiftshader','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
 const ctx=await browser.newContext({viewport:{width:960,height:600},reducedMotion:'reduce'});
 const second=room||cloud?await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'}):ctx;
 const sockets=[0,0];
 const a=await ctx.newPage(),b=await second.newPage();
 const pair=[a,b],both=fn=>Promise.all(pair.map(fn));
 const log=async tag=>{
   const states=await both(snap);trace.push({tag,states});
   console.log(tag,states.map(s=>[s.phase,Math.round(s.elapsed*10)/10,s.result,s.shots,s.hits,s.owner,s.label]));
   return states;
 };
 const shot=async(tag,p=a)=>p.screenshot({path:path.join(out,tag+'.png')});
 const phase=(p,state)=>p.waitForFunction(s=>DeckDemo.pvp.phase===s||DeckDemo.pvp.phase==='drop',state,{timeout:120000});
 async function load(p,i){
   p.setDefaultTimeout(100000);
   p.on('pageerror',e=>errors.push(e.stack.slice(0,400)));
   p.on('console',e=>{if(e.type()==='error'&&!e.text().includes('favicon'))errors.push(e.text().slice(0,270))});
   if(cloud){
     p.on('websocket',ws=>{if(new URL(ws.url()).hostname==='0.peerjs.com')sockets[i]++;});
     if(process.env.PREVIEW_PAGES){
       const dir=path.resolve(__dirname,'../artifacts/pages');
       await p.route('https://sherlock3rd.github.io/**',r=>{
         const url=new URL(r.request().url()),file=url.pathname.replace(/^\/AyeAye-Captain\//,'')||'index.html';
         if(!/^(?:index\.html|media\/[0-9a-f]{20}\.[a-z0-9]+)$/.test(file))return r.fulfill({status:204});
         return r.fulfill({path:path.join(dir,file)});
       });
     }
   }
   const u=new URL(game);u.searchParams.set('sandbox','1');u.searchParams.set('scene','pvp');u.searchParams.set('seed',String(i?35:171));
   if(cloud)u.searchParams.set('pvpRoom',pool);
   await p.goto(u.href,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.DeckDemo&&document.getElementById('game-loading').hidden);
   await p.evaluate(()=>localStorage.setItem('ayeaye-departure-v1','unrelated saved voyage'));
 }
 try{
   await both(load);await log('briefing');await shot('01-ready');await shot('01-ready-b',b);
   assert.deepEqual(sockets,[0,0],'No cloud signaling before the player chooses to search');
   await a.locator('#pvp-start').click();await a.waitForTimeout(1100);
   assert.equal((await snap(a)).phase,'search');
   assert.equal((await snap(a)).elapsed,0);
   await shot('02-search');await a.locator('#pvp-start').click();
   assert.equal((await snap(a)).phase,'ready');
   const start=Date.now();
   await both(p=>p.locator('#pvp-start').click());
   await both(p=>phase(p,'match'));
   console.log('Match took',Date.now()-start,'ms. PeerJS connections',sockets);
   if(cloud)assert.ok(sockets.every(n=>n>0)&&ctx!==second);
   const matched=await log('paired');assert.ok(matched.every(s=>s.kind.includes('玩家')&&s.phase==='match'));
   await shot('03-countdown');await shot('03-countdown-b',b);
   await both(p=>phase(p,'live'));
   const initial=await log('opening');
   assert.deepEqual(initial.map(s=>s.heading[0]).sort((x,y)=>x-y),[0,180]);
   assert.ok(initial.every(s=>s.owner===6&&!s.pause));
   assert.ok(initial.every(s=>s.tactic==='engage'&&s.selected));
   await both(p=>p.waitForFunction(()=>DeckDemo.duel.elapsed>0&&
     document.getElementById('pvp-alert').textContent!=='正在等待对手恢复连接',null,{timeout:15000}));
   await a.keyboard.down('a');await b.keyboard.down('d');
   await both(p=>p.waitForFunction(()=>DeckDemo.pvp.phase!=='live'||
     Math.abs(DeckDemo.steering.rudder)>10&&Math.abs(DeckDemo.pvp.opponent.helm.state.rudder)>10));
   const helm=await log('turn');
   assert.ok(helm[0].rudder[0]<0&&helm[0].rudder[1]>0&&helm[1].rudder[0]>0&&helm[1].rudder[1]<0);
   await a.keyboard.up('a');await b.keyboard.up('d');
   await a.locator('#tactical-toggle').click();await a.locator('[data-order=chain]').click();
   await b.locator('#handover').click();await b.locator('[data-order=ram]').click();
   await a.waitForFunction(()=>DeckDemo.pvp.phase!=='live'||DeckDemo.orders.ammo==='chain'&&!DeckDemo.pvp.opponent.helm.state.engaged);
   await b.waitForFunction(()=>DeckDemo.pvp.phase!=='live'||DeckDemo.pvp.opponent.orders.state.ammo==='chain');
   const orders=await log('orders');
   assert.equal(orders[0].ammo[0],'chain');assert.equal(orders[1].ammo[1],'chain');
   await a.locator('[data-order=solid]').click();await a.locator('#tactical-toggle').click();await a.locator('#handover').click();
   await a.locator('[data-order=engage]').click();
   await shot('04-sailing');await shot('04-secondary',b);
   if(process.env.LEAVE){
     await a.locator('#pvp-exit').click();await a.locator('#pvp-quit').click();
     await phase(b,'drop');const lost=await snap(b);trace.push({tag:'left',lost});
     assert.equal(lost.history,0);assert.equal(lost.result,null);
     await shot('05-left',b);
     assert.equal(await b.locator('#pvp-start').innerText(),'重新匹配');
   }else{
     for(let i=0;i<140&&!(await snap(a)).result;i++){
       await a.waitForTimeout(2200);
       const x=await log('run-'+i);
       assert.ok(x.every(s=>s.phase!=='drop'));
       if(i===6)await shot('05-volley');
     }
     await both(p=>phase(p,'end'));const final=await log('finish');
     assert.ok(final.every(s=>s.history===1&&s.phase==='end'&&!s.sound));
     assert.deepEqual(final[0].shots,[...final[1].shots].reverse());
     assert.deepEqual(final[0].hits,[...final[1].hits].reverse());
      assert.deepEqual(final[0].rifles,[...final[1].rifles].reverse());
     assert.equal(final[0].elapsed,final[1].elapsed);
     assert.equal(final[0].result,({sunk:'wreck',wreck:'sunk',draw:'draw'})[final[1].result]);
     await both(p=>p.evaluate(()=>DeckDemo.advance(12)));
     await shot('06-result-a');await shot('06-result-b',b);
     await a.locator('#pvp-track').click();await a.locator('.pv-events button:last-child').click();await shot('07-review');
     await a.keyboard.press('Escape');await a.locator('#pvp-review').waitFor({state:'detached'});
     await both(async p=>assert.equal(await p.evaluate(()=>localStorage.getItem('ayeaye-departure-v1')),'unrelated saved voyage'));
   }
   assert.deepEqual(errors,[]);
   console.log('Pair verification passed.');
 }finally{
   fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({errors,trace},null,1));
   await browser.close();
 }
})().catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1});
