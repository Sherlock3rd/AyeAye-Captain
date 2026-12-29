/* Ember-gill · whole 3D fish, sculpted in the game's world units. */
window.DeckGiantModel=function(options){
'use strict';
const {scene,motion,giant}=options;
const T=THREE,V=T.Vector3,{PI,min,max,sin,cos,abs,sqrt}=Math,tau=2*PI;
const clamp=t=>max(0,min(1,t)),ease=t=>(t=clamp(t),t*t*(3-2*t)),mix=(a,b,t)=>a+(b-a)*t;
// Keep the normal game lighting, fog and wound flash. Paint the values between
// them in three washes. Marks live on the hide, so even a flexing tail keeps
// its own engraving as the camera closes in. No post-process or extra pass.
function skin(){
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.035,side:T.DoubleSide});
 material.customProgramCacheKey=()=>'ember-hide-ink-v1';
 material.onBeforeCompile=program=>{
  program.vertexShader='attribute vec3 hidePoint; varying vec3 onHide;\n'+program.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\n onHide=hidePoint;');
  program.fragmentShader='varying vec3 onHide;\n'+program.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 kn = normalize(normal);
   float face = abs(dot(kn, isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition)));
   float key = dot(kn, vec3(-.46,.82,.34));
   vec3 uvw = onHide * vec3(.118,.127,.132);
   float warp = sin(uvw.y + sin(uvw.z)) + .54 * cos(uvw.x - uvw.z * .42);
   float level = key + .054 * warp;
   float shadow = 1. - smoothstep(.01,.065,level);
   float light = smoothstep(.56,.605,level);
   float line = dot(uvw,vec3(2.95,5.94,2.31)) + 1.22 * warp;
   float tooth = smoothstep(.65,.91,sin(line)) * (1.-smoothstep(1.45,3.45,fwidth(line)));
   vec3 litHide = max(vec3(0.),outgoingLight-totalEmissiveRadiance);
   vec3 wash = litHide * (vec3(.78,.83,.83)+light*vec3(.37,.38,.38));
   wash = mix(wash, wash*vec3(.37,.5,.65)+vec3(.003,.006,.009),shadow*.93);
   wash *= 1.-(.075+.21*shadow)*tooth;
   wash += vec3(.013,.022,.024)*smoothstep(.8,.845,level);
   // Broken strokes of copper along the lit edge and ink on the silhouette.
   float ridge = .36 + .038*warp;
   float gold = (1.-smoothstep(.006,.046,abs(face-ridge))) * smoothstep(.04,.68,key) * smoothstep(-1.12,-.29,warp);
   wash = mix(wash,vec3(.8,.55,.275),gold*.81);
   float edge = smoothstep(.102,.238,face);
   wash = mix(vec3(.004,.008,.013),wash,edge);
   outgoingLight = wash+totalEmissiveRadiance;
   #include <opaque_fragment>`);
 };
 return material;
}
const s=motion.state,k=giant.state,base=new T.Group(),fish=new T.Group(),ribs=new T.Group();
base.visible=false;base.name='Ember-gill';scene.add(base);base.add(fish,ribs);
const model=skin(),lit=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
const flexing=[];
 // Merge the static parts by material. No per-scale draw calls.
 function sculpt(parent,build,material=model,bend=false){
  const xyz=[],rgb=[],index=[],p=new V(),ink=new T.Color(),rot=new T.Euler();
  function grid(n,m,paint){
   const start=xyz.length/3;
   for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
    paint(i/n,j/m,p,ink);
    xyz.push(p.x,p.y,p.z);rgb.push(ink.r,ink.g,ink.b);
    if(i<n&&j<m){
     const a=start+i*(m+1)+j,b=a+m+1;
     index.push(a,b,a+1,b,b+1,a+1);
    }
   }
  }
  function bulb(pos,size,c,tilt=[0,0,0],n=8,m=14){
   rot.set(...tilt);
   grid(n,m,(u,v,p,ink)=>{
    const h=PI*(u-.5),a=tau*v;
    p.set(size[0]*cos(h)*cos(a),size[1]*sin(h),size[2]*cos(h)*sin(a)).applyEuler(rot);
    p.x+=pos[0];p.y+=pos[1];p.z+=pos[2];
    if(typeof c==='function')c(u,v,p,ink);else ink.set(c);
   });
  }
  function ridge(list,c,m=9){
   const curve=new T.CatmullRomCurve3(list.map(q=>new V(...q.slice(0,3))));
   const f=new V(),a=new V(0,1,0),b=new V(),pt=new V();
   let radius;
   grid((list.length-1)*5,m,(u,v,p,ink)=>{
    if(!v){
     const t=u*(list.length-1),i=min(list.length-2,Math.floor(t));
     radius=list[i][3]+(list[i+1][3]-list[i][3])*(t-i);
     curve.getPoint(u,pt);curve.getTangent(u,f);
     if(abs(f.dot(a))>.996)a.set(0,0,1);
     b.crossVectors(f,a).normalize();a.crossVectors(b,f).normalize();
    }
    p.copy(pt).addScaledVector(a,radius*cos(tau*v)).addScaledVector(b,radius*sin(tau*v));
    if(typeof c==='function')c(u,v,p,ink);else ink.set(c);
   });
  }
  build({bulb,ridge,grid});
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  if(material===model)g.setAttribute('hidePoint',g.getAttribute('position'));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setIndex(index);g.computeVertexNormals();
  const mesh=new T.Mesh(g,material);parent.add(mesh);if(bend)flex(mesh);return mesh;
 }
