'use strict';
// Build decks.html first. Rehearse the live encounter hand-off and all
// three skeleton ships, then start the same outward turn near each bank.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {rehearsal}=require('./support/skeleton-browser.cjs');
const narrow=process.env.BOUNDARY_MOBILE==='1';
const dir=path.resolve('artifacts/boundary-check',narrow?'narrow':'desktop');
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const {browser,page,open,errors,command}=await rehearsal(narrow?{width:844,height:390}:{width:1280,height:820});
 const reports=[];
 try{
  for(const scene of ['current','encounter','shoal']){
   await open(scene,scene==='shoal'?{}:{origin:'a',leg:'a>b'});
   const setup=await page.evaluate(scene=>{
    const d=DeckDemo,r=d.journal.passage,s=d.sailing;
    d.fte.state.encounterDone=true;
    if(scene==='current')return {scene,leg:r.active().id};
    if(scene==='encounter'){
     for(let i=0;i<18&&!d.duel.active;i++)d.advance(.5);
    }else d.advance(9.4);
    const leg=r.active(),F=leg.track,T=DeckTactics;
    const side=scene==='shoal'?-1:1;
    const p=F.at(scene==='shoal'?.4:.745,side*(DeckPassage.radius-755));
    const axis=F.at(F.nearest(p).t);
    const h=T.bearing(p.north-axis.north,p.east-axis.east);
    Object.assign(s,p,{heading:h,speed:12,sail:1,targetSail:1,turnRate:0});
    Object.assign(d.steering,{owner:7,heading:h,course:h,rate:0,rudder:0});
    const fleet=d.fleet.filter(q=>q.active);
    for(const [i,q]of fleet.entries()){
     const [dn,de]=[[-50,-545],[115,570],[410,-55]][i];
     Object.assign(q.foe,T.offset(s,dn,de),{heading:h,course:h,speed:11,rate:0});
     Object.assign(q,T.relative(s,q.foe),{line:h});
    }
    return {scene,leg:leg.id,ships:fleet.map(q=>q.worldId)};
   },scene);
   if(scene!=='current')await command('engage');
   const trace=await page.evaluate(scene=>{
    const d=DeckDemo,r=d.journal.passage,s=d.sailing,trace=[],start=s.time;
    function read(p){
     return {north:Math.round(p.north),east:Math.round(p.east),speed:+p.speed.toFixed(2),heading:+p.heading.toFixed(1),
      margin:Math.round(r.boundary.sample(p).clearance),avoiding:!!(p===s?d.navigation.avoidingEdge:p.avoidingEdge)};
    }
    const snap=()=>trace.push({t:+(s.time-start).toFixed(2),player:read(s),edge:r.state.edge,
     tactic:d.duel.tactic,contacts:d.navigation.contacts,leg:r.active()?.id,
     ships:d.fleet.filter(q=>q.foe).map(q=>({...read(q.foe),active:q.active,shots:q.foe.bursts}))});
    snap();d.advance(.25);snap();
    for(let i=0;i<(scene==='current'?29:79);i++){d.advance(1);snap();}
    return trace;
   },scene);
   reports.push({setup,trace});
   fs.writeFileSync(path.join(dir,'trace.json'),JSON.stringify({reports,errors},null,2));
   await page.screenshot({path:path.join(dir,scene+'.jpg'),quality:82});
   const end=trace.at(-1);
   assert.ok(trace.every(q=>q.leg===setup.leg&&q.player.margin>=0&&q.contacts===0),scene);
   if(scene==='current'){
    assert.match(trace[0].edge,/海流/);
    assert.ok(end.player.margin>450&&!end.edge);
   }else{
    assert.equal(setup.ships.length,scene==='encounter'?1:3);
    assert.ok(trace.some(q=>q.tactic==='engage'));
    assert.ok(trace.some(q=>q.ships.some(p=>p.shots>0)),'enemy battery did not resume firing');
    if(scene==='encounter'){
     const slow=trace.filter(q=>q.player.speed<2&&q.ships[0].speed<2);
     assert.ok(slow.length<15,'ships pinned together after turning');
    }
    for(let i=0;i<setup.ships.length;i++){
     const series=trace.map(q=>q.ships[i]).filter(p=>p?.active);
     assert.ok(series.some(p=>p.avoiding&&p.margin>160),'no advance turn '+i);
     assert.ok(series.every(p=>p.margin>=0),'outside bank '+i);
     assert.ok(series.at(-1).margin>320,'did not clear bank '+i);
    }
   }
   console.log(scene,JSON.stringify({player:end.player.margin,ships:end.ships.map(p=>[p.margin,p.shots])}));
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
