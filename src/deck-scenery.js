/* Static landscapes are packed by primitive so a forest or a whole quay
 * costs a handful of draws. Positions here are in the island's own axes. */
window.DeckScenery=(()=>{
'use strict';
const T=THREE,{cos,sin,PI,max,min,abs,sqrt,hypot}=Math,tau=2*PI;
const timber='#77452f',oak='#b7743a',sand='#f4d397',gold='#f7b74d',iron='#324049',red='#c55537';
const random=n=>{const v=sin(n*173.719+73.14)*45521.674;return v-Math.floor(v)};
function fronds(){
 const xyz=[];
 const tri=(a,b,c)=>xyz.push(...a,...b,...c);
 for(let j=0;j<8;j++){
  const a=j*tau/8,b=cos(a),c=sin(a),len=.78+random(j+7)*.26;
  const p=(u,v,h=0)=>[len*(u*b-v*c),h+u*(1.22-1.47*u)+(j%3)*.06*u,len*(u*c+v*b)];
  for(let k=0;k<5;k++){
   const f=k/5,t=f+.2,w=u=>sin(PI*u)**.65*.22;
   for(const side of [-1,1]){
    const a=p(f,0),b=p(t,0),c=p(t+.04,w(t)*side,-w(t)*.46),d=p(f+.055,w(f)*side,-w(f)*.46);
    tri(a,b,d);tri(b,c,d);
   }
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.computeVertexNormals();return g;
}
const geometries={
 box:new T.BoxGeometry(),post:new T.CylinderGeometry(1,1,1,8),trunk:new T.CylinderGeometry(.69,1,1,8),
 cone:new T.ConeGeometry(1,1,10),drum:new T.CylinderGeometry(1,1,1,14),
 rock:new T.DodecahedronGeometry(1,0),stone:new T.IcosahedronGeometry(1,0),
 round:new T.SphereGeometry(1,12,7),palm:fronds()
};
const material=new T.MeshLambertMaterial({side:T.DoubleSide,flatShading:true});
const glass=new T.MeshLambertMaterial({color:0xffb760,emissive:0xff9d32,emissiveIntensity:.1});
function assembly(parent,name){
 const batches=new Map(),g=new T.Group();g.name=name;parent.add(g);
 const o=new T.Object3D(),vec=new T.Vector3(),axis=new T.Vector3(0,1,0);
 function place(kind,x,y,z,w,h,d,c,ry=0,rz=0,rx=0){
  o.position.set(x,y,z);o.scale.set(w,h,d);
  if(ry?.isQuaternion)o.quaternion.copy(ry);else o.rotation.set(rx,ry,rz,'YXZ');
  o.updateMatrix();
  if(!batches.has(kind))batches.set(kind,[]);
  batches.get(kind).push([o.matrix.clone(),c]);
 }
 const box=(...a)=>place('box',...a);
 const post=(x,y,z,r,h,c,shape='post')=>place(shape,x,y+h/2,z,r,h,r,c);
 const beam=(a,b,w,c,d=w,shape='box')=>{
  vec.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
  const len=vec.length();if(len<.01)return;
  o.quaternion.setFromUnitVectors(axis,vec.normalize());
  place(shape,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,w,len,d,c,o.quaternion);
 };
 function finish(){
  const tint=new T.Color();
  for(const [shape,list]of batches){
   const m=new T.InstancedMesh(geometries[shape==='glass'?'box':shape],shape==='glass'?glass:material,list.length);
   m.name=name+' · '+shape;
   list.forEach(([matrix,c],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,tint.set(c))});
   m.computeBoundingSphere();g.add(m);
  }
  batches.clear();return g;
 }
 return {g,place,box,post,beam,finish};
}
function palm(a,x,z,y,h,seed){
 const lean=sin(seed*4)*h*.22,dz=cos(seed)*h*.14;
 const pt=t=>[x+t*t*lean,y+t*h,z+t*t*dz];
 for(let j=0;j<5;j++){
  const r=h*(.065-j*.006);
  a.beam(pt(j/5-.06),pt((j+1)/5+.01),r,j%2?'#a26b3a':'#855733',r,'trunk');
  a.beam(pt(j/5+.15),pt(j/5+.17),r*.98,'#d69a58',r*.98,'post');
 }
 const [u,v,w]=pt(1),r=h*.615;
 a.place('palm',u,v,w,r,r*.93,r,'#46834b',seed,.08);
 a.place('palm',u,v+1.3,w,r*.81,r*.64,r*.81,'#83b84a',seed+.38,-.16);
 a.place('palm',u,v+4,w,r*.53,r*.59,r*.53,'#b8ce53',seed,.27);
 for(let i=0;i<3;i++)a.place('stone',u+cos(i*2)*4,v-3,w+sin(i*2)*4,3.6,4.7,3.6,oak);
}
function rock(a,x,z,y,r,h,seed,warm){
 const palette=a.rockPalette||(warm?['#efc884','#d2a671','#ffdb96','#b28f68']:['#888b88','#666f74','#aaa898','#737c79']);
 const c=palette[Math.floor(random(seed+1)*palette.length)];
 a.place('rock',x,y+h*.26,z,r,h*.86,r*.82,c,seed,.26*sin(seed),.15);
 a.place('stone',x-r*.42,y+h*.12,z+r*.27,r*.74,h*.55,r*.62,palette[1],seed*.6,-.18);
 for(let i=0;i<3;i++)a.place('stone',x+cos(4*i+seed)*r*.76,y+.09*h,z+sin(4*i+seed)*r*.64,r*.39,h*(.19+i*.04),r*.35,palette[(i+1)%4],seed+i,.23);
}
function shrub(a,x,z,y,r,seed){
 for(let j=0;j<3;j++){
  const t=seed+j*2.3,q=r*(1-j*.18);
  a.place('stone',x+cos(t)*r*.4,y+q*.28,z+sin(t)*r*.48,q,q*.8,q,['#256a50','#4b914b','#82a541'][j],t);
 }
}
function pines(a,x,z,y,h,seed){
 a.post(x,y-5,z,3,h*.65,timber);
 for(let j=0;j<3;j++)a.post(x,y+h*(.13+j*.19),z,h*(.27-.052*j),h*.55,['#245043','#2e6850','#438459'][j],'cone');
}
function bridge(a,A,B,sag){
 const dx=B[0]-A[0],dz=B[2]-A[2],L=hypot(dx,dz),yaw=-Math.atan2(dz,dx);
 function pt(u,dy,d=0){return [A[0]+dx*u-dz/L*d,A[1]+(B[1]-A[1])*u-sin(u*PI)*sag+dy,A[2]+dz*u+dx/L*d]}
 const count=Math.ceil(L/8);
 for(let j=0;j<count;j++){
  const f=j/count,t=(j+1)/count;
  const h=pt(t,0)[1]-pt(f,0)[1];
  a.box(...pt((f+t)*.5,0),hypot(h,L/count)-.65,2.3,23,j%2?oak:'#eeaf6b',yaw,Math.atan2(h,L/count));
  for(const side of [-1,1]){
   a.beam(pt(f,16,side*10),pt(t,16,side*10),1.6,sand);
   a.beam(pt(f,-2,side*9),pt(t,-2,side*9),2,timber);
   if(j%2===0)a.beam(pt(f,0,side*10),pt(f,16,side*10),1.5,timber);
  }
 }
 for(const k of [0,1])for(const sign of [-1,1]){
  a.beam(pt(k,-22,13*sign),pt(k,23,13*sign),3,timber);
  a.beam(pt(k,18,13*sign),pt(k,21,13*sign),3.7,sand);
 }
}

// Individual silhouettes are visible from the shipping lanes. The structures
// belong to the scenery and never create a second landing or quest location.
function landmark(a,island,ground,seed,rand){
 const {r,feature}=island,kind=DeckWorld.terrain(island);
 const shore=(angle,d)=>{const edge=r*d*DeckWorld.coast(island,angle),x=edge*cos(angle),z=edge*sin(angle);return [x,ground(x,z),z]};
 const highest=()=>{
  let best=[0,ground(0,0),0];
  for(let k=-10;k<=10;k++)for(let j=-10;j<=10;j++){
   const x=j*r*.045,z=k*r*.045,y=ground(x,z);
   if(y>best[1])best=[x,y,z];
  }
  return best;
 };
 function pennant(x,y,z,h,tint){
  a.post(x,y,z,2,h,timber);
  for(let k=0;k<5;k++)a.box(x-3-6*k,y+h-9,z+sin(k*1.4)*1.8,6.2,16-2.2*k,2,k===1?gold:tint);
 }
 if(kind==='twin'){
  const t=DeckWorld.terrainBearing(island);
  function summit(sign){
   const u=sign<0?-.27:.28,v=sign<0?.05:-.02;
   const x=r*(u*cos(t)-v*sin(t)),z=r*(v*cos(t)+u*sin(t)),y=ground(x,z);
   const h=r*(feature==='fangs'?.32:.20);
   rock(a,x,z,y-7,r*.15,h,seed+sign,false);
   const top=y+h*.96;
   a.post(x,top-h*.52,z,16,h*.52,'#80745e','drum');
   a.post(x,top-3,z,21,4,'#ba945b','drum');
   if(feature==='crown')for(let i=0;i<7;i++){
    const u=x+cos(i*.93)*14,v=z+sin(i*.93)*14;
    a.post(u,top+1,v,3,11+rand(i*3)*33,'#e1c997');
   }else pennant(x,top,z,36,sign<0?red:'#215572');
   return [x,top+1,z];
  }
  bridge(a,summit(-1),summit(1),r*.066);
 }
 // Paired signal arches identify the two shores from deck level. The
 // banner colours match the local sea, even on the westward voyage.
 if(['whitesail','dawntide','cloudgate','dusk'].includes(feature)){
  const [x,y,z]=highest(),tint=feature==='whitesail'||feature==='dawntide'?'#1c9c9f':'#73578d';
  const stone='#dac499',cap='#fff0bf';
  for(const side of [-1,1]){
   const u=x+side*42,bottom=ground(u,z)-14;
   a.post(u,bottom,z,21,y+18-bottom,'#77665c','drum');
   a.box(u,y+43,z,26,56,27,stone);
   for(const v of [19,62,70])a.box(u,y+v,z,32,6,34,v===62?tint:cap);
   pennant(u,y+72,z,74,tint);
  }
  for(let i=0;i<15;i++){
   const t=(i+.5)*PI/15;
   a.box(x+42*cos(t),y+71+42*sin(t),z,9.5,i===7?27:18,26,i===7?gold:stone,0,t-PI*.5);
  }
 }
 if(feature==='watch'||feature==='black-tower'){
  const [x,y,z]=highest(),black=feature==='black-tower',stone=black?'#353542':'#ead7a9';
  const radius=black?31:23,h=black?99:66;
  a.post(x,y-62,z,radius+12,73,black?'#575666':'#a7997a','drum');
  a.post(x,y+10,z,radius,h,stone,'drum');
  for(const dy of [12,h*.63,h+7])a.post(x,y+dy,z,radius+4,5,black?'#594853':red,'drum');
  for(let j=0;j<12;j++){
   const t=j*PI/6,u=x+sin(t)*radius,v=z+cos(t)*radius;
   a.box(u,y+h+17,v,10,15,10,stone,t);
   if(j%2===0){
    a.box(u,y+h*.86,v,8,17,4,iron,t);
    a.place('glass',u+sin(t)*2.5,y+h*.86,v+cos(t)*2.5,3,12,1,'#ffa763',t);
   }
  }
  if(!black)a.post(x,y+h+16,z,radius+6,33,'#bb462e','cone');
  pennant(x,y+h,z,black?59:79,black?'#151e27':'#26918e');
 }
 if(feature==='bell'){
  const [x,y,z]=shore(.62,.53);
  a.post(x,y-43,z,43,52,'#847766','drum');a.post(x,y+8,z,38,5,'#ece3b0','drum');
  for(const side of [-1,1]){
   a.post(x+side*22,y+12,z,7,47,'#f2ce8b');
   a.post(x+side*22,y+52,z,10,7,'#ecd8b1');
  }
  for(let j=0;j<11;j++){
   const t=PI*j/10;
   a.box(x+22*cos(t),y+57+22*sin(t),z,8,13,17,'#f4d58f',0,t-PI*.5);
  }
  a.post(x,y+49,z,2,24,iron);a.post(x,y+34,z,13,19,'#bf7727','trunk');
  a.post(x,y+33,z,16,4,gold,'drum');a.place('round',x,y+31,z,4,5,4,iron);
 }
 if(feature==='anchor'){
  const [x,y,z]=shore(1.28,.741);
  const bar=(u,v,w,h,d=6)=>a.beam([x+u,y+v,z],[x+w,y+h,z-3],d,iron);
  bar(-20,-7,12,63,8);bar(-14,54,34,35,7);
  for(let j=0;j<13;j++){
   const path=k=>{const t=PI*(.1+k*.8/13);return [-9+cos(t)*38+sin(t)*9,32-sin(t)*27-cos(t)*14]};
   bar(...path(j),...path(j+1));
  }
  for(let j=0;j<10;j++){
   const p=k=>[14+cos(k*tau/10)*9,67+sin(k*tau/10)*9];
   bar(...p(j),...p(j+1),4);
  }
 }
 if(feature==='wreck'){
  const [x,y,z]=shore(1.88,.84);
  mooredSkiff(a,x,z,y+1,-.18,'#672d24',1.47);
  a.beam([x,y-2,z],[x-25,y+101,z],6,timber);
  a.beam([x-63,y+66,z],[x+32,y+96,z],4,oak);
  for(let j=0;j<13;j++){
   const h=14+rand(j)*32;
   if(j===4||j===9)continue;
   a.box(x-56+j*7,y+67+2.2*j-h*.5,z+1+sin(j*.4)*4,7.4,h,2,j%2?'#f9dca5':'#ce9967',0,-.2);
  }
 }
 if(feature==='pipes'||feature==='red-rock'){
  for(let j=0;j<5;j++){
   const x=r*(j-2)*.116,z=r*(-.16+sin(j*.9)*.16),y=ground(x,z);
   const redRock=feature==='red-rock',h=r*(.27+rand(3*j)*.18),R=r*(redRock?.105:.063);
   a.place('rock',x,y+h*.24,z,R,h*.76,R*.88,redRock?(j%2?'#bf4e2c':'#d96b36'):'#897f71',j,.11*(j-2));
   if(redRock)rock(a,x+12,z+19,y-19,R*.91,h*.62,j+seed,false);
  }
 }
 // Place a skiff and striped stall on the beach facing each anchorage.
 // Keep the props inside the existing collision envelope of the island.
 if(island.islet){
  const anchor=DeckWorld.islets.find(p=>p.id===island.id);
  const bearing=Math.atan2(anchor.east-island.east,anchor.north-island.north);
  let angle=bearing,score=Infinity;
  for(let i=-9;i<=9;i++){
   const t=bearing+i*.05,w=r*DeckWorld.coast(island,t),low=w-36;
   const slope=abs(ground(low*cos(t),low*sin(t))-ground((low-12)*cos(t),(low-12)*sin(t)));
   const rank=abs(i)*.32+slope+Math.max(0,w+40-r);
   if(rank<score){angle=t;score=rank;}
  }
  const ink=island.seaId==='azure'?'#167c85':'#904c72';
  const edge=r*DeckWorld.coast(island,angle),base=Math.min(r-32,edge+9);
  const x=cos(angle),z=sin(angle),P=(d,t=0)=>[d*x-t*z,d*z+t*x];
  const [sx,sz]=P(base);
  mooredSkiff(a,sx,sz,2,-angle-PI/2,ink,1.14);
  const [tx,tz]=P(edge-61),y=ground(tx,tz)+13;
  a.box(tx,y,tz,56,5,80,oak,-angle);
  for(const side of [-1,1])for(const end of [-1,1]){
   const [u,v]=P(edge-61+side*22,end*33),floor=Math.min(ground(u,v),y)-9;
   a.post(u,floor,v,3,y-floor+33,timber);
  }
  for(let j=-3;j<=3;j++){
   const [u,v]=P(edge-61,j*12);
   a.box(u,y+35,v,66,5,12.2,j%2?ink:'#ffebb0',-angle);
  }
  const [px,pz]=P(edge-80,30);
  pennant(px,y+36,pz,53,ink);
  for(let j=-1;j<=1;j++){
   const [u,v]=P(edge-49,19*j);
   a.box(u,y+9,v,14,14,16,['#bd7843','#875433','#e6a34c'][j+1],-angle);
  }
  if(feature==='amethyst'||feature==='ember'||feature==='thunder'){
   const [cx,,cz]=highest();
   const palette=feature==='amethyst'?['#6e597f','#b89ad7','#8064a9']:feature==='ember'?['#99442f','#dc7a3a','#85362a']:['#44475a','#626776','#848497'];
   for(let j=0;j<9;j++){
    const t=j*2.4,d=rand(j+481)*r*.16,u=cx+d*cos(t),v=cz+d*sin(t);
    const h=r*(.06+rand(j+308)*.14);
    a.place('stone',u,ground(u,v)+h*.25,v,19+h*.1,h,24,palette[j%3],t,.21*sin(t));
   }
  }
  if(feature==='whale'||feature==='surf')DeckSeabirds.roost(a.g,shore(angle+.64,.62),seed);
 }
 if(feature==='gull'||feature==='return')DeckSeabirds.roost(a.g,shore(1.94,.61),seed);
 if(feature==='shell'){
  const [x,,z]=shore(1.94,.78);
  for(let j=0;j<8;j++){
   const u=x+(rand(102+j)-.5)*109,v=z+(rand(122+j)-.5)*49;

    const tint=['#ffe8cf','#e79d6b','#edcf93'][j%3];
    const h=ground(u,v);for(let i=-2;i<=2;i++)a.place('round',u+i*2.6,h+1,v,2,4,9-abs(i)*1.2,tint,-i*.28);
  }
 }
}

function escarpment(a){
 // Build the rock faces as one set of tapered, broken terraces. A ledge is
 // a cross-section of the outcrop, so trees can't float off a pointed rock.
 const vertices=[],inks=[],rock=new T.Color();
 function triangle(p,q,r,tint,f){
  rock.set(tint).multiplyScalar(f);
  for(const pt of [p,q,r]){vertices.push(...pt);inks.push(rock.r,rock.g,rock.b)}
 }
 function spur(x,z,top,w,d,seed,trees){
  const lower=-38,N=10;
  const sections=[[0,1],[.4,.98],[.67,.81],[.72,.83],[.91,.57],[1,.40]];
  let past;
  for(const [index,[t,scale]]of sections.entries()){
   const row=[],midY=lower+(top-lower)*t;
   for(let j=0;j<N;j++){
    const b=2*PI*j/N+seed,u=scale*(.84+.32*random(seed+j));
    const y=midY+sin(j*3+seed+index)*(index===5?3:7);
    row.push([x+w*cos(b)*u+(1-t)*sin(seed)*w*.26,y,z+d*sin(b)*u]);
   }
   if(past)for(let j=0;j<N;j++){
    const k=(j+1)%N;
    const shade=.83+.29*random(seed+j)+.07*random(index*17+j);
    const color=index===1?'#6c7977':index===3?'#827d68':index>3?'#9c9482':'#88887d';
    triangle(past[j],row[j],past[k],color,shade);
    triangle(row[j],row[k],past[k],color,shade*.97);
   }
   past=row;
  }
  for(let j=0;j<N;j++)triangle([x,top+2,z],past[(j+1)%N],past[j],trees?'#63834b':'#aea287',.83+random(seed+j)*.24);
  if(trees){
   shrub(a,x, z,top-2,w*.28,seed);
   for(let j=0;j<trees;j++){
    const t=seed+j*2.2;
    pines(a,x+cos(t)*w*.21,z+sin(t)*d*.2,top-6,29+random(j+7*seed)*24,seed+j);
   }
  }
 }
 for(const q of [
  [-180,-271,269,66,66,1.7,3],[-143,-291,336,68,49,4.4,4],
  [-58,-318,442,81,63,1.2,0],[6,-314,398,64,64,2.4,1],
  [56,-289,325,63,55,1.8,4],[108,-271,283,64,70,3.1,3],
  [-116,-252,263,43,41,2.1,3],[-33,-256,299,51,47,2.7,2],
  [-145,-209,177,49,36,1.5,3],[22,-219,198,43,37,1,3],
  [143,-241,164,62,56,2.6,2]
 ])spur(...q);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(inks,3));geo.computeVertexNormals();
 const cliffs=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide}));
 cliffs.name='Iron Bay · cliff terraces';a.g.add(cliffs);

 // The first lip crests the rear ridge. The two steps land in a small
 // catchment behind the lighthouse, away from the road to its front door.
 const channel=[[-75,298,-298,10],[-76,294,-274,12],[-77,283,-261,11],
   [-78,255,-250,10],[-80,192,-244,9],[-81,155,-239,11],[-82,151,-223,13],
   [-84,141,-210,12],[-85,98,-205,10],[-87,14,-201,12],[-88,5,-193,21]];
 const uv=[],water=[],idx=[];
 for(const [j,[x,y,z,r]]of channel.entries()){
  for(let k=0;k<=8;k++){
   const u=(k-4)/4;
   water.push(x+u*r,y+1.3*cos(k*2+j),z+cos(j*1.24+k)*2);uv.push(k/8,(298-y)/300+j*.008);
   if(k===8||j===channel.length-1)continue;
   const i=j*9+k;idx.push(i,i+9,i+1,i+1,i+9,i+10);
  }
 }
 const bed=new T.BufferGeometry();
 bed.setAttribute('position',new T.Float32BufferAttribute(water,3));bed.setAttribute('uv',new T.Float32BufferAttribute(uv,2));bed.setIndex(idx);
 const uniforms={clock:{value:0},light:{value:1}};
 const stream=new T.Mesh(bed,new T.ShaderMaterial({
  side:T.DoubleSide,uniforms,
  vertexShader:`varying vec2 run;
   void main(){run=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 run;uniform float clock, light;
   void main(){
    float u=run.x,v=run.y;
    float flow=sin(17.*v-7.*clock+sin(32.*u)+cos(48.*u-2.5*clock));
    float streak=sin(42.*u+flow*.8+v*2.)*.52+.43*flow+sin(7.*u+v*5.)*.25;
    float spray=1.-smoothstep(.01,.075,abs(v-.529));
    vec3 c=mix(vec3(.12,.51,.57),vec3(.91,1.,.98),smoothstep(-.74,.9,streak+.47*spray));
    gl_FragColor=vec4(c*light,1.);
   }`
 }));
 stream.name='Iron Bay · cascades';a.g.add(stream);
 a.g.userData.cascade=uniforms;
 for(const [x,y,z,r]of [[-82,149,-224,16],[-88,3,-196,23]]){
  rockAt(x,y,z,r);a.place('round',x,y+2,z,r,3,r*.8,'#279a98');
  for(let j=0;j<8;j++)a.place('stone',x+cos(j*2)*r*.72,y+4,z+sin(j*2)*r*.5,5,4,6,'#c6f1de',j);
 }
 function rockAt(x,y,z,r){
  a.post(x,y-56,z,r,56,'#67807a','drum');
  for(const d of [-1,1])a.place('stone',x+d*r*.92,y-3,z-2,14,26,12,'#798270',x*d);
 }
}
// A roofed slip on piles, with the open gable and the crane facing the
// anchorage. Keep the whole platform inside the island's collision radius.
function shipyard(parent,island,p){
 const face=Math.atan2(p.east-island.east,p.north-island.north);
 const scale=min(1.18,island.r/340);
 let angle=face,dist=0,best=Infinity;
 for(let i=-8;i<=8;i++){
  const t=face+i*.055,edge=island.r*DeckWorld.coast(island,t);
  const d=min(island.r-112*scale,edge-29*scale);
  const score=abs(i)+max(0,island.r*.56-d)+max(0,edge-d-74*scale);
  if(score<best){angle=t;dist=d;best=score;}
 }
 const a=assembly(parent,'shipyard'),teal='#226269',copper='#d8803c';
 a.g.userData.port=p.id;a.g.position.set(dist*cos(angle),6,dist*sin(angle));
 a.g.rotation.y=PI/2-angle;a.g.scale.setScalar(scale);
 // Main deck, slip rails, bright edge caps and the ribs of a hull under repair.
 for(let i=-9;i<=9;i++)a.box(0,0,i*9,166,5,8.8,i%3?oak:'#9c6034');
 for(const x of [-75,-6,75])for(const z of [-72,0,72]){
  a.post(x,-114,z,4,124,timber);a.post(x,9,z,4.5,3,sand);
 }
 for(const x of [-41,-13])a.box(x,4,0,4,4,144,iron);
 mooredSkiff(a,-27,16,14,PI/2,teal,1.32);
 for(const side of [-1,1]){
  const x=-27+side*43;
  for(const z of [-63,-25,14,53]){
   a.box(x,34,z,6,66,6,timber);a.box(x,53,z,7,8,7,sand);
   a.beam([x,40,z],[x-side*17,66,z],4,oak);
  }
  a.box(x,64,-6,8,7,128,oak);
  a.box(-27+side*26,78,-6,62,6,140,side>0?teal:'#348589',0,-side*.48);
  a.beam([-27,94,65],[-27+side*55,66,65],5,sand);
 }
 a.box(-27,93,-6,7,6,146,copper);a.box(-27,66,55,94,6,5,sand);
 // Block and tackle above the timber stack. A pennant marks the service.
 for(const z of [-42,-24,-6])for(let j=0;j<3;j++)a.box(53,8+j*8,z,39,7,15,j%2?sand:oak);
 a.post(52,0,32,6,105,timber);a.post(52,101,32,7,5,gold);
 a.beam([52,70,32],[32,70,90],6,oak);a.beam([52,39,32],[35,70,81],5,timber);
 a.beam([52,101,32],[32,70,90],2,iron);a.beam([32,70,90],[32,33,90],2,iron);
 a.box(32,34,90,6,9,6,gold);a.box(68,95,32,29,15,2,red);a.box(68,95,33.2,6,14,1,sand);
 return a.finish();
}
function habitat(parent,island,layout){
 const kind=DeckWorld.terrain(island),seed=DeckWorld.landSeed(island),warm=['grove','cay','crescent','lagoon'].includes(kind)&&!['firs','cedar'].includes(island.feature);
 const a=assembly(parent,'grounded-vegetation'),ground=(x,z)=>DeckWorld.ground(island,x,z);
 if(island.feature==='whale')a.rockPalette=['#e0d2bf','#eae6cd','#c4c9c5','#f6ecd4'];
 if(island.feature==='amethyst')a.rockPalette=['#7c618d','#a487ac','#ae93c8','#877297'];
 if(island.feature==='red-rock'||island.feature==='ember')a.rockPalette=['#c65832','#aa482e','#d27249','#a14d35'];
 const rand=k=>random(k+seed*79.3),port=!!island.port;
 const radius=island.r;
 const yard=DeckWorld.roadsteads.find(p=>p.shipyard&&p.id===island.id);
 const works=yard?shipyard(parent,island,yard):null;
 const onSlip=(x,z)=>works&&hypot(x-works.position.x,z-works.position.z)<104*works.scale.x;
 if(port)DeckSeabirds.roost(a.g,[0,0,layout.quayZ+76],seed,true);
 const points=[];
 const lush=['firs','palms','green','return','cedar','vine','twins'].includes(island.feature);
 const density=port?540:kind==='cay'?63:lush?198:108;
 for(let i=0;i<density;i++){
  const b=rand(i*7)*tau,k=sqrt(rand(i*7+1))*.923,r=radius*DeckWorld.coast(island,b)*k;
  const x=r*cos(b),z=r*sin(b),y=ground(x,z);
  if(port){
   if(z>0&&abs(x)<(warm?340:249)&&k<.79)continue;
   if(z>250&&abs(x)<260)continue;
   if(z>-220&&abs(x)<(warm?330:238))continue;
   if(layout.solids.some(q=>Math.abs(x-q.x)<q.w/2+23&&Math.abs(z-q.z)<q.d/2+22))continue;
  }
  if(y<-60||onSlip(x,z))continue;
  const slope=hypot(ground(x+6,z)-y,ground(x,z+6)-y)/6;
  const size=rand(i*7+2),h=(port?45:30)+size*(port?54:36);
  if(kind==='twin'&&abs(z)<radius*.105&&abs(x)<radius*.35)continue;
  if((island.feature==='black-tower'||island.feature==='watch')&&hypot(x,z)<radius*.19)continue;
  if(slope>(lush?1.86:1.14)||k>.83||rand(i*7+4)<.12){
   if(rand(i*7+5)<.36)rock(a,x,z,y-4,9+size*(port?29:18),9+size*(warm?30:56),b*10,warm);
  }else if(points.every(p=>(p[0]-x)**2+(p[1]-z)**2>(port?31:24)**2)){
   points.push([x,z]);
   if(warm&&rand(i*7+3)<(lush?.77:.52))palm(a,x,z,y-4,h,b*33);
   else if(!warm&&size>(lush?.25:.53))pines(a,x,z,y-5,h*1.06,b);
   else shrub(a,x,z,y-3,10+size*(port?22:17),b*2);
  }
 }
 // Rounded outcrops rise out of the same terrain, each on its own footing.
 if(!port){
  const count=kind==='twin'?0:kind==='cay'||kind==='grove'?3:kind==='crescent'?5:7;
  for(let i=0;i<count;i++){
   const x=(rand(i+520)-.5)*radius*.86,z=(rand(i+560)-(kind==='crescent'?.74:.56))*radius*.65;
   if(onSlip(x,z)||ground(x,z)<-53||kind==='peak'&&hypot(x,z)<radius*.18)continue;
   const h=kind==='cay'?20:kind==='grove'?35:radius*(.11+rand(i+570)*.18);
   rock(a,x,z,ground(x,z)-12,h*.62,h,i+seed*4,warm);
  }
  landmark(a,island,ground,seed,rand);
 }else{
  const peaks=warm?[[-399,-208,92,145],[-331,-285,86,182],[-249,-326,97,128],[282,-319,73,122],[343,-275,96,171]]:
   [[-232,-215,87,145],[161,-260,63,115],[216,-188,74,191]];
  for(const [x,z,r,h]of peaks){
   const y=ground(x,z);
   rock(a,x,z,y-h*.19,r,h,x+seed,warm);
  }
  if(!warm){
   escarpment(a);
   // A separate headland and a span across open air, clear of the high town.
   const x=356,z=-137,y=ground(x,z);
   rock(a,x,z,y-18,63,199,seed+4,false);
   const lookout=[x,y+164,z],ridge=[211,177,-181];
   for(const [u,h,v]of [ridge,lookout]){
    a.post(u,h-58,v,20,55,'#756652','drum');a.post(u,h-5,v,24,4,sand,'drum');
    a.post(u,h-2,v,19,2,oak,'drum');
   }
   a.post(x,lookout[1],z,1.8,51,timber);a.box(x+14,lookout[1]+42,z,28,13,1.5,red);
   bridge(a,ridge,lookout,22);
   // Tree groups rooted on rocky ledges soften the exposed cliff face.
   for(const [x,z,r,h]of [[-186,-186,47,101],[-126,-218,32,118],[5,-232,48,137],[216,-153,41,78],[303,-90,36,74],[-303,-120,37,68]]){
    const floor=ground(x,z)-9;
    rock(a,x,z,floor,r,h,x*2,false);
    shrub(a,x,z,floor+.91*h,r*.61,x+.8);
    for(let n=-1;n<=1;n++)pines(a,x+n*r*.38,z+n*7,floor+h*.81-abs(n)*15,43+17*random(x+n),n);
   }
   for(const [x,z,h]of [[-314,-85,74],[-213,-171,68],[268,-97,86],[302,-16,72]]){
    const y=ground(x,z);pines(a,x,z,y-4,h,x);shrub(a,x+7,z-7,y,18,h);
   }
  }
  for(const q of layout.solids)if(q.kind==='palm'){
   palm(a,q.x,q.z,1.5,q.h,q.x*.19);
   shrub(a,q.x-4,q.z+1,1.3,9,seed);
  }
 }
 return a.finish();
}
function lantern(a,x,y,z){
 a.post(x,y,z,2.25,28,iron);a.post(x,y+25,z,4.4,3,gold);
 a.place('glass',x,y+32,z,6,9,6,'#ffefad');a.post(x,y+37,z,6.3,6,iron,'cone');
}
function residence(a,x,y,z,w,d,h,roof,east){
 const plaster=east?'#e2c69d':'#ffdd98';
 a.box(x,y-7,z,w+7,18,d+8,'#897560');a.box(x,y+h/2,z,w,h,d,plaster);
 a.box(x,y+h-2,z,w+4,5,d+5,timber);
 for(const i of [-1,1]){
  const theta=Math.atan2(w*.32,w*.58);
  a.box(x+i*w*.29,y+h+w*.15,z,w*.674,5,d+12,roof,0,-i*theta);
  a.box(x+i*(w*.5-3),y+h*.5,z+d*.5,4,h,5,timber);
  for(let j=0;j<2;j++){
   const wx=x+i*w*(.18+j*.18);
   a.box(wx,y+h*.57,z+d*.5,8,17,3,'#284552');
   a.place('glass',wx,y+h*.59,z+d*.5+1.7,5,10,1,'#efc084');
   a.box(wx,y+h*.54,z+d*.5+2.6,8,1.5,1.8,timber);
  }
 }
 for(let i=1;i<6;i++)a.box(x,y+h+i*w*.052,z,w*(1-i/6),w*.057,d,roof);
 a.box(x,y+h+w*.32,z,5,4,d+14,sand);
 a.box(x,y+13,z+d*.5,13,26,4,timber);
 a.box(x+w*.26,y+h+10,z-7,10,38,11,'#b8764a');
 a.box(x+w*.26,y+h+30,z-7,13,5,14,plaster);
}
function tower(a,x,y,z,r,h,color,dome=false){
 a.post(x,y-24,z,r*1.06,33,'#90745e','drum');
 a.post(x,y,z,r,h,'#e2c598','drum');
 for(const j of [.07,.52,.84,1])a.post(x,y+j*h,z,r*1.09,4,j===.52?'#be7942':'#f3d4a0','drum');
 for(let i=0;i<10;i++){
  const t=i*tau/10,u=x+sin(t)*r,v=z+cos(t)*r;
  a.box(u,y+.71*h,v,6,h*.19,3,'#354858',t);
  a.place('glass',u+sin(t)*2,y+.7*h,v+cos(t)*2,4,h*.14,1,'#e8995a',t);
 }
 if(dome)a.place('round',x,y+h,z,r*1.17,r*1.22,r*1.17,color);
 else a.post(x,y+h,z,r*1.28,r*1.26,color,'cone');
 a.post(x,y+h+r*1.1,z,1.6,17,gold);a.place('round',x,y+h+r*1.1+18,z,3,3,3,gold);
}

