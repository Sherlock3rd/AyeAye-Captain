/* Focus the real shipyard supply routes, then sail them under the ordinary
   helm. Only encounters and crew fatigue are disabled for reproducibility. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const A=require('../src/deck-passage.js');
const island=key=>A.nodes.find(n=>n.feature===key);
const fullSails=process.env.REFIT_FULL_SAILS==='1';
const out=fullSails?'artifacts/refit-supplies-max':'artifacts/refit-supplies';
const url=new URL(process.env.GAME_URL||require('node:url').pathToFileURL(path.resolve('decks.html')));
url.search=new URLSearchParams({sandbox:1,scene:'chart',origin:island('firs').id,leg:A.between(island('firs'),island('watch')).id,seed:171});
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true});
 const errors=[],runs=[],views=[],saves=[];
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(45000);
 const l=s=>p.locator(s),shot=tag=>p.screenshot({path:out+'/'+tag+'.png'});
 const settle=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
 try{
  await p.goto(url.href,{timeout:120000,waitUntil:'domcontentloaded'});
  await l('#game-loading').waitFor({state:'hidden',timeout:120000});
  await l('#chart-panel').waitFor({timeout:120000});
  const speedBonus=await p.evaluate(max=>{
   const d=DeckDemo;d.life.scale=0;d.routine.needs.forEach(n=>n.hunger=n.fatigue=0);
   // Also exercise the pilot at the highest speed the yard can confer.
   if(max){d.ports.state.upgrades.sails=6;d.ports.applyRefit();}
   return d.sailing.speedBonus;
  },fullSails);
  assert.equal(speedBonus,fullSails ? .36 : 0);console.log('Sail bonus',speedBonus);
  for(const [name,label,total] of [
   ['watch','铁木 +6',[6,0,0]],...['fourwinds','cloudgate','dusk','stormgate'].map(k=>[k,'',[6,0,0]]),
   ['crown','锻钢件 +4',[6,4,0]],
   ['return','风纹帆布 +3',[6,4,3]],['crown','锻钢件 +4',[6,8,3]]
  ]){
   const n=island(name),button=l('[data-route="'+n.id+'"]');
   if(!await l('#chart-panel').isVisible())await l('#map-open').tap();
   await button.waitFor();const alt=await button.getAttribute('aria-label');
   if(label)assert.ok(alt.includes(label),alt);else assert.ok(!alt.includes('落锚获得'),alt);
   if(label)for(const [width,height] of [[320,568],[390,844],[568,320],[844,390],[1440,900]]){
    await p.setViewportSize({width,height});await settle();await button.focus();await settle();
    const v=await p.evaluate(()=>{
     const $=id=>document.getElementById(id);
     const a=$('chart-target'),w=$('chart-weather'),o=$('chart-overview'),c=$('chart-panel');
     const rect=e=>{const {x,y,width,height}=e.getBoundingClientRect();return {x,y,width,height};};
     return {label:a.textContent,boxes:[a,w,o].map(rect),overflow:c.scrollWidth>c.clientWidth+1||c.scrollHeight>c.clientHeight+1};
    });
    views.push({...v,width,height});
    assert.ok(v.label.includes(label),JSON.stringify(v));assert.ok(!v.overflow);
    for(const [i,a] of v.boxes.entries()){
     assert.ok(a.x>=0&&a.y>=0&&a.x+a.width<=width+1&&a.y+a.height<=height+1,JSON.stringify(v));
     for(const b of v.boxes.slice(i+1))assert.ok(Math.min(a.x+a.width,b.x+b.width)<=Math.max(a.x,b.x)+1||
      Math.min(a.y+a.height,b.y+b.height)<=Math.max(a.y,b.y)+1,JSON.stringify(v));
    }
    if(name==='return'||width===390)await shot(runs.length+'-'+name+'-'+width);
   }
   await button.tap();
   const state=await p.evaluate(()=>{
    const d=DeckDemo,j=d.journal,r=j.passage,l=r.state.leg;
    if(!l)throw Error('No committed leg');
    const t=d.sailing.time;
    l.kraken=l.giant=false;l.spawned=r.active().enemies;d.voyage.skeletonWait=60000;
    for(let i=0;i<80&&r.active()&&!d.flood.sinking;i++)d.advance(20);
    d.advance(8);
    const m=d.ports.state.materials||{};
    return {goal:r.current().id,anchored:d.sailing.anchored,time:d.sailing.time-t,stopped:!r.active(),
     materials:[m.ironwood,m.steel,m.sailcloth],logs:j.state.days.flatMap(q=>q.events.map(a=>a.text)).filter(s=>s.includes('改造材料')),
     notice:r.state.notice,saved:d.checkpoint.available};
   });
   console.log(state);runs.push(state);assert.equal(state.goal,n.id);assert.equal(state.stopped,true);
   assert.equal(state.anchored,true);assert.deepEqual(state.materials,total);assert.equal(state.logs.length,total[0]/6+total[1]/4+total[2]/3);
   assert.equal(state.saved,false);if(label)assert.ok(state.notice.includes(label));assert.deepEqual(errors,[]);
  }
  // In a fresh, non-rehearsal context place the crew at the end of a
  // supply leg. Let the normal winch, checkpoint and reload do the rest.
  url.search='sandbox=1&seed=171';
  await p.goto(url.href,{timeout:120000,waitUntil:'domcontentloaded'});
  const ready=async()=>{
   await p.waitForFunction(()=>window.DeckDemo);
   await l('#game-loading').waitFor({state:'hidden',timeout:120000});
  };
  await ready();
  const landing=await p.evaluate(()=>{
   const d=DeckDemo,A=DeckPassage,r=d.journal.passage,s=d.sailing;
   d.life.scale=0;d.routine.meeting.phase='done';d.routine.fallChance=d.routine.illnessChance=0;
   d.advance(15);d.shore.recall();d.advance(92);
   const to=A.nodes.find(p=>p.feature==='watch'),from=A.nodes.find(p=>p.feature==='firs');
   const trail=n=>n.id==='a'?['a']:[...trail(A.connections.find(e=>e.to===n).from),n.id];
   Object.assign(r.state,{path:trail(from),stage:from.stage});
   Object.assign(d.ports.state,{phase:'sailing',docked:null});
   Object.assign(s,{docked:false,harborHold:false,anchored:false,north:to.north,east:to.east,speed:0,sail:0,targetSail:0});
   d.voyage.skeletonWait=600;
   if(!r.commit(to))throw Error('Cannot commit late anchorage');
   Object.assign(r.state.leg,{spawned:r.active().enemies,giant:false,kraken:false});
   d.advance(.05);
   const early=d.ports.state.materials?.ironwood||0;
   d.advance(12);
   const saved=JSON.parse(localStorage.getItem(DeckCheckpoint.KEY));
   return {at:r.current().id,early,anchored:s.anchored,error:d.checkpoint.error,
    ironwood:d.ports.state.materials?.ironwood,saved:saved?.port,stored:saved?.data.ports.materials?.ironwood};
  });
  saves.push(landing);console.log('checkpoint',landing);
  assert.deepEqual(landing,{at:island('watch').id,early:0,anchored:true,error:'',ironwood:6,saved:island('watch').id,stored:6});
  await p.reload({waitUntil:'domcontentloaded',timeout:120000});await ready();
  const restored=await p.evaluate(()=>{
   const d=DeckDemo;d.advance(8);
   return {at:d.journal.passage.current().id,ironwood:d.ports.state.materials?.ironwood,
    logs:d.journal.state.days.flatMap(q=>q.events).filter(e=>e.text.includes('改造材料')).length};
  });
  saves.push(restored);assert.deepEqual(restored,{at:island('watch').id,ironwood:6,logs:1});
  assert.deepEqual(errors,[]);
  console.log('PASS',views.length,'views',runs.length,'passages and checkpoint reload');
 }catch(e){await shot('failure').catch(()=>{});throw e}
 finally{fs.writeFileSync(out+'/report.json',JSON.stringify({views,runs,saves,errors},null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
