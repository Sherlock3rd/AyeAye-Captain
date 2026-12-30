/* Faceted marine life. Geometry is built once in local model space.
 * The camera never drives movement. Only the sea and dive clocks do. */
window.DeckMarine=(()=>{
 'use strict';
 const T=THREE,{min,max,sin,cos,PI,abs}=Math,TAU=PI*2;
 const clamp=x=>max(0,min(1,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x));
 const colours=new Map();
 function colour(c){
  if(!colours.has(c))colours.set(c,new T.Color(c));
  return colours.get(c);
 }
 const baked=new Map();
 function geometry(key,make){
  if(baked.has(key))return baked.get(key);
  const vertices=[],inks=[];
  function tri(a,b,c,tint){
   const {r,g,b:blue}=colour(tint);
   for(const v of [a,b,c]){vertices.push(...v);inks.push(r,g,blue);}
  }
  function quad(a,b,c,d,tint){tri(a,b,c,tint);tri(a,c,d,tint);}
  // Cross sections run stern to nose. Each may have a different rise,
  // belly depth and beam. The rings share all edges including the seam.
  function hull(stations,count,shade){
   const rings=stations.map(([x,y,top,width,bottom=top])=>Array.from({length:count},(_,j)=>{
    const angle=j*TAU/count,d=cos(angle);
    return [x,y+(d>0?top:bottom)*d,width*sin(angle)];
   }));
   for(let i=1;i<rings.length;i++)for(let j=0;j<count;j++){
    const k=(j+1)%count,a=rings[i-1],b=rings[i];
    quad(a[j],a[k],b[k],b[j],shade(min(j,count-j-1),i-1));
   }
  }
  // Triangulated, slightly cambered fins with separate trailing planes.
  function fin(points,mid,shades){
   for(let j=0;j<points.length;j++)tri(points[j],points[(j+1)%points.length],mid,shades[j%shades.length]);
  }
  function eye(x,y,z,r,ink,iris){
   for(const d of [-1,1]){
    const disc=(h,v,w,size,c)=>{
     const at=a=>[x+h+cos(a)*size,y+v+sin(a)*size*.93,d*(z+w)];
     for(let j=0;j<8;j++)tri(at(j*PI/4),at((j+1)*PI/4),[x+h,y+v,d*(z+w+.02*r)],c);
    };
    disc(0,0,0,r,iris);disc(r*.12,.02*r,.07*r,r*.72,ink);disc(.3*r,.38*r,.14*r,.25*r,0xfff8d0);
   }
  }
  make({hull,tri,quad,eye,fin});
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new T.Float32BufferAttribute(inks,3));g.computeVertexNormals();
  baked.set(key,g);return g;
 }
 const skin=new T.MeshStandardMaterial({roughness:.62,metalness:.025,vertexColors:true,side:T.DoubleSide});
 const glaze=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
 function model(parent,g,material=skin){
  const m=new T.Mesh(g,material);parent.add(m);return m;
 }
 function instances(parent,name,geom,material,count){
  const mesh=new T.InstancedMesh(geom,material,count);
  mesh.name=name;mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;parent.add(mesh);
  return mesh;
 }
 const stamp=new T.Object3D(),matrix=new T.Matrix4();
 function add(mesh,transform,base=null,tint=null){
  transform.updateMatrix();
  if(tint!==null)mesh.setColorAt(mesh.count,colour(tint));
  mesh.setMatrixAt(mesh.count++,base?matrix.multiplyMatrices(base,transform.matrix):transform.matrix);
 }
 function begin(...meshes){for(const mesh of meshes)mesh.count=0;}
 function finish(...meshes){
  for(const mesh of meshes){
   mesh.visible=mesh.count>0;
   mesh.instanceMatrix.needsUpdate=true;
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
 }
 // Dolphin flukes sweep up and down. Fish have a narrow caudal
 // peduncle and a forked tail that sweeps laterally.
 function dolphinShape(tail=false){
  const ink=0x142d36,navy=0x274654,blue=0x618fa0,light=0xbfdfd5,milk=0xfff2d9,white=0xe0efdf;
  return geometry(tail?'flukes':'dolphin',({tri,quad,fin,hull,eye})=>{
   if(tail){
    hull([[-8,0,.45,.5],[-6.7,0,.9,1.65],[-3,-.14,1.6,1.5],[1,0,2.36,2.36]],8,j=>[navy,blue,light,white][j]);
    for(const d of [-1,1]){
     fin([[-5,0,d*.4],[-5,.6,d*3.6],[-7.6,1,d*7.2],[-11,1.4,d*9],[-9.4,.45,d*4.5],[-9.3,0,d*1.7],[-7.7,0,0]],[-7.6,.8,d*3.1],[blue,blue,light,navy,ink,navy,navy]);
    }
    return;
   }
   hull([[-10.3,0,2.25,2.1],[-7,0,2.9,2.88],[-3,.08,4.37,3.75],[.5,.18,5,4.4],
    [5,.4,5.05,4.39],[8.8,.48,4.65,4.2],[10.9,.52,3.95,3.58],[12.6,.03,2.64,2.72],
    [13.2,-.44,1.41,2.38],[16.8,-.31,1.06,1.48],[17.9,-.24,.55,1.05],[18,-.24,0,0]],12,(j,i)=>
    (i>7?[blue,blue,light,ink,white,milk]:[navy,i===3||i===4?blue:navy,blue,light,white,milk])[j]);
   // A tall swept dorsal, a hooked eye mask and a fine cream trim.
   fin([[2.8,4,0],[.1,6.7,0],[-2.9,8.7,0],[-5.5,9.26,0],[-4.2,6.6,0],[-4.7,4.6,0],[-6.1,3,0]],[-1.9,5.7,.65],[blue,light,blue,ink,ink,navy,navy]);
   for(const d of [-1,1]){
    fin([[7,-.64,3.85*d],[5.1,-2.3,6.9*d],[.9,-3.9,10.68*d],[-1.8,-4,11.3*d],[1.2,-2.7,6.4*d],[2,-1.09,3.76*d]],[3.1,-1.91,6.3*d],[blue,blue,navy,ink,navy,navy]);
    quad([4.2,-1,4.32*d],[8.5,.75,4.26*d],[11.6,.42,3.58*d],[8,-.61,4.28*d],ink);
    tri([-7.1,-.5,2.95*d],[2.7,-.5,4.55*d],[-1.7,-1.89,4.13*d],white);
    tri([8.45,2.92,3.58*d],[3.7,3.48,3.67*d],[6.1,3.69,3.61*d],light);
   }
   eye(9.59,.57,4.04,1.02,0x091526,0xa4daea);
  });
 }
 function fishShape(tail=false){
  const navy=0x233f4b,back=0x416d78,mint=0xa1c7bb,silk=0xfff4cf;
  const warm=0xd8a455,tip=0xffe6ae;
  return geometry('fish'+Number(tail),({hull,tri,quad,fin,eye})=>{
   if(tail){
    hull([[-3,0,.3,.2],[-1,0,1.25,.69],[1,0,1.67,1.32]],6,j=>[back,mint,silk][j]);
    for(const d of [-1,1])fin([[0,0,0],[-2.41,d*2.37,0],[-6.5,d*4.7,0],[-4.56,d*1.39,0],[-3.29,0,0]],[-2.41,d*1.2,.39],[warm,tip,warm,back,back]);
    return;
   }
   hull([[-8.6,0,1.44,1.09],[-4.8,.35,2.9,2.16],[1,.25,3.89,2.82],[5,.28,3.46,2.49],
    [8.78,-.11,2.26,1.85],[11.5,-.35,.58,.66],[11.6,-.35,0,0]],8,(j,i)=>[i>2?back:navy,i===4?mint:back,mint,silk][j]);
   tri([-1,3.3,0],[-5.5,6.8,0],[-5.5,2.46,0],warm);
   tri([-1,3.3,0],[-5.5,6.8,0],[-2.5,3.5,0],tip);
   for(const d of [-1,1]){
    quad([-8.2,.21,1.24*d],[1,1.1,2.91*d],[5,1.12,2.56*d],[0,-.6,2.95*d],silk);
    tri([3.1,-.25,2.75*d],[-1.3,-2.77,4.64*d],[-.56,-.42,3*d],warm);
    tri([5.4,1.59,2.36*d],[4.27,-1.2,2.58*d],[3.41,.31,2.84*d],navy);
   }
   eye(6.81,.8,2.36,1.45,0x162031,tip);
  });
 }
 function shark(parent,index){
  const {group}=StackShip;
  const root=group(parent),body=group(root),tail=group(body),jaw=group(body),fin=group(body);
  root.name='Reef shark';tail.position.x=-54;jaw.position.set(48,-4,0);fin.position.set(5,0,9);
  const ink=0x14212c,dark=index?0x26313a:0x1d2f42,back=index?0x405058:0x39536a;
  const side=index?0x738484:0x829da7,rim=0xb4d3cc,ivory=0xffeccc,salt=0xfff5ce;
  model(body,geometry('shark'+index,({hull,tri,quad,fin,eye})=>{
   hull([[-55,0,6.5,6],[-41,.7,10,9.2],[-14,1.75,16.5,14.27],[9,1,21.3,17.2,17.6],
    [29,1,21.1,16.35,17.5],[44,2,18.5,15.78,14.53],[52,4.3,14,13.77,8.5],[66,3,8.55,10.98,6.01],
    [77,2,3.77,6.27,4],[81,1,1.35,.71,2],[81.2,1,0,0]],12,(j,i)=>
    (i>4?[back,back,side,side,ivory,ivory]:[dark,back,side,side,rim,ivory])[j]);
   // Raked first dorsal with a dark tip, and a much smaller second fin.
   fin([[6,21,0],[-3,33,0],[-12,40,0],[-21,43,0],[-18,31,0],[-20,22,0],[-27,13,0]],[-9,26,2.3],[side,back,dark,dark,back,ink,back]);
   tri([-29,11,0],[-44,20,0],[-44,8,0],back);
   for(const d of [-1,1]){
    for(let i=0;i<5;i++){
     const x=16+4.85*i,z=17.45-.16*i;
     tri([x,9,15.51*d],[x+.46,1,z*d],[x-2.4,1,z*d],ink);
     tri([x-2.4,1,z*d],[x+.46,1,z*d],[x+2.1,-6.2,15.88*d],ink);
    }
    tri([57.55,-2.82,11.46*d],[68,-1.79,10.54*d],[57.55,-4.21,11.46*d],ink);
    tri([74.5,4.1,8.64*d],[69,4.73,10.31*d],[72.6,2.75,9.45*d],ink);
    quad([45,-8,13.83*d],[50,-2,14.86*d],[72,-3,7.5*d],[58,-11,10.2*d],0x541929);
    for(let j=0;j<7;j++){
     const x=50+j*3.56,z=(14.34-.9*j)*d;
     tri([x,-2.76,z],[x+2.4,-2.7,z],[x+1.75,-6.4+(j%2),z],salt);
    }
    // Restrained flank marks, different for the two patrols.
    quad([-34,5,10.5*d],[-10,10,13.83*d],[7,9,16.4*d],[-11,7.7,14.9*d],index?back:rim);
    for(let j=0;j<3+index;j++){
     const x=-2.81+5.84*j,z=16.75+j*.27;
     tri([x,7,z*d],[x-7,-1,17*d],[x-4,6,z*d],back);
    }
   }
   eye(55.72,6.13,13.67,3.54,0x0a1729,0xe0a849);
  }));
  model(fin,geometry('pectoral'+index,({fin})=>{
   for(const d of [-1,1]){const z=v=>d*v-9;
    fin([[20,-4,z(14)],[8,-7,z(28)],[-12,-14,z(46)],[-29,-19,z(54)],[-17,-12,z(31)],[-8,-5,z(13)]],
     [-1,-7,z(26)],[side,back,dark,ink,dark,back]);
   }
  }));
  model(tail,geometry('shark tail'+index,({hull,fin})=>{
   hull([[-33,3,1,1],[-25,.36,3.38,3.87],[-14,-.12,4.34,4.32],[2,0,6.88,6.12]],8,j=>[back,side,rim,ivory][j]);
   fin([[-15,2,0],[-29,20,0],[-44,30,0],[-58,34,0],[-46,22,0],[-41,11,0],[-28,0,0]],[-30,12,2.2],[side,back,dark,dark,back,back,back]);
   fin([[-19,2,0],[-42,-16,0],[-48,-21,0],[-38,-5,0],[-28,1,0]],[-30,-6,2],[rim,back,dark,dark,back]);
  }));
  model(jaw,geometry('lower jaw',({hull,tri})=>{
   hull([[-5,-4.5,4.6,12.8],[7,-5.1,3.75,12.54],[21,-3.44,2.84,8.31],[28,-2.47,1.5,3.4],[29,-2,0,0]],8,j=>[0x983f3a,ivory,ivory,salt][j]);
   for(const d of [-1,1])for(let j=0;j<6;j++){
    const x=4.8+j*3.58,z=d*(11.37-j*.71);
    tri([x,-3.69,z],[x+2.76,-3.8,z],[x+.74,-.15,z],salt);
   }
  }));
  return {root,body,tail,jaw,fin};
 }
 // Dampened silhouettes below the wave and short broken rings at entry
 // and exit. All vertices sit on the existing displaced water surface.
 const wash=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
 const fleck=new T.MeshBasicMaterial({color:0xffffff});
 const drop=new T.OctahedronGeometry(1,0);
 function traces(parent,count){
  const capacity=count*98*3,g=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(capacity*3),3),ink=new T.BufferAttribute(new Float32Array(capacity*4),4);
  g.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));g.setAttribute('color',ink.setUsage(T.DynamicDrawUsage));
  const marks=model(parent,g,wash),spray=instances(parent,'Salt spray',drop,fleck,count*10);
  marks.name='Surface shadows and ripples';marks.frustumCulled=false;
  let cursor=0;
  const start=()=>{cursor=0;spray.count=0;};
  function vert(p,c,a){pos.setXYZ(cursor,p[0],p[1],p[2]);ink.setXYZW(cursor++,c.r,c.g,c.b,a);}
  const profile=[[-23,4],[-21,9.7],[-17,6.6],[-15,3.1],[-11,3.3],[-4,6.2],[-1,11.8],[3,10.1],[6,6.6],[11,5.6],[15,2.3],[18,.6]];
  function shade(height,x,z,yaw,y,scale,fish=false,beat=0,pitch=0){
   const alpha=(.44-.22*smooth(y/34))*smooth((y+37)/19);
   if(alpha<.015)return;
   const u=cos(yaw),v=sin(yaw),r=scale*(fish?.7:1),span=.29+.71*cos(pitch);
   const dark=colour(0x093444),glow=colour(0x204f58);
   // Light direction shifts the submerged image slightly, and the
   // flattened silhouette bends with the flukes instead of sliding.
   const point=(a,w)=>{
    const skew=w+beat*min(0,a+6)*.38,offset=.026*max(0,-y);
    const X=x+(u*a*span+v*skew)*r+max(0,y)*.115,Z=z+(u*skew-v*a*span)*r+max(0,y)*.14+offset;
    return [X,height(X,Z)+.69,Z];
   };
   let prev;
   for(const [k,w]of profile){
    const width=(fish?(k<-15?2.5:min(4.4,w)):w)*(1+.24*smooth(-y/21));
    const p=[point(k,-width),point(k,0),point(k,width)];
    if(prev)for(const d of [0,2]){
     vert(prev[d],glow,.36*alpha);vert(prev[1],dark,alpha);vert(p[1],dark,alpha);
     vert(prev[d],glow,.36*alpha);vert(p[1],dark,alpha);vert(p[d],glow,.36*alpha);
    }
    prev=p;
   }
  }
  // A small feathered spot, projected on the same wave triangles as the
  // fish. No history buffer: the shade goes away as the bird climbs.
  function birdShade(height,x,z,yaw,h,strength,fold){
   const a=.26*strength*smooth(1-h/76),c=cos(yaw),s=sin(yaw);
   if(a<.01)return;
   const dark=colour(0x093444),mid=[x,height(x,z)+.81,z];
   let prev;
   for(let j=0;j<=12;j++){
    const u=cos(j*TAU/12)*(6+h*.05),v=sin(j*TAU/12)*(17-9*fold+h*.04);
    const X=x+c*u+s*v,Z=z+c*v-s*u,edge=[X,height(X,Z)+.81,Z];
    if(prev){vert(mid,dark,a);vert(prev,dark,0);vert(edge,dark,0);}
    prev=edge;
   }
  }
  function splash(height,x,z,yaw,k,size,entry,id){
   if(k<0||k>=1)return;
   const c=cos(yaw),s=sin(yaw),r=(6+21*Math.sqrt(k))*size,foam=colour(0xe3f9e4),teal=colour(0x7fc6bd);
   const point=(a,w)=>{
    const u=w*cos(a),v=w*sin(a)*.75,X=x+c*u+s*v,Z=z+c*v-s*u;
    return [X,height(X,Z)+.92,Z];
   };
   let prev;
   for(let j=0;j<=21;j++){
    const a=j*TAU/21+id,n=sin(7*a+.96*id)+.6*sin(3*a+.3*id);
    const p=point(a,r+size*n),b=point(a,r+size*(n+3.53-1.72*k));
    const opacity=(1-k*k)*(.81+.18*cos(3*a));
    if(prev&&n>-.82){
     vert(prev.p,foam,opacity);vert(prev.b,teal,.21*opacity);vert(p,foam,opacity);
     vert(prev.b,teal,.21*opacity);vert(p,foam,opacity);vert(b,teal,.21*opacity);
    }
    prev={p,b};
   }
   for(let j=0;j<10;j++){
    const angle=j*2.41+.28*id,r=(2+17*k)*size,px=x+r*cos(angle),pz=z+r*sin(angle)*.81;
    const rise=4*k*(1-k)*(entry?15:10)*(.78+.31*cos(6.7*j+id))*size;
    const scale=size*(1-k*k)*(1+.14*cos(5*j));
    stamp.position.set(px,height(px,pz)+rise+1.8,pz);
    stamp.scale.set(1.1*scale,(1.7+1.47*abs(cos(angle)))*scale,1.13*scale);
    stamp.rotation.set(0,-angle,-(.24+.56*k),'YXZ');
    add(spray,stamp,null,j%3?0xfffae6:0x97d9cd);
   }
  }
  function end(){
   finish(spray);marks.visible=cursor>0;g.setDrawRange(0,cursor);
   pos.needsUpdate=ink.needsUpdate=true;
  }
  return {start,shade,birdShade,splash,end};
 }
 function pod(parent,count){
  const bodies=instances(parent,'Dolphin bodies',dolphinShape(false),skin,count);
  const flukes=instances(parent,'Horizontal flukes',dolphinShape(true),skin,count);
  const ring=traces(parent,count),body=new T.Object3D(),tail=new T.Object3D();
  tail.position.set(-10,0,0);
  function start(){begin(bodies,flukes);ring.start();}
  function draw(s,i,a,x,z,y,yaw,depth,size,height){
   const {h,pitch,age,entry,beat}=a.arc;
   size*=1.13;
   body.position.set(x,y,z);body.scale.setScalar(size);
   body.rotation.set(.085*sin(i+s.time*4),yaw,pitch,'YZX');
   tail.rotation.z=beat+pitch*.32;
   if(h-depth>=-26){add(bodies,body);add(flukes,tail,body.matrix);}
   ring.shade(height,x,z,yaw,h-depth,size,false,beat,pitch);
   if(age>.72||depth>1)return;
   const dist=age*(a.speed+4);
   ring.splash(height,x-dist*cos(yaw),z+dist*sin(yaw),yaw,age/.72,size,entry,i);
  }
  return {start,draw,end(){finish(bodies,flukes);ring.end();}};
 }
 function leaps(site,count,sample){
  const school=StackShip.group(site);
  school.name='银鳞跃水';
  const fish=Array.from({length:count},(_,i)=>{
   const a=StackShip.group(school);a.name='银鳞鱼 '+(i+1);
   const body=model(a,fishShape(),skin),tail=model(body,fishShape(true),skin);
   tail.position.x=-8;return {a,body,tail};
  });
  const ring=traces(school,count);
  function draw(s){
   const c=cos(site.rotation.y),v=sin(site.rotation.y),ox=site.position.x,oz=site.position.z;
   const height=(x,z)=>DeckWaves.surface(s,ox+x*c+z*v,oz-x*v+z*c)-site.position.y;
   ring.start();
   for(const [i,m]of fish.entries()){
    const q=sample(i,s.time),x=ox+q.x*c+q.z*v,z=oz-q.x*v+q.z*c;
    const exposed=abs(z)>76||abs(x-310)>247;
    m.a.visible=exposed&&q.jump;
    if(!exposed)continue;
    if(q.jump){
     m.a.position.set(q.x,q.h+height(q.x,q.z)+2,q.z);
     m.a.rotation.y=q.yaw;m.a.scale.setScalar(q.size*1.39);
     m.body.rotation.z=q.angle;m.body.rotation.x=q.beat*.35;m.tail.rotation.y=q.beat;
    }
    if(q.jump||q.dunk<.42)ring.shade(height,q.x,q.z,q.yaw,q.jump?q.h:-q.dunk*90,q.size*1.39,true,q.beat,q.angle);
    ring.splash(height,q.jump?q.startX:q.endX,q.jump?q.startZ:q.endZ,q.yaw,q.dunk/.56,q.size*.84,!q.jump,i);
   }
   ring.end();
  }
  return {draw,school,fish};
 }
 // High-backed reef browsers with a dark eye stripe, a copper tail and
 // a long dorsal pennant. They stay below the markers and behind divers.
 function butterfly(){
  const soot=0x182f34,brass=0xe6963c,sand=0xffe5ab,cream=0xfff4d5;
  return geometry('copper pennant',({fin,quad,hull,tri,eye})=>{
   hull([[-6.29,0,.73,.63],[-4.72,.21,3.48,1.2],[-2.57,.63,5.16,2.13],
    [.62,.52,5.1,2.31],[3.1,-.14,3.97,1.79],[5.57,-.68,2.1,1.26],[7.6,-1.3,0,0]],
    8,(j,i)=>[[brass,soot,sand,cream,soot,brass][i],[brass,soot,sand,cream,soot,sand][i],
     [brass,soot,sand,cream,soot,sand][i],[0xb2612e,soot,cream,sand,cream,cream][i]][j]);
   fin([[2.7,3.25,0],[-.57,7.76,0],[-3,10,0],[-7.4,10.2,0],[-3.74,8.6,0],[-5.41,2,0]],
    [-1.5,5.74,.43],[soot,soot,cream,sand,brass,brass]);
   tri([.9,-4.1,0],[-6.3,-7.22,0],[-4.6,-2.4,0],brass);
   for(const d of [-1,1]){
    tri([1.66,-.6,2.45*d],[-2.52,-2.67,3.7*d],[-1.9,-.14,2.56*d],0xe7b665);
    quad([-4.91,2.8,1.24*d],[-3.31,4.86,1.09*d],[-4,2.64,1.78*d],[-5,.58,1.22*d],0xf3a94d);
   }
   eye(4.18,.69,1.72,.96,0x091c25,0xffca68);
  });
 }
 // Dim silver sides, a bright lateral chain and two points under the jaw.
 // Only the upper and lower edges of the body catch a shaft of light.
 function lantern(){
  return geometry('lantern fish',({hull,tri,quad,eye})=>{
   hull([[-6.18,0,.4,.45],[-2.12,.1,1.9,1.25],[2.7,.31,2.75,2],[5.04,0,2.41,1.68],[7.32,-.87,0,0]],
    6,j=>[0x335467,0x192c46,0x5cb4ba][j]);
   tri([1.74,2.39,0],[-1.16,4.43,0],[-3.4,1.62,0],0x508096);
   for(const d of [-1,1]){
    for(let j=0;j<4;j++){
     const x=-5.37+2.34*j,y=-.8+.9*cos(j+1),z=(.93+j*.4)*d;
     quad([x,y,z],[x+1.51,y,z],[x+1.24,y+1.25,z],[x-.24,y+1.12,z],j===2?0xffefb1:0x84eee5);
    }
    tri([3.16,-2,1.8*d],[1.4,-3.59,3.8*d],[2.17,-1,1.9*d],0x6b9fa4);
   }
   eye(4.03,.44,1.99,1.03,0x081726,0xb4ffdf);
  });
 }
 // A single gliding ray lives behind the twilight reef, without an attack
 // or a collision volume. Its fins flex from root to tip. The whip trails
 // the turn; distant rocks and the reef ledges provide real occlusion.
 function glider(parent){
  const geom=geometry('manta',({hull,tri,fin,quad,eye})=>{
   const ink=0x102836,body=0x1e424d,back=0x295564,edge=0x8cbeb8,belly=0x5a8589;
   hull([[-36,0,1.32,2.1],[-26,0,3.8,9.6],[-11,0,5.9,16.2],[7,.28,7.38,18.21],
    [20,.47,6.15,17.4],[29,.04,3.37,16.38],[31,0,.82,12.12],[31.21,0,0,0]],12,
    (j,i)=>[body,i>3?edge:back,ink,ink,belly,0xc0cfbb][j]);
   for(const d of [-1,1]){
    const points=[[9,23,-32,5.1],[16,23,-28,4.1],[27,19,-21,3.28],[39,14,-16,2.2],
     [54,5,-14,1.36],[68,-6,-15,.97],[78,-16,-19,.75],[82,-22,-22,.3]];
    const sections=points.map(([z,lead,trail,h])=>[
     [lead-.16,0,z*d],[lead-(lead-trail)*.11,h*.67,z*d],[lead-(lead-trail)*.42,h,z*d],
     [trail+(lead-trail)*.22,h*.65,z*d],[trail,0,z*d],
     [lead-(lead-trail)*.43,-h*.34,z*d]]);
    const tints=[edge,back,body,ink,0x315566,0x63888e];
    for(let j=1;j<sections.length;j++)for(let k=0;k<6;k++){
     const a=sections[j-1],b=sections[j],n=(k+1)%6;
     quad(a[k],a[n],b[n],b[k],j>5&&k<4?ink:tints[k]);
    }
    // Cephalic lobes and pale shoulder chevrons across the back.
    fin([[21,2.6,17*d],[28,2.2,19*d],[38,1.3,17*d],[43,1.51,11*d],[36,-1.4,14*d],[26,-1.6,15*d]],
        [29,-1,16*d],[edge,back,ink,edge,ink,back]);
    tri([18,6.76,9*d],[10,5.31,17*d],[-8,5.98,14.36*d],0x98bab2);
    tri([2.62,4.63,20*d],[14.4,4.13,22*d],[-5.12,3.67,37*d],0x789d9a);
    tri([-3.47,2.8,43*d],[2,2.55,44*d],[-7,2.11,58*d],0x527b81);
    tri([-22,3.84,7.8*d],[-14,4.28,11.85*d],[-16,3.74,9*d],edge);
    for(let k=0;k<4;k++)tri([1.7-k*4,3.7,24*d],[-1.3-k*4,3.73,25*d],[-.5-k*4,3.45,27*d],edge);
   }
   eye(22.4,1.46,17.3,2.42,0x091c24,0x93c7b8);
   tri([-22,3,0],[-31,10,0],[-33,1,0],ink);
   for(let j=0;j<13;j++){
    const x=-32-j*5.1,w=1.48-j*.062;
    quad([x,w,0],[x,-w,0],[x-5.1,-w+.062,0],[x-5.1,w-.062,0],ink);
   }
  }).clone();
  const p=geom.getAttribute('position').setUsage(T.DynamicDrawUsage),base=p.array.slice();
  const ray=model(parent,geom,glaze);ray.name='Twilight ray';ray.frustumCulled=false;
  return function update(s,view){
   ray.visible=false;
   if(s.site.kind!=='harvest'||view.y+view.h<730||view.y>1220)return;
   const lane=Number(s.site.id.split('-').at(-1))||0,dir=lane%2?1:-1;
   const t=s.clock,phase=lane*2.17;
   const x=((1377+(lane%5)*943+dir*t*38)%2460+2460)%2460-210;
   const y=923+72*sin(.35*t+phase)+18*sin(.86*t+phase);
   if(x<view.x-161||x>view.x+view.w+161||y<view.y-154||y>view.y+view.h+154)return;
   ray.visible=true;
   const beat=2.16*t+phase,bank=dir*(.49+.15*sin(.72*t+phase));
   ray.position.set(x,-y,-221+34*sin(t*.48+phase));
   ray.rotation.set(bank,dir<0?PI+.27:.27,-.19*cos(.35*t+phase),'YZX');
   ray.scale.setScalar(1.15);
   for(let j=0;j<p.count;j++){
    const k=j*3,X=base[k],Y=base[k+1],Z=base[k+2];
    const u=clamp((abs(Z)-14)/68),lag=clamp((-X-31)/67);
    const swing=sin(beat-1.52*u+X*.012);
    p.setXYZ(j,X,Y+u*u*33*swing+lag*lag*9*sin(.59*beat-lag*2.3),Z*(1.-.117*u*swing*swing)+lag*11*sin(.83*beat-3*lag));
   }
   p.needsUpdate=true;
  };
 }
 // Small silhouettes need fewer facets than the jumping fish at the bow.
 // The three species share one
 // tail batch and use separate tints from each site’s palette. A matriarch at
 // the leading edge turns first, and the turn travels down her formation.
 function minnow(tail){
  return geometry('shoal'+Number(tail),({hull,tri,quad,fin})=>{
   if(tail){
    fin([[1,0,0],[-5.8,3.83,0],[-3.8,0,0],[-5.8,-3.83,0]],[-2,0,.26],
     [0xffca6a,0xffedaa,0xf5af51,0xf5cc89]);return;
   }
   hull([[-6.2,0,.54,.41],[-1.6,.14,2.96,1.92],[3.17,.09,3,2],[7.3,-.4,0,0]],6,
    (j,i)=>[i===0?0x488499:0x27617b,0x83cccf,0xfff5c4][j]);
   tri([2.83,2.64,0],[-3.74,4.85,0],[-3.47,2.33,0],0xffcc81);
   for(const d of [-1,1]){
    tri([-5.6,.18,.62*d],[1.65,1.24,1.92*d],[2.7,-.71,1.97*d],0xfffbe2);
    tri([1,-.51,2*d],[-2.45,-2.9,3.55*d],[-.41,-.61,2*d],0xffbe63);
    quad([2.87,.87,1.91*d],[5.14,1,1.56*d],[5.32,-.8,1.67*d],[3.47,-.97,1.93*d],0x13243d);
   }
  });
 }
 function shoals(parent,seaHeight=0){
  const minnows=instances(parent,'Reef shoals',minnow(false),glaze,77);
  const pennants=instances(parent,'Copper pennants',butterfly(),glaze,33);
  const lights=instances(parent,'Lantern shoals',lantern(),glaze,44);
  const ray=glider(parent);
  const tails=instances(parent,'Forked tails',minnow(true),glaze,121);
  const tail=new T.Object3D();tail.position.x=-5.94;
  const palettes={
   harvest:[0xffefd2,0xb6ded2,0xf8e4b5,0xc7e8d6],
   ruin:[0xc6e8e1,0xc9e7eb,0x94c8cb,0xffedb9],
   wreck:[0xf7d29c,0xa3cfc7,0xfce3b3,0xc7e0d8]
  };
  const fish=Array.from({length:121},(_,id)=>{
   const j=id%11,i=Math.floor(id/11),row=Math.floor(Math.sqrt(j)),lane=j-row*row-row;
   const a=id*11.71+i;
   return {x:87-51*row-14*abs(lane)+9*sin(a),y:lane*(14+sin(a)*3)+5*sin(a*2.2),z:31*cos(a*1.3),
    phase:a,scale:1.16+.22*sin(a*2.4)-.032*row,lead:.36*row+.072*lane};
  });
  return function update(s,view){
   const t=s.clock,band=palettes[s.site.kind]||palettes.harvest;
   const site=Number(s.site.id.split('-').at(-1))||0;
   ray(s,view);
   begin(minnows,pennants,lights,tails);
   const rich=seaHeight>3000||s.site.kind==='harvest';
   for(let i=0;i<(rich?11:7);i++){
    const dir=i%2?-1:1,layer=(i+site)%3,phase=i*4.57+.21*site;
    const deep=i>=7,reef=!deep&&(i+site)%3===1;
    const body=deep?lights:reef?pennants:minnows;
    const start=deep?(i===7?698:i===8?1563:i===9?814:1320)+121*site:241+i*384;
    const velocity=deep?23+i*.38:31+i*1.3;
    const x=((start+t*dir*velocity)%2400+2400)%2400-175;
    const y=(deep?855+(seaHeight>3000?(seaHeight-1670)/3:328)*(i-7):196+(i*127%450))-21*sin(.72*t+i*18);
    if(x<view.x-195||x>view.x+view.w+195||y<view.y-180||y>view.y+view.h+180)continue;
    const z=deep?-132-46*layer:reef?-103-22*layer:-165-131*layer,shade=band[(site+i)%4];
    for(let j=0;j<(reef?6:deep?9:11);j++){
     const f=fish[i*11+j],k=t-f.lead,beat=k*(8.8+.27*(j%4))+f.phase;
     const turn=sin(.93*k+phase),yaw=cos(.83*k+phase+.21*f.y);
     const X=x+dir*(f.x*(reef?1.14:1)*(1+.077*turn)+4.9*sin(f.phase+1.5*t)+6.4*sin(.7*k+phase));
     let Y=y+f.y*(reef?1.51:1)*(1+.094*yaw)+13.47*turn+5.1*cos(f.phase+.96*t);
     // The nearest fish peel to either side of a shark or a swimmer.
     // This is visual avoidance only; no target or hit volume is moved.
     let scatter=0;
     for(let n=0;n<s.sharks.length+2;n++){
      const animal=n<2?(n?s.crew:s.captain):s.sharks[n-2];
      const dx=X-animal.x,dy=Y-animal.y,range=n<2?126:192;
      const falloff=smooth(1-(dx*dx+dy*dy)/(range*range));
      scatter+=falloff*Math.tanh((dy+f.y*.5)/32)*(n<2?31:56);
     }
     Y+=scatter;
     const scale=f.scale*(deep?1.38:reef?1.41:1.22-layer*.143);
     stamp.position.set(X,-Y,z+f.z+14*yaw);
     stamp.rotation.set(.27*sin(beat*.43),(dir<0?PI:0)+.24*yaw+.083*sin(beat),
      -.16*cos(.93*k+phase)+.042*sin(beat*.53)-.006*scatter,'YZX');
     stamp.scale.set(scale,scale*(reef?.97:deep?1.13:i%3===0?1.29:.96),scale);
     const tint=deep?0xc7fbf0:reef?(j%3?shade:0xffdf9e):layer===2?0x79b3bf:j%4===2?0xc5d8cf:shade;
     add(body,stamp,null,tint);tail.rotation.y=.76*sin(beat-.72);
     add(tails,tail,stamp.matrix,deep?0x42a9bb:tint);
    }
   }
   finish(minnows,pennants,lights,tails);
  };
 }
 function shrimp(parent){
  const carapace=geometry('prawn',({hull,tri,quad})=>{
   hull([[-7,-4,.6,.6],[-5,-.4,1.83,1.55],[-2,1.26,2.16,1.85],[1.8,1.65,2.98,2.32],[5.65,1.12,2.36,1.96],[7,1.05,.16,.12]],6,
    (j,i)=>[i>2?0xffc384:0xef8050,i%2?0xcf462a:0xec6740,0xffbd88][j]);
   for(const d of [-1,1]){
    quad([3.55,4.97,2*d],[5.83,5.2,2*d],[6.3,2.95,2*d],[3.71,2.39,2*d],0x40233c);
    tri([-7,-3,0],[-11,-1,2*d],[-10,-5,1*d],0xffb155);
    for(let k=0;k<3;k++){
     tri([k*2-1,-.01,1.9*d],[k*2-3,-4,2*d],[k*2,-.12,2*d],0xffac75);
     tri([-6+2*k,-2,1.81*d],[-5+2*k,1.6+k,1.81*d],[-3.97+2*k,1.9+k,1.81*d],0xffedb4);
    }
    tri([6,1,0],[13,5,4*d],[6,2.33,0],0xffe5a1);
    tri([11.8,4.2,3*d],[16,4,6*d],[13,5,4*d],0xffe5a1);
   }
  });
  const shell=instances(parent,'Red prawn swarm',carapace,glaze,9);
  parent.swim=(q,t)=>{
   const phase=.93*t+q.id;
   begin(shell);parent.position.set(q.x,-q.y,0);
   for(let i=0;i<9;i++){
    const a=i*2.4+q.id,r=Math.sqrt(i)*12.23,clock=t*(1.5+.23*(i%3))+a;
    const dart=sin(clock)**7,dir=Math.tanh(4.7*cos(phase-.038*i));
    stamp.position.set(r*cos(a)+3.48*sin(clock),r*.66*sin(a)+2.5*cos(clock)+3.4*dart,9*cos(a*1.44)+1.2*dart);
    stamp.rotation.set(.035*sin(clock),PI*(1-dir)*.5+.23*cos(clock),.22*sin(clock+.9)-.32*dart,'YZX');
    stamp.scale.setScalar(1.05+.17*cos(a));add(shell,stamp);
   }
   finish(shell);
  };
  return parent;
 }
 // Anchors are the actual ledges, picked once by the existing reef
 // generator. A blade remains attached to its stone as the current turns.
 function garden(parent,beds,lights,site){
  const blade=geometry('folded kelp',({quad,tri})=>{
   const points=[[0,0,.094],[-.04,.18,.108],[-.022,.46,.094],[.082,.72,.071],[.117,.86,.055],[.083,1,.003]];
   const left=[0x405151,0x546e64,0x688879,0x95ab8d,0xcdce9f];
   const right=[0x20383c,0x37534e,0x456b61,0x698b75,0x9aaf87];
   let low;
   for(let i=0;i<points.length;i++){
    const [x,y,width]=points[i],bend=y*y*.11;
    const ring=[[x-width,y,bend],[x,y,bend+width*.53],[x+width,y,bend-width*.4]];
    if(low)for(let k=0;k<2;k++)quad(low[k],low[k+1],ring[k+1],ring[k],(k?left:right)[i-1]);
    low=ring;
   }
   tri([-.126,.25,.06],[-.214,.47,.061],[-.027,.365,.068],0x9caf83);
   tri([.058,.55,.092],[.18,.72,.113],[.07,.5,.1],0x7c9787);
  });
  const kelp=instances(parent,'Kelp beds',blade,glaze,5*beds.length);
  const embers=lights.length?instances(parent,'Deep corals',glowShape(),light,lights.length):null;
  const coast=site.kind==='wreck'?[0xf6c780,0xecddad,0xfff8af]:
   site.kind==='ruin'?[0xb1ced5,0xdedfb5,0xe8d48d]:[0xfbdf8b,0xd1ebb5,0x95f7dd];
  const deep=[0xb8d6ff,0xafa4eb,0x8befef];
  return function update(t,cam){
   begin(kelp);
   for(const [x,z,y,size,i]of beds){
    if(x<cam.x-90||x>cam.x+cam.w+90||-y<cam.y-60||-y>cam.y+cam.h+104)continue;
    const phase=sin(x*.019+t*1.21)+.65*cos(t*.8-y*.014),shades=y<-1010?deep:coast;
    for(let j=-2;j<=2;j++){
     const offset=i+j*4.39,scale=size*(.74+.24*cos(offset)),turn=.04*sin(t*2.1+offset);
     stamp.position.set(x+j*2.99,y-1,z+2*j);
     stamp.rotation.set(.12*sin(offset),.47*sin(.76*t+offset),phase*.15-j*.194+turn,'ZYX');
     stamp.scale.set(scale*(.92+.16*sin(offset)),scale,scale);
     add(kelp,stamp,null,shades[abs(i+j)%3]);
    }
   }
   finish(kelp);
   if(!embers)return;
   begin(embers);
   for(const [x,z,y,size,i]of lights){
    if(x<cam.x-90||x>cam.x+cam.w+90||-y<cam.y-92||-y>cam.y+cam.h+116)continue;
    const scale=size*(43+6*sin(.89*t+i));
    stamp.position.set(x,y+size*20,z+8);stamp.rotation.set(0,0,0);stamp.scale.set(scale,scale*.9,1);
    add(embers,stamp,null,i%3?0x5f9482:0xa47962);
   }
   finish(embers);
  };
 }
 // Milky glass bells, pearl-edged lobes and fine trailing filaments.
 // The oral arms trail the contraction and the tips trail the arms.
 function translucentGeometry(key,make){
  if(baked.has(key))return baked.get(key);
  const positions=[],colours=[];
  function tri(a,b,c,r,g=r,h=r){
   const points=[a,b,c],tints=[r,g,h];
   for(let j=0;j<3;j++){
    positions.push(...points[j]);
    const {r,g,b}=colour(tints[j][0]);colours.push(r,g,b,tints[j][1]);
   }
  }
  make(tri);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colours,4));
  baked.set(key,geo);return geo;
 }
 const light=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,
  fog:false,forceSinglePass:true,blending:T.AdditiveBlending});
 function glowShape(){
  return translucentGeometry('soft pool',tri=>{
   const ring=(r,i)=>[r*cos(i*TAU/20),r*sin(i*TAU/20),0];
   const core=[0xffffff,.159],inner=[0xffffff,.068],outer=[0xffffff,0];
   for(let j=0;j<20;j++){
    const a=ring(.49,j),b=ring(.49,j+1),c=ring(1,j),d=ring(1,j+1);
    tri([0,0,0],a,b,core,inner,inner);
    tri(a,b,d,inner,inner,outer);tri(a,d,c,inner,outer,outer);
   }
  });
 }
 function canopy(){
  return translucentGeometry('moon bell',tri=>{
   const rim=[[0,24],[9.8,22.96],[17.65,19.38],[22.27,13.6],[24.71,5.44],[25.87,1.5],[24.86,-2.4]];
   const palette=[[0xffffff,.92],[0xf9ffff,.83],[0xbedbea,.64],[0x83b0cb,.49],[0x618caf,.57],[0xefffff,.92],[0xffffff,.77]];
   function at(i,j){
    const a=TAU*j/24,[r,y]=rim[i];
    return [r*cos(a),y-(j%2)*max(0,i-3)*1.06,r*.79*sin(a)];
   }
   for(let j=0;j<24;j++){
    for(let i=0;i<rim.length-1;i++){
     const a=at(i,j),b=at(i+1,j),c=at(i+1,j+1),d=at(i,j+1);
     let p=palette[i],q=palette[i+1];
     if(j%4===1&&i<5){p=[0xe8fffc,.76];q=[0xcbedff,.66];}
     tri(a,b,c,p,q,q);tri(a,c,d,p,q,p);
    }
    if(j%3===1){
     const a=at(3,j),b=at(3,j+1),k=(j+1)*TAU/24;
     const x=cos(k),z=.79*sin(k);
     tri(a,b,[12*x,21.7,12*z],[0xffffe6,.19],[0xffffe6,.46],[0xffffe6,.85]);
     tri(a,b,[25.5*x,7.1,25.5*z],[0xe0ffef,.36],[0xe0ffef,.76],[0xe0ffef,.52]);
    }
    if(j%2===0){
     const p=at(4,j),q=at(4,j+1);
     tri(p,[q[0],q[1]+1,q[2]],[(p[0]+q[0])*.5,p[1]+4,(p[2]+q[2])*.5],[0xffffff,.95]);
    }
    const top=[0xcde8ff,.43],base=[0xffffff,.95];
    tri([0,14,0],at(6,j),at(6,j+1),top,base,base);
   }
  });
 }
 function jellyfish(parent,seaHeight=0){
  const glow=instances(parent,'Light through the water',glowShape(),light,11);
  const dome=instances(parent,'Bell jellies',canopy(),wash,11);
  const g=new T.BufferGeometry(),count=11*10*11*6;
  const coords=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  const rgba=new T.BufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',coords);g.setAttribute('color',rgba);
  const veil=model(parent,g,wash);veil.name='Trailing arms';veil.frustumCulled=false;
  glow.renderOrder=1;veil.renderOrder=2;dome.renderOrder=3;
  let cursor=0;
  function tip(x,y,z,c,a){
   coords.setXYZ(cursor,x,y,z);rgba.setXYZW(cursor++,c.r,c.g,c.b,a);
  }
  const bodice=[0x9de0cd,0xffb599,0xbcdbdc],arms=[0x67beb0,0xd3876f,0x70b7ba];
  return function update(s,view){
   const t=s.clock;
   begin(glow,dome);cursor=0;
   if((seaHeight>3000||s.site.kind==='harvest')&&view.y+view.h>930)for(let i=0;i<11;i++){
    const u=t*(1.96+.08*(i%3))+i,drift=i%2?-1:1;
    const x=((i*563+230+t*drift*(8+i*.34))%2320+2320)%2320-112;
    const y=1053+i*(seaHeight>3000?(seaHeight-1670)/10:101)+61*sin(u*.25)+8*sin(u);
    if(x<view.x-136||x>view.x+view.w+136||y<view.y-141||y>view.y+view.h+127)continue;
    const k=i%3,z=-89-k*57,a=-drift*.23+.126*sin(u*.41),cc=cos(a),ss=sin(a);
    const size=.674+.187*(i%4),width=size*(1+.163*cos(u)),height=size*(1-.166*cos(u));
    const shade=bodice[k];
    stamp.position.set(x,-y,z);stamp.rotation.set(0,.16*cos(.54*u),a,'ZXY');
    stamp.scale.set(width,height,width);add(dome,stamp,null,shade);
    stamp.position.set(x,-y+2,z-20);stamp.scale.set(79*size,87*size,1);
    add(glow,stamp,null,shade);
    for(let j=0;j<10;j++){
     const silk=j%3!==1,phase=4.19*j+.53*i,length=(silk?63:32)+12*sin(phase);
     const tint=colour(j%3===1?bodice[k]:arms[k]),end=colour(bodice[k]);
     let x0=0,y0=0,z0=0,w0=0;
     for(let step=0;step<=11;step++){
      const f=step/11,b=phase+u-f*4.3;
      const p=width*(4.53*(j-4.5))*(1-.27*f)+size*(6.7*f*sin(b)+2.71*sin(b*1.38)*f);
      const q=-size*(length*f*(1+.111*sin(u-f*3.22))+1.7);
      const X=x+p*cc-q*ss,Y=-y+p*ss+q*cc,Z=z+10*cos(phase)+sin(b)*3;
      const w=size*(silk?(step>9?1.49:.96):2.38+.97*sin(b*3.24));
      if(step>0){
       const c=step>=10?end:tint,alpha=step>9?.82:.74-.16*f;
       tip(x0-w0,y0,z0,c,alpha);tip(x0+w0,y0,z0,c,alpha);tip(X+w,Y,Z,c,alpha);
       tip(x0-w0,y0,z0,c,alpha);tip(X+w,Y,Z,c,alpha);tip(X-w,Y,Z,c,alpha);
      }
      x0=X;y0=Y;z0=Z;w0=w;
     }
    }
   }
   finish(dome,glow);veil.visible=cursor>0;g.setDrawRange(0,cursor);
   coords.needsUpdate=rgba.needsUpdate=true;
  };
 }
 return {pod,leaps,shark,shrimp,shoals,jellyfish,garden,traces};
})();
