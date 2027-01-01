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


for(const [k,ink] of cells){
const [x,y,z]=coords(k);
if(y>=20&&y<34&&abs(x)<16&&z<1&&!cells.has(k-256))fill.set(k-256,ink);
if(y>=21&&y<34&&abs(x)<15&&z>0&&z<5&&!cells.has(k+256))fill.set(k+256,ink);
}
arm.pieces.set(part,fill);
}
return arm;
}



function openHem(m,short=false){
const hem=m.pieces.get('tails');
for(const k of hem.keys()){
const [x,y,z]=coords(k),edge=abs(x);
const inner=short?-7:-6;
if((edge<=7&&z>inner)||(edge===8&&z>inner+(y<16?1:2)))hem.delete(k);
}
}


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

const shirt=P+4;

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

at(0,J+F*.46,-D*.48,R*1.115,F*.65,D*.82,hair[0],2.7);
for(let i=0;i<=2*s.locks;i++){
const t=i/(2*s.locks),ang=t*PI,sgn=cos(ang),df=sin(ang),x=R*sgn,z=-D*df;
const root=J+F*.84,l=J-2-(1+sin(2.8*i))*1.7-(female?1.1+df*3.7:0);
const twist=sin(7.3*i)*.96,d=.18*R,mid=mix(l,root,.55);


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

if(side>0){put(ear+side,ey-3,D*.28,g[2]);put(ear+side,ey-3,D*.28+1,g[4]);}
const rx=R*side;
const tendril=[[rx*.72,B+1,D*.72,1.95],[rx*.87,ey+2,D*.65,1.8],[rx*.8,ey,D*.69,1.28],
[rx*.88,ey-2,D*.69,1.06],[rx*.77,ey-4,D*.72,.42]];
line(tendril,hair[1],1.2);
line(tendril.slice(0,3).map(([x,y,z])=>[x+.4*side,y,z+1]),hair[2],.6);
line([[rx*.86,ey-2,D*.49],[rx*.98,ey-4,D*.42],[rx*1.17,J-1,D*.4],[rx*1.07,J-2,D*.56]],hair[1],1.35);
line([[rx*1.09,ey+2,-2,1.3],[rx*1.38,ey-1,-1,1],[rx*1.34,ey-3,0,.59]],hair[2]);
}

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

if(!female)for(const side of [-1,1])put(side*7,39,6,null);
m.pieces.set('head',buildDepth(m.pieces.get('head'),(x,y,side)=>side>0?0:y>=48?1:2));
if(female){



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

const [cx,ty,cz]=tp,cy=ty+6,cr=2.15;
m.coin={x:cx,y:cy+.5,z:cz,thumb:ty+.5,r:cr};
use('coin');


m.coin.detail=2;
for(let x=-4;x<=4;x++)for(let y=-4;y<=4;y++){
const dist=hypot(x,y);
if(dist>cr*2)continue;
const rim=dist>3.32,light=y-x*.66;
const star=x*y===0||dist<1.5||female&&abs(x)===abs(y)&&dist<3;
const anchor=x===0||y===1&&abs(x)<=1||y===-2&&abs(x)<=2||abs(x)===2&&y===-1;
put(cx*2+x,cy*2+y,cz*2,rim?(light>1?g[4]:light>-.5?g[3]:g[1]):star?g[4]:g[2]);
put(cx*2+x,cy*2+y,cz*2-1,rim?(light>0?g[3]:g[1]):anchor?g[4]:g[2]);
}
}
}
return padArm(m);
};
return m;
}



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

loft([[34,4.5,4,0,1],[36,7.34,6.55,0,1],[39,9.5,8.04,0,.7],
[43,10.25,8.52,0,.28],[47,10.05,8.53,0,-.1],[51,9.58,8.36,0,-.4],
[54,8,7,0,-.84],[56,5.7,5.86,0,-1]],2.8,(x,y,z,u,v,f)=>{
if(v<-.14||y>53-abs(x)*.42)return silver[1];
if(v<.31||abs(u)>.84)return skin[1];
if(y<40)return skin[0];
return skin[abs(u)>.73||y>50&&x<0?1:2];
});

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

for(const q of [-1,1]){
line([[q*1.52,53.2,7.4],[q*4.3,54.8,7.52],[q*7.27,53.44,6.75],[q*9.6,50.8,6.22]],silver[3],1.03);
line([[q*2.9,53.35,7.9],[q*5.7,54,7.95],[q*8.1,51,7.52]],silver[3],.78);
line([[q*3,54.2,8],[q*5.8,55,7.75],[q*8.44,53.71,6.92]],silver[5],.58);
}

line([[0,54,7],[1,58,4.1],[4,60,-.14],[5,58,-3]],silver[4],1.25);
line([[0,55,7.4],[1,59,4.6],[4,61,0],[5,59,-1.6]],silver[5],.66);
line([[-1,53,7.1],[-3,57,4.3],[-6,58,.5],[-9,55,-2.24]],silver[2],1.28);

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

const mid=between(shoulder,elbow,.49),cuff=between(shoulder,elbow,.87);
stroke([[...shoulder,3.29],[...mid,3.78],[...elbow,3.15]],3,e[2]);
stroke([loc(shoulder,q*.67,.8,1.73),loc(mid,q*.7,0,2.2),loc(elbow,q*.8,.4,1.6)],1.52,e[3]);
stroke([loc(shoulder,q*.23,1.7,2),loc(mid,q*.87,.56,3.3),loc(elbow,q*.44,1,2.4)],.71,e[1]);
stroke([[...cuff,3.76],[...elbow,3.61]],3,e[1]);
stroke([loc(cuff,q*2.8,.55,-1.2),loc(cuff,q*3,.25,1.58),loc(cuff,q*1,.36,3.3),loc(cuff,-q*1.46,.6,2.74)],1.08,e[4]);
stroke([loc(elbow,q*3,-.4,-.35),loc(elbow,q*2.5,-.35,2.3),loc(elbow,-q*.76,-.36,3.24)],.87,e[2]);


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

;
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

;
/* Hand-painted catches. Socket at the lip or the lifting eye, +X towards
   the tail. All dimensions below are in pixels before the catch is sized. */
window.DeckCatchArt=(()=>{
'use strict';
const T=THREE,{abs,sin,cos,round,floor,ceil,sqrt,PI,max,min,hypot}=Math;
const sides=[-1,1],cache=new Map(),material=new T.MeshLambertMaterial({vertexColors:true});
const ink='#142331',pearl='#fff5cf',sun='#ffce57',amber='#bb702c',coral='#e57748';
function tint(hex,amount){
const v=parseInt(hex.slice(1),16);
const mix=n=>round(n*(1-abs(amount))+(amount>0?255:0)*abs(amount));
return '#'+[v>>16,v>>8&255,v&255].map(n=>mix(n).toString(16).padStart(2,'0')).join('');
}
function sculpt(d){
const n=Number(d.id.slice(-2)),a=DeckOfficerShapes.volume(),{put,oval,box,path}=a;
const shades=[-.64,-.43,-.24,0,.22,.44,.69].map(f=>tint(d.color,f));
const [dark,deep,shadow,color,light,foam,white]=shades;
const joints=new Map();
let socket=[0,0,0];
function part(name,x=0,y=0,z=0){
a.use(name);joints.set(name,[x,y,z]);
}
const eyes=(x,y,w,r=2)=>{
for(const s of sides){
oval(x,y,w*s,r+1,r+1,1.3,pearl);
oval(x-.45,y+.28,(w+.7)*s,r,r,.9,ink);
put(x-1,y+1,(w+1.5)*s,'#fffef3');
}
};
const spot=(x,y,z,c)=>{put(x,y,z,c);put(x+1,y,z,c);put(x,y+1,z,c)};
part('body');
function fish(){


const [L,H,W,B]=[
[39,7,4,0],[44,8,5,0],[40,8,4,0],[39,12,5,0],[44,13,8,0],
[32,15,4,0],[49,4,3,14],[49,12,8,0],[49,9,5,18],[28,14,12,0],
[39,9,5,0],[40,7,4,0],[62,5,4,0],[40,10,5,0],[37,5,8,0],[48,9,6,0]
][n-1];
const eel=n===13,tail=n===4?'#b52534':n===3||n===8?sun:n===11?coral:shadow;
const bend=x=>eel?round(3*sin(x*.095)):0;
const form=t=>max(.16,Math.pow(max(0,sin(PI*Math.pow(t,.8))),n===10?.56:n===6?.72:.78)*(1-.16*t)+.065);
if(B){
for(let i=0;i<B;i++){
box(i,0,0,0,i>B*.8?1:0,1,deep);
put(i,0,0,light);put(i,-1,0,white);
}
}
for(let i=0;i<=L;i++){
const t=i/L,x=B+i,f=form(t),w=W*f,h=H*f,cy=bend(i);
for(let y=-ceil(h);y<=ceil(h);y++){
const edge=round(w*sqrt(max(0,1-(y/h)**2)));
const lateral=y/h,scale=(i+floor(y*.5))%4===0&&!(y%2);
let base=lateral>.72?deep:lateral>.28?shadow:lateral<-.68?white:lateral<-.19?foam:color;
if(i>8&&i<L-3){
if(n===1&&abs(y+1)<=1)base=white;
if(n===2&&y>0&&(i+round(1.5*sin(.7*y)))%6<2)base=dark;
if(n===3&&abs(y+round(1.2*sin(t*5)))<2)base=y===0?pearl:sun;
if(n===4&&y>0&&i%5===0&&y%3===1)base='#9addf4';
if(n===5&&sin(i*.86+y*.25)+cos(y*1.18-i*.29)>.92)base=deep;
if(n===6&&abs(hypot((i-16)*1.3,y-2)-7)<1)base=white;
if(n===8||n===9)base=y>h*.42?'#1c3958':y>=1?'#386192':y>=-1?'#8fc9db':base;
if(n===10&&y>=-3&&(i+floor(y/5)*3)%6<2&&(y+5)%5<2)base=dark;
if(n===11&&y>=-2&&y<0)base=sun;
if(eel&&(i+round(1.5*sin(y*.75)))%7<3)base=deep;
if(n===14&&(i+2*y+25)%8<3)base=y>0?'#228595':'#74d2bc';
}
for(let k=-edge;k<=edge;k++){
const c=abs(k)===edge&&scale&&base===color?light:base;
put(x,y+cy,k,c);
}
}
}
const eyeX=B+round(L*.18),eyeY=round(H*.18);
const eyeZ=n===16?17:round(W*form(.18));
if(n===16){
oval(eyeX-1,0,0,5,4,18,shadow,3);
oval(eyeX-1,-2,0,4,2,18,foam,3);
}
eyes(eyeX,eyeY,eyeZ,n===7?1.4:n===10?2.6:2);
for(const s of sides){
for(let y=-3;y<=3;y++){
const x=round(L*.28)-round(y*y*.14);
const f=form(x/L);
const z=round(W*f*sqrt(max(0,1-(y/(H*f))**2)));
put(B+x,y,z*s,deep);
if(y===1||y===2)put(B+x+1,y,z*s,light);
}
if(n===11)path([[2,-2,s],[3,-8,s*2],[8,-12,s*3]],.8,amber);
}
if(B){


const jaw=n===9?B-4:1,bite=n===9?B-2:6;
for(let x=jaw;x<B+5;x++){
const w=x<B?1:2;
box(x,-1,0,0,0,w,dark);
box(x,-2,0,0,0,w,foam);
if(x>=B-1)box(x,-3,0,0,0,w,white);
}
socket=[bite,-2,1];
}else{
oval(1,-1,0,1.8,1.4,2.25,foam);box(1,0,0,1,0,2,dark);
put(0,1,0,light);
}

const start=round(L*(n===16?.36:n===9?.22:.29));
const span=round(L*(n===9?.61:n===10?.17:.28));
for(let i=0;i<span;i++){
const u=i/span,x=start+i,base=round(H*form(x/L))+bend(x);
const height=n===9?13:n===16?11:n===5?5:7;
const fin=eel?0:round(height*(n===5?.64+.25*sin(i*3):n===9?.6+.37*sin(u*PI):min(u*4,1-u)));
for(let y=0;y<=fin;y++){
put(B+x,base+y,0,i%3===0?tail:y===fin?dark:n===9?'#2672a0':shadow);
if(y<2&&i<span-1)put(B+x,base+y,1,deep);
}
}
if(n===8||n===9)for(let i=L-15;i<L-2;i+=3)for(const s of sides)
path([[B+i,s*round(H*form(i/L)),0],[B+i+1,s*(round(H*form(i/L))+2),0]],.89,sun);
for(const s of sides){
part(s<0?'finL':'finR',B+round(.29*L),-1,s*round(W*.82));
const wing=n===12||n===15,span=wing?(n===15?23:19):n===16?11:6;
for(let i=0;i<=span;i++){
const u=i/span,r=wing?round((1-u)*(n===15?13:8)):round(3*(1-u));
for(let j=-r;j<=r;j++){
const x=round(i*(wing?.83:1.42))+j;
const y=round(-u*(n===15?2:4)+.5*j);
const c=n===15&&(i+j+20)%6===0&&j%3===0?white:j===-r?deep:(j+21)%3?color:light;
put(x,y,i*s,c);
if(wing)put(x,y-1,i*s,shadow);
}
}
}
part('tail',B+L-1,bend(L),0);
if(n===15){
path([[-1,0,0,2],[12,1,0,1.6],[23,0,0,1],[29,2,0,.5]],1,deep);
}else{
const span=n===10?7:eel?10:14;
for(let i=-2;i<=span;i++){
const u=max(0,i/span),rise=n===16?14:eel?4:n===10?6:10;
const r=round(2+(rise-2)*u);
const cut=n===5||n===10||eel?0:round(max(0,u-.5)*2*r*.87);
for(let y=-r;y<=r;y++){
if(abs(y)<cut||n===16&&y<-6||eel&&abs(y)>4*(1-u)+1)continue;
const c=abs(y)===r?deep:abs(y)===r-1?light:(i+abs(y))%4?tail:shadow;
put(i,y,0,c);if(i<4)for(const s of sides)put(i,y,s,c);
}
}
}
}
if(n<=16)fish();
else other();
const pieces=[];
for(const [key,cells] of a.pieces){
const pos=joints.get(key).map((v,i)=>v-socket[i]);
const shape=DeckOfficers.stackGeometry(cells);
pieces.push({key,pos,shape});
}
return pieces;
function other(){


const loop=(x,y,z)=>{
for(let i=0;i<32;i++)put(x+2*sin(i*PI/16),y+2*cos(i*PI/16),z,i<16?sun:amber);
};
if(n===17||n===18){
const lobster=n===17;
oval(0,-10,0,lobster?9:15,8,8,shadow);
oval(0,-9,1,lobster?8:14,7,8,color);
for(let x=-8;x<=8;x+=4)spot(x,-8+round(abs(x)*.25),8,foam);
for(const s of sides){
oval(4*s,-2,3,2.5,2.7,2.5,deep);oval(4*s,-2,5,1.72,2,1.57,ink);put(4*s,-1,7,pearl);
for(let i=0;i<4;i++){
const y=-9-3*i;
path([[s*(lobster?6:9),y+2,0,2],[s*(lobster?13:18),y+1,0,1.65],
[s*(lobster?16:21),y-4,1,1],[s*(lobster?14:19),y-6,2,.68]],1.22,shadow);
put(s*(lobster?13:18),y+1,1,light);
}
if(lobster)path([[2*s,-3,1],[8*s,2,0],[18*s,6,0],[25*s,5,0]],.86,light);
}
if(lobster){
for(let i=0;i<6;i++){
oval(0,-16-3*i,0,9-i,3,7-.7*i,deep);
oval(0,-17-3*i,1,9-i,3,7-.7*i,color);
}
for(let x=-1;x<=1;x++)oval(5*x,-36+abs(x),0,4.8,5,2.5,light);
}
for(const s of sides){
part(s===1?'clawR':'clawL',s*(lobster?7:12),-9,0);
path([[0,0,0,2],[7*s,-1,1,2.8],[10*s,5,2,2.6]],2.3,deep);
oval(s*11,7,2,5,6,4,color);
path([[14*s,8,2,2.4],[15*s,14,1,2],[13*s,17,1,.9]],1.6,light);
path([[9*s,8,2,2.4],[9*s,12,1,2],[10*s,15,1,1]],1.7,shadow);
spot(s*11,10,5,foam);
}
}else if(n===19||n===20){
const squid=n===20,h=squid?25:17;
if(squid){
for(let i=0;i<h;i++){
const r=min(8,1+i*.58);
oval(0,-i,0,r,1.34,r*.75,i<7?light:color);
if(i>2&&i<16)box(0,-i,0,13-abs(i-9),0,1,shadow);
}
}else oval(0,-9,0,11,10,9,color);
oval(0,-h,0,8,6,7,shadow);
for(const s of sides){
oval(4*s,-h+1,6,3,3.4,2.1,white);oval(4*s,-h+1,8,1.6,2.55,1.34,ink);put(4*s,-h+2,9,pearl);
}
for(let i=0;i<8;i++){
const q=i*PI/4,u=sin(q),v=cos(q);
part('arm'+i,round(4*u),-h-4,round(4*v));
const len=squid?i%3===0?21:13:14;
for(let j=0;j<=len;j++){
const x=round((squid?.31:.81)*u*j+1.6*sin(.52*j+i));
const z=round((squid?.29:.7)*v*j);
const y=-j+(!squid&&j>8?round((j-8)**2*.25):0);
oval(x,y,z,2.16-j*.06,1.5,2.14-j*.055,j%4===0?foam:color);
if(j%3===1)put(x,y-1,z+1,white);
}
}
}else if(n===21){
path([[1,-7,0,5],[5,-14,0,4],[2,-20,0,7],[-2,-24,0,5],[4,-28,0,3],
[7,-34,0,2],[2,-39,0,2],[-5,-37,0,1.7],[-6,-32,0,1.4],[-2,-31,0,.9],[-1,-34,0,.86]],2.3,shadow);
oval(0,-8,0,7,5,4.5,color);oval(-1,-20,2,5,7,5,light);
path([[-5,-9,0],[-12,-12,0]],1.9,color);oval(-12,-12,0,1.9,2.1,2.2,deep);
for(let i=0;i<3;i++)path([[-3+3*i,-6,0],[-5+i*5,i%2?0:-2,0]],1.25,sun);
for(let j=0;j<5;j++)path([[4,-13-j*2,0],[10+sin(j)*2,-13-j*2,0]],.95,amber);
eyes(-3,-7,4,1.43);
}else if(n===22){
for(let j=0;j<5;j++){
const q=j*2*PI/5;
for(let i=0;i<=19;i++){
const x=round(sin(q)*i),y=round(cos(q)*i-19),r=6.5-.29*i;
oval(x,y,0,r,r,r*.64,i%3?color:shadow);
if(i%3===0)put(x,y,round(r*.65),white);
}
}
oval(0,-19,3,4,4,1.8,light);
}else if(n===23){
for(let j=-5;j<=5;j++){
const q=.21*j;
path([[0,-24,0,1.45],[16*sin(q),-24+16*cos(q),-4,4],
[24*sin(q),-24+24*cos(q),0,2]],2.8,j%2?light:color);
}
oval(0,-17,4,6.4,6.4,6.4,'#d9dced');oval(-1,-16,6,5,5,5,'#fff6db');
spot(-3,-14,11,'#ffffff');
}else if(n===24){
for(let i=0;i<105;i++){
const q=.112*i,r=i*.112,w=1.8+.048*i;
oval(round(sin(q)*r),-15+round(cos(q)*r),round(6-.092*i),w,w,w,i%5===0?shadow:i%5===1?foam:color);
}
oval(-10,-9,-2,5,9,5,light);oval(-10,-9,2,3.7,6,2,deep);
}else if(n===25){
for(let y=-35;y<=0;y++){
const r=y>-8?3.5:y>-15?min(8,3+.8*(-8-y)):y===-35?7:8;
for(let x=-floor(r);x<=r;x++)for(let z=-floor(r);z<=floor(r);z++){
if(hypot(x,z)>r)continue;
const label=y<=-18&&y>=-28&&z>4;
put(x,y,z,y>=-2?amber:y===-4||y===-5?sun:label?pearl:
x===-4&&z>0?foam:z<0?deep:color);
}
}
for(let y=-21;y>=-26;y-=2)box(0,y,8,3,0,0,amber);
}else if(n===26){
for(let y=-26;y<=0;y++){
const r=y>-4?8:6+round(cos(.24*y));
oval(0,y,0,r,1,r*.81,y>-3?deep:y%6===0?shadow:color,3);
}
oval(-6,-24,0,13,6,7,shadow,3);box(-6,-30,0,13,1,7,dark);box(1,-32,0,6,1,7,dark);
for(let i=0;i<4;i++)path([[-4,-7-i*3,5],[1,-9-i*3,7]],1,light);
box(0,-18,7,3,2,0,sun);box(0,-18,7,2,1,0,dark);
}else if(n===27||n===30){
const treasure=n===30;
loop(0,-2,0);
for(let y=-27;y<=-5;y++){
const w=treasure&&y>-13?max(4,round(sqrt(100-(y+13)**2))):10;
box(0,y,0,17,0,w,treasure?y%4===0?'#572623':'#963e28':y%5===0?deep:color);
for(const s of sides)box(s*12,y,0,1,0,w+1,treasure?sun:ink);
}
for(const y of [-26,-14,-6])box(0,y,0,18,0,y===-6&&treasure?8:11,treasure?amber:shadow);
if(!treasure)path([[-12,-25,11],[12,-7,11]],1.52,light);
box(0,-14,11,3,4,1,sun);box(0,-14,13,0,2,0,ink);put(1,-13,13,ink);
for(const x of [-12,12])for(const y of [-24,-16,-8])put(x,y,12,pearl);
}else if(n===28){
loop(0,-2,0);
for(let x=-15;x<=15;x++)for(let y=-15;y<=15;y++){
const r=hypot(x,y);if(r>15)continue;
const mark=r>10&&abs(sin(12*Math.atan2(y,x)))<.38;
box(x,y-18,0,0,0,r>12?3:2,r>14?amber:r>12?sun:mark?ink:pearl);
}
path([[-7,-23,3],[0,-18,3,2],[7,-13,3]],1.2,deep);
path([[0,-18,4,2],[7,-13,4]],1.2,'#d9422e');
oval(0,-18,4,2.2,2.2,1.5,sun);
}else{
path([[0,-35,0,4],[2,-17,0,3],[0,-8,1,2],[0,0,0,1.5]],3,shadow);
for(const s of sides)for(let i=0;i<3;i++){
const y=-31+9*i,x=s*(15-i*3);
path([[1,y,0,3],[x,y+4,s*3,2.4],[x+s,y+12,s*3,1.3]],2,color);
path([[x,y+5,s*3],[x+5*s,y+8,s*3],[x+6*s,y+12,s*3]],1.46,light);
oval(x+s,y+12,s*3,2,2,2,foam);
}
}
}
}
function create(parent,d){
if(!cache.has(d.id))cache.set(d.id,sculpt(d));
const root=StackShip.group(parent),parts={};
root.name=d.name;root.userData.catchId=d.id;
for(const {key,pos,shape} of cache.get(d.id)){
const piece=parts[key]=new T.Mesh(shape,material);
piece.name=d.name+' · '+key;piece.position.fromArray(pos);root.add(piece);
}
function play(time,force=1){
const wave=sin(time*8.6)*force;
if(parts.tail)parts.tail.rotation.y=.57*wave;
if(parts.finL){
const lift=sin(time*6.4)*.32*force;
parts.finL.rotation.x=lift;parts.finR.rotation.x=-lift;
}
if(parts.clawL){parts.clawL.rotation.z=wave*.2;parts.clawR.rotation.z=-wave*.2}
if(parts.arm0)for(let i=0;i<8;i++)parts['arm'+i].rotation.z=sin(time*4+i)*.34*force;
}
return {root,parts,play};
}
return {create};
})();

