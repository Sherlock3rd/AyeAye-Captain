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
   await page.locator('#giant-evade').click({timeout:15000});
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
