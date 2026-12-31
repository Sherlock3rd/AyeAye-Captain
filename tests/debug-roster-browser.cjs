const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const game=new URL(process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')));
game.searchParams.set('play','voyage');
const out=path.resolve(__dirname,'../artifacts/debug-roster');
fs.mkdirSync(out,{recursive:true});
const checks=[],errors=[];

(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{
  for(const width of [1440,390]){
   const touch=width===390;
   const p=await browser.newPage({viewport:{width,height:touch?844:900},hasTouch:touch,reducedMotion:'reduce'});
   p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
   const el=selector=>p.locator(selector);
   const hit=selector=>touch?el(selector).tap():el(selector).click();
   const shot=name=>p.screenshot({path:path.join(out,name+'-'+p.viewportSize().width+'.png')});
   async function load(sandbox){
    const url=new URL(game);
    if(sandbox)url.searchParams.set('sandbox','1');else url.searchParams.delete('sandbox');
    await p.goto(url.href,{timeout:150000,waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.DeckDemo);await el('#game-loading').waitFor({state:'hidden'});
   }
   async function debug(stage,limited){
    const key='#debug-toggle',panel='#debug';
    assert.ok(await el(key).isVisible(),stage);
    assert.equal(await el(key).getAttribute('aria-label'),'调试');
    await hit(key);await el(panel).waitFor();
    assert.equal(await el(key).getAttribute('aria-expanded'),'true');
    assert.equal(await el('[data-spawn=duel]').isHidden(),limited);
    assert.equal(await el('#practice-kraken').isHidden(),limited);
    assert.equal(await el('#debug-note').isVisible(),limited);
    if(limited){
     const before=await p.evaluate(()=>DeckDemo.sailing.gear.main.hp);
     await el('#debug-mast').evaluate(b=>b.click());
     assert.equal(await p.evaluate(()=>DeckDemo.sailing.gear.main.hp),before,'destructive drill blocked');
    }
    await shot(stage);
    await hit(key);assert.ok(await el(panel).isHidden(),'open panel must not cover toggle');
    await p.keyboard.press('b');await el(panel).waitFor();
    await hit('[data-rate="2"]');assert.equal(await el('[data-rate="2"]').getAttribute('aria-pressed'),'true');
    await hit('[data-rate="1"]');await hit('#behavior-open');await el('#behavior-panel[open]').waitFor();
    assert.equal(await el('#behavior-panel .behavior-row').count(),16);
    await p.keyboard.press('b');assert.ok(await el(panel).isVisible(),'modal owns keyboard');
    await hit('#behavior-panel .management-header button');
    await p.keyboard.press('b');assert.ok(await el(panel).isHidden());
    if(!touch){
     await hit(key);await hit('#debug-hide');assert.ok(await el(key).isHidden());
     await p.keyboard.press('b');assert.ok(await el(key).isVisible());await hit('#debug-close');
    }
    checks.push([p.viewportSize().width,stage]);
   }
   async function scroll(required=true){
    const layout=await p.evaluate(()=>{
     const panel=document.querySelector('#routine-panel'),nodes=[panel,...panel.querySelectorAll('*')];
     return {
      horizontal:panel.scrollWidth>panel.clientWidth+1,
      scrollers:nodes.filter(n=>n.clientWidth&&n.clientHeight&&['X','Y'].some(axis=>{
       const size=axis==='X'?'Width':'Height';
       return /auto|scroll/.test(getComputedStyle(n)['overflow'+axis])&&n['scroll'+size]>n['client'+size]+1;
      })).map(n=>n.id||n.tagName)
     };
    });
    assert.equal(layout.horizontal,false);if(required||layout.scrollers.length)assert.deepEqual(layout.scrollers,['routine-panel']);
   }
   async function roster(){
    await hit('#shore-crew-overview');assert.equal(await el('#crew-roster,#crew-overview').count(),0);await scroll();
    await hit('#crew-positions');await el('#crew-search').fill('');
    assert.equal(await el('#crew-results [data-person]').count(),16);
    await shot('overview');
    await hit('#crew-manifest');await el('#crew-search').fill('毛子');await scroll(false);
    assert.equal(await el('#crew-results [data-person]').count(),1);
    await hit('#crew-results [data-person="8"]');await scroll(false);
    assert.equal(await el('#crew-detail .dossier-person h3').textContent(),'毛子');
    await hit('#crew-back');assert.equal(await el('#crew-manifest').getAttribute('aria-pressed'),'true');
    assert.equal(await el('#crew-search').inputValue(),'毛子');await el('#crew-search').fill('');
    await hit('#crew-card-15');await scroll(false);
    assert.equal(await el('#crew-detail .skill-radar text').count(),6);
    assert.equal(await el('#crew-detail meter').count(),4);
    assert.equal(await el('#crew-detail [data-art-id="15"]').count(),1);
    assert.ok(await el('#crew-detail h3').evaluate(node=>{
     const name=node.getBoundingClientRect(),bar=document.querySelector('#routine-panel-header').getBoundingClientRect();
     return name.top>=bar.bottom-1&&name.bottom<=innerHeight;
    }),'profile opens below the sticky heading');
    await shot('profile');await hit('#crew-back');await hit('#routine-panel .management-header button');
    checks.push([p.viewportSize().width,'roster']);
   }
   try{
    await load(false);await p.evaluate(()=>DeckDemo.advance(9.1));await el('#fte-briefing').waitFor();
    await p.keyboard.press('b');assert.ok(await el('#debug').isHidden());
    await hit('#fte-briefing-next');await debug('tutorial',true);
    assert.equal(await p.evaluate(()=>DeckDemo.fte.state.stage),'helm');
    await load(true);
    await p.evaluate(()=>{
     const d=DeckDemo;
     d.voyage.chance=0;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;
     d.routine.meeting.phase='done';d.advance(15);
    });
    const sizes=touch?[[320,568],[844,390],[390,844]]:[[1440,900]];
    for(const [w,h] of sizes){
     await p.setViewportSize({width:w,height:h});await debug('port',true);await roster();
    }
    await hit('#shore-recall');await p.evaluate(()=>DeckDemo.advance(110));
    await p.waitForFunction(()=>DeckDemo.ports.state.phase==='awaiting');
    await hit('#harbor-badge');await hit('#passage-choices button:first-child');
    for(let i=0;i<18&&await p.evaluate(()=>DeckDemo.ports.state.phase!=='sailing');i++)await p.evaluate(()=>DeckDemo.advance(10));
    assert.equal(await p.evaluate(()=>DeckDemo.ports.state.phase),'sailing');
    await debug('sailing',false);await hit('#routine-open');await hit('#crew-card-1');await hit('#crew-locate');
    assert.equal(await p.evaluate(()=>DeckDemo.selection),1);assert.ok(await el('#routine-panel').isHidden());
   }catch(e){await shot('failure');throw e;}
   finally{await p.close()}
  }
  assert.deepEqual(errors,[]);console.log(JSON.stringify({checks,errors}));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
