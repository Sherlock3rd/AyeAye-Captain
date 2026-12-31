// Older fishing commissions predate the giant shark. Do not fast-forward
// through its order window on the way to the silver fishery.
const assert=require('node:assert/strict');
module.exports=async function sailToFishery(page,tick,budget){
 for(let elapsed=0;elapsed<budget;elapsed+=4){
  const state=await page.evaluate(()=>({
   shark:DeckDemo.giant.active(),sinking:DeckDemo.flood.sinking,
   arrived:!!document.querySelector('#fte-briefing[data-fish=anchor][open]')
  }));
  assert.ok(!state.sinking,'the fishing crew must reach the anchorage afloat');
  if(state.arrived)return;
  if(state.shark){
   // The shark ignores the evade button while paused, even though
   // manual test steps still advance the simulation. Resume just for
   // the order and preserve the clock for the anchorage lesson.
   const paused=await page.evaluate(()=>DeckDemo.paused);
   if(paused)await page.locator('#giant-pause').click({timeout:15000});
   assert.equal(await page.evaluate(()=>DeckDemo.paused),false);
   await page.locator('#giant-evade').click({timeout:15000});
   assert.ok(await page.evaluate(()=>DeckDemo.giant.state.wasEvading),'the shark accepted the evade order');
   if(paused)await page.locator('#giant-pause').click({timeout:15000});
   assert.equal(await page.evaluate(()=>DeckDemo.paused),paused,'restore voyage clock');
   for(let n=0;n<18&&await page.evaluate(()=>DeckDemo.giant.active());n++){
    await tick(2);elapsed+=2;
   }
   assert.deepEqual(await page.evaluate(()=>[DeckDemo.giant.active(),DeckDemo.giant.state.result,DeckDemo.flood.sinking]),[false,'evaded',false]);
   console.log('Escaped the giant shark on the way to the fishery');
  }
  await tick(4);
 }
 assert.fail('no anchoring lesson at the fishery within '+budget+' s');
};
