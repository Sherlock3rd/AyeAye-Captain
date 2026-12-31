/* Exercise real port dialogs and the isolated shipwright preview in a clean
   browser profile. No logic or DOM substitution is used to buy upgrades. */
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const berth=require('./shipyard-berth.cjs');
const out='artifacts/refit',base=process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')).href;
fs.mkdirSync(out,{recursive:true});
const report={screens:[],checks:[],errors:[]};
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 let p;
 const l=s=>p.locator(s);
 const shot=async name=>{const file=out+'/'+name+'.png';await p.screenshot({path:file});report.screens.push(file);};
 const status=message=>{report.checks.push(message);console.log('PASS',message)};
 const wait=async()=>{
  await p.waitForFunction(()=>window.DeckDemo,null,{timeout:120000});
  await l('#game-loading').waitFor({state:'hidden',timeout:120000});
 };
 async function launch(touch,url){
  if(p)await p.context().close();
  p=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1440,height:900},hasTouch:touch,isMobile:touch});
  p.on('pageerror',e=>report.errors.push(e.stack||e.message));
  p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,300))});
  p.setDefaultTimeout(45000);
  // There is a pre-existing player record in the isolated rehearsal test.
  if(url.includes('scene=refit'))await p.addInitScript(()=>{
   if(!localStorage.getItem('ayeaye-departure-v1'))localStorage.setItem('ayeaye-departure-v1','untouched');
  });
  await p.goto(new URL(url,base).href,{waitUntil:'domcontentloaded',timeout:120000});await wait();
 }
 async function press(selector){
  if(await p.evaluate(()=>navigator.maxTouchPoints>0))await l(selector).tap();
  else await l(selector).click();
 }
 const ledger=()=>p.evaluate(()=>{const {gold,materials,upgrades}=DeckDemo.ports.state;return {gold,materials,upgrades}});
 async function choose(key){
  const before=await ledger();
  await press('[data-refit-key="'+key+'"]');
  assert.equal(await l('#refit-detail').getAttribute('data-refit-detail'),key);
  assert.equal(await l('[data-refit-key][aria-pressed=true]').count(),1);
  assert.deepEqual(await ledger(),before,'preview changed resources');
  const result=await l('#refit-upgrade').evaluate(b=>{
   const a=b.getBoundingClientRect(),p=document.getElementById('port-panel'),r=p.getBoundingClientRect();
   return {fits:a.left>=0&&a.right<=innerWidth+.5&&a.top>=r.top-.5&&a.bottom<=r.bottom+1,hit:document.elementFromPoint(a.x+a.width/2,a.y+a.height/2)===b,
    width:innerWidth,overflow:Math.max(p.scrollWidth-p.clientWidth,document.documentElement.scrollWidth-innerWidth),btn:[a.x,a.y,a.width,a.height]};
  });
  assert.ok(result.fits&&result.hit&&result.overflow<2,JSON.stringify({key,result}));
 }
 async function buy(key){
  const before=await ledger(),q=await p.evaluate(key=>DeckDemo.ports.refit().items.find(i=>i.key===key),key);
  assert.equal(q.ok,true,JSON.stringify(q));assert.ok(await l('#refit-upgrade').isEnabled());
  await press('#refit-upgrade');
  before.upgrades[key]++;before.gold-=q.gold;for(const m of q.materials)before.materials[m.key]-=m.need;
  assert.deepEqual(await ledger(),before,key+' price');
  assert.ok((await l('#port-feedback').innerText()).includes(q.name));
 }
 const service=async()=>{
  await p.evaluate(berth,'island-13');await press('#shipyard-open');await press('#port-choice-service');
  await l('#refit-detail').waitFor();
 };
 try{
  for(const touch of [false,true]){
   await launch(touch,'?sandbox=1&scene=refit&seed=327');
   const device=touch?'touch':'desktop';
   await l('#refit-detail').waitFor();
   assert.equal(await l('[data-refit-key]').count(),23);
   await choose('hull');await shot(device+'-hull');
   await choose('fire');await shot(device+'-fire');
   assert.deepEqual(await l('.refit-stat .refit-gain').allTextContents(),['-24%','-32%']);
   for(let i=0;i<3;i++)await buy('fire');
   assert.ok(await l('#refit-upgrade').isDisabled());
   assert.deepEqual(await l('.refit-stat strong').allTextContents(),['-36%','-48%']);
   assert.deepEqual(await p.evaluate(()=>[DeckDemo.damage.fireGuard,DeckDemo.damage.burnGuard]),[.36,.48]);
   await shot(device+'-fire-max');
   for(const key of ['captain','galley','bay2','masts','pumps','sails']){
    await choose(key);await buy(key);
   }
   await choose('hull');await buy('hull');
   await shot(device+'-mixed');await buy('hull');await buy('hull');
   assert.equal((await ledger()).upgrades.hull,6);
   assert.ok(await l('#refit-upgrade').isDisabled());
   const sim=await p.evaluate(()=>{
    const d=DeckDemo;return [d.damage.hullGuard,d.sailing.speedBonus,d.flood.pumpBonus,d.flood.bayGuard,
     d.sim.roomWork('galley'),d.sim.roomWork('captain')];
   });
   assert.deepEqual(sim,[.48,.18,.2,[.08,0,.08,0,0],1.2,1.1]);await shot(device+'-complete');
   await choose('masts');await buy('masts');
   const poor=await ledger();assert.ok(await l('#refit-upgrade').isDisabled());
   assert.match(await l('#refit-detail').innerText(),/铁木差|差 1/);
   await shot(device+'-short');
   assert.equal(await p.evaluate(()=>DeckDemo.ports.upgrade('masts')),false);assert.deepEqual(await ledger(),poor);
   status(device+' 23 targets, fire spread and burn, preview, spend, mixed costs, cap, insufficient material and applied bonuses');
   if(touch){
    for(const [width,height] of [[320,568],[568,320],[844,390],[390,844]]){
     await p.setViewportSize({width,height});
     await choose('infirmary');await choose('fire');await choose('masts');await shot('rotate-'+width);
    }
    status('narrow portrait and landscape quote/confirm hit areas');
   }
   await press('#port-service-back');await l('#port-choice-service').waitFor();
   assert.equal(await l('#port-panel[data-refit]').count(),0);
   await press('#port-choice-service');assert.deepEqual(await ledger(),poor);
   await press('#port-close');
   assert.equal(await p.evaluate(()=>localStorage.getItem(DeckCheckpoint.KEY)),'untouched');
   status(device+' reopen and save isolation');
  }
  await launch(false,'?sandbox=1&seed=327');
  await p.evaluate(()=>{const d=DeckDemo;d.life.scale=0;d.routine.meeting.phase='done';d.advance(22)});
  assert.ok(await p.evaluate(()=>!DeckDemo.ports.upgrade('sails')));
  await service();await shot('normal');await press('#port-close');await p.evaluate(berth,'a');
  const original=await ledger();assert.equal(original.gold,900);
  assert.deepEqual(Object.values(original.materials),[0,0,0]);
  // Recovery from a real historical departure containing only the two legacy grades.
  const old=await p.evaluate(()=>{
   const d=DeckDemo,c=d.checkpoint;if(!c.save('a'))throw Error(c.error);
   const key=DeckCheckpoint.KEY,record=JSON.parse(localStorage.getItem(key));
   delete record.data.ports.materials;delete record.data.ports.upgradesByShip;
   record.data.ports.upgrades={pumps:1,sails:2};
   localStorage.setItem(key,JSON.stringify(record));
   return record.data.ports.gold;
  });
  await p.reload({waitUntil:'domcontentloaded',timeout:120000});await wait();
  const restored=await ledger();assert.equal(restored.gold,old);assert.equal(restored.upgrades.sails,2);
  assert.deepEqual(await p.evaluate(()=>[DeckDemo.sailing.speedBonus,DeckDemo.flood.pumpBonus,DeckDemo.damage.hullGuard]),[.12,.2,0]);
  await p.evaluate(()=>{const d=DeckDemo;d.advance(22);d.ports.state.gold=6500;d.ports.state.materials.ironwood=3;d.ports.state.materials.steel=1;});
  await service();await choose('hull');for(let n=0;n<5;n++)await buy('hull');
  await choose('infirmary');await buy('infirmary');await choose('mainDeck');await buy('mainDeck');
  await choose('bay3');await buy('bay3');
  await choose('fire');await buy('fire');
  const paid=await ledger();
  await press('#port-close');
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem(DeckCheckpoint.KEY)).port),'island-13');
  assert.equal(await p.evaluate(()=>DeckDemo.ports.state.docked),null);
  await p.reload({waitUntil:'domcontentloaded',timeout:120000});await wait();assert.deepEqual(await ledger(),paid);
  assert.deepEqual(await p.evaluate(()=>{const d=DeckDemo;return [d.ports.state.docked,d.damage.hullGuard,d.sim.roomPace(0,250),d.sim.roomWork('infirmary'),d.flood.bayGuard[3]]}),[null,.4,1.06,1.1,.08]);
  assert.deepEqual(await p.evaluate(()=>[DeckDemo.damage.fireGuard,DeckDemo.damage.burnGuard]),[.06,.08]);
  status('real service, legacy grades and automatic outer anchorage save/reload');
  const fleet=()=>p.evaluate(()=>structuredClone(DeckDemo.ports.state.upgradesByShip));
  const effects=()=>p.evaluate(()=>{
   const d=DeckDemo;return [d.ships.current().id,d.damage.hullGuard,d.damage.fireGuard,d.damage.burnGuard,
    d.sailing.speedBonus,d.flood.pumpBonus,d.flood.bayGuard[3],d.sim.roomPace?.(0,250)??1,d.sim.roomWork('infirmary')];
  });
  const flagship=['nemesis',.4,.06,.08,.12,.2,.08,1.06,1.1];
  const empty=id=>[id,0,0,0,0,0,0,1,1];
  async function switchTo(id,price,count,expected){
   await p.evaluate(berth,'a');
   await p.evaluate(()=>{const d=DeckDemo;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;d.advance(25)});
   const grades=await fleet(),{gold,materials}=await ledger(),before=await effects();
   // Normal departure saves still need compatibility coverage. The ship
   // register itself is now confined to the non-saving fleet rehearsal.
   assert.ok(await l('#shore-ship-overview').isHidden());
   await p.evaluate(()=>{DeckDemo.shipView.open();DeckDemo.shipView.render()});
   assert.equal(await l('#ship-panel[open],#ship-buy,#ship-equip').count(),0);
   if(price){
    assert.equal(await p.evaluate(id=>DeckDemo.ships.buy(id),id),true);
    assert.deepEqual(await effects(),before,'buying a ship must not equip it');
   }
   assert.equal(await p.evaluate(id=>DeckDemo.ports.refitCount(id),id),count);
   assert.deepEqual(await fleet(),grades);
   assert.equal(await p.evaluate(id=>DeckDemo.ships.equip(id,DeckDemo.ships.suggest(id)),id),true);
   assert.deepEqual(await effects(),expected);
   assert.deepEqual(await fleet(),grades);
   const now=await ledger();
   assert.equal(now.gold,gold-price);assert.deepEqual(now.materials,materials);
   assert.deepEqual(now.upgrades,grades[id]);
   await shot('owned-'+id);
   await p.evaluate(()=>DeckDemo.advance(25));
  }
  async function inspectShip(id){
   await service();await choose('mainDeck');await shot((await p.evaluate(()=>navigator.maxTouchPoints))?'touch-'+id:id);
   assert.equal(await l('.refit-plan').getAttribute('data-vessel'),id);
   assert.match(await l('.refit-ship-label').innerText(),/改造仅对当前船只生效|仅本船生效，换回保留/);
   assert.equal(await l('[data-refit-key]').count(),id==='cutter2'?13:23);
   const current=(await ledger()).upgrades;
   const buttons=await l('[data-refit-key]').evaluateAll(es=>es.map(b=>[b.dataset.refitKey,b.querySelector('.refit-level').textContent]));
   for(const [key,text]of buttons)assert.equal(text,current[key]===6?'满级':current[key]+' 级',id+' '+key);
  }
  assert.deepEqual(await effects(),flagship);
  await switchTo('cutter2',300,0,empty('cutter2'));
  await inspectShip('cutter2');await buy('mainDeck');
  await choose('fire');await buy('fire');await buy('fire');await press('#port-close');
  const cutter=['cutter2',0,.12,.16,0,0,0,1.06,1];
  assert.deepEqual(await effects(),cutter);
  await switchTo('brig8',600,0,empty('brig8'));
  await inspectShip('brig8');await choose('sails');await buy('sails');
  await choose('hull');await buy('hull');await choose('infirmary');await buy('infirmary');await buy('infirmary');
  await press('#port-close');
  const brig=['brig8',.08,0,0,.06,0,0,1,1.2];
  assert.deepEqual(await effects(),brig);
  await switchTo('nemesis',0,7,flagship);
  await inspectShip('nemesis');assert.deepEqual((await ledger()).upgrades,paid.upgrades);await press('#port-close');
  await switchTo('cutter2',0,2,cutter);
  const books=await fleet(),cash=await ledger();
  assert.deepEqual(books.nemesis,paid.upgrades);
  await press('#shore-recall');await p.evaluate(()=>DeckDemo.advance(95));
  const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem(DeckCheckpoint.KEY)).data);
  assert.equal(saved.ships.current,'cutter2');assert.ok(!Object.hasOwn(saved.ports,'upgrades'));
  assert.deepEqual(saved.ports.upgradesByShip,books);
  await p.reload({waitUntil:'domcontentloaded',timeout:120000});await wait();
  assert.deepEqual(await effects(),cutter);assert.deepEqual(await ledger(),cash);assert.deepEqual(await fleet(),books);
  await switchTo('brig8',0,3,brig);await inspectShip('brig8');await press('#port-close');
  await switchTo('nemesis',0,7,flagship);await inspectShip('nemesis');await press('#port-close');
  assert.deepEqual(await fleet(),books);assert.equal((await ledger()).gold,cash.gold);
  status('hidden fleet UI, three independent saved ships, room layouts, real effects, second departure and reload');
  await launch(true,'?sandbox=1&scene=refit&place=fleet&seed=327');
  await l('#ship-panel[open]').waitFor();
  for(const [id,count]of [['nemesis',6],['cutter2',0],['brig8',2]]){
   await press('[data-ship="'+id+'"]');
   assert.ok((await l('.ship-detail').innerText()).includes('本船已改造 '+count+' 项'));
  }
  await shot('fleet-touch');await press('#ship-equip');await press('#ship-cancel');assert.equal((await effects())[0],'nemesis');
  await press('#ship-equip');await press('#ship-confirm');await press('#ship-close');
  assert.deepEqual(await effects(),['brig8',0,.06,.08,.06,0,0,1,1]);
  await p.evaluate(()=>DeckDemo.advance(25));await inspectShip('brig8');await choose('fire');await buy('fire');
  assert.equal((await fleet()).nemesis.fire,3);assert.equal((await fleet()).brig8.fire,2);
  assert.equal(await p.evaluate(()=>localStorage.getItem(DeckCheckpoint.KEY)),'untouched');
  status('isolated fleet comparison, touch equip and active-only refit');
  assert.deepEqual(report.errors,[]);
 }catch(e){
  if(p)await shot('failure').catch(()=>{});
  console.error(report.errors);throw e;
 }finally{
  fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2));await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
