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
 // label, shoulder, chest, waist, depth, head, hip, arm pivot, palm x/y, clothing, hair, complexion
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
 // Raised linen collar and folded lapels.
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
  // Cut tools rising from an open leather pocket.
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
  // A stitched constellation along the violet shoulder cape.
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
 // Larger noses and short whiskers carry the two middle-aged woodworkers.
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
 // The two existing portraits share a turned-up brim, but their crowns,
 // hat pins, hair and accessories are distinct.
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
  // Folded chef's hat, with an off-centre, gathered crown.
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
  // Ivory band over a close pixie cut, with a red sprig tucked into it.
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
  // Oilskin cap, dull grey at the seams, yellow pencil over the ear.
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
  // High knot, lacquer red ribbon and a single heavy, tapering fall of hair.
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
  // The front of the tricorn rolls up to reveal the brass edging.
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
// The resting cuff and the bent-arm cuff are two real volumes. Articulate
// the whole resting arm at the shoulder during work, steering and walking.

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
  // A bent sleeve with a separate forearm for grips close to the face
  // or across the chest. Keep the elbow outside the jacket.
  for(const q of both){
   const x=q*(hinge+5.4),y=S-9.65;
   arm(q,[x,y,2],[x-q*1.6,y+.3,11.46],[x-q*2,y+.4,13.56]);
  }
  a.joints=joints;
  return a;
 }
 // Each tool is built around its grip in the same local coordinates.
 if(id===8){
  // The beam bears on the right deltoid. Fingers curl over its upper edge.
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
  // Chamfer both striking faces and set rivets into the two hoops.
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
  // A laugh, palm over the waist and a well-used soup ladle.
  arm(-1,[-16.49,22.58,3.72],[-8.52,21.27,12.92],[-6.08,21.29,14.25]);
  for(let n=0;n<4;n++)path([[-6.45,22.67-n,15.26],[-2.86,23.1-n,15.82]],.77,k[n%2?3:2]);
  arm(1,[17.54,22.5,2.17],[16.57,28.5,8.47],[16.32,30.19,9.51]);
  a.use('tools');
  // A deep, level bowl. The near rim can meet the lower lip without
  // the ladle shaft passing through the beard.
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
  // Three laid rope loops. Alternate strands as the twist travels around.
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
   // The loose end threads through the left fist. The other end stays
   // attached to the lower coil even as it rolls in the right hand.
   a.use('foreL');
   path([[-7,17,14],[-8,18,15],[-8.6,20,15],[-9,21.57,15]],1.19,honey[3]);
   for(let n=0;n<7;n++){
    const piece='cord'+n;a.use(piece);a.anchors[piece]=[-.5,.5,0];
    box(1,0,0,1.45,.83,.88,honey[n%2?2:3]);
    put(1,1,0,honey[4]);put(0,0,1,honey[2]);put(2,0,1,honey[3]);
   }
  }
 }else if(id===4){
  // A deep green almanac, gilt board edges and a flexible page.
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
  // Her log rests on her right forearm while the quill follows the left.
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
  // The brass-banded barrel rests across both gloved hands.
  arm(-1,[-14.2,23.53,1.82],[-8.42,20.83,8.3],[-6.84,20.51,10.03]);
  arm(1,[14.48,25.12,1.73],[9.21,29.54,8.92],[8.17,30.04,10.41]);
  a.anchors.rifle=[0,24.69,10.88];
  a.geometry={rifle:DeckMusket.portrait()};
 }else if(id===10){
  // Lift a gilt mirror and comb the forelock with the other hand.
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
  // Look down at the compass without letting go of the climbing line.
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
  // The near end of the brass tube is just in front of the spectacles.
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
