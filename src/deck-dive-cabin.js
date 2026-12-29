/* A cutaway of the flooded deck. Local height starts at the floor. Keep
   the fittings behind the swimming plane, even when a cupboard opens. */
window.DeckDiveCabin=function(parent,room,spots){
 'use strict';
 const {group,batch}=StackShip,{sin,cos,round,sqrt,abs,PI}=Math;
 const root=group(parent),doors=[],lamps=[],center=spots[1];
 root.name='Flooded cabin · '+room;
 root.position.set(center.x,-center.y-63,0);
 const black='#141924',tar='#2a2026',wood='#61372b',oak='#995631',cut='#d88b45',
  iron='#2c3640',steel='#75837e',bronze='#a16b38',gold='#f2b751',ivory='#ffe4a0',
  red='#ab342a',glass='#50b6a3',sea='#256c72';
 const captain=room==='captain',cargo=room==='cargo',sick=room==='sickbay';
 const stripe=captain?'#722831':sick?'#376960':cargo?'#684632':'#56272b';
 function disk(p,x,z,y,r,ink){
  for(let h=-r+2;h<r;h+=4)p(x,z,y+h-2,round(2*sqrt(r*r-h*h)),4,4.1,ink);
 }
 function barrel(p,x,z,y){
  for(let i=0;i<11;i++){
   const w=52+round(11*sin(PI*i/10)),band=i===2||i===8;
   p(x,z,y+i*7,w,49,7,band?iron:i===10?bronze:wood);
   for(let j=-1;j<=1;j++)p(x+j*w*.26,z+25,y+i*7,w*.22,3,7,band?steel:j===-1?bronze:oak);
  }
 }
 function bottle(p,x,z,y,h,ink){
  p(x,z,y,11,10,h*.68,ink);p(x,z,y+h*.66,6,7,h*.34,ink);
  p(x,z,y+h,7,7,4,bronze);p(x-3,z+6,y+h*.18,2,2,h*.45,'#bee1bd');
 }
 function porthole(p,x,y,r){
  disk(p,x,-199,y,r+14,tar);disk(p,x,-192,y,r+9,bronze);disk(p,x,-187,y,r+3,iron);
  for(let i=0;i<12;i++){
   const a=i*PI/6;
   p(x+round(cos(a)*(r+6)),-184,y+round(sin(a)*(r+6))-2,4,4,4,i>6?oak:gold);
  }
  for(let h=-r+2;h<r;h+=4){
   const t=(h+r)/(2*r),len=round(2*sqrt(r*r-h*h));
   p(x,-181,y+h-2,len,4,4.1,['#115064','#147183','#28969a','#48b9af','#86e1c4'][Math.floor(t*5)]);
   if(h%12===2)p(x+len*.17,-177,y+h-1,len*.21,2,3,'#85d4ba');
  }
  // A small shoal beyond the glass.
  for(const j of [-1,0,1]){
   const a=x+j*20,b=y+sin(j*3+x)*14;
   p(a,-174,b,12,3,5,'#145263');p(a+8,-174,b-2,4,3,9,'#145263');
  }
  p(x,-170,y-r,6,5,2*r,iron);p(x,-170,y-3,r*2,5,6,iron);
  p(x-r*.64,-169,y+r*.43,11,2,5,'#a9f2d7');
 }
 function kelp(p,x,z,y,h){
  for(let k=-1;k<=1;k++){
   const n=round(h*(.72+.26*sin(x+k*8))/6);
   for(let i=0;i<n;i++){
    const a=x+k*i*1.8+4*sin(i*.6+k);
    p(a,z+k*4,y+6*i,8,4,7,i<n*.45?'#1f5445':i<n*.83?'#438354':'#84ad55');
   }
  }
 }
 function coral(p,x,h){
  for(let j=-2;j<=2;j++){
   const n=5+round(2*cos(x+4*j));
   for(let i=0;i<n;i++){
    const a=x+round(j*(i*2+sin(j+i)*2));
    p(a,-25+j*4,i*h,7,5,h+1,i===n-1?'#ffa466':i>2?'#cb5532':'#973735');
    if(i===3)p(a+j*5,-25+j*4,(i+1)*h,6,5,8,'#ef7945');
   }
  }
 }
 batch(root,p=>{
  // Each deck is a fractured section of the original wreck. Keep open
  // water between ribs and leave the torn roof clear of the dive plane.
  const side=cargo||sick?-1:1;
  for(let j=0;j<11;j++){
   const h=j*40;
   for(let i=-1;i<=1;i++){
    const gap=i===side&&j>4?round(115+77*sin(j*34+center.x)):0;
    const c=(j+i)%3?j%2?'#502f2e':'#482a28':'#39272a';
    p(i*340-side*gap*.5,-225,h,338-gap,25,38,j===4||j===9?stripe:c);
    if(gap)p(i*(508-gap),-209,h,9,10,39,bronze);
    p(i*340-67+sin(j*37+i)*40,-210,h+26,72+cos(j)*34,6,3,'#34252a');
   }
  }
  // Broken wales, splinters and an overhanging bowsprit. The shallow
  // silhouette makes it possible to see into the next deck from above.
  for(let j=0;j<6;j++){
   const span=1130-75*j;
   p(side*j*17,-115,-50-17*j,span,148,17,j%2?'#452429':wood);
   p(side*j*17,-38,-48-17*j,span-6,8,4,j%2?tar:oak);
   for(const dir of [-1,1]){
    const dx=side*j*17+dir*(span*.5+22);
    p(dx,-105,-50-17*j,62,122,14,wood);
    p(dx+dir*28,-43,-47-17*j,8,9,9,cut);
   }
  }
  for(let k=-4;k<=4;k++){
   if(abs(k)===1)continue;
   const x=k*102,drop=round(58+57*sin(k*17+center.y));
   p(x,-80,-137-drop,17,36,drop+106,tar);
   p(x,-58,-137-drop,11,9,drop+106,wood);
   p(x,-56,-139-drop,11,12,7,bronze);
  }
  p.line([side*493,-124,64],[side*646,-124,176],17,wood);
  p.line([side*507,-113,72],[side*641,-113,170],5,cut);
  for(let j=0;j<17;j++)p(side*(639+3*sin(j/3)),-106,165-9*j,j%2?5:9,5,10,iron);
  for(const side of [-1,1]){
   for(const k of [160,500]){
    const x=side*k;
    p(x,-150,-52,42,85,512,tar);p(x,-100,0,32,25,444,wood);
    p(x-11,-85,0,4,5,440,oak);
    for(const h of [32,347,403]){
     p(x,-87,h,43,23,24,iron);
     for(const j of [-1,1])p(x+10*j,-73,h+9,6,5,6,bronze);
    }
    p.line([x,-127,330],[x-side*106,-127,439],21,wood);
    p.line([x,-112,336],[x-side*106,-112,445],6,bronze);
   }
   porthole(p,side*306,269,54);
   // Sagging halyard with loose, frayed ends.
   for(let j=0;j<67;j++){
    const v=j/66;
    p(side*(478-312*v),-70,402-49*sin(v*PI)+7*v,6,6,5,j%3===0?wood:bronze);
   }
   for(let j=0;j<15;j++)p(side*(243+round(5*sin(j*.35))),-69,363-4*j,6,5,5,j%3===0?wood:bronze);
   for(let j=0;j<3;j++)p(side*(239+j*5),-68,294,4,4,17-j*3,bronze);
   for(let i=0;i<8;i++){
    const w=50+i*7;
    p(side*(560-w/2),-58,440-i*13,w,60,14,tar);
    p(side*(556-w/2),-26,440-i*13,7,5,13,wood);
   }
   for(let j=0;j<14;j++){
    const n=1+round(4*(1+sin(j*17+side)));
    for(let k=0;k<n;k++)p(side*(456-9*j)+sin(k)*3,-40,422-k*6,7,5,7,k<n*.6?'#204439':'#407146');
   }
  }
  for(const dir of [-1,1]){
   const lip=dir===side?165:64;
   for(let i=0;i<4;i++){
    const end=lip+round(44*sin(i*7.4+center.x+dir));
    p(dir*(562+end)/2,-85,421+13*i,562-end,136,14,i%2?wood:tar);
    p(dir*(end+5),-13,421+13*i,12,11,14,cut);
   }
   for(let i=0;i<6;i++){
    const x=dir*(241+54*i),h=round(29+28*cos(center.y+i*7));
    p(x,-114,472,9,12,h,oak);p(x,-114,469+h,14,15,4,bronze);
    if(i<4)kelp(p,x+13,-94,470,i%2?61:43);
   }
  }
  for(let j=-5;j<=5;j++){
   p(j*105,-105,-30,103,180,30,j%2?wood:'#724538');p(j*105,-13,-26,103,3,25,tar);
   p(j*105,-11,-7,102,4,6,oak);p(j*105-37,-9,-19,5,4,5,iron);
   for(let k=0;k<4;k++)p(j*105-36+k*19,-17-k,0,20,49,3+round(4*(1+sin(k*7+j))),k%2?'#876f49':'#5f593e');
  }
  for(const x of [-449,-185,183,437])kelp(p,x,-35,0,x>300?144:81);
  for(const x of [-415,-135,207,386])coral(p,x,x>300?7:5);
  for(let j=0;j<30;j++){
   const x=round((j%2?1:-1)*(j%4<2?160:495)+12*sin(j*8)),h=round(40+34*sin(j*43));
   p(x,-60,h,9,6,9,'#5d6353');p(x,-55,h+4,6,5,5,'#a59972');
  }
  // Each room has its own skyline above the search points.
  if(captain){
   porthole(p,0,270,83);
   for(const side of [-1,1]){
    for(let i=0;i<7;i++){
     p(side*(118-11*i),-135,135+i*7,13,18,86-i*7,i%2?red:'#702032');
     p.line([side*113,-135,212],[side*(108-13*i),-135,388],12,i%2?'#85232e':red);
    }
    p(111*side,-119,211,40,9,14,bronze);
   }
   // Brass compass rose.
   for(let i=0;i<8;i++){
    const a=i*PI/4;
    for(let j=1;j<(i%2?7:11);j++){
     const w=15-j;
     p(round(j*6*cos(a)),-151,270+round(j*6*sin(a))-w/2,w,7,w,i%2?bronze:gold);
    }
   }
   disk(p,0,-143,270,12,red);disk(p,0,-136,270,5,ivory);
   p(0,-130,388,269,16,10,bronze);
  }else if(cargo){
   // The hoist is jammed above a splintered breach.
   for(let i=0;i<13;i++){
    const w=209-abs(i-6)*23+sin(i*24)*27,x=sin(i*17)*19;
    p(x,-203,153+i*17,w,6,18,i<5?'#124a5b':i<9?sea:'#389997');
    p(x-w/2,-196,153+i*17,9,6,17,bronze);
   }
   for(const side of [-1,1]){
    barrel(p,side*404,-164,0);barrel(p,side*336,-165,0);barrel(p,side*370,-164,77);
    p(side*15,-123,313,5,8,111,bronze);
   }
   disk(p,0,-111,317,28,tar);disk(p,0,-105,317,20,bronze);disk(p,0,-98,317,9,iron);
   p(0,-113,263,9,8,34,iron);
   for(let i=0;i<18;i++)p(19+19*cos(i*.2),-112,256-19*sin(i*.2),9,11,9,steel);
  }else if(sick){
   p(0,-195,222,151,24,151,sea);p(0,-178,228,139,14,139,'#d2be8b');
   // The apothecary's mortar and pestle.
   p.line([4,-161,298],[43,-161,340],13,sea);
   p(0,-163,293,107,10,13,sea);p(0,-163,246,67,10,10,sea);
   for(let i=0;i<6;i++)p(0,-163,257+i*6,38+11*i,10,7,sea);
   for(const i of [-1,0,1]){
    p(310*i,-164,126,238,52,14,wood);
    for(let j=-5;j<=5;j++)bottle(p,310*i+j*20,-164,140,23+round(10*sin(j*46-i)),[sea,glass,bronze,red][(j+i+8)%4]);
   }
  }else{
   porthole(p,0,270,65);
   for(const side of [-1,1]){
    // Raised rear battery with brass muzzles and two racks of shot.
    const x=side*256;
    p(x,-163,0,249,75,54,tar);p(x,-163,54,254,77,12,wood);
    p(x,-163,106,233,61,34,wood);
    for(const j of [-1,1]){
     disk(p,x+j*71,-117,95,29,iron);disk(p,x+j*71,-111,95,15,bronze);
     disk(p,x+j*71,-106,95,7,tar);
    }
    p(x,-149,140,200,65,50,iron);p(x,-115,174,208,7,11,steel);
    p(x+side*98,-139,134,23,81,63,bronze);p(x-side*107,-148,146,35,42,36,iron);
    p(x-side*61,-111,137,11,11,56,bronze);p(x-side*37,-111,137,6,11,56,bronze);
    for(let j=0;j<4;j++)for(let k=0;k<=j;k++){
     const a=side*(409+(k-j/2)*28);
     disk(p,a,-98,87-j*24,14,iron);p(a-6,-93,91-j*24,7,3,6,steel);
    }
   }
  }
 });
 // Lights hang from two pivots, independent of the static hull batch.
 for(const side of [-1,1]){
  const lamp=group(root);lamp.position.set(203*side,424,-76);lamps.push(lamp);
  batch(lamp,p=>{
   p(0,0,-78,4,6,78,bronze);p(0,0,-106,22,20,28,glass);p(0,11,-102,13,4,20,'#a8ffcd');
   for(const i of [-1,1])p(i*11,8,-107,4,8,30,iron);
   for(const h of [-112,-81])p(0,0,h,32,27,7,bronze);
   p(0,0,-74,21,20,7,iron);
  });
 }
 for(const spot of spots)fixture(spot);
 function fixture({id,x,y,fixture:name}){
  const item=group(root);
  item.name=name;item.position.set(x-center.x,center.y-y,0);
  const jar=id===2,bag=id===8,desk=id===6,cabinet=id===7||id===11;
  const width=desk?170:cabinet?138:bag||jar?78:id===5?96:121;
  const height=cabinet?133:desk?86:id===5?68:97;
  const ink=id===4?red:id===7?'#427f78':id===10?steel:id===5?'#92313d':oak;
  batch(item,p=>{
   p(0,-62,.3,width+27,93,2,tar);
   if(jar||bag||id===3){
    if(id===3)barrel(p,0,-60,0);
    else for(let i=0;i<13;i++){
     const r=round(19+25*sin((i+2)*PI/15));
     p(0,-65,8*i,r*2,62,8,bag?'#ac7c41':'#d2daba');
     p(-r*.53,-32,8*i,11,4,8,bag?cut:'#ecdfb5');
     p(r*.78,-32,8*i,9,4,8,bag?wood:glass);
     if(i===2||i===8)p(0,-28,8*i,r*2,6,6,bag?wood:sea);
    }
    p(0,-63,id===3?77:104,id===3?55:46,49,6,black);
    return;
   }
   if(desk){
    for(const j of [-1,1])p(66*j,-60,0,24,70,85,wood);
    p(0,-60,40,width,65,46,tar);p(0,-55,86,width+16,84,11,cut);
    for(let i=0;i<4;i++)p(-44,-48,97+i*6,42,33,6,i%2?ivory:red);
    bottle(p,51,-46,97,28,glass);
    p.line([52,-37,116],[70,-37,144],5,ivory);
   }else{
    p(0,-63,0,width,70,height,id===9?wood:tar);
    p(0,-58,height-9,width+9,81,11,bronze);
    p(0,-60,0,width+7,81,10,wood);
   }
   for(const j of [-1,1])p(j*(width/2-5),-24,desk?40:10,10,10,height-(desk?40:18),ink);
   p(0,-24,desk?47:17,width-22,8,height-(desk?54:33),black);
   if(cabinet)for(const h of [44,73,102])p(0,-17,h,width-18,8,4,wood);
   if(id===4)for(const j of [-1,1])disk(p,j*28,-18,34,13,iron);
   if(id===5)for(const j of [-1,1])p(46*j,-54,68,6,32,5,gold);
  });
  const shutter=batch(item,p=>{
   if(jar||bag||id===3){
    p(0,-62,id===3?81:108,56,56,9,bag?wood:bronze);
    p(0,-27,47,8,6,id===3?42:66,bronze);
   }else{
    const base=desk?42:11,H=height-base-(desk?0:11);
    p(0,-18,base,width-18,10,H,ink);
    for(const j of [-1,1]){
     const a=j*width*.32;
     p(a,-11,base,9,6,H,bronze);
     for(const h of [base+3,base+H-8])p(a,-6,h,5,5,5,gold);
    }
    if(id===0||id===11)for(const j of [-1,1])p.line([-47*j,-10,base+6],[47*j,-10,base+H-6],9,cut);
    if(id===7){p(0,-11,80,15,7,38,ivory);p(0,-11,92,42,7,14,ivory);}
    if(id===10){disk(p,0,-11,59,30,iron);disk(p,0,-7,59,21,bronze);}
    if(id===4)for(let j=0;j<3;j++)p(0,-12,base+16*j+11,width-24,3,3,wood);
    if(id===9)for(let j=1;j<4;j++)p(0,-11,base+18*j,width-18,3,4,tar);
   }
   const seal=id===5||id===7?44:61;
   p(0,-9,seal-14,27,9,29,tar);p(0,-3,seal-10,21,5,21,gold);
   p(0,0,seal+7,21,2,4,ivory);p(0,1,seal-5,5,2,10,tar);
  });
  doors.push({id,shutter});
 }
 function update(s){
  for(const {id,shutter}of doors)shutter.visible=s.nodes.some(n=>n.id===id&&!n.taken);
  lamps.forEach((lamp,i)=>lamp.rotation.z=.07*sin(s.clock*1.4+i*3));
 }
 return {root,update};
};
