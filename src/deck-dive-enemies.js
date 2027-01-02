/* Drowned guards, cutlasses and telegraphs use the dive's orthographic camera.
 * Guards share the boarding party's sprite stacks and cutlass grip. */
window.DeckDiveEnemies=function(scene){
 'use strict';
 const {batch,group}=StackShip,C=DeckDiveCombat;
 const {PI,sin,cos,min,max,atan2}=Math;
 const ink='#1a1523',eye='#78ffde',danger='#ff6340',foam='#effffe';
 const lit=new THREE.MeshBasicMaterial();
 const root=group(scene),guards=[];
 root.name='Underwater melee';
 function arc(parent,radius,color){
  const blade=group(parent);
  batch(blade,p=>{
   for(let j=0;j<24;j++){
    const a=j*.052,r=radius*(.91+.09*cos(a));
    p(r*cos(a),0,r*sin(a),7-j*.18,2,7-j*.16,j<6?foam:color);
    if(j<13)p((r-11)*cos(a),0,(r-11)*sin(a),4,2,4,color);
   }
   for(let j=0;j<6;j++)p(radius-6*j,0,0,6,2,6-j*.7,foam);
  },lit);
  return blade;
 }
 const slash=arc(root,C.reach-7,'#67e3f0');
 function skeleton(index){
  const obj=group(root),rig=group(obj),blade=group(rig);
  const {parts}=DeckPerson.skeleton(rig,[3,5,4,6,0,7,1,2][index%8]);
  obj.name='Drowned guard '+index;
  // A diver is centred at the waist. Reparent each joint once so the
  // six pieces can separate on defeat without changing the shared meshes.
  const scale=4,waist=39;
  function joint(part,x,y,z=0){
   const pivot=group(rig);
   pivot.position.set(x,y,z);pivot.add(part);
   part.position.set(-x,part.position.y*scale-waist-y,0);
   part.scale.setScalar(scale);
   return pivot;
  }
  const head=joint(parts.head,0,10),torso=joint(parts.body,0,0);
  const arm=joint(parts.armL,parts.armL.userData.palm.x*scale,1);
  const feet=[joint(parts.legL,-5.6,-15),joint(parts.legR,5.6,-15)];
  batch(head,p=>{
   for(const side of [-1,1])p(side*7,13.1,9,2.2,1.5,2.6,eye);
  },lit);
  const palm=parts.armR.userData.palm,right=joint(parts.armR,palm.x*scale,1,3);
  blade.position.copy(right.position);blade.add(right);
  right.position.set(0,0,0);right.rotation.z=PI/2;
  const sword=DeckProps.make(blade,'cutlass','Drowned cutlass');
  sword.position.set(-palm.y*scale,0,0);sword.rotation.y=PI/2;
  sword.scale.setScalar((C.enemyReach-blade.position.x-sword.position.x)/15.2);
  const meter=group(obj),pip=group(meter),warn=group(obj),mark=group(obj),spark=group(obj);
  meter.position.set(0,51,48);
  batch(meter,p=>{
   p(0,0,0,44,2,8,ink);p(-10,2,2,18,2,4,danger);
  },lit);
  batch(pip,p=>p(10,2,2,18,2,4,danger),lit);
  batch(mark,p=>{
   p(0,50,65,10,3,18,ink);p(0,52,67,6,3,14,danger);
   p(0,51,58,9,4,7,ink);p(0,54,59,6,2,5,'#ffce64');
  },lit);
  batch(warn,p=>{
   for(let j=0;j<7;j++)p(31+j*10,40,-2,6,3,4,j%2?danger:'#ffce64');
   for(const side of [-1,1])for(let j=0;j<5;j++)p(96-3*j,40,side*3*j-2,5,3,5,danger);
  },lit);
  batch(spark,p=>{
   for(let j=0;j<8;j++){
    const a=j*PI/4,r=24+j%2*10;
    p(r*cos(a),55,r*sin(a),5,3,5,j%2?foam:'#ffa858');
   }
  },lit);
  const sweep=arc(obj,C.enemyReach-7,danger);
  const bones=[torso,head,blade,arm,...feet].map((part,i)=>({part,base:part.position.clone(),angle:i*2.4}));
  function pose(e,t){
   const danger=e.mode==='warn',strike=e.mode==='strike',dead=e.mode==='dead';
   const wind=danger?min(1,e.clock/C.warning):0,blow=strike?min(1,e.clock/.16):0;
   const wave=sin(e.phase+t*(e.mode==='chase'?6:3));
   const kick=e.flash/.19,breakup=dead?min(1,e.clock/.78):0;
   obj.position.set(e.x,-e.y,9);rig.scale.x=e.dir;
   rig.rotation.z=e.dir*(.04*wave+.35*kick-.12*wind);
   head.rotation.y=.29;head.rotation.z=.05*wave+.18*wind;
   arm.rotation.z=-.48+.18*wave-.65*wind;
   blade.rotation.z=danger||strike?atan2(-sin(e.angle),e.dir*cos(e.angle))+wind*1.02+(strike?1.02-1.9*blow:0):-.88+.12*wave;
   feet[0].rotation.z=-.49+wave*.36;feet[1].rotation.z=.11-wave*.43;torso.rotation.z=0;
   for(const {part,base,angle} of bones){
    part.position.copy(base);part.scale.setScalar(1-breakup*breakup);
    if(dead){
     part.position.x+=cos(angle)*breakup*51;
     part.position.y+=sin(angle)*breakup*44-breakup*breakup*55;
     part.rotation.z+=cos(angle)*breakup*5;
    }
   }
   meter.visible=!dead&&e.mode!=='patrol';pip.visible=e.hp===2;
   warn.visible=mark.visible=danger;
   warn.rotation.z=-e.angle;warn.scale.x=.55+.45*wind;
   mark.scale.y=1+.055*sin(t*20);
   spark.visible=kick>0;spark.scale.setScalar(1.5-kick);spark.rotation.z=kick*.7;
   sweep.visible=strike;
   sweep.position.z=47;sweep.rotation.z=-e.angle+1.02-blow*1.9;
  }
  return {root:obj,pose};
 }
 function paint(s,cam){
  root.visible=s.phase==='swim';
  if(!root.visible)return;
  const a=s.captain;
  slash.visible=a.swing>0;
  if(slash.visible){
   const u=1-a.swing/C.swingTime;
   slash.position.set(a.x,-a.y,81);
   slash.rotation.z=-a.swingAngle+1.03-2.15*u;
   slash.scale.setScalar(.74+.26*sin(PI*u));
  }
  for(const [i,e] of s.skeletons.entries()){
   const actor=guards[i]??=skeleton(i);
   actor.root.visible=(e.hp>0||e.clock<.78)&&e.x>=cam.x-120&&e.x<=cam.x+cam.w+120&&e.y>=cam.y-120&&e.y<=cam.y+cam.h+120;
   if(actor.root.visible)actor.pose(e,s.clock);
  }
  for(let i=s.skeletons.length;i<guards.length;i++)guards[i].root.visible=false;
 }
 return {paint,guards,root};
};
