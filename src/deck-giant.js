/* Ember-gill. The captain sets ammunition and issues orders. The gun
 * crews own the firing solution. +x is forward, +z is starboard. */
(function(root){
'use strict';
const T=root.DeckTactics||(typeof require==='function'&&require('./deck-tactics.js'));
const Guns=root.DeckGuns||(typeof require==='function'&&require('./deck-guns.js'));
const C=root.DeckGiantCourse||(typeof require==='function'&&require('./deck-giant-course.js'));
const {abs,min,max,sin,cos,PI,hypot,atan2}=Math;
const sat=t=>max(0,min(1,t)),smooth=t=>(t=sat(t),t*t*(3-2*t)),mix=(a,b,t)=>a+(b-a)*t;
const rounds={
 solid:{key:'Q',name:'实心弹',verb:'重击',speed:604},
 fireball:{key:'W',name:'燃烧弹',verb:'引燃',speed:482},
 chain:{key:'E',name:'链弹',verb:'缠尾',speed:513}
};
const timing={stalk:2.72,pass:5.93,leap:3.84,turn:1.51,rush:2.16,tail:6.13,flinch:2.06,bite:1.67,dive:2.46,
 roll:4.29,window:10,charge:5.2,impact:1.76,sink:4.68,evade:18.1,clear:1.9,founder:10};
const reload=3,choiceSeconds=1.5,required=5,escapeSeconds=timing.evade+timing.clear,chance=.40;
const collisions=[5.8,11.95,timing.evade],broadside=Guns.battery('port').length,minimumStock=(required+2)*broadside;
const firingLine={pass:4.54,rush:.41,tail:4.54},landing=3.09;
const tailTip={x:-516,y:182,z:0};
const tell={pass:'横撞',rush:'扑咬',tail:'甩尾'};
const tip={x:580.5,y:-52.4,z:0};
const wound={x:23,y:57,depth:107,z:51,runway:154,speed:7,angle:12};
const radius=h=>h<0?wound.depth:wound.y;
const combat=new Set(['stalk','pass','leap','turn','rush','tail','flinch','bite','dive']);
const needed=phase=>phase==='tail'?'chain':phase==='rush'||phase==='turn'||phase==='leap'?'solid':'fireball';
// A short water pulse at the broken seam, measured in the same units as
// DeckFlood.ingress. A full bay spills into its immediate neighbours.
// The normal immersion, open holes, list, pumps and crew keep integrating.
const surge={body:1.18,bite:1.18,tail:1.18,pursuit:.32};
function breach(flooding,part,kind){
 const a=flooding.state.water,centre=part.section,volume=surge[kind];
 let remaining=volume;
 for(let r=0;r<a.length&&remaining>1e-8;r++){
  const open=(r?[centre-r,centre+r]:[centre]).filter(i=>i>=0&&i<a.length&&a[i]<1);
  const capacity=open.reduce((m,i)=>m+1-a[i],0),flow=min(remaining,capacity);
  for(const i of open){
   remaining-=flooding.ingress(i,part.side,flow*(1-a[i])/capacity);
  }
 }
 return volume-remaining;
}
function effect(phase,ammo){
 if(phase==='pass'&&ammo==='fireball')return 'burn';
 if(phase==='rush'&&ammo==='solid')return 'repel';
 if(phase==='tail'&&ammo==='chain')return 'snare';
 return 'glance';
}
// Match the actual pivot of the scaled hull in deck-view, including list,
// heave and fore-and-aft trim. The elevated wooden beak is not a weapon.
function shipPoint(s,p,pose={}){
 const [sx,sy,sz]=s.shipScale||[1,1,1],x=(p.x-310)*sx,y=(p.y+50)*sy,z=p.z*sz;
 const {pitch=0,roll=0,heave=-20}=pose,h=sin(pitch)*x+cos(pitch)*y;
 return {x:cos(pitch)*x-sin(pitch)*y,z:sin(roll)*h+cos(roll)*z,y:-50+heave+cos(roll)*h-sin(roll)*z};
}
function bow(s,pose){
 const p=shipPoint(s,tip,pose);
 return {...T.offset(s,p.x,p.z),y:p.y};
}
// Sweep the bronze tip against both halves of the exposed organ. A vessel
// riding low can still strike the submerged lobe. Entry must be from astern
// of the wound's plane, across the fish, after an explicit captain's order.
function contact(s,run,prev,next){
 if(!run?.ordered||s.anchored||s.harborHold||s.shipId==='cutter2'||s.speed<wound.speed||
   cos((s.heading-run.heading)*T.rad)<cos(wound.angle*T.rad))return null;
 const a=T.local(run,prev),b=T.local(run,next);
 if(b.x<=a.x||a.x>=0)return null;
 const x=a.x/wound.x,z=a.z/wound.z,dx=(b.x-a.x)/wound.x,dz=(b.z-a.z)/wound.z;
 const h=prev.y-run.y,dh=next.y-prev.y;
 if(x*x+z*z+(h/radius(h))**2<1-1e-7)return null;
 for(const r of [wound.y,wound.depth]){
  const y=h/r,dy=dh/r;
  const A=dx*dx+dy*dy+dz*dz,B=x*dx+y*dy+z*dz,C=x*x+y*y+z*z-1,D=B*B-A*C;
  if(A<=0||B>=0||D<0)continue;
  const t=(-B-Math.sqrt(D))/A;
  if(t< -1e-7||t>1+1e-7||x+dx*t>0||radius(h+dh*t)!==r)continue;
  return {north:mix(prev.north,next.north,t),east:mix(prev.east,next.east,t),y:mix(prev.y,next.y,t),
   speed:s.speed,heading:s.heading,side:run.flank};
 }
 return null;
}
function clearWater(s,obstacles=root.DeckWorld?.obstacles?.()||[]){
 const drift=max(450,3*max(0,s.speed||0)*T.knot);
 return obstacles.every(rock=>{
  const {x,z}=T.local(s,rock);
  return hypot(x-max(0,min(drift,x)),z)>(rock.r||0)+1060;
 });
}
// Lift a landmark from the fish into ship space. The same ordered rotation
// is used by its three.js root. Only the caudal half bends independently.
function point(p,x,y,z){
 if(p.pitch){
  const fore=x*cos(p.pitch)-y*sin(p.pitch);
  y=x*sin(p.pitch)+y*cos(p.pitch);x=fore;
 }
 const up=cos(p.bank)*y-sin(p.bank)*z,d=sin(p.bank)*y+cos(p.bank)*z;
 return {x:p.x+x*cos(p.angle)-d*sin(p.angle),z:p.z+x*sin(p.angle)+d*cos(p.angle),y:p.y+up};
}
// A travelling squall overlays the existing water mass. Keep the day, route
// weather, wind and the continuous wave phases owned by the sailing systems.
function beginFront(s){
 const a=s.giantWeather;
 return s.giantWeather={age:0,from:{shade:a?.shade||0,rain:a?.rain||0,swell:a?.swell||0},
  shade:a?.shade||0,rain:a?.rain||0,swell:a?.swell||0,decay:null,pressure:0};
}
function retreatFront(a){
 if(!a||a.decay)return;
 a.decay={elapsed:0,shade:a.shade,rain:a.rain,swell:a.swell};
}
function weather(s,dt,pressure=0){
 const a=s.giantWeather;
 if(!a||dt<=0)return;
 a.age+=dt;
 if(a.decay){
  const r=a.decay,t=r.elapsed+=dt;
  a.rain=r.rain*(1-smooth(t/3.8));
  a.shade=r.shade*(1-smooth((t-.6)/6.8));
  a.swell=r.swell*(1-smooth((t-.75)/8.25));
  if(t>=9)delete s.giantWeather;
  return;
 }
 a.pressure+=(pressure-a.pressure)*(1-Math.exp(-dt*1.4));
 const t=a.age,p=a.pressure;
 a.shade=mix(a.from.shade,.76+.14*p+.048*sin(t*.59),smooth(t/4.25));
 a.swell=mix(a.from.swell,.51+.112*p+.05*sin(t*.87-.44),smooth((t-.19)/5.6));
 a.rain=mix(a.from.rain,.30+.17*p+.06*sin(t*.64),smooth((t-1.75)/5.3));
}
function create({motion,modules=[],muzzle,pose=()=>({heave:-20}),stock=()=>160,canUse=()=>true,
 random=Math.random,propulsion=()=>1,steer=()=>{},onWave=()=>{},onPhase=()=>{},onEnd=()=>{},onFire=()=>{},onHit=()=>{},onBite=()=>{},onCall=()=>{}}){
 const s=motion.state,k={active:false,phase:'idle',shots:[],hits:[],bites:[],history:[],calls:[]};
 const active=()=>k.active;
 const duration=()=>k.phase==='dive'?k.diveTime:k.phase==='roll'?k.rollTime:timing[k.phase];
 const left=()=>max(0,(duration()||0)-k.time);
 const pct=()=>sat(k.time/(duration()||1));
 const firing=()=>!k.wasEvading&&combat.has(k.phase)&&k.wins<required;
 const canEvade=()=>k.active&&!k.wasEvading&&(combat.has(k.phase)||['roll','window'].includes(k.phase));
 const battery=()=>Guns.ship.filter(g=>g.side===k.side&&canUse(g));
 function phase(key){
  k.phase=key;k.time=0;k.ready=false;
  if(['impact','clear','founder'].includes(key))retreatFront(k.front);
  if(k.call?.want&&(!firing()||k.call.want!==needed(key)))k.call=null;
  k.history.push({key,at:k.elapsed,side:k.side});onPhase(key,k);
 }
 function call(key,text,duration=2.85,want=null){
  const msg={key,text,at:k.elapsed,until:k.elapsed+duration,want};
  k.call=msg;k.calls.push(msg);onCall(msg,k);
 }
 // The short input allowance is internal. The sailor, rig and highlighted
 // ammunition all reveal the same move together. No separate reaction HUD.
 function warn(){
  const a=k.attack;
  if(!firing()||a?.result!=='closing'||k.ammo===a.ammo||a.locked)return;
  if(k.call?.want===a.ammo)return;
  const text={pass:'船长，横着撞过来了！燃烧弹！',rush:'船长，冲着咱们咬来了！实心弹！',tail:'船长，看那尾巴！快上链弹！'};
  call(a.ammo,text[a.phase],2.16,a.ammo);
 }
 function beginAttack(move){
  const p=rig();
  k.prevPose=p;k.call=k.note=null;
  const duration=move==='rush'?timing.leap+timing.turn+timing.rush:timing[move];
  const a=k.attack={phase:move,side:k.side,at:k.elapsed,contact:k.elapsed+duration,ammo:needed(move),
   lockAt:k.elapsed+choiceSeconds,locked:false,volley:null,result:'closing'};
  k.attacks.push(a);
  phase(move==='rush'?'leap':move);warn();
  if(!k.call)call('incoming',tell[move]+'！递'+rounds[a.ammo].name+'来！',1.84);
 }
 function lock(){
  const a=k.attack;
  if(!a||a.result!=='closing'||a.locked||k.elapsed+1e-8<a.lockAt)return;
  a.selected=k.ammo;a.locked=true;
 }
 function message(text,kind='info',forTime=1.65){k.note={text,kind,until:k.elapsed+forTime};}
 function start({practice=false,side=-1,ammo='solid'}={}){
  if(k.active||s.shipId==='cutter2'||s.anchored||s.harborHold||s.docked)return false;
  Object.assign(k,{active:true,practice,wins:0,burned:0,snared:0,nextMove:'pass',deck:['rush','tail'],response:null,side:side>0?1:-1,elapsed:0,cooldown:reload,spent:0,volleys:[],contacts:[],reloads:[],attack:null,attacks:[],
   ammo:Object.hasOwn(rounds,ammo)?ammo:'solid',hits:[],shots:[],bites:[],history:[],calls:[],call:null,ready:false,
   note:null,run:null,stopped:0,round:1,result:null,lastFire:null,
   lastBite:null,flooding:0,patients:0,jawTarget:null,prevPose:null,reason:'',misses:0,sailOrder:s.targetSail,evaded:0,
   travelAtStart:s.travel,distanceAtStart:s.distance,wasEvading:false,collisions:0,evadeStart:null,chase:null,hurt:0,backtrack:false,shock:null,cameraYaw:0,cameraSlip:0,landings:[]});
  motion.setSail(.5);
  k.front=beginFront(s);
  waves.length=0;k.pulsePhase=0;k.lastTail=-1;k.spine=[];k.trace=[];k.bend=Array(9).fill(0);
  prepare('pass');
  phase('stalk');sea();call('sight','船长，船尾那座山……是巨鲨！',2.33);return true;
 }
 function finish(result){
  if(result!=='defeated')motion.setSail(k.sailOrder);
  delete s.giantWake;
  retreatFront(k.front);
  k.result=result;k.active=false;k.shots.length=0;k.call=null;phase('idle');onEnd(result,k);
 }
 function natural(available,passage,ammo){
  const chart=passage?.state,leg=chart?.leg;
  if(!available||k.active||!leg||leg.danger<1||leg.kraken||leg.krakenSeen||leg.giantSeen||
   s.docked||s.fteActive||s.anchored||s.speed<1||s.shipId==='cutter2'||stock()<minimumStock)return false;
  // Use the island pair, not the order number: changing the target or
  // stopping at a dive or fishery does not advance the voyage.
  const stage=passage.active?.()?.to?.stage??leg.danger;
  if(stage===1&&!leg.back)return false;
  const t=passage.progress();
  if(t<.19||t>.72||root.DeckWorld?.inHarbor(s)||!clearWater(s))return false;
  // An older save may have met a shark on the first crossing. A new
  // second-stage destination still gets its encounter at the first safe
  // opportunity. Subsequent passages retain the existing single draw.
  if(leg.giant==null){
   const second=stage===2&&!leg.back&&!chart.visits?.[leg.to];
   leg.giant=second||(!chart.giantMet&&leg.danger>=2&&leg.danger<=4)||random()<chance;
  }
  if(!leg.giant||!start({side:leg.back?1:-1,ammo}))return false;
  leg.giantSeen=true;chart.giantMet=true;k.metAt=t;return true;
 }
 function shipPose(base=pose()){
  if(!k.active)return base;
  let pitch=0,roll=0,heave=0;
  if(k.shock?.first!=null){
   const t=k.elapsed-k.shock.first,v=sin(6.9*t)*Math.exp(-1.98*t);
   roll+=k.shock.side*.24*v;pitch+=.053*v;heave+=20*v;
  }
  const recoil=k.lastFire?k.elapsed-k.lastFire.at:9;
  if(recoil<.91){
   const kick=sin(10*recoil)*Math.exp(-4.75*recoil)*k.lastFire.count/broadside;
   roll-=k.lastFire.side*.049*kick;heave-=3.8*kick;
  }
  if(k.lastBite&&k.elapsed-k.lastBite.at<1.63){
   const t=k.elapsed-k.lastBite.at,v=sin(7*t)*Math.exp(-3.1*t);
   roll+=.255*k.lastBite.side*v;heave-=19*v;pitch+=.044*v;
  }
  if(k.phase==='charge'){
   pitch=-.014*sin(PI*sat((k.time-.18)/2.9));
  }else if(k.phase==='impact'){
   const t=k.time,a=Math.exp(-2.6*t);
   pitch=.057*a*sin(10*t);roll=.048*k.side*a*sin(13*t);heave=-13*a*sin(9*t);
  }
  return {...base,pitch:(base.pitch||0)+pitch,roll:(base.roll||0)+roll,heave:(base.heave??-20)+heave};
 }
 // Anchor every final run to the planking. Backtrack from the actual
 // contact landmark to build a lead-in with a finite turning radius.
 const shoulder={x:169,y:13,z:90};
 const windup=436;
 const speeds={pass:68,rush:windup/landing,tail:65};
 function plank(level=false){
  return k.jawTarget?shipPoint(s,k.jawTarget,level?{}:shipPose()):{x:0,y:-72,z:k.side*52};
 }
 function against(q,angle,bank,x,y,z){
  const p={x:0,y:0,z:0,angle,bank,pitch:0},v=point(p,x,y,z);
  return {...p,x:q.x-v.x,y:q.y-v.y,z:q.z-v.z};
 }
 function prepare(move,direction=1){
  k.direction=direction;
  k.jawTarget=panel(move==='pass'?310+direction*150:304);
  const j=k.side,q=plank(true),f=direction*j;
  if(move==='pass'){
   const end=against(q,(direction<0?j*PI:0)-f*.62,0,shoulder.x,shoulder.y,-f*shoulder.z);
   k.track=C.approach(end,[C.straight(203),C.bend(-f,485,.62),C.straight(130)]);
  }else if(move==='rush'){
   const end=against(q,-j*PI/2,0,227,8,0);
   k.track=C.approach(end,[C.straight(windup),C.bend(-f,428,PI/2-.2),C.straight(158)]);
  }else{
   const end=against(q,j*.53,-j*1.33,tailTip.x,tailTip.y,0);
   k.track=C.approach(end,[C.bend(j,582,.86)]);
  }
 }
 // Only correct for the small difference between the selected plank
 // at rest and its instantaneous trim as the hull pitches and lists.
 function settle(p,amount){
  if(amount<=0)return p;
  const q=plank(),r=plank(true);
  p.x+=(q.x-r.x)*amount;p.z+=(q.z-r.z)*amount;p.y+=(q.y-r.y)*amount;
  return p;
 }
 function passPose(t){
  const u=sat(t/timing.pass),j=k.side;
  const p=C.travel(k.track,t,timing.pass,speeds.pass,164),snug=smooth((u-.74)/.26);
  p.y=mix(-48+9*sin(5.8*u)+18*sin(PI*u),plank(true).y-shoulder.y,snug);
  p.jaw=.21+.19*sin(PI*u);p.pitch=0;p.bank=k.direction*j*(.12+.36*smooth((u-.35)/.44))*(1-snug);
  return settle(p,snug);
 }
 function attitude(a,b,t){
  const p={};for(const key of ['y','bank','jaw','pitch'])p[key]=mix(a[key]||0,b[key]||0,t);
  return p;
 }
 function lunge(t){
  if(t<=landing)return C.sample(k.track,t*speeds.rush);
  const span=timing.leap+timing.turn+timing.rush-landing,u=sat((t-landing)/span);
  const a=speeds.rush*span;
  return C.sample(k.track,windup+a*u+(k.track.length-windup-a)*u**3);
 }
 function rushPose(t){
  const u=sat(t/timing.rush),leap=sin(PI*u),snug=smooth((u-.7)/.3);
  return settle({...lunge(t+timing.leap+timing.turn),y:mix(-41,plank(true).y-8,snug)+15*leap,
   pitch:.30*leap,bank:0,jaw:.68+.32*smooth(u*2)},snug);
 }
 function tailPose(t){
  const j=k.side,u=sat(t/timing.tail),wind=smooth((u-.18)/.52),swing=smooth((u-.745)/.255);
  const p=C.travel(k.track,t,timing.tail,speeds.tail,121);
  // The shark swims a wide outward arc, exposing its full tail before
  // the bank swings the upper lobe into the waterline.
  const end=against(plank(true),j*.53,-j*1.33,tailTip.x,tailTip.y,0);
  p.y=mix(-46+29*wind+8*sin(PI*u),end.y,swing);
  p.pitch=-.219*wind*(1-swing);p.bank=mix(-j*(.08+.4*wind),end.bank,swing);
  p.jaw=.26+.11*wind+.04*swing;
  return settle(p,swing);
 }
 function setPose(move){
  if(move==='tail')return tailPose(0);
  if(move==='rush')return {...lunge(0),y:-54,pitch:0,bank:k.side*.12,jaw:.34};
  return passPose(0);
 }
 function responsePose(t){
  const a=k.response,p={...a.p},j=k.side,win=a.blocked;
  const u=sat(t/(win?timing.flinch:timing.bite));
  const drift=t*Math.exp(-t/(win?.23:.058))*(1-smooth((u-.58)/.42));
  const thrust=smooth((u-.035)/.82),bend=sin(PI*smooth(u/.94));
  const kick=sin(PI*smooth(u/.68)),settle=smooth((u-.48)/.52);
  // Momentum carries the shark forward briefly. A check recoils along
  // the same tangent. The bank, not an in-place yaw, sells the hit.
  const retreat=a.phase==='tail'?68:win?-61:-83;
  Object.assign(p,C.step(p,drift*a.speed+retreat*thrust));
  for(const v of ['y','pitch','jaw','bank'])p[v]=(p[v]||0)+drift*a.velocity[v];
  if(a.phase==='pass'){
   p.y+=(win?43:13)*kick-72*settle;p.bank+=j*((win?-.67:.3)*bend-.14*thrust);
   p.pitch+=.12*bend-.17*settle;
  }else if(a.phase==='rush'){
   p.y+=(win?68:17)*kick-82*settle;p.bank+=j*(win?.43:.27)*bend;
   p.pitch+=(win?.28:.12)*kick-.21*settle;
  }else{
   p.y+=24*kick-72*settle;
   p.bank+=j*((win?.42:.78)*thrust+.18*bend);p.pitch+=.18*thrust-.076*kick;
  }
  p.jaw=mix(p.jaw,.18+.16*settle,smooth((u-.06)/.49))+.12*kick;
  return p;
 }
 function exposedPose(){
  const r=k.run,v=T.local(s,r);
  const a=r.flank*PI/2+(r.heading-s.heading)*T.rad,bank=-r.flank*.41;
  const axis={x:0,y:0,z:0,angle:a,bank},spot=point(axis,0,0,r.flank*111);
  return {...axis,x:v.x-spot.x,y:r.y-spot.y,z:v.z-spot.z,jaw:.49+.075*sin(4*k.elapsed)};
 }
 // A wide turn should still read on the surface. Only dive deeply
 // where the shoulder or the trailing back has to pass below the keel.
 function clearance(p){
  let gap=Infinity;
  const c=cos(p.angle),d=sin(p.angle);
  for(let a=-352;a<=208;a+=80){
   const x=max(0,abs(p.x+a*c)-237),z=max(0,abs(p.z+a*d)-57);
   gap=min(gap,x*x+z*z);
  }
  return smooth((273-Math.sqrt(gap))/193);
 }
 function rig(ahead=0){
  const t=k.time+ahead,j=k.side,phase=k.phase;
  const u=sat(t/(duration()||1)),e=smooth(u);
  if(phase==='stalk'){
   const p=passPose(0);
   return {...p,...C.step(p,(-83+7.5*u+7.5)*timing.stalk*(1-u)),y:p.y-380*(1-smooth((u-.23)/.77))};
  }
  if(phase==='pass')return passPose(t);
  if(phase==='tail')return tailPose(t);
  if(phase==='leap'){
   // A short wind-up, powerful tail beat, ballistic arc and bow-first
   // re-entry. At the apex both tail lobes clear the surface.
   const fly=sat((t-.39)/(landing-.39)),a=PI*fly,crest=4*fly*(1-fly);
   const launch=sin(PI*sat(t/.78)),land=sat((t-landing)/(timing.leap-landing));
   const prior=k.prevPose;
   return {...lunge(t),y:mix(prior.y,-34,e)+268*crest-33*launch-112*sin(PI*.71*land),
    bank:mix(prior.bank,j*.17,e)+j*(.54*crest+.31*sin(PI*land)),
    pitch:(prior.pitch||0)*(1-e)+.61*sin(2*a)+.2*launch-.18*land,
    jaw:mix(prior.jaw,.28,e)+.68*sin(a)+.22*land};
  }
  if(phase==='turn'){
   const p=attitude(k.prevPose,rushPose(0),e);p.y-=31*sin(PI*u);
   return {...lunge(timing.leap+t),...p};
  }
  if(phase==='rush')return rushPose(t);
  if(phase==='bite'||phase==='flinch')return responsePose(t);
  if(phase==='dive'){
   const p=attitude(k.prevPose,k.nextPose,e),dip=sin(PI*u)**2;
   const q=C.travel(k.returnTrack,t,k.diveTime,0,speeds[k.nextMove]);
   const deep=smooth(u/.24)*smooth((1-u)/.26);
   p.y=mix(p.y,-119-247*clearance(q)-14*sin(3*PI*u),deep);
   p.bank+=j*.26*dip;p.pitch-=.14*sin(2*PI*u)*dip;
   return {...q,...p};
  }
  if(phase==='evade')return chasePose(t);
  if(phase==='clear'||phase==='founder'){
   const p=k.prevPose,w=phase==='clear'?u:sat(t/4.5);
   return {...p,...C.step(p,487*w,j/452),y:p.y-418*smooth(w/.81),
    jaw:mix(p.jaw,.15,smooth(w)),pitch:(p.pitch||0)-.35*sin(PI*w)};
  }
  if(phase==='roll'){
   const p=attitude(k.prevPose,exposedPose(),e);
   const q=C.travel(k.rollTrack,t,k.rollTime,0,0);
   p.bank+=j*.65*sin(PI*u);p.y+=48*sin(PI*u)-257*clearance(q)*sin(PI*sat(u/.72))**2;
   return {...q,...p};
  }
  if(k.run){
   const p=exposedPose();
   if(phase==='impact'||phase==='sink'){
    const a=phase==='impact'?t:t+timing.impact;
    // Keep the collision plane fixed in the water. The beak deflects
    // the forebody, the heavier tail swings outboard and the bow sails on.
    const shove=1-Math.exp(-1.53*a),flip=smooth(a/1.98),drop=smooth((a-1.71)/3.42);
    const r=k.run,yaw=(r.heading-s.heading)*T.rad;
    const dx=48*(1-Math.exp(-4*a))+17*shove,dz=-r.flank*(328*shove+54*flip);
    p.x+=dx*cos(yaw)-dz*sin(yaw);p.z+=dx*sin(yaw)+dz*cos(yaw);
    p.y+=83*sin(PI*sat(a/1.72))-492*drop;
    p.bank-=r.flank*(.78*shove+1.2*flip);p.angle-=r.flank*(.59*shove+.38*flip);
    p.pitch=.13*sin(PI*sat(a/2.25))-.24*drop;
    p.jaw=.49+.47*sin(PI*flip)-.42*drop;
   }
   return p;
  }
  return k.prevPose||{x:0,y:-680,z:0,angle:0,bank:0,jaw:0};
 }
 // One moving collision envelope for the whole animal. No selectable
 // locations and no independent left/right health or damage multipliers.
 function intercept(ahead=0,station=310){
  const p=rig(ahead),offset=station-310;
  // Spread the four impacts across one continuous silhouette. No gun
  // aims through the deck or rotates past its own gunport.
  if(k.phase==='pass')return point(p,87+k.direction*.68*offset,37,-k.direction*k.side*(109-abs(offset)*.106));
  if(k.phase==='rush')return point(p,178-abs(offset)*.16,46,k.side*offset*.61);
  if(k.phase==='tail')return point(p,-336+offset*.15,12,-k.side*17);
  return null;
 }
 function rifleTarget(){
  const p=firing()&&intercept();
  return p&&p.y>-60?p:null;
 }
 function selectAmmo(ammo){
  if(!Object.hasOwn(rounds,ammo)||!firing())return false;
  if(k.ammo===ammo)return true;
  lock();
  if(k.attack?.result==='closing'&&k.attack.locked){
   message('本轮已定弹','warn',.84);return false;
  }
  k.reloads.push({at:k.elapsed,from:k.ammo,to:ammo,remaining:k.cooldown});
  k.cooldown=reload;k.ammo=ammo;k.note=null;
  if(k.call?.want===ammo)k.call=null;
  message('装填'+rounds[ammo].name,'info',1.14);warn();
  return true;
 }
 function solution(ammo=k.ammo){
  if(!firingLine[k.phase]||!rounds[ammo])return [];
  const volley=[];
  for(const g of battery()){
   const m=muzzle(g),start=T.offset(s,m.x-310,m.z);
   let dt=.42,q,end,dx,dz;
   for(let i=0;i<6;i++){
    q=intercept(dt,g.x);
    const deg=(s.turnRate||0)*dt;
    const centre=T.offset({...s,heading:s.heading+deg*.5},T.knot*s.speed*dt,0);
    end=T.offset({...centre,heading:s.heading+deg},q.x,q.z);
    const r=T.local({...start,heading:s.heading},end);dx=r.x;dz=r.z;
    dt=hypot(dx,dz,q.y-m.y)/rounds[ammo].speed;
   }
   const angle=atan2(abs(dx),k.side*dz)/T.rad;
   if(angle>42||k.side*dz<12||dt>left()-.04||abs(q.y-m.y)>hypot(dx,dz)*.77)return [];
   volley.push({start,end,gun:g.key,station:g.x,angle,duration:dt,y:q.y,y0:m.y,ammo,
    age:0,lift:max(2.1,12.9*dt*dt),phase:k.phase,side:k.side});
  }
  return volley;
 }
 function shoot(){
  if(!firing()||k.cooldown>1e-6||k.shots.length||!firingLine[k.phase]||
   k.time+1e-7<firingLine[k.phase]||!k.attack?.locked||k.attack.volley!=null||k.attack.result!=='closing')return;
  const group=solution(k.attack.selected);
  if(!group.length)return;
  if(stock()<group.length){message('不足一轮，可避战','warn');return;}
  // One attack offers one shot. A wrong or missed volley commits its
  // ammunition and cannot be replaced by a second try on the same run.
  const v={id:k.volleys.length+1,at:k.elapsed,phase:k.phase,side:k.side,ammo:k.ammo,
   count:group.length,guns:group.map(q=>q.gun),start:group[0].start,landed:[]};
  k.attack.volley=v.id;k.attack.shotAt=k.elapsed;
  k.lastFire=v;k.volleys.push(v);k.cooldown=reload;k.note=null;
  if(k.call?.want)k.call=null;
  for(const q of group){
   q.id=++k.spent;q.at=k.elapsed;q.volley=v.id;k.shots.push(q);
   onFire(Guns.ship.find(g=>g.key===q.gun),q);
  }
 }
 function dive(change=k.attack?.phase==='rush'){
  k.prevPose=rig();k.oldSide=k.side;
  // A submerged crossing gives the helmsman time to see the next swing.
  if(change)k.side=-k.side;
  k.round++;k.run=null;k.call=null;
  if(!k.deck.length){
   const previous=k.attack?.phase;
   const initial=['pass','rush','tail'].filter(q=>q!==previous);
   if(random()>.5)initial.reverse();
   k.deck=[...initial,previous];
  }
  k.nextMove=k.wins>=required?'pass':k.deck.shift();
  // A school of possible entries, all tangent to the next attack.
  // Prefer a clean pass under the keel to a gratuitous lap of the ship.
  let best;
  for(const side of [k.side,-k.side])for(const direction of k.nextMove==='tail'?[1]:[1,-1]){
   k.side=side;prepare(k.nextMove,direction);
   const pose=setPose(k.nextMove),path=C.join(k.prevPose,pose,C.radius);
   const cost=path.length+(side===k.oldSide&&change?190:0);
   if(!best||cost<best.cost)best={side,direction,pose,path,cost};
  }
  k.side=best.side;prepare(k.nextMove,best.direction);
  k.nextPose=best.pose;k.returnTrack=best.path;
  k.diveTime=max(timing.dive,k.returnTrack.length/414);
  phase('dive');
 }
 function react(blocked,kind){
  const p=rig(),old=rig(-.03);
  const velocity={};for(const v of ['x','y','z','angle','bank','jaw','pitch'])velocity[v]=((p[v]||0)-(old[v]||0))/.03;
  k.prevPose=p;k.response={p,velocity,speed:hypot(velocity.x,velocity.z),at:k.elapsed,phase:k.attack.phase,blocked,kind};
  if(!blocked)strikeHull(kind);
  k.call=null;phase(blocked?'flinch':'bite');
 }
 function stageRam(){
  k.prevPose=rig();
  const start=bow(s,shipPose());
  k.run={...T.offset({...start,heading:s.heading},wound.runway+wound.x,0),
    y:-69,heading:s.heading,flank:-k.side,ordered:false,hit:null,approach:0,approachSpeed:s.speed};
  k.rollTrack=C.join(k.prevPose,exposedPose());
  // Either flank can be presented to the bow. Approach across the
  // shorter arc, without changing which side the camera is following.
  k.run.flank=k.side;
  const other=C.join(k.prevPose,exposedPose());
  if(other.length+44<k.rollTrack.length)k.rollTrack=other;
  else k.run.flank=-k.side;
  k.rollTime=max(timing.roll,k.rollTrack.length/318);
  k.call=null;phase('roll');
 }
 function impact(q){
  const p=intercept(0,q.station),at=Guns.point(q,q.duration),loc=T.local(s,at);
  const error=p?hypot(p.x-loc.x,p.z-loc.z,p.y-at.y):Infinity;
  const kind=p&&q.phase===k.phase&&error<=66?effect(q.phase,q.ammo):'miss';
  const strike={id:q.id,volley:q.volley,at:k.elapsed,point:at,error,ammo:q.ammo,phase:q.phase,side:q.side,direction:k.direction,kind,gun:q.gun};
  const v=k.volleys[q.volley-1];v.landed.push(strike);k.contacts.push(strike);
  if(v.landed.length<v.count)return;
  const landed=v.landed.filter(h=>h.kind!=='miss'),h=landed[0]||strike,outcome=h.kind;
  // Each physical projectile has its own contact. A single broadside can
  // cause only one burn, one interruption or one request to change shot.
  const hit={...h,at:k.elapsed,id:v.id,count:v.count,connected:landed.length,
   error:max(...v.landed.map(b=>b.error))};
  k.hits.push(hit);onHit(hit);pulse(loc,outcome==='repel'?19:10,120,18);
  if(!firing())return;
  k.attack.impact=k.elapsed;k.attack.outcome=outcome;
  if(['burn','repel','snare'].includes(outcome)){
   k.attack.result='interrupted';k.wins++;
   if(outcome==='burn')k.burned++;
   if(outcome==='repel')k.stopped++;
   if(outcome==='snare')k.snared++;
   message({burn:'燃烧弹逼退横撞！',repel:'实心弹打断扑咬！',snare:'链弹缠住了尾鳍！'}[outcome],'good',timing.flinch);
   react(true,outcome);return;
  }
  message('没拦住，抓紧！','warn');
 }
 function ram(){
  if(k.phase!=='window'||s.anchored||s.harborHold||s.shipId==='cutter2'||k.flooding>=1)return false;
  const r=k.run;
  r.ordered=true;r.departure={north:s.north,east:s.east,heading:r.heading};motion.setSail(1);
  r.bow=bow(s,shipPose());r.launch=s.speed;k.note=k.call=null;phase('charge');return true;
 }
 function panel(x){
  return modules.filter(m=>m.side===k.side&&m.band===2).reduce((a,b)=>!a||abs(b.x-x)<abs(a.x-x)?b:a,null);
 }
 function strikeHull(kind){
  const m=k.jawTarget,v=rig(),q=kind==='body'?point(v,shoulder.x,shoulder.y,-k.side*k.direction*shoulder.z):kind==='tail'?point(v,tailTip.x,tailTip.y,0):point(v,227,8,0);
  if(kind!=='pursuit'&&k.attack){
   k.attack.result='hit';k.attack.struckAt=k.elapsed;
  }
  const hit={side:k.side,at:k.elapsed,kind,module:m?.id,section:m?.section,x:m?.x??310,z:m?.z??k.side*52,
   y:m?.y??-49,point:q,elapsedChase:kind==='pursuit'?k.evaded:undefined};
  const contact=m?shipPoint(s,m,shipPose()):q;
  hit.error=hypot(contact.x-q.x,contact.y-q.y,contact.z-q.z);
  k.bites.push(hit);k.lastBite=hit;
  if(m)onBite(m,hit);
  if(hit.casualty!=null)k.hurt++;
  if(kind==='pursuit')k.collisions++;
  const name=hit.name?hit.name+'受伤':'船舱进水';
  message((kind==='pursuit'?'追撞':kind==='body'?'横撞破舱':kind==='tail'?'甩尾破舱':'扑咬破舱')+' · '+name,'warn',2.46);
  pulse(q,kind==='pursuit'?32:24,176,54);
  onWave('strike',hit);
 }
 function chaseLeg(from){
  const a=k.chase={from,start:k.evaded,end:collisions[k.collisions],side:k.side};
  // Reuse a committed airborne attack: finish the landing, then continue
  // through the turn. Never attempt a whole circle in the time left.
  let best;
  for(const side of [a.side,-a.side]){
   k.side=side;k.jawTarget=panel([226,304,382][k.collisions]);
   const q=plank(true);
   for(const angle of [1.05,1.31,PI/2,1.84,2.09]){
    const end=against(q,-side*angle,0,227,8,0);
    for(const lead of [168,46]){
     const entry=C.step(end,-lead),turn=C.join(from,entry);
     const route=C.path(from,[...turn.legs,C.straight(lead)]);
     const cost=route.length+(lead<100?100:0)+(a.side!==side?100:0);
     if(!best||cost<best.cost)best={route,side,cost};
    }
   }
  }
  k.side=best.side;k.jawTarget=panel([226,304,382][k.collisions]);
  a.route=best.route;a.duration=a.end-a.start;
  a.v0=min(257,a.route.length/a.duration);
  a.v1=min(257,1.7*a.route.length/a.duration);
 }
 function chasePose(t){
  const a=k.chase,j=k.side,u=sat((t-a.start)/a.duration);
  const p=C.travel(a.route,t-a.start,a.duration,a.v0,a.v1);
  const drive=sat((u-.63)/.37),dip=sin(PI*sat(u/.64))*smooth((a.route.length-520)/560);
  const deep=smooth(u/.52),charge=smooth(drive);
  p.y=mix(mix(a.from.y,-54,deep),plank(true).y-8,charge)-(62+249*clearance(p))*dip+49*sin(PI*drive);
  p.pitch=(a.from.pitch||0)*(1-deep)+.16*sin(PI*drive)-.31*sin(PI*sat(u/.35));
  p.bank=a.from.bank*(1-deep)+j*.38*dip;p.jaw=mix(mix(a.from.jaw,.33,deep),.74,charge)+.23*sin(PI*drive);
  return settle(p,charge);
 }
 function pursue(){
  const from=rig();
  k.prevPose=from;k.run=null;chaseLeg(from);phase('evade');k.time=k.evaded;
 }
 function evade(){
  if(!canEvade())return false;
  k.note=k.call=null;k.evaded=0;k.wasEvading=true;k.evadeStart=k.elapsed;
  motion.setSail(1);
  // A full-sail order never cancels a leap in mid-air or its landing wave.
  if(k.attack?.result==='closing')k.attack.result='evaded';
  if(k.phase!=='leap')pursue();
  call('pursuit','追上来了！船长，抓牢，要撞了！');return true;
 }
 function overwhelm(){
  if(!k.active||['founder','lost'].includes(k.phase)||k.run?.hit)return false;
  k.reason='船舱进水失控';k.prevPose=rig();k.shots.length=0;k.call=k.note=null;k.run=null;
  phase('founder');motion.setSail(0);return true;
 }
 function sunk(){
  if(k.phase!=='founder')return false;
  k.prevPose=rig();k.result='sunk';phase('lost');onEnd('sunk',k);return true;
 }
 // Wave fronts are left at the original contact in chart coordinates.
 // Once the ship has passed them they must never slide along with it.
 const waves=[];
 function pulse(p,power,rate=137,reach=0){
  waves.unshift({...T.offset(s,p.x,p.z),at:k.elapsed,power,rate,reach});
  if(waves.length>7)waves.pop();
 }
 function land(p){
  // The leading crest travels from the point of entry, not from the
  // ship. Record the impact once, even across a change of camera or order.
  const q=point(p,38,0,0),pt=T.offset(s,q.x,q.z);
  const a={...pt,heading:s.heading,course:p.angle,at:k.elapsed,side:k.side,r:78,rate:220,power:45,
    first:null,slip:0,yaw:0,deflection:0};
  k.shock=a;k.landings.push(a);
  pulse(q,a.power,a.rate,a.r);
  pulse(q,-13,178,43);
  pulse(point(p,-153,0,0),25,181,42);
  onWave('land',a);
 }
 function push(){
  const a=k.shock;
  if(!a)return;
  const age=k.elapsed-a.at,r=a.r+age*a.rate;
  if(a.first===null){
   const l=T.local(s,a),gap=hypot(l.x-max(-195,min(195,l.x)),max(0,abs(l.z)-51));
   if(r+1e-6<gap)return;
   a.first=k.elapsed;a.startHeading=s.heading;
   // The vessel is pushed away from the struck side. Small ships yield
   // more to the broadside wave than the flagship.
   const scale=s.shipId==='brig8'?1.19:1;
   a.dz=-a.side*71*scale;
   a.angle=-a.side*max(5,min(9,5+l.x/55))*scale;
   onWave('hull',a);
  }
  const t=k.elapsed-a.first,fall=1-smooth((t-.87)/1.37);
  const f=smooth(t/1.05)+.13*sin(PI*sat(t/.96));
  const dz=a.dz*f-a.slip,turn=a.angle*f-a.yaw;
  const pos=T.offset({...s,heading:a.heading},0,dz);
  const dn=pos.north-s.north,de=pos.east-s.east;
  // Shift the navigational position and the travelling wave coordinate
  // frame together. Do not falsely count lateral movement as progress.
  s.north=pos.north;s.east=pos.east;
  const wind=s.windTurn||0;
  s.waveX+=dn*cos(wind)+de*sin(wind);s.waveZ+=de*cos(wind)-dn*sin(wind);
  s.heading=(s.heading+turn+360)%360;
  a.yaw+=turn;a.slip+=dz;a.deflection=max(a.deflection,abs(((s.heading-a.startHeading+540)%360)-180));
  k.cameraYaw=a.yaw*T.rad*fall;k.cameraSlip=a.slip*fall;
  if(abs(dz)>.00001||abs(turn)>.00001)onWave('push',a);
  if(t>2.29){k.shock=null;k.cameraSlip=k.cameraYaw=0;}
 }
 // Keep a short spatial history. The tail follows headings reached by
 // the shoulders earlier, so even a join between two arcs bends smoothly.
 function trail(p,strength,dt){
  const h=k.spine,old=h[0],dist=old?hypot(p.x-old.x,p.z-old.z):0;
  if(!old||dist>=7){
   h.unshift({x:p.x,z:p.z,angle:p.angle,along:(old?.along||0)+dist});
   while(h.length>2&&h.at(-1).along<h[0].along-506)h.pop();
  }
  const along=old?old.along+dist:0;
  let i=0;
  for(let n=1;n<k.bend.length;n++){
   const f=n/8,goal=along-448*f;
   while(i<h.length-2&&h[i+1].along>goal)i++;
   const a=h[i],b=h[i+1]||a;
   const past=a.angle+C.wrap(b.angle-a.angle)*sat((a.along-goal)/max(.01,a.along-b.along));
   const turn=C.wrap(past-p.angle);
   const desired=max(-1.16,min(1.16,turn))*(.58+.34*smooth(f));
   k.bend[n]+=(desired-k.bend[n])*(1-Math.exp(-dt*9));
  }
  // This second history is left behind in chart coordinates. Residual
  // foam must not rotate with either the shark or a yawing vessel.
  const previous=k.trace.at(-1);
  if(!previous||k.elapsed-previous.at>=.052){
   k.trace.push({...T.offset(s,p.x,p.z),angle:p.angle+s.heading*T.rad,at:k.elapsed,strength});
  }
  while(k.trace.length&&k.elapsed-k.trace[0].at>3.5)k.trace.shift();
 }
 function sea(dt=0){
  if(!k.active){delete s.giantWake;return;}
  const p=rig(),ph=k.phase,near=smooth((p.y+356)/292),beat=k.elapsed*3.51;
  const fade=ph==='stalk'?smooth((k.time-.67)/1.62):ph==='sink'?1-smooth((k.time-.82)/1.82):ph==='clear'||ph==='founder'?1-smooth(k.time/timing[ph]):1;
  const airborne=ph==='leap'?1-smooth((p.y-32)/118):1;
  const drive=ph==='tail'?1+.65*smooth((pct()-.59)/.4):ph==='flinch'?1.3-.74*pct():ph==='pass'?1+.54*pct():ph==='leap'?1.78*airborne:ph==='rush'?1.55:ph==='turn'?1.33:ph==='roll'?1.45:ph==='evade'?1.42:
   ph==='window'||ph==='charge'?.35:ph==='sink'?.27:1;
  const pulseAt={leap:.14,stalk:1.45,dive:.23,turn:.33,roll:1.85,rush:.82,tail:1.37,flinch:.38,impact:0,sink:.61};
  if(k.time>=pulseAt[ph]&&k.pulsePhase!==k.history.length){
   k.pulsePhase=k.history.length;
   const shock=ph==='impact',snout=ph==='rush'||ph==='bite'||ph==='stalk';
   const q=shock?T.local(s,k.run.hit):point(p,snout?209:ph==='tail'?-328:ph==='dive'?-148:0,0,0);
   pulse(q,shock?33:ph==='bite'?25:ph==='roll'||ph==='sink'?23:15,shock?182:132,shock?27:70);
  }
  if(near*airborne>.46&&ph!=='leap'&&ph!=='tail'&&sin(beat-3.58)*sin(beat-3.58)>.91&&k.elapsed-k.lastTail>.62){
   k.lastTail=k.elapsed;
   pulse(point(p,-357,0,-92*sin(beat-2.17)),7*drive,96,26);
  }
  trail(p,fade*airborne*smooth((p.y+434)/328)*min(1.4,drive),dt);
  const curve=-(.4*k.bend[4]+.6*k.bend[8])*236;
  s.giantWake={curve,x:p.x,z:p.z,c:cos(p.angle),s:sin(p.angle),strength:drive*near*fade,
   swing:-90*sin(beat-2.17),time:k.elapsed,swim:near,
   rings:waves.filter(w=>k.elapsed-w.at<(w.power>=23?5.5:3.3)).map(w=>{
    const pt=T.local(s,w),age=k.elapsed-w.at;
    return {x:pt.x,z:pt.z,r:w.reach+age*w.rate,a:fade*w.power*(1-smooth(age/(w.power>=23?5.5:3.3)))*smooth(age/.09)};
   })};
 }
 function tick(dt){
  const move=k.phase==='charge',after=k.phase==='impact',matching=k.phase==='roll'||k.phase==='window';
  let speed;
  const through=k.run?.hit&&k.elapsed-k.run.hit.elapsed;
  if((!k.run||through>1.32)&&k.phase!=='founder')steer(dt,k);
  if(move)speed=mix(k.run.launch,13,smooth((k.time+dt-.24)/1.86));
  // A brief speed loss absorbs the hit. Release speed back to the sail,
  // wind and damage simulation immediately afterwards, with no zero frame.
  else if(after&&k.time<.42)speed=k.run.hit.speed*(1-.13*smooth((k.time+dt)/.37));
  else if(matching)speed=k.phase==='window'?.55:mix(k.run.approachSpeed,.55,smooth((k.time+dt)/k.rollTime));
  else if(k.phase==='founder')speed=0;
  const pressing=['leap','rush','turn','bite','evade'].includes(k.phase)?1:k.phase==='pass'||k.phase==='tail'?pct():.18;
  weather(s,dt,pressing);
  const n=s.north,e=s.east;
  motion.update(dt,propulsion(),null,speed);
  if(matching){
   // The stunned shark drifts with the boat. Once ordered, the collision
   // plane is fixed at the waterline and no longer follows the ship.
   k.run.north+=s.north-n;k.run.east+=s.east-e;
  }
  k.elapsed+=dt;k.time+=dt;k.cooldown=max(0,k.cooldown-dt);
  if(k.wasEvading&&k.phase!=='founder')k.evaded=min(escapeSeconds,k.elapsed-k.evadeStart);
  lock();if(k.call&&k.elapsed>=k.call.until)k.call=null;
  if(k.phase==='leap'&&k.time+1e-7>=landing&&k.time-dt<landing-1e-7)land(rig());
  if(k.shock)push();
  for(let i=k.shots.length-1;i>=0;i--){
   const q=k.shots[i];q.age+=dt;if(q.age+1e-7<q.duration)continue;
   k.shots.splice(i,1);impact(q);
  }
  if(k.phase==='founder')return;
  if(k.run?.hit){
   const age=k.elapsed-k.run.hit.elapsed;
   if(age>=.54&&!k.run.celebrating){
    k.run.celebrating=true;call('victory','船长！咱们真把它打趴了！',1.48);
   }
   if(age>=1.98&&!k.run.cheered){
    k.run.cheered=true;call('cheer','赢啦！都还在吧？',1.84);
   }
   if(age>=3.86&&!k.run.resumed){
    k.run.resumed=true;call('onward','船长，路让出来了。满帆走！',2.49);
   }
  }
  if(k.phase==='evade'){
   if(k.evaded+1e-7>=k.chase.end){
    const last=rig();
    strikeHull('pursuit');
    if(k.collisions===collisions.length){
     k.prevPose=last;k.reason='承受三次追撞，满帆甩开巨鲨';phase('clear');
    }else chaseLeg(last);
   }
   return;
  }
  if(k.phase==='clear'&&k.time>=1.35&&k.time-dt<1.35)call('clear','船长，甩掉了！我腿还软呢。',1.6);
  shoot();
  if(k.phase==='charge'){
   const r=k.run,next=bow(s,shipPose());
   r.hit=contact(s,r,r.bow,next);r.bow=next;
   r.approach=sat(T.local(r.departure,s).x/wound.runway);
   if(r.hit){
    r.hit.elapsed=k.elapsed;r.hit.age=k.time;r.hit.travel=s.travel;
    motion.setSail(k.sailOrder||1);phase('impact');return;
   }
   if(T.local(r,next).x>0||left()<=1e-7){
    k.misses++;message('撞角擦过，等它再浮上来','warn',3.1);dive();return;
   }
  }
  if(left()>1e-7)return;
  switch(k.phase){
   case 'stalk':case 'dive':
    if(k.wins>=required)stageRam();else beginAttack(k.nextMove);
    break;
   case 'leap':
    if(k.wasEvading){pursue();break;}
    k.prevPose=rig();phase('turn');break;
   case 'turn':phase('rush');break;
   case 'pass':case 'rush':case 'tail':react(false,{pass:'body',rush:'bite',tail:'tail'}[k.phase]);break;
   case 'flinch':case 'bite':
    if(k.wins>=required)stageRam();else dive();
    break;
   case 'roll':phase('window');call('ram','船长，它翻过来了！撞上去！',2.9);break;
   case 'window':message('巨鲨又绕回来了，准备再撞','warn',3.5);dive();break;
   case 'impact':phase('sink');break;
   case 'sink':finish('defeated');break;
   case 'clear':k.evaded=escapeSeconds;finish('evaded');break;
  }
 }
 function update(dt){
  if(!(dt>0)||!Number.isFinite(dt))return;
  if(!k.active){weather(s,dt);return;}
  while(k.active&&dt>1e-8&&k.phase!=='lost'){
   const step=min(dt,1/60,k.phase==='evade'?max(1e-8,k.chase.end-k.evaded):left()||1/60);
   tick(step);dt-=step;sea(step);
  }
 }
 return {state:k,active,start,natural,update,rig,shipPose,solution,rifleTarget,selectAmmo,ram,evade,canEvade,firing,left,pct,overwhelm,sunk,battery};
}
const api={create,weather,surge,breach,choiceSeconds,tailTip,tell,landing,rounds,effect,point,bow,contact,clearWater,shipPoint,tip,wound,radius,timing,required,reload,escapeSeconds,chance,needed,collisions,broadside,minimumStock,firingLine};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckGiant=api;
})(typeof window==='undefined'?globalThis:window);
