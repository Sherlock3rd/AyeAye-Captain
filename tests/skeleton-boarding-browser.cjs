/* Check that a disarmed skeleton hull stays afloat and a physical ram
   still works after boarding is retired. Set a broadside crossing for
   the unattended ship, then let the actual helm and collision code run. */
const {rehearsal}=require('./support/skeleton-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=path.resolve(process.env.SKELETON_CHECK||'artifacts/skeleton-ship/check');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const {browser,page,errors,open,to,command}=await rehearsal({width:1366,height:768});
 const get=()=>page.evaluate(()=>{
  const d=DeckDemo,q=d.duel,f=q.foe,s=d.sailing;
  return {t:+q.elapsed.toFixed(2),phase:q.phase,tactic:q.tactic,
   melee:q.melee&&[q.melee.enemy,q.melee.round,q.melee.choice],
   dead:f.crew.filter(p=>p.dead).length,abandoned:!!f.abandoned,
   range:+q.range.toFixed(1),speed:+s.speed.toFixed(1),runup:!!q.ramRunup,
   rams:q.rams,ammo:d.life.stock.ammo,fired:q.fired,incoming:q.incoming,
   holes:f.breaches,water:+f.flood.total.toFixed(4),sinking:f.flood.sinking,
   sink:+f.flood.sink.toFixed(4),result:q.result||(!q.active&&DeckDemo.battleHistory.at(-1)?.result)};
 });
 const shot=tag=>page.screenshot({path:path.join(out,'board-'+tag+'.jpg'),type:'jpeg',quality:93});
 try{
  await open();await to(5.15);
  await page.locator('#tactical-toggle').click();
  assert.equal(await page.locator('#board,#boarding,[data-order=hold],[data-order=standDown]').count(),0);
  await page.locator('#tactical-close').click();
  await page.evaluate(()=>{
   const d=DeckDemo;
   for(const member of d.duel.foe.crew){member.hp=0;member.dead=true}
   const s=d.sailing,T=DeckTactics;
   Object.assign(d.duel.foe,T.offset(s,48*T.metre,0),{speed:0,rate:0,heading:T.norm(s.heading+90)});
   d.advance(.1);
  });
  const cleared=await get();await shot('abandoned');
  assert.ok(cleared&&cleared.dead===8&&!cleared.melee&&cleared.phase==='sailing');
  assert.equal(cleared.water,0);assert.equal(cleared.holes,0);assert.equal(cleared.fired,0);
  console.log('Cleared',JSON.stringify(cleared));
  const removed=await page.evaluate(()=>{
   const d=DeckDemo,ammo=d.life.stock.ammo;
   return ammo>0&&d.cargo.exchange({ammo:-ammo},'演练移出炮弹')&&d.life.stock.ammo===0;
  });
  assert.ok(removed);
  await command('ram');
  const log=[cleared];
  let contact,heel,finish;
  for(let i=0;i<160;i++){
   await page.evaluate(()=>DeckDemo.advance(1));
   const q=await get();log.push(q);
   assert.equal(q.ammo+q.fired,0);
   assert.equal(q.incoming,cleared.incoming);
   if(q.rams>0&&!contact){
    assert.ok(q.holes&&q.water>0&&!q.result);
    contact=q;await shot('contact');
    console.log('Ram',JSON.stringify(contact));
   }
   if(q.sinking&&!q.result&&!heel){heel=q;await shot('heel')}
   if(q.result){finish=q;await shot('victory');break}
   if(q.t-cleared.t>95&&!contact)break;
  }
  fs.writeFileSync(path.join(out,'board.json'),JSON.stringify(log,null,2));
  assert.ok(contact&&log.some(q=>q.range>42),'Unable to ram the hull after the crew fell');
  assert.ok(heel&&log.some(q=>q.sink>.65&&!q.result));
  assert.equal(finish?.result,'sunk');assert.equal(finish.sink,1);
  assert.deepEqual(errors,[]);
  console.log('Sunk with no cannon fire',JSON.stringify(finish));
 }catch(e){await shot('failure').catch(()=>{});throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
