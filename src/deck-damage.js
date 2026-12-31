/* Hull damage is applied in ship space, plume / fragments in world space.
   The undamaged instances are retained so repair can restore them exactly. */
(function(root){
'use strict';
const {sin,cos,abs,min,max,round,sqrt,PI}=Math;
const Fire=root.DeckFire;
const WATER=-72,OUT=1.2,FLIGHT=.2;
const WIDTH=[23,16,11],HEIGHT=root.DeckFlood?.radii||[13,9,6];
const clamp=x=>min(1,max(0,x));
function defaultModules(){
  const parts=[];
  for(const side of [-1,1])for(const [band,y] of (root.DeckFlood?.heights||[-16,-38,-53]).entries()){
    for(const [section,x] of [148,226,304,382,460].entries()){
      parts.push({id:[side,band,section].join('/'),side,x,y,
        z:side*root.StackShip.slice(y).beam(x),band,section,grade:0,patched:false,flow:0});
    }
  }
  return parts;
}

// Project a cut onto a single two-unit waterline. Scrapes recess the face
// without deleting the backing. A full penetration takes out the whole run.
function scar(part,y){
  const {band,x,side,grade}=part;
  const v=(y-part.y)/HEIGHT[band];
  if(abs(v)>1)return;
  if(grade===1){
    if(abs(v)>.65)return;
    const center=x+v*side*WIDTH[band]*1.3;
    return [center-4,center+3];
  }
  const size=WIDTH[band]*sqrt(1-v*v);
  const a=round(sin(y*23+x)*size*.14),b=round(cos(y*17+x)*size*.14);
  return [x-max(2,size+a),x+max(2,size+b)];
}

// Read the undamaged instance buffer, even while its draw count is zero.
// The backing plates are the largest two-unit reliefs in StackShip.shell:
// 23 x 17 behind the paired windows and 19 x 15 behind the gun shutters.
// Reserve the full surround, including a small gap for oblique camera views.
const hullProfiles=new WeakMap();
function profile(source,k){
  if(hullProfiles.has(source))return hullProfiles.get(source);
  const frames=[],rows=[],e=source.instanceMatrix.array;
  for(let i=0;i<e.length;i+=16){
    const w=e[i],h=e[i+5],d=e[i+10],x=e[i+12],y=e[i+13]-32*k;
    if(k<2 && d===2 && w>=19 && h>=15){
      frames.push({left:x-w/2-1.25,right:x+w/2+1.25,low:y-h/2-1,high:y+h/2+1});
    }else if(h===2 && d>=5 && y< -32*k && y>=-32*(k+1)){
      // Each original strip already follows the changing beam and wales.
      rows.push({left:x-w/2,right:x+w/2,y,face:abs(e[i+14])+d/2});
    }
  }
  frames.sort((a,b)=>a.left-b.left);
  const clear=[];
  for(const row of rows){
    let a=row.left;
    for(const f of frames){
      if(f.left>=row.right)break;
      if(f.right<=a || row.y+1<=f.low || row.y-1>=f.high)continue;
      if(a<f.left)clear.push({...row,left:a,right:f.left});
      a=f.right;
    }
    if(a<row.right)clear.push({...row,left:a});
  }
  hullProfiles.set(source,clear);
  return clear;
}

// Temporary and permanent planking use identical ship-space courses. Clips
// are applied before adding the straps, seams and rivets, so no hardware can
// overhang a frame even at the narrow bow and stern.
function repairCourses(source,k,p){
  const stages=[[],[],[],[]],half=WIDTH[p.band]+6,height=HEIGHT[p.band]+1;
  const colors=['#d4934d','#c07c42','#a66133','#bb703e'];
  for(const {left,right,y,face} of profile(source,k)){
    if(abs(y-p.y)>height)continue;
    const a=max(left,p.x-half),b=min(right,p.x+half),w=b-a;
    if(w<1)continue;
    const row=min(3,Math.floor((y-p.y+height)*2/height));
    const boxes=stages[row],x=(a+b)/2,s=p.side;
    boxes.push([x,y,s*(face+.8),w,2,2,colors[row]]);
    if((y+1)%4===0)boxes.push([x,y-.8,s*(face+1.9),w,.4,.4,'#653128']);
    for(const dir of [-1,1]){
      const end=p.x+dir*(half-5);
      if(end<a||end>=b)continue;
      const width=min(w,3),sx=max(a+width/2,min(b-width/2,end));
      boxes.push([sx,y,s*(face+2.1),width,2,1,'#353240']);
      if(abs(y-p.y)<=1||abs(y-p.y)>=height-3){
        boxes.push([sx,y,s*(face+2.9),min(width,1.7),1.35,1,'#efc372']);
      }
    }
  }
  return stages;
}

function rebuild(T,source,k,parts){
  const out=[],m=new T.Matrix4(),ink=new T.Color();
  // A sealed hole has its original backing and all fittings again. Only
  // active damage can remove the ports or cut the wood underneath them.
  const side=parts[0].side,cuts=parts.filter(p=>!p.patched);
  const origins=source.geometry.getAttribute('coatTag')?[]:null;
  let original=null,sourceIndex=-1;
  const add=(x,y,z,w,h,d,color)=>{
    origins?.push(color===original?sourceIndex:-1);
    out.push([x,y+k*32,z,w,h,d,color]);
  };
  function plank(a,b,y,h,z,d,color){
    if(b-a>.05)add((a+b)/2,y,z,b-a,h,d,color);
  }
  for(let i=0;i<source.count;i++){
    source.getMatrixAt(i,m);source.getColorAt(i,ink);
    const e=m.elements,w=e[0],h=e[5],d=e[10],x=e[12],y=e[13]-k*32,z=e[14];
    const orig=ink.clone();original=orig;sourceIndex=i;
    // Gunports and window trim are raised, separate pieces. Drop the entire
    // fitting when its base is struck. The stock and crown of a hit anchor
    // must disappear together, even where its flukes extend below deck 1.
    if(k!==2&&(h!==2||d<=4)){
      const removed=cuts.some(p=>{
        if(!k&&p.section===4&&p.band===0&&x>452&&x<488)return true;
        if(k!==p.band)return false;
        if(!k&&root.DeckGuns.row(1,side).some(g=>abs(g.x-x)<=10))
          return p.grade===2&&abs(p.x-x)<=12;
        if(x<160){
          const first=96+13*k;
          const window=first+round((x-first)/26)*26;
          return abs(window-p.x)<WIDTH[p.band]*(p.grade===1 ? .65 : 1)+9;
        }
        return abs(x-p.x)<WIDTH[p.band]*(p.grade===1?.65:1)+4;
      });
      if(!removed)add(x,y,z,w,h,d,orig);
      continue;
    }
    let a=x-w/2, b=x+w/2;
    for(const p of cuts){
      const interval=scar(p,y);if(!interval)continue;
      const [lo,hi]=interval,edge=p.grade===1?2:p.burned?8:5;
      if(b<=lo-edge||a>=hi+edge)continue;
      plank(a,min(b,lo-edge),y,h,z,d,orig);
      plank(max(a,lo-edge),min(b,lo),y,h,z,d,p.burned?'#211d20':'#462634');
      plank(max(a,hi),min(b,hi+edge),y,h,z,d,p.burned?'#302321':'#331f23');
      if(p.grade===1){
        // Move just the outer face inwards; the inboard surface stays solid.
        const dent=min(2,d*.5);
        plank(max(a,lo),min(b,hi),y,h,z-side*dent/2,d-dent,'#1a1820');
        plank(max(a,lo),min(b,lo+2),y+.25,.8,z+side*(d/2-.75),1.8,'#edb063');
      }else{
        // Never span the opening. Stubs are fixed to an intact section;
        // for the solid keel, retain only the dark jagged outer rim.
        const bite=min((hi-lo)*.23,abs(round(sin(y+p.x)*6)));
        if(a<lo&&b>=lo&&bite>0){
          const face=z+side*(d/2-1);
          plank(lo,lo+bite,y,h,face,2.5,'#281b22');
          plank(lo+bite-.75,lo+bite,y,.75,face,2.6,p.burned?'#744133':'#da7842');
        }
        if(a<=hi&&b>hi&&bite>0)plank(hi-bite*.7,hi,y,h,z+side*(d/2-1),2.4,'#271921');
      }
      a=max(a,hi+edge);if(a>=b)break;
    }
    plank(a,b,y,h,z,d,orig);
  }
  for(const p of parts){
    if(p.patched){
      for(const stage of repairCourses(source,k,p))for(const box of stage)add(...box);
      continue;
    }
    if(p.grade!==2)continue;
    // Charred inner lip follows the stepped edge. On the lowermost deck
    // the tunnel extends all the way to the keel centreline, with a dark
    // recess behind the tunnel. No opposite-side surface is removed.
    for(let j=0;j<16;j++){
      const y=-32*k-j*2-1;
      if(k===2&&j===0)continue;
      const slice=root.StackShip.slice(y+1);
      const span=scar(p,y);
      if(!span)continue;
      const [lo,hi]=span;
      if(k===2)add((lo+hi)/2,y,side*.35,hi-lo,2,.6,'#100e18');
      for(const rim of [lo-1,hi+1]){
        const face=slice.beam(rim);
        add(rim,y,side*(face-1),2.8,2,3.2,'#1a1520');
        if(j%3===0)add(rim,y,side*(face+1),2.3,1.5,1.1,'#ae582e');
        // Torn plank ends and a deep charred lip visible at oblique angles.
        const dir=rim<p.x?1:-1;
        const tip=min((hi-lo)*.23,2+abs(sin(y+p.x))*6);
        add(rim+dir*tip*.45,y,side*(face-4),tip+1,1.85,5,'#231821');
        if(j%4===1)add(rim+dir*tip*.85,y-.2,side*(face-2),tip*.55,1.4,4,'#884229');
      }
    }
  }
  const mesh=new T.InstancedMesh(source.geometry,source.material,out.length);
  if(origins)root.DeckPaint.remap(source,mesh,origins);
  out.forEach(([x,y,z,w,h,d,c],i)=>{
    mesh.setMatrixAt(i,m.makeScale(w,h,d).setPosition(x,y,z));
    mesh.setColorAt(i,ink.set(c));
  });
  mesh.name='Punctured planks';
  mesh.computeBoundingSphere();
  return mesh;
}

function create(scene,world,modules=defaultModules(),surfaceAt=()=>WATER,flood){
  const T=root.THREE,state={fires:0,breaches:0,cracks:0,patched:0,repairCost:0,danger:0,speedFactor:1};
  const patches=new Map(),fires=[],chips=[],shots=[],blasts=[];
  let elapsed=0,seed=957,serial=0,guardSeed=null;
  const advance=n=>(Math.imul(1664525,n)+1013904223)>>>0;
  const rand=()=>((seed=advance(seed))/4294967296);
  // Plank resistance has its own replayable stream. A ship with no
  // reinforcement never takes an extra draw for either aiming or debris.
  function guardState(){
    if(guardSeed===null){
      const replay=typeof URLSearchParams==='function'&&new URLSearchParams(root.location?.search).get('seed');
      guardSeed=/^\d{1,10}$/.test(replay)?advance(Number(replay)):Math.floor(Math.random()*4294967296);
    }
    return guardSeed;
  }
  const guardRoll=()=>((guardSeed=advance(guardState()))/4294967296);
  const open=p=>p.grade===2&&!p.patched;
  const lit=f=>f.cool===null;
  Object.defineProperties(state,{
    cutSides:{get:()=>[-1,1].map(side=>modules.filter(p=>p.side===side&&open(p)).map(p=>p.x))},
    firePoints:{get:()=>fires.filter(lit).map(({id,x,z,deck,section,age})=>({id,x,z,deck,section,age}))}
  });
  // A board can only be charged once. A temporary seal stops ingress
  // immediately and still needs replacement at the shipyard.
  function stats(){
    const burning=fires.filter(lit).length,breaches=modules.filter(open).length;
    const cracks=modules.filter(p=>p.grade===1).length;
    const patched=modules.filter(p=>p.grade===2&&p.patched).length;
    Object.assign(state,{fires:burning,breaches,cracks,patched,
      burned:modules.filter(p=>open(p)&&p.burned).length,
      repairCost:cracks*6+breaches*24+patched*12+burning*12,
      danger:breaches>=5||burning>=4?2:breaches>=2||burning||cracks>=5?1:0,
      speedFactor:clamp(1-breaches*.075-burning*.045-cracks*.009-patched*.012)
    });
  }
  function restore(source){
    const p=patches.get(source);
    if(!p)return;
    source.remove(p.mesh);p.mesh.dispose();
    source.count=p.count;
    patches.delete(source);
  }
  function refresh(p){
    if(world.anchor&&p.side>0&&p.band===0&&p.section===4){
      world.anchor.broken=!!p.grade&&!p.patched;
      world.anchor.visible=world.levels[0].hull[1].visible;
    }
    for(let k=0;k<3;k++){
      if(abs(-32*k-16-p.y)>HEIGHT[p.band]+17)continue;
      const source=world.levels[k].hull[p.side>0?1:0];
      restore(source);
      const touched=modules.filter(q=>q.side===p.side&&q.grade&&
        abs(-32*k-16-q.y)<=HEIGHT[q.band]+17).sort((a,b)=>a.x-b.x);
      const mesh=rebuild(T,source,k,touched);
      patches.set(source,{mesh,count:source.count});
      source.count=0;
      source.add(mesh);
    }
  }
  // Each deck carries its own fire sprites; the other batches are world-space.
  const geometry=new T.BoxGeometry(),mat=new T.MeshBasicMaterial();
  function pool(parent,name,limit) {
    const mesh=new T.InstancedMesh(geometry,mat,limit);
    mesh.name=name;
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.count=0;mesh.visible=false;
    parent.add(mesh);
    const body=new T.Object3D(),ink=new T.Color();
    let n=0;
    function voxel(x,y,z,w,h,d,color,a=0,b=0,c=0){
      if(n>=limit||min(w,h,d)<.05)return;
      body.position.set(x,y,z);body.rotation.set(a,b,c);body.scale.set(w,h,d);
      body.updateMatrix();
      mesh.setMatrixAt(n,body.matrix);
      mesh.setColorAt(n++,ink.set(color));
    }
    voxel.finish=()=>{
      mesh.count=n;mesh.visible=n>0;
      if(n){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
      n=0;
    };
    return voxel;
  }
  const flames=world.levels.map(({base},i)=>pool(base,i?'Flames '+i:'Deck flames',800));
  const chip=pool(scene,'Drifting splinters',768),fx=pool(scene,'Shot and impact',1024);
  const colors=['#e52712','#ff520a','#ff8306','#ffae05','#ff6900','#ff3700'];

  function paintFire() {
    for(const f of fires) {
      const {x,z,age:t,cool}=f;
      const fire=flames[f.deck];
      const confined=f.deck>0;
      const fade=cool===null?1:clamp(1-cool/OUT);
      const scale=(.67+.33*clamp(t*2))*(cool===null?1:clamp(1-cool/.68));
      // Bed of embers, stepped flame tongues and a white-hot inner ribbon.
      fire(x,.45,z,29*scale,.8,16*scale,'#4a2325');
      fire(x,.95,z,22*scale,.8,12*scale,'#e4350b');
      for(let j=0;j<9;j++) {
        const phase=j*7.7+t*6+x;
        const dx=(j%3-1)*8,dz=(Math.floor(j/3)-1)*5;
        const height=(confined ? .62 : 1)*(26+6*sin(phase)+6*cos(phase*1.57)-abs(dx)*.55-abs(dz)*.3)*scale;
        for(let i=0;i<6;i++) {
          const u=i/6,w=(9-7*u)*scale;
          const sx=x+dx*scale+(-5*u+sin(phase-u*4)*3.7*u)*scale;
          const sz=z+dz*scale+cos(phase+u*2)*2*u*scale;
          const y=1+(i+.5)*height/6;
          fire(sx,y,sz,w,height/6+.3,w*.8,colors[i]);
          if(i<3)fire(sx,y,sz,w*.68,height/6+.4,w*1.1,i===0?'#fffddd':'#ffe841');
        }
      }
      // Keep drifting smoke after the last flame has died away.
      for(let i=0;i<15;i++) {
        const u=(t*.42+i/15)%1;
        if(t<2.38*u)continue;
        const size=(6+14*u)*(1-clamp((u-.66)*3))*sqrt(fade);
        const dx=-u*(36+14*u)+(6+u*8)*sin(i*2.4+u*3);
        const dy=confined?18+7*u:23+82*u;
        const color=u<.28?'#302939':u<.6?'#484150':u<.78?'#615d67':'#868086';
        fire(x+dx,dy,z+sin(i*14+u*5)*8,size,size*(confined ? .36 : .95),size,color,.1*i,u,.1*cos(i));
      }
      for(let i=0;i<19;i++) {
        const u=(t*.96+i*.187)%1;
        const dx=sin(38*i+u*4)*13-15*u,dz=cos(18*i+u)*12;
        const size=(1-u*.8)*scale*2;
        fire(x+dx,9+u*(confined?19:33+(i%3)*9),z+dz,size,size*1.7,size,i%2?'#ffe883':'#ff6713');
      }
    }
    for(const fire of flames)fire.finish();
  }
  function kindle(x,z,deck,section,contained=false){
    if(!Fire.canLight(fires,flood,Math.sign(z),deck,section))return false;
    if(fires.length>=Fire.limit*2)fires.splice(fires.findIndex(f=>!lit(f)),1);
    fires.push({id:'fire-'+(++serial),x,z,deck,section,age:0,spread:0,burn:0,cool:null,contained});
    stats();
    return true;
  }
  function burnPart(p){
    return kindle(p.x,p.side*min(32,max(17,abs(p.z)-13)),p.band,p.section);
  }
  function spreadFire(){
    // Ignite an adjacent deck first, then an adjacent section of this side.
    for(const f of fires){
      if(!lit(f)||f.contained)continue;
      for(const [ds,dk] of [[0,1],[0,-1],[-1,0],[1,0]]){
        const p=modules.find(m=>m.band===f.deck+dk&&m.section===f.section+ds&&m.side*f.z>0);
        if(p&&burnPart(p))return true;
      }
    }
    return false;
  }
  function igniteGalley(){
    // Keep this single stove fire within the kitchen during the lesson.
    if(!kindle(320,-22,2,2,true))return null;
    paintFire();return fires[fires.length-1].id;
  }
  function ignite(module,hot=false){
    const ok=module?burnPart(module):kindle(350,28,0,3)||spreadFire();
    if(hot&&module&&!Fire.wet(flood,module.band,module.section))Fire.heat(fires,module.side,module.band,module.section);
    if(ok)paintFire();
    return ok;
  }
  function extinguish(id){
    let changed=false;
    for(const f of fires)if(lit(f)&&(id===undefined||f.id===id)){f.cool=0;changed=true}
    stats();
    return changed;
  }
  function advanceFire(dt){
    for(let i=fires.length-1;i>=0;i--){
      const f=fires[i];
      if(!lit(f)&&(f.cool+=dt)>=OUT)fires.splice(i,1);
    }
    const site=(s,k,i)=>modules.find(m=>m.side===s&&m.band===k&&m.section===i);
    Fire.advance(fires,dt,flood,(s,k,i)=>{
      const m=site(s,k,i);
      return !!m&&burnPart(m);
    },(s,k,i)=>{
      const m=site(s,k,i);
      if(!m||open(m))return;
      // A burn removes planks without simulating a cannon blast.
      Object.assign(m,{grade:2,patched:false,burned:true,flow:0});
      refresh(m);
    },state);
    stats();paintFire();
  }

  function resolve(side,module){
    if(module)return module;
    const candidates=modules.filter(p=>p.side===side);
    const score=p=>p.band*5+[4,2,0,1,3][p.section];
    candidates.sort((a,b)=>score(a)-score(b));
    return candidates.find(p=>!open(p))||candidates[0];
  }
  function location(p){
    const k=p.band,base=world.levels[k].base;
    base.updateWorldMatrix(true,false);
    return new T.Vector3(p.x,p.y+k*32,p.z+p.side*3).applyMatrix4(base.matrixWorld);
  }
  function aim(side=1,module,grade=2){
    const p=resolve(side,module);
    if(!p)return;
    const target=location(p);
    const origin=target.clone().add(new T.Vector3(-145,95,p.side*268));
    if(shots.length>=8)shots.shift();
    shots.push({p,origin,t:0,grade});
    impactFrame(0);
    return p.x;
  }
  function burst(p,grade){
    const side=p.side,center=location(p),power=grade===2?1:.53;
    // Flooding samples the real crest at this opening in unsplit ship
    // coordinates. Only the initial plume follows it; debris drifts freely.
    const surface=surfaceAt(center.x,center.z);
    if(blasts.length>=8)blasts.shift();
    blasts.push({center,power,side,surface,wet:p.band===2||center.y<surface+18,t:0});
    const count=grade===2?32:10;
    while(chips.length>160-count)chips.shift();
    for(let i=0;i<count;i++){
      const at=center.clone();
      at.x+=(rand()-.5)*22*power;
      at.y=max(surface+1,at.y+(rand()-.5)*13*power);
      at.z+=side*(4+rand()*7);
      const v=new T.Vector3((rand()-.5)*138,rand()*91+18,side*(32+rand()*80));
      v.multiplyScalar(power).applyQuaternion(world.root.quaternion);
      chips.push({p:at,v,width:(4+rand()*13)*power,h:1.2+rand()*2.1,d:1.8+rand()*2.5,
        color:['#8c402b','#ffb95d','#5e3129','#d37937','#3f2b31'][i%5],
        phase:rand()*PI*2,spin:(rand()-.5)*17,age:0,water:null});
    }
  }
  function impactFrame(dt){
    for(let i=shots.length-1;i>=0;i--){
      const shot=shots[i],u=(shot.t+=dt)/FLIGHT;
      if(u>1){shots.splice(i,1);continue}
      const tip=location(shot.p),r=shot.grade===2?7:5;
      for(let j=0;j<24;j++){
        const t=u-j*.013,w=r*(1-j/25);
        const x=shot.origin.x*(1-t)+tip.x*t;
        const y=shot.origin.y*(1-t)+tip.y*t+t*(1-t)*26;
        const z=shot.origin.z*(1-t)+tip.z*t;
        const color=j===0?'#28222b':j<3?'#fff3a0':j<11?'#ffab36':'#e48243';
        fx(x,y,z,w,w,w,color,0,.4,t*4);
      }
    }
    for(let n=blasts.length-1;n>=0;n--){
      const b=blasts[n],{center,power,side,surface,wet}=b,t=b.t+=dt;
      if(t>1.55){blasts.splice(n,1);continue}
      const x=center.x,y=max(center.y,surface+1),z=center.z;
      // White-hot core with an orange shock front and ballistic sparks.
      if(t<.26){
        const pulse=(1-t/.26)*power;
        for(let j=0;j<10;j++){
          const a=j*2.4,dx=sin(a)*(7+t*40),dy=cos(a)*(7+t*40),size=(18-j)*pulse;
          fx(x+dx,y+dy,z+side*8,size,size,size,j%2?'#ff7820':'#ffbb27',a,t,a);
        }
        fx(x,y,z+side*14,32*pulse,29*pulse,25*pulse,'#fff8cb',.7,t,.5);
      }
      if(t<.7)for(let i=0;i<28;i++){
        const a=i*2.4,range=power*(11+(88+i%6*28)*t),size=power*(1-t/.7);
        fx(x+cos(a)*range,y+sin(a)*range+29*t-80*t*t,z+side*(11+range*.56),
          13*size,2*size,2*size,i%3?'#ffb22d':'#fff3a2',0,0,a);
      }
      // Soot, timber dust and steam drift away from the impact.
      for(let i=0;i<18;i++){
        const u=t/(.84+i%4*.22);
        if(u>=1)continue;
        const a=i*2.4,r=(6+u*32)*power,w=(9+u*19)*(1-u*u)*power;
        const c=wet?'#b1c6c8':u<.25?'#664035':i%3?'#5c5052':'#a88667';
        fx(x+sin(a)*r-15*t,y+cos(a)*r+48*t,z+side*(7+u*29),w,w,w,c,u,a,u+a);
      }
      if(wet&&t<1.1)for(let i=0;i<38;i++){
        const u=t/(.68+i%5*.1);
        if(u>=1)continue;
        const w=(1-u)*power*(4+i%4);
        fx(x+cos(i*5)*u*42,surface+u*(1-u)*(96+i%6*28)*power,
          z+side*(7+u*(19+i%5*9)),w,w*1.65,w,i%3?'#b6efee':'#fffefa',0,0,cos(i)*.55);
      }
    }
    fx.finish();
  }
  function drift(dt) {
    for(let i=chips.length-1;i>=0;i--) {
      const c=chips[i],{p,v,phase}=c;
      c.age+=dt;
      if(c.age>=5){chips.splice(i,1);continue}
      const fade=clamp(5-c.age);
      if(c.water===null) {
        p.addScaledVector(v,dt);p.y-=95*dt*dt;
        v.y-=190*dt;
        const surface=surfaceAt(p.x,p.z);
        if(p.y<=surface) {
          c.water=0;p.y=surface;
          v.multiplyScalar(.16);v.y=0;
        }
      }else{
        c.water+=dt;
        p.addScaledVector(v,dt);p.x-=12*dt;
        p.y=surfaceAt(p.x,p.z)+.55*sin(phase+elapsed*4);
        if(c.water<.42) {
          const u=c.water/.42;
          for(let j=-1;j<=1;j++) {
            const r=(1-u)*2.8;
            chip(p.x+j*u*11,p.y+u*(1-u)*(j?32:54),p.z+cos(phase+j)*13*u,
              r,r*1.8,r,j?'#a6e9eb':'#fffbe1');
          }
        }
      }
      const turn=phase+c.spin*c.age;
      chip(p.x,p.y,p.z,c.width*fade,c.h*fade,c.d*fade,c.color,
        c.water===null?turn:0,phase,c.water===null?turn*.6:sin(phase+elapsed*4)*.12);
    }
    chip.finish();
  }
  function hit(side=1,module,grade=2){
    const p=resolve(side,module);
    if(!p)return;
    // Sound boards, including patches, can resist one heavy impact.
    // Cracked planks, fire and light hits do not draw resistance rolls.
    const was=p.grade,base=p.patched?0:was;
    const resisted=grade!==1&&!base&&state.hullGuard>0&&guardRoll()<state.hullGuard;
    const next=min(2,base+(grade===1||resisted?1:2));
    const shotIndex=shots.findIndex(s=>s.p===p);
    if(shotIndex>=0)shots.splice(shotIndex,1);
    if(next>was||p.patched){
      p.grade=next;delete p.burned;
      p.patched=false;
      p.flow=0;
      refresh(p);
      stats();
    }
    burst(p,next);impactFrame(0);drift(0);
    return p.x;
  }
  function patch(module){
    if(!module||!open(module)||!modules.includes(module))return false;
    module.patched=true;module.flow=0;
    refresh(module);stats();
    return true;
  }
  function repair(){
    for(const source of patches.keys())restore(source);
    if(world.anchor){
      world.anchor.broken=false;
      world.anchor.visible=world.levels[0].hull[1].visible;
    }
    for(const p of modules){p.grade=0;p.patched=false;p.flow=0;delete p.burned}
    fires.length=chips.length=shots.length=blasts.length=0;
    stats();paintFire();drift(0);impactFrame(0);
  }
  function update(dt){
    if(!Number.isFinite(dt)||dt<=0)return;
    elapsed+=dt;
    if(shots.length||blasts.length)impactFrame(dt);
    if(chips.length)drift(dt);
    if(fires.length)advanceFire(dt);
  }
  for(const p of modules)if(p.grade)refresh(p);
  stats();
  // Re-cut already damaged boards from the newly painted source batches.
  // Do not repair them or clear live fires as a side effect of paint.
  function refreshPaint(){
    for(const p of modules)if(p.grade)refresh(p);
  }
  return {aim,hit,patch,ignite,igniteGalley,extinguish,repair,update,state,refreshPaint,
    // Online clients must draw hull resistance from the same seat seed.
    seedGuard(value){guardSeed=advance(value>>>0)},
    snapshot(){
      const saved={fires:fires.map(f=>({...f})),elapsed,seed,serial};
      if(state.hullGuard>0||guardSeed!==null)saved.guardSeed=guardState();
      return saved;
    },
    restoreSnapshot(saved){
      fires.splice(0,fires.length,...saved.fires.map(f=>({...f})));
      ({elapsed,seed,serial}=saved);
      guardSeed=Number.isInteger(saved.guardSeed)&&saved.guardSeed>=0&&saved.guardSeed<=0xffffffff?saved.guardSeed:null;
      Fire.douse(fires,flood);
      for(const p of modules)if(p.grade)refresh(p);
      stats();paintFire();
    }
  };
}
root.DeckDamage={create,repairCourses};
})(typeof window==='undefined'?globalThis:window);
