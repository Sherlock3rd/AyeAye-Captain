/* A two-person lashed coastal boat. All dimensions are in the same ship
 * space as Nemesis. The docked copy has its own furled rig and rudder. */
window.DeckCutter=(()=>{
'use strict';
const T=THREE,{sin,cos,max,min,PI,abs,round}=Math,{group,batch}=StackShip;
const deck=-42,mastX=303,mastZ=-6,head=74,step=deck+5;
const tar='#362335',iron='#303844',oak='#84412b',bark='#593029',honey='#d88040',gold='#ffc56b',brass='#c78739',
 rope='#ebb678',teal='#165460',dark='#1b3740',red='#b5382c';
const hullLine=DeckWaterline.cutter(deck);
const half=x=>hullLine.beam(x-310);
const sheer=x=>round(3.5*max(0,(253-x)/49)**2+13*max(0,(x-357)/65)**2);

function timbers(p){
 // Full sections down to the keel. The planks overlap beneath the rubbed
 // wale so a pitching hull never opens into an empty shell.
 const plank=['#612c29','#703729','#813d29','#903f28','#a0522c','#bb6932'];
 for(let j=0;j<13;j++){
  const y=deck-4*(j+1),s=DeckWaterline.cutter(y+2);
  for(let u=s.aft+1.5;u<s.bow;u+=3){
   const x=310+u,z=s.beam(u);
   const tint=j>=9?plank[(j+1)%3]:j===8?tar:j===7?brass:j>=4?plank[2+(j%4)]:j===3?gold:j===2?teal:dark;
   const zone=j===3||j===7?'trim':'hull';
   p(x,0,y,3.05,2*z,4,tint,zone);
   for(const side of [-1,1]){
    p(x,side*z,y+.4,3.02,1.45,3.25,tint,zone);
    if(j<8&&(round(u)+9*j)%21===0)p(x,side*(z+.84),y+1.4,1.3,.6,1.15,j<4?gold:bark);
   }
  }
 }
 p(307,0,-96,161,5,9,bark);
}
function hull(p){
 timbers(p);
 // Staggered deck seams, sun-bleached planks, two woven lash mats.
 const wood=['#d98a49','#ca763b','#e09850','#c47b45','#d98944'];
 for(let z=-32;z<=32;z+=4){
  let a=205,b=420;
  while(half(a)<abs(z)+2&&a<311)a+=2;
  while(half(b)<abs(z)+2&&b>311)b-=2;
  const row=8+z/4;
  for(let x=a,i=0;x<b;i++){
   const len=min(b-x,i?33+((row+i)*7)%13:14+row*11%24);
   p(x+len/2,z,deck-.42,len-.48,3.75,.6,wood[(row*3+i)%5],'deck');
   if(len>8)p(x+2,z,deck+.2,.9,1,.22,bark);
   x+=len;
  }
 }
 for(const [x,z]of [[265,11],[359,3]]){
  p(x,z,deck+.21,30,25,.58,bark);
  for(let j=-5;j<=5;j++)for(let i=-3;i<=3;i++)p(x+i*4,z+j*2,deck+.79,3.96,1.91,.38,(i+j)%2?'#ecb767':'#ce8b46');
  for(const side of [-1,1])p(x,side*12+z,deck+.79,30,1.4,.67,rope);
 }
 // Bundled timbers and doubled lashings on both sides. The fore and aft
 // benches are clear of the wheel and the mast-handling station.
 for(const side of [-1,1]){
  for(let x=206;x<420;x+=3){
   const b=half(x),z=side*(b-1.6),rise=sheer(x);
   p(x,z,deck,3.1,4,5+rise,teal,'hull');
   p(x,z,deck+4+rise,3.1,5,2,bark,'trim');
   p(x,z,deck+6+rise,3.1,4.6,1.25,gold,'trim');
   p(x,side*(b+1),deck-4.5+rise*.28,3.1,4.8,5.2,oak,'hull');
   p(x,side*(b+2.3),deck-2.5+rise*.28,3.1,4,2.6,honey,'hull');
   p(x,side*(b+1),deck-10.1+rise*.28,3.1,5.3,5,bark,'hull');
   p(x,side*(b+2.7),deck-8.1+rise*.28,3.1,4,3.1,'#b86635','hull');
  }
  for(const x of [211,227,249,275,293,317,331,356,378,394,408]){
   const b=half(x),z=side*(b-2),h=deck+sheer(x);
   p(x,z,h,3.8,6,9.3,oak);p(x,z,h+9.3,4.2,6.4,1.3,brass);
   for(const dir of [-1,1]){
    const k=x+dir*1.3,t=side*(half(k)+4.7);
    p(k,t,deck-11,1.3,1.2,h-deck+12,rope);
    p(k,t-side*3.3,h,1.35,7.8,1.35,rope);
    p(k,t-side*2.65,deck-11,1.4,6,1.45,rope);
   }
   p(x,side*(b+4),h+2,3,1.3,1.6,gold);
  }
  p(206,side*10,deck,4,23,8,teal);p(206,side*10,deck+8,5,23,1.4,gold);
  for(const x of [222,381])p(x,side*15,deck,4,4,6,bark);
 }
 for(const x of [222,381]){
  for(const j of [-1,1])p(x+j*2.4,0,deck+5,4.6,(half(x)-3)*2,1.8,j<0?oak:'#b86630');
 }
 p.line([394,0,deck+5],[431,0,deck+26],3.6,oak);
 p.line([396,0,deck+8],[432,0,deck+29],2,gold);
 p.line([404,0,-67],[423,0,-21],3.8,bark);
 for(const side of [-1,1]){
  p.line([398,side*15,deck+9],[422,side*2,-21],2.4,brass);
  p(410,side*11,-35,4,2,4,gold);p(410,side*12,-34,2,1.4,2,iron);
 }
}

function fittings(p){
 // Paired lanterns, tiller pedestal, lidded sea chest, water casks, rope coils.
 for(const side of [-1,1]){
  const z=side*20;
  p(210,z,-38,3.5,3.5,16,bark);
  p(210,z,-25,6,6,2,tar);p(210,z,-23,5,5,5.5,'#ffdb74');p(210,z,-17.5,6,6,1.5,tar);p(210,z,-16,3,3,2,brass);
  for(const dx of [-2,2])p(210+dx,z,-23,.7,5.4,5.5,oak);
 }
 p(248,-12,deck,7,7,2,brass);p(248,-12,-40,4,5,11,oak);p(248,-12,-32,6,6,3,brass);
 const x=351,z=-18;
 p(x,z,deck,20,13,10,oak);p(x,z,-34,21,14,1.5,tar);p(x,z,-32.5,20,13,3,honey);p(x,z,-29.5,20,9,1.5,brass);
 for(const i of [-7,7]){p(x+i,z,deck,2,14,14,iron);p(x+i,z,-28,2,10,.7,brass)}
 p(x,z+7,-35,3,2,4,gold);
 for(const [a,b]of [[331,21],[343,21],[267,-24]]){
  p(a,b,deck,9,9,13,oak);p(a,b,deck+2,10.5,10.5,9,honey);
  for(const j of [2,9])p(a,b,deck+j,11,11,1.5,iron);
  p(a,b,deck+13,8,8,.8,'#efb369');p(a-2,b,deck+14,1.7,1.7,.4,bark);
 }
 for(const [a,b,r]of [[369,-12,6],[281,-18,7],[242,20,5]])
  for(let j=0;j<3;j++)for(let i=0;i<22;i++){
   const t=2*PI*i/22,k=r-j*1.55;
   p(a+cos(t)*k,b+sin(t)*k,deck+.2+j*.48,1.65,1.65,1.25,i%3?rope:'#cf8246');
  }
 p(mastX,mastZ,deck,16,14,3,oak);p(mastX,mastZ,deck+3,11,11,2,brass);
 // The stock of the light anchor sits in its starboard chock.
 p(387,26,-53,4,6,18,oak);p(387,30,-40,15,3,2,iron);
 p(387,30,-57,3,3,21,iron);p(387,30,-37,4,4,3,gold);
 for(const sign of [-1,1]){
  p.line([387,30,-57],[387+sign*8,30,-51],2.4,iron);
  p(387+sign*8,30,-52,4,3,3,brass);
 }
}
function steering(root){
 const wheel=group(root);wheel.name='Cutter · brass wheel';wheel.position.set(245,-30.5,-12);
 batch(wheel,p=>{
  for(let i=0;i<28;i++){
   const t=i*PI/14;
   p(0,cos(t)*6.7,sin(t)*6.7-1,2,2.15,2,i%7?oak:brass);
  }
  for(let i=0;i<8;i++){
   const t=i*PI/4;
   p.line([0,0,-.7],[0,cos(t)*9,sin(t)*9-.7],1.35,honey);
   p(0,cos(t)*9,sin(t)*9-1.1,2.1,2.1,2.2,i===2?red:gold);
  }
  p(0,0,-2,5,4,4,brass);p(-3,0,-1.1,1.8,2.4,2.4,iron);
 });
 const rudder=group(root);rudder.name='Cutter · hinged rudder';rudder.position.set(202,-42,0);
 batch(rudder,p=>{
  p(0,0,-40,4,4,44,bark);p(-7,0,-43,12,3,27,oak);p(-12,0,-40,3,4,19,teal);
  for(const y of [-37,-24,-11])p(-4,0,y,19,5,2.5,brass);
 });
 return {wheel,rudder};
}
function model(){
 const root=new T.Group();root.name='Two-person open cutter';root.userData.cutter=true;
 const boards=batch(root,p=>{hull(p);fittings(p)});boards.name='Cutter · lashed timbers and deck gear';
 const {wheel,rudder}=steering(root);
 const mast=group(root);mast.position.set(mastX,step,mastZ);mast.name='Cutter · hinged mainmast';
 const broken=batch(root,p=>{
  p(mastX,mastZ,step,6,6,14,oak,'masts');
  for(let j=0;j<3;j++)p(mastX+j*2-2,mastZ,step+14,2,6,j===1?3:7,rope);
  p(mastX,mastZ,step+7,8,8,1.8,tar);
 });
 batch(mast,p=>{
  p(0,0,0,5,5,100,oak,'masts');p(0,0,100,3.6,3.6,39,oak,'masts');
  p(-.4,2,1,1.6,1.3,98,honey,'masts');
  for(const y of [4,7,17,54,56,93,98,104,108,113,122,133]){
   const w=y<100?6.4:5;
   p(0,0,y,w,w,y%2?1.6:2,y%3?rope:tar);
  }
  p(0,0,139,5,5,3,gold);p(0,0,142,2,2,3,brass);
  for(const sign of [-1,1])p(3*sign,0,10,3.5,6,5,bark);
 });
 const flag=group(mast);flag.position.set(0,137,0);
 batch(flag,p=>{
  for(let i=1;i<28;i+=2){
   const h=11-i*.32;
   p(-i,sin(i*.32),-h,2.1,1.1,h,i<6?gold:i<9?'#fff2c4':red);
   p(-i,sin(i*.32),-.8,2.1,1.3,1,'#f4af45');
  }
 });
 const yard=group(mast);yard.position.y=head-step;yard.name='Cutter · braced lug yard';
 const panel=group(yard);panel.position.set(14,0,2.4);
 const sail=DeckSailcloth.create(panel,{width:94,height:88,slant:9,lug:true,stamp:'rose'});
 const boom=group(panel);
 function spar(parent,edge){
  const rail=group(parent);rail.position.y=edge?1:-1;
  rail.rotation.z=Math.atan2(9,47);
  batch(rail,p=>{
   p(0,0,-1.45,105,2.8,2.9,oak);p(0,0,1.45,105,2,.72,honey);
   for(const i of [-50,-47,-37,-25,-14,-11,0,11,23,36,47,50])p(i,0,-1.9,1.5,3.55,4,abs(i)===50?gold:rope);
  });
 }
 spar(panel,true);spar(boom,false);

 // Keep the pilot's waiting place and the captain's seat clear. Belay
 // to the actual stanchions and interpolate each rung on both shrouds.
 const stays=[],ropeTo=(a,b)=>stays.push(a,b);
 for(const sign of [-1,1]){
  const pin=x=>[x,deck+sheer(x)+9.3,sign*(half(x)-2)];
  const high=[mastX,58,mastZ],aft=pin(293),fore=pin(317);
  ropeTo(high,aft);ropeTo(high,fore);
  ropeTo([mastX,95,mastZ],pin(249));
  ropeTo([mastX,93,mastZ],[392,deck+11,sign*15]);
  for(let i=1;i<=9;i++){
   const rung=foot=>foot.map((v,k)=>v+(high[k]-v)*i/16);
   ropeTo(rung(aft),rung(fore));
  }
 }
 ropeTo([mastX,99,mastZ],[431,-14,0]);
 ropeTo([210,-19,20],[242,-31,31]);
 const runs=8*2,geo=new T.BufferGeometry();
 const vertices=new T.BufferAttribute(new Float32Array((stays.length+runs)*3),3);
 stays.forEach((pt,i)=>vertices.setXYZ(i,...pt));
 geo.setAttribute('position',vertices);
 const ropes=new T.LineSegments(geo,new T.LineBasicMaterial({color:'#4b3027'}));
 ropes.name='Cutter · shrouds and moving sheets';ropes.frustumCulled=false;root.add(ropes);
 const tips=[new T.Vector3(),new T.Vector3()];
 const fall=DeckPhysics.create(),blade=DeckPhysics.create();
 let last=0;
 function trim(s){
  const t=s.time??0,dt=max(0,min(.13,t-last));last=t;
  const main=s.gear?.main,rudderPart=s.gear?.rudder;
  DeckPhysics.step(fall,main?.hp??100,main?.progress,dt);
  DeckPhysics.step(blade,rudderPart?.hp??100,rudderPart?.progress,dt);
  mast.rotation.z=-fall.angle;broken.visible=main?.hp===0||fall.angle>.04;
  ropes.visible=!broken.visible;
  const helm=(s.helmRudder||0)*PI/180;
  wheel.rotation.x=-helm*2.4;rudder.rotation.y=-helm;rudder.rotation.z=blade.angle*.7;
  const angle=s.wind?.yards?.find(y=>y.id==='main')?.angle??-28;
  yard.rotation.y=.15-angle*PI/360;
  flag.rotation.y=-.32+sin((t+(s.seaTimeOffset||0))*4)*(.14+.15*(s.roughness||0))-(s.wind?.leeway||0)*.3;
  const drop=sail.trim(s,s.sail??0);
  boom.position.y=-drop;boom.scale.x=1+.08*drop/88;
  const a=yard.rotation.y;
  let n=stays.length;
  for(const [index,side]of [-1,1].entries()){
   const end=(x,y)=>[mastX+x*cos(a)+2.4*sin(a),head+side*9+y,mastZ-x*sin(a)+2.4*cos(a)];
   const top=end(14+side*47,0),foot=end(14+side*47*boom.scale.x,-drop);
   tips[index].set(...top);
   const back=side<0?[254,-34,28]:[382,-31,20];
   for(const v of [top,[mastX,97,mastZ],top,foot,foot,back,foot,[back[0],back[1],-back[2]]])vertices.setXYZ(n++,...v);
  }
  vertices.needsUpdate=true;
 }
 trim({time:0,sail:0});
 return {root,boards,mast,flag,boom,sail:sail.cloth,wheel,rudder,tips,trim,broken,ropes};
}
function create(world,sailors){
 const boat=model(),{root}=boat;
 world.root.add(root);world.cutter=boat;
 const keep=new Set([root,...sailors.map(p=>p.root)]);
 let hidden=[];
 function restore(){for(const [o,v]of hidden)o.visible=v;hidden=[]}
 function point(v){
  const x=240+(v.x-118)*.397,edge=max(0,half(x)-6);
  return v.set(x,deck+.6,max(-edge,min(edge,v.z*.55)));
 }
 function sit(m,f,time){
  const {root:r,parts:p}=m,k=f*f*(3-2*f);
  // The top rail is seven units above the planks; the hips pivot at six.
  // Move over the lip before lowering the weight onto it.
  const officer=m.officer;
  if(officer)officer.seat=k;
  r.position.z+=(half(r.position.x)-(officer?.95:1.6)-r.position.z)*k;
  r.position.y+=k*(officer?deck+4.02-r.position.y:2.3)+Math.sin(f*PI)*(officer?3.74:2.5);
  r.rotation.y=-k*(officer?.3:.6);
  p.legL.rotation.x=k*(-1.28+Math.sin(time*2)*.13);
  p.legR.rotation.x=k*(-1.08-Math.sin(time*2)*.15);
  p.armL.rotation.x=k*.36;p.armR.rotation.x=k*(officer?-.39:.28);
  p.armL.rotation.z=-k*(officer?.24:.47);p.armR.rotation.z=-p.armL.rotation.z;
  p.body.rotation.x=-k*.10;
 }
 function deckHit(p){
  if(p.x<212||p.x>410||abs(p.z)>half(p.x))return;
  const x=118+(p.x-240)/.397,z=p.z/.55;
  if(p.x<249&&p.z<-4)return {k:-1,x:max(90,min(118,x)),z:-22};
  return {k:0,x:max(87,min(528,x)),z:max(-27,min(27,z))};
 }
 function draw(s){
  root.visible=s.shipId==='cutter2';
  if(!root.visible)return;
  for(const obj of world.root.children)if(!keep.has(obj)&&!obj.userData.cutterKeep){
   hidden.push([obj,obj.visible]);obj.visible=false;
  }
  boat.trim(s);
 }
 return {...boat,deck,beam:half,point,sit,deckHit,draw,restore};
}
create.model=model;
create.timbers=timbers;
return create;
})();
