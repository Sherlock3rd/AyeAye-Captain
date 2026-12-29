/* A second orthographic camera on the existing renderer. The side-on
 * controls stay planar. The reef, swimmers and wildlife remain 3D. */
window.DeckDiveWorld=function(renderer){
 'use strict';
 const T=THREE,D=DeckDive,{group,batch}=StackShip,F=DeckDiveFigures;
 const {min,max,sin,cos,round,abs}=Math,clip=t=>max(0,min(1,t));
 const smooth=t=>{t=clip(t);return t*t*(3-2*t);},mix=(a,b,t)=>a+(b-a)*t;
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,3000);
 const sky=new T.HemisphereLight(0xfff5d6,0x75a9ab,1.43),sun=new T.DirectionalLight(0xffe6ac,2.49);
 const rim=new T.DirectionalLight(0x86e6ee,1.45);
 sun.position.set(-360,580,376);rim.position.set(120,269,-316);const fill=new T.DirectionalLight(0xffefdb,1.28);
 fill.position.set(183,112,435);scene.add(sky,sun,rim,fill);
 scene.fog=new T.Fog(0x134958,866,1720);
 const cameraAngle=.075;
 camera.rotation.x=-cameraAngle;
 const fauna=group(scene),sharks=[F.shark(fauna,0),F.shark(fauna,1)];
 let keel,compact;
 const shoals=[],crew=[],treasures=new Map();
 for(let i=0;i<7;i++){
  const school=group(fauna),dark=i%2===1;
  batch(school,p=>{
   for(let j=0;j<11;j++){
    const x=sin(72*j+i)*87+j*5,y=cos(57*j)*31,z=sin(34*j)*36;
    const k=1+.34*cos(j+i);
    p(x,z,y,14*k,4,6*k,dark?'#184452':'#9cc3ac');
    p(x+k*1.4,z,y,15*k,4,2*k,dark?'#20525b':'#ede3a1');
    p(x-8*k,z,y+1,3*k,3,3*k,dark?'#123546':'#608675');
    p(x-11*k,z,y-1,3*k,3,8*k,dark?'#173549':'#c18b47');
    p(x+5*k,z+2,y+3*k,1.8,1.2,1.8,'#172736');
   }
  });
  shoals.push(school);
 }
 // At depth the shoals give way to drifting bell jellies. Each skirt
 // contracts before the body rises, with a delayed sway in the streamers.
 const jellies=[];
 function medusae(){
  if(jellies.length)return;
  for(let i=0;i<11;i++){
   const root=group(fauna),bell=group(root),legs=group(root),blue=i%3!==1;
   const c=blue?['#297b94','#3b9d9f','#65ddd0','#bdf8e5']:['#93569b','#cb6eb4','#e290db','#ffeadd'];
   batch(bell,p=>{
    for(let j=-6;j<=6;j++){
     const h=4*Math.round(Math.sqrt(42-j*j));
     p(4*j,0,0,4.2,20,h,c[0]);p(4*j,9,h*.36,4.3,6,h*.6,c[1]);
     p(4*j,10,h,4.4,7,4,c[2]);p(4*j,13,0,4.3,4,5,c[j%2?2:3]);
     if(j%3===0)p(4*j,13,h*.49,3,3,3,c[3]);
    }
   });
   batch(legs,p=>{
    for(let j=-3;j<=3;j++){
     const n=8+Math.floor(6*abs(sin(j*42+i)));
     for(let k=0;k<n;k++)p(6*j+sin(.54*k+j)*4,j,-4*k-3,2.65,2,4.4,c[k===n-1?3:k%4?0:1]);
    }
   });
   jellies.push({root,bell,legs});
  }
 }
 const target=new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:true,stencilBuffer:false});
 target.texture.generateMipmaps=false;
 const stage=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
 const uniforms={map:{value:target.texture},extent:{value:new T.Vector2(1,1)},view:{value:new T.Vector4()},
  divers:{value:new T.Vector4()},trench:{value:0},
  surface:{value:0},time:{value:0},mixing:{value:0},opacity:{value:1}};
 const post=new T.ShaderMaterial({
  uniforms,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
   uniform sampler2D map;
   uniform vec2 extent;
   uniform vec4 view,divers;
   uniform float trench;
   uniform float surface,time,mixing,opacity;
   varying vec2 v;
   void main(){
    vec2 cell=(floor(v*extent)+.5)/extent;
    float x=cell.x*view.z+view.x;
    float ripple=sin(x*.021+time*3.)*1.65+sin(x*.059-time*2.)*.95;
    float edge=(1.-cell.y)*view.w-surface;
    if(mixing>.5&&edge<ripple)discard;
    float y=max(0.,edge)+view.y;
    vec2 uv=vec2(cell.x,1.-max(0.,edge)/view.w);
    vec4 plank=texture2D(map,uv);
    float depth=clamp(y/1000.,0.,1.);
    float ray=x+.35*y+9.*sin(time*.52+x*.015);
    float ray1=.5+.5*sin(ray*.014+sin(ray*.036)+time*.34);
    float ray2=.5+.5*sin(.064*ray-.32*time+sin(ray*.12));
    float shafts=floor(10.*ray1*ray1*(.29+.62*ray2))/9.;
    float scatter=(1.-depth)*(1.-depth);
    float surfaceLight=exp(-max(0.,y)/137.);
    vec3 far=mix(vec3(.012,.237,.284),vec3(.001,.027,.050),depth);
    far+=vec3(.026,.180,.119)*surfaceLight;
    vec3 col=mix(far,plank.rgb,plank.a);
    vec3 tint=mix(vec3(.95,.99,.97),vec3(.76,.88,.91),depth);
    col*=tint;
    col+=vec3(.001,.008,.014)*plank.a;
    col+=vec3(.065,.128,.086)*shafts*(.22+scatter)*(.97-.55*plank.a);
    // Sunlight on sand and timber moves in small, discrete bands.
    float d=sin(.066*x+.036*y+time*1.33)+.7*sin(.13*y+.037*x-time*.53)+.85*sin(.096*x-.071*y+.84*time);
    float glint=smoothstep(1.95,2.47,d);
    col+=glint*(.17+.48*scatter)*(col*vec3(.33,.62,.46)+vec3(.012,.043,.034));
    if(trench>.5){
      float dark=smoothstep(785.,1800.,y);
      float pool=exp(-distance(vec2(x,y),divers.xy)/154.)+.55*exp(-distance(vec2(x,y),divers.zw)/105.);
      float lantern=sin(y*.022+.3*time+sin(x*.01))*sin(x*.02-time*.37);
      vec3 tintDeep=mix(vec3(.026,.16,.21),vec3(.058,.045,.16),smoothstep(1150.,2100.,y));
      col=mix(col,col*vec3(.66,.68,.91)+tintDeep*(.17+.12*lantern),dark);
      col+=dark*pool*(col*vec3(.65,.81,.76)+vec3(.017,.075,.062));
    }
    if(y<60.){
      float wave=sin(x*.052+time*1.26)+sin(y*.51+x*.076+time*.64)+sin(x*.018-y*.29);
      col+=step(1.63,wave)*(1.-y/60.)*vec3(.14,.29,.21);
    }
    if(mixing>.5&&edge-ripple<3.)col=mix(col,vec3(.67,.92,.75),.8);
    col*=1.-.18*dot(cell-.5,cell-.5);
    gl_FragColor=vec4(col,opacity);
    #include <colorspace_fragment>
   }`
 });
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),post);quad.frustumCulled=false;stage.add(quad);
 let places=null,session=null,location=null;
 const cabins=new Map();
 // A hatch on the oak hull and bronze seals on the three stone pedestals.
 function entrance(parent,q,wreck){
  const obj=group(parent);obj.position.set(q.x,-q.y,-34);
  batch(obj,p=>{
   if(wreck){
    p(0,-13,-40,88,22,84,'#1d191f');
    for(const a of [-1,1]){
     p(a*45,-6,-42,10,18,90,'#754326');p(a*43,4,-40,3,4,84,'#ddaa56');
     p(0,-4,a*41-4,98,15,9,'#a26137');
     for(const b of [-1,1])p(42*a,6,41*b-3,6,3,6,'#ffd687');
    }
    for(let i=0;i<7;i++)p(i*5-16,-8,-36,4,5,47,'#164657');
    for(const a of [-1,1])p(16*a,0,-40,4,5,60,'#a46b39');
    for(let i=0;i<5;i++)p(0,3,-39+i*13,36,5,4,'#e7b96d');
   }else{
    p(0,-16,-28,84,41,53,'#485f60');p(0,-16,-27,92,47,7,'#afa581');
    p(0,-16,23,94,47,6,'#dbbe86');
    for(let i=0;i<32;i++){
     const a=i*Math.PI/16,x=cos(a),y=sin(a);
     p(x*26,7,y*26-5,10,9,10,'#182c33');
     p(x*26,13,y*26-3,7,5,7,i%4?'#b97935':'#ffe59d');
     p(x*15,15,y*15-3,6,6,6,i%2?'#59bfb0':'#b7fff2');
    }
    for(let i=-6;i<=6;i++)p(0,18,i*1.6,2+(6-Math.abs(i))*2.1,5,2,'#fff4ab');
   }
  });
  return obj;
 }
 function release(root){
  if(!root)return;
  root.traverse(m=>{if(m.isInstancedMesh)m.dispose();});
  root.removeFromParent();
 }
 function prepare(s){
  if(session===s.nodes)return;
  session=s.nodes;
  if(compact!==(s.shipId==='cutter2')){
   compact=s.shipId==='cutter2';release(keel);keel=DeckDiveReef.underside(scene,compact);
  }
  if(location!==s.site.id){
   location=s.site.id;
   release(places);places=group(scene);treasures.clear();
   DeckDiveReef.build(places,s.site,s.springs);
   if(s.gates.length)for(const q of s.gates)treasures.set(q.id,entrance(places,q,s.site.kind==='wreck'));
   else for(const q of D.deposits(s.site))treasures.set(q.id,F.loot(places,q));
  }
  for(const model of treasures.values())model.visible=false;
  for(const [i,p]of [s.captain,s.crew].entries()){
   if(crew[i]?.id!==p.id){release(crew[i]?.root);crew[i]=F.swimmer(scene,p.id);}
  }
 }
 function paint(s,cam,w,h,ship,water){
  prepare(s);
  const {x,y,scale}=cam,t=s.clock,trans=!!ship,down=s.phase==='enter',u=D.immersion(s);
  const pixel=max(1.1,min(2.65,min(w,h)/485),w/1050,h/735);
  const rw=round(w/pixel),rh=round(h/pixel);
  if(target.width!==rw||target.height!==rh)target.setSize(rw,rh);
  const depth=820;
  camera.left=-cam.w/2;camera.right=cam.w/2;camera.top=cam.h*.5*cos(cameraAngle);camera.bottom=-camera.top;
  camera.position.set(x+cam.w*.5,-y-cam.h*.5+depth*Math.tan(cameraAngle),depth);
  camera.updateProjectionMatrix();
  // Express the three projected deck axes in the side camera's coordinates.
  // Compensate for its tilt so a voxel shared by the two timber meshes lands
  // on the same pixel, even on a smaller ship or after a camera rotation.
  const rig=s.shipId==='brig8'?[.76,.9,.85]:[1,1,1],z=-85,slope=Math.tan(cameraAngle);
  const ratio=trans?Math.hypot(...ship.axes[0])/scale:1;
  const [ax,ay,az]=trans?ship.axes.map(v=>v.map(n=>n/scale)):[[rig[0],0],[0,-rig[1]],[0,slope*rig[2]]];
  const ox=trans?x+ship.x/scale:D.surface.x-22*rig[0];
  const oy=trans?-y-(ship.top-water)/scale:0;
  keel.matrixAutoUpdate=false;
  keel.matrix.set(
    ax[0],ay[0],az[0],ox,
    -ax[1],-ay[1],-az[1]+slope*rig[2],oy+slope*z,
    0,0,rig[2],z,
    0,0,0,1);
  keel.matrixWorldNeedsUpdate=true;
  const inside=s.area==='cabin';
  places.visible=keel.visible=!inside;fauna.visible=s.area==='sea';
  if(inside&&!cabins.has(s.room)){
   const root=group(scene);
   cabins.set(s.room,{root,art:DeckDiveCabin(root,s.room,D.fixtures(s.room))});
  }
  for(const [room,cabin] of cabins){
   cabin.root.visible=room===s.room;
   if(cabin.root.visible)cabin.art.update(s);
  }
  for(const q of s.gates.length?s.gates:s.nodes){
   const n=treasures.get(q.id);n.visible=!q.taken;
   if(q.kind==='school'){n.position.set(q.x,-q.y,0);n.scale.x=cos(.93*t+q.id)>0?1:-1;n.rotation.z=.09*sin(t*3+q.id);}
   if(q.kind==='crate'&&q.y<710){n.rotation.z=.047*sin(1.9*t+q.id);n.position.y=-q.y+1.8*sin(2*t+q.id);}
  }
  for(let i=0;i<2;i++){
   const actor=crew[i],p=i?s.crew:s.captain,tip=D.entryTime(i),obj=actor.root;
   obj.visible=!trans||!down||u>=tip;
   if(!obj.visible)continue;
   const k=trans?smooth((u-(down?tip:.50))/(down?.36:.235)):1;
   const line=trans?ship.at[i]/scale+x:0,bob=sin(t*2.9+i*2.4)*2.2;
   // The water mask slides down as the deck camera takes over. Keep the
   // swimmer in screen space under the same head, even during this wipe.
   const emerge=D.surfacing(s,i);
   const immersion=down?4:ratio*(16-17*emerge);
   obj.position.set(mix(line,p.x,k),-mix(y+immersion,p.y+bob,k),i?11:29);
   obj.scale.setScalar(mix(ratio,(i?3.22:3.63)*(p.dash>0?1.035:1),k));
   actor.pose(p,t,i,down?0:1-k);
  }
  for(const [i,h]of s.sharks.entries())sharks[i].pose(h,t);
  if(s.site.kind==='harvest'&&y+cam.h>930)medusae();
  for(const [i,{root,bell,legs}]of jellies.entries()){
   const u=t*(1.96+.08*(i%3))+i,drift=i%2?-1:1;
   const x0=((i*563+230+t*drift*(8+i*.34))%2320+2320)%2320-112;
   const y0=1053+i*101+61*sin(u*.25)+8*sin(u);
   root.visible=s.site.kind==='harvest'&&x0>x-113&&x0<x+cam.w+113&&y0>y-100&&y0<y+cam.h+96;
   if(!root.visible)continue;
   root.position.set(x0,-y0,-154-i%3*62);
   root.rotation.z=-drift*.24+.1*sin(u*.41);root.scale.setScalar(.63+.16*(i%4));
   bell.scale.set(1+.18*cos(u),1-.18*cos(u),1);
   legs.rotation.z=.19*sin(u-.64);legs.scale.y=.92+.1*sin(u);
  }
  for(const [i,a] of shoals.entries()){
   const dir=i%2?-1:1;a.scale.x=dir;
   a.position.set(((241+i*384+t*dir*(31+i*1.3))%2380+2380)%2380-147,
    -196-(i*127%450)+21*sin(.72*t+i*18),-282-i%3*112);
  }
  uniforms.extent.value.set(rw,rh);uniforms.view.value.set(x,y,cam.w,cam.h);
  uniforms.divers.value.set(s.captain.x,s.captain.y,s.crew.x,s.crew.y);
  uniforms.trench.value=s.site.kind==='harvest'?1:0;
  uniforms.time.value=t;uniforms.surface.value=water/scale;
  uniforms.mixing.value=trans?smooth(water/12):0;
  uniforms.opacity.value=!trans?1:down?smooth((u-.265)/.125):smooth((s.ascent-s.clockPhase)/.36);
  const prev=renderer.getRenderTarget(),auto=renderer.autoClear,clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
  try{
   renderer.autoClear=true;renderer.setClearColor(0,0);
   renderer.setRenderTarget(target);renderer.render(scene,camera);
   renderer.setRenderTarget(prev);renderer.autoClear=false;
   renderer.render(stage,ortho);
  }finally{
   renderer.autoClear=auto;renderer.setRenderTarget(prev);renderer.setClearColor(clear,alpha);
  }
 }
 return {paint,prepare,scene,crew,get keel(){return keel;},sharks,treasures,get ready(){return !!places&&!!crew[1]&&target.width>1;}};
};
