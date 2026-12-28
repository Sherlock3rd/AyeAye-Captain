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
// Square steps, offset pale belly, angular flippers and a jointed horizontal
// fluke. All five dolphins share one box geometry and one draw call.
function blocks(){
 const back=0x345470,side=0x588cad,light=0x87c1d3,belly=0xe3f3e9,dark=0x243c5d;
 const parts=[];
 const add=(x,y,z,w,h,d,tint,tail=false)=>parts.push({x,y,z,w,h,d,tint,tail});
 for(const [x,w,h,d]of [[-9,4,5,5],[-5,4,7,7],[0,6,9,9],[6,6,9,9],[11,4,7,7]]){
  add(x,1,0,w,h-2,d,side);
  add(x,h*.5,0,w,2,d-2,back);
  add(x,-h*.5+1,0,w,2,d-1,belly);
  for(const sign of [-1,1])add(x,-h*.5+2.5,sign*(d*.5-.25),w,1.4,.6,light);
 }
 add(15,0,0,4,2,4,side);add(15,-1.6,0,5,1.3,3.7,belly);
 add(-2,6,0,6,3,2.4,back);add(-4,8,0,4,2,2.2,back);add(-6,9,0,2,2,2.2,dark);
 for(const sign of [-1,1]){
  add(10,1,sign*3.58,1.8,1.8,.7,0x101728);
  add(5,-1.5,sign*5,5,2,3,back);add(3,-2.5,sign*7,4,2,2,dark);add(1,-3.5,sign*8.5,3,2,2,dark);
  add(-6,0,sign*3,5,2,5,side,true);add(-8,0,sign*6,4,1.9,3,back,true);add(-10,0,sign*8,3,1.6,2,back,true);
 }
 add(-2,0,0,5,4,4,side,true);add(-4,0,0,4,3,4,back,true);
 return parts;
}
function create(scene){
 const T=root.THREE,pod=new T.Group(),group=school();pod.name='Dolphins';scene.add(pod);
 const pieces=blocks(),box=new T.BoxGeometry(1,1,1);
 const bodies=new T.InstancedMesh(box,new T.MeshStandardMaterial({roughness:.67}),formation.length*pieces.length);
 const spray=new T.InstancedMesh(box,new T.MeshBasicMaterial({color:0xe4fffc}),formation.length*15);
 for(const mesh of [bodies,spray]){mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);pod.add(mesh);}
 for(let i=0;i<formation.length;i++)pieces.forEach((p,j)=>bodies.setColorAt(i*pieces.length+j,new T.Color(p.tint)));
 const body=new T.Object3D(),tail=new T.Object3D(),stamp=new T.Object3D(),matrix=new T.Matrix4();
 const positions=formation.map(()=>[0,-180,0]),surface=(s,x,z)=>root.DeckWaves.surface(s,x,z);
 const print=(mesh,mat)=>{stamp.updateMatrix();mesh.setMatrixAt(mesh.count++,mat?matrix.multiplyMatrices(mat,stamp.matrix):stamp.matrix);};
 function draw(s,visible){
  pod.visible=visible&&group.visiting&&s.speed>2&&s.roughness<.67;
  if(!pod.visible)return;
  bodies.count=spray.count=0;
  const small=s.shipId==='cutter2';
  for(const [i,a] of group.animals.entries()){
   const {x,z,yaw,depth,clearance:gap}=relative(a,s),{h,pitch,age,entry,beat,size}=a.arc;
   const y=surface(s,x,z)+h-depth;
   positions[i]=[x,y,z];
   // Dive ahead of a close pass. A submerged animal cannot reappear in
   // front of the keel, even if the ship turns sharply between two frames.
   if(gap<=64||a.diving||depth>55||h-depth<-26||Math.hypot(x-310,z)>1050)continue;
   body.position.set(x,y,z);body.scale.setScalar(size*(small?.86:1));
   body.rotation.set(.06*sin(i+group.time*4),yaw,pitch,'YZX');body.updateMatrix();
   tail.position.set(-10,0,0);tail.rotation.z=beat+pitch*.32;tail.updateMatrix();tail.matrix.premultiply(body.matrix);
   stamp.rotation.set(0,0,0);
   for(const p of pieces){
    stamp.position.set(p.x,p.y,p.z);stamp.scale.set(p.w,p.h,p.d);print(bodies,p.tail?tail.matrix:body.matrix);
   }
   if(age>.72||depth>1)continue;
   const k=age/.72,dist=age*(a.speed+4);
   for(let j=0;j<15;j++){
    const angle=j*2.4,ring=j>8,r=4+(ring?18:10)*k;
    const px=x-dist*cos(yaw)+r*cos(angle),pz=z+dist*sin(yaw)+sin(angle)*r*.68;
    const py=surface(s,px,pz)+(ring?.7:1+4*k*(1-k)*(entry?15:9)*(.65+.35*cos(6*j+i)));
    const scale=(1-k)*size;
    stamp.position.set(px,py,pz);stamp.rotation.set(0,-angle,ring?0:.5*cos(angle));
    stamp.scale.set((ring?5:2)*scale,(ring?1:3)*scale,1.7*scale);print(spray);
   }
  }
  for(const mesh of [bodies,spray])mesh.instanceMatrix.needsUpdate=true;
 }
 return {tick:group.tick,draw,get visible(){return pod.visible},get time(){return group.time},get positions(){return positions}};
}
const api={leap,create,school,relative,clearance};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckDolphins=api;
})(typeof window==='undefined'?globalThis:window);
