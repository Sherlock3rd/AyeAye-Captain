/* Use the real deck button, gear panel, swim control, loot ledger and
 * chart. DeckDemo.advance runs the fixed-step simulation between inputs. */
const assert=require('node:assert/strict');
module.exports=async function shallow(page,{touch=false,retry=false,early='',shot=async()=>{},saved=true}={}){
 const $=s=>page.locator(s),press=s=>touch?$(s).tap():$(s).click();
 const tick=n=>page.evaluate(n=>DeckDemo.advance(n),n);
 const read=()=>page.evaluate(()=>{
  const d=DeckDemo,r=d.journal.passage,m=d.ports.state.missions.find(m=>m.id==='fish');
  return {stage:d.fte.state.stage,phase:d.dive.state.phase,site:r.siteHere()?.id,leg:r.state.leg?.serial,first:r.firstSalvage(),
   goal:r.required()?.id,marks:r.choices().map(p=>p.id),pearls:d.cargo.count('pearl'),anchored:d.sailing.anchored,
   found:r.state.salvage['first-salvage']||[],fish:m.caught,jade:d.cargo.count('jade'),ruby:d.cargo.count('ruby'),active:d.dive.active(),gold:d.ports.state.gold,
   contact:d.navigation.contacts,summary:!!document.querySelector('#dive-layer:not([hidden]) #dive-summary:not([hidden])')};
 });
 const before=await read();
 assert.equal(before.first,'pending');assert.equal(before.site,'first-salvage');
 assert.equal(before.goal,'first-salvage');assert.equal(before.contact,0);
 assert.deepEqual(before.marks,['first-salvage']);assert.equal(before.fish,0);
 const toggle=state=>page.evaluate(pause=>{if(DeckDemo.paused!==pause)document.querySelector('#pause').click()},state);
 const paused=await page.evaluate(()=>DeckDemo.paused);
 await toggle(false);await tick(.2);
 const intro=$('#fte-briefing[data-fish="salvage"][open]');
 await intro.waitFor();assert.match(await intro.innerText(),/银鳞浅滩.*整备.*珍珠/s);
 assert.ok(await page.evaluate(()=>!DeckDemo.fleet.some(b=>b.active)), 'no modal until the last patrol has left');
 await shot('shallow');await press('#fte-briefing-next');
 async function start(tag){
  await $('#dive-launch.fte-target').waitFor();await shot(tag+'launch');
  await press('#dive-launch');
  await tick(5);
  await $('#dive-outfit[open] .first-brief').waitFor();
  assert.equal((await read()).anchored,true);
  await $('#dive-confirm.fte-target').waitFor();
  await shot(tag+'gear');await press('#dive-confirm');await tick(2.25);
  await $('#first-swim').waitFor();await $('#first-bed').waitFor();
  assert.equal(await page.evaluate(()=>DeckDemo.dive.state.nodes.length),10);
  assert.ok(await $('#buddy-air').isVisible());
  assert.ok(await $('#buddy-gauge').isVisible());
  assert.equal(await $('#buddy-follow').getAttribute('aria-pressed'),'true');
  assert.equal(await $('#dive-return.fte-target').count(),0);
  const ring=await page.evaluate(()=>{
   if(matchMedia('(prefers-reduced-motion:reduce)').matches)return true;
   const circle=document.getElementById('first-sweep'),bed=document.getElementById('first-bed');
   const a=circle.getAnimations()[0];if(!a)return false;
   a.pause();a.currentTime=0;const initial=circle.getBoundingClientRect();
   a.currentTime=1049;const last=circle.getBoundingClientRect(),b=bed.getBoundingClientRect();a.finish();
   return initial.width>=innerWidth-17&&initial.height>=innerHeight-17&&Math.abs(last.x-b.x)<2&&Math.abs(last.y-b.y)<2;
  });
  assert.ok(ring,'underwater sweep starts full-screen and lands on the shell');
  await shot(tag+'bed');
  assert.equal((await read()).phase,'swim');
 }
 async function surface(tag){
  await press('#dive-return');await tick(16);
  await $('#dive-finish.fte-target').waitFor();await $('#dive-summary').waitFor();assert.equal((await read()).summary,true);
  assert.ok(await $('#fte-briefing').isHidden());
  await shot(tag+'summary');
  await press('#dive-finish');await tick(.3);
 }
 if(retry){
  await start('empty-');await surface('empty-');
  const empty=await read();
  assert.equal(empty.first,'pending');assert.deepEqual(empty.found,[]);
  assert.equal(empty.pearls,before.pearls);assert.deepEqual(empty.marks,['first-salvage']);
  assert.ok(await $('#fte-briefing').isHidden());assert.ok(!empty.active);
 }
 await start('');
 async function descend(seconds){
  if(touch){
   const cdp=await page.context().newCDPSession(page),b=await $('#dive-stick').boundingBox();
   const x=b.x+b.width/2,y=b.y+b.height/2;
   const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
   await send('touchStart',[{x,y}]);await send('touchMove',[{x,y:y+b.height*.46}]);
   await tick(seconds);await send('touchEnd',[]);await cdp.detach();
  }else{
   await page.keyboard.down('s');await tick(seconds);await page.keyboard.up('s');
  }
  await tick(2.35);
 }
 async function counts(captain,buddy){
  const now=await page.evaluate(()=>{
   const d=DeckDemo.dive.state;
   return [d.captain.found,d.crew.found,d.haul.length,!!document.querySelector('#dive-return.fte-target'),
    document.querySelector('#dive-layer').classList.contains('first-return')];
  });
  assert.deepEqual(now,[captain,buddy,captain+buddy,captain>=3,captain>=3]);
  assert.deepEqual((await read()).found,[]);
 }
 await counts(0,0);
 if(early!=='buddy'){
  await descend(.85);await counts(1,0);
  assert.ok(await page.evaluate(()=>DeckDemo.dive.state.haul.some(q=>q.id===0&&q.key==='pearl')));
  await $('#buddy-collect.fte-target').waitFor();await shot('dispatch');
 }
 if(early!=='captain'){
  await press('#buddy-collect');await tick(.24);
  assert.equal(await $('#buddy-collect').getAttribute('aria-pressed'),'true');
  await shot('order');await tick(3.6);
  await counts(early?0:1,1);
  assert.equal(await $('#buddy-follow').getAttribute('aria-pressed'),'true');
  assert.ok(await page.evaluate(()=>{const s=DeckDemo.dive.state;return s.haul.some(q=>q.who===s.crew.id&&q.key==='jade')}));
  await shot('follow');
 }
 if(!early){
  await descend(1.25);await counts(2,1);
  await shot('three-together');
  await descend(1.2);await counts(3,1);
  await $('#dive-return.fte-target').waitFor();await shot('third-personal');
 }
 const held=await read();
 assert.equal(held.first,'pending');assert.equal(held.pearls,before.pearls);
 const hauls=await page.evaluate(()=>DeckDemo.dive.state.haul.map(q=>({id:q.id,who:q.who,key:q.key})));
 const ids=hauls.map(q=>q.id);
 assert.deepEqual(ids,early==='buddy'?[1]:early==='captain'?[0]:[0,1,3,9]);
 await surface('');
 const after=await read();
 assert.equal(after.first,'done');assert.deepEqual(after.found,ids);
 for(const key of ['pearl','jade','ruby']){
  const field=key==='pearl'?'pearls':key;
  assert.equal(after[field]-before[field],hauls.filter(q=>q.key===key).length);
 }
 assert.equal(after.fish,0);assert.equal(after.goal,'fishing');assert.equal(after.leg,before.leg);
 assert.equal(after.gold,before.gold);assert.equal(after.active,false);
 if(saved){
  const persisted=await page.evaluate(()=>{
   const {data:d}=JSON.parse(localStorage.getItem(DeckCheckpoint.KEY));
   return {pearl:d.passage.salvage['first-salvage'],stage:d.fte.stage,leg:d.passage.leg,port:d.ports.docked};
  });
  assert.deepEqual(persisted,{pearl:ids,stage:'depart',leg:null,port:'a'});
 }
 await $('#fte-briefing[data-fish="pearl"][open]').waitFor();await shot('gibbs-fish');
 await press('#fte-briefing-next');
 await $('#map-open.fte-target').waitFor();await press('#map-open');
 await $('[data-route=fishing].fte-target').waitFor();
 assert.equal(await $('[data-route=first-salvage]').count(),0);
 assert.doesNotMatch(await $('#chart-target').innerText(),/银鳞浅滩/);
 await shot('after-chart');await press('[data-route=fishing]');
 await toggle(paused);
 assert.equal(await page.evaluate(()=>DeckDemo.journal.state.target.id),'fishing');
 return {before,after,retry,touch,early,hauls};
};
