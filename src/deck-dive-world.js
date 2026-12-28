/* A second orthographic camera on the existing renderer. The side-on
 * controls stay planar. The reef, swimmers and wildlife remain 3D. */
window.DeckDiveWorld=function(renderer){
 'use strict';
 const T=THREE,D=DeckDive,{group,batch}=StackShip,F=DeckDiveFigures;
 const {min,max,sin,cos,round}=Math,clip=t=>max(0,min(1,t));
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
 const target=new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:true,stencilBuffer:false});
 target.texture.generateMipmaps=false;
 const stage=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
 const uniforms={map:{value:target.texture},extent:{value:new T.Vector2(1,1)},view:{value:new T.Vector4()},
  surface:{value:0},time:{value:0},mixing:{value:0}};
 const post=new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
   uniform sampler2D map;
   uniform vec2 extent;
   uniform vec4 view;
   uniform float surface,time,mixing;
   varying vec2 v;
   void main(){
    vec2 cell=(floor(v*extent)+.5)/extent;
    float x=cell.x*view.z+view.x;
    float ripple=sin(x*.021+time*3.)*4.+sin(x*.059-time*2.)*1.6;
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
    if(y<60.){
      float wave=sin(x*.052+time*1.26)+sin(y*.51+x*.076+time*.64)+sin(x*.018-y*.29);
      col+=step(1.63,wave)*(1.-y/60.)*vec3(.14,.29,.21);
    }
    if(mixing>.5&&edge-ripple<5.)col=mix(col,vec3(.67,.92,.75),.8);
    col*=1.-.18*dot(cell-.5,cell-.5);
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`
 });
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),post);quad.frustumCulled=false;stage.add(quad);
 let places=null,session=null,location=null;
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
   DeckDiveReef.build(places,s.site);
   for(const q of D.deposits(s.site))treasures.set(q.id,F.loot(places,q));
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
  const blend=trans?smooth((u-.50)/.33):1;
  const ratio=trans?ship.width/(412*scale):1;
  keel.position.set(trans?mix(x+ship.x/scale,408,blend):408,0,-69);
  // Zoom the silhouette in the side plane only. Increasing its beam
  // would move the keel in front of the returning swimmers.
  const keelSize=mix(ratio,1,blend),brig=s.shipId==='brig8';
  keel.scale.set(keelSize*(brig ? .76 : 1),keelSize*(brig ? .9 : 1),1);
  for(const q of s.nodes){
   const n=treasures.get(q.id);n.visible=!q.taken;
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
   const immersion=down?4:ratio*(16-17*emerge)-(trans?max(0,water-ship.y)/scale:0);
   obj.position.set(mix(line,p.x,k),-mix(y+immersion,p.y+bob,k),i?11:29);
   obj.scale.setScalar(mix(ratio,(i?3.22:3.63)*(p.dash>0?1.035:1),k));
   actor.pose(p,t,i,down?0:1-k);
  }
  for(const [i,h]of s.sharks.entries())sharks[i].pose(h,t);
  for(const [i,a] of shoals.entries()){
   const dir=i%2?-1:1;a.scale.x=dir;
   a.position.set(((241+i*384+t*dir*(31+i*1.3))%2380+2380)%2380-147,
    -196-(i*127%450)+21*sin(.72*t+i*18),-282-i%3*112);
  }
  uniforms.extent.value.set(rw,rh);uniforms.view.value.set(x,y,cam.w,cam.h);
  uniforms.time.value=t;uniforms.surface.value=water/scale;uniforms.mixing.value=trans?1:0;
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
