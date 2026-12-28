/* The central arcade stays navigable. Everything above it is built in
 * local ship-voxel coordinates, behind the divers and the marked cache. */
(function(root){
'use strict';
const {PI,sin,cos,ceil,round,abs,hypot,max}=Math;
const iron='#263135',rust='#755042',brass='#b77a38',rim='#ffd171',bronze='#80512c',
 verdigris='#397063',jade='#589680',oak='#915030',pine='#c07c3d',cut='#ecb76c',
 tar='#402a26',red='#9f3928',cloth='#e2c07d',dusk='#20353b';
function build(p,kind,{a,y,z,side,colors}){
 const [shade,stone,wall,light,cap]=colors;
 const box=(x,h,w,d,c,face=0,thick=18)=>p(a+x*side,z+face,y+h,w,thick,d,c);
 function beam(x0,h0,x1,h1,size,c,face=0){
  const n=max(1,ceil(hypot(x1-x0,h1-h0)/size));
  for(let j=0;j<=n;j++){
   const t=j/n;
   box(x0+round((x1-x0)*t),h0+round((h1-h0)*t)-size*.5,size+.5,size+.5,c,face,size);
  }
 }
 function ring(x,h,r,ry,size,c,face=0,tilt=0,start=0,end=2*PI){
  const n=ceil(max(r,ry)*(end-start)/size*1.19);
  for(let i=0;i<=n;i++){
   const q=start+(end-start)*i/n,u=r*cos(q),v=ry*sin(q);
   box(x+round(u*cos(tilt)-v*sin(tilt)),h+round(u*sin(tilt)+v*cos(tilt)),size+.4,size+.4,
    c[i%n<n*.4?1:0],face,size);
  }
 }
 function flag(x,h,len=59){
  box(x,h-54,5,90,oak);box(x,h+33,9,7,rim);
  for(let i=0;i<len;i+=4){
   const rise=round(3*sin(i*.15)),tear=round((i/len)**3*(11+9*sin(i*.43)));
   box(x+i+4,h+rise+tear,4.1,27-tear,i%7<2?'#c15232':red);
   if(i<20)box(x+i+4,h+12+rise,4.1,4,cloth,11,3);
  }
 }
 function base(w,h){
  box(0,-4,w,h+4,shade,-16,48);
  for(let row=0;row<h;row+=16){
   for(let i=-3;i<=3;i++){
    const x=w*i/7;
    box(x,row,w/7-.6,15,(row/16+i)%3?stone:wall,9,16);
    if((row/16+2*i)%5===0)box(x-3,row+10,w/12,4,light,17,2);
   }
  }
  box(0,h-7,w+12,9,light,2,54);box(0,h+2,w+18,5,cap,2,58);
 }
 function roof(h,w){
  for(let i=0;i<12;i++){
   const span=w*(1-i/12);
   box(0,h+i*6,span,7,i%3?'#2b554e':'#376d5e',0,76);
   if(!(i%2))box(-span*.26,h+i*6,span*.32,4,jade,40,3);
  }
  box(0,h+69,4,23,brass);box(0,h+86,11,10,rim);
 }
 function post(x,h){
  box(x,0,14,h,tar);box(x-3,0,6,h,pine,10,4);
  for(let i=0;i<h-6;i+=38)box(x,i,19,6,iron,0,27);
 }
 function crate(x,h){
  box(x,h,46,40,oak,0,28);
  for(const v of [-16,16])box(x+v,h,6,40,tar,16,5);
  for(const n of [0,32])box(x,h+n,45,7,pine,19,4);
  beam(x-14,h+5,x+14,h+34,5,cut,24);
 }
 function wheel(x,h,r,face=24){
  for(let i=0;i<8;i++){
   const v=i*PI/4;
   beam(x,h,x+r*cos(v),h+r*sin(v),r>20?8:4,pine,face);
  }
  ring(x,h,r,r,9,[tar,oak],face+2);
  ring(x,h,r-7,r-7,5,[bronze,cut],face+5);
  box(x,h-7,15,16,iron,face+9,10);box(x,h-3,7,7,rim,face+14,7);
 }
 function grate(){
  base(144,148);
  box(0,0,91,108,dusk,22,10);
  for(let j=-3;j<=3;j++){
   box(j*13,0,5,105,iron,29,4);box(j*13-1,5,2,95,'#69665a',32,2);
  }
  for(const i of [18,67,102])box(0,i,94,6,bronze,31,7);
  for(const d of [-1,1]){
   box(d*51,0,10,103,light,28);
   box(d*51,94,18,11,cap,29);
  }
  box(0,104,130,12,light,28);box(0,111,135,5,cap,30);
 }
 switch(kind){
  case 'orrery':{
   base(152,36);
   for(let i=0;i<7;i++)box(0,40+6*i,78-i*9,6,i%2?brass:bronze,0,32);
   const h=159;
   ring(0,h,86,86,8,[bronze,rim]);
   ring(0,h,79,79,4,[brass,brass],9);
   for(let i=0;i<24;i++){
    const angle=i*PI/12;
    box(76*cos(angle),h+76*sin(angle),i%3?4:8,i%3?5:8,rim,17,5);
   }
   ring(0,h,98,25,6,[brass,rim],26,.45);
   ring(0,h,86,35,6,[bronze,brass],19,1.94);
   beam(-31,h-94,31,h+100,5,brass,11);
   for(let j=-4;j<=4;j++)box(0,h+j*5,47-j*j*1.8,6,j<2?'#479278':'#84cfa3',33,15);
   ring(0,h,29,29,6,[brass,rim],41);
   box(75,h+48,16,14,rim,40);box(-67,h-62,13,13,cut,37);
   break;
  }
  case 'crane':{
   post(-40,208);post(-57,162);
   beam(-48,60,77,206,13,tar);beam(-48,60,77,206,6,pine,8);
   box(14,197,196,13,oak);box(14,208,201,5,cut);
   for(const x of [82,94])beam(x,200,x,82,3,cut,8);
   ring(88,195,11,11,5,[iron,bronze],16);
   box(88,80,21,23,oak,15);box(88,79,12,12,brass,26);
   for(const v of [-1,1])beam(88,82,88+v*21,52,3,cloth,9);
   crate(88,13);crate(-95,0);wheel(-49,65,34);
   break;
  }
  case 'anchor':{
   for(const x of [-86,86])post(x,211);
   box(0,198,201,13,oak);box(0,211,206,5,pine);
   ring(0,179,14,14,6,[rust,cut]);
   box(0,42,13,129,iron);box(-4,43,3,120,'#727a69',10,2);
   box(0,134,96,15,oak,14);box(0,145,99,5,cut,21);
   for(const v of [-1,1]){
    box(33*v,134,7,18,iron,24,5);
    beam(0,37,51*v,57,12,iron);
    beam(51*v,57,64*v,90,10,iron);
    for(let i=0;i<6;i++)box(v*(61+i),77+4*i,32-i*5,4,iron);
   }
   crate(-101,3);break;
  }
  case 'fort':
  case 'watch':{
   base(157,138);
   box(0,3,56,86,dusk,19,7);box(0,87,78,8,light,22);
   for(const x of [-54,54])box(x,49,10,52,iron,18,5);
   for(let i=-3;i<=3;i++)box(i*24,143,15,i===-1?7:22,light,0,45);
   if(kind==='fort'){
    box(12,157,102,22,oak,25,22);box(13,175,132,25,iron,25,23);
    for(const x of [-22,45])wheel(x,156,14,38);
    for(const x of [-42,-13,79])box(x,170,9,35,rust,28,31);
    box(84,174,13,29,iron,30,33);
    box(8,193,103,4,'#718178',39,4);
    flag(-64,190,31);
   }else{
    for(const x of [-55,55])post(x,220);
    box(0,211,144,9,oak);box(0,219,159,5,pine);
    for(let i=0;i<7;i++)box(0,224+i*6,158-21*i,6,i%3?verdigris:jade,0,65);
    flag(0,273);
   }
   break;
  }
  case 'mill':
   base(141,115);roof(120,163);
   wheel(41,92,82,46);
   box(-48,11,29,79,oak,22);box(-48,83,39,8,pine,28);
   break;
  case 'lantern':
  case 'beacon':{
   base(104,158);
   for(let j=0;j<3;j++){
    box(0,25+j*40,14,26,iron,18,4);
    box(0,50+j*40,23,6,light,19,6);
   }
   box(0,160,163,8,stone,0,71);box(0,168,166,5,cap,0,72);
   if(kind==='lantern'){
    for(const x of [-48,48])box(x,172,10,61,bronze,3,40);
    for(let i=-3;i<=3;i++)box(i*11,179,11,44,i===0?rim:abs(i)===1?brass:verdigris);
    for(const h of [175,222])box(0,h,119,7,brass,0,56);
    for(const x of [-20,20])box(x,172,6,58,iron,12);
    for(let i=0;i<9;i++)box(0,228+i*5,134-14*i,6,i%3?verdigris:jade,0,56);
    box(0,273,4,26,brass);box(0,288,23,6,rim);
   }else{
    for(let i=0;i<7;i++)box(0,173+7*i,65+i*12,8,i%2?iron:rust,0,51);
    for(let i=-3;i<=3;i++){
     const h=29+round(19*cos(i*2));
     beam(i*12,221,i*17,221+h,8,tar);
    }
    box(0,220,146,7,brass,3,61);
   }
   break;
  }
  case 'abbey':{
   base(150,182);
   for(const x of [-48,0,48]){
    box(x,4,31,68,dusk,19,9);ring(x,69,15,19,6,[wall,cap],26,0,0,PI);
    box(x,3,4,70,brass,25);
   }
   ring(0,133,45,45,10,[bronze,cap],23);
   for(let i=0;i<8;i++){
    const v=i*PI/4;
    ring(19*cos(v),133+19*sin(v),17,8,6,i%2?[jade,verdigris]:[brass,rim],30,v);
   }
   box(0,128,14,15,rim,39);
   roof(189,173);break;
  }
  case 'moons':{
   for(const s of [-1,1]){
    const x=s*69;
    for(const v of [-1,1])box(x+v*58,0,22,112,stone);
    ring(x,112,58,63,18,[wall,light],0,0,0,PI);
    ring(x,112,63,68,7,[brass,cap],12,0,0,PI);
    beam(x,166,x,137,3,brass);
    ring(x,100,32,33,9,[brass,rim],10,0,s===1?-.28*PI:.72*PI,s===1?1.16*PI:2.16*PI);
   }
   box(0,0,24,178,wall,14);box(0,169,43,13,light,17);box(0,182,48,7,cap,18);
   break;
  }
  case 'organ':{
   base(157,37);
   for(let i=-6;i<=6;i++){
    const height=75+abs(i)*18+round(26*cos(i*.86));
    box(i*13,42,11,height,bronze);box(i*13-2,42,6,height,brass,10,4);
    box(i*13-3,42,2,height,rim,14,2);
    box(i*13,height+33,13,9,rim,0,24);box(i*13,height+22,9,6,iron,10,5);
   }
   for(const h of [62,97])box(0,h,180,10,oak,19);
   for(let i=-9;i<=9;i++)box(i*7,42,6,i%3===0?12:9,i%3===0?tar:cloth,23);
   break;
  }
  case 'garden':{
   base(130,34);
   for(let j=0;j<3;j++){
    const h=39+52*j;
    box(0,h,24,39,wall);box(-6,h,6,35,cap,10,4);
    for(let k=0;k<5;k++)box(0,h+32+k*5,42+18*k-j*15,5,k===4?cap:light,0,48);
   }
   ring(0,197,15,15,7,[brass,rim]);
   for(let d=-1;d<=1;d+=2)for(let k=0;k<26;k++)
    box(d*(42+round(6*sin(k*.61))),123-k*4,7,7,k%4?verdigris:jade,28);
   break;
  }
  case 'theatre':
  case 'market':
  case 'post':{
   const stall=kind==='market',stage=kind==='theatre';
   for(const x of [-80,80])post(x,161);
   box(0,150,203,12,oak);box(0,162,210,6,cut);
   if(stage){
    for(let i=0;i<7;i++){
     box(0,170+i*8,201-27*i,9,i%3?wall:light,0,60);
     for(const v of [-1,1]){
      const h=133-abs(i-4)*11;
      box(v*(52+i*8),162-h,8,h,i%2?'#6b2826':red,8,9);
      box(v*(52+i*8),160-h,8,5,brass,14,5);
     }
    }
    for(let i=0;i<4;i++)box(0,i*11,220-i*24,10,i%2?stone:light,0,66);
   }else{
    for(let i=-6;i<=6;i++){
     const h=round(11+6*sin(i*7.33));
     box(i*16,154,16,20,i%2?red:cloth,0,64);box(i*16,153-h,16,h+3,i%2?'#a64427':cut,27);
    }
    box(0,56,172,13,oak);box(0,67,176,5,pine);
    if(stall){
     crate(53,73);crate(-35,5);crate(39,3);
     for(const x of [-50,-15])ring(x,91,16,16,8,[bronze,cut],6);
    }else{
     flag(0,213,70);
     box(0,77,76,50,brass,10);box(0,83,68,41,cloth,20);
     for(const v of [-1,1])beam(0,95,v*32,122,5,bronze,30);
     crate(-59,3);
    }
   }
   break;
  }
  case 'registry':
   grate();roof(154,167);
   box(0,115,10,35,brass,42);
   box(0,124,126,6,rim,40);
   for(const v of [-1,1]){
    for(const s of [-1,1])beam(v*56,123,v*56+s*17,86,3,brass,40);
    box(v*56,81,39,6,rim,42);box(v*56,75,28,6,brass,42);
   }
   break;
  case 'crown':
   grate();
   for(const j of [-2,-1,0,1,2]){
    const h=j%2?39:69;
    for(let i=0;i<6;i++)box(j*27,153+i*h/6,27-i*3,h/6+1,i<2?bronze:brass);
    box(j*27,151+h,13,13,rim,8);
   }
   box(0,158,147,13,rim,13);box(0,158,15,13,red,25);
   break;
  case 'tide':
   base(141,98);
   for(let i=-2;i<=2;i++)box(i*28,0,15,62,dusk,20);
   box(-21,0,25,239,oak,33);
   for(let j=0;j<17;j++)box(-21,10+j*14,j%4===0?46:21,j%4===0?7:4,cloth,44,6);
   box(12,133,56,8,red,41);box(42,119,19,33,brass,42);
   break;
  default:throw Error('Unknown submerged landmark '+kind);
 }
}
if(typeof module!=='undefined'&&module.exports)module.exports=build;
else root.DeckDiveLandmark=build;
})(typeof window==='undefined'?globalThis:window);
