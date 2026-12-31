/* Bow recovery gun. The ship carries the swivel, the sea carries the
   crates. Measure the physical ends after applying each object's pose. */
window.DeckSalvageGun=function(scene,world,cutter,motion,salvage){
 'use strict';
 const T=THREE,{batch,group}=StackShip,s=motion.state,compact=()=>s.shipId==='cutter2';
 const brass='#ffc457',gold='#ffdf87',iron='#273142',bronze='#ae6330',wood='#693725',steel='#80aeaf',red='#be4234';
 const base=group(world.root),turret=group(base),barrel=group(turret),spool=group(turret),tip=group(barrel);
 base.name='Salvage · bow gun';base.userData.cutterKeep=true;
 turret.position.y=31;barrel.position.y=5;tip.position.x=41;spool.position.set(-12,0,0);
 tip.name='Salvage · muzzle';
 // Carry the swivel on a reinforced continuation of the bowsprit. On
 // Nemesis the timber ends at 600 but the jib stay reaches 612. A gun
 // fitted halfway up the timber cannot fire a low shot through that stay.
 const mount=small=>small?{x:435,y:cutter.deck+32}:{x:621,y:world.levels[0].base.position.y+65};
 const extension=group(world.root);extension.userData.cutterKeep=true;
 extension.name='Salvage · bow saddle';
 batch(extension,p=>{
  p.line([-22,0,-14],[0,0,-6],5,wood);
  p.line([-22,0,-11],[0,0,-3],3,bronze);
  p(-1,0,-7,9,8,6,iron);p(-1,0,-2,10,9,1,brass);
  for(const x of [-16,-10])p(x,0,x*.4-7,2.5,6,7,brass);
 });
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
 // A forward-only shot no longer pays the line out through aft fairleads.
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
  extension.visible=show;extension.position.copy(base.position);
  extension.scale.setScalar(small?.32:1);
  hook.visible=!gunJob();
  if(show&&!gunJob()){
   turret.rotation.y=0;barrel.rotation.z=.37;barrel.position.x=0;spool.rotation.z=0;
   tip.getWorldPosition(hook.position);tip.getWorldQuaternion(hook.quaternion);
   hook.scale.setScalar(gunScale(small));
  }
 }
 // In an oblique cast, a box can be safely *behind* the muzzle. A plane
 // through the bow would teleport that load on frame one. Instead let
 // the bridle travel in either open half-plane beside the rising beak.
 // Only push it forward where its path actually sweeps through the bow.
 function haul(job){
  const location=DeckSalvage.position(job.r),p=DeckTactics.local(s,location);
  const h=(location.heading-s.heading)*Math.PI/180;
  const sling=job.items.length===2,first=job.items[0].slot?1:-1;
  const radius=sling?26*Math.cos(.91):26,angle=sling?h:h+first*.91;
  const dx=sling?-first*26*Math.sin(.91)*Math.sin(h):0;
  const dz=sling?first*26*Math.sin(.91)*Math.cos(h):0;
  const side=DeckTactics.local(job.launch,location).z<0?-1:1;
  const pull=smooth((job.time-1.65)/(job.duration-1.65));
  const at=mount(compact());
  guide.set(at.x,at.y,0).applyMatrix4(world.root.matrixWorld);
  const x=310+p.x+radius*Math.cos(angle),z=p.z+radius*Math.sin(angle);
  const cz=z+(guide.z+side*15-z)*pull;
  const stop=guide.x+40+Math.abs(dx);
  const bow=310+(at.x-310)*world.root.scale.x;
  const room=20+12*smooth((job.time-1.3)/.35);
  const clear=(x,z)=>bow+room-x-.8*Math.abs(cz+z);
  const cx=Math.max(x+(stop-x)*pull,clear(dx,dz),clear(-dx,-dz),bow-.55*Math.abs(cz));
  return {cx,cz,dx,dz,pull,sling};
 }
 function shot(job,loads){
  if(!loads.length)return;
  const age=job.time,cast=clamp((age-.5)/.8),tension=smooth((age-1.3)/.35);
  const {cx,cz,dx,dz,pull,sling}=haul(job),rise=smooth((pull-.67)/.33);
  const small=compact(),size=gunScale(small);
  hook.visible=true;
  target.set(0,0,0);
  for(let i=0;i<loads.length;i++){
   const {obj,eye,at}=loads[i],px=cx+(i?-dx:dx),pz=cz+(i?-dz:dz);
   const wave=DeckWaves.surface(s,px,pz)+5;
   obj.position.set(px,wave+(guide.y-(small?36:52)-wave)*rise,pz);
   obj.rotation.x*=1-rise;obj.rotation.z*=1-rise;
   eye.getWorldPosition(at);target.add(at);
  }
  target.divideScalar(loads.length);
  target.y+=sling?23:12;
  // Solve azimuth in ship space, including the brig's non-uniform scale.
  base.worldToLocal(bearing.copy(target));bearing.y-=36;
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
  a.copy(muzzle);
  for(let i=1;i<=22;i++){
   const t=i/22;
   b.lerpVectors(muzzle,hook.position,t);b.y-=sag*4*t*(1-t);
   section(a,b);a.copy(b);
  }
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
  if(!job)return salvage.aimPreview?0:null;
  // Keep the same camera side as the bow passes the prize.
  const p=DeckTactics.local(job.launch,DeckSalvage.position(job.r));
  const reach=p.x-(mount(compact()).x-310)*world.root.scale.x;
  // See the muzzle from ahead of the foremast. Keep some of the
  // near rail in view instead of looking straight down the bowsprit.
  // Clamp the viewpoint only, so the beak projects away from the line.
  const heading=Math.min(1.16,Math.atan2(Math.abs(p.z),reach));
  return p.z>0?Math.PI-heading:heading;
 }
 function framing(w,h,sin,cos,v,u){
  const job=gunJob();
  if(!job){
   if(!salvage.aimPreview)return null;
   // Leave the chart beside the manifest and expand it when the order
   // is given. The ship's centre, muzzle and entire sector stay in view.
   const r=DeckSalvage.gunRange,origin=DeckSalvage.gunOrigin(s);
   const sheet=salvage.aimPreview.panel,portrait=w<h;
   const bottomSheet=sheet&&sheet.left<54&&portrait;
   const side=sheet&&!bottomSheet?w-sheet.left:portrait&&!sheet?51:0;
   // Keep the sector inside the exposed sea, clear of the layer switcher,
   // the top strip and the moving manifest on a portrait phone.
   const top=portrait?(sheet?108:145):h<490?86:120;
   const bottom=bottomSheet?sheet.top-9:h-(sheet&&h<490?21:h<490?80:101);
   // Keep nearby prizes visible even while they are astern of the ship.
   const p=DeckTactics.local(s,DeckSalvage.position(salvage.aimPreview.r));
   const left=Math.max(-r*1.5,Math.min(-312,p.x-80)),right=Math.min(origin+1.5*r,Math.max(origin+r,p.x+80));
   const halfZ=Math.min(1.5*r,Math.max(r*Math.sin(Math.min(90,DeckSalvage.gunHalf)*Math.PI/180),Math.abs(p.z)+70));
   const fit=Math.min(Math.max(90,w-side-20)/(right-left+40),Math.max(88,bottom-top)/(2*halfZ*v+90));
   return {x:310+(right+left)/2,y:-53,z:0,fit,dx:side/2,dy:bottom>top?(top+bottom-h)/2:0};
  }
  // Use the same moving bridle as the shot, including signed x. The
  // camera must be able to see a prize which is abaft the gun.
  const {cx,cz,pull}=haul(job),rise=smooth((pull-.67)/.33);
  const dx=cx-guide.x,dz=cz-guide.z;
  const y=guide.y+9*world.root.scale.y,water=DeckWaves.surface(s,cx,cz)+5;
  const loadY=water+(guide.y-(compact()?36:52)-water)*rise;
  const across=dx*cos-dz*sin,up=-(dx*sin+dz*cos)*v+(loadY-y)*u;
  const width=Math.abs(across)+260,height=Math.abs(up)+242;
  const side=w>680?110:98,top=h<490?72:124,bottom=h<490?73:128;
  const fit=Math.max(.1,Math.min((w-side)/width,Math.max(110,h-top-bottom)/height,2.7));
  return {x:guide.x+dx*.5,y:(y+loadY)*.5+24,z:guide.z+dz*.5,fit,dx:0,dy:(top-bottom)*.5};
 }
 return {setup,shot,framing,angle};
};
