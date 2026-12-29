/* Fallback for future goods without a commission yet. The main artwork uses DeckIcons.
   Original 32px cargo sprites. A single integer grid keeps stacks, shop
   signs and the small provision counters crisp at every UI scale. */
window.DeckCargoArt=(()=>{
'use strict';
const colors={
 amber:'573329 945031 cd7943 f5aa58 ffde92',copper:'542b33 944438 c66142 e88d5c fcc488',
 sand:'5b3c31 966441 c9915d ebbb7c ffe4b1',cream:'766053 b69269 e9c596 ffe5b9 fff7db',
 brown:'392636 633838 925539 c68257 f8b46e',gold:'68392c b66624 e49b29 ffd453 fff1a0',
 blue:'1d365a 235987 3298c4 73cff0 cefbff',ice:'404863 737e9a aac6d8 e1ecf7 ffffff',
 steel:'282938 454660 6b7184 a1b1bc e0e6d3',teal:'153342 185259 278988 5bc3ae abf3cb',
 mint:'184243 246756 28a681 6de8ac c3ffdd',lime:'31452e 4b792f 8db437 cde45e f9f695',
 green:'23412e 3d6931 629936 9ad04a d7f573',red:'662237 a23135 da4435 fe7752 ffbd75',
 orange:'7b3c33 ba5224 ed7f21 ffaf38 ffdf6e',coral:'742944 b34142 e56751 fe9976 ffd4ad',
 rose:'5f2542 963657 d65b7e ff94a2 ffd1c3',violet:'322853 543779 8752ae c086d8 f3ccf6'
};
const palettes=Object.fromEntries(Object.entries(colors).map(([k,v])=>[k,v.split(' ').map(x=>'#'+x)]));
const N='#181721',W='#fff4c5',K=palettes.steel,B=palettes.amber,G=palettes.gold,L=palettes.green,I=palettes.ice,R=palettes.red;
const equipment={
 hudCrew:'crew.blue',hudLog:'log.copper',hudMap:'chart.cream',hudHelm:'wheel.amber',hudMorale:'heart.coral',
 hudTools:'tools.steel',hudPreview:'cutaway.teal',hudShip:'galleon.cream',hudCenter:'target.teal',
 hudLow:'decks.gold',hudMiddle:'decks.gold',hudTop:'decks.gold',hudSound:'sound.gold',hudMute:'sound.steel',
 hudBoard:'scroll.cream',hudYard:'tools.steel',hudMarket:'stall.coral',hudTavern:'barrel.amber',hudBeacon:'lighthouse.red',
 officer:'officer.blue',pantry:'chest.green',cask:'chest.blue',lumber:'chest.amber',powder:'chest.steel',
 secret:'chest.violet',galley:'chest.copper',garden:'planter.green',brewer:'brew.copper',workshop:'desk.violet',gold:'coin.gold',main:'chest.sand'};
const cache=new Map();
function paint(shape,tone,id){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
 const ctx=canvas.getContext('2d'),p=palettes[tone],[d,s,m,l,h]=p;
 function box(x,y,w,t,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,t);}
 function dot(x,y,c){box(x,y,1,1,c);}
 function line(x,y,u,v,c,t=1){
  const k=Math.max(Math.abs(x-u),Math.abs(y-v),1);
  for(let i=0;i<=k;i++)box(Math.round(x+(u-x)*i/k),Math.round(y+(v-y)*i/k),t,t,c);
 }
 function oval(x,y,a,b,c){
  for(let j=-b;j<=b;j++){const i=Math.floor(a*Math.sqrt(1-(j/(b+.24))**2));box(x-i,y+j,2*i+1,1,c);}
 }
 function poly(c,...v){
  for(let y=0;y<32;y++){
   const xs=[];
   for(let i=0,j=v.length-2;i<v.length;j=i,i+=2){
    const a=v[i+1],b=v[j+1];
    if((a>y)!==(b>y))xs.push(Math.round(v[i]+(y-a)*(v[j]-v[i])/(b-a)));
   }
   xs.sort((a,b)=>a-b);
   for(let j=0;j<xs.length;j+=2)box(xs[j],y,xs[j+1]-xs[j]+1,1,c);
  }
 }
 function ball(x,y,a,b,q=p){
  oval(x,y,a,b,N);oval(x,y,a-1,b-1,q[0]);oval(x-1,y-1,a-2,b-2,q[2]);
  oval(x-2,y-2,Math.max(0,a-4),Math.max(0,b-4),q[3]);box(x-Math.floor(a*.6),y-Math.floor(b*.6),Math.max(1,a>>2),1,q[4]);
 }
 function panel(x,y,w,t,q=p){
  box(x,y,w,t,N);box(x+1,y+1,w-2,t-2,q[0]);box(x+1,y+1,w-3,t-3,q[2]);
  box(x+1,y+1,w-3,1,q[4]);box(x+1,y+2,1,t-4,q[3]);box(x+w-4,y+2,2,t-4,q[1]);
 }
 function star(x,y){box(x-2,y,5,1,W);box(x,y-2,1,5,W);}
 function leaf(x,y,dir=1,q=L){
  poly(q[0],x,y,x+2*dir,y-5,x+8*dir,y-7,x+7*dir,y-2,x+3*dir,y+1);
  poly(q[3],x,y-1,x+3*dir,y-5,x+8*dir,y-7,x+5*dir,y-3);
  line(x,y,x+6*dir,y-5,q[1]);dot(x+4*dir,y-5,q[4]);
 }
 function planks(x,y,w,t,q=B){
  panel(x,y,w,t,q);
  for(let j=y+5;j<y+t-2;j+=5){box(x+1,j,w-2,1,q[0]);box(x+2,j+1,w-5,1,q[3]);}
  for(let j=0;j<7;j++)box(x+3+j*7%(w-7),y+2+j*4%(t-5),2+j%3,1,j%2?q[1]:q[3]);
 }
 function tag(x,y,q=p){panel(x,y,7,7,q);box(x+2,y+2,3,2,q[4]);dot(x+3,y+4,q[1]);}
 function keg(x,y,q){
  panel(x+2,y,16,23,q);panel(x,y+3,20,17,q);
  box(x+3,y+2,13,18,q[2]);box(x+13,y+2,4,18,q[1]);
  for(const i of [4,9,14]){box(x+i,y+2,1,19,q[0]);box(x+i+1,y+2,1,19,q[3]);}
  for(const j of [4,15])panel(x-1,y+j,22,4,K);
  box(x+2,y+5,5,1,I[4]);box(x+2,y+16,5,1,I[4]);
 }
 function stopper(x,y,w){panel(x,y,w,5,B);box(x-1,y+4,w+2,2,N);box(x,y+4,w,1,I[3]);}
 switch(shape){
  case 'crew':{
   const sailor=(x,y,q)=>{
    panel(x-7,y+7,15,8,q);panel(x-5,y+5,11,5,q);
    box(x-1,y+8,3,3,W);box(x-4,y,10,8,N);box(x-3,y,8,7,B[3]);box(x+3,y,2,7,B[2]);
    box(x-2,y+2,1,2,N);box(x+2,y+2,1,2,N);
    panel(x-6,y-3,13,5,q);box(x-4,y-5,9,3,N);box(x-3,y-4,7,2,q[3]);box(x-5,y,11,1,W);
   };
   sailor(21,10,R);sailor(10,14,p);break;
  }
  case 'heart':
   poly(N,2,10,7,5,12,5,16,9,20,5,25,5,30,10,30,16,16,30,2,16);
   poly(d,3,11,7,6,12,6,16,10,20,6,25,6,29,10,29,16,16,28,3,16);
   poly(m,4,10,8,7,12,7,16,11,20,7,25,7,27,10,27,14,16,25,4,14);
   poly(l,5,11,9,7,12,7,18,14,22,10,26,9,25,13,16,20,5,13);
   box(7,10,4,2,W);box(6,12,2,2,W);dot(21,9,W);break;
  case 'log':
   panel(4,3,22,26,B);panel(6,3,21,24,p);box(10,4,1,21,N);
   panel(13,7,11,7,G);box(15,10,6,1,B[0]);box(13,17,10,1,p[4]);box(13,20,7,1,p[3]);
   box(6,26,19,2,W);box(18,24,4,7,R[0]);box(18,24,3,5,R[3]);break;
  case 'chart':
   poly(N,2,7,11,3,20,6,29,3,29,25,20,29,11,26,2,29);
   poly(p[3],3,8,11,4,20,7,28,4,28,24,20,27,11,25,3,27);
   poly(p[1],11,4,19,7,19,27,11,25);
   poly(palettes.teal[2],3,8,9,6,13,10,11,14,8,13,6,18,3,17);
   poly(palettes.teal[2],28,24,20,27,17,24,20,20,25,22,28,18);
   for(let i=0;i<6;i++)box(6+2*i,21-Math.round(3*Math.sin(i/1.8)),2,1,B[0]);
   line(18,10,24,16,R[1],2);line(24,10,18,16,R[1],2);break;
  case 'wheel':case 'target':{
   for(let i=0;i<8;i++){
    if(shape==='target'&&i%2)continue;
    const t=i*Math.PI/4,x=Math.round(Math.cos(t)*13),y=Math.round(Math.sin(t)*13);
    line(14,14,x+14,y+14,N,4);line(15,15,x+15,y+15,p[2],2);box(15+x,15+y,2,2,G[4]);
   }
   for(const [r,color] of [[11,N],[10,p[3]],[9,p[1]],[7,N]]){
    for(let i=0;i<144;i++)dot(15+Math.round(r*Math.cos(i*.044)),15+Math.round(r*Math.sin(i*.044)),color);
   }
   ball(15,15,5,5,G);box(15,15,2,2,N);break;
  }
  case 'galleon':case 'cutaway':
   if(shape==='galleon'){
    panel(14,3,3,20,B);box(16,3,8,3,R[3]);line(3,17,12,5,N,2);
    poly(p[3],4,17,13,6,13,17);poly(N,17,6,26,10,28,19,17,19);
    poly(p[4],17,7,25,11,26,17,17,17);box(17,16,8,2,p[2]);
   }else{
    panel(2,5,28,15,B);box(4,7,23,11,p[0]);
    for(const x of [4,13,22]){box(x,8,5,4,p[3]);box(x,14,5,3,G[3]);}
    box(11,7,1,11,B[4]);box(20,7,1,11,B[4]);
   }
   poly(N,1,18,30,18,25,27,7,27);poly(B[2],3,19,28,19,24,25,8,25);
   box(4,19,24,2,G[3]);for(const x of [9,14,19])box(x,22,3,2,N);
   box(5,27,21,1,palettes.blue[4]);box(11,28,17,1,palettes.blue[2]);break;
  case 'decks':{
   const lit={hudTop:0,hudMiddle:1,hudLow:2}[id];
   for(let i=0;i<3;i++){
    const x=2+i*2,y=5+i*8,q=i===lit?p:palettes.steel;
    panel(x,y,28-i*4,6,q);box(x+3,y+2,3,2,q[0]);box(26-x,y+2,3,2,q[0]);
    if(i===lit)box(x+1,y+1,26-i*4,2,G[4]);
   }break;
  }
  case 'sound':
   poly(N,3,11,9,11,17,4,17,28,9,21,3,21);
   poly(m,4,12,10,12,16,7,16,25,10,20,4,20);
   box(5,13,6,2,h);box(13,11,2,9,l);
   if(id==='hudMute'){line(20,12,27,19,R[3],2);line(27,12,20,19,R[3],2);}
   else for(const j of [0,5]){
    line(19+j,11-Math.floor(j/2),21+j,14-Math.floor(j/2),h,2);box(21+j,14-Math.floor(j/2),2,4+j,h);line(21+j,17+Math.floor(j/2),19+j,20+Math.floor(j/2),h,2);
   }break;
  case 'stall':
   planks(5,10,22,18);box(8,12,16,8,N);panel(3,20,26,5,B);
   for(let j=0;j<5;j++)panel(3+j*5,5,6,10,j%2?palettes.cream:R);break;
  case 'lighthouse':
   panel(9,12,14,17,palettes.cream);panel(7,9,18,7,K);box(10,10,12,4,G[4]);box(10,20,11,4,R[2]);
   poly(R[3],5,9,16,1,27,9);panel(6,26,20,4,K);star(5,12);star(26,12);break;
  case 'officer':{
   // Port inspector in a bicorne, salt-and-pepper whiskers and a blue coat.
   const skin=palettes.sand;
   poly(N,1,31,2,25,9,21,22,21,29,25,30,31);
   poly(p[1],3,31,4,25,10,23,22,23,28,25,29,31);
   for(const x of [3,21]){panel(x,24,8,4,G);box(x+1,27,2,3,G[1]);box(x+5,27,2,3,G[2]);}
   poly(W,11,23,21,23,16,30);box(14,24,4,3,R[1]);
   oval(15,15,10,10,N);oval(15,16,9,8,K[2]);oval(15,16,7,8,skin[1]);
   box(9,11,13,8,skin[3]);box(11,17,9,5,skin[2]);box(15,14,2,5,skin[4]);box(17,16,1,3,skin[1]);
   for(const x of [10,18]){box(x,13,4,2,K[0]);box(x+1,15,2,2,N);dot(x+3,15,W);}
   line(10,20,14,18,K[0],2);line(17,18,20,20,K[0],2);
   line(10,19,14,18,I[3]);line(17,18,21,19,I[3]);box(14,21,4,1,N);
   poly(N,1,5,8,7,12,2,19,2,23,7,30,5,26,12,5,12);
   poly(p[0],3,7,10,8,13,3,18,3,22,8,28,7,25,11,6,11);
   line(3,6,9,8,G[3]);line(22,8,28,6,G[3]);box(6,10,19,1,G[2]);
   oval(16,7,2,2,G[1]);box(15,5,2,3,G[4]);dot(17,7,G[3]);
   break;
  }
  case 'chest':{
   if(id==='cask'){
    // Blue staves, two iron hoops, a full circular rim and a brass tap.
    keg(6,5,p);oval(15,6,10,4,N);oval(15,6,9,3,B[3]);oval(15,6,7,2,d);
    box(10,5,11,2,m);box(10,5,5,1,h);box(17,6,4,1,l);
    panel(12,15,8,7,B);box(14,16,4,4,G[3]);box(16,18,5,2,G[1]);box(19,19,2,3,G[3]);
    box(19,24,2,2,h);dot(20,23,l);
   }else if(id==='lumber'){
    planks(1,11,30,16);box(3,13,26,10,N);
    for(const [x,y] of [[2,15],[5,11],[1,7]]){
     panel(x,y,25,6,palettes.sand);box(x+4,y+3,13,1,B[2]);box(x+1,y+1,4,4,B[1]);box(x+2,y+2,2,2,B[4]);
    }
    panel(1,20,30,7,B);
    for(const x of [5,23]){panel(x,6,4,22,K);dot(x+1,9,W);dot(x+1,24,W);}
    box(11,23,10,1,B[0]);box(13,24,5,1,B[3]);
   }else if(id==='powder'){
    planks(2,6,28,20,palettes.brown);panel(3,8,26,12,K);
    for(const [x,y] of [[10,12],[20,12],[6,17],[15,16],[25,17]])ball(x,y,5,5,K);
    planks(2,17,28,10,palettes.brown);panel(1,16,30,4,B);
    for(const x of [3,25]){panel(x,16,4,11,K);dot(x+1,18,W);dot(x+1,24,W);}
    panel(11,18,10,8,R);box(15,19,2,3,W);dot(15,23,W);
   }else if(id==='galley'){
    // Copper bands, a white chef's toque and a ladle above the open crate.
    planks(2,10,28,18,B);box(4,12,24,9,N);
    line(20,17,27,5,N,4);line(21,18,28,6,K[3],2);oval(21,17,4,3,K[1]);
    leaf(6,14,-1);ball(9,14,4,4,R);ball(24,15,4,4,palettes.orange);
    planks(2,16,28,12,B);panel(1,15,30,4,p);
    for(const x of [3,25]){panel(x,15,4,13,p);dot(x+1,17,W);dot(x+1,25,W);}
    panel(8,13,16,13,p);panel(10,11,12,12,I);
    for(const [x,y] of [[10,11],[21,11],[15,8]])oval(x,y,5,5,N);
    for(const [x,y] of [[10,11],[21,11],[15,8]])oval(x,y,4,4,I[4]);
    box(11,11,10,7,I[4]);box(12,15,1,3,I[2]);box(18,13,1,5,I[2]);
    box(11,19,10,1,I[2]);box(11,20,9,1,I[4]);box(10,24,12,1,B[3]);
   }else if(id==='pantry'){
    planks(2,8,28,20);box(4,10,24,13,N);
    leaf(12,12,-1);leaf(9,14);leaf(18,13);ball(22,12,5,5,L);
    ball(9,15,5,5,R);ball(16,15,5,5,palettes.orange);box(8,8,2,4,B[0]);box(5,9,4,2,L[3]);
    planks(2,17,28,11);panel(1,16,30,4,B);
    for(const x of [4,24]){panel(x,16,4,12,L);dot(x+1,18,W);dot(x+1,25,W);}
    box(10,21,12,2,B[0]);box(12,24,8,1,B[4]);
   }else{
    const q=id==='secret'?palettes.violet:B;
    planks(3,6,26,21,q);planks(2,10,28,17,q);
    box(4,7,22,2,q[3]);box(4,10,23,4,q[2]);box(3,14,26,2,N);
    for(const i of [5,23]){
     panel(i,6,4,21,p);box(i,14,4,2,N);dot(i+1,8,W);dot(i+1,22,W);
     box(i-1,24,6,3,N);box(i,24,4,2,s);
    }
    panel(10,12,12,11,p);box(11,13,9,8,d);
    box(13,16,6,4,G[3]);box(14,14,4,2,G[4]);box(15,17,2,2,N);
    if(id==='secret'){star(8,7);star(24,19);}
   }
   break;
  }
  case 'planter':
   for(const [x,y] of [[10,14],[21,10],[16,17],[23,17]]){box(x,y-3,1,8,L[1]);leaf(x,y,-1);leaf(x,y);}
   ball(12,14,4,4,R);ball(23,15,3,3,R);planks(4,17,24,11);panel(2,16,28,4,B);
   for(const x of [7,23])box(x,21,2,6,K[2]);break;
  case 'brew':case 'barrel':
   keg(5,5,shape==='brew'?B:p);tag(11,13,shape==='brew'?G:p);
   if(shape==='brew'){panel(15,16,10,5,G);box(22,20,3,4,G[2]);box(19,13,2,4,G[2]);box(17,12,6,2,R[3]);}
   else box(14,15,2,3,h);
   break;
  case 'desk':
   planks(3,16,26,11);panel(2,14,28,5,B);panel(6,18,8,9,K);
   ball(9,11,6,6,p);stopper(6,2,6);box(7,11,4,2,h);panel(16,7,10,8,K);
   line(18,14,27,4,G[1],3);line(18,14,27,4,G[4]);box(18,22,5,2,W);break;
  case 'fish':
   poly(N,18,16,29,9,27,16,30,23);poly(s,20,16,27,12,25,16,28,21);
   poly(N,9,12,15,6,21,12,16,25,10,25);poly(s,10,12,15,8,18,13,15,24,12,24);
   ball(13,16,11,6);box(6,17,13,2,I[2]);box(7,18,9,1,I[4]);oval(7,15,2,2,N);dot(6,14,W);
   for(let i=11;i<=18;i+=3)line(i,13,i+2,15,s);break;
  case 'bowl':
   oval(16,17,13,8,N);oval(16,17,11,7,B[1]);box(10,24,12,2,N);box(10,23,11,1,G[3]);
   oval(16,15,13,5,I[2]);oval(16,14,12,5,W);oval(16,14,10,4,G[1]);
   for(let i=0;i<8;i++)oval(9+i*2,14-(i%3),2,1,[L[3],R[3],G[3]][i%3]);
   for(const x of [10,16,21]){line(x,9,x-2,6,I[2]);line(x-2,6,x,3,I[2]);}break;
  case 'parcel':
   planks(4,7,24,20,p);line(5,8,23,23,d,3);line(6,8,24,23,h,2);
   for(const x of [4,23])panel(x,7,5,20,B);
   for(const y of [5,23])panel(3,y,26,5,B);
   tag(14,12,palettes.cream);break;
  case 'wood':case 'rolls':case 'splint':
   for(const [x,y] of (shape==='wood'?[[13,26],[8,22],[6,16]]:[[12,24],[6,20]])){
    line(x-3,y-4,x+10,y-14,N,7);line(x-2,y-3,x+11,y-13,s,5);line(x-2,y-3,x+11,y-13,l,2);
    line(x,y-1,x+11,y-10,m);oval(x,y,3,3,N);oval(x,y,2,2,h);dot(x,y,s);
   }
   if(shape==='splint')line(9,11,19,21,I[4],3);break;
  case 'shot':
   for(const [x,y] of [[15,10],[10,21],[22,21]])ball(x,y,7,7);
   box(4,27,25,1,B[3]);break;
  case 'bait':
   oval(15,24,10,4,N);panel(5,15,21,10,K);oval(15,15,11,4,I[2]);oval(15,15,9,3,N);
   for(const [x,y] of [[10,14],[14,10],[20,14]]){
    line(x-2,y,x,y-4,s,3);line(x,y-4,x+3,y-3,l,3);line(x+3,y-2,x+4,y+3,m,3);
    box(x+3,y-2,2,1,h);
   }
   box(7,19,11,1,I[2]);box(20,19,3,5,K[1]);break;
  case 'seeds':
   panel(7,5,18,22,palettes.sand);box(8,6,15,5,m);box(8,7,13,1,h);
   leaf(16,19,-1);leaf(16,21);line(16,16,16,23,L[1]);box(10,24,11,1,B[1]);break;
  case 'wheat':case 'herbs':
   for(const [i,j] of [[7,11],[14,7],[23,8]]){
    line(15,27,i,j,L[1],2);
    for(let r=0;r<4;r++){
     const x=i+Math.round((15-i)*r/7);
     oval(x+r%2*4-2,j+3*r,2,3,d);oval(x+r%2*4-2,j+3*r-1,2,2,r%2?m:l);
     dot(x+r%2*4-3,j+3*r-2,h);
    }
   }
   if(shape==='herbs'){leaf(14,21,-1);leaf(18,20);for(const x of [7,15,22])ball(x,x===15?6:10,4,4,p);}
   line(11,22,18,20,B[0],3);line(11,22,18,20,G[3]);break;
  case 'grapes':
   for(const [x,y] of [[16,24],[12,19],[20,19],[8,13],[24,12],[16,12],[16,17]])ball(x,y,5,5);
   line(13,12,19,4,B[1],2);leaf(15,10,-1);leaf(15,9);break;
  case 'fruit':case 'bulb':
   ball(15,18,11,10);
   if(shape==='bulb'){poly(m,8,14,16,4,22,14);line(13,10,9,17,l);box(15,3,2,5,L[2]);}
   else{line(15,12,17,5,B[0],2);leaf(17,10);}
   if(id==='tomato'){leaf(15,12,-1);line(15,10,13,15,L[1],2);}
   break;
  case 'leaf':
   ball(16,16,11,11);
   for(const [x,y,dir] of [[9,16,-1],[22,16,1],[11,22,-1],[21,22,1],[15,26,-1],[15,26,1],[17,15,-1]])leaf(x,y,dir,p);
   line(16,25,20,12,h);line(16,25,10,18,l);break;
  case 'roots':case 'beans':case 'eggs':case 'cotton':
   for(const [x,y] of [[20,12],[10,19],[21,22]]){
    ball(x,y,7,shape==='eggs'?8:6);
    if(shape==='beans')line(x-2,y+3,x+2,y-3,d,2);
    if(shape==='roots'||shape==='eggs'){dot(x-2,y+3,s);box(x+2,y-1,2,1,s);}
   }
   if(shape==='cotton'){leaf(16,26,1);leaf(16,26,-1);}break;
  case 'corn':case 'carrot':
   poly(N,3,29,11,11,18,8,24,14,22,20);
   poly(m,4,27,12,11,18,9,23,14,21,19);line(6,25,17,10,l,2);
   for(let j=0;j<3;j++)line(9+j*4,20-j*4,10+j*4,21-j*4,s);
   if(shape==='carrot'){leaf(20,12);leaf(23,14);line(20,11,21,3,L[2],2);}
   else{for(let j=0;j<4;j++)box(10+j*3,21-j*3,2,2,h);leaf(11,25);leaf(8,23);}
   break;
  case 'sack':case 'salt':case 'spice':
   ball(16,20,11,9,palettes.sand);poly(B[3],8,17,14,11,9,5,22,5,18,11,24,17);
   panel(10,9,12,4,B);oval(15,6,8,3,N);oval(15,6,7,2,m);box(11,5,8,1,h);tag(12,17,p);break;
  case 'bread':
   ball(16,18,13,9);for(const x of [9,15,21]){line(x,11,x-3,15,s,2);line(x+2,11,x-1,15,h);}
   box(11,24,9,1,l);break;
  case 'cheese':
   poly(N,3,14,21,5,28,12,28,24,3,27);poly(m,4,15,27,12,27,23,4,26);
   poly(h,4,15,20,6,26,12);line(4,16,26,13,l);for(const [x,y,r]of [[11,20,2],[18,11,1],[23,17,2],[18,22,1]])oval(x,y,r,r,s);break;
  case 'meat':
   ball(12,16,10,9);ball(20,18,9,8);poly(m,8,14,16,11,24,15,21,22,8,20);
   line(6,17,19,11,W,2);line(18,11,24,16,W,2);oval(21,18,3,3,W);oval(21,18,1,1,s);break;
  case 'coconut':
   ball(13,14,10,10,B);ball(19,19,10,9,B);oval(19,17,9,6,W);oval(19,17,6,4,I[2]);box(15,16,6,1,I[4]);break;
  case 'shrimp':
   ball(15,16,12,10);oval(11,19,8,5,N);poly(m,17,22,8,19,11,26,15,28);
   for(let j=0;j<3;j++)line(15+j*4,9+j,13+j*3,13+j*2,d);
   oval(9,11,2,2,N);dot(8,10,W);line(9,12,3,5,l);break;
  case 'bottle':case 'vial':case 'wine':case 'flask':case 'vase':case 'potion':case 'jug':case 'teapot':
   if(shape==='jug'||shape==='teapot'){
    oval(24,15,6,6,N);oval(24,15,5,5,s);oval(24,15,3,3,N);
    if(shape==='teapot')poly(l,12,15,1,9,6,19,12,23);
   }
   panel(12,4,8,11,p);
   if(shape==='potion'||shape==='jug'||shape==='teapot'||shape==='vase'){
    ball(15,19,shape==='vase'?9:10,10);
    box(13,9,5,4,m);box(10,18,2,4,h);box(10,26,11,2,d);
    if(shape==='vase'){box(8,16,14,5,I[4]);line(10,16,14,20,m);line(14,20,18,16,m);}
    else if(shape==='potion'){box(14,16,3,8,W);box(12,18,7,3,W);}
    else{box(7,17,17,1,h);box(8,21,15,1,s);}
   }else{
    const a=shape==='vial'?5:shape==='wine'?6:shape==='flask'?9:7;
    panel(16-a,11,2*a,18,p);box(13,9,5,4,m);
    box(18-a,14,2,10,h);box(17-a,18,2*a-3,6,W);
    box(19-a,19,2*a-7,1,s);box(14,21,4,2,m);
   }
   stopper(12,2,8);if(id==='sparkling'||id==='perfume')star(23,10);break;
  case 'jar':case 'tin':case 'wax':
   panel(6,9,20,18,p);panel(5,6,22,6,shape==='wax'?p:B);
   box(8,13,2,10,h);box(10,16,12,7,W);oval(15,19,3,3,d);oval(15,19,2,2,m);break;
  case 'tankard':case 'cup':case 'pot':case 'mortar':case 'bucket':
   if(shape==='tankard'||shape==='cup'){panel(18,11,12,13,K);box(20,14,7,7,N);}
   if(shape==='bucket'){oval(15,13,10,11,K[3]);oval(15,13,8,9,N);}
   if(shape==='pot')panel(2,12,27,6,K);
   panel(6,10,18,17,p);panel(5,22,20,5,K);box(9,13,2,9,h);
   oval(15,10,10,4,K[3]);oval(15,10,8,3,m);box(10,9,7,1,h);
   if(shape==='tankard')for(const x of [9,14,18])oval(x,8,4,x===9?5:3,W);
   if(shape==='mortar'){line(14,11,24,3,N,5);line(14,11,24,3,I[2],3);}
   if(shape==='pot')panel(11,4,9,5,B);
   if(id==='goblet'){panel(13,24,6,5,G);box(9,28,14,1,W);star(21,11);}break;
  case 'flag':
   panel(5,3,4,27,B);oval(6,4,2,2,G[3]);
   poly(N,8,5,15,4,24,8,30,6,25,13,29,19,18,19,8,17);
   poly(m,8,6,15,5,24,9,28,8,23,14,27,18,19,18,8,16);
   line(9,6,17,7,l);box(20,9,2,7,s);line(12,9,17,14,W);line(17,9,12,14,W);break;
  case 'map':case 'scroll':
   panel(7,5,18,22,palettes.cream);
   for(const y of [4,23]){panel(4,y,23,5,B);box(7,y+1,16,3,h);box(8,y+2,15,1,m);}
   if(shape==='map'){for(let j=0;j<6;j++)dot(10+j*2,12+Math.abs(j-3)*2,s);line(12,12,18,18,R[1],2);line(12,18,18,12,R[1],2);}
   else{for(const y of [11,14,17])box(10,y,8+(y%3),1,s);ball(20,19,5,5,tone==='cream'?R:p);}break;
  case 'pearl':
   poly(d,16,26,3,18,2,12,9,5,22,5,30,13,26,21);
   for(let x=5;x<=28;x+=4)line(15,22,x,6+Math.abs(16-x)/2|0,s,2);
   oval(16,23,13,5,N);oval(16,22,12,4,l);ball(16,16,8,8);star(13,12);break;
  case 'coin':case 'medal':case 'watch':case 'mirror':case 'ring':case 'rope':{
   if(shape==='watch')panel(12,1,8,7,G);
   if(shape==='mirror')panel(13,16,6,14,p);
   const y=shape==='mirror'?12:shape==='ring'?18:17,a=shape==='ring'?10:12;
   const q=shape==='ring'?G:p;
   ball(16,y,a,a,q);oval(16,y,a-3,a-3,q[0]);oval(16,y,a-4,a-4,q[1]);
   if(shape==='watch'){oval(16,y,8,8,W);line(16,y,16,11,N,2);line(16,y,20,20,N);dot(16,y,R[2]);}
   else if(shape==='mirror'){oval(16,y,8,8,I[2]);line(13,15,19,9,I[4],2);line(11,12,16,7,I[4]);}
   else if(shape==='ring'){oval(16,y,6,6,N);ball(16,9,6,5);star(13,7);}
   else if(shape==='rope'){oval(16,y,6,6,l);oval(16,y,4,4,d);line(17,19,28,27,m,3);line(17,19,28,27,h);}
   else{poly(l,16,10,22,17,16,25,10,17);poly(h,16,10,16,20,10,17);star(9,9);}
   break;
  }
  case 'idol':
   panel(8,5,16,21,p);panel(5,23,22,5,p);panel(6,4,20,5,p);
   box(10,11,4,3,N);box(18,11,4,3,N);box(11,11,3,1,G[3]);box(18,11,3,1,G[3]);box(13,18,6,3,G[2]);break;
  case 'lamp':
   oval(16,8,6,6,K[3]);oval(16,8,4,4,N);panel(8,9,16,17,K);
   panel(6,8,20,4,B);panel(6,24,20,4,B);box(11,12,10,12,s);oval(16,18,4,5,l);box(15,14,2,7,h);
   line(10,12,20,23,K[1]);line(11,23,20,12,K[1]);break;
  case 'dice':
   for(const [x,y] of [[14,6],[5,14]]){panel(x,y,13,13,p);for(let j=0;j<3;j++)box(x+3+j*3,y+3+j*3,2,2,W);}break;
  case 'bell':
   panel(12,3,8,6,B);ball(16,16,10,11);panel(4,20,24,6,p);box(13,26,6,3,G[2]);break;
  case 'kit':
   panel(11,4,10,8,B);box(13,6,6,3,N);panel(3,9,26,18,p);
   box(6,10,2,14,s);box(24,10,2,14,s);box(14,13,4,11,W);box(10,16,12,4,W);break;
  case 'mask':
   oval(16,16,15,7,I[2]);oval(16,16,13,5,N);panel(6,9,20,15,p);
   for(const y of [13,16,19])box(9,y,13,1,h);break;
  case 'tools':case 'nails':
   if(shape==='tools')for(const x of [8,19]){oval(x,22,6,6,s);oval(x,22,3,3,N);}
   for(const [x,y,u,v] of [[7,5,19,21],[24,6,9,21]]){
    line(x,y,u,v,N,5);line(x+1,y+1,u+1,v+1,l,3);line(x+1,y+1,u+1,v+1,h);
    if(shape==='nails')panel(x-3,y,10,5,p);
   }
   break;
  case 'gem':
   poly(N,3,12,9,5,23,5,30,12,16,29);poly(s,5,12,10,6,22,6,28,12,16,27);
   poly(l,5,12,10,6,22,6,28,12);poly(m,10,12,16,6,22,12,16,27);
   poly(h,5,12,12,12,16,26);line(5,12,27,12,h);star(10,9);break;
  case 'bandage':case 'cloth':case 'soap':
   for(const y of (shape==='soap'?[13]:shape==='bandage'?[9,18]:[7,14,20])){
    panel(5,y,22,8,p);box(9,y+2,10,2,l);box(21,y+1,2,6,shape==='soap'?m:G[4]);
    if(shape==='bandage'){oval(8,y+3,4,4,s);oval(8,y+3,2,2,d);}
   }
   if(shape==='soap'){ball(8,9,4,4,I);ball(18,6,3,3,I);star(23,12);}break;
  case 'crown':
   poly(N,3,6,11,14,16,3,21,14,29,6,26,24,6,24);
   poly(m,5,9,11,17,16,6,21,17,27,9,24,23,8,23);panel(6,20,20,6,p);ball(16,17,4,4,palettes.blue);star(16,5);break;
  case 'violin':
   ball(11,22,8,7);ball(17,15,6,6);line(11,22,24,4,N,4);line(11,22,24,4,l);
   panel(22,3,6,6,B);line(14,26,28,9,W);break;
  case 'boat':
   box(14,3,2,19,B[2]);poly(l,13,5,13,18,4,18);poly(h,17,6,27,17,17,17);poly(s,2,20,29,20,23,27,9,27);
   box(4,20,24,2,m);line(7,27,25,27,I[2]);break;
  case 'candle':
   for(const [x,y] of [[9,13],[18,10]]){panel(x,y,7,17,p);oval(x+3,y-4,2,4,G[2]);box(x+3,y-5,1,4,G[4]);}break;
  case 'spool':
   panel(9,7,14,19,p);for(let j=8;j<25;j+=3)line(10,j,21,j-2,l);
   for(const y of [4,23])panel(7,y,18,5,B);line(16,21,28,27,l);break;
  case 'boot':
   panel(8,5,13,19,p);panel(6,4,16,6,B);panel(7,20,21,7,p);box(7,26,21,2,K[2]);
   for(const y of [12,15,18])line(13,y,20,y-2,G[3]);break;
  case 'brush':
   line(9,20,24,4,N,5);line(10,21,25,5,m,3);for(let i=0;i<6;i++)box(5+3*i,20,2,7,h);
   panel(3,16,22,6,B);break;
  case 'comb':
   for(let j=0;j<10;j++)line(5+j*2,14,8+j*2,22,l);line(2,13,24,7,N,6);line(3,14,25,8,m,4);line(3,14,25,8,h);break;
  default:throw Error('Missing cargo sprite '+shape);
 }
 return canvas.toDataURL();
}
function src(id){
 if(DeckIcons.has(id))return DeckIcons.src(id);
 if(!cache.has(id)){
  const g=DeckGoods.get(id);
  const [shape,tone]=g?[g.shape,g.tone]:equipment[id].split('.');
  cache.set(id,paint(shape,tone,id));
 }
 return cache.get(id);
}
const icon=(id,cls='')=>DeckIcons.has(id)?DeckIcons.icon(id,cls):'<img class="cargo-pixel '+cls+'" src="'+src(id)+'" draggable="false" alt="">';
return {icon,src};
})();
