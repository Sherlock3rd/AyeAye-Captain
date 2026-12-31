/* Huasheng (ragdoll) and Chenpi (British blue). The crew's shell compiler
   uses one cell per layer. The rig sets the cell pitch, in ship units.
   Axes are shared with sailors: soles at Y=0, the nose points along +Z. */
window.DeckPetArt=(()=>{
'use strict';
const T=THREE,{volume,coords}=DeckOfficerShapes;
const {abs,cos,sin,min,max,round,PI,hypot}=Math;
const coats={
 '布偶':{
  pitch:.16,headY:24,headZ:14,
  fur:['#70645f','#9d928c','#c5bbb1','#e1dcd2','#f5f1e8','#fffdf8'],
  point:['#151417','#261f21','#392e2c','#51403a','#7c675c','#ac9988'],
  iris:['#244568','#579bc1','#a3e4fc'],ear:['#493736','#976f67'],nose:'#dd9799'
 },
 '蓝猫':{
  pitch:.151,headY:23,headZ:13,
  fur:['#343541','#484c58','#626875','#797f8a','#999da4','#babbbd'],
  point:['#242330','#353442','#454955','#5b606b','#747781','#92959d'],
  iris:['#b7742c','#f2b94b','#ffdf89'],ear:['#42393f','#826565'],nose:'#392f37'
 }
};
function sculpt(breed){
 const blue=breed==='蓝猫',{fur:f,point:p,iris,ear,nose}=coats[breed];
 const {pieces,use,put,oval,path,face}=volume();
 const ink='#211c26',sides=[-1,1];
 function tint(name,brush){
  const cells=pieces.get(name);
  for(const [k,v] of cells)cells.set(k,brush(...coords(k),v));
 }
 // A sloping back with separate shoulder and rump, and a layered bib.
 use('body');
 oval(0,15.6,0,blue?9.4:9.1,blue?8.7:8.8,blue?15:16,f[3],2.35);
 oval(0,16,-9,blue?9.6:9.7,9,8.5,f[3]);
 oval(0,16.2,9,8.4,8.8,7,f[3]);
 oval(0,20,11,blue?8.25:10.6,8,7.4,f[4]);
 tint('body',(x,y,z)=>{
  const a=abs(x),tuft=round(1.3*cos(z*1.1+a*.4));
  if(blue){
   const collar=z>11&&y>14;
   if(collar&&y<21)return f[y>17+tuft?3:2];
   if(y<11+tuft)return f[2];
   if(y>21+tuft&&z<-3)return f[2];
   return f[3];
  }
  if(z>6||y<14)return f[y<10?3:4];
  if(y>21+tuft&&z<4)return f[z<-8?1:2];
  return f[3];
 });
 if(!blue){
  // Long white ruff, flaring out below both cheeks and falling between the forelegs.
  for(const s of sides){
   path([[s*6,22,10,4.6],[s*10,18,9,3],[s*12,14,7,.8]],3,f[3]);
   path([[s*8,19,9,3.6],[s*11,16,8,2.65],[s*14,13,6,.9]],3,f[4]);
   path([[s*8,17,10,3.4],[s*10,12,11,2.65],[s*12,9,10,.7]],3,f[3]);
   path([[s*6,20,12,4.2],[s*9,16,13,3.1],[s*11,11,11,.8]],3,f[4]);
   path([[s*5,20,14,3.8],[s*7,14,15,3.5],[s*7,9,13,.6]],3,f[5]);
   path([[s*3,17,15,4],[s*4,12,16,3],[s*3,8,15,.6]],3,f[4]);
   path([[s*6,17,-12,3.6],[s*9,12,-14,1]],2,f[3]);
  }
  path([[0,20,15,4.8],[0,14,16,4],[0,8,16,.9]],3,f[5]);
 }
 // No painted billboard. The mask, white blaze, jaw and muzzle follow
 // the actual front surface, including the layers seen in profile.
 use('head');
 oval(0,0,0,blue?12.4:11.6,blue?10.2:9.6,10,f[3],2.02);
 for(const s of sides){
  oval(s*6,-2.6,2,blue?6.95:6.4,blue?6.1:5.3,7,f[3]);
  if(!blue){
   path([[s*7,-.5,1,4.5],[s*11,-3,0,2.85],[s*14,-5,-1,.7]],3,f[3]);
   path([[s*7,-3,4,4],[s*11,-5,2,2],[s*13,-8,1,.8]],3,f[4]);
   path([[s*5,-5,3,3.8],[s*9,-8,2,2.2],[s*10,-10,1,.7]],3,f[4]);
  }
 }
 oval(0,-5.6,5.5,6.1,3.6,4.7,f[4]);
 tint('head',(x,y,z)=>{
  const a=abs(x);
  if(blue){
   if(y< -6)return f[z>4?4:2];
   if(z>5&&y>4&&a<7&&((a===2&&y>5)||(a===5&&y<8)))return f[2];
   if(y< -2&&a<7&&z>6)return f[4];
   if(y>3&&a<4&&z>=8)return f[4];
   return f[z<-3||y<-4?2:3];
  }
  // The off-centre white blaze widens into the muzzle. Leave a dark crown
  // between its two uneven tips and a cream strip between the ear bases.
  if(y< -5||a>10&&y< -2)return f[y< -7?4:5];
  if(z>4&&y<=7){
   const w=y>=5?2:y>=0?2:3-y;
   if(x>=-w-(y===6?1:0)&&x<=w-(y===7?2:0)&&!(y===7&&x===-1))return f[5];
  }
  if(z>=3&&a<12){
   if(y< -2&&a>5+(y+5))return f[a>9?3:5];
   if(y< -1&&a>=10)return f[3];
   if(y<5&&y>=-4&&a>1&&a<10)return p[1+(a>8||y>3?1:0)];
   return y>7?f[3]:p[a>=10?4:y>=4?3:2];
  }
  return f[a>9||y<0?2:3];
 });
 for(const s of sides){
  oval(s*2.25,-4,8.5,3.65,2.65,blue?3.05:3.3,blue?f[4]:f[5]);
  for(const [a,y] of [[4,-3],[5,-4],[4,-5]])put(s*a,y,face(s*a,y),f[2]);
  for(const [a,y] of [[1,-5],[2,-5]])put(s*a,y,face(s*a,y),blue?p[2]:p[4]);
 }
 // Fill the nose bridge to the last occupied cell even in profile.
 for(let x=-1;x<=1;x++)for(let y=-4;y<=-2;y++){
  for(let z=face(x,y)+1;z<12;z++)put(x,y,z,blue?f[4]:f[5]);
 }
 put(0,-4,12,p[1]);put(0,-3,12,nose);
 for(let x=-1;x<=1;x++)put(x,-2,12,x===0?(blue?'#61555a':'#f6b4ae'):nose);
 // Round eyes. The dark pupil, lower rim of iris and catchlight are
 // independent of the coat. Closed and sleepy lids reuse the same socket.
 // The iris and eyelids use half-cells on the same rounded muzzle.
 const opened=[],shut=[],sleepy=[];
 for(const s of sides)for(let i=-7;i<=7;i++){
  const x=12+i,u=i/2;
  const lid=Math.round(-.8+u*u*.31);
  for(let j=-7;j<=7;j++){
   const v=j/2,r=Math.hypot(u/1.04,v);
   if(r>3.4)continue;
   const y=j+3;
   const top=face(round(x*.5),Math.floor(y/2));
   const z=max(2*top+1,round(21.7-i*.45-.105*(i*i+j*j)));
   const pupil=hypot(u*(blue?1.14:1.0),v-.33);
   const glint=hypot(s*u+1,v-1.2)<.73;
   const dot=hypot(s*u-1.4,v+.8)<.37;
   const line=blue?'#322c2f':'#19151b';
   const rim=r>3.12||r>2.81&&j>0;
   const color=glint?'#fffdf6':dot?'#abc3cc':rim?line:pupil<(blue?1.86:2.38)?'#0e101b':iris[j>1?0:j> -4?1:2];
   for(let l=top*2+1;l<=z;l++){
    opened.push([s*x,y,l,color]);
    if(j<=lid+1&&j>=lid)shut.push([s*x,y,l,blue?ink:'#0e0b10']);
    if(j===lid+2&&!blue)shut.push([s*x,y,l,'#715e54']);
    if(j<=0&&j>=-2)sleepy.push([s*x,y,l,j===0?line:color]);
   }
  }
 }
 for(const [name,pts] of [['eyes',opened],['blink',shut],['sleepy',sleepy]]){
  use(name);for(const pt of pts)put(...pt);
 }
 for(const s of sides){
  use('ear'+s);
  const h=blue?9:11;
  for(let y=-2;y<=h;y++){
   const t=max(0,y/h),r=(blue?5:5.2)*(1-t)+.66;
   const mid=s*(blue?1.8:2.6)*t;
   oval(mid,y,-t*1.6,r,.6,r*.72,p[blue?(t>.75?1:2):t>.6?0:1]);
   for(let x=Math.ceil(mid-r);x<=mid+r;x++){
    const edge=abs(x-mid);
    if(edge>r-.5)continue;
    const z=face(x,y);
    const inset=y>=1&&edge<r-1.17;
    put(x,y,z,inset?ear[y<3?0:1]:blue?f[2]:p[t>.45?0:2]);
   }
  }
  if(!blue){
   path([[-s*3,0,3,1.6],[-s*2,3,2,.9]],1,f[4]);
   path([[s*2,1,3,1],[s*4,5,1,.6]],1,f[2]);
  }
 }
 // Four independent, tapered legs. The heel and toes remain horizontal
 // when the limb swings. The sole occupies layer zero, never below it.
 for(const front of [false,true]){
  const leg=front?'fore':'hind';
  use(leg);
  oval(0,-2,0,front?3.3:4.6,front?6:7,front?3.9:5,f[3]);
  path([[0,-3,0,3.5],[0,-8,front?-.8:-1.5,2.8],[0,-12.4,0,2.25]],3,f[3]);
  tint(leg,(x,y,z)=>blue?f[y< -8||z< -1?2:3]:f[y< -6?5:z>0||front?4:3]);
 }
 use('paw');
 oval(0,2,.65,3.2,2.4,3.9,f[4],2.4);
 for(const x of [-2,0,2])oval(x,1.2,2.6,1.32,1.5,x===0?2.2:1.75,blue?f[4]:f[5]);
 tint('paw',(x,y,z,v)=>y===0&&z<2?f[2]:blue?f[3]:v);
 // The pads are visible only when the wrist rolls upwards.
 for(const [x,z] of [[0,0],[0,1],[-1,0],[1,0],[-2,2],[0,3],[2,2]])
  put(x,0,z,blue?'#4d414b':'#df9998');
 // Tail sections meet at rounded overlaps so the silhouette stays closed
 // during a high hook or a low sweeping turn.
 for(let i=0;i<3;i++){
  const name='tail'+i;
  use(name);
  const rates=blue?[3.4,3.6,3.6,3.3]:[3.9,5.5,5.9,3.5];
  path([[0,0,0,rates[i]],[0,-.7,-5,(rates[i]+rates[i+1])*.5],[0,0,-10,rates[i+1]]],3,p[2]);
  if(!blue&&i===1)for(const s of sides)
   path([[s*3,0,-2,2.6],[s*5,-1,-6,1.4],[s*5,-1,-8,.5]],2,p[2]);
  tint(name,(x,y,z)=>{
   const stripe=round(cos(z*1.35+x));
   if(blue)return f[y<0||i===2&&z<-6?2:3];
   return p[y< -1+stripe?1:y>2+stripe?4:i===2?1:3];
  });
 }
 return pieces;
}

const cache=new Map(),material=new T.MeshLambertMaterial({vertexColors:true});
function geometry(breed){
 if(!cache.has(breed)){
  const shapes={};
  for(const [name,cells] of sculpt(breed)){
   const geo=DeckOfficers.stackGeometry(cells);
   if(['eyes','blink','sleepy'].includes(name))geo.scale(.5,.5,.5);
   shapes[name]=geo;
  }
  shapes.whiskers=whiskers(breed==='蓝猫');
  cache.set(breed,shapes);
 }
 return cache.get(breed);
}
// Taper the whiskers down to a fraction of a cell at the tips.
function whiskers(blue){
 const pos=[],col=[],index=[];
 const tint=new T.Color(blue?'#adaab0':'#fff8ec');
 for(const side of [-1,1])for(const j of [-1,0,1]){
  const count=pos.length/3;
  for(let k=0;k<=4;k++){
   const t=k/4,d=(1-t)*.13+.035;
   const x=side*(4.2+(blue?11:13.4)*t),z=10.6+t*(2.8-5*t);
   const y=-3.8+j*(.82+2.1*t)+1.5*t-3*t*t;
   for(let n=0;n<3;n++){
    const a=n*2*PI/3;
    pos.push(x,y+d*cos(a),z+d*sin(a));col.push(tint.r,tint.g,tint.b);
    if(k){
     const i=count+(k-1)*3+n,r=count+(k-1)*3+(n+1)%3;
     if(side>0)index.push(i,r,i+3,r,r+3,i+3);else index.push(i,i+3,r,r,i+3,r+3);
    }
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(col,3));
 g.setIndex(index);g.computeVertexNormals();return g;
}
function contact(){
 const a=new Uint8Array(32*32*4);
 for(let i=0;i<1024;i++){
  const d=((i%32-15.5)**2+(Math.floor(i/32)-15.5)**2)/256;
  a[4*i+3]=round(116*max(0,1-d)**1.5);
 }
 const map=new T.DataTexture(a,32,32);
 map.magFilter=T.LinearFilter;map.needsUpdate=true;
 const mesh=new T.Mesh(new T.PlaneGeometry(36,58),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
 mesh.rotation.x=-PI/2;mesh.position.set(0,1.6,1);mesh.name='Paw shadow';
 return mesh;
}
function rig(parent,breed){
 const shell=geometry(breed),root=new T.Group();
 parent.add(root);root.scale.setScalar(coats[breed].pitch);
 function part(name,parent=root){
  const mesh=new T.Mesh(shell[name],material);
  mesh.name=name;parent.add(mesh);return mesh;
 }
 const body=part('body'),head=part('head'),eyes=part('eyes',head);
 const ears=[],legs=[],tail=[],shadow=contact(),hairs=part('whiskers',head);
 root.add(shadow);
 for(const s of [-1,1]){
  const ear=part('ear'+s,head);
  ear.position.set((breed==='蓝猫'?7.5:7)*s,5.35,-1.5);ears.push(ear);
  for(const end of [-1,1]){
   const leg=part(end>0?'fore':'hind'),paw=part('paw');
   legs.push({s,end,leg,paw});
  }
 }
 for(let i=0;i<3;i++){
  const piece=part('tail'+i,tail[i-1]||body);
  piece.position.set(0,i?0:18,i?-10:-15);tail.push(piece);
 }
 return {root,breed,shell,body,head,eyes,ears,legs,tail,shadow,hairs};
}
function smooth(t){
 t=max(0,min(1,t));
 return t*t*(3-2*t);
}
const playing=c=>c.playUntil>c.phase&&!c.fleeing;
function lift(c){
 return c.moving?.65*abs(sin(c.phase*18)):playing(c)?.5*sin(c.phase*3):.38*sin(c.phase*2.4);
}
function facePose(head,c){
 const t=c.phase,coat=coats[c.breed],blue=c.breed==='蓝猫',rub=playing(c);
 const turn=c.moving?.02*sin(t*9):.32*sin(t*1.3)*cos(t*.52);
 const drop=c.fleeing?3:0;
 head.position.set(rub?1.3*sin(t*3):0,coat.headY+lift(c)-drop,coat.headZ);
 head.rotation.set(rub?-.34+.1*sin(t*3):-.085+.06*cos(t*2.4)+drop*.07,
  rub?.2*sin(t*3):turn,rub?.24*sin(t*3):blue?.04*cos(t*2):.09*cos(t*1.5));
}
// Match the ten treads in deck-stairs. Set the sole down on the flat
// centre of each step and swing the other paw over the higher edge.
function tread(paw,flight,pitch,s,end){
 const {progress,down,run,rise,count}=flight;
 const q=progress-.5+down*end*.5+s*.036*end,k=Math.floor(q),u=q-k;
 const top=i=>i<0?0:i>=count?-count*rise:-(i+.5)*rise+.36;
 const a=top(k),b=top(k+1);
 const travel=smooth((u-.1)/.57),landing=smooth((u-.51)/.43);
 paw.position.z=down*((k+.5+travel-progress)*run)/pitch-.6;
 paw.position.y=(progress*rise+a+(b-a)*landing+.35*sin(travel*PI))/pitch;
}
function pose(r,c,flight=null){
 if(r.bed)DeckCatRest.reset(r);
 const {body,head,tail,shadow,eyes,ears,legs,shell}=r;
 const t=c.phase,blue=c.breed==='蓝猫',rub=playing(c),walk=c.moving;
 const pitch=coats[c.breed].pitch;
 const bob=lift(c)-(c.fleeing?1.6:0);
 shadow.visible=!flight;
 let base=0,center=0,lean=0;
 if(flight){
  // The riser is taller than a cat's foreleg. Gather for each short
  // hop and move the chest with the feet instead of stretching the legs.
  let drop=0;
  for(const {paw,s,end} of legs){
   tread(paw,flight,pitch,s,end);
   base+=paw.position.y/4;center+=paw.position.z/4;
   drop-=end*paw.position.y/2;
  }
  lean=Math.atan2(drop*pitch,flight.run)*.94;
  // Keep the belly clear of the uphill nosing.
  center+=flight.down*.64/pitch;base+=(flight.down>0?.51:.32)/pitch;
 }
 body.rotation.set(lean,0,walk?.035*sin(t*18):0);
 body.position.set(0,bob+base+16*(1-cos(lean)),center-16*sin(lean));
 facePose(head,c);
 if(flight){
  head.position.applyQuaternion(body.quaternion).add(body.position);
  head.rotation.x+=lean*.65;
 }
 const blink=(t+(blue?.75:0))%(blue?4.7:3.9);
 eyes.geometry=blink<.14&&t>.2||rub&&cos(t*3)>.15?shell.blink:shell.eyes;
 for(let i=0;i<2;i++){
  const s=i?1:-1,twitch=max(0,sin(t*1.84+s*1.7))**18;
  ears[i].rotation.set(c.fleeing?-.74:-.08,s*(.28+twitch*.38),-s*(rub?.25:.04+twitch*.15));
 }
 for(const {s,end,leg,paw} of legs){
  const x=s*(end>0?4.7:5.1),z=end*9.4;
  const phase=t*18+(s>0?PI:0)+end*.8;
  const stride=walk?sin(phase)*6.4:0;
  const step=walk?max(0,cos(phase))*3.6:0;
  const wave=rub&&end>0&&s<0?max(0,sin(t*2.35))**2:0;
  paw.position.x=x;
  if(!flight)paw.position.set(x,step+wave*6,z+stride+wave*4);
  leg.position.set(x,16,z).applyQuaternion(body.quaternion).add(body.position);
  const h=leg.position.y-paw.position.y-2.7,d=paw.position.z-leg.position.z;
  leg.rotation.x=-Math.atan2(d,h);
  leg.scale.y=hypot(d,h)/13;
 }
 const sway=sin(t*(rub?3.1:walk?2.45:1.5));
 const low=blue&&!flight,plume=!blue&&!flight;
 // Rest the plume to one side so it never reads as a third ear in front.
 const liftTail=flight&&flight.down>0?1.32:low?-.36:blue?.83:plume?-.24:.13;
 tail[0].rotation.set(liftTail+.1*sin(t*2)-lean,blue?.2*sway:plume?.325+.105*sway:.47*sway,0);
 tail[1].rotation.set(low?-.15:blue?.67:plume?.19+.08*sway:.46+.12*sway,(plume?.135:.29)*sway,0);
 tail[2].rotation.set(low?.62+.12*sway:blue?.81+.2*sway:plume?.68+.14*sin(t*2):.52+.22*sin(t*2),(plume?.18:.4)*cos(t*2),0);
 if(c.nap&&!walk&&!rub&&!flight&&!c.fleeing)DeckCatRest.draw(r,c);
}

// Aim the working hand at the crown between the ears. Solve the bend
// about the sailor's waist without sliding either boot towards the cat.
const up=new T.Vector3(0,1,0),crown=new T.Object3D(),target=new T.Vector3();
function stroke(m,c,cat,elapsed){
 if(cat.moving||cat.fleeing||cat.deck!==c.deck||hypot(cat.x-c.x,cat.z-c.z)>12||!m.officer?.reach)return;
 const f=smooth(elapsed/.55)*smooth((7-elapsed)/.5);
 const fit=DeckCrewShapes.profile(c.id),rise=1-.18*f;
 facePose(crown,cat);
 target.set(0,12.4,1.6+2*sin(cat.phase*3))
  .applyQuaternion(crown.quaternion).add(crown.position).multiplyScalar(coats[cat.breed].pitch)
  .applyAxisAngle(up,cat.heading);
 target.x+=cat.x-c.x;target.z+=cat.z-c.z;
 const radius=hypot(target.x,target.z);
 const yaw=Math.atan2(target.x,target.z)-Math.asin(min(.92,fit.wrist*.35/max(radius,.01)));
 m.root.rotation.y=yaw;
 target.applyAxisAngle(up,-yaw);
 const dy=target.y-4.7*rise,d=hypot(dy,target.z),h=fit.S*.35-4.7;
 const arm=(fit.S-fit.palm)*.35;
 const angle=Math.atan2(target.z,dy)-Math.acos(max(-1,min(1,(h*h+d*d-arm*arm)/(2*h*d))));
 DeckPoses.bend(m,f*max(.15,min(.98,angle)),rise);
 m.officer.carry=true;
 m.officer.reach(1,target);
 const hand=m.parts.armR;
 hand.rotation.x*=f;hand.rotation.z*=f;hand.scale.y=1+(hand.scale.y-1)*f;
 m.parts.armL.rotation.x=.28*f;m.parts.armL.rotation.z=-.16*f;
}
return {rig,pose,stroke};
})();
