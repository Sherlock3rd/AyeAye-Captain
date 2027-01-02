/* Run with node tests/pvp-lesson-browser.cjs or set GAME_URL to a Pages
   build. Public URLs stay in the briefing. All combat checks use local AI. */
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')));
url.searchParams.set('scene','pvp');url.searchParams.set('sandbox','1');url.searchParams.set('seed','171');
const out=path.resolve('artifacts',process.env.LESSON_OUT||'pvp-lesson');
const errors=[],viewports=[];
const ids=['auto','manual','solid','fireball','chain','rush','fullSpeed','withdraw'];
const shot=(p,name)=>p.screenshot({path:path.join(out,name+'.png')});
const rulesKey='ayeaye-pvp-lesson-v1';
const ready=p=>p.waitForFunction(()=>window.DeckDemo&&document.getElementById('game-loading').hidden);
const chapter=p=>p.locator('#pvp-lesson').getAttribute('data-chapter');
const before=p=>p.evaluate(()=>{
 const d=DeckDemo;
 return [d.pvp.phase,d.duel.elapsed,d.duel.fired,d.orders.ammo,d.duel.fullSpeed?.cooldown,d.life.stock.ammo,
   d.rescue.tasks.map(t=>t.wounds),d.battleHistory.length];
});
async function layout(p,width,height){
 await p.setViewportSize({width,height});
 const report=await p.evaluate(()=>{
   const box=document.getElementById('pvp-lesson'),issues=[],pages=[],anchors=[];
   for(let i=0;i<8;i++){
     const id=box.dataset.chapter;
     pages.push(id);
     const buttons=box.querySelectorAll('button');
     if(box.scrollWidth>box.clientWidth+1||box.scrollHeight>box.clientHeight+1)issues.push(id+' overflow');
     for(const el of buttons){
       const r=el.getBoundingClientRect();
       if(r.width<30||r.height<30||r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1||
          el.scrollWidth>el.clientWidth+1||!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
         issues.push(id+': '+(el.id||el.dataset.action));
     }
     const next=document.getElementById('lesson-next');
     anchors.push(next.getBoundingClientRect().y);
     if(i<7)next.click();
   }
   for(let i=0;i<7;i++)document.getElementById('lesson-prev').click();
   return {pages,issues,shift:Math.max(...anchors)-Math.min(...anchors)};
 });
 assert.deepEqual(report.pages,ids);
 assert.deepEqual(report.issues,[],width+'x'+height+' '+report.issues.join(', '));
 assert.ok(report.shift<2,width+'x'+height+' page navigation moved '+report.shift+'px');
 viewports.push(width+'x'+height);
}
async function briefing(browser,touch){
 const p=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:720},
   reducedMotion:touch?'reduce':'no-preference',isMobile:touch,hasTouch:touch});
 p.setDefaultTimeout(90000);
 p.on('pageerror',err=>errors.push(err.message));
 const click=s=>touch?p.locator(s).tap():p.locator(s).click();
 const box=p.locator('#pvp-lesson');
 const online=/^https?:$/.test(url.protocol)&&!['localhost','127.0.0.1'].includes(url.hostname);
 const connections=[];
 p.on('websocket',w=>connections.push(w.url()));
 if(!online&&!touch){
   // Observe the real simulator from the test. No test controls in the shipped HUD.
   await p.addInitScript(()=>{
     Object.defineProperty(window,'DeckPvp',{configurable:true,set(api){
       const create=api.create;
       api.create=(...args)=>window.observedPair=create(...args);
       Object.defineProperty(window,'DeckPvp',{configurable:true,value:api,writable:true});
     }});
   });
 }
 try{
   await p.goto(url.href,{waitUntil:'domcontentloaded'});await ready(p);
   await box.waitFor();
   const base=await before(p);
   assert.equal(base[0],'ready');
   assert.equal(await chapter(p),'auto');
   assert.equal(await p.locator('#lesson-controls kbd').count(),touch?0:2);
   assert.equal(await p.locator('#lesson-play').getAttribute('aria-label'),touch?'播放演示':'暂停演示');
   const art=await p.evaluate(async()=>{
     const image=new Image();image.src=DeckPvpLessonArt;await image.decode();
     return [image.naturalWidth,image.naturalHeight];
   });
   assert.deepEqual(art,[660,1188]);
   if(!touch){
     await p.waitForFunction(()=>parseFloat(document.querySelector('.lesson-caption i').style.transform.slice(7))>.28);
     await click('#lesson-play');
     const marker=()=>p.locator('.lesson-caption i').getAttribute('style');
     const still=await marker();await p.waitForTimeout(160);assert.equal(await marker(),still);
   }
   const sizes=touch?[[320,568],[375,667],[414,850],[568,320],[667,375],[740,324],[844,390],[768,1024],[720,540],[390,844]]:
     [[992,600],[1440,900],[1280,720]];
   for(const pair of sizes)await layout(p,...pair);
   await shot(p,touch?'touch':'desktop');
   if(touch){
     await click('[data-action=manual]');assert.equal(await chapter(p),'manual');
     await click('#lesson-controls [data-action=fire]');
     assert.ok(await p.locator('#lesson-controls .firing').isVisible());
     assert.match(await p.locator('#lesson-status').innerText(),/齐射/);
     await click('#lesson-next');
     await click('#lesson-controls [data-action=fireball]');assert.equal(await chapter(p),'fireball');
     await click('#lesson-close');
   }else{
     for(const [key,id] of [['k','manual'],['j','manual'],['k','auto'],['u','solid'],['i','fireball'],
       ['o','chain'],['t','rush'],['y','fullSpeed'],['ArrowLeft','rush'],['ArrowRight','fullSpeed'],['ArrowRight','withdraw']]){
       await p.keyboard.press(key);assert.equal(await chapter(p),id,key);
       if(['i','o','t','y'].includes(key))await shot(p,id);
     }
     assert.match(await box.innerText(),/35 米/);assert.match(await box.innerText(),/3 次重伤/);
     await shot(p,'withdraw');
     await click('#lesson-next');
   }
   assert.ok(await box.isHidden());
   assert.equal(await p.evaluate(key=>localStorage.getItem(key),rulesKey),'1');
   assert.deepEqual(await before(p),base);
   await click('#pvp-learn');assert.equal(await chapter(p),'auto');
   await p.keyboard.press('Escape');assert.ok(await box.isHidden());
   assert.deepEqual(await before(p),base);
   await p.reload({waitUntil:'domcontentloaded'});await ready(p);
   assert.ok(await box.isHidden());assert.ok(await p.locator('#pvp-learn').isVisible());
   assert.equal(await p.evaluate(()=>DeckDemo.pvp.phase),'ready');
   assert.deepEqual(connections,[],'tutorial must not start matchmaking');
   if(!online&&!touch)await casualty(p);
 }catch(e){
   await shot(p,'failure').catch(()=>{});throw e;
 }finally{await p.close()}
}
async function casualty(p){
 await p.locator('#pvp-start').click();
 await p.waitForFunction(()=>DeckDemo.pvp.phase==='search');
 assert.ok(await p.locator('#pvp-learn').isHidden());
 await p.evaluate(()=>{const now=performance.now.bind(performance);performance.now=()=>now()+31000});
 await p.waitForFunction(()=>DeckDemo.pvp.phase==='live');
 await p.locator('#pvp-pause').click();
 const injured=await p.evaluate(()=>{
   const a=observedPair.seats[0],id=0;
   a.rescue.wound(id);
   for(let n=0;n<300&&a.rescue.state.tasks[id].injured;n++)DeckDemo.advance(.12);
   a.rescue.wound(id);a.rescue.wound(id);
   return a.rescue.state.tasks[id].wounds;
 });
 assert.equal(injured,2);
 await p.locator('#pvp-pause').click();
 await p.locator('#pvp-alert').filter({hasText:'再受重伤将阵亡'}).waitFor({timeout:6000});
 await shot(p,'second-warning');
 await p.locator('#pvp-pause').click();
 const result=await p.evaluate(()=>{
   const a=observedPair.seats[0],id=0;
   for(let n=0;n<300&&a.rescue.state.tasks[id].injured;n++)DeckDemo.advance(.12);
   a.rescue.wound(id);DeckDemo.advance(.15);
   const task=a.rescue.state.tasks[id],log=observedPair.log.frames.at(-1).ships[0];
   return [task.wounds,task.kind,a.crew[id].dead,log.wounded,log.dead];
 });
 assert.deepEqual(result,[3,'dead',true,0,1]);
 await p.locator('#pvp-pause').click();
 await p.locator('#pvp-alert').filter({hasText:'已阵亡'}).waitFor({timeout:6000});
 assert.equal(await p.locator('#battle-crew').textContent(),'健康 15/16');
 await shot(p,'third-fatal');
 await p.locator('#pvp-pause').click();
 await p.evaluate(()=>{DeckDemo.pvp.opponent.flood.water.fill(.9);DeckDemo.advance(10)});
 assert.equal(await p.evaluate(()=>DeckDemo.battleHistory.at(-1).casualties[0].dead),1);
 await p.waitForFunction(()=>getComputedStyle(document.getElementById('pvp-tally')).opacity==='1');
 assert.match(await p.locator('#pvp-tally').innerText(),/0 伤 · 1 亡/);
 await shot(p,'casualties');
}
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{
   await briefing(browser,false);await briefing(browser,true);
   assert.deepEqual(errors,[]);
   console.log('PvP briefing and return to arena passed:',viewports.join(' '));
 }finally{await browser.close()}
})().catch(e=>{console.error(e,errors);process.exitCode=1});
