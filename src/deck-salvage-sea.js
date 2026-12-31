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
 // A single thin ribbon conforms to the waves. The bearing, angle and
 // radius come from the same solution used for the actual launch.
 const field=new T.BufferGeometry(),nodes=[],triangles=[];
 function strip(count,pointAt){
  for(let i=0;i<=count;i++){
   const n=nodes.length;
   for(const side of [-1,1])nodes.push(pointAt(i/count,side));
   if(i)triangles.push(n-2,n-1,n,n,n-1,n+1);
  }
 }
 const half=A.gunHalf*Math.PI/180,range=A.gunRange;
 for(const side of [-1,1])strip(28,(t,d)=>{
  const x=range*t,z=5.8*d;
  return [x*Math.cos(half)-z*Math.sin(half),side*(x*Math.sin(half)+z*Math.cos(half))];
 });
 strip(88,(t,d)=>{
  const a=half*(2*t-1),r=range+6*d;
  return [r*Math.cos(a),r*Math.sin(a)];
 });
 const coords=new T.Float32BufferAttribute(new Float32Array(nodes.length*3),3);
 coords.setUsage(T.DynamicDrawUsage);field.setAttribute('position',coords);field.setIndex(triangles);
 const arc=new T.Mesh(field,new T.MeshBasicMaterial({transparent:true,depthWrite:false,
  side:T.DoubleSide,opacity:.83}));
 arc.name='Salvage · firing sector';arc.frustumCulled=false;here.add(arc);
 // Give the full sweep a faint wash, so a 220-degree sector reads as
 // the area in front of the bow rather than the smaller angle behind it.
 const shade=new T.BufferGeometry(),rays=44,bands=8,grid=[],faces=[];
 for(let j=0;j<=bands;j++)for(let i=0;i<=rays;i++){
  const a=half*(2*i/rays-1),r=range*j/bands,n=grid.length;
  grid.push([r*Math.cos(a),r*Math.sin(a)]);
  if(i&&j)faces.push(n-rays-2,n-rays-1,n-1,n-1,n-rays-1,n);
 }
 const vertices=new T.Float32BufferAttribute(new Float32Array(grid.length*3),3);
 vertices.setUsage(T.DynamicDrawUsage);shade.setAttribute('position',vertices);shade.setIndex(faces);
 const wash=new T.Mesh(shade,new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,opacity:.16}));
 wash.name='Salvage · reach';wash.frustumCulled=false;here.add(wash);
 function seaPoints(points,attr,x0,height){
  for(let i=0;i<points.length;i++){
   const x=x0+points[i][0],z=points[i][1];
   attr.setXYZ(i,x,DeckWaves.surface(s,x,z)+height,z);
  }
  attr.needsUpdate=true;
 }
 function preview(){
  const q=salvage.aimPreview;
  wash.visible=arc.visible=!!q&&!salvage.ticket;
  if(!arc.visible)return null;
  const aim=A.aim(s,q.r,q.slots);
  const clear=aim.ready&&!salvage.reason(q.r,'surface',q.slots);
  arc.material.color.setHex(clear?0x80ffe1:0xffd37a);
  wash.material.color.copy(arc.material.color);
  seaPoints(nodes,coords,310+aim.origin,4);
  seaPoints(grid,vertices,310+aim.origin,2.7);
  return aim;
 }
 // As a hull passes over unclaimed flotsam the bow wave parts the
 // boxes, without ever changing the wreck's saved location or its loot.
 const wake=new WeakMap();
 function displace(r,p){
  const small=s.shipId==='cutter2',sx=small?1:world.root.scale.x;
  const edge=Math.abs(p.x)-(small?112:243*sx)-46;
  const fade=small?19:24*sx;
  if(edge>=fade){wake.delete(r);return p.z;}
  const side=wake.get(r)||(p.z<0?-1:1);
  const clear=(small?42:66*world.root.scale.z)+46;
  if(Math.abs(p.z)>=clear){wake.delete(r);return p.z;}
  wake.set(r,side);
  const t=Math.max(0,edge/fade);
  return p.z+(side*clear-p.z)*(1-t*t*(3-2*t));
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
  let used=0;const aim=preview();
  for(const r of records){
   const location=A.position(r),p=DeckTactics.local(s,location);
   if(Math.abs(p.x)>2200||Math.abs(p.z)>2200)continue;
   const x=310+p.x,z=aim?.ready&&salvage.aimPreview.r===r?p.z:displace(r,p),y=DeckWaves.surface(s,x,z);
   point.set(x,y+24,z).project(camera);
   if(salvage.ticket?.r!==r&&(Math.abs(point.x)>1.35||Math.abs(point.y)>1.5||Math.abs(point.z)>1))continue;
   const {root,crates,halo,buoy}=pool[used]||(pool[used]=make());used++;
   root.visible=true;
   const t=s.time,age=t-(birth.get(r)??-10),rise=Math.min(1,Math.max(0,age/.8));
   const n=A.remaining(r,'surface').length;
   const job=salvage.ticket?.r===r&&salvage.ticket.kind==='surface'?salvage.ticket:null;
   halo.visible=!job||n>job.items.length;halo.position.set(x,y+3,z);halo.scale.setScalar((n?44:22)+4*Math.sin(t*2)+Math.min(age,1)*8);
   halo.material.opacity=.33+.51*(1-rise);halo.material.color.setHex(n?0xffe4a1:0x8af9ed);
   if(aim&&salvage.aimPreview.r===r){
    halo.material.opacity=.87;halo.material.color.copy(arc.material.color);
   }
   buoy.visible=!n;buoy.position.set(x,y+8+3*Math.sin(t*3),z);buoy.rotation.y=t;
   for(let i=0;i<2;i++){
    const {obj,light}=crates[i],slot=r.salvage.slots[i];
    obj.visible=!slot.taken;
    if(!obj.visible)continue;
    const hooked=job&&job.items.includes(slot);
    light.visible=!hooked;
    const a=(!i?-1:1)*.91+(location.heading-s.heading)*Math.PI/180;
    const bx=x+Math.cos(a)*26,bz=(hooked?p.z:z)+Math.sin(a)*26;
    const by=DeckWaves.surface(s,bx,bz)+5-24*(1-rise)**2;
    obj.position.set(bx,by,bz);obj.rotation.set(.11*Math.cos(t*1.7+i),a+.12*Math.sin(t),.1*Math.sin(t*2+i));
    light.scale.setScalar(2+2*Math.max(0,Math.sin(t*2+i))+(1-rise)*6);
    light.scale.y*=1.8;light.rotation.y=3*t;
   }
   if(job){
    gun.shot(job,job.items.map(q=>crates[q.slot]));
    // A single selected box can pass its unselected neighbour. Push the
    // loose one out along the bow wave, never into the hull or the sling.
    if(n>job.items.length){
     const k=job.items[0].slot,pulled=crates[k].obj.position,free=crates[1-k].obj.position;
     const gap=free.x-pulled.x;
     if(Math.abs(gap)<39&&free.distanceToSquared(pulled)<39*39){
      const side=free.z<pulled.z?-1:1;
      free.z=pulled.z+side*Math.sqrt(39*39-gap*gap);
      free.y=DeckWaves.surface(s,free.x,free.z)+5;
     }
    }
   }
   if(rise>.3)targets.push({r,x:(point.x+1)*w/2,y:(1-point.y)*h/2,n});
  }
  for(let i=used;i<pool.length;i++)pool[i].root.visible=false;
  return targets;
 }
 return {draw,appear,framing:gun.framing,angle:gun.angle};
};
