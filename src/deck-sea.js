// Orthographic sea. Geometry, foam and lighting share the hull's local coordinates.
window.deckWater=function(scene,foamRibbons=DeckWake(scene)){
  const T=THREE;
  // One radial texture row per island keeps shoals on the same coastline
  // as the chart and the ground, including the reversed eastern port.
  const islands=DeckWorld.islands,N=256,strip=new Uint8Array(islands.length*N);
  islands.forEach((island,row)=>{
    for(let i=0;i<N;i++)strip[row*N+i]=Math.round(255*DeckWorld.coast(island,2*Math.PI*i/N));
  });
  const coasts=new T.DataTexture(strip,N,islands.length,T.RedFormat,T.UnsignedByteType);
  coasts.wrapS=T.RepeatWrapping;coasts.magFilter=coasts.minFilter=T.LinearFilter;coasts.needsUpdate=true;
  const u={
    coast:{value:coasts},bays:{value:Array.from({length:5},()=>new T.Vector4())},
    waterMass:{value:new T.Vector3()},daylight:{value:1}, lampSpill:{value:Array.from({length:8},()=>new T.Vector4())}, clock:{value:0}, drift:{value:0}, run:{value:1}, rough:{value:0},
    bands:{value:null}, front:{value:null},amp:{value:1}, wake:{value:1},hullScale:{value:new T.Vector2(1,1)},
    track:{value:new T.Vector4()},curve:{value:0},vortex:{value:new T.Vector4()},
    lairAxis:{value:new T.Vector2(1,0)},submergedArms:{value:Array.from({length:8},()=>new T.Vector4())},
    vessels:{value:Array.from({length:12},()=>new T.Vector4())},vesselMotion:{value:Array.from({length:12},()=>new T.Vector2())}
  };
  const material=new T.ShaderMaterial({
    uniforms:u, side:T.DoubleSide,
    vertexShader:`
      attribute vec4 spectralGain;
      uniform vec4 bands[${DeckWaves.count}];
      uniform float rough,amp;
      uniform vec4 vortex;
      uniform vec2 front;
      varying vec2 pos;
      varying vec2 swell;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        pos=w.xz;
        vec2 p=pos-vec2(310.,0.);
        float height=0.;
        vec2 slope=vec2(0.);
        for(int j=0;j<${DeckWaves.count};j++){
          vec4 b=bands[j];
          float angle=dot(p,b.xy)+b.z;
          b.w*=j<3||j==11||j==12?spectralGain.x:j<6||j==13?spectralGain.y:spectralGain.z;
          height+=b.w*sin(angle);
          slope+=b.xy*(b.w*cos(angle));
        }
        w.y+=amp*(height+.21*rough*(height*height-.17));
        swell=vec2(height,dot(slope,vec2(31.,-22.))*(1.+.42*rough*height));
        float d=(p.x+.38*p.y-front.x)/46.;
        float strength=front.y*spectralGain.w;
        float peak=exp(-d*d)*strength;
        w.y+=49.*peak-13.*strength*exp(-.20*(d-1.7)*(d-1.7));
        swell+=vec2(peak*1.65,-d*peak*3.);
        if(vortex.z>0.){
          float r=length(pos-vortex.xy);
          float curl=(r-262.)/51.;
          w.y+=vortex.z*(6.5*exp(-curl*curl)-12.*exp(-r*r/26000.));
        }
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:`
      uniform vec3 waterMass;
      uniform float clock,drift,run,rough,wake,curve,daylight;uniform vec2 hullScale;
      uniform sampler2D coast;
      uniform vec4 bays[5];
      uniform vec4 lampSpill[8];
      uniform vec4 track,vortex;
      uniform vec2 lairAxis;
      uniform vec4 submergedArms[8];
      uniform vec4 vessels[12];
      uniform vec2 vesselMotion[12];
      varying vec2 pos,swell;
      float hash(vec2 p) {
        vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float field(vec2 p){
        vec2 f=fract(p),i=floor(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
      }
      // The entire mantle stays below the surface. Light passing through
      // ripples distorts its outline and the submerged roots of the arms.
      float leviathan(vec2 delta,float time,float rip){
        vec2 p=mat2(lairAxis.x,-lairAxis.y,lairAxis.y,lairAxis.x)*delta;
        p+=vec2(swell.y,swell.x)*7.+vec2(6.,-9.)*(rip-.5);
        p+=vec2(3.5*sin(.072*p.y-time*1.73),4.*sin(.045*p.x+.76*time));
        float approach=1.-smoothstep(.0,4.5,time);
        float breath=sin(time*1.68);
        vec2 center=vec2(-322.-approach*180.+19.*sin(.86*time),-30.+26.*cos(.89*time));
        vec2 mantle=(p-center)/vec2(180.+breath*8.,140.-breath*6.);
        mantle.y-=.21*mantle.x;
        mantle.y*=1.+.24*mantle.x+.036*sin(21.*mantle.x+time);
        float d=length(mantle);
        float shade=1.-smoothstep(.84,1.09,d);
        // Each shadow bends independently and ends exactly at the position
        // where its corresponding arm rises out of the water.
        for(int j=0;j<8;j++){
          vec4 limb=submergedArms[j];
          if(limb.z<=0.)continue;
          vec2 root=center+vec2(81.,sign(limb.y)*44.);
          vec2 axis=limb.xy-root;
          float u=clamp(dot(p-root,axis)/max(1.,dot(axis,axis)),0.,1.);
          vec2 across=vec2(axis.y,-axis.x)/max(1.,length(axis));
          float bend=u*(1.-u)*(limb.w+45.*sin(time*.98+u*8.+float(j)*2.3));
          float span=length(p-root-u*axis-across*bend);
          float width=mix(39.,25.,u);
          shade=max(shade,limb.z*(1.-smoothstep(width-11.,width+19.,span)));
        }
        return shade;
      }
      void main(){
        vec2 q=floor(pos*.53)*1.89;
        float t=clock;
        vec2 uv=mat2(track.z,track.w,-track.w,track.z)*(q-vec2(310.,0.))+track.xy;
        uv+=vec2(310.+2.*t,sin(t+uv.x*.04)*(1.6+2.5*rough));
        float tide=field(uv/vec2(135.,94.))*.65+field(uv/vec2(72.,41.))*.35;
        float rip=field(uv/vec2(24.,9.)+t*.17)+.3*field(uv/vec2(9.,8.));
        float relief=swell.x*.52+swell.y*.79;
        float tone=smoothstep(.05,.95,(8.*tide+1.6*rip+(1.+rough*3.1)*relief)/10.);
        vec3 abyss=mix(vec3(.023,.32,.525),vec3(.025,.081,.186),rough);
        vec3 shallows=mix(vec3(.042,.717,.78),vec3(.08,.375,.478),rough);
        // Shifting sandbanks and silver ripples follow world coordinates.
        abyss=mix(abyss,vec3(.018,.49,.51),waterMass.x);
        shallows=mix(shallows,vec3(.31,.93,.79),waterMass.x);
        vec3 sea=mix(abyss,shallows,tone);
        sea=mix(sea,vec3(.36,.76,.91),waterMass.y*(.14+.32*tone));
        sea=mix(sea,vec3(.095,.19,.32),.42*waterMass.z);
        sea+=vec3(.17,.17,.12)*waterMass.x*smoothstep(.58,.83,tide);
        sea+=vec3(.45,.46,.36)*waterMass.y*step(1.02,rip);
        sea+=vec3(.035,.075,.07)*step(.94,rip);
        float gleam=step(1.057,rip)*smoothstep(.0,.7,sin(t*2.+hash(floor(q/vec2(12.,6.)))*25.));
        sea=mix(sea,vec3(.64,1.,.94),gleam*(.94-.71*rough));
        // Break into short foam lines only near high wave crests.
        float cap=step(1.27-.59*rough,swell.x+.36*(rip-.42)+.24*swell.y)*step(.40,rip)*rough;
        vec3 foamTint=mix(vec3(.74,1.,.95),vec3(.63,.846,.89),rough);
        sea=mix(sea,foamTint,cap*(.32+.49*rip));
        // A shallow jade shelf darkens over submerged stone. Thin parallel
        // fronts wash in on the beach but leave open shipping lanes clear.
        for(int i=0;i<5;i++){
         vec4 b=bays[i];
         if(b.z==0.)break;
         vec2 delta=q-b.xy;
         float range=length(delta),radius=abs(b.z);
         if(range>radius+275.)continue;
         vec2 local=mat2(track.z,track.w,-track.w,track.z)*delta*sign(b.z);
         float angle=atan(local.y,local.x)/6.2831853+.001953125;
         float offshore=range-radius*texture2D(coast,vec2(angle,b.w)).r;
         float d=offshore+9.*(rip-.5)+3.*swell.x;
         float shoal=1.-smoothstep(0.,260.,d);
         vec3 jade=mix(vec3(.045,.53,.63),vec3(.18,.83,.76),.52*tide+.48*tone);
         jade=mix(jade,vec3(.72,.94,.78),.53*(1.-smoothstep(2.,50.,d)));
         sea=mix(sea,jade,shoal*(.94-.41*rough));
         float wash=(1.-smoothstep(1.,10.,abs(d-8.-4.*sin(t*1.7+angle*26.))))*.93;
         float surge=(1.-smoothstep(1.,6.,abs(d-32.-7.*cos(t*1.13+angle*14.))))*.57;
         sea=mix(sea,vec3(.9,1.,.95),max(wash,surge)*smoothstep(.32,.79,rip));
        }
        vec2 originalQ=q;q=(q-vec2(310.,0.))/hullScale+vec2(310.,0.);
        float side=abs(q.y);
        float dx=clamp(q.x,164.,404.);
        float radius=length(vec2((q.x-dx)*.57,q.y));
        float shade=length(vec2((q.x-dx-10.)*.54,q.y-9.));
        sea=mix(sea,abyss*.52,wake*.82*(1.-smoothstep(30.,78.,shade+7.*rip)));
        // Two diverging stern trails, a lower-contrast patch of churned water
        // down the middle, and two narrow bow wakes. Furling calms all three.
        float rear=154.-q.x;
        float bend=sin(q.x*.039+drift*.041+q.y*.017)*(3.+4.*rough);
        float aftSide=abs(q.y-curve*max(0.,rear)*max(0.,rear)*.0017);
        float crest=aftSide-44.-(.10+.08*run+.06*rough)*rear+bend;
        float trail=smoothstep(-35.,3.,rear)*(1.-smoothstep(0.,45.+420.*run,rear));
        float churn=step(aftSide,38.+rear*.12)*step(.58,rip)*.28;
        float edge=step(abs(crest),3.+rough*6.+rip*8.)*step(.55-rough*.08,rip);
        float aft=trail*max(churn,edge)*run*(1.-smoothstep(0.,80.,rear));
        float bowWave=step(abs(side-16.-(.23+.19*run+.09*rough)*(486.-q.x)+bend),2.+5.*rip+6.*rough)
          *smoothstep(420.-run*87.,458.,q.x)*step(q.x,487.)*step(.52-.13*rough,rip)*run;
        float froth=step(40.,radius)*step(radius,48.+rip*(5.+8.*run+6.*rough))*step(.54,rip);
        float rim=froth*min(1.,.13+rough*.32+run*.7);
        float foam=clamp(max(rim,max(bowWave,aft))*(.40+.62*rip),0.,1.);
        sea=mix(sea,foamTint,foam*wake);
        q=originalQ;
        for(int vessel=0;vessel<12;vessel++){
         vec4 enemy=vessels[vessel];float foeWake=vesselMotion[vessel].x,foeSpeed=vesselMotion[vessel].y;
         if(foeWake<=0.)continue;
          vec2 p=mat2(enemy.z,-enemy.w,enemy.w,enemy.z)*(q-enemy.xy);
          float hull=length(vec2((p.x-clamp(p.x,-157.,170.))*.67,p.y-6.));
          sea=mix(sea,abyss*.54,.86*foeWake*(1.-smoothstep(17.,56.,hull+6.*rip)));
          float stern=-p.x-157.;
          float crest2=abs(p.y)-38.-.2*stern+4.*sin(.055*p.x+clock);
          float trail2=smoothstep(-20.,12.,stern)*(1.-smoothstep(0.,30.+275.*foeSpeed,stern));
          float waves=(1.-smoothstep(0.,80.,stern))*trail2*max(step(abs(crest2),6.+rip*9.),.36*step(abs(p.y),33.+stern*.16));
          float rim2=step(28.,hull)*step(hull,38.+rip*9.);
          sea=mix(sea,foamTint,foeWake*step(.54,rip)*max(max(waves*foeSpeed,rim2*(.2+.65*foeSpeed)),foeSpeed*step(abs(abs(p.y)-10.-.4*(170.-p.x)),9.+rip*6.)*step(105.,p.x)*step(p.x,173.)));
        }
        if(vortex.z>0.){
          vec2 rel=q-vortex.xy;
          float r=length(rel),u=vortex.w;
          float angle=atan(rel.y,rel.x+.0001);
          float fade=vortex.z*(1.-smoothstep(310.,438.,r));
          float spiral=angle*6.+r*.061-u*3.7;
          vec2 curl=vec2(r*.034-u*.52,sin(spiral)*.68+u*.27);
          float noise=field(curl+rel*.006);
          float strand=cos(spiral+noise*2.4+.46*sin(3.*spiral-u*4.));
          float limb=smoothstep(.34,.92,strand)*smoothstep(.14,.65,noise+(.6-rip)*.37);
          float crest=smoothstep(.62,.98,sin(r*.073+3.*angle-u*2.8+noise*4.));
          float salt=clamp(limb*.8+crest*step(.49,noise)*.66,0.,1.);
          vec3 deep=mix(vec3(.014,.068,.116),sea*.86,smoothstep(50.,375.,r));
          deep+=vec3(.01,.17,.21)*(.3+.65*noise)*smoothstep(.18,.87,strand);
          vec3 edge=mix(vec3(.05,.46,.53),vec3(.84,1.,.95),smoothstep(.4,.86,salt));
          sea=mix(sea,mix(deep,edge,salt*smoothstep(38.,162.,r)),fade);
          if(r<780.){
            float shade=leviathan(rel,u,rip)*min(1.,vortex.z*1.55);
            // Keep the foam and glints on the surface, over the silhouette.
            vec3 abyssal=vec3(.006,.018,.063)+sea*(.052+.13*rip);
            abyssal+=vec3(.005,.026,.037)*step(.91,rip);
            sea=mix(sea,abyssal,shade*(1.-.34*salt*fade));
          }
        }
        sea*=.26+.74*daylight;
        for(int i=0;i<8;i++){
          vec4 lamp=lampSpill[i];
          float distanceToLight=length(q-lamp.xy);
          float glow=exp(-pow(distanceToLight/max(lamp.w,1.),2.)*2.4)*lamp.z;
          float reflection=.35+.36*rip+.46*smoothstep(.42,.78,tide*rip+.24*tone);
          sea+=vec3(.33,.16,.049)*glow*reflection;
        }
        gl_FragColor=vec4(sea,1.);
      }`
  });
  // One grid with a fine patch around the vessel. The outer rings are sparse
  // because low camera angles can see several thousand units away.
  const grid=new T.PlaneGeometry(2,2,DeckWaves.width,DeckWaves.depth);
  const points=grid.getAttribute('position');
  const gains=new T.BufferAttribute(new Float32Array(points.count*4),4);
  for(let i=0;i<points.count;i++){
    const row=DeckWaves.width+1;
    const x=DeckWaves.xs[i%row],z=DeckWaves.zs[Math.floor(i/row)];
    points.setXY(i,x,-z);gains.setXYZW(i,...DeckWaves.filter(x,z));
  }
  grid.setAttribute('spectralGain',gains);
  const water=new T.Mesh(grid,material);
  water.rotation.x=-Math.PI/2;
  water.position.set(310,DeckWaves.mean,0);
  scene.add(water);
  water.renderOrder=-10;
  const streaks=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,
    uniforms:{clock:u.clock,rain:{value:0},slant:{value:0}},
    vertexShader:`void main(){gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform float clock,rain,slant;
      float drop(vec2 pixel,float speed,float scale){
        vec2 p=pixel/scale;
        p.x+=p.y*slant;
        p.y+=clock*speed;
        p/=vec2(33.,65.);
        vec2 cell=floor(p);
        vec3 q=fract(vec3(cell.xyx)*vec3(.1117,.1263,.1337));
        q+=dot(q,q.yzx+33.33);
        vec2 r=fract((q.xy+q.yz)*q.zx);
        vec2 d=abs(fract(p)-(.13+.74*r));
        return step(d.x,.014)*step(d.y,.08)*step(r.y,rain*.77);
      }
      void main(){
        vec2 p=floor(gl_FragCoord.xy);
        float drops=drop(p,300.,1.)+.6*drop(p+531.,252.,.73);
        gl_FragColor=vec4(.69,.87,1.,drops*(.19+.24*rain));
      }`
  }));
  streaks.frustumCulled=false;streaks.renderOrder=10;scene.add(streaks);
  return (state,inspect=false,sink=0,yaw=0,duel)=>{
    u.daylight.value=state.daylight??1;
    const own=(state.lampSpill||[]).filter(p=>p[2]>0),spills=[...own.filter((_,i)=>i%Math.max(1,Math.ceil(own.length/4))===0).slice(0,4),...(state.enemyLampSpill||[])].slice(0,8);
    u.clock.value=state.time;
    const whirl=state.vortex;
    if(whirl){
      u.vortex.value.set(whirl.x,whirl.z,whirl.amount,whirl.time);
      u.lairAxis.value.set(Math.cos(whirl.angle),Math.sin(whirl.angle));
      u.submergedArms.value.forEach((v,i)=>{
        const a=whirl.arms[i];
        if(!a){v.set(0,0,0,0);return}
        v.set(a.x,a.z,a.hp>0?1:.38,72*Math.sin(a.wave+whirl.time*.93));
      });
    }
    else u.vortex.value.z=0;
    const bearing=state.heading*Math.PI/180;
    u.track.value.set(state.north,state.east,Math.cos(bearing),Math.sin(bearing));
    const nearest=state.fteOcean?[]:islands.map((q,i)=>({q,i,n:q.north-state.north,e:q.east-state.east}))
      .filter(v=>Math.hypot(v.n,v.e)<v.q.r+2900).sort((a,b)=>Math.hypot(a.n,a.e)-a.q.r-Math.hypot(b.n,b.e)+b.q.r);
    const near=nearest.find(v=>v.q.port&&Math.hypot(v.n,v.e)<v.q.r+1200);
    if(near&&u.daylight.value<.62){
      const {n,e,q}=near,c=Math.cos(bearing),sn=Math.sin(bearing),sign=q.port==='b'?-1:1;
      const quayZ=DeckHarborGeometry.layout(q.port).quayZ,dim=1.27*(.62-u.daylight.value);
      const lights=q.port==='a'?[[-625,quayZ],[-315,quayZ],[-120,quayZ],[139,quayZ]]:
        [[-275,413],[-130,quayZ],[130,quayZ],[210,427]];
      for(const [x,z]of lights){
        const N=n+sign*x,E=e+sign*z;
        spills.push([310+N*c+E*sn,E*c-N*sn,dim,138]);
      }
    }
    u.lampSpill.value.forEach((v,i)=>v.fromArray(spills[i]||[0,0,0,1]));
    u.bays.value.forEach((v,i)=>{
      if(!nearest[i]){v.set(0,0,0,0);return}
      const {q,n,e,i:row}=nearest[i],c=Math.cos(bearing),sn=Math.sin(bearing);
      v.set(310+n*c+e*sn,e*c-n*sn,q.port==='b'?-q.r:q.r,(row+.5)/islands.length);
    });
    u.curve.value+=((state.turnRate||0)/19-u.curve.value)*(1-Math.exp(-Math.max(0,state.time-(u.last??0))*.84));
    u.last=state.time;
    u.drift.value=state.travel;
    u.rough.value=state.roughness;
    u.waterMass.value.set(state.environment?.jade||0,state.environment?.silver||0,state.rain||0);
    u.run.value=DeckWaterline.wakePower(state.speed);
    const spec=DeckWaves.params(state);u.bands.value=spec.data;u.amp.value=spec.amp;u.front.value=spec.front;
    // In inspection views the outer sea is a backdrop. Only compartment
    // water occludes the deck, even when the ship rolls below a high crest.
    material.depthWrite=!inspect;
    const profile=DeckWaterline.profile(state);
    u.wake.value=Math.max(0,1-sink*3);
    u.hullScale.value.set(profile.length/356,profile.width/48);
    const traffic=[...(state.trafficWakes||[])];
    if(duel?.active)traffic.push({...duel.foe,id:duel.worldId||'combat-main',wake:duel.result==='sunk'?Math.max(0,1-duel.after/4):1});
    u.vesselMotion.value.forEach(v=>v.set(0,0));
    if(!inspect)traffic.slice(0,12).forEach((ship,i)=>{const a=(ship.heading-state.heading)*Math.PI/180,n=ship.north-state.north,e=ship.east-state.east;
      u.vessels.value[i].set(310+n*Math.cos(bearing)+e*Math.sin(bearing),e*Math.cos(bearing)-n*Math.sin(bearing),Math.cos(a),Math.sin(a));
      u.vesselMotion.value[i].set(ship.wake??1,DeckWaterline.wakePower(ship.speed));
    });
    foamRibbons.draw({...state,trafficWakes:traffic},inspect||sink>.5);
    streaks.visible=state.rain>.025;
    streaks.material.uniforms.rain.value=state.rain;
    streaks.material.uniforms.slant.value=-.52*Math.cos((state.wind?.bearing??225)*Math.PI/180+yaw);
  };
};
