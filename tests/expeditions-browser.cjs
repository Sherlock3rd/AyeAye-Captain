/* Sign four real commissions in the harbor, visit them by sea and collect
 * payment on the next island. The only disabled hazards are unrelated
 * ambient events and patrols, which have separate full-voyage coverage. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
fs.mkdirSync('artifacts',{recursive:true});
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
url.searchParams.set('sandbox','1');url.searchParams.set('seed','327');
const errors=[],ids=['fish-1','wreck-1','ruin-1','harvest-1'];
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const go=t=>page.evaluate(t=>DeckDemo.advance(t),t);
 const press=s=>page.locator(s).click();
 const shot=t=>page.screenshot({path:'artifacts/v053-board-'+t+'.png'});
 const state=()=>page.evaluate(()=>{
  const d=DeckDemo,j=d.journal,r=j.passage,jobs=d.ports.expeditions;
  return {gold:d.ports.state.gold,port:r.current().id,phase:d.ports.state.phase,trade:d.ports.canTrade(),anchored:d.sailing.anchored,
   status:j.state.status,target:j.state.target?.id,stop:r.siteHere()?.id,done:jobs.assignments().filter(q=>jobs.ready(q.id)).map(q=>q.id),
   due:jobs.deliverable().map(q=>q.id),book:r.state.jobs,save:JSON.parse(localStorage.getItem('ayeaye-departure-v1'))?.port};
 });
 const loaded=async()=>{
  await page.waitForFunction(()=>window.DeckDemo);
  await page.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
 };
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(12000);
 try{
  await page.goto(url.href,{timeout:120000,waitUntil:'domcontentloaded'});await loaded();
  await page.evaluate(()=>{
   const d=DeckDemo;d.life.scale=0;d.routine.meeting.phase='done';
   d.routine.illnessChance=d.routine.fallChance=0;d.social.state.enabled=false;
   d.advance(15);d.shore.go('board');d.advance(35);
  });
  const visible=()=>page.evaluate(()=>DeckDemo.journal.passage.choices().filter(DeckPassage.divable).map(p=>p.id).sort());
  assert.deepEqual(await visible(),[]);
  await shot('conversation');await press('#port-choice-expeditions');
  await shot('main');await press('[data-branch="a>island-4"]');
  assert.deepEqual(await page.locator('#survey-list article').evaluateAll(els=>els.map(el=>el.dataset.site)),[ids[0],'harvest-0',...ids.slice(1)]);
  for(const id of ['ruin-1','wreck-1'])await press('[data-accept-site="'+id+'"]');
  assert.deepEqual(await visible(),['ruin-1','wreck-1']);
  await shot('accept');
  for(const [width,height] of [[320,568],[390,844],[844,390],[1440,900]]){
   await page.setViewportSize({width,height});
   await page.waitForTimeout(100);
   const box=await page.locator('#expedition-board').boundingBox();
   assert.ok(box.x>=-1&&box.y>=-1&&box.width<=width+1&&box.height<=height+1);
   const oversize=await page.evaluate(()=>Array.from(document.querySelectorAll('#survey-list,#survey-body,.survey-row,#expedition-board')).filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>e.className||e.id));
   assert.deepEqual(oversize,[],'No horizontal clipping at '+width);
   if(width!==1440)await shot('w'+width);
  }
  for(const id of ['fish-1','harvest-1'])await press('[data-accept-site="'+id+'"]');
  await press('#survey-close');
  await press('#port-choice-leave:visible, #port-close:visible');
  await page.evaluate(()=>{const d=DeckDemo;d.shore.recall();d.advance(95)});
  assert.equal((await state()).phase,'awaiting');
  await press('#journal-open');await press('#journal-tab-mission');
  assert.equal(await page.locator('.journal-survey').count(),4);
  await shot('log');await press('#captain-log-close');
  for(const id of [...ids,'island-4']){
   await press(id==='fish-1'?'#harbor-badge':'#map-open');
   const target=page.locator('#passage-choices [data-route="'+id+'"]');
   if(id!=='island-4')assert.equal(await target.getAttribute('data-commission'),'true');
   if(id==='fish-1')await shot('missions');
   await target.click();
   const voyage=await page.evaluate(id=>{
    const d=DeckDemo,r=d.journal.passage;
    if(d.journal.state.target?.id!==id)return d.ports.state.message||'target was not set';
    // The signed fishing and dive sequence has no combat pilot. The
    // separate fleet and open-water tests sail with real encounters.
    Object.assign(r.state.leg,{spawned:r.active().enemies,giant:false,kraken:false});
    d.voyage.skeletonWait=3600;
    for(let n=0;n<50&&d.journal.state.target;n++)d.advance(4);
    return d.journal.state.target?.id;
   },id);
   assert.ok(!voyage,JSON.stringify(await state()));
   if(id==='island-4'){await go(14);break;}
   assert.equal((await state()).stop,id);
   await shot('reach-'+id);
   if(id==='fish-1'){
    await go(5);await shot('survey-fishing');
    for(let n=0;n<20&&!(await state()).done.includes(id);n++)await go(6);
    assert.ok((await state()).anchored);
   }else{
    await press('#dive-launch');await go(8);await press('#dive-confirm');await go(2.4);
    const data=await page.evaluate(()=>{const s=DeckDemo.dive.state;return [s.phase,s.survey?.title,s.nodes?.filter(n=>n.marked).map(n=>n.id)]});
    assert.equal(data[0],'swim');assert.ok(data[1]&&data[2]?.length,id);
    for(let i=0;i<24;i++){
     await page.evaluate(require('./dive-actions.cjs'));
     if(i===2)await shot('under-'+id);
     if(await page.evaluate(()=>{const s=DeckDemo.dive.state;return s.survey.progress>=s.survey.need}))break;
    }
    await press('#dive-return');await go(13);await shot('return-'+id);
    assert.match(await page.locator('#dive-rewards strong').innerText(),/绿脊岛/);
    await press('#dive-finish');
   }
   assert.ok((await state()).done.includes(id),JSON.stringify(await state()));
   if(id!=='fish-1'){
    assert.ok(!(await visible()).includes(id));
    await press('#map-open');
    assert.equal(await page.locator('[data-route="'+id+'"]').count(),0);
    assert.ok(await page.evaluate(id=>DeckDemo.ports.expeditions.ready(id),id));
    await shot('hidden-'+id);await press('#chart-close');
   }
   console.log(id,'complete');
  }
  const arrival=await state();
  assert.equal(arrival.port,'island-4');assert.ok(arrival.anchored&&arrival.trade,JSON.stringify(arrival));
  assert.deepEqual(arrival.due.sort(),[...ids].sort());
  await shot('anchored');
  for(const [width,height] of [[390,844],[844,390],[1440,900]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(125);
   for(const id of ['#boat-expeditions','#harbor-badge']){
    const b=await page.locator(id).boundingBox();assert.ok(b&&b.x>=0&&b.x+b.width<=width+1&&b.y>=0&&b.y+b.height<=height+1);
    await page.locator(id).click({trial:true});
   }
   await shot('anchored-'+width);
  }
  await press('#boat-expeditions');await shot('pay');
  assert.equal(await page.locator('[data-claim-site]').count(),4);
  const expected=await page.evaluate(ids=>ids.reduce((sum,id)=>sum+DeckExpeditions.get(id).reward,0),ids);
  for(const id of ids)await press('[data-claim-site="'+id+'"]');
  assert.equal((await state()).gold,arrival.gold+expected);
  assert.equal(await page.locator('[data-claim-site]').count(),0);
  await press('[data-branch="island-4>island-7"]');
  const next=page.locator('[data-accept-site]').first(),other=await next.getAttribute('data-accept-site');
  assert.ok(other&&!ids.includes(other));await next.click();await press('#survey-close');await go(1);
  const paid=await state();
  assert.equal(paid.save,'island-4');assert.deepEqual(paid.due,[]);
  await page.reload({waitUntil:'domcontentloaded',timeout:120000});await loaded();
  const restored=await state();
  assert.equal(restored.gold,paid.gold);assert.deepEqual(restored.book,paid.book);assert.equal(restored.port,'island-4');
  await press('#journal-open');await press('#journal-tab-mission');
  const drop='#journal-drop-'+other;
  await press(drop);assert.match(await page.locator(drop).innerText(),/确认/);await press(drop);
  assert.equal((await state()).book[other],undefined);await press('#captain-log-close');await go(.3);
  assert.deepEqual(errors,[]);console.log('4 voyages to marked sites, payouts +'+expected+', save and return verified');
 }catch(e){
  console.error('state',await state().catch(()=>null),'errors',errors);await shot('error').catch(()=>{});throw e;
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