;
/* One rig for the captain and the hands fishing off either rail. The grip,
   spool, line guides, hook and the catch all use the angler's local axes. */
window.DeckAngling=(()=>{
'use strict';
const T=THREE,{sin,cos,max,min,PI}=Math;
const ease=x=>{x=min(1,max(0,x));return x*x*(3-2*x)};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function create(parent,captain=false){
const root=StackShip.group(parent);
root.name=captain?'Captain tackle':'Crew tackle';
const make=(key,name)=>DeckProps.make(root,key,name);
const grip=make('rodHandle','Fishing pole');
const crank=DeckProps.make(grip,'crank','Reel crank');
crank.position.set(-3.2,-.6,0);
const cane=Array.from({length:7},(_,i)=>make('cane'+i,'Cane joint '+i));
const bobber=make('float',captain?'Fishing float':'Crew float'),hook=make('hook','Fish hook');
const geo=new T.BufferGeometry().setFromPoints(Array.from({length:18},()=>V()));
const line=new T.Line(geo,new T.LineBasicMaterial({color:0xffe9b8}));
line.name='Fishing line';root.add(line);
const ring=new T.Mesh(new T.RingGeometry(4,4.8,32),new T.MeshBasicMaterial({
color:0xa6e5e5,transparent:true,opacity:.7,side:T.DoubleSide,depthWrite:false}));
ring.rotation.x=-PI/2;root.add(ring);
let specimen;
function catchFor(d){
if(specimen?.root.userData.catchId===d.id)return;
if(specimen)root.remove(specimen.root);
specimen=DeckCatchArt.create(root,d);
}
function draw(m,id,motion,clock,f,lift){
const {phase,age}=f,d=DeckAdventure.species.find(q=>q.id===f.catch.id);
catchFor(d);
const n=Number(d.id.slice(-2)),fish=n<=16,bite=phase==='bite',fight=phase==='fight',land=phase==='landed';
const cast=ease(age/1.5),raise=ease(lift/.62),inboard=ease((lift-.48)/.52);
const hooked=fight?ease(f.progress/.06):land?1-raise:0;
const wave=sin(2.4*clock+id),load=hooked*f.tension+.32*raise;


const station=m.root.position,shoulder=m.officer.shoulder||11.35;
const rail=StackShip.slice(0).beam(station.x)-Math.abs(station.z)-2;
const distanceToRail=rail-10.66;
const top=StackShip.railHeight(station.x)+6.35;
const clearance=station.x<80?0:Math.atan2(top-shoulder+.56,max(1,distanceToRail))+.09;
const pitch=1.23-(1.23-max(.29,clearance))*cast*(1-raise)-.06*raise+
.29*load+.018*wave+.04*hooked*sin(7*clock);
const yaw=(.028+.061*hooked)*wave*(1-raise);
const o=m.officer;
DeckPoses.bend(m,.105+.047*load-.08*raise);
o.carry=true;
grip.position.set(1.70,shoulder-.56+.62*raise+.29*load,6.22+.34*(o.clearance||0)-.11*raise+.05*load);
grip.rotation.set(-pitch,yaw,0,'YXZ');


crank.rotation.x=-12*PI*f.progress;
const knob=V(-.74,.6,0).applyQuaternion(crank.quaternion).add(crank.position)
.applyQuaternion(grip.quaternion).add(grip.position);
const steer=o.grip||o.reach;
steer(1,grip.position);steer(-1,knob);


const tip=V(0,0,4.9).applyQuaternion(grip.quaternion).add(grip.position);
const attr=geo.attributes.position;
let k=0;
function mark(v){attr.setXYZ(k++,v.x,v.y,v.z)}
mark(V(-2,.5,0).applyQuaternion(grip.quaternion).add(grip.position));
mark(V(0,.83,4.1).applyQuaternion(grip.quaternion).add(grip.position));
const flex=.18+.82*load+(bite?.23*Math.abs(wave):0)+.14*sin(PI*cast);
for(let i=0;i<cane.length;i++){
const piece=cane[i],q=(i+1)/7;
piece.position.copy(tip);
piece.rotation.set(-pitch+flex*q*q,yaw*(1+q*.45),0,'YXZ');
if(i%2===0)mark(V(0,(roundRadius(i)+3)*.16,5.84).applyQuaternion(piece.quaternion).add(tip));
tip.add(V(0,0,6.08).applyQuaternion(piece.quaternion));
}
tip.copy(V().fromBufferAttribute(attr,k-1));
const distance=captain?97:76;


const x=(1.6+9.4*hooked)*wave*(1-raise)+raise*(-6.5+1.7*sin(clock*3));
const far=distance-(fight||land?18*f.progress:0);
const landing=max(21,min(24,rail));
const z=far*(1-inboard)+landing*inboard;
root.updateWorldMatrix(true,false);
function seaY(x,z){
const w=root.localToWorld(V(x,0,z));
w.y=DeckWaves.surface(motion.state,w.x,w.z);
return root.worldToLocal(w).y;
}
const surface=seaY(x,z);
const end=V(x,surface,z),tug=.55+1.28*sin(clock*8);
if(bite)end.y+=-.68+.71*sin(clock*16);
else if(fight)end.y+=tug;


else if(land)end.y=(surface+tug)*(1-raise)+raise*(43-1.5*inboard+.56*wave);
else end.y+=.28*sin(clock*3);
if(cast<1){
end.lerpVectors(tip,end,cast);
end.y+=35*sin(PI*cast)-4*(1-cast);
}
hook.position.copy(end);hook.visible=phase!=='escaped';
const reached=cast>=1&&!land&&!fight;


const float=bobber.position.copy(end);
const spacing=Math.min(4.75,tip.distanceTo(end)*.66);
const along=end.clone().lerp(tip,spacing/Math.max(1,tip.distanceTo(end)));
const follow=cast<1?1-ease((cast-.9)/.1):fight?hooked:land?1:0;
float.z-=spacing;
float.y+=.48;
float.lerp(along,follow);
bobber.visible=!land||lift<.27;
bobber.rotation.z=wave*(bite?.47:.13);
ring.position.set(float.x,surface+.8,float.z);
ring.scale.setScalar(1+(fight?.4:.1)*sin(clock*7));ring.visible=cast>=1&&raise<.12;
const start=tip.clone(),sag=(1-load)*min(4,tip.distanceTo(float)*.09);
for(let i=1;i<=10;i++){
const u=i/10,p=tip.lerpVectors(start,float,u);
p.y-=sag*4*u*(1-u);mark(p);
}
mark(end.clone().add(V(0,1.36,0)));mark(end);
attr.needsUpdate=true;geo.computeBoundingSphere();
const model=specimen.root;
model.visible=age>=1.5&&phase!=='escaped';
const cm=f.catch.cm,scale=.27*min(1.37,.75+cm/128);
model.scale.setScalar(scale);
model.position.copy(end);
if(reached&&phase==='waiting'){
const approach=1-ease((age-1.5)/(captain?2:11.6));
model.position.x+=13*approach;model.position.z+=4*approach*wave;
model.position.y-=.55*approach;
}
if(fish){
const hang=raise*((n===9?1.12:1.35)+.08*sin(clock*4));
const roll=n===15?1.08:n===16?.74:.13*wave;

const turn=n===9?.32:-.51;
model.rotation.set(roll*raise,.24*wave+turn*raise,-hang+.065*sin(clock*5),'YZX');
}else model.rotation.set(.1*wave,.36*wave,(1-raise)*.07+raise*.16*sin(clock*4));
specimen.play(clock,fight?1.3:land?.56:.84);
}
return {root,draw,get specimen(){return specimen?.root}};
}
const roundRadius=i=>Math.round(4.16-i*.46);
function crew(kit,m,id,motion,clock,t){
const pool=[0,1,2,3,4,7,10,13],d=DeckAdventure.species[pool[id%pool.length]];
const phase=t<1.5?'cast':t<13.1?'waiting':t<14?'bite':t<16?'fight':'landed';
const f={age:t,phase,catch:{id:d.id,cm:d.minCm+.4*(d.maxCm-d.minCm)},
tension:.55+.23*sin(clock*5),progress:ease((t-14)/2),reeling:t>=14&&t<16};
const rig=kit.angling??=create(kit.root);
rig.root.visible=true;rig.draw(m,id,motion,clock,f,ease((t-16)/1.65));
}
return {create,crew};
})();

;
/* Hand-cut portrait details. All measurements share the bridge crew's
   64-slice workspace and the same foot, hip and shoulder pivots. */
