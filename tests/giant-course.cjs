'use strict';
// Standalone replay export and kinematic checks. Positions are taken from
// the exact same rig() consumed by the 3D mesh, in ship-relative metres.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const G=require('../src/deck-giant.js'),C=require('../src/deck-giant-course.js');
const Motion=require('../src/deck-motion.js'),Flood=require('../src/deck-flood.js'),Guns=require('../src/deck-guns.js'),T=require('../src/deck-tactics.js');
const fix=(n,d=3)=>+n.toFixed(d),dt=1/60;
const scenarios=[];
function sample(label,plan,side,id,seed,evadeAt){
 const motion=Motion.create(),s=motion.state,f=Flood.create(()=>54);
 Object.assign(s,{speed:7,heading:32,north:115,east:201,shipId:id,shipScale:id==='brig8'?[.76,.9,.85]:[1,1,1]});
 const game=G.create({motion,modules:f.modules,pose:()=>f.pose(s),random:()=>seed,
  muzzle:g=>{const a=G.shipPoint(s,Guns.playerMuzzle(g,54),f.pose(s));return {...a,x:a.x+310}}});
 const k=game.state;
 game.start({side,ammo:'solid'});
 let last=game.rig(),phase=k.phase;
 const samples=[],turns={},trace=[],reject=(what,val)=>label+' '+what+' '+k.phase+' '+k.elapsed.toFixed(3)+' '+val;
 let peak=0,spin=0,join=0,least=Infinity,swivel=0,stationary=0,tailLag=0;
 const add=(p,t)=>samples.push([fix(t),k.phase,fix(p.x/T.metre,2),fix(p.z/T.metre,2),fix(p.y/T.metre,2),fix(C.wrap(p.angle),4),
  ...[2,4,6,8].map(i=>fix(k.bend[i],3)),k.side,k.collisions,k.wins]);
 add(last,0);
 for(let n=1;n<=60*120&&game.active();n++){
  const a=k.attack;
  if(a?.result==='closing'&&!a.locked&&k.elapsed-a.at>.93&&plan!=='chase')
   game.selectAmmo(plan==='fail'?(a.ammo==='chain'?'solid':'chain'):a.ammo);
  if(plan==='chase'&&k.elapsed>=evadeAt&&game.canEvade())game.evade();
  if(k.phase==='window'&&k.time>.71)game.ram();
  const elapsed=k.elapsed;
  game.update(dt);
  if(!game.active())break;
  const p=game.rig(),h=k.elapsed-elapsed;
  const dx=p.x-last.x,dz=p.z-last.z,d=Math.hypot(dx,dz),yaw=Math.abs(C.wrap(p.angle-last.angle));
  assert.ok([p.x,p.z,p.y,p.angle].every(Number.isFinite));
  if(phase!==k.phase){
   const jump=Math.hypot(d,p.y-last.y);
   join=Math.max(join,jump/T.metre);
   assert.ok(jump<22,reject('join jump',jump));
   assert.ok(yaw<.064,reject('join angle',yaw));
  }
  if(!['window','charge','impact','sink','founder'].includes(k.phase)){
   const speed=d/h,w=yaw/h;
   if(d<.001&&yaw>.0001)stationary++;
   peak=Math.max(peak,speed);spin=Math.max(spin,w);
   assert.ok(speed<860&&w<2.87,reject('spike',[speed,w]));
   if(yaw>.0001&&phase===k.phase){
    const mid=last.angle+C.wrap(p.angle-last.angle)*.5;
    const off=Math.abs(C.wrap(Math.atan2(dz,dx)-mid));
    const radius=d/(2*Math.sin(yaw/2));
    const key=k.phase;
    const v=turns[key]??={minRadius:Infinity,maxAngleError:0,arc:0,frames:0};
    v.minRadius=Math.min(v.minRadius,radius/T.metre);
    v.maxAngleError=Math.max(v.maxAngleError,off/T.rad);
    v.arc+=yaw/T.rad;v.frames++;
    least=Math.min(least,radius);swivel=Math.max(swivel,off);
    if(radius<C.radius-.5||off>.5*T.rad)trace.push([fix(k.elapsed),key,fix(radius),fix(off/T.rad)]);
   }
  }
  if(n%5===0||phase!==k.phase)add(p,k.elapsed);
  tailLag=Math.max(tailLag,Math.abs(k.bend[8]));
  phase=k.phase;last=p;
  if(plan==='fail'&&k.bites.length===3&&k.time>.65)break;
 }
 if(plan==='win')assert.equal(k.result,'defeated',reject('wins',k.wins));
 if(plan==='chase'){assert.equal(k.result,'evaded');assert.equal(k.collisions,3);assert.equal(k.evaded,20)}
 if(plan==='fail')assert.deepEqual(k.bites.map(b=>b.kind),['body','bite','tail']);
 for(const hit of k.bites)assert.ok(hit.error<1e-5);
 for(const v of Object.values(turns))for(const key in v)v[key]=fix(v[key]);
 const metrics={minRadius:fix(least/T.metre),maxHeadingError:fix(swivel/T.rad,4),peakAngularSpeed:fix(spin/T.rad),
  peakSpeed:fix(peak/T.metre),maxJoinStep:fix(join),stationary,tailLag:fix(tailLag/T.rad)};
 console.log(label,JSON.stringify(metrics),trace.length?JSON.stringify(trace.slice(0,4)):'');
 assert.equal(stationary,0);assert.ok(tailLag>.48);
 // A frame straddling a straight/arc joint samples a chord, and the
 // final few centimetres track a moving hull. Bound both effects.
 assert.ok(least>=C.radius-.5,reject('tight turn',least));
 assert.ok(swivel<.5*T.rad,reject('side slip',swivel));
 scenarios.push({label,side,id,plan,metrics,turns,samples,history:k.history,elapsed:k.elapsed,
  hits:k.hits.map(h=>({at:h.at,kind:h.kind})),bites:k.bites.map(b=>({at:b.at,kind:b.kind,side:b.side}))});
}
sample('port','win',-1,'nemesis',.1);
sample('contact','fail',-1,'nemesis',.1);
sample('pursuit','chase',-1,'nemesis',.1,2);
sample('starboard','win',1,'nemesis',.82);
sample('brig','win',-1,'brig8',.84);
sample('air','chase',1,'brig8',.3,15.15);
const data={metre:T.metre,radius:C.radius/T.metre,dt,scenarios};
const out=path.resolve(process.env.GIANT_OUT||'artifacts/giant-fish');fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'courses.json'),JSON.stringify(data));
