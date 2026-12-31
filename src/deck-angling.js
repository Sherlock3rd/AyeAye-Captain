/* One rig for the captain and the hands fishing off either rail. The grip,
   spool, line guides, hook and the catch all use the angler's local axes. */
window.DeckAngling=(()=>{
'use strict';
const T=THREE,{sin,cos,max,min,PI}=Math;
const ease=x=>{x=min(1,max(0,x));return x*x*(3-2*x)};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function create(parent,captain=false){
 const root=StackShip.group(parent);
 root.name=captain?'Captain tackle':'Crew tackle';
 const make=(key,name)=>DeckProps.make(root,key,name);
 const grip=make('rodHandle','Fishing pole');
 const crank=DeckProps.make(grip,'crank','Reel crank');
 crank.position.set(-3.2,-.6,0);
 const cane=Array.from({length:7},(_,i)=>make('cane'+i,'Cane joint '+i));
 const bobber=make('float',captain?'Fishing float':'Crew float'),hook=make('hook','Fish hook');
 const geo=new T.BufferGeometry().setFromPoints(Array.from({length:18},()=>V()));
 const line=new T.Line(geo,new T.LineBasicMaterial({color:0xffe9b8}));
 line.name='Fishing line';root.add(line);
 const ring=new T.Mesh(new T.RingGeometry(4,4.8,32),new T.MeshBasicMaterial({
  color:0xa6e5e5,transparent:true,opacity:.7,side:T.DoubleSide,depthWrite:false}));
 ring.rotation.x=-PI/2;root.add(ring);
 let specimen;
 function catchFor(d){
  if(specimen?.root.userData.catchId===d.id)return;
  if(specimen)root.remove(specimen.root);
  specimen=DeckCatchArt.create(root,d);
 }
 function draw(m,id,motion,clock,f,lift){
  const {phase,age}=f,d=DeckAdventure.species.find(q=>q.id===f.catch.id);
  catchFor(d);
  const n=Number(d.id.slice(-2)),fish=n<=16,bite=phase==='bite',fight=phase==='fight',land=phase==='landed';
  const cast=ease(age/1.5),raise=ease(lift/.62),inboard=ease((lift-.48)/.52);
  const hooked=fight?ease(f.progress/.06):land?1-raise:0;
  const wave=sin(2.4*clock+id),load=hooked*f.tension+.32*raise;
  // Allow for the cap of the nearest post and the sag of the first
  // segments. At the narrow bow the rail is both closer and taller.
  const station=m.root.position,shoulder=m.officer.shoulder||11.35;
  const rail=StackShip.slice(0).beam(station.x)-Math.abs(station.z)-2;
  const distanceToRail=rail-10.66;
  const top=StackShip.railHeight(station.x)+6.35;
  const clearance=station.x<80?0:Math.atan2(top-shoulder+.56,max(1,distanceToRail))+.09;
  const pitch=1.23-(1.23-max(.29,clearance))*cast*(1-raise)-.06*raise+
   .29*load+.018*wave+.04*hooked*sin(7*clock);
  const yaw=(.028+.061*hooked)*wave*(1-raise);
  const o=m.officer;
  DeckPoses.bend(m,.105+.047*load-.08*raise);
  o.carry=true;
  grip.position.set(1.70,shoulder-.56+.62*raise+.29*load,6.22+.34*(o.clearance||0)-.11*raise+.05*load);
  grip.rotation.set(-pitch,yaw,0,'YXZ');
  // Accumulated line travel gives a continuous angle on every press,
  // release and pause, even late in a voyage.
  crank.rotation.x=-12*PI*f.progress;
  const knob=V(-.74,.6,0).applyQuaternion(crank.quaternion).add(crank.position)
   .applyQuaternion(grip.quaternion).add(grip.position);
  const steer=o.grip||o.reach;
  steer(1,grip.position);steer(-1,knob);
  // The line starts at the spool, runs through four eyes and clears the
  // tip. Use the same curved chain to find the casting direction.
  const tip=V(0,0,4.9).applyQuaternion(grip.quaternion).add(grip.position);
  const attr=geo.attributes.position;
  let k=0;
  function mark(v){attr.setXYZ(k++,v.x,v.y,v.z)}
  mark(V(-2,.5,0).applyQuaternion(grip.quaternion).add(grip.position));
  mark(V(0,.83,4.1).applyQuaternion(grip.quaternion).add(grip.position));
  const flex=.18+.82*load+(bite?.23*Math.abs(wave):0)+.14*sin(PI*cast);
  for(let i=0;i<cane.length;i++){
   const piece=cane[i],q=(i+1)/7;
   piece.position.copy(tip);
   piece.rotation.set(-pitch+flex*q*q,yaw*(1+q*.45),0,'YXZ');
   if(i%2===0)mark(V(0,(roundRadius(i)+3)*.16,5.84).applyQuaternion(piece.quaternion).add(tip));
   tip.add(V(0,0,6.08).applyQuaternion(piece.quaternion));
  }
  tip.copy(V().fromBufferAttribute(attr,k-1));
  const distance=captain?97:76;
  // Swing the leader across the free side of the angler, away from
  // the right-hand rod and its ferrules.
  const x=(1.6+9.4*hooked)*wave*(1-raise)+raise*(-6.5+1.7*sin(clock*3));
  const far=distance-(fight||land?18*f.progress:0);
  const landing=max(21,min(24,rail));
  const z=far*(1-inboard)+landing*inboard;
  root.updateWorldMatrix(true,false);
  function seaY(x,z){
   const w=root.localToWorld(V(x,0,z));
   w.y=DeckWaves.surface(motion.state,w.x,w.z);
   return root.worldToLocal(w).y;
  }
  const surface=seaY(x,z);
  const end=V(x,surface,z),tug=.55+1.28*sin(clock*8);
  if(bite)end.y+=-.68+.71*sin(clock*16);
  else if(fight)end.y+=tug;
  // Keep enough drop for a full-size tuna or needlefish to swing over
  // the brass caps, including the high rail at the forward station.
  else if(land)end.y=(surface+tug)*(1-raise)+raise*(43-1.5*inboard+.56*wave);
  else end.y+=.28*sin(clock*3);
  if(cast<1){
   end.lerpVectors(tip,end,cast);
   end.y+=35*sin(PI*cast)-4*(1-cast);
  }
  hook.position.copy(end);hook.visible=phase!=='escaped';
  const reached=cast>=1&&!land&&!fight;
  // Lead the hook slightly beyond the float. They share the surface
  // at rest, then the float rides up the leader under tension.
  const float=bobber.position.copy(end);
  const spacing=Math.min(4.75,tip.distanceTo(end)*.66);
  const along=end.clone().lerp(tip,spacing/Math.max(1,tip.distanceTo(end)));
  const follow=cast<1?1-ease((cast-.9)/.1):fight?hooked:land?1:0;
  float.z-=spacing;
  float.y+=.48;
  float.lerp(along,follow);
  bobber.visible=!land||lift<.27;
  bobber.rotation.z=wave*(bite?.47:.13);
  ring.position.set(float.x,surface+.8,float.z);
  ring.scale.setScalar(1+(fight?.4:.1)*sin(clock*7));ring.visible=cast>=1&&raise<.12;
  const start=tip.clone(),sag=(1-load)*min(4,tip.distanceTo(float)*.09);
  for(let i=1;i<=10;i++){
   const u=i/10,p=tip.lerpVectors(start,float,u);
   p.y-=sag*4*u*(1-u);mark(p);
  }
  mark(end.clone().add(V(0,1.36,0)));mark(end);
  attr.needsUpdate=true;geo.computeBoundingSphere();
  const model=specimen.root;
  model.visible=age>=1.5&&phase!=='escaped';
  const cm=f.catch.cm,scale=.27*min(1.37,.75+cm/128);
  model.scale.setScalar(scale);
  model.position.copy(end);
  if(reached&&phase==='waiting'){
   const approach=1-ease((age-1.5)/(captain?2:11.6));
   model.position.x+=13*approach;model.position.z+=4*approach*wave;
   model.position.y-=.55*approach;
  }
  if(fish){
   const hang=raise*((n===9?1.12:1.35)+.08*sin(clock*4));
   const roll=n===15?1.08:n===16?.74:.13*wave;
   // Lead the bill past the outside of the cane as the catch swings aboard.
   const turn=n===9?.32:-.51;
   model.rotation.set(roll*raise,.24*wave+turn*raise,-hang+.065*sin(clock*5),'YZX');
  }else model.rotation.set(.1*wave,.36*wave,(1-raise)*.07+raise*.16*sin(clock*4));
  specimen.play(clock,fight?1.3:land?.56:.84);
 }
 return {root,draw,get specimen(){return specimen?.root}};
}
const roundRadius=i=>Math.round(4.16-i*.46);
function crew(kit,m,id,motion,clock,t){
 const pool=[0,1,2,3,4,7,10,13],d=DeckAdventure.species[pool[id%pool.length]];
 const phase=t<1.5?'cast':t<13.1?'waiting':t<14?'bite':t<16?'fight':'landed';
 const f={age:t,phase,catch:{id:d.id,cm:d.minCm+.4*(d.maxCm-d.minCm)},
  tension:.55+.23*sin(clock*5),progress:ease((t-14)/2),reeling:t>=14&&t<16};
 const rig=kit.angling??=create(kit.root);
 rig.root.visible=true;rig.draw(m,id,motion,clock,f,ease((t-16)/1.65));
}
return {create,crew};
})();