window.DeckCrewArt=(()=>{
'use strict';
const {volume}=DeckOfficerShapes;
const {abs,sin,cos,max,min,round,ceil,floor,sqrt,PI}=Math;
const tau=PI*2,sides=[-1,1];
const ramp=s=>s.split(' ').map(t=>'#'+t);
const hair=ramp('14121c 221a24 372632 534047 865d50 b47b57');
const bob=ramp('2d1b23 52352d 946448 c2966c eace9b fff0c6');
const citrus=ramp('732319 a73512 d84b13 fc7215 ffab24 ffe47c');
const leaf=ramp('283623 40532b 677634 98a832 d5cd4b ffee8d');
const jade=ramp('111927 192a33 224046 376064 478386 69abad');
const plum=ramp('2d1524 4d2031 732c44 99405c bd6473 f3a282');
const navy=ramp('100f1d 191a2c 25273d 33354a 4c4e61 706775');
const ivory=ramp('593e3a 9d674f cd9670 e9bd91 f6dbac fff2cc');
const skin=ramp('893333 c45935 e7854d f9aa69 ffc789 ffdba0');
const rouge=ramp('882b2d c44537 ef6850 f9885b fda471');
const tan=ramp('672523 99422a c36a41 e58d58 f9b577 ffca8b');
const clamp=(n,a,b)=>max(a,min(n,b));
const mix=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);
const offset=(a,x,y,z)=>[a[0]+x,a[1]+y,a[2]+z];
const fit=(p,r)=>[p[0],p[1],p[2],r];


function lock(m,pts,palette=hair,shade=1,edge=[0,0,1],shine=3){
m.line(pts,palette[shade],1);
const [ox,oy,oz]=edge;
const ridge=pts.slice(0,-1).map(([x,y,z,r=1],i)=>[x+(r-.14)*ox,y+(r-.14)*oy,z+(r-.14)*oz,i===1?.87:.52]);
m.line(ridge,palette[shine],.66);
if(ridge.length>3&&shine<4)m.line(ridge.slice(1,3).map(([x,y,z])=>[x+.84*oz,y,z-.84*ox]),palette[2],.63);
}
function boots(m,s){
const {use,loft,belt,ink,g,put,line,at}=m,juzi=s.id===12;
for(const q of sides){
use(q<0?'legL':'legR');
const x=q*(juzi?4.69:4.37),toe=q*.98;
loft([[0,2.91,4.68,x+.52*q,toe+1.33],[1,2.97,4.85,x+.55*q,toe+1.44],
[2,2.79,4.53,x+.44*q,toe+1.22],[3,2.53,4.11,x+.31*q,toe+.93],
[4,2.33,3.12,x,toe],[5,2.62,3.42,x,toe],[6,2.73,3.55,x,toe],
[7,2.42,2.9,x*.97,toe],[9,2.63,3.17,x*.91,toe*.74],
[11,2.71,3.34,x*.88,toe*.59],[16,3.16,3.66,3.45*q,.16],[19,3.27,3.92,3.32*q,0]],
3.26,(i,y,z,u,v,front,back)=>{
if(y===0)return ink;
if(y===1||y===4||y===7)return belt[abs(u)>.6?0:1];
if(y===5||y===6)return belt[front&&u*q>.2?3:back?0:2];
if(y<5)return belt[abs(u)>.82||back?0:front&&u<.23?2:1];
if(y<10)return ivory[abs(u)>.78||back?1:y===8?4:3];
return navy[abs(u)>.8||back?1:front&&u<.3?3:2];
});
line([[x+q*2.3,5,toe+1],[x+q*1.9,5,toe+2.63],[x+q,5,toe+3.52]],belt[4],.54);
put(x+q*2.25,5,toe+2.75,g[3]);put(x+q*2.12,6,toe+2.74,g[2]);
line([[x-1.07,2,toe+5.71],[x+.38,2,toe+5.8]],belt[3],.52);
}
use('body');
at(0,17,-.15,6.69,2.32,5.12,navy[1],3.44);
}
function skirt(m){
const {use,put}=m;
use('skirt');


for(let i=0;i<212;i++){
const a=tau*i/212,dir=sin(a);
const low=6+round(-dir*1.08+.47*sin(3*a)+.36*cos(9*a));
for(let y=low;y<=19;y++){
const t=(19-y)/14,phi=a+sin(t*1.38)*.087;
const fold=sin(16*a+t*.35+.66*sin(3*a)),rim=y-low;
const width=6.87+8.19*t+1.36*t*t;
const r=width+(.3+.82*t)*fold,z=6.02+5.27*t+(.25+.71*t)*fold;
const dx=sin(phi),dz=cos(phi),x0=dx*r-1.44*t*t,z0=dz*z-1.23*t;
const shade=fold<-.62?1:fold<-.14?2:fold<.73?3:4;
const color=rim===0?navy[1]:rim===1||rim===3?['#704320','#b78038','#cd893b','#dfac59','#f2c575'][shade]:
rim===2?jade[clamp(shade,1,4)]:navy[shade];
for(const d of [1.78,1.24,.62,0])put(x0-d*dx,y,z0-d*dz,d>1.5?navy[0]:color);
}
}
use('body');
}
function waistcoat(m,s){
const {at,put,line,loft,front,face,stud,belt,g}=m,{S,id}=s,juzi=id===12;
const vest=juzi?jade:plum;
const Y=juzi?19:18;

loft([[Y-2,7.07,5.53,0,0],[Y+.1,7.56,6.27,0,0],[Y+2,6.94,6,0,.04],
[S-5,7.83,6.72,.08,.14],[S-1,8.25,6.5,.14,.03],[S+1,7.2,5.52,.19,-.15],
[S+2,5.2,4.37,.08,-.35]],3.1,(x,y,z,u,v,fr,be)=>{
const spread=1.72+(y-Y)/(S-Y)*1.26,dx=x-.36+.43*cos(y*.55);
if(v>.28&&abs(dx)<spread){
if(y>S-2&&abs(dx)<1+(y-S)*.68)return skin[2];
return ivory[abs(dx)>spread-.77?2:dx>0?3:4];
}
if(v>.17&&abs(dx)<spread+1.07)return g[fr?3:1];
if(be&&y===S-4-round(1.91*(1-abs(u))))return vest[3];
if(y===Y+1)return g[2];
return vest[be||abs(u)>.82?1:fr&&u<-.25?3:2];
});
at(0,S+2,-.22,3.25,3.8,3.32,skin[2],2.53);
for(const side of sides){
const x=side*6.47;
line([[x,S+1,1.7,1.53],[side*4.42,S+2,3.68,1.35],[side*2.28,S-1,6.55,1.03],[side*.97,S-3,7.03,.55]],ivory[5]);
line([[side*4.52,S+1,3.45],[side*3.39,S+.1,6.2],[side*2.1,S-3,7.1]],ivory[2]);
line([[side*7,Y+2,2.48],[side*6.39,Y+1,4.7],[side*3.38,Y+1,5.9]],g[2],.63);
}
for(const y of [Y+3,Y+6,Y+9]){
stud(-4,y,face(-4,y),.78);
front(1,y,g[2],1);
}

for(let n=0;n<95;n++){
const a=tau*n/95,x=sin(a)*7.34,z=cos(a)*6.47;
for(let j=-1;j<=1;j++)for(const r of [.87,.96,1.04])put(x*r,Y-1+j+x*.122,z*r,
juzi?belt[j===1?3:j===0?2:1]:jade[j===1?4:j===0?3:1]);
}
const y=Y-.67;
for(let i=-2;i<=2;i++){
put(2+i,y+1.36,7,g[3]);put(2+i,y-1.36,7,g[2]);
if(abs(i)<2)put(2+i,y,7,belt[1]);
for(const q of sides)put(2+q*2,y+i*.62,7,g[q===-1?3:2]);
}
put(1,y,8,g[4]);put(2,y,8,g[3]);
if(!juzi){
for(const q of sides)line([[q*5,S+1,2],[q*3,S-2,6.86],[0,S-5,7.42]],belt[2],.72);
stud(0,S-5,7.03,1.53,true);put(0,S-6,8,g[1]);
return;
}

for(let i=0;i<16;i++){
const t=i*PI/8;put(-4+1.22*cos(t),17+1.1*sin(t),7.23,g[i<8?3:2]);
}
for(let i=-1;i<=1;i++){
line([[-4+i,16.17,7.5],[-4+1.48*i,13.71-.54*i,9.37]],g[i?2:3],.63);
put(-3.55+1.56*i,14-i*.54,9.77,g[3]);
}



for(const q of sides){
for(let n=0;n<5;n++){
const x=q*(4-n),y=S+1-round(n*.61);
for(let j=-1;j<=0;j++)front(x,y+j,citrus[j?2:3],1);
}
}
at(-.33,S-1.66,8.08,1.44,1.36,1.18,citrus[2],2.65);
put(-1,S-1,9,citrus[4]);put(0,S-2,9,citrus[3]);
line([[0,S-2,8.12,1.08],[-1,S-3.12,8.09,1.14],[-2.23,S-4.62,7.73,.52]],citrus[3]);
line([[.51,S-2,8.18,1],[1.68,S-3.88,7.89,.57]],citrus[2]);
}
function smile(m,s){
const {use,loft,at,put,line,front,g,ink}=m;
const {S,R,id}=s,J=S+3,Y=J+8,B=Y+5,D=8.74,juzi=id===12;
use('head');
loft([[J,R*.38,D*.55,0,1.5],[J+1,R*.62,D*.73,0,1.26],
[J+4,R*.91,D*.92,0,.75],[Y,R,D,0,.3],[B,R*.97,D*.99,0,-.43],
[B+5,R*.81,D*.82,0,-1],[B+7,R*.44,D*.51,0,-.63]],2.74,
(x,y,z,u,v,fr,back)=>{
if(v<-.28||abs(u)>.975||y>B+3)return hair[0];
if(y===J||abs(u)>.81||v<.42)return skin[1];
if(abs(u)>.66||y===J+1)return skin[2];
return skin[x<2?3:4];
});
for(const q of sides){
at(q*R,Y-2,2.51,1.43,2.05,1.52,skin[2]);
at(q*(R+.3),Y-1.85,3.54,1.1,1.29,.72,skin[1]);
put(q*R,Y-2,4,skin[4]);

if(q<0||!juzi)for(let n=0;n<19;n++){
const t=tau*n/19;
put(q*(R+.45)+1.16*cos(t),Y-5+sin(t)*1.71,4.84,g[n<8?2:3]);
}
}
if(juzi)waves(m,s,J,Y,B);
else bobbed(m,s,J,Y,B);


const paint=(x,y,color,h=0)=>front(x,y,color,h);
for(const q of sides){
const X=q*4;
const iris=juzi?'#713625':'#2f76cb',light=juzi?'#cd7732':'#72e5ff';


for(let j=-2;j<=2;j++){
const x=X+q*j,arch=Y+1+(abs(j)<2?1:0);
paint(x,arch,ink);
paint(x,arch-1,ivory[5]);
paint(x,Y,ivory[5]);
paint(x,Y-1,abs(j)<2?iris:skin[2]);
}
for(const dx of [-1,0,1]){
paint(X+dx,Y+1,hair[0]);paint(X+dx,Y,dx===0?hair[0]:iris);
}
paint(X-1,Y+1,'#fff9e6');paint(X,Y-1,light);paint(X+1,Y,iris);
paint(X+3*q,Y+2,hair[1]);paint(X+2*q,Y+2,hair[0]);
if(juzi)paint(X+2*q,Y-1,skin[3]);
else paint(X,Y-2,iris);
for(let n=-2;n<=2;n++)paint(X+n*q,Y+4+(abs(n)<2?1:0)-(q===1&&juzi?1:0),hair[2]);
for(const [x,y] of [[5,-2],[6,-2],[7,-2],[6,-3],[5,-3]])paint(q*x,Y+y,rouge[3]);
if(juzi)for(const [x,y] of [[3,-2],[6,-3],[7,-2]])paint(q*x,Y+y,'#bf5834');
}
paint(0,Y-2,skin[3],1);paint(-1,Y-2,skin[4]);paint(0,Y-3,skin[2]);
if(juzi){

for(let x=-2;x<=2;x++)paint(x,J+3+(abs(x)===2?1:0),abs(x)===2?'#b65236':'#91352b');
paint(0,J+2,'#ed7852');
}else{
for(const [x,y] of [[-3,1],[-2,0],[-1,0],[0,1],[1,0],[2,0],[3,1]])paint(x,J+3+y,'#53202a',1);
}
}
function waves(m,s,J,Y,B){
const {at,line,put}=m,{R}=s;
at(0,Y+2,-4.2,11.8,11.36,8.96,hair[0],2.53);
at(-.3,B+2.15,-.83,11.08,8.31,10.31,hair[1],2.34);


for(let i=0;i<=17;i++){
const a=PI*i/17,x=10.56*cos(a),z=-9.47*sin(a),q=cos(a),w=sin(2.17*i);
const y=J-7.55+2.23*w;
lock(m,[[x*.52,B+8,z*.71,2.22],[x*.93,B+3,z-1.25,2.56],
[x*1.16+.58*w,Y+1,z*1.15-1.57,2.09],[x*1.24-1.38+w,J+2,z*1.32-.66,2.33],
[x*1.33-3.71,J-2.4,z*1.31+1.37*w,2.15],[x*1.27-3.6+w,y+2,z*1.31+1.4,1.49],
[x*1.35-6.62+w,y,z*1.21+.47,.42]],hair,i%3?1:0,[q,0,-sin(a)],i%4===2?4:2);
}

for(const q of sides){
lock(m,[[0,B+7.86,4.29,2.27],[q*4,B+6,7.41,2.48],[q*7,B+2,7.45,2.17],
[q*9,Y+2,7.02,1.79],[q*9,Y-1,6.04,1.39],[q*7,Y-4,6.52,.47]],hair,1,[.31*q,0,.91],3);
lock(m,[[q*4,B+7,4.66,2.17],[q*8.1,B+4.18,5.91,2.25],[q*11,B,5.08,1.91],
[q*14,B-2,4.91,1.31],[q*15,B-1,4.31,.47]],hair,2,[.26*q,.14,.9],4);
lock(m,[[q*8.27,B+1,3.35,2.1],[q*11.2,Y,1.6,2.13],[q*12.19,J+2,2.8,2.28],
[q*9.77,J,5.91,2.42],[q*8.57,J-3.29,7.48,1.98],[q*9.72,J-6.5,7.69,1.88],
[q*8.5,J-9.29,7.31,1.21],[q*6.54,J-10.23,7.52,.45]],hair,1,[q*.4,0,.87],3);
lock(m,[[q*9.8,Y-1,.82,1.66],[q*10.1,J+1.52,2.3,1.88],[q*8.33,J-1,5.52,1.63],
[q*6.91,J-4.42,7.43,1.37],[q*6.59,J-6.42,7.21,1.21],[q*8,J-8.4,7.67,.35]],hair,1,[0,0,.95],2);
}
lock(m,[[0,B+7,6,1.77],[-1,B+4,8.75,1.56],[0,B+1,9,1.21],[2,B-1,9.21,.48]],hair,1,[0,0,.99],3);
lock(m,[[0,B+7,5,1.62],[2,B+5,8.32,1.16],[2,B+3,8.77,.9],[1,B+1,9.23,.54]],hair,1,[0,0,1],2);
line([[-1,B+8,1,1.1],[1,B+11,2,1],[0,B+13,2,.6],[-2,B+13,2,.45]],hair[2]);
for(const d of [0,1]){
line([[-6,B+6-d*8,3,1.45],[-11,B+2-d*7,4,1.57],[-17,B+1-d*6,4,.97],[-19,B+3-d*6,3,.52]],hair[2]);
}

const x=8,y=B+5,z=6.58;
at(x,y,z,3.58,3.54,3.29,citrus[1]);
at(x-.18,y+.33,z+.39,3.37,3.31,3.07,citrus[2]);
at(x-.55,y+.66,z+.92,2.79,2.74,2.79,citrus[3]);
at(x-1.06,y+.94,z+1.84,1.82,1.79,1.97,citrus[4]);
put(x-1,y+1,z+4,ivory[5]);put(x+1,y-1,z+3,citrus[4]);
line([[x,y+3,z],[x-.49,y+4.52,z]],leaf[1],.83);
for(const q of sides){
const mid=q<0?[5,y+6.1,z+.45]:[11.3,y+4.43,z-.21];
const tip=q<0?[2.72,y+9.46,z-.47]:[15.5,y+2.65,z-.85];
line([[x,y+3.83,z,1.08],[...mid,1.46],[...tip,.47]],leaf[2]);
line([[x,y+4.08,z+.61],offset(mid,0,.62,1.21),tip],leaf[4],.79);
}
}
function bobbed(m,s,J,Y,B){
const {at,line,put,box,g}=m;
at(0,Y+2,-4.7,11.1,9.66,8.41,bob[1],2.79);
for(let i=0;i<18;i++){
const a=PI*i/17,q=cos(a),x=q*10.26,z=-11.06*sin(a)-1.28,y=J+1.93+.66*sin(i*4.23);
line([[x*.89,B+3,z*.86,2.03],[x,B,z,1.83],[x*1.07,Y,z-.35,1.7]],bob[i%2?4:3]);
lock(m,[[x*1.05,Y,z,1.8],[x*1.01,Y-3,z-.27,1.66],[x*.96,y+.76,z+.21,1.52],[x*.87,y,z+.56,.56]],bob,1,[q,0,-sin(a)],2);
}
for(const q of sides){
lock(m,[[q*7.86,B+3,5.8,2.31],[q*9.21,B,6.31,2.12],[q*10.16,Y,5.32,1.95],[q*9.92,Y-2,5.16,1.62],[q*8.52,Y-4,5.76,.72]],bob,4,[0,.1,.99],5);
line([[q*10,Y,6.7,1.28],[q*10,Y-2,6.12,1.71],[q*8.55,Y-4,6.72,1.05],[q*7.35,Y-4.3,6.88,.44]],bob[1]);
}
for(let x=-9;x<=9;x++){
const y0=Y+4+round(.38*sin(2*x)-abs(x)/9);
for(let y=y0;y<=B+5;y++){
const shade=clamp(y-y0+(x%5===1?1:0),0,5);
const z=9.25-x*x*.043-max(0,y-B-1)*.34;
at(x,y,z,.82,.84,1.52,bob[shade]);
}
}

at(0,B+6,-.53,12.11,7.77,11.46,navy[1],2.5);
for(let i=0;i<90;i++){
const a=tau*i/90,x=sin(a),z=cos(a),y=B+3+round(x*.58);
line([[12.06*x,y,11.48*z-.44],[12.21*x,y+1,11.61*z-.46]],navy[3],.9);
put(12.25*x,y-1,11.55*z-.38,navy[0]);put(12.51*x,y,11.83*z-.33,i%4===0?g[2]:navy[2]);
}
for(const q of sides){
for(let y=0;y<9;y++){
const w=4.53-y*.48,x=q*(7.45+y*.52);
box(x,B+8+y,.24,w,.49,3.46-y*.33,navy[0]);
box(x,B+8+y,.82,w*.82,.49,3.08-y*.33,navy[2]);
if(y<7)box(x,B+8+y,4.12-y*.36,w*.59,.49,.58,plum[y<2?3:5]);
}
at(q*5.26,B+6,10.37,1.39,1.6,1.17,g[2]);put(q*5,B+6,12,g[4]);put(q*5,B+5,11,g[1]);
for(let t=0;t<2;t++)line([[q*7,B+5+t,10],[q*10,B+4+t*3,7]],ivory[4],.6);
}
for(const x of [-1,0,1])put(x,B+6,11,plum[5]);
put(0,B+5,11,plum[4]);
}


function sleeve(a,q,shoulder,elbow,wrist,r,col=ivory,k=skin,forearm=null){
const {path,oval}=a;
const middle=mix(shoulder,elbow,.46),fold=mix(shoulder,elbow,.87);
path([fit(shoulder,r*.95),fit(middle,r*1.27),fit(fold,r*1.02),fit(elbow,r*.77)],r,col[2]);
path([fit(offset(shoulder,.24*q,.34,.36*r),r*.76),fit(offset(middle,.2*q,.1,.32*r),r*1.06),fit(offset(fold,0,.26,.5*r),r*.73)],r,col[4]);
path([offset(shoulder,0,.43*r,.72*r),offset(middle,.64*r*q,.39*r,.83*r),offset(fold,.75*r*q,.15,.72*r)],1.01,col[5]);
for(const n of [0,1]){
const p=mix(shoulder,elbow,.38+n*.29);
path([offset(p,r*q,.35,r*.54),offset(p,.32*r*q,-.44,r*1.28),offset(p,-.44*q*r,.18,r*.99)],.77,col[n?2:3]);
}
const cuff=mix(elbow,wrist,.10),radius=r*1.14;
path([fit(fold,r*1.16),fit(elbow,r*1.11),fit(cuff,r)],r,col[3]);
path([offset(fold,-q*r*.67,.54,r*.88),offset(fold,q*.25*r,.91,r*1.12),offset(fold,q*.82*r,1.2,r*.61)],.83,col[1]);
path([offset(cuff,-q*r*.57,.34,r*.86),offset(cuff,q*.27*r,.36,r*.97),offset(cuff,.97*q*r,.28,r*.47)],1.01,col[5]);
if(forearm)forearm();
const base=mix(elbow,wrist,.21);
path([fit(base,r*.73),fit(mix(base,wrist,.41),r*.68),fit(wrist,r*.54)],r,k[2]);
path([fit(offset(base,0,.22,.29*r),r*.56),fit(offset(wrist,0,.1,.25*r),r*.43)],r,k[3]);
}
function fist(a,q,hand,k=skin,r=1.9){
const {oval,path}=a;
oval(...hand,r,r*1.24,r*.95,k[2],2.68);
oval(...offset(hand,.19*q,.12,.53*r),r*.83,r*.91,r*.56,k[3],2.36);
path([offset(hand,-q*r*.61,r*.65,r*.68),offset(hand,-q*r*.84,.1,r*.94),offset(hand,-q*r*.31,-r*.32,r*1.05)],.88,k[4]);
for(const j of [-1,0,1])path([offset(hand,q*r*.75,j,.68*r),offset(hand,-q*r*.12,j,.97*r)],.63,k[j===1?4:j===-1?2:3]);
}
function girlArms(s,pose){
const a=volume(),{path,oval,put}=a,juzi=s.id===12;
for(const q of sides){
a.use(q<0?'armL':'armR');
const sh=[s.hinge*q,s.S-.65,-.29];
if(!pose){
const e=[11.9*q,23.5,-.75],hand=[q*s.wrist,s.palm,.5];
sleeve(a,q,sh,e,offset(hand,0,1.71,-.24),3);
fist(a,q,hand,skin,1.76);
}else if(juzi&&q===1){


const elbow=[11.47,27.76,5.38],w=[5.47,33.12,10.53],p=[4.44,34,11.13];
sleeve(a,q,sh,elbow,[10.38,28.71,6.5],3.14);
a.anchors={bite:elbow,segment:elbow};
a.use('bite');
path([fit(elbow,2.11),[9.44,29.28,7.31,2.09],fit(w,1.61),fit(p,1.79)],1.71,skin[2]);
path([[11.27,28.16,6.48,1.62],[8.16,30.76,9.95,1.63],[5,33.53,11.48,1.34]],1.51,skin[3]);
oval(...p,1.92,1.72,1.48,skin[3],2.56);
path([[5.05,35,11.26],[4.08,36.44,11.5],[2.71,36.9,11.53]],.86,skin[4]);
path([[4.4,33.59,11.73],[2.88,34.95,12.13],[1.76,35.86,11.76]],.87,skin[4]);
for(let i=0;i<2;i++)path([[4.29,33.1+i,12.35],[3.59,33.7+i,12.86],[2.76,34.55+i,12.64]],.71,skin[2+i]);
a.use('segment');
for(let i=-2;i<=2;i++){
const y=36.85+.25*i*i;
oval(1.13+i,y,11.15,1.02,1.08,1.36,citrus[i%2?3:4]);
put(1+i,y+1,11.57,i===0?ivory[5]:citrus[5]);
put(1+i,y,12.31,i%2?citrus[5]:citrus[3]);
put(1+i,y-.8,11.12,ivory[4]);
}
}else if(juzi){
const elbow=[-13.64,23.73,1.55],w=[-8.39,21.26,8.19];
sleeve(a,q,sh,elbow,w,3.18);
path([fit(w,1.68),[-6.22,21.37,10.72,1.79],[-4.18,21.16,11.48,1.5]],1.59,skin[3]);
for(let j=0;j<3;j++)path([[-7.64+j*1.45,21.53,10.76],[-6.96+j*1.38,21.59,13.56],[-6.24+j*1.35,22.82,14.4]],.75,skin[j===0?3:4]);
path([[-8.33,21.61,9.54],[-8.1,23.62,10.47],[-7.82,24.63,11.31]],.91,skin[4]);

oval(-4.73,24.19,11.36,3.58,3.12,3.13,citrus[2]);
for(let i=0;i<7;i++){
const t=tau*i/8;
oval(-4.67+2.09*cos(t),24.83,11.63+2.02*sin(t),1.56,2.83,1.49,citrus[i%2?3:4]);
put(-4.67+2.18*cos(t),27.13,11.63+2.07*sin(t),i%2?citrus[5]:ivory[5]);
}
oval(-4.92,26.59,11.51,1.03,.78,1.11,ivory[5]);
for(const i of [-2,0,2]){
put(-5+i,26,14,ivory[4]);put(-5+i,25,14,citrus[5]);
}
path([[-7,24,14],[-9,24,15],[-11,25,15]],.98,leaf[3]);
put(-10,25,15,leaf[4]);
for(const q of sides){
path([[-4.8+q*2.32,23.13,11.93,1.03],[-4.79+q*4.38,24.26,12.74,1.19],[-4.8+q*5.4,21.27,13.21,1.24],[-4.69+q*4.07,18.57,13.3,.65]],1.08,citrus[q===1?2:3]);
path([[-4.76+q*2.62,24.44,12.73],[-4.79+q*4.73,25.11,13.16],[-4.82+q*5.76,22.62,13.65]],.7,citrus[5]);
}
path([[-5,23,14],[-6,23.72,15.3],[-7,21.13,16.19],[-6,19.17,16]],1.14,citrus[3]);
}else{

const el=[q*12.23,23.41,-4.45],w=[q*5.28,19.37,-7.53];
sleeve(a,q,sh,el,w,3.03);
path([fit(w,1.51),[q*2.23,19.02,-7.47,1.68]],1.56,skin[3]);
fist(a,q,[q*1.32,19.2,-7.7],skin,1.74);
}
}
if(pose&&!juzi)cat(a,s);
if(pose)a.animate=(p,kit,t)=>{
if(juzi){
const smooth=x=>{const v=clamp(x,0,1);return v*v*(3-2*v)};
const u=t%4.15,raise=smooth((u-.22)/1.06)*(1-smooth((u-1.63)/1.03));
const chew=u>1.6&&u<3.15?sin((u-1.6)*11):0;
p.head.rotation.set(.17-.13*raise+.019*chew,-.12+.18*raise,.055-.039*raise);


kit.bite.rotation.set(1.2*(1-raise),-.31*(1-raise),0,'YXZ');
kit.segment.quaternion.copy(kit.bite.quaternion);
kit.segment.visible=u<1.54||u>3.79;
p.armL.rotation.x=.017*sin(u*2*PI/4.15);
p.body.rotation.z=.016+.012*sin(u*4*PI/4.15);
}else{


const u=t%5.6,phase=u*2*PI/5.6;
const up=clamp((u-.4)/.95,0,1)*clamp((3.12-u)/1.18,0,1);
const look=up*up*(3-2*up);
const stir=clamp((u-1.03)/.79,0,1)*clamp((3.74-u)/1.34,0,1);
const lift=stir*stir*(3-2*stir);
p.head.rotation.set(-.037-.21*look,.112*sin(phase),.054+.108*look);
p.body.rotation.z=-.042*sin(phase);
kit.cat.position.y=.044*sin(phase*2);
kit.catHead.rotation.set(-.35*lift,.27*lift*sin(phase*2),.071*lift);
kit.catTail.rotation.x=.112*sin(phase*2)+.19*lift*sin(phase*4);
kit.catTail.rotation.z=.093*sin(phase)+.27*lift;
}
};
return a;
}
function cat(a,s){
const {use,put,oval,box,path}=a;
const ink='#151524',fur='#fff4de',shade='#d3b890',pink='#ff9a9b';
const h=s.S+16+14;
use('cat');


oval(1,h+1,-.5,8.67,4.16,6.46,shade,2.43);
oval(1.29,h+1.74,.07,8.36,4.06,6.33,fur,2.52);
oval(6,h+2,-2.86,3.82,3.02,3.43,ink);
a.anchors={catHead:[-3.42,h+.96,5.15]};
use('catHead');
oval(-3.42,h+1,7.89,4.69,3.81,4.76,fur,2.51);
for(const q of sides){
const x=-3.4+q*2.55;
oval(x,h+3,8.42,2.21,2.26,3.59,ink,2.42);
for(let n=0;n<4;n++){
const r=1.58-n*.39;
box(x+q*n*.34,h+4+n,7.74,r,.5,r,ink);
if(n<3)put(x+q*n*.34,h+4+n,7.74+r,pink);
}
oval(x,h+2,11.08,1.74,1.68,1.52,ink);
path([[-3.5+q,h+1,13],[-3.5+q*2,h+.42,13],[-3.5+q*3,h+1,12.65]],.44,'#784543');
oval(-3.49+q,h-.33,11.93,1.42,1.14,1.35,fur);
use('cat');
const paw=-3.3+q*3.77;
path([[paw,h-1,5.32,1.45],[paw,h-3,9.13,1.56],[paw,h-5.04,11.53,1.62]],1.52,shade);
path([[paw,h-1,6.11,1.36],[paw,h-2,9.24,1.66],[paw,h-4.57,11.91,1.66]],1.47,fur);
use('catHead');
}
put(-3,h,14,pink);put(-4,h,14,pink);put(-3,h-1,13,'#8c5e53');
a.tailOrigin=[8,h+1,-2];
use('catTail');
path([[8,h+1,-2,1.84],[10,h,-3,1.75],[13.41,h-3,-3.21,1.79],[15.06,h-8,-1,1.72],[14.2,h-12,2,1.52],[15.61,h-15.23,5,1.45],[17,h-14.67,6,1.33],[17.4,h-13.6,6.65,.74]],1.48,ink);
}
function redraw(m,s){
if(s.id!==12&&s.id!==14)return false;
boots(m,s);
if(s.id===12)skirt(m);
waistcoat(m,s);smile(m,s);
m.arms=()=>girlArms(s,false);
m.signature=()=>girlArms(s,true);
return true;
}
return {redraw,lock,sleeve,fist};
})();

