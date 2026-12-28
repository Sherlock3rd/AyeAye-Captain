/* A few silver fish break the surface near the anchored floats. All
 * movement is in the fishing ground's local axes, on the sea clock. */
(function(root){
'use strict';
const {sin,cos,PI,atan2,floor,min,max}=Math;
const period=5.85;
const marks=[
 // x, z, takeoff, length, height, flight, bearing, size
 [-124,-22,0,87,38,1.15,-.34,.95],
 [-74,-47,.49,72,31,1.04,-.23,.76],
 [82,42,2.16,98,42,1.22,2.71,1],
 [8,-103,3.99,79,34,1.11,.54,.88]
];
function sample(id,time){
 const [x,z,delay,span,height,flight,heading,size]=marks[id];
 const round=floor((time-delay)/period),age=time-delay-round*period;
 const yaw=heading+(round%2?PI:0)+.12*sin(4.1*round+id),t=age/flight;
 const cx=x+18*sin(round*1.6+id),cz=z+11*cos(round*4+id);
 const arc=height*(1+.083*sin(7*round+id*3));
 const along=(max(0,min(1,t))-.5)*span;
 const dunk=t>1?age-flight:age;
 const jump=t<=1;
 return {x:cx+along*cos(yaw),z:cz-along*sin(yaw),h:jump?4*t*(1-t)*arc:0,yaw,
  startX:cx-.5*span*cos(yaw),startZ:cz+.5*span*sin(yaw),
  endX:cx+.5*span*cos(yaw),endZ:cz-.5*span*sin(yaw),
  angle:atan2(4*arc*(1-2*t),span),beat:sin(age*22+id*3.2)*.54,size,jump,dunk};
}
function create(site){
 const {group,batch}=root.StackShip;
 const silver=new root.THREE.MeshBasicMaterial({color:0xffffff});
 const school=group(site);school.name='银鳞跃水';
 const fish=marks.map((_,id)=>{
  const a=group(school),body=group(a),tail=group(body),spray=group(school),ring=group(spray);
  a.name='银鳞鱼 '+(id+1);tail.position.x=-8;
  const back=['#1b5863','#274360','#206969','#196378'][id];
  batch(body,p=>{
   p(-1,0,-3.4,18,6,7,'#70bcc1');p(0,0,.4,17,6.7,3.8,back);
   p(1,0,-4,13,5.7,2.65,'#fff2c6');p(8,0,-2,6,5,4.5,'#a4d9cc');
   p(11.3,0,-.3,2.6,3.2,1.9,'#fff0b2');p(-2,0,4,6,2,2.1,back);
   p(-3,0,6,3,1.5,1.5,'#d8a242');
   for(const v of [-1,1]){
    p(6.8,v*3.15,.1,2.4,1.42,2.4,'#152333');p(7.5,v*4,1.15,1,1,1,'#fffad9');
    p(-1,v*3.5,-1,12,.85,1.36,'#fffbd1');p(-1,v*3.7,-2.65,4,1.5,1.9,'#f6a840');
    for(let j=0;j<3;j++)p(-6+j*3.4,v*3.36,1,1.35,.76,2.1,'#59969a');
   }
  },silver);
  batch(tail,p=>{
   p(-2,0,-1,6,3,2.8,back);
   for(const sign of [-1,1])for(let j=0;j<3;j++)p(-4-2*j,0,sign*(j+1)-1,3,2,2,j===2?'#ffc466':'#579898');
  },silver);
  batch(ring,p=>{
   for(let i=0;i<22;i++){
    const a=i*PI/11;
    if(i%5)p(cos(a)*9,sin(a)*9,0,3,3,1.36,i%2?'#d9f3e9':'#86d6d1');
   }
  },silver);
  const drops=group(spray);
  batch(drops,p=>{
   for(let j=0;j<10;j++)p(10*cos(j*2.3),9*sin(j*2.3),3+(j%4)*3,1.8,1.8,2+j%3,j%2?'#fff8cf':'#a4efe3');
  },silver);
  return {a,body,tail,spray,ring,drops};
 });
 function draw(sea){
  const time=sea.time;
  const c=cos(site.rotation.y),s=sin(site.rotation.y);
  const at=(x,z)=>[site.position.x+x*c+z*s,site.position.z-x*s+z*c];
  const height=(x,z)=>root.DeckWaves.surface(sea,x,z)-site.position.y;
  for(const [i,m]of fish.entries()){
   const q=sample(i,time);
   const [u,v]=at(q.x,q.z);
   const exposed=Math.abs(v)>76||Math.abs(u-310)>247;
   m.a.visible=exposed&&q.jump;
   if(m.a.visible){
    m.a.position.set(q.x,q.h+height(u,v)+2,q.z);m.a.rotation.y=q.yaw;m.body.rotation.z=q.angle;
    m.tail.rotation.y=q.beat;m.body.rotation.x=q.beat*.35;m.a.scale.setScalar(q.size*1.25);
   }
   const k=q.dunk/.56;
   m.spray.visible=exposed&&k<1;
   if(m.spray.visible){
    const x=q.jump?q.startX:q.endX,z=q.jump?q.startZ:q.endZ;
    m.spray.position.set(x,height(...at(x,z))+2.85,z);
    m.ring.scale.set(.55+k*1.66,1-k,.55+k*1.66);m.ring.position.y=-3*k*k;
    const r=1.05+1.2*k;
    m.drops.scale.set(r,max(.001,4*k*(1-k)),r);m.drops.position.y=1-5*k*k;
   }
  }
 }
 return {draw,school,fish};
}
const api={sample,period,count:marks.length,create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckFishLeaps=api;
})(typeof window==='undefined'?globalThis:window);