// The tail bends around a travelling centreline. Transport the cross
// sections with it, instead of stretching the distance between the lobes.
function flex(mesh){
 const g=mesh.geometry,a=g.getAttribute('position'),n=g.getAttribute('normal');
 const rest=a.clone(),normal=n.clone(),rows=[];
 g.setAttribute('hidePoint',rest);
 for(let i=0;i<a.count;i++){
  const x=rest.getX(i);
  if(x< -151)rows.push([i,Math.min(390,Math.round(-151-x))]);
 }
 if(!rows.length)return;
 a.setUsage(T.DynamicDrawUsage);n.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;
 flexing.push({a,n,rest,normal,rows});
}
const bend=new Float32Array(391*4);
function wag(t,amplitude,arch,steering){
 let x=-151,z=0;
 for(let i=0;i<=390;i++){
  const u=i/390,index=min(7,Math.floor(u*8));
  const trail=steering*mix(k.bend[index],k.bend[index+1],u*8-index);
  const alpha=trail+amplitude*(1-.31*abs(trail))*u*(.91*sin(3.51*t-3.9*u)+.12*sin(7*t-6*u));
  const a=cos(alpha),b=sin(alpha);
  if(i){x-=a;z-=b;}
  bend[i*4]=x+i+151;bend[i*4+1]=z;bend[i*4+2]=a;bend[i*4+3]=b;
 }
 for(const {a,n,rest,normal,rows} of flexing){
  for(const [i,j] of rows){
   const r=j*4,c=bend[r+2],d=bend[r+3],h=rest.getZ(i),l=normal.getX(i),m=normal.getZ(i);
   a.setXYZ(i,rest.getX(i)+bend[r]-h*d,rest.getY(i)+arch*ease(j/175),bend[r+1]+h*c);
   n.setXYZ(i,l*c-m*d,normal.getY(i),l*d+m*c);
  }
  a.needsUpdate=true;n.needsUpdate=true;
 }
}
const deep=0x102032,black=0x0d1421,kelp=0x1b4652,jade=0x397c76,glint=0xaacbbc,
 ivory=0xf1dbaf,gold=0xe5ab5e,bronze=0x985c39,red=0xb13f29,flame=0xfb622c,ink=0x211526;
