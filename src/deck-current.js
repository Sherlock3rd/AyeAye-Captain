/* Persistent wake samples are deposited in sea space. The camera can turn
   independently, and the stern trail retains its old course through a tack. */
window.DeckCurrent=(()=>{
'use strict';
const T=THREE,{sin,cos,max,min,abs,hypot,floor,PI}=Math;
const {random}=DeckChannel,{rad,offset,local,clamp}=DeckTactics;
function create(scene,world){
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
  const o=new T.Object3D(),color=new T.Color(),point=new T.Vector3();
  const wake=[],stats={foam:0,trail:0,streaks:0,reefs:0,debris:0,windLength:0,sprayHeight:0};
  let n=0,a=0,rockCount=0,last=-10;
  function put(x,y,z,w,h,d,c,angle=0,roll=0,stream=false){
    const mesh=stream?air:particles;
    if(min(w,h,d)<.08||(stream?a:n)>=mesh.instanceMatrix.count)return;
    const index=stream?a++:n++;
    o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,angle,roll);
    o.updateMatrix();mesh.setMatrixAt(index,o.matrix);mesh.setColorAt(index,color.set(c));
  }
  function update(s){
    if(s.travel-last>8.2&&s.speed>.36){
      wake.push({...offset(s,-154,0),heading:s.heading,time:s.time,power:min(1,s.speed/7.2),sea:s.roughness});
      last=s.travel;
    }
    while(wake.length&&(s.time-wake[0].time>13||wake.length>72))wake.shift();
  }
  function surface(s,x,z){return DeckWaves.surface(s,x,z)}
  function rollers(s,r){
    const t=s.time;
    const rough=s.roughness,wind=sin((s.wind?.bearing??0)*rad);
    // Wave height relative to the pitching bow drives pulses of spray.
    // The lee bow sheds a wider sheet. A slow ship throws much less water.
    const contact=surface(s,485,0)+72-s.heave-175*sin(s.pitch);
    const slam=clamp(.45+contact/23,0,1);
    const way=r**1.31;
    for(const side of [-1,1]){
      const blow=1-.29*side*wind*rough;
      const load=rough*(.41+.86*slam)*blow;
      const spray=(3.2+22*load+8*s.squall)*way;
      stats.sprayHeight=max(stats.sprayHeight,spray);
      const drops=Math.ceil(way*(21+32*load));
      // Start at the actual immersed bow. At a standstill the moving bow
      // fan is gone, leaving only the shader's small waterline disturbance.
      for(let i=0;i<drops;i++){
        const seed=i*2.751+side*.413;
        const u=(i*.618+t*(1.62+.45*r-.61*rough))%1;
        const x=494-u*(37+42*r+37*load)+cos(seed)*4;
        const z=side*(10+u*(39+32*r+37*load)+sin(seed)*u*(6+20*load));
        const y=surface(s,x,z),m=(1-u)*r;
        const h=4*u*(1-u)*spray*(.36+.82*abs(cos(seed*3)));
        const c=i%5?0xd4fbff:0x80e6f6;
        put(x,y+1+h,z,m*(5+load*4),1+m*(1+load*4),m*(4+3*load),c,side*.41,-h*.026);
        if(load>.22&&i%2===0)put(x+3,y+2+h*1.42,z+side*8,m*3,3*m,m*3,0xffffff,seed);
      }
      // Bright lip of churn along each side, fed by the bow fan.
      for(let i=0;i<74;i++){
        const u=(i*.618+s.travel*.00264)%1;
        const x=475-u*350;
        const beam=StackShip.slice(-68).beam(x);
        const z=side*(beam+3+sin(t*2+i*3.24)*3+random(i)*9);
        const y=surface(s,x,z);
        const k=r*(.73+.48*load)*(1-u*.58)*(.66+.34*sin(t*4+i));
        put(x,y+1.3,z,4+k*12,1.2+k,1.5+5*k,i%3?0x8be6f1:0xe2fffc,side*.17);
      }
    }
  }
  function foam(s){
    for(const [i,q] of wake.entries()){
      const age=s.time-q.time,intensity=q.power*(1-age/13)**(1.12+q.sea*.75);
      const p=local(s,q),h=(q.heading-s.heading)*rad;
      const c=cos(h),t=sin(h);
      for(const side of [-1,1]){
        for(let j=0;j<4;j++){
          const seed=q.time*6.314+side*2.47+j*8.73;
          const blade=side*(j===3?14+10*sin(seed):35+age*(4+q.power*4+q.sea*4)+sin(seed)*(6+10*q.sea));
          const x=310+p.x-blade*t+cos(seed)*9,z=p.z+blade*c;
          const y=surface(s,x,z);
          const k=intensity*(.61+.39*sin(age*4+seed));
          const col=k>.65?0xe1ffff:k>.4?0xa3edf5:k>.21?0x67d6df:0x54b9c8;
          put(x,y+1.55,z,4+24*k,2*k+1,9*k,col,-h+side*.26);
        }
      }
    }
    stats.trail=wake.length;
  }
  function lines(s,r){
    const angle=(s.wind?.bearing??225)*rad;
    const x=-cos(angle)*(s.wind?.knots??14)-s.speed,z=-sin(angle)*(s.wind?.knots??14);
    const gust=clamp(((s.wind?.knots??14)-19)/11,0,1);
    const strength=(.68+.32*min(1,hypot(x,z)/14))*s.sail*Math.sqrt(r);
    air.material.opacity=.48+.26*gust;
    if(strength<.035)return;
    const drift=Math.atan2(z,x),dx=cos(drift),dz=sin(drift);
    // Short telltales start on the leeches and stay attached to the
    // yardarms. Only a gale can tear longer streaks away from the cloth.
    for(const [i,yard] of (s.wind?.yards||[]).entries()){
      if(s.gear?.[yard.id]?.hp===0)continue;
      const h=[137,119,111][i],span=[80,63,45][i],angle=yard.angle*rad;
      for(const side of [-1,1])for(let j=0;j<(gust>.38?2:1);j++){
        const seed=(i*6+j)*1.428+side*.33;
        const u=(s.time*(.85+gust*.75)+seed+4)%1;
        const y=h+side*.035*span-2-j*19+sin(s.time*3+seed)*.8;
        const sx=yard.x+side*sin(angle)*(span*.96-j*2);
        const sz=-10+side*cos(angle)*(span*.96-j*2);
        point.set(sx,y,sz).applyMatrix4(world.root.matrixWorld);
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
    if(q.id?.startsWith('island-'))return;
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
    for(let j=0;j<33;j++){
      const angle=j*.19+seed,k=r*(.72+.17*sin(j*2.7+seed));
      const dn=k*cos(angle),de=k*sin(angle),u=x+dn*cos(h)+de*sin(h),v=z+de*cos(h)-dn*sin(h),y=surface(s,u,v);
      if(sin(j*.8+s.time*1.5)<-.4)continue;
      put(u,y+1.45,v,7+sin(s.time*3+j)*3,1.2,3,j%4?0xc4e5db:0x8ac9c6,h-angle);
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
    Object.assign(stats,{foam:0,streaks:0,reefs:0,debris:0,windLength:0,sprayHeight:0});
    if(mode!=='ship')return;
    const r=min(1,s.speed/7.2)*max(0,1-sink*3);
    if(r>.045&&s.shipId!=='cutter2')rollers(s,r);
    if(s.shipId!=='cutter2')foam(s);stats.foam=n;
    if(!d.melee&&d.phase!=='grapple')lines(s,r);
    stats.streaks=a;
    if(!s.fteOcean){landmarks(s,d);for(const q of channel.state.reefs)rock(s,q);}
    for(const m of [particles,air,reefRocks]){
      m.count=m===reefRocks?rockCount:m===air?a:n;m.visible=!!m.count;
      if(m.count){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
    }
  }
  return {update,draw,stats};
}
return {create};
})();
