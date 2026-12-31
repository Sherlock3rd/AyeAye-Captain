/* Jack B and Gibbs. One horizontal stack per moving piece so rotating an
   arm never opens a hole in the jacket. X right, Y up from sole, +Z forward.
   Kept procedural so a new cast member can be sculpted without a mesh import. */
window.DeckOfficerShapes=(()=>{
'use strict';
const {abs,max,min,floor,ceil,round,pow,hypot,cos,sin,PI,sqrt}=Math;
const clamp=(a,b,c)=>max(b,min(a,c));
const mix=(a,b,t)=>a+(b-a)*t;
const keyOf=(x,y,z)=>((y+24)<<16)|((z+128)<<8)|(x+128);
const coords=k=>[(k&255)-128,(k>>16)-24,((k>>8)&255)-128];
function steps(t,rows){
 let p=rows[0];if(t<=p[0])return p.slice(1);
 for(const q of rows.slice(1)){
  if(t<=q[0])return q.slice(1).map((v,i)=>mix(p[i+1],v,(t-p[0])/(q[0]-p[0])));
  p=q;
 }
 return p.slice(1);
}
function volume(){
 const pieces=new Map();let cells;
 function use(part){
  if(!pieces.has(part))pieces.set(part,new Map());
  cells=pieces.get(part);
 }
 function put(x,y,z,ink){
  const key=keyOf(round(x),round(y),round(z));
  if(ink) cells.set(key,ink);else cells.delete(key);
 }
 function box(x,y,z,rx,ry,rz,ink){
  for(let i=ceil(x-rx);i<=x+rx;i++)
   for(let j=ceil(y-ry);j<=y+ry;j++)
    for(let k=ceil(z-rz);k<=z+rz;k++)put(i,j,k,ink);
 }
 function oval(x,y,z,rx,ry,rz,ink,exp=2){
  for(let i=ceil(x-rx);i<=x+rx;i++)
   for(let j=ceil(y-ry);j<=y+ry;j++){
    const d=1-pow(abs(i-x)/rx,exp)-pow(abs(j-y)/ry,exp);
    if(d<0)continue;const b=pow(d,1/exp)*rz;
    for(let k=ceil(z-b);k<=z+b;k++)put(i,j,k,ink);
   }
 }
 // Variable radius stroke. Flat narrow strokes stay connected at low resolution.
 function path(points,r,ink,scale=[1,1,1]){
  for(let a=1;a<points.length;a++){
   const p=points[a-1],q=points[a];
   const n=max(1,ceil(hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])*1.7));
   for(let j=0;j<=n;j++){
    const t=j/n,s=mix(p[3]??r,q[3]??r,t),x=mix(p[0],q[0],t),y=mix(p[1],q[1],t),z=mix(p[2],q[2],t);
    if(s>.65)oval(x,y,z,s*scale[0],s*scale[1],s*scale[2],ink);
    put(x,y,z,ink);
   }
  }
 }
 function face(x,y,which=1){
  const X=round(x),Y=round(y);
  for(let z=45*which;z*which>=-45;z-=which)if(cells.has(keyOf(X,Y,z)))return z;
  return 0;
 }
 return {pieces,use,put,oval,box,path,face};
}
function sculpt(){
 const m=volume(),{put,oval,path,face}=m;
 m.use('body');
 const ink='#1b1620';
 const belt=['#291c21','#472b23','#6b3c27','#995930','#c8874e'];
 const legs=['#1c1c29','#302634','#47323a','#61423e'];
 const g=['#6c391d','#ad652c','#e69635','#ffcd63','#ffeda0'];
 const e=['#78604b','#b68d62','#e3c399','#f6e2bc','#fff3d1'];
 const rr=n=>n-Math.floor(n);
 const rand=(x,y,z=0)=>rr(sin(x*13.28+y*71.47+z*37.816)*41127.33);
 const at=(x,y,z,rx,ry,rz,col,p=2)=>oval(x,y,z,rx,ry,rz,col,p);
 const line=(pts,col,w=.6,sc)=>path(pts,w,col,sc);
 const front=(x,y,col,h=0)=>put(x,y,face(x,y)+h,col);
 function edge(x,y,z,t,idx,n=0){
  const q=rand(x,y,z);
  return t[clamp(idx+((q<.054&&n)?-1:q>.961&&n?1:0),0,t.length-1)];
 }
 // Softly faceted stacked tailoring. The rows describe height, half width,
 // depth, X drift and Z drift. The ink callback can leave a shape open.
 function loft(rows,p,fn){
  for(let y=ceil(rows[0][0]);y<=rows.at(-1)[0];y++){
   const [w,d,ox=0,oz=0]=steps(y,rows);
   for(let x=ceil(ox-w);x<=ox+w;x++){
    const u=(x-ox)/w,t=d*pow(max(0,1-pow(abs(u),p)),1/p);
    const back=ceil(oz-t),nose=floor(oz+t);
    for(let z=back;z<=nose;z++){
     const rgb=fn(x,y,z,u,(z-oz)/d,z===nose,z===back,ox,w,nose,back);
     if(rgb)put(x,y,z,rgb);
    }
   }
  }
 }
 function stud(x,y,z,radius=1,medal=false){
  at(x,y,z,radius+.46,radius+.46,.81,g[0]);
  at(x,y,z+.5,radius,radius,.92,g[3]);
  if(radius>=1.25){
   at(x,y,z+1,radius*.7,radius*.7,.66,g[1]);put(x,y,z+1,g[4]);
   if(medal)for(const d of [-1,1]){put(x+d,y,z+1,g[3]);put(x,y+d,z+1,g[3]);}
  }
  put(x-radius*.5,y+radius*.45,z+1,g[4]);
 }
 return Object.assign(m,{ink,belt,legs,g,e,at,line,front,edge,loft,stud});
}
const between=(p,q,t)=>p.map((n,i)=>mix(n,q[i],t));
const loc=(p,dx,dy,dz)=>[p[0]+dx,p[1]+dy,p[2]+dz];

// Add a few real voxel rows across the core of a cross-section. The
// outer stitches and surface highlights keep their one-cell relief.
function buildDepth(cells,curve){
 const shaped=new Map();
 for(const [k,color] of cells){
  const [x,y,z]=coords(k),sign=z<0?-1:1;
  const depth=curve(x,y,sign);
  const shift=t=>round(depth*Math.min(1,t));
  const near=z?shift((abs(z)-1)/4):0,far=shift(abs(z)/4);
  for(let i=near;i<=far;i++)shaped.set(keyOf(x,y,z+i*sign),color);
 }
 return shaped;
}
function padArm(arm){
 for(const [part,cells] of arm.pieces){
  if(part==='coin')continue;
  const fill=new Map(cells);
  // Grow the back of the sleeve locally. Preserve the palm, thumb
  // and the precise hat/coin contacts as the wrist comes forward.
  for(const [k,ink] of cells){
   const [x,y,z]=coords(k);
   if(y>=20&&y<34&&abs(x)<16&&z<1&&!cells.has(k-256))fill.set(k-256,ink);
   if(y>=21&&y<34&&abs(x)<15&&z>0&&z<5&&!cells.has(k+256))fill.set(k+256,ink);
  }
  arm.pieces.set(part,fill);
 }
 return arm;
}