// Harbour furnishings use the footprints in DeckHarborGeometry. The roofs,
// moorings and canal fronts are static, so all fittings share the town batches.
function stall(a,q,y,east){
 const {x,z,w}=q,ink=(east?['#913548','#176b75','#bd7136']:['#27877b','#c95235','#df922f'])[Number(q.id.at(-1))];
 const width=w+6;
 for(const side of [-1,1]){
  a.post(x+side*(w/2-2),y,z-10,1.6,37,timber);
  a.post(x+side*(w/2-2),y,z+12,1.5,30,timber);
  a.box(x+side*(w/2-2),y+10,z+2,3,18,18,timber);
 }
 a.box(x,y+8,z+6,w-2,15,15,oak);
 a.box(x,y+16,z+6,w+2,2,20,sand);
 a.box(x,y+35,z-8,width+3,3,3,timber);
 for(let j=-4;j<=4;j++){
  const u=x+width*j/9,tint=j%2?'#fff0b8':ink;
  a.box(u,y+32,z+1,width/9+.15,2,33,tint,0,0,.29);
  a.box(u,y+25,z+16,width/9,6,1.3,tint);
  a.box(u,y+7,z+13,2,13,1.9,'#90542d');
  for(let k=0;k<2;k++)a.place('stone',u,y+18.5,z+5+k*6,3,3.5,3.7,
   ['#91ac45','#f6ac33','#ee5935'][Math.floor((j+4)/3)],j);
 }
}
function casks(a,q,y){
 for(const side of [-1,1]){
  const u=q.x+side*5.8,h=11+(side+1)*2,z=q.z+side*1.4;
  a.post(u,y,z,5.3,h,'#b97037','drum');
  for(const d of [1,h*.69,h-1.3])a.post(u,y+d,z,5.7,1.35,iron,'drum');
  a.post(u,y+h,z,4.8,.6,'#e9ac64','drum');
 }
}
function garland(a,A,B,seed){
 const dx=B[0]-A[0],dz=B[2]-A[2],L=hypot(dx,dz),count=Math.ceil(L/13),rot=-Math.atan2(dz,dx);
 const p=t=>[A[0]+dx*t,A[1]+(B[1]-A[1])*t-sin(t*PI)*L*.064,A[2]+dz*t];
 for(let i=0;i<count;i++){
  const c=i/count,u=(i+.5)/count;
  a.beam(p(c),p((i+1)/count),1.1,timber);
  const [x,y,z]=p(u),ink=['#c13c30','#ffca57','#207982','#efe8c8'][(i+seed)%4];
  for(let j=0;j<3;j++)a.box(x,y-2-j*3,z,9-j*2.8,3.23,1.4,ink,rot);
 }
}
function seaSteps(a,x,z,w){
 // Narrow stairs down to a boat landing, flanked by battered stonework.
 for(let k=0;k<13;k++){
  const y=5-k*5.6;
  a.box(x,y-6,z+k*5.8,w,11,6.3,k%2?'#d7b589':'#e7c99d');
  for(const d of [-1,1])a.box(x+d*w*.5,y-28,z+k*5.8,7,63,6.3,'#a78d70');
 }
}
function mooredSkiff(a,x,z,y,angle,accent,scale=1){
 const p=(u,v,w)=>[x+scale*(u*cos(angle)+w*sin(angle)),y+scale*v,z+scale*(w*cos(angle)-u*sin(angle))];
 const bar=(A,B,w,c,d=w)=>a.beam(p(...A),p(...B),w*scale,c,d*scale);
 for(let j=-6;j<=6;j++){
  const t=j/6,u=t*39,r=11*(1-Math.pow(abs(t),2.7))+1,v=t*t*5;
  a.box(...p(u,v-2,0),6.6*scale,5*scale,r*1.8*scale,timber,angle);
  a.box(...p(u,v+1,0),6.6*scale,3*scale,r*2*scale,oak,angle);
  for(const d of [-1,1]){
   a.box(...p(u,v+4,d*r),6.6*scale,7*scale,2.6*scale,accent,angle);
   a.box(...p(u,v+8,d*r),6.6*scale,1.4*scale,3.1*scale,sand,angle);
  }
  if(j%3===0&&abs(j)<6)a.box(...p(u,6,0),6*scale,2*scale,r*2*scale,'#e4ae67',angle);
 }
 bar([-23,8,5],[26,10,-5],1.5,sand);
 bar([-23,9,-4],[27,11,6],1.45,sand);
 bar([23,10,-5],[34,11,-7],4,oak,2);bar([21,11,5],[32,11,7],4,oak,2);
}
function tidefront(a,l,island){
 const east=island.port==='b',deck=q=>l.surfaces.some(s=>abs(s.x-q.x)<=s.w/2&&abs(s.z-q.z)<=s.d/2)?5:DeckWorld.ground(island,q.x,q.z);
 for(const q of l.solids){
  const y=deck(q);
  if(q.kind==='stall')stall(a,q,y,east);
  if(q.kind==='casks')casks(a,q,y);
  if(q.kind==='hut')residence(a,q.x,y,q.z,q.w,q.d,q.h,'#21777b',false);
  if(q.kind==='net'){
   for(const sign of [-1,1])a.post(q.x+sign*39,y,q.z,2.1,46,timber);
   for(let i=0;i<=12;i++)for(const d of [-1,1]){
    const t=1-i/6,u=q.x+t*39,top=y+33+9*t*t;
    a.beam([u,top,q.z],[u+d*11,top-24,q.z+5],.92,'#e7c48e');
    if(d>0&&i%3===0)a.place('stone',u,top+1,q.z,2.5,3,2.6,'#cc5830');
   }
   a.beam([q.x-39,y+41,q.z],[q.x+39,y+41,q.z],1.3,oak);
  }
  if(q.kind==='signal'){
   a.post(q.x,-89,q.z,37,97,'#978573','drum');a.post(q.x,7,q.z,40,5,'#dec49e','drum');
   for(let j=0;j<5;j++)a.post(q.x,12+j*16,q.z,25-2.7*j,17,j%2?'#f3dfbc':'#b3442b','drum');
   a.post(q.x,90,q.z,18,4,iron,'drum');a.post(q.x,94,q.z,15,3,sand,'drum');
   for(const sign of [-1,1]){
    a.post(q.x+sign*10,96,q.z,2,18,iron);a.post(q.x,96,q.z+sign*10,2,18,iron);
   }
   a.place('glass',q.x,105,q.z,13,15,13,'#ffce69');a.post(q.x,113,q.z,17,16,red,'cone');
   a.post(q.x,127,q.z,1.5,17,gold);a.box(q.x+8,139,q.z,15,8,1.4,'#21777b');
  }
 }
 if(east){
  for(const [x,z,w]of [[-70,355,63],[69,355,64],[254,333,47]])seaSteps(a,x,z,w);
  for(const [x,z,w]of [[-174,354,88],[143,354,78],[262,331,72]]){
   for(let k=-2;k<=2;k++){
    const u=x+k*w/5;
    a.box(u,-31,z,w/5-.6,71,12,'#947963');
    a.box(u,5,z,w/5-.3,4,15,'#edd5af');
    a.box(u,-3,z+5,w/5-1,5,5,'#b69a7d');
    if(k%2===0)a.box(u,12,z,6,12,9,'#ebce9e');
   }
  }
  garland(a,[-242,43,316],[-118,45,320],2);
  mooredSkiff(a,-159,422,-71,-.31,'#2f6966',1.09);
  a.beam([-220,9,409],[-199,-62,409],1.15,sand);
 }else{
  garland(a,[138,43,338],[239,44,318],0);
  garland(a,[-311,47,454],[-220,39,311],3);
  // Only the inside of the bay is occupied. The two outer berths stay clear.
  mooredSkiff(a,-270,569,-71,1.39,'#b84e2f',1.12);
  a.beam([-300,8,543],[-277,-61,529],1.25,sand);
  mooredSkiff(a,-383,554,-71,.18,'#287576',.9);
  a.beam([-393,6,521],[-412,-64,558],1.1,sand);
  mooredSkiff(a,212,385,2,.15,'#764937',.87);
  for(const sign of [-1,1])a.post(43*sign,1,354,2.2,58,timber);
  garland(a,[-43,58,354],[43,58,354],1);
 }
}
function district(parent,layout,island){
 const east=island.port==='b',a=assembly(parent,east?'Iron Bay · arcades and high city':'Dawn Tide · fishing village');
 const roofs=east?['#b84835','#a8462e','#d36741']:['#32828a','#bb4930','#df6c3c','#207078'];
 const ground=(x,z)=>DeckWorld.ground(island,x,z);
 for(const q of layout.solids){
  const {x,z,w,d,h,kind}=q,raised=layout.surfaces.some(s=>abs(s.x-x)<=s.w/2&&abs(s.z-z)<=s.d/2);
  const y=raised?5:ground(x,z),roof=roofs[Math.floor(random(x)*roofs.length)];
  if(kind==='village')residence(a,x,y,z,w,d,h,roof,east);
  if(kind==='bastion')tower(a,x,y,z,w/2,h,roof);
  if(kind==='palace'||kind==='gallery'){
   residence(a,x,y,z,w,d,h,red,true);
   for(let i=0;i<5;i++){
    const u=x+w*(i-2)*.21;
    a.post(u,y,z+d*.5+2,3,h*.61,'#f4d3a2');
    a.post(u,y+h*.58,z+d*.5+2,5,5,sand);
    if(i===4)break;
    for(let k=0;k<7;k++){
     const theta=PI*k/6;
     a.box(u+w*.105*(1+cos(theta)),y+h*.48+w*.1*sin(theta),z+d*.5+3,6,5,5,'#fae1ad',0,theta);
    }
   }
   a.box(x,y+h*.61,z+d*.5+4,w,4,11,sand);
   if(kind==='palace')tower(a,x,y+h*.94,z,w*.32,34,'#e89f35',true);
  }
  if(kind==='rock')rock(a,x,z,y-3,w*.45,h,x,!east);
  if(kind==='cargo'){
   const base=5;
   a.box(x,base+h*.47,z,w,h*.94,d,oak);
   for(const sign of [-1,1]){
    a.box(x+sign*(w/2-2),base+h*.5,z,2.6,h,d+2,timber);
    a.box(x,base+h*.5,z+sign*(d/2-2),w+2,h,2.6,timber);
    a.beam([x-w*.42,base+3,z+sign*d*.5],[x+w*.42,base+h-3,z+sign*d*.5],2.6,sand);
   }
   a.box(x,base+h,z,w+1,2,d+1,'#e29d58');
  }
 }
 // A paved compass plaza with a brass star. No obstacle at the crossroads.
 a.post(0,2,100,61,2.1,east?'#d1ac87':'#d6ac6e','drum');
 a.post(0,4.15,100,43,.3,'#a97648','drum');a.post(0,4.47,100,39,.35,'#f4d28c','drum');
 for(let i=0;i<8;i++){
  const t=i*PI/4,len=i%2?21:32;
  a.box(sin(t)*len*.5,5,100+cos(t)*len*.5,5,.38,len,i%2?'#c88039':'#446a65',t);
 }
 a.post(0,5.2,100,6,.4,gold,'drum');
 for(const [start,end]of layout.edges){
  if(['ship','gangway','dock'].includes(start)||end.endsWith('Inside'))continue;
  const A=layout.nodes[start],B=layout.nodes[end],dx=B.x-A.x,dz=B.z-A.z,L=hypot(dx,dz),t=Math.atan2(dx,dz);
  if(L<5)continue;
  const count=Math.ceil(L/17);
  for(let j=0;j<count;j++){
   const f=(j+.5)/count,x=A.x+f*dx,z=A.z+f*dz;
   for(const side of [-1,1]){
    const d=(15.6+random(j)*1.5)*side;
    a.box(x+d*cos(t),3.88,z-d*sin(t),3.6,.69,L/count-.52,east?'#c09576':'#e9bd79',t);
   }
   if(east||j%3===0)a.box(x,4.01,z,29,.23,east?.82:1.4,east?'#a88467':'#d5a563',t);
  }
 }
 return a.finish();
}
function crane(a,x,z){
 a.post(x,5,z,24,6,'#856544','drum');a.post(x,11,z,17,6,iron,'drum');
 for(const side of [-1,1]){
  const u=x+side*8;
  a.beam([u,14,z],[u,89,z-6],5,timber);
  a.beam([u,47,z+3],[u,106,z+52],4.5,oak);
  a.beam([u,84,z-6],[u,106,z+52],1.35,iron);
  a.beam([u,19,z-11],[u,87,z-6],2.7,'#b58245');
  for(const h of [19,52,83])a.box(u,h,z-4,8,4,10,iron);
 }
 a.box(x,90,z-6,24,6,8,gold);a.box(x,106,z+52,22,6,6,iron);
 a.beam([x,107,z+52],[x,60,z+52],1.4,timber);
 a.beam([x-9,55,z+52],[x,60,z+52],1.3,timber);a.beam([x+9,55,z+52],[x,60,z+52],1.3,timber);
 a.box(x,46,z+52,22,18,20,'#bd793a');
 for(const i of [-1,1])a.box(x+i*8,46,z+52,2,20,22,iron);
}
function docks(parent,l,island){
 const east=island.port==='b',a=assembly(parent,'Piers · boards, piles, mooring gear');
 for(const q of l.surfaces){
  if(q.gangway||q.id==='quay'&&!east)continue;
  const {x,z,w,d}=q,wide=w>d;
  const n=Math.ceil((wide?w:d)/(east?19:12));
  for(let i=0;i<n;i++){
   const f=(i+.5)/n-.5;
   a.box(x+(wide?w*f:0),5.24,z+(wide?0:d*f),wide?w/n-.65:w,.6,wide?d:d/n-.65,
    (east?['#c9b698','#ddc39c','#cab090']:['#c0834a','#b47743','#d49855','#bd8151'])[i%(east?3:4)]);
  }
  if(q.id==='board-apron')continue;
  const dx=wide?0:w/2-4,dz=wide?d/2-4:0;
  const count=Math.ceil((wide?w:d)/60);
  for(const side of [-1,1]){
   a.box(x+side*dx,-5,z+side*dz,wide?w:7,10,wide?7:d,east?'#8d795e':timber);
   a.box(x+side*dx,6,z+side*dz,wide?w:4,1.3,wide?4:d,east?'#eed6a6':'#865036');
   for(let j=0;j<=count;j++){
    const f=j/count-.5;
    const u=x+side*dx+(wide?(w-8)*f:0),v=z+side*dz+(wide?0:(d-8)*f);
    const shared=!east&&abs(u-l.nodes.dockPlaza.x)<84&&abs(v-l.quayZ+27)<7;
    const blocked=shared||abs(u)<21||abs(u+520)<25||abs(v-l.quayZ)<17||(!east&&abs(v-l.quayZ-20)<13);
    const cap=blocked?4.5:16;
    a.post(u,-83,v,6.5,83+cap,east?'#756b60':'#65442f');
    if(!east&&v>426){
     a.post(u,-78,v,7.4,20,'#425449');
     a.post(u,-22,v,7.2,3,iron);
     if(j){
      const prevX=u-(wide?(w-8)/count:0),prevZ=v-(wide?0:(d-8)/count);
      a.beam([prevX,-45,prevZ],[u,-6,v],4.6,'#955730');
      a.beam([prevX,-6,prevZ],[u,-45,v],4.4,'#6a3f2d');
     }
    }else if(east&&v>328){
     for(const y of [-61,-34,-8])a.post(u,y,v,7.1,3,'#b69874');
    }
    if(blocked)continue;
    a.post(u,cap-4,v,7.1,2.6,east?iron:sand);
    a.post(u,cap,v,6.7,1.3,east?sand:oak);
    // Leave a clear sightline across the crew's reception area at berth B.
    const reception=q.id==='fleet-quay'&&u>-542&&u<-355;
    if(!reception&&j>0&&j<count&&j%4===1&&side<0)lantern(a,u,cap,v);
   }
  }
 }
 if(east){
  for(const x of [-149,149]){
   a.post(x,-93,l.quayZ,33,99,'#93816b','drum');a.post(x,2,l.quayZ,35,4,sand,'drum');
   a.post(x,6,l.quayZ,18,3,iron,'drum');
   a.box(x,15,l.quayZ,18,12,24,timber);
   a.beam([x,19,l.quayZ-16],[x,30,l.quayZ+23],6.5,iron,6.5,'post');
   for(const v of [-9,0,11])a.post(x+v,7,l.quayZ-21,3,4,iron);
  }
 }
 const q=l.solids.find(s=>s.kind==='crane');
  crane(a,q.x,q.z);tidefront(a,l,island);
 return a.finish();
}

