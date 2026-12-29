'use strict';
// Exercise full volleys and the actual ship pose on every sea, both handed
// approaches, different trims, and early and last-moment ram orders.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const from=n=>require('../src/deck-'+n+'.js');
const G=from('giant'),Motion=from('motion'),Flood=from('flood'),Guns=from('guns'),T=from('tactics');
const flags={light:[],stern:[.95,.8,.65],bow:[0,0,.65,.8,.95],heavy:[.22,.26,.64,1,1],even:[.6,.6,.6,.6,.6]};
const rows=[];
for(const [id,scale] of [['nemesis',[1,1,1]],['brig8',[.76,.9,.85]]]){
 for(const sea of [0,1,2,3,4,5])for(const heading of [0,42,90,144,180,217,277,331]){
  for(const [load,wet] of Object.entries(flags))for(const wait of [.01,4,9.89])for(const side of [-1,1]){
   const motion=Motion.create(),s=motion.state,f=Flood.create(()=>54);
   const fair=heading<180;
   Object.assign(s,{sea,shipId:id,shipScale:scale,speed:7,heading,north:2400,east:-5910,
    waveX:heading*1.293,waveZ:heading*-4.123,weatherTime:heading*.78,packetTime:heading*.013,fishDrift:false,
    roughness:[0,.5,1,.67,.9,.73][sea],cross:sea===3?1:0,packet:sea===5?1:0,wind:{drive:fair?1:0,bearing:fair?180:0,leeway:fair?0:.6}});
   const pose=()=>f.pose(s);
   const game=G.create({motion,modules:f.modules,pose,random:()=>fair?.32:.83,muzzle:g=>{
    const p=G.shipPoint(s,Guns.playerMuzzle(g,54),pose());return {...p,x:p.x+310};
   }});
   const k=game.state;
   game.start({side,practice:true,ammo:'fireball'});
   for(let i=0;i<650&&k.phase!=='roll';i++){
    const a=k.attack;
    if(game.firing()&&a?.result==='closing'&&!a.locked&&k.elapsed-a.at>.76&&k.ammo!==a.ammo)game.selectAmmo(a.ammo);
    game.update(.15);
    if(k.bites.length)break;
   }
   assert.equal(k.phase,'roll',JSON.stringify({id,sea,side,heading,wait,load,phase:k.phase,hits:k.hits,attacks:k.attacks}));
   assert.equal(k.wins,G.required);assert.equal(k.spent,20);assert.equal(k.contacts.length,20);
   assert.equal(k.volleys.length,5);assert.equal(k.attacks.length,5);assert.ok(k.hits.every(h=>h.connected===4));
   assert.equal(k.bites.length,0);
   assert.ok(k.landings.length&&k.landings.every(w=>w.slip*w.side<-68));
   assert.ok(k.burned&&k.stopped&&k.snared);
   wet.forEach((q,i)=>f.ingress(i,i===2?-1:1,q));
   const dt=[1/60,.04,.1,1/30][(heading+sea)%4];let deepest=0,align=0;
   for(let i=0;i<1600&&k.active;i++){
    if(k.phase==='window'&&k.time+1e-7>=wait)assert.ok(game.ram());
    game.update(dt);f.update(dt,s,()=>-72);
    if(k.phase==='charge'){
     const bow=G.bow(s,game.shipPose(pose())),p=game.rig(),mark=G.point(p,0,0,k.run.flank*111),w=T.local(s,k.run);
     align=Math.max(align,Math.hypot(mark.x-w.x,mark.z-w.z,mark.y-k.run.y));
     deepest=Math.max(deepest,Math.abs(bow.y-k.run.y));
    }
    if(k.run?.hit||k.misses>0||k.result)break;
   }
   const hit=k.run?.hit;
   let forward=0,clearance=0,slowest=Infinity;
   if(hit){
    const start=s.travel;
    for(let i=0;i<79&&k.active;i++){
     const previous=s.travel;game.update(.09);
     assert.ok(s.travel>previous&&s.speed>0,'vessel stopped during victory');
     slowest=Math.min(slowest,s.speed);
     if(k.active)clearance=Math.max(clearance,-game.rig().z*k.run.flank);
    }
    forward=s.travel-start;
    assert.ok(clearance>310&&forward>80,'blocked lane');
    assert.equal(k.result,'defeated');assert.deepEqual(k.calls.slice(-3).map(v=>v.key),['victory','cheer','onward']);
   }
   rows.push({id,sea,heading,load,wait,side,dt,forward,clearance,slowest,deepest,align,waveDelay:k.landings[0].first-k.landings[0].at,slip:k.landings[0].slip,yaw:k.landings[0].yaw,water:f.state.total,hit:!!hit,
    speed:hit?.speed,at:hit?.age,y:hit?.y,shotError:Math.max(...k.hits.map(h=>h.error)),end:k.phase,reason:k.reason});
  }
 }
}
const failures=rows.filter(r=>!r.hit||r.speed<G.wound.speed||r.align>1e-6);
const summary={runs:rows.length,passed:rows.length-failures.length,failed:failures.length,
 minY:Math.min(...rows.filter(r=>r.hit).map(r=>r.y)),maxY:Math.max(...rows.filter(r=>r.hit).map(r=>r.y)),
 minTime:Math.min(...rows.filter(r=>r.hit).map(r=>r.at)),maxTime:Math.max(...rows.filter(r=>r.hit).map(r=>r.at)),
 minWaveDelay:Math.min(...rows.map(r=>r.waveDelay)),maxWaveDelay:Math.max(...rows.map(r=>r.waveDelay)),
 minShift:Math.min(...rows.map(r=>Math.abs(r.slip)/T.metre)),maxShift:Math.max(...rows.map(r=>Math.abs(r.slip)/T.metre)),
 minDisplacement:Math.min(...rows.map(r=>r.clearance))/T.metre,minContinuedDistance:Math.min(...rows.map(r=>r.forward))/T.metre,
 maxShotError:Math.max(...rows.map(r=>r.shotError)),maxAlignmentError:Math.max(...rows.map(r=>r.align))};
console.log(summary,failures.slice(0,3));
const out=path.resolve(process.env.GIANT_OUT||'artifacts/giant-fish');
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'sweep.json'),JSON.stringify({summary,rows},null,1));
assert.equal(rows.length,2880);assert.equal(failures.length,0);
