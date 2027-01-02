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
  sky:[d.sailing.environment.name,d.sailing.environment.waves,d.sailing.environment.source],
  turn:[s.angle,s.range,d.sailing.turnRate],silent:[s.silent,f.duel.state.silent],
  tactic:s.tactic,auto:s.auto,
  rifles:[s.smallarms.length,f.duel.state.smallarms.length],
  casualties:d.battleHistory.at(-1)?.casualties,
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
   if(await p.locator('#pvp-lesson[open]').count())await p.locator('#lesson-close').click();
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
   assert.ok(initial.every(s=>s.tactic==='engage'&&s.auto));
   assert.deepEqual(initial[0].sky,initial[1].sky);
   await both(async p=>{
     // Matchmaking reverses the second seat's course at the bell. Each
     // view should see older foam both astern and beyond the other hull.
     assert.ok(await p.evaluate(()=>{
       const d=DeckDemo,g=d.world.root.parent.getObjectByName('All-vessel bow wash and trailing foam').geometry;
       const {position,water}=g.attributes;
       let near=false,far=false;
       for(const i of g.index.array.subarray(0,g.drawRange.count)){
         if(water.getW(i)<2)continue;
         if(position.getX(i)<310)near=true;
         if(position.getX(i)>1900)far=true;
       }
       return near&&far&&d.spray.trafficFoam>0;
     }),'both opening wakes must be present');
     assert.ok(await p.locator('#engage-order').isHidden());
     assert.equal(await p.locator('#salvo-trigger').textContent(),'自动');
     assert.ok(await p.locator('#handover').isHidden());
     assert.ok(await p.locator('[data-order=ram]').isHidden());
     assert.equal(await p.locator('#auto-fire').innerText(),'自由开火');
   });
   await both(p=>p.waitForFunction(()=>DeckDemo.duel.elapsed>0&&
     document.getElementById('pvp-alert').textContent!=='正在等待对手恢复连接',null,{timeout:15000}));
   await a.keyboard.down('a');await b.keyboard.down('d');
   await both(p=>p.waitForFunction(()=>DeckDemo.pvp.phase!=='live'||
     Math.abs(DeckDemo.steering.rudder)>10&&Math.abs(DeckDemo.pvp.opponent.helm.state.rudder)>10));
   const helm=await log('turn');
   assert.ok(helm[0].rudder[0]<0&&helm[0].rudder[1]>0&&helm[1].rudder[0]>0&&helm[1].rudder[1]<0);
   await a.keyboard.up('a');await b.keyboard.up('d');
   const boost=a.locator('#full-speed-order');
   assert.equal(await boost.count(),1);
   assert.equal(await boost.getAttribute('aria-keyshortcuts'),'Y');
   await a.keyboard.press('y');
   await both((p,i)=>p.waitForFunction(i=>(i?DeckDemo.pvp.opponent.duel.state:DeckDemo.duel).fullSpeed.left>0,i));
   // The two documents need not paint the same tick. Compare the
   // simulation deadline instead of the countdown shown on each screen.
   const deadlines=()=>Promise.all(pair.map((p,i)=>p.evaluate(i=>{
     const seats=[DeckDemo.duel,DeckDemo.pvp.opponent.duel.state];
     return [seats[i].elapsed+seats[i].fullSpeed.cooldown,seats[1-i].fullSpeed.cooldown];
   },i)));
   const first=await deadlines();
   assert.ok(Math.abs(first[0][0]-first[1][0])<1e-6);
   assert.ok(first.every(([,other])=>other===0));
   await a.keyboard.press('y');
   await a.locator('#tactical-toggle').click();
   assert.ok(await a.locator('#tactical-more').isHidden());
   assert.ok(await a.locator('#beam-choice').isHidden());
   assert.ok(await a.locator('#rush-order').isVisible()&&await boost.isVisible());
   await a.keyboard.press('o');
   await b.keyboard.press('i');
   await both(p=>p.waitForFunction(()=>{
     const d=DeckDemo;
     return d.pvp.phase!=='live'||[d.orders.ammo,d.pvp.opponent.orders.state.ammo].sort().join()==='chain,fireball'&&
       [d.duel,d.pvp.opponent.duel.state].some(q=>q.silent);
   }));
   const orders=await log('orders');
   const after=await deadlines();
   assert.ok(after.every(([end,other])=>Math.abs(end-first[0][0])<1e-6&&other===0));
   assert.deepEqual(orders[0].ammo,['chain','fireball']);assert.deepEqual(orders[1].ammo,['fireball','chain']);
   assert.deepEqual(orders[0].silent,[true,false]);assert.deepEqual(orders[1].silent,[false,true]);
   assert.ok(await a.locator('#tactical-more').isHidden());
   await a.locator('#tactical-toggle').click();
   assert.ok(await a.locator('#tactical-more').isHidden());
   await both(p=>p.locator('[data-order=solid]').click());
   await both(p=>p.waitForFunction(()=>!DeckDemo.duel.silent&&!DeckDemo.pvp.opponent.duel.state.silent));
   await shot('04-sailing');await shot('04-secondary',b);
   if(process.env.LEAVE){
     await a.locator('#pvp-exit').click();await a.locator('#pvp-quit').click();
     await phase(b,'drop');const lost=await snap(b);trace.push({tag:'left',lost});
     assert.equal(lost.history,0);assert.equal(lost.result,null);
     await shot('05-left',b);
     assert.equal(await b.locator('#pvp-start').innerText(),'重新匹配');
   }else{
     // Keep both captains at the wheel. Approach and then show the gun
     // deck using the same A/D input a player would use.
     const held=['',''];
     for(let i=0;i<1650;i++){
       const states=await both(snap);
       if(states.some(s=>s.result))break;
       assert.ok(states.every(s=>s.phase!=='drop'&&s.owner===6));
       await both(async(p,j)=>{
         const [angle,range,rate]=states[j].turn;
         const goal=Math.max(0,Math.min(115,(93-range)*2.35));
         const error=(angle-goal+540)%360-180-rate*1.15;
         const key=Math.abs(error)<4?'':error>0?'d':'a';
         if(held[j]===key)return;
         if(held[j])await p.keyboard.up(held[j]);
         if(key)await p.keyboard.down(key);
         held[j]=key;
       });
       if(i%25===0)await log('run-'+i);
       if(i===80)await shot('05-volley');
       await a.waitForTimeout(195);
     }
     await both(async(p,j)=>{if(held[j])await p.keyboard.up(held[j])});
     await both(p=>phase(p,'end'));const final=await log('finish');
     assert.ok(final.every(s=>s.history===1&&s.phase==='end'&&!s.sound));
     assert.deepEqual(final[0].shots,[...final[1].shots].reverse());
     assert.deepEqual(final[0].hits,[...final[1].hits].reverse());
     assert.deepEqual(final[0].rifles,[...final[1].rifles].reverse());
     assert.deepEqual(final[0].casualties,[...final[1].casualties].reverse());
     const losses=state=>state.casualties.map(q=>q.wounded+' 伤 · '+q.dead+' 亡');
     for(const [i,page] of [a,b].entries()){
       assert.deepEqual(await page.locator('#pvp-tally>div:nth-child(5) b').allTextContents(),losses(final[i]));
     }
     assert.equal(final[0].elapsed,final[1].elapsed);
     assert.equal(final[0].result,({sunk:'wreck',wreck:'sunk',draw:'draw'})[final[1].result]);
     await both(p=>p.evaluate(()=>DeckDemo.advance(12)));
     await shot('06-result-a');await shot('06-result-b',b);
     await a.locator('#pvp-track').click();await a.locator('.pv-events button:last-child').click();await shot('07-review');
     assert.deepEqual(await a.locator('#pv-loss-0,#pv-loss-1').allTextContents(),losses(final[0]));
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
