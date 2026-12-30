/* Verify real wet decks, persistent burn-through and damage control in
   the renderer. The drill only suspends the player's rescue orders. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {rehearsal}=require('./support/skeleton-browser.cjs');
const out=path.resolve(process.env.FIRE_DIR||'artifacts/fire');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const {browser,page,open,errors}=await rehearsal();
 const report={errors,views:[]};
 const step=t=>page.evaluate(t=>{
  const d=DeckDemo;d.advance(t);
  const f=d.duel.foe;
  return {time:d.duel.elapsed,fire:d.damage.firePoints,water:[...d.flood.water],
   holes:d.modules.filter(p=>p.grade===2&&!p.patched).map(p=>[p.band,p.section,p.burned,p.flow]),
   wet:d.flood.total,enabled:d.rescue.enabled,injured:d.rescue.tasks.filter(t=>t.injured).length,
   assignments:d.rescue.tasks.map(t=>t.kind),sealed:d.damage.patched,enemy:f.fire,
   fleet:document.body.hasAttribute('data-fleet'),debug:!document.getElementById('battle').hidden,
   text:document.getElementById('battle-feed').textContent};
 },t);
 const snap=id=>page.screenshot({path:path.join(out,id+'.jpg'),quality:91});
 const click=id=>page.locator('#'+id).click({timeout:18000});
 try{
  for(const width of [1366,390]){
   await page.setViewportSize({width,height:width===390?844:800});
   await open('battle',{drill:'fire'});
   const r={width};report.views.push(r);
   r.initial=await step(.1);assert.ok(!r.initial.enabled&&!r.initial.debug);
   assert.equal(r.initial.enemy,1);assert.equal(r.initial.fire.length,2);
   assert.equal(r.initial.holes.length,0);assert.match(r.initial.text,/起火/);
   await page.evaluate(()=>{for(let i=0;i<9;i++)rehearseFrame(window.rehearseClock+=100)});
   await snap(width+'-arrival');
   r.spread=await step(7.9);assert.equal(r.spread.fleet,false);assert.ok(r.spread.fire.length>=4);
   assert.equal(r.spread.holes.length,0);
   await page.evaluate(()=>{for(let i=0;i<9;i++)rehearseFrame(window.rehearseClock+=100)});
   await snap(width+'-spread');
   r.breach=await step(3.4);
   console.log(width,r.breach.text,r.breach.holes,r.breach.fire.map(f=>[f.deck,f.section]),r.breach.water);
   assert.ok(r.breach.holes.some(([k,i,burned,flow])=>burned&&k===2&&i===3&&flow>0));
   assert.ok(r.breach.holes.some(([k,i,burned])=>burned&&k===0&&i===1));
   assert.match(r.breach.text,/烧穿/);assert.ok(!r.breach.debug);
   assert.ok(r.breach.water[3]>0&&r.breach.wet<.1);
   assert.ok(!r.breach.fire.some(p=>p.deck===2&&p.section===3));
   assert.ok(r.breach.fire.some(p=>p.deck===1&&p.section===3));
   assert.equal(r.breach.enemy,0);
   await snap(width+'-burned');
   await page.evaluate(()=>DeckDemo.view('cut'));await step(.05);
   await page.evaluate(()=>{for(let i=0;i<9;i++)rehearseFrame(window.rehearseClock+=100)});
   await snap(width+'-layers');
   await click('debug-toggle');await step(0);
   await click('auto-rescue');await click('debug-close');
   const jobs=new Set();
   for(let i=0;i<85;i++){
    const now=await step(1);
    for(const kind of now.assignments)jobs.add(kind);
    if(i===3)await snap(width+'-crew');
    r.end=now;
    if(!now.fire.length&&!now.holes.length&&now.wet<.002)break;
   }
   r.jobs=[...jobs];
   console.log(width,r.end.enabled,r.end.sealed,r.end.fire.length,r.end.wet,r.jobs);
   assert.ok(r.end.enabled&&r.end.sealed>=2&&r.end.wet<.002&&!r.end.holes.length&&!r.end.fire.length);
   assert.ok(['fire','patch','pump'].every(k=>jobs.has(k)));
   await snap(width+'-repaired');
  }
  assert.deepEqual(errors,[]);
 }finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