const C=n=>new T.Color(n),green=C(jade),ocean=C(kelp),pearl=C(ivory),light=C(glint),brass=C(gold);
const knots=[
 [-364,1,1,1,0],[-348,20,31,28,3],[-322,26,33,30,2],[-270,39,47,46,1],
 [-218,61,73,61,0],[-144,83,101,91,0],[-78,101,126,113,0],[0,109,137,121,0],
 [69,113,132,112,0],[113,108,118,94,7],[156,94,96,77,16],[195,71,70,56,23],
 [217,41,50,31,26],[226,16,36,14,26],[228,.5,27,1,26]
];
function section(x){
 let i=1;
 while(i<knots.length-1&&x>knots[i][0])i++;
 const a=knots[i-1],b=knots[i],t=clamp((x-a[0])/(b[0]-a[0]));
 return [mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3],b[3],t),mix(a[4],b[4],t)];
}
// Positive latitude is the blue back, negative is the pale belly.
function shell(x,h,f,lift=0){
 const [w,hi,lo,seam]=section(x);
 const y=h>=0?seam+(hi-seam+lift)*sin(h):-seam*.33+(lo+lift)*sin(h);
 return [x,y,f*(w+lift)*cos(h)];
}
function pigment(x,h,v,c){
 const line=.14+.059*sin(.029*x)+.067*sin(x*.012);
 const cloud=sin(x*.048+h*7+sin(h*6+x*.011));
 c.set(deep).lerp(ocean,.48+.27*cloud).lerp(green,.21+.29*max(0,cos(h*3.5+x*.021)));
 c.lerp(light,.19*max(0,sin(x*.083-13*h))**5);
 if(h<line)c.lerp(pearl,.76*ease((line-h)*2.13));
 if(h<-.48)c.lerp(pearl,.17);
 if(h>.74)c.lerp(C(0x192535),.29);
}
// Both blade edges sweep back. At t=1 they meet in a long curved tip.
function sail(b,front,back,thickness,streak,gild=true){
 const {grid,ridge}=b;
 const at=(t,v,f=1)=>{
  const a=front(t),e=back(t);
  return [mix(a[0],e[0],v),mix(a[1],e[1],v),f*thickness*(1-t)**.72*(.04+.96*sin(PI*v)**.6)];
 };
 for(const f of [-1,1]){
  grid(32,16,(t,v,p,c)=>{
   p.set(...at(t,v,f));
   c.set(deep).lerp(green,.15+.38*sin(8.5*t+1.6*v)**2+.2*sin(37*v+t*4)**6);
   if(v<.11)c.lerp(light,.56);
   if(v>.78)c.lerp(C(streak),.62);
   if(t>.92)c.lerp(pearl,.68);
  });
  for(const v of [.08,.22,.43,.65,.83]){
   ridge(Array.from({length:6},(_,i)=>{
    const t=i/5,h=at(t,v,f);h[2]+=.52*f;
    return [...h,(v<.1?2.7:1.33)*(1-t)+.08];
   }),v<.1&&gild?gold:v===.65?jade:deep,5);
  }
 }
 ridge(Array.from({length:8},(_,i)=>[...at(i/7,0),2.54*(1-i/7)+.16]),black,6);
}
const jaw=new T.Group();fish.add(jaw);jaw.position.set(71,0,0);
const makeSkin=(builder,top,x0,x1)=>{
 for(const f of [-1,1])builder.grid(Math.ceil((x1-x0)/5),24,(u,v,p,c)=>{
  const x=mix(x0,x1,u),h=(top?1:-1)*PI*.5*v;
  p.set(...shell(x,h,f));pigment(x,h,v,c);
 });
};
sculpt(fish,b=>{
 const {bulb,grid,ridge}=b;
 makeSkin(b,true,-364,228);makeSkin(b,false,-364,71);
 // A full, forked tail with a distinct upper lobe and a smaller lower one.
 for(const f of [1,-1]){
  const tall=f>0?169:124,far=f>0?-516:-478;
  sail(b,t=>[-304+(far+304)*t,13*f+f*tall*(1.44*t-.44*t*t)],
   t=>[-390+(far+390)*t*t,2*f+(tall+11)*f*t**.85],15,red);
 }
 sail(b,t=>[-28-158*t+31*sin(PI*t),112+159*(1.6*t-.6*t*t)],
  t=>[-212+26*t+29*sin(PI*t),65+206*t],18,red);
 sail(b,t=>[-230-72*t,52+47*(2*t-t*t)],t=>[-305+3*t+15*sin(PI*t),32+67*t],8,bronze,false);
 sail(b,t=>[-214-89*t,-46-51*(2*t-t*t)],t=>[-316+13*t+17*sin(PI*t),-18-79*t],7,red,false);
 for(const f of [-1,1]){
  // Long hand-tapered countershading, with a narrow gilt seam.
  for(const [offset,width,tone,lift] of [[0,.176,deep,1.1],[.02,.086,glint,1.86],[.13,.018,gold,2.1],[.24,.046,jade,1.11]]){
   grid(76,1,(t,v,p,c)=>{
    const x=mix(-350,18,t),h=.12+.058*sin(x*.028)+offset+(v*2-1)*width*sin(PI*t);
    p.set(...shell(x,h,f,lift));c.set(tone);
   });
  }
  // Scalloped lateral line and the armour of the shoulders.
  for(let i=0;i<13;i++){
   const x=-309+i*20.4,h=.31+.12*sin(i*1.2),r=.48+.58*sin(PI*i/13);
   for(let j=0;j<3;j++){
    const start=h+j*.28;
    grid(13,1,(t,v,p,c)=>{
     const a=sin(PI*t);
     p.set(...shell(x-17*r*a-3*a*v,start+t*.28+.126*a,f,1.63));
     c.set(j===0&&i%2===0?gold:j===1?0x649a96:deep);
    });
   }
   if(i>3)bulb(shell(x-5,.48+.06*sin(i*.8),f,2),[2.9,1.9,2.3],i%3?glint:gold,[0,0,.53],4,7);
  }
 }
},model,true);
// The lower jaw rotates about the hinge just behind the tooth row.
const low=sculpt(jaw,b=>{
 makeSkin(b,false,71,226);
 const {bulb,grid,ridge}=b;
 grid(28,18,(u,v,p,c)=>{
  const x=mix(71,226,u),[w,,,seam]=section(x),f=2*v-1;
  p.set(x,-seam*.33-5*(1-f*f),f*w);c.set(0x441529).lerp(C(red),.65*f*f);
 });
 bulb([152,-4,0],[59,10,45],0x862b2a,[0,0,-.047],12,25);
 for(const f of [-1,1]){
  const gum=Array.from({length:12},(_,i)=>{
   const x=78+13*i,[w,,,seam]=section(x);return [x,-seam*.33-1,f*(w-4),3.1+2.3*sin(i*.28)];
  });
  ridge(gum,0x6e2e31);
  for(let j=0;j<11;j++){
   const x=88+12.61*j,[w,,,seam]=section(x),y=-seam*.33,z=f*(w-5),r=6.27;
   ridge([[x,y-5,z,r],[x-1,y+3,z,r*.83],[x-5,y+12+8*sin(j*.89)**2,z-5*f,.28]],ivory,6);
  }
 }
});low.position.x=-71;
sculpt(fish,b=>{
 const {bulb,ridge,grid}=b;
 grid(30,22,(u,v,p,c)=>{
  const x=mix(68,228,u),[w,,,y]=section(x);
  p.set(x,y+6*sin(PI*v),w*(2*v-1));c.set(0x501d2c).lerp(C(red),(v-.5)**2);
 });
 bulb([77,-4,0],[24,61,107],0x36182b);
 for(const f of [-1,1]){
  const path=pts=>pts.map(([x,y,z,r])=>[x,y,f*z,r]),line=(a,c,m)=>ridge(path(a),c,m);
  const gum=Array.from({length:14},(_,i)=>{
   const x=75+11.6*i,[w,,,seam]=section(x);return [x,seam-1,f*(w-1),4.2+1.4*sin(i*.28)];
  });
  ridge(gum,0x431d2a);
  ridge([[224,29,f*11,6.1],[226,21,f*7,4.7],[227,8,f*.7,.67]],ivory,7);
  for(let j=0;j<13;j++){
   const x=86+11.45*j,[w,,,y]=section(x),z=f*(w+.1),r=6.81,h=16+(j%3?5:16)+4*sin(.91*j);
   ridge([[x,y+4,z,r],[x-.8,y-5,z,r*.84],[x-4.4,y-h,z-2.3*f,.17]],ivory,7);
  }
  // The eye sits high behind the corner of the mouth. The bony brow
  // flows into the plated cheek, with a jet-black break below the rim.
  const gaze=[-f*.51,-f*.23,-.19];
  bulb([116,64,f*90],[35,25,14],deep,gaze,13,24);
  bulb([118,63,f*94],[27,19,13],black,gaze,13,24);
  line([[173,45,84,.38],[151,62,88,6.3],[124,76,91,9],[84,90,91,12],[48,108,80,6],[-4,116,62,.3]],deep,12);
  line([[168,52,82,.31],[145,70,90,2.5],[105,86,93,4],[65,103,88,2.4],[9,123,53,.29]],gold,7);
  line([[158,44,88,.23],[132,44,102,2.9],[103,48,107,3.6],[72,64,105,2.7],[47,92,86,.3]],jade,7);
  line([[169,42,85,.57],[154,34,97,3.62],[116,26,107,4.7],[83,20,112,.3]],deep,7);
  for(let j=0;j<5;j++)bulb([77-j*7,76+6*j,f*(94-4*j)],[2.7,2.7,2.6],j%2?red:gold,[0,0,0],5,7);
  bulb([195,43,66*f],[10,4.5,3.7],black,[-.32*f,-.64*f,.1],7,13);
  for(let j=0;j<4;j++){
   const a=.64+j*.195;
   grid(35,1,(t,v,p,c)=>{
    const x=-94+272*t,h=a+.13*sin(t*6.9+j*.71)+sin(PI*t)*v*(j%2?.013:.086);
    p.set(...shell(x,h,f,1.6));c.set(j===1?gold:j===3?glint:0x13575d);
   });
  }
 }
});
sculpt(fish,({bulb})=>{
 for(const f of [-1,1]){
  const tilt=[-.51*f,-.25*f,-.19];
  bulb([120,63,99*f],[19,12.9,9.5],(u,v,p,c)=>c.set(0xc3471c).lerp(C(0xffc459),sin(u*PI)**2),tilt,11,24);
  bulb([124,63,105*f],[6.6,10.8,4.5],black,tilt,10,14);
  bulb([129,69,107*f],[3.5,3.2,3.6],0xfff1cf,tilt,7,10);
 }
},lit);
// The same scorched colouring spreads around the whole animal.
const sides={};
for(const f of [-1,1]){
 const cover=new T.Group(),open=new T.Group(),flipper=new T.Group();
 fish.add(cover,open,flipper);
 const shade=lit.clone();
 sides[f]={cover,open,flipper,shade};
 sculpt(cover,({grid,ridge,bulb})=>{
  for(let j=0;j<4;j++){
   const plate=(t,u,offset=0)=>{
    const q=sin(PI*t),h=-.41+t*1.461;
    const x=39-j*20-28*u+18*sin(PI*t)-9*sin(2*PI*t);
    return shell(x,h,f,6+10*q+4*sin(PI*u)+offset);
   };
   grid(27,8,(t,u,p,c)=>{
    p.set(...plate(t,u));c.set(deep).lerp(C(0x53696c),.14+.81*(1-u)**2);
    if(u>.77)c.lerp(brass,.58);
   });
   for(const [u,w,col,l] of [[1,3.9,black,.5],[.91,2.3,j===0?ivory:gold,1.76],[.66,1.57,jade,1.36]]){
    ridge(Array.from({length:10},(_,i)=>[...plate(i/9,u,l),.16+w*sin(i*PI/9)]),col,6);
   }
   for(let i=0;i<4;i++)bulb(plate(.24+i*.15,.37,1.38),[2,3.2,2.7],i===3?gold:glint,[0,0,.33],4,7);
  }
 });
 sculpt(open,({ridge,grid})=>{
  for(let j=0;j<4;j++){
   const ray=Array.from({length:9},(_,i)=>[...shell(36-20*j+8*sin(i*.54),-.48+i*.186,f,7),.12+7.4*sin(PI*i/8)]);
   ridge(ray,j===1?0xa22923:0x551b26);
  }
  // A torn rim remains even under the flare.
  grid(34,1,(t,u,p,c)=>{
   const a=tau*t;
   p.set(...shell(cos(a)*(56+6*u),.19+sin(a)*(.68+.07*u),f,5));
   c.set(bronze).lerp(pearl,.2+.2*cos(12*a));
  });
 });
 sculpt(open,({ridge,bulb})=>{
  for(let j=0;j<3;j++){
   const flow=Array.from({length:8},(_,i)=>[...shell(27-21*j+8*sin(.6*i),-.3+i*.17,f,14),.12+4.76*sin(PI*i/7)]);
   ridge(flow,j===1?0xffc367:0xfb6727);
   for(let v=2;v<6;v++)bulb(flow[v],[5,8,5],0xffb345,[0,0,.22],5,6);
  }
 },shade);
 sculpt(flipper,({grid,ridge})=>{
  const at=(t,v,d=0)=>{
   const x=mix(-26,-211,t)-(1-t)*(78-31*sin(t*PI))*v;
   const y=1+56*t+18*sin(PI*t)-27*v*(1-t)+d*(1-t)*sin(PI*v);
   const z=f*(87+t*165+13*sin(PI*v)*(1-t));
   return [x,y,z];
  };
  for(const d of [9,-12]){
   grid(29,15,(t,v,p,c)=>{
    p.set(...at(t,v,d));c.set(deep).lerp(green,.25+.45*v+.24*sin(25*v)**4);
    if(v<.1)c.lerp(light,.65);
    if(v>.84)c.lerp(C(red),.5);
   });
  }
  for(const v of [.008,.17,.36,.55,.75,1]){
   ridge(Array.from({length:8},(_,i)=>[...at(i/7,v,10),.1+(v<.02?5:2.4)*(1-i/7)]),
     v<.02?gold:v===.36?glint:deep,7);
  }
 });
}
// The burnt lamellae lie along the four original gill cuts, across the
// waterline. Dark skin continues between them. Model just the near half
// of the swept volume. No free-standing spherical target.
const organ=lit.clone();
sculpt(ribs,({grid,ridge})=>{
 const {x,y,z}=DeckGiant.wound;
 const char=C(0x742228),core=C(0xff7024);
 const surface=(a,b,proj=0)=>[-(x+proj)*cos(a)*cos(b),DeckGiant.radius(b)*sin(b),z*sin(a)*cos(b)];
 const flow=b=>.19*sin(2.64*b-.23)+.17*b;
 grid(26,62,(u,v,p,c)=>{
  const b=(u-.5)*PI,a=(v-.5)*PI;
  p.set(...surface(a,b));c.set(0x18242e);
  const stripe=.5+.5*cos((a-flow(b))*11.8+PI),strength=sin(PI*v)*sin(PI*u);
  c.lerp(char,.86*strength).lerp(core,stripe*stripe*strength);
 });
 for(let i=0;i<4;i++){
  const a=(i-1.5)*.52;
  for(const [hue,width,d,offset] of [[0x371623,3.52,1.9,-.127],[0xff591e,2.87,2.42,0],[0xffd57a,1.21,3.82,.036]]){
   ridge(Array.from({length:11},(_,j)=>{
    const b=(j/10-.5)*PI*.93,angle=a+flow(b)+offset;
    return [...surface(angle,b,d),.07+width*(.82+.14*sin(j*4.37))*cos(b)];
   }),hue,6);
  }
 }
},organ);
// Contact shadow along the back and forked tail. Samples follow exactly
// the triangulated sea surface, even when only a fin is above the water.
const shadowGeo=new T.BufferGeometry(),cols=24,rows=9,count=(cols+1)*(rows+1);
const shadowPos=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
const shade=new Float32Array(count*4),faces=[];
for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
 const k=i*(rows+1)+j,q=i/cols,u=j/rows;
 shade.set([.001,.014,.023,.75*sin(PI*u)**.8*min(1,4.5*sin(PI*q))],k*4);
 if(i<cols&&j<rows)faces.push(k,k+1,k+rows+1,k+1,k+rows+2,k+rows+1);
}
shadowGeo.setAttribute('position',shadowPos);shadowGeo.setAttribute('color',new T.BufferAttribute(shade,4));shadowGeo.setIndex(faces);
const shadow=new T.Mesh(shadowGeo,new T.MeshBasicMaterial({transparent:true,vertexColors:true,side:T.DoubleSide,depthWrite:false}));
shadow.frustumCulled=false;shadow.renderOrder=2;base.add(shadow);
const sea=(x,z)=>DeckWaves.surface(s,x,z);
function water(p,t){
 const depth=clamp((p.y+443)/286);
 shadow.material.opacity=depth*(1-.64*ease((p.y-34)/215));
 if(!depth)return;
 for(let i=0;i<=cols;i++){
  const x=mix(-480,282,i/cols),r=section(x)[0]*1.29+19;
  const lag=Math.min(390,Math.max(0,Math.round(-151-x)));
  for(let j=0;j<=rows;j++){
   const q=DeckGiant.point(p,x+bend[lag*4],0,bend[lag*4+1]+(j/rows*2-1)*r);
   const X=310+q.x;
   shadowPos.setXYZ(i*(rows+1)+j,X,sea(X,q.z)+1.45,q.z);
  }
 }
 shadowPos.needsUpdate=true;
 const amount=clamp((p.y+214)/140)*(1-ease((p.y-12)/98));
 if(amount<.002)return;
 for(const f of [-1,1])for(let i=0;i<66;i++){
  const x=mix(-336,224,(i+.4)/66),[w,h]=section(x);
  const v=Math.max(0,(DeckWaves.mean-p.y)/h);if(v>1)continue;
  const d=(w*sqrt(1-v*v)+2+5*sin(12*i+t*6))*f;
  const lag=Math.min(390,Math.max(0,Math.round(-151-x)));
  const q=DeckGiant.point(p,x+bend[lag*4],0,bend[lag*4+1]+d);
  const X=q.x+310,y=sea(X,q.z)+2;
  const w1=(3+1.6*sin(3*i+t*5))*amount;
  fx.oval(X,y,q.z,w1,w1*3,w1,i%4?0xbaddd0:0xfff3dc,cos(p.angle),.03,sin(p.angle));
  if(i%5===0)fx.puff(X,y,q.z,38*amount,17*amount,0xb5ece6,.67);
 }
}
const fx=DeckSalvo.effects(scene,'Ember-gill · spray',2060);
const glow=new V();
function plume(q,age,scale=1){
 if(age<0||age>1.42)return;
 fx.splash(310+q.x,q.z,age,47,sea,'solid',scale);
}
function fire(p,f,amount,t){
 if(amount<.01)return;
 const q=DeckGiant.point(p,0,27,118*f);
 for(let i=0;i<21;i++){
  const u=(t*1.59+i*.61)%1;
  const x=310+q.x+cos(i*4.3)*33-u*24,y=q.y+u*84+29*sin(i*2.13),z=q.z+23*cos(i*1.6);
  const w=(1-u)*amount*(3+i%7);
  if(y<DeckWaves.mean)continue;
  fx.oval(x,y,z,w,3.9*w,w,i%2?0xff8721:0xffd969,-.18,1,.05);
  if(i%3===0)fx.puff(x,y,z,62*w/9,56*w/9,0xff6124,.63*amount);
 }
 fx.puff(q.x+310,q.y,q.z,132,132,0xff7518,.71*amount);
}
function sparks(p,t,hot,scale=1){
 if(t<0||t>1.52)return;
 const x=p.x+310,y=p.y,z=p.z;
 if(t<.22){
  const f=1-t/.22;
  fx.puff(x,y,z,124*f*scale,115*f*scale,hot?0xff9225:0xffeab0,.95);
 }
 for(let i=0;i<43;i++){
  const a=i*2.4,h=58+i%10*19,r=28+i%5*17;
  const u=t*scale,dy=u*(h-212*t),w=(2+i%3)*Math.max(0,1-t)*scale;
  if(y+dy<-81)continue;
  fx.oval(x+cos(a)*u*r,y+dy,z+sin(a)*u*r,w,w*2.6,w,hot?(i%4?0xffb832:0xfff1a2):(i%3?gold:0xbeebdf),sin(a+t*12),cos(a+t*6),sin(a));
 }
}
function collision(r){
 if(!r?.hit)return;
 const u=k.elapsed-r.hit.elapsed;
 if(u<0||u>2.03)return;
 const p=DeckTactics.local(s,r.hit);p.y=r.hit.y;
 const f=1-ease((u-.064)/.26);
 if(f>0){
  fx.puff(p.x+310,p.y+14,p.z,279,234,0xffb834,.9*f);
  fx.puff(p.x+310,p.y+14,p.z,130,124,0xfff3be,f);
 }
 sparks(p,u-.055,true,1.61);
 // Aim the water outwards, leaving the central contact legible.
 for(let j=0;j<138;j++){
  const t=u-.011*(j%9);if(t<0)continue;
  const a=j*2.4,dx=cos(a)*(47+j%9*9),dz=(j%2?1:-1)*(90+abs(sin(a))*138);
  const h=106+j%13*21,v=h*t-233*t*t,w=(3+j%5*1.45)*(1-clamp(t/1.53));
  if(v<-13)continue;
  const x=310+p.x+dx*t,y=p.y+v,z=p.z+dz*t;
  fx.oval(x,y,z,w,w*3.75,w,j%5?0xf1fbec:0x79d5cc,dx,h-466*t,dz);
  if(j%7===0)fx.puff(x,y,z,w*7,w*6,0xbfeee4,.61);
 }
 for(const f of [-1,1])plume({...p,z:p.z+f*76},u-.18,1.84);
}
// A continuous, wind-sheared sheet of spindrift. Spray starts at the
// moving water contact and drops back onto the displaced wave, with extra
// bursts from alternating sides of the flexing tail.
function foamTrail(t){
 for(let i=0;i<k.trace.length;i++){
  const pt=k.trace[i],age=t-pt.at;
  const power=pt.strength*ease(age/.41)*(1-ease((age-.39)/3.1));
  if(power<.06)continue;
  const v=DeckTactics.local(s,pt),a=pt.angle-s.heading*DeckTactics.rad;
  const c=cos(a),d=sin(a),salt=pt.at*24;
  for(const f of [-1,1]){
   const spread=f*(72+age*34+12*cos(2*salt));
   const x=310+v.x-d*spread,z=v.z+c*spread,y=sea(x,z)+2.8;
   const r=power*(2.2+sin(salt*23)*.95);
   fx.oval(x,y,z,r,3.2+8.4*power,r,i%3?0xc4e8de:0xf4fbde,c,.025,d);
   if(i%3===0)fx.puff(x,y,z,31*power,16*power,0x9ed8cf,.45);
  }
 }
}
function spray(p,t){
 const w=s.giantWake;
 if(!w||w.strength<.055)return;
 const running=k.phase==='rush'||k.phase==='evade',smash=k.phase==='bite'||k.phase==='impact'||k.lastBite&&t-k.lastBite.at<.47;
 const energy=w.strength;
 for(let j=0;j<104;j++){
  const tail=j>=62,f=j%2?1:-1;
  const u=(t*(tail?1.42:1.92)+j*.6180339)%1;
  const window=tail?.48+.46*sin(3.51*t-2.32)*f:.92;
  const power=energy*window*(smash?1.35:1);
  if(power<.105)continue;
  const x=tail?-344-46*cos(j):189-128*(.5+.5*sin(j*2.68));
  const z=tail?bend[Math.round(-151-x)*4+1]+31*f:f*(98+12*cos(j*5.77));
  const q=DeckGiant.point(p,x-u*(62+(j%7)*11),0,z+u*f*(35+9*(j%6)));
  const X=310+q.x,y=sea(X,q.z)+3;
  const lift=power*(tail?45:running?58:28)*(1+.34*sin(j*3.53));
  const height=lift*4*u*(1-u),r=(1.4+(j%5)*.79)*(1-u)*min(1.6,power);
  const a=-1.2*cos(p.angle)-f*sin(p.angle),b=-1.2*sin(p.angle)+f*cos(p.angle);
  fx.oval(X,y+height,q.z,r,r*(tail?4.7:3.45),r,j%4?0xdafff5:0x7ac8c4,a,(1-2*u)*3.5,b);
  if(j%6===0)fx.puff(X,y+height*.5,q.z,r*11+6,r*6+8,0xd9f9ed,.36*min(1,power));
 }
}
// Sheet of water peeled from the flanks in flight followed by two
// opposing fans of spray. Leave a clear lane down the centre of the shot.
function breach(p,t){
 if(k.phase==='leap'){
  const a=k.time;
  if(a<1.49)for(const f of [-1,1])plume(DeckGiant.point(k.prevPose,-122,0,f*109),a-.23,1.58);
  if(a>.22&&a<DeckGiant.landing){
   for(let i=0;i<97;i++){
    const age=(a*.84+i*.4129)%1,f=i%2?1:-1;
    const q=DeckGiant.point(p,177-(i*177.1%525),-26-51*Math.abs(sin(i*8.6)),f*(38+i*73%68));
    const y=q.y-318*age*age,r=(1.2+i%5*.37)*(1-age);
    if(y<DeckWaves.mean)continue;
    fx.oval(310+q.x-57*age,y,q.z+f*age*66,r,r*(2.8+age*6),r,i%3?0xeafae6:0x77cabc,-.19,-1,.18*f);
   }
  }
 }
 const a=k.landings.at(-1);
 if(!a)return;
 const age=t-a.at;if(age<0||age>4.42)return;
 const q=DeckTactics.local(s,a),dir=(a.heading-s.heading)*DeckTactics.rad+a.course,c=cos(dir),d=sin(dir);
 const local=(x,z)=>({x:q.x+x*c-z*d,z:q.z+z*c+x*d});
 if(age<1.9){
  for(const f of [-1,1]){
   plume(local(92,f*82),age-.04,2.1);plume(local(-160,f*91),age-.21,1.92);
  }
  for(let i=0;i<190;i++){
   const v=age-.022*(i%11);if(v<0)continue;
   const f=i%2?1:-1,dx=148*sin(4.76*i),dz=f*(104+i%11*19),vy=152+i%17*18;
   const height=v*(vy-260*v),radius=(3.8+i%6*1.55)*(1-clamp(v/1.7));
   if(height<0)continue;
   const b=local(-111+166*cos(i*7.3)+dx*v,f*63+dz*v),y=DeckWaves.mean+height;
   fx.oval(310+b.x,y,b.z,radius,radius*3.36,radius,i%4?0xe2fff4:0x8bddd0,dx*c-dz*d,vy-520*v,dz*c+dx*d);
   if(i%4===0)fx.puff(310+b.x,y,b.z,radius*9,radius*6,0xc7f3e9,.5);
  }
 }
 // A broken annulus of aerated white water carried by the wave front.
 const rr=a.r+a.rate*age;
 for(let j=0;j<133;j++){
  const angle=j*tau/133,r=rr+sin(j*3.51+5*t)*14,dx=cos(angle),dz=sin(angle);
  const x=310+q.x+dx*r,z=q.z+dz*r;
  const size=(2.8+2.4*sin(t*5+j*2.45))*(1-ease((age-1.13)/3.25));
  if(size<.55)continue;
  fx.oval(x,sea(x,z)+2,z,size,min(29,size*(3.8+r*.005)),size,j%5?0xe5f6e9:0x78d0bc,-dz,0,dx);
 }
}
// A pair of shot and a visible linked wrap tighten around the tail root.
// Links are model-local, so the restraint follows the roll under the spray.
const bind=new T.Group();bind.name='Chain shot · tail wrap';fish.add(bind);
const iron=new T.MeshStandardMaterial({color:0x3c4549,roughness:.45,metalness:.31}),
      brassLink=new T.MeshStandardMaterial({color:0xc49655,roughness:.5,metalness:.26});