// The inside of a hem is open over both trouser legs. Only the
// outboard corners wrap forward; a solid skirt cuts across the shins.
function openHem(m,short=false){
 const hem=m.pieces.get('tails');
 for(const k of hem.keys()){
  const [x,y,z]=coords(k),edge=abs(x);
  const inner=short?-7:-6;
  if((edge<=7&&z>inner)||(edge===8&&z>inner+(y<16?1:2)))hem.delete(k);
 }
}

// The approved 64-slice tricorn, compass pin and wind-swept split coat.
function captain(gender='male'){
 const female=gender==='female';
 const m=sculpt(),{put,box,use,face,ink,belt,legs,g,e,at,line,front,edge,loft,stud}=m;
 const s={H:64,jaw:36,face:18,head:9.6,depth:7.8,brim:49,hat:19,hd:12.4,
  hip:17,shoulder:33,chest:9.1,waist:7.1,thick:6.85,boot:8,leg:2.82,stride:4.37,
  hem:6,flare:1.6,cuff:3.4,pin:2.25,locks:7,wind:4,arm:2.8,
  skin:['#a44d35','#d78156','#f6aa72','#ffd298'],coat:['#281d24','#452a26','#653c2c','#945637'],sash:['#681923','#9e2625','#cd3e2f','#ef6943']};
 const {H,jaw:J,face:F,head:R,depth:D,brim:B,hat:W,hd:Z,hip:P,shoulder:S,chest:C,waist:A,thick:T,leg:L,boot:K,stride:X,arm:U,sash:r,coat:b,skin:k}=s;
 const hair=female?['#10111b','#1d1720','#36252b','#594038','#916548']:
  ['#17151d','#261b20','#3d2a28','#634035','#946044'];
 // Staggered, turned-out boots. The sole is a common fixed datum.
 for(const side of [-1,1]){
  const hip=side*X*.76,stand=side*X,foot=side;
  use(side<0?'legL':'legR');
  const lift=1;
  loft([[0,L+.3,L*1.68,stand+.35*side,foot+L*.45],
   [lift,L+.4,L*1.71,stand+.35*side,foot+L*.49],
   [K*.43,L*.93,L*1.48,stand,foot+L*.29],[K*.61,L*.82,L*1.12,stand,foot],
   [K-1,L*1.05,L*1.21,stand,foot],[K,L*1.22,L*1.33,stand,foot],
   [K+1,L*1.1,L*1.2,stand,foot],[P*.76,L*1.04,L*1.31,stand*.88,foot*.55],
   [P+1,L*1.12,L*1.46,hip,0]],3.7,(x,y,z,u,v,fr,be)=>{
    if(y===0)return ink;
    if(y<=K+1){
     if(y===K-1||y===K)return abs(u)>.76?belt[1]:belt[3];
     if(y===K+1)return belt[1];
     if(y===round(K*.46))return belt[2];

     return edge(x,y,z,belt,fr&&abs(u+.4)<.47?2:abs(u)>.8||be?0:1);
    }
    return edge(x,y,z,legs,abs(u)>.79||v<-.51?0:fr&&u<.15?2:1,1);
  });
  const bz=foot+L*1.23;
  put(stand+side*(L-.9),K,bz,g[2]);put(stand+side*(L-.9),K-1,bz,g[1]);
  {
   line([[stand-1,round(K*.36),foot+L*1.62],[stand+1,round(K*.36),foot+L*1.45]],belt[3]);
   line([[stand+L*side,K+2,foot],[hip+L*side,P,0]],belt[1]);
  }
 }
 use('body');
 at(0,P,0,A*.96,L*1.04,T*.86,legs[1],3.5);
 // Long split frock coat, with a red lining glimpsed in the staggered tails.
 use('tails');
 const sweep=s.wind,hem=s.hem;
 for(let y=hem;y<=P+2;y++){
  const t=clamp((P+2-y)/(P+2-hem),0,1),ox=-sweep*t*t,w=A*(1.05+t*(s.flare-1.05)),d=T*(1.12+.19*t);
  for(let x=ceil(ox-w);x<=ox+w;x++){
   const u=(x-ox)/w,dh=d*sqrt(max(0,1-u*u)),oz=-t*(.9+sweep*.53);
   const back=ceil(oz-dh),fore=floor(oz+dh);
   const edgeTail=hem+max(0,round((.5-abs(u+.2))*4))+(u>.4?round((u-.4)*4):0);
   for(let z=back;z<=fore;z++){
    const side=abs(u);
    if(y<edgeTail||z>back+max(1,round(L*.62))&&side<.74)continue;
    if(z>oz+(side>.84?1:-1))continue;
    if(z===back&&side<.83){
     put(x,y,z,y===edgeTail?b[3]:abs(u)<.09?b[0]:b[sin(u*14+y*.19)>.6?2:1]);
    }else if(z===fore&&side>.75){
     put(x,y,z,side>.9?b[1]:t>.11&&t<.92?belt[4]:b[2]);
    }else put(x,y,z,side>.86?edge(x,y,z,b,1):z>=back+1&&t>.14?r[0]:b[0]);
   }
  }
 }
 openHem(m);
 use('body');
 // Tunic, exposed lacing and lapels.
 const shirt=P+4;
 // Only taper the sides. Keep the same shoulder pivots and solid torso depth.
 loft([[P-1,A*.96,T*.85,0,0],[shirt,female?A-.75:A,T*.96,0,0],[S-3,C,T*1.13,0,0],
  [S,C*.98,T*.98,0,-.35],[S+1,C*.72,T*.92,0,-.5],[S+2,C*.49,T*.81,0,-.7]],3.3,(x,y,z,u,v,fr,be,ox,w,nose)=>{
   const t=clamp((y-shirt)/max(1,S-shirt),0,1),gap=2.3+t*C*.26,xx=x-(.5-t*.6);
   if(abs(xx)<gap&&v>.28){
    if(y>S-(female?.3:.43)*(S-shirt)&&abs(xx)<max(1,(y-S+.5*(S-shirt))*.38))return k[1];
    return abs(xx)>gap-.82?e[1]:(xx<0&&x!==0?e[3]:e[2]);
   }
   if(be&&y>shirt){
    if(abs(x)<=.5)return b[0];
    if(y===S-4-round((1-abs(u))*2))return belt[3];
    if(abs(x)===round(.71*w)&&y<shirt+3)return belt[3];

    return b[1];
   }
   if(fr&&abs(xx)<gap+1.1)return belt[4];
   if(fr&&y>S-2&&abs(u)>.58)return b[3];
   return edge(x,y,z,b,abs(u)>.8||v<-.6?1:2,1);
 });
 at(0,J-2,0,R*.42,4,D*.61,k[1]);
 {
  const run=S-shirt;
  for(let j=0;j<2;j++){
   const y=round(S-2-j*max(2,round(run*.18)));
   for(const q of [-1,1])for(let n=-1;n<=1;n++)front(n,y+q*n,belt[1]);
  }
 }
 for(const sign of [-1,1]){
  const q=sign>0?1:0;
  const top=S+2,out=C*.82;
  line([[sign*3,top,-2],[sign*out,S+1,1],[sign*(C*.53),S-1,T*.93],[sign*3.2,shirt,T]],b[2],1.55);
  line([[sign*3,top+.8,-1],[sign*out,S+1.8,1],[sign*(C*.53),S-.4,T+1],[sign*(C*.34),shirt+.7,T+.9]],q?belt[3]:belt[4],.55);
  line([[sign*out,S,2],[sign*C*.78,S-2,T*.8],[sign*.55*C,S-1,T+1]],b[0]);

 }
 for(let y=shirt+1;y<S-1;y+=4){
  const x=-round(C*.53);
  stud(x,y,face(x,y),.8);
 }
 // Wrap, leather belt, buckle, cloth knot and loose ends.
 const sashHeight=3,band=2;
 loft([[P-1,A+.4,T+.1,0,0],[P,A+.5,T+.45,0,0],[P+sashHeight,A+.25,T+.36,0,0]],3.8,(x,y,z,u,v,fr)=>{
  if(y<P+band-1)return y===P-1?belt[1]:belt[2];
  const fold=round(y-P-x*.25+sin(x*.5)*.55);
  if(v<-.6)return y===P+sashHeight?r[2]:r[1];
  return r[abs(u)>.8||v<-.5?0:fold%3===0?1:fold%2===0?3:2];
 });
 const beltZ=ceil(T+.35),buck=1.5;
 box(0,P-.35,beltZ,buck+.23,buck*.7,.74,g[3]);box(0,P-.35,beltZ+.75,buck-.7,buck*.7-.22,.55,belt[1]);put(-1,P,beltZ+1,g[4]);
 at(A*.6,P+1,T,r.length*.33,1.52,1.17,r[2]);
 for(let i=0;i<2;i++){
  use('tie');
  const z=T+1.25-i*.6;
  line([[A*.54,P+1,z,1.3],[A*.6,P-2,z,1.26],[A*.61+(i?-1.3:.8),P-(i?3:5)*1.4,z-.4,(i?1:1.4)],[A*.62+(i?-2:0),P-(i?4:6)*1.4,z-1,.45]],r[i?1:2],1.2,[1,1,.75]);
 }
 // Sheathed sabre descends diagonally behind the boot. The guard rides in front of the belt.
 use('sheath');
 const guard=[A+.45,P+.1,T-.85],tip=[A+4.1,max(2.3,P*.19),-T-2];
 const point=t=>guard.map((n,j)=>mix(n,tip[j],t));
 line([guard,tip],belt[0],1.22);
 line([point(.08).map((v,i)=>v+(i===0?1:0)),point(.9).map((v,i)=>v+(i===0?1:0))],belt[3],.61);
 line([point(.88),tip],g[2],1.08);
 const sword=point(-.16),pom=point(-.24);
 line([guard,pom],belt[1],.91);
 line([[guard[0]-2,P+1,guard[2]+1],[guard[0]+2,P,guard[2]+1],[sword[0]+2,sword[1],sword[2]+1],pom],g[2],.83);
 at(...pom,1.15,1.15,1.15,g[3]);put(pom[0],pom[1]+1,pom[2],g[4]);

 // A real skull, with a narrowing jaw and a separate layered mass of hair.
 use('head');
 const ey=J+7,mh=J+3;
 loft([[J,(female?.30:.38)*R,.51*D,0,D*.2],[J+1,(female?.52:.64)*R,.77*D,0,D*.13],[J+F*.26,(female?.84:.91)*R,.96*D,0,D*.05],
   [ey+1,R,D,0,0],[B,R*.95,D*.98,0,-.5],[J+F,.68*R,D*.74,0,-.8]],2.85,(x,y,z,u,v,fr,be)=>{
    if(v<-.22||abs(u)>.95||y>B-1+u*2)return hair[1];
    if(!female&&(y===J||y===J+1&&abs(u)>.6))return hair[1];
    if(female&&y<=J+1)return abs(u)>.65?k[0]:k[1];
    if(abs(u)>.77||v<.25||y===J+1)return k[0];
    if(abs(u)>.65||y>=B-2+floor(u*2)||x>0&&y<=J+2)return k[1];
    return k[2];
 });
 // Wavy tresses wrap around both ears and reach the coat collar.
 at(0,J+F*.46,-D*.48,R*1.115,F*.65,D*.82,hair[0],2.7);
 for(let i=0;i<=2*s.locks;i++){
  const t=i/(2*s.locks),ang=t*PI,sgn=cos(ang),df=sin(ang),x=R*sgn,z=-D*df;
  const root=J+F*.84,l=J-2-(1+sin(2.8*i))*1.7-(female?1.1+df*3.7:0);
  const twist=sin(7.3*i)*.96,d=.18*R,mid=mix(l,root,.55);
  // Gather the lower curls towards one shoulder. Alternate the direction
  // of the waves and break up the highlights where locks cross.
  const pts=female?
   [[x*.88,root,z*.91-1,d*1.55],[x*1.02+twist,ey+1,z*1.1-1,d*1.35],
    [x*1.13-twist,ey-3,z*1.22-1.2,d*1.42],[x*.93+1.5+twist,J-1,z*1.24-1.7,d*1.2],
    [x*.74+2.6-twist,l+2.2,z*1.14-2.1,d*.8],[x*.47+4+1.7*twist,l,z*1.07-2.4,.55]]:
   [[x*.88,root,z*.91-1,d*1.55],[x,mid+F*.12,z*1.07-1,d*1.3],
    [x*1.14+twist,mid-F*.1,z*1.18-1,d*1.43],[x*1.08+s.wind*.24,l+F*.27,z*1.32+twist,d*1.12],
    [x*1.12+s.wind*.5+twist,l+F*.1,z*1.14-.5,d*.79],[x*1.16+s.wind*.69+1.2*twist,l,z*1.19,.55]];
  line(pts,hair[i%3?1:0],1.5);
  const streak=pts.slice(1,5).map(([xx,y,zz,bw])=>[xx+(bw-.26)*sgn,y,zz-(bw-.25)*df]);
  line(female?streak.slice(i%2,3+i%2):streak,hair[i%2?2:3],.66);
  if(i%3===1)put(...streak[1],hair[3]);
 }
 if(female){
  for(let i=0;i<4;i++){
   const side=i%2?-1:1,y=ey-i*2.7,x=i*.86;
   const fold=[[x+side*(8-i),y+1,-8.3,1.65],[x+side*4,y-1,-11.2,1.9],
    [x,y-2,-12.1,1.62],[x-side*2.5,y-4,-11.2,1]];
   line(fold,hair[1],1.6);
   line(fold.slice(0,3).map(([a,b,c])=>[a,b+.6,c-1.4]),hair[2],.73);
   put(x+side*3,y-1,-13,hair[3]);
  }
 }
 for(const side of [-1,1]){
  const ear=R*.96*side;
  at(ear,ey-1,D*.15,1.49,2.4,1.9,k[1]);
  at(ear+side*.55,ey-1,D*.29,1.1,1.3,.68,k[0]);
  put(ear+side,ey,D*.3,k[2]);
  // A single glint of brass in the spray of hair.
  if(side>0){put(ear+side,ey-3,D*.28,g[2]);put(ear+side,ey-3,D*.28+1,g[4]);}
  const rx=R*side;
  const tendril=[[rx*.72,B+1,D*.72,1.95],[rx*.87,ey+2,D*.65,1.8],[rx*.8,ey,D*.69,1.28],
    [rx*.88,ey-2,D*.69,1.06],[rx*.77,ey-4,D*.72,.42]];
  line(tendril,hair[1],1.2);
  line(tendril.slice(0,3).map(([x,y,z])=>[x+.4*side,y,z+1]),hair[2],.6);
  line([[rx*.86,ey-2,D*.49],[rx*.98,ey-4,D*.42],[rx*1.17,J-1,D*.4],[rx*1.07,J-2,D*.56]],hair[1],1.35);
  line([[rx*1.09,ey+2,-2,1.3],[rx*1.38,ey-1,-1,1],[rx*1.34,ey-3,0,.59]],hair[2]);
 }
 // Face inks attach to the actual front surface before we add hat & arms.
 const paint=(x,y,ink,thick=0)=>{const z=face(x,y);put(x,y,z,ink);if(thick)put(x,y,z+1,ink)};
 for(const sign of [-1,1]){
  const ex=sign*round(R*.39),Y=ey;
  {
   for(let j=-2;j<=2;j++){
    const x=ex+j;
    paint(x,Y-1,k[1]);paint(x,Y,e[4]);paint(x,Y+1,hair[1]);
   }
   paint(ex,Y,ink);paint(ex-1,Y,ink);paint(ex,Y-1,hair[1]);
   paint(ex-1,Y-1,hair[2]);paint(ex+1,Y-1,e[2]);
   paint(ex-2,Y-1,k[1]);paint(ex+sign*2,Y+1,ink);
   paint(ex+sign*3,Y+1,hair[1]);paint(ex+sign*2,Y-2,k[1]);
   if(female){
    // A lifted outer corner, dark iris with one small catchlight and a
    // thinner arched brow, visible beneath the tilted brim at deck scale.
    paint(ex,Y-1,'#7b4023');paint(ex-1,Y-1,ink);paint(ex+1,Y,e[3]);
    paint(ex+sign*2,Y,ink);paint(ex+sign*3,Y+2,ink);
    paint(ex+sign,Y-2,'#e7875e');
   }
   for(let j=-2;j<=3;j++){
    const arch=sign>0&&j>=(female?1:0)&&j<=2;
    const y=Y+3+(arch?1:0)-(!female&&j===-2?1:0),x=ex+j*sign;
    if(abs(x)<R*.77)paint(x,y,hair[1],!female&&j>-2&&j<2);
   }
  }
 }
 // Keep the captain's crooked smile with or without the swept moustache.
 const noseZ=face(0,mh+1);
 line([[0,ey,noseZ,.8],[0,mh+1,noseZ+1,1.1]],k[1],1);
 put(0,mh+1,noseZ+1,k[2]);put(-1,mh+1,noseZ+1,k[3]);
 if(female){
  for(let x=-2;x<=2;x++)paint(x,mh,'#812e2a');
  paint(3,mh+1,'#67242a');paint(4,mh+1,k[1]);
  paint(0,mh-1,'#ce5947');paint(1,mh-1,'#e47354');
 }else{
  const span=4;
  for(let x=-span;x<=span;x++){
   const u=abs(x)/span,sm=mh-1+(x>=span-1?1:0);
   if(abs(x)<=span-1)paint(x,sm,x>=0&&x<span-1?e[3]:k[0]);
   const yy=mh+(abs(x)===span?1:0);
   if(u>.75)paint(x,yy+1,k[1]);
   paint(x,yy,abs(x)===span?hair[1]:ink,abs(x)>0&&u<.9);
  }
  for(let x=-round(R*.42);x<=R*.42;x++){
   paint(x,J,hair[1]);
   if(abs(x)<=2||abs(x)>R*.31)paint(x,J+1,hair[2]);
  }
  line([[-.39*R,J+.5,D*.67,1.16],[0,J-.5,D*.69,1.37],[R*.36,J+.55,D*.67,1.06]],hair[1]);
 }

 // A cocked tricorn. The underside, rising front fold, two curled horns,
 // caved-in crown and swept back rim are distinct solid sections.
 const ht=['#20171d','#392426','#543129','#754531','#9b603d','#bb7c48','#d49759'];
 const rise=H-1-B,tilt=3.38;
 function hat(x){
  const u=x/W,au=abs(u),d=sqrt(max(0,1-pow(au,2.9)));
  const rz=Z*d*(1-.24*au),fz=Z*d*(1-.22*au+.055*sin(5*u));
  const front=floor(fz+Z*.07),rear=ceil(-rz-Z*.09);
  const bottom=B+round(tilt*u+.86*pow(au,6)+.48*sin(u*4.3)+1.55*max(0,1-pow(au/.84,4)));
  const roll=rise*(.072+.31*pow(max(0,min(1,(u+.5)*1.52)),1.7)+.28*pow(max(0,(u-.53)/.47),1.45)+.2*pow(max(0,-u),7));
  const horn=u>.62?round((H-1-bottom)*min(1,(u-.62)*3.28)):0;
  const top=min(H-1,bottom+max(horn,round(roll))),back=min(H-2,bottom+round(rise*(.28+.09*cos(5*u)+.19*au)));
  return {u,au,front,rear,bottom,top,back};
 }
 for(let x=ceil(-W);x<=W;x++){
  const {u,au,front:f,rear:n,bottom:y,top,back}=hat(x);
  for(let z=n;z<=f;z++){
   const q=(z-n)/(f-n),yb=y+round((.45-q)*1.5);
   for(let i=-1;i<=0;i++)put(x,yb+i,z,i<0?ht[0]:ht[2]);
   const frontBand=z>=f-1,backBand=z<=n+1;
   if(au>.86){
    const h=round(mix(back,top,q)-sin(q*PI)*rise*.18);
    for(let j=yb;j<=h;j++)put(x,j,z,j===h?ht[4]:ht[2]);
   }
   if(frontBand){
    for(let j=yb-1;j<=top;j++){
     const f2=round(max(0,j-y)*.27);
     let col=j===top?ht[5]:j===yb-1?ht[0]:j===yb?ht[1]:j===top-1?ht[2]:ht[3];
     if(j===top&&x%5===0)col=ht[6];
     put(x,j,z+f2,col);
     if(f2>0)put(x,j,z+f2-1,ht[2]);
    }
   }
   if(backBand){
    for(let j=yb;j<=back;j++){
     const fold=round(max(0,j-y)*.24);
     put(x,j,z-fold,j===back?ht[4]:j===yb?ht[0]:ht[j===back-1?1:2]);
    }
   }
  }
 }
 // Gutter along the top, with asymmetrical hand-stitched leather facets.
 for(let x=ceil(-W*.76);x<=W*.78;x++)for(let z=ceil(-Z*.88);z<=Z*.89;z++){
  const u=x/(W*.76),v=z/(Z*.89);
  const dist=pow(abs(u),2.45)+pow(abs(v),2.18);
  if(dist>1.03)continue;
  const dent=max(0,1-pow((u-.05)/.49,2)-pow((v+.12)/.57,2));
  const roof=min(H-2,B+round(rise*(.91-dist*.69-.095*dent)+u*tilt*.62+sin(5*u+2*v)*.64));
  const base=B+round(tilt*x/W);
  for(let y=base;y<=roof;y++){
   const light=floor(y-base-.6*u*rise-.12*v*rise);
   const idx=y===roof?(dent>.6?2:(abs(u+.52)<.12||v>.58?4:3)):light<2?1:light<5?2:3;
   put(x,y,z,edge(x,y,z,ht,idx));
  }
 }
 // Compass fastener and hat contact target are fixed to the actual rim.
 const pinX=round(W*.48),pinY=hat(pinX).top-round(s.pin*.59),pinZ=face(pinX,pinY);
 stud(pinX,pinY,pinZ,s.pin,true);
 {
  for(const dir of [-1,1]){
   put(pinX+dir,pinY+dir,pinZ+1,g[1]);
   put(pinX+dir,pinY-dir,pinZ+1,g[1]);
  }
  put(pinX,pinY,pinZ+2,g[4]);
 }
 const touchX=-round(.645*W),touchY=hat(touchX).top-1,touchZ=face(touchX,touchY)+1;
 m.touch=[touchX,touchY,touchZ];
 // Remove the two isolated tips left by rounding the moustache.
 if(!female)for(const side of [-1,1])put(side*7,39,6,null);
 m.pieces.set('head',buildDepth(m.pieces.get('head'),(x,y,side)=>side>0?0:y>=48?1:2));
 if(female){
  // The braid rests on the left lapel. Its root tucks into the locks below
  // the ear. Keep the length on the coat so looking around cannot swing it
  // through the collar, the wheel grips or the raised coin arm.
  use('body');
  line([[9,39,4,1.85],[8,36,6,2.2],[6,33,8,2.35],[5,28,9,2.05],
   [5,24,9,1.38],[6,22,9,1.47],[5,20,10,.56]],hair[0]);
  for(let i=0;i<5;i++){
   const x=[8.4,7.3,6.4,5.6,5][i],y=36-i*2,z=[6.7,8.1,9,9.5,9.6][i],d=i%2?1:-1;
   line([[x+d,y+1,z,1.43],[x,y,z+.4,1.59],[x-d,y-1,z+.2,1.15]],hair[i%2?1:2]);
   line([[x+d,y+1,z+1.2],[x,y,z+1.8],[x-d,y-1,z+1.3]],hair[i%2?2:3]);
  }
  for(const y of [26,24]){
   at(5,y,9,1.95,.65,1.62,g[1],3);
   line([[4,y,10],[5,y,11],[6,y,10]],g[3]);put(4,y,10,g[4]);
  }
  line([[5,23,10],[6,22,10],[6,21,10],[5,20,10]],hair[2]);
 }
 // The cuff and wrist follow separate arcs. The final contact is a texel on
 // the actual brim and the coin's centre stays plumb above the thumb.
 m.arms=u=>{
  const m=volume(),{use,put,path:linePath,oval:at}=m;
  const line=(pts,col,w=.6,sc)=>linePath(pts,w,col,sc);
  for(const side of [-1,1]){
   const left=side<0,sh=[side*(C-.62),S-1,-.45],cu=s.cuff;
   use(left?'armL':'armR');
   const arc=sin(PI*u);
   const elbow=between([side*12.08,24.5,-.85],left?[-16,25,1.25]:[13,20,-.4],u);
   const wrist=between([side*13.38,18,0],left?[touchX-5,touchY-7,touchZ-1]:[15,22,7],u);
   elbow[0]+=side*arc*1.25;
   wrist[0]+=side*arc*(left?4.9:1.6);
   wrist[2]+=arc*(left?7.1:3.9);
   const mid=between(sh,elbow,.52);
   line([[...sh,U*1.07],[...mid,U*1.13],[...elbow,U*1.06]],b[1],U);
   line([loc(sh,.28*side,.35,U*.42),loc(mid,0,.12,U*.44),loc(elbow,0,.38,U*.28)],b[2],U*.78);
   line([loc(sh,.43*U*side,U*.67,.15),loc(mid,U*.84*side,.02,.1)],b[3],.7);
   for(let i=0;i<2;i++){
    const crease=between(sh,elbow,.45+i*.29);
    line([loc(crease,side*U*.86,0,U*.29),loc(crease,side*U*.2,-.48*U,U*.99),loc(crease,-.32*side*U,-.3*U,U*.7)],b[0],.7);
   }
   const fl=between(elbow,wrist,left?.58-.11*u:.58);
   line([[...elbow,U*1.03],[...fl,cu*1.17],[...between(fl,wrist,.45),cu]],b[1],U);
   const lower=[fl[0]+side*.6,fl[1]-cu*.79,fl[2]+.4];
   line([[...lower,cu*.83],[...fl,cu*1.11],[...between(fl,wrist,.54),cu*1.09]],r[1],cu);
   line([loc(lower,.51*side*cu,-.42*cu,.2),loc(fl,side*.86*cu,-.41*cu,.91),loc(fl,.65*cu*side,.52*cu,cu*.41)],r[2],.85);
   line([[...between(fl,wrist,.43),cu*.92],[...between(fl,wrist,.86),cu*.83],[...wrist,cu*.67]],e[2],U);
   line([loc(between(fl,wrist,.57),side*cu*.51,.03,cu*.55),loc(wrist,side*cu*.39,.1,cu*.58)],e[4],.79);
   line([loc(between(fl,wrist,.56),-side*.71*cu,.24,.21),loc(wrist,-side*.46*cu,0,cu*.38)],e[1],.72);
   if(u===0){
    const lower=loc(wrist,-side*.11,-U*.93,.21);
    line([wrist,lower],k[1],U*.64);
    line([loc(wrist,side*.1,-.49,U*.4),loc(lower,-side*.17,-.15,U*.37)],k[2],U*.49);
    line([loc(wrist,-side*U*.41,-.51,U*.33),loc(lower,-side*U*.51,.63,U*.44)],k[2],.75);
    continue;
   }
   if(left){
    const tip=loc(wrist,5*u*u,10.5*u-3.5,.3+.7*u+5*arc),palm=between(wrist,tip,.46);
    palm[0]-=U*.58*u;palm[1]-=U*.38*(1-u);palm[2]+=.25;
    line([[...wrist,U*.62],[...palm,U*.77]],k[1],U*.7);
    line([loc(wrist,0,.3,U*.37),loc(palm,.1,.12,U*.38)],k[2],U*.52);
    for(let i=0;i<2;i++){
     const f=loc(tip,-(1-i),1-i,(i-1)*.28);
     const kn=loc(palm,-.43*(1-i),i?-.12:1,.42);
     const bend=loc(between(kn,f,.5),-.13,.47,.61);
     line([kn,bend,f],k[i?2:3],.91);
     put(...f,k[i?2:3]);
    }
    const hook=loc(palm,U*.76,-.25,U*.48);
    line([loc(palm,0,.1,U*.45),hook,loc(hook,.55,-U*.5,-.18)],k[1],.93);
    line([loc(palm,-.74,.08,U*.6),loc(hook,0,.41,0)],k[3],.59);
   }else{
    const palm=loc(wrist,-.34*U*u,U*(u*1.5-.85),U*(.14+.42*u+.42*arc));
    line([wrist,palm],k[1],U*.73);
    at(...palm,U*.83,U*.82,U*.68,k[2],2.6);
    const tp=loc(palm,U*.63,U*(.43+.89*u*u),.38+1.12*arc).map(round),base=loc(palm,U*.34,U*.28,-.42);
    line([base,loc(tp,-.74,-1,0),tp],k[2],.99);
    put(...tp,k[3]);
    for(let j=0;j<3;j++){
     const n=loc(palm,-U*.72+.19*j,U*.58-j,U*.42);
     const first=loc(n,U*.78,-.41,U*.11),end=loc(n,-.51,-.41,-.46);
     line([first,n,end],j%2?k[1]:k[2],.79);
     put(n[0],n[1],n[2]+.32,j===0?k[3]:k[2]);
    }
    if(u<1)continue;
    // The mesh pivot is exactly the centre of the crown shown on the coin.
    const [cx,ty,cz]=tp,cy=ty+6,cr=2.15;
    m.coin={x:cx,y:cy+.5,z:cz,thumb:ty+.5,r:cr};
    use('coin');
    if(female){
     // Half-size cells give the coin a thin rim and a stamped star.
     m.coin.detail=2;
     for(let x=-4;x<=4;x++)for(let y=-4;y<=4;y++){
      const dist=hypot(x,y);
      if(dist>cr*2)continue;
      const rim=dist>3.32,light=y-x*.66,star=x*y===0||dist<1.5;
      put(cx*2+x,cy*2+y,cz*2,rim?(light>1?g[4]:light>-.5?g[3]:g[1]):star?g[4]:g[2]);
      put(cx*2+x,cy*2+y,cz*2-1,rim?(light>0?g[3]:g[1]):abs(x)===abs(y)?g[4]:g[2]);
     }
     continue;
    }
    for(let x=-floor(cr);x<=cr;x++)for(let y=-floor(cr);y<=cr;y++){
     const dist=hypot(x,y);
     if(dist>cr+.15)continue;
     const rim=dist>cr-.52;
     const light=y-x*.66;
     put(x+cx,y+cy,cz,rim?(light>1?g[4]:light>-.15?g[3]:g[1]):x*y===0?g[3]:g[2]);
     put(x+cx,y+cy,cz-1,rim?(light>0?g[2]:g[1]):x===y?g[3]:g[2]);
    }
    put(cx,cy,cz,g[4]);
   }
  }
  return padArm(m);
 };
 return m;
}

