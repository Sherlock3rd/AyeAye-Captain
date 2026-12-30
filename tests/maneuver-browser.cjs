/* Exercise the same order, manoeuvre, weapon and debug paths as an actual
   encounter. Only the frame clock is held for repeatable sampling. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {rehearsal}=require('./support/skeleton-browser.cjs');
const out=path.resolve('artifacts','maneuver');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const {browser,page,open,errors,command}=await rehearsal();
 try{
  for(const width of [1366,390]){
   await page.setViewportSize({width,height:width<600?844:800});
   for(const scene of ['shoal','encounter']){
    const n=scene==='shoal'?3:1;
    await open(scene);
    await page.evaluate(()=>{
     const d=DeckDemo;
     for(let i=0;i<80&&!d.duel.active;i++)d.advance(.5);
     for(let i=0;i<100&&d.duel.phase==='rising';i++)d.advance(.1);
    });
    await command('engage');
    const to=async t=>page.evaluate(t=>{
     const d=DeckDemo;
     for(let i=0;i<150&&d.duel.active&&d.duel.elapsed<t-.00001;i++){
      const before=d.duel.elapsed;
      if(before<3||d.cameraDirector.transitioning)rehearseFrame(window.rehearseClock+=100);
      else d.advance(Math.min(.25,t-before));
      if(d.duel.elapsed===before)break;
     }
     rehearseFrame(window.rehearseClock+=40);
     return {t:d.duel.elapsed,shots:d.duel.fired,ships:d.fleet.filter(q=>q.active).map(q=>({
      role:q.foe.station?.role,node:q.foe.maneuver?.node,reason:q.foe.maneuver?.reason,
      battery:q.foe.fireNode,fireReason:q.foe.fireReason,speed:q.foe.speed,shots:q.incoming,at:q.foe.lastVolley
     }))};
    },t);
    const hidden=async()=>{
     for(const id of ['debug','battle','enemy-jobs','enemy-behavior-title','duel-result'])
      assert.ok(await page.locator('#'+id).isHidden(),id+' visible during normal play');
    };
    const begin=await to(n===1?5:11);
    assert.equal(begin.ships.length,n);await hidden();
    if(n>1)assert.equal(new Set(begin.ships.map(f=>f.role)).size,n);
    await page.locator('#debug-toggle').click();await page.locator('#behavior-open').click();
    const panel=page.locator('#behavior-panel');
    await panel.waitFor();assert.equal(await panel.locator('.behavior-row').count(),16);
    const rows=panel.locator('.enemy-decision');assert.equal(await rows.count(),n);
    for(const [i,f] of begin.ships.entries()){
     const text=await rows.nth(i).innerText();
     for(const item of [f.node,f.reason,f.battery,f.fireReason,'敌员1','敌员8']){
      assert.ok(item&&text.includes(item),JSON.stringify({item,text}));
     }
     assert.ok(await rows.nth(i).evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    }
    const prefix=path.join(out,scene+'-'+width);
    await page.screenshot({path:prefix+'-tree.jpg',quality:85});
    await panel.locator('.management-header button').click();await page.locator('#debug-close').click();
    const end=await to(n===1?16:22);await hidden();
    assert.equal(end.ships.length,n);assert.ok(end.shots>0&&end.ships.every(f=>f.shots>0),JSON.stringify(end));
    const times=end.ships.map(f=>f.at).sort((a,b)=>a-b);
    for(let i=1;i<n;i++)assert.ok(times[i]-times[i-1]>=4,JSON.stringify(times));
    await page.screenshot({path:prefix+'-fight.jpg',quality:85});
    fs.writeFileSync(prefix+'.json',JSON.stringify({begin,end},null,2));
    console.log(scene,width,end.shots,end.ships.map(f=>f.shots),times.map(t=>+t.toFixed(1)));
   }
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
