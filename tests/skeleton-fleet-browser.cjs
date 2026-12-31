/* Route, visible chart, three independent ships and a signed turn-in.
   Each rehearsal has its own in-memory game and never writes a save. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {rehearsal}=require('./support/skeleton-browser.cjs');
const out=path.resolve(process.env.SKELETON_CHECK||'artifacts/skeleton-ship/check','fleet');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const {browser,page,open,to,command,errors}=await rehearsal();
 const report={errors};
 const snap=key=>page.screenshot({path:path.join(out,key+'.jpg'),quality:90});
 const step=seconds=>page.evaluate(t=>DeckDemo.advance(t),seconds);
 const click=sel=>page.locator(sel).click({timeout:45000});
 const noIntel=async()=>{
  for(const selector of ['#battle','#foe-name','#foe-flood','#enemy-volley','#foe-duty','#distance']){
   assert.ok(await page.locator(selector).isHidden(),selector);
  }
  assert.doesNotMatch(await page.locator('#battle-feed').innerText(),/敌炮|敌舰瞄准|已封堵|补板|骷髅船列队/);
 };
 async function tactics(open){
  await click(open?'#tactical-toggle':'#tactical-close');await step(0);
  assert.equal(await page.locator('#tactical-toggle').getAttribute('aria-expanded'),String(open));
  assert.equal(await page.locator('#tactical-more #switch-foe').isVisible(),open);
  await noIntel();
 }
 const checkApproach=async direction=>{
  const entry=await page.evaluate(()=>{
   const {sailing:p,journal:{passage:r}}=DeckDemo;
   const aim=DeckJournal.bearing(p,r.ahead(r.goal()));
   return {origin:r.current().id,heading:p.heading,aim,off:Math.abs((p.heading-aim+540)%360-180)};
  });
  report[direction]=entry;
  // The first rendered frame can already advance the helm slightly.
  assert.ok(entry.off<1,JSON.stringify(entry));
 };
 const read=()=>page.evaluate(()=>{
  const d=DeckDemo,r=d.journal.passage,j=d.ports.expeditions,zone=DeckPassage.zone;
  const raid=r.state.leg?.raid;
  return {
   from:r.current().id,goal:r.goal()?.id,active:d.duel.active,
   target:d.duel.foe?.ordinal,order:d.duel.tactic,coach:!document.getElementById('encounter-coach').hidden,
   count:raid?.launched,sunk:raid?.sunk,signed:j.active(zone.id),credit:j.progress(zone.id),ready:j.ready(zone.id),
   panelHidden:document.getElementById('duel-result').hidden,history:d.voyage.history.map(q=>q.result),
   time:d.sailing.time,wait:d.voyage.skeletonWait,plans:raid?.entries.map(q=>q.at),
   ships:d.fleet.filter(q=>q.active).map(q=>({id:q.worldId,kind:q.foe.kind,crew:q.foe.crew.length,
     age:q.elapsed,phase:q.phase,side:q.side,shots:q.foe.bursts,sink:q.foe.sink,
     result:q.result,holes:q.foe.breaches,water:q.foe.flood.total})),
  };
 });
 try{
  await open('shoal');await checkApproach('outbound');
  const a=report.open=await read();assert.equal(a.count,1);assert.ok(a.signed&&!a.ready);
  const [first,next,last]=a.plans;
  assert.equal(first,0);assert.ok(next>1&&last>next+1&&last+5.04<10);
  assert.ok(Math.abs(next*2-last)>.5);
  await to(1.1);await snap('undertow');
  await to(next+.25);assert.equal((await read()).count,2);
  // A submerged spawn should not announce the second ship through the menu.
  await click('#tactical-toggle');await step(0);
  assert.ok(await page.locator('#tactical-more').isVisible());
  assert.ok(await page.locator('#switch-foe').isHidden());
  assert.ok(await page.locator('#switch-foe').locator('..').isHidden());
  assert.ok(await page.locator('#order-aim').isHidden());
  await click('#tactical-toggle');await step(0);
  await to(3);await snap('first');
  await to(last+1);await snap('second');
  await to(last+3);const crest=report.crest=await read();await snap('third');
  assert.equal(crest.count,3);assert.ok(!crest.coach);
  assert.ok(crest.ships[2].phase==='rising'&&crest.ships[2].age>2.8);
  const identities=await page.evaluate(()=>{
   const f=DeckDemo.fleet.map(q=>q.foe);
   return [f,f.map(p=>p.crew),f.map(p=>p.hull),f.map(p=>p.flood),f.map(p=>p.flood.water)].map(a=>new Set(a).size);
  });
  assert.deepEqual(identities,[3,3,3,3,3]);
  await to(9.3);
  const firstLine=report.line=await read();assert.equal(firstLine.ships.length,3);
  assert.ok(firstLine.ships.every(f=>f.kind==='skeleton'&&f.crew===8&&f.phase==='sailing'));
  assert.equal(firstLine.credit,0);assert.ok(!firstLine.coach);
  for(const [i,foe] of firstLine.ships.entries())assert.ok(Math.abs(foe.age+a.plans[i]-firstLine.ships[0].age)<.09);
  await noIntel();assert.ok(await page.locator('#switch-foe').isHidden());
  assert.equal(await page.locator('#switch-foe').count(),1);
  // The reveal has finished. Pin the fleet before inspecting all three
  // aim brackets, including ships outside the regular ship camera.
  assert.equal(await page.locator('body[data-fleet]').count(),0);
  await click('#fleet-view');await step(.05);
  await page.evaluate(()=>{for(let i=0;i<10;i++)rehearseFrame(window.rehearseClock+=100)});
  assert.equal(await page.locator('#fleet-view').getAttribute('aria-pressed'),'true');
  await tactics(true);await snap('commands');
  const aim=async()=>{
   const box=await page.locator('#order-aim').boundingBox();
   assert.ok(box&&box.width>0&&box.height>0);
   return [Math.round(box.x),Math.round(box.y)];
  };
  let prev=await aim();
  for(const n of [2,3,1]){
   await click('#switch-foe');await step(.06);assert.equal((await read()).target,n);
   const point=await aim();assert.notDeepEqual(prev,point);prev=point;
  }
  await tactics(false);
  assert.ok(await page.locator('#order-aim').isHidden());
  await click('#debug-toggle');await step(0);
  assert.ok(await page.locator('#debug #battle').isVisible());
  assert.ok(await page.locator('#switch-foe').isHidden());
  assert.match(await page.locator('#foe-name').textContent(),/骷髅船 Ⅰ/);
  await snap('intel');
  await click('#debug-close');await step(0);await noIntel();
  await command('engage');await step(6);assert.equal((await read()).order,'engage');
  await tactics(true);
  for(const n of [2,3,1]){
   await click('#switch-foe');await step(0);
   const change=await read();assert.equal(change.target,n);assert.equal(change.order,'engage');
  }
  await tactics(false);
  await snap('crossfire');
  // Isolate the sinking threshold. Exercise actual breaches, ingress,
  // loss of buoyancy, wreck creation and the change of selected target.
  for(let n=1;n<=3;n++){
   await page.evaluate(()=>{
    const f=DeckDemo.duel.foe;
    for(let i=0;i<5;i++){
     f.hull.hit(1,2,i,2);
     f.hull.flooding.ingress(i,1,.85);
    }
   });
   await step(2);
   const listing=await read();
   assert.equal(listing.credit,n-1);assert.equal(listing.sunk,n-1);
   assert.ok(listing.ships.some(q=>q.holes>0&&q.water>.3&&!q.result));
   for(let k=0;k<24&&(await read()).sunk<n;k++)await step(1);
   const down=report['sinking'+n]=await read();
   assert.equal(down.sunk,n);assert.equal(down.credit,n);assert.equal(down.ready,n===3);
   assert.equal(down.history.filter(q=>q==='sunk').length,n);
   if(n<3){assert.ok(down.active);assert.equal(down.order,'engage');assert.notEqual(down.target,listing.target);}
   else assert.ok(!down.active&&down.panelHidden);
   if(n<3){
    await click('#tactical-toggle');await step(0);
    assert.equal(await page.locator('#switch-foe').isVisible(),n===1);
    await noIntel();await click('#tactical-close');
   }
  }
  await snap('complete');assert.ok(await page.locator('#leave').isHidden());await step(.5);
  assert.equal((await read()).active,false);
  assert.equal((await read()).count,3);
  const voyage=await page.evaluate(()=>{
   const d=DeckDemo,r=d.journal.passage,j=d.ports.expeditions,site=DeckPassage.zone;
   if(!d.journal.select(r.goal()))return {error:'could not leave the sea'};
   for(let i=0;i<52&&r.state.leg;i++)d.advance(4);
   d.advance(16);
   const destination=r.current().id,available=j.payable(site.id),gold=d.ports.state.gold;
   return {destination,available,gold,paid:j.claim(site.id),again:j.claim(site.id),after:d.ports.state.gold};
  });
  report.paid=voyage;
  assert.equal(voyage.destination,'island-2',JSON.stringify(voyage));
  assert.ok(voyage.available&&voyage.paid&&!voyage.again);
  assert.equal(voyage.after-voyage.gold,260);
  console.log('Three distinct launches, hulls, commands and confirmed sinks passed.');

  const route={origin:'island-13',leg:'island-13>island-2',place:'skeleton-sea'};
  await open('office',route);
  const accept='[data-accept-site="skeleton-sea"]';
  assert.ok(await page.locator(accept).isEnabled());
  await snap('commission');
  await click(accept);await click('#survey-close');await step(.2);
  assert.ok((await read()).signed);
  await click('#map-open');
  const mark='#passage-choices [data-route="skeleton-sea"]';
  assert.equal(await page.locator(mark).getAttribute('data-commission'),'true');
  await page.locator(mark).hover();
  await snap('chart');
  await click(mark);
  assert.equal(await page.evaluate(()=>DeckDemo.journal.state.target?.id),'skeleton-sea');
  // Run from the actual anchorage under the same orders as a player.
  for(let k=0;k<50&&!(await read()).active;k++)await step(4);
  const reach=report.reach=await read();
  assert.equal(reach.from,'island-13');assert.equal(reach.goal,'island-2');assert.ok(reach.active&&reach.count);
  await to(9.4);
  const entered=report.entered=await read();assert.equal(entered.count,3);
  assert.ok(entered.ships.every(q=>q.phase==='sailing'));
  assert.ok(entered.coach);await snap('first-encounter');
  await click('#skip-encounter');await command('evade');
  for(let i=0;i<38&&(await read()).history.length<3;i++)await step(4);
  const gone=report.left=await read();
  assert.deepEqual(gone.history,['escape','escape','escape']);
  assert.equal(gone.credit,0);assert.equal(gone.ready,false);
  assert.ok(!gone.active&&gone.panelHidden);
  await step(4);assert.equal((await read()).history.length,3);

  await open('delivery',route);
  const reward='[data-claim-site="skeleton-sea"]';
  const gold=await page.evaluate(()=>DeckDemo.ports.state.gold);
  await snap('reward');await click(reward);
  assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),gold+260);
  assert.equal(await page.locator(reward).count(),0);
  console.log('Signed mission, navigation from anchor, escape and opposite-port payout passed.');

  await page.setViewportSize({width:390,height:844});
  await open('shoal',{origin:'island-2',seed:'7'});await checkApproach('inbound');await to(6.1);
  const phone=report.phone=await read();
  assert.equal(phone.from,'island-2');assert.equal(phone.ships.length,3);
  assert.notDeepEqual(phone.plans,firstLine.plans);await snap('phone');
  await tactics(true);await snap('phone-commands');
  await click('#switch-foe');await step(0);assert.equal((await read()).target,2);
  await tactics(false);await snap('phone-closed');
  await page.setViewportSize({width:844,height:390});await to(9.2);
  await snap('landscape');await tactics(true);await snap('landscape-commands');
  await click('#switch-foe');await step(0);assert.equal((await read()).target,3);
  await tactics(false);await noIntel();
  console.log('Tactical targeting and debug-only enemy information passed.');
  await page.setViewportSize({width:1366,height:768});
  await open('route',{origin:'island-7',leg:'island-7>island-2'});
  await page.evaluate(()=>{
   const d=DeckDemo,r=d.journal.passage;
   r.state.leg.spawned=r.active().enemies;
   d.voyage.skeletonWait=.2;d.voyage.pendingSize=2;
   d.fte.state.encounterDone=true;
  });
  await step(.3);const armed=await read();
  assert.equal(armed.ships.length,1);assert.ok(armed.wait>=180&&armed.wait<=600);
  await to(4.2);const pair=report.pair=await read();
  assert.equal(pair.ships.length,2);assert.ok(pair.ships.every(q=>q.kind==='skeleton'));
  assert.equal(pair.wait,armed.wait);assert.equal(pair.count,undefined);assert.equal(pair.credit,0);
  await snap('double');
  await to(9);await tactics(true);
  assert.equal((await read()).target,1);
  // Freeze the menu open as the *other* ship loses buoyancy, then verify
  // the order and its entire row disappear before the wreck is removed.
  await page.evaluate(()=>{
   const f=DeckDemo.fleet.find(q=>q.active&&q.foe.ordinal===2).foe;
   for(let i=0;i<5;i++){f.hull.hit(1,2,i,2);f.hull.flooding.ingress(i,1,.85)}
  });
  for(let k=0;k<9&&!await page.evaluate(()=>DeckDemo.fleet[1].foe.flood.sinking);k++)await step(1);
  assert.ok(await page.evaluate(()=>DeckDemo.fleet[1].foe.flood.sinking&&!DeckDemo.fleet[1].result));
  assert.ok(await page.locator('#tactical-more').isVisible());
  assert.ok(await page.locator('#switch-foe').isHidden());
  assert.ok(await page.locator('#switch-foe').locator('..').isHidden());
  assert.ok(await page.locator('#order-aim').isHidden());
  assert.equal(await page.locator('#board,[data-order=hold]').count(),0);assert.ok(await page.locator('#tactical-close').isVisible());await noIntel();
  await snap('no-other-target');
  console.log('No target button or empty row for submerged or sinking alternatives.');
  assert.deepEqual(errors,[]);
  console.log('Reverse passage, phone, landscape and double daily encounter passed.');
 }catch(e){
  await snap('failure').catch(()=>{});report.failure=await read().catch(()=>null);
  console.error(JSON.stringify(report.failure));throw e;
 }finally{
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
