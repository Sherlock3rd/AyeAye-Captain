/* Flintlock, viewed down +Z. Cut every layer on the same pixel grid as
   the crew, at a finer pitch for the lock, the trigger and the bore. */
window.DeckMusket=(()=>{
'use strict';
const T=THREE,cell=.17;
const point=(x,y,z)=>new T.Vector3(x,y,z).multiplyScalar(cell);
const trigger=point(1,-.5,0),fore=point(-2.6,-2,14.7),muzzle=point(0,4.5,88.5);
let geometry,portraitGeometry,material,flashShape,flashLight;
function carve(){
 const a=DeckOfficerShapes.volume(),{put,path,oval,box}=a;
 a.use('musket');
 const walnut=['#351e22','#5e2821','#833823','#a34e26','#c06c35','#e29a50'];
 const brass=['#5b361e','#975623','#cb812f','#f3b94e','#ffe38c','#fff3bd'];
 const steel=['#141521','#242332','#353948','#546072','#8698a5','#c0ccd0'];
 // Stations give the underside, comb and half width of a walnut stock.
 // The wrist narrows and rises into the bed for the barrel.
 const sections=[[-24,-12,2,3],[-21,-12,2,4],[-13,-8,3,4],[-9,-5,3,3],
   [-6,-4,2,3],[-2,-3,2,2.5],[2,-3,2,3],[6,-4,3,4],[13,-3,3,4],
   [17,-2,3,3],[54,-1,3,3],[71,0,3,2.75]];
 for(let z=-24,k=1;z<=71;z++){
  if(z>sections[k][0])k++;
  const lo=sections[k-1],hi=sections[k],t=(z-lo[0])/(hi[0]-lo[0]);
  const at=i=>Math.round(lo[i]+(hi[i]-lo[i])*t);
  const bottom=at(1),top=at(2),r=at(3);
  for(let y=bottom;y<=top;y++){
   const edge=Math.min(top-y,y-bottom),w=r-(edge===0?1:0);
   for(let x=-w;x<=w;x++){
    const grain=(y-Math.floor(z*.27+.58*Math.sin(z*.41+y*.27))+48)%5;
    const c=y===top?5:y===bottom?1:y===bottom+1?2:grain===0?4:grain===3?2:3;
    put(x,y,z,z<=-23?brass[y===top?4:y===bottom?1:z===-23?3:2]:walnut[c]);
   }
  }
 }
 // Cheek rest, heel return, pin heads and diamond inlays on both cheeks.
 for(const s of [-1,1]){
  path([[s*4,-7,-21],[s*4,-3,-12]],.93,walnut[2]);
  path([[s*4,-6,-21],[s*4,-2,-12]],.67,walnut[4]);
  oval(s*5,-4,-17,.85,2.25,2.15,brass[2],1.2);
  put(s*5,-3,-17,brass[4]);put(s*5,-4,-17,steel[1]);
  for(const z of [-21,-10,16,34,52,67])put(s*(z===-21?4:3),z<0?-1:1,z,brass[4]);
 }
 box(0,2,-21,2,0,2,brass[3]);put(0,2,-20,steel[1]);
 // An octagonal breech, a slimmer round barrel and a dark recessed bore.
 for(let z=1;z<=88;z++){
  const r=z<=16?3.6:z>=86?3.3:2.92;
  for(let x=-3;x<=3;x++)for(let v=-3;v<=3;v++){
   const d=x*x+v*v;
   if(d>r*r||z>76&&d<=2)continue;
   const shade=v===3?5:v===2?4:v===1?3:v===0?2:v===-1?1:0;
   put(x,v+4,z,z===86?brass[Math.min(4,shade)]:steel[d<=5&&z>=76?0:z===88?3:shade]);
  }
 }
 // The ramrod sits below the forestock. Each band wraps the entire
 // section with a bevel at its two upper corners.
 for(let z=15;z<=76;z++){
  const y=z<26?-3:-2;
  for(let x=-1;x<=1;x++)put(x,y,z,steel[x===0?2:4]);
 }
 box(0,-2,76,1,1,1,brass[2]);
 for(const z of [20,43,69]){
  const foot=z===20?-4:-3;
  for(let i=0;i<3;i++)for(let y=foot;y<=7;y++){
   const w=y===7?1:y===6||y===foot?3:4;
   for(let x=-w;x<=w;x++){
    if(Math.abs(x)<w&&y>foot&&y<7)continue;
    const tone=y===7?5:y>4?4:y<0?1:i===0?2:3;
    put(x,y,z+i,brass[tone]);
   }
  }
 }
 box(0,7,80,0,1,1,brass[3]);put(0,8,80,brass[5]);
 box(0,8,14,1,0,0,steel[1]);put(0,8,14,null);
 // A real opening under the trigger. The bow returns to the wrist.
 path([[0,-3,-4],[0,-4,1],[0,-7,3],[0,-7,9],[0,-5,11],[0,-3,12]],1.07,brass[2],[1.6,1,1]);
 path([[1,-6,2],[1,-7,5],[1,-7,9],[1,-4,11]],.65,brass[4]);
 path([[0,-2,5],[0,-5,5],[0,-6,4]],.81,steel[2]);
 // Side plate, the steel cock and its jaws, flint, pan and frizzen.
 for(const s of [-1,1]){
  oval(s*4,.6,7,1.26,2.25,7.6,brass[2],2.7);
  path([[s*5,2,3],[s*5,2,11]],.74,brass[4]);
  for(const z of [3,11])put(s*5,0,z,steel[1]);
 }
 oval(5,2,4,1.16,2,2,steel[3]);put(6,2,4,brass[4]);
 path([[5,3,4],[5,6,1],[5,9,2]],1.15,steel[1]);
 path([[6,3,4],[6,6,1],[6,9,2]],.71,steel[3]);
 box(5,8,3,1,0,2,steel[3]);box(5,10,3,1,0,2,steel[2]);
 box(5,9,5,1,0,1,'#edd5a1');put(5,11,2,steel[4]);
 box(5,4,9,1,0,2,brass[3]);
 path([[5,4,11],[5,7,10],[5,9,10]],.98,steel[3]);
 return a.pieces.get('musket');
}
function shape(){
 if(!geometry){
  geometry=DeckOfficers.stackGeometry(carve()).scale(cell,cell,cell);
  material=new T.MeshLambertMaterial({vertexColors:true});
 }
 return geometry;
}
// Match the two existing gloved palms in the inspection animation. Bake
// this fixed transform once, leaving its animated pivot on the chest.
function portrait(){
 if(!portraitGeometry){
  const grip=new T.Vector3(-6.84,-4.18,-.85).multiplyScalar(.35);
  const axis=new T.Vector3(15.01,9.53,.38).normalize();
  const across=new T.Vector3().crossVectors(new T.Vector3(0,1,0),axis).normalize();
  const up=new T.Vector3().crossVectors(axis,across);
  const frame=new T.Matrix4().makeBasis(across,up,axis);
  frame.setPosition(grip.sub(trigger.clone().applyMatrix4(frame)));
  // The ordinary stack has six axis-aligned Int8 normals. A diagonal
  // portrait needs fractional normals once the rotation is baked.
  portraitGeometry=shape().clone();
  portraitGeometry.setAttribute('normal',new T.Float32BufferAttribute(geometry.attributes.normal.array,3));
  portraitGeometry.applyMatrix4(frame);
 }
 return portraitGeometry;
}
function create(parent,name){
 const gun=new T.Mesh(shape(),material);
 gun.name=name;gun.visible=false;parent.add(gun);
 flashShape??=new T.OctahedronGeometry(1);
 flashLight??=new T.MeshBasicMaterial({color:0xffe19a});
 const flash=new T.Mesh(flashShape,flashLight);
 flash.name='Musket flash';flash.visible=false;flash.position.copy(muzzle);gun.add(flash);
 return {gun,flash};
}
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
function socket(gun,at){
 return at.clone().applyQuaternion(gun.quaternion).add(gun.position);
}
// The older brig and skeleton puppets have a single rigid forearm.
// Add an upper sleeve in their own paint and pivot at the elbow.
function enemyGrip(m,side,goal){
 const arm=side<0?m.parts.armL:m.parts.armR,mesh=arm.children[0];
 let limb=arm.userData.limb;
 if(!limb){
  const mat=new T.Matrix4(),ink=new T.Color();
  mesh.getMatrixAt(0,mat);mesh.getColorAt(2,ink);
  const palm=new T.Vector3().setFromMatrixPosition(mat);
  const sleeve=StackShip.batch(m.root,p=>p(0,0,-.5,2.15,2.15,1,ink));
  limb=arm.userData.limb={palm,sleeve};
 }
 const {palm,sleeve}=limb;
 const start=new T.Vector3(palm.x,10,0).applyQuaternion(m.parts.body.quaternion).add(m.parts.body.position);
 const axis=goal.clone().sub(start),d=axis.length(),length=-palm.y;
 axis.normalize();
 const along=(d*d+16-length*length)/(2*d);
 const bend=new T.Vector3(side*.72,-1,.3);
 bend.addScaledVector(axis,-bend.dot(axis)).normalize();
 const elbow=start.clone().addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,16-along*along)));
 sleeve.visible=true;DeckPoses.bar(sleeve,start,elbow);
 arm.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),goal.clone().sub(elbow).normalize());
 arm.position.copy(goal).sub(palm.clone().applyQuaternion(arm.quaternion));
}
// Lateral and forward offsets in the line of fire, turn of the torso
// and height of the lock above the shoulder. Leave space for the brim,
// beard and hair on each sculpt while both hands stay on the stock.
const aimFit=[
 [3.6,5.1,.96,.38],[3.85,5.17,.88,.38],[5.23,4.07,1.015,.38],[3.43,5.09,1.04,.38],
 [3.96,5.2,.88,.38],[3.98,4.85,.96,.38],null,[4.3,4.62,.96,.17],
 [4.65,4.65,.88,.38],[3.61,5.14,.96,.38],[3.98,4.85,.96,.38],[3.6,5.24,.96,.38],
 [4.8,4.7,.88,-.15],[4.8,4.51,.96,.38],[3.6,4.7,.88,.38],[4.4,4.7,.96,.38]
];
const simple=[3.85,4.52,.48,.16];
function hold(m,kit,t,clock,moving){
 const {gun,flash}=kit,{body,head}=m.parts,o=m.officer;
 const kick=Math.min(1,(t.shotFlash||0)/.2);
 const reload=t.weaponReload||0;
 const loading=smooth((5.78-reload)/.5)*smooth((reload-1)/.6);
 const port=moving?1:loading;
 const [across,ahead,turn,lift]=aimFit[o?.id]||simple;
 const stance=.32,open=turn*(1-port)+.77*port;
 const dip=-.035-.12*kick-port*(.84+.05*Math.sin(clock*5));
 const shoulder=o?.id===7?11.025:o?.shoulder||10;
 body.position.y=0;body.rotation.set(0,open-stance,0);
 if(head)head.rotation.set(.095+.26*port,-open+.73*port,-.107,'YXZ');
 if(!moving)m.root.rotation.y+=stance;
 gun.rotation.set(dip,-stance-.37*port,0,'YXZ');
 const x=across+(5.03-across)*port,z=ahead+(3.68-ahead)*port-.18*kick;
 gun.position.set(x*Math.cos(stance)-z*Math.sin(stance),shoulder+lift-(lift+2.2)*port,
  x*Math.sin(stance)+z*Math.cos(stance));
 flash.visible=kick>0;flash.scale.set(2*kick,2*kick,3*kick);
 for(const side of [-1,1]){
  const goal=socket(gun,side<0?fore:trigger);
  if(o?.grip)o.grip(side,goal);
  else if(o?.musketGrip)o.musketGrip(side,goal);
  else enemyGrip(m,side,goal);
 }
}
return {create,portrait,hold,enemyGrip,socket,trigger,fore,muzzle};
})();
