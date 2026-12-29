/* All salvage figures are built from the game's own timber, iron and crew
 * voxels. The swimmer's head has a separate pivot to look along the stroke. */
window.DeckDiveFigures=(()=>{
'use strict';
const {group,batch}=StackShip,{abs,sin,cos,PI,max,min,round}=Math;
const pitch='#221e29',ink='#171829',tar='#352333',iron='#37303a',rust='#754332',
 oak='#a8572f',warm='#da8740',old='#653627',rope='#d09b52',brass='#bf752f',gold='#f6bb52',glint='#ffeaa0';
function swimmer(parent,id){
 const root=group(parent),rig=group(root),parts={},blocks={};
 root.name='Swimmer · '+id;rig.position.y=-10.5;
 crewModel(id,(part,x,z,y,w,d,h,c)=>{
  const head=part==='body'&&(y>=11.3||id===6&&z>=3.5&&y>=9.3);
  (blocks[head?'head':part]??=[]).push([x,z,y,w,d,h,c]);
 });
 for(const [key,vox]of Object.entries(blocks)){
  const pivot=key==='head'?11.3:key.startsWith('arm')?10:key.startsWith('leg')?6:0;
  const m=parts[key]=group(rig);m.position.y=pivot;
  m.name=key;
  batch(m,p=>{for(const [x,z,y,...size]of vox)p(x,z,y-pivot,...size);});
 }
 // Canvas collecting bag secured by a leather belt, knife in a brass sheath.
 batch(parts.body,p=>{
  p(-2,-2.6,4.4,3.9,2.25,3.8,'#794022');p(-2,-3.6,5,3.5,.68,2.8,'#c99658');
  p(-2,-3.4,7.1,3.7,1.1,.82,'#643722');p(-2,-3.9,6.6,.9,.5,.9,gold);
  p(2.8,1.65,3.85,1.1,1.5,3.3,'#4b2522');p(2.8,1.65,7,1.3,1.65,.52,brass);
 });
 const tails=[];
 if(id===6)for(const side of [-1,1]){
  const flag=group(rig);flag.position.set(side*2,17.6,-3.7);
  batch(flag,p=>{for(let i=0;i<9;i++)p(-.2*i,-.38*i,-i,side===1?1.7:1.2,.75,1.2,(i%4===0?'#a32f21':'#db3927'));});
  tails.push(flag);
 }
 const hand=parts.armL,tool=group(hand);
 const sabre=group(hand);
 if(sabre)batch(sabre,p=>{
  p(-4.35,1,-4.65,1.25,5,1.2,old);
  p(-4.35,3.3,-6.1,1.85,1.15,4.1,gold);
  p(-4.35,1,-6.6,1.4,4.7,.85,brass);
  for(let j=0;j<14;j++){
   const y=-5.15+max(0,j-7)**2*.066;
   p(-4.35,4.4+j,y,1.2,1.35,j>11?1.1:2.2,'#94c8cb');
   p(-4.35,4.4+j,y-.2,1.5,1.52,.76,'#f9fff0');
  }
 });
 batch(tool,p=>{
  p(-4.35,1.35,-4.8,1.25,3.5,1.2,old);p(-4.35,3.1,-4.9,2.1,.8,1.65,brass);
  p(-4.35,5.7,-4.75,.84,4.6,1.2,'#b8c4bf');p(-4.35,6.4,-4.1,.93,4.2,.5,'#ffedc3');
  p(-4.35,8.5,-4.06,.6,1.8,.4,'#b8c4bf');
 });
 const tanks=group(parts.body),valve=group(parts.body),flippers=group(parts.legL),right=group(parts.legR);
 const pick=group(hand),net=group(hand);
 batch(tanks,p=>{
  p(0,-4,4,5,4,9,'#147085');p(0,-6,6,4,1,5,'#4bc0c3');
  for(const h of [5,11])p(0,-4,h,5.4,4.4,1.2,'#da9043');
  p(0,-4,13,1.8,2,1.4,brass);
 });
 batch(valve,p=>{
  p(0,4,11,3,2,2,'#292a35');p(.3,5,11.6,2,1,1,'#ffc55f');
  p.line([1,5,11],[4,1,9],.8,'#353647');
 });
 for(const [i,part]of [flippers,right].entries())batch(part,p=>{
  const x=i?1.6:-1.6;
  p(x,1,-6.4,3,5,1.4,'#c08c4d');
  p(x,5,-6.6,3.5,5,1.1,'#239391');p(x,7,-6.65,4.5,3,1,'#64cebb');
 });
 batch(pick,p=>{
  p(-4,5,-5,1.2,13,1.2,'#a3572e');
  for(let j=-4;j<=4;j++)p(-4,10-j*j*.17,-4+j,1.5,2.3,1.35,j===0?gold:j<0?'#92a9bb':'#ccecea');
 });
 batch(net,p=>{
  p(-4,4,-5,1.3,10,1.4,'#b37e41');
  for(let j=0;j<16;j++){
   const a=PI*j/8;p(-4,12+4.5*sin(a),-5+4.5*cos(a),1,2,2,gold);
   if(j%2)p.line([-4,12+4*sin(a),-5+4*cos(a)],[-8,12,-7],.55,'#91e1d5');
  }
 });
 // The mesh pivots are on the body's centreline. Restore the offset of
 // each joint after rotating it so a limp arm stays at its own shoulder.
 function hinge(part,x,y,angle,roll){
  part.rotation.set(angle,0,roll);
  part.position.set(-x,0,0).applyQuaternion(part.quaternion);
  part.position.x+=x;part.position.y+=y;
 }
 function rescuePose(adrift,age,turn){
  const free=1-turn,sway=sin(age*1.83),stroke=sin(age*8.6);
  const roll=min(1,age/.42);
  if(adrift){
   // Head left, face up, in the same orientation as the deck sling.
   // Float independently of the last swimming direction or weapon swing.
   root.rotation.set(-.31*turn,0,1.54+free*(-.33*(1-roll)+.092*sway));
   rig.rotation.set(-.14*free,(.63+.25*roll+.05*sway)*free,0);
   parts.head.rotation.set(-.33*free,0,(.19+.035*sway)*free);
  }else{
   // Swim on the casualty's left, one hand forward and legs scissoring.
   root.rotation.set(0,0,(-.76+.075*stroke)*free);
   rig.rotation.set(-.08*free,(.92+.09*stroke)*free+(PI+.22)*turn,0);
   parts.head.rotation.set(-.26*free,0,.49*free);
  }
  for(const n of [-1,1]){
   const hand=n>0?'armR':'armL',foot=n>0?'legR':'legL';
   const arm=parts[hand],leg=parts[foot];
   const x=blocks[hand][0][0],hip=blocks[foot][0][0];
   arm.scale.y=1;
   if(adrift){
    const wave=sin(age*1.69+.8*n);
    hinge(arm,x,10,(.32+.14*n+.1*wave)*free+(n<0?-.3:.16)*turn,
     (-1.25-.37*n+.14*wave)*free);
    hinge(leg,hip,6,(.23*n+.07*sway)*free+(n<0?.18:-.14)*turn,
     (-.46-.14*n+.055*wave)*free);
   }else{
    hinge(arm,x,10,(n>0?-2.06+.08*stroke:-1.46+.93*stroke)*free-2.18*turn,
     n*((.29+.09*stroke)*free+.23*turn));
    hinge(leg,hip,6,(.24+n*.71*stroke)*free-.24*turn,n*(.19*free+.085*turn));
   }
  }
  tails.forEach((a,i)=>a.rotation.set(.52+.12*sin(age*1.9+i),0,.08*sway));
 }
 function pose(p,t,slot=0,turn=0,rescueAge=null){
  const items=p.gear.items;
  tanks.visible=items.includes('tank');valve.visible=items.includes('valve');
  flippers.visible=right.visible=items.includes('fins');
  if(rescueAge!=null){
   if(sabre)sabre.visible=false;
   tool.visible=pick.visible=net.visible=false;
   rescuePose(p.adrift,rescueAge,turn);
   return;
  }
  const phase=t*(p.dash>0?16:p.working?7:5.2)+slot*2.1;
  const kick=sin(phase*1.48),reach=cos(phase),dir=p.dir;
  const moving=min(1,Math.hypot(p.vx,p.vy)/130);
  const tilt=p.working?.69:.99+moving*.26+.06*sin(phase)+max(-1.30,min(1.32,p.pitch))*.88;
  root.rotation.set(0,0,-dir*tilt*(1-turn));
  const cut=sabre&&p.swing>0&&!turn;
  const recoil=p.hurt>.5&&p.dash>0?min(1,p.dash*7):0;
  const sweep=cut?cos(PI*p.swing/DeckDiveCombat.swingTime):0;
  if(cut)root.rotation.z=-dir*1.04-Math.atan2(sin(p.swingAngle),abs(cos(p.swingAngle)));
  else root.rotation.z+=dir*recoil*.78;
  if(sabre)sabre.visible=!!cut;
  rig.rotation.y=dir*(.56+.22*moving+.056*reach)*(1-turn)+(dir*PI+(slot ? .22 : -.44))*turn;
  rig.rotation.x=-.09+.065*kick;
  parts.head.rotation.z=dir*(.42+.22*moving)*(1-turn);
  parts.head.rotation.x=-.20+.055*reach;
  for(const n of [-1,1]){
   const arm=n>0?parts.armR:parts.armL,leg=n>0?parts.legR:parts.legL;
   arm.rotation.x=p.working?(n===-1?-1.13+.86*reach:-1.12):
    p.dash>0?-2.77:-1.36+reach*n*(.70+.6*moving);
   arm.rotation.z=n*(.41+.26*sin(phase+.82*n));
   arm.scale.y=p.working?1.09:1.15+.12*n*reach;
   arm.rotation.y=n*.1;
   if(cut&&n<0){
    arm.rotation.x=-1.49+.93*sweep;arm.rotation.z=-.27;arm.scale.y=1.21;
   }else if(recoil)arm.rotation.x+=recoil*1.05;
   leg.rotation.x=n*(.19+.45*moving)*kick+(p.working?.55:.15);
   leg.rotation.z=n*(.16+.05*reach);
   arm.position.set(0,10,0);leg.position.set(0,6,0);
  }
  tails.forEach((a,i)=>{a.rotation.x=.45+.3*sin(phase*.6+i*1.4);a.rotation.z=.1+.13*kick;});
  pick.visible=p.working&&p.hand==='pick';net.visible=p.working&&p.hand==='net';
  tool.visible=!cut&&p.working&&!pick.visible&&!net.visible;
 }
 // Keep the tricorn and the red sash readable against stained wood.
 root.traverse(m=>{if(m.instanceColor)for(let i=0;i<m.instanceColor.array.length;i++)m.instanceColor.array[i]*=1.45;});
 return {root,pose,id};
}
function shark(parent,index){
 const root=group(parent),body=group(root),tail=group(body),jaw=group(body),fin=group(body);
 root.name='Reef shark';tail.position.x=-54;jaw.position.set(48,-4,0);fin.position.set(5,0,9);
 const dark=index?'#172532':'#192b40',back=index?'#374248':'#354960',spot=index?'#596369':'#526f80';
 const mid=index?'#798181':'#779398',white='#d5cda8',light='#ebe0bf';
 batch(body,p=>{
  // Separate rows form a stepped, tapered snout and a broad shoulder.
  for(let j=-15;j<=18;j++){
   const x=j*4+8,u=(x-7)/77;
   const r=round(5+17*max(0,1-u*u)**.72)*min(1,(x+84)/48);
   const depth=round(r*.76),bottom=-r*.73;
   if(x>49){
    p(x,0,-1,4.1,depth*1.8,r*.56,mid);
    if(x<74)p(x,0,r*.56-1,4.1,depth*1.45,max(1,r*.32),back);
    p(x,0,-3,4.1,depth*1.67,2.15,white);
    if(j%2===0){p(x,0,-6,2,depth*1.44,3,light);p(x,0,-7,1,depth,1,white);}
   }else{
    p(x,0,bottom,4.1,depth*1.46,r*.39,white);
    p(x,0,-r*.45,4.1,depth*1.82,r*.59,mid);
    p(x,0,.11*r,4.1,depth*2,r*.51,spot);
    p(x,0,.56*r,4.1,depth*1.72,r*.37,back);
    p(x,0,.9*r,4.1,depth*1.3,1.8,dark);
    if(j>-9&&j<1)for(let a=0;a<4-j%3;a++)p(x-a,depth+1,r*.72-a*2,2.1,1.6,2.3,back);
   }
  }
  for(let i=0;i<10;i++)p(-8-i*1.18,0,16+i*2.7,30-i*2.8,9-i*.62,3.4,i>7?dark:back);
  for(const side of [-1,1]){
   for(let j=0;j<4;j++)for(let l=0;l<5;l++)
    p(22+j*5-l*.68,side*(17-l*.24),7-l*2.6,1.5,1.7,3,ink);
   p(55,side*12,4,7,3,6,ink);p(56,side*13,5,4,2.2,4,'#ce9042');p(56,side*14,5,2.5,1.45,3,ink);p(57,side*14.5,7,1.2,1.2,1.4,light);
   p(74,side*7,2,4,2,1,ink);
   p(55,side*6,-9,16,6,6,'#641f28');
  }
 });
 batch(fin,p=>{for(let i=0;i<10;i++)p(4-i*2.68,6+i*1.65,-6-i*2.4,24-i*2.17,4.4,4.7,i>7?dark:back);});
 batch(tail,p=>{
  for(let j=0;j<8;j++){
   p(-j*4,0,-5,4.5,14-j,11-j*.44,back);
   p(-j*4,0,-6.3,4.5,9-j*.52,2.4,mid);
  }
  for(const s of [-1,1])for(let j=0;j<(s>0?11:7);j++)
   p(-26-j*1.85,0,j*s*2.78-3,18-j*1.36,6,4.5,j>6?dark:back);
 });
 batch(jaw,p=>{
  for(let j=0;j<8;j++){
   p(j*4,0,-10+j*.27,4.25,20-j,4,white);
   p(j*4,0,-7+j*.27,4.25,19-j,2,'#924331');
   if(j%2)p(j*4,0,-5+j*.27,2.25,16-j,2.4,light);
  }
 });
 function pose(h,t){
  const warn=h.mode==='warn',bite=h.mode==='strike',beat=t*(bite?12:warn?7:4.7)+index*3;
  body.rotation.y=sin(beat)*.16;
  body.rotation.z=-h.angle*h.dir;
  tail.rotation.y=sin(beat-1)*.75;tail.rotation.z=.055*sin(beat*.59);
  jaw.rotation.z=warn?-.25:bite?-.39+.17*sin(beat):.13+.04*cos(beat*.5);
  fin.rotation.x=.32+.2*cos(beat*.72);
  root.scale.set(h.dir*h.size,h.size,h.size);
  root.position.set(h.x,-h.y,6);
 }
 return {root,pose};
}
function loot(parent,q){
 const a=group(parent);
 a.position.set(q.x,-q.y,0);a.name=q.name;
 if(q.tool&&q.kind!=='school')a.scale.setScalar(1.35);
 batch(a,p=>{
  if(q.kind==='school'){
   for(let i=0;i<9;i++){
    const x=34*sin(23.7*i),z=9*cos(i*3.3),y=21*cos(i*18.5);
    p(x,z,y,11,4,5,'#d95846');p(x+3,z+2,y+1,6,2,4,'#ffad6d');
    p(x+4,z+3,y+4,2,2,2,'#322737');
    p(x-7,z,y-2,5,4,3,'#fb915b');p(x-10,z,y,3,4,3,'#f8d7a1');
    p.line([x+4,z,y+3],[x+12,z,y+7],1,'#ffcc93');
   }
  }else if(q.kind==='chest'){
   p(0,0,-16,48,29,6,tar);p(0,0,-12,46,28,17,old);
   for(let i=0;i<3;i++)p(0,14,-11+i*5,45,2,4.22,i===0?oak:warm);
   for(let j=0;j<5;j++)p(0,0,4+j*2.8,47,30-j*j,2.94,j<2?'#8b3e25':'#be6231');
   for(const s of [-1,1]){
    p(16*s,0,-14,5,32,26,iron);p(16*s,0,12,5,26,3,brass);p(16*s,0,15,5,16,2.4,gold);
    p(16*s,16,-13,3,2,25,brass);
    for(const y of [-10,-2,8])p(16*s,17,y,1.9,1.6,1.9,glint);
   }
   p(0,16,2,49,1.9,3.2,gold);p(0,17,-6,9,3,12,brass);p(0,19,-4,7,1,9,gold);
   p(0,20,-1,3,1.5,4,ink);p(0,20,-3,1.2,1.5,3,ink);
  }else if(q.key==='shrimp'){
   // Bent willow hoops, a split cane lid and the catch behind the net.
   p(0,0,-17,46,27,6,old);p(0,0,-12,39,21,24,'#543d2c');
   for(const j of [-1,0,1]){
    const h=3-abs(j)*6;
    p(j*10,12,h-6,11,7,9,'#cb4026');
    p(j*10-1,16,h,7,3,4,'#ff9662');
    p(j*10+5,14,h-8,6,5,5,'#e8612a');
   }
   for(let i=-3;i<=3;i++){
    const top=14-abs(i)*2;
    p(6*i,17,-14,2.4,2.6,top+14,rope);
    p(6*i,0,top,6.4,33,4,i%2?warm:rope);
   }
   for(const h of [-14,-3,6])p(0,18,h,44,2.5,2.6,h===-3?oak:'#e2ac59');
   p(0,0,17,18,14,3,tar);p(0,0,19,22,16,2,rope);
  }else if(q.kind==='crate'){
   p(0,0,-18,39,32,37,old);
   for(let j=-2;j<=2;j++)p(j*6.8,16,-16,6.3,2,32,j%2?warm:'#c57538');
   for(const s of [-1,1]){
    p(0,0,s*17-2,41,36,4.5,oak);p(s*17,0,-18,4,38,36,brass);
    p(0,19,s*17,42,2,1.8,'#f7c675');
    for(const y of [-17,16])p(s*17,20,y,2,1.7,2,iron);
   }
   for(let i=-7;i<=7;i++)p(i*2.1,18,i*2-2,4.6,2.7,4.5,'#97512c');
  }else if(q.tool==='pick'){
   const jade=q.key==='jade';
   for(let i=-4;i<=4;i++){
    const h=9+4*cos(i*1.63);
    p(i*5,0,-16,6,23,h,i%2?'#54496b':'#494561');
    p(i*5,6,-16+h,5,16,2,'#9b8190');
   }
   for(let i=-2;i<=2;i++){
    const size=i?6:9,x=i*7,y=-10+abs(i)*2,z=i%2?8:1;
    for(let j=0;j<size;j++){
     const u=x+i*j*.5,h=y+j*3.4,w=min(9,(size-j)*3.2);
     p(u,z,h,w,9,3.6,jade?'#18746c':'#ac3756');
     p(u-1,z+4.7,h,w*.54,.85,3.6,jade?'#62ddac':'#ff8c71');
     if(j>=size-2)p(u,z+5,h,w*.45,1,3.7,glint);
    }
   }
  }else if(q.kind==='shell'){
   const giant=q.tool==='knife';
   for(let i=-6;i<=6;i++){
    const y=round(6*sin(i*.26+1.57));
    p(i*3.1,-5,-1,3.2,5,8+y*2,giant?(i%2?'#8260ae':'#dc9ee5'):(i%2?'#e38c6a':'#f6bc88'));
    p(i*3.1,-5,8+y*2,3.35,6,2,'#ffdeb3');
    p(i*3,0,-12+abs(i)*.78,3.1,26,6,'#d26c55');
    p(i*3,13,-9+abs(i)*.86,3.1,3,2.7,'#ffe7b1');
   }
   p(0,6,-5,14,13,10,'#80b9b5');p(0,6,-3,12,14,11,'#f7edcd');p(0,6,7,8,10,2,'#fdf5dc');p(-2.6,13,3,4,2,4,'#ffffff');
  }else{
   for(let j=-8;j<=8;j++)p(j*2,0,-15,2.1,25,10+8*cos(j*.6),j%2?'#535d56':'#767862');
   const jade=q.key==='jade',body=jade?'#25856b':'#b83830',cut=jade?'#50cc8c':'#ff7740';
   for(let j=0;j<7;j++)p(0,1,-7+3*j,24-abs(4-j)*3.5,16-abs(j-4),3.1,j<4?body:cut);
   for(const y of [-5,11])p(0,2,y,23,18,3,brass);
   p(-4,10,3,4,2,5,'#ffd97c');p(0,1,14,10,10,2.3,glint);
   for(let j=0;j<7;j++)p(5+j*3,10,-7+cos(j*.7)*3,4,2,3,j%2?gold:brass);
  }
 });
 return a;
}
return {swimmer,shark,loot};
})();
