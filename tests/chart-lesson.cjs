// Follow the real map briefing. The route can only receive input after the final line.
const assert=require('node:assert/strict');
module.exports=async function chartLesson(page,hit=s=>page.locator(s).click(),shot,first='first-salvage'){
 const panel=page.locator('#fte-briefing[data-chart][open]');
 await panel.waitFor({timeout:10000});
 for(const [i,word]of ['金色虚线','漩涡','无风带'].entries()){
  assert.equal(await panel.locator('.dialogue-ribbon b').innerText(),'吉布斯');
  assert.equal(await panel.locator('.dialogue-words mark').innerText(),word);
  const text=await panel.locator('.dialogue-words').textContent();
  assert.match(text,[/到了下一座岛，才能换航道/,/海流.*推回来.*把船开回航道中央/,/银鳞渔场.*铁湾港/][i]);
  if(i===2&&first==='first-salvage')assert.match(text,/银鳞浅滩.*打捞.*银鳞渔场.*钓鱼/);
  assert.equal(await page.locator('#chart-panel[open]').count(),1);
  assert.ok(await page.locator('#chart-panel[open] #chart').isVisible(),'the real chart stays visible behind Gibbs');
  assert.equal(await panel.evaluate(e=>getComputedStyle(e,'::backdrop').backdropFilter),'none');
  assert.equal(await page.locator('.fte-target').count(),0);
  assert.equal(await page.evaluate(()=>!!DeckDemo.fte.state.chartDone),false);
  assert.ok(await panel.locator('.dialogue-words').evaluate(p=>p.scrollHeight<=p.clientHeight+1&&p.scrollWidth<=p.clientWidth+1));
  if(shot)await shot('gibbs-map-'+i);
  await hit(i===1?'#fte-briefing .dialogue-words':'#fte-briefing-next');
 }
 await page.locator('#passage-choices [data-route="'+first+'"].fte-target').waitFor();
 assert.equal(await page.evaluate(()=>DeckDemo.journal.passage.required().id),first);
 if(first==='first-salvage')assert.equal(await page.locator('#passage-choices [data-route=fishing]').count(),0);
 assert.equal(await panel.count(),0);
 assert.deepEqual(await page.evaluate(()=>[DeckDemo.fte.state.chartDone,JSON.parse(localStorage.getItem(DeckCheckpoint.KEY)).data.fte.chartDone,DeckDemo.ports.state.phase]),[true,true,'awaiting']);
};
