/* Three square-rigged masts. A cloth cell's vertex shader uses its own yard
   as a fixed axis. Stays, spars and ratlines remain taut as canvas gathers. */
window.deckRig = function(parent,group,batch){
  'use strict';
  const T=THREE, {sin,cos,round,abs,PI}=Math;
  const tar='#442921',rope='#774728',oak='#81482c',light='#d6954b',
    gold='#f0ba5b',iron='#242031',linen='#fff3d7',blue='#182339';
  const lines=[],flags=[],sheets=[],braces=[],ties=[];
  function line(a,b,owner){
    const tied=p=>p[2]<24||p[0]>550&&p[2]<61?null:p[0]<212?163:p[0]<366?286:429;
    ties.push(owner?[owner]:[tied(a),tied(b)].filter(Boolean));
    lines.push(a[0],a[2],a[1],b[0],b[2],b[1]);
  }
  const mastList=[[163,166],[286,241],[429,195]];
  const plan=[
    [163,111,90,50],[163,145,65,28],
    [286,137,160,84],[286,188,122,45],[286,222,81,29],
    [429,119,126,65],[429,170,89,44]
  ];
  const at=(x,y,z)=>[x-.48*z,-10+.88*z,y+.035*z];
  // Each yard, its two tips, and its square canvas share the mast pivot.
  // The standing rig remains fixed. Only the moving ends of the braces turn.
  const pivots=new Map();
  for(const [x] of mastList){
    const hinge=group(parent),stock=group(hinge);
    hinge.name='Yards '+x;hinge.position.set(x,0,-10);stock.position.set(-x,0,10);
    // Deck close-ups hide the high rig for visibility. Keep the damaged
    // mast foot and its temporary braces on the same deck as the worker.
    const deck=parent.parent||parent;
    const column=group(parent),broken=group(deck),repair=group(deck);
    broken.visible=repair.visible=false;
    batch(broken,p=>{
      p(x,-10,5,8,8,24,oak,'masts');
      for(let j=0;j<4;j++)p(x-3+j*2,-10,27,2,6,[8,4,12,6][j],j%2?light:'#f8c978');
      p(x,-10,16,9,9,3,tar);
      p.line([x-12,-19,4],[x+17,-16,8],5,light);
    });
    batch(repair,p=>{
      for(const side of [-1,1])p.line([x+side*23,-15,3],[x,-10,32],4,'#ebb574');
      for(const h of [14,18,24])p(x,-10,h,11,11,2,'#bc593a');
    });
    const fall=group(parent);fall.position.set(x,7,-10);fall.name='Rigid mast '+x;
    for(const item of [hinge,column]){fall.add(item);item.position.sub(fall.position)}
    pivots.set(x,{hinge,stock,column,broken,repair,fall,body:{angle:0,velocity:0,fallen:false,impacts:0},id:x===163?'aft':x===286?'main':'fore'});
  }
  function brace(x,a,b){
    braces.push({offset:lines.length/3,x,dx:a[0]-x,z:a[1]+10});
    line(a,b,x);
  }
  // Supply the very same spar coordinates to the visitors on deck. Resolve
  // from the moving stock so bracing, heel and ship scale need no duplicate rig.
  parent.userData.yardarms=plan.map(([x,y,w])=>{
    const pivot=pivots.get(x);
    return {id:pivot.id,height:y,width:w,
      intact:()=>pivot.fall.visible&&abs(pivot.fall.rotation.z)<.035,
      point(side,inset,out){
        const [a,b,c]=at(x,y,side*(w*.52-inset));
        return parent.worldToLocal(pivot.stock.localToWorld(out.set(a,c+1.75,b)));
      }};
  });
  for(const [x,y,w] of plan)batch(pivots.get(x).stock,p=>{
    p.line(at(x,y,-w*.52),at(x,y,w*.52),3.4,tar);
    for(const s of [-1,1]){
      const tip=at(x,y,w*.52*s);
      p(...tip,4,4,3.5,gold);
      brace(x,tip,[x,-10,y+17]);brace(x,tip,[x-32,s*42,10]);
      brace(x,at(x,y,w*.45*s),[x-9,-10,y+14]);
      // Each lower yard has its own port and starboard leads. The
      // fixed ends stay on their drums as the tips swing around the mast.
      if(y<140){
        const id=pivots.get(x).id;
        const drum=window.DeckRoutes?.braces?.find(b=>b.id===id&&b.side===s);
        if(drum)brace(x,tip,[drum.drumX,drum.drumZ,7]);
      }
    }
  });
  for(const [x,h] of mastList){
    batch(pivots.get(x).column,p=>{
      p(x,-10,7,6,6,h-9,oak,'masts');p(x+2,-7,7,1,1.5,h-9,light,'masts');
      for(let j=14;j<h-12;j+=16)p(x,-10,j,7,7,2.3,tar);
      for(let s of [-1,1]){
        // Ratlines and gold deadeyes on the channels at each side of the hull.
        // Keep the mainmast deadeyes and ratlines out of the gangway.
        const up=h*.6,span=x===286?12:18,shift=x===286?-4:0;
        for(let dx=-span;dx<=span;dx+=span/2){
          const foot=x+shift+dx;
          line([x,-10,up],[foot,s*51,5]);
          p(foot,s*51,5,4,4,5,tar);p(foot,s*51,8,3,5,2,gold);
        }
        for(let f=.15;f<1;f+=.063){
          const z=-10+f*(s*51+10),y=up*(1-f)+5*f;
          line([x+(shift-span)*f,z,y],[x+(shift+span)*f,z,y]);
        }
        line([x,-10,h-6],[x-42,s*41,10]);
      }
      if(x===163){
        const a=h-5;
        p(x,-10,h-2,5,5,4,gold);
        p(x,-10,a-2,19,18,3,tar);p(x,-10,a,23,20,4,oak);
        p(x,-10,a+4,25,22,1.6,gold);
        for(const t of [-1,1])for(const s of [-1,1])p(x+t*10,-10+s*9,a+5,2,2,6,tar);
        for(const s of [-1,1])p(x,-10+s*9,a+10,23,2,1.5,gold);
        flags.push([x,-10,h-1,29]);
        p.line([163,-10,144],[142,-10,133],2.5,tar);
        p.line([163,-10,61],[142,-10,62],2.5,tar);
      }else{
        const post=DeckRoutes.lookouts[pivots.get(x).id];
        deckRig.watchPlatform(p,post);
        // Fly the pennant above the watch, including on the downwind tack.
        flags.push([x+12,-22,h+37,x===286?46:29,x]);
      }
    });
  }
  batch(parent,p=>{
    // Stays between mastheads are built below as breakable lines.
    flags.push([82,-32,72,37]);
    p.line([504,0,10],[612,0,59],3,oak);
  });
  const common={brig:{value:0},daylight:{value:1},time:{value:0},sail:{value:1},gust:{value:0},load:{value:1},tack:{value:1}};
  function canvas(x,y,w,h,seed,paint){
    const material=new T.ShaderMaterial({
      uniforms:{...common,shipDye:{value:new T.Color(0xffffff)},shipPrint:{value:null},hasPrint:{value:0},anchor:{value:new T.Vector4(x,y,w,h)},seed:{value:seed}},
      vertexShader:`
        uniform vec4 anchor;
        uniform float hasPrint;
        varying vec3 printLight;
        uniform vec3 shipDye;
        uniform float brig,time,sail,gust,seed,load,tack;
        varying vec3 ink;
        varying vec2 canvasUV;
        void main(){
          vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
          float u=(p.z+10.)/(.88*anchor.z);
          float yard=anchor.y+(p.z+10.)*.03977;
          float v=clamp((yard-p.y)/anchor.w,0.,1.);
          float area=smoothstep(.0,1.,clamp(sail*1.18-seed*.18,0.,1.));
          float flutter=sin(3.6*time+seed*5.+u*6.+v*2.)*(1.25+gust*1.8)
                       +sin(6.1*time+u*11.+v*4.)*(.52+gust*.85);
          float f=v;
          float arch=sin(3.14159*f);
          float belly=arch*(.151*anchor.w*load+flutter*(1.+.65*(1.-load)));
          float hem=flutter*smoothstep(.40,1.,v);
          float bundle=sin(42.*v+5.*u)*(1.-area);
          p.y=yard-(yard-p.y)*(.062+.938*area)+hem*area+bundle*.85;
          p.x+=area*(belly+hem)+bundle*1.5;
          p.z+=area*hem*.37;
          // Use the slope of the filled sheet rather than the box normals.
          // Backlit flax transmits a warm centre but not the doubled hem.
          float span=u;
          float tilt=.475*load*area*cos(3.14159*f);
          vec3 local=vec3(1.,tilt,.54+span*.52);
          float facing=dot(normalize(mat3(modelMatrix)*local),normalize(vec3(-.49,1.,.62)));
          float rim=smoothstep(.25,.51,abs(span+.05*tack));
          float underYard=1.-smoothstep(.0,.19,f+.032*span);
          float lower=smoothstep(.49,1.,f);
          float trough=clamp(underYard*.75+lower*.55+rim*.45,0.,1.);
          float folds=.03*sin(39.*u+1.8*f+seed)+.012*flutter;
          float beam=.865+.23*facing+.19*arch-.29*trough+folds;
          vec3 transmitted=vec3(.127,.071,.012)*arch*area*(1.-rim)*(1.-max(facing,0.));
          printLight=beam*mix(vec3(1.06,1.,.93),vec3(.83,.88,1.06),trough);
          ink=instanceColor*shipDye*printLight+transmitted;
          canvasUV=vec2((u+.5)*anchor.z,v*anchor.w);
          if(brig>.5){
            float edge=abs(u);
            if(edge>.404||v<.043||v>.94)ink=vec3(.022,.19,.23);
            else if(edge>.384||v<.075||v>.912)ink=vec3(.88,.44,.082);
            if(anchor.z>150.&&hasPrint<1.5){
              vec2 d=vec2(u*1.7,v-.51);
              float r=length(d);
              float star=.11+.108*pow(abs(cos(atan(d.y,d.x)*4.)),6.);
              if(abs(r-.218)<.015||r<star)ink=vec3(.022,.19,.23);
              if(r<.096)ink=vec3(.88,.44,.082);
            }
          }
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        varying vec3 ink;
        varying vec2 canvasUV;
        varying vec3 printLight;
        uniform float daylight,hasPrint;
        uniform vec4 anchor;
        uniform sampler2D shipPrint;
        void main(){
          // Fade the woven grain before it is smaller than a screen pixel.
          float detail=1.-smoothstep(.45,1.45,length(fwidth(canvasUV)));
          float fibre=sin(dot(canvasUV,vec2(1.6,.06)))*sin(canvasUV.y*2.45);
          vec3 fabric=ink;
          if(hasPrint>.5){
            vec2 uvSheet=canvasUV/anchor.zw;
            vec4 coat=texture2D(shipPrint,uvSheet);
            float edge=min(min(uvSheet.x,1.-uvSheet.x),min(uvSheet.y,1.-uvSheet.y));
            fabric=mix(ink,coat.rgb*printLight,coat.a*smoothstep(.018,.05,edge));
          }
          gl_FragColor=vec4(fabric*(1.+.027*fibre*detail)*(.22+.78*daylight),1.);
          #include <colorspace_fragment>
        }`
    });
    const mesh=batch(pivots.get(x).stock,paint,material);
    mesh.frustumCulled=false;
  }
  for(const [index,[x,y,w,h]]of plan.entries()){
    canvas(x,y,w,h,index/7,p=>{
      for(let i=0;i<h;i+=2){
        const f=i/h,half=round((.43+.07*f)*w/2)*2;
        for(let j=-half;j<half;j+=2){
          const u=j/half;
          if(i>h-6*(1-u*u))continue;
          const c=abs(u)>.965||i<2||i>h-5*(1-u*u)-3?'#dda662':
            j%16===0?'#ecd7b6':abs(u)>.88?'#fae4c2':linen;
          const [a,b,cY]=at(x,y-i,j);
          p(a,b,cY-2,2.8,2.05,2.05,c);
        }
      }
    });
  }
  // A staysail swings around the sloping head-to-tack line. Its sheet
  // follows the free corner. These points use Three's ship axes (x,y,z).
  const vec=(...p)=>new T.Vector3(...p);
  function sheet(name,x,head,tack,clew,lead,limit){
    const pivot=pivots.get(x),axis=tack.clone().sub(head),foot=clew.clone().sub(head);
    const along=axis.clone().multiplyScalar(foot.dot(axis)/axis.lengthSq());
    const radius=foot.sub(along),unit=axis.clone().normalize(),corner=vec();
    const n=20,uv=[],faces=[];
    for(let row=0;row<=n;row++){
      for(let j=0;j<=n-row;j++){
        const i=uv.length/2,next=i+n-row+1;
        uv.push(j/n,row/n);
        if(j<n-row)faces.push(i,i+1,next);
        if(j+1<n-row)faces.push(i+1,next+1,next);
      }
    }
    const geometry=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(new Float32Array(uv.length/2*3),3);
    pos.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('position',pos);
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setIndex(faces);
    const mat=new T.ShaderMaterial({
      side:T.DoubleSide,uniforms:{daylight:common.daylight,shipDye:{value:new T.Color(0xffffff)},hasPrint:{value:0},shipPrint:{value:null}},
      vertexShader:`
        varying vec2 cloth;
        varying vec3 viewPos;
        void main(){
          cloth=uv;
          vec4 p=modelViewMatrix*vec4(position,1.);
          viewPos=p.xyz;
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`
        uniform float daylight,hasPrint;
        uniform sampler2D shipPrint;
        uniform vec3 shipDye;
        varying vec2 cloth;
        varying vec3 viewPos;
        void main(){
          float a=cloth.x,b=cloth.y,c=1.-a-b;
          float border=min(min(a,c),b);
          float edge=smoothstep(.012,.026,border);
          float thread=fract(7.*a+2.7*b);
          float seam=1.-smoothstep(.014,.067,abs(thread-.5));
          vec3 normal=normalize(cross(dFdx(viewPos),dFdy(viewPos)));
          float glow=.76+.18*abs(normal.z)+.16*sin(b*3.14159)-.12*pow(c,3.);
          vec3 ink=mix(vec3(.74,.45,.20),vec3(1.,.89,.68)*shipDye,edge);
          if(hasPrint>.5){
            vec2 uvSheet=vec2(.5+(b-a)*.52,.5+(a+b-.66)*1.57);
            vec4 coat=texture2D(shipPrint,uvSheet);
            ink=mix(ink,coat.rgb,coat.a*edge);
          }
          ink*=glow-.086*seam+.016*sin(46.*a+16.*b);
          gl_FragColor=vec4(ink*(.22+.78*daylight),1.);
          #include <colorspace_fragment>
        }`
    });
    const mesh=new T.Mesh(geometry,mat);
    mesh.name=name;mesh.frustumCulled=false;pivot.column.add(mesh);
    const cord=new T.BufferGeometry(),ends=new T.Float32BufferAttribute([0,0,0,...lead.toArray()],3);
    cord.setAttribute('position',ends);
    const control=new T.Line(cord,new T.LineBasicMaterial({color:rope}));
    control.frustumCulled=false;control.name=name+' sheet';pivot.column.add(control);
    const seed=x===163?2:head.y*.03;
    sheets.push(state=>{
      const area=Math.max(0,Math.min(1,state.sail));
      mesh.visible=control.visible=area>.012&&state.gear?.[pivot.id]?.hp!==0;
      if(!mesh.visible)return;
      const yard=state.wind?.yards.find(y=>y.id===pivot.id);
      const trim=-sin((yard?.angle||0)*PI/180);
      const drive=common.tack.value*.70+trim*.30;
      // Ease the leeward sheet on a hard brace. During a tack the wind
      // can cross the bow long before the crew finishes turning the yards.
      const pressure=Math.max(0,drive*trim*(x===163?1:-1));
      const side=drive/(1+pressure*2.2);
      const load=common.load.value,t=common.time.value,rough=state.roughness||0;
      const flutter=sin(t*2.9+seed)*(.028+.025*rough);
      const swing=area*(limit*side+flutter);
      // Gather the sheet against the stay. Preserve both attachments and
      // turn the clew around that stay without stretching the sail.
      corner.copy(radius).applyAxisAngle(unit,-swing).multiplyScalar(area).add(along);
      const billow=area*(side*(2.8+4.4*load)+flutter*12);
      for(let i=0;i<pos.count;i++){
        const a=uv[2*i],b=uv[2*i+1],c=1-a-b;
        const belly=27*a*b*c*billow;
        const flap=area*4*b*c*sin(5*t+7*a+seed)*(.68+rough);
        pos.setXYZ(i,head.x+a*axis.x+b*corner.x,
          head.y+a*axis.y+b*corner.y+flap*.48,
          head.z+a*axis.z+b*corner.z+belly+flap);
      }
      pos.needsUpdate=true;
      ends.setXYZ(0,head.x+corner.x,head.y+corner.y,head.z+corner.z);
      ends.needsUpdate=true;control.material.color.copy(stays.material.color);
    });
  }
  // Stagger the two headsails along separate stays ahead of the fore
  // yards. Keep the driver and its entire swing aft of the mizzen.
  const fore=vec(429,190,-10),bow=vec(612,60,0);
  const inner=vec(429,143,-10),stem=vec(554,33,-3);
  line([429,-10,143],[554,-3,33],429);
  line([142,-10,133],[142,-10,62],163);
  sheet('Outer jib',429,fore.clone().lerp(bow,.28),fore.clone().lerp(bow,.97),vec(543,69,-4),vec(502,17,0),.85);
  sheet('Inner jib',429,inner.clone().lerp(stem,.39),inner.clone().lerp(stem,.97),vec(490,47,-6),vec(451,13,-10),.75);
  sheet('Mizzen driver',163,vec(142,133,-10),vec(142,62,-10),vec(91,71,-10),vec(82,38,-10),.57);

  for(const [a,b]of [
    [[82,-32,70],[163,-10,161]],[[163,-10,161],[286,-10,236]],[[286,-10,236],[429,-10,190]],
    [[429,-10,190],[612,0,60]],[[609,0,59],[529,0,-8]],[[575,0,43],[535,0,2]],
    [[429,-10,160],[280,-10,50]],[[286,-10,203],[158,-10,64]]])line(a,b);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(lines,3));
  const stays=new T.LineSegments(geo,new T.LineBasicMaterial({color:rope,transparent:true,opacity:.78,depthWrite:false}));
  stays.frustumCulled=false;parent.add(stays);
  const banners=flags.map(([x,z,y,w,mast=x],index)=>{
    const o=group(pivots.get(mast)?.column||parent);o.position.set(x,y,z);
    batch(o,p=>{
      for(let i=1;i<w;i+=2){
        const a=round(2*sin(i*.21)),h=round((1-i/w*.43)*13);
        p(-i,a,-h,2.1,2,h,index===1?'#a52727':blue);
        p(-i,a,-1.5,2.1,2.2,1.5,gold);p(-i,a,-h,2.1,2.2,1,gold);
        if(i>=7&&i<=13)p(-i,a+1,-7,2.1,1,abs(i-10)<2?5:2,gold);
      }
    });
    return o;
  });
  let snapped=-1,lastTime=0;
  return state=>{
    parent.userData.showBraceDrums?.(state.shipMasts);
    common.brig.value=state.shipId==='brig8'?1:0;
    if(state.gear){
      let mask=0;
      for(const [x,pivot] of pivots){
        const part=state.gear[pivot.id],absent=state.shipMasts&&!state.shipMasts.includes(pivot.id);pivot.fall.visible=!absent;
        const dt=Math.max(0,Math.min(.13,state.time-lastTime));
        if(window.DeckPhysics)DeckPhysics.step(pivot.body,part.hp,part.progress,dt);
        pivot.fall.rotation.z=-pivot.body.angle;
        pivot.fall.userData.physics=pivot.body;
        pivot.hinge.visible=pivot.column.visible=true;
        pivot.repair.visible=!absent&&part.hp<100;
        pivot.broken.visible=!absent&&part.hp===0;
        if(!part.hp||absent)mask|=x===163?1:x===286?2:4;
      }
      if(mask!==snapped){
        const index=[];
        ties.forEach((ends,i)=>{
          if(ends.every(x=>(!state.shipMasts||state.shipMasts.includes(pivots.get(x).id))&&(!state.gear[pivots.get(x).id]||state.gear[pivots.get(x).id].hp>0)))index.push(i*2,i*2+1);
        });
        geo.setIndex(index);snapped=mask;
      }
    }
    lastTime=state.time;
    stays.material.color.set(rope).multiplyScalar(.21+.79*(state.daylight??1));
    common.time.value=state.time+(state.seaTimeOffset||0);
    common.daylight.value=state.daylight??1;common.sail.value=state.sail;common.gust.value=state.roughness;
    const wind=state.wind;
    if(wind){
      const points=geo.getAttribute('position');
      for(const [x,pivot] of pivots){
        const yard=wind.yards.find(y=>y.id===pivot.id);
        const a=yard.angle*PI/180+Math.atan2(.48,.88);
        if(a===pivot.hinge.rotation.y)continue;
        pivot.hinge.rotation.y=a;
        for(const b of braces)if(b.x===x){
          points.setX(b.offset,x+b.dx*cos(a)+b.z*sin(a));
          points.setZ(b.offset,-10-b.dx*sin(a)+b.z*cos(a));
        }
        points.needsUpdate=true;
      }
      common.load.value=wind.load;
      common.tack.value=-sin(wind.bearing*PI/180);
    }
    for(const trim of sheets)trim(state);
    banners.forEach((o,i)=>o.rotation.y=-(wind?.bearing||0)*PI/180+
      sin(common.time.value*(3+state.roughness)+i)*(.15+.15*state.roughness));
  };
};

// Both the ship and the close-up use the same open landing and rope ladder.
window.deckRig.watchPlatform=function(p,{x,z,height:h,ladderX,rail,railAt,railX,pitch,rungs}){
  const oak='#a65e32',tar='#442921',gold='#ecad50',rope='#c79d66';
  p(x,z,h-6,20,18,3,tar);p(x,z,h-3,28,25,2,oak);
  p(x,z,h-1,30,28,1,gold);
  for(const s of [-1,1]){
    for(const dx of [-13,0,13])p(x+dx,z+s*13,h,1.7,1.7,6,tar);
    p(x,z+s*13,h+5,28,1.8,1.4,gold);
    p(ladderX,z+s*rail,0,.76,.76,h-8,rope);
    for(let i=0;i<8;i++){
      const y=h-7.5+i;
      p(railX(y),z+s*railAt(y),y-.5,.76,.76,1,rope);
    }
    const edge=z+s*railAt(h),post=railX(h),run=x-13-post;
    // Recess the fastening under the deck and the last tread.
    p(post+run/2,edge,h-1.06,run+1,1.25,.97,tar);
    p(post,edge,h,1,1,15.6,oak);
    p(post,edge,h+15.6,1.35,1.35,.69,gold);
    for(let i=0;i<=13;i++){
      const t=i/13;
      p(post+run*t,edge+s*(13-railAt(h))*t,h+11.6-6*t,.78,.8,.8,rope);
    }
  }
  for(let i=1;i<=rungs;i++){
    const y=pitch*i,back=railX(y),span=railAt(y);
    p(ladderX,z,y-.68,1.35,span*2+.8,.68,i%3?oak:gold);
    if(back<ladderX-.7)for(const s of [-1,1])
      p((ladderX+back)/2,z+s*span,y-.71,ladderX-back+.78,.8,.75,gold);
  }
  p(x+12,z-12,h,1.25,1.25,37,tar);p(x+12,z-12,h+37,1.8,1.8,1.8,gold);
};