const linkGeom=new T.TorusGeometry(5.4,1.81,6,10),weightGeom=new T.IcosahedronGeometry(12.2,1);
const loopCount=30;
for(let i=0;i<loopCount;i++){
 const u=i/(loopCount-1),a=u*tau*1.6+.45;
 const link=new T.Mesh(i===0||i===loopCount-1?weightGeom:linkGeom,i%3?iron:brassLink);
 link.position.set(-307-47*u,36*cos(a),31*sin(a));
 link.rotation.set(a+PI/2,i%2?PI*.33:0,-.15);
 link.scale.set(1,i===0||i===loopCount-1?1:1.35,1);bind.add(link);
}
function snag(phase,u){
 const caught=phase==='flinch'&&k.response?.kind==='snare';
 bind.visible=caught;if(!caught)return;
 const fade=1-ease((u-.69)/.31),v=ease(u/.26);
 bind.scale.set(1,(1+.22*(1-v))*fade,(1+.24*(1-v))*fade);
 bind.rotation.x=-k.side*(1-v)*1.88;
 for(let n=0;n<bind.children.length;n++)bind.children[n].visible=n<=2+v*loopCount;
}
function draw(){
 base.visible=giant.active();
 fx.begin();
 if(!base.visible){fx.end();return;}
 const p=giant.rig(),phase=k.phase,t=k.elapsed,u=giant.pct(),r=k.run;
 fish.position.set(310+p.x,p.y,p.z);fish.rotation.set(p.bank,-p.angle,p.pitch||0,'YXZ');
 jaw.rotation.z=-.53*p.jaw;
 const broken=r?.hit?t-r.hit.elapsed:-1,blow=broken<0?0:ease((broken-.07)/.27);
 const spent=phase==='roll'?ease(u):r?1:0;
 const response=phase==='flinch'||phase==='bite',cause=response?k.response.phase:null;
 const tail=phase==='tail'?ease((u-.07)/.44):cause==='tail'?1:phase==='dive'&&k.response?.phase==='tail'?1-ease(u/.54):0;
 const sprint=phase==='rush'?1:phase==='turn'?ease(u):cause==='rush'?1-ease(u/.64):phase==='evade'?ease(k.time/.72):0;
 const arch=response?23*sin(PI*u)**2:0;
 const force=phase==='dive'?.79+.45*sin(PI*u)**2:.79+.38*sprint;
 const stun=response?1-.8*sin(PI*u)**2:1;
 wag(t,(1-.81*spent)*force*(1-tail)*stun+.98*blow*(1-ease((broken-.64)/1.7)),
  (51+7*sin(3.5*t))*spent+blow*65*sin(PI*ease((broken-.15)/1.64))+arch,(1-tail)*(1-spent));
 snag(phase,u);
 for(const f of [-1,1]){
  const a=sides[f];
  a.cover.visible=k.wins<2;a.open.visible=!a.cover.visible;
  a.shade.color.setScalar(.29+.13*k.wins+.12*sin(t*5.3));
  // Fold the pectorals back against the belly before they reach the bow.
  const fold=max(spent,phase==='pass'?ease((u-.43)/.34):phase==='turn'?u:phase==='rush'||phase==='evade'||phase==='clear'?1:response?
   (cause==='tail'?.53:1)*(1-ease((u-.28)/.72)):phase==='tail'?.53*tail:0);
  a.flipper.scale.set(1,1,1-.59*fold);
  a.flipper.rotation.x=f*(.33*fold+(1-fold)*(.08*sin(3.26*t+f)+.045*sin(5.25*t)));
  const b=k.hits.findLast(v=>v.kind==='burn'&&v.side*v.direction===-f);
  if(b)fire(p,f,1-ease((t-b.at-.51)/1.36),t);
 }
 ribs.visible=!!r&&spent>.38&&blow<1;
 if(ribs.visible){
  const at=DeckTactics.local(s,r),lift=phase==='roll'?ease((u-.58)/.4):1;
  const g=DeckGiant.point(p,0,0,r.flank*111);
  ribs.position.set(310+mix(g.x,at.x,lift)+blow*32,mix(g.y,r.y,lift),mix(g.z,at.z,lift));
  ribs.scale.set(lift*(1-blow),lift*(1-blow*.66),lift*(1+.17*blow));
  ribs.rotation.y=-(r.heading-s.heading)*DeckTactics.rad;
  organ.color.setScalar(.91+.18*sin(t*6)+(broken>=0?1.2:0));
  glow.set(-25,29,0).applyQuaternion(ribs.quaternion).add(ribs.position);
  fx.puff(glow.x,glow.y,glow.z,113*lift,122*lift,0xff7225,.33+.13*sin(t*6));
 }
 fish.updateMatrixWorld(true);water(p,t);foamTrail(t);spray(p,t);breach(p,t);
 if(broken>.1&&broken<3.7){
  const outer=-r.flank;
  plume(DeckGiant.point(p,32,0,outer*88),broken-.19,1.66);
  plume(DeckGiant.point(p,-158,0,outer*87),broken-.61,1.58);
  plume(DeckGiant.point(p,129,0,0),broken-1.62,1.46);
 }
 const nose=DeckGiant.point(p,214,0,0);
 if(phase==='turn')plume(DeckGiant.point(p,-287,0,-91*sin(3.51*t-2.17)),k.time-.34,1.28);
 if(phase==='dive')plume(nose,k.time-k.diveTime*.76,1.2);
 if(phase==='evade'){
  const leg=k.chase;
  plume(nose,k.evaded-mix(leg.start,leg.end,.49),1.42);
 }
 if(phase==='tail'||cause==='tail'){
  const tip=DeckGiant.point(p,-485,139,0);
  if(phase==='tail')plume(DeckGiant.point(p,-338,0,0),k.time-1.08,1.45);
  if(cause==='tail')plume(DeckGiant.point(p,-374,0,0),k.time-.47,1.57);
  for(let i=0;i<42;i++){
   const v=(i*.618+t*1.42)%1,dist=38*sin(8.23*i),dy=tip.y-v*v*263;
   if(dy<DeckWaves.mean)continue;
   const r=(1-v)*(1.8+i%4);
   fx.oval(310+tip.x+dist-v*46,dy,tip.z+35*cos(i*8.7)+k.side*67*v,r,5*r,r,i%4?0xb1e9eb:0xf7efce,-.27,-1,k.side*.21);
  }
 }
 if(phase==='flinch'&&cause!=='tail')plume(DeckGiant.point(p,cause==='rush'?173:85,0,-k.side*k.direction*61),k.time-.18,1.55);
 if(phase==='stalk')plume(nose,k.time-2.02,1.18);
 if(phase==='rush')plume(nose,k.time-.58,1.39);
 if(phase==='pass')plume(DeckGiant.point(p,68,0,-k.side*k.direction*98),k.time-4.03,1.16);
 if(k.lastBite&&t-k.lastBite.at<1.45){
  const v=k.lastBite,age=t-v.at,p=v.point;
  plume(p,age,2.02);
  for(let i=0;i<42;i++){
   const u=i*2.4,h=130+i%8*25,r=84+i%9*8;
   const y=p.y+age*(h-277*age),w=(2+i%4)*(1-ease(age/1.1));
   if(y<-84)continue;
   fx.oval(310+p.x+age*r*sin(u),y,p.z+v.side*age*(18+r*cos(u)),w,w*3.4,w*.85,
    i%3?0x946038:0xe0b16b,sin(u+age*13),cos(u+age*7),sin(u));
  }
  fx.puff(p.x+310,p.y+49,p.z,173,142,0xffd297,.83*(1-ease(age/.31)));
 }
 if(phase==='roll')for(const f of [-1,1])plume(DeckGiant.point(p,135*f,0,108*r.flank),k.time-1.74-.12*f,1.9);
 if(phase==='dive'||phase==='evade')plume(k.prevPose,k.time-.27,1.6);
 if(phase==='sink')for(const f of [-1,1])plume(DeckGiant.point(p,143*f,0,0),k.time-.27,1.9);
 if(phase==='charge')for(let i=0;i<54;i++){
  const u=(t*.63+i*.356)%1,f=i%2?1:-1;
  const x=310+249+u*(166-136*r.approach),z=f*(115-34*u+19*cos(i*3.12)),y=sea(x,z);
  fx.oval(x,y+2,z,2,47*sin(PI*u),2,i%4?0xa4e3da:0xfffee6,1,0,-f*.14);
 }
 for(const q of k.shots){
  fx.flight(s,q);
  const a=DeckTactics.local(s,q.start),m=1-ease(q.age/.27);
  if(m>0){
   fx.puff(a.x+310,q.y0,a.z,106*m,65*m,0xffce71,m);
   fx.oval(a.x+310,q.y0,a.z+q.side*16,11*m,51*m,12*m,0xfff0b0,0,0,q.side);
  }
  const u=ease(q.age/.69);
  fx.puff(a.x+310-14*u,q.y0+31*u,a.z+q.side*(19+64*u),51+96*u,39+75*u,0xf7ead3,(1-u)*.78);
 }
 for(const event of k.contacts){
  const age=t-event.at;if(age>1.6)continue;
  const q=DeckTactics.local(s,event.point);q.y=event.point.y;
  if(event.kind==='miss'||event.kind==='glance')plume(q,age,.57);
  else sparks(q,age,event.kind==='burn',event.kind==='repel'?.92:.81);
 }
 collision(r);
 fx.end();
}
return {base,fish,jaw,ribs,sides,shadow,bind,fx,draw};
};
