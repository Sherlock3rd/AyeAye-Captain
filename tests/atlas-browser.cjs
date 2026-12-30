/* Start from an almost cleared wreck. Collect the last cache under water,
   return to the ship, sail to the island and reload its real checkpoint. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
url.search='sandbox=1&seed=327';
const out='artifacts/atlas';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const page=await b.newPage({viewport:{width:1440,height:900},hasTouch:true});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const $=s=>page.locator(s),tap=s=>$(s).tap(),go=t=>page.evaluate(t=>DeckDemo.advance(t),t);
 const loaded=()=>$('#game-loading').waitFor({state:'hidden',timeout:60000});
 const shot=key=>page.screenshot({path:out+'/'+key+'.png'});
 const pick=id=>'#passage-choices [data-route="'+id+'"]';
 const wreck=pick('wreck-1'),ruin=pick('ruin-1'),reef=pick('harvest-1');
 const label=sel=>$(sel).getAttribute('aria-label');
 const travel=async id=>{
  await tap(pick(id));
  const arrival=await page.evaluate(id=>{
   const d=DeckDemo,j=d.journal,r=j.passage,p=DeckPassage.siteById(id)||DeckPassage.byId(id);
   if(j.state.target?.id!==id||DeckWorld.dist(j.state.target,p)>.001)return {wrong:j.state.target};
   // This test collects a wreck and reloads the island receipt. The
   // roaming skeleton timer is independent of the scheduled patrols.
   d.voyage.skeletonWait=3600;
   Object.assign(r.state.leg,{spawned:r.active().enemies,giant:false,kraken:false});
   for(let i=0;i<60&&j.state.target;i++)d.advance(5);
   d.advance(12);
   return {id:r.siteHere()?.id||r.current().id,contacts:d.navigation.contacts};
  },id);
  assert.deepEqual(arrival,{id,contacts:0});
 };
 try{
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.DeckDemo);await loaded();
  await page.evaluate(()=>{
   const d=DeckDemo;d.life.scale=0;d.routine.meeting.phase='done';d.routine.illnessChance=d.routine.fallChance=0;
   d.routine.needs.forEach(n=>n.hunger=n.fatigue=0);d.social.state.enabled=false;
   d.advance(15);d.shore.go('board');d.advance(44);
   for(const id of ['wreck-1','harvest-0'])if(!d.ports.expeditions.accept(id))throw Error('survey unavailable');
   document.querySelector('#port-panel').close();d.shore.recall();d.advance(105);
  });
  await tap('#map-open');
  assert.ok(await $('#chart-key').isHidden());
  assert.equal(await $(wreck).getAttribute('data-exploration'),null);
  await shot('departure');
  // Only a commissioned, unfinished lead should leave a mark. The last
  // remaining wreck cache is also its requested item on this route.
  const [total,finalId]=await page.evaluate(()=>{
   const r=DeckDemo.journal.passage,ids=DeckDive.deposits(DeckPassage.siteById('wreck-1')).map(q=>q.id);
   const finalId=DeckExpeditions.get('wreck-1').targets[0];
   r.state.salvage={'wreck-1':ids.filter(id=>id!==finalId),'ruin-1':[0,0,1,2,998],'harvest-0':[0,0,998]};
   return [ids.length,finalId];
  });
  assert.equal(total,24);
  const lead=pick('harvest-0');
  await $(lead+'[data-exploration=partial]').waitFor();
  assert.match(await label(lead),/已打捞 1\/2/);
  assert.equal(await $(ruin).count(),0);
  assert.equal(await $(reef).count(),0);
  assert.equal(await $(pick('fish-1')).getAttribute('data-exploration'),null);
  await $(wreck).focus();assert.match(await $('#chart-target').innerText(),/白帆沉船/);
  for(const [width,height] of [[1440,900],[844,390],[320,568],[390,844]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(150);
   const issues=await page.evaluate(()=>{
    const e=document.querySelector('#chart-panel'),r=e.getBoundingClientRect(),bad=[];
    if(e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1||r.left<0||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1)bad.push('clipped');
    const pins=[...e.querySelectorAll('button[data-route]')];
    for(const [i,p] of pins.entries()){
     const a=p.getBoundingClientRect();
     if(a.width<39||a.height<39)bad.push('touch target '+p.dataset.route);
     for(const q of pins.slice(i+1)){
      const b=q.getBoundingClientRect();
      if(Math.hypot(a.x+a.width/2-b.x-b.width/2,a.y+a.height/2-b.y-b.height/2)<(a.width+b.width)/2-1)bad.push(p.dataset.route+' overlaps '+q.dataset.route);
     }
    }
    return bad;
   });
   assert.deepEqual(issues,[],width+'px '+issues.join(', '));await shot('progress-'+width);
  }
  await travel('wreck-1');
  await tap('#dive-launch');await go(3.4);
  if(await $('#dive-confirm').isVisible())await tap('#dive-confirm');
  await go(2.35);
  await page.evaluate(require('./dive-actions.cjs'),{aim:{id:finalId},seconds:32});
  assert.deepEqual(await page.evaluate(()=>{
   const d=DeckDemo;return [d.dive.state.haul.map(q=>q.id),d.journal.passage.state.salvage['wreck-1'].length];
  }),[[finalId],23]);
  await tap('#dive-return');await go(14);
  assert.equal(await page.evaluate(()=>DeckDemo.journal.passage.state.salvage['wreck-1'].length),24);
  await tap('#dive-finish');await go(.25);
  assert.ok(await $('#dive-launch').isDisabled());
  await tap('#map-open');await shot('after-dive');
  assert.equal(await $(wreck).count(),0);
  assert.ok(await page.evaluate(()=>DeckDemo.ports.expeditions.ready('wreck-1')));
  await travel('island-4');
  assert.ok(await page.evaluate(()=>DeckDemo.ports.expeditions.claim('wreck-1')));await go(1);
  await page.reload({waitUntil:'domcontentloaded',timeout:120000});await page.waitForFunction(()=>window.DeckDemo);await loaded();
  await tap('#map-open');
  assert.equal(await $(wreck).count(),0);
  assert.equal(await $(ruin).count(),0);
  assert.equal(await $(reef).count(),0);
  assert.match(await label(lead),/已打捞 1\/2/);
  assert.deepEqual(await page.evaluate(()=>{
   const d=DeckDemo,r=d.journal.passage,id='wreck-1';
   return [new Set(r.state.salvage[id]).size,r.choices().includes(DeckPassage.siteById(id)),d.ports.expeditions.claim(id)];
  }),[24,false,false]);
  await $(lead).focus();await shot('restored-touch');
  await page.setViewportSize({width:1440,height:900});await page.waitForTimeout(180);await shot('restored');
  assert.deepEqual(errors,[]);
  console.log('Verified active survey progress, hidden completed sites, touch navigation, the real final cache, payment and saved return.');
 }catch(e){await shot('error').catch(()=>{});console.error(errors);throw e;}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
