/* Foam is left in the sea, not parented to a moving boat. A turn rotates
 * only the fresh stern section. The old streamers spread and break up. */
window.DeckWake=function(scene){
 const surface=(s,x,z)=>s.foamSurface?s.foamSurface(x,z):DeckWaves.surface(s,x,z);
 const T=THREE,{sin,cos,max,min,hypot,PI}=Math,rad=PI/180;
 const lifetime=12,limit=100;
 const capacity=13*limit*3*6,position=new Float32Array(capacity*3),water=new Float32Array(capacity*4);
 const geometry=new T.BufferGeometry(),tracks=new Map();
 const xyz=new T.BufferAttribute(position,3),sample=new T.BufferAttribute(water,4);
 for(const a of [xyz,sample])a.setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('position',xyz);geometry.setAttribute('water',sample);
 const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,depthTest:true,
  uniforms:{time:{value:0},light:{value:1}},vertexShader:`
    attribute vec4 water;
    varying vec4 trail;
    void main(){
     trail=water;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,fragmentShader:`
    varying vec4 trail;
    uniform float time,light;
    float rand(vec2 p){
     vec3 p3=fract(p.xyx*vec3(.1031,.103,.0973));
     p3+=dot(p3,p3.yzx+33.33);
     return fract((p3.x+p3.y)*p3.z);
    }
    float noise(vec2 p){
     vec2 k=floor(p),w=fract(p);w=w*w*(3.-2.*w);
     return mix(mix(rand(k),rand(k+vec2(1,0)),w.x),mix(rand(k+vec2(0,1)),rand(k+1.),w.x),w.y);
    }
    void main(){
     float u=trail.x;
     vec2 p=vec2(trail.y,u*2.6)+vec2(.3*time,.17*time);
     float grain=noise(p*.7)*.48+noise(p*1.9)*.34+noise(p*4.)*.18;
     float lip=1.-smoothstep(.27,.93,abs(u+.17*sin(p.x*1.4)+.48*grain-.24));
     // Frayed islands of foam with a dark channel between the two shoulders.
     float salt=grain+.095*lip-.16*trail.w;
     float foam=smoothstep(.48,.61,salt);
     float vein=1.-smoothstep(.0,.048,abs(salt-.50));
     vec3 tone=mix(vec3(.09,.61,.65),vec3(.97,1.,.95),max(foam,vein*.76));
     gl_FragColor=vec4(tone*light,min(1.,trail.z*lip*(.12+.88*max(foam,vein))));
    }`});
 const mesh=new T.Mesh(geometry,mat);
 mesh.name='All-vessel bow wash and trailing foam';mesh.renderOrder=1;mesh.frustumCulled=false;scene.add(mesh);

 // A short, curling sheet at the bow. Unlike the old stern foam it moves
 // with the hull, but both its edges sample the displaced water locally.
 const rows=18,columns=5,slots=13*2*(rows+1)*(columns+1);
 const skin=new T.BufferGeometry(),lip=new T.BufferAttribute(new Float32Array(slots*3),3);
 const depth=new T.BufferAttribute(new Float32Array(slots*4),4),indices=[];
 skin.setAttribute('position',lip.setUsage(T.DynamicDrawUsage));
 skin.setAttribute('water',depth.setUsage(T.DynamicDrawUsage));
 for(let sheet=0;sheet<26;sheet++)for(let j=0;j<rows;j++)for(let k=0;k<columns;k++){
  const a=(sheet*(rows+1)+j)*(columns+1)+k,b=a+columns+1;
  indices.push(a,b,b+1,a,b+1,a+1);
 }
 skin.setIndex(indices);
 const breaker=new T.Mesh(skin,new T.ShaderMaterial({
  side:T.DoubleSide,transparent:true,depthTest:true,depthWrite:false,
  uniforms:mat.uniforms,vertexShader:mat.vertexShader,
  fragmentShader:mat.fragmentShader.slice(0,mat.fragmentShader.indexOf('void main()'))+`
   void main(){
    float u=trail.x,v=trail.y;
    // The foam passes the hull at the same rate as the water beneath it.
    float f=noise(vec2(trail.w*.087,4.*v-.48*time));
    float speck=noise(vec2(trail.w*.36,17.*v-.86*time));
    float crest=1.-smoothstep(.035,.23,abs(v-.47+.38*(f-.5)+.1*(speck-.5)));
    float shape=(1.-smoothstep(.48,1.,u+.24*(f-.5)))*(1.-smoothstep(.76,1.,v));
    float white=smoothstep(.46,.63,speck*.47+f*.42+crest*.42-.145*u);
    vec3 c=mix(vec3(.20,.75,.78),vec3(1.,1.,.96),white);
    gl_FragColor=vec4(c*light,shape*min(1.,trail.z*(.1+white*.87+.23*crest)));
   }`
 }));
 breaker.name='Waterline · curling bow sheets';breaker.frustumCulled=false;breaker.renderOrder=2;scene.add(breaker);
 let sheets=0;
 // For vessels without an odometer integrate their centre positions.
 // A change of speed or heading alone must not slide old foam along the hull.
 function flow(ship,id){
  if(id==='player'&&Number.isFinite(ship.travel))return ship.travel;
  const prev=tracks.get(id)?.at(-1);
  return prev?prev.travel+hypot(ship.north-prev.centerNorth,ship.east-prev.centerEast):0;
 }
 function bowWash(s,ship,own,id){
  const power=DeckWaterline.wakePower(ship.speed)*(ship.wake??1);
  if(power<=.045||hypot(ship.north-s.north,ship.east-s.east)>1800)return;
  const water=DeckWaterline.profile(ship,!own),advance=flow(ship,id);
  const a=(ship.heading-s.heading)*rad,c=cos(a),sn=sin(a);
  const n=ship.north-s.north,e=ship.east-s.east,b=s.heading*rad;
  const cx=310+n*cos(b)+e*sin(b),cz=e*cos(b)-n*sin(b);
  const size=water.scale,wind=sin((s.wind?.bearing??0)*rad-a),rough=s.roughness;
  const contact=surface(s,cx+water.bow*c,cz+water.bow*sn)+72-(ship.heave||0)-water.bow*sin(ship.pitch||0);
  for(const side of [-1,1]){
   const load=rough*(.4+min(1,max(0,.46+contact/25)))*(1-side*wind*.28);
   const run=(64+146*power+32*load)*size;
   for(let j=0;j<=rows;j++){
    const u=j/rows,drift=u*run-advance,pulse=.09*sin(.11*drift+side)+.04*cos(.23*drift);
    const x=water.bow+(3+power*8)*size-u*run,r=water.beam(x);
    const span=size*(10+power*42+load*21)*(.23+sin(PI*u*.86))*(1+pulse);
    const z=side*(r+u*size*(8+47*power));
    const X=cx+c*x-sn*z,Z=cz+sn*x+c*z;
    const from=surface(s,X,Z),to=surface(s,X-sn*span*side,Z+c*span*side);
    for(let k=0;k<=columns;k++){
     const v=k/columns,d=span*v*side;
     const h=power*(12+16*load)*size*(.85+pulse)*sin(PI*v)*sin(PI*u)**.5;
     const index=(sheets*(rows+1)+j)*(columns+1)+k;
     lip.setXYZ(index,X-sn*d,from+(to-from)*v+1.03+h,Z+c*d);
     depth.setXYZW(index,u,v,power,drift+side*100);
    }
   }
   sheets++;
  }
 }
 const spread=(q,age)=>q.width+age*(3.4+q.speed*11+q.sea*3)*(.5+.5*q.size);
 function deposit(ship,id,own,time,roughness=0){
  const profile=DeckWaterline.profile(ship,!own);
  let history=tracks.get(id);
  if(!history){history=[];tracks.set(id,history)}
  const a=ship.heading*rad,north=ship.north+profile.aft*cos(a),east=ship.east+profile.aft*sin(a);
  let last=history.at(-1);
  const gap=last?hypot(north-last.north,east-last.east):0;
  if(last&&(time<last.time||last.type!==profile.type||gap>max(640,profile.length*2))){
   history.length=0;last=null;
  }
  while(history.length&&time-history[0].time>=lifetime)history.shift();
  const speed=DeckWaterline.wakePower(ship.speed)*(ship.wake??1);
  // At fast cruise a fixed spatial step filled all 100 slots in ~3 seconds.
  // Reserve eight samples per second for the twelve-second fading trail.
  const spacing=max(profile.spacing,(ship.speed||0)*DeckTactics.knot/8);
  if(speed>.035&&(!history.length||gap>=spacing)){
   if(history.length>=limit)history.shift();
   history.push({type:profile.type,north,east,heading:a,time,speed,width:profile.stern,
    centerNorth:ship.north,centerEast:ship.east,travel:flow(ship,id),
    sea:ship.roughness??roughness,size:profile.scale,distance:history.length?last.distance+gap:0,
    cut:!!last&&(gap>profile.length*.5||time-last.time>1.6)});
  }
  return history;
 }
 const update=s=>deposit(s,'player',true,s.time);
 let count=0;
 function draw(s,inspect){
  mesh.visible=breaker.visible=!inspect;count=sheets=0;
  mat.uniforms.time.value=DeckWaves.time(s);mat.uniforms.light.value=.28+.72*(s.daylight??1);
  const ships=[s,...(s.trafficWakes||[])],seen=new Set(),b=s.heading*rad,cs=cos(b),sn=sin(b);
  function vertex(p){
   xyz.setXYZ(count,p[0],p[1],p[2]);sample.setXYZW(count++,p[3],p[4],p[5],p[6]);
  }
  for(let i=0;i<min(13,ships.length);i++){
   const ship=ships[i],id=!i?'player':ship.id??'traffic-'+i;
   if(seen.has(id))continue;
   seen.add(id);
   const history=deposit(ship,id,!i,s.time,s.roughness);
   if(!inspect)bowWash(s,ship,!i,id);
   if(inspect||history.length<2||hypot(ship.north-s.north,ship.east-s.east)>3500)continue;
   for(const side of [-1,1,0]){
    let left,right;
    for(const q of history){
     const age=max(0,s.time-q.time),v=age/lifetime;
     const energy=q.speed,scale=.5+q.size*.5,rough=q.sea;
     const phase=q.distance*.063+side*1.8;
     const width=scale*(side?(6+12*energy+5*rough+age*1.12):q.width*.86+age*1.4);
     const middle=side*spread(q,age)+sin(phase)*scale*(2.9+3*rough+v*6);
     const alpha=energy*(side?1.17:.24)*(1-v)**(side?1.34:2.6);
     function point(edge){
      const spread=middle+width*edge;
      const n=q.north-sin(q.heading)*spread-s.north,e=q.east+cos(q.heading)*spread-s.east;
      const x=310+n*cs+e*sn,z=e*cs-n*sn;
      return [x,surface(s,x,z)+1.65,z,edge,q.distance*.089+side*89,alpha,v];
     }
     const a=point(-1),c=point(1);
     if(left&&!q.cut){vertex(left);vertex(a);vertex(c);vertex(left);vertex(c);vertex(right)}
     left=a;right=c;
    }
   }
  }
  for(const id of tracks.keys())if(!seen.has(id))tracks.delete(id);
  geometry.setDrawRange(0,count);xyz.needsUpdate=sample.needsUpdate=true;
  skin.setDrawRange(0,sheets*rows*columns*6);lip.needsUpdate=depth.needsUpdate=!!sheets;
 }
 return {mesh,breaker,draw,tracks,update,flow,spread,lifetime};
};
