/* Integer x/z rows form each horizontal sprite, y is its height in ship space.
   Neighbouring pixels with the same ink become a single run before GPU upload. */
window.StackShip = (() => {
'use strict';
const T=THREE, {abs,max,min,round,sin,cos,PI}=Math;
const box=new T.BoxGeometry(),mat=new T.MeshLambertMaterial();
const dark='#45263a', timber='#80402e', oak='#ac582f', honey='#d78341',
  brass='#ce9043', gold='#f2c679', teal='#282331', navy='#201c29', iron='#30303a';
function group(parent){const a=new T.Group();parent.add(a);return a}
// A trim pixel laid flush over a plank otherwise alternates with its backing
// as the camera moves. Resolve equal-depth faces once at assembly time.
// Keep instance order (damage slots), opposite faces and abutting seams intact.
function separateFaces(parts){
  const boxes=parts.map(([x,z,y,w,d,h])=>[x-w/2,z-d/2,y,x+w/2,z+d/2,y+h]);
  for(let side=0;side<6;side++){
    const u=(side+1)%3,v=(side+2)%3,planes=new Map();
    for(let i=0;i<boxes.length;i++){
      const key=round(boxes[i][side]*10000);
      if(!planes.has(key))planes.set(key,[]);
      planes.get(key).push(i);
    }
    for(const plane of planes.values()){
      if(plane.length<2)continue;
      // Keep calibrated fittings first, then the last painted accent.
      // Collect only overlapping pairs with a sweep along the first axis.
      plane.sort((i,j)=>boxes[i][u]-boxes[j][u]||i-j);
      const active=[],behind=new Map();
      for(const i of plane){
        const b=boxes[i];
        for(let n=active.length-1;n>=0;n--){
          const j=active[n],a=boxes[j];
          if(a[u+3]<=b[u]+.0001){active.splice(n,1);continue}
          if(a[v]>=b[v+3]-.0001||a[v+3]<=b[v]+.0001||parts[j][6]===parts[i][6])continue;
          const front=parts[i][7]===parts[j][7]?max(i,j):parts[i][7]?i:j;
          const back=front===i?j:i;
          if(!behind.has(back))behind.set(back,[]);
          behind.get(back).push(front);
        }
        active.push(i);
      }
      for(const i of [...behind.keys()].sort((a,b)=>b-a)){
        if(parts[i][7])continue;
        let depth=0;
        for(const j of behind.get(i))depth=max(depth,1+(boxes[j][6+side]||0));
        boxes[i][6+side]=depth;
      }
    }
  }
  boxes.forEach((b,i)=>{
    if(b.length===6||parts[i][7])return;
    for(let axis=0;axis<3;axis++){
      // Recess the backing instead of extending trim across adjoining
      // seams. A binary fraction survives the float32 instance upload.
      const low=b[6+axis]||0,high=b[9+axis]||0;
      if(!low&&!high)continue;
      const step=min(1/256,parts[i][axis+3]/(2*(low+high)));
      const lo=-low*step,hi=-high*step;
      parts[i][axis]+=axis===2?-lo:(hi-lo)/2;
      parts[i][axis+3]+=lo+hi;
    }
  });
}
function batch(parent,paint,material=mat,staticLayers=false) {
  const parts=[];
  let slots;
  function put(x,z,y,w,d,h,c,zone,fixed=false){
    if(!(w>0&&d>0&&h>0))return;
    if(zone){
      slots??={};
      (slots[zone]??=[]).push(parts.length);
    }
    // Keep the reference dimensions for repairs and ballistic attachments.
    return parts.push([x,z,y,w,d,h,c,fixed])-1;
  }
  // Voxel line between two points. For rigging use thin continuous lines below.
  put.line=(a,b,w,c)=>{
    let n=Math.ceil(max(...b.map((v,i)=>abs(v-a[i])))/w);
    for(let j=0;j<=n;j++)put(...b.map((v,i)=>round(a[i]+(v-a[i])*j/n)),w,w,w,c);
  };
  paint(put);
  if(!parts.length)return;
  if(staticLayers)separateFaces(parts);
  const mesh=new T.InstancedMesh(box,material,parts.length),m=new T.Matrix4(),color=new T.Color();
  parts.forEach(([x,z,y,w,d,h,c],i)=>{
    mesh.setMatrixAt(i,m.makeScale(w,h,d).setPosition(x,y+h/2,z));
    mesh.setColorAt(i,color.set(c));
  });
  if(slots)mesh.paintSlots=slots;
  mesh.computeBoundingSphere();parent.add(mesh);return mesh;
}
function span(at,points) {
  for(let i=1;i<points.length;i++){
    const [a,p]=points[i-1],[b,q]=points[i];
    if(at<=b)return p+(q-p)*(at-a)/(b-a);
  }
  return points.at(-1)[1];
}
const lines=[[76,42],[106,51],[152,56],[210,59],[342,59],[399,56],[450,50],[490,40],[514,30],[536,12],[546,0]];
// Stations contract at each successive waterline towards the keel.
const railHeight=x=>8+max(0,round((159-x)/7),round((x-440)/6));
function slice(y) {
  let v=max(0,-y)/80;
  const aft=round((76+v*v*65)/2)*2,bow=round((546-75*v*v)/2)*2;
  const beam=x=>max(0,2*round(min(span(x,lines)-12*v*v,(bow-x)*.85,
    52-18*v*v+(x-aft)*.35)/2));
  return {aft,bow,beam};
}
function runs(a,b,ink,flush){
  let value,first=a;
  for(let x=a;x<=b;x+=2){
    let next=x===b?null:ink(x);
    if(next!==value){
      if(value!=null)flush((first+x)/2,x-first,value);
      first=x;value=next;
    }
  }
}
// A deck-local receiver keeps the three moving yard shadows inside the
// timber, including at open hatches. No second scene render on mobile.
function deckLight(floor,rig,brig=false){
  const spars=[0,1,2].map(()=>new T.Vector4());
  const shadow={value:0},sun={value:1};
  const material=floor.material===mat?(floor.material=mat.clone()):floor.material;
  const before=material.onBeforeCompile,previous=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>previous+(brig?'|brig-planks':'|upper-planks-1');
  material.onBeforeCompile=(shader,renderer)=>{
    before.call(material,shader,renderer);
    Object.assign(shader.uniforms,{spars:{value:spars},showCloth:shadow,plankSun:sun});
    shader.vertexShader='varying vec2 board;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n board=(instanceMatrix*vec4(position,1.)).xz;');
    shader.fragmentShader=`
      varying vec2 board;
      uniform vec4 spars[3];
      uniform float showCloth,plankSun;
      float contact(vec2 p,vec2 halfSize){
        vec2 d=abs(p)-halfSize;
        return 1.-smoothstep(0.,4.6,length(max(d,vec2(0.))));
      }
      // Inverse of the projection from yard span and height to x/z.
      float canvas(vec2 p,vec4 spar,float width,float yard,float drop){
        vec2 ray=vec2(.52,-.30);
        float det=dot(spar.xy,vec2(-ray.y,ray.x));
        float inv=1./max(abs(det),.085);
        float height=(p.x*spar.y-p.y*spar.x)*sign(det)*inv;
        float across=abs(dot(p,vec2(-ray.y,ray.x)))*inv;
        float weight=smoothstep(.025,.17,abs(det))*spar.w;
        float hem=yard-spar.z*drop*(1.-.15*pow(clamp(across/width,0.,1.),2.));
        return weight*(1.-smoothstep(width-6.,width+5.,across))
               *smoothstep(hem-6.,hem+6.,height)*(1.-smoothstep(yard-5.,yard+5.,height));
      }
    `+shader.fragmentShader.replace('#include <opaque_fragment>',(brig?`
      vec2 a=board-vec2(-41.,0.),f=board-vec2(72.,0.);
      float shade=max(canvas(a,spars[0],70.,116.,67.),
                      canvas(f,spars[1],55.,85.,spars[2].x));
      float foot=max(contact(a,vec2(6.)),contact(f,vec2(6.)));
      float hatch=max(contact(board-vec2(-70.,0.),vec2(10.,13.)),
                  max(contact(board-vec2(8.,0.),vec2(10.,13.)),
                      contact(board-vec2(101.,0.),vec2(10.,13.))));
      float helm=contact(board-vec2(-125.,0.),vec2(7.,5.));
      float ao=max(max(foot,helm),max(hatch*.76,smoothstep(27.,41.,abs(board.y))*.68));
    `:`
      vec2 a=board-vec2(163.,-10.),m=board-vec2(286.,-10.),f=board-vec2(429.,-10.);
      float shade=max(canvas(a,spars[0],44.,111.,50.),
                  max(canvas(m,spars[1],78.,137.,84.),canvas(f,spars[2],61.,119.,65.)));
      float foot=max(contact(a,vec2(8.)),max(contact(m,vec2(9.)),contact(f,vec2(8.))));
      float hatch=max(contact(board-vec2(196.,16.),vec2(16.,10.)),
                      contact(board-vec2(406.,16.),vec2(16.,10.)));
      float ao=max(foot,max(hatch*.76,smoothstep(44.,56.,abs(board.y))*.63));
    `)+`
      float grain=sin(board.y*6.4+.45*sin(.17*board.x)+sin(board.y*1.6))*sin(board.x*.13+board.y);
      vec3 wash=mix(vec3(1.12,1.09,1.02),vec3(.43,.51,.70),shade*showCloth);
      outgoingLight*=mix(vec3(1.),wash,plankSun)*(1.-.38*ao+.046*grain);
      #include <opaque_fragment>
    `);
  };
  floor.onBeforeRender=()=>{shadow.value=rig.visible?1:0};
  if(brig)return (s,yards,panels,falls)=>{
    sun.value=s.daylight??1;
    for(let i=0;i<2;i++){
      const angle=yards[i*2].rotation.y,cloth=panels[i*2].cloth.material.uniforms;
      const roll=falls[i?'fore':'main'].pivot.rotation.z;
      spars[i].set(sin(angle),cos(angle),cloth.reach.value,max(0,1-abs(roll)*1.55));
      if(i)spars[2].x=cloth.size.value.y;
    }
  };
  return state=>{
    sun.value=state.daylight??1;
    if(!state.wind?.yards)return;
    for(const y of state.wind.yards){
      const i=y.id==='aft'?0:y.id==='main'?1:2,angle=y.angle*PI/180;
      const intact=state.gear?.[y.id]?.hp!==0&&(!state.shipMasts||state.shipMasts.includes(y.id));
      spars[i].set(sin(angle),cos(angle),state.sail,intact?Math.min(1,state.sail*4):0);
    }
  };
}
function deckFloor(put,k){
  const {aft,bow,beam}=slice(-32*k);
  const colors=k===0?['#ab6b43','#ba7a4d','#b16f46','#c78753','#ca905d']:
    ['#b06b3e','#c37b40','#c98750','#b97849','#b4723e'];
  // Texture occupies one slice. Discontinuities in the run leave actual hatch holes.
  for(let z=-60;z<60;z+=4){
    const row=(z+60)/4;
    runs(aft,bow,x=>{
      if(abs(z+2)>=beam(x))return null;
      if(k<2&&abs(z+2-16)<8&&((x>=182&&x<210)||(x>=392&&x<420)))return null;
      const p=x+row*22;
      return p%70===0?'#9f603c':colors[(row*3+Math.floor(p/70)*2)%5];
    },(x,w,c)=>{
      put(x,z+2,-3,w,4,2.6,timber);put(x,z+2,-1,w,3.81,1,c,k===0?'deck':null);
    });
  }
  for(let side of [-1,1])for(let x=aft+6;x<bow-5;x+=10){
    let b=beam(x);
    put(x,side*(b-3),0,10,5,1,timber);
    put(x,side*(b-3),1,10,4,1,k?brass:gold);
  }
  if(k<2)for(const x of [196,406]){
    for(const s of [-1,1]){
      put(x,16+9*s,0,30,2,1.4,dark);put(x,16+9*s,1.4,30,2,.6,brass);
      put(x+13*s,16,0,2,16,.4,timber);
    }
  }
}
function shell(put,k,s){
  // Continue the black wales around both ends. The solid keel below the
  // gun decks keeps a dark red waterline under the last gilded strake.
  const ebony='#261d22', pitch='#211a20', ochre='#a76530', gilt='#f6bf63';
  const tones=k===2?['#73352b','#702820','#6d3029','#652925','#79372b']:
    k===1?['#512c23','#633323','#56291f','#633c2b','#472426']:
    ['#773e24','#914d26','#a55e31','#90512c','#74391e'];
  for(let row=0;row<16;row++){
    const y=-32*k-row*2;
    if(k===2&&row===0)continue;
    const {aft,bow,beam}=slice(y);
    const stripe=k===2 ? (row===1?ochre:row<4?pitch:null) :
      row===0||row===13?gilt:row===3?ochre:row===15||row===14||row<3?pitch:null;
    const zone=stripe?'trim':'hull';
    const tint=stripe||(k===1&&row===9?'#3b2625':tones[(row>>1)%5]),lip=stripe?2:0;
    runs(aft,bow,x=>beam(x+1),(x,w,b)=>{
      if(!b)return;
      const d=k===2?b+lip:min(b,5)+lip;
      // Keep highlights on the actual two-unit courses. Separate overlays
      // would span an opening when a broadside cuts that course in two.
      const wood=k===0&&!stripe&&row%3===2?'#824326':tint;
      const edge=k<2&&row===0?(k?'#d4964c':'#ffd37e'):wood;
      put(x,s*(b+lip-d/2),-row*2-2,w,d,2,edge,zone,true);
    });
    put(aft,s*beam(aft)/2,-row*2-2,5,beam(aft),2,tint,zone);
    put(bow-2,s*2,-row*2-2,4,4,2,tint,zone);
  }
  if(k===2)return;
  // Two-pixel relief lets damage remove a gunport and its entire trim as
  // one unit, while the rest of the gun deck is sliced plank by plank.
  const outer=slice(-32*k-16);
  const ports=k===0?DeckGuns.row(1,s).map(g=>g.x):[];
  // The lower belt is solid clinker, with staggered butt joints and bolts.
  // Only the actual guns on the middle deck get a port in the upper belt.
  for(let j=0;j<5;j++)for(let x=161+(j%2)*33+8*k;x<502;x+=66){
    if(ports.some(u=>abs(u-x)<13))continue;
    const y=-25+j*4,z=slice(-32*k+y).beam(x);
    put(x,s*(z+.1),y,.9,1,3.6,'#452828');
    for(const dx of [-3,3])put(x+dx,s*(z+.55),y+1,1.5,1,1.4,'#bd8655');
  }
  for(let x=173;x<469;x+=52){
    if(ports.some(u=>abs(u-x)<16))continue;
    for(let j=0;j<5;j++){
      const y=-26+4*j,b=slice(-32*k+y).beam(x);
      put(x,s*(b+.7),y,3,1.8,4,'#422926');
      if(j%2===0)put(x,s*(b+1.8),y+1,1.5,1,1.5,'#cf9958');
    }
  }
  for(const x of [...(k?[109,135]:[96,122,148]),...ports]){
    const beam=outer.beam(x);
    if(beam<20)continue;
    // Short lower lights sit above the load line with a high sill. Keep
    // the dark backing full height so repair courses still mask the frame.
    const face=(dx,dz,y,w,h,c)=>{
      if(k&&x<155&&h!==17){
        const top=round(.64*(y+h))-1;
        y=round(.64*y)-1;h=max(1,top-y);
      }
      // Damage masks rely on the full plank height and frame dimensions.
      // Seat the frame just inside the seam without resizing its backing.
      const frame=h===17||h===15&&w===19;
      if(frame)y+=h===17?-1/64:1/64;
      const fixed=frame||w===4&&h===3&&dz===7;
      put(x+dx,s*(beam+dz),y,w,2,h,c,null,fixed);
    };
    if(x<155){
      // Paired leaded stern windows, plus narrow fluted pilasters.
      face(0,0,-25,23,17,ebony);
      for(const i of [-1,1]){
        face(i*5,1,-24,9,15,ochre);face(i*5,2,-22,7,11,'#a64c23');
        face(i*5,3,-21,6,9,k?'#ed9340':'#ffc460');
        face(i*5,3.35,-16,6,4,k?'#ffbe5c':'#ffe498');face(i*5,4,-22,1,11,ebony);
        face(i*5,4,-17,7,1,pitch);
        face(i*10,2,-24,1,14,gilt);
      }
      face(0,3,-25,22,1,gilt);face(0,3,-10,22,1,gilt);
      continue;
    }
    // Deep shadow, brass surround, raised shutter, iron barrel and bore.
    face(0,0,-24,19,15,ebony);
    face(0,1,-23,16,13,ochre);
    face(0,2,-22,14,11,pitch);
    face(0,3,-21,12,9,'#0d0d12');
    for(let row=-3;row<=3;row++){
      const width=[8,8,6,4][abs(row)];
      face(0,4,row-17,width,1,row>1?'#7b858d':'#36303c');
      face(0,5.8,row-17,width,1,row>1?'#cf9140':row<0?'#43222b':'#956035');
    }
    face(0,7,-18,4,3,'#100f15');
    face(0,3,-11,18,2,'#8b4422');
    face(0,4,-10,18,1.4,'#ffda86');
    face(0,3,-23,17,1.4,'#ecaf55');
    face(0,6.6,-14.8,5,1,'#83715b');
    for(const i of [-1,1]){
      face(i*7,3,-22,1.5,11,'#e9a246');
      face(i*5,4,-11,2,2,ebony);
    }
  }
  // Splayed ebony ribs on the stern quarters, away from all breach stations.
  for(const x of k?[125,149]:[88,109,135,158]){
    for(let j=0;j<8;j++){
      const px=x+round((k?1:-1)*j*.45),b=slice(-32*k-j*4).beam(px);
      put(px,s*(b+3),-j*4-4,3,3,4,ebony);
      if(j===0||j===6)put(px,s*(b+5),-j*4-3,4,2,2,gilt);
    }
  }
  if(k===0){
    // Stacked gilt leaves over the curved transom. Each half belongs to
    // its own shell mesh so the stern motif opens with the cutaway.
    for(let j=0;j<9;j++){
      const y=-24+j*2,aft=slice(y).aft;
      put(aft-2,s*21,y,5,42,2,ebony);
      const z=(j<5?j:8-j)*4;
      put(aft-5,s*(5+z),y,2,5,2,gilt);
      put(aft-5,s*(36-z*.55),y,2,3,2,ochre);
      if(j===0||j===8)put(aft-4,s*21,y,3,42,1.5,ochre);
    }
    put(75,s*4,-21,4,8,11,ochre);
    put(72,s*3,-19,2,6,8,gilt);
    put(70,s*2,-17,2,4,4,ebony);
    // Admiralty-style anchor, suspended outboard of the forward ports.
    const b=outer.beam(475)+12;
    const iron='#23222a',rim='#655248';
    const item=(x,y,w,h,c,d=4,dz=0)=>put(x,s*(b+dz),y,w,d,h,c);
    item(476,5,6,4,iron,27,-9);
    item(476,5,8,2,ochre,6,2);
    for(let j=0;j<3;j++)item(476-j,1-j*4,3,5,rim,3);
    // The port spare stays lashed to its cathead. Starboard pays out.
    // One working starboard anchor; no decorative spare.
  }
}
function anchorStock(put,s){
  const b=slice(-16).beam(475)+12,iron='#23222a',rim='#655248',ochre='#b87a38';
  const item=(x,y,w,h,c,d=4,dz=0)=>put(x,s*(b+dz),y,w,d,h,c);
  item(473,-12,10,9,iron);item(473,-10,5,5,ochre,3,1);
  item(471,-16,26,4,iron);item(471,-15,24,2,'#92532b',2,2);
  for(const i of [-1,1])item(471+i*11,-16,2,4,ochre,2,2);
  for(let j=0;j<6;j++){
    item(472-j,-16-j*4,4,5,iron);
    item(471-j,-16-j*4,1,5,rim,1,2);
  }
  for(const i of [-1,1]){
    for(let j=0;j<=5;j++)item(467+i*j*2,-39+round(j*j*.38),4,4,iron);
    item(467+i*10,-31,7,3,iron);item(467+i*10,-28,4,2,rim);
  }
}
function lantern(p,x,z,y){
  p(x,z,y,5,5,2,dark);p(x,z,y+2,4,4,5,'#ffdf68');p(x,z,y+7,6,6,1,navy);
  p(x,z,y+8,4,4,1,brass);p(x,z,y+9,2,2,2,dark);
}
function barrel(p,x,z,y=0){
  p(x,z,y,9,9,12,oak);p(x,z,y+2,11,10,8,honey);
  for(let a of [2,8])p(x,z,y+a,11.5,11,2,iron);
  p(x,z,y+12,8,8,1,'#f2b266');p(x,z,y+12.8,6,1,.4,oak);
}
// Build in horizontal slices from the firing point back to the breech.
// Keep the trainable carriage and tube in separate index lists so every
// piece of a pursuit gun follows the same trunnion as the bore.
function batteryGun(p,tip,side,deckY,enemy=false){
  const {x,y,z}=tip,cart=[],tube=[];
  const at=d=>z-side*d;
  const wood=(...a)=>cart.push(p(...a)),metal=(...a)=>tube.push(p(...a));
  const height=y-deckY,low=height>12;
  const radius=low?3:2.5;
  const axle=deckY+radius;
  // Cross beams, stepped cheeks, iron tires and brass axle caps.
  for(const d of [14,24]){
    wood(x,at(d),axle-.75,14,1.5,1.5,iron);
    for(const s of [-1,1]){
      const u=x+s*6.55;
      for(let i=0;i<radius*2;i++){
        const w=round(Math.sqrt(radius*radius-(i+.5-radius)**2)*2);
        wood(u,at(d),deckY+i,2.7,w,1,'#40202a');
        if(w>2)wood(u+s*1.55,at(d),deckY+i, .4,w-1,1,i===2?honey:timber);
      }
      wood(u+s*2,at(d),axle-.78,.75,1.6,1.56,brass);
    }
  }
  const top=y-3.35;
  wood(x,at(19),axle,10.3,15,top-axle,timber);
  wood(x,at(19),top-.55,10.4,15.2,.55,honey);
  for(const s of [-1,1]){
    const u=x+s*4.93;
    for(let j=0;j<3;j++){
      const h=(y+.55-axle)/3;
      wood(u,at(19-j*.96),axle+j*h,2.2,16-j*3,h-.18,j===1?oak:timber);
      wood(u,at(19-j*.96),axle+(j+1)*h-.18,2.21,16-j*3,.18,honey);
    }
    for(const d of [14,21]){
      wood(u+1.18*s,at(d),axle,.38,1.1,y-axle-.36,iron);
      wood(u+1.18*s,at(d),y-1.69,.54,.72,.72,brass);
    }
    wood(u,at(enemy?21:17),y-1.54,3.12,3.1,3.1,iron);
    wood(u+s*1.75,at(enemy?21:17),y-.97,.54,2.1,2,brass);
  }
  const brassRing=['#482226','#8a4b28','#c88338','#ffcf70'];
  const ironRing=['#171826','#2b2e43','#455468','#82969e'];
  const jacket=['#111423','#222335','#343a4e','#5e7283'];
  function band(a,b,r,inks){
    for(let j=-r;j<=r;j++){
      const w=2*round(Math.sqrt((r+.45)**2-j*j));
      const color=inks[j===r?3:j>0?2:j<-r*.45?0:1];
      metal(x,at((a+b)/2),y+j-.5,w,b-a,1,color);
    }
  }
  band(.5,2.5,4,ironRing);band(2.5,3.55,3,brassRing);
  band(3.55,11.25,3,jacket);band(11.25,12.65,4,ironRing);
  band(12.65,20,3,ironRing);band(20,21.4,4,brassRing);
  band(21.4,25,4,jacket);band(25,26.6,4,ironRing);
  band(26.6,28.5,2,brassRing);
  metal(x,at(23.5),y+4.5,2.5,2.2,.5,brass);
  metal(x,at(23.5),y+5,.98,.98,.25,navy);
  const index=p(x,at(enemy?1:.5),y-1.5,4,enemy?2:1,3,'#0d111d',null,true);
  tube.push(index);
  return {index,cart,tube,tip};
}
function fittings(p,gates){
  const {beam}=slice(0);
  for(let s of [-1,1]){
    // The 26-unit gangway is centred on x=310. The removable section
    // includes its post, cap and lantern, not the planking beneath it.
    const gate=(...part)=>gates.get(s).push(part);
    for(let x=80;x<=538;x+=6){
      const b=s*(beam(x)-2);
      const h=railHeight(x);
      const rail=x>=302&&x<=320?gate:p;
      if(DeckGuns.row(0,s).some(g=>abs(g.x-x)<5)){
        rail(x,b,0,6,4,4.65,teal,'hull');rail(x,b,4.65,6,4.5,.6,brass);
        continue;
      }
      rail(x,b,0,6,4,h-2,teal,'hull');rail(x,b,h-2,6,5,2,timber,'trim');rail(x,b,h,6,5,1.5,'#f2b258');
      if((x-80)%18===0){
        rail(x,b,0,4,6,h+2,'#6b3525');rail(x,b,h+2,4,6,2,brass);
        rail(x,b,h+4,4.5,6.3,.65,'#ffdc88');
      }
    }
    for(const {x} of DeckGuns.row(0,s)){
      batteryGun(p,DeckGuns.playerMuzzle({deck:0,x,side:s},beam(x)),s,0);
    }
    for(let x of [158,300,478,518])lantern(x===300?gate:p,x,s*(beam(x)-2),x<470?11:x<500?18:24);
    for(let x of [199,213,372,385,398])barrel(p,x,s*(beam(x)-12));
    // stern gallery above a clear walkway
    for(let x of [90,134]){
      p(x,s*35,0,7,7,30,timber);p(x,s*35,24,9,9,3,brass);
    }
    p(108,s*42,0,54,6,29,navy);
    for(let x of [89,101,113,125]){
      p(x,s*46,7,11,2,15,brass);p(x,s*47,8,9,2,13,'#f4933d');
      p(x,s*48,10,7,2,10,'#ffdf83');p(x,s*49,8,1,1,13,timber);p(x,s*49,14,9,1,1,timber);
    }
    p(108,s*45,24,58,4,3,gold);p(109,s*44,30,63,5,7,teal);p(109,s*44,37,65,6,1.5,gold);
    lantern(p,82,s*44,39);
  }
  p(84,0,0,6,84,28,timber);
  for(let z=-32;z<=32;z+=13){
    p(80,z,4,3,11,18,navy);p(78,z,6,2,9,14,gold);p(76,z,7,2,7,12,'#ed8743');
    p(75,z,6,2,1,14,timber);p(75,z,12,2,9,1,timber);
  }
  p(79,0,22,6,86,3,brass);

  p(80,0,30,4,90,10,teal);p(80,0,40,5,92,2,gold);
  // Fixed helm post, clear of the rotating rim on its aft face.
  p(130,-22,31,5.5,9,1.2,iron);
  p(130,-22,32.2,5,7,1,brass);
  p(130,-22,33.2,4.5,5,10.5,timber);
  p(130,-22,40,4.8,5.3,1.15,brass);
  p(130,-22,43.7,4.8,5.3,1.25,oak);
  p(129.5,-22,41.6,7.5,3,2.8,iron);
  p(133.2,-22,42,1.2,2.3,2,gold);
  p(82,-32,31,3,3,44,timber);p(82,-32,74,4,4,4,gold);
  // Rising beak and twin gold rails at the prow.
  p.line([506,0,6],[600,0,50],5,timber);p.line([506,0,10],[600,0,54],3,honey);
  for(let s of [-1,1]){
    p.line([509,s*26,11],[547,s*3,20],4,teal);
    p.line([518,s*24,16],[559,s*2,23],3,gold);
  }
  p.line([524,0,-15],[556,0,24],6,brass);
  p(554,0,24,13,8,7,gold);p(562,0,24,6,4,4,honey);
  for(let s of [-1,1])p(556,s*4,27,2,1,2,inkColor);
  for(let [x,z] of [[286,-10],[163,-10],[429,-10]]){
    p(x,z,0,14,14,4,timber);p(x,z,4,12,12,2,brass);p(x,z,6,8,8,7,oak);
  }
  deckOrnament(p);
}
const inkColor='#221e32';
// One moving batch, hinged at its port edge. The door faces +X, and
// z runs along the leaf from the hinge to the latch, not the ship centre.
function captainDoor(p){
  const umber='#452427',bronze='#af6731',rim='#ffda88';
  const grain=['#a8572a','#8c3b24','#b9612d','#964020'];
  p(0,8,.23,.95,15.68,22.86,umber);
  for(let i=0;i<8;i++){
    const z=i*1.96+1.14;
    p(0,z,.32,1.24,1.8,22.65,grain[i%4]);
    p(.66,z-.67,3+i%3,.08,.18,3.9+i%2,'#d07d3b');
  }
  for(const z of [1.01,15])p(0,z,.26,1.47,1.45,22.76,'#66301f');
  for(const y of [.42,10.56,21.7]){
    p(0,8,y,1.56,15.45,1.21,'#6c301e');
    p(0,8,y+.89,1.7,15.46,.31,bronze);
  }
  // Wrought-iron straps, tapered ends and bright bolt heads.
  for(const y of [2.08,19.53]){
    p(0,.28,y-.09,1.46,1.1,2.19,iron);
    p(0,.28,y+.62,1.57,1.22,.59,gold);
    p(.79,3.05,y+.24,.49,5.6,1.43,navy);
    p(.8,6.17,y+.6,.45,1.52,.75,iron);
    for(const z of [1.26,3.65,5.52])p(1.12,z,y+.71,.19,.58,.58,gold);
  }
  // Stepped brass portlight, inset glazing and a pair of reflected glints.
  function port(x,size,c){
    const mid=size*.5;
    for(const [w,h] of [[size,mid],[size*.8,size*.8],[mid,size]])
      p(0,8,16.11-h/2,x,w,h,c);
  }
  port(1.59,8.82,umber);
  port(1.82,8.09,bronze);
  port(2.04,7.33,rim);
  port(2.21,6.02,teal);
  port(2.38,5.28,'#306575');
  p(0,8,15.2,2.48,4.1,1.49,'#62b1b1');
  p(0,8.77,16.64,2.62,1.38,1.12,'#c3f2cc');
  p(0,7.55,16.97,2.64,.54,.71,'#ecffdf');
  // Escutcheon, lever, grip and keyhole.
  p(0,13.29,7.53,1.58,2.02,4.04,navy);
  p(0,13.29,9.33,2.19,1.72,1.76,brass);
  p(0,13.29,9.58,2.95,1.03,1.18,gold);
  p(1.65,12.34,9.75,.69,2.83,.8,rim);
  p(0,13.29,8.26,1.8,.68,.65,gold);
}
function steeringWheel(parent){
  const wheel=group(parent),angles=[];
  wheel.position.set(126,43,-22);
  // One instanced batch of tangential blocks. The red whipping on the
  // uppermost handle makes the rudder's neutral position identifiable.
  const mesh=batch(wheel,p=>{
    function radial(angle,x,radius,width,arc,depth,color){
      angles.push(angle);
      p(x,0,radius-depth*.5,width,arc,depth,color);
    }
    for(let j=0;j<8;j++){
      const a=j*PI/4;
      radial(a,0,4.2,1.45,1.2,5.4,oak);
      radial(a,0,2.7,1.7,1.6,.86,brass);
      radial(a,0,5.85,1.88,1.62,.7,honey);
      radial(a,0,9.05,1.56,1.57,3.4,timber);
      radial(a,0,8.35,1.87,1.87,.67,brass);
      radial(a,0,9.63,1.77,1.8,1.95,j===0?'#ef3832':oak);
      radial(a,0,10.86,1.95,1.93,.64,j===0?'#fff1a2':gold);
      for(const s of [-1,1]){
        radial(a,s*1.23,7.2,.42,1.08,1.4,brass);
        radial(a,s*1.53,7.2,.28,.63,.69,'#ffe4a0');
      }
    }
    for(let j=0;j<32;j++){
      const a=j*PI/16;
      radial(a,0,7.2,2.1,1.55,1.8,iron);
      for(const s of [-1,1]){
        radial(a,s*1.09,7.05,.28,1.42,1.14,timber);
        radial(a,s*1.12,7.76,.29,1.56,.48,j%4===2?gold:brass);
      }
    }
    for(let j=0;j<4;j++){
      radial(j*PI/4,0,0,4.6,2.05,4.65,oak);
      radial(j*PI/4,0,0,5.2,1.63,3.6,brass);
    }
    radial(0,-2.74,0,.8,2.14,2.14,iron);
    radial(PI/4,-3.2,0,.44,1.3,1.3,gold);
  });
  const m=new T.Matrix4(),turn=new T.Matrix4();
  angles.forEach((angle,i)=>{
    mesh.getMatrixAt(i,m);
    mesh.setMatrixAt(i,m.premultiply(turn.makeRotationX(angle)));
  });
  mesh.computeBoundingSphere();
  return wheel;
}
// Low internal bulwarks keep the open decks readable from either side.
function liner(p,k,hardware){
  const {aft,bow,beam}=slice(-32*k);
  for(let x=aft+4;x<bow-4;x+=8){
    const dz=beam(x)-6;
    if(dz<4)continue;
    for(let s of [-1,1]){
      const z=s*dz;
      p(x,z,0,8,4,6,oak);p(x,z,6,8,5,2,timber);p(x,z,8,8,5,1,honey);
      if((x-aft-4)%32===0){
        p(x,z,0,4,7,10,navy);p(x,z,10,4,7,1.3,brass);
        if((x-aft-4)%96===0&&dz>21)lantern(p,x,z,11);
      }
    }
  }
  p(aft+5,0,0,5,beam(aft)*2,8,timber);p(aft+5,0,8,6,beam(aft)*2,1,brass);
  for(let s of [-1,1])for(let i=0;i<3;i++)barrel(p,aft+17+i*12,s*23);
  if(k===1)for(const side of [-1,1])for(const {x} of DeckGuns.row(k,side)){
    // Do not classify the forward gun at X=382 as a removable bulkhead.
    const muzzle=DeckGuns.playerMuzzle({deck:k,x,side},slice(-16).beam(x));
    batteryGun(hardware,{x,y:muzzle.y+32,z:muzzle.z-side*5},side,0);
  }
  for(let x of k===1?[148,255,347,451]:[161,250,345,430]){
    const z=k===1?32:29;
    p(x,z,.01,35,13,.25,k===1?'#924135':'#985c33');
    for(let t of [-1,1])p(x+t*15,z,.27,1,13,.3,brass);
    if(x===148||x===451||x===161||x===430)barrel(p,x,z);
  }
  if(k===2)for(let x of [199,211,223,310,322,334,346,371])barrel(p,x,-37);
}
function layered(parent,paint,material){return batch(parent,paint,material,true)}
function create(scene){
  const root=group(scene),levels=[], contents=[[],[],[]];
  const gates=new Map([[-1,[]],[1,[]]]);
  deckFurnish((k,...args)=>contents[k].push(args));
  for(let k=0;k<3;k++){
    const base=group(root);base.position.y=-32*k;
    const floor=layered(base,p=>deckFloor(p,k));
    // Shell walls have their own batches so interior views never erase furniture.
    const wallParts={port:[],starboard:[],aft:[],front:[],partition:[],upper:[]};
    const cargo=layered(base,p=>{
      const emit=(...a)=>{
        const [x,z,y,w,d,h]=a;
        const kind=k===0&&x<=145&&y>=27?'upper':
          k===0&&x<=145&&Math.abs(z)>=32?'side':
          k===0&&x<=86&&y>=0?'aft':
          k===0&&x>=137&&x<=144&&y>=0?'front':
          k===1&&[178,215,381,424].some(v=>Math.abs(x-v)<2)&&Math.abs(z)>8?'partition':null;
        if(kind)wallParts[kind==='side'?(z<0?'port':'starboard'):kind].push(a);else p(...a);
      };
      emit.line=p.line;
      if(k){liner(emit,k,p);contents[k].forEach(a=>emit(...a))}
      else {fittings(emit,gates);contents[k].forEach(a=>emit(...a))}
      deckHatch(p,k);
    });
    const walls=Object.entries(wallParts).filter(([,parts])=>parts.length).map(([side,parts])=>{
      const mesh=layered(base,p=>parts.forEach(a=>p(...a)));mesh.name='Interior wall '+side;
      return {side,mesh};
    });
    const hull=[-1,1].map(s=>layered(base,p=>shell(p,k,s)));
    const stairs=k<2?layered(base,p=>deckStairs(p,k)):null;
    levels.push({base,floor,cargo,hull,stairs,walls});
  }
  const rails=[];
  for(const [side,parts] of gates){
    const mesh=layered(levels[0].cargo,p=>parts.forEach(a=>p(...a)));
    mesh.name='Gangway rail '+(side<0?'port':'starboard');
    rails.push({side,mesh});
  }
  const rig=group(levels[0].base),trimRig=deckRig(rig,group,layered);
  let shadeDeck;
  function trim(state){
    // The second berth at Dawn points the opposite way. Only the side
    // facing the quay opens, and weighing anchor replaces the rail.
    const port=state.docked&&window.DeckWorld?.ports.find(p=>DeckWorld.dist(state,p)<=DeckWorld.harborRadius);
    const open=port?Math.sign((port.islandEast-port.east)*cos(state.heading*PI/180)):0;
    for(const {side,mesh} of rails){
      mesh.visible=side!==open;
      if(!mesh.paintSlots)mesh.material=levels[0].cargo.material;
      else mesh.material.clippingPlanes=levels[0].cargo.material.clippingPlanes;
    }
    trimRig(state);
    // Install after the camera has cloned each cutaway material.
    (shadeDeck??=deckLight(levels[0].floor,rig))(state);
  }
  const cabinRoof=layered(levels[0].base,p=>{
    p(109,0,27,62,91,3,timber);
    for(let i=-10;i<=10;i++){
      const cut=99+((i+10)*13)%22;
      p((78+cut)/2,i*4,30,cut-78,3.75,1,i%2?'#bd6932':'#cb7437');
      p((140+cut)/2,i*4,30,139.45-cut,3.75,1,i%3?'#cd7c41':'#b96835');
    }
    for(const end of [81,137])p(end,0,31,3,85,.8,'#814224');
    for(const side of [-1,1])p(109,side*41,31,60,2,.8,'#e2a250');
  });
  cabinRoof.name='Captain cabin roof';
  const wheel=steeringWheel(levels[0].base);
  // Vertical sternpost and hinged blade below the quarterdeck. The wheel
  // remains operable while damaged so the captain can hand over the watch.
  const rudder=group(levels[0].base);
  rudder.position.set(88,-34,0);
  batch(rudder,p=>{
    p(0,0,-49,7,7,61,iron);
    p(-12,0,-46,21,6,39,timber);
    p(-25,0,-45,6,5,31,oak);
    for(const y of [-44,-31,-16])p(-12,0,y,35,8,3,brass);
  });
  const brokenHelm=batch(levels[0].base,p=>{
    p(88,0,-41,7,7,20,timber);
    p.line([123,-31,37],[123,-14,53],2,'#e45a35');
    p.line([123,-32,53],[123,-14,38],2,'#ebba65');
    for(const t of [-1,1]){
      p(87,30*t,-32,5,6,17,'#de5a34');
    }
  });
  brokenHelm.visible=false;
  const door=group(levels[0].base);door.name='Captain cabin door';door.position.set(140,0,-8);
  layered(door,captainDoor);
  const anchor=group(levels[0].base);
  anchor.stock=batch(anchor,p=>anchorStock(p,1));
  anchor.stock.name='Starboard anchor';anchor.broken=false;
  return {root,levels,rig,trim,wheel,anchor,rudder,brokenHelm,door};
}
// The shipwreck and the underside visible while diving share the planking,
 // fittings and gunports of an intact hull, before weathering or damage.
function timbers(paint){
 for(let k=0;k<3;k++){
  const put=(x,z,y,w,d,h,c)=>paint(x,z,y-32*k,w,d,h,c);
  if(!k)deckFloor(put,0);
  for(const side of [-1,1])shell(put,k,side);
 }
}
return {batch,layered,group,create,slice,railHeight,timbers,batteryGun,steeringWheel,deckLight};
})();
