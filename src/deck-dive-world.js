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
 scene.fog=new T.Fog(0x123b46,875,1780);
 const cameraAngle=.075;
 camera.rotation.x=-cameraAngle;
 const fauna=group(scene),sharks=[],enemies=DeckDiveEnemies(scene);
 let keel,compact;
 const crew=[],treasures=new Map();
 const shoals=DeckMarine.shoals(fauna,D.deepHeight),jellies=DeckMarine.jellyfish(fauna,D.deepHeight);
 const target=new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:true,stencilBuffer:false});
 target.texture.generateMipmaps=false;
 const stage=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
 const uniforms={map:{value:target.texture},extent:{value:new T.Vector2(1,1)},view:{value:new T.Vector4()},
  divers:{value:new T.Vector4()},habitat:{value:0},
  surface:{value:0},time:{value:0},mixing:{value:0},opacity:{value:1}};
 const post=new T.ShaderMaterial({
  uniforms,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
   uniform sampler2D map;
   uniform vec2 extent;
   uniform vec4 view,divers;
   uniform float habitat;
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
    // Wrecks catch ochre shafts, stone ruins catch blue-green light.
    // The contrast of the shallows fades before the trench lanterns rise.
    vec3 shaftsTint=habitat>1.5?vec3(.162,.123,.046):
      habitat>.5?vec3(.068,.127,.124):vec3(.116,.142,.095);
    vec3 far=mix(vec3(.016,.191,.201),vec3(.001,.018,.032),depth);
    far+=vec3(.044,.144,.095)*surfaceLight;
    vec3 col=mix(far,plank.rgb,plank.a);
    vec3 tint=mix(vec3(.95,.99,.97),vec3(.76,.88,.91),depth);
    col*=tint;
    col+=vec3(.002,.005,.007)*plank.a;
    col+=shaftsTint*shafts*(.194+scatter)*(.95-.59*plank.a);
    // Sunlight on sand and timber moves in small, discrete bands.
    float d=sin(.066*x+.036*y+time*1.33)+.7*sin(.13*y+.037*x-time*.53)+.85*sin(.096*x-.071*y+.84*time);
    float glint=smoothstep(1.95,2.47,d);
    col+=glint*(.17+.48*scatter)*(col*vec3(.33,.62,.46)+vec3(.012,.043,.034));
    if(y>675.){
      // Fade between five regions at their world depths. The same light
      // follows the divers through broken decking and the stone arches.
      float dark=smoothstep(675.,1640.,y);
      float pool=exp(-distance(vec2(x,y),divers.xy)/154.)+.55*exp(-distance(vec2(x,y),divers.zw)/105.);
      float lantern=sin(y*.022+.3*time+sin(x*.01))*sin(x*.02-time*.37);
      vec3 tintDeep=mix(vec3(.026,.16,.21),vec3(.062,.057,.19),smoothstep(1220.,1780.,y));
      tintDeep=mix(tintDeep,vec3(.142,.038,.164),smoothstep(2260.,2770.,y));
      tintDeep=mix(tintDeep,vec3(.007,.077,.105),smoothstep(3250.,3800.,y));
      col=mix(col,col*vec3(.68,.72,.94)+tintDeep*(.17+.08*lantern),dark);
      col*=1.-smoothstep(3050.,4100.,y)*.23;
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
 let places=null,session=null,location=null,showTerrain;
 const cabins=[];
 // A bronze seal with a rotating dial above the submerged pedestal.
 function seal(parent,q){
  const obj=group(parent);obj.position.set(q.x,-q.y,-34);
  batch(obj,p=>{
    p(0,-16,-28,84,41,53,'#485f60');p(0,-16,-27,92,47,7,'#afa581');
    p(0,-16,23,94,47,6,'#dbbe86');
  });
  obj.dial=batch(obj,p=>{
    for(let i=0;i<32;i++){
     const a=i*Math.PI/16,x=cos(a),y=sin(a);
     p(x*26,7,y*26-5,10,9,10,'#182c33');
     p(x*26,13,y*26-3,7,5,7,i%4?'#b97935':'#ffe59d');
     p(x*15,15,y*15-3,6,6,6,i%2?'#59bfb0':'#b7fff2');
    }
    for(let i=-6;i<=6;i++)p(0,18,i*1.6,2+(6-Math.abs(i))*2.1,5,2,'#fff4ab');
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
   release(places);places=group(scene);treasures.clear();cabins.length=0;
   const layout=s.layout||D.deposits(s.site);
   // The first twelve IDs on wrecks and ruins belong to furniture and
   // vaults. Only free-standing loot gets its own model on a reef spur.
   const loot=layout.filter(q=>s.site.kind==='harvest'||q.id>=12);
   showTerrain=DeckDiveReef.build(places,s.site,s.springs,loot,s.gates);
   for(const q of s.gates)treasures.set(q.id,seal(places,q));
   for(const q of loot)treasures.set(q.id,F.loot(places,q));
   if(s.site.kind==='wreck')for(const key of Object.keys(D.rooms)){
    cabins.push(DeckDiveCabin(places,key,D.fixtures(key)));
   }
  }
  for(const model of treasures.values())model.visible=false;
  for(const [i,p]of [s.captain,s.crew].entries()){
   if(crew[i]?.id!==p.id){release(crew[i]?.root);crew[i]=F.swimmer(scene,p.id);}
  }
 }
 function paint(s,cam,w,h,ship,water){
  prepare(s);
  showTerrain(cam,s.clock);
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
  for(const cabin of cabins){
   const a=cabin.root.position;
   cabin.root.visible=-a.y>y-275&&-a.y<y+cam.h+600&&a.x>x-690&&a.x<x+cam.w+690;
   if(cabin.root.visible)cabin.update(s);
  }
  for(const q of s.gates){
   const n=treasures.get(q.id);n.visible=true;
   n.dial.visible=!q.taken;
   n.dial.rotation.z=s.puzzle?.gate===q?t*1.5:t*.22;
  }
  for(const q of s.nodes){
   const n=treasures.get(q.id);if(!n)continue;
   n.visible=!q.taken;
   if(q.kind==='school'&&n.visible)n.swim(q,t);
   if(q.kind==='crate'&&q.y<710){n.rotation.z=.047*sin(1.9*t+q.id);n.position.y=-q.y+1.8*sin(2*t+q.id);}
  }
  const rescuing=s.phase==='return'&&s.emergency;
  const rescueAge=rescuing?s.distressAge??s.clockPhase:null;
  for(let i=0;i<2;i++){
   const actor=crew[i],p=i?s.crew:s.captain,tip=D.entryTime(i),obj=actor.root;
   // Emergency projection slots belong to the sling and ladder, not IDs.
   const slot=rescuing?(p.adrift?0:1):i;
   obj.visible=!trans||!down||u>=tip;
   if(!obj.visible)continue;
   const k=trans?smooth((u-(down?tip:.50))/(down?.36:.235)):1;
   const line=trans?ship.at[slot]/scale+x:0,bob=rescuing?sin(rescueAge*1.83+slot)*2:sin(t*2.9+i*2.4)*2.2;
   // The water mask slides down as the deck camera takes over. Keep the
   // swimmer in screen space under the same head, even during this wipe.
   const emerge=D.surfacing(s,slot);
   const immersion=down?4:ratio*(16-17*emerge);
   obj.position.set(mix(line,p.x,k),-mix(y+immersion,p.y+bob,k),slot?11:29);
   obj.scale.setScalar(mix(ratio,(i?3.22:3.63)*(p.dash>0?1.035:1),k));
   actor.pose(p,t,i,down?0:1-k,rescueAge);
  }
  while(sharks.length<s.sharks.length)sharks.push(F.shark(fauna,sharks.length));
  for(const [i,model]of sharks.entries()){
   const h=s.sharks[i];model.root.visible=!!h&&h.y>y-130&&h.y<y+cam.h+130;
   if(model.root.visible)model.pose(h,t);
  }
  enemies.paint(s,cam);
  shoals(s,cam);jellies(s,cam);
  uniforms.extent.value.set(rw,rh);uniforms.view.value.set(x,y,cam.w,cam.h);
  uniforms.divers.value.set(s.captain.x,s.captain.y,s.crew.x,s.crew.y);
  uniforms.habitat.value=s.site.kind==='wreck'?2:s.site.kind==='ruin'?1:0;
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
 return {paint,prepare,scene,crew,get keel(){return keel;},sharks,enemies,treasures,get ready(){return !!places&&!!crew[1]&&target.width>1;}};
};
