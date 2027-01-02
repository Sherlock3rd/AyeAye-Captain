/* The lookout sees the disturbance, not a surface patrol. The launch lane
   and both splash points are fixed in ocean space before the bow rises. */
(function(root){
'use strict';
const T=root.DeckTactics||(typeof require==='function'&&require('./deck-tactics.js'));
const W=root.DeckWaves||(typeof require==='function'&&require('./deck-waves.js'));
const {clamp,knot,metre,offset}=T;
const {sin,PI,min,max}=Math;
const name='骷髅船',depth=32*metre,launch=1.8,gravity=9.81*metre;
const flight=2.46,land=launch+flight,ready=land+.78,crest=launch+flight/2;
const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
const interval=random=>180+420*random();
const dailySize=random=>random()<.20?2:1;
// The shorter opening can come first or second. Even the last vessel
// finishes her recovery less than nine seconds after the first shadow.
function cadence(n,random){
 if(n===1)return [0];
 if(n===2)return [0,1.25+1.15*random()];
 const short=1.04+.42*random(),long=2.08+.36*random();
 return [0,random()<.5?short:long,short+long];
}
// Reserve the full flight paths before the first mast appears. A formation
// is expressed at each vessel's apex, then rewound to the sea floor.
function formation(s,n,random,safe=()=>true){
 if(![1,2,3].includes(n))return null;
 const at=cadence(n,random),speed=clamp(s.speed||0,0,10.5),run=speed*knot;
 const order=[0,1,2].slice(0,n);
 for(let i=n-1;i>0;i--){
  const j=min(i,Math.floor(random()*(i+1)));
  [order[i],order[j]]=[order[j],order[i]];
 }
 const angle=random()*360,dir=random()<.5?-1:1;
 const radii=order.map(()=>49+random()*14);
 const courses=order.map(()=>random()*22-11);
 const pair=155+random()*50;
 for(let attempt=0;attempt<30;attempt++){
  const turn=attempt*137.508;
  const group=[];
  for(const [i,slot] of order.entries()){
   // A broad triangle leaves a sight line to all three figureheads.
   const a=(n===3?[-158,-66,39][slot]*dir+(angle%14-7):angle+pair*slot)+turn;
   const theta=a*T.rad;
   const radius=metre*(n===3?[65,55,62][slot]:radii[slot]);
   const heading=T.norm(s.heading+courses[slot]);
   const along=(s.speed||0)*knot*(at[i]+crest)+Math.cos(theta)*radius;
   const aim={...offset(s,along,Math.sin(theta)*radius),heading};
   const start={...offset(aim,-run*crest,0),heading,speed,at:at[i],
    beam:Math.sin(theta)<0?-1:1,fore:Math.cos(theta)<0?-1:1};
   const end=offset(start,run*ready,0);
   if(!safe(start,end)||group.some(p=>{
    const a=offset(p,run*(at[i]-p.at),0),b=offset(p,run*(at[i]-p.at+ready),0);
    const x=start.north-a.north,z=start.east-a.east;
    const dx=end.north-b.north-x,dz=end.east-b.east-z;
    const t=clamp(-(x*dx+z*dz)/(dx*dx+dz*dz||1),0,1);
    return Math.hypot(x+dx*t,z+dz*t)<metre*40;
   }))break;
   group.push(start);
  }
  if(group.length===n)return group;
 }
 return null;
}
function lane(s,side=-1,safe=()=>true){
 const speed=clamp(s.speed||0,0,10.5),run=speed*knot;
 const lead=max(0,(s.speed||0)-speed)*knot*land+metre*6;
 for(const gap of [48,58,42])for(const sign of [side,-side]){
  const origin={...offset(s,lead,sign*gap*metre),heading:s.heading};
  const end=offset(origin,ready*run,0);
  if(safe(origin,end))return {...origin,speed};
 }
 return null;
}
function begin(f){
 const {north,east,heading,speed}=f;
 f.kind='skeleton';f.intent='正在接近';f.reload=3.4;
 f.nextVoice=ready-launch+.25;
 f.rise={north,east,heading,run:speed*knot,age:0};
 f.pose={heave:W.liftFor('raider')-depth,roll:0,pitch:0};
 root.DeckAudio?.kraken?.('surge');
}
// Acceleration under water joins a free-flight parabola at the design
// waterline. Only the upward impulse is supernatural. The keel falls back
// under gravity and the short, damped rebound ends at the actual wave pose.
function attitude(t){
 const u=clamp((t-.4)/(launch-.4),0,1),v=t-launch;
 const inbound=-depth*(1-smooth(u))+(launch-.4)*gravity*flight*.5*u*u*(u-1);
 const settle=clamp((t-land)/(ready-land),0,1),damp=(1-settle)**2;
 const heave=t<launch?inbound:t<land?0.5*gravity*v*(flight-v):
   -gravity*flight*.5*(ready-land)/(2*PI)*sin(settle*2*PI)*damp;
 const pitch=.36*smooth(u)-.455*smooth(v/flight)+.095*smooth(settle);
 return {heave,pitch,roll:.115*sin(PI*clamp((t-.4)/(land-.4),0,1))*sin(3.5*t)};
}
function advance(f,t){
 const r=f.rise,prev=r.age;
 r.age=min(ready,t);
 Object.assign(f,offset(r,r.run*r.age,0));
 f.hull.update(r.age-prev);
 const add=attitude(r.age);
 for(const key of ['heave','pitch','roll'])f.pose[key]+=add[key];
 f.intent=t<launch?'正在接近':t<land?'破浪跃起':'回落列舷';
 for(const at of [launch,land])if(prev<at&&t>=at){
  const point={...offset(r,r.run*at,0),y:W.mean};
  root.DeckAudio?.naval('splash',point);
  root.DeckAudio?.seaEvent?.(at===launch?'slam':'plunge',at===launch?.58:.95,point,at===launch?.82:.93);
 }
 if(t<ready)return false;
 f.intent='列舷';
 return true;
}
const api={name,interval,dailySize,cadence,formation,lane,begin,advance,attitude,depth,launch,crest,land,ready};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckSkeleton=api;
})(typeof window==='undefined'?globalThis:window);
