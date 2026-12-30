/* A real helmsman, simulated at .05 s steps. Spawn only at the departure
 * port. All navigation, sail changes, stops and anchor orders are normal.
 * Take every job on that route, collect the actual items and land every payment
 * before starting a fresh game in the opposite direction. Combat and
 * random events have separate coverage in the full crossing suite. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),A=require('../src/deck-passage.js');
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
url.search='sandbox=1&seed=327';
fs.mkdirSync('artifacts',{recursive:true});
const errors=[],results=[];
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:1184,height:740}});
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>localStorage.removeItem('ayeaye-departure-v1'));
 await p.addInitScript({content:'window.performDiveAction = '+require('./dive-actions.cjs').toString()});
 try{
  for(const [i,e] of A.connections.entries())for(const back of [false,true]){
   if(process.argv.length>2&&!process.argv.slice(2).includes(String(i)))continue;
   await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
   await p.waitForFunction(()=>window.DeckDemo);
   await p.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
   const result=await p.evaluate(({i,back})=>{
    const d=DeckDemo,r=d.journal.passage,j=d.journal,jobs=d.ports.expeditions,A=DeckPassage,e=A.connections[i];
    const from=back?e.to:e.from,to=back?e.from:e.to,ps=d.ports.state,s=d.sailing;
    const trail=p=>{const e=A.connections.find(e=>e.to===p);return e?[...trail(e.from),p.id]:[p.id];};
    const path=back?[...trail(to),from.id]:trail(from);
    Object.assign(r.state,{path,stage:from.stage,visits:Object.fromEntries(path.map(id=>[id,true]))});
    Object.assign(ps,{docked:from.boat?null:from.id,phase:from.boat?'sailing':'moored',berth:null});
    const heading=from.boat?DeckJournal.bearing(from,to):from.id==='b'?180:0;
    Object.assign(s,{north:from.north,east:from.east,heading,docked:!from.boat,anchored:true,harborHold:!from.boat,sail:0,targetSail:0,speed:0});
    Object.assign(d.steering,{heading,course:heading,owner:7});
    d.life.scale=0;d.routine.meeting.phase='done';d.routine.illnessChance=d.routine.fallChance=0;
    d.routine.needs.forEach(n=>n.hunger=n.fatigue=0);d.social.state.enabled=false;
    d.shore.state.port=null;d.shore.update(0);
    if(!from.boat){d.advance(15);d.shore.go('board');d.advance(48);}
    else{for(const c of d.sim.crew)c.portAway=false;d.advance(.2);}
    // This suite visits all stationary survey sites. The moving
    // fleet, its map and its commission run in skeleton-fleet-browser.
    const route=jobs.local().find(q=>q.route===e),stops=[],report={i,back,from:from.id,to:to.id,sea:e.sea?.id,stops};
    route.offers=route.offers.filter(q=>q.site.kind!=='shoal');
    if(route.offers.length!==e.sites.filter(p=>A.divable(p)||p.kind==='fish').length)throw Error('Missing survey site on '+e.id);
    // An open-water survey zigzags across the basin. It has no channel
    // or five-minute fairway budget. Test every stop with the same helm.
    d.voyage.skeletonWait=e.sea?7200:600;
    const fail=(why,id)=>({...report,why,id,status:j.state.status,phase:ps.phase,target:j.state.target?.id,notice:ps.message,anchor:s.anchored,
      sail:s.sail,speed:s.speed,coords:[Math.round(s.north),Math.round(s.east)],edge:r.state.edge,contact:d.navigation.contacts,giant:d.giant?.state.phase,duel:d.duel.active,orders:d.orders.pending});
    for(const q of route.offers)if(!jobs.accept(q.id))return fail('commission unavailable',q.id);
    if(!from.boat){document.querySelector('#port-panel').close();d.shore.recall();d.advance(110);}
    const update=j.update;
    let underway=0,previous=s.time;
    j.update=function(...args){
     if(j.state.target&&ps.phase==='sailing'&&s.speed>=.7)underway+=s.time-previous;
     previous=s.time;
     return update.apply(j,args);
    };
    for(const q of route.offers){
     const p=q.site,t=s.time;
     if(!j.select(p))return fail('could not navigate',q.id);
     r.state.leg.spawned=e.enemies;r.state.leg.kraken=false;
     r.state.leg.giant=false; // The shark now has its own independent encounter roll.
     for(let k=0;k<(e.sea?180:45)&&j.state.target;k++)d.advance(5);
     if(j.state.target||r.siteHere()?.id!==q.id)return fail('missed arrival',q.id);
     if(p.kind==='fish'){
      d.advance(9);if(!s.anchored||s.fishWatch!==q.id)return fail('no fishing watch',q.id);
      for(let k=0;k<30&&jobs.pending(q.id);k++)d.advance(6);
     }else{
      for(let k=0;k<10&&document.querySelector('#dive-launch').disabled;k++)d.advance(1);
      const button=document.querySelector('#dive-launch');
      if(!button.getClientRects().length||button.disabled)return fail('cannot dive',q.id);
      for(let attempt=0;attempt<3&&jobs.pending(q.id);attempt++){
       button.click();
       for(let k=0;k<15&&!d.dive.preparing;k++)d.advance(1);
       if(!d.dive.preparing)return fail('missing outfit',q.id);
       document.querySelector('#dive-confirm').click();
       const v=d.dive.state;
       if(!d.dive.active()||v.survey?.title!==q.title)return fail('wrong dive',q.id);
       d.advance(2.2);
       for(let k=0;k<27&&v.phase==='swim'&&v.survey.progress<v.survey.need&&v.o2>v.reserve+.85;k++){
        window.performDiveAction();
       }
       if(v.phase==='swim')document.querySelector('#dive-return').click();
       if(v.phase==='return'){
        d.advance(v.ascent-v.clockPhase+1.95);
        if(v.phase!=='climb')return fail('missed ladder',q.id);
        // Trace the orthographic sightline back from each climber's chest.
        // A tall arch can hide both people even when the stop itself works.
        const towards=d.camera.getWorldDirection(new THREE.Vector3()).negate();
        const props=[...d.sitesView.entries.values()].filter(g=>g.visible);
        const cast=d.crewVisuals;
        for(const diver of [v.captain,v.crew]){
         if(!cast[diver.id].visible)return fail('missing diver',q.id);
         const chest=new THREE.Vector3(...cast[diver.id].position);chest.y+=10;
         const ray=new THREE.Raycaster(d.world.root.localToWorld(chest),towards);
         if(ray.intersectObjects(props,true).length)return fail('landmark obscures ladder',q.id);
        }
       }
       d.advance(6.5);
       if(v.phase!=='summary')return fail('did not board',q.id);
       document.querySelector('#dive-finish').click();d.advance(.15);
      }
     }
     if(!jobs.ready(q.id))return {...fail('incomplete',q.id),progress:jobs.progress(q.id),need:q.need};
     if(d.navigation.contacts)return fail('grounding',q.id);
     stops.push({id:q.id,time:Math.round(s.time-t),d:Math.round(DeckWorld.dist(p,s))});
    }
    if(!j.select(to))return fail('cannot leave site',to.id);
    for(let k=0;k<(e.sea?180:55)&&j.state.target;k++)d.advance(4);
    if(j.state.target)return fail('missed island',to.id);
    report.underway=+underway.toFixed(1);
    if(!to.boat){
     if(!d.ports.dock())return fail('dock unavailable',to.id);
     d.advance(420);d.shore.go('board');d.advance(48);
    }else d.advance(17);
    if(d.navigation.contacts||r.current()!==to||!s.anchored||jobs.deliverable().length!==route.offers.length)return fail('office unavailable',to.id);
    const before=ps.gold;
    for(const q of route.offers)if(!jobs.claim(q.id)||jobs.claim(q.id))return fail('payment',q.id);
    report.paid=ps.gold-before;
    if(report.paid!==route.offers.reduce((total,q)=>total+q.reward,0))return fail('wrong reward',to.id);
    return report;
   },{i,back});
   results.push(result);console.log(i,back?'west':'east',result.stops.map(s=>s.id+'@'+s.d).join(' '),result.why||result.underway+'s');
   fs.writeFileSync('artifacts/v053-stop-progress.json',JSON.stringify({results,errors},null,2));
   if(result.why){console.error(result);await p.screenshot({path:'artifacts/v053-stop-error-'+i+'-'+back+'.png'});}
  }
  const bad=results.filter(s=>s.why);
  assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
  assert.ok(results.every(r=>r.underway>0&&r.underway<=(r.sea?1800:300)),'under way for at most five minutes per fairway or thirty for all four open-water surveys');
  if(process.argv.length===2)assert.equal(results.length,2*A.connections.length);
  console.log(results.reduce((n,r)=>n+r.stops.length,0),'arrivals, no missed stops or collisions');
  console.log(results.length,'island payments verified, longest sailing time',Math.max(...results.map(r=>r.underway)));
 }finally{
  fs.writeFileSync('artifacts/v053-stop-runs.json',JSON.stringify({results,errors},null,2));
  await b.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
