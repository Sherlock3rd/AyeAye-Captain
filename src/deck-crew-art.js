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
// Sweep a painted lock around the skull. A broken ridge of lighter colour
// catches the sun. The tips narrow in all three axes.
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
 // Box pleats in deep blue. The hem rises at the windward hip and the
 // folds fan out from the seam, including their dark inside surfaces.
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
 // Linen peeks through the waistcoat in a narrow off-centre wedge.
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
 // Crooked belt, small tongue buckle and the loop on the other hip.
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
 // Three brass keys, each a different cut, hanging diagonally over the skirt.
 for(let i=0;i<16;i++){
  const t=i*PI/8;put(-4+1.22*cos(t),17+1.1*sin(t),7.23,g[i<8?3:2]);
 }
 for(let i=-1;i<=1;i++){
  line([[-4+i,16.17,7.5],[-4+1.48*i,13.71-.54*i,9.37]],g[i?2:3],.63);
  put(-3.55+1.56*i,14-i*.54,9.77,g[3]);
 }
 // The short neckerchief lies over the bib and under the two side locks.
 // Paint the two tucks against the actual jacket depth; neither floats
 // across a sleeve or follows the turning head.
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
  // The hoop hangs below the ear, in front of the longer side locks.
  if(q<0||!juzi)for(let n=0;n<19;n++){
   const t=tau*n/19;
   put(q*(R+.45)+1.16*cos(t),Y-5+sin(t)*1.71,4.84,g[n<8?2:3]);
  }
 }
 if(juzi)waves(m,s,J,Y,B);
 else bobbed(m,s,J,Y,B);
 // A relaxed, closed smile, or the little w-shaped
 // smile worn by the girl with the cat. Attach inks to the near cheek.
 const paint=(x,y,color,h=0)=>front(x,y,color,h);
 for(const q of sides){
  const X=q*4;
  const iris=juzi?'#713625':'#2f76cb',light=juzi?'#cd7732':'#72e5ff';
  // The eyelids lift towards the temples. Short brushstrokes at this scale
  // leave room for sclera, a dark pupil and a tilted catchlight.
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
  // Small closed smile. The corners rise just one cell.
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
 // The bulk of the hair is behind the shoulders. The wind pulls the
 // lower locks left while both front locks still finish at the chest.
 for(let i=0;i<=17;i++){
  const a=PI*i/17,x=10.56*cos(a),z=-9.47*sin(a),q=cos(a),w=sin(2.17*i);
  const y=J-7.55+2.23*w;
  lock(m,[[x*.52,B+8,z*.71,2.22],[x*.93,B+3,z-1.25,2.56],
    [x*1.16+.58*w,Y+1,z*1.15-1.57,2.09],[x*1.24-1.38+w,J+2,z*1.32-.66,2.33],
    [x*1.33-3.71,J-2.4,z*1.31+1.37*w,2.15],[x*1.27-3.6+w,y+2,z*1.31+1.4,1.49],
    [x*1.35-6.62+w,y,z*1.21+.47,.42]],hair,i%3?1:0,[q,0,-sin(a)],i%4===2?4:2);
 }
 // Parted fringe, a cowlick and long loose ringlets beside the face.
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
 // A round mandarin with a dimple, bright zest and two serrated leaves.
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
 // A low navy cap with pink ear linings, two brass eyes and stitched whiskers.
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
// Rolled linen sleeves, bent elbows, distinct wrists, hands and fingers.
// Pose coordinates follow the artwork, not a rotation of the idle sleeve.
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
   // The bent forearm and the segment rotate about the same elbow.
   // The segment is a separate closed piece so it can disappear at the bite.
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
   // Fruit, white pith, a missing segment and three curling strips of peel.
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
   // Relaxed arms meet behind the back while the kitten naps on the cap.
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
   // At the bottom, the fingers close against the peeled orange. At
   // the top, the same two fingers bring just one segment to her lips.
   kit.bite.rotation.set(1.2*(1-raise),-.31*(1-raise),0,'YXZ');
   kit.segment.quaternion.copy(kit.bite.quaternion);
   kit.segment.visible=u<1.54||u>3.79;
   p.armL.rotation.x=.017*sin(u*2*PI/4.15);
   p.body.rotation.z=.016+.012*sin(u*4*PI/4.15);
  }else{
   // She looks up at the weight on the brim. The cat stirs, flicks
   // its tail once and settles with its paws still resting on the cap.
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
 // Lie across the crown. The white forelegs hang over the forehead behind
 // the brim. Leave a white blaze from the brow down to the little pink nose.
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