// Gibbs. A low, broad silhouette, salt-and-pepper waves, rolled shirt
// sleeves, belted waistcoat and the surveyor's sextant from his portrait.
function pilot(){
 const m=sculpt(),{use,put,face,ink,belt,g,e,at,line,front,edge,loft,stud}=m;
 const navy=['#15172a','#20253a','#2c364b','#42516b','#67748a'];
 const skin=['#98452f','#c56c47','#ed975e','#ffbd7d','#ffd894'];
 const sash=['#63202a','#92282a','#be4030','#e46640'];
 const silver=['#292735','#47404a','#6e6363','#958681','#bba994','#e2d1b6','#fff3d7'];
 const pants=['#241d27','#352832','#4c393d','#614542'];
 for(const side of [-1,1]){
  use(side<0?'legL':'legR');
  const x=side*4.55,z=side*.62;
  loft([[0,3.28,5.45,x+side*.55,z+1.5],[1,3.34,5.46,x+side*.55,z+1.5],
   [3,3.1,4.86,x+side*.44,z+1.2],[5,2.74,3.3,x,z],[7,3.18,3.8,x,z],
   [8,3.46,3.93,x,z],[9,3.32,3.88,x,z],[13,3.48,4.08,x*.9,z*.5],
   [17,3.7,4.81,x*.84,0],[18,3.8,4.95,x*.82,0]],3.6,(i,y,j,u,v,f)=>{
    if(!y)return ink;
    if(y<9){
     if(y===8||y===5)return belt[2];
     if(y===7||y===1)return belt[0];
     return belt[abs(u)<.57&&f?2:1];
    }
    return pants[abs(u)>.77||v<-.62?0:(f&&u*side>0&&u*side<.47?2:1)];
  });
  put(side*7,8,z+2,g[2]);put(side*7,7,z+2,g[1]);
 }
 use('body');
 // Rounded shirt front, with the waistcoat open around the belly.
 loft([[11,8.8,5.9,0,-.65],[16,9.02,6.34,0,-.28],[20,9.65,7.2,0,.15],
  [24,10.24,7.7,0,.42],[28,10.5,7.35,0,.28],[31,10.33,6.43,0,.03],
  [33,9.87,5.73,0,-.2],[35,7.8,4.7,0,-.5],[37,4.1,3.2,0,-.4]],2.65,(x,y,z,u,v,f,back)=>{
   const gap=5.2+.15*(26-y)+.38*sin(.37*y);
   if(y<16&&v>-.5&&abs(x)<6.4)return null;
   if(y<16&&v>=-.5&&y<12+(x>0?.65:1.2)*(8-abs(x)))return null;
   if(y<16&&v<-.5&&y<12&&abs(x)<2)return null;
   if(v>.3&&abs(x)<gap){
    if(y<18)return pants[1];
    if(y>=28&&abs(x+.3)<(y-27)*.5)return skin[1];
    const fold=(x-y*.64+21)%5;
    return e[abs(x)>gap-1||fold<.42||y<22?1:fold<1.6||x>3?2:3];
   }
   if(back&&abs(x)===0)return navy[0];
   if(y===12||f&&abs(x)<gap+1.05||back&&y===21)return navy[3];
   if(abs(u)>.83||y<14)return navy[1];
   return navy[abs(x)===8||v<-.6?2:1];
 });
 at(0,35,.1,4.6,4.6,3.7,skin[1]);
 for(const side of [-1,1]){
  const q=side;
  // Broad linen collar folded out over the lapels.
  line([[q*4,35,-1,2.1],[q*6,35,3.6,2.2],[q*8.1,32.15,4.7,.55]],e[1]);
  line([[q*4,36,0,1.62],[q*6.3,35.3,4,2],[q*8.15,32.8,5.2,.32]],e[3]);
  line([[q*5.9,34,4.2,1.5],[q*3.1,30,6.9,1.13],[q*.15,26.9,8.1,.53]],e[2]);
  line([[q*5.5,34,5],[q*3.2,30.5,7.8],[q*.05,27,8.6]],e[4],.62);
  line([[q*9,32,-3],[q*9.9,32,1],[q*8.2,31,4.7],[q*7.1,29,5.8]],navy[3],1.3);
  line([[q*9.6,33,-3],[q*10.3,33,1],[q*8.2,32,4.9],[q*7,30,6.5]],belt[3],.57);
  line([[q*5.5,31,6.25],[q*5,28,7.45],[q*6.5,21,7.5],[q*6.6,14.7,5.3]],navy[2],1.1);
  line([[q*4.9,31,7],[q*4.5,28,7.9],[q*5.5,23,8.1]],navy[3],.51);
 }
 for(let y=22;y<=31;y+=3){
  const x=-(y>25?6:7);
  stud(x,y,face(x,y),.78);
  front(-8,y+.01,belt[3]);front(-8,y+1,navy[3]);
 }
 // The back has a half-belt with a brass slider, the front a red tied sash.
 line([[-8,23,-5],[0,22,-7.4],[8,23,-5]],navy[0],.93);
 for(let x=-1;x<=1;x++)for(let y=21;y<=23;y++)put(x,y,-8,x||y!==22?g[1]:navy[2]);
 put(-1,23,-8,g[3]);
 for(let y=16;y<=21;y++){
  for(let x=-9;x<=9;x++){
   const z=face(x,y),shade=round(x*.21-y*.98+.38*sin(x*.5));
   if(!z||abs(x)>7&&y>18)continue;
   if(y>=18&&y<=20||y===21&&x>1)put(x,y,z+1,sash[abs(shade)%3===0?1:x<4?2:1]);
   if(y<=17)put(x,y,z+1,belt[y===17?2:1]);
  }
 }
 at(-6.3,19,8.3,2.2,1.86,1.48,sash[1],2.5);
 use('tie');
 line([[-7,18.9,8.9],[-7.8,15,8],[-7.35,11.6,7],[-8,9,6]],sash[1],1.42,[1,1,.7]);
 line([[-5,18.9,9],[-4.8,15.3,8.7],[-5.5,11.4,7.55]],sash[2],1.28,[1,1,.65]);
 line([[-7.2,19.8,9.5],[-6,20.2,10],[-5.2,19.4,9.8]],sash[3],.71);
 use('body');
 for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++)
  put(i,16+j,8,abs(i)===2||j?g[j>0?3:2]:i===1?g[2]:belt[0]);
 // A triangular brass sextant suspended on the right hip. Through-open
 // windows, a graduated limb and the short horizontal sighting telescope.
 use('sextant');
 const arc=[[3,14,9],[5,13,9],[7,13,9],[9,13,8],[11,14,7.5]];
 line([[3,14,8.7],[7,21,8],[11,14,7.2]],g[0],1);
 line([[3,14,9.2],[7,21,8.6],[11,14,8]],g[2],.71);
 line([[7,21,8.2],[6,13,9]],g[1],.74);
 line(arc,g[2],.89);line(arc.map(([x,y,z])=>[x,y+.35,z+.5]),g[3],.54);
 for(const x of [4,6,8,10])put(x,13,round(10.5-x*.2),g[1]);
 line([[7,21.2,8.9],[11,22,8.6]],g[1],1.07);
 line([[7,22,9.5],[11,23,9]],g[3],.59);
 at(11,22,9,.76,1.33,1.22,g[2]);put(11,22,10,g[0]);
 stud(7,22,9,1.09);put(7,22,11,g[4]);

 use('head');
 // Cut the bottom of the waistcoat free of the legs, keeping the
 // top seam underneath the belt in every stride.
 const chest=m.pieces.get('body'),hem=new Map();
 for(const [k,c] of chest){
  const [x,y,z]=coords(k);
  if(y<16&&z<6){hem.set(k,c);chest.delete(k);}
 }
 m.pieces.set('tails',hem);
 for(const name of ['body','tails','tie','sextant']){
  const plump=(x,y,side)=>y>=35?1:side<0?2:y<30?2:1;
  m.pieces.set(name,buildDepth(m.pieces.get(name),plump));
 }
 openHem(m,true);
 // Soft cheeks and receding temples, eyes smiling up at the outside corners.
 loft([[34,4.5,4,0,1],[36,7.34,6.55,0,1],[39,9.5,8.04,0,.7],
  [43,10.25,8.52,0,.28],[47,10.05,8.53,0,-.1],[51,9.58,8.36,0,-.4],
  [54,8,7,0,-.84],[56,5.7,5.86,0,-1]],2.8,(x,y,z,u,v,f)=>{
   if(v<-.14||y>53-abs(x)*.42)return silver[1];
   if(v<.31||abs(u)>.84)return skin[1];
   if(y<40)return skin[0];
   return skin[abs(u)>.73||y>50&&x<0?1:2];
 });
 // Sea-worn curls fan out at the ears and settle against the shoulders.
 at(0,47,-4.47,11.22,10.6,6.73,silver[1],2.5);
 for(let i=0;i<=14;i++){
  const a=PI*i/14,x=cos(a),z=-sin(a),turn=i%2?1:-1,h=33+1.6*cos(i*2.4);
  const lock=[[9*x,54,-3+6*z,2.4],[11*x,49,-2+8*z,2.9],
   [11.8*x+turn*1.1,45,-2+8.9*z,2.73],[10.6*x,41,-2+9*z,2.8],
   [11.9*x+turn,37.5,-2+9.4*z,2.48],[12.8*x+1.3,h+1.8,-2+9*z,1.59],
   [11.25*x+1.3,h,-1+9.42*z,.58]];
  line(lock,silver[1+(i%3?1:0)]);
  line(lock.slice(1).map(([p,y,w,r])=>[p+x*(r-.29),y,w+z*(r-.3)]),silver[i%3?3:4],.87);
  if(i%2)line(lock.slice(2,4).map(([p,y,w,r])=>[p+x*r,y,w+z*r]),silver[5],.57);
 }
 for(const q of [-1,1]){
  at(q*10.15,42.5,2.1,1.72,2.73,1.65,skin[1]);
  at(q*10.7,42.7,3.15,.8,1.57,.76,skin[0]);put(q*11,44,3,skin[3]);
  // Swept-back arcs in the forelock leave the central forehead uncovered.
  for(let i=4;i>=0;i--){
   const shift=i*2.84,high=q<0?.87:0;
   const wave=[[-.86*q,53.35+high,6.6-shift,1.47],[2.1*q,56.4+high,5.85-shift,2.4],
    [5.8*q,56.9+high-.26*i,5.78-shift,2.36],[8.73*q,54.7-.45*i,5.7-shift,2.05],
    [10.54*q,50-.6*i,4.2-shift,2.18],[12.54*q,48.6-.46*i,3.58-shift,1.43],
    [13.56*q,49.33-.5*i,2.96-shift,.55]];
   line(wave,silver[i%2?2:3]);
   line(wave.slice(0,6).map(([x,y,z,r])=>[x+q*.18,y+r*.72,z+r*.59]),silver[i%3===1?3:4],.83);
   if(i%2===0)line(wave.slice(1,4).map(([x,y,z,r])=>[x+q*.4,y+r*.89,z+r*.64]),silver[5],.62);
   if(i===0)line(wave.slice(0,6).map(([x,y,z,r])=>[x+.17,y-.22,z+r*.91]),silver[4],.94);
  }
  line([[q*7,52,6.4,1.8],[q*8.77,48.1,5.74,2.07],[q*10,46.2,5.13,1.77],[q*12.47,45.5,4,.68]],silver[3]);
  line([[q*7,53,7.4],[q*9.3,49,7.25],[q*10.3,47,6.5],[q*12.66,46,4.5]],silver[5],.78);
  line([[q*9,47,5.2,1.6],[q*8.9,42,5.3,1.15],[q*7,39.5,7.4,1.75]],silver[4]);
 }
 // Two smaller strands at the hairline break up the dark roots.
 for(const q of [-1,1]){
  line([[q*1.52,53.2,7.4],[q*4.3,54.8,7.52],[q*7.27,53.44,6.75],[q*9.6,50.8,6.22]],silver[3],1.03);
  line([[q*2.9,53.35,7.9],[q*5.7,54,7.95],[q*8.1,51,7.52]],silver[3],.78);
  line([[q*3,54.2,8],[q*5.8,55,7.75],[q*8.44,53.71,6.92]],silver[5],.58);
 }
 // A short forked tuft at the part.
 line([[0,54,7],[1,58,4.1],[4,60,-.14],[5,58,-3]],silver[4],1.25);
 line([[0,55,7.4],[1,59,4.6],[4,61,0],[5,59,-1.6]],silver[5],.66);
 line([[-1,53,7.1],[-3,57,4.3],[-6,58,.5],[-9,55,-2.24]],silver[2],1.28);
 // The beard has an uneven lower line, cooler shadows and ivory tips.
 at(0,37.1,5.17,8.36,4.77,4.5,silver[3],2.32);
 for(let x=-8;x<=8;x++){
  const t=abs(x)/8,z=9.57-3.7*t*t,y=32+round(4.8*t*t+.52*sin(x*2.45));
  const end=38+round(3.67*t*t);
  for(let j=y;j<=end;j++){
   const v=(j-y)/(end-y),zz=z+sin(PI*v)*.87-(v<.18?.94:0);
   put(x,j,zz-1,silver[3]);
   put(x,j,zz,silver[j===y?3:cos(x*2.49+j*.58)>.47?5:4]);
  }
 }
 for(const q of [-1,1]){
  at(q*6.25,42.45,7.17,2.77,1.65,1.23,skin[2]);
  line([[q*5,42,8.4],[q*6,42.32,8.4],[q*7,42.5,8.4]],'#db7853',.78);
  put(q*7,43,8,skin[3]);
  // Crescent eyes and raised cheeks. Fine crow's feet sit below the brows.
  for(let j=2;j<=6;j++){
   const x=q*j,h=45+Number(j>2&&j<6);
   front(x,44,skin[2]);
   front(x,h,j===2||j===6?skin[0]:ink,0);
   if(j>2&&j<6)front(x,h-1,j===4?silver[1]:skin[1]);
  }
  front(q*6,44,'#df704b');front(q*7,44,skin[1]);front(q*8,45,skin[1]);
  front(q*5,44,skin[3]);
  line([[q*1.7,49.43,8.56,.86],[q*3.3,50.14,8.46,1.09],[q*5.57,49.4,8.16,1.21],[q*7.2,48,7.24,.63]],silver[3]);
  line([[q*1.8,49.66,9.3],[q*3.5,50.37,9.32],[q*5.52,49.48,9.04],[q*7,48.12,8]],silver[5],.91);
  put(q*3,51,9,silver[6]);
 }
 // Grinning mouth, upward-tapering white moustache and a sunburnt nose.
 for(let x=-5;x<=5;x++){
  const t=abs(x),y=37+Number(t>=3)+Number(t>=4)+Number(t===5),z=t>=4?10:11;
  put(x,y-1,z,t>=4?silver[4]:'#d77952');
  put(x,y,z,t>3?skin[0]:'#652a29');
  if(t<4){
   put(x,y+1,z,e[4]);put(x,y+2,z,e[4]);
   put(x,y+3,z,t<3?'#8b5037':silver[4]);
  }
  if(t===4)put(x,40,z,e[3]);
 }
 for(const q of [-1,1]){
  line([[0,41.45,10.1,1.08],[q*2,41.14,10.55,1.32],[q*4.55,41,9.92,1.05],[q*7,41.82,8.86,.41]],silver[4]);
  line([[q*.65,41,11.4],[q*2.43,41.32,11.49],[q*4.4,41,10.85],[q*6,41.52,9.4]],silver[6],.64);
 }
 line([[0,46,8.67,.94],[0,43.27,9.61,1.26]],skin[1]);
 at(0,42.87,10.72,2.26,1.71,1.82,'#d5704a');
 at(-.32,43.27,11.44,1.62,1.21,1.29,skin[2]);put(-1,44,12,skin[3]);
 put(1,42,12,skin[1]);

 m.arms=u=>{
  const a=volume(),{use,put,path:stroke}=a;
  for(const q of [-1,1]){
   use(q<0?'armL':'armR');
   const t=q<0?u:0,arc=sin(PI*t);
   const shoulder=[q*9.52,31,-.13],elbow=between([q*13.58,25,-.65],[-21.34,34.35,1.44],t);
   const wrist=between([q*13.32,18.53,.14],[-19.18,45.34,-2.37],t);
   elbow[0]-=arc*2;wrist[0]-=arc*8;wrist[2]+=arc*7.3;
   // Loose, puffed linen over the upper arm. Two turned edges at the elbow.
   const mid=between(shoulder,elbow,.49),cuff=between(shoulder,elbow,.87);
   stroke([[...shoulder,3.29],[...mid,3.78],[...elbow,3.15]],3,e[2]);
   stroke([loc(shoulder,q*.67,.8,1.73),loc(mid,q*.7,0,2.2),loc(elbow,q*.8,.4,1.6)],1.52,e[3]);
   stroke([loc(shoulder,q*.23,1.7,2),loc(mid,q*.87,.56,3.3),loc(elbow,q*.44,1,2.4)],.71,e[1]);
   stroke([[...cuff,3.76],[...elbow,3.61]],3,e[1]);
   stroke([loc(cuff,q*2.8,.55,-1.2),loc(cuff,q*3,.25,1.58),loc(cuff,q*1,.36,3.3),loc(cuff,-q*1.46,.6,2.74)],1.08,e[4]);
   stroke([loc(elbow,q*3,-.4,-.35),loc(elbow,q*2.5,-.35,2.3),loc(elbow,-q*.76,-.36,3.24)],.87,e[2]);
   // Skin below the elbow, a thumb curled inward. During the rare
   // sheepish scratch the hand reaches behind the ear, never through it.
   stroke([[...elbow,2.76],[...between(elbow,wrist,.48),2.63],[...wrist,2]],2,skin[1]);
   stroke([loc(elbow,q*.1,-.2,1.12),loc(wrist,q*.12,.25,1)],1.76,skin[2]);
   const hand=loc(wrist,1.16*t,3.7*t-1.54,-3.7*t+.27);
   stroke([wrist,hand],2.13,skin[1]);
   stroke([loc(wrist,q*.18,0,.88),loc(hand,q*.27,0,1)],1.58,skin[2]);
   stroke([loc(wrist,-q,.2,1.25),loc(hand,-q*1.45,.84,1.53)],.97,skin[3]);
   put(hand[0]-q*.73,hand[1]+.3,hand[2]+2,skin[3]);
  }
  return padArm(a);
 };
 return m;
}
return {captain,pilot,keyOf,coords,sculpt,volume};
})();