function facade(entry,color){
 const {id,w,h,roof,walls}=entry,a=assembly(roof,'Roof · '+id),front=assembly(walls,'Facade · '+id);
 if(id==='story'){
  for(const [r,y,height,ink] of [[27,50,15,red],[25,76,13,red],[22,99,11,red],[29,107,6,iron],[28,113,2,sand],[26,131,4,iron]]){
   a.post(0,y,0,r,height,ink,'drum');
  }
  for(let j=0;j<12;j++){
   const t=j*tau/12,u=sin(t),v=cos(t);
   a.post(22*u,114,22*v,1.8,18,iron);
   a.post(28*u,112,28*v,1,9,iron);
   a.beam([28*u,121,28*v],[28*sin(t+PI/6),121,28*cos(t+PI/6)],1,iron);
   a.place('glass',20.9*u,122,20.9*v,9,14,2,'#ffef97',t);
  }
  a.post(0,153,0,1.6,16,gold);a.box(-7,165,0,14,7,1,red);
 }else{
  for(const side of [-1,1]){
   const theta=Math.atan2(35,w*.61);
   for(let j=0;j<=7;j++){
    const t=j/7;
    a.box(side*w*.61*t,h-3+35*(1-t)+1.4,0,1.8,2.1,88,j%2?color:'#e89351',0,-side*theta);
   }
   for(let j=0;j<11;j++)a.box(side*w*.304,h+15,-40+j*8,Math.hypot(35,w*.61),2.2,1.7,color,0,-side*theta);
   a.box(side*w*.605,h-4,0,5,5,92,timber);
   a.box(0,h+8,43.5,w*.63,14,2,'#61402b');
   for(const z of [-34,-11,12,34])front.box(side*w/2,h*.5,z,4,h,5,timber);
   for(const y of [9,h-5])front.box(side*w/2,y,0,5,4,73,oak);
  }
  a.box(0,h+17,45,4,28,4,sand);
  for(const y of [h+2,h+12])a.box(0,y,45,w*.57,2,3,sand);
  if(id==='crew'){
   const x=-w*.32;
   a.box(x,h+17,-16,13,49,14,'#874831');a.box(x,h+42,-16,17,5,18,'#f9cf91');
   for(let j=0;j<4;j++)a.box(x,h+15+j*6,-16,14,1,15,'#c77c47');
  }
  if(id==='board'){
   a.post(0,h+30,0,13,14,'#ebca88');a.post(0,h+44,0,16,15,color,'cone');
   a.post(0,h+59,0,1,13,iron);a.box(-6,h+66,0,13,6,1,red);
  }
 }
 for(const i of [-1,1]){
  front.box(i*14,19,35,4,38,5,timber);
  front.box(i*w*.46,h/2,35,3,h,4,timber);
  front.box(i*w*.31,16,38,22,2,6,sand);
  front.place('glass',i*w*.32,27,37.08,14,14,.1,'#829a99');
 }
 front.box(0,h-7,36,w,3,4,timber);
 front.box(0,38,37,30,4,4,sand);
 a.finish();front.finish();
}
function pack(group){
 // Only combine static pieces inside the same roof, wall, floor or awning.
 // Doors, lamps, revealable walls and the building's hit target stay separate.
 const positions=[],normals=[],colors=[],point=new T.Vector3(),normal=new T.Matrix3();
 for(const m of [...group.children]){
  if(!m.isMesh||m.isInstancedMesh||m.material.transparent||m.material.emissive?.getHex())continue;
  const {position,normal:n}=m.geometry.attributes,index=m.geometry.index;
  m.updateMatrix();normal.getNormalMatrix(m.matrix);
  for(let i=0;i<(index?.count??position.count);i++){
   const j=index?index.getX(i):i;
   point.fromBufferAttribute(position,j).applyMatrix4(m.matrix);positions.push(point.x,point.y,point.z);
   point.fromBufferAttribute(n,j).applyNormalMatrix(normal);normals.push(point.x,point.y,point.z);
   const c=m.material.color;colors.push(c.r,c.g,c.b);
  }
  group.remove(m);m.geometry.dispose();
 }
 if(!positions.length)return;
 const shape=new T.BufferGeometry();
 for(const [key,arr]of [['position',positions],['normal',normals],['color',colors]])shape.setAttribute(key,new T.Float32BufferAttribute(arr,3));
 const joined=new T.Mesh(shape,new T.MeshLambertMaterial({vertexColors:true}));joined.name=group.name+' · fittings';group.add(joined);
}
return {habitat,district,docks,facade,assembly,pack,night(t){glass.emissiveIntensity=t*1.65}};
})();
