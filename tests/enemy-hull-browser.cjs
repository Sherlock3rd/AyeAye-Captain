const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
 url.searchParams.set('sandbox','1');url.searchParams.set('seed','35');
 const prefix='artifacts/combat-wreck/encounter-'+(process.env.GAME_URL?'online-':'');
 fs.mkdirSync('artifacts/combat-wreck',{recursive:true});
 const shot=name=>p.screenshot({path:prefix+name+'.png'});
 const tick=dt=>p.evaluate(t=>DeckDemo.advance(t),dt);
 const click=sel=>p.locator(sel).click({timeout:60000});
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 try{
  await p.goto(url.href,{timeout:150000,waitUntil:'domcontentloaded'});
  await p.locator('#game-loading').waitFor({state:'hidden',timeout:90000});
  await p.evaluate(()=>{const d=DeckDemo;d.voyage.chance=0;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;d.routine.meeting.phase='done';d.social.state.enabled=false;d.advance(15)});
  await click('#shore-recall');await tick(110);await click('#harbor-badge');await click('#passage-choices button:first-child');
  for(let i=0;i<18&&await p.evaluate(()=>DeckDemo.ports.state.phase!=='sailing');i++)await tick(10);
  assert.equal(await p.evaluate(()=>DeckDemo.ports.state.phase),'sailing');
  await tick(24);await click('#debug-toggle');await click('[data-spawn="duel"]');
  if(!await p.locator('[data-order="engage"]').isVisible())await click('#helm-toggle');
  await click('[data-order="engage"]');
  if(await p.locator('[data-order="engage"]').isVisible())await click('#helm-toggle');
  const report=[],events=new Set();
  assert.ok(await p.locator('#battle').isHidden());
  await p.keyboard.press('b');
  await p.locator('#battle').waitFor({state:'visible'});
  for(let i=0;i<150;i++){
   await tick(1);
   const q=await p.evaluate(()=>{
    const d=DeckDemo,f=d.duel.foe,a=f.flood;
    return {active:d.duel.active,t:d.duel.elapsed,shots:d.duel.fired,hits:d.duel.hits,incoming:d.duel.taken,
      oldHealth:'hp' in f||'health' in d.damage||!!document.querySelector('#hp,#foe-hp,#red-hp'),
      holes:f.breaches,water:a.total,draft:a.draft,sinking:a.sinking,sunk:a.sunk,result:d.duel.result,
      feed:document.querySelector('#foe-flood').textContent,readout:document.querySelector('#enemy-water').style.width,
      mine:d.flood.total,crew:f.crew.slice(-2).map(c=>c.action)};
   });
   assert.ok(!q.oldHealth);report.push(q);
   if(q.active&&!q.result){
    assert.equal(q.feed,'破口 '+q.holes+' · 积水 '+Math.round(q.water*100)+'%');
    assert.ok(Math.abs(parseFloat(q.readout)-q.water*100)<.001);
   }
   const name=q.sunk?'sunk':q.sinking?'sinking':q.water>.1?'water':q.holes?'hole':null;
   if(name&&!events.has(name)){await shot(name);events.add(name)}
   if(q.water>.05&&q.active&&!q.result&&!events.has('layouts')){
    events.add('layouts');
    for(const [width,height] of [[390,844],[844,390],[1440,900]]){
     await p.setViewportSize({width,height});await tick(.01);
     const visible=await p.evaluate(()=>{
      const box=id=>document.getElementById(id).getBoundingClientRect(),r=box('debug');
      if(['debug-toggle','navigation-target','maneuvers'].map(box).some(b=>b.width&&b.left<r.right&&b.right>r.left&&b.bottom>r.top&&b.top<r.bottom))return false;
      return ['target-name','enemy-state','foe-flood','foe-section','distance'].every(id=>{
      const el=document.getElementById(id),r=el.getBoundingClientRect();
      return r.width>0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=Math.min(innerHeight,box('debug').bottom)&&el.scrollWidth<=el.clientWidth+1&&
       (id!=='foe-section'||r.bottom<=box('battle').bottom);
     })});
     await shot('hud-'+width);assert.ok(visible,'flood readout at '+width);
    }
   }
   if(q.result||!q.active)break;
  }
  fs.writeFileSync(prefix+'battle.json',JSON.stringify(report,null,2));console.log(report.at(-1));
  assert.ok(report.some(q=>q.hits>0&&q.holes>0&&q.water>0&&!q.sinking&&q.draft>0));
  assert.ok(report.some(q=>q.sinking&&!q.sunk&&!q.result&&q.water>=.64));
  const twenty=report.find(q=>q.water>=.20),lost=report.find(q=>q.sinking);
  assert.ok(lost.t-twenty.t>10,'flooding leaves time for several more broadsides');
  assert.ok(report.at(-1).sunk);assert.equal(report.at(-1).active,false);
  assert.equal(report.at(-1).result,null);
  assert.equal(await p.locator('#remove-duel').count(),0);
  assert.ok(await p.locator('#duel-result').isHidden());await tick(.2);
  assert.ok(await p.locator('#battle').isHidden());
  assert.ok(!await p.getByText('已移除',{exact:false}).count());
  await shot('continue');
  const revisit=await p.evaluate(()=>{
    const d=DeckDemo,s=d.sailing,f=d.duel.foe;
    const at={north:f.north,east:f.east,heading:f.heading};
    d.advance(7);
    Object.assign(s,DeckTactics.offset(at,-210,390),{heading:at.heading});
    d.advance(0);
    const wreck=d.world.root.parent.getObjectByName('Enemy wreck');
    return {active:d.duel.active,visible:wreck?.visible,offset:wreck?.position.toArray()};
  });
  assert.ok(!revisit.active&&revisit.visible);
  assert.ok(Math.abs(revisit.offset[0]-520)<.01&&Math.abs(revisit.offset[2]+390)<.01);
  await shot('revisit');
  assert.deepEqual(errors,[]);
 }catch(e){await shot('failure');throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
