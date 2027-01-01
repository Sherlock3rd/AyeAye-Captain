/* Sprite stacks for gear that can change hands. Author in individual
   pixels, with Y up and Z forward. Each painter owns its grip origin.
   Collapse equal neighbours only after all the layers have been painted. */
window.DeckProps=(()=>{
'use strict';
const {sin,cos,round,ceil,floor,abs,hypot,min,max,PI}=Math;
const colors=s=>s.split(' ').map(c=>'#'+c);
const oak=colors('32191c 512720 7c3823 a84f28 c77738 e7a448 ffce76');
const gold=colors('563221 955223 c57a2e eaa943 ffda71 fff1a6');
const iron=colors('151827 283042 415064 61778a 8fa5ab c1d5ce e8f6df');
const linen=colors('563c36 89603d b78757 d7aa6e eacb8f ffe8b4 fff5d6');
const sea=colors('102535 133f4d 19616b 218586 4eb1a1 8bdac0 cff4d5');
const red=colors('411c27 742231 a73332 dc5032 f58a43 ffd984');
const pair=[-1,1],recipes=new Map();
function define(key,pixel,paint,origin=[0,0,0]){
 recipes.set(key,{pixel,paint,origin});
}
function drawStack(recipe){
 const {volume,keyOf,coords}=DeckOfficerShapes,a=volume(),{put,box}=a;
 a.use('prop');
 // Integer, inclusive runs and filled or hollow discs. Radius and ink
 // can vary independently from one slice to the next.
 const fill=(x,y,z,X,Y,Z,c)=>box((x+X)/2,(y+Y)/2,(z+Z)/2,(X-x)/2,(Y-y)/2,(Z-z)/2,c);
 function disc(axis,x,y,z,r,ink,inside=0){
  for(let u=-floor(r);u<=r;u++)for(let v=-floor(r);v<=r;v++){
   const d=hypot(u,v);
   if(d>r||d<inside)continue;
   const color=typeof ink==='function'?ink(u,v,d):ink;
   if(axis==='y')put(x+u,y,z+v,color);
   else if(axis==='z')put(x+u,y+v,z,color);
   else put(x,y+v,z+u,color);
  }
 }
 recipe.paint({...a,fill,disc});
 const cells=a.pieces.get('prop'),runs=[],{pixel,origin}=recipe;
 const [sx,sy,sz]=Array.isArray(pixel)?pixel:[pixel,pixel,pixel];
 const [ox,oy,oz]=origin;
 // A run per colour, extended into identical rows and then into identical
 // horizontal sprites. Build once per design, never per frame or per hand.
 for(const [key,ink] of cells){
  const [x,y,z]=coords(key);
  let X=x,Y=y,Z=z;
  while(cells.get(keyOf(X+1,y,z))===ink)X++;
  rows:for(;;Z++)for(let i=x;i<=X;i++)if(cells.get(keyOf(i,y,Z+1))!==ink)break rows;
  layers:for(;;Y++)for(let k=z;k<=Z;k++)for(let i=x;i<=X;i++)
   if(cells.get(keyOf(i,Y+1,k))!==ink)break layers;
  for(let j=y;j<=Y;j++)for(let k=z;k<=Z;k++)for(let i=x;i<=X;i++)cells.delete(keyOf(i,j,k));
  runs.push([ox+sx*(x+X)/2,oz+sz*(z+Z)/2,oy+sy*y,sx*(X-x+1),sz*(Z-z+1),sy*(Y-y+1),ink]);
 }
 return runs;
}
function make(parent,key,name=key){
 const recipe=recipes.get(key);
 if(!recipe)throw Error('Unknown crew prop '+key);
 const runs=recipe.runs??=drawStack(recipe);
 const mesh=StackShip.batch(parent,p=>{for(const run of runs)p(...run)});
 mesh.name=name;mesh.userData.prop=key;
 return mesh;
}
function metal(inks,r){return (u,v)=>inks[v>r*.61?5:v>0?4:v<-.48*r?1:abs(u)>.75*r?3:2]}

define('scope',.16,({disc,put})=>{
 for(let z=0;z<=60;z++){
  const band=[4,18,36,56].some(k=>z>=k&&z<k+3);
  const r=(z<18?4:z<36?5:6)+(band?1.65:.2);
  const ink=z<4?iron:z<18?gold:z<36?oak:sea;
  disc('z',0,0,z,r,metal(band?gold:ink,r));
  if(!band&&z>7&&z<53)put(0,r-1,z,ink[5]);
 }
 disc('z',0,0,61,6.4,iron[1]);disc('z',0,0,62,5.3,sea[1]);
 disc('z',0,0,63,4.2,(u,v)=>v-u>3?'#c7f5ec':v-u>0?'#579caf':'#285176');
 for(const z of [19,37,57])for(const s of pair)put(s*(z===19?7:8),0,z,gold[5]);
},[0,-.08,.08]);

// An upturned cutlass with a pierced brass knuckle bow. The knife shares
// the same socket, so neither needs an offset specific to a sailor.
for(const long of [true,false])define(long?'cutlass':'knife',.2,({disc,put,box,path})=>{
 for(let z=-10;z<10;z++){
  const band=z<=-8||z>=8;
  disc('z',0,0,z,band?4:3.2,metal(band?gold:z%3?oak:iron,3));
 }
 box(0,0,10,2,7,1,gold[2]);box(0,0,11,2,6,0,gold[4]);
 if(long){
  path([[0,-4,-9],[0,-9,-5],[0,-10,5],[0,-7,10]],1.48,gold[3]);
  path([[1,-3,-10],[1,-9,-5],[1,-10,5],[1,-7,10]],.77,gold[5]);
 }
 const end=long?76:43;
 for(let z=12;z<=end;z++){
  const lift=long?round(max(0,z-40)**2*.008):0;
  const edge=round((long?5:3)*min(1,(end+1-z)/12));
  for(let y=-edge;y<=edge;y++){
   const w=abs(y)===edge?0:abs(y)>=edge-1?1:2;
   for(let x=-w;x<=w;x++){
    const tone=y<=1-edge?6:y>=edge?2:y>edge-2?4:y===1&&z<end-11?2:5;
    put(x,lift+y,z,iron[tone]);
   }
  }
 }
},[0,-.1,0]);

// Grip bars share a palm spacing, but use their own wraps, ferrules
// and fittings. Centre of the right palm is four and a half units out.
for(const kind of ['brace','work','pump','rammer','tray'])define(kind+'Grip',.25,({disc,box,put})=>{
 const long=kind==='brace'||kind==='pump',end=long?23:21;
 for(let x=-end;x<=end;x++){
  const i=abs(x),cap=i>=end-2,neck=i===13||i===14;
  const band=cap||neck;
  const paint=band?gold:kind==='pump'?iron:kind==='tray'?oak:linen;
  const r=cap?3.8:neck?3.2:2.6;
  disc('x',x,0,0,r,metal(paint,r));
  if(!band&&i>12&&i%2)put(x,2,0,oak[2]);
 }
 if(kind==='brace'){
  for(let x=-5;x<=5;x++)disc('x',x,0,0,4.3,metal(x%3?linen:oak,4));
  box(0,0,3,3,3,1,oak[2]);
 }else if(kind!=='tray'){
  for(let x=-4;x<=4;x++)disc('x',x,0,0,3.8,metal(iron,4));
  for(const s of pair)put(0,0,s*4,gold[4]);
 }
},[0,-.125,0]);
// The cloth wraps alternate direction at each join. Stretch between
// endpoints in Y, reserving exactly one unit of length for the rig.
for(const [name,extent,radius] of [['piston',24,3],['scrubPole',48,2],['taper',48,1],['poles',96,3],['haulLine',40,2],['cord',32,1]])define(name,[name==='cord'?.09:.23,1/extent,name==='cord'?.09:.23],({disc,put})=>{
 for(let y=0;y<extent;y++){
  const cap=y<3||y>=extent-3,rope=name==='haulLine'||name==='cord';
  const paint=rope?linen:cap?gold:name==='piston'?iron:oak;
  const r=radius+.32+(cap&&!rope?1:0);
  disc('y',0,y,0,r,(x,z)=>paint[rope?2+((x+z+y+12)%4):x<0?2:x===0?5:3]);
  if(!rope&&!cap&&y%13===0)put(0,y,r-1,paint[3]);
 }
},[0,-.5,0]);

define('mallet',.25,({disc,box,put})=>{
 // Local -Y down the handle and -Z towards the striking face.
 for(let y=4;y>=-18;y--){
  const binding=y>=3||y<=-12;
  const j=y+18;
  disc('y',0,y,0,binding?3.6:2.65,(x,z)=>binding?gold[x<0?2:4]:
    y>=-4?oak[(x+z+j)%3?1:3]:oak[x<0?2:x===0?5:3]);
 }
 for(let z=-12;z<=11;z++){
  const r=z<=-9?6.4:z>=9?4.5:z<-5?4.3:z<=3?5.45:4.8;
  const paint=z===-11||z===-10||z===4?gold:iron;
  disc('z',0,-19,z,r,z===-12?iron[5]:metal(paint,r));
 }
 box(0,-25,0,3,0,3,gold[3]);box(0,-25,0,1,0,1,oak[2]);
 for(const s of pair){put(s*6,-18,0,gold[4]);put(s*6,-19,0,gold[2]);}
},[0,-.125,0]);

define('patch',.25,({fill,put,disc})=>{
 for(const s of pair){
  fill(s*20-4,0,19,s*20+4,8,43,oak[1]);
  fill(s*20-4,6,19,s*20+4,8,43,oak[2]);
 }
 for(let i=0;i<3;i++){
  const z=20+10*i,L=30-i;
  fill(-L,9,z-4,L,14,z+4,oak[2]);
  for(let k=-4;k<=4;k++)for(let x=-L;x<=L;x++){
   const ring=round(2*hypot((x-13)*.23,k));
   const grain=(ring+floor(sin(.27*x+k*.5)))%6;
   put(x,15,z+k,oak[k===-4?5:k===4?2:grain===0?3:grain===2?5:4]);
  }
 }
 fill(-24,16,17,-18,17,43,iron[2]);fill(-24,17,17,-24,17,43,iron[4]);
 for(const z of [20,30,40])disc('y',-21,18,z,2,iron[5]);
 disc('y',19,16,36,2.2,iron[1]);disc('y',19,17,36,2.2,iron[2]);
 disc('y',19,18,36,2.2,iron[2]);disc('y',19,19,36,3.2,gold[2]);
 disc('y',19,20,36,3.2,gold[4]);put(18,20,35,gold[5]);
});

define('pump',.25,({fill,disc,put})=>{
 fill(-12,0,-10,12,3,10,oak[1]);fill(-11,4,-10,11,5,10,oak[3]);
 for(const s of pair)for(const t of pair)disc('y',s*9,6,t*8,1.6,gold[4]);
 for(let y=6;y<=21;y++){
  const cap=y<=8||y>=18,r=cap?8.5:6.7;
  disc('y',0,y,0,r,(x,z)=>cap?gold[y===21?4:y%3?3:2]:iron[x<0?2:x===0?4:3],3.7);
 }
 for(let z=5;z<=13;z++)disc('z',0,13,z,z===13?4.3:3.2,metal(z>=12?gold:iron,3),2);
 for(const s of pair)put(s*8,19,0,iron[4]);
});

// Tapered staves around an empty interior, bound by two iron hoops.
// Water is a separate horizontal stack that empties as the pail tips.
define('bucket',[.25,.22,.167],({disc,put,box,path})=>{
 for(let y=-15;y<=0;y++){
  const hoop=y===0||y===-1||y===-11||y===-12;
  const r=8.5+(y+15)*.13+(hoop?.65:0);
  disc('y',0,y,0,r,(x,z)=>hoop?iron[y%2?2:4]:oak[(round(Math.atan2(z,x)*6)+36)%3+2],y<=-14?0:r-1.72);
 }
 for(const s of pair){
  box(10*s,-7,0,1,2,2,iron[2]);put(11*s,-7,0,gold[4]);
  path([[s*11,-7,0],[s*18,-7,0]],1.4,iron[3]);
  for(let x=15;x<=21;x++)disc('x',s*x,-7,0,2.3,metal(x<20?oak:gold,2));
 }
},[0,-.125,0]);
define('water',[.25,.22,.167],({disc,put})=>{
 disc('y',0,0,0,9.1,(x,z)=>sea[3+(x+12)%2]);
 for(const [x,z] of [[-5,2],[-4,2],[-2,4],[4,-1],[5,-1],[6,-1]])put(x,0,z,'#c1f3ee');
});
define('drop',.16,({oval,put})=>{oval(0,0,0,2.7,3.6,2.7,'#71cde5');put(1,1,2,'#e2ffff')});

// Cane rod with an inset brass reel seat. +Z is the rod, +Y the rings.
// Each joint has a constant length. The rig bends only at ferrules.
define('rodHandle',.2,({disc,fill,put,box})=>{
 for(let z=-9;z<25;z++){
  const cap=z<-7||z===8||z===9||z>21,wrap=z<9;
  const r=cap?4.65:wrap?4.22:3.6;
  const paint=cap?gold:wrap?z%4?linen:oak:z%5?sea:iron;
  disc('z',0,0,z,r,metal(paint,r));
 }
 fill(-7,-5,-3,-2,-1,4,iron[1]);fill(-7,-4,-1,-3,-1,2,gold[3]);
 for(let x=-13;x<=-7;x++){
  const rim=x===-13||x===-7;
  disc('x',x,-3,0,rim?8.2:6.45,metal(rim?gold:linen,7));
 }
 disc('x',-14,-3,0,6.4,metal(sea,6));
 disc('x',-15,-3,0,2.5,gold[4]);
 for(let i=0;i<6;i++)put(-15,-3+5*sin(i*PI/3),5*cos(i*PI/3),gold[4]);
 box(0,4,12,1,0,1,iron[2]);
},[0,-.1,0]);
define('crank',.2,({box,disc})=>{
 box(0,2,0,1,3,1,gold[2]);box(-1,2,0,0,3,0,gold[5]);
 for(let x=-5;x<=0;x++)disc('x',x,3,0,2.58,metal(x===-5?gold:oak,2));
},[0,-.1,0]);
for(let i=0;i<7;i++)define('cane'+i,.16,({disc,put})=>{
 const radius=4.16-i*.46;
 for(let z=0;z<38;z++){
  const cap=z<3||z>=35;
  const paint=cap?gold:z<7||z>31?sea:oak;
  disc('z',0,0,z,radius+(cap?.75:0),metal(paint,radius));
  if(!cap&&z>7&&z<32)put(0,Math.floor(radius),z,oak[6]);
 }
 if(i%2===0){
  const y=round(radius)+3;
  disc('z',0,y,36,3.12,metal(gold,3),1.72);
  for(let h=1;h<=3;h++)put(0,y-h-2,36,iron[2]);
 }
},[0,-.08,.08]);
define('float',.21,({disc,put})=>{
 for(let y=-13;y<=18;y++){
  const r=abs(y)<10?1.6+5.6*Math.sqrt(1-y*y/100):1.38;
  const paint=y>15||y===0||y===-1||y===11?gold:y>=4?red:y>=-4?linen:sea;
  disc('y',0,y,0,r,(x,z)=>paint[x-z>4?2:x-z<-4?5:3]);
  if(y>=2&&y<8)put(-2,y,Math.floor(r)-1,linen[6]);
 }
});
define('hook',.13,({path,box})=>{
 path([[0,11,0],[0,1,0],[2,-2,0],[5,-2,0],[7,0,0],[7,3,0]],1.14,iron[4]);
 box(0,10,0,1,1,1,gold[3]);box(6,2,0,1,0,0,iron[1]);
});

// Trays sit below the palms. The different rounds sit in a recessed bed
// between two rails, with a lip which stops them rolling onto the planks.
define('tray',.25,({fill,put})=>{
 fill(-15,-3,-2,15,-1,21,oak[2]);
 for(let x=-15;x<=15;x++)fill(x,0,0,x,0,21,oak[abs(x)%6===0?2:x%3?3:4]);
 for(const s of pair){
  const x=14*s;
  fill(x-1,1,0,x+1,4,21,iron[2]);fill(x-1,5,0,x+1,5,21,iron[4]);
  for(const z of [2,12,19])put(x,6,z,gold[4]);
 }
 fill(-13,1,20,13,2,21,oak[3]);fill(-13,2,20,13,2,21,gold[3]);
});
for(const kind of ['solid','chain','fireball'])define(kind,.25,({put,disc,box})=>{
 const chain=kind==='chain',hot=kind==='fireball';
 const r=chain?5.75:9.3;
 for(const x of chain?[-7,7]:[0]){
  for(let y=-floor(r);y<=r;y++){
   const w=Math.sqrt(r*r-y*y);
   disc('y',x,y,0,w,(i,z)=>{
    const facing=(y*.85-i*.38+z*.32)/r;
    const c=facing>.87?4:facing>.66?3:facing>.12?2:facing>-.42?1:0;
    if(hot&&abs(round(2*sin(y)-.42*i)-z)%7<1&&y>=-4)return red[5];
    return hot?red[c]:iron[c];
   });
  }
  put(x-2,floor(r)-1,3,hot?gold[5]:iron[6]);
 }
 if(chain){
  for(let i=-3;i<=3;i++){
   const x=4*i,y=round(4-.065*x*x);
   for(let k=0;k<20;k++){
    const u=k*PI/10;
    box(x+3*cos(u),y+(i%2?1.8*sin(u):0),4+(i%2?0:1.85*sin(u)),.75,.75,.75,i%2?iron[4]:iron[2]);
   }
  }
 }
});
define('rammerShaft',[.22,.22,.025],({disc})=>{
 for(let z=0;z<40;z++){
  const band=z<4||z>35;
  disc('z',0,0,z,band?3.7:2.7,metal(band?gold:oak,3));
 }
},[0,-.11,.0125]);
define('rammerHead',.25,({disc})=>{
 for(let z=-10;z<0;z++){
  const cap=z===-9||z===-8||z===-2,r=z===-10?4:z===-1?5.25:5.85;
  disc('z',0,0,z,r,metal(cap?gold:iron,r));
 }
},[0,-.125,.125]);
define('braceLine',[.2,.2,.025],({disc})=>{
 for(let i=0;i<40;i++)disc('z',0,0,i,2.6,(x,y)=>linen[1+(x+y+i+8)%4]);
},[0,-.1,-.4875]);

function canvas({fill,put,disc},kind){
 const drag=kind==='dragMat',sling=kind==='sling',end=drag?13:15;
 for(let x=-51;x<=51;x++)for(let z=-21;z<=21;z++){
  const hem=abs(z)>=19||abs(x)>=48;
  const edge=abs(x)%12===0&&(z===18||z===-18);
  const c=hem?linen[2]:edge?oak[3]:linen[(x+z+120)%11?4:5];
  put(x,-2,z,linen[2]);put(x,-1,z,c);
 }
 for(const s of pair){
  if(!drag)for(let x=-end*4;x<=end*4;x++){
   const lace=abs(x)%12<2||abs(x)>end*4-4;
   disc('x',x,-1,s*23,3.46,metal(lace?linen:oak,3));
  }
  if(drag&&s===1)continue;
  for(let z=-26;z<=26;z++){
   const r=abs(z)>=22?3.7:2.5;
   disc('z',s*end*4,0,z,r,metal(abs(z)>=22?gold:abs(z)>11?oak:iron,r));
  }
  for(const dz of [-23,23]){
   if(!drag)fill(s*end*4-2,2,dz-2,s*end*4+2,3,dz+2,sling?red[3]:gold[3]);
   else fill(-52,-2,dz-1,-49,0,dz+1,linen[2]);
  }
 }
}
for(const kind of ['stretcher','sling','dragMat'])define(kind,.25,a=>canvas(a,kind));
define('medicineKit',.25,({box,fill,put})=>{
 fill(-15,0,-9,15,15,9,sea[1]);fill(-16,16,-10,16,18,10,sea[3]);
 for(const x of [-12,12]){
  box(x,9,0,1,9,11,oak[2]);box(x,13,11,2,2,0,gold[2]);put(x,14,11,gold[5]);
 }
 box(0,8,10,6,1,0,linen[6]);box(0,8,10,1,6,0,linen[6]);
 for(const x of [-6,6])box(x,20,0,1,2,1,gold[3]);
 box(0,22,0,5,1,1,oak[2]);
});
define('bandage',.17,({disc,fill,put})=>{
 for(let z=-6;z<=6;z++)disc('z',0,0,z,7.4,abs(z)===6?linen[4]:metal(linen,7),2);
 for(let k=0;k<32;k++){
  const u=k*.38;
  put(round((3+.1*k)*cos(u)),round((3+.1*k)*sin(u)),6,linen[2]);
 }
 fill(-6,-8,-5,8,-7,5,linen[5]);fill(5,-6,-5,6,-6,5,red[3]);
},[0,-.085,0]);
define('dressing',.25,({disc,fill})=>{
 for(let y=0;y<9;y++){
  const r=y<2||y>6?19:20;
  disc('y',0,y,0,r,linen[y%3===0?4:5],r-2);
 }
 fill(-19,1,0,-16,6,5,linen[6]);
});
define('rag',.2,({fill,put})=>{
 for(let z=-7;z<=7;z++){
  const y=round(1.2*sin(z*.8));
  fill(-8,y-2,z,8,y+2,z,linen[5]);
  for(let x=-8;x<=8;x++)put(x,y+2,z,abs(z)===5?sea[4]:linen[(x+z+22)%3?5:6]);
 }
});
define('medicine',.17,({disc,box,put})=>{
 for(let y=-13;y<=21;y++){
  const r=y>16?3.6:y>13?4.7:y>10?3.3:y>6?7.6-(y-6)*.83:7.7;
  disc('y',0,y,0,r,(x,z)=>y>16?oak[3]:y===14?gold[4]:sea[x<0?2:x<3?3:4]);
  if(y<6&&y>-10)put(5,y,6,sea[5]);
 }
 box(0,-1,7,5,6,0,linen[6]);box(0,-1,8,1,4,0,red[3]);box(0,-1,8,4,1,0,red[3]);
});
for(const kind of ['captainChest','supplyChest'])define(kind,.25,({fill,box,put,disc})=>{
 for(let y=-13;y<=13;y++){
  const r=abs(y)>11?10:12;
  const tone=kind==='captainChest'?3:2;
  fill(-17,y,-r,17,y,r,oak[y===5?1:y%5===0?tone:tone+1]);
  for(const s of pair){
   for(const x of [-14,-13,13,14])put(x,y,s*r,y===11||y===-10?gold[4]:iron[1]);
   if(y>=10)fill(13*s-1,y,-r,13*s+1,y,r,iron[2]);
  }
 }
 for(const s of pair){
  for(let x=-17;x<=17;x++)put(x,5,s*12,iron[2]);
  box(0,4,13*s,3,4,0,gold[3]);box(0,4,14*s,1,2,0,iron[1]);
  for(let z=-6;z<=6;z++)disc('z',s*20,0,z,2.4,metal(abs(z)>4?gold:oak,2));
  for(const z of [-6,6])box(s*18,0,z,2,2,1,iron[2]);
 }
},[0,-.125,0]);

// A split straw broom has a flat contact face. The raised centre of
// the head is the socket for the lower end of the scrub pole.
define('brush',.2,({fill,put,disc})=>{
 for(let x=-23;x<=23;x++)for(let z=-9;z<=9;z++){
  if((x+24)%4===0||(z+10)%4===0)continue;
  const stripe=(x*3+z+113)%7===0;
  fill(x,0,z,x,5,z,linen[stripe?2:(floor((x+24)/4)+floor((z+10)/4))%2?3:4]);
 }
 for(let y=5;y<=10;y++){
  const w=y===10?22:24;
  fill(-w,y,-10,w,y,10,oak[y<7?2:y<10?3:4]);
  for(const s of pair){
   if(y!==10)put(s*24,y,0,oak[4]);
   fill(17*s-1,y,-10,17*s+1,y,10,iron[y===10?4:2]);
  }
 }
 for(let y=10;y<=13;y++)disc('y',0,y,0,y>11?4.3:6.5,y===13?gold[3]:iron[3]);
 for(const s of pair)for(const z of [-6,6])put(s*17,11,z,gold[5]);
});
define('linen',.2,({fill,put})=>{
 for(let x=-24;x<=24;x++){
  const hem=abs(x)>21;
  for(let down=0;down<=29;down++){
   const z=2+round((1+down/10)*sin(x*.46)),c=down===23||down===25?sea[3]:hem||down===29?linen[3]:linen[z<1?4:z<4?5:6];
   fill(x,-down,z,x,-down,z+1,c);
  }
  fill(x,0,-3,x,1,3,linen[4]);fill(x,-5,-3,x,0,-2,linen[5]);
 }
 for(const s of pair)fill(13*s-1,-3,3,13*s+1,2,4,oak[4]);
});
// A spare ensign laid flat on deck. Both the embroidered hem and
// the crossed bones end at the same height so the bristles never lift.
define('flag',[.25,.145,.25],({put})=>{
 for(let x=-30;x<=30;x++)for(let z=8;z<=66;z++){
  const y=z-36;
  const skull=x*x+(y+4)**2<112&&!(abs(abs(x)-4)<3&&abs(y+4)<=2)&&!(abs(x)<=1&&y===0);
  const teeth=abs(x)<=6&&y>3&&y<9&&x%3!==0;
  const bones=abs(2*abs(x)-3*abs(y))<5||abs(abs(x)-18)<3&&abs(abs(y)-12)<4;
  const hem=abs(x)===28||z===10||z===64;
  const c=skull||teeth||bones&&abs(x)>8?linen[5]:hem?gold[2]:x<-25?red[2]:abs(x)%6===0?iron[2]:iron[1];
  put(x,0,z,iron[0]);put(x,1,z,c);
 }
});
define('ledger',[.2,.2,.16],({fill,put})=>{
 for(const s of pair)for(let i=0;i<15;i++){
  const x=s*i,y=round(.18*i);
  fill(x,y-2,-10,x,y-1,10,oak[i===14?2:3]);
  if(i>12)continue;
  fill(x,y,-9,x,y+1,9,linen[4]);fill(x,y+2,-9,x,y+2,9,linen[i===0?2:5]);
  for(let k=-6;k<=6;k+=3)if(i>1&&i<12-(k+6)%4)put(x,y+2,k,i===2?red[2]:iron[3]);
 }
 for(const z of [-8,8])fill(-1,-3,z,1,-1,z+1,gold[3]);
 fill(-5,1,8,-4,1,13,red[3]);
});
define('compass',.18,({disc,put})=>{
 for(let y=0;y<=5;y++)disc('y',0,y,0,10.4,y===1?oak[2]:y===5?gold[4]:gold[2],y>3?8.5:0);
 disc('y',0,4,0,8.5,(x,z,d)=>d>6.7&&(!x||!z||abs(x)===abs(z))?iron[2]:linen[5]);
 for(let z=-7;z<=7;z++){
  const r=abs(z)>3?0:1;
  for(let x=-r;x<=r;x++)put(x,5,z,z<0?red[3]:iron[3]);
 }
 put(0,6,0,gold[5]);disc('y',0,2,12,3.45,gold[3],2.2);
});
define('bowl',[.2,.2,.125],({disc,put,box})=>{
 for(let y=-12;y<=1;y++){
  const r=y<=-11?8.6:9.2+Math.sqrt(1-(y/11)**2)*7;
  disc('y',0,y,0,r,y===1?gold[4]:y===-1||y===-4?sea[3]:linen[y<-9?2:y<-6?3:5],y>-10?r-2:0);
 }
 disc('y',0,-2,0,14,(x,z)=>((x+11)*7+z*3)%11?red[4]:gold[3]);
 for(const [x,z,c]of [[-8,-3,sea[4]],[3,6,red[3]],[7,-4,linen[5]],[-4,7,linen[6]],[0,-7,red[3]]]){
  box(x,-1,z,1,1,1,c);put(x+1,0,z,linen[5]);
 }
 for(const s of pair)disc('y',s*17,-3,-2,5.25,sea[3],3.15);
});
// The brass rim is 3.15 units across. The back of the handle is the grip.
define('tankard',.15,({disc,fill,put})=>{
 for(let y=-13;y<=10;y++){
  const band=y===10||y===9||y===-13||y===-12;
  const hoop=y===-8||y===-7||y===5||y===6;
  disc('y',0,y,0,band||hoop?10:9,(x,z)=>{
   const stave=round(Math.atan2(z,x)*12/PI);
   return band?gold[y===10?4:2]:hoop?iron[y===-7||y===6?5:2]:oak[stave%2?4:stave%4?2:3];
  },y>-12?8:0);
 }
 for(const y of [-8,6])fill(-1,y-1,-15,1,y+1,-9,gold[3]);
 fill(-1,-8,-16,1,6,-14,oak[4]);
 for(const y of [-7,5])fill(-1,y,-16,1,y+1,-14,gold[4]);
 disc('y',0,9,0,8,(x,z)=>hypot(x,z)>6?linen[5]:gold[(x+2*z)%5?2:4]);
 for(const [x,z] of [[-5,4],[-3,6],[2,-5],[4,3],[6,-1]])disc('y',x,10,z,2,linen[6]);
 for(let y=6;y<11;y++)put(-4,y,9,linen[5]);
});
define('spoonful',.14,({disc,put})=>{
 disc('y',0,0,0,4,red[4]);disc('y',0,1,0,3,gold[4]);
 put(-2,2,0,sea[3]);put(1,2,0,linen[6]);put(1,2,1,red[3]);
});
define('spoon',[.12,1/36,.12],({disc,fill,put})=>{
 for(let y=0;y<24;y++)disc('y',0,y,0,y===2||y===20?3:2.1,y===2||y===20?gold[4]:oak[3]);
 for(let y=22;y<36;y++){
  const w=round(6*Math.sqrt(1-((y-28)/7)**2));
  for(let x=-w;x<=w;x++){
   const rim=abs(x)===w||y===22||y===35;
   fill(x,y,0,x,y,rim?2:1,iron[3]);put(x,y,rim?2:1,iron[rim?6:4]);
  }
 }
},[0,-.5,0]);
define('lantern',.25,({disc,box,put})=>{
 for(let y=0;y<80;y++){
  const band=y<4||y%24<3||y>74;
  disc('y',0,y,0,y<4?7.3:band?5:4,band?iron[2]:oak[2+(y%24===18?0:1)]);
 }
 for(let y=79;y<=116;y++){
  const foot=y<=84,hood=y>=108;
  if(foot||hood)disc('y',0,y,0,hood?max(4.4,15.3-1.48*(y-108)):13.3,y===82||y===109?gold[3]:iron[y<108?1:2]);
 }
 for(const x of [-8,8])for(const z of [-8,8]){
  box(x,96,z,1,12,1,gold[2]);put(x,107,z,gold[5]);
 }
});
define('lampGlass',.25,({disc})=>{
 for(let y=-11;y<12;y++)disc('y',0,y,0,10.8-abs(y)*.15,(x,z)=>abs(x-3)<2||abs(z-3)<2?'#fff5bf':y<-7?'#ffab47':'#ffdc79');
});
define('ember',.12,({disc})=>{
 for(let y=-6;y<=10;y++){
  const r=6.3-abs(y-1)*.63;
  disc('y',max(0,round((y-2)*.34)),y,0,r,(x,z,d)=>d<r-.7?gold[5]:y<1?red[3]:gold[4]);
 }
});

define('card',.15,({put})=>{
 for(let x=-10;x<=10;x++)for(let z=-14;z<=14;z++){
  if(abs(x)+abs(z)>23)continue;
  const trim=abs(x)===8||abs(z)===12;
  const pip=abs(x)*1.55+abs(z)<7.2||abs(x-6)<2&&abs(z+9)<2||abs(x+6)<2&&abs(z-9)<2;
  put(x,-1,z,trim?gold[4]:(x+z)%4===0?red[1]:red[2]);
  put(x,0,z,pip?red[2]:trim?linen[3]:linen[6]);
 }
});
define('sailcloth',.25,({put,fill})=>{
 for(let x=-34;x<=34;x++)for(let z=-22;z<=22;z++){
  const hem=abs(x)===32||abs(z)===20;
  put(x,0,z,sea[1]);put(x,1,z,hem?(x+z)%2?linen[4]:gold[2]:sea[2]);
 }
 for(const s of pair)for(let i=0;i<3;i++){
  const x=24*s,z=-10+10*i;
  fill(x-4,2+i,z-6,x+4,2+i,z+6,linen[5]);
  fill(x-3,3+i,z-5,x+3,3+i,z+5,s===1?red[2]:iron[2]);
  fill(x-1,3+i,z-2,x+1,3+i,z+2,gold[3]);
 }
});
define('shell',.13,({put,fill})=>{
 const pearl=colors('843639 bf4e45 d97658 f59174 ffc0a0 ffeacf fff9df');
 for(let z=-9;z<=12;z++)for(let x=-15;x<=15;x++){
  const a=Math.atan2(x,z+12),rib=cos(22*a);
  if(abs(a)>.91||hypot(.83*x,z)>11.9+rib)continue;
  const h=max(0,round(5*(1-(x*x+z*z)/250)+rib));
  fill(x,0,z,x,h,z,pearl[z<-5?1:3]);
  put(x,h,z,pearl[rib>.8?6:rib>.3?5:rib<-.73?2:4]);
 }
 fill(-5,0,-12,5,2,-9,pearl[4]);
});

for(const key of ['pick','net'])define(key,.2,({disc,box,put,fill,path})=>{
 const end=key==='pick'?51:37;
 for(let z=-10;z<=end;z++){
  const band=z===-9||z===10||z>end-6;
  disc('z',0,0,z,band?3.7:3.1,metal(band?gold:abs(z)<8&&z%3?linen:oak,3));
 }
 if(key==='pick'){
  for(let y=-23;y<=22;y++){
   const z=50-round(y*y*.033),w=round(y<0?4.4+.061*y:4.1-.174*y);
   for(let i=-w;i<=w;i++)fill(i,y,z-w,i,y,z+w,iron[i===-w?6:i===w?1:i<=0?4:3]);
  }
  box(0,0,49,5,5,4,iron[2]);disc('x',-5,0,49,2.8,gold[4]);
 }else{
  // The bag trails to the outside of the diver's left arm.
  for(let x=-2;x<=2;x++)disc('x',x,0,59,23.5,metal(gold,22),20.4);
  for(let rib=0;rib<12;rib++)for(const s of pair){
   const route=[];
   for(let i=0;i<=8;i++){
    const a=(rib+s*.5*i)*PI/6,r=22*Math.sqrt(1-(i/8)**2);
    route.push([-i*3,round(cos(a)*r-i*.72),round(59+sin(a)*r)]);
   }
   path(route,.89,sea[s===1?4:5]);
  }
  box(-24,-6,59,2,2,2,linen[4]);
 }
},[0,-.1,0]);
define('diveBelt',.2,({box,fill,disc,put})=>{
 fill(-19,22,-18,1,40,-11,oak[1]);
 for(let y=23;y<=39;y++){
  const w=y===23?7:9;
  fill(-9-w,y,-19,-9+w,y,-14,linen[y===25||y===37?2:3]);
  for(const x of [-15,-3])put(x,y,-19,y%2?linen[4]:oak[4]);
 }
 box(-9,36,-20,9,3,1,oak[2]);box(-9,33,-21,2,2,1,gold[2]);put(-9,34,-22,gold[5]);
 for(let h=19;h<=39;h++){
  const w=h<23?h-18:4;
  disc('y',14,h,9,w,h===36||h===24?gold[3]:oak[2]);
 }
 box(14,38,9,5,1,2,gold[3]);
});
define('tank',.2,({disc,box,put})=>{
 for(const s of pair){
  for(let y=20;y<=65;y++){
   const band=abs(y-27)<3||abs(y-56)<3;
   const r=band?8.75:7.9-max(0,23-y,y-60)*.81;
   disc('y',s*8,y,-20,r,(u,v)=>band?gold[u>1?4:2]:sea[u>3?4:u>0?3:2]);
   if(y>28&&y<54)put(s*8+3,y,-27,sea[5]);
  }
  for(let y=65;y<=72;y++)disc('y',s*8,y,-20,y===69?5.2:3.4,y===69?red[2]:gold[3]);
  box(s*8,39,-28,3,4,0,linen[5]);box(s*8,39,-29,1,2,0,sea[3]);
 }
 box(0,66,-20,8,1,1,iron[3]);box(0,48,-11,11,4,3,oak[2]);
});
define('valve',.16,({disc,box,path})=>{
 box(0,0,0,9,4,4,iron[1]);
 for(let z=3;z<=8;z++)disc('z',0,0,z,z>6?5:7,z>6?gold[4]:gold[2]);
 for(let x=-2;x<=2;x+=2)box(x,0,9,0,3,0,iron[1]);
 path([[7,0,0],[16,-6,-1],[25,-10,-12],[27,-10,-32],[14,-5,-52]],2.8,iron[1]);
 box(19,-7,-5,2,2,3,gold[3]);box(14,-5,-52,3,3,3,gold[2]);
});
for(const s of pair)define(s===1?'finR':'finL',.2,({fill,put,box})=>{
 for(let z=-6;z<=45;z++){
  const cuff=z<13,half=cuff?7:7+round(.129*(z-12)),center=s*round(max(0,z-16)*.11);
  const y=round(.0036*max(0,z-17)**2);
  for(let i=-half;i<=half;i++){
   if(z>41&&abs(i)<z-41)continue;
   const rib=abs(i)===half||abs(i)===1;
   fill(center+i,y,z,center+i,y+(cuff?3:rib?4:2),z,cuff?oak[2]:rib?sea[2]:z>38?sea[5]:sea[3]);
  }
 }
 for(const z of [1,10])box(0,4,z,7,1,1,gold[3]);
 box(s*7,4,10,1,2,2,gold[4]);
},[0,-6.55,0]);

// The square sockets on the capstan are open on all four sides. The
// hand positions on the bars are shared with DeckOfficers.capstan().
for(const key of ['windlass','braceBase','braceDrum'])define(key,.25,({disc,box,fill,put})=>{
 const wind=key==='windlass';
 if(key!=='braceDrum'){
  for(let y=0;y<24;y++){
   const base=y<6,wound=y>7&&y<23;
   const r=(base?15.3:wound?12.7:13.7)+(wind?2:0);
   disc('y',0,y,0,r,(u,v)=>{
    if(wound){
     const twist=(round(2*Math.atan2(v,u))+y+8)%4;
     return linen[twist===0?1:twist===1?3:4];
    }
    return base&&y>3?iron[2]:oak[y<2?1:3];
   });
  }
  for(let j=0;j<8;j++){
   const a=j*PI/4,x=round(14*cos(a)),z=round(14*sin(a));
   disc('y',x,6,z,1.6,gold[4]);
  }
 }
 if(key==='braceBase')return;
 const base=wind?24:0;
 for(let y=0;y<=15;y++){
  const r=(y<2?14.8:y<5?15:y<9?12:y<12?10:y<14?7:5)+(wind?3:0);
  const c=y===4||y===12?gold[3]:y<5||y>12?iron[y===15?4:2]:oak[y<7?2:4];
  disc('y',0,base+y,0,r,c);
 }
 for(let j=0;j<8;j++){
  const a=j*PI/4;
  disc('y',round(12*cos(a)),base+9,round(12*sin(a)),1.6,gold[4]);
 }
 for(const s of pair){
  const end=wind?60:15;
  for(let i=9;i<=end;i++){
   const edge=i>=end-2;
   const r=edge?3:wind?3.16:2.39;
   const paint=edge||i===18?gold:i>21&&(i%4===0||i%4===1)?linen:oak;
   disc('x',s*i,base+8,0,r,metal(paint,r));
   if(wind)disc('z',0,base+8,s*i,r,metal(paint,r));
  }
 }
 disc('y',0,base+16,0,3.2,gold[3]);
 put(0,base+17,0,gold[5]);
},[0,-.125,0]);
define('belayBar',.2,({disc})=>{
 for(let x=-27;x<=27;x++){
  const r=abs(x)>21?4:2.68;
  disc('x',x,0,0,r,metal(abs(x)>21?gold:abs(x)%4?oak:linen,r));
 }
},[0,-.1,0]);

// The brig has only a short gap behind the breech. Its gunner receives
// a tied powder cartridge while the loader brings the next shot.
define('cartridge',.2,({disc,put})=>{
 for(let x=-21;x<=21;x++){
  const u=abs(x),r=u>17?4:u>13?2.6:u>10?6:7;
  const string=u>13&&u<=17||u===8;
  disc('x',x,0,0,r,(y,z)=>{
   const shade=y+.42*z;
   if(string)return oak[shade>0?3:1];
   if((x+y+z)%13===0)return linen[shade>0?4:2];
   return linen[shade>3?6:shade>0?5:shade>-3?4:3];
  });
 }
 for(let i=-3;i<=3;i++){
  put(0,7,i,red[2]);put(i,7,0,red[3]);
 }
},[0,-.1,0]);

// The revealed card is readable from a distance, including the two
// digits of 10. Both faces and the bevel are part of the stack.
const digits=['75557','26227','71747','71717','55711','74717','74757','71111','75757','75717','71202'];
for(let value=0;value<=10;value++)define('face'+value,.25,({put,fill})=>{
 for(let z=-19;z<=19;z++)for(let x=-13;x<=13;x++){
  if(abs(z)+abs(x)>30)continue;
  const trim=abs(x)===11||abs(z)===17;
  const pip=(abs(x-8)+abs(z+13)<3||abs(x+8)+abs(z-13)<3);
  put(x,-1,z,trim?gold[4]:red[2]);
  put(x,0,z,trim?gold[3]:value?pip?red[2]:linen[6]:pip?gold[3]:red[2]);
 }
 const number=value?String(value):'?';
 for(let i=0;i<number.length;i++){
  const glyph=digits[value?Number(number[i]):10];
  for(let r=0;r<5;r++)for(let c=0;c<3;c++){
   if(!(Number(glyph[r])&(4>>c)))continue;
   const x=3*(c-1)+6*(2*i+1-number.length),z=3*(r-2);
   fill(x-1,1,z-1,x+1,1,z+1,value?red[2]:linen[5]);
  }
 }
});
define('banner',.5,({fill,put})=>{
 for(let x=-64;x<=64;x++){
  const rim=abs(x)>59,dip=round(1.11*cos(x*.19));
  for(let j=-19;j<=19;j++){
   const hem=abs(j)>16;
   const dye=rim?red[1]:hem?gold[4]:abs(j)>14?red[1]:red[3];
   const z=rim||hem?1:0;
   fill(x,j+dip,-z,x,j+dip,z,dye);
   if(!rim&&abs(j)===18&&x%3===0)put(x,j+dip,2,linen[5]);
   if(rim&&j%8===0)fill(x,j+dip,-2,x,j+dip,2,gold[3]);
  }
  if(x%4===0)fill(x,-22+dip,0,x,-20+dip,0,gold[3]);
 }
},[0,-.25,0]);
return {make};
})();