;
/* Repeating watch gestures, timed in seconds. Each forearm, hand and its
   held object share a pivot. Reset all animated channels from the clock
   so changing jobs, a hidden deck or pausing cannot leave a half pose. */
window.DeckCrewActs=(()=>{
'use strict';
const {sin,cos,PI,min,max}=Math,T=THREE;
const smooth=x=>{const u=min(1,max(0,x));return u*u*(3-2*u)};
const ease=(x,a,b)=>smooth((x-a)/(b-a));
const windowed=(x,a,b,c,d)=>ease(x,a,b)*(1-ease(x,c,d));
const duration=id=>id===6?3.45:id===7?3.67:id===12?4.15:id===4?5.4:id===14?5.6:4.8;

const point=(coords)=>new T.Vector3().fromArray(coords);



function reach(parts,kit,joints,side,target){
const arm=parts['arm'+side],fore=kit['fore'+side];
const {shoulder,elbow,palm}=joints[side];
const base=point(shoulder),upper=point(elbow).sub(base),lower=point(palm).sub(point(elbow));
const axis=target.clone().sub(base),a=upper.length(),b=lower.length();
const d=max(Math.abs(a-b)+1e-5,min(a+b-1e-5,axis.length()));
axis.normalize();
const along=(d*d+a*a-b*b)/(2*d);
const bend=upper.clone().addScaledVector(axis,-upper.dot(axis)).normalize();
const after=bend.multiplyScalar(Math.sqrt(max(0,a*a-along*along))).addScaledVector(axis,along);
arm.quaternion.setFromUnitVectors(upper.normalize(),after.clone().normalize());
fore.position.copy(base).add(after).multiplyScalar(.35);
const delta=axis.multiplyScalar(d).sub(after);
fore.quaternion.setFromUnitVectors(lower.normalize(),delta.normalize());
}
function turnPages(kit,t){


const p=ease(t,1.33,3.26);
let x=0,y=22.96+.76*sin(PI*p);
for(let n=0;n<5;n++){
const page=kit['leaf'+n],phase=p+.074*(n-2)*sin(PI*p);
const theta=.218+(PI-.436)*phase;
page.position.set(.35*x,.35*y,0);page.rotation.z=theta;
x+=2*cos(theta);y+=2*sin(theta);
}
return new T.Vector3(x+1.41,y+.97,10.96);
}
function animate(id,p,kit,t,joints){
const u=t%duration(id),rise=(a,b,c,d)=>windowed(u,a,b,c,d);
const cycle=2*PI*u/duration(id);
const beat=sin(cycle*2);
const R=kit.foreR.rotation,head=p.head.rotation;
const track=(key,side)=>{kit[key].quaternion.copy(kit[side].quaternion)};
const guide=(side,aim)=>reach(p,kit,joints,side,aim);
const grip=(tool,side,offset)=>{
const aim=point(joints[side].palm).add(offset);
tool.position.copy(aim).multiplyScalar(.35);guide(side,aim);
};
kit.foreL.rotation.set(0,0,0);R.set(0,0,0);
const nod=id===0?.12:id===4?.12:id===8?.01:id===2||id===10?-.11:0;
const yaw=id===10?.24:id===11?.17:id===8?.14:id===9?-.17:0;
const lean=id===1||id===9?.058:id===2?-.046:id===10?-.12:0;
head.set(nod+.024*beat,yaw+.053*sin(cycle),lean+.019*beat);
p.body.rotation.z=lean*.28+.012*beat;
switch(id){
case 0:{

const down=rise(.32,1.22,1.77,2.43),focus=rise(2.13,2.94,3.77,4.62);
const shake=down*sin(t*32);
head.x+=.44*down+.17*focus;head.y+=-.37*down+.22*focus;
head.z+=.044*shake;p.body.rotation.z+=.024*shake;
R.x=.33*down-.95*focus+.033*shake;R.y=-.17*focus;R.z=.19*focus;
track('tools','foreR');break;
}
case 1:{
const lift=rise(.26,1.24,2.63,3.91),tilt=rise(.94,1.93,2.51,3.39);
grip(kit.tools,'L',new T.Vector3(-1.8*tilt,3.21*lift,1.74*lift));
kit.tools.rotation.set(.52*lift+.24*tilt,.16*tilt,.21*tilt);
R.x=-.24*lift;head.y-=.42*lift;head.x+=.1*tilt;
head.z+=.088*lift;break;
}
case 2:{
const scoop=rise(.05,.38,.44,.88),sip=rise(.43,1.78,2.47,3.61);
const drink=rise(1.76,2.1,2.33,2.75),nod=rise(3.13,3.5,3.62,4.19);
grip(kit.tools,'R',new T.Vector3(-6.81*sip,-3.86+5.98*sip-1.95*scoop,2.71+1.13*sip));
kit.tools.rotation.set(.23*drink,.04*sip,-.12*scoop);
kit.foreL.rotation.set(0,-.09*sin(cycle*2),.1*cos(cycle*2));
head.y+=.17*sip;head.x+=.23*sip+.19*nod;head.z-=.05*drink;break;
}
case 3:{
const shake=rise(.2,.53,1.35,1.7)*sin(15*u),inspect=rise(1.48,2.56,3.74,4.56);
const light=rise(2.54,2.97,3.32,3.76);
grip(kit.tools,'R',new T.Vector3(-1.49*inspect,6.56*inspect+1.75*shake,3.12*inspect));
kit.tools.rotation.set(.28*shake-.07*inspect,-.51*light,.36*shake-.14*inspect);
head.y+=.46*inspect;head.x+=.23-.3*inspect;head.z-=.14*light;break;
}
case 4:{
const turn=rise(.83,1.33,2.38,3.29),sweep=rise(1.4,2.08,2.35,3.26);
const corner=turnPages(kit,u);


corner.x=max(-1.6,corner.x);
const aim=point(joints.R.palm).lerp(corner,turn);
aim.y+=1.64*rise(2.39,2.71,2.76,3.26);
guide('R',aim);
head.x+=.16-.16*turn;head.y+=.144*sin(cycle*3)*(1-turn)-.25*sweep;
break;
}
case 5:{


const ink=rise(.08,.53,2.86,3.28),look=rise(3.04,3.52,4.04,4.66);
const line=ease(u,1.52,1.85),stroke=sin(20*u);
const across=ease(u,.45,1.5)-line+ease(u,1.88,2.87);
const x=(-2.65+5.71*across+.18*cos(u*24))*ink;
const y=(.81-2*line+stroke*.45+.19*x)*ink;
const lift=(1-ink)*2.5+1.44*sin(PI*line);
const offset=new T.Vector3(x,y+lift,.38*(.19*x-y)+lift*.55-.67*ink);
const origin=point(joints.L.elbow).add(offset);
kit.quill.position.copy(origin).multiplyScalar(.35);
guide('L',point(joints.L.palm).add(offset));
head.x+=.34*ink-.17*look;head.y+=.46*look+x*.042;
break;
}
case 8:{

const brace=rise(.24,.79,.9,1.46),plane=rise(1.51,2.53,3.28,4.52);
p.body.rotation.z-=.056*brace;
kit.tools.position.y=.42*brace;guide('R',point(joints.R.palm).add(new T.Vector3(0,1.2*brace,0)));
grip(kit.plane,'L',new T.Vector3(1.9*plane,8.35*plane,2.71*plane));
kit.plane.rotation.set(-.77*plane,.36*plane,.45*rise(2.22,2.86,3.16,3.86));
head.x+=.38*plane;head.y-=.47*plane;head.z-=.035*brace;
break;
}
case 9:{
const haul=rise(.46,1.28,1.86,2.9),turn=rise(1.7,2.64,3.82,4.61);
const settle=rise(1.24,1.93,2.8,3.87);
grip(kit.tools,'L',new T.Vector3(-2.84*haul,5.64*haul,1.96*haul-.73*settle));
kit.tools.rotation.set(-.093*settle,-.078*haul,.17*haul-.11*settle);
R.x=-.29*haul;R.z=.043*settle;
head.y+=.57*turn;head.x-=.11*turn;p.body.rotation.z+=.049*haul;
break;
}
case 10:{
const mirror=rise(.28,1.11,3.67,4.56),comb=rise(1.07,1.62,2.11,2.62)+.73*rise(2.45,2.9,3.09,3.65);
const up=rise(.68,1.48,3.41,4.31);
const aim=point(joints.L.palm);
aim.x+=-3.06*(1-up)+2.89*comb;aim.y+=-13*(1-up)+2.9*comb;
aim.z+=3.42*(1-up)+2.58*comb;
guide('L',aim);
R.x=.72*(1-mirror);R.y=-.26*mirror;R.z=.13*mirror;
track('tools','foreR');head.y+=.2*mirror;head.z+=.16*comb;head.x-=.087*mirror;
break;
}
case 11:{
const peer=rise(.33,1.29,3.51,4.51),sweep=sin((u-1.27)*2.47)*peer;
head.x+=.18*(1-peer)-.044*peer;head.y+=.19*sweep;
p.body.rotation.y=.25*sweep;
const eye=new T.Vector3(4.81,45.94,11.74);
const raised=eye.clone().sub(new T.Vector3(0,35,0)).applyQuaternion(p.head.quaternion);
raised.y+=35;
const at=new T.Vector3(8.7,32.46,10.61).lerp(raised,peer);
kit.tools.position.copy(at).multiplyScalar(.35);
kit.tools.rotation.set(.73,-.38,0);kit.tools.quaternion.slerp(p.head.quaternion,peer);
guide('R',point(joints.R.palm).sub(eye).applyQuaternion(kit.tools.quaternion).add(at));break;
}
case 13:{

const pull=rise(.4,1.64,2.21,3.64),wrap=rise(1.82,2.73,3.11,4.34);
R.x=-.19*wrap;R.z=.19*pull;track('tools','foreR');
const aim=point(joints.L.palm);
aim.x+=-5.65*pull+7.22*wrap;aim.y+=4.85*pull+6.32*wrap;aim.z+=3.02*wrap;
guide('L',aim);
const eye=point(joints.R.elbow),end=new T.Vector3(1.84,13.62,15.83);
end.sub(eye).applyQuaternion(kit.tools.quaternion).add(eye);
const sag=4.05+(1-pull)*1.27;
let from=aim;
for(let i=0;i<7;i++){
const f=(i+1)/7,link=kit['cord'+i],to=aim.clone().lerp(end,f);
to.y-=sag*sin(PI*f);to.z+=1.8*sin(PI*f);
link.position.copy(from).multiplyScalar(.35);
link.scale.x=from.distanceTo(to)/3+.08;
link.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),to.clone().sub(from).normalize());
from=to;
}
head.x+=.31*pull+.14*wrap;head.y-=.24*pull;break;
}
case 15:{

const check=rise(.38,1.66,3.17,4.44);
const pivot=new T.Vector3(0,24.69,10.88);
const at=pivot.clone();at.y+=4.43*check;at.z+=1.65*check;
kit.rifle.rotation.set(.09*check,.073*check,-.17*check);
kit.rifle.position.copy(at).multiplyScalar(.35);
for(const side of ['L','R']){
const aim=point(joints[side].palm).sub(pivot).applyQuaternion(kit.rifle.quaternion).add(at);
guide(side,aim);
}
head.x+=.25*check;head.y+=.32*sin((t-1.3)*2.3)*check;break;
}
}


for(const arm of [p.armL,p.armR])arm.quaternion.premultiply(p.body.quaternion);
}
return {duration,animate,reach};
})();

;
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

for(const s of [-1,1]){
path([[s*4,-7,-21],[s*4,-3,-12]],.93,walnut[2]);
path([[s*4,-6,-21],[s*4,-2,-12]],.67,walnut[4]);
oval(s*5,-4,-17,.85,2.25,2.15,brass[2],1.2);
put(s*5,-3,-17,brass[4]);put(s*5,-4,-17,steel[1]);
for(const z of [-21,-10,16,34,52,67])put(s*(z===-21?4:3),z<0?-1:1,z,brass[4]);
}
box(0,2,-21,2,0,2,brass[3]);put(0,2,-20,steel[1]);

for(let z=1;z<=88;z++){
const r=z<=16?3.6:z>=86?3.3:2.92;
for(let x=-3;x<=3;x++)for(let v=-3;v<=3;v++){
const d=x*x+v*v;
if(d>r*r||z>76&&d<=2)continue;
const shade=v===3?5:v===2?4:v===1?3:v===0?2:v===-1?1:0;
put(x,v+4,z,z===86?brass[Math.min(4,shade)]:steel[d<=5&&z>=76?0:z===88?3:shade]);
}
}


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

path([[0,-3,-4],[0,-4,1],[0,-7,3],[0,-7,9],[0,-5,11],[0,-3,12]],1.07,brass[2],[1.6,1,1]);
path([[1,-6,2],[1,-7,5],[1,-7,9],[1,-4,11]],.65,brass[4]);
path([[0,-2,5],[0,-5,5],[0,-6,4]],.81,steel[2]);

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


