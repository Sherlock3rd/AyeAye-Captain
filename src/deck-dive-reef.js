/* Ship-space voxel scenery. Depth is measured down from the water plane.
 * The broken brig uses the same runs of planking as the sailing ship. */
window.DeckDiveReef=(()=>{
'use strict';
const {group,batch}=StackShip,D=DeckDive,{floor,round,abs,cos,sin,PI,max,min}=Math;
const wood='#783d2a',honey='#b7723e',pale='#db9850',cut='#e6b267',tar='#322434',
 oak='#9e5733',dark='#492b24',pitch='#221c24',brass='#ba8138',rope='#9b7446';
function rng(seed){let s=seed;return ()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296);}
function cord(p,x,y,X,Y,z,bend=0,width=2,c=tar){
 const count=Math.ceil(Math.hypot(X-x,Y-y)/width);
 for(let i=0;i<count;i++){
  const t=i/count;
  p(x+t*(X-x),z,y+t*(Y-y)-4*t*(1-t)*bend,width*1.08,1.9,width*1.12,c);
 }
}
function weed(p,x,z,y,size,seed,dry=false){
 const inks=dry?['#6b5231','#a58a3a','#cdb157']:['#154a3e','#286841','#598742','#9ca747'];
 for(let j=0;j<4;j++){
  const height=round(size*(.56+.33*sin(j*56+seed)));
  for(let i=0;i<height;i+=4){
   const t=i/height,dx=(j-1.5)*t*size*.19+sin(seed+i*.08+j*4)*3;
   p(x+dx,z+j,y+i,(7-t*3.8)*min(1.25,size/43),4,5,inks[min(inks.length-1,floor(t*inks.length))]);
   if(i>5&&i%12===0)p(x+dx+(i%8?5:-5),z+j+.6,y+i+2,8,4,3.5,inks[1+j%2]);
  }
 }
}
function fan(p,x,z,y,size,seed){
 const palette=[['#603933','#9e4231','#cf593f','#f4a476'],['#594433','#955434','#c18b4a','#ebc276'],
  ['#563438','#8a3435','#c14635','#e59460'],['#354d4b','#547566','#95aa79','#e7d4a4']];
 const ink=palette[seed%4],spread=1+.24*cos(seed*2.31),lean=sin(seed*6.01)*8;
 const branch=(a,b,d,w,c)=>p.line([x+a[0]*size,z+d,y+a[1]*size],[x+b[0]*size,z+d,y+b[1]*size],w*size,c);
 branch([0,0],[lean*.35,9],0,5,ink[0]);
 for(let j=-2;j<=2;j++){
  const phase=seed*1.69+j*11.18,h=27+7*sin(phase)-abs(j)*1.66;
  const w=j*10.4*spread+lean;
  const a=[lean*.25,6],b=[w*.55,h*.54],c=[w,h];
  branch(a,b,j,3.86,ink[1]);branch(b,c,j,2.81,ink[2]);
  const sign=j<0?-1:1;
  branch(b,[w*.58+sign*6,h*.63],j,2.36,ink[1]);
  branch([w*.58+sign*6,h*.63],[w*.57+sign*8,h*.77],j,2.07,ink[2]);
  branch(b,[w-7,h-1],j+1,1.94,ink[2]);
  p(x+size*w,z+j,y+h*size,3.42*size,2.9,3.22*size,ink[3]);
  if(j%2===0)p(x+size*(w-7),z+j+1,y+(h-1)*size,2.63*size,2.7,2.61*size,ink[3]);
 }
}
// Split each rock into unequal strata. A ledge has a broken lip of
// sandstone and small incrustations on its sunny side.
function outcrop(p,rand,x,z,y,width,depth,sun){
 const palette=sun?['#5a5646','#988058','#c7a263','#e3bb72','#ffda8e']:
  ['#253e41','#405853','#657762','#899263','#b6a85e'];
 const pieces=Math.ceil(width/13),span=width/pieces;
 let h=0;
 for(let j=0;j<pieces;j++){
  const u=(j+.5)/pieces-.5,dx=x+width*u;
  h=round(h*.43+(rand()-.5)*2.4);
  const lip=y+3*h-round(2.9*u*u*4)*3,front=z+depth/2+round(4*rand())*3;
  const thick=round(rand()*2+1)*3.4;
  p(dx,z,lip-22,span+.5,depth,19,palette[0]);
  p(dx,front-10,lip-15,span+.2,22,13,palette[1]);
  p(dx,front-6,lip-7,span+.6,16,6,palette[2]);
  p(dx,front-12,lip-2,span+.4,28,4,palette[3]);
  if(rand()<.73)p(dx-2,front+.3,lip-1.2,span*.58,3.6,2.7,palette[4]);
  if(rand()<.62)p(dx,front+1,lip-9-thick,span*.57,3.8,thick,palette[2]);
 }
}
function sponges(p,x,z,y,size,seed){
 const c=seed%2?['#4e3946','#995052','#c76b63','#f09877']:['#604230','#a66632','#d09341','#f8c36b'];
 for(let j=0;j<5;j++){
  const a=x+(j-2)*size*7,b=round(3+2*sin(j*11+seed))+2;
  for(let k=0;k<b;k++){
   const u=a+round((j-2)*k*.32)*size,v=y+size*k*4;
   p(u,z+j*1.7,v,6*size,5,4.5*size,c[1]);p(u-size,z+j*1.7+2,v,2*size,2,4*size,c[2]);
   if(k===b-1){
    p(u,z+j*1.7+1,v+size*2,8*size,6,3*size,c[3]);
    p(u,z+j*1.7+2,v+size*4,4*size,3,1.6*size,c[0]);
   }
  }
 }
}
function barrel(p,x,z,y,scale=1){
 for(let i=0;i<9;i++){
  const r=scale*(11+round(2*cos((i-4)*.38))),h=3.5*scale;
  const row=i===1||i===7;
  p(x,z,y+i*h,2*r,1.45*r,h+.1,row?pitch:i===8?pale:oak);
  for(const t of [-1,0,1])p(x+t*r*.55,z+r*.75,y+i*h,r*.46,1.8*scale,h,row?'#77624c':t===-1?honey:wood);
 }
}
function wreck(parent,nest){
 const relic=group(parent);relic.name='Wreck · oak gun decks';
 relic.position.set(1088,-756,-162);relic.rotation.set(.02,-.095,.086);relic.scale.setScalar(1.5);
 const hull=group(relic);hull.position.x=-310;
 const random=rng(191);
 batch(hull,p=>{
  StackShip.timbers((x,z,y,w,d,h,c)=>{
   if(z<-8&&y<-15)return;
   const breach=abs(x-302)+abs(y+27)*1.3<37+random()*15;
   if(z>5&&(breach||abs(x-420)+abs(y+54)<21))return;
   if(x>525+random()*20&&y<-14)return;
   const soaked=c==='#ffba57'||c==='#a64c23'?'#243e3b':c==='#e4b461'?'#bd8b53':c;
   p(x,z,y,w,d,h,soaked);
  });
  p(300,10,-58,315,6,56,pitch);
  for(let x=85;x<507;x+=11){
   const z=StackShip.slice(0).beam(x)-3;
   if(x>=266&&x<=330||x>466&&x<492)continue;
   const rail=6+round(random()*4);
   p(x,z,0,3,4,rail,dark);p(x,z,rail-2,12,4,2.8,honey);p(x,z+1,rail,12,4,1.4,pale);
   if(x<150||x>460)continue;
   if(random()>.62){
    const drop=random()*30;
    for(let h=0;h<drop;h+=3)p(x+round(1.7*sin(h*.27)),z+8,-h,3.6,3.6,3.4,h<5?'#72863a':'#345540');
   }
  }
  // Cabin with a rotted roof, leaded windows and broken balustrade.
  p(110,0,0,66,93,28,dark);
  for(let i=0;i<8;i++){
   p(80+i*8,46,1,7.8,3,25,i%2?oak:wood);
   if(i<6&&i%2===0){
    p(84+i*8,49,6,12,3,17,tar);p(84+i*8,51,8,10,2,13,'#294340');
    p(84+i*8,52,7,1,1,15,honey);p(84+i*8,52,14,12,1,1,honey);
   }
   p(81+i*8,0,27,7.8,99,3,i%2?oak:honey);
   if(i===4||i===6)continue;
   p(81+i*8,45,30,4,4,7,wood);p(81+i*8,45,37,9,4,2,brass);
  }
  for(const x of [266,279,297,321,335]){
   const h=8+random()*30;
   p(x,55,-53,5,4,h,dark);p(x,57,-50+h,4,2,2,cut);
   p(x-4,58,-50,21,4,3,wood);
  }
  // Barnacles, rust, worn seams and marine growth along the wales.
  for(let i=0;i<120;i++){
   const x=96+random()*396,y=-4-random()*57,z=StackShip.slice(y).beam(x)+4;
   if(abs(x-302)+abs(y+27)*1.3<44)continue;
   p(x,z,y,2+random()*7,2,1.6+random()*1.9,['#626342','#60674b','#9d8d64','#b39661','#463931'][i%5]);
  }
  for(const a of [129,163,218,363,392,446])weed(p,a,30,a===129?29:4,18+random()*23,a);
  for(const x of [179,375,389])barrel(p,x,29,0,.62);
  fan(p,183,53,1,.65,0);fan(p,441,40,3,.8,1);
  // The fractured bowsprit and hanging chain.
  p.line([507,4,4],[564,4,30],5,wood);
  p.line([538,4,20],[581,4,10],3,honey);
  for(let i=0;i<17;i++){
   const x=470+5*sin(i*.35);
   p(x,64,-i*4,i%2?1.8:4.6,3,4.3,pitch);
   if(i%2===0)p(x,66,-i*4+1,2,1,1.9,'#695346');
  }
 });
 batch(parent,p=>{
  const X=nest.x,Y=-nest.y-28,deck=-738;
  // Broken spars remain upright in the sand beside the wreck.
  for(const [x,h,drift,w]of [[864,176,-64,10],[X+15,330,-24,12],[1290,149,42,9]]){
   const Y0=deck+(x-1088)*.08;
   for(let j=0;j<h;j+=5){
    const a=x+j*drift/h,b=Y0+j;
    p(a,-131,b,w,12,5.3,wood);p(a-2,-124,b,w*.53,2,5,honey);
    if(j%45===0)p(a,-130,b,w+3,17,3.3,tar);
   }
   const top=x+drift,y=Y0+h;
   for(let j=0;j<4;j++)p(top-4+j*3,-131,y-3,2.7,8,4+random()*10,j%2?oak:cut);
   if(h<160)continue;
   const length=h>200?199:134;
   const a=top-7,b=y-67;
   for(let j=-length/2;j<length*.5;j+=3){
    const tilt=j*(h>200?-.089:.24);
    p(a+j,-113,b+tilt,3.3,7,6,dark);p(a+j,-109,b+tilt+3,3.4,1.5,2,pale);
    if(j< -length*.41||j>length*.41||j>-14&&j<19)continue;
    const linen=max(0,round((1-abs(j)/(length*.48))*47+11*sin(j*.13)+13*random()));
    p(a+j,-119,b+tilt-linen,3.07,4,linen,j%12<3?'#a68b66':'#c6ae7e');
   }
   cord(p,top,y,a-length*.48,b,-110,9,1.9,dark);
   cord(p,top,y,a+length*.48,b,-110,6,1.9,dark);
   for(let j=-1;j<=1;j++){
    cord(p,top+j*4,y-33,x+j*45+57,Y0,-93,4,1.75,tar);
    cord(p,top+j*4,y-29,x-j*32-82,Y0,-94,9,1.8,tar);
   }
  }
  // A pennant marks the broken fighting top above the first cabin.
  for(let j=0;j<4;j++)p(X,-101,Y-j*5,89-j*12,50,4.9,j===0?pale:j%2?wood:dark);
  for(let i=-2;i<=2;i++)p(X+20*i,-101,Y,3,4,15,i%2?honey:dark);
  p(X,-101,Y+15,86,5,2.5,honey);
  for(let i=0;i<15;i++){
   const n=i*4,h=27-i*.65-5*sin(i*1.83),top=-423-1.9*sin(i*.52);
   p(X-8+n,-129,top-h,4.3,3,h,i%4?'#95362b':'#832827');
   p(X-8+n,-127,top-2,4.3,2,2,'#db6a34');
  }
  // Anchor with a wooden stock hanging from a slack hemp cable.
  cord(p,985,-710,969,-834,-41,9,2.7,rope);
  p(969,-41,-858,5,6,37,pitch);p(969,-41,-832,30,6,5,honey);
  for(const v of [-1,1]){p.line([969,-41,-856],[969+v*17,-41,-847],4,pitch);p(969+v*17,-41,-849,5,4,9,tar);}
 });
 return relic;
}
// An old quay beneath the tide. Pillars, courses of dressed stone,
// voussoirs and the bell share the ship's one-pixel box geometry.
function ruins(parent,site,nest){
 const id=Number(site.id.split('-').at(-1))||0,random=rng(910+id);
 const x=nest.x,y=-nest.y-29,side=nest.id===-1?(id%2?-1:1):nest.id===-2?1:-1;
 const colors=[['#565348','#726c57','#908565','#ad9d75','#d3bb80'],
  ['#3f5356','#5e6e6b','#839084','#9aaa8d','#c6c89a'],['#503f41','#725447','#9b7055','#bd915d','#edbd78']][id%3];
 const [shade,stone,wall,light,cap]=colors;
 const room=group(parent);room.name='潮下遗迹 · '+site.name;
 batch(room,p=>{
  function pier(a,z,top,w,bottom=y-360){
   p(a,z, bottom,w,52,top-bottom,shade);
   for(let i=0;top-i*16>bottom;i++){
    const level=top-16*(i+1),v=round(random()*4);
    const chip=round(random()*6);
    p(a-1,z+23,level,w+v,11+v,15,colors[1+(i%3===0?1:0)]);
    p(a-w*.29,z+30,level+1,w*.31,5,14,colors[2]);
    p(a+w*.33,z+30,level+5,6+chip,4,6,shade);
    if(i%3===1)p(a,z+24,level,w+7,23,4,light);
   }
   p(a,z,top-20,w+11,69,8,stone);p(a,z,top-12,w+18,79,9,light);
   p(a,z,top-3,w+20,82,5,cap);
  }
  function arch(cx,z,b,r){
   for(let i=0;i<=38;i++){
    const a=i*PI/38,x=cx+round(cos(a)*r),v=b+round(sin(a)*r);
    p(x,z,v-11,19,58,23,stone);
    p(x,z+32,v-10,13,12,19,colors[1+((i>>1)%3)]);
    const lip=cx+round(cos(a)*(r-11));
    p(lip,z+33,b+round(sin(a)*(r-11))-5,9,17,9,shade);
    p(cx+round(cos(a)*(r+11)),z+36,b+round(sin(a)*(r+11))-4,10,13,9,i%6===2?light:cap);
   }
   for(let i=0;i<4;i++)p(cx,z+46,b+r-14+8*i,12+3*i,16,8,i?light:cap);
  }
  function lintel(cx,z,h,w){
   p(cx,z,h-18,w,68,14,shade);p(cx,z,h-9,w+10,76,9,light);
   for(let i=0;i<w;i+=18){
    const a=cx-w/2+i+8;
    p(a,z+38,h-12,15,8,6,stone);p(a,z+30,h-4,17,20,5+(i%36?2:0),cap);
    if(i%54===0)p(a,z+38,h+2,12,9,3,'#70854a');
   }
  }
  // A three-arch arcade spans the central trench, with a broken western end.
  for(let n=-1;n<=1;n++){
   const a=x+n*148,b=y-107-Math.abs(n)*39;
   arch(a,-131,b,74);
   for(let j=-5;j<=5;j++){
    const height=17+Math.abs(n)*39+round((1-Math.sqrt(1-(j/5.5)**2))*74);
    p(a+j*13,-144,y-height-4,14,51,height,colors[1+(j*j+n+2)%2]);
   }
  }
  for(const i of [-3,-1,1,3])pier(x+i*74,-129,y-(abs(i)===1?100:136),43);
  lintel(x,-120,y-13,474);lintel(x,-78,y-4,160);
  const a=x+side*167,b=y+117,z=-178;
  const landmark=nest.id===-1?(DeckExpeditions.get(site.id)?.landmark||'bell'):nest.id===-2?'moons':'orrery';
  if(landmark==='bell'){
   // Bell with a bronze skirt, clapper, yoke and a loose hemp pull.
   pier(a-55,z,b,28,y);pier(a+55,z,b,28,y);
   arch(a,z,b,55);lintel(a,z,b+80,164);
   p(a,z+17,b+22,103,22,10,dark);p(a,z+25,b+27,98,14,6,oak);
   p(a,z+22,b+5,9,9,23,brass);
   for(let i=0;i<14;i++){
    const w=round(17+8*Math.sqrt(i)+12*(i/13)**4);
    p(a,z+20,b+9-i*4,w,36,5,i===11||i===3?'#f4c468':'#b58137');
    p(a-w*.28,z+38,b+10-i*4,w*.16,4,4,'#ecc360');
    p(a+w*.29,z+38,b+9-i*4,w*.22,3,5,'#77522b');
   }
   p(a,z+20,b-48,65,46,6,brass);p(a,z+21,b-45,63,47,3,'#ffc75e');
   p(a,z+21,b-57,10,11,11,pitch);
   cord(p,a,b-53,a+19,y+12,z+27,4,1.8,rope);
   if(id%3===0){
    for(let i=-3;i<=3;i++)p(a+i*22,z,b+80,14,58,i===3?10:24,wall);
   }else{
    for(let i=0;i<14;i++){
     const w=173-i*12;
     p(a,z,b+80+i*6,w,64,7,i%3===0?'#3c665a':'#245152');
     if(i%2===0)p(a-w*.25,z+33,b+81+i*6,w*.31,5,3,'#599080');
    }
    p(a,z,b+164,4,5,26,brass);p(a,z,b+180,14,11,12,'#cc9146');
   }
  }else DeckDiveLandmark(p,landmark,{a,y,z,side,colors});
  for(const sign of [-1,1]){
   const A=x+sign*305;
   pier(A,-136,y-131+round(random()*69),47);
   for(let i=0;i<7;i++){
    const u=A+sign*(i+1)*27,v=y-325-i*8;
    p(u,-90,v,31,56,12+random()*18,stone);
    if(i%2)fan(p,u,-50,v+8,.83,i);
   }
  }
  // Seat the piers on a fractured quay. Its centre has fallen away
  // below the arch, leaving a clear vertical channel to the next ruin.
  for(let i=-9;i<=9;i++){
   const a=x+i*38,b=y-351+round(11*sin(i*3.5)),h=44+round(38*sin(i*7)+60*random());
   p(a,-160,b-h,41,113,h+1,shade);
   p(a,-105,b-20,39,25,20,stone);
   p(a,-95,b-9,41,11,8,light);
   if(i%2===0)weed(p,a+12,-87,b,41,i);
   if(abs(i)>3)for(let j=0;j<6;j++){
    p(a+j*Math.sign(i)*24,-230-69*j,b-h-48-j*27,62,102,114,colors[j%2]);
   }
  }
  for(let i=0;i<23;i++){
   const a=x-221+i*20;
   if(abs(a-x)<45)continue;
   if(i%4===1)fan(p,a,-84,y-8,.79+random()*.46,i);
   else weed(p,a,-70,y-7,23+random()*44,i);
   if(i%3===0)for(let k=0;k<18;k++)p(a+4*sin(.4*k),-67,y-7*k,5,6,9,k%3?'#375d36':'#718445');
  }
 });
}
function underside(parent,compact=false){
 const keel=group(parent);keel.name='Moored hull · submerged timbers';
 batch(keel,p=>{
  const timbers=compact?DeckCutter.timbers:StackShip.timbers;
  timbers((x,z,y,w,d,h,c)=>{
   // Retain the planks above the mean waterline as well. The live ship
   // rolls through it and the camera clips both halves at the same wave.
   if(y<=-32&&z>=-2)p(x-310,z,y-DeckWaves.waterlineFor(compact?'cutter2':'nemesis'),w,d,h,c);
  });
  const anchor=compact?-76:-138;
  for(let i=0;i<26;i++){
   const a=anchor+round(2*sin(i*.32));
   p(a,5,-i*5-7,i%2?3:5.4,3,6,pitch);
   if(i%2===0)p(a,7,-i*5-6,2,1,2.3,'#937445');
  }
  p(anchor,5,-161,5,5,35,pitch);p(anchor,5,-137,32,6,4,honey);
  for(const sign of [-1,1]){
   p.line([anchor,5,-161],[anchor+sign*17,5,-150],4,pitch);
   p(anchor+sign*17,5,-153,6,4,8,tar);
  }
 });
 return keel;
}
function bloom(p,x,z,y,size,hue){
 const a=hue%2?['#553871','#9866ae','#df92dd','#ffe4be']:['#28516b','#1c8798','#70dfcb','#dffff0'];
 for(let i=-2;i<=2;i++){
  const h=(5+round(2*cos(hue+i*3.32)))*size,dx=i*1.8*size;
  for(let j=0;j<5;j++){
   const k=(i+j)%2===0?1:.85;
   p(x+dx*j,z+i,y+j*h,4*size*k,5*size,h+1,a[j>>1]);
  }
  p(x+dx*4,z+i,y+h*5-1,8*size,8*size,5*size,a[2]);
  p(x+dx*4,z+i+2,y+h*5+3*size,4*size,4*size,3*size,a[3]);
 }
}
// Distant cliffs stay behind the swimming plane. Near outcrops alternate
// between walls so each depth band has an open channel to the next one.
function cavern(p,level,top,bottom,random,beds,lights){
 const [shadow,face,edge,gem]=[
  ['#193942','#294f53','#659779','#9bcc68'],
  ['#182c3d','#2a4c5d','#52838e','#76bcb9'],
  ['#19243d','#334067','#55588c','#5bd4dd'],
  ['#201f3b','#443257','#885981','#e995d1'],
  ['#0d2335','#1b3443','#296969','#67e7ba']
 ][level];
 for(let i=-1;i<34;i++){
  const x=i*65+round(random()*23),z=-702+round(random()*98);
  const peak=top+93*sin(i*.64+level)+round(random()*229);
  const length=round(384+random()*484);
  p(x,z,-peak-length,54+random()*51,78,length,shadow);
  p(x-9,z+46,-peak-length+14,34,29,length-3,face);
  p(x+19,z+39,-peak-length,13,31,length*.71,edge);
  if(i%4===0)p(x,z+33,-peak-10,87,51,15,edge);
  for(let j=0;j<3;j++){
   const u=x+round(15*sin(j+i)),v=-peak-length+round((j+.33)*length/3);
   p(u,z+66,v,18+j*8,9,15,shadow);
   p(u-4,z+68,v+16,24,11,5,edge);
  }
  // Taper the lower end back into the rock, rather than leaving long
  // square-ended blocks suspended in the middle of the water column.
  for(let j=0;j<3;j++)p(x+j*7,z-24-j*47,-peak-length-j*31-32,72-j*14,98,40,shadow);
 }
 for(const side of [-1,1]){
  for(let j=0;j<9;j++){
   const sideX=side===1?D.width:0;
   const span=(bottom-top)/9;
   const y=-top-j*span+round(37*sin(j+side+level));
   const reach=102+round(60*cos(j*1.54+side)+random()*126);
   const x=sideX-reach*side*.5,z=-390+round(random()*80);
   p(x,z,y-span-51,reach+20,100,span+59,shadow);
   for(let k=0;k<6;k++){
    const a=sideX-side*k*reach/6,u=y-span-28,h=span+round(random()*41);
    p(a,z+53,u,reach*.21,65,h,k%2?shadow:face);
    p(a-side*7,z+88,u,9,7,h*.92,face);
    p(a,z+70,u+h-11,reach*.24,52,12,k%3?face:edge);
   }
  }
 }
 for(let j=0;j<6;j++){
  const sign=(j+level)%2?-1:1;
  const x=(sign<0?0:D.width)-sign*round(101+random()*411);
  const y=-top-(bottom-top)*(j+.4)/6,z=-224+round(random()*80);
  // Unsupported rock at the rim recedes into the background in steps.
  for(let k=0;k<8;k++){
   const a=x+sign*k*49,b=y-k*16+round(13*sin(j+k)),c=z-k*19;
   p(a,c,b-103,81,79,107,shadow);
   p(a,c+39,b-42,61,27,41,face);
   p(a,c+26,b-7,77,64,8,edge);
   if(k%3===0)p(a,c+54,b-38,4,4,31,gem);
  }
  if(level<2){
   outcrop(p,random,x,z+13,y,148,119,level===0);
   beds.push([x+12,z+47,y,82,j]);fan(p,x-41,z+35,y,1.23,j);
  }else if(level===3){
   // Amethyst fans grow from the sulphur terraces.
   for(let k=-3;k<=3;k++){
    const n=round(7+5*sin(k*17+j));
    for(let l=0;l<n;l++){
     const a=x+k*(11+2*l),b=y+l*9;
     p(a,z+32,b,18,16,11,edge);p(a-5,z+42,b,5,4,8,gem);
     if(l===n-1)p(a,z+34,b+9,9,16,6,'#ffd3bd');
    }
   }
  }else{
   bloom(p,x,z+51,y,1.9,j);lights.push([x,z+51,y,1.9,j]);
   if(level===4)for(let k=0;k<4;k++){
    const a=x+sign*(k+1)*26,h=23+round(73*random());
    p(a,z+56,y-48,19,24,h+48,face);
    p(a,z+56,y+h,22,26,6,gem);
    for(let l=0;l<6;l++)p(a+7*sin(k+l),z+58,y+h+15+l*13,5,5,5,l%2?edge:gem);
   }
  }
 }
}
// Split vertical scenery into separate instanced batches. A horizontal
// strip can be wider than the viewport, so a bounding sphere alone tends
// to submit many decks of invisible coral as the player descends.
function build(parent,site,vents,loot,gates){
 const seed=Number(site.id.split('-').at(-1))||0;
 const random=rng((site.kind==='wreck'?27:91)+seed*93),floorY=x=>D.seabed(x,site);
 const detail=rng((site.kind==='wreck'?537:117)+seed*337);
 const strips=[],beds=[],lights=[];
 // A diagonal stack set into the rear reef supports the cold springs,
 // the sunken timbers and the thinner lips of the mineral shelves.
 function spur(p,x,y,dir,span,z=-102){
  for(let j=0;j<8;j++){
   const a=x+dir*j*span*.32,b=y-32*j,c=z-76*j,w=span+j*11;
   p(a,c,b-87,w,107,88,'#22394a');
   p(a-dir*.28*w,c+46,b-69,w*.26,33,66,j%2?'#294456':'#304859');
   p(a,c+24,b-13,w*.93,77,13,'#49626a');
   if(j===1||j===4)bloom(p,a-dir*.31*w,c+49,b,.68,j);
  }
 }
 function strip(paint){
  const mesh=batch(parent,paint);
  if(!mesh)return;
  mesh.computeBoundingBox();
  strips.push({mesh,top:-mesh.boundingBox.max.y-100,bottom:-mesh.boundingBox.min.y+100});
 }
 function rock(p,x,z,y,r){
  for(let j=0;j<4;j++){
   const width=r*(1-j*.166),t=round(r*.18);
   p(x-j*r*.053,z,y+t*j,width,r*.65,t+.35,['#1e3338','#324848','#49615b','#677467'][j]);
  }
 }
 const limits=D.bands.map(b=>b.start*D.fathom);
 limits.push(D.deepHeight);
 for(let i=0;i<limits.length-1;i++){
  const start=limits[i],end=limits[i+1];
  strip(p=>{
   cavern(p,i,i===0?168:start,end,random,beds,lights);
   for(const v of vents){
    if(v.y<start||v.y>=end)continue;
    spur(p,v.x,-v.y-57,v.x<D.width*.5?-1:1,123);
    outcrop(p,random,v.x,-55,-v.y-45,139,112,false);
    for(let k=-2;k<=2;k++){
     const x=v.x+k*13,y=-v.y-19-abs(k)*9;
     p(x,-21,y-47,17,16,47,'#295869');p(x,-14,y-12,9,5,10,'#20abac');
     p(x,-20,y-3,16,14,6,'#9af4d7');p(x,-20,y+3,9,8,3,'#235966');
    }
   }
   // Real shelves below all stationary deposits, including those along
   // the open sides of the wreck and the submerged arcade.
   for(const q of loot){
    if(q.y<start||q.y>=end||q.kind==='school')continue;
    const x=q.x,y=-q.y-22;
    if(q.y>=floorY(x)-45){
     // A flat socket under the chest bridges the step between adjacent
     // samples of a steep seabed, including sites with a shifted cache.
     p(x,-31,y-48,83,69,50,'#324454');
     p(x,-15,y-9,86,61,14,'#59878a');
     p(x,-11,y+4,81,52,4,'#93bba4');
     continue;
    }
    if(q.kind==='crate'&&q.y<710){
     for(const sign of [-1,1])cord(p,x+17*sign,y+38,x,y+69,-16,3,2.1,rope);
     cord(p,x,y+68,x+24,0,-19,9,1.8,rope);barrel(p,x,-22,y+66,.81);
     p(x+24,-18,-7,40,24,10,wood);p(x+24,-18,2,45,22,4,pale);
     continue;
    }
    const span=117+q.id%3*23;
    spur(p,x+(x<D.width*.5?-140:140),y-189,x<D.width*.5?-1:1,span,-370);
    const hue=i<2?['#465a53','#3d5352','#586c60','#354848']:['#343951','#2c4358','#504466','#222c49'];
    for(let j=0;j<5;j++){
     const z=-124-j*52,off=(x<D.width*.5?-1:1)*j*23,w=span*.86+j*12;
     p(x+off,z,y-48-j*44,w,99,56,hue[j%4]);
     for(let k=0;k<5;k++){
      const a=x+off-w*.4+k*w/5+(j%2)*6,face=z+47+detail()*17;
      p(a,face,y-51-j*44,w*(.21+.06*detail()),31,42+18*random(),hue[floor(detail()*4)]);
      p(a-4,face+17,y-43-j*44,9+detail()*7,7,21+14*detail(),hue[floor(detail()*4)]);
     }
    }
    outcrop(p,detail,x,-67,y,span+7,113,i===0);
    if(i<2){
     if(q.id%2===0)sponges(p,x+span*.33,-19,y,.7,q.id);
     else rock(p,x-span*.33,-38,y-9,31);
     fan(p,x-42,-28,y+1,.68,q.id);beds.push([x+42,-20,y,34+8*cos(q.id),q.id+seed]);
    }else{bloom(p,x-47,-26,y,.86,q.id);lights.push([x-47,-26,y,.86,q.id]);}
   }
  });
 }
 strip(p=>{
  for(let j=0;j<181;j++){
   const x=j*11.5,y=-floorY(x);
   p(x,-48,-D.deepHeight-138,13,146,D.deepHeight+138+y,'#18263b');
   p(x,-12,y-37,13,90,37,['#374557','#344965','#3e4e70'][j%3]);
   p(x,18,y-16,12,37,14,j%2?'#6f6489':'#526d82');
   p(x,15,y-6,13,45,6,j%2?'#8eaeb7':'#6eaba8');
   if(j%4===0)p(x-3,40,y-12,7,6,5,'#97e2c7');
   if(j%5===1)bloom(p,x,-67,y,random()*1.39+.45,j);
   if(j%3===1)rock(p,x,85,y-117-random()*44,60+random()*59);
  }
 });
 if(site.kind==='wreck'){
  const spars=group(parent),bow=D.centers.cargo;
  spars.position.set(bow.x-690,1234-bow.y,-348);
  wreck(spars,{x:1112,y:548});
  for(const {x,y} of Object.values(D.centers))strip(p=>{
   const dir=x<D.width*.5?-1:1;
   spur(p,x+dir*296,-y-178,dir,326,-207);
   spur(p,x+dir*113,-y-197,dir,189,-291);
   for(let i=0;i<12;i++){
    const a=x+dir*(322+i*16),b=-y-162-8*i;
    p(a,-156,b-45,32,152,57,i%2?'#334553':'#273e51');
    if(i%3===0)bloom(p,a,-73,b+7,1,i);
   }
  });
 }else if(site.kind==='ruin'){
  for(const gate of gates)ruins(parent,site,gate);
 }
 const garden=DeckMarine.garden(parent,beds,lights,site);
 return (cam,t=0)=>{
  garden(t,cam);
  for(const {mesh,top,bottom}of strips)mesh.visible=top<cam.y+cam.h&&bottom>cam.y;
 };
}
return {build,underside};
})();
