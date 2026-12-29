/* Real dive drills. Freeze wall time after loading so the duration of
 * screenshots cannot move an enemy, use the game's fixed-step entry. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const dir='artifacts/dive-combat';
fs.mkdirSync(dir,{recursive:true});
const game=process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')).href;
async function exercise(browser,drill,touch){
 const p=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:720},hasTouch:touch});
 const errors=[],tag=drill+(touch?'-touch':'');
 p.setDefaultTimeout(60000);
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
 p.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|THREE\./i.test(m.text()))errors.push(m.text());});
 const shot=label=>p.screenshot({path:dir+'/'+tag+'-'+label+'.png',timeout:60000});
 const step=t=>p.evaluate(t=>DeckDemo.advance(t),t);
 const tap=async sel=>{
  const box=await p.locator(sel).boundingBox();assert.ok(box,sel);
  const x=box.x+box.width/2,y=box.y+box.height/2;
  if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
  await step(.01);
 };
 const state=()=>p.evaluate(()=>{
  const d=DeckDemo,s=d.dive.state,t=d.rescue.tasks[6],a=s.captain,p=s.skeletons[0];
  return {phase:s.phase,elapsed:s.clockPhase,ascent:s.ascent,x:a.x,y:a.y,drift:a.adrift,
   emergency:s.emergency,reason:s.reason,hits:s.hits,air:s.o2,reserve:s.reserve,attempts:s.attacks,hitPoints:p.hp,pose:p.mode,near:Math.hypot(a.x-p.x,a.y-p.y),
   found:s.found,kept:s.report?.kept.length,lost:s.report?.lost,stored:s.report?.stored.length,
   injured:t.injured,wait:t.reason,transport:t.transport,helpers:d.rescue.transports.find(q=>q.patient===6)?.helpers,
   haversack:s.haul.length,previous:d.journal.passage.state.salvage[s.site.id]||[],ready:d.ports.expeditions.ready(s.site.id),
   pearl:d.cargo.count('pearl'),bank:d.ports.state.gold,rum:d.life.stock.rum,
   launch:!document.getElementById('dive-launch').disabled,active:d.dive.active(),
   sling:!!d.world.root.getObjectByName('Dive rescue sling')?.visible};
 });
 let trace=[];
 const record=async()=>{const row=await state();trace.push(row);return row;};
 try{
  const url=new URL(game);url.searchParams.set('sandbox',1);url.searchParams.set('scene',drill==='late'?'breath':drill==='skeleton'?'dive-skeleton':drill);
  url.searchParams.set('place','harvest-0');url.searchParams.set('seed',171);
  const start=new Date('2026-12-29T04:00:00Z');
  // Freeze before navigation. Loading a large WebGL page on a busy PC
  // must not spend the parry window while waiting for a selector.
  await p.clock.install({time:start});await p.clock.pauseAt(new Date(+start+60000));
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:180000});
  for(let i=0;i<24&&!await p.locator('#dive-attack').isVisible();i++)await p.clock.fastForward(500);
  assert.ok(await p.locator('#game-loading').isHidden());assert.ok(await p.locator('#dive-attack').isVisible());
  await step(0);
  const before=await record();console.log('enter',tag,before.phase,before.air,before.hitPoints,before.pose,before.near);
  assert.equal(await p.locator('#dive-collect,#dive-rooms,#dive-leave').count(),0);
  await shot('start');
  if(drill==='skeleton'){
   assert.equal(before.hitPoints,2);assert.ok(before.near<=108);
   if(touch){
    // A second finger must be able to strike while the first is steering.
    const input=await p.context().newCDPSession(p);
    const point=async(sel,id)=>{
     const b=await p.locator(sel).boundingBox();assert.ok(b,sel);
     return {id,x:b.x+b.width/2,y:b.y+b.height/2};
    };
    const send=(type,...touchPoints)=>input.send('Input.dispatchTouchEvent',{type,touchPoints});
    const move=await point('#dive-stick',1),blade=await point('#dive-attack',2);
    await send('touchStart',move);move.x+=26;await send('touchMove',move);
    await step(.06);await send('touchStart',move,blade);await step(.02);
    assert.ok((await state()).x>before.x);assert.equal((await state()).attempts,1);
    await send('touchEnd');await input.detach();
   }else await tap('#dive-attack');
   await step(.11);const first=await record();
   assert.equal(first.hitPoints,1);assert.equal(first.attempts,1);
   await shot('strike');
   await p.keyboard.press('f');await step(.03);assert.equal((await state()).attempts,1);
   for(let i=0;i<24;i++){
    const row=await state();if(row.near<105&&row.pose!=='stun'&&i>4)break;
    await step(.10);
   }
   if(touch)await tap('#dive-attack');else await p.keyboard.press('f');
   await step(.17);const last=await record();assert.equal(last.hitPoints,0);assert.equal(last.hits,0);
   await shot('defeated');
   if(touch){
    const input=await p.context().newCDPSession(p),box=await p.locator('#dive-return').boundingBox();
    const x=box.x+box.width/2,y=box.y+box.height/2;
    await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x,y}]});
    await input.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x,y:y-100}]});
    await input.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await input.detach();
    await step(.01);assert.equal((await state()).phase,'swim','releasing outside cancels return');
   }
   await tap('#dive-return');await step(11);assert.equal((await state()).emergency,false);
   await tap('#dive-finish');assert.ok(!(await state()).active);
  }else if(drill==='late'){
   assert.ok(before.found>=1&&before.air>before.reserve);
   assert.match(await p.locator('#dive-margin').textContent(),/秒内返航/);
   await step(before.air-before.reserve+.18);
   const late=await record();
   assert.ok(late.air>0&&late.air<late.reserve);
   assert.match(await p.locator('#dive-margin').textContent(),/找气泡补氧/);
   await shot('margin');await tap('#dive-return');
   const swimming=await record();assert.equal(swimming.phase,'return');assert.equal(swimming.emergency,false);
   await step(swimming.ascent-.10);
   const blackout=await record();assert.ok(blackout.emergency&&blackout.drift);assert.match(blackout.reason,/返航途中/);
   await step(3.1);assert.ok((await record()).sling);await shot('winch');
   await step(4);const lost=await record();assert.equal(lost.phase,'summary');
   assert.ok(lost.injured);assert.equal(lost.lost,before.found);assert.equal(lost.stored,0);
   assert.equal(lost.bank,before.bank);assert.equal(lost.pearl,before.pearl);assert.deepEqual(lost.previous,before.previous);
   await shot('lost');
  }else{
   assert.ok(before.found>=1);assert.ok(before.haversack);
   if(drill==='breath')await step(before.air+.22);
   else{
    // Follow parries the opening blow. The next strike lands during recovery.
    await step(1.04);
    const guard=await record();assert.equal(guard.attempts,0);assert.equal(guard.hits,0);
    assert.equal(guard.hitPoints,1);assert.equal(await p.evaluate(()=>DeckDemo.dive.state.buddy.swings),1);
    for(let t=0;t<16&&(await state()).phase==='swim';t++)await step(.08);
   }
   const drift=await record();
   assert.equal(drift.phase,'return');assert.ok(drift.emergency&&drift.drift);assert.equal(drift.air,0);
   if(drill==='rescue'){assert.equal(drift.hits,1);assert.match(drift.reason,/骷髅/);}
   else assert.match(drift.reason,/未及时/);
   await step(.75);assert.ok((await state()).y<drift.y);await shot('floating');
   const floating=await state();await step(floating.ascent-floating.elapsed+1.1);
   for(const t of [0,1.9,1.7,.9]){
    await step(t);const row=await record();assert.equal(row.phase,'climb');assert.ok(row.sling);
    await shot('lift-'+Math.round(row.elapsed*10));
   }
   await step(1.2);const saved=await record();await shot('recovered');
   assert.equal(saved.phase,'summary');assert.equal(saved.kept,0);assert.equal(saved.stored,0);assert.equal(saved.haversack,0);
   assert.equal(saved.found,saved.lost);assert.ok(saved.injured);assert.equal(saved.ready,false);
   assert.equal(saved.pearl,before.pearl);assert.equal(saved.bank,before.bank);assert.deepEqual(saved.previous,before.previous);
   await tap('#dive-finish');await step(.25);const back=await record();
   assert.ok(back.injured&&!back.launch&&!back.active);await shot('waiting');
   await p.keyboard.press('g');await p.keyboard.down('w');await step(.25);await p.keyboard.up('w');
   let healed,carry=false;
   for(let t=0;t<90;t++){
    await step(1);const now=await record();
    if(now.helpers&&!carry){
     carry=true;
     const medic=await p.evaluate(id=>{const c=DeckDemo.sim.crew[id];return c.profession||c.role;},now.helpers[0]);
     assert.equal(medic,'medic');await shot('carry');
    }
    if(!now.injured){healed=now;break;}
   }
   assert.ok(carry&&healed,'the actual doctor must arrive and dress the captain');
   assert.equal(healed.rum,before.rum-1);assert.ok(healed.launch);
   await tap('#dive-launch');await tap('#dive-confirm');await step(2.3);
   assert.ok(await p.evaluate(()=>DeckDemo.dive.state.nodes.some(q=>q.id===0&&!q.taken)));
   await shot('retry');
  }
  assert.deepEqual(errors,[]);console.log('OK',tag,'states',trace.length);
 }catch(e){await shot('failure').catch(()=>{});console.error(errors,await state().catch(()=>null));throw e;}
 finally{fs.writeFileSync(dir+'/'+tag+'.json',JSON.stringify(trace,null,2));await p.close();}
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{for(const [drill,touch]of [['skeleton',false],['rescue',false],['breath',true],['skeleton',true],['late',false]])await exercise(b,drill,touch);}
 finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
