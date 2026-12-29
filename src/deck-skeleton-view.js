/* Salt-stained timber, cut canvas and jointed skeletons. All pieces live
   on the same brig nodes used by the guns, crew, damage and mast physics. */
window.DeckSkeletonView=(()=>{
'use strict';
const {group,batch}=StackShip,{sin,cos,PI,min,max,abs}=Math;
const bone='#f5ddad',chalk='#ffefd2',shade='#be9463',ink='#281f30',copper='#d49752';
const glow=new THREE.MeshBasicMaterial();
const colors=new Map(Object.entries({
 '#7b2732':'#503445','#482836':'#4c302c','#8a4530':'#693c31','#ba7240':'#9c643f',
 '#a25b37':'#8c5438','#e3a249':'#c18c52','#ad5438':'#825035','#ffda82':'#6eeab4',
 '#ffcf77':'#60cca3','#ffe8a4':'#a9ffe3','#873034':'#734537','#da8f46':'#ac7142'
}));
function timber(put){
 const p=(x,z,y,w,d,h,c)=>put(x,z,y,w,d,h,colors.get(c)||c);
 p.line=(a,b,w,c)=>put.line(a,b,w,colors.get(c)||c);
 return p;
}
const paint=y=>y<=-72?'#302431':y===-68||y===-24?'#ac7340':y===-52?'#875536':
 ['#482e31','#583633','#6e4437','#412931'][(-y/4|0)%4];
// Each rib runs on a structural frame. Cut it with the same aperture as
// the plank underneath if a shot lands off the centre of a compartment.
function ribs(p,opening){
 for(const side of [-1,1])for(const x of [-99,-32,32,99]){
  for(let i=0;i<16;i++){
   const u=i/15,y=-73+4*i,dx=(u-.55)*8;
   const z=DeckWaterline.raider(y).beam(x+dx)+1+sin(PI*u)*4;
   if(opening(x+dx,y+2,side))continue;
   const w=4+u*5;
   p(x+dx,side*z,y,w,5,4.05,i<3?shade:bone);
   p(x+dx-1,side*(z+2.5),y+.25,w*.44,.65,3.5,chalk);
  }
  p(x+4,side*38,-12,9,11,3.4,bone);
  p(x+5,side*33,-14,8,4,4,bone);
 }
}
function fittings(body,posts){
 const head=group(body);head.name='Skull figurehead';
 head.position.set(186,-13,0);head.rotation.z=-.08;
 batch(head,p=>{
  // The face looks down the bowsprit. Stepped cheekbones also read in profile.
  p(-9,0,0,18,32,17,shade);
  p(0,0,3,32,36,14,bone);
  p(-1,0,17,26,32,5,chalk);
  p(-2,0,22,17,24,2,chalk);
  p(9.7,0,-7,14.6,26,9.3,bone);
  for(const side of [-1,1]){
   p(5,side*16,-1,19,7,5,bone);
   p(12.9,side*10,2,9.9,12,10,ink);
   p(16,side*10,4,4.9,14,6.4,ink);
   p(12.1,side*16.65,4,11.5,5.3,8.5,ink);
   p(14,side*13,12.2,7,10,4,chalk);
   p(16,side*6,10.6,6,5,4,chalk);
   p(6,side*16,-7,9,5,6,shade);
   p(12,side*14,-3,9,6,4.5,bone);
   p(-8,side*18.1,12,6,1,2,shade);
   p(-5,side*18.1,9,2,1,4,shade);
   p.line([0,side*13,-6],[6,side*12,-18],4,bone);
   p.line([6,side*12,-18],[14,side*9,-20],4,bone);
  }
  p(17.1,0,-4,2,6,4,ink);p(17.1,0,0,2,3,3,ink);
  for(const z of [-10,-5,0,5,10]){
   p(15,z,z===5?-10:-11.6,6,3.55,5,chalk);p(13,z,-18,5,3.5,3,chalk);
  }
  p(13,0,-21,6,21,4,bone);
 });
 const lights=batch(head,p=>{
  for(const side of [-1,1]){
   p(18,side*11,5,2.5,4.4,3.5,'#2eafaa');p(19.5,side*11,5.5,2,2.6,2.5,'#b2ffe2');
  }
 },glow);lights.name='Skull eye lights';
 // The little wheel and stern rail are part of the hull, so they keep
 // the same list and pitch through the jump and the final roll.
 batch(body,p=>{
  p(-126,0,9,5,4,11,'#582f2b');p(-126,0,18,9,5,5,copper);
  for(let i=0;i<8;i++){
   const a=i*PI/4,b=a+PI/4;
   p.line([-122,0,19],[-122,cos(a)*10,19+sin(a)*10],1.4,copper);
   p.line([-122,cos(a)*7,19+sin(a)*7],[-122,cos(b)*7,19+sin(b)*7],2.2,'#75412d');
  }
  p(-121,0,17,3,4,4,'#f5c071');
  for(const s of [-1,1]){
   p(-154,s*34,6,6,6,8,'#694535');p(-154,s*34,14,8,8,2,copper);
   for(let i=0;i<4;i++)p(-149+12*i,s*34.7,-14,2,2,13,'#553730');
   for(let i=0;i<3;i++)p(-148+i*23,s*34.5,15,3,3,3,'#dfb263');
  }
 });
 for(const [post,x,h]of [[posts.main,-41,160],[posts.fore,72,129]]){
  batch(post,p=>{
   p(x,0,h-14,20,20,3,ink);
   for(const s of [-1,1]){
    for(const z of [-8,0,8])p(x+8*s,z,h-11,2,2,7,copper);
    p(x+s*9,0,h-6,2,20,2,copper);
    p(x,s*9,h-6,20,2,2,copper);
   }
  });
 }
 // Window glass and hinges sit behind the original gallery bars.
 const windows=batch(body,p=>{
  for(const side of [-1,1])for(let i=0;i<5;i++){
   const x=-149+i*12;
   for(const b of [-1,1])for(const y of [-12,-7])p(x+b*2.4,34.12*side,y,3.25,.6,3.5,'#7fe7b9');
  }
  for(let z=-30;z<=30;z+=10)p(-160.75,z,-11,.8,5.5,9,'#7fe7b9');
 },glow);
 windows.name='Drowned gallery lights';
 return [windows,lights];
}
function sailor(id,add){
 const slab=(...args)=>add('body',...args),scarf=['#ae2c36','#c17829','#284066','#b34139','#24817d','#b13f30','#356481','#ba8326'][id];
 for(const s of [-1,1]){
  const leg=s<0?'legL':'legR',arm=s<0?'armL':'armR';
  add(leg,1.6*s,.6,0,2.1,3.5,1.2,shade);
  add(leg,1.6*s,0,1,1.35,1.5,5,bone);
  add(leg,1.6*s,.5,2.6,1.7,1.5,1,chalk);
  add(arm,s*4.15,0,5.3,1.85,2.2,1.7,chalk);
  add(arm,s*4.15,0,7,1.22,1.4,3.5,bone);
  add(arm,s*4.15,0,9,2.3,2.7,1.7,bone);
  slab(s*2.55,0,6.5,.7,2.9,3.8,shade);
 }
 slab(0,0,5,5.9,3.9,1.42,ink);slab(0,2,5.1,2,.45,1.25,copper);
 slab(0,0,6,1.5,2,5,bone);
 for(let j=0;j<3;j++)slab(0,0,6.7+j*1.23,5.2+j*.6,3.9,.78,bone);
 slab(0,0,10.4,7.4,5,1.55,scarf);slab(-2,-3,9,2,3,2,scarf);
 slab(-3,-5,8.6,2,3,1.2,scarf);slab(0,0,12,5.8,5.6,1.8,shade);
 slab(0,0,13.1,8.5,7,5.86,bone);slab(0,0,18.9,7.1,6.1,1,chalk);
 for(const s of [-1,1]){
  slab(s*2.08,3.55,14.7,2.5,.6,2.55,ink);
  slab(s*4.25,1,13.8,.65,1.9,1.8,shade);
  slab(s*1.1,3,11.95,1.48,1.8,1.68,bone);
 }
 slab(0,3.6,13.6,1.15,.5,1.25,ink);
 if(id===0){
  slab(0,0,18.65,13,10,1.35,ink);slab(0,0,20,8.7,8,2.5,ink);
  for(const s of [-1,1]){
   slab(4.8*s,-.3,20,2,7,1.5,copper);
   slab(3*s,3.4,20,3,2.8,1.2,copper);
  }
  slab(0,4,20,4,2,3,ink);slab(0,4.9,21,1.8,1,2,copper);
 }else if(id===3||id===5){
  slab(0,0,18.2,8.85,7.35,1.5,scarf);slab(3,-4,17,2.5,3,2.4,scarf);
 }
}
function jib(p){
 for(let i=0;i<28;i++){
  const t=i/28,x=101+3.8*i,top=93-72*t,base=16+5*t+sin(PI*t)*4;
  const hole=(i>=6&&i<=13)?(14-i)*2.3:0;
  const z=3*sin(PI*t);
  p(x,z,base+hole,4,2.6,top-base-hole,i%4?'#59415e':'#705269');
  if(hole>0)p(x,z,base,4,2.6,3,'#523b58');
  p(x,z,top,4,3,1.8,copper);
  if(i%4===1)p(x,z,base+hole,2.1,3.25,4.5,'#c5905a');
 }
}
function pennant(p){
 for(let i=0;i<16;i++){
  const y=sin(i*.5)*3,h=12-i*.48;
  p(-i*4-2,sin(i*.58)*2,y-5,4,2,h,i%5?'#ac3742':'#862e3c');
  if(i>10)p(-i*4-2,sin(i*.58)*2,y-8-(i-10)*.5,4,2,2.4,'#8e2e37');
 }
}
// Canvas is sampled on the same billowing cloth as the rest of the fleet.
// Cutouts affect the silhouette from either side and move with the folds.
function linen(c,stamp){
 const main=stamp==='skull';
 c.globalAlpha=1;
 const shape=(pts,fill)=>{
  c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.closePath();c.fillStyle=fill;c.fill();
 };
 if(main){
  const pale='#f9e2b2',dark='#302436';
  shape([[145,141],[164,94],[205,63],[299,63],[342,99],[364,152],[365,234],[350,234],[350,269],[316,269],[316,294],[302,294],[302,339],[280,339],[280,304],[269,304],[269,340],[245,340],[245,304],[233,304],[233,339],[211,339],[211,294],[197,294],[197,269],[163,269],[163,234],[145,234]],pale);
  for(const side of [-1,1]){
   c.save();c.translate(256,0);c.scale(side,1);
   shape([[14,185],[67,147],[80,174],[75,223],[32,235],[14,218]],dark);
   shape([[4,358],[28,358],[28,381],[40,381],[40,357],[58,357],[52,397],[22,418],[4,418]],pale);
   c.restore();
  }
  shape([[256,221],[271,268],[257,261],[242,268]],dark);
 }
 const tears=[
  [[-8,520],[8,361],[33,408],[70,310],[82,322],[77,397],[105,357],[91,487],[133,430],[146,522]],
  [[308,524],[352,400],[369,416],[391,342],[412,358],[429,437],[467,384],[483,478],[523,321],[523,524]],
  [[177,518],[185,426],[197,489],[237,443],[228,520]],
  [[399,203],[408,171],[433,196],[430,245],[412,254],[414,226]],
  [[54,95],[82,126],[63,160],[43,137]]
 ];
 if(!main)tears.push([[198,520],[237,245],[257,378],[279,303],[293,510]]);
 c.save();
 if(stamp==='fore'){c.translate(512,0);c.scale(-1,1)}
 for(const points of tears){
  shape(points,'#2b1a32');c.lineWidth=6;c.strokeStyle='#a67948';c.stroke();
  c.save();c.setLineDash([3,21]);c.lineWidth=16;c.strokeStyle='#dfa75e';c.stroke();c.restore();
  c.globalCompositeOperation='destination-out';c.fill();c.globalCompositeOperation='source-over';
 }
 c.restore();
}
const lineA=new THREE.Vector3(),lineB=new THREE.Vector3();
const tide=[0x247e98,0x3eb5c1,0x77e2db,0xbaf4e6,0xf4fff0];
function surge(boat,f,s,t,box,bar){
 const r=f.rise,{launch,land}=DeckSkeleton;
 if(!r||t>land+1.95)return;
 const p=DeckTactics.local(s,r),angle=(r.heading-s.heading)*DeckTactics.rad,c=cos(angle),q=sin(angle);
 const localX=(x,z)=>310+p.x+x*c-z*q,localZ=(x,z)=>p.z+x*q+z*c;
 // The first bubbles and both foam fronts stay at their original sea
 // coordinates. Sampling surface() keeps the crescents on the swells.
 function ring(at,start,duration,reach){
  const u=(t-start)/duration;
  if(u<=0||u>=1)return;
  const fade=sin(PI*u)**.62,expand=1-(1-u)**2;
  for(let i=0;i<80;i++){
   const a=2*PI*i/80,w=sin(i*334.2+start);
   if(sin(5*a+start)+.42*w<.08)continue;
   const x=r.run*at+cos(a)*(113+reach*expand+16*w);
   const z=sin(a)*(23+reach*expand+14*w);
   const X=localX(x,z),Z=localZ(x,z),Y=DeckSkeletonWater.surface(s,X,Z);
   const width=(4+3*w)*fade;
   box(X,Y+.65,Z,width,1.8*fade,6+3*w,tide[i%3+2],0,-angle-a+w*.6);
   if(i%2){
    const hop=sin(PI*((u*3+i*.321)%1));
    box(X+8*w,Y+hop*fade*(at===launch?10:16),Z+9*w,width*.42,width*.55,width*.44,tide[4],a,u*5,w);
   }
  }
 }
 ring(launch,0,2.05,72);ring(launch,.52,1.92,69);
 ring(launch,launch-.14,1.96,156);ring(land,land-.15,2.1,171);
 // The bow cuts through first. A fan of blue water curls up on each
 // beam, then detaches into individual ivory droplets on ballistic arcs.
 function crest(at,impact){
  for(const side of [-1,1])for(let i=0;i<44;i++){
   const k=i/43,w=sin(i*21.79+side),long=-155+320*k;
   const delay=impact?.09*(1-k):.48*(.42-k);
   const v=t-at-delay;
   if(v<=0||v>=1.8)continue;
   const x=r.run*(at+delay)+long,dist=DeckWaterline.raiderBeam(long)+4;
   const h=(impact?110:135)*(.82+.13*w+.22*cos(16*k));
   const speed=62+22*w+17*k;
   const travel=v*speed,forward=x+v*(22+13*w);
   const z=side*(dist+travel),X=localX(forward,z),Z=localZ(forward,z);
   const surface=DeckSkeletonWater.surface(s,X,Z),height=v*(h-84*v);
   if(height>0){
    const width=11+3*w,tail=min(1,height/18);
    for(let j=0;j<4;j++){
     const b=(j+1)/4,L=forward+3*w*b,B=z-side*(1-b)*min(travel*.52,30);
     const layer=surface+height*b;
     lineA.set(localX(L,B),layer,localZ(L,B));
     lineB.set(localX(L-1,B-side*travel*.128),layer-height*.27-2,localZ(L-1,B-side*travel*.128));
     bar(lineA,lineB,width*tail,(9-j)*tail,tide[j]);
    }
    box(X,surface+height,Z,width*1.3,7*tail,8*tail,tide[4],0,-angle,side*w*.29);
   }
   for(let j=0;j<3;j++){
    const noise=sin(33*i+54*j+side),elevation=v*(h+13+j*6+15*noise-97*v);
    if(elevation<0)continue;
    const a=forward+noise*23*v,b=z+side*(j*11+17*noise)*v;
    const d=(3.8+1.3*noise)*(1-v/1.95);
    box(localX(a,b),surface+elevation,localZ(a,b),d,d*1.6,d,tide[3+(j%2)],v,w,noise);
   }
  }
 }
 crest(launch-.15,false);crest(land-.11,true);
 // Runnels start at the actual raised rail. Keep the guns and ribs
 // legible between them. These are exterior sheets, never bilge water.
 if(t<launch-.38||t>land)return;
 for(const side of [-1,1])for(const x of [-123,-111,-48,-20,5,23,79,107,141]){
  const edge=DeckWaterline.raiderBeam(x),w=sin(x*153.8+side);
  lineA.set(x,-13,side*(edge+3)).applyMatrix4(boat.body.matrixWorld);
  const {x:X,y:Y,z:Z}=lineA,water=DeckSkeletonWater.surface(s,X,Z),drop=Y-water;
  if(drop<2)continue;
  const age=t-launch+.2+x*.0015,spread=12+6*w;
  const drain=(point,u,jitter)=>{
   const aft=-(5+4*w)*u*u+2*u*jitter,across=side*(spread*u+5*sin(u*2)+u*jitter);
   point.set(X+c*aft-q*across,Y-u*u*drop,Z+q*aft+c*across);
  };
  for(let j=0;j<16;j++){
   const u=j/16,noise=sin(x*3+j*36+12*age),past=age-u*.68;
   if(past<=0)continue;
   const k=min(1,past*4)*max(0,1-past/(1.44+.56*w));
   if(k<.035)continue;
   const width=(6+2*w)*k*(1-.58*u);
   drain(lineA,u,noise);
   if(u<.38||noise>u-.8){
    drain(lineB,u+.064,sin(x*3+(j+1)*36+12*age));
    bar(lineA,lineB,width*1.55,width*.58,tide[j%3?2:3]);
   }
   const d=1.95*k;
   box(lineA.x+u*10*noise,lineA.y,lineA.z+u*7*w,d,2.2*d,d,tide[4],w,angle,noise*.35);
   if(j===15)box(lineA.x,water+1,lineA.z,19*k,4*k,9*k,tide[3],0,-angle);
  }
 }
}
return {timber,paint,ribs,fittings,sailor,jib,pennant,linen,surge};
})();
