/* Every card launches an actual isolated game. Exercise these through the
 * same console as the player, including when the original ship is in the prologue. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const url=new URL(process.env.GAME_URL||require('node:url').pathToFileURL(path.resolve('decks.html')));
fs.mkdirSync('artifacts',{recursive:true});
const errors=[],tested=[];
const cards=['office','chart','route','delivery','wreck','ruin','outfit','harvest','trench','outfitter','fish','dive-skeleton','rescue','shark','breath','ladder','strait','encounter','ram','board','battle','salvage','skeleton','shoal','kraken','giant','current'];
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 // Each click may load the entire offline document into a fresh iframe.
 // On software WebGL this can outlive the default navigation deadline.
 page.setDefaultTimeout(120000);
 // Timed underwater drills must not advance during iframe loading or screenshots.
 await page.addInitScript(()=>{
  // The first giant volley locks before a slow host finishes its trial
  // clicks on the parent toolbar. Step the drill explicitly through contact.
  if(window!==top&&new URL(location.href).searchParams.get('scene')==='giant'){
   const raf=requestAnimationFrame.bind(window);
   window.requestAnimationFrame=f=>f.name==='loop'?0:raf(f);
   return;
  }
  if(window===top||!['dive-skeleton','rescue','breath','shark','ladder','trench'].includes(new URL(location.href).searchParams.get('scene')))return;
  const hold=()=>{
   if(!window.DeckDemo?.dive.active())return requestAnimationFrame(hold);
   if(!DeckDemo.paused)document.getElementById('pause').click();
  };
  requestAnimationFrame(hold);
 });
 const shot=name=>page.screenshot({path:'artifacts/v053-lab-'+name+'.png'});
 const tap=sel=>page.locator(sel).click();
 const load=async(frame=page)=>{
  await frame.waitForFunction(()=>window.DeckDemo);
  await frame.locator('#game-loading').waitFor({state:'hidden'});
 };
 async function lab(){
  await page.keyboard.press('b');await tap('#scene-debug-open');
  await page.locator('#scene-lab').waitFor({state:'visible'});
  assert.equal(await page.evaluate(()=>DeckDemo.paused),true);
 }
 const status=()=>page.evaluate(()=>{
  const d=DeckDemo;return [d.sailing.time,d.sailing.north,d.sailing.east,d.sailing.speed,d.ports.state.gold,
   d.journal.passage.state,d.fte.state.stage,d.fte.state.elapsed,d.duel.elapsed,
   localStorage.getItem('ayeaye-departure-v1'),localStorage.getItem('ayeaye-catch-journal-v1')];
 });
 const frameLoaded=async()=>{
  const frame=await page.locator('#lab-frame').elementHandle({timeout:60000}).then(el=>el.contentFrame());
  await load(frame);await frame.waitForFunction(()=>window.DeckSceneLab?.preview===true);
  await frame.evaluate(()=>DeckDemo.advance(.02));
  for(const name of ['#lab-leave','#lab-change','#lab-replay']){
   assert.ok(await page.locator(name).isVisible(),name);
   await page.locator(name).click({trial:true});
  }
  assert.ok(!await frame.locator('#reset-account').isVisible());
  return frame;
 };
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errors.push(m.text().slice(0,120));});
 try{
  url.search='seed=171';await page.goto(url.href,{timeout:120000,waitUntil:'domcontentloaded'});await load();
  await lab();const original=await status();await tap('[data-scene=office]');await frameLoaded();
  assert.deepEqual(await status(),original);
  await tap('#lab-leave');assert.equal(await page.locator('#lab-frame').count(),0);
  assert.equal(await page.evaluate(()=>DeckDemo.paused),false);
  url.search='sandbox=1&seed=171';await page.goto(url.href,{timeout:120000,waitUntil:'domcontentloaded'});await load();
  await page.evaluate(()=>{
   // The live ship has a different crew purse and a real signed job.
   const d=DeckDemo;d.advance(15);d.shore.go('board');d.advance(40);
   d.ports.expeditions.accept('ruin-0');d.ports.state.gold=777;
   document.querySelector('#port-panel').close();d.shore.recall();d.advance(100);
   localStorage.setItem('ayeaye-catch-journal-v1','{}');
  });
  await lab();const anchor=await status();
  assert.equal(anchor[4],777);assert.ok(anchor[5].jobs['ruin-0']);assert.ok(anchor[9]);
  assert.deepEqual(await page.locator('#lab-list [data-scene]').evaluateAll(bs=>bs.map(b=>b.dataset.scene)),cards);
  assert.equal(await page.locator('#lab-from option').count(),28);
  const routes=await page.evaluate(()=>{
   const f=document.querySelector('#lab-from'),l=document.querySelector('#lab-to'),links=new Set();
   for(const opt of f.options){
    f.value=opt.value;f.dispatchEvent(new Event('change'));
    for(const choice of l.options){
     l.value=choice.value;l.dispatchEvent(new Event('change'));
     const e=DeckPassage.link(l.value);links.add(opt.value+':'+l.value);
     const origin=DeckPassage.byId(opt.value),goal=origin===e.from?e.to:e.from;
     for(const kind of ['wreck','ruin','harvest','fish','strait']){
      const options=e.sites.filter(p=>p.kind===kind).sort((a,b)=>DeckPassage.along(a,origin,goal)-DeckPassage.along(b,origin,goal));
      const hint=document.querySelector('[data-scene="'+kind+'"] small').textContent;
      const label=options[0]?.name+(options.length>1?' 等'+options.length+'处':'');
      if(options.length?hint!==label:!hint.includes('航道'))throw Error('wrong '+kind+' in '+l.value+' '+hint);
     }
    }
   }
   return links.size;
  });
  assert.equal(routes,74);
  for(const [width,height] of [[320,568],[390,844],[844,390],[1440,900]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(125);
   await page.locator('#lab-from').selectOption('a');
   const fits=await page.locator('#lab-catalogue').evaluate(b=>b.scrollWidth<=b.clientWidth+1);assert.ok(fits,'fit catalogue '+width);
   await shot(width===1440?'list':'list-'+width);
  }
  const search=page.locator('#lab-search');
  for(const [term,kind] of [['沉船搜舱','wreck'],['遗迹解谜','ruin'],['遗迹探险','ruin'],['潜水采集','harvest']]){
   await search.fill(term);
   assert.equal(await page.locator('#lab-hits [data-play="'+kind+'"]').count(),29,term);
  }
  // The two reefs share this channel. A named practice must not silently
  // open the first reef on the original chart instead of the chosen one.
  for(const [name,id] of [['珊瑚扇礁','harvest-0'],['碧螺礁','harvest-1']]){
   await search.fill(name);
   await tap('#lab-hits [data-place="'+id+'"] [data-play="harvest"]');
   const f=await frameLoaded();
   assert.deepEqual(await f.evaluate(()=>[DeckDemo.dive.state.site.id,DeckDemo.journal.passage.active().id]),[id,'a>island-4']);
   await tap('#lab-change');assert.ok(f.isDetached());
   assert.deepEqual(await status(),anchor);
  }
  await search.fill('铜星盘');
  assert.equal(await page.locator('#lab-hits [data-place]').count(),1);
  for(const [width,height] of [[320,568],[844,390],[1440,900]]){
   await page.setViewportSize({width,height});
   assert.ok(await page.locator('#lab-catalogue').evaluate(b=>b.scrollWidth<=b.clientWidth+1));
   await shot('find-'+width);
  }
  for(const action of ['office','delivery','ruin']){
   await tap('#lab-hits [data-place="ruin-9"] [data-play="'+action+'"]');
   const f=await frameLoaded();
   assert.equal(await f.evaluate(()=>DeckDemo.journal.passage.current().name),action==='delivery'?'月湾岛':'灰鸥岛');
   if(action==='ruin'){
    assert.deepEqual(await f.evaluate(()=>{
     const s=DeckDemo.dive.state;
     return [s.site.name,s.phase,s.area,s.survey.title];
    }),['旧观星台','swim','sea',await f.evaluate(()=>DeckExpeditions.get('ruin-9').title)]);
    await f.evaluate(require('./dive-actions.cjs'),{seconds:15,solve:false});
    assert.ok(await f.evaluate(()=>!!DeckDemo.dive.state.puzzle));
   }else{
    const b=f.locator('#survey-list .rehearsal button');
    assert.equal(await b.getAttribute(action==='office'?'data-accept-site':'data-claim-site'),'ruin-9');
    await b.click();
   }
   await tap('#lab-change');
   assert.ok(f.isDetached());
   assert.equal(await page.locator('#lab-to').inputValue(),'island-8>island-6');
   assert.deepEqual(await status(),anchor);
  }
  await search.press('Escape');assert.equal(await search.inputValue(),'');
  assert.ok(await page.locator('#lab-list').isVisible());
  for(const key of cards){
   const back=['office','ruin','harvest','fish','encounter','board'].includes(key);
   const east=['chart','delivery','battle','kraken'].includes(key);
   const origin=back?'island-4':east?'island-17':'a',link=back?'a>island-4':east?'island-16>island-17':'a>b';
   await page.locator('#lab-from').selectOption(origin);
   await page.locator('#lab-to').selectOption(link);
   if(key==='office')await page.setViewportSize({width:390,height:844});
   if(key==='wreck')await page.setViewportSize({width:844,height:390});
   if(key==='shark')await page.setViewportSize({width:320,height:568});
   await tap('[data-scene="'+key+'"]');const f=await frameLoaded();
   const step=t=>f.evaluate(t=>DeckDemo.advance(t),t);
   const read=()=>f.evaluate(()=>{
    const d=DeckDemo,r=d.journal.passage,s=d.dive.state,foe=d.duel.foe;
    return {edge:r.state.edge,stage:r.current().id,route:r.active()?.id,site:r.siteHere()?.kind,jobs:d.ports.expeditions.assignments().length,
     target:d.journal.state.target?.id,battle:d.duel.active,tactic:d.duel.tactic,phase:d.duel.phase,rams:d.duel.rams,
     holes:foe?.breaches,patched:foe?.patched,kraken:d.kraken.state.phase,dive:s.phase,area:s.area,count:s.attacks,o2:s.o2,
     signed:s.survey?.title,diveId:s.site?.id,found:s.found,
     seen:r.state.leg?.seen,threat:s.sharks?.[0]?.mode,emergency:s.emergency};
   });
   const start=await read();
   assert.equal(start.stage,key==='delivery'?'island-16':key==='shoal'?'island-13':origin,JSON.stringify(start));
   if(!['office','chart','delivery','outfitter'].includes(key))assert.equal(start.route,key==='shoal'?'island-13>island-2':['shark','dive-skeleton','rescue','breath','ladder','outfit','trench'].includes(key)?'a>island-4':link,key+' flight');
   if(key==='office'){
    assert.equal(await f.locator('[data-accept-site]').count(),5);
    await f.locator('[data-accept-site]').first().click();assert.equal((await read()).jobs,1);
    await f.locator('#survey-close').click();await step(.3);
   }else if(key==='delivery'){
    assert.equal(await f.locator('[data-claim-site]').count(),2);
    await f.locator('[data-claim-site]').first().click();assert.equal((await read()).jobs,1);
    await f.locator('#survey-close').click();await step(.3);
   }else if(key==='chart'){
    assert.ok(await f.locator('#chart-panel').isVisible());assert.equal(await f.locator('[data-commission]').count(),1);
   }else if(key==='route')assert.equal(start.target,'b');
   else if(['wreck','ruin','harvest','fish'].includes(key)){
    assert.equal(start.site,key);assert.equal(start.jobs,1);
    if(key==='fish'){assert.ok(await f.locator('#fish-watch').isVisible());assert.ok(await f.locator('#captain-fish').isVisible());}
    else{
     const site=await f.evaluate(()=>DeckDemo.journal.passage.siteHere());
     assert.equal(start.diveId,site.id);assert.ok(start.signed);
     assert.ok((await page.locator('#lab-title').innerText()).includes(site.name));
     assert.deepEqual([start.dive,start.area,start.count],['swim','sea',0]);
     await page.keyboard.press('e');await step(.1);
     assert.equal((await read()).count,0,'removed quick order in '+key);
     await f.evaluate(require('./dive-actions.cjs'),{seconds:42,solve:false});
     const inside=await read();
     assert.equal(inside.area,'sea',JSON.stringify(inside));
     if(key==='ruin')assert.ok(await f.evaluate(()=>!!DeckDemo.dive.state.puzzle));
     else assert.ok(inside.found>0,JSON.stringify(inside));
    }
   }else if(key==='outfit'){
    assert.equal(await f.locator('#dive-outfit [data-slot]').count(),6);
    await f.locator('[data-equip=tank]').click();await f.locator('#dive-confirm').click();await step(2.2);
    assert.equal(await f.evaluate(()=>DeckDemo.dive.state.airMax),71);
   }else if(key==='outfitter'){
    assert.ok(await f.locator('#dive-shop').isVisible());
    await f.locator('[data-gear-buy=pick]').click();
    assert.equal(await f.evaluate(()=>DeckDemo.ports.diveGear.locker().owned.pick),1);
    await f.locator('#dive-shop-back').click();assert.ok(await f.locator('#store-diving').isVisible());
   }else if(key==='trench'){
    assert.ok(await f.evaluate(()=>DeckDemo.dive.state.depth>48&&DeckDemo.dive.state.rate>1.8));
    assert.ok(await f.locator('#dive-return').isVisible());
   }else if(key==='dive-skeleton'){
    await f.locator('#dive-layer').focus();await page.keyboard.press('f');await step(.1);assert.ok((await read()).count>0);
   }else if(key==='rescue'){
    await step(18);
    assert.ok(await f.evaluate(()=>DeckDemo.rescue.tasks[6].injured&&DeckDemo.dive.state.report.kept.length===0));
   }else if(key==='shark'){
    await step(.15);assert.ok(['warn','strike','withdraw'].includes((await read()).threat));
   }else if(key==='breath'){
    assert.ok(start.o2<9&&start.found>0);await step(19);const s=await read();assert.ok(s.emergency&&s.dive==='summary',JSON.stringify(s));
   }else if(key==='ladder'){
    assert.equal(start.dive,'return');await step(4.6);assert.equal((await read()).dive,'climb');
   }else if(key==='strait'){
    await step(25);const s=await read();assert.ok(s.seen?.includes('gate')&&s.target==='b',JSON.stringify(s));
   }else if(key==='encounter'){
    await step(8);assert.ok(await f.locator('#encounter-coach').isVisible());await f.locator('[data-order=engage]').click();
    await step(3);assert.equal((await read()).tactic,'engage');
   }else if(key==='skeleton'){
    assert.ok(start.battle);
    assert.equal(await f.evaluate(()=>DeckDemo.duel.foe.kind),'skeleton');
    await step(6);assert.equal((await read()).phase,'sailing');
    assert.ok(!await f.locator('#encounter-coach').isVisible());
   }else if(key==='shoal'){
    assert.ok(start.battle);await step(9.5);
    assert.deepEqual(await f.evaluate(()=>DeckDemo.fleet.map(q=>q.foe.kind+'-'+q.phase)),Array(3).fill('skeleton-sailing'));
    assert.ok(!await f.locator('#encounter-coach').isVisible());
   }else if(key==='kraken'){
    assert.notEqual(start.kraken,'idle');await step(6);assert.equal(await f.evaluate(()=>DeckDemo.kraken.state.arms.length),6);
   }else if(key==='giant'){
    assert.equal(start.kraken,'idle');
    assert.equal(await f.locator('#giant-ui [data-aim]').count(),0);
    const fire=f.locator('#giant-ui [data-shell="fireball"]');
    await fire.click();
    // The first approach is a body strike. Wait for contact rather than
    // assuming that a particular frame is the firing frame.
    const contact=await f.evaluate(()=>{
     const d=DeckDemo,k=d.giant.state;
     for(let i=0;i<80&&!k.wins&&!k.bites.length;i++)d.advance(.2);
     return {move:k.attacks[0]?.phase,ammo:k.volleys[0]?.ammo,volleys:k.volleys.length,
      shells:k.spent,expected:DeckGiant.broadside,wins:k.wins,injuries:k.bites.length,
      overlap:d.kraken.active()||d.fleet.some(q=>q.active)};
    });
    assert.ok(contact.expected>0);
    assert.deepEqual(contact,{move:'pass',ammo:'fireball',volleys:1,shells:contact.expected,
     expected:contact.expected,wins:1,injuries:0,overlap:false});
   }else if(key==='current'){
    await step(.3);assert.match((await read()).edge,/漩涡海流/);
   }else if(key==='ram'){
    await step(2);assert.equal((await read()).tactic,'ram');
    for(let i=0;i<24&&!(await read()).rams;i++)await step(2);
    assert.ok((await read()).rams>0,'bow made contact');
   }else if(key==='board'){
    await step(2);const s=await read();assert.ok(s.tactic==='board'||['grapple','boarding'].includes(s.phase),JSON.stringify(s));
   }else if(key==='salvage'){
    await step(11);
    assert.equal(await f.evaluate(()=>DeckDemo.salvage.list().length),2);
    await f.locator('#salvage-open').click();
    assert.ok(await f.locator('#salvage-body').isVisible());
   }else if(key==='battle'){
    assert.ok(start.holes===2);await step(12);assert.ok((await read()).patched>0,JSON.stringify(await read()));
   }
   await shot('test-'+key);
   assert.deepEqual(await status(),anchor,'original voyage or storage drifted during '+key);
   if(['wreck','ruin','harvest'].includes(key)){
    await tap('#lab-replay');const again=await frameLoaded();assert.ok(again!==f&&f.isDetached());
    assert.deepEqual(await again.evaluate(()=>{
     const s=DeckDemo.dive.state;return [s.site.id,s.phase,s.area,s.attacks,s.found];
    }),[start.diveId,'swim','sea',0,0]);
    assert.deepEqual(await status(),anchor,'original voyage drifted on replay of '+key);
   }
   if(key!==cards.at(-1)){
    await tap('#lab-change');assert.equal(await page.locator('#lab-frame').count(),0);
    assert.equal(await page.locator('#lab-to').inputValue(),link);
   }
   if(['office','wreck','shark'].includes(key))await page.setViewportSize({width:1440,height:900});
   tested.push(key);console.log('ok',key);
  }
  await tap('#lab-leave');assert.equal(await page.locator('#lab-frame').count(),0);
  assert.ok(await page.locator('#debug').isVisible());
  assert.equal(await page.evaluate(()=>DeckDemo.paused),false);
  await page.evaluate(()=>DeckDemo.advance(.4));
  const after=await status();assert.ok(after[0]>anchor[0]);assert.deepEqual(after.slice(4),anchor.slice(4));
  // Bookmarks must keep a usable way out even while an office modal
  // or the dedicated underwater HUD has captured the game controls.
  url.search='sandbox=1&lab=1&play=office&origin=a&leg=a%3Eisland-4';
  await page.goto(url.href,{timeout:120000,waitUntil:'domcontentloaded'});await load();
  const office=await frameLoaded();
  assert.ok(await office.locator('#expedition-board').isVisible());
  assert.equal(await office.locator('[data-site=ruin-1]').count(),1);
  await tap('#lab-leave');assert.ok(office.isDetached());
  // A single bookmark opens the matching office and preserves the
  // selected site when the captain returns to its practice actions.
  url.search='sandbox=1&lab=1&play=office&place=ruin-9';
  await page.goto(url.href,{timeout:120000,waitUntil:'domcontentloaded'});await load();
  const selected=await frameLoaded();
  assert.equal(await selected.evaluate(()=>DeckDemo.journal.passage.current().name),'灰鸥岛');
  assert.ok(await selected.locator('#survey-list [data-site=ruin-9].rehearsal').isVisible());
  await tap('#lab-change');
  assert.equal(await page.locator('#lab-search').inputValue(),'旧观星台');
  assert.equal(await page.locator('#lab-hits [data-place=ruin-9] button').count(),3);
  await shot('orrery');
  const saved=await status();
  await tap('#lab-hits [data-place=ruin-9] [data-play=ruin]');
  const puzzle=await frameLoaded();
  await puzzle.evaluate(require('./dive-actions.cjs'),{seconds:15,solve:false});
  assert.ok(await puzzle.evaluate(()=>!!DeckDemo.dive.state.puzzle));
  assert.deepEqual(await status(),saved);
  await tap('#lab-leave');assert.ok(puzzle.isDetached());
  assert.ok(await page.locator('#debug').isVisible());
  assert.equal(await page.evaluate(()=>DeckDemo.paused),false);
  const keep=await page.evaluate(()=>localStorage.getItem('ayeaye-departure-v1'));
  url.search='sandbox=1&dive=ruin&seed=171';
  await page.goto(url.href,{timeout:120000,waitUntil:'domcontentloaded'});await load();
  await tap('#dive-launch');await tap('#dive-confirm');await page.evaluate(()=>DeckDemo.advance(2.3));
  assert.equal(await page.evaluate(()=>DeckDemo.dive.state.phase),'swim');
  for(const [width,height] of [[320,568],[390,844],[844,390],[1280,800]]){
   await page.setViewportSize({width,height});
   await page.locator('#scene-exit').click({trial:true});
   const label=await page.locator('#scene-exit span:last-child').boundingBox();
   assert.ok(label.height>label.width*3,'standalone exit reads top to bottom at '+width);
  }
  await Promise.all([page.waitForURL(u=>!u.search),tap('#scene-exit')]);
  await page.locator('#deck-title[data-ready=true]').waitFor();
  assert.equal(await page.evaluate(()=>!!window.DeckDemo),false);
  assert.equal(await page.evaluate(()=>localStorage.getItem('ayeaye-departure-v1')),keep);
  assert.equal(await page.evaluate(()=>DeckSceneLab.preview),false);
  assert.deepEqual(errors,[]);console.log(tested.length,'isolated scenes, replay, prologue, direct return and 74 sailing directions verified.');
 }catch(e){console.error('finished',tested,'errors',errors);await shot('error').catch(()=>{});throw e;}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
