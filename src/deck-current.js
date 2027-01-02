/* Persistent wake samples are deposited in sea space. The camera can turn
   independently, and the stern trail retains its old course through a tack. */
window.DeckCurrent=(()=>{
'use strict';
const T=THREE,{sin,cos,max,min,abs,hypot,floor,PI}=Math;
const {random}=DeckChannel,{rad,local,clamp}=DeckTactics;
function create(scene,world,tracks){
  const particles=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),3200);
  const air=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({
    transparent:true,opacity:.79,depthWrite:false}),120);
  const reefGeometry=new T.CylinderGeometry(.58,1,1,7,2),rp=reefGeometry.attributes.position;
  for(let i=0;i<rp.count;i++){const x=rp.getX(i),y=rp.getY(i),z=rp.getZ(i);rp.setXYZ(i,x+.17*y,y+.12*Math.sin(x*4+z*3),z+.12*Math.sin(y*5+x*3));}reefGeometry.computeVertexNormals();
  const reefRocks=new T.InstancedMesh(reefGeometry,new T.MeshLambertMaterial({flatShading:true}),512);
  reefRocks.name='Natural reef outcrops';
  for(const m of [particles,air,reefRocks]){
    scene.add(m);m.frustumCulled=false;m.visible=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  particles.name='Breakers and landmarks';air.name='Wind streamers';
  // Clip spray per fragment too. A large rotating chip can have its
  // centre outside the bulwark while one corner pokes through a hatch.
  particles.material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,tracks.cutaway.uniforms);
    shader.vertexShader='varying vec3 sprayPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n sprayPoint=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader=tracks.cutaway.shader+'\nvarying vec3 sprayPoint;\n'+shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n if(inHull(sprayPoint,1.5))discard;');
  };
  const o=new T.Object3D(),color=new T.Color(),point=new T.Vector3();
  const stats={foam:0,trail:0,streaks:0,reefs:0,debris:0,windLength:0,sprayHeight:0};
  let n=0,a=0,rockCount=0;
  function put(x,y,z,w,h,d,c,angle=0,roll=0,stream=false){
    const mesh=stream?air:particles;
    if(min(w,h,d)<.08||(stream?a:n)>=mesh.instanceMatrix.count)return;
    const index=stream?a++:n++;
    o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,angle,roll);
    o.updateMatrix();mesh.setMatrixAt(index,o.matrix);mesh.setColorAt(index,color.set(c));
  }
  function update(s){tracks.update(s)}
  const grid=DeckWaves.sampler();
  const surface=(s,x,z)=>typeof DeckSkeletonWater==='undefined'?grid.surface(s,x,z):DeckSkeletonWater.surface(s,x,z,grid.surface);
  function rollers(s,ship,r,enemy=false,id='player'){
    const water=DeckWaterline.profile(ship,enemy);
    const center=enemy?local(s,ship):{x:0,z:0};
    const dir=(ship.heading-s.heading)*rad,c=cos(dir),sn=sin(dir),t=DeckWaves.time(s);
    const bx=310+center.x,bz=center.z;
    const size=.32+water.scale*.68,rough=s.roughness,wind=sin((s.wind?.bearing??0)*rad-dir);
    const {bow,beam,length}=water,plane=surface(s,bx+bow*c,bz+bow*sn);
    const contact=plane+72-(ship.heave??ship.pose?.heave??0)-bow*sin(ship.pitch??ship.pose?.pitch??0);
    const slam=clamp(.47+contact/(23*size),0,1);
    const way=r**1.33,turn=clamp((ship.turnRate||ship.rate||0)/22,-1,1);
    const travel=tracks.flow(ship,id);
    const emit=(x,z,h,w,d,dy,color,angle,pitch=0)=>{
      const X=bx+c*x-sn*z,Z=bz+c*z+sn*x;
      put(X,surface(s,X,Z)+h,Z,w,dy,d,color,angle-dir,pitch);
    };
    if(!enemy)Object.assign(stats,{bow:310+bow,stern:310+water.aft,beam:water.width,ship:water.type,contact});
    for(const side of [-1,1]){
      const blow=1-.3*side*wind*rough+.14*side*turn;
      const load=(rough*(.35+.9*slam)+.35*(s.squall||0))*blow;
      const spray=(17+7*r+33*load+7*slam*rough)*way*size;
      if(!enemy)stats.sprayHeight=max(stats.sprayHeight,spray);
      const drops=Math.ceil(way*(56+32*load));
      for(let i=0;i<drops;i++){
        const seed=i*2.751+side*.413;
        const u=(i*.61803+travel/(size*(61+17*sin(seed)))+.15*(side+1))%1;
        const x=bow+size*(12+cos(seed)*7-u*(28+39*r+23*load));
        const z=side*(max(beam(x),3*size)+size*(2+u*(23+51*r+29*load)+sin(seed)*u*(18+12*load)));
        const k=(1-u*u)*r*size;
        const h=4*u*(1-u)*spray*(.38+.81*abs(cos(seed*3)));
        const chip=k*(.5+.65*abs(sin(seed)));
        emit(x,z,1+h,chip*(3.1+load*2),chip*(2.7+1.7*load),.5+chip*(1.4+load*1.45),i%4?0xd4fbff:0x80e6f6,side*.58,-h*.018);
        if(load>.23&&i%2===0)emit(x+2,z+side*6,2+h*1.36,k*2.6,k*2.6,3*k,0xffffff,seed);
      }
      // Fine foam peels away from the shoulder of the hull. The brighter
      // chips move aft by the odometer and disperse outside the bow wave.
      const flecks=Math.ceil(way*32),run=water.scale*193;
      for(let i=0;i<flecks;i++){
        const u=(i*.61803+travel/run)%1,x=bow-u*run;
        const z=side*(beam(x)+size*(6+u*(13+r*(40+24*random(i)))+6*sin(8*u+i)));
        const k=size*r*sin(PI*u)*(.45+.55*random(i+35));
        emit(x,z,1.8+4*k,5.8*k,2.3*k,1.8*k,i%3?0xd9fffd:0x7ce4eb,side*.37);
      }
      const count=Math.ceil((46+length*.091)*min(1,r*1.7));
      for(let i=0;i<count;i++){
        const u=(i*.61803+travel/length)%1;
        const x=bow-u*length;
        const k=r*(.75+.4*load)*(1-u*.44)*(.72+.28*sin(t*4+i));
        const z=side*(beam(x)+size*(2.4+sin(t*2+i*3.24)*2.2+random(i)*7+4*u*k)+side*turn*5*u);
        emit(x,z,1.2,(2.1+k*7.8)*size,(1.3+3*k)*size,.75+k,i%4?0x46b7cd:0xd7f8eb,side*(u<.23?.52:.07));
      }
    }
  }
  function foam(s,id){
    const history=tracks?.tracks.get(id)||[];
    for(const q of history){
      const age=s.time-q.time,slow=max(0,1-q.speed/.72);
      const intensity=q.speed**.72*(1+slow)*min(1,q.distance/24)*max(0,1-age/tracks.duration(q.speed))**(1.45+q.sea*.8);
      if(intensity<.065)continue;
      const p=local(s,q),a=q.heading-s.heading*rad,c=cos(a),sn=sin(a),scale=.5+q.size*.5;
      for(const side of [-1,1]){
        for(let j=0;j<3;j++){
          const seed=q.distance*.61+side*2.47+j*8.73;
          const blade=side*(j===2?q.width*(.48+.44*sin(seed)):tracks.spread(q,age)+sin(seed)*(5+8*q.sea));
          const x=310+p.x-blade*sn+cos(seed)*5,z=p.z+blade*c;
          const k=intensity*(.59+.41*sin(age*3+seed))*scale;
          if(k<.11||sin(seed*4.1)<-.29)continue;
          const col=k>.64?0xbfede7:k>.41?0x67ccd3:k>.28?0x3aa7b9:0x4699a5;
          put(x,surface(s,x,z)+1.68,z,1.1+4.4*k,.55+k*.85,3.8*k,col,-a+side*.19+sin(seed)*.67);
        }
      }
    }
    return history.length;
  }
  function lines(s,r){
    const angle=(s.wind?.bearing??225)*rad;
    const x=-cos(angle)*(s.wind?.knots??14)-s.speed,z=-sin(angle)*(s.wind?.knots??14);
    const gust=clamp(((s.wind?.knots??14)-19)/11,0,1);
    const strength=(.68+.32*min(1,hypot(x,z)/14))*s.sail*Math.sqrt(r);
    air.material.opacity=.48+.26*gust;
    if(strength<.035)return;
    const drift=Math.atan2(z,x),dx=cos(drift),dz=sin(drift),t=DeckWaves.time(s);
    // Short telltales start on the leeches and stay attached to the
    // yardarms. Only a gale can tear longer streaks away from the cloth.
    for(const [i,yard] of (s.wind?.yards||[]).entries()){
      if(s.gear?.[yard.id]?.hp===0||(s.shipMasts&&!s.shipMasts.includes(yard.id)))continue;
      const h=[137,119,111][i],span=[80,63,45][i],angle=yard.angle*rad;
      for(const side of [-1,1])for(let j=0;j<(gust>.38?2:1);j++){
        const seed=(i*6+j)*1.428+side*.33;
        const u=(t*(.85+gust*.75)+seed+4)%1;
        const y=h+side*.035*span-2-j*19+sin(t*3+seed)*.8;
        const sx=yard.x+side*sin(angle)*(span*.96-j*2);
        const sz=-10+side*cos(angle)*(span*.96-j*2);
        if(s.shipId==='cutter2'){
          point.copy(world.cutter.tips[side<0?0:1]);point.y-=j*4;
        }else point.set(sx,y,sz);
        point.applyMatrix4(world.root.matrixWorld);
        const length=(5+4*r+34*gust)*strength*(.75+.25*sin(u*PI));
        stats.windLength=max(stats.windLength,length);
        for(let p=0;p<2;p++){
          const m=length*(p?.79:.31)+j*gust*u*30;
          const flutter=sin(u*2*PI-p*.76+seed)*(.55+gust);
          const width=(p?.64:1)*(.83+.5*gust);
          put(point.x+dx*m,point.y+flutter,point.z+dz*m,length*(p?.38:.62),
            width,width,p?0xc8f6f2:0xfff9db,-drift,flutter*.11,true);
        }
      }
    }
  }
  function rock(s,q){
    // Islands already have a continuous shared landscape. Collision geometry is not scenery.
    if(q.id?.startsWith('island-')||q.kind==='lighthouse'||q.kind==='float')return;
    const p=local(s,q);
    if(abs(p.x)>1900||abs(p.z)>1850)return;
    stats.reefs++;
    const x=310+p.x,z=p.z,h=s.heading*rad,r=q.r;
    const seed=q.north*.004+q.east*.015;
    // A partly submerged shelf with a few split, tilted outcrops, all within the collision radius.
    const kind=Math.floor(random(seed+30)*3),axis=seed*.7,cs=cos(axis),sn=sin(axis);
    for(let i=0;i<8&&rockCount<512;i++){
      const along=(i-3.5)/4*r*.55,across=(random(i+seed)-.5)*r*.46;
      const dn=along*cs-across*sn,de=along*sn+across*cs;
      const u=x+dn*cos(h)+de*sin(h),v=z+de*cos(h)-dn*sin(h);
      const width=r*(.22+.10*random(i+seed+11)),height=r*(i<2?.12:.20+random(i+seed+8)*(kind===2?.48:.28));
      o.position.set(u,-73+height*.28,v);o.scale.set(width,height,width*(kind===1?.54:.82));o.rotation.set(.14*sin(seed+i),h-axis+i*.21,.19*cos(i));o.updateMatrix();
      reefRocks.setMatrixAt(rockCount,o.matrix);reefRocks.setColorAt(rockCount++,color.set(i<2?0x587b72:i%3?0x68746c:0x96927e));
    }
    const t=DeckWaves.time(s);
    for(let j=0;j<33;j++){
      const angle=j*.19+seed,k=r*(.72+.17*sin(j*2.7+seed));
      const dn=k*cos(angle),de=k*sin(angle),u=x+dn*cos(h)+de*sin(h),v=z+de*cos(h)-dn*sin(h),y=surface(s,u,v);
      if(sin(j*.8+t*1.5)<-.4)continue;
      put(u,y+1.45,v,7+sin(t*3+j)*3,1.2,3,j%4?0xc4e5db:0x8ac9c6,h-angle);
    }
  }
  function landmarks(s,d){
    const cell=312,n0=floor(s.north/cell),e0=floor(s.east/cell);
    const radius=d.active?5:3;
    for(let i=n0-radius;i<=n0+radius;i++)for(let j=e0-radius;j<=e0+radius;j++){
      const seed=i*3187+j*1787+22;
      const o={north:cell*(i+.13+.73*random(seed))+7*sin(.24*s.time+seed),
        east:cell*(j+.12+.73*random(seed+1))+7*cos(.17*s.time+seed)};
      const p=local(s,o);
      if(abs(p.x)>1600||abs(p.z)>1550||abs(p.x)<245&&abs(p.z)<80)continue;
      if(d.active&&hypot(p.x-d.x,p.z-d.z)<190)continue;
      const x=p.x+310,z=p.z,y=surface(s,x,z),angle=s.heading*rad+random(seed+2)*PI;
      const k=random(seed+3);
      if(k<.15){
        // Drifting coopered cask, with a visible pair of iron bands.
        put(x,y+1,z,19,12,12,0xaf7745,angle,.12);
        for(const sign of [-1,1])put(x+sign*cos(angle)*6,y+1,z-sign*sin(angle)*6,2,13,13,0x503c35,angle);
      }else if(k<.38){
        put(x,y+1,z,29,3,5,0x653b2a,angle);put(x,y+3,z,27,1,4,0xd29452,angle);
        put(x+3,y+1,z-9,13,3,3,0xa45f38,angle-.28);
      }else if(k<.71){
        for(let t=0;t<5;t++){
          const a=t*2.4+angle;
          put(x+sin(a)*9,y+1,z+cos(a)*9,13,1.4,4,t%2?0x88b97b:0x418870,a+.2);
        }
      }else{
        // A little field of surf, stationary relative to the ocean grid.
        for(let t=0;t<4;t++){
          const a=angle+t*.09;
          put(x+sin(a)*12,y+.7,z+cos(a)*11,11+t*4,1.6,1.8,0x80dee4,a);
        }
      }
      stats.debris++;
    }
  }
  function draw(s,d,channel,mode,sink){
    n=a=rockCount=0;
    particles.visible=air.visible=reefRocks.visible=false;
    Object.assign(stats,{foam:0,trail:0,streaks:0,reefs:0,debris:0,windLength:0,sprayHeight:0,trafficFoam:0});
    if(mode!=='ship')return;
    grid.begin();
    const r=s.speed>0?DeckWaterline.wakePower(s.speed)*max(0,1-sink*3):0;
    if(r>.032)rollers(s,s,r);
    if(sink<=.5)stats.trail=foam(s,'player');
    stats.foam=n;
    const traffic=tracks?.contacts(s,d)||[];
    for(const [i,ship] of traffic.entries()){
      if(ship.sink>.5)continue;
      const speed=DeckWaterline.wash(ship);
      const id=ship.id??'traffic-'+(i+1);
      if(speed>.035)rollers(s,ship,speed,true,id);
      foam(s,id);
    }
    stats.trafficFoam=n-stats.foam;
    if(!d.melee&&d.phase!=='grapple')lines(s,r);
    stats.streaks=a;
    if(!s.fteOcean){if(!s.docked)landmarks(s,d);for(const q of channel.state.reefs)rock(s,q);}
    for(const m of [particles,air,reefRocks]){
      m.count=m===reefRocks?rockCount:m===air?a:n;m.visible=!!m.count;
      if(m.count){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
    }
  }
  return {update,draw,stats};
}
return {create};
})();