function portrait(){
if(!portraitGeometry){
const grip=new T.Vector3(-6.84,-4.18,-.85).multiplyScalar(.35);
const axis=new T.Vector3(15.01,9.53,.38).normalize();
const across=new T.Vector3().crossVectors(new T.Vector3(0,1,0),axis).normalize();
const up=new T.Vector3().crossVectors(axis,across);
const frame=new T.Matrix4().makeBasis(across,up,axis);
frame.setPosition(grip.sub(trigger.clone().applyMatrix4(frame)));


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

;
/* Portrait volumes for the rest of the watch. Measurements are in the
   exact grid shared with the captain and pilot, with +Z facing forward. */
window.DeckCrewShapes=(()=>{
'use strict';
const {sculpt,volume}=DeckOfficerShapes;
const {lock,sleeve,fist}=DeckCrewArt;
const {abs,min,max,round,floor,ceil,sqrt,cos,sin,PI}=Math;
const both=[-1,1],tau=PI*2,clamp=(a,l,h)=>min(h,max(l,a));
const colors=s=>s.split(' ').map(c=>'#'+c);
const cream=colors('624336 966347 c68d62 e5b98b f8dcb0 fff2cd');
const gold=colors('693718 a05c22 d18a34 f8bb57 ffe083 fff0ae');
const night=colors('10121d 1b1f2f 2c3347 49516b 757b90 a6a8a9');
const denim=colors('141c29 23323e 3b4d5e 5d7584 91a6ae caced3');
const jade=colors('0e2424 163133 245054 316966 55837b 90b193');
const wine=colors('271424 501f28 782c2d 9b432e c6663d e9a15d');
const red=colors('401921 772027 a72b24 d1492c f07038 ffa252');
const orange=colors('681e17 a43a1b c5551d df7131 fba048 ffd173');
const honey=colors('673119 9e4e1f c07525 de9635 f3c364 ffe7a2');
const moss=colors('141d1c 26302a 394638 566646 859455 bbba72');
const umber=colors('27191e 49261f 663725 895332 b07640 d69c64');
const oak=colors('311a1c 572b21 82442b a66438 cd8847 eeb56c');
const iron=colors('1b1922 302930 4f4040 725854 9e7b64 c0a993');
const ash=colors('26212b 47404b 6c666b 908889 b8afa0 d9c7aa');
const tan=colors('713023 a64c32 da7542 eb9c5e ffbf7f ffd698');
const peach=colors('953a28 bf5531 ec8a54 f4a769 ffc586 ffdfac');
const bronze=colors('54211d 863926 b05a36 d27b4e f4aa66 ffd992');
const raven=colors('111119 211a21 35272a 514044 745347 9c7656');
const chestnut=colors('29141c 412121 693226 93422c bf6940 f9a95b');
const dark=colors('180f18 281717 422422 673b2e 97523a c07f53');
const blonde=colors('4a261d 753b20 aa5628 d78338 f4b758 ffde88');
const violet=colors('191421 282131 403047 5f4255 845868 c99d83');
const glove=colors('18161b 241e22 3b2d30 583d3e 815945 aa7d60');
const profiles={

0:['Songji',36,7.1,5.9,5.95,9.12,3.14,7.18,11.85,17,night,cream,raven,peach],
1:['Ma Xing',34,9.59,7.51,7.26,9.43,3.59,9.19,13.57,16,iron,orange,raven,tan],
2:['Lao Huang',31,10.62,11.29,8.85,11.24,4.12,10.49,16.24,15.76,cream,honey,dark,tan],
3:['Lili',28,7.43,6,5.84,9.47,3.11,7.11,11.53,14.56,jade,jade,chestnut,peach],
4:['Kent',34,9.02,7.05,6.81,9.48,3.49,8.69,13.06,16.6,wine,wine,raven,bronze],
5:['Xinghe',32,7.67,6.5,6.67,9.66,3.4,7.64,12.46,16.15,violet,violet,raven,peach],
8:['Maozi',34,11.62,9.07,8.38,10.26,4.17,10.81,15.41,16.67,umber,denim,dark,tan],
9:['Sun Ge',38,9.12,6.85,6.86,9.07,3.56,8.97,13.4,18,iron,iron,raven,tan],
10:['Ranbao',34,8.72,6.8,6.76,9.05,3.38,8.34,12.82,16.86,night,night,blonde,peach],
11:['Quancai',35,7.68,6.05,6.32,9.11,3.29,7.47,12.02,17,moss,moss,chestnut,tan],
12:['Juzi',31,7.75,6.6,6.33,10,3.2,7.3,12.45,16.5,jade,cream,raven,peach],
13:['Bruce',30,10.18,10.31,8.26,10.77,3.98,9.96,15.02,15.38,umber,umber,chestnut,peach],
14:['Sixin',30,7.55,6.58,6,9.75,3.3,7.35,12,16,wine,cream,raven,peach],
15:['Sunwei',34,9.3,7.21,7.22,9.41,3.64,8.98,13.67,17.43,honey,honey,raven,tan]
};
const has=id=>Object.hasOwn(profiles,id);
function profile(id){
const [label,S,C,W,D,R,hip,hinge,wrist,palm,coat,sleeve,hair,skin]=profiles[id];
return {id,label,S,C,W,D,R,hip,hinge,wrist,palm,coat,sleeve,hair,skin,
heavy:id===2||id===13,slim:id===0||id===11,small:id===3,
width:id===8?3.91:id===2||id===13?3.64:id===1?3.37:id===4||id===9?3.07:id===3?2.72:2.86};
}
function legs(m,s){
const {hip,heavy,id}=s,{use,loft,ink,belt,g,put,at,line}=m;
const trouser=id===1||id===3?iron:night;
const w=hip*.79+.14;
for(const side of both){
use(side<0?'legL':'legR');
const x=side*(hip+.97),toe=side*(id===1?1.37:.84);
loft([[0,w+.37,w*1.64,x+.4*side,toe+1.27],[1,w+.52,w*1.71,x+.37*side,toe+1.29],
[3,w+.13,w*1.53,x+.18*side,toe+1.16],[5,w-.21,w*1.09,x,toe],
[7,w+.19,w*1.22,x,toe],[8,w+.56,w*1.29,x,toe],[9,w+.22,w*1.17,x*.96,toe*.89],
[10,w+.04,w*1.06,x*.93,toe*.67],[12,w+.27,w*1.31,x*.91,toe*.54],
[16,w+.59,w*1.43,side*hip,0],[18,w+.68,w*1.45,side*hip,0]],3.58,
(a,y,z,u,v,fr,be)=>{
if(!y)return ink;
if(y<=9){
if(y===7||y===8)return belt[abs(u)>.73?1:y===8?2:3];
if(y===9||y===4||y===1)return belt[y===4?2:0];
return belt[be||abs(u)>.74?0:fr&&u<.15?2:1];
}
return trouser[be||abs(u)>.7?1:fr&&u<.16?3:2];
});
put(x+side*(w-.8),7,round(toe+w),g[3]);put(x+side*(w-.8),8,round(toe+w),g[2]);
line([[x-1.34,2,round(toe+1+w*1.63)],[x+.26,2,round(toe+1+w*1.62)]],belt[3],.64);
line([[x+side*w,10,toe],[side*(hip+w),16,0]],belt[1],.74);
}
use('body');
at(0,17,0,heavy?9.05:hip*2.09,2.69,s.D*.86,trouser[1],3.42);
}
function tie(m,s,cloth,x,z){
const {at,line,put}=m;
at(x,18,z,2.04,1.6,1.54,cloth[2],2.5);
for(const d of [-1,1]){
line([[x,18,z,1.31],[x+1.1*d,15,z+.24,1.36],[x+1.78*d,12+d,z-.24,1.39],[x+2.63*d,10+d,z-1,.5]],cloth[d===1?1:2],1,[1,.97,.66]);
line([[x+d,17,z+1.22],[x+1.42*d,14,z+1.24],[x+2*d,11+d,z+.53]],cloth[3],.64);
}
put(x,18,z+1.6,cloth[4]);
}
function tunic(m,s){
const {id,S,C,W,D,heavy,coat,skin:k}=s,{loft,put,at,box,front,face,g,belt,line,stud}=m;
const wood=id===1||id===8,cook=id===2,medic=id===3;
const bib=wood||cook,lip=id===11||id===10?gold:id===9?wine:coat;
const shirt=wood||cook?s.sleeve:cream;
loft([[16,W,D*.9,0,-.14],[18,W+.43,D,0,0],[21,W+(heavy?1.35:.12),D*(heavy?1.22:.99),0,heavy?2.18:.1],
[S-5,C+.37,D*1.09,.25,heavy?1.31:.14],[S-2,C,D,.1,.13],[S,C*.97,D*.92,.06,-.39],
[S+1,C*.81,D*.86,0,-.64],[S+2,C*.58,D*.7,0,-.5]],heavy?2.51:3.21,(x,y,z,u,v,f,b)=>{
const side=abs(u),a=abs(x+.35*sin(y*.46)),t=(y-17)/(S-17),gap=(medic?1.9:heavy?6.33:id===9?3.15:2.53)+2*t;
const shade=b||v<-.56||side>.87?1:f&&u<-.16?3:2;
if(v>.24&&y>S-6&&a<(y-S+6)*.49)return k[2];
if(bib){
if(v>.12&&y<S-(cook?3:5)&&side<.74)return coat[shade+(cook?1:0)];
return shirt[clamp(shade+(f&&cos(x-y*.72)>.43?1:0),1,4)];
}
if(v>.2&&a<gap){
if(id===13)return (floor((y+1)/2)%2?cream:night)[f?4:2];
if(id===4&&y<S-4)return night[shade];
if(medic&&y<S-5)return umber[shade];
return shirt[abs(x)>gap-.95||cos(x*.8-y*.76)>.75?2:x>0?3:4];
}
if(v>.2&&a<gap+1.17)return lip[id===10||id===11?2:3];
if(b&&(y===S-3-round(2*(1-side))||x===0))return coat[x===0?1:3];
return coat[shade];
});
at(0,S+1,0,id===8?4.62:3.6,4.43,3.78,k[2],2.63);

for(const q of both){
const x=q*C*.68,z=D*.57;
line([[q*4,S+1,-2,1.66],[x,S+1,z,1.94],[q*C*.81,S-2,z+1,.63]],shirt[2]);
line([[q*4,S+1,0,1.28],[x,S+1,z+1,1.64],[q*3.49,S-3,D,1.28],[q,S-6,D+1,.46]],shirt[3]);
line([[x,S+1,z+2],[q*3.23,S-3,D+1],[q,S-6,D+1.4]],shirt[4],.68);
if(bib){
const X=q*C*.61;
line([[X,S-6,face(X,S-6)+.85,1.36],[X,S-2,face(X,S-2)+.72,1.27],[q*6,S+1,3,1.24],[q*5,S+1,-.71,1.26],[q*6,S,-4,1.28],[0,S-9,-D-1,1.23]],cook?cream[3]:belt[2]);
line([[X-q,S-6,face(X,S-6)],[X-q,S-1,D*.87],[q*5,S+1,3]],cook?cream[4]:belt[3],.72);
if(wood)stud(X,S-5,face(X,S-5),1.06);
}else{
line([[q*C*.84,S+1,1,1.54],[q*C*.75,S,4.6,1.92],[q*4.38,S-4,D+.7,1.46],[q*2.91,S-8,D+.43,.58]],lip[2]);
line([[q*C*.82,S+1,2],[q*C*.73,S,6],[q*4.41,S-4,D+1.78],[q*3,S-8,D+1.2]],lip[3],.72);
line([[q*C*.8,S-4,face(q*C*.8,S-4)],[q*C*.6,S-3,D+1]],coat[3],.77);
}
}
if(wood){

for(let x=-6;x<=6;x++)for(let y=20;y<=25;y++)front(x,y,coat[y===25||abs(x)===6?1:(x+y)%7<2?3:2],1);
for(const [x,h,col]of [[-4,28,oak],[-2,27,g],[2,29,ash],[4,27,oak]]){
for(let y=24;y<=h;y++)front(x+round((y-24)*x*.056),y,col[y===h?4:y===24?1:3],1);
}
for(let x=-6;x<=6;x++)front(x,24,belt[2],1);
for(const q of both)front(q*6,24,g[3],1);
for(let x=-6;x<=6;x++)front(x,21+round(.31*x),coat[3],1);
}else if(!cook){
for(let y=21;y<S-2;y+=4){const x=-(heavy?7:5);stud(x,y,face(x,y),.78)}
}
if(!cook){
for(let n=0;n<118;n++){
const a=tau*n/118,x=sin(a)*(W+.46),z=cos(a)*(D+.47);
for(let i=-1;i<=2;i++)for(const r of [.95,1.04])put(x*r,17.5+i+.13*x,z*r,
i>0?red[i===2?3:2]:belt[i?2:1]);
}
const Z=round(D)+1;
box(0,17,Z,2.13,1,.7,g[2]);box(0,17,Z+1,1,.46,.49,belt[1]);
for(const x of [-2,-1,0,1])put(x,18,Z+1,g[3]);put(-1,17,Z+1,g[4]);
if([8,9,11].includes(id))tie(m,s,red,id===9?-6:6,D*.92);
}
if(bib){
m.use('apron');
const bottom=id===8?9:id===1?11:10;
for(let y=bottom;y<=18;y++)for(let x=-round(W*.86);x<=round(W*.86);x++){
if(y<bottom+max(0,round((abs(x)-W*.61)*.74)))continue;
const z=round(D+.47-.043*x*x+(18-y)*.17+(cook?(y-12)*.32:0));
const shade=y===bottom||abs(x)===round(W*.86)?1:cos(x*.94+y*.22)>.34?3:2;
for(let i=0;i<2;i++)put(x,y,z-i,coat[shade+(cook?1:0)]);
}
m.use('body');
}
if([0,2,4,5,10,11,15].includes(id)){
const cloth=[4,5,15].includes(id)?cream:id===11?honey:red;
for(const q of both){
line([[0,S+1,-5,1.61],[q*5,S+1,-2,1.61],[q*4.8,S,4,1.43],[0,S-2,D+1,1.51]],cloth[q<0?3:2]);
line([[0,S-2,D+1,1.47],[q*1.92,S-4,D+1.5,1.3],[q*2.17,S-7+(q<0?0:1),D+1.6,.54]],cloth[q<0?2:3]);
}
if(id===0){
line([[0,S+1,-4,1.66],[6,S+1,-7,1.69],[12,S-1,-8,2.16],[16,S+2,-8,1.61],[21,S+1,-8,.43]],cloth[3]);
line([[1,S,-6,1.22],[9,S-2,-8,1.32],[14,S-6,-8,1.62],[19,S-5,-7,.53]],cloth[2]);
}
if(id===0||id===4)stud(id===4?0:4,S-3,D+1,1.43,true);
}
if([3,4,9,11,15].includes(id)){
const q=id===3?-1:1;
for(let y=18;y<=S;y++){
const x=round(q*(y-18)/(S-18)*(-C*1.45)+q*C*.68);
for(let i=-1;i<=1;i++)front(x+i,y,belt[i===0?3:1],1);
}
const x=q*round(W*.72);
if(medic){
box(x,16,5.8,3,2.6,1.6,belt[1]);box(x,17,7.2,3,1.1,.8,belt[3]);
for(const dx of [-2,2])put(x+dx,16,8,g[3]);
box(x-2,19,6,1,1,1,jade[3]);put(x-2,20,6,g[4]);
}else stud(x,22,face(x,22),1.5,true);
}
if(id===5){

for(const q of both){
line([[q*4,S+1,-1,1.62],[q*8,S,.36,2.16],[q*11,S-3,1.68,2.18],[q*10,S-6,2.42,1.34]],violet[2]);
line([[q*11,S-4,4],[q*10,S-6,4],[q*8,S-7,5]],g[2],.68);
for(const [x,y]of [[6,1],[9,3],[7,5]])front(q*x,S-y,g[3],1);
}
tie(m,s,wine,6,4);
}
if(id===13)for(const q of both){
for(let y=0;y<7;y++)front(round(q*(6-y)*.64),S-y,belt[2],1);
stud(0,S-6,face(0,S-6),1.36);
front(0,S-8,g[2],1);
}
if([3,4,5,9,10,11,13,15].includes(id)){
m.use('coat');
const hem=id===9?6:id===5||id===15?7:medic||id===4?9:id===11?10:13;
for(let y=hem;y<=18;y++){
const t=(18-y)/(18-hem),shift=t*t*(id===9?-5:medic?2:-2);
for(let n=0;n<108;n++){
const a=.95+(tau-1.9)*n/107,dx=sin(a),dz=cos(a);
if(y<hem+round(2.55*max(0,1-abs(dx)*1.31))+round(dx))continue;
const r=W+.43+t*(id===9?4.25:3.17);
const ink=y<=hem+1||n<=2||n>=105?lip[3]:coat[sin(11*a+.13*y)>.7?3:2];
for(const d of [1.51,.74,0])put(shift+dx*(r-d),y,dz*(D+1.7*t-d)-t*(id===9?4:1.23),d>1?wine[1]:ink);
}
}
m.use('body');
}
}
function head(m,s){
const {id,S,R,hair:h,skin:k,heavy,slim}=s;
const {use,loft,put,at,line,face,front,g,ink}=m;
const J=S+3,E=J+8,B=E+5,D=heavy?9.12:id===8?8.6:8.13;
const jaw=id===8?.89:heavy?.79:id===3?.65:slim?.61:.73;
use('head');
loft([[J,R*.42,D*.57,0,1.31],[J+1,R*jaw,D*.78,0,1.32],
[J+4,R*(id===8?.97:.91),D*.97,0,.66],[E,R,D,0,.12],[B,R*.96,D*.96,0,-.46],
[B+4,R*.79,D*.75,0,-.74],[B+6,R*.42,D*.53,0,-1]],2.74,(x,y,z,u,v)=>{
if(v<-.17||abs(u)>.96)return h[1];
if(y===J||abs(u)>.79||v<.27)return k[0];
if(abs(u)>.69||y<=J+1||y>B-2)return k[1];
return k[x>1&&y>=E-4?3:2];
});
for(const q of both){
at(q*R,E-1,.84,1.51,2.43,2,k[1]);at(q*(R+.43),E-1,1.91,.94,1.37,1.26,k[2]);
if((id===9||id===10)&&q===-1)for(let i=0;i<14;i++)
put(-R+1.19*cos(i*PI/7),E-4+1.61*sin(i*PI/7),3.12,i<5?g[2]:g[3]);
}
const paint=(x,y,c,t=0)=>front(x,y,c,t);
for(const q of both){
const x0=q*(heavy?5:4);
if(id===2){
for(let d=-2;d<=2;d++)paint(x0+d,E+(abs(d)<2?1:0),ink);
for(const d of [-1,0,1])paint(x0+d,E-1,k[1]);
}else{
for(let i=-2;i<=2;i++){
const x=x0+i*q,y=E+(i===2&&[4,9,10].includes(id)?1:0);
paint(x,y+1,ink);paint(x,y,cream[5]);paint(x,y-1,k[1]);
if(i===2&&[3,10].includes(id))paint(x+q,y+2,h[1]);
}
const glance=id===8||id===11?1:-1;
paint(x0,E,ink);paint(x0+glance,E,ink);
paint(x0,E-1,id===8?'#524444':id===3?'#376e60':h[2]);
paint(x0+glance,E-1,id===3?'#71a988':id===4?'#784537':h[1]);
paint(x0-glance,E-1,cream[2]);
if(id===3){
paint(x0-1,E+1,cream[5]);paint(x0,E-2,ink);
paint(x0+1,E-1,'#89b79b');
}
}
for(let i=-2;i<=2;i++){
const x=x0+i*q;
const slope=id===8||id===0?-i*.49:id===13?-.23*i:id===11||id===9||id===4?.41*i:.29*i;
const y=E+3+round(slope)+(q>0&&(id===10||id===1)?1:0);
paint(x,y,h[1],abs(i)<2?1:0);
if([8,9,2].includes(id)&&abs(i)<2)paint(x,y-1,h[1],1);
}
for(let i=0;i<3;i++)paint(q*(5+i),E-3,id===3||id===13?'#ef8054':k[1]);
if(id===3||id===13)for(const [x,y]of [[5,-3],[7,-2],[4,-4]])paint(q*x,E+y,'#b9573c');
}

const noseZ=face(0,E-2),nz=noseZ+(id===8||id===2?1.76:.94);
line([[0,E,noseZ,.73],[0,E-2,nz,id===8||id===2?1.32:.91]],k[1]);
put(0,E-2,nz+1,k[3]);put(-1,E-2,nz+.52,k[4]);
if(id===1||id===2||id===8){
const beard=id===1?raven:dark;
for(let x=-round(R*.88);x<=R*.88;x++){
const u=abs(x)/R,y0=J-(id===2?3:id===8?1:0)+round(u*u*5),
h=J+(id===2?2:1)+round(u*u*(id===8?6:4));
for(let y=y0;y<=h;y++){
const z=max(face(x,y),round(D*(.81-.4*u)));
at(x,y,z,.84,id===2?1.63:1.07,id===2?2.4:1.14,beard[(x+y)%4===0?2:1]);
}
}
for(const q of both){
if(id===2||id===8){
const r=id===2?1.76:1.09;
line([[0,E-3,D+.95,r],[q*3,E-3,D+1,r],[q*5,E-4,D+.35,.99],[q*6,E-3,D-.4,.64]],beard[1]);
line([[q*2,E-3,D+1.83],[q*4,E-4,D+1.21]],beard[3]);
}
for(const [x,y] of [[6,3],[7,4],[4,1],[1,0]])if(id!==2)front(q*x,J+y,ash[q*x===7?4:2],1);
}
if(id===8){
line([[-6,E+3,D-1],[-5,E+2,D]],k[4],.58);
for(const x of [-2,-1,0,1,2])paint(x,J+3,ink,1);
}
}
if(id===2){
for(let x=-4;x<=4;x++){
const y=J+3+round((x/4)**2);
paint(x,y,abs(x)<4?cream[5]:ink,1);
if(abs(x)<4)paint(x,y-1,'#682232',1);
if(abs(x)<2)paint(x,y-2,'#e77751',1);
}
}else if(id!==8){
const r=[3,9,0].includes(id)?2:3;
for(let x=-r;x<=r;x++){
const y=J+3+(id===0?(abs(x)===2?-1:0):x===r||id===13&&x===-r?1:0);
paint(x,y,id===3?'#ac4734':id===13?'#893d2b':'#612b2b',1);
if((id===0||id===10)&&abs(x)<2)paint(x,y-1,cream[4],1);
}
}
if(slim){
const wire=id===0?'#ac6a29':'#30202a',light=id===0?'#ffde7d':'#a98c63',z=D+1;
for(const q of both){
for(let i=0;i<38;i++){
const t=tau*i/38,dx=cos(t),dy=sin(t);
const x=q*4+(id===0?3.45*dx:clamp(4.5*dx,-3.43,3.43));
const y=E+(id===0?-.52+3.21*dy:clamp(3.25*dy,-2,2));
put(x,y,z,dy>.61&&dx<0?light:wire);
}
line([[q*7,E,z],[q*9,E+1,5],[q*9,E+1,0]],wire,.73);
}
line([[-1,E,z],[1,E,z]],wire,.63);
}
mane(m,s,J,E,B,D);
if(id===5||id===15)oldFriends(m,s,J,E,B,D);
else hat(m,s,J,E,B,D);
}

function mane(m,s,J,E,B,D){
const {id,R,hair:h}=s,{at,line,put}=m;
const cap=[2,5,8,11,13,15].includes(id),long=id===9||id===11||id===5||id===15;
at(0,E+3.12,-3.72,R+1,8.68,D*.94,h[0],2.55);
at(0,B+2,-1,R+.81,6.71,D+1.25,h[1],2.44);
for(let i=0;i<=14;i++){
const a=i*PI/14,u=cos(a),v=-sin(a),x=u*R,z=v*D,w=sin(i*2.72);
const end=J+(long?2.36:id===3?4:5.55)+round(w*1.69);
lock(m,[[x*.76,B+4,z*.83-1,2.38],[x*1.04,B,z*1.05-1.37,2.14],
[x*1.07+w,E,z*1.22-1.47,2.03],[x*1.06+w,end+1.83,z*1.2-1,1.58],
[x*1.05+w-1.56,end,z*1.21-.51,.42]],h,i%3?1:0,[u,.1,v],i%4===1?3:2);
}
for(const q of both){
lock(m,[[q*R*.77,B+1,3.61,1.89],[q*(R-.54),E+2,4.25,1.62],[q*R,E,4,1.21],[q*(R-.87),E-2,4.4,.47]],h,1,[q*.4,0,.91],2);
if(id===1){
for(let n=0;n<3;n++)line([[q*8,E+2+n,6],[q*10,E+2+n,2],[q*10,E+1+n,-2]],ash[n===1?5:4],.92);
line([[q*9,E+1,5],[q*9,E-1,4]],ash[3],1.11);
}
}
if(id===1||id===10){
for(let i=-4;i<=4;i++){
const x=i*2.18,z=D+.31-abs(x)*.34,flair=id===10?2:1.21;
const y=B+6+1.88*sin(i*2.37)-abs(i)*.38;
lock(m,[[x,B,z,2.05],[x-1.48,B+2.65,z+flair,2.34],
[x+.72,y,z+.4,2.42],[x+3.59,y+.49,z-2.56,1.52],[x+6.47,y-.68,z-5.24,.51]],h,i%3?2:1,[-.27,.24,.85],id===10?4:3);
}
const d=id===1?-1:1;
lock(m,[[2*d,B+5,D,1.87],[5*d,B+2,D+.93,1.56],[6*d,B,D+.59,1.17],
[5*d,B-1.91,D+.97,.59]],h,2,[0,0,1],id===10?4:3);
if(id===10)line([[1,B+6,3,1.35],[-2,B+9,3,.92],[-4,B+9,2,.43]],h[3]);
}else if(id===4){
for(let j=0;j<4;j++)for(let i=-3;i<=3;i++){
const x=i*2.71,y=B+j*1.83-abs(i)*.28+sin(i*3+j*4)*1.16,z=7.49-abs(i)*.66-j*1.96;
at(x,y,z,2.34,2.45,2.86,h[(i+j)%3?1:0]);
line([[x-1,y+1,z+2],[x,y+1,z+2.96],[x+1,y,z+2.6],[x+.6,y-1,z+2.28]],h[(i+j)%2?2:3],.81);
}
line([[3,B+1,D,1.9],[2,B-1,D+1,1.28],[3,B-2,D+1,.66]],h[1]);
}else if(!cap){
for(let i=-3;i<=3;i++){
const x=i*2.56,z=D+.53-abs(x)*.24,y=E+(id===3?3:4)+round(1.28*sin(i*7.31));
const dx=id===9?i<0?-3:3:id===3?2.88:-2.39;
lock(m,[[x+1.52,B+5,z-3,2.17],[x,B+2.15,z+.21,2.43],[x+dx*.64,y+1,z+1.37,1.48],[x+dx,y,z+1,.5]],h,i%3?1:0,[0,0,1],i%2?2:3);
}
}
if(id===0){
for(let i=-2;i<=2;i++){
const x=i*3.72;
line([[x,B+1,6,2.41],[x-.65,B+3,8,1.92],[x-3,B+4+sin(i*1.84),9,.38]],h[i%2?2:1]);
line([[x,E+5,7,1.68],[x-1.2,E+3.23,8.33,1.26],[x-1.8,E+1.77,9,.52]],h[1]);
}
line([[0,B+4,1,1.52],[-2,B+9,3,1.02],[-5,B+11,4,.44],[-6,B+10,4,.46]],h[2]);
line([[0,B+5,2,1.25],[1,B+9,2,.73],[4,B+10,1,.41]],h[3]);
}
if(id===11){
line([[0,E-3,-8,3.3],[0,J,-9,2.9],[-3,J-5,-10,2.33],[-7,J-6,-11,1.31],[-10,J-5,-10,.55]],h[2]);
line([[-2,J,-10],[2,J,-10]],honey[3],1.18);
}
}
function oldFriends(m,s,J,E,B,D){
const {put,at,line,front,stud,g,belt}=m;
const scholar=s.id===5,h=s.hair,cloth=scholar?violet:umber;


const radius=scholar?18.2:15.72;
for(let i=0;i<164;i++){
const a=i*tau/164,u=sin(a),v=cos(a),tilt=scholar?-.074:.13;
for(let r=7;r<=radius;r+=.68){
const t=(r-7)/(radius-7),x=u*r,z=v*r*.78;
const rise=scholar?2.37*cos(2.5*a+.4)+1.42*sin(a):2.79*cos(3*a-.73);
const y=B+1+x*tilt+t*(2.4-rise)+.69*sin(4*a)*t*t;
for(const j of [0,1])put(x,y+j,z,j===0?cloth[0]:r>radius-.84?gold[2]:cloth[t>.8?2:1]);
}
}
at(0,B+4,0,11.28,6.81,10.47,cloth[1],2.41);
for(let i=0;i<79;i++){
const a=i*tau/79,x=sin(a)*11.25,z=cos(a)*10.53;
line([[x,B+3,z],[x,B+5,z]],cloth[2],.79);
if(i%6===0)line([[x,B+5,z],[x*.84,B+8,z*.84],[x*.4,B+10,z*.4]],cloth[3],.66);
}
const px=-9,py=B+3;
if(scholar){
for(let i=0;i<8;i++){
const a=i*PI/4,r=i%2===0?4.51:3.11;
line([[px,py,10],[px+r*cos(a),py+sin(a)*r,10.53]],g[i%2?2:3],.74);
}
stud(px,py,10.88,1.36,true);
line([[px,py,8,1.34],[-13,B-1,6,1.36],[-16,B-6,1,1.34],[-19,B-7,-2,.47]],wine[3]);
for(const side of both){
for(let i=0;i<32;i++){
const a=i*tau/32;
put(side*4+cos(a)*3.25,E-1+sin(a)*1.63,D+1.26,cos(a)>.5?g[3]:g[1]);
}
line([[side*7,E-1,D+1],[side*10,E,4]],g[2],.52);
lock(m,[[side*6.41,B+2,5,2.17],[side*9,E+2,5,2.27],[side*10,E-2,4,1.58],[side*8,E-5,6,.56]],h,1,[side*.41,0,.9],3);
}
line([[-1,E-1,D+1],[1,E-1,D+1]],g[2],.63);
for(let i=0;i<7;i++){
const x=-9-.92*cos(i*PI)+.42*i,y=E-3-i*2.71,z=min(8.3,1.33+i*1.58);
at(x,y,z,2.74-i*.12,2.33,2.37,h[1],2.46);
line([[x-1.38,y+.65,z+1.35],[x+.45,y-.33,z+2.31],[x+1.53,y-1,z+1]],h[i%2===0?3:2],.72);
}
line([[-8,22,8.35],[-4.56,22,8.67]],g[2],.97);
line([[-6.12,22,8.42,1.38],[-7.56,18.6,9.09,.44]],wine[3]);
}else{
line([[-9,B+3,8,1.4],[-12,B+7,6,2.18],[-17,B+10,4,1.92],[-22,B+11,2,.47]],wine[3]);
line([[-9,B+3,9],[-14,B+8,7],[-18,B+10,5],[-22,B+11,2]],orange[3],.74);
stud(-9,B+3,9,1.74,true);
for(const q of both)line([[0,J+5,D+1,1.06],[q*3,J+4,D+1,.99],[q*5,J+4,D,.43]],h[1]);
line([[-2,J+1,D],[0,J-1,D-.25],[2,J+1,D]],h[1],1.27);
for(let i=0;i<7;i++){
const x=-4-1.46*i,y=J+6-2.22*i,z=-8.45+.75*i;
at(x,y,z,2.75,2.61,2.73,h[i%2?1:2]);
line([[x-.45,y+1,z+2],[x-1.43,y-1.24,z+2]],h[3],.64);
}
line([[-6,J+4,-10],[-9,J+1,-6]],red[2],.96);
}
}
function hat(m,s,J,E,B,D){
const {id,R,hair}=s,{put,at,loft,front,line,g,stud}=m;
const band=(y,r,d,c,t=0)=>{
loft([[y,r,d,0,t],[y+1,r+.3,d+.23,0,t],[y+2,r,d,0,t]],2.42,
(x,h,z,u,v,fr,be)=>c[h===y||be?1:abs(u)<.65&&h===y+1?3:2]);
};
if(id===2){

band(B-.25,R+1.1,D+1.85,cream);
at(0,B+4,-.6,12,4.3,11.3,cream[2],2.35);
for(let i=0;i<8;i++){
const a=i*PI/4;
at(8.25*cos(a)+1.1,B+6+cos(a)*1.25,7.15*sin(a)-.6,4.85,4.65,4.76,cream[i%2?3:4]);
}
at(1.2,B+8,0,8.6,4.3,8.3,cream[4]);
for(let i=-9;i<=9;i+=3)front(i,B+1,cream[4]);
}
if(id===3){

for(const x of [-2,-1,0])for(let i=-20;i<=20;i++){
const a=i*PI/40;
const y=E-1+14.85*cos(a),z=1.2+1.54*cos(a)+x;
at(10.4*sin(a),y,z,.83,1.08,1.38,cream[x?2:4]);
}
line([[8,E+1,3],[10,B,5],[9,B+3,6]],jade[3],.9);
for(const [x,y] of [[9,0],[7,1],[10,2],[8,3]])at(x,B+y,6,1.34,1.27,1.13,red[y%2?3:2]);
put(9,B+1,7,g[4]);
}
if(id===8){

const cap=colors('160f18 322428 493632 6c5141 9c785c');
band(B-.4,11,10.5,cap);
at(-.72,B+4,-.12,12.38,5.68,11.72,cap[2],2.32);
at(-.96,B+.61,6.1,10.85,1.18,7.72,cap[1],2.66);
for(let i=-12;i<=12;i++){
const a=i*PI/24;
put(10*sin(a),B+.6,6+7*cos(a),cap[3]);
for(const u of [-.83,.17,1.12])
put(12.1*sin(a)*sin(u)-.8,B+4+5.63*cos(a),11.94*sin(a)*cos(u),cap[3]);
}
at(-1,B+10,0,1.27,.63,1.33,cap[1]);
line([[11,E,-5],[11,E+1,3],[11,E+2,6]],honey[3],.8);
put(11,E+2,7,cream[3]);put(11,E+2,8,iron[0]);
for(const q of both){
for(let n=0;n<3;n++)line([[q*9,E+n,5],[q*10,E+n,1],[q*10,E+n,-2]],n===1?iron[4]:iron[2],.77);
for(const [x,y] of [[4,J+1],[6,J+2],[7,J+3]])front(x*q,y,iron[3],1);
}
}
if(id===9){

for(const q of both){
line([[q*4,B+2,5,1.9],[q*8,B+1,2,1.83],[q*8,E-1,3,1.14],[q*7,J+1,5,.45]],hair[1]);
line([[q*7,B+2,4],[q*9,B+3,-2],[q*6,B+4,-6],[0,B+6,-8]],hair[3]);
}
line([[0,B+3,-6,3.24],[1,B+6,-10,3.18],[6,B+5,-13,3.3],[10,B,-14,3.83],
[12,E-2,-14,3.5],[13,J-2,-13,2.87],[14,J-7,-11,2.54],[16,J-11,-9,1.77],[18,J-12,-9,.53]],raven[1]);
for(let i=0;i<4;i++){
const a=i*PI/2,x=cos(a),z=sin(a);
line([[2+2*x,B+8,-10+z],[6+2.7*x,B+6,-13+2*z],[10+3.2*x,B,-14+3*z],
[12+3.2*x,E-1,-14+3*z],[13+2.65*x,J-2,-13+2.4*z],[14+2*x,J-8,-11+2*z],[18,J-11,-9]],raven[i%2?2:3],.84);
}
at(0,B+5.7,-9.2,3.86,3.65,1.65,red[2]);
line([[0,B+6,-9],[4,B+4,-10],[7,B+5,-12]],red[3],.85);
line([[0,B+5,-10],[-4,B+3,-11],[-6,B-2,-12]],red[2],1);
line([[3,B+7,-10],[5,B+4,-10],[6,B,-10]],red[3],.72);
}
if(id===11){

at(0,B+4,0,11.35,5.35,10.65,moss[1],2.7);
for(let i=0;i<140;i++){
const a=PI*i/70,x=sin(a),z=cos(a),u=(1+cos(a*3))*.5;
const r=11+3.3*u;
for(let y=0;y<=6;y++){
const h=B+y+round((1-u)*2);
const col=y===6?g[3]:y===5?g[1]:y===0?moss[0]:moss[y%2?1:2];
for(const d of [0,1,2])put((r-d+.42*y)*x,h,(r-d+.33*y)*z,col);
}
}
stud(0,B+3,15,1.65,true);
line([[-7,B+2,8,1.15],[-11,B+7,8,1.65],[-15,B+10,6,1.67],[-18,B+12,5,.49]],cream[3]);
line([[-9,B+3,9],[-12,B+7,10],[-15,B+10,8]],cream[1],.67);
}
if(id===13){
at(0,B+3,-1,11.7,8.73,10.93,red[2],2.24);
band(B-.4,12.2,10.98,red);
for(let i=0;i<40;i++){
const a=PI*i/20,x=sin(a),z=cos(a);
line([[x*12,B,z*11],[x*12,B+2,z*11]],red[i%2?2:3],.72);
if(i%2)line([[x*11.5,B+3,z*10.8-1],[x*11,B+6,z*10-1],[x*8,B+10,z*7.2-1],[x*3,B+11,z*3-1]],red[3],.67);
}
m.box(-6,B+1,10,1.6,1.5,.6,cream[2]);put(-6,B+1,11,g[0]);
}
}



function arms(s,posing){
const a=volume(),{id,S,hinge,wrist,palm,width:r,skin:k}=s;
const {path,box,oval,put}=a;
const linen=[1,2,8,13,3,0,12,14].includes(id);
const joints={};
a.anchors={};
const arm=(q,e,w,p=w,radius=r)=>{
const sh=[q*hinge,S-.79,-.24],cloth=id===12||id===14?cream:s.sleeve;
a.use(q<0?'armL':'armR');
const handInk=id===15?glove:k;
if(posing)joints[q<0?'L':'R']={shoulder:[q*hinge,S,0],elbow:e,palm:p};
sleeve(a,q,sh,e,w,radius,cloth,linen?k:cloth,posing?()=>{
const key=q<0?'foreL':'foreR';
a.use(key);a.anchors[key]=e;
}:null);
const cuff=linen?cream:[9,4,11].includes(id)?gold:red;
const origin=linen?e:w;
const size=linen?r*1.09:r*.84;
const t=linen?.21:.44;
const at=origin.map((x,i)=>x+(linen?w[i]-x:e[i]-x)*t);
path([[...origin,size],[...at,size*.95]],size,cuff[linen?3:2]);
path([[origin[0]+q*size*.81,origin[1]+.94,origin[2]+size*.46],
[origin[0]+q*size*.32,origin[1]+.2,origin[2]+size*.98],
[origin[0]-q*size*.67,origin[1]+.31,origin[2]+size*.72]],.95,cuff[linen?5:3]);
if(!linen){
path([[w[0]+q*size*.8,w[1],w[2]],[w[0],w[1]-.15,w[2]+size],[w[0]-q*size*.75,w[1],w[2]+size*.46]],.66,gold[3]);
}
if(id===1||id===8||id===9||id===11){
oval(...w,r*.72,.84,r*.76,umber[1],2.53);
put(w[0],w[1],w[2]+r*.8,gold[3]);
}
if(p){
path([[...w,r*.54],[...p,r*.58]],1.41,handInk[2]);
fist(a,q,p,handInk,r*(id===8?.74:.65));
}
};
const rest=q=>arm(q,[q*(wrist-.58),round((S+palm)*.5),-.94],[q*wrist,palm+2,.21],[q*wrist,palm,.49]);
if(!posing){for(const q of both)rest(q);return a}
if(posing==='work'){


for(const q of both){
const x=q*(hinge+5.4),y=S-9.65;
arm(q,[x,y,2],[x-q*1.6,y+.3,11.46],[x-q*2,y+.4,13.56]);
}
a.joints=joints;
return a;
}

if(id===8){

arm(1,[18.2,28.2,5.81],[17.27,37.42,7.2],[16.3,40.5,6.2]);
for(let i=0;i<4;i++)path([[16.68,41.18,4.72+i],[14.3,42.18,4.47+i],[12.46,41.64,4.41+i]],.83,k[i%2?2:3]);
arm(-1,[-16.52,24.69,1.9],[-12.04,20.84,8.99],[-10.39,20.63,10.59]);
a.use('tools');
for(let z=-18;z<=15;z++){
const x=round(14.13+(z-3)*.1),y=round(38+z*.033);
for(let u=-3;u<=3;u++)for(let v=-3;v<=3;v++){
const ring=max(abs(u),abs(v)),wrap=z===-12||z===11;
if(ring===3&&abs(u)+abs(v)===6&&!wrap)continue;
const end=z===15||z===-18;
const color=wrap&&ring===3?ash[v===3?4:u>1?1:2]:
end?oak[(round(Math.hypot(u-.6,v+.85))+1)%2+2]:
oak[v===3?3+(sin(.31*z+u*5)>.72?1:0):v===-3?1:cos(v*9+z*.22)>.45?3:2];
put(x+u,y+v,z,color);
}
}
for(const z of [-12,11])put(round(14.13+(z-3)*.1)+3,38,z,gold[4]);
path([[13,36,15],[15,39,15],[15,40,15]],.63,oak[1]);
a.use('plane');
box(-10,17.14,10.8,5.65,1.23,2.31,oak[2]);box(-10,16.1,10.8,5.56,.52,2.32,ash[2]);
path([[-14,18,10.88],[-14,21,11],[-9,21,11],[-9,18,10.8]],.94,oak[4]);
path([[-7,18,10.8],[-6.36,20.98,10.8]],1.35,ash[3]);
for(let x=-15;x<=-5;x++)put(x,16,13,ash[x%3?3:4]);
for(const x of [-14,-7])put(x,17,13,gold[4]);
path([[-6,17,10],[-4,18,10],[-4,19,10],[-5,19,10]],.56,cream[4]);
}else if(id===1){
arm(-1,[-15.36,25.21,4.47],[-16.21,32.04,8.21],[-15.49,34.05,8.4]);
arm(1,[15.24,23.82,-.4],[11.35,17.19,5.17],[9.17,17.06,6.54]);
a.use('tools');
path([[-14.71,28.54,12.72],[-15.4,34.12,8.4],[-16.76,45.3,-.38]],1.29,oak[2]);
path([[-14,28.53,12.91],[-14.67,34.42,8.71],[-16.05,45.3,.13]],.62,oak[4]);

for(let x=-22;x<=-10;x++){
const hoop=x===-21||x===-12,cap=x===-22||x===-10;
for(let y=-3;y<=3;y++)for(let z=-3;z<=3;z++){
if(abs(y)+abs(z)>(cap?4:5))continue;
const ring=round(Math.hypot(y+.5,z-.6));
const grain=sin(.71*x+z+3.4*y);
const ink=hoop?ash[y===3?4:y>=1?2:1]:cap?oak[1+ring%3]:oak[y===3?4:grain>.65?3:grain<-.74?1:2];
put(x,43+y,1+z,ink);
}
if(hoop)for(const z of [-2,4])for(const y of [42,44])put(x,y,z,gold[4]);
}
for(const y of [38,39,40])oval(-16,y,4.1-.85*(y-38),1.68,.68,1.61,y===39?gold[2]:ash[2]);
}else if(id===2){

arm(-1,[-16.49,22.58,3.72],[-8.52,21.27,12.92],[-6.08,21.29,14.25]);
for(let n=0;n<4;n++)path([[-6.45,22.67-n,15.26],[-2.86,23.1-n,15.82]],.77,k[n%2?3:2]);
arm(1,[17.54,22.5,2.17],[16.57,28.5,8.47],[16.32,30.19,9.51]);
a.use('tools');


path([[21.44,28.48,7.24],[16.32,30.19,9.51],[11.87,31.8,11.6]],1.14,oak[1]);
path([[21.58,29.09,7.38],[16.55,30.9,9.83],[11.72,32.58,11.77]],.74,oak[4]);
path([[13.75,31.1,10.65],[11.45,31.78,11.76]],1.28,ash[2]);
oval(9.32,31.95,12.83,4.3,2.88,4.01,ash[2],2.15);
oval(9.32,33.22,12.83,4.57,1.08,4.35,ash[4],2.85);
oval(9.32,33.87,12.83,3.41,.7,3.53,honey[2],2.42);
for(const [x,z] of [[9,13],[11,12],[7,14]])put(x,34,z,cream[4]);
for(const [x,z] of [[8,11],[12,13],[9,15]])put(x,34,z,jade[4]);
put(10,34,12,orange[4]);put(9,34,11,red[3]);
for(const y of [28,29])put(21,y,8,gold[3]);
}else if(id===9||id===13){
const sun=id===9;
if(sun){
arm(1,[14.25,26.61,-.49],[10.19,18.84,5.23],[9.43,18.75,7.26]);
arm(-1,[-15.77,27.82,3.76],[-13.31,32.74,9.17],[-12.47,35.02,10.14]);
}else{
arm(-1,[-16.43,22.27,1.33],[-8.93,17.43,12.95],[-6.79,17.12,13.32]);
arm(1,[17.76,22.43,2.43],[12.66,25.28,10.85],[10.77,26.33,12.17]);
}
a.use('tools');

for(let i=0;i<3;i++)for(let j=0;j<84;j++){
const t=tau*j/84,k=cos(t),x=sin(t),r=i*.49;
const X=sun?-13.1+(4.59+r)*x:6.36+(6.83+r)*x+3.51*k;
const Y=sun?27+(11.86+r)*k:21.87+(8.78+r)*k;
const Z=sun?6+i+1.11*x-8.97*max(0,k-.51):12+i*.88-2.55*k;
oval(X,Y,Z,1.12,1.18,1.14,honey[1+(floor(j/2)+i)%4]);
}
if(sun){
path([[-10,37,5],[-13,39,3],[-13,38,-7],[-17,29,-9],[-17,17,-8],[-13,13,-8],[-11,18,-8]],1.57,oak[3]);
for(const y of [22,23,24])path([[-18,y,5],[-18,y,8]],.76,cream[4]);
path([[-19,24,7],[-18,22,10],[-16,21,9],[-15,20,9]],.88,red[2]);
put(-17,21,10,gold[3]);
}else{
for(const x of [1,2,3])path([[x,12,13],[x,14,16]],.85,umber[1]);
path([[2,12,16],[3,14,16],[4,14,17],[4,12,17],[3,12,16]],.79,cream[4]);


a.use('foreL');
path([[-7,17,14],[-8,18,15],[-8.6,20,15],[-9,21.57,15]],1.19,honey[3]);
for(let n=0;n<7;n++){
const piece='cord'+n;a.use(piece);a.anchors[piece]=[-.5,.5,0];
box(1,0,0,1.45,.83,.88,honey[n%2?2:3]);
put(1,1,0,honey[4]);put(0,0,1,honey[2]);put(2,0,1,honey[3]);
}
}
}else if(id===4){

arm(-1,[-13.1,24.1,1.87],[-9.97,22.2,9.36],[-8.27,21.85,10.37]);
arm(1,[13.65,24.53,2.74],[9.61,25.17,10.38],[7.97,25.33,11.86]);
a.use('book');
for(let x=-10;x<=10;x++)for(let z=7;z<=17;z++){
const y=21.65+abs(x)*.21+.12*(z-11);
box(x,y,z,.51,.55,.53,jade[1]);
if(abs(x)===10||z===7||z===17)put(x,y,z,gold[2]);
if(abs(x)<10&&z>7&&z<17){
box(x,y+.92,z,.54,.81,.52,cream[3]);
put(x,y+1.48,z,abs(x)>1&&z%2===0&&z<16?umber[3]:cream[5]);
}
}
path([[0,22,15],[1,22,18],[1,18,18]],.74,red[3]);
for(const x of [-9,9])for(const z of [8,16])put(x,22+abs(x)*.21+.12*(z-11),z,gold[4]);
path([[1,18,18],[2,17,18]],.65,gold[3]);
put(1,16,18,red[3]);put(3,16,18,red[2]);
for(let n=0;n<5;n++){
const piece='leaf'+n;
a.use(piece);a.anchors[piece]=[-.5,.5,0];
for(let z=7;z<=17;z++){
const y=.12*(z-11);
box(.5,y,z,.65,.53,.51,n>0&&n<4&&z%2===0&&z<16?cream[1]:cream[5]);
}
}
}else if(id===5){

arm(1,[13.25,24.29,.78],[8.18,22.14,8.12],[6.78,21.78,10.66]);
arm(-1,[-12.64,24.61,2.58],[-6.46,26.86,9.17],[-4.57,27.38,10.28]);
a.use('logbook');
for(let x=-7;x<=9;x++)for(let h=0;h<=11;h++){
const y=18+h+.19*x,z=13.54-.38*h;
const leather=x===-7||x===9||h===0||h===11;
box(x,y,z,.58,.54,.87,leather?umber[1]:cream[3]);
put(x,y,z+1.38,x===-6||x===8||h===1||h===10?gold[2]:umber[2]);
}
for(let n=0;n<24;n++){
const u=n*PI/12;
put(1.5+3.07*cos(u),24+2.83*sin(u),13.26-1.12*sin(u),gold[3]);
}
path([[-8,16.65,14.37],[-8,27.76,10.19]],1.07,umber[1]);
for(const h of [18,21,25,27])box(-8,h,14-.38*(h-17),1.1,.5,1,gold[3]);
for(let i=-2;i<=2;i++)put(1+i,24+i,13.9-.38*i,i>0?red[3]:gold[4]);
a.use('quill');
path([[-1,27.75,10.34],[-8.54,30.84,10.51],[-13.34,35.62,10.62]],.74,gold[3]);
path([[-7.31,30.86,10.54,.87],[-11.17,33.4,10.81,1.59],[-15.4,37.64,10.79,.47]],1.2,cream[4]);
path([[-6.42,29.45,11.07],[-14.36,36.68,11.54]],.56,cream[2]);
for(const i of [0,2,4])path([[-10-i,32+i,11],[-12-i,33+i,11]],.62,cream[5]);
put(-1,28,11,night[1]);
a.anchors.quill=a.anchors.foreL;
}else if(id===15){

arm(-1,[-14.2,23.53,1.82],[-8.42,20.83,8.3],[-6.84,20.51,10.03]);
arm(1,[14.48,25.12,1.73],[9.21,29.54,8.92],[8.17,30.04,10.41]);
a.anchors.rifle=[0,24.69,10.88];
a.geometry={rifle:DeckMusket.portrait()};
}else if(id===10){

arm(-1,[-15.4,33.42,3.7],[-13.88,41.64,4.72],[-11.14,43.72,4.63]);
for(let n=0;n<3;n++)path([[-12.3,44.25,4.75-n],[-9.54,47.21,5.57-n],[-8.61,48.9,5.92-n]],.77,k[n===1?4:3]);
arm(1,[15.29,26.69,4.17],[13.94,32.12,10.41],[14.25,33.72,11.59]);
a.use('tools');
path([[13.53,29,11.12],[15.67,39.61,12.81]],1.03,gold[2]);
const center=[16,42.22,13];
for(let x=-5;x<=5;x++)for(let y=-6;y<=6;y++){
const d=x*x/25+y*y/36;
if(d>1.08)continue;
const X=center[0]+x*.82,Y=center[1]+y,Z=center[2]-.6*x;
oval(X,Y,Z,.85,.87,.87,d>.74?gold[x<0?4:2]:honey[1]);
if(d<.71){
put(X-1,Y,Z-1,x+y===1||x+y===2?'#f1fffd':x+y<0?'#6dabc2':'#add6db');
put(X+.68,Y,Z+.84,d<.2||abs(x)===abs(y)||!x||!y?gold[3]:honey[1]);
}
}
for(let i=0;i<3;i++)oval(15.08,37.23-i*.63,13,1.61-i*.31,.57,1.52,gold[3]);
oval(17,42.2,14.2,1.51,1.84,1.07,jade[3]);put(17,43,15,jade[5]);
for(const y of [36,48])put(16,y,14,gold[5]);
}else if(id===3){
arm(1,[12.24,21.24,2.46],[11.77,25.31,8.42],[11.5,26.75,9.29]);
arm(-1,[-12.71,21.69,-.39],[-8.45,17.82,5.78],[-6.47,18.12,6.83]);
a.use('tools');
oval(11.51,28.29,9.71,2.34,3.17,2.36,jade[2],3.39);
oval(11.23,28.52,10.16,2.13,2.9,1.97,jade[4],3.16);
box(11.5,28.84,12.15,1.56,1.53,.47,cream[4]);
path([[11.5,30.12,9.83],[11.5,32.78,9.83]],1.46,jade[2]);
oval(11.53,32.35,9.89,1.93,.83,1.92,gold[3],3);
oval(11.48,33.61,9.83,1.09,.73,1.17,oak[3],3);
for(const y of [26,27,30])put(10,y,11,jade[5]);
put(10,31,10,cream[5]);put(11,33,11,gold[4]);put(11,34,10,honey[4]);
for(let n=-1;n<=1;n++){put(11+n,29,13,red[2]);put(11,29+n,13,red[2])}
}else if(id===0){

arm(-1,[-14.67,27.36,1.46],[-14.18,35.31,7.72],[-14.17,37.12,8.48]);
arm(1,[13.26,25.34,2.1],[7.72,25.64,8.71],[6.66,26.23,9.65]);
a.use('rope');
for(let i=0;i<=30;i++){
const t=i/30,x=-13.8+.7*sin(t*6),y=18+i,z=8+2.5*t;
oval(x,y,z,1.37,.89,1.38,oak[i%2?3:2]);
put(x+sin(i*1.46),y,z+1.37,honey[4]);
}
path([[-14,19,8],[-13.4,14,8],[-10,13,8],[-6,18,6.2]],1.27,honey[2]);
for(let j=0;j<20;j++){
const theta=j*PI/10;
put(-14+1.42*sin(theta),49+2.14*cos(theta),10.56,ash[4]);
put(-6+1.32*sin(theta),19+1.51*cos(theta),6.75,gold[2]);
}
for(const y of [44,45,46])box(-14,y,10.5,1.96,.53,1.71,y===45?gold[2]:umber[2]);
a.use('tools');
for(let x=-4;x<=4;x++)for(let z=-4;z<=4;z++){
const d=Math.hypot(x,z);if(d>4.1)continue;
put(6+x,27,11+z,gold[d>3?1:2]);
put(6+x,28,11+z,d>3?gold[x-z>=0?4:3]:x*z===0?jade[2]:cream[5]);
if(d>3&&x*z===0)put(6+x,29,11+z,gold[5]);
}
for(let n=-2;n<=2;n++)put(6+n,29,11-n,n>0?red[3]:n===0?gold[4]:denim[2]);
}else if(id===11){

arm(1,[13.52,30.68,6.41],[9.84,41.28,12.83],[7.19,44.66,15.17]);
arm(-1,[-12.33,27.44,2.15],[-6.26,23.34,7.51],[-4.31,23.12,8.48]);
a.use('tools');
for(let n=0;n<=18;n++){
const t=n/18,x=4.81+4.55*t,y=45.94+.66*t,z=11.74+15.7*t;
const band=n===0||n===4||n===10||n>=16;
const r=1.25+1.16*t+(band?.47:0);
oval(x,y,z,r,r,1.12,band?gold[n===17?2:3]:n>10?jade[1]:umber[2]);
put(x-1,y+r,z,band?gold[4]:oak[4]);
}
oval(9.45,46.6,28.48,2.68,2.65,1.07,gold[1]);
for(let x=-2;x<=2;x++)for(let y=-2;y<=2;y++)if(x*x+y*y<=5)
put(9+x,47+y,29,x-y>1?'#497f9e':x+y===0?'#7aafbd':'#142f4a');
put(8,48,29,'#ecffff');put(9,48,29,'#a4d5e7');
}
if([0,10,13].includes(id))a.anchors.tools=a.anchors.foreR;
if(id===9)a.anchors.tools=joints.L.palm;
if(id===8)a.anchors.plane=joints.L.palm;
if([1,2,3].includes(id))a.anchors.tools=joints[id===1?'L':'R'].palm;
if(id===11)a.anchors.tools=[4.81,45.94,11.74];
a.animate=(p,kit,t)=>DeckCrewActs.animate(id,p,kit,t,joints);
return a;
}
function shape(id){
const m=sculpt(),s=profile(id);
if(DeckCrewArt.redraw(m,s))return m;
legs(m,s);tunic(m,s);head(m,s);
m.arms=()=>arms(s,false);
m.signature=()=>arms(s,true);
return m;
}
return {has,profile,shape,work:id=>arms(profile(id),'work')};
})();

;


window.deckFurnish = function deckFurnish(add) {
'use strict';
const timber='#6c3528', plank='#ab5933', oak='#d88040', honey='#efa94c',
brass='#ffd275', iron='#35344a', steel='#74758a', shadow='#262437',
ivory='#fff0c6', white='#ffffee', teal='#2b8991', mint='#93e2cf',
red='#d73a38', ember='#ff6b28', green='#63a456';
let deck=1;
const put=(x,z,y,w,d,h,color)=>add(deck,x,z,y,w,d,h,color);


function light(x,z,y) {
put(x,z,y,4,4,1,iron);
put(x,z,y+1,3,3,4,'#ffed80');
put(x,z,y+5,4,4,1,honey);
put(x,z,y+6,2,2,1,timber);
}
function partition(x) {
const gunBay=x===381||x===215;


for(let j=0;j<4;j++){
const cut=x===381&&j>=2;
put(x,cut?-17:gunBay?-21:-25,j*4,2,cut?10:gunBay?18:26,4,j%2?plank:oak);
}
put(x,x===381?-17:gunBay?-21:-25,16,3,x===381?10:gunBay?17:22,1,honey);
for(const z of [gunBay?-30:-37,-12]){
const h=x===381&&z===-30?8:16;
put(x,z,0,4,3,h,timber);
put(x,z,h,4,3,1,brass);
}
light(x,-12,17);
put(x,gunBay?22:24,0,2,gunBay?16:22,5,plank);
put(x,gunBay?22:24,5,3,gunBay?15:17,1,honey);
for(const z of [14,gunBay?30:34]){
put(x,z,0,4,3,6,timber);
put(x,z,6,4,3,1,brass);
}
}


const prints=new Map();
function sprite(name,x,z,y,pitch,w,d,h,paint){
if(!prints.has(name)){
const ink=[],cells=new Uint16Array(w*d*h),runs=[],last=new Map();
const pixel=(i,j,k,c)=>{
let n=ink.indexOf(c);
if(n<0)n=ink.push(c)-1;
cells[i+w*(j+k*d)]=n+1;
};
const fill=(i,j,k,a,b,f,c)=>{
for(let v=k;v<=f;v++)for(let u=j;u<=b;u++)for(let t=i;t<=a;t++)pixel(t,u,v,c);
};
paint(pixel,fill);
for(let k=0;k<h;k++)for(let j=0;j<d;j++)for(let i=0;i<w;){
const off=i+w*(j+k*d),c=cells[off];
if(!c){i++;continue}
let a=1,b=1;
while(i+a<w&&cells[off+a]===c)a++;
rows:while(j+b<d){
for(let n=0;n<a;n++)if(cells[off+w*b+n]!==c)break rows;
cells.fill(0,off+w*b,off+w*b+a);b++;
}
const key=[i,j,a,b,c].join(','),prev=last.get(key);
if(prev&&prev[2]+prev[5]===k)prev[5]++;
else{
const run=[i+(a-w)/2,j+(b-d)/2,k,a,b,1,ink[c-1]];
runs.push(run);last.set(key,run);
}
i+=a;
}
prints.set(name,runs);
}
for(const [i,j,k,a,b,f,c] of prints.get(name))put(x+i*pitch,z+j*pitch,y+k*pitch,a*pitch,b*pitch,f*pitch,c);
}
function bench(x,z,w,d,h) {
const a=w*2-1,b=d*2-1,f=h*2-1;
sprite('bench'+w,x,z,0,.5,a+1,b+1,f+1,(p,r)=>{
for(const i of [2,a-5])for(const j of [2,b-5]){
r(i,j,0,i+3,j+3,f-4,timber);
r(i,j,0,i+3,j+3,1,iron);r(i,j,2,i+3,j+3,2,honey);
r(i+1,j,3,i+2,j+3,f-5,plank);
}
r(3,3,f-7,a-3,b-3,f-4,timber);
for(const i of [5,Math.floor(a/2)+1]){
const m=i+Math.floor(a/2)-6;
r(i,2,f-6,m,b-2,f-4,plank);
r(i,2,f-4,m,b-2,f-4,oak);
for(const j of [1,b-1])r((i+m>>1)-1,j,f-5,(i+m>>1)+1,j,f-5,brass);
}
r(0,0,f-3,a,b,f-2,timber);r(0,0,f-1,a,b,f,honey);
for(let j=1;j<b;j+=5)r(1,j,f,a-1,Math.min(b-1,j+3),f,j%2?oak:plank);
for(const i of [1,a-1])for(const j of [1,b-1])p(i,j,f,brass);
});
}
function map(x,z){
sprite('chart',x,z,9,.5,40,20,3,(p,r)=>{
r(1,0,0,38,19,0,ivory);
for(const i of [0,37]){
r(i,0,0,i+2,19,1,'#edbb77');r(i+1,0,2,i+1,19,2,white);
for(const j of [2,17])r(i,j,2,i+2,j,2,timber);
}
for(let i=0;i<8;i++){
r(9+i,5+Math.floor(i/2),0,9+i,9+Math.floor(i/2),0,i%3?mint:teal);
p(12+i*3,15-Math.round(4*Math.sin(i*.85)),0,red);
}
r(26,6,0,32,6,0,plank);r(29,2,0,29,9,0,plank);p(29,6,0,red);
});
}
function box(x,z,y,s) {
sprite('crate'+s,x,z,y,1,s,s,s,(p,r)=>{
const n=s-1;
r(0,0,0,n,n,n,plank);
for(const i of [0,n]){
r(0,0,i,n,n,i,oak);
r(i,0,0,i,n,n,timber);r(0,i,0,n,i,0,honey);r(0,i,n,n,i,n,honey);
for(const j of [0,n]){
r(i,j,0,i,j,n,oak);p(i,j,1,iron);p(i,j,n-1,iron);
}
for(let j=1;j<n;j++){p(j,i,j,oak);p(j,j,n,honey)}
}
});
}
function cask(x,z,y=0){
sprite('cask',x,z,y,.5,20,20,21,(p,r)=>{
for(let k=0;k<=20;k++)for(let i=0;i<20;i++)for(let j=0;j<20;j++){
const a=i-9.5,b=j-9.5,t=Math.hypot(a,b),hoop=k===4||k===5||k===15||k===16;
if(t>10-Math.floor(Math.abs(k-10)/4)+(hoop?.5:0))continue;
const stave=Math.round(8*Math.atan2(a,b)/Math.PI);
p(i,j,k,k===20?(t>7?timber:i%4?oak:plank):hoop?(i===5?steel:iron):stave%2?oak:plank);
}
r(12,9,20,13,10,20,brass);
});
}
function bottle(x,z,y,c) {
sprite('bottle'+c,x,z,y,.5,6,6,12,(p,r)=>{
r(0,1,0,5,4,7,c);r(1,0,0,4,5,7,c);r(1,1,8,4,4,8,c);
r(2,2,9,3,3,11,c);r(2,2,11,3,3,11,brass);
r(1,5,2,4,5,5,ivory);r(1,0,6,1,0,7,mint);
});
}
function bed(x,z,cover,band,tier) {
const shared=tier!=null,top=shared?tier*2:12,w=shared?46:54,d=shared?22:24;
const a=w-1,b=d-1,base=top-7;
sprite('bed'+cover+top,x,z,base*.5,.5,w,d,shared?12:18,(p,r)=>{

r(0,0,0,a,b,2,timber);r(0,0,2,a,b,2,honey);
r(1,1,3,a-1,b-1,6,'#dcb584');r(2,1,4,a-2,b-1,6,ivory);
r(4,3,7,13,b-3,8,ivory);r(5,4,9,12,b-4,9,white);
if(!shared){
r(0,0,3,2,b,14,plank);r(0,2,15,2,b-2,16,oak);
r(0,4,17,2,b-4,17,honey);
for(let j=3;j<b-2;j+=4)r(2,j,7,2,j,13,timber);
}
const edge=shared?19:17;
r(edge,0,3,a-2,b,7,cover);r(edge+1,1,8,a-3,b-1,8,cover);
for(const i of [edge+2,a-6]){
r(i,0,3,i,b,8,band);r(i+2,0,3,i+2,b,8,ivory);
}
for(let i=edge+6;i<a-7;i+=6)for(const j of [4,b-4]){
p(i,j,8,band);p(i-1,j+1,8,ivory);p(i+1,j+1,8,ivory);p(i,j+2,8,band);
}
if(cover===white){
r(29,10,8,41,13,8,red);r(34,5,8,36,18,8,red);
}
for(const i of [0,a-2])for(const j of [0,b-2]){
r(i,j,0,i+2,j+2,10,plank);r(i,j,9,i+2,j+2,9,honey);r(i+1,j+1,11,i+1,j+1,11,brass);
}
});
if(base>0)for(const i of [-1,1])for(const j of [-1,1]){
const from=shared?6:0;
put(x+i*(w-3)*.25,z+j*(d-3)*.25,from,1.5,1.5,base*.5-from,timber);
}
}


for(const x of [178,215,381,424])partition(x);

deck=0;
bed(110,-22,teal,brass);

for(let j=0;j<9;j++)put(111,-38.5,j*3,38,1,2.85,['#80402e','#854833','#713c2d'][j%3]);
for(const y of [3,20])put(111,-37.8,y,38,.5,.6,honey);
for(const x of [95,108,124]){
put(x,-37.3,0,1.8,1,26,timber);
for(const y of [3,20])put(x,-37.1,y,2,1.1,1,brass);
}
light(120,-35,11);
bench(108,22,25,12,9);map(108,22);
put(91,0,0,6,22,17,timber);put(95,0,16,3,20,1,honey);


for(const side of [-1,1]){
const board=(z,y,d,h,x,w,c)=>put(x,side*z,y,w,d,h,c);
board(26,0,34,27,139,2.32,'#3f2422');
const strakes=['#975533','#84432d','#ac5e32','#995030'];
for(let row=0;row<8;row++){
const y=.15+row*3.32;
board(26,y,33.96,3.17,139,2.68,strakes[(row+(side>0?2:0))%4]);

board(17+(row*11)%20,y+.45+(row%2),5+row%5,.31,140.39,.10,'#bf7341');
}
for(const z of [12.45,33.66,41.26]){
board(z,0,1.72,26.95,139,3.6,timber);
board(z-.49,.08,.36,26.78,140.92,.24,oak);
for(const y of [2.3,21.45])board(z,y,2.03,1.22,139,4,iron);
}
for(const y of [3,21,25.5]){
board(26.88,y,31.5,.61,139,4.55,'#633421');
board(26.88,y+.61,31.5,.42,139,4.98,y===25.5?brass:honey);
}

board(9.39,0,2.96,23.65,138.37,1.52,'#482823');
board(10.42,0,2.14,23.6,140.04,3.14,'#552b1e');
board(10.47,.3,1.43,22.72,141.75,.44,'#b56933');
board(9.84,.3,.32,22.72,142.07,.2,honey);
for(const y of [.17,20.6]){
board(10.48,y,2.26,2,140.08,4.34,shadow);
board(10.48,y+1.37,2.38,.59,140.08,4.58,honey);
board(10.48,y+.33,.72,.7,142.34,.28,brass);
}
}

put(139.6,0,23.32,4.25,22.6,3.68,'#442626');
put(139.65,0,23.5,4.75,22.92,.55,honey);
put(139.65,0,26.12,4.8,23.45,.85,brass);
put(142,0,24.06,.36,21.32,1.99,shadow);
for(const side of [-1,1]){
put(142.32,side*6.4,24.84,.29,6.32,.4,honey);
put(142.55,side*2.32,24.58,.52,1.3,.9,brass);
}
for(const [width,base,height,c] of [[3.72,23.56,3.1,shadow],[2.3,23.34,3.78,shadow],
[2.73,24.61,.89,honey],[1.48,24.04,2.12,honey],[.7,23.42,3.36,brass]])
put(c===shadow?142.34:142.75,0,base,c===shadow ? .46 : .42,width,height,c);
put(143.12,0,24.71,.34,.72,.7,ivory);
deck=1;
bench(145,-24,28,12,9);map(145,-24);


for(const spot of window.DeckRoutine?.spots||[])if(spot.pose==='sleep'&&spot.deck===1)
bed(spot.x,spot.bedZ,spot.height>10?'#367685':'#24536d',brass,spot.height);
bed(465,-21.5,white,mint);
sprite('medicine',438,-27,0,.5,38,28,28,(p,r)=>{
r(1,1,0,36,26,25,ivory);r(0,0,26,37,27,27,mint);
r(1,1,0,36,26,2,teal);
for(const i of [2,20]){
r(i,26,4,i+15,26,24,'#cea67e');r(i+1,26,5,i+14,26,23,white);
r(i+6,27,18,i+9,27,19,brass);
}
r(11,27,11,26,27,14,red);r(17,27,5,20,27,20,red);
});
for(const [i,c] of [green,teal,red].entries())bottle(432+i*6,-27,14,c);



deck=2;
for(const x of [163,174,226,238,288,371,439])
cask(x,x<180||x>410?-17.5:-23);
for(const x of [250,262,274])box(x,-23,0,11);
for(const x of [256,268])box(x,-23,11.5,10);
light(288,-23,10.5);


sprite('hearth',320,-27,0,.5,36,32,18,(p,r)=>{
const brick=['#944039','#ad5039','#bd6240'];
r(1,1,0,34,30,15,'#562e33');
for(let k=0;k<16;k+=4)for(let i=1-(k%8?4:0);i<35;i+=8)
r(Math.max(1,i),1,k,Math.min(34,i+6),30,k+2,brick[(i+7+k)%3]);
r(7,30,2,28,31,11,shadow);r(10,30,12,25,31,13,shadow);
for(let i=9;i<27;i++){
const f=4+Math.round(6*Math.abs(Math.sin(i*1.2)));
r(i,31,2,i,31,f,ember);r(i,31,2,i,31,f-2,brass);
}
r(0,0,16,35,31,17,iron);r(0,31,17,35,31,17,steel);
});
sprite('stew',320,-27,9,.25,80,58,55,(p,r)=>{
const rim='#91a6ac',pan='#43465a',shade='#242037';
for(let k=0;k<35;k++)for(let j=0;j<58;j++)for(let i=11;i<69;i++){
const a=i-39.5,b=j-28.5,rho=Math.hypot(a,b),lip=k>=31;
const radius=lip?29:k>=27?26:Math.min(27,17+Math.floor(Math.sqrt(13*k)));
if(rho>radius)continue;
if(rho<24&&k>=32){
if(k===32)p(i,j,k,rho>22?'#ffad42':'#d95122');
continue;
}
const glint=a<-10&&a>-17;
p(i,j,k,lip?(k===34?rim:k===31?shade:steel):
k===25||k===26?honey:k<=3||k===27?shade:glint?(k>11?steel:pan):a>11?iron:pan);
}
for(const i of [0,65]){
for(const j of [19,34])r(i,j,20,i+14,j+4,23,iron);
r(i?76:0,20,20,i?79:3,37,23,steel);
r(i?76:0,21,24,i?79:3,36,24,honey);
for(const j of [19,34])r(i?65:11,j,24,i?68:14,j+3,24,brass);
}
for(const [i,j,c] of [[26,32,green],[45,21,ivory],[34,15,ember],[38,37,honey],
[51,35,green],[32,24,brass],[47,30,ember],[23,21,mint],[34,44,ivory],[52,40,red]]){
r(i,j,33,i+4,j+2,33,c);r(i+1,j+1,34,i+3,j+3,34,c);
}
for(let k=33;k<55;k++){
const i=51+Math.floor((k-33)*.55);
r(i,16,k,i+3,19,k,plank);r(i,19,k,i+1,19,k,honey);
}
});
bench(351,-27,36,14,9);
for(const z of [-30,-24])sprite('bread',341,z,9,.5,20,10,7,(p,r)=>{
r(1,1,0,18,8,4,'#c36923');r(0,2,1,19,7,3,oak);
r(2,1,4,17,8,5,honey);r(3,2,6,16,7,6,'#f7b955');
for(const i of [5,9,13])for(let j=3;j<7;j++)p(i+(j>>1),j,6,ivory);
});
for(const [x,z,c] of [[352,-28,red],[355,-24,green],[351,-23,ember]]){
put(x,z,9,4,4,3,c);
put(x,z,12,1,1,1,green);
}
bottle(361,-30,9,teal);
bottle(366,-30,9,green);

for(const x of [425,430])for(const z of [-20,-15])put(x,z,0,4.5,4.5,4.5,iron);
put(427.5,-17.5,4.5,4.5,4.5,4.5,steel);
for(const x of [227,236,286,354,376])box(x,26.5,0,8);
};

;
/* The officers and the new crew use these stacks. Deck, shore and diving
   figures share immutable geometry, never a transform or an idle timer. */
window.DeckOfficers=(()=>{
'use strict';
const T=THREE,{captain,pilot,coords,keyOf}=DeckOfficerShapes;
const {sin,cos,abs,PI,max,min,round}=Math,unit=.35;
const material=new T.MeshLambertMaterial({vertexColors:true});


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

officer.clearance=fit.heavy?unit:0;
officer.eye=new T.Vector3((fit.heavy?5:4)*unit,(fit.S+11.25)*unit,
(fit.slim?10.6:fit.heavy||id===8||id===12||id===14?10:9.45)*unit);
}
let coin=null,angle=0;
if(signature){
const kit={};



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


const gap=(water?.19:fit?.15:side>0?.17:.13)*sweep+(water?.74:.50)*lift;
if(!officer.carry)arm.rotation.z=side*max(gap,arm.rotation.z*side);
anchor(arm,fit?fit.S*unit:baseY(id===6),true);
}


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


const delta=new T.Vector3();
if(fit){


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


function stride(leg,foot,limit,slope){
const a=leg.rotation.x=max(-limit,min(limit,leg.rotation.x*.86));
const dx=slope?.x||0,dz=slope?.z||0;
const along=sin(a)+dz*cos(a);
let support=along*(along>0?foot.front:foot.back);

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
return {parts,officer};
}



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


function flight(c,spread=0){
const to=c.path?.[0];
if(!c.climbing||!to||to.y===c.y)return null;
const helm=min(c.y,to.y)<198,count=helm?12:10;
const top=helm?159.25:198+40*Math.floor((min(c.y,to.y)-198)/40);
const progress=(c.y-top)*count/(helm?38.75:40);
const rise=helm?31/count:(32+min(spread,5))/count;
return {progress,run:helm?32/count:26/count,rise,down:to.y>c.y?1:-1,count};
}


const clamp01=x=>max(0,min(1,x));
function wheelStep(point,c){
if(c.id!==6||c.deck!==-1||c.x>119)return;
const t=clamp01((c.z+22)/21);
point.x-=2.55*sin(PI*Math.sqrt(t))*clamp01((c.x-108)/10);
}



const pilotRun=3.42,pilotCross=32.6;
const pilotOffset=c=>clamp01((118-c.x)/22);
function cutterPoint(point,c,stage){
if(c.id!==6&&c.id!==7)return;
if(c.id===7&&c.deck===-1){

const off=pilotOffset(c);
point.x=236.3-pilotRun*off-sin(PI*off);
point.z+=pilotCross*off;
return;
}
if(stage==='rail'&&c.id===6&&c.x>=118&&c.x<179){

const turn=clamp01((c.x-118)/17),along=clamp01((c.x-135)/44);
point.x=236.3-2.3*sin(PI*Math.sqrt(turn))+along*(240+61*.397-236.3);
point.z=-12.1+18*turn-2.6*along**3;
}else{
const aft=clamp01((259-point.x)/19);
const helm=clamp01((-point.z+3)/9);
point.x-=3.7*aft*helm;
wheelStep(point,c);


point.x+=6.87*clamp01((c.z-6)/21)*clamp01(1-abs(c.x-210)/31);
point.z+=6.85*clamp01((21-abs(point.x-303))/10)*clamp01(1-abs(point.z)/9);
}

for(const [x,z] of [[265,11],[359,3]]){
point.y+=.92*clamp01((21-abs(point.x-x))/3)*clamp01((18-abs(point.z-z))/3);
}
}


function cutterPilotYaw(c,normal){
if(c.deck!==-1)return normal;
if(!c.moving)return c.x<118?PI-Math.atan2(pilotRun,pilotCross):normal;

const yaw=Math.atan2(pilotRun+PI*cos(PI*pilotOffset(c)),pilotCross);
return c.dx>0?PI-yaw:-yaw;
}
function railYaw(c){
const out=clamp01((c.x-118)/4),around=clamp01((c.x-132)/7);
return (1-out+around)*PI/2-.12*around-.66*clamp01((c.x-171)/13);
}
return {owns,rig,tick,wheelArm,blocks,cutterPoint,cutterPilotYaw,wheelStep,railYaw,flight,stackGeometry:cells=>shell('',cells,[0,0,0],1)};
})();
