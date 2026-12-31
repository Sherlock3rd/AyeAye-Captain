/* Isolate air and casualty handling from the first voyage story.
 * A real harbor launch receives a shallow site with two air supplies.
 * Set only the remaining breath to reproduce both orders of exhaustion. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const dir='artifacts/dive-air';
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
  const d=DeckDemo,s=d.dive.state,c=s.captain,b=s.crew,t=d.rescue.tasks;
  const diver=q=>({id:q.id,name:q.name,air:q.o2,seconds:q.seconds,rate:q.rate,reserve:q.reserve,
   x:q.x,y:q.y,adrift:q.adrift,injured:t[q.id].injured,reason:t[q.id].reason});
  return {phase:s.phase,time:s.clockPhase,ascent:s.ascent,emergency:s.emergency,age:s.distressAge,
   victim:s.victimId,reason:s.reason,dual:s.independentAir,risk:s.riskId,critical:s.critical,low:s.low,
   captain:diver(c),crew:diver(b),haul:s.haul.length,found:s.found,kept:s.report?.kept.length,
   lost:s.report?.lost,stored:s.report?.stored.length,pearl:d.cargo.count('pearl'),gold:d.ports.state.gold,
   done:d.journal.passage.state.salvage[s.site.id]||[],rum:d.life.stock.rum,
   bandages:d.life.ledger.filter(t=>t.key==='rum'&&t.why==='伤员包扎').reduce((sum,t)=>sum-t.n,0),
   illness:d.life.ledger.filter(t=>t.key==='rum'&&t.why==='疾病治疗').reduce((sum,t)=>sum-t.n,0),
   sling:!!d.world.root.getObjectByName('Dive rescue sling')?.visible,
   helpers:d.rescue.transports.find(q=>q.patient===s.victimId)?.helpers,
   message:document.getElementById('dive-ascent').textContent,
   launch:!document.getElementById('dive-launch').disabled};
 });
 const trace=[],record=async()=>{const s=await state();trace.push(s);return s;};
 try{
  const url=new URL(game);url.searchParams.set('sandbox',1);url.searchParams.set('dive','harvest');
  url.searchParams.set('seed',171);
  const start=new Date('2026-12-29T04:00:00Z');
  await p.clock.install({time:start});await p.clock.pauseAt(new Date(+start+60000));
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:180000});
  for(let i=0;i<90&&(!await p.locator('#game-loading').isHidden()||!await p.locator('#dive-launch').isVisible());i++)await p.clock.fastForward(500);
  assert.ok(await p.locator('#game-loading').isHidden());
  await step(.03);
  await p.evaluate(()=>{
   const r=DeckDemo.journal.passage,site=r.siteHere();
   if(site?.kind!=='harvest')throw Error('Expected a shallow harvest site');
   r.siteHere=()=>({...site,independentAir:true});
  });
  await tap('#dive-launch');
  for(let i=0;i<16&&!await p.locator('#dive-confirm').isVisible();i++)await step(.5);
  await tap('#dive-confirm');await step(2.1);
  const before=await record();assert.ok(before.dual);assert.equal(before.phase,'swim');
  console.log('enter',tag,before.crew.id,before.crew.name,before.captain.air,before.crew.air);
  if(touch){
   const input=await p.context().newCDPSession(p);
   const send=(type,touchPoints)=>input.send('Input.dispatchTouchEvent',{type,touchPoints});
   await send('touchStart',[{x:79,y:342}]);await send('touchMove',[{x:95,y:416}]);
   await step(.79);await send('touchEnd',[]);
  }else{
   await p.keyboard.down('s');await step(.8);await p.keyboard.up('s');
  }
  await step(2.2);
  const filled=await record();assert.ok(filled.haul>0,'actual automatic search before losing the haul');
  const patient=drill==='captain'?'captain':'crew',other=patient==='captain'?'crew':'captain';
  const diver=filled[patient];
  await p.evaluate(key=>{DeckDemo.dive.state[key].o2=4.2;},patient);
  await step(.06);
  const warn=await record();assert.equal(warn.risk,diver.id);assert.ok(warn.low&&warn.critical);
  assert.ok(await p.locator('#dive-margin').isVisible());await shot('low');
  await p.evaluate(key=>{DeckDemo.dive.state[key].o2=.13;},patient);
  await step(.15);
  const first=await record();assert.ok(first.emergency&&first[patient].adrift&&!first[other].adrift);
  assert.equal(first.phase,'return');assert.equal(first.victim,diver.id);
  assert.equal(first[patient].air,0);assert.ok(first[other].air>30);
  assert.equal(await p.locator('#dive-hud').isVisible(),false);
  assert.deepEqual(await p.evaluate(()=>{const d=DeckDemo.dive;return [d.attack(),d.recall(),d.pause(),d.burst()].map(Boolean);}),[false,false,false,false]);
  await p.keyboard.down('d');await step(.46);await p.keyboard.up('d');
  const drift=await record();assert.ok(drift[patient].y<first[patient].y);
  assert.ok(Math.abs(drift[patient].x-first[patient].x)<.1);
  await shot('adrift');
  await step(.85);await record();await shot('tow');
  const s=await state();await step(s.ascent-s.time-.29);await record();await shot('line');
  await step(.29+2.75);
  const lift=await record();assert.equal(lift.phase,'climb');assert.ok(lift.sling);
  await shot('sling');await step(4);
  const end=await record();assert.equal(end.phase,'summary');assert.ok(end[patient].injured&&!end[other].injured);
  assert.equal(end.lost,filled.haul);assert.equal(end.kept,0);assert.equal(end.stored,0);
  assert.equal(end.haul,0);assert.equal(end.pearl,before.pearl);assert.equal(end.gold,before.gold);assert.deepEqual(end.done,before.done);
  assert.ok((await p.locator('#dive-summary h2').textContent()).includes(diver.name));
  await shot('summary');await tap('#dive-finish');await step(.35);
  const waiting=await record();assert.ok(waiting[patient].injured);await shot('deck');
  let healed,carried=false;
  for(let i=0;i<110;i++){
   await step(1);const now=await record();
   if(now.helpers&&!carried){carried=true;await shot('doctor');}
   if(!now[patient].injured){healed=now;break;}
  }
  assert.ok(healed&&carried,'doctor must reach the correct patient');
  // This seed can start with another sailor sick. Account separately
  // for the infirmary treating that sailor while we are underwater.
  assert.equal(healed.bandages-before.bandages,1);
  assert.equal(healed.rum,before.rum-1-(healed.illness-before.illness));assert.ok(healed.launch);
  await tap('#dive-launch');await tap('#dive-confirm');await step(2.2);
  const fresh=await record();assert.equal(fresh.phase,'swim');assert.equal(fresh.victim,null);
  assert.ok(fresh.crew.air>54&&fresh.captain.air>54);
  assert.ok(await p.evaluate(()=>DeckDemo.dive.state.nodes.some(q=>q.id===0&&!q.taken)));
  await shot('retry');
  assert.deepEqual(errors,[]);console.log('OK',tag,'states',trace.length);
 }catch(e){await shot('failure').catch(()=>{});console.error(errors,await state().catch(()=>null));throw e;}
 finally{fs.writeFileSync(dir+'/'+tag+'.json',JSON.stringify(trace,null,2));await p.close();}
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{for(const [drill,touch]of [['crew',true],['captain',false]])await exercise(b,drill,touch);}
 finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
