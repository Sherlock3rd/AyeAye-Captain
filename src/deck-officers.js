/* The officers and the new crew use these stacks. Deck, shore and diving
   figures share immutable geometry, never a transform or an idle timer. */
window.DeckOfficers=(()=>{
'use strict';
const T=THREE,{captain,pilot,coords,keyOf}=DeckOfficerShapes;
const {sin,cos,abs,PI,max,min,round}=Math,unit=.35;
const material=new T.MeshLambertMaterial({vertexColors:true});
// Where a sleeve overlaps the shirt, give the outer cloth priority in
// the depth buffer without moving the hands or changing the silhouette.
function outerLayer(units){
 const m=material.clone();
 m.polygonOffset=true;m.polygonOffsetUnits=units;
 return m;
}
const sleeves=outerLayer(-4),headLayer=outerLayer(-2),accessory=outerLayer(-6);
const stride=[1,65536,256],cache=new Map(),inks=new Map();
const owns=id=>id===6||id===7||DeckCrewShapes.has(id);
const shapeFor=(id,gender=window.DeckCharacterArt?.captainGender)=>id===6?captain(gender):id===7?pilot():DeckCrewShapes.shape(id);
const pivot=key=>key==='head'?12.25:key.startsWith('arm')?10:key.startsWith('leg')?6:0;

// Join equal, exposed texels on a plane. Keep all six sides of each moving
// piece independent, including the sides hidden by a neighbouring piece.
function shell(key,cells,origin,pitch=unit){
 const positions=[],normals=[],colors=[],indices=[];
 const [ox,oy,oz]=origin||[0,pivot(key),0];
 for(let a=0;a<3;a++)for(const sign of [-1,1]){
  const u=(a+1)%3,v=(a+2)%3,du=stride[u],dv=stride[v],out=sign*stride[a];
  const plane=new Map();
  for(const [k,color] of cells){
   if(!cells.has(k+out))plane.set(k,color);
  }
  for(const [start,ink] of plane){
   let k=start,w=1,h=1;
   while(plane.get(k-du)===ink)k-=du;
   while(plane.get(k+w*du)===ink)w++;
   rows:for(;;h++){
    for(let i=0;i<w;i++)if(plane.get(k+dv*h+du*i)!==ink)break rows;
   }
   for(let j=0;j<h;j++)for(let i=0;i<w;i++)plane.delete(k+dv*j+du*i);
   const p=coords(k),base=positions.length/3;
   p[1]+=.5;p[a]+=.5*sign;p[u]-=.5;p[v]-=.5;
   if(!inks.has(ink))inks.set(ink,new T.Color(ink));
   const color=inks.get(ink);
   for(let i=0;i<4;i++){
    const right=i===1||i===2,up=i>1,q=p.slice();
    if(right)q[u]+=w;
    if(up)q[v]+=h;
    positions.push(q[0]*pitch-ox,q[1]*pitch-oy,q[2]*pitch-oz);
    normals.push(a===0?sign:0,a===1?sign:0,a===2?sign:0);
    const at=k+out+(right?(w-1)*du:0)+(up?(h-1)*dv:0);
    const x=right?du:-du,y=up?dv:-dv;
    const shade=1-.13*(Number(cells.has(at+x))+Number(cells.has(at+y)))-.06*Number(cells.has(at+x+y));
    colors.push(color.r*shade,color.g*shade,color.b*shade);
   }
   if(sign===1)indices.push(base,base+1,base+2,base,base+2,base+3);
   else indices.push(base,base+2,base+1,base,base+3,base+2);
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('normal',new T.Int8BufferAttribute(normals,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setIndex(indices);g.computeBoundingSphere();
 return g;
}

// Each moving panel has its own suspension point, in cells relative to
// the soles. A coat swings from its back seam, a sash from its knot.
function mounts(id){
 if(DeckCrewShapes.has(id)){
  if(id===12)return {skirt:[0,19*unit,0]};
  if([1,2,8].includes(id))return {apron:[0,17*unit,0]};
  return [3,4,5,9,10,11,13,15].includes(id)?{coat:[0,17*unit,-6*unit]}:{};
 }
 const a=id===6?{tails:[0,17,-7],tie:[4,18,7.7],sheath:[7.55,17,6]}:
  {tails:[0,16,-7],tie:[-6,19,10],sextant:[7,21,11]};
 for(const p of Object.values(a))for(let i=0;i<3;i++)p[i]*=unit;
 return a;
}
function soles(cells){
 let front=0,back=0;
 const upper=new Map(),shoe=new Map(),outline=[];
 for(const [k,c] of cells){
  const [x,y,z]=coords(k);
  if(y>=6)upper.set(k,c);
  if(y<=7)shoe.set(k,c);
  if(y!==0)continue;
  front=max(front,z+.5);back=min(back,z-.5);
  outline.push(x*unit,z*unit);
 }
 return {front:front*unit,back:back*unit,outline,upper:shell('leg',upper),shoe:shell('boot',shoe)};
}
const steps=12;
function model(id,gender=window.DeckCharacterArt?.captainGender){
 const cacheKey=id===6&&gender==='female'?'captainFemale':id;
 if(cache.has(cacheKey))return cache.get(cacheKey);
 const art=shapeFor(id,gender),geometry={},frames=[];
 const arms=index=>{
  if(frames[index])return frames[index];
  const frame=art.arms(index/steps),pair={};
  for(const [name,cells] of frame.pieces){
   if(name==='coin'){
    const {x,y,z,detail=1}=frame.coin,pitch=unit/detail;
    pair.coin=shell(name,cells,[x*unit,(y-.5)*unit+pitch*.5,z*unit-pitch*.5],pitch);
    pair.axis=frame.coin;
   }else if(id===7&&index&&name==='armR')pair.armR=frames[0].armR;
   else pair[name]=shell(name,cells);
  }
  return frames[index]=pair;
 };
 const mount=mounts(id),boot={};
 for(const [key,cells] of art.pieces){
  geometry[key]=shell(key,cells,mount[key]);
  if(key.startsWith('leg'))boot[key]=soles(cells);
 }
 // The painted lip sits six cells above the shoulder. Read the front
 // surface before dropping the voxel map, including any whiskers.
 let lip;
 if(DeckCrewShapes.has(id)){
  const row=DeckCrewShapes.profile(id).S+(id===2?5:6);
  let front=0;
  for(const key of art.pieces.get('head').keys()){
   const [x,y,z]=coords(key);
   if(abs(x)<=1&&y===row)front=max(front,z);
  }
  lip=new T.Vector3(0,(row+.5)*unit-pivot('head'),(front+.5)*unit);
 }
 Object.assign(geometry,arms(0));
 art.pieces.clear();
 // Build the portrait pose once, only when it is used. Its forearms and
 // fingers follow the prop, independently of the normal walking geometry.
 let pose;
 function signature(){
  if(pose)return pose;
  const frame=art.signature(),items=frame.geometry||{};
  for(const [key,cells] of frame.pieces){
   const head=key.startsWith('cat');
   const at=(key==='catTail'?frame.tailOrigin:frame.anchors?.[key])?.map(k=>k*unit);
   items[key]=shell(head?'head':key,cells,at);
  }
  pose={items,animate:frame.animate,tailOrigin:frame.tailOrigin,anchors:frame.anchors};
  return pose;
 }
 let work;
 function workingArms(){
  if(work)return work;
  const frame=DeckCrewShapes.work(id),items={};
  for(const [key,cells] of frame.pieces)items[key]=shell(key,cells,frame.anchors[key]?.map(k=>k*unit));
  return work={items,joints:frame.joints};
 }
 // Find a resting plane from the actual backs of the boots, coat, hair
 // and hat. Keep the head supported without burying it in the canvas.
 const rests=new Map();
 function recline(pillow=0){
  if(rests.has(pillow))return rests.get(pillow);
  const contour=new Map();
  for(const [key,g] of Object.entries(geometry)){
   const pos=g.attributes.position,[,dy,dz]=mount[key]||[0,pivot(key),0];
   for(let i=0;i<pos.count;i++){
    const h=round((pos.getY(i)+dy)/unit),z=pos.getZ(i)+dz;
    contour.set(h,min(z,contour.get(h)??Infinity));
   }
  }
  const heel=-min(boot.legL.back,boot.legR.back);
  let angle=0,height=0;
  for(const [k,z] of contour)if(k>10)angle=max(angle,Math.atan2(-z-heel+(k>36?pillow:0),k*unit));
  angle=min(angle,.26);
  let low=0,high=0;
  for(const [k,z] of contour){
   height=max(height,-sin(angle)*k*unit-cos(angle)*z+(k>36?pillow:0));
   low=min(low,k*unit*cos(angle)+z*sin(angle));
   high=max(high,k*unit*cos(angle)+z*sin(angle));
  }
  const rest={angle,height,half:(low+high)*.5};
  rests.set(pillow,rest);
  return rest;
 }
 const result={geometry,arms,mount,boot,lip,workingArms,recline,rest:art.arms(0).pieces,helm:{},
  signature:art.signature?signature:null};
 cache.set(cacheKey,result);
 return result;
}
// Cut the actual rolled sleeves at the elbow. Both the joint solver
// and the ship's wheel continue to use the same two grip targets.
function wheelArm(parent,id,side,job='Helm'){
 const {rest,helm}=model(id);
 const name=side<0?'armL':'armR';
 if(!helm[name]){
  const upper=new Map(),sleeve=new Map(),palm=new Map();
  for(const [k,c] of rest.get(name)){
   const [x,y,z]=coords(k),mid=id===6?12.08:13.58,hand=id===6?13.38:13.32;
   const axis=y>24?mid+((id===6?8.48:9.52)-mid)*min(1,(y-24)/8):
    hand+(mid-hand)*max(0,(y-17)/7);
   const dx=x-side*round(axis),dz=z+(y>21?1:0);
   if(y>=23)upper.set(keyOf(dx,31-y,dz),c);
   if(y>=17&&y<=24)sleeve.set(keyOf(dx,23-y,dz),c);
   if(y<=18)palm.set(keyOf(dx,y-17,dz),c);
  }
  helm[name]={
   upper:shell('upper',upper).scale(1,1/(8*unit),1),
   sleeve:shell('sleeve',sleeve).scale(1,1/(7*unit),1),
   palm:shell('palm',palm).scale(1,.94,id===6?.88:1.19).translate(0,.25,-.54)
  };
 }
 const arm={side};
 for(const [part,g] of Object.entries(helm[name])){
  const mesh=arm[part]=new T.Mesh(g,sleeves);
  mesh.name=job+' · '+name+' · '+part;
  parent.add(mesh);
 }
 const {upper,sleeve,palm}=arm;
 const axis=new T.Vector3(0,1,0),dir=new T.Vector3(),bend=new T.Vector3();
 const elbow=new T.Vector3(),wrist=new T.Vector3();
 function segment(part,start,end){
   dir.subVectors(end,start);
   part.position.copy(start);
   part.scale.y=dir.length();
   part.quaternion.setFromUnitVectors(axis,dir.normalize());
 }
 arm.reach=(shoulder,hand,grip)=>{
  // Solve the elbow on the outward/downward side of the shoulder–hand
  // line. A fixed pole direction avoids an elbow flip when passing centre.
  dir.subVectors(hand,shoulder);
  const span=dir.length();
  dir.normalize();
  bend.set(side*.52,-1,-.08);
  bend.addScaledVector(dir,-bend.dot(dir)).normalize();
  const reach=min(4.42,span*.5+.14);
  elbow.copy(shoulder).addScaledVector(dir,reach)
    .addScaledVector(bend,Math.sqrt(max(0,4.42**2-reach**2)));
  segment(upper,shoulder,elbow);
  wrist.copy(hand).lerp(elbow,min(.38,.94/max(.01,elbow.distanceTo(hand))));
  segment(sleeve,elbow,wrist);
  palm.position.copy(hand);
  palm.rotation.z=grip;
 };
 return arm;
}
// Keep the original block painter API available to small scene builders.
function blocks(id,add){
 const art=shapeFor(id);
 for(const [piece,cells] of [...art.pieces,...art.arms(0).pieces]){
  for(const [key,ink] of cells){
   const [x,y,z]=coords(key);
   add(/^(arm|leg)/.test(piece)?piece:'body',x*unit,z*unit,y*unit,unit,unit,unit,ink);
  }
 }
}
function rig(parent,id,gender=window.DeckCharacterArt?.captainGender){
 const fit=DeckCrewShapes.has(id)?DeckCrewShapes.profile(id):null;
 const {geometry,arms,mount,boot,lip,signature,workingArms,recline}=model(id,gender),parts={},meshes={};
 const label=fit?fit.label:id===6?(gender==='female'?'Jack B female':'Jack B'):'Gibbs';
 for(const [key,geo] of Object.entries(geometry)){
  const part=parts[key]=StackShip.group(key==='head'||mount[key]?parts.body:parent);
  part.name=key;
  if(mount[key])part.position.fromArray(mount[key]);else part.position.y=pivot(key);
  const side=key.endsWith('L')?-1:1;
  if(key.startsWith('arm'))part.userData.hingeX=side*unit*(fit?fit.hinge:id===6?8.48:9.52);
  if(key.startsWith('leg'))part.userData.hingeX=side*unit*(fit?fit.hip:id===6?3.32:3.82);
  const mesh=meshes[key]=new T.Mesh(geo,key.startsWith('arm')?sleeves:key==='head'?headLayer:material);
  mesh.name=label+' · '+key;
  part.add(mesh);
 }
 const officer={id,lip,seat:0,rest:0,cooldown:0,age:-1,count:0,recline};
 const work={};
 if(fit){
  officer.shoulder=fit.S*unit;
  // One extra layer of clearance for broad coats and belts.
  officer.clearance=fit.heavy?unit:0;
  officer.eye=new T.Vector3((fit.heavy?5:4)*unit,(fit.S+11.25)*unit,
   (fit.slim?10.6:fit.heavy||id===8||id===12||id===14?10:9.45)*unit);
 }
 let coin=null,angle=0;
 if(signature){
  const kit={};
  // Hands can be interrupted by a job, injury or walking. Measure a
  // flourish from this quiet spell, never from the ship's world clock.
  // A new line of dialogue cannot skip or rewind a page turn.
  let watching=false,start=null,delay=0;
  officer.watch=(clock,talking)=>{
   watching=true;
   const span=DeckCrewActs.duration(id);
   if(start===null||clock<start||clock-start>=delay+span+8){
    start=clock;delay=talking?0:(id*1.37)%2.31;
   }
   if(talking&&clock-start<delay)delay=clock-start;
   const elapsed=clock-start-delay;
   if(elapsed>=0&&elapsed<span)officer.pose(elapsed);
  };
  officer.endPose=()=>{
   if(!watching)start=null;
   watching=false;
   for(const side of ['L','R'])if(work['fore'+side]?.visible){
    work['fore'+side].visible=false;
    meshes['arm'+side].geometry=geometry['arm'+side];
    parts['arm'+side].rotation.set(0,0,0);
   }
   if(!officer.posing)return;
   for(const key of ['armL','armR']){
    meshes[key].geometry=geometry[key];parts[key].rotation.set(0,0,0);
   }
   for(const item of Object.values(kit))item.visible=false;
   parts.body.rotation.y=parts.body.rotation.z=0;
   officer.carry=false;officer.posing=false;
  };
  officer.pose=clock=>{
   const {items,animate,tailOrigin,anchors}=signature();
   officer.carry=true;officer.posing=true;
   for(const [key,geo] of Object.entries(items)){
    if(key==='armL'||key==='armR'){meshes[key].geometry=geo;continue}
    if(!kit[key]){
     const item=kit[key]=new T.Mesh(geo,accessory);
     item.name=fit.label+' · '+key;
     const head=key.startsWith('cat');
     (head?parts.head:parts.body).add(item);
     if(key==='catTail'){
      item.position.fromArray(tailOrigin).multiplyScalar(unit);
      item.position.y-=pivot('head');
     }else if(anchors?.[key]){
      item.position.fromArray(anchors[key]).multiplyScalar(unit);
      if(head)item.position.y-=pivot('head');
     }
    }
    kit[key].visible=true;
   }
   for(const k of ['armL','armR'])parts[k].rotation.set(0,0,0);
   animate(parts,kit,clock);
   return true;
  };
 }
 const smooth=t=>{const a=max(0,min(1,t));return a*a*(3-2*a)};
 function display(clock,free){
  parts.head.rotation.order='XYZ';
  officer.seat=0;officer.tuck=0;officer.crossStep=null;officer.ladder=null;officer.landing=false;
  officer.transport=false;
  parts.legL.position.x=parts.legR.position.x=0;
  meshes.armL.position.set(0,0,0);meshes.armR.position.set(0,0,0);
  if(fit){
   const breathe=sin(clock*1.6+id),look=sin(clock*.81+id);
   const nod=id===0?.13+.052*breathe:id===8?.09:id===9||id===10?-.09:0;
   const tilt=id===12?.096:id===14?.046:id===13?-.057:0;
   if(free)parts.head.rotation.set(nod+.025*breathe,.068*look,tilt+.021*look);
   else parts.head.rotation.set(0,0,0);
   return;
  }
  const {age}=officer,active=age>=0&&free,jack=id===6;
  const raised=active?smooth(age/.66)*smooth(((jack?2.32:2.74)-age)/.65):0;
  const index=round(steps*raised);
  if(index!==angle){
   angle=index;
   const pair=arms(index);
   meshes.armL.geometry=pair.armL;meshes.armR.geometry=pair.armR;
  }
  // The breathing motion belongs to the chest. Keep the wrists and coin
  // in the same frame as the brim when the hand comes up to greet.
  const head=parts.head;
  if(free){
   const motion=(1-raised),sway=sin(clock*1.49+id);
   head.rotation.set(.023*sway*motion, .053*sin(clock*.72+id)*motion,
    jack?-.021*motion:.065+.024*raised+.017*sway);
   if(active){
    for(const arm of [parts.armL,parts.armR]){
     arm.rotation.x*=motion;
     arm.position.y+=parts.body.position.y*raised;
    }
    if(jack){
     // A short wind-up and give on the catch. At release and throughout
     // the flight the fingertip is back on the coin's vertical axis.
     const dip=(t,width)=>max(0,1-Math.abs(age-t)/width);
     parts.armR.rotation.x+=raised*(.14*dip(.60,.12)+.12*dip(1.65,.11));
    }else{
     head.rotation.y+=.12*raised;
     parts.armL.rotation.x+=.08*raised*sin(age*13);
     head.rotation.z+=.024*raised*sin(age*13);
    }
   }
  }else head.rotation.set(0,0,0);
  if(coin)coin.visible=false;
  // Exactly one toss per flourish. Appear as the thumb flicks, flip along
  // one parabola, disappear at the catch, then lower the now empty hand.
  if(jack&&active&&age>=.72&&age<1.54){
   const pair=arms(steps),{x,y,z,thumb}=pair.axis;
   if(!coin){
    coin=new T.Mesh(pair.coin,material);coin.name=label+' · coin';
    parts.body.add(coin);
   }
   const t=(age-.72)/.82;
   coin.visible=true;
   coin.position.set(x*unit,(thumb+2.98+(y-thumb-2.98)*4*t*(1-t))*unit,z*unit);
   coin.rotation.x=4*PI*t;coin.rotation.z=.15*sin(PI*t);
  }
 }
 // The legacy pose API aims around the middle of the chest. Rotate a
 // sculpted sleeve about its own shoulder, also when the torso bends.
 const v=new T.Vector3(),inv=new T.Quaternion();
 const baseY=jack=>jack?11.35:11.025;
 function anchor(part,localY,followChest){
  const mesh=part.children[0],x=part.userData.hingeX;
  v.set(x,localY,0);
  if(followChest)v.applyQuaternion(parts.body.quaternion).add(parts.body.position);
  mesh.position.copy(v).sub(part.position).applyQuaternion(inv.copy(part.quaternion).invert()).divide(part.scale);
  mesh.position.x-=x;
  mesh.position.y-=localY-(followChest?10:6);
 }
 function sleeve(side,water=false){
  const arm=side<0?parts.armL:parts.armR;
  if(angle||!arm.visible)return;
  const a=arm.rotation.x;
  const sweep=smooth((abs(a)-.06)/.52),lift=smooth((-a-1.24)/1.36);
  // Give the belt equipment room on the forward stroke, and keep a
  // cheering fist outside the hair even when an old pose rolls inward.
  const gap=(water?.19:fit?.15:side>0?.17:.13)*sweep+(water?.74:.50)*lift;
  if(!officer.carry)arm.rotation.z=side*max(gap,arm.rotation.z*side);
  anchor(arm,fit?fit.S*unit:baseY(id===6),true);
 }
 // Gibbs uses the jointed sleeves from his wheel pose. Keep the ordinary
 // walking arms intact, including when a handover interrupts a reload.
 let rifle;
 if(id===7){
  const shoulder=new T.Vector3();
  officer.musketGrip=(side,goal)=>{
   if(!rifle){
    rifle=StackShip.group(parent);
    for(const s of [-1,1])rifle[s]=wheelArm(rifle,id,s,'Musket');
   }
   rifle.visible=true;
   meshes.armL.visible=meshes.armR.visible=false;
   shoulder.set((side<0?parts.armL:parts.armR).userData.hingeX,baseY(false),0)
    .applyQuaternion(parts.body.quaternion).add(parts.body.position);
   rifle[side].reach(shoulder,goal,side<0?-.54:.14);
  };
  officer.lowerMusket=()=>{
   if(!rifle?.visible)return;
   rifle.visible=false;
   meshes.armL.visible=meshes.armR.visible=true;
  };
 }
 function hand(side){
  if(rifle?.visible)return rifle[side].palm.position.clone();
  const fore=work[side<0?'foreL':'foreR'];
  if(fore?.visible){
   return fore.userData.grip.clone().applyQuaternion(fore.quaternion).add(fore.position)
    .applyQuaternion(parts.body.quaternion).add(parts.body.position);
  }
  const part=side<0?parts.armL:parts.armR;
  sleeve(side);
  const palm=new T.Vector3(side*unit*(fit?fit.wrist:id===6?13.33:13.24),
   unit*(fit?fit.palm:id===6?16.85:17.86)-10,fit?unit*.5:.14);
  return palm.add(part.children[0].position).multiply(part.scale).applyQuaternion(part.quaternion).add(part.position);
 }
 // Aim a sleeve about the same moving shoulder used by finish(). Keep
 // the palm on the key or fret across the different arm lengths.
 const delta=new T.Vector3();
 if(fit){
  // Use the same two-bone solver as the portraits. Targets are relative
  // to the soles, while both elbows and their pivots live in chest space.
  officer.grip=(side,target)=>{
   const {items,joints}=workingArms(),key=side<0?'L':'R',name='fore'+key;
   let fore=work[name];
   if(!fore){
    fore=work[name]=new T.Mesh(items[name],sleeves);
    fore.name=label+' · work '+name;
    const {palm,elbow}=joints[key];
    fore.userData.grip=new T.Vector3(...palm).sub(new T.Vector3(...elbow)).multiplyScalar(unit);
    parts.body.add(fore);
   }
   officer.carry=fore.visible=true;
   const arm=parts['arm'+key];
   meshes['arm'+key].geometry=items['arm'+key];
   arm.scale.y=1;
   delta.copy(target).sub(parts.body.position).applyQuaternion(inv.copy(parts.body.quaternion).invert()).divideScalar(unit);
   DeckCrewActs.reach(parts,work,joints,key,delta);
   arm.quaternion.premultiply(parts.body.quaternion);
  };
 }
 {
  const shoulder=fit?fit.S*unit:baseY(id===6);
  const wrist=unit*(fit?fit.wrist:id===6?13.33:13.24);
  const lengthAtRest=shoulder-unit*(fit?fit.palm:id===6?16.85:17.86);
  officer.reach=(side,target)=>{
   const part=side>0?parts.armR:parts.armL;
   const hinge=part.userData.hingeX,dx=side*wrist-hinge,dz=fit?.5*unit:.14;
   delta.set(hinge,shoulder,0).applyQuaternion(parts.body.quaternion).add(parts.body.position);
   delta.subVectors(target,delta);
   const length=Math.sqrt(max(0,delta.lengthSq()-dx*dx-dz*dz));
   part.scale.y=max(.8,min(1.22,length/lengthAtRest));
   const dy=part.scale.y*lengthAtRest,radius=Math.hypot(dx,dy);
   const roll=Math.asin(max(-1,min(1,delta.x/radius)))-Math.atan2(dx,dy);
   const pitch=-Math.atan2(dy*cos(roll)-dx*sin(roll),dz)-Math.atan2(delta.y,delta.z);
   part.rotation.set(pitch,0,roll);
  };
 }
 // Roll both wrists onto the same capstan bar before raising the arms.
 // Compute the sailor's distance to the bar from their own palm and
 // shoulder, preserving the reach of the short and broad silhouettes.
 officer.capstan=()=>{
  officer.carry=true;
  const shoulder=fit?fit.S*unit:baseY(id===6),hinge=parts.armR.userData.hingeX;
  const wrist=unit*(fit?fit.wrist:id===6?13.33:13.24);
  const dx=wrist-hinge,dy=shoulder-unit*(fit?fit.palm:id===6?16.85:17.86);
  const dz=fit?.5*unit:.14,drop=shoulder-8;
  const roll=Math.asin((min(wrist,4.5)-hinge)/Math.hypot(dx,dy))-Math.atan2(dx,dy);
  const down=dy*cos(roll)-dx*sin(roll);
  const pitch=Math.acos(drop/Math.hypot(down,dz))-Math.atan2(dz,down);
  parts.armR.rotation.set(-pitch,0,roll);parts.armL.rotation.set(-pitch,0,-roll);
  return Math.sqrt(down*down+dz*dz-drop*drop);
 };
 // Each leg has a slightly different toe and heel length. Keep one boot
 // planted, giving the other a small amount of clearance on the return.
 function stride(leg,foot,limit,slope){
  const a=leg.rotation.x=max(-limit,min(limit,leg.rotation.x*.86));
  const dx=slope?.x||0,dz=slope?.z||0;
  const along=sin(a)+dz*cos(a);
  let support=along*(along>0?foot.front:foot.back);
  // On a gangway the uphill corner can be on either side of a boot.
  if(dx){
   const edge=foot.outline;
   support=-Infinity;
   for(let i=0;i<edge.length;i+=2)support=max(support,dx*edge[i]+along*edge[i+1]);
   support+=(abs(dx)+abs(along))*unit*.5;
  }
  const lift=a<0?.29*sin(min(1,-a/limit)*PI):0;
  leg.position.y=6+parts.body.position.y;
  leg.scale.y=(leg.position.y-support-lift)/(6*(cos(a)-dz*sin(a)));
 }
 // On stairs place one boot on an actual tread while the other clears
 // its uphill edge. Separate the ankle only for this pose: a single
 // straight swinging leg would drive the toe through the next plank.
 const boots={};
 function detachedBoot(key){
  const foot=boot[key];
  if(!boots[key]){
   const shoe=boots[key]=new T.Mesh(foot.shoe,material);
   shoe.name=meshes[key].name+' boot';parent.add(shoe);
  }
  const shoe=boots[key];
  shoe.visible=true;meshes[key].geometry=foot.upper;
  return shoe;
 }
 // Bend at both hip and knee. Keep the sailor's own boots on the planks
 // while the hips travel back over the stool.
 function seatedLeg(key,k){
  const leg=parts[key],shoe=detachedBoot(key),a=leg.rotation.x;
  leg.position.y=6+parts.body.position.y;
  leg.scale.y=1-.21*k;
  leg.scale.z=1-.37*k;
  const length=3.32*leg.scale.y;
  const knee=leg.position.y-length*cos(a);
  shoe.position.set(0,0,-length*sin(a));
  shoe.scale.set(1,Math.max(1,(knee+.18)/2.8),1-.21*k);
 }
 function step(key,flight){
  const leg=parts[key],foot=boot[key];
  const shoe=detachedBoot(key),{progress,run,rise,down,count}=flight;
  const k=Math.floor(progress),t=progress-k;
  const swinging=(k%2===0)===(key==='legL');
  const index=swinging?k-1+2*smooth(t/.76):k;
  const floor=i=>i<0?.4:i>=count?0:-(i+.5)*rise+.36;
  let y=progress*rise+floor(k);
  if(swinging){
   y+=(floor(k-1)-floor(k))*(1-smooth((t-.38)/.34))+
      (floor(k+1)-floor(k))*smooth((t-.76)/.24)+.26*sin(PI*t);
  }
  const edge=down>0?-foot.back:foot.front;
  const z=down*((index-progress)*run+.33+edge*.9);
  shoe.position.set(0,y,z);shoe.scale.set(1,1,.9);
  leg.position.y=6+parts.body.position.y;
  const height=max(.52,leg.position.y-y-2.28);
  leg.position.z=parts.body.position.z;
  const reach=z-leg.position.z;
  leg.rotation.x=-Math.atan2(reach,height);
  leg.scale.y=Math.hypot(height,reach)/3.72;
 }
 function climb(key,{height,post,x,step}){
  const leg=parts[key],shoe=detachedBoot(key),foot=boot[key];
  const n=height/post.pitch+.5,k=Math.floor(n),t=n-k;
  const lifting=(k%2===0)===(key==='legL');
  const on=i=>min(post.rungs,max(0,i));
  const rung=lifting?on(k-1)+(on(k+1)-on(k-1))*smooth(t):k;
  const back=lifting?1.9*sin(PI*t):0;
  const across=step>0?smooth((step-(key==='legL'?0:.16))/.22):0;
  const reach=post.ladderX-x-foot.front+.14-back+across*(key==='legL'?5.9:3.4);
  const y=rung*post.pitch-height+sin(PI*across)*.62;
  shoe.position.set(0,y,reach);shoe.scale.set(1,1,1);
  const drop=max(.5,3.72-y);
  leg.rotation.x=-Math.atan2(reach,drop);
  leg.scale.y=Math.hypot(drop,reach)/3.72;
 }
 function ascend(flight){
  if(flight){
   parts.body.position.y=1.08+.17*sin(flight.progress*PI)**2;
   parts.body.position.z=flight.down*1.9;
   const reach=.28*flight.down*cos(flight.progress*PI);
   parts.armL.rotation.x=reach;parts.armR.rotation.x=-reach;
   step('legL',flight);step('legR',flight);
  }else if(boots.legL?.visible){
   for(const key of ['legL','legR']){
    parts[key].scale.z=1;
    meshes[key].geometry=geometry[key];boots[key].visible=false;parts[key].position.z=0;
   }
  }
 }
 function drape(water,stairs){
  const lean=parts.body.rotation.x;
  const left=parts.legL.rotation.x-lean,right=parts.legR.rotation.x-lean;
  if(fit){
   const stride=min(1,max(abs(left),abs(right)));
   const tuck=max(officer.seat,officer.tuck||0);
   if(parts.skirt){
    parts.skirt.scale.y=1-tuck*.68;
    parts.skirt.scale.z=1+stride*.19;
    parts.skirt.rotation.z=(left-right)*.052;
    parts.skirt.rotation.x=water?.16:0;
   }
   if(parts.coat){
    parts.coat.rotation.x=min(.88,max(0,left,right)*(water?1.25:1.02));
    parts.coat.scale.y=stairs?.81:1-tuck*.83;
   }
   if(parts.apron){
    parts.apron.rotation.x=-min(.39,max(0,-left,-right)*.68);
    parts.apron.position.y=mount.apron[1]+sin(parts.apron.rotation.x)*fit.D*unit;
   }
   return;
  }
  const back=max(0,left,right);
  const descending=stairs?.down>0,rising=stairs?.down<0;
  const seat=officer.seat;
  const sway=descending?-.14:seat*.6+min(1.05,back*(water?1.36:1.18)+(water?.07:0));
  parts.tails.scale.y=descending?.67:1-seat*.16;
  parts.tails.rotation.x=sway;
  // Keep the upper seam on the belt even during a rescue kick.
  parts.tails.position.z=mount.tails[2]-min(id===6?.48:.16,(1-cos(sway))*1.25);
  const front=side=>min(1.57,max(0,-side)*1.35);
  const forward=id===6?right:left;
  parts.tie.rotation.x=rising?-.14:-front(forward);
  parts.tie.rotation.z=rising?(id===6?.28:-.36):0;
  parts.tie.position.y=mount.tie[1]+.43*seat+smooth((-forward-.52)/.54)*(id===6?.57:.32);
  if(parts.sextant)parts.sextant.rotation.x=rising?-.15:-front(right)*.79;
  if(parts.sheath){
   parts.sheath.rotation.x=descending?.96:seat*1.01+max(-.08,min(.46,right*.47));
   parts.sheath.rotation.z=.095+(water?.27:.07)*min(1,abs(right));
   parts.sheath.rotation.y=seat*.6;
   // Lift the guard off the forward thigh as the hips settle.
   parts.sheath.position.x=mount.sheath[0]+.3*(seat+smooth((-right-.48)/.48));
   parts.sheath.position.y=mount.sheath[1]+.2*seat;
  }
 }
 function finish({walking=false,climbing=false,water=false,rescue=false,stairs=null,slope=null}={}){
  if(officer.transport){stairs=null;climbing=false;walking=officer.landing}
  const bench=fit&&officer.seat>0&&!stairs;
  if(officer.ladder){
   climb('legL',officer.ladder);climb('legR',officer.ladder);
  }else if(bench){
   seatedLeg('legL',officer.seat);seatedLeg('legR',officer.seat);
  }else{
   ascend(stairs);
   if(officer.seat)parts.body.position.y*=1-officer.seat;
  }
  if((walking||slope||officer.landing)&&!stairs&&!bench&&!officer.ladder){
   if(!officer.transport)parts.body.position.y*=.28;
   const limit=climbing?.69:.59;
   stride(parts.legL,boot.legL,limit,slope);stride(parts.legR,boot.legR,limit,slope);
   if(officer.crossStep!=null){
    // Alternate the planted shoe through the tight gap by the helm steps.
    for(const side of [-1,1]){
     const leg=side<0?parts.legL:parts.legR;
     const phase=officer.crossStep+(side<0?PI:0);
     leg.position.x=.8*sin(phase);
     leg.scale.y-=.065*max(0,cos(phase));
    }
   }
  }
  if(!rescue){
   sleeve(-1,water);sleeve(1,water);
   if(water)for(const leg of [parts.legL,parts.legR])anchor(leg,6,false);
  }
  drape(water,stairs);
 }
 officer.hand=hand;officer.finish=finish;
 officer.display=display;
 // The title crew turntable uses this rig directly when resetting a pose.
 return {root:parent,parts,officer};
}
// A bridge watch lasts at most 12 seconds before the captain patrols.
// Continuous quiet time gates the pose. The longer cooldown runs across
// patrols and cannot be bypassed by moving, speaking or swapping duties.
function tick(m,free,dt){
 const idle=m.officer,jack=idle.id===6;
 if(DeckCrewShapes.has(idle.id))return;
 idle.cooldown=max(0,idle.cooldown-dt);
 if(!free){idle.age=-1;idle.rest=0;return;}
 if(dt<=0)return;
 if(idle.age>=0){
  idle.age+=dt;
  if(idle.age>=(jack?2.32:2.74))idle.age=-1;
 }else{
  idle.rest+=dt;
  if(!idle.cooldown&&idle.rest>=(jack?4.25:8.6)){
   idle.age=0;idle.rest=0;idle.count++;
   idle.cooldown=(jack?43:49)+(idle.count*11%19);
  }
 }
}
// Use the same endpoints and tread counts as deck-stairs. In the
// exploded view the stairs stretch between decks, never the people.
function flight(c,spread=0){
 const to=c.path?.[0];
 if(!c.climbing||!to||to.y===c.y)return null;
 const helm=min(c.y,to.y)<198,count=helm?12:10;
 const top=helm?159.25:198+40*Math.floor((min(c.y,to.y)-198)/40);
 const progress=(c.y-top)*count/(helm?38.75:40);
 const rise=helm?31/count:(32+min(spread,5))/count;
 return {progress,run:helm?32/count:26/count,rise,down:to.y>c.y?1:-1,count};
}
// As the captain crosses the axle, take a half step back to turn
// his shoulders. Keep the controller's helm target and timing intact.
const clamp01=x=>max(0,min(1,x));
function wheelStep(point,c){
 if(c.id!==6||c.deck!==-1||c.x>119)return;
 const t=clamp01((c.z+22)/21);
 point.x-=2.55*sin(PI*Math.sqrt(t))*clamp01((c.x-108)/10);
}
// Lay out the two watchkeepers around the actual cutter fittings.
// This only projects deck coordinates. Goals, order timing and save
// positions are shared with the rest of the fleet.
const pilotRun=3.42,pilotCross=32.6;
const pilotOffset=c=>clamp01((118-c.x)/22);
function cutterPoint(point,c,stage){
 if(c.id!==6&&c.id!==7)return;
 if(c.id===7&&c.deck===-1){
  // Keep both boots on the planks between the aft bench and rope coil.
  const off=pilotOffset(c);
  point.x=236.3-pilotRun*off-sin(PI*off);
  point.z+=pilotCross*off;
  return;
 }
 if(stage==='rail'&&c.id===6&&c.x>=118&&c.x<179){
  // Turn behind the wheel before crossing to the rail.
  const turn=clamp01((c.x-118)/17),along=clamp01((c.x-135)/44);
  point.x=236.3-2.3*sin(PI*Math.sqrt(turn))+along*(240+61*.397-236.3);
  point.z=-12.1+18*turn-2.6*along**3;
 }else{
  const aft=clamp01((259-point.x)/19);
  const helm=clamp01((-point.z+3)/9);
  point.x-=3.7*aft*helm;
  wheelStep(point,c);
  // Sit on the rail between the two posts, and pass in front of
  // the mast on the way to haul the sheet.
  point.x+=6.87*clamp01((c.z-6)/21)*clamp01(1-abs(c.x-210)/31);
  point.z+=6.85*clamp01((21-abs(point.x-303))/10)*clamp01(1-abs(point.z)/9);
 }
 // Raised woven mats are above the running planks.
 for(const [x,z] of [[265,11],[359,3]]){
  point.y+=.92*clamp01((21-abs(point.x-x))/3)*clamp01((18-abs(point.z-z))/3);
 }
}
// The waiting mark is opposite the wheel on the cutter. Face the
// helmsman across the planks so the front of the boot misses the coil.
function cutterPilotYaw(c,normal){
 if(c.deck!==-1)return normal;
 if(!c.moving)return c.x<118?PI-Math.atan2(pilotRun,pilotCross):normal;
 // Face the tangent of the curved walk in either direction.
 const yaw=Math.atan2(pilotRun+PI*cos(PI*pilotOffset(c)),pilotCross);
 return c.dx>0?PI-yaw:-yaw;
}
function railYaw(c){
 const out=clamp01((c.x-118)/4),around=clamp01((c.x-132)/7);
 return (1-out+around)*PI/2-.12*around-.66*clamp01((c.x-171)/13);
}
return {owns,rig,tick,wheelArm,blocks,cutterPoint,cutterPilotYaw,wheelStep,railYaw,flight,stackGeometry:cells=>shell('',cells,[0,0,0],1)};
})();
