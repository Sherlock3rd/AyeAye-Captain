const assert=require('node:assert/strict');

// Run on both a fresh account and an older departure file. Use the actual
// tutorial controls and wait for a real rescue job to finish on deck 2.
module.exports=async function galleyFlow(page,tick,shot){
 const phase=()=>page.evaluate(()=>DeckDemo.galley.phase);
 for(let i=0;i<14&&await phase()==='waiting';i++)await tick(5);
 assert.equal(await phase(),'cg');
 const elapsed=await page.evaluate(()=>DeckDemo.galley.elapsed);
 assert.ok(Math.abs(elapsed-30)<.01,'alarm at '+elapsed);
 const source=await page.locator('#galley-cg img').evaluate(async img=>{await img.decode();return img.naturalWidth});
 assert.ok(source>900);
 await shot('galley-cg');
 const rail=()=>page.locator('#layers button').evaluateAll(nodes=>nodes.map(el=>{
  const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height];
 }));
 const before=await rail();
 await page.locator('#galley-start').click();
 await page.locator('#preview-open.fte-target').click();
 await page.locator('#galley-room.fte-target').waitFor();
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('#monitor')).opacity==='1');
 assert.deepEqual(await rail(),before,'preview never displaces the layer buttons');
 const fire=await page.evaluate(()=>DeckDemo.damage.firePoints.find(f=>f.id===DeckDemo.galley.fire));
 assert.equal(fire.deck,2);assert.ok(fire.x>=300&&fire.x<381);
 await shot('galley-preview');
 await page.locator('#galley-room.fte-target').click();
 assert.equal(await page.evaluate(()=>DeckDemo.mode),'2');
 let watched=false,progress=false;
 for(let i=0;i<50&&await phase()==='watch';i++){
  await tick(.75);
  // The last water bucket can land between two Playwright calls.
  const clock=await page.evaluate(()=>{
   const d=DeckDemo,el=document.getElementById('galley-clock');
   if(d.galley.phase!=='watch'||!d.rescue.tasks.some(t=>t.kind==='fire'&&t.working&&t.targetId===d.galley.fire))return null;
   return {visible:el.checkVisibility()&&el.getBoundingClientRect().width>0,label:el.textContent,value:el.querySelector('progress').value};
  });
  if(clock){
   assert.ok(clock.visible);
   assert.match(clock.label,/已燃烧 \d+ 秒/);
   if(clock.value>0&&clock.value<1)progress=true;
   if(!watched){watched=true;await page.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning);await shot('galley-bucket');}
  }
 }
 assert.ok(watched,'saw an actual member of the crew putting out the kitchen fire');
 assert.ok(progress,'firefighting progress follows a working sailor');
 assert.equal(await phase(),'return');
 assert.equal(await page.evaluate(()=>DeckDemo.damage.fires),0);
 // The first morning vote can open while the last bucket lands. Fold
 // it via its own control so the ship layer is available again. Do not
 // choose a policy or advance the decision timer during this check.
 if(await page.locator('#morning-close').isVisible()){
  await page.locator('#morning-close').click();
  await tick(0);
 }
 await page.locator('#layers [data-view="ship"].fte-target').click();
 assert.equal(await phase(),'done');
 assert.equal(await page.evaluate(()=>DeckDemo.mode),'ship');
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem(DeckCheckpoint.KEY)).data.fte.galleyDone),true);
 return elapsed;
};
