/* Only the two officers use these stacks. The deck, shore and diving
   figures share immutable geometry, never a transform or an idle timer. */
window.DeckOfficers=(()=>{
'use strict';
const T=THREE,{captain,pilot,coords,keyOf}=DeckOfficerShapes;
const {sin,PI,max,min,round}=Math,unit=.35;
const material=new T.MeshLambertMaterial({vertexColors:true});
// Where a sleeve overlaps the shirt, give the outer cloth priority in
// the depth buffer without moving the hands or changing the silhouette.
const sleeves=material.clone();
sleeves.polygonOffset=true;sleeves.polygonOffsetUnits=-2;
const stride=[1,65536,256],cache=new Map(),inks=new Map();
const owns=id=>id===6||id===7;
const pivot=key=>key==='head'?12.25:key.startsWith('arm')?10:key.startsWith('leg')?6:0;

// Join equal, exposed texels on a plane. Keep all six sides of each moving
// piece independent, including the sides hidden by a neighbouring piece.
function shell(key,cells,origin){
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
    positions.push(q[0]*unit-ox,q[1]*unit-oy,q[2]*unit-oz);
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

const steps=12;
function model(id){
 if(cache.has(id))return cache.get(id);
 const art=id===6?captain():pilot(),geometry={},frames=[];
 const arms=index=>{
  if(frames[index])return frames[index];
  const frame=art.arms(index/steps),pair={};
  for(const [name,cells] of frame.pieces){
   if(name==='coin'){
    const {x,y,z}=frame.coin;
    pair.coin=shell(name,cells,[x*unit,y*unit,(z-.5)*unit]);
    pair.axis=frame.coin;
   }else if(id===7&&index&&name==='armR')pair.armR=frames[0].armR;
   else pair[name]=shell(name,cells);
  }
  return frames[index]=pair;
 };
 for(const [key,cells] of art.pieces)geometry[key]=shell(key,cells);
 Object.assign(geometry,arms(0));
 art.pieces.clear();
 const result={geometry,arms,rest:art.arms(0).pieces,helm:{}};
 cache.set(id,result);
 return result;
}
// Cut the actual rolled sleeves at the elbow. Both the joint solver
// and the ship's wheel continue to use the same two grip targets.
function wheelArm(parent,id,side){
 const {rest,helm}=model(id);
 const name=side<0?'armL':'armR';
 if(!helm[name]){
  const upper=new Map(),sleeve=new Map(),palm=new Map();
  for(const [k,c] of rest.get(name)){
   const [x,y,z]=coords(k),mid=id===6?11.65:13,hand=id===6?12.9:11.64;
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
   palm:shell('palm',palm).scale(1.14,1.1,1.14)
  };
 }
 const arm={side};
 for(const [part,g] of Object.entries(helm[name])){
  const mesh=arm[part]=new T.Mesh(g,sleeves);
  mesh.name='Helm · '+name+' · '+part;
  parent.add(mesh);
 }
 return arm;
}
// Keep the original block painter API available to small scene builders.
function blocks(id,add){
 const art=id===6?captain():pilot();
 for(const [piece,cells] of [...art.pieces,...art.arms(0).pieces]){
  for(const [key,ink] of cells){
   const [x,y,z]=coords(key);
   add(piece==='head'?'body':piece,x*unit,z*unit,y*unit,unit,unit,unit,ink);
  }
 }
}
function rig(parent,id){
 const {geometry,arms}=model(id),parts={},meshes={};
 for(const [key,geo] of Object.entries(geometry)){
  const part=parts[key]=StackShip.group(key==='head'?parts.body:parent);
  part.name=key;part.position.y=pivot(key);
  const side=key.endsWith('L')?-1:1;
  if(key.startsWith('arm'))part.userData.hingeX=side*unit*(id===6?8.48:9.52);
  if(key.startsWith('leg'))part.userData.hingeX=side*unit*(id===6?3.27:3.82);
  const mesh=meshes[key]=new T.Mesh(geo,key.startsWith('arm')?sleeves:material);
  mesh.name=(id===6?'Jack B':'Gibbs')+' · '+key;
  part.add(mesh);
 }
 const officer={id,rest:0,cooldown:0,age:-1,count:0};
 let coin=null,angle=0;
 const smooth=t=>{const a=max(0,min(1,t));return a*a*(3-2*a)};
 function display(clock,free){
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
    jack?-.021*motion:.065+.09*raised+.017*sway);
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
    coin=new T.Mesh(pair.coin,material);coin.name='Jack B · coin';
    parts.body.add(coin);
   }
   const t=(age-.72)/.82;
   coin.visible=true;
   coin.position.set(x*unit,(thumb+1.5+(y-thumb-1.5)*4*t*(1-t))*unit,z*unit);
   coin.rotation.x=4*PI*t;coin.rotation.z=.15*sin(PI*t);
  }
 }
 officer.display=display;
 return {parts,officer};
}
// A bridge watch lasts at most 12 seconds before the captain patrols.
// Continuous quiet time gates the pose. The longer cooldown runs across
// patrols and cannot be bypassed by moving, speaking or swapping duties.
function tick(m,free,dt){
 const idle=m.officer,jack=idle.id===6;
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
return {owns,rig,tick,wheelArm,blocks};
})();
