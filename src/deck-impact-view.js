/* One instanced spray pass per hull. Ship-local spray and world-fixed
   impact water use the same ocean surface as the floating vessel. */
window.DeckImpactView=(()=>{
'use strict';
const T=THREE,{cos,sin,min,max,abs,PI,atan2,hypot,floor}=Math;
const mix=(a,b,x)=>a+(b-a)*x,smooth=t=>t*t*(3-2*t),tau=2*PI;
const noise=i=>{const v=sin(i*35.71+17.4)*537.63;return v-floor(v)};
function spray(parent,name,capacity){
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),capacity);
  mesh.name=name;mesh.frustumCulled=false;mesh.visible=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);parent.add(mesh);
  const point=new T.Object3D(),color=new T.Color();let n=0;
  function drop(x,y,z,w,h,d,hex,pitch=0,yaw=0,roll=0){
    point.position.set(x,y,z);point.scale.set(w,h,d);point.rotation.set(pitch,yaw,roll,'YXZ');
    point.updateMatrix();
    mesh.setMatrixAt(n,point.matrix);mesh.setColorAt(n++,color.setHex(hex));
  }
  function finish(){
    mesh.visible=n>0;mesh.count=n;
    if(n){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
    n=0;
  }
  return {drop,finish,material:mesh.material};
}
function bow(drop,s,force,water){
  const time=s.time,peak=force*min(1,s.speed/4)*min(1.16,.54+s.speed/24);
  if(peak<.035)return;
  const bow=s.shipId==='brig8'?472:522;
  for(const side of [-1,1]){
    const base=water(bow,side*30);
    for(let i=0;i<58;i++){
      const seed=i+76*side,k=noise(seed),t=(time*(1.75+.94*k)+noise(seed+72))%1;
      const arc=4*t*(1-t),spread=noise(seed+15);
      const x=bow+10-22*spread-(84+58*k)*t;
      const z=side*(25+18*spread+t*(83+48*k));
      const y=base+5+arc*peak*(18+44*spread)-8*t;
      const r=peak*(1.55+3.35*k)*(1-.55*t);
      drop(x,y,z,4*r,r,1.25*r,i%4?0xe2ffff:0x73dadd,0,side*.57,(t-.45)*1.18*peak);
    }
    // Follow the actual swell aft. A fixed bow height leaves long strips
    // floating in the air as soon as the hull pitches over a crest.
    for(let i=0;i<34;i++){
      const k=noise(i+side*13),t=(noise(i+56)+time*(.51+.48*k))%1;
      const len=sin(PI*t)*peak,x=bow-50-456*t;
      const z=side*(48+57*k+(41+21*k)*t),y=water(x,z);
      drop(x,y+1+len,z,3+len*(24+35*k),1.8*len,3.1*len,
        i%3?0x94e5eb:0xf3ffff,0,side*(.09+.05*k),.012*sin(i+time*3));
    }
  }
}
function wind(parent,s,force){
  // Taper the leading and trailing ends of each gust. These move past
  // the rig even when an adverse wind limits the ship's actual speed.
  if(force<.02)return;
  for(let i=0;i<12;i++){
    const k=noise(i+61),side=i%2?-1:1,t=(s.time*(1.02+k*.49)+i*.618)%1;
    const f=force*sin(PI*t),x=570-611*t,arc=cos(i+3*t);
    const z=side*(82+noise(i+92)*98),height=6+123*noise(i+32)+arc*11;
    const slope=sin(i+3*t)*.055;
    for(let j=-2;j<=2;j++){
      const w=(19+20*k)*f,dx=j*w,thin=1-.31*abs(j);
      parent.drop(x+dx,height+slope*dx,z+side*.016*dx,w*1.04,f*thin*2.6,f*thin*1.8,
        i%3===0?0xbeffff:0x85d7e3,0,-side*.016,slope);
    }
  }
}
function impact(drop,p,sea){
  if(!p||p.age>=1.8)return;
  const x=310+p.x,z=p.z,base=DeckWaves.surface(sea,x,z),energy=p.power;
  // A coherent sheet breaks apart into short separate jets, then spray.
  for(let i=0;i<204;i++){
    const a=i*2.39996+(p.seed%37),b=noise(i+41),k=noise(i+6);
    const t=p.age-.135*noise(i),wood=i%8===0;
    if(t<0)continue;
    const life=(.53+.95*k)*(.72+.28*energy),u=t/life;
    if(u>=1)continue;
    const length=(16+(102+74*b)*u)*(.54+.65*energy);
    const arc=4*u*(1-u),height=(wood?17:0)+(36+k*139)*energy*arc;
    const r=(1.8+4.1*b)*(1-u*u)*energy;
    const size=wood?4:1.4+max(0,.52-u)*8;
    const tint=wood?(i%16?0xae6f3e:0xffdb92):i%3?0xe8ffff:0x8ce6f7;
    drop(x+length*cos(a),base+height,z+length*sin(a),r,r*size,r*(wood?.54:1.4),tint,
      wood?u*9:0,-a,wood?u*16:(u-.5)*2.35-.38);
  }
}
function ladderFor(parent){
  const ladder=new T.Group();parent.add(ladder);ladder.name='Rescue rope ladder';
  StackShip.batch(ladder,p=>{
    for(const dir of [-1,1]){
      p(dir*6.4,0,-80,2,2,93,'#63381d');
      p(dir*6.4,.7,-80,1,.8,93,'#e2ad60');
      p(dir*6.4,-11,10,2.4,24,2.8,'#f6c271');
    }
    for(let i=0;i<19;i++){
      p(0,0,10-5*i,15,2.6,2,'#754328');
      p(0,1.2,11-5*i,15,.9,1,'#ffcd77');
    }
  });
  return ladder;
}
function swimmer(actor,p,water,drop,ladder){
  const {root,parts,shadow}=actor,{age,stage,progress:t,side,ladder:x}=p;
  const reach=side*71,far=side*127,tail=side*92;
  const stroke=sin(age*9),f=smooth(t);
  DeckPoses.reset(actor);
  root.visible=true;shadow.mesh.visible=false;
  ladder.visible=age>.35;ladder.position.set(x,0,side*66);ladder.rotation.y=side<0?PI:0;
  ladder.scale.y=min(1,max(.01,(age-.35)*2.4));
  const strokePose=(lift,swing,bend)=>{
    for(const dir of [-1,1]){
      const arm=parts[dir<0?'armL':'armR'],leg=parts[dir<0?'legL':'legR'];
      arm.rotation.x=lift+dir*swing;arm.rotation.z=dir*bend;
      leg.rotation.x=-.16-dir*.55*swing;leg.rotation.z=dir*.13;
    }
  };
  // The swimmer reaches a floating line streaming aft. The line then
  // takes up the slack and brings them alongside the moving ladder.
  if(age>.8&&age<5.15){
    const reel=stage==='haul'?1-f:stage==='climb'?0:1;
    const tx=x-44*reel,tz=reach+(tail-reach)*reel,y=water(tx,tz);
    const dx=(tx-x)/12,dz=(tz-reach)/12,run=hypot(dx,dz);
    let prev=3;
    for(let j=1;j<=12;j++){
      const k=j/12,next=mix(3,y+1,k)-sin(k*PI)*5,dy=next-prev;
      drop(x+dx*(j-.5),(prev+next)/2,reach+dz*(j-.5),hypot(run,dy)+.4,1.6,1.6,0xf1c678,
        0,atan2(-dz,dx),atan2(dy,run));
      prev=next;
    }
    for(let j=0;j<12;j++){
      const a=j*PI/6;
      drop(tx+cos(a)*6,y+2,tz+sin(a)*6,3.5,3,4,j%3===0?0xfff7c6:0xe64d2a,0,-a);
    }
  }
  if(stage==='flight'){
    const dx=x+32-p.startX,dz=far-p.startZ;
    root.position.set(p.startX+t*dx,(water(x+32,far)-5)*t+238*t*(1-t),p.startZ+t*dz);
    root.rotation.set(1.13*t,atan2(dx,dz),side*sin(PI*t)*.72,'YXZ');
    strokePose(-1.8,.58*stroke,1.05);
  }else if(stage==='swim'||stage==='haul'){
    const swimming=stage==='swim';
    const a=swimming?mix(x+32,x-44,t):mix(x-44,x,f),z=swimming?mix(far,tail,t):mix(tail,reach,f);
    const y=water(a,z);
    root.position.set(a,y-5+1.5*stroke,z);
    const yaw=side<0?0:PI;
    root.rotation.set(swimming?1.14:1.14*(1-f),yaw+side*1.11*(swimming?1:1-f),stroke*.18,'YXZ');
    strokePose(-1.68,stroke*1.32,.24);
    for(let j=0;j<15;j++){
      const theta=j*2.39996+age*2,k=(age*2+noise(j))%1;
      drop(a+cos(theta)*(8+8*k),y+max(0,3-2*k),z+sin(theta)*(9+10*k),4*(1-k),1.6,3,0xd3faff,0,-theta);
    }
    if(age<1.62){
      const u=(age-.88)/.74;
      for(let j=0;j<32;j++){
        const angle=2.39996*j,r=9+25*u;
        drop(x+32+r*cos(angle),y+4+u*(1-u)*(44+115*noise(j)),far+r*sin(angle),
          2.4*(1-u),6*(1-u),2.8,0xeeffff,0,-angle,-u);
      }
    }
  }else{
    const vault=stage==='vault',rise=vault?1:t,over=vault?f:0;
    const y=mix(water(x,reach)-5,9,rise),step=sin(PI*rise*13);
    root.position.set(x,y*(1-over)+9*sin(PI*over),mix(reach,side*24,over));
    root.rotation.set(-.11*(1-over)+.57*sin(PI*over),side<0?0:PI,-.07*step,'YXZ');
    strokePose(-2.22*(1-over),.73*step,.17);
    parts.legL.position.y+=max(0,step)*2;parts.legR.position.y+=max(0,-step)*2;
  }
}
function toss(actor,p,id){
  const k=DeckImpact.jolt(p,id);
  if(k<=0)return;
  const {root,parts}=actor;
  const bridge=id===6||id===7;
  const leap=bridge?.21*k:k,dir=id%2===0?1:-1;
  root.position.x+=p.dx*leap*18;root.position.z+=p.dz*leap*18;
  root.position.y+=leap*(22+id%4*4);
  root.rotation.x-=leap*(p.dz*.69+dir*.24);root.rotation.z+=leap*(p.dx*.67+dir*.21);
  if(actor.shadow)actor.shadow.mesh.visible=false;
  if(bridge)return;
  for(const side of [-1,1]){
    const arm=parts[side<0?'armL':'armR'],leg=parts[side<0?'legL':'legR'];
    arm.rotation.x=mix(arm.rotation.x,-1.96+dir*side*.52,k);
    arm.rotation.z+=side*1.14*k;
    leg.rotation.x+=dir*side*.95*k;leg.rotation.z+=side*.27*k;
  }
}
function create(scene,world,sailors,observer){
  const local=spray(world.root,'Bow wave and rescue spray',264);
  const gusts=spray(world.root,'Full sail wind streaks',60);
  gusts.material.transparent=true;gusts.material.opacity=.72;gusts.material.depthWrite=false;
  let plume;
  const temp=new T.Vector3(),inverse=new T.Matrix4();
  let ladder;
  function water(x,z){
    temp.set(x,DeckWaves.waterline,z).applyMatrix4(world.root.matrixWorld);
    temp.y=DeckWaves.surface(observer,temp.x,temp.z);
    return temp.applyMatrix4(inverse).y;
  }
  return function draw(s,d,crew,tasks,visible){
    if(ladder)ladder.visible=false;
    if(visible){
      const pulse=s.ramPulse,force=DeckImpact.surge(s,d);
      if(s===observer&&pulse){
        plume??=spray(scene,'Ram impact and flying timber',204);
        impact(plume.drop,pulse,s);
      }
      if(force||crew.some(c=>c.overboard)){
        inverse.copy(world.root.matrixWorld).invert();
        if(force){bow(local.drop,s,force,water);wind(gusts,s,force*min(1,s.speed/4))}
      }
      for(const c of crew){
        const actor=sailors[c.id],job=tasks[c.id];
        if(!actor||c.dead||c.ashore||c.portAway)continue;
        if(c.overboard)swimmer(actor,c.overboard,water,local.drop,ladder??=ladderFor(world.root));
        else if(pulse&&actor.root.visible&&(c.deck<0||c.deck===0&&c.x>142)&&!c.lookoutDuty&&!c.climbing&&!c.aerialReturn&&!job?.injured&&!job?.transport)
          toss(actor,pulse,c.id);
      }
    }
    local.finish();plume?.finish();gusts.finish();
  };
}
return {create,toss};
})();
