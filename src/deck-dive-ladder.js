/* Boarding from the water uses the actual rope ladder and the same two
 * articulated crew models as the deck. Units here are ship-local. */
window.DeckDiveLadder=function({world,sailors,sim,routine,motion,cutter}){
 const {group,batch}=StackShip,{min,max,sin,cos,PI}=Math;
 const clamp=t=>max(0,min(1,t)),smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
 const rail=[341,265],x=332,dy=5.05;
 const root=group(world.root);
 // Wave heights are in world space. The hull has its own draft, scale,
 // pitch and roll, so using sea level directly here buries the swimmers.
 function waterAt(a,b){
  const p=world.root.localToWorld(new THREE.Vector3(a,DeckWaves.waterline,b));
  p.y=DeckWaves.surface(motion.state,p.x,p.z);
  return world.root.worldToLocal(p).y;
 }
 root.name='Starboard boarding ladder';root.visible=false;root.userData.cutterKeep=true;
 function weave(z,base,n){
  const model=group(root);
  batch(model,p=>{
   for(const dir of [-1,1]){
    const a=x+dir*6.25;
    p(a,z-13,7,2.15,28,2.7,'#532d24');p(a,z-12,9,2,26,1,'#d99a55');
    p(a,z-15,0,3.3,3.4,11.5,'#78482c');p(a,z-15,11,3.6,4,1.4,'#d9a04a');
    p(a,z,base-2,1.64,1.52,14-base,'#613823');p(a-.32,z+.7,base-2,.8,.46,14-base,'#e2ac60');
    for(let i=0;i<=n;i++){
     const h=base+i*dy;
     p(a,z,h-.54,2.2,2.35,2.42,'#9b6032');p(a,z+1,h+.34,2.35,.6,.84,'#e4b474');
    }
   }
   for(let j=0;j<n;j++){
    const h=base+j*dy;
    p(x,z,h-1.35,13.8,2.82,1.78,'#472720');p(x,z+.5,h-.72,12,2.44,1.22,j%3?'#b06131':'#a7532a');
    p(x,z+1.56,h+.19,11.7,.55,.46,'#ffce79');
   }
  });
  return {model,z,base,n};
 }
 const main=weave(67,-85,19),small=weave(Math.ceil(cutter.beam(x))+8,-43,11);
 const compact=()=>motion.state.shipId==='cutter2';
 const rig=()=>compact()?small:main;
 const landing=i=>({x:x+(i?-24:20),z:24});
 function rejoin(session){
  [session.captain,session.crew].forEach((actor,i)=>{
   const c=sim.crew[actor.id];
   const {legL,legR}=sailors[c.id].parts;
   legL.rotation.z=legR.rotation.z=0;
   if(c.id===7)return; // The helm owns the relief pilot's position.
   if(routine.jobs.has(c.id))routine.cancel(c.id);
   Object.assign(c,landing(i),{deck:0,y:DeckRoutes.DECKS[0].y,path:[],moving:false,climbing:false,dx:0,dz:-1});
   sim.release(c.id);
  });
 }
 function board(m,s,i){
  const {t,reach,rise,over,step}=DeckDive.ladder(s,i),{z,n}=rig();
  const deck=compact()?cutter.deck:0,base=deck+rig().base;
  const water=waterAt(x,z),first=max(0,min(n-4,Math.round((water-base-9)/dy)));
  const feet=first+(n-1-first)*rise,phase=feet*PI,stroke=sin(phase),weight=1-over;
  const pull=(1-cos(2*phase))*.5;
  const dst=landing(i),side=i?-1:1;
  if(compact()){
   // The pilot walks back to his wheel. The normal simulated deck has a
   // different coordinate system from the smaller two-person cutter.
   const v=i?m.root.position:cutter.point(new THREE.Vector3(dst.x,0,dst.z));
   dst.x=v.x;dst.z=v.z;
  }
  const height=base+dy*feet+.42*pull;
  const bob=1.1*sin(4*s.clock+i);
  const emerge=DeckDive.surfacing(s,i);
  const y=height*(1-over)+over*(deck+.35)+14.7*sin(PI*over)+(1-reach)*bob-17*(1-emerge);
  m.root.visible=true;m.shadow.mesh.visible=over===1;
  m.shadow.floor=.35;
  m.root.position.set(x+(i?0:17)*(1-reach)+1.4*stroke*weight+(dst.x-x)*step,
    y+.65*Math.abs(sin(step*PI*3)),z+4.8+(1-reach)*7-26.8*over-(z-22-dst.z)*step);
  m.root.rotation.set(-.07*weight+.56*sin(PI*over),PI+.22*weight-side*.7*sin(PI*step),-.063*stroke*weight);
  const a=m.parts,walk=sin(PI*step*4)*.58;
  for(const hand of [-1,1]){
   const arm=a[hand===-1?'armL':'armR'],leg=a[hand===-1?'legL':'legR'];
   const swing=hand*stroke*reach;
   arm.rotation.x=weight*(-2.18+.64*swing)+hand*walk;
   arm.rotation.z=hand*(.23*weight+.19*sin(PI*over));
   leg.rotation.x=(-.24+.56*swing)*weight-hand*walk;
   leg.rotation.z=hand*.085*weight;
   leg.position.y=6+max(0,-swing)*2.5*weight;
  }
  if(t<=0)m.root.rotation.y=PI-.44;
 }
 // Gestures belong to the shot. An anchored ship does not spend supplies,
 // run work orders or advance its voyage to animate the watch on deck.
 function watch(session,clock){
  for(const [i,m] of sailors.entries()){
   const c=sim.crew[i];
   if(!m.root.visible||i===session.crew.id||i===6||i===7||c.injured||c.climbing||c.deck!==0)continue;
   const duty=routine.jobs.get(i);
   if(duty&&!c.moving&&['sleep','hang'].includes(duty.pose))continue;
   const t=clock*(1.9+i%4*.18)+i*2.67,heave=sin(t),pull=.5+.5*cos(t);
   // The crew shift their weight and glance over the rail. Keep seated
   // sailors at their actual work positions and leave their props intact.
   if(duty&&!c.moving){
    m.root.rotation.y+=.22*sin(t*.8);
    m.parts.body.rotation.x+=.09*heave;
    m.parts.body.position.y+=.39*pull;
    continue;
   }
   m.root.rotation.y=.35*sin(t*.63)+(c.x<x ? .44 : -.44);
   m.root.position.x+=1.45*sin(t*.7);
   m.parts.body.position.y=.64*heave;
   m.parts.body.rotation.x=.09+.12*heave;
   m.parts.legL.rotation.x=.08*cos(t);m.parts.legR.rotation.x=-.08*cos(t);
   // Stagger the lookout and belaying motions along the rail.
   if(i%3===1){
    m.parts.armR.rotation.x=-1.94-.52*pull;m.parts.armR.rotation.z=.43+.15*heave;
    m.parts.armL.rotation.x=-.4+.4*heave;
   }else{
    m.parts.armL.rotation.x=-.51-.82*pull;m.parts.armR.rotation.x=-1.32+.78*pull;
   }
  }
 }
 function draw(session,clock){
  const phase=session.phase;
  root.visible=phase==='enter'||phase==='return'||phase==='climb';
  if(phase!=='idle')watch(session,clock);
  if(!root.visible)return;
  const boat=compact(),deck=boat?cutter.deck:0,{z}=rig();
  main.model.visible=!boat;small.model.visible=boat;
  const u=DeckDive.immersion(session);
  const length=phase==='enter'?smooth(u/.34):phase==='climb'?smooth((DeckDive.climbTime-session.clockPhase)/.73):1;
  root.scale.y=max(.015,length);root.position.y=deck+9*(1-length);
  for(const [i,actor]of [session.captain,session.crew].entries()){
   const m=sailors[actor.id];
   if(DeckDive.surfacing(session,i)>0){board(m,session,i);continue;}
   const tip=DeckDive.entryTime(i),t=clamp((u-tip+.245)/.245);
   if(phase==='return'||u>tip){m.root.visible=false;continue;}
   const q=smooth(u/(tip-.245)),from=m.root.position.clone();
   m.root.visible=true;
   m.root.position.set(from.x+(rail[i]-from.x)*q,from.y*(1-q)+q*(deck+7)+22*t-(boat?61:107)*t*t,from.z*(1-q)+q*(z-14)+(boat?37:54)*t);
   if(q>.35){
    m.root.rotation.set(t*1.3,0,0);
    m.parts.armL.rotation.x=m.parts.armR.rotation.x=-.5-t*2.3;
    m.parts.legL.rotation.x=.35*(1-t);m.parts.legR.rotation.x=-.35*(1-t);
    m.shadow.mesh.visible=false;
   }
  }
 }
 function frame(s,framing,w,h){
  if(!['return','climb'].includes(s.phase))return framing;
  const t=s.phase==='climb'?s.clockPhase:0;
  const focus=(s.phase==='climb'?1:smooth((s.clockPhase/s.ascent-.56)/.44))*(1-smooth((t-3.28)/3.07));
  const progress=smooth(t/4.45);
  const boat=compact(),{z}=rig();
  const fit=boat?min(w/231,h/154,5.2):min(w/278,h/191,4.7);
  const mix=(a,b)=>a+(b-a)*focus;
  return {...framing,x:mix(framing.x,x),y:mix(framing.y,boat?-56+progress*25:-47+progress*52),
    z:mix(framing.z,z),fit:mix(framing.fit,fit),dy:mix(framing.dy,0)};
 }
 // Carry the actual ship camera to the dive viewport. Correct its ortho
 // size first, then pan along its own axes until the rail hits the same
 // world pixel. This also works when a resize interrupts the transition.
 function align(s,camera,w,h,project){
  if(s.phase!=='enter'&&s.phase!=='return')return;
  const u=DeckDive.immersion(s),k=smooth((u-.515)/.42);
  if(!k)return;
  const cam=DeckDive.seaView(s,w,h),z=rig().z;
  const scale=w*camera.zoom/(camera.right-camera.left);
  camera.zoom*=1+k*(cam.scale/scale-1);
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  const a=project(new THREE.Vector3(x,waterAt(x,z),z));
  const px=w*camera.zoom/(camera.right-camera.left);
  const middle=project(new THREE.Vector3(310,DeckWaves.waterlineFor(s.shipId),0));
  const dx=a.x-(DeckDive.surface.x-cam.x)*cam.scale,dy=middle.y+cam.y*cam.scale;
  camera.translateX(k*dx/px);camera.translateY(-k*dy/px);
  camera.updateMatrixWorld();
 }
 function line(s,project){
  if(!['enter','return'].includes(s.phase))return;
  const {z}=rig(),water=waterAt(x,z),level=DeckWaves.waterlineFor(s.shipId);
  const coord=(a,y,b)=>project(new THREE.Vector3(a,y,b));
  const origin=coord(310,level,0);
  const vector=(a,y,b)=>{
   const q=coord(310+a,level+y,b);
   return [(q.x-origin.x)/100,(q.y-origin.y)/100];
  };
  const at=s.phase==='enter'?rail.map(a=>coord(a,water,z+(compact()?23:40)).x):[coord(x+17,water,z+9).x,coord(x,water,z+9).x];
  const seam=coord(x,water,z);
  return {x:origin.x,y:Math.min(seam.y,origin.y),rail:seam.x,top:origin.y,axes:[vector(100,0,0),vector(0,100,0),vector(0,0,100)],at};
 }
 return {root,draw,frame,align,line,rejoin};
};
