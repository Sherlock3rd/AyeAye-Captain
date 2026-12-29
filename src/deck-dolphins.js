/* A small school travels in chart coordinates. Changing the player's
 * heading only changes the camera transform, never the animals' positions. */
(function(root){
'use strict';
const {sin,cos,PI,min,max,hypot,atan2,exp}=Math,cycle=106,rad=PI/180;
const clamp=(n,a,b)=>min(b,max(a,n)),smooth=x=>(x=clamp(x,0,1),x*x*(3-2*x));
const formation=[
 [485,217,0,1.05],[418,279,.56,.91],[353,223,1.2,1.08],[306,294,1.81,.84],[232,243,2.52,.99]
];
function leap(t,i){
 const [x,z,lag,size]=formation[i],period=4.2+.21*i;
 const local=t-lag,phase=((local%period)+period)%period,flight=1.52+.12*(i%3);
 const u=phase/flight,height=(25+5*cos(i*4+Math.floor(local/period)*3))*size;
 const h=u<=1?4*height*u*(1-u):-min(24,4*height*min(u-1,(period-phase)/flight));
 const lift=4*height*(1-2*u)/flight;
 const pitch=u<1?atan2(lift,72):-.83*cos(PI*(phase-flight)/(period-flight));
 const dx=-17*cos(phase/period*2*PI+.36),drift=sin(t*.36+i*2);
 return {x:x+dx+15*drift,z:z+15*sin(t*.59+i*5),h,pitch,size,
  beat:.29*sin(t*7.2+i*2.1),age:phase<flight?phase:phase-flight,entry:phase>=flight};
}
// Distance beyond a rounded hull envelope, including the approach at the bow.
function clearance(s,x,z){
 const small=s.shipId==='cutter2',scale=s.shipScale||[1,1,1];
 const length=small?84:191*scale[0],beam=small?37:67*scale[2];
 return hypot(max(0,Math.abs(x-310)-length),z)-beam;
}
function school(){
 let time=0,key='',course=0,side=1,visitingFor=0;
 const animals=formation.map(()=>({north:0,east:0,heading:0,speed:0}));
 function tick(dt,s){
  const opening=!!s.fteOcean;
  if(!opening&&s.speed>2&&!s.anchored)time+=dt;
  const elapsed=opening?s.time:time,visit=Math.floor(elapsed/cycle);
  const phase=elapsed%cycle,first=phase<26,t=first?phase:phase-42,span=first?25:31;
  if(t<0||t>span||s.anchored||s.speed<=2||s.docked||opening&&!['intro','helm','handover'].includes(s.fteStage)){
   key='';return;
  }
  const next=[opening,visit,first].join(':'),fresh=key!==next;
  key=next;visitingFor=fresh?dt:visitingFor+dt;
  const rough=smooth(((s.roughness??0)-.53)/.14),slow=1-smooth((s.speed-2)/2);
  const heading=s.heading*rad,small=s.shipId==='cutter2',knots=root.DeckMotion?.UNITS_PER_KNOT||5.4;
  if(fresh){course=heading;side=visit%2?-1:1;}
  // The pod turns gradually on its own course, with a different turn rate
  // for each swimmer. The moving goal is never copied over a live position.
  const delta=heading-course;
  course+=clamp(atan2(sin(delta),cos(delta))*(1-exp(-dt*.55)),-.31*dt,.31*dt);
  const c=cos(course),v=sin(course);
  for(const [i,a]of animals.entries()){
   const arc=leap(t,i),x=(arc.x-310)*(small?.68:1),z=arc.z*side*(small?.68:1);
   const north=s.north+x*c-z*v,east=s.east+x*v+z*c;
   const cruise=s.speed*knots;
   if(fresh)Object.assign(a,{north,east,heading:course,speed:cruise,diving:false});
   else{
    const vn=c*cruise+(north-a.north)*.86,ve=v*cruise+(east-a.east)*.86;
    const turn=atan2(ve,vn)-a.heading,rate=.36+i*.032;
    a.heading+=clamp(atan2(sin(turn),cos(turn)),-rate*dt,rate*dt);
    a.speed+=clamp(clamp(hypot(vn,ve),16,122)-a.speed,-23*dt,25*dt);
    a.north+=cos(a.heading)*a.speed*dt;a.east+=sin(a.heading)*a.speed*dt;
   }
   const transition=1-smooth(min(min(t,visitingFor)-i*.18,span-t-i*.22)/1.5);
   a.arc=arc;a.depth=75*max(rough,slow,transition);
   const d=relative(a,s);
   if(d.clearance<64)a.diving=true;
   else if(d.clearance>105&&arc.h<-14)a.diving=false;
  }
 }
 return {tick,animals,get time(){return time},get visiting(){return !!key}};
}
function relative(a,s){
 const theta=s.heading*rad,c=cos(theta),v=sin(theta),n=a.north-s.north,e=a.east-s.east;
 const x=310+n*c+e*v,z=e*c-n*v;
 const gap=clearance(s,x,z);
 return {x,z,clearance:gap,yaw:theta-a.heading,
  depth:max(a.depth||0,74*(1-smooth((gap-64)/52)),a.diving?75:0)};
}
// Bodies and flukes follow the unmodified world-space school.
function create(scene){
 const pod=new root.THREE.Group(),group=school();pod.name='Dolphins';scene.add(pod);
 const art=root.DeckMarine.pod(pod,formation.length),positions=formation.map(()=>[0,-180,0]);
 function draw(s,visible){
  pod.visible=visible&&group.visiting&&s.speed>2&&s.roughness<.67;
  if(!pod.visible)return;
  const height=(x,z)=>root.DeckWaves.surface(s,x,z);
  art.start();
  for(const [i,a] of group.animals.entries()){
   const {x,z,yaw,depth,clearance:gap}=relative(a,s),{h,size}=a.arc;
   const y=height(x,z)+h-depth;
   positions[i]=[x,y,z];
   if(gap<=64||a.diving||depth>55||h-depth<-37||hypot(x-310,z)>1050)continue;
   art.draw(s,i,a,x,z,y,yaw,depth,size*(s.shipId==='cutter2'?.86:1),height);
  }
  art.end();
 }
 return {tick:group.tick,draw,get visible(){return pod.visible},get time(){return group.time},get positions(){return positions}};
}
const api={leap,create,school,relative,clearance};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckDolphins=api;
})(typeof window==='undefined'?globalThis:window);
