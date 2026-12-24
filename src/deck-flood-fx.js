/* Water ingress is visual only. No timers, damage or pumping are owned here. */
window.DeckFloodFX=(()=>{
'use strict';
const {min,max,sin,cos,sqrt,PI}=Math;
const bounds=[110,187,265,343,421,499];
const clamp=v=>max(0,min(1,v));
const fract=v=>v-Math.floor(v);
const seed=i=>fract(sin(i*71.713+37.71)*14503.74);
// The lower compartment fills first. Leave a narrow air gap at the deckhead.
function depth(k,v){
  const fraction=k===2?v/.55:(v-.55)/.45;
  return fraction>0?.45+26.5*clamp(fraction):0;
}

// A shared grid follows the actual interior beam, with separate end faces
// at each bulkhead. Level, tilt and the exposed side change without rebuilding it.
function makeSurface(T,level,k){
  const shape=StackShip.slice(-32*k),coords=[],attributes=[],indices=[];
  function vertex(x,z,top,section,wall){
    coords.push(x,top,z);
    attributes.push(section,wall,x-(bounds[section]+bounds[section+1])*.5);
    return coords.length/3-1;
  }
  function quad(a,b,c,d){indices.push(a,b,c,a,c,d)}
  const segments=12,rows=10;
  for(let i=0;i<5;i++){
    const lo=max(shape.aft+4,bounds[i]),hi=min(shape.bow-5,bounds[i+1]);
    const edge=(x,z,u,v)=>{
      const a=vertex(x,z,0,i,1),b=vertex(u,v,0,i,1);
      const c=vertex(u,v,1,i,1),d=vertex(x,z,1,i,1);
      quad(a,b,c,d);
    };
    let prev;
    for(let j=0;j<=segments;j++){
      const x=lo+(hi-lo)*j/segments,w=max(1,shape.beam(x)-5);
      const row=[];
      for(let n=0;n<=rows;n++){
        const z=w*(2*n/rows-1);
        row.push(vertex(x,z,1,i,0));
        if(n && prev)quad(prev.row[n-1],prev.row[n],row[n],row[n-1]);
        if(n && (!j || j===segments))edge(x,z,x,z-2*w/rows);
      }
      if(prev)for(const side of [-1,1])edge(prev.x,prev.w*side,x,w*side);
      prev={x,w,row};
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  geometry.setAttribute('cell',new T.Float32BufferAttribute(attributes,3));
  geometry.setIndex(indices);
  const uniforms={
    levels:{value:new Float32Array(5)},clock:{value:0},cut:{value:0},
    tilt:{value:new T.Vector2()},chop:{value:0}
  };
  const surface=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute vec3 cell;
      uniform float levels[5],clock,cut,chop;
      uniform vec2 tilt;
      varying vec3 water;
      varying vec3 p;
      void main(){
        float h=levels[int(cell.x)];
        float z=position.z;
        if(cut!=0.) z=min(z*cut,25.5)*cut;
        float ripple=sin(clock*3.+position.x*.104+z*.081)
          +.55*cos(clock*3.8+z*.13-position.x*.063);
        float slope=dot(tilt,vec2(cell.z,z));
        float limit=min(1.,h*.37);
        float top=clamp(h+limit*(slope+ripple*(.37+.56*chop)),.24,28.);
        p=vec3(position.x,mix(.12,top,position.y),z);
        water=vec3(h,cell.y,top-p.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float clock;
      varying vec3 water;
      varying vec3 p;
      void main(){
        if(water.x<.01) discard;
        vec2 pixel=floor(p.xz*vec2(.58,.75));
        float line=sin(pixel.x*.31+pixel.y*1.1+clock*3.)+
          .71*sin(pixel.y*.69-clock*2.5)+.43*cos(pixel.x*.72+clock*1.81);
        float white=step(1.64,line);
        float band=floor(1.8+line*.82)/3.;
        vec3 tint=mix(vec3(.025,.33,.63),vec3(.12,.83,.93),band);
        float alpha=.53;
        if(water.y>.5){
          tint=mix(vec3(.035,.30,.55),vec3(.02,.68,.86),exp(-water.z*.17));
          white=1.-step(.79,water.z);
          alpha=.47;
        }
        gl_FragColor=vec4(mix(tint,vec3(.7,1.,1.),white),alpha+.35*white);
      }`
  }));
  surface.frustumCulled=false;
  surface.visible=false;
  level.base.add(surface);
  return (water,clock,sea,cut,show,attitude)=>{
    const heights=uniforms.levels.value;
    for(let i=0;i<5;i++) heights[i]=depth(k,water[i]);
    surface.visible=show && heights.some(h=>h>0);
    uniforms.clock.value=clock;
    uniforms.cut.value=cut;
    uniforms.chop.value=sea.roughness;
    uniforms.tilt.value.set(-attitude.z*.82,attitude.x*.82);
  };
}

// Dynamic instance pools hold streams, spray and wake. Their parents define
// the frame of reference, either a separated deck or the stationary sea.
function create(scene,world){
  const T=THREE,point=new T.Vector3(),matrix=new T.Matrix4();
  const palette=[0x0863ba,0x139adb,0x30ccf3,0x83f6fc,0xe9ffff].map(n=>new T.Color(n));
  const cube=new T.BoxGeometry(),material=new T.MeshBasicMaterial();
  function pool(parent,capacity){
    const mesh=new T.InstancedMesh(cube,material,capacity);
    parent.add(mesh);
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.count=0;mesh.visible=false;
    // Width along x, a rectangular section oriented along a stream in y/z.
    function block(x,y,z,w,h,d,tint,slope=0){
      const i=mesh.count;
      if(i>=capacity)return;
      const c=1/sqrt(1+slope*slope),s=slope*c;
      matrix.set(w,0,0,x, 0,h*c,d*s,y, 0,-h*s,d*c,z, 0,0,0,1);
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,palette[tint]);
      mesh.count++;
    }
    return {block,reset(){mesh.count=0},flush(){
      mesh.visible=mesh.count>0;
      if(mesh.visible){
        mesh.instanceMatrix.needsUpdate=true;
        mesh.instanceColor.needsUpdate=true;
      }
    }};
  }
  const effects=[null,1,2].map(k=>k && ({
    surface:makeSurface(T,world.levels[k],k),
    spray:pool(world.levels[k].base,720)
  }));
  const outside=pool(scene,800);
  let clock=0;

  // Use the same interpolated triangle grid as the surface and the flood model.
  function rim(m,force,s){
    point.set(m.x,m.waterY,m.z).applyMatrix4(world.root.matrixWorld);
    for(let j=0;j<10;j++){
      const t=fract(clock*(1.37+seed(j)*.56)+seed(j+111));
      const x=point.x+(seed(j+41)-.5)*(11+17*force)*(1+t*.6)-4*t;
      const z=point.z+(3+seed(j+25)*t*12)*m.side;
      const lift=4*t*(1-t)*(1.1+force*(2+j%5));
      const w=(1+force*2.4)*(1-t*.62);
      outside.block(x,DeckWaves.surface(s,x,z)+lift,z,w*1.4,w,w,j%3===0?2:4);
    }
  }
  function stream(m,k,head,force,wetY,cut){
    const emit=effects[k].spray.block;
    const sign=m.side;
    const edge=sign===cut?25.5:Math.abs(m.z);
    const x=m.x, origin=max(.33,wetY+32*k);
    // Water enters at the wetted part of the hole. If it lies below the
    // walking surface, a short upwelling emerges from the bilge at that side.
    const rise=max(0,head-origin);
    const start=max(head+.35,origin);
    const apex=(1.15+6.5*force+min(4,rise*.28))*(1-.45*head/27);
    const run=min(edge*.91,7+22*force);
    const thickness=1.3+force*2.6;
    const width=4.7+force*4;
    const liftRun=min(run*.52,rise*.55);
    const jetZ=u=>sign*(edge-liftRun-(run-liftRun)*u);
    const jetY=u=>start*(1-u)+head*u+4*apex*u*(1-u);
    // The rising submerged plume bends inwards. Do not leave a solid
    // extrusion below the separated deck or across the flooded side wall.
    if(liftRun>.4){
      for(let i=0;i<5;i++){
        const u=fract(clock*1.48+i/5);
        const z=sign*(edge-u*liftRun);
        const y=origin+(start-origin)*u;
        emit(x+sin(u*12)*1.3,y,z,width*(.66-u*.38),1.15+u,2,i%2?1:3);
      }
    }
    let lastY=start,lastZ=jetZ(0);
    for(let j=1;j<=9;j++){
      const u=j/9,y=jetY(u),z=jetZ(u);
      const fall=y-lastY,advance=z-lastZ;
      const length=Math.hypot(fall,advance)+.45;
      const crest=sin(clock*13-u*19+x);
      emit(x,(lastY+y)*.5,(lastZ+z)*.5,width*(.83+.45*u),thickness,length,
        crest>.60?2:1,fall/advance);
      lastY=y;lastZ=z;
    }
    for(let j=0;j<7;j++){
      const u=fract(clock*(1.75+force)+j*.143);
      const w=1+seed(j+7)*1.6;
      emit(x+(seed(j)-.5)*width,jetY(u)+thickness*.55,jetZ(u),
        w,1.15,2.2,j%3===0?4:3);
    }
    for(let j=0;j<9;j++){
      const u=fract(clock*(1.95+seed(j))+.13*j);
      const radius=(3+6*force)*u;
      const v=(1.1+force*2)*(1-.75*u);
      emit(x+cos(j*2.4)*radius,head+.54+4*u*(1-u)*(2+force*(j%7)),
        lastZ+sin(j*2.4)*radius,v,v*1.17,v,j%3?4:2);
    }
  }
  function whirl(f,s){
    const sink=clamp(f.sink),loss=clamp(f.total);
    const power=max(clamp((loss-.23)/.77)*.56,sqrt(sink),f.sinking?.42:0);
    if(!power)return;
    const arms=5, count=Math.ceil(44*power);
    for(let arm=0;arm<arms;arm++){
      for(let j=0;j<count;j++){
        const t=fract(clock*.28+j/44+arm*.17);
        const a=arm*2*PI/arms+t*2.85-clock*.88;
        const radius=1.22-t*(.24+.88*sink)+.04*sin(j*32.1+arm);
        const x=306+cos(a)*216*radius,z=sin(a)*(72+sink*47)*radius;
        const w=(2+seed(j)*5)*(.48+power*.52);
        outside.block(x,DeckWaves.surface(s,x,z)+.8,z,w*1.44,1.25,w*.7,j%7<2?4:j%3===1?2:3);
        if(j%3===0){
          const dx=x+sin(a)*4,dz=z-cos(a)*5;
          outside.block(dx,DeckWaves.surface(s,dx,dz)+.5,dz,w*1.9,1.4,w*.9,1);
        }
      }
    }
    for(let j=0;j<110*power;j++){
      const t=fract(seed(j)+clock*(.52+seed(j+25)*.94));
      const a=seed(j+9)*2*PI-clock*.64;
      const r=(.4+seed(j+44)*.65)*(1-.72*sink);
      const x=306+cos(a)*221*r,z=sin(a)*91*r;
      const w=(1.9+2.9*seed(j+5))*(1-t*.79)*(.6+power*.4);
      const y=DeckWaves.surface(s,x,z)+t*(4+22*power*seed(j+85));
      outside.block(x,y,z,w,w*1.18,w,j%4?4:2);
    }
  }
  function draw(dt,modules,flood,seaState,mode){
    if(dt>0)clock+=dt;
    outside.reset();
    const section=mode==='section';
    const cut=section?(world.levels[0].hull[1].visible?-1:1):0;
    for(const k of [1,2]){
      const show=world.levels[k].cargo.visible && !flood.sunk;
      effects[k].surface(flood.water,clock,seaState,cut,show,world.root.rotation);
      effects[k].spray.reset();
    }
    for(const m of modules){
      if(flood.sunk || m.patched || !(m.flow>0) || m.grade!==2)continue;
      const half=m.radius??DeckFlood.radii[m.band];
      const bottom=m.y-half, wetTop=min(m.waterY,m.y+half);
      if(wetTop<=bottom)continue;
      const force=sqrt(clamp(m.flow/.15));
      if(mode==='ship'||section)rim(m,force,seaState);
      const k=m.band===0?1:2;
      if(!world.levels[k].cargo.visible)continue;
      stream(m,k,depth(k,flood.water[m.section]),force,(bottom+wetTop)*.5,cut);
    }
    for(const k of [1,2])effects[k].spray.flush();
    if(mode==='ship'||section||flood.sinking||flood.sunk)whirl(flood,seaState);
    outside.flush();
  }
  return {draw};
}
return {create};
})();
