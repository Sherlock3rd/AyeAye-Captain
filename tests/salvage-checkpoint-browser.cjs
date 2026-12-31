/* Real offline save/load, separate browser profile. Seed a mooring with the
   exact ledger from a rehearsal, then let the normal checkpoint own it. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const game=process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')).href;
const dir=path.resolve(process.env.SALVAGE_OUT||'artifacts/salvage');fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const exe=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(exe)?exe:undefined,args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,offline:game.startsWith('file:')});
 const errors=[],ok=[];p.setDefaultTimeout(120000);
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack.slice(0,480));});
 await p.addInitScript(()=>{
  const raf=requestAnimationFrame.bind(window);
  window.requestAnimationFrame=f=>f.name==='loop'?(window.salvageFrame=f,0):raf(f);
 });
 const snap=label=>p.screenshot({path:path.join(dir,'ledger-'+label+'.png')});
 const boot=async drill=>{
  const u=new URL(game);u.search=drill?'sandbox=1&scene=salvage&seed=171&drill='+drill:'sandbox=1';
  await p.goto(u.href,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.DeckDemo&&window.salvageFrame&&!DeckLoading.opening);
  await p.locator('#game-loading').waitFor({state:'hidden'});
  await p.evaluate(()=>DeckDemo.advance(.05));
 };
 const storage=()=>p.evaluate(()=>localStorage.getItem(DeckCheckpoint.KEY));
 try{
  await boot('after');
  const first=await p.evaluate(()=>{
   const d=DeckDemo,m=d.salvage,r=m.list()[0],start=d.cargo.count('timber');
   // Keep this checkpoint fixture at anchor, with the first find
   // inside both the bow cone and the diving radius.
   Object.assign(r.wreck,DeckTactics.offset(d.sailing,580,-140));
   if(!m.hoist(r,[0]))throw Error('cannot cast inside bow sector');
   d.advance(3.2);
   const sample={fleet:d.battleHistory,hold:d.cargo.hold,days:d.journal.state.days,serial:d.voyage.serial,start};
   if(!d.dive.launchWreck(m.diveSite(r)))throw Error('cannot enter cabin');
   return sample;
  });
  await p.locator('#dive-confirm').tap();await p.evaluate(()=>DeckDemo.advance(4));
  await p.evaluate(require('./dive-actions.cjs'),{seconds:40,aim:{id:11}});
  const rescue=await p.evaluate(()=>{
   const d=DeckDemo,v=d.dive.state,m=d.salvage;
   if(v.haul[0]?.key!=='silk')throw Error('no bagged silk');
   v.o2=.01;d.advance(19);
   const r=m.list()[0];
   return {phase:v.phase,emergency:v.emergency,lost:v.report?.lost,stored:v.report?.stored?.length,
    timber:d.cargo.count('timber'),remaining:DeckSalvage.remaining(r).map(q=>q.slot),open:m.diveSite(r)?.prize?.key,
    busy:!!m.ticket,hurt:d.rescue.tasks[6].injured};
  });
  console.log('rescue',rescue);await snap('rescue');
  assert.equal(rescue.phase,'summary');assert.equal(rescue.lost,1);assert.ok(rescue.emergency&&rescue.hurt);
  assert.equal(rescue.stored,0);assert.equal(rescue.timber,first.start+4);assert.deepEqual(rescue.remaining,[1,2]);
  assert.equal(rescue.open,'silk');assert.equal(rescue.busy,false);assert.equal(await storage(),null);
  ok.push('Oxygen loss discards the dive bag, leaves the first receipt and the cabin, injures the diver');
  await boot('kraken');const drift=await p.evaluate(()=>DeckDemo.voyage.flotsam);assert.equal(drift.length,1);
  await boot('');
  const saved=await p.evaluate(({fleet,hold,days,serial,drift})=>{
   const d=DeckDemo;
   d.battleHistory.push(...fleet);d.voyage.flotsam=drift;d.voyage.serial=serial;
   d.life.hold=hold;d.cargo.restore();d.journal.state.days.splice(0,d.journal.state.days.length,...days);d.salvage.restore();
   const saved=d.checkpoint.save('a');
   return {saved,error:d.checkpoint.error,valid:DeckCargo.valid(d.cargo.hold,d.life.stock),port:d.ports.state.docked};
  },{...first,drift});
  console.log('mooring',saved);assert.ok(saved.saved&&saved.valid,JSON.stringify(saved));const raw=await storage();
  const test=await p.evaluate(()=>{
   const d=DeckDemo;d.life.stock.timber=1;d.battleHistory[0].salvage.slots[1].taken=true;
   const set=Storage.prototype.setItem;
   try{Storage.prototype.setItem=()=>{throw Error('quota')};return d.checkpoint.save('a');}
   finally{Storage.prototype.setItem=set;}
  });
  assert.equal(test,false);assert.equal(await storage(),raw);ok.push('Storage error preserves the last valid departure');
  await boot('');
  const verify=()=>p.evaluate(()=>{
   const d=DeckDemo;return {valid:d.checkpoint.available,error:d.checkpoint.error,
    stored:d.cargo.count('timber'),records:d.salvage.list().map(r=>[r.worldId,DeckSalvage.remaining(r).map(q=>q.slot)]),
    ticket:!!d.salvage.ticket,history:d.battleHistory.length};
  });
  const loaded=await verify();console.log('loaded',loaded);
  assert.equal(loaded.stored,first.start+4);assert.equal(loaded.valid,true);assert.equal(loaded.ticket,false);
  assert.deepEqual(loaded.records,[['gate-24',[1,2]],['gate-25',[0,1,2]],['kraken-1',[0,1]]]);
  ok.push('Game reload restores cargo, ship receipts and separate monster finds together');
  // The regular log is on the sea HUD. Let the watch finish boarding
  // and make the next departure before trying to access it.
  const sailing=await p.evaluate(()=>{
   const d=DeckDemo;d.life.scale=0;d.shore.recall();
   for(let i=0;i<32&&d.ports.state.phase!=='awaiting';i++)d.advance(17);
   return [d.ports.state.phase,d.ports.state.docked];
  });
  console.log('re-entry',sailing);assert.deepEqual(sailing,['awaiting',null]);
  await p.locator('#journal-open').tap({timeout:12000});
  await p.locator('#salvage-log').tap({timeout:12000});await snap('journal');
  assert.equal(await p.locator('.sal-ship').count(),3);
  await p.evaluate(()=>{
   const key=DeckCheckpoint.KEY,s=JSON.parse(localStorage.getItem(key));
   delete s.data.fleetHistory[0].salvage;delete s.data.fleetHistory[0].salvageBattle;
   s.data.fleetHistory[1].salvage.slots[0].n=-1;
   delete s.data.voyage.flotsam;localStorage.setItem(key,JSON.stringify(s));
  });
  await boot('');
  const old=await verify();assert.ok(old.valid);assert.equal(old.history,2);assert.deepEqual(old.records,[]);
  ok.push('Missing or malformed manifests preserve historic wrecks without a new claim');
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(dir,'checkpoint.json'),JSON.stringify({ok,rescue,loaded,old,errors},null,2));
  console.log('PASS',ok.length);
 }catch(e){await snap('failed').catch(()=>{});console.error(e,errors);process.exitCode=1;}
 finally{await browser.close();}
})();
