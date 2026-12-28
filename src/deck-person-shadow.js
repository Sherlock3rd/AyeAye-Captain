/* A soft projection of the moving puppet, in the coordinates of its floor.
 * The port's static sun map can stay cached, even when a watch changes.
 * The silhouette is evaluated in one transparent pass so overlapping
 * sleeves, coat and hat do not darken each other. */
window.DeckPersonShadow=(()=>{
 const T=THREE;
 const light=new T.Vector3(-260,530,330);
 let opacity=.53;
 const vertexShader=`
  uniform mat4 groundMatrix;
  uniform vec2 slope;
  varying vec2 tile;
  void main(){
   tile=vec2(position.x,-position.y);
   gl_Position=projectionMatrix*viewMatrix*groundMatrix*vec4(tile.x,dot(tile,slope),tile.y,1.);
  }`;
 const fragmentShader=`
  uniform vec2 bootL,bootR,hip,chest,hat,handL,handR;
  uniform float strength;
  uniform vec4 bounds;
  varying vec2 tile;
  float stroke(vec2 a,vec2 b,float radius,float soft){
   vec2 ab=b-a;
   float t=clamp(dot(tile-a,ab)/max(.0001,dot(ab,ab)),0.,1.);
   float d=length(tile-(a+ab*t));
   return 1.-smoothstep(radius-soft,radius+soft,d);
  }
  void main(){
   if(tile.x<bounds.x||tile.x>bounds.y||tile.y<bounds.z||tile.y>bounds.w)discard;
   float contact=max(stroke(bootL,bootR,3.7,2.8),stroke(vec2(0.),vec2(0.),5.,4.)*.82);
   float legs=max(stroke(bootL,hip,1.85,.95),stroke(bootR,hip,1.85,.95));
   float arms=max(stroke(handL,chest,2.25,1.25),stroke(handR,chest,2.25,1.25));
   float body=max(stroke(hip,chest,3.85,1.45),stroke(chest,hat,4.3,1.7));
   float shape=max(max(arms,legs),max(body,stroke(hat,hat,5.75,1.7)));
   float alpha=strength*shape+(1.-strength*shape)*.57*contact;
   if(alpha<.01)discard;
   gl_FragColor=vec4(.038,.044,.081,alpha);
  }`;
 function create(root,parts){
  const u={groundMatrix:{value:new T.Matrix4()},slope:{value:new T.Vector2()},
   strength:{value:.53},bounds:{value:new T.Vector4(-38,38,-38,38)}};
  for(const k of ['bootL','bootR','hip','chest','hat','handL','handR'])u[k]={value:new T.Vector2()};
  const m=new T.Mesh(new T.PlaneGeometry(76,76),new T.ShaderMaterial({
   vertexShader,fragmentShader,uniforms:u,transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide
  }));
  m.material.forceSinglePass=true;m.name='Moving crew shadow';m.raycast=()=>{};
  const invert=new T.Matrix4(),sun=new T.Vector3(),v=new T.Vector3();
  const cfg={mesh:m,slope:u.slope.value,bounds:u.bounds.value,lift:.42,floor:null,amount:1};
  root.add(m);
  m.onBeforeRender=()=>{
   const p=root.position,y=cfg.floor??p.y;
   u.groundMatrix.value.makeTranslation(p.x,y+cfg.lift,p.z).premultiply(root.parent.matrixWorld);
   sun.copy(light).transformDirection(invert.copy(root.parent.matrixWorld).invert());
   const h=Math.max(.42,sun.y-cfg.slope.x*sun.x-cfg.slope.y*sun.z);
   function cast(k,part,x,dy,z){
    v.set(x,dy,z).applyMatrix4(part.matrix).multiply(root.scale).applyQuaternion(root.quaternion);
    const t=Math.max(0,v.y+p.y-y-cfg.slope.x*v.x-cfg.slope.y*v.z)/h;
    u[k].value.set(v.x-t*sun.x,v.z-t*sun.z);
   }
   cast('bootL',parts.legL,-1.55,-5.6,.5);cast('bootR',parts.legR,1.55,-5.6,.5);
   cast('hip',parts.body,0,5.6,0);cast('chest',parts.body,0,10,0);cast('hat',parts.body,0,18.2,0);
   cast('handL',parts.armL,-4.3,-4.3,0);cast('handR',parts.armR,4.3,-4.3,0);
   u.strength.value=opacity*cfg.amount;
  };
  return cfg;
 }
 function sunlight(sun,s){
  light.subVectors(sun.position,sun.target.position);
  opacity=(.25+.33*(s.daylight??1))*(1-.45*(s.rain||0));
 }
 return {create,sunlight};
})();
