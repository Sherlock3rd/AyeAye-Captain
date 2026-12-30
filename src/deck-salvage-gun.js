/* Bow recovery gun. The ship carries the swivel, the sea carries the
   crates. Measure the physical ends after applying each object's pose. */
window.DeckSalvageGun=function(scene,world,cutter,motion,salvage){
 'use strict';
 const T=THREE,{batch,group}=StackShip,s=motion.state,compact=()=>s.shipId==='cutter2';
 const brass='#ffc457',gold='#ffdf87',iron='#273142',bronze='#ae6330',wood='#693725',steel='#80aeaf',red='#be4234';
 const base=group(world.root),turret=group(base),barrel=group(turret),spool=group(turret),tip=group(barrel);
 base.name='Salvage · bow gun';base.userData.cutterKeep=true;
 turret.position.y=31;barrel.position.y=5;tip.position.x=40;spool.position.set(-12,0,0);
 tip.name='Salvage · muzzle';
 // A saddle sits over the spar, clear of the rail even at quarter size.
 const mount=small=>small?{x:404,y:cutter.deck+15}:{x:530,y:world.levels[0].base.position.y+25};
 batch(base,p=>{
  p(0,0,-7,26,31,7,iron);p(0,0,-2,27,32,2,brass);
  for(const side of [-1,1]){
   const z=side*12;
   p(0,z,0,24,7,4,wood);p(0,z,4,22,7,2,brass);p(0,z,6,10,6,17,bronze);
   p(0,z,14,12,7,3,iron);p(0,z,17,5,7,5,brass);
   for(const x of [-8,8])p(x,z,6,2,3,1.5,iron);
  }
  p(0,0,22,17,31,4,wood);p(0,0,26,20,26,2,brass);p(0,0,28,19,20,3,iron);
 });
 batch(turret,p=>{
  p(0,0,-1,23,22,3,bronze);p(-6,0,2,24,18,2,iron);
  for(const a of [-1,1]){
   p(-4,a*9,1,30,3,6,red);p(0,a*10,3,9,2,7,brass);p(0,a*11,5,4,3,2,iron);
  }
 });
 batch(spool,p=>{
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4;
   p(5*Math.cos(a),0,5*Math.sin(a)-1,3,15,3,i%2?brass:bronze);
   for(const side of [-1,1])p(6*Math.cos(a),side*8,6*Math.sin(a)-2,5,2,5,iron);
  }
  p(0,0,-1.5,3,23,3,gold);
 });
 batch(barrel,p=>{
  p(14,0,-4,50,10,9,iron);p(13,0,4,43,4,1.5,steel);
  for(const x of [-5,8,29,36])p(x,0,-5,3,12,11,brass);
  p(39,0,-4,3,11,9,bronze);p(40,0,-2.6,2,7,6,'#0b1c24');
  for(const a of [-1,1])p(20,a*5,0,16,1,2,steel);
 });
 const rig=group(scene),hook=group(rig),lineMat=new T.MeshBasicMaterial({color:0xffdc8e});
 rig.name='Salvage · towing line';hook.name='Salvage · grapple';
 batch(hook,p=>{
  p(7,0,-1.5,16,3,3,iron);p(4,0,-2.4,4,5,5,brass);p(15,0,-2.5,4,5,5,steel);
  for(const a of [-1,1]){
   p.line([16,0,0],[11,a*8,0],2.8,steel);p.line([11,a*8,0],[7,a*8,0],2.8,gold);
   p.line([16,0,0],[11,0,a*8],2.8,steel);p.line([11,0,a*8],[7,0,a*8],2.8,gold);
  }
 });
 const line=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,6),lineMat,26);
 line.frustumCulled=false;line.name='Salvage · paid rope';rig.add(line);
 // Low fairleads on the near rail keep an astern tow outside the hull.
 // The line first pays out in the air. The crew belays it around these
 // blocks as the hook bites and releases each bend as the load passes.
 const fairleads=[0,1].map(i=>{
  const parent=group(world.root);parent.name='Salvage · '+(i?'aft':'bow')+' fairlead';
  parent.userData.cutterKeep=true;parent.visible=false;
  batch(parent,p=>{
   p(0,0,-4,8,9,8,iron);p(0,0,-2,9,11,4,brass);
   p(0,-7,-5,5,16,4,bronze);p(0,-13,-14,5,5,12,wood);p(0,0,1,3,3,3,gold);
  });
  return {parent,world:new T.Vector3(),bend:new T.Vector3()};
 });
 const pose=new T.Object3D(),axis=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0),travel=new T.Vector3();
 const X=new T.Vector3(1,0,0),target=new T.Vector3(),muzzle=new T.Vector3(),guide=new T.Vector3();
 const a=new T.Vector3(),b=new T.Vector3(),tangent=new T.Vector3(),bearing=new T.Vector3();
 const clamp=t=>Math.min(1,Math.max(0,t)),smooth=t=>(t=clamp(t),t*t*(3-2*t));
 const gunScale=small=>(small?.67:1)*.25;
 const gunJob=()=>salvage.ticket?.kind==='surface'?salvage.ticket:null;
 function section(p,q,thickness=1.35){
  travel.copy(q).sub(p);
  if(travel.lengthSq()<1e-7)return;
  pose.position.lerpVectors(p,q,.5);pose.scale.set(thickness*.5,travel.length(),thickness*.5);
  pose.quaternion.setFromUnitVectors(axis,travel.normalize());pose.updateMatrix();
  line.setMatrixAt(line.count++,pose.matrix);
 }
 function setup(show){
  const small=compact();
  base.visible=show;
  const at=mount(small);
  base.position.set(at.x,at.y,0);
  base.scale.setScalar(gunScale(small));
  rig.visible=show;line.count=0;
  for(const lead of fairleads)lead.parent.visible=false;
  if(show&&!gunJob()){
   turret.rotation.y=0;barrel.rotation.z=.37;barrel.position.x=0;spool.rotation.z=0;
   tip.getWorldPosition(hook.position);tip.getWorldQuaternion(hook.quaternion);
   hook.scale.setScalar(gunScale(small));
  }
 }
 function shot(job,loads){
  if(!loads.length)return;
  const age=job.time,cast=clamp((age-.5)/.8),tension=smooth((age-1.3)/.35);
  const pull=smooth((age-1.65)/(job.duration-1.65)),rise=smooth((pull-.67)/.33);
  const small=compact(),size=gunScale(small);
  const location=DeckSalvage.position(job.r);
  const side=DeckTactics.local(job.launch,location).z<0?-1:1;
  // Abeam or astern, a load follows the outside of the rail until the bow.
  // Keep each strop on the same side as the hull changes heading.
  if(Math.sin((location.heading-job.launch.heading)*Math.PI/180)>0)loads.reverse();
  target.set(0,0,0);
  for(let i=0;i<loads.length;i++){
   const obj=loads[i].obj,span=loads.length===1?0:(i?1:-1)*17;
   const end=guide.set(small?429:552,small?cutter.deck+3:1,side*(64+span)).applyMatrix4(world.root.matrixWorld);
   const px=obj.position.x+(end.x-obj.position.x)*pull;
   const guard=((small?77:103)+span)*world.root.scale.z;
   const aft=310-(small?150:310)*world.root.scale.x;
   const flank=smooth((end.x-px)/85)*smooth((px-aft)/77);
   const rawZ=obj.position.z+(end.z-obj.position.z)*pull;
   const pz=rawZ+side*Math.max(0,guard-side*rawZ)*flank;
   const wave=DeckWaves.surface(s,px,pz)+5;
   obj.position.set(px,wave+(end.y-wave)*rise,pz);
   obj.rotation.x*=1-rise;obj.rotation.z*=1-rise;
   loads[i].eye.getWorldPosition(loads[i].at);target.add(loads[i].at);
  }
  target.multiplyScalar(1/loads.length);
  target.y+=loads.length===1?12:23;
  // Solve azimuth in ship space, including the brig's non-uniform scale.
  world.root.worldToLocal(bearing.copy(target));
  const nose=small?357:440,stern=small?227:98;
  const bow=fairleads[0],aft=fairleads[1],towardAft=base.position.x-bearing.x;
  const bowMix=smooth((nose+42-bearing.x)/65)*smooth((1.48-Math.abs(bearing.z)/Math.max(1,towardAft))/.57);
  const aftMix=smooth((stern+32-bearing.x)/58)*smooth((141-Math.abs(bearing.z))/48);
  for(const lead of fairleads){
   const fore=lead===bow,block=lead.parent,x=fore?nose:stern;
   const edge=small?cutter.beam(x):StackShip.slice(0).beam(x);
   block.position.set(x,small?cutter.deck+14:fore?18:26,side*(edge+(fore?15:23)));
   block.scale.set(small?.78:1,small?.78:1,(small?.78:1)*side);
   block.getWorldPosition(lead.world);
   block.visible=(fore?bowMix:aftMix)>.03;
  }
  base.worldToLocal(bearing.copy(target).lerp(bow.world,bowMix));bearing.y-=36;
  const ahead=Math.hypot(bearing.x,bearing.z);
  const aim=smooth(age/.48),lift=Math.atan2(bearing.y,Math.max(1,ahead));
  const elevation=Math.min(1.03,Math.max(.05,lift+.61));
  turret.rotation.y=-Math.atan2(bearing.z,bearing.x)*aim;
  barrel.rotation.z=.37+(elevation-.37)*aim+(Math.max(-.38,lift)-elevation)*smooth((age-.68)/.64);
  barrel.position.x=age>.5?-5*Math.sin(Math.PI*clamp((age-.5)/.19)):0;
  spool.rotation.z=cast*11-pull*16;
  tip.getWorldPosition(muzzle);
  const height=Math.min(145,Math.max(48,muzzle.distanceTo(target)*.17));
  hook.position.lerpVectors(muzzle,target,cast);hook.position.y+=height*4*cast*(1-cast);
  tangent.subVectors(target,muzzle);tangent.y+=height*4*(1-2*cast);
  tangent.normalize().lerp(down,tension).normalize();
  if(!cast)tip.getWorldQuaternion(hook.quaternion);else hook.quaternion.setFromUnitVectors(X,tangent);
  hook.scale.setScalar(size);
  // Payout, then load. Short strops follow the rotating rings on the lids.
  const sag=Math.min(15,muzzle.distanceTo(hook.position)*.038)*(1-.84*tension);
  const routed=smooth((cast-.35)/.65);
  bow.bend.lerpVectors(muzzle,hook.position,.15).lerp(bow.world,bowMix*routed);
  aft.bend.lerpVectors(bow.bend,hook.position,.68).lerp(aft.world,aftMix*routed);
  a.copy(muzzle);
  function run(start,end,count){
   const amount=sag*start.distanceTo(end)/Math.max(1,hook.position.distanceTo(muzzle));
   for(let i=1;i<=count;i++){
    const t=i/count;
    b.lerpVectors(start,end,t);b.y-=amount*4*t*(1-t);
    section(a,b);a.copy(b);
   }
  }
  run(muzzle,bow.bend,4);run(bow.bend,aft.bend,10);run(aft.bend,hook.position,8);
  if(cast===1)for(const q of loads){
   a.copy(hook.position).addScaledVector(tangent,9*size);section(a,q.at,1.15);
  }
  line.instanceMatrix.needsUpdate=true;
 }
 // Project the shot endpoints onto the current camera axes. Keep space
 // for the flight arc and cancel control, then follow the reel to the bow.
 // Place the line across the image. Looking down the line can hide a
 // catch behind the foremast, particularly on a portrait display.
 function angle(){
  const job=gunJob();
  if(!job)return null;
  // Keep the same camera side as the bow passes the prize.
  const p=DeckTactics.local(job.launch,DeckSalvage.position(job.r));
  const reach=p.x-(mount(compact()).x-310)*world.root.scale.x;
  // See the muzzle from ahead of the foremast. Keep some of the
  // near rail in view instead of looking straight down the bowsprit.
  const side=reach*p.z>0?-1:1;
  const turn=Math.min(1.04,Math.atan2(Math.abs(p.z),Math.abs(reach)));
  return side>0?turn:Math.PI-turn;
 }
 function framing(w,h,sin,cos,v,u){
  const job=gunJob();if(!job)return null;
  const p=DeckTactics.local(s,DeckSalvage.position(job.r)),small=compact();
  const at=mount(small),x=310+(at.x-310)*world.root.scale.x,y=at.y+9*world.root.scale.y;
  const back=1-smooth((job.time-1.65)/(job.duration-1.65))*.86;
  const dx=(310+p.x-x)*back,dz=p.z*back;
  const across=dx*cos-dz*sin,up=-(dx*sin+dz*cos)*v+(-65-y)*u;
  const width=Math.abs(across)+260,height=Math.abs(up)+242;
  const side=w>680?110:32,top=h<490?72:124,bottom=h<490?73:128;
  const fit=Math.max(.1,Math.min((w-side)/width,Math.max(110,h-top-bottom)/height,2.7));
  return {x:x+dx*.5,y:(y-65)*.5+24,z:dz*.5,fit,dx:0,dy:(top-bottom)*.5};
 }
 return {setup,shot,framing,angle};
};
