/* Drowned guards, cutlasses and telegraphs use the dive's orthographic camera.
 * Static blocks share the timber renderer. Only the joint transforms move. */
window.DeckDiveEnemies=function(scene){
 'use strict';
 const {batch,group}=StackShip,C=DeckDiveCombat;
 const {PI,sin,cos,min,max,atan2}=Math;
 const bone='#ebdbb3',ivory='#fff4cb',shade='#958879',iron='#343448',ink='#1a1523',
  gold='#e3a044',eye='#78ffde',danger='#ff6340',foam='#effffe';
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
  const obj=group(root),rig=group(obj),torso=group(rig),head=group(rig),blade=group(rig),arm=group(rig);
  const sash=['#b2392a','#237d7a','#8555ab'][index%3];
  obj.name='Drowned guard '+index;
  head.position.y=13;blade.position.set(10,6,4);arm.position.set(-10,6,1);
  // Squared jaw and disconnected teeth, deep sockets, torn sailor's scarf.
  batch(head,p=>{
   p(0,0,3,24,19,18,bone);p(0,0,21,19,16,3,ivory);
   p(0,10,4,20,3,10,ink);
   for(const side of [-1,1]){
    p(11*side,9,3,5,5,7,bone);
    p(6*side,10,13,12,5,3,ivory);
    p(8*side,11,12,6,4,2,ivory);
    p(6*side,10,3,8,5,3,bone);
   }
   p(0,11,8,3,3,7,ivory);p(0,9,0,16,4,3,shade);
   for(let k=-2;k<=2;k++)if(k!==1)p(k*3.4,11,.5,2.5,3,4,ivory);
   p(0,0,16,26,21,4,sash);p(-11,0,17,5,22,4,sash);
   for(let j=0;j<7;j++)p(-13-j*2,-6,14-j*.88,3,4,4-j*.3,sash);
   p(-13,6,3,3,3,5,gold);p(8,6,22,4,4,4,shade);
  });
  batch(head,p=>{for(const side of [-1,1])p(side*6,12,8,4,2,3,eye);},lit);
  batch(torso,p=>{
   p(0,-2,-14,5,6,29,shade);
   p(0,2,-4,3,4,16,bone);
   for(let j=0;j<4;j++){
    const w=21-j*2;
    p(0,0,7-j*4,w,7,2,bone);
    p(0,4,7-j*4,w-4,2,2,ivory);
   }
   p(0,0,-14,17,10,5,iron);p(0,6,-14,6,2,5,gold);p(0,7,-13,3,1,3,ink);
   p(-9,-1,-14,4,9,6,sash);p(-10,1,-23,4,3,11,sash);
   p(-12,1,-26,4,3,6,sash);
   p(-11,0,7,10,12,4,iron);p(-11,1,6,11,13,2,gold);
  });
  batch(arm,p=>{
   p(-2,0,-11,4,4,12,shade);p(-3,3,-19,4,5,11,bone);
   p(-3,4,-22,6,6,6,ivory);
  });
  // The shoulder, elbow, grip, guard and curved blade point along local +X.
  batch(blade,p=>{
   p(3,0,-3,10,5,5,shade);p(13,1,-2,10,4,4,bone);
   p(20,1,-4,6,5,8,ivory);p(22,2,-2,9,5,4,iron);
   p(28,2,-7,3,5,14,gold);p(23,2,-8,8,4,3,gold);
   for(let i=0;i<15;i++){
    const y=-2+max(0,i-7)**2*.16;
    p(31+i*2,2,y,2.5,4,i<12?5:3,'#8abdb9');
    p(31+i*2,4,y-.4,2.6,2,2,foam);
   }
  });
  const feet=[-1,1].map(side=>{
   const leg=group(rig);leg.position.set(side*5,-13,0);
   batch(leg,p=>{
    p(0,0,-11,4,4,12,bone);p(0,0,-14,5,6,5,ivory);
    p(-2,0,-23,3,4,10,shade);p(-1,0,-26,6,7,8,iron);
    p(-1,1,-20,7,8,2,gold);p(2,2,-28,11,9,4,iron);
   });return leg;
  });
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
