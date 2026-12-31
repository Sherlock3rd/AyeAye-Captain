/* The same skeleton rests on either flank. +Z is the muzzle direction.
   All coordinates are in the cat's own cells, before coat-specific pitch. */
window.DeckCatRest=(()=>{
'use strict';
const T=THREE,{PI,sin,cos,abs,max,min}=Math;
const clamp=x=>max(0,min(1,x));
function ease(x){x=clamp(x);return x*x*(3-2*x)}
const blend=(a,b,t)=>a+(b-a)*t;
const lift=new T.Vector3(0,2.7,0),back=new T.Vector3(0,0,-1);
const v=new T.Vector3(),tip=new T.Vector3(),delta=new T.Vector3();
const rot=new T.Quaternion(),world=new T.Quaternion(),angles=new T.Euler();
const frame=new T.Matrix4(),sub=new T.Matrix4();
// Spine = curvature per cell, pitch, roll, lateral offset.
// Head and paw targets are centre positions followed by pitch, yaw, roll.
// Tail headings are unwrapped from the base to the tip. The two
// flanks have different reach, so the foreground paw can fold over the eye.
const sit={
 spine:[0,-.74,.02,0],head:[0,29,10,-.035,0,0],
 fore:[3.45,2.7,12,0,.04,0],far:[-3.45,2.7,12,0,-.04,0],
 hind:[7.5,2.7,2,0,.49,0],rear:[-7.5,2.7,2,0,-.49,0],
 tail:[1.62,2.57,3.45],eyes:0
};
const prone={
 spine:[.006,.04,.105,-.2],head:[1.1,13.2,15.8,.18,.15,.14],
 fore:[4.8,2.7,22,0,.08,0],far:[-4.7,2.7,21,0,-.08,0],
 hind:[8.1,2.7,-2,0,.3,.38],rear:[-7.2,2.7,-2,0,-.23,-.14],
 tail:[.88,2.14,3.04],eyes:1
};
const curl={
 spine:[.049,.13,.51,-3],head:[5.7,12.8,12.5,.23,1.31,.41],
 fore:[14.4,2.7,16,.03,1.09,.2],far:[12.6,2.7,9,0,1.14,.2],
 hind:[11.6,2.7,-4,0,.9,.6],rear:[7.2,2.7,-4,.06,.55,.26],
 tail:[1.55,2.59,3.06],eyes:1
};
const cover={
 ...curl,spine:[.052,.13,.89,-3],head:[4.7,11.2,13.2,.38,1.46,.87],
 fore:[18.1,14.6,16.7,.46,.4,-1.46],far:[11.4,2.7,9,0,1.31,.45]
};
const side={
 spine:[.012,.002,1.34,-2.6],head:[1.83,11.7,19,-.18,1.18,1.24],
 fore:[14.8,10.8,9.1,.7,.43,-.77],far:[13.5,2.7,12,.07,1.3,.8],
 hind:[10.15,3.3,-19,.03,1.95,1.1],rear:[12.4,2.7,-3.5,0,1.28,.32],
 tail:[.4,.97,1.9],eyes:1
};
const belly={
 spine:[.003,-.135,2.96,-.5],head:[1.2,11.4,20.15,-.83,1.22,1.78],
 fore:[-5.8,25.9,3.7,2.32,.36,-2.86],far:[6,25,2.7,2.1,-.23,3.01],
 hind:[-7.2,20.5,-16,-.58,-.42,2.62],rear:[7.6,21.8,-13.6,-.67,.22,2.79],
 tail:[-.12,.03,.79],eyes:1
};
// A single long stretch at the top of a roll.
const stretch={
 ...belly,head:[0,11.5,19.6,-1.18,1.02,1.88],
 fore:[-14,22.8,22.5,.13,-.64,-2.76],far:[16.4,23.1,23,.17,.57,2.64],
 hind:[-6.8,7.1,-23,-.12,-2.61,1.51],rear:[6.6,7.9,-22,-.08,2.41,1.58]
};
const keys={sit,prone,curl,cover,side,belly,stretch};
const bends={
 cover:[[14.9,17.6,5.1],null],side:[[11.9,14,6.1],null],
 belly:[[-9.6,21.4,7],[10.3,21.45,6.1]],
 stretch:[[-12.35,18.75,11.7],[13.3,19.9,12.6]]
};
for(const [key,pose] of Object.entries(keys)){
 const [left,right]=bends[key]||[];
 pose.crook=left||pose.fore.slice(0,3);pose.elbow=right||pose.far.slice(0,3);
}
const tracks=['spine','head','fore','far','hind','rear','tail','crook','elbow'];
function sample(shape,nap){
 const {kind,age,duration,hold}=nap;
 const time=hold?6:min(age,(duration-age)*1.36);
 const weight=ease(time/.9);
 let a=sit,b=sit,t=0;
 if(kind!=='sit'){
  b=prone;t=ease((time-.94)/1.2);
  if(time>2.14&&kind!=='prone'){
   a=prone;b=kind==='side'||kind==='belly'?side:curl;t=ease((time-2.14)/1.65);
   if(time>3.79&&(kind==='cover'||kind==='belly')){
    a=b;b=keys[kind];t=ease((time-3.79)/1.35);
    if(!hold&&kind==='cover'&&age>duration*.51){
     // Release the covering paw, extend the hip, then let the back uncurl.
     a=cover;b=side;t=ease((age-duration*.51)/2.3);
     if(time<5.14){a=b;t=0}
    }
    if(!hold&&kind==='belly'&&time>5.14){
     a=belly;b=stretch;t=ease((time-5.14)/1.78);
    }
   }
   if(kind==='cover'&&!hold&&age>duration*.61&&time<=3.79)b=side;
  }
 }
 for(const k of tracks){
  const p=shape[k];for(let i=0;i<p.length;i++)p[i]=blend(a[k][i],b[k][i],t);
 }
 shape.eyes=blend(a.eyes,b.eyes,t);
 shape.cover=blend(a===cover?1:0,b===cover?1:0,t);
 return weight;
}
// Pose the same surface along an arc of constant length. Shell rows are
// grouped by Z to avoid evaluating the spine once per triangle corner.
// Split merged quads at the same spine samples on both sides of a seam.
// Otherwise the chord of a long board separates from adjacent curved rows.
function flexibleShell(source){
 const inPos=source.attributes.position.array,inNorm=source.attributes.normal.array;
 const inCol=source.attributes.color.array,vertices=[],normals=[],colors=[],indices=[];
 function vertex(i,j,t){
  for(let k=0;k<3;k++){
   vertices.push(blend(inPos[i+k],inPos[j+k],t));
   normals.push(inNorm[i+k]);
   colors.push(blend(inCol[i+k],inCol[j+k],t));
  }
 }
 for(let i=0;i<inPos.length;i+=12){
  let a=i,b=i+3,c=i+6,d=i+9;
  if(inPos[a+2]===inPos[b+2])[a,b,c,d]=[b,c,d,a];
  const cuts=max(1,Math.round(abs(inPos[b+2]-inPos[a+2])));
  for(let j=0;j<=cuts;j++){
   const q=vertices.length/3;
   vertex(a,b,j/cuts);vertex(d,c,j/cuts);
   if(!j)continue;
   if(source.index.array[i/2+1]===i/3+1)indices.push(q-2,q,q+1,q-2,q+1,q-1);
   else indices.push(q-2,q+1,q,q-2,q-1,q+1);
  }
 }
 const g=new T.BufferGeometry();
 for(const [name,a] of [['position',vertices],['normal',normals],['color',colors]])
  g.setAttribute(name,new T.Float32BufferAttribute(a,3));
 g.setIndex(indices);return g;
}
const templates=new WeakMap();
function prepare(r){
 if(!templates.has(r.shell))templates.set(r.shell,flexibleShell(r.shell.body));
 const template=templates.get(r.shell),body=template.clone(),rows=new Map(),shape={};
 for(const key of tracks)shape[key]=sit[key].slice();
 const attr=body.attributes.position.array;
 for(let j=0;j<attr.length;j+=3){
  const z=attr[j+2];if(!rows.has(z))rows.set(z,[]);rows.get(z).push(j);
 }
 body.attributes.position.setUsage(T.DynamicDrawUsage);
 body.attributes.normal.setUsage(T.DynamicDrawUsage);
 body.boundingSphere=new T.Sphere(new T.Vector3(),55);
 return {geometry:body,source:template.attributes,rows,shape};
}
function section(z,p){
 const {k,tx,ty,tilt,roll}=p,a=k*z,h=cos(tilt);
 frame.makeRotationFromEuler(angles.set(tilt,a,roll,'YXZ'));
 const x=k?(1-cos(a))/k:0;
 return frame.setPosition(tx+x*h,ty-sin(tilt)*z,k?sin(a)*h/k:z*h);
}
function point(out,p,x,y,z){
 return out.set(x,y,0).applyMatrix4(section(z,p));
}
function squash(p){
 // A ragdoll's side ruff spreads out when it takes her weight.
 return p.shape.eyes*(.44+max(0,-9.6-p.minY)*.93);
}
function torso(r,p,w,breath){
 const {geometry,rows}=r.bed;
 const b=r.body,source=r.bed.source;
 const a=source.position.array,n=source.normal.array;
 const {position,normal}=geometry.attributes,q=position.array,nn=normal.array;
 const scale=1+breath*.023*w;
 let low=100;p.ty=0;
 for(const [z,row] of rows){
  const m=section(z,p).elements;
  for(let j=0;j<row.length;j++){
   const i=row[j],x=a[i],y=(a[i+1]-16)*scale;
   q[i]=x*m[0]+y*m[4]+m[12];
   q[i+1]=x*m[1]+y*m[5]+m[13];
   q[i+2]=x*m[2]+y*m[6]+m[14];
   low=min(low,q[i+1]);
   for(let axis=0;axis<3;axis++)
    nn[i+axis]=n[i]*m[axis]+n[i+1]*m[4+axis]+n[i+2]*m[8+axis];
  }
 }
 // Soft outer fur gives slightly at the contact patch.
 p.minY=low;
 const rest=1.06+squash(p)*w;
 p.ty=max(-low-rest*w,blend(16+b.position.y,-low-rest,w));
 for(let j=1;j<q.length;j+=3)q[j]=max(.035,q[j]+p.ty);
 position.needsUpdate=normal.needsUpdate=true;
 b.position.set(0,0,0);b.rotation.set(0,0,0);b.geometry=geometry;
}
// Support the actual rotated shell on the planks, including the ear tips.
function lowest(mesh,matrix){
 const a=mesh.geometry.attributes.position.array,e=matrix.elements;
 let height=1e3;
 for(let i=0;i<a.length;i+=3)height=min(height,a[i]*e[1]+a[i+1]*e[5]+a[i+2]*e[9]);
 return height+e[13];
}
function ground(mesh){
 mesh.updateMatrix();
 let y=lowest(mesh,mesh.matrix);
 for(const part of mesh.children){
  if(!part.visible)continue;
  part.updateMatrix();y=min(y,lowest(part,sub.multiplyMatrices(mesh.matrix,part.matrix)));
 }
 if(y<0)mesh.position.y-=y;
}
function tuck(r,p,s,w,breath,time){
 const {head,ears,hairs,shell,eyes}=r;
 const h=s.head,m=p.sign;
 const nod=(1-s.eyes)*w*Math.pow(max(0,sin(time*.81)),4);
 head.position.lerp(v.set(h[0]*m,h[1]+.25*breath-.56*nod,h[2]),w);
 rot.setFromEuler(angles.set(h[3]+breath*.014+.09*nod,
   m*(h[4]+.07*nod),m*h[5]+nod*.21*cos(time*1.93),'YXZ'));
 head.quaternion.slerp(rot,w);
 const shut=max(s.eyes,nod);
 if(shut>.74)eyes.geometry=shell.blink;
 else if(shut>.31)eyes.geometry=shell.sleepy;
 hairs.scale.x=1-.29*w*s.eyes;
 for(let i=0;i<2;i++){
  const f=i?1:-1,ear=ears[i],twitch=max(0,cos(time*2.6+f*2))**45;
  const fold=f*m<0?min(1,abs(h[5])*.86):0;
  ear.rotation.set(blend(ear.rotation.x,-.17-fold*.63-.16*twitch,w),
   blend(ear.rotation.y,f*(.36+.09*twitch),w),
   blend(ear.rotation.z,f*(.34*fold-.04),w));
 }
 ground(head);
}
function aim(mesh,to){
 delta.subVectors(to,mesh.position);
 mesh.scale.y=max(.18,delta.length()/13);
 // Point local -Y along the limb using the same bend plane as walking.
 // A shortest-arc turn from straight down flips at an upturned wrist.
 mesh.rotation.set(Math.atan2(-delta.z,Math.hypot(delta.x,delta.y)),0,
  Math.atan2(delta.x,-delta.y),'ZXY');
 ground(mesh);
}
function limbs(r,p,s,w,time){
 const m=p.sign,flex=max(0,cos(time*1.47))**10;
 for(const link of r.legs){
  const {s:sign,end,leg,paw}=link;
  const close=sign*m>0,front=end>0;
  const to=front?(close?s.fore:s.far):(close?s.hind:s.rear);
  const knead=close&&front?flex*min(1,max(0,(to[1]-3)/8)):0;
  rot.setFromEuler(angles.set(to[3]+knead*.11,m*to[4],m*to[5],'YXZ'));
  paw.quaternion.slerp(rot,w);
  v.set(m*to[0],to[1]+knead*.57,to[2]-knead*.53);
  // Once rolled over, aim in face space. The different cheek thicknesses
  // and ear lengths lift each tilted head by a slightly different amount.
  if(front&&close&&s.cover){
   delta.set(3.6*m,2.25,12.85).applyQuaternion(r.head.quaternion).add(r.head.position);
   v.lerp(delta,s.cover);
  }
  v.sub(delta.copy(lift).applyQuaternion(rot));
  paw.position.lerp(v,w);ground(paw);
  // Attach the upper leg to a point on the curved back. The paw stays
  // planted or rolls with its own wrist rather than following the torso.
  const x=sign*(front?4.7:5.1);
  point(leg.position,p,x,0,end*9.4);
  tip.copy(lift).applyQuaternion(paw.quaternion).add(paw.position);
  if(front){
   const joint=close?s.crook:s.elbow;
   v.set(joint[0]*m,joint[1],joint[2]);
   if(v.distanceTo(tip)>2.1&&w>.99&&s.eyes>.98){
    if(!link.lower){
     link.lower=leg.clone();link.lower.name='wrist';
     link.lower.scale.set(.75,1,.75);r.root.add(link.lower);
    }
    const lower=link.lower;
    lower.visible=true;lower.position.copy(v);
    aim(lower,tip);tip.copy(lower.position);
   }
  }
  aim(leg,tip);
 }
}
const q0=new T.Quaternion(),q1=new T.Quaternion(),hold=new T.Quaternion();
function train(r,p,s,w,time,blue){
 const chain=r.tail,m=p.sign;
 point(tip,p,0,2,-15);
 chain[0].position.copy(tip);
 world.identity();hold.identity();
 let floor=0;
 for(let i=0;i<3;i++){
  const link=chain[i];
  hold.multiply(link.quaternion);
  // Lower the tail and fold it around the flank in a consistent direction.
  // Taking the shortest arc independently at each frame can flip the tip.
  const level=blue?3.95:6.1;
  const pitch=Math.asin(max(-.84,min(.38,(level-tip.y)/10)));
  const yaw=-m*(s.tail[i]+(i===2?.105*sin(time*1.21):0));
  q0.setFromEuler(angles.set(pitch*w,yaw*w,0,'YXZ'));
  q1.identity().slerp(hold,1-w).premultiply(q0);
  link.quaternion.copy(world).invert().multiply(q1);
  world.copy(q1);
  frame.makeRotationFromQuaternion(world).setPosition(tip);
  floor=min(floor,lowest(link,frame));
  tip.addScaledVector(v.copy(back).applyQuaternion(world),10);
 }
 chain[0].position.y-=floor;
}
function draw(r,c){
 const nap=c.nap;
 if(!nap||nap.age<=0||nap.age>=nap.duration)return;
 const bed=r.bed||(r.bed=prepare(r)),s=bed.shape;
 const w=sample(s,nap);if(!w)return;
 const blue=r.breed==='蓝猫',m=blue?1:-1;
 const t=c.phase,breath=sin(t*(blue?2.12:1.87))*.8+.19*sin(t*3.9);
 const p=bed;
 p.sign=m;p.k=s.spine[0]*m*w;p.tilt=s.spine[1]*w;
 p.roll=s.spine[2]*m*w;p.tx=s.spine[3]*m*w;
 torso(r,p,w,breath);
 tuck(r,p,s,w,breath,t);
 limbs(r,p,s,w,t);
 // Ease the long tail around the body more slowly than the hips.
 const sweep=nap.hold?1:ease(min(nap.age,nap.duration-nap.age)/1.54);
 train(r,p,s,sweep,t,blue);
 r.shadow.position.set(m*w*s.eyes*2,1.11,0);
 if(!bed.chin){
  bed.chin=r.shadow.clone();r.root.add(bed.chin);
  bed.chin.scale.set(.94,.57,1);
 }
 bed.chin.visible=s.eyes>.8;
 bed.chin.position.set(r.head.position.x,1.14,r.head.position.z);
 r.shadow.scale.set(1+s.eyes*w*.43,1-.18*w*(1-s.eyes),1);
}
function reset(r){
 if(!r.bed||r.body.geometry===r.shell.body)return;
 r.body.geometry=r.shell.body;r.hairs.scale.x=1;
 if(r.bed.chin)r.bed.chin.visible=false;
 r.shadow.position.set(0,1.6,1);r.shadow.scale.set(1,1,1);
 r.tail[0].position.set(0,18,-15);
 for(const {leg,paw,lower} of r.legs){
  leg.rotation.set(0,0,0,'XYZ');
  paw.quaternion.identity();if(lower)lower.visible=false;
 }
}
return {draw,reset};
})();
