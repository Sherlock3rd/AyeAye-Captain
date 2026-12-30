/* Approach the four marked waters under sail. The same trigger as an
   ordinary crossing must surface a real, targetable ship. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const A=require('../src/deck-passage.js');
const {rehearsal}=require('./support/skeleton-browser.cjs');
const out=path.resolve(process.env.HAUNT_CHECK||'artifacts/haunted-seas');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const {browser,page,open,to,errors}=await rehearsal();
 const results=[];
 const shot=name=>page.screenshot({path:path.join(out,name+'.png')});
 try{
  for(const [i,e] of A.crossings.entries())for(const [k,h] of e.sea.hazards.entries()){
   if(process.argv.length>2&&!process.argv.includes(h.id))continue;
   const origin=k?e.to.id:e.from.id;
   const [width,height]=(!i&&!k)?[1440,900]:i&&k?[844,390]:k?[390,844]:[1280,720];
   await page.setViewportSize({width,height});
   await open('chart',{seed:'327',origin,leg:e.id,free:'1',haunt:h.id});
   const run=await page.evaluate(id=>{
    const d=DeckDemo,r=d.journal.passage,e=r.active(),s=d.sailing,leg=r.state.leg;
    if(!e?.sea||!leg)throw Error('not sailing towards the marked water');
    const h=e.sea.hazards.find(q=>q.id===id),gap=()=>Math.round(DeckWorld.dist(s,h)-h.r);
    const initial={gap:gap(),alert:r.state.notice,seen:leg.seen.slice(),active:d.duel.active,sites:leg.spawned,from:r.current().id};
    const t=s.time;
    for(let j=0;j<160&&!d.duel.active;j++)d.advance(.2);
    const raised=d.voyage.ships.filter(q=>q.site===id);
    return {initial,id,gap:gap(),sec:+(s.time-t).toFixed(2),status:r.state.notice,
     seen:leg.seen.slice(),signed:!!leg.raid,ships:raised.length,spawned:leg.spawned,
     kind:d.duel.foe?.kind,phase:d.duel.phase,active:d.duel.active,
     contacts:d.navigation.contacts,passage:raised[0]?.passage===leg.serial,
     saved:localStorage.getItem('ayeaye-departure-v1')!==null};
   },h.id);
   results.push(run);console.log(h.name,JSON.stringify(run));
   assert.ok(run.initial.gap>0&&!run.initial.active&&!run.initial.seen.includes(h.id));
   assert.match(run.initial.alert,/骷髅船出没/);
   assert.equal(run.initial.from,origin);assert.equal(run.initial.sites,e.enemies);
   assert.ok(run.gap<=0&&run.gap>=-40&&run.active&&run.sec<32);
   assert.equal(run.saved,false);assert.equal(run.kind,'skeleton');assert.equal(run.ships,1);
   assert.equal(run.signed,false);assert.equal(run.passage,true);assert.equal(run.spawned,e.enemies);
   assert.equal(run.contacts,0);assert.deepEqual(run.seen,[h.id]);
   await to(3);await shot(h.id+'-rise');
   await to(6);
   const combat=await page.evaluate(()=>({
    active:DeckDemo.fleet.filter(q=>q.active).length,kind:DeckDemo.duel.foe.kind,
    phase:DeckDemo.duel.phase,count:DeckDemo.journal.passage.state.leg.seen.length,
    ships:DeckDemo.voyage.ships.filter(q=>q.kind==='skeleton').length
   }));
   assert.ok(combat.active===1&&combat.kind==='skeleton'&&combat.phase!=='rising');
   assert.equal(combat.count,1);assert.equal(combat.ships,1);
   run.combat=combat;await shot(h.id+'-battle');
  }
  assert.deepEqual(errors,[]);
 }catch(e){await shot('failure').catch(()=>{});throw e;}
 finally{fs.writeFileSync(path.join(out,'runs.json'),JSON.stringify({results,errors},null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
