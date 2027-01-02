const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const base=new URL(process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')));
base.searchParams.delete('sandbox');base.searchParams.delete('kraken');base.hash='';
if(!base.searchParams.has('v'))base.searchParams.set('v','0.51-test');
base.searchParams.set('testSource','reset');
base.searchParams.set('play','voyage');
const sandbox=new URL(base);sandbox.searchParams.set('sandbox','1');
const out=path.resolve(__dirname,'../artifacts/v051-reset');
fs.mkdirSync(path.dirname(out),{recursive:true});
const report={checks:[],errors:[]};

(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{
  for(const width of [1440,390]){
   // All writes, deletes and storage fault injection run in a disposable profile.
   const touch=width===390,context=await browser.newContext({viewport:{width,height:touch?844:900},hasTouch:touch,reducedMotion:'reduce'});
   const p=await context.newPage();
   p.on('pageerror',e=>report.errors.push(e.message));p.setDefaultTimeout(30000);
   const el=id=>p.locator('#'+id);
   const hit=id=>touch?el(id).tap():el(id).click();
   const shot=label=>p.screenshot({path:out+'-'+width+'-'+label+'.png'});
   const ready=async()=>{await p.waitForFunction(()=>window.DeckDemo);await el('game-loading').waitFor({state:'hidden'})};
   const records=()=>p.evaluate(()=>({
    save:localStorage.getItem(DeckCheckpoint.KEY),book:localStorage.getItem(DeckCheckpoint.CATCH_KEY),
    other:localStorage.getItem('ayeaye-other-save'),session:sessionStorage.getItem('other-tab-data')
   }));
   async function harbor(){
    await p.goto(sandbox.href,{waitUntil:'domcontentloaded',timeout:150000});await ready();
    assert.equal(await p.evaluate(()=>DeckDemo.ports.state.docked),'a');
    await p.evaluate(()=>{
     const d=DeckDemo;
     d.life.scale=0;d.voyage.chance=0;d.routine.illnessChance=d.routine.fallChance=0;d.routine.meeting.phase='done';
     d.advance(15);d.ports.state.gold=723;
     DeckAdventure.record(d.life.collection,DeckAdventure.roll(()=>.25),d.life.day);
     localStorage.setItem(DeckCheckpoint.CATCH_KEY,JSON.stringify(d.life.collection));
     localStorage.setItem('ayeaye-other-save','untouched');sessionStorage.setItem('other-tab-data','also untouched');
    });
   }
   async function verify(stage){
    const before=await records(),url=p.url();
    assert.ok(before.save&&before.book);
    assert.ok(await p.evaluate(()=>DeckCheckpoint.valid(JSON.parse(localStorage.getItem(DeckCheckpoint.KEY)))&&
     Object.keys(DeckAdventure.cleanBook(JSON.parse(localStorage.getItem(DeckCheckpoint.CATCH_KEY)))).length===1));
    assert.equal(JSON.parse(before.save).data.ports.gold,723);
    await hit('debug-toggle');await el('debug').waitFor();
    assert.equal(await el('reset-account').textContent(),'重置账号');
    const open=async()=>{
     await hit('reset-account');await el('reset-account-panel').waitFor();
     assert.match(await el('reset-account-text').textContent(),/出航存档和渔获图鉴/);
     assert.equal(await p.evaluate(()=>document.activeElement.id),'reset-account-cancel');
    };
    const retained=async()=>{
     assert.equal(p.url(),url);
     assert.deepEqual(await records(),before,'cancel or failure changed stored data');
    };
    await open();await shot(stage);await retained();
    await hit('reset-account-cancel');await el('reset-account-panel').waitFor({state:'hidden'});await retained();
    await open();await p.keyboard.press('Escape');await el('reset-account-panel').waitFor({state:'hidden'});await retained();
    await open();
    if(stage==='port'){
     // Losing write access on the second deletion must restore the first.
     await p.evaluate(()=>{
      const remove=Storage.prototype.removeItem;
      Storage.prototype.removeItem=function(key){
       if(key===DeckCheckpoint.CATCH_KEY){Storage.prototype.removeItem=remove;throw new Error('test storage unavailable')}
       return remove.call(this,key);
      };
     });
     await hit('reset-account-confirm');await el('reset-account-error').waitFor();
     assert.match(await el('reset-account-error').textContent(),/重置失败/);await retained();
     await shot('rollback');
    }
    await Promise.all([p.waitForEvent('domcontentloaded',{timeout:150000}),hit('reset-account-confirm')]);
    await ready();await p.evaluate(()=>DeckDemo.advance(9.1));
    await p.locator('[data-turn="1"].fte-target').waitFor();
    assert.ok(await el('fte-briefing').isHidden());
    assert.equal(p.url(),base.href,'version and unrelated query values survive reset');
    assert.deepEqual(await records(),{save:null,book:null,other:'untouched',session:'also untouched'});
    assert.deepEqual(await p.evaluate(()=>{
     const d=DeckDemo;
     return [d.fte.state.stage,d.ships.state.current,d.sim.crew.filter(c=>!c.ashore).length,d.ports.state.gold,
      d.ports.contracts().length,d.checkpoint.available,Object.keys(d.life.collection).length];
    }),['helm','cutter2',2,900,0,false,0]);
    await shot(stage+'-restarted');
    report.checks.push({width,stage,cancel:true,escape:true,confirmed:true,retainedOtherData:true,version:base.searchParams.get('v'),rollback:stage==='port'});
    return before;
   }
   try{
    await harbor();await hit('shore-recall');
    for(let i=0;i<40&&await p.evaluate(()=>DeckDemo.ports.state.phase!=='awaiting');i++)await p.evaluate(()=>DeckDemo.advance(10));
    assert.equal(await p.evaluate(()=>DeckDemo.ports.state.phase),'awaiting');
    await hit('harbor-badge');await p.locator('#passage-choices button').first().click();
    for(let i=0;i<40&&await p.evaluate(()=>DeckDemo.ports.state.phase!=='sailing');i++)await p.evaluate(()=>DeckDemo.advance(10));
    assert.equal(await p.evaluate(()=>DeckDemo.ports.state.phase),'sailing');
    const actual=await verify('sailing');
    // Populate a valid departure after the tutorial starts. The same URL
    // now exercises ordinary reload instead of sandbox URL replacement.
    await p.evaluate(({save,book})=>{
     localStorage.setItem(DeckCheckpoint.KEY,save);localStorage.setItem(DeckCheckpoint.CATCH_KEY,book);
    },actual);
    await verify('tutorial');
    await harbor();assert.ok(await p.evaluate(()=>DeckDemo.checkpoint.save('a')));
    await verify('port');
   }catch(e){await shot('failed');throw e}
   finally{await context.close()}
  }
  assert.deepEqual(report.errors,[]);console.log(JSON.stringify(report));
 }finally{await browser.close()}
})().catch(e=>{report.failure=e.stack;console.error(e);process.exitCode=1})
 .finally(()=>fs.writeFileSync(out+'.json',JSON.stringify(report,null,2)));
