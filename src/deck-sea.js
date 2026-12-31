// Orthographic sea. Geometry, foam and lighting share the hull's local coordinates.
window.deckWater=function(scene,foamRibbons=DeckWake(scene),arena=false){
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
    ramWave:{value:new T.Vector4()},
    sharkBend:{value:0},shark:{value:new T.Vector4()},sharkMotion:{value:new T.Vector4(0,0,0,0)},breakers:{value:Array.from({length:7},()=>new T.Vector4())},
    landing:{value:new T.Vector4()},dockLayout:{value:new T.Vector4()},shops:{value:Array.from({length:4},()=>new T.Vector4())},
    coast:{value:coasts},bays:{value:Array.from({length:5},()=>new T.Vector4())},
    stormShade:{value:0},waterMass:{value:new T.Vector3()},daylight:{value:1}, lampSpill:{value:Array.from({length:8},()=>new T.Vector4())}, clock:{value:0}, drift:{value:0}, run:{value:1}, rough:{value:0},
    bands:{value:null}, front:{value:null},amp:{value:1}, wake:{value:1},hullScale:{value:new T.Vector2(1,1)},mirror:{value:0},
    track:{value:new T.Vector4()},cliff:{value:new T.Vector3()},curve:{value:0},vortex:{value:new T.Vector4()},
    riseOrigin:{value:Array.from({length:3},()=>new T.Vector4())},
    riseTime:{value:Array.from({length:3},()=>new T.Vector4(-1,0,0,0))},
    lairAxis:{value:new T.Vector2(1,0)},submergedArms:{value:Array.from({length:8},()=>new T.Vector4())},
    vessels:{value:Array.from({length:12},()=>new T.Vector4())},vesselMotion:{value:Array.from({length:12},()=>new T.Vector2())}
  };
  const material=new T.ShaderMaterial({
    // Sinking hulls draw before this surface. Keep opaque ordering and
    // depth testing so exposed planks stay dry and ordinary ships occlude
    // the wreck. Only fragments over a flooded hull transmit light.
    uniforms:u, side:T.DoubleSide,blending:T.CustomBlending,
    blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor,
    vertexShader:`
      attribute vec4 spectralGain;
      attribute vec4 breach;
      varying vec4 displacement;
      uniform vec4 bands[${DeckWaves.count}];
      uniform float rough,amp;
      uniform vec4 vortex;
      uniform float sharkBend;
      uniform vec4 shark,sharkMotion,breakers[7];
      varying float stirred;
      float fishHeight(vec2 pt){
        vec2 d=pt-shark.xy;
        float x=dot(d,shark.zw),z=dot(d,vec2(-shark.w,shark.z));
        float y=0.;
        if(sharkMotion.x>0.&&x<315.&&x> -1010.&&abs(z)<630.){
          float turn=clamp((-x-54.)/465.,0.,1.35);
          z-=sharkBend*turn*turn;
          float r=224.-x,depth=24.+max(0.,r)*.031;
          float n=(abs(z)-27.-.373*r-8.*sin(.032*r+3.8*sharkMotion.z))/depth;
          float taper=smoothstep(-63.,72.,r)*(1.-smoothstep(465.,1155.,r));
          float f=(z-sharkMotion.y+26.*sin(.026*x+4.*sharkMotion.z))/67.;
          float tail=smoothstep(185.,337.,-x)*smoothstep(-910.,-518.,x);
          y=sharkMotion.x*(taper*(13.*exp(-n*n)-5.*exp(-.55*(n-1.6)*(n-1.6))+
            4.8*exp(-.65*(n-3.1)*(n-3.1)))+tail*exp(-f*f)*(6.+4.*sin(.052*x+5.*sharkMotion.z)));
        }
        for(int i=0;i<7;i++){
          vec4 a=breakers[i];
          if(a.w==0.)continue;
          float n=(length(pt-a.xy)-a.z)/(20.+.042*a.z);
          if(abs(n)<5.)y+=a.w*(exp(-n*n)-.44*exp(-.66*(n+1.62)*(n+1.62)));
        }
        return y;
      }
      uniform vec2 front;
      uniform vec4 ramWave;
      varying vec2 pos;
      varying vec2 swell,packet;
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
        packet=vec2(peak*1.65,-d*peak*3.);
        if(vortex.z>0.){
          float r=length(pos-vortex.xy);
          float curl=(r-262.)/51.;
          w.y+=vortex.z*(6.5*exp(-curl*curl)-12.*exp(-r*r/26000.));
        }
        // The surface itself occludes the keel and the lower spray.
        w.y+=breach.x;
        displacement=breach;
        stirred=sharkMotion.w>0.?fishHeight(p):0.;
        w.y+=stirred;
        if(ramWave.w>0.){
          float q=distance(pos,ramWave.xy)-ramWave.z;
          w.y+=ramWave.w*(17.*exp(-q*q/620.)-7.*exp(-(q+34.)*(q+34.)/820.)+6.*exp(-(q+70.)*(q+70.)/530.));
        }
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:`
      uniform vec3 waterMass;
      uniform vec4 ramWave;
      uniform float stormShade;
      uniform float clock,drift,run,rough,wake,curve,daylight,mirror;uniform vec2 hullScale;
      uniform sampler2D coast;
      uniform vec4 bays[5],landing,shops[4];
      uniform vec4 dockLayout;
      uniform vec4 lampSpill[8];
      uniform vec4 track,vortex;
      uniform vec3 cliff;
      uniform vec4 riseOrigin[3],riseTime[3];
      varying vec4 displacement;
      uniform vec2 lairAxis;
      uniform vec4 submergedArms[8];
      uniform vec4 vessels[12];
      uniform vec2 vesselMotion[12];
      uniform vec4 bands[${DeckWaves.count}];
      varying vec2 pos,swell,packet;
      varying float stirred;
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
      // A convex or concave lens across each moving band. The physical
      // phase is shared with the hull. Group energy follows local gusts.
      vec3 wave(vec4 b,vec2 p){
        float a=dot(p,b.xy)+b.z;
        return b.w*vec3(sin(a),b.xy*cos(a));
      }
      vec3 surfaceWaves(vec2 p,vec2 shift,vec2 mixWind,out vec3 swellBand){
        vec2 a=p+shift;
        vec2 b=p+vec2(-shift.y,shift.x)*.68;
        vec3 deep=wave(bands[0],p)*(.86+.68*mixWind.y)
                 +wave(bands[1],p)*(.92-.74*mixWind.x)
                 +wave(bands[2],p)*(.94+.83*mixWind.x);
        vec3 longFace=wave(bands[3],a)+wave(bands[4],b)*.63;
        vec3 chop=wave(bands[5],p+shift*.54)+wave(bands[6],b)*.81+wave(bands[8],a)*.58;
        swellBand=deep+longFace*(.69+.86*mixWind.x);
        if(bands[11].w>0.)swellBand+=wave(bands[11],p)+wave(bands[12],p)+wave(bands[13],b);
        return swellBand+chop*(.57-.75*mixWind.y);
      }
      // Piecewise planes at oblique angles. No repeating tile or fixed
      // diagonal highlight. Edge intensity comes from the neighbouring faces.
      float planeLight(vec2 p){
        vec2 i=floor(p),f=fract(p);
        float a=hash(i),b=hash(i+vec2(1,0)),c=hash(i+vec2(0,1)),d=hash(i+1.);
        return a+(b-a)*f.x+(c-a)*f.y+(a+d-b-c)*max(f.x+f.y-1.,0.);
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
        vec2 q=pos;
        float t=clock;

        vec2 offsetFromShip=q-vec2(310.,0.);
        mat2 bearing=mat2(track.z,track.w,-track.w,track.z);
        vec2 world=bearing*offsetFromShip+track.xy+vec2(310.,0.);
        const mat2 R=mat2(.798636,.601815,-.601815,.798636);
        const mat2 S=mat2(.438371,-.898794,.898794,.438371);
        // Two oblique group scales drift through chart space at different
        // rates. Zooming never rearranges them or changes their speed.
        vec2 currents=vec2(field(R*world/vec2(262.,356.)+t*vec2(.026,-.011)),
                           field(S*world/vec2(199.,209.)+t*vec2(-.017,.031)))-.5;
        vec2 warped=world+currents*vec2(138.,126.);
        float reach=smoothstep(130.,393.,length(offsetFromShip));
        vec2 shift=mat2(track.z,-track.w,track.w,track.z)*(currents*vec2(106.,98.))*reach;
        vec3 swellBand;
        vec3 form=surfaceWaves(offsetFromShip,shift,currents*reach,swellBand);
        vec2 slope=form.yz*(1.+.42*rough*form.x);
        vec2 refraction=bearing*slope;
        if(riseTime[0].x>=0.)refraction+=bearing*displacement.yz*.151;
        vec2 rolling=vec2(form.x,dot(refraction,vec2(30.,-23.)));
        vec2 ocean=mix(swell,rolling,reach)+packet;
        // Pigment follows the moving wave facets. Preserve broad shadow
        // shapes at low light and reserve the palest ink for broken ridges.
        float cloud=clamp(.62*rough+.29*waterMass.z,0.,1.);
        float clearWater=1.-.47*cloud;
        vec2 uv=world+refraction*82.+currents*23.+vec2(1.8*t,-.81*t);
        float basin=field(R*warped/vec2(733.,559.)+vec2(3.7,29.));
        float shelf=field(S*(warped+122.*refraction)/vec2(205.,145.)+vec2(11.,2.));
        vec2 lens=world+currents*32.+93.*refraction+vec2(2.1,-1.24)*t;
        vec2 cell=vec2(planeLight(lens/vec2(115.,61.)),planeLight(S*lens/vec2(49.,99.)+vec2(7.,4.)));
        float tide=.40*basin+.32*shelf+.28*cell.y;
        vec2 chopUV=(R*uv)/vec2(19.,8.)+t*vec2(.12,.14);
        float rip=field(chopUV)+.32*field(S*uv/vec2(7.,12.)-t*.11);
        float sunSlope=dot(refraction,vec2(29.,-31.));
        float relief=.65*ocean.x+.31*ocean.y;
        float face=smoothstep(-.143,.19,.65*sunSlope+.20*ocean.x+.86*(cell.x-.5)+.26*currents.x);
        float tone=clamp(.465+.82*(tide-.5)+(.121+.132*rough)*relief+.015*(rip-.59),0.,1.);
        vec3 abyss=mix(vec3(.028,.248,.341),vec3(.024,.305,.344),waterMass.x);
        vec3 shallows=mix(vec3(.069,.528,.562),vec3(.118,.607,.583),waterMass.x);
        abyss=mix(abyss,vec3(.024,.106,.161),cloud);
        shallows=mix(shallows,vec3(.092,.332,.367),cloud);
        // Group the broad light and dark planes in three brush values.
        float tint=.68*tone+.165*smoothstep(.361,.427,tone)+.155*smoothstep(.592,.667,tone);
        vec3 sea=mix(abyss,shallows,tint);
        sea=mix(sea,vec3(.33,.622,.696),waterMass.y*(.15+.25*tone));
        sea=mix(sea,vec3(.129,.227,.27),.35*waterMass.z);
        float cut=cell.x-.69*cell.y-.121+.034*ocean.y;
        float facet=abs(cut);
        float jade=smoothstep(.30,.774,tide+.07*ocean.x+.17*currents.y);
        float footprint=max(fwidth(world.x),fwidth(world.y));
        float soft=1.-smoothstep(1.63,6.11,footprint);
        float ridge=1.-smoothstep(.008,.042,facet);
        float focus=jade*smoothstep(.32,.72,cell.y+.27*currents.x+.11*ocean.x)*(.56+.44*soft)*clearWater;
        sea+=vec3(.028,.064,.055)*(face-.42);
        sea+=vec3(.029,.092,.063)*(jade+.41*waterMass.x)*clearWater;
        sea+=vec3(.024,.058,.063)*(cell.x-.53);
        sea+=vec3(.019,.039,.041)*(smoothstep(-.016,.024,cut)-.5);
        sea+=vec3(.154,.144,.102)*focus*ridge*(.14+.67*face);
        sea+=vec3(.069,.101,.073)*focus*(1.-smoothstep(.006,.245,facet));
        float sunPath=smoothstep(.48,.925,field(R*warped/vec2(411.,713.)+vec2(14.9,2.7)));
        float lightPatch=smoothstep(.533,.945,.81*cell.y+.19*shelf+.16*sunSlope+.12*ocean.x+.12*currents.x+.24*sunPath);
        sea+=vec3(.177,.117,.056)*sunPath*(.17+.83*lightPatch)*(1.-cloud);
        float gleam=smoothstep(.965,1.17,rip)*smoothstep(.16,.69,ocean.y+.24)*(.023+.977*lightPatch);
        float glint=1.-smoothstep(.02,.17,abs(ocean.x+.52*rip-.87));
        float silver=field(uv/vec2(37.,5.3)+.23*t);
        float stripe=smoothstep(.74,.961,silver)*smoothstep(.625,1.02,rip)*lightPatch;
        float sheen=(gleam*(.14+1.14*glint)*(.53+.47*soft)
                    +(1.31+.49*sunPath)*stripe*soft)*(.44+.56*daylight)*(1.-.74*cloud);
        sea=mix(sea,mix(vec3(1.,.927,.712),vec3(.72,.866,.884),cloud),min(1.,sheen));
        sea+=vec3(.11,.13,.14)*waterMass.y*smoothstep(.96,1.19,rip);
        // Low-frequency windward slopes give each breaker a long spine.
        // Use the original phases, including the passing rogue-wave front,
        // rather than painting foam wherever the water happens to be high.
        vec2 wind=normalize(bands[0].xy);
        float windward=dot(swellBand.yz,wind)*33.+packet.y;
        float peak=.61*ocean.x+.39*swellBand.x+.15*packet.x+.13*currents.x;
        float roller=smoothstep(.18,.89,packet.x);
        float fold=mix(.74*windward+.26*ocean.y,packet.y,roller)-.075+.127*(cell.y-.53)+.061*(rip-.64);
        float gradient=clamp(.59*fwidth(fold),.003,.106);
        float crown=smoothstep(.213,.87,peak);
        float topLine=1.-smoothstep(.014,.055+gradient,abs(fold));
        float washout=1.-smoothstep(.017,.29,abs(fold));
        float spritz=smoothstep(.396,.77,.56*rip+.316*silver+.202*cell.x-.14*currents.x);
        float broken=smoothstep(.227,.706,.55*cell.x+.41*silver-.24*currents.y);
        float spilling=crown*(.112+.89*rough)*(.43+.57*broken)+.215*roller;
        float troughLine=1.-smoothstep(.011,.032+gradient,abs(fold-.098));
        sea+=vec3(.058,.176,.143)*crown*(.24+.76*washout)*(.36+.64*rough);
        sea-=vec3(.027,.072,.082)*troughLine*spilling*(.41+.59*spritz)*(.69+.31*soft);
        vec3 foamTint=mix(vec3(.85,.948,.863),vec3(.725,.875,.873),rough);
        float frill=1.-smoothstep(.004,.026+gradient,abs(fold+.107+.116*(rip-.67)));
        float lace=spilling*(topLine*(.22+.85*spritz)+.46*washout*smoothstep(.561,.827,.68*rip+.32*silver)+.33*frill*spritz);
        float cap=lace*(.67+.33*soft)+.062*stripe*spilling;
        sea=mix(sea,foamTint,min(1.,cap));
        if(stormShade>.0001){
          // Low clouds pass over chart space. Preserve sunlit holes and
          // the ivory whitecaps, even at the darkest stage of the squall.
          vec2 blown=R*warped/vec2(731.,426.)-vec2(.105,.043)*t;
          float cloud=.68*field(blown)+.32*field(2.41*blown+5.28*currents);
          float over=stormShade*(.35+.65*smoothstep(.26,.71,cloud));
          vec3 under=sea*vec3(.64,.68,.81)+vec3(.002,.006,.018);
          sea=mix(sea,under,over);
          float chop=smoothstep(.48,.94,relief+.31*rip-.11)*smoothstep(.48,.83,rip);
          sea=mix(sea,foamTint,.49*chop*stormShade);
        }

        if(cliff.z>0.){
          float gap=cliff.z-distance(world-vec2(310.,0.),cliff.xy);
          float bar=gap+27.*(rip-.5)+7.*sin(world.x*.037+world.y*.022);
          float bank=1.-smoothstep(45.,470.,bar);
          sea=mix(sea,vec3(.095,.616,.58),bank*(.56-.21*stormShade));
          float breaker=.5+.5*sin(bar*.075+t*1.24);
          float surf=(1.-smoothstep(12.,257.,bar))*smoothstep(.55,.93,breaker*.59+rip*.56);
          sea=mix(sea,foamTint,surf*.88);
        }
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
         float d=offshore+9.*(rip-.5)+3.*ocean.x;
         float shoal=1.-smoothstep(0.,260.,d);
         vec3 jade=mix(vec3(.069,.446,.498),vec3(.291,.714,.622),.52*tide+.48*tone);
         jade+=vec3(.035,.068,.053)*(face-.36+.36*ocean.x)+vec3(.13,.15,.08)*focus*ridge;
         jade=mix(jade,vec3(.779,.878,.723),.53*(1.-smoothstep(2.,50.,d)));
         sea=mix(sea,jade,shoal*(.94-.41*rough));
         float wash=(1.-smoothstep(1.,10.,abs(d-8.-4.*sin(t*1.7+angle*26.))))*.93;
         float surge=(1.-smoothstep(1.,6.,abs(d-32.-7.*cos(t*1.13+angle*14.))))*.57;
         sea=mix(sea,vec3(.9,1.,.95),max(wash,surge)*smoothstep(.32,.79,rip));
        }
        // The small moored craft have no wake. Apply contact shadow and
        // a broken waterline here so swells cannot clip a flat decal.
        if(dot(landing.zw,landing.zw)>.5 && distance(q,landing.xy)<510.){
          vec2 p=mat2(landing.z,landing.w,-landing.w,landing.z)*(q-landing.xy);
          float edge=800.,jitter=3.*(rip-.5)+1.7*ocean.x;
          for(int i=0;i<4;i++){
            vec4 b=shops[i];if(b.w==0.)break;
            vec2 d=(p-b.xy)/b.w;
            float k=sqrt(1.-b.z*b.z);
            d=mat2(k,b.z,-b.z,k)*d;
            edge=min(edge,(length(vec2(d.x*.36,d.y))-31.)*b.w);
          }
          vec2 pier=abs(p-vec2(dockLayout.z,3.))-vec2(174.,14.);
          edge=min(edge,max(pier.x,pier.y));
          if(dockLayout.w>0.){
            vec2 point=p-dockLayout.xy;
            vec2 a=abs(point-vec2(-128.,0.))-vec2(26.,120.);
            vec2 b=abs(point-vec2(90.,0.))-vec2(64.,120.);
            vec2 bridge=abs(point-vec2(-38.,-99.))-vec2(64.,22.);
            edge=min(edge,min(max(a.x,a.y),min(max(b.x,b.y),max(bridge.x,bridge.y))));
          }
          sea=mix(sea,abyss*.45,.76*(1.-smoothstep(-2.,31.,edge+jitter)));
          float teeth=smoothstep(.38,.71,rip+.12*sin(t*2.+p.x*.14));
          float rim=1.-smoothstep(.7,4.6,abs(edge+jitter-3.));
          sea=mix(sea,foamTint,.54*teeth*rim);
        }
        vec2 originalQ=q;q=(q-vec2(310.,0.))/hullScale+vec2(310.,0.);
        float side=abs(q.y);
        float dx=clamp(q.x,164.,404.);
        float radius=length(vec2((q.x-dx)*.57,q.y));
        float shade=length(vec2((q.x-dx-10.)*.54,q.y-9.));
        sea=mix(sea,abyss*.52,wake*.82*(1.-smoothstep(34.,90.,shade+7.*rip)));
        // Approximate a reflected hull by projecting the waterline towards
        // the viewer. Only the narrow band beside the ship needs this work.
        if(mirror>0. && radius<240.){
          vec2 eye=vec2(viewMatrix[0].z,viewMatrix[2].z);
          vec2 p=q-vec2(310.,0.);
          float streak=field(vec2(uv.x*.068,uv.y*.34)+vec2(t*.31,t*.23));
          float split=10.*(rip-.56)+17.*(streak-.5)+swell.x*5.;
          vec2 shadow=p-eye*96.+vec2(1.4*split,split*.53);
          float end=abs(shadow.x-clamp(shadow.x,-140.,123.));
          float edge=length(vec2(end*.81,shadow.y));
          float dark=(1.-smoothstep(48.,88.,edge))*mirror;
          float timber=p.x-eye.x*96.+split*2.;
          float depth=abs(p.y+split)-43.;
          float gilt=1.-smoothstep(.7,3.8,min(abs(depth-43.),abs(depth-63.)+1.));
          float window=(1.-smoothstep(15.,33.,abs(timber+150.)))*smoothstep(30.,49.,depth);
          float gold=max(.68*gilt,window)*smoothstep(.42,.83,streak+.24*rip);
          vec3 image=mix(abyss*vec3(.49,.49,.52),vec3(.79,.555,.205),gold);
          sea=mix(sea,image,dark*(.48+.31*streak));
        }
        // Two diverging stern trails, a lower-contrast patch of churned water
        // down the middle, and two narrow bow wakes. Furling calms all three.
        float rear=154.-q.x;
        float bend=sin(q.x*.039+drift*.041+q.y*.017)*(3.+4.*rough);
        float aftSide=abs(q.y-curve*max(0.,rear)*max(0.,rear)*.0017);
        float crest=aftSide-44.-(.10+.08*run+.06*rough)*rear+bend;
        float trail=smoothstep(-35.,3.,rear)*(1.-smoothstep(0.,45.+420.*run,rear));
        float churn=step(aftSide,38.+rear*.12)*step(.65,rip)*.13;
        float edge=step(abs(crest),3.+rough*6.+rip*8.)*step(.55-rough*.08,rip);
        float aft=trail*max(churn,edge)*run*(1.-smoothstep(0.,80.,rear));
        float bowWave=step(abs(side-16.-(.23+.19*run+.09*rough)*(486.-q.x)+bend),2.+5.*rip+6.*rough)
          *smoothstep(420.-run*87.,458.,q.x)*step(q.x,487.)*step(.52-.13*rough,rip)*run;
        float froth=step(40.,radius)*step(radius,48.+rip*(5.+8.*run+6.*rough))*step(.54,rip);
        float rim=froth*min(1.,.13+rough*.32+run*.7);
        float foam=clamp(max(rim,max(bowWave,aft))*(.40+.62*rip),0.,1.);
        sea=mix(sea,foamTint,foam*wake);
        // Aerated water advances with the displaced surface. Break the
        // crests into patches and leave a dark trough between them.
        if(ramWave.w>0.){
          float q=distance(pos,ramWave.xy)-ramWave.z+17.*(rip-.5);
          float crest=1.-smoothstep(4.,23.,abs(q));
          float echo=1.-smoothstep(2.,14.,abs(q+70.));
          float aeration=(crest+.66*echo)*(.36+.64*smoothstep(.32,.68,rip));
          sea*=1.-.25*ramWave.w*(1.-smoothstep(0.,23.,abs(q+34.)));
          sea=mix(sea,vec3(.83,1.,.98),min(1.,ramWave.w*1.36*aeration));
        }
        q=originalQ;
        // The sun catches the inside lip as the water is pulled down.
        // Shading, refracted surface grain and foam all follow the actual
        // height and normal, including the two travelling pressure fronts.
        if(riseTime[0].x>=0.){
          float age=riseTime[0].x;
          float depth=displacement.x;
          vec2 steep=displacement.yz;
          float ledge=length(steep);
          float pressure=smoothstep(.014,.27,ledge+abs(depth)*.041+displacement.w);
          if(pressure>0.){
            vec2 grade=bearing*steep;
            vec3 normal=normalize(vec3(-grade.x,1.,-grade.y));
            float sun=dot(normal,normalize(vec3(-.46,.69,.58)));
            float dark=smoothstep(0.,52.,-depth);
            float crestLight=smoothstep(0.,37.,depth);
            float slopeMix=smoothstep(.04,.78,ledge);
            float eye=dot(normal,normalize(vec3(bearing*vec2(viewMatrix[0].z,viewMatrix[2].z),viewMatrix[1].z).xzy));
            float reflectance=pow(1.-clamp(abs(eye),0.,1.),3.);
            vec3 wall=mix(vec3(.008,.105,.19),vec3(.052,.61,.64),smoothstep(-.32,.98,sun));
            wall+=vec3(.084,.22,.21)*reflectance;
            vec3 waterFace=mix(sea,wall*(.82+.29*rip),.85*slopeMix);
            waterFace*=vec3(1.-.72*dark,1.-.76*dark,1.-.56*dark);
            waterFace+=vec3(.045,.18,.15)*crestLight*(.64+.58*sun);
            // Broken, elongated streaks travel down the inner wall. The
            // turbulent lip peels away in the direction of wave travel.
            vec2 flow=grade/(.06+ledge);
            vec2 drifted=world+flow*(22.*sin(age*2.15)+depth*.64)+currents*19.;
            float comb=field(R*drifted*.065+vec2(.28,-.31)*t);
            float textureFoam=.51*comb+.37*rip+.27*field(S*drifted*.146-vec2(t*.67,.05*t));
            float lace=1.-smoothstep(.012,.103,abs(textureFoam-.64));
            float breaks=field(R*(world+grade*13.)/vec2(70.,48.)+.31*vec2(-t,t));
            float crestBand=clamp(displacement.w*(.74+.48*rip+.29*breaks),0.,1.);
            float white=smoothstep(.77,1.15,textureFoam+.38*crestBand+.29*(breaks-.52));
            float streams=slopeMix*smoothstep(.54,.9,comb)*(.28+.46*lace);
            waterFace+=vec3(.01,.12,.14)*slopeMix*(.29+comb);
            waterFace=mix(waterFace,vec3(.14,.74,.71),.39*crestBand);
            waterFace=mix(waterFace,vec3(.89,1.,.95),clamp(crestBand*(white+.47*lace)+streams,0.,1.));
            sea=mix(sea,waterFace,pressure);
          }
          for(int k=0;k<3;k++){
            vec4 point=riseOrigin[k],moment=riseTime[k];
            if(moment.x<0.||moment.x>=moment.z+.68)continue;
            vec2 local=mat2(point.z,-point.w,point.w,point.z)*(q-point.xy);
            local.x-=moment.y*min(moment.x,moment.w);
            if(abs(local.x)>=249.||abs(local.y)>=130.)continue;
            local+=vec2(swell.y,swell.x)*5.+vec2(14.,9.)*(rip-.58);
            float shade=length(vec2((local.x-clamp(local.x,-105.,106.))*.78,local.y));
            float shadow=smoothstep(.05,.82,moment.x)*(1.-smoothstep(1.18,moment.z+.68,moment.x));
            sea=mix(sea,abyss*vec3(.085,.19,.36),.80*shadow*(1.-smoothstep(16.,74.,shade)));
            float glow=(1.-smoothstep(0.,26.,abs(shade-53.)))*smoothstep(.52,1.,rip);
            sea+=vec3(.01,.30,.25)*shadow*glow;
          }
        }
        float transmission=0.;
        for(int vessel=0;vessel<12;vessel++){
         vec4 enemy=vessels[vessel];float foeWake=vesselMotion[vessel].x,foeSpeed=vesselMotion[vessel].y;
         if(foeWake==0.)continue;
          vec2 p=mat2(enemy.z,-enemy.w,enemy.w,enemy.z)*(q-enemy.xy);
          if(foeWake<0.){
            // Project the submerged hull back to the wavy surface along
            // the camera ray. This reveals the actual damaged mesh.
            vec2 eye=vec2(viewMatrix[0].z,viewMatrix[2].z)/max(.14,viewMatrix[1].z);
            vec2 deck=p-mat2(enemy.z,-enemy.w,enemy.w,enemy.z)*eye*foeSpeed;
            deck+=vec2(swell.y,swell.x)*4.;
            float rim=length(vec2((deck.x-clamp(deck.x,-119.,127.))*.77,deck.y));
            float clear=1.-smoothstep(73.,195.,rim+11.*rip);
            float fade=clamp(-foeWake,0.,1.);
            transmission=max(transmission,clear*(.54-.20*fade)*(.93+.13*rip)*smoothstep(0.,.17,fade));
            float plume=smoothstep(.15,.5,fade)*(1.-smoothstep(.57,.95,fade));
            sea=mix(sea,foamTint,.75*plume*step(.58,rip)*(1.-smoothstep(35.,94.,abs(p.y)))*(1.-smoothstep(108.,182.,abs(p.x))));
            continue;
          }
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
        if(abs(stirred)>.06){
          float force=smoothstep(.06,9.,abs(stirred)),wall=smoothstep(.5,8.,stirred);
          float froth=smoothstep(2.6,11.,stirred+8.*(rip-.55)+1.4*sin(t*6.+warped.x*.13));
          sea=mix(sea,vec3(.004,.078,.119),force*.59);
          sea=mix(sea,vec3(.04,.64,.58),wall*.63);
          sea=mix(sea,foamTint,froth*(.43+.52*smoothstep(.35,.66,rip)));
        }
        // At chart scale a single pixel can span an entire crest. Fade
        // to long, world-anchored swells and the plateau outside the rim.
        if(cliff.z>0.){
          vec2 shore=world-cliff.xy-vec2(310.,0.);
          float inland=length(shore)-cliff.z;
          float afar=smoothstep(3.,31.,footprint);
          if(inland>220.){
            vec2 strata=R*shore*.00044;
            float slope=field(strata)+.38*field(S*strata*3.7);
            float bench=floor(slope*6.)/6.;
            vec3 ground=mix(vec3(.30,.205,.18),vec3(.65,.431,.274),bench);
            ground=mix(ground,vec3(.218,.275,.217),.41*smoothstep(.65,.76,slope));
            sea=mix(ground,vec3(.255,.30,.295),.6*smoothstep(3000.,22000.,inland));
          }else if(afar>0.){
            float wash=field(R*shore*.00064+vec2(.012,-.009)*t);
            float textureWave=field(S*shore*.0048+vec2(.035,.045)*t+wash);
            vec3 offshore=mix(vec3(.024,.151,.203),vec3(.038,.42,.47),wash*.74+textureWave*.26);
            offshore+=vec3(.036,.165,.121)*(1.-smoothstep(80.,1240.,-inland));
            offshore=mix(offshore,vec3(.51,.76,.71),.6*(1.-smoothstep(32.,142.,-inland)));
            sea=mix(sea,offshore,afar*.96);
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
        gl_FragColor=vec4(sea,1.-transmission);
      }`
  });
  // One grid with a fine patch around the vessel. The outer rings are sparse
  // because low camera angles can see several thousand units away.
  // Two captains on opposite rims can be over 22,000 units apart.
  // Keep every physical sample, adding only the distant chart margins.
  const extend=a=>arena?[-400000,-30000,...a,30000,400000]:a;
  const xs=extend(DeckWaves.xs),zs=extend(DeckWaves.zs);
  const grid=new T.PlaneGeometry(2,2,xs.length-1,zs.length-1);
  const points=grid.getAttribute('position');
  const gains=new T.BufferAttribute(new Float32Array(points.count*4),4);
  for(let i=0;i<points.count;i++){
    const row=xs.length;
    const x=xs[i%row],z=zs[Math.floor(i/row)];
    points.setXY(i,x,-z);gains.setXYZW(i,...DeckWaves.filter(x,z));
  }
  grid.setAttribute('spectralGain',gains);
  const water=new T.Mesh(grid,material);
  water.name='Ocean surface';
  const drawBreach=DeckSkeletonWater.create(T,water);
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
  return (state,inspect=false,sink=0,yaw=0,duel,history=[],fleet)=>{
    u.daylight.value=state.daylight??1;
    const own=(state.lampSpill||[]).filter(p=>p[2]>0),spills=[...own.filter((_,i)=>i%Math.max(1,Math.ceil(own.length/4))===0).slice(0,4),...(state.enemyLampSpill||[])].slice(0,8);
    const spec=DeckWaves.params(state);
    u.clock.value=spec.t;
    const fish=state.giantWake;
    if(fish){
      u.sharkBend.value=fish.curve||0;
      u.shark.value.set(fish.x,fish.z,fish.c,fish.s);
      u.sharkMotion.value.set(fish.strength,fish.swing,fish.time,1);
      u.breakers.value.forEach((v,i)=>{
        const a=fish.rings[i];
        if(a)v.set(a.x,a.z,a.r,a.a);else v.set(0,0,0,0);
      });
    }else u.sharkMotion.value.w=0;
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
    if(state.arenaSea){
      const a=DeckPvp.arena;
      u.cliff.value.set(a.north,a.east,a.radius);
    }else u.cliff.value.z=0;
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
    const at=!inspect&&nearest.find(v=>!v.q.port);
    const dock=at&&DeckWorld.waterfronts.find(p=>p.id===at.q.id);
    u.landing.value.set(0,0,0,0);
    if(dock){
      const a=dock.angle+bearing,c=Math.cos(a),s=Math.sin(a);
      const x=310+at.n*Math.cos(bearing)+at.e*Math.sin(bearing)+dock.front*s;
      const z=at.e*Math.cos(bearing)-at.n*Math.sin(bearing)+dock.front*c;
      u.landing.value.set(x,z,c,s);
      u.shops.value.forEach((v,i)=>{
        const boat=dock.boats[i];
        if(boat)v.set(boat[0],boat[1],Math.sin(boat[2]),boat[3]);else v.set(0,0,0,0);
      });
      u.dockLayout.value.set(dock.yard?.x??0,dock.yard?.z??0,dock.marketX,dock.yard?1:0);
      if(u.daylight.value<.62){
        const glow=(i,j)=>spills.push([x+i*c+j*s,z-i*s+j*c,1.45*(.62-u.daylight.value),102]);
        for(const k of [-149,149])glow(dock.marketX+k,-5);
        if(dock.yard)for(const i of [-128,90])glow(dock.yard.x+i,dock.yard.z+96);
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
    const rain=(state.rain||0)+(1-(state.rain||0))*(state.giantWeather?.rain||0);
    u.stormShade.value=state.arenaSea?state.rain*.7:state.giantWeather?.shade||0;
    u.rough.value=spec.r;
    u.waterMass.value.set(state.environment?.jade||0,state.environment?.silver||0,rain);
    const hit=state.ramPulse;
    if(hit)u.ramWave.value.set(310+hit.x,hit.z,hit.age*132,hit.power*Math.max(0,1-hit.age/2.6));
    else u.ramWave.value.w=0;
    u.run.value=DeckWaterline.wakePower(state.speed);
    u.bands.value=spec.data;u.amp.value=spec.amp;u.front.value=spec.front;
    // In inspection views the outer sea is a backdrop. Only compartment
    // water occludes the deck, even when the ship rolls below a high crest.
    material.depthWrite=!inspect;
    const profile=DeckWaterline.profile(state);
    u.wake.value=Math.max(0,1-sink*3);
    u.mirror.value=inspect?0:u.wake.value*(1-.83*u.rough.value)*(1-(whirl?.amount||0));
    u.hullScale.value.set(profile.length/356,profile.width/48);
    const traffic=[...(state.trafficWakes||[])];
    const times=u.riseTime.value,origins=u.riseOrigin.value;
    let count=0;
    if(!inspect)for(const fight of fleet||[duel]){
      const current=fight?.state||fight,rise=current?.active&&current.foe?.rise;
      if(!rise||current.elapsed>=DeckSkeletonWater.lifetime||count===3)continue;
      const a=(rise.heading-state.heading)*DeckTactics.rad,p=DeckTactics.local(state,rise);
      origins[count].set(310+p.x,p.z,Math.cos(a),Math.sin(a));
      times[count++].set(current.elapsed,rise.run,DeckSkeleton.launch,DeckSkeleton.land);
    }
    for(let i=count;i<times.length;i++)times[i].x=-1;
    drawBreach(state,origins,times,count);
    if(duel?.active&&duel.phase!=='rising'&&duel.result!=='sunk')traffic.push({...duel.foe,id:duel.worldId||'combat-main'});
    u.vesselMotion.value.forEach(v=>v.set(0,0));
    function vessel(ship,i,wake,speed){
      const a=(ship.heading-state.heading)*Math.PI/180,n=ship.north-state.north,e=ship.east-state.east;
      u.vessels.value[i].set(310+n*Math.cos(bearing)+e*Math.sin(bearing),e*Math.cos(bearing)-n*Math.sin(bearing),Math.cos(a),Math.sin(a));
      u.vesselMotion.value[i].set(wake,speed);
    }
    if(!inspect){
      // Keep nearby submerged hulls visible even in busy shipping lanes.
      // A distant wake must never take the last slot from a sinking brig.
      let i=0;
      for(const ship of traffic)if(ship.sink>0&&i<12)
        vessel(ship,i++,-ship.sink,Math.max(0,-ship.pose.heave-35));
      const nearby=[];
      for(const {wreck} of history){
        if(!wreck)continue;
        const range=Math.hypot(wreck.north-state.north,wreck.east-state.east);
        if(range<4600)nearby.push({wreck,range});
      }
      nearby.sort((a,b)=>a.range-b.range);
      for(const {wreck} of nearby){if(i>=12)break;vessel(wreck,i++,-1,195);}
      for(const ship of traffic)if(!(ship.sink>0)&&i<12)
        vessel(ship,i++,ship.wake??1,DeckWaterline.wakePower(ship.speed));
    }
    const foamSurface=count?(x,z)=>DeckSkeletonWater.surface(state,x,z):null;
    foamRibbons.draw({...state,trafficWakes:traffic,foamSurface},inspect||sink>.5);
    streaks.visible=rain>.001;
    streaks.material.uniforms.rain.value=rain;
    streaks.material.uniforms.slant.value=-.52*Math.cos((state.wind?.bearing??225)*Math.PI/180+yaw);
  };
};
