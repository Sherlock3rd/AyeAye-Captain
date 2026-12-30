/* Reuse a small set of floating models. The wreck, not the camera or pool
   index, owns the two crates and the submerged marker. */
window.DeckSalvageSea=function(scene,camera,motion,salvage,world,cutter){
 'use strict';
 const T=THREE,A=DeckSalvage,s=motion.state,pool=[],point=new T.Vector3(),birth=new WeakMap();
 const here=new T.Group();here.name='Salvage afloat';scene.add(here);
 const cube=new T.BoxGeometry(),ring=new T.RingGeometry(.92,1,32),gem=new T.OctahedronGeometry(1);
 const wood=new T.MeshLambertMaterial({color:0xaf5823}),rim=new T.MeshLambertMaterial({color:0xf3a843});
 const iron=new T.MeshLambertMaterial({color:0x453430});
 const marker=new T.MeshBasicMaterial({color:0xffe8a6}),seafoam=new T.MeshBasicMaterial({color:0x91ffea});
 const gun=DeckSalvageGun(scene,world,cutter,motion,salvage);
 function mesh(parent,shape,material,w,h,d,x=0,y=0,z=0){
  const obj=new T.Mesh(shape,material);
  obj.scale.set(w,h,d);obj.position.set(x,y,z);parent.add(obj);return obj;
 }
 function make(){
  const root=new T.Group();here.add(root);
  const crates=[0,1].map(()=>{
   const obj=new T.Group();root.add(obj);
   mesh(obj,cube,wood,24,18,19);
   for(const side of [-1,1]){
    mesh(obj,cube,rim,26,2.5,21,0,side*8,0);
    mesh(obj,cube,iron,2.7,20,22,side*8,0,0);
   }
   mesh(obj,cube,rim,4,4,22,0,2,0);
   const eye=mesh(obj,cube,iron,4,4,4,0,11,0);eye.name='Salvage · lid eye';
   const light=mesh(obj,gem,marker,3,6,3,0,19,0);
   return {obj,eye,light,at:new T.Vector3()};
  });
  const halo=new T.Mesh(ring,new T.MeshBasicMaterial({color:0xffe9ae,side:T.DoubleSide,transparent:true,depthWrite:false}));
  halo.rotation.x=-Math.PI/2;root.add(halo);
  const buoy=mesh(root,gem,seafoam,5,9,5);
  return {root,crates,halo,buoy};
 }
 function appear(records){for(const r of records)birth.set(r,s.time);}
 function draw(records,show,w,h){
  gun.setup(show);here.visible=show&&records.length>0;
  const targets=[];
  if(!here.visible)return targets;
  let used=0;
  for(const r of records){
   const location=A.position(r),p=DeckTactics.local(s,location);
   if(Math.abs(p.x)>2200||Math.abs(p.z)>2200)continue;
   const x=310+p.x,z=p.z,y=DeckWaves.surface(s,x,z);
   point.set(x,y+24,z).project(camera);
   if(salvage.ticket?.r!==r&&(Math.abs(point.x)>1.35||Math.abs(point.y)>1.5||Math.abs(point.z)>1))continue;
   const {root,crates,halo,buoy}=pool[used]||(pool[used]=make());used++;
   root.visible=true;
   const t=s.time,age=t-(birth.get(r)??-10),rise=Math.min(1,Math.max(0,age/.8));
   const n=A.remaining(r,'surface').length;
   const job=salvage.ticket?.r===r&&salvage.ticket.kind==='surface'?salvage.ticket:null;
   halo.position.set(x,y+3,z);halo.scale.setScalar((n?44:22)+4*Math.sin(t*2)+Math.min(age,1)*8);
   halo.material.opacity=.33+.51*(1-rise);halo.material.color.setHex(n?0xffe4a1:0x8af9ed);
   buoy.visible=!n;buoy.position.set(x,y+8+3*Math.sin(t*3),z);buoy.rotation.y=t;
   for(let i=0;i<2;i++){
    const {obj,light}=crates[i],slot=r.salvage.slots[i];
    obj.visible=!slot.taken;
    if(!obj.visible)continue;
    light.visible=!job||!job.items.includes(slot);
    const a=(!i?-1:1)*.91+(location.heading-s.heading)*Math.PI/180;
    const bx=x+Math.cos(a)*26,bz=z+Math.sin(a)*26;
    const by=DeckWaves.surface(s,bx,bz)+5-24*(1-rise)**2;
    obj.position.set(bx,by,bz);obj.rotation.set(.11*Math.cos(t*1.7+i),a+.12*Math.sin(t),.1*Math.sin(t*2+i));
    light.scale.setScalar(2+2*Math.max(0,Math.sin(t*2+i))+(1-rise)*6);
    light.scale.y*=1.8;light.rotation.y=3*t;
   }
   if(job)gun.shot(job,job.items.map(q=>crates[q.slot]));
   if(rise>.3)targets.push({r,x:(point.x+1)*w/2,y:(1-point.y)*h/2,n});
  }
  for(let i=used;i<pool.length;i++)pool[i].root.visible=false;
  return targets;
 }
 return {draw,appear,framing:gun.framing,angle:gun.angle};
};
