/* Seabirds share the sailing clock. Land colonies belong to a single island,
 * fishing birds to the actual floats, and offshore visitors to a compass track. */
(function(root){
'use strict';
const {sin,cos,PI,abs,min,max,hypot,atan2,floor}=Math,tau=PI*2,rad=PI/180;
const smooth=x=>(x=min(1,max(0,x)),x*x*(3-2*x));
const seed=[.16,2.51,4.18,1.22,5.33,3.43,.81,5.88];
const size=[1.1,.95,1.04,.87,1.15,.91,.82,1];
function presence(s,i){
 const rain=max(s.rain||0,s.giantWeather?.rain||0);
 return smooth(((s.daylight??1)-.09-.022*(i%4))/.24)*
  smooth((.86-(s.roughness||0))/.19)*smooth((.84-rain-.126*(i%5))/.24);
}
// The wrist lags behind the shoulder. Short bursts of flapping are
// interspersed with long glides, even on birds following the same thermal.
function wings(t,i,swift,fold=0,lift=0){
 const a=seed[i],beat=t*(swift?5.4+.16*i:8.7+.39*i)+a*4;
 const burst=smooth((cos(t*(.9+.017*i)+a*2.2)-(swift?.63:-.12))/.53);
 const strength=(1-fold)*max(lift,burst)*(swift?.39:.7);
 return [.19+.05*sin(2*t+a)+strength*sin(beat)+.48*fold,
  -.08+.04*cos(t+a)+strength*1.17*sin(beat-.74)-1.02*fold];
}
// Local x points along the beak. The two panels share their wrist vertices.
// One draw call animates every individual, including during a banked dive.
function model(parent,name,limit,swift=false,visitor=false){
 const T=root.THREE,verts=[],rgb=[],wing=[];
 const parts=visitor?[]:null;
 let part=0;
 const ivory=swift?0xb9c9c9:0xf1e8d3,back=swift?0x465d6c:0x889da3,
       tip=swift?0x233744:0x303d42,edge=swift?0x788e99:0xe1e1d2,gold=swift?0x937760:0xd69b42;
 function tri(a,b,c,tint,panel=0){
  const col=new T.Color(tint);
  for(const p of [a,b,c]){verts.push(...p);rgb.push(col.r,col.g,col.b);wing.push(panel);if(parts)parts.push(part);}
 }
 function quad(a,b,c,d,tint,panel){tri(a,b,c,tint,panel);tri(a,c,d,tint,panel);}
 function spindle(rows,shades){
  let prev;
  for(const [x,y,h,w]of rows){
   const ring=Array.from({length:8},(_,j)=>[x,y+cos(j*PI/4)*h,w*sin(j*PI/4)]);
   if(prev)for(let j=0;j<8;j++){
    const k=(j+1)%8;
    quad(prev[j],prev[k],ring[k],ring[j],shades[min(j,7-j)]);
   }
   prev=ring;
  }
 }
 spindle([[-5,.4,.34,.4],[-2,.1,1.31,1.32],[.8,0,1.5,1.53],[2.61,.12,1.08,1.04],[3.3,.62,.54,.66]],[back,edge,ivory,ivory]);
 const head=swift?back:ivory;
 part=1;
 spindle([[1.72,.75,.53,.61],[2.73,1.12,1.19,1.12],[3.64,1.1,1.08,.99],[4.43,.94,.46,.53]],[head,head,ivory,ivory]);
 spindle([[4,.92,.43,.58],[5.58,.85,.3,.31],[6.09,.49,.04,.03]],[gold,gold,gold,0x985c2c]);
 for(const d of [-1,1]){
  const p=(x,y,z)=>[x,y,d*z];
  if(visitor){
   part=2;
   quad(p(4,.73,.48),p(5.98,.56,.025),p(5.57,.36,.16),p(4,.45,.45),0xc4822e);
   tri(p(4,.45,.45),p(5.57,.36,.16),p(5.57,.36,0),0x90572e);
   part=3;
   // Fold the webbed feet under the tail in flight. At rest the soles
   // share the contact plane at -3.45, directly on the spar.
   for(let j=0;j<5;j++){
    const k=a=>p(-.4+.155*cos(a),-1.06,.69+.16*sin(a));
    const l=a=>p(-.65+.15*cos(a),-3.35,.8+.15*sin(a));
    const a=j*tau/5,b=a+tau/5;
    quad(k(a),k(b),l(b),l(a),j<2?gold:0xa36232);
   }
   tri(p(-.92,-3.45,.79),p(.71,-3.45,.34),p(.6,-3.45,1.24),gold);
   tri(p(-.74,-3.1,.8),p(.71,-3.45,.34),p(.6,-3.45,1.24),gold);
  }
  part=1;
  quad(p(3.2,1.23,1.09),p(3.5,1.48,1.05),p(3.81,1.23,.98),p(3.51,.96,1.06),0x182732);
  part=4;
  tri(p(-2.4,.38,.51),p(-7,.85,2.39),p(-6.6,.95,0),edge);
  tri(p(-2.4,.38,.51),p(-6.6,.95,0),p(-3,.38,0),ivory);
  part=0;
  const w=swift?.76:1,span=swift?18.75:15;
  const a=p(2.26,.66,.67),b=p(-3.53*w,.45,.64),c=p(3.08*w,.85,7.6),e=p(-1.47*w,.73,7.6);
  const f=p(1.04*w,.37,span*.76),g=p(-2.24*w,.36,span*.76),h=p(-4.3,.17,span);
  const ridge=p(.2,1.04,5.15),under=p(-3.76*w,.31,6.36);
  tri(a,c,ridge,edge,d);tri(c,e,ridge,back,d);tri(b,a,ridge,back,d);tri(e,b,ridge,back,d);
  tri(b,e,under,ivory,d);tri(f,g,e,edge,d);tri(c,f,e,back,d);
  tri(e,g,p(-3.3*w,.13,span*.72),ivory,d);tri(under,e,p(-3.3*w,.13,span*.72),edge,d);
  tri(f,h,g,tip,d);tri(g,h,p(-3.29,.29,span*.88),tip,d);
  tri(g,p(-3.29,.29,span*.88),p(-3.32,.18,span*.79),edge,d);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 geometry.setAttribute('panel',new T.Float32BufferAttribute(wing,1));
 const pose=new T.InstancedBufferAttribute(new Float32Array(limit*4),4).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('wingPose',pose);
 const gesture=visitor&&new T.InstancedBufferAttribute(new Float32Array(limit*4),4).setUsage(T.DynamicDrawUsage);
 if(visitor){
  geometry.setAttribute('part',new T.Float32BufferAttribute(parts,1));
  geometry.setAttribute('gesture',gesture);
 }
 const material=new T.ShaderMaterial({
  defines:visitor?{SHIP_GULL:1}:{},
  uniforms:{day:{value:1}},vertexColors:true,side:T.DoubleSide,transparent:true,forceSinglePass:true,
  vertexShader:`
   attribute float panel;
   attribute vec4 wingPose;
   #ifdef SHIP_GULL
    attribute vec4 gesture;
    attribute float part;
    vec2 swivel(vec2 p,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*p;}
   #endif
   varying vec4 plumage;
   uniform float day;
   void main(){
    vec3 p=position;
    float light=1.;
    if(panel!=0.){
     float span=abs(p.z);
     float inner=min(span,7.6),outer=max(0.,span-7.6);
     float a=wingPose.x,b=wingPose.y;
     p.y+=inner*sin(a)+outer*sin(b);
     p.z=panel*(inner*cos(a)+outer*cos(b));
     #ifdef SHIP_GULL
      // Draw the primaries back over the tail as the elbows settle.
      float u=clamp((span-.62)/14.38,0.,1.);
      vec3 folded=vec3(.14+position.x*(.69-.51*u)-6.1*u,
       .12+.72*u+.26*position.x*(1.-u),
       panel*(1.08+.87*sin(u*3.14159)-.5*u));
      p=mix(p,folded,wingPose.z);
     #else
      p.z*=1.-.44*wingPose.z;
      p.x-=span*.54*wingPose.z;
     #endif
     light=.94+.13*cos(a+panel*.68);
    }
    #ifdef SHIP_GULL
     if(part==1.||part==2.){
      if(part==2.)p.xy=vec2(4.,.7)+swivel(p.xy-vec2(4.,.7),-gesture.z);
      p.y+=wingPose.z*.78;
      p.xy=vec2(1.79,.7)+swivel(p.xy-vec2(1.79,.7),gesture.y);
      p.xz=vec2(1.79,0.)+swivel(p.xz-vec2(1.79,0.),gesture.x);
     }
     if(part==3.)p.xy=vec2(-.4,-1.06)+swivel(p.xy-vec2(-.4,-1.06),-1.38*(1.-gesture.w));
     if(part==4.)p.y+=wingPose.z*.33;
    #endif
    plumage=vec4(color*light*mix(vec3(.25,.37,.55),vec3(1.),day),wingPose.w);
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec4 plumage;
   void main(){
    if(plumage.a<.012)discard;
    gl_FragColor=plumage;
    #include <colorspace_fragment>
   }`
 });
 const mesh=new T.InstancedMesh(geometry,material,limit),pivot=new T.Object3D();
 mesh.name=name;mesh.frustumCulled=false;mesh.count=0;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
 parent.add(mesh);
 function start(){mesh.count=0;}
 function put(s,i,x,y,z,yaw,pitch,bank,opacity,fold=0,lift=0,action){
  const alpha=presence(s,i)*opacity;
  if(alpha<=.012)return;
  const [arm,wrist]=action?action.angles:wings(s.time,i,swift,fold,lift);
  if(gesture)gesture.setXYZW(mesh.count,action.turn,action.nod,action.call,action.feet);
  pivot.position.set(x,y,z);pivot.scale.setScalar(action?action.scale:size[i]);
  pivot.rotation.set(bank,yaw,pitch,'YZX');pivot.updateMatrix();
  pose.setXYZW(mesh.count,arm,wrist,fold,alpha);mesh.setMatrixAt(mesh.count++,pivot.matrix);
 }
 function end(s){
  mesh.visible=mesh.count>0;
  if(!mesh.visible)return;
  material.uniforms.day.value=s.daylight??1;
  if(gesture)gesture.needsUpdate=true;
  pose.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
 }
 return {mesh,start,put,end};
}

// Stay in the original island's coordinate frame, including Iron Bay's
// half turn. One colony per landmark, with uneven paths and climb rates.
function roost(parent,anchor,phase,port=false){
 const flock=model(parent,port?'Harbour gulls':'Circling gulls',port?4:8);
 const [x,y,z]=anchor;
 parent.userData.birds=flock.mesh;
 parent.userData.fly=s=>{
  flock.start();
  for(let i=0;i<(port?4:8);i++){
   const u=seed[i]+phase,t=s.time,a=u+t*(.29+.028*i)+.17*sin(.53*t+u);
   const r=(port?145:99)+42*sin(u*3)+18*sin(.47*t+u),side=port&&i%2?-1:1;
   const rise=.5-.5*cos(.48*t+u*3);
   // One lower circuit crosses open water at the mouth of the harbour.
   // Both outer piers can be outside a narrow view from a ship at anchor.
   const mouth=port&&i===0;
   const dx=(mouth?150:port?side*465:0)+r*cos(a);
   const dz=(mouth?610:0)+(port?1.18:.84)*r*sin(a);
   const h=mouth?48+rise*68:(port?85:138)+i%3*19+rise*(port?86:51);
   flock.put(s,i,x+dx,y+h,z+dz,atan2(-(port?1.18:.84)*cos(a),-sin(a)),
    .16*sin(.48*t+u*3),.25+.13*cos(a*2),1);
  }
  flock.end(s);
 };
 parent.userData.fly({time:0});
}
// The first two birds take turns following the real landing of a silver
// fish. Select the closest pass in time; its influence is zero at the seam.
function foraging(t,i){
 const fish=root.DeckFishLeaps,cycle=fish.period*3;
 if(i<2){
  const id=i*2,at=i*fish.period+fish.landing(id)+.28;
  const age=t-at-cycle*floor((t-at)/cycle+.5);
  const target=fish.sample(id,t-age),side=i?1:-1;
  const a=age*tau/cycle,near=smooth(1-abs(age)/4.2),h=smooth(abs(age)/(age<0?2.05:1.92));
  const x=side*(264-139*cos(a)-68*sin(a))+(target.endX-side*125)*near;
  const z=96-72*cos(a)+156*sin(a)+(target.endZ-24)*near;
  const fold=smooth((age+1.32)/.68)*smooth((.42-age)/.54);
  return {x,z,h:2.25+h*(99+i*15+13*sin(a)),fold,
   lift:smooth(age/.43)*smooth((2.12-age)/.9),age,target};
 }
 const a=seed[i]+t*(.24+.012*i),r=398+29*sin(t*.51+seed[i]);
 return {x:r*cos(a)+22*sin(.63*t),z:99+r*.39*sin(a),
  h:39+19*i+16*cos(a*1.4+seed[i]),fold:0,lift:0};
}
// Convert a route-local point through the very same transform used by the
// floats. Orient the beak along the tangent, banking into the curve.
function fishBird(s,site,i){
 const q=foraging(s.time,i),a=foraging(s.time-.04,i),b=foraging(s.time+.04,i);
 const dx=b.x-a.x,dz=b.z-a.z,theta=site.rotation.y,c=cos(theta),v=sin(theta);
 const x=site.position.x+q.x*c+q.z*v,z=site.position.z+q.z*c-q.x*v;
 const pitch=atan2(b.h-a.h,hypot(dx,dz))-.44*(1-smooth(q.h/20));
 const yaw=theta-atan2(dz,dx);
 const bank=(i===1?-.32:.31)*(1-q.fold)*smooth(q.h/32);
 if(q.target&&q.age>=0&&q.age<.4){
  q.splash={x:site.position.x+q.target.endX*c+q.target.endZ*v,
   z:site.position.z+q.target.endZ*c-q.target.endX*v};
 }
 return {...q,x,z,pitch,yaw,bank};
}
// Hold a world-space course for a single pass. Turning the wheel cannot
// rotate the birds along with the ship. Leave quiet water between passes.
function crossing(){
 let origin;
 return function(s){
  if(!origin||s.time<origin.time||s.time-origin.time>=39){
   origin={north:s.north,east:s.east,heading:s.heading,time:s.time,
    speed:max(51,min(106,s.speed*root.DeckMotion.UNITS_PER_KNOT))};
  }
  const t=s.time-origin.time;
  if(t>15)return [];
  const side=floor(origin.time/39)%2?1:-1;
  return [0,1].map(i=>{
   const u=t-.83*i,phase=.63*t+2.7*i,dx=origin.speed*.83+9*cos(phase),dz=side*(-10+13*cos(phase));
   const pos=root.DeckTactics.offset(origin,u*origin.speed*.83+214+14*sin(phase),side*(356-10*u+21*sin(phase)+i*31));
   const {x,z}=root.DeckTactics.local(s,pos);
   return {x:310+x,z,h:35+12*cos(phase)+i*12,
    yaw:(s.heading-origin.heading)*rad-atan2(dz,dx),pitch:-.11*sin(phase),
    bank:-side*.24*sin(phase+.38),alpha:smooth(u/1.6)*smooth((14-u)/2)};
  });
 };
}

// Fade just before an overlap instead of changing the course when the
// camera or a speech balloon moves. The default orthographic rig has a
// constant pixel scale across the whole viewport.
function guard(s,camera,w,h,boxes){
 const p=new root.THREE.Vector3(),scale=w*camera.zoom/(camera.right-camera.left);
 const project=(x,y,z)=>{
  p.set(x,y,z).project(camera);
  return {x:(1+p.x)*w/2,y:(1-p.y)*h/2};
 };
 const small=s.shipId==='cutter2',length=small?101:246*(s.shipScale?.[0]||1);
 const beam=small?51:89*(s.shipScale?.[2]||1);
 const zones=[];
 function reserve(x1,y1,x2,y2,r){
  const a=project(x1,y1,0),b=project(x2,y2,0),dx=b.x-a.x,dy=b.y-a.y;
  zones.push({...a,dx,dy,len:max(.01,dx*dx+dy*dy),r:r*scale});
 }
 reserve(310-length+35,-32,310+length-35,-32,beam*.69);
 if(!small&&!s.docked)for(const x of [163,286,429])reserve(x,6,x,x===286?202:153,40);
 return (x,y,z)=>{
  const hull=hypot(max(0,abs(x-310)-length),z);
  let alpha=smooth((hull-beam)/55);
  if(!alpha)return 0;
  const q=project(x,y,z),margin=19*scale;
  for(const a of zones){
   const u=q.x-a.x,v=q.y-a.y,k=max(0,min(1,(u*a.dx+v*a.dy)/a.len));
   alpha=min(alpha,smooth((hypot(u-a.dx*k,v-a.dy*k)-a.r-margin)/(38*scale)));
  }
  for(const b of boxes){
   const gap=max(b.x-q.x,q.x-b.x-b.width,b.y-q.y,q.y-b.y-b.height);
   alpha=min(alpha,smooth((gap-margin)/max(16,scale*22)));
  }
  return alpha;
 };
}
function create(scene){
 const fish=model(scene,'Fishing gulls',5),sea=model(scene,'Ocean gliders',2,true);
 const water=new root.THREE.Group();water.name='Seabird shadows and spray';scene.add(water);
 const pass=crossing(),wash=root.DeckMarine.traces(water,5);
 const v=new root.THREE.Vector3();
 function draw(s,allowed,sites,islands,camera,w,h,speech,marker){
  fish.start();sea.start();wash.start();
  const active=allowed&&presence(s,0)>.01;
  const boxes=speech.map(q=>q.box);
  if(active&&marker&&!marker.hidden)boxes.push(marker.getBoundingClientRect());
  const clear=active&&guard(s,camera,w,h,boxes);
  let offshore=1;
  for(const {g,plants,island} of islands){
   const mesh=plants?.userData.birds;
   if(!mesh||!g.visible)continue;
   const distance=hypot(g.position.x-310,g.position.z);
   const limit=island.port?1900:2060;
   mesh.visible=active&&mesh.count>0&&distance<limit+850;
   if(!mesh.visible)continue;
   const opacity=smooth((limit+850-distance)/850);
   offshore=min(offshore,1-opacity);
   mesh.updateWorldMatrix(true,false);
   const pose=mesh.geometry.attributes.wingPose;
   for(let i=0;i<mesh.count;i++){
    v.fromArray(mesh.instanceMatrix.array,i*16+12).applyMatrix4(mesh.matrixWorld);
    pose.setW(i,pose.getW(i)*opacity*clear(v.x,v.y,v.z));
   }
  }
  if(active&&!s.docked){
   const surface=(x,z)=>root.DeckWaves.surface(s,x,z);
   function fly(flock,i,q,opacity){
    const {x,z,yaw,h:height}=q;
    const seaLevel=root.DeckWaves.mean;
    const y=seaLevel+height+(height<80?(surface(x,z)-seaLevel)*smooth((80-height)/38):0);
    const alpha=opacity*clear(x,y,z),strength=presence(s,i)*alpha;
    flock.put(s,i,x,y,z,yaw,q.pitch,q.bank,alpha,q.fold,q.lift);
    if(height<76&&strength>.02)wash.birdShade(surface,x,z,yaw,height,strength*size[i],q.fold||0);
    if(q.splash&&strength>.42)wash.splash(surface,q.splash.x,q.splash.z,yaw,q.age/.4,.30*q.target.size,true,i);
   }
   let site,nearest=1700;
   for(const g of sites.values())if(g.visible&&g.leaps){
    const d=hypot(g.position.x-310,g.position.z);
    if(d<nearest){site=g;nearest=d;}
   }
   if(site){
    const alpha=smooth((1700-nearest)/690);
    offshore*=1-alpha;
    for(let i=0;i<5;i++)fly(fish,i,fishBird(s,site,i),alpha);
   }
   const weight=offshore*smooth((s.speed-1)/4);
   if(weight>.01)pass(s).forEach((q,i)=>fly(sea,i,q,q.alpha*weight));
  }
  fish.end(s);sea.end(s);wash.end();
 }
 return {draw,fish:fish.mesh,sea:sea.mesh,water};
}
function visitors(parent){
 const group=model(parent,'Gulls aboard',2,false,true);
 // Only the ship and its crew receive pointer hits.
 group.mesh.raycast=()=>{};
 return group;
}
const api={presence,wings,foraging,fishBird,crossing,roost,guard,create,visitors};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckSeabirds=api;
})(typeof window==='undefined'?globalThis:window);
