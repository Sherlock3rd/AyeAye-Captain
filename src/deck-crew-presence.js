/* Physical props share the actor transforms; all events use the simulation clock. */
window.DeckCrewPresence=function({world,sailors,sim,rescue,duel}){
 const T=THREE, kits=sailors.map(m=>{
  const {gun,flash}=DeckMusket.create(m.root,'Crew musket'),blade=DeckProps.make(m.root,'cutlass','Boarding cutlass');
  m.gun=gun;
  gun.visible=blade.visible=false;return {gun,blade,flash};
 });
 const beds=sailors.map(()=>({}));
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
 function lie(m,center,tilt=0,pad=0){
  const {angle,height,half}=m.officer.recline(pad);
  const roll=new T.Quaternion().setFromAxisAngle(V(0,0,1),tilt);
  m.root.position.set(half,height+.02,0).applyQuaternion(roll).add(center);
  m.root.rotation.set(-Math.PI/2+angle,Math.PI/2,0,'YXZ');
  m.root.quaternion.premultiply(roll);
  m.parts.body.position.y=0;m.officer.transport=true;
 }
 function crossing(c,base,drag){
  // Use ship dimensions for the incline. The cutaway's additional space
  // between decks translates the entire party with the patient.
  const segment=DeckRoutes.STAIRS.find(([a,b])=>c.y>=a.y&&c.y<=b.y&&
    Math.abs(c.z-a.z)<3&&Math.abs(c.x-(a.x+b.x)/2)<33&&
    Math.abs((c.x-a.x)/(b.x-a.x)-(c.y-a.y)/(b.y-a.y))<.81);
  if(!segment)return {tilt:0,gap:5.55,floor:()=>base,bed:base};
  const [a,b]=segment,progress=(c.y-a.y)/(b.y-a.y);
  const floor=dx=>{
   const t=(c.x+dx-a.x)/(b.x-a.x);
   return base+32*(progress-Math.min(1,Math.max(0,t)));
  };
  const gap=4.5;
  let low=-1.2,high=1.2;
  for(let i=0;i<15;i++){
   const angle=(low+high)/2,dx=drag?13*Math.cos(angle):15*Math.cos(angle)+gap;
   if((drag?26:38)*Math.sin(angle)<floor(dx)-floor(-dx))low=angle;
   else high=angle;
  }
  const tilt=(low+high)/2;
  // A flat canvas must also clear the two corners where the stairs
  // meet the landings, even when both ends are over a lower step.
  const reach=13*Math.cos(tilt);
  const bed=Math.max(...[-reach,reach,a.x-c.x,b.x-c.x].filter(x=>Math.abs(x)<=reach)
   .map(x=>floor(x)-Math.tan(tilt)*x));
  return {tilt,gap,floor,bed};
 }
 function align(m,at,heading,walking,step){
  m.root.visible=true;m.root.position.copy(at);m.root.rotation.set(0,heading,0,'YXZ');
  m.shadow.floor=at.y;m.officer.transport=m.officer.carry=true;m.officer.landing=walking;
  m.parts.body.position.set(0,0,0);m.parts.body.rotation.set(0,0,0);
  m.parts.legL.rotation.x=walking?step:0;m.parts.legR.rotation.x=walking?-step:0;
 }
 function show(kit,key,at,slot=key){
  const o=kit[slot]??=DeckProps.make(world.root,key);
  o.position.copy(at);o.visible=true;return o;
 }
 function treat(t,kit,origin,slot,clock){
  // The first patient takes the infirmary mattress. Additional casualties
  // keep their own field cot and a separate pair of attendants.
  const u=smooth(t.elapsed/.92),base=origin.y,ward=slot===0;
  const x=slot<2?465:435-33*(slot-2),z=ward?-21.5:slot===1?16:0;
  const center=origin.clone().lerp(V(x,base+(ward?7.95:8.7),z),u);
  center.y+=(1-u)*(t.mode==='drag'?.5:10.5)+Math.sin(Math.PI*u)*1.35;
  if(!ward||u<1)show(kit,'stretcher',center).rotation.z=0;
  lie(sailors[t.patient],center,0,ward?.13:0);
  t.helpers.forEach((id,i)=>{
   const m=sailors[id],side=slot===1?-1:1,beat=Math.sin(clock*5+id);
   // Walk around the same end of the cot the helper was carrying.
   const end=t.mode==='drag'||i?-1:1;
   const inward=smooth((u-.36)/.64);
   const near=t.helpers.length===1?1:7.5;
   const at=V(center.x+end*(20.55+(near-20.55)*inward),base,
    center.z+side*11.8*smooth(u/.65));
   const heading=-end*Math.PI/2;
   align(m,at,heading+((side<0?0:Math.sign(heading)*Math.PI)-heading)*u,false,0);
   DeckPoses.bend(m,.31*u,.94);
   const y=9.64+1.4*u;
   for(const s of [-1,1])m.officer.grip(s,V(s*(4.5-1.32*u),y+u*beat*s*.83,5.55+u*(1.25-.35*s*beat)));
   if(u>.63){
    const gear=kits[id],key=i?'medicine':'bandage';
    const dressing=gear[key]??=DeckProps.make(m.root,key);
    dressing.visible=true;dressing.position.copy(m.officer.hand(1));
    dressing.rotation.x=.27*beat;
   }
  });
 }
 function carry(t,kit,origin,clock){
  const patient=sailors[t.patient],c=sim.crew[t.patient],lead=sim.crew[t.helpers[0]];
  const walking=lead.moving||Math.hypot(lead.x-c.x,lead.z-c.z)>1;
  const beat=walking?Math.sin(clock*10+t.patient):0;
  const drag=t.mode==='drag',edge=drag?13:15;
  const {tilt,gap,floor,bed}=crossing(c,origin.y,drag);
  const x=edge*Math.cos(tilt)+gap,mid=(floor(x)+floor(-x))/2;
  const center=origin.clone();
  center.y=drag?bed+.9:mid+10.5+.98*Math.abs(tilt)+.16*beat;
  const frame=show(kit,drag?'dragMat':'stretcher',center);
  frame.rotation.z=tilt;
  lie(patient,center,tilt);
  t.helpers.forEach((id,i)=>{
   const m=sailors[id],side=drag||i?-1:1;
   const at=V(origin.x+side*x,floor(side*x),origin.z);
   align(m,at,-side*Math.PI/2,walking,side*beat*.49);
   const y=center.y+side*edge*Math.sin(tilt)-at.y;
   if(drag){
    // Pull from the head end. The two straps rise to the wrists so the
    // helper can crouch without putting either fist through the floor.
    DeckPoses.bend(m,.46,.82);
    for(const s of [-1,1]){
     m.officer.grip(s,V(s*3.84,m.officer.shoulder-5.23,5.45));
     const strap=show(kit,'haulLine',center,'strap'+s);
     const grip=m.officer.hand(s).applyQuaternion(m.root.quaternion).add(at);
     DeckPoses.bar(strap,grip,V(-edge,0,-s*3.84).applyQuaternion(frame.quaternion).add(center));
    }
   }else for(const s of [-1,1])m.officer.grip(s,V(s*4.5,y,gap));
  });
 }
 function draw(clock){
  kits.forEach((kit,id)=>{
   const t=rescue.state.tasks[id],m=sailors[id],c=sim.crew[id];
   if(kit.medicine)kit.medicine.visible=false;
   if(kit.bandage)kit.bandage.visible=false;
   if(t?.injured&&m.root.visible&&!c.dead&&!rescue.state.transports.some(r=>r.patient===id)){
    const at=m.root.position.clone();at.y=m.shadow.floor??at.y-3;
    lie(m,at);
   }
   const active=m.root.visible&&!c.dead&&!c.climbing&&!t?.injured&&!t?.transport&&!duel.state.result;
   const station=t?.kind==='smallarms'||t?.kind==='boarding';
   kit.gun.visible=active&&(t?.rifleYaw!=null||station&&t.weapon==='musket');
   kit.blade.visible=active&&t?.kind==='boarding'&&t.weapon==='cutlass';
   kit.flash.visible=false;
   if(!kit.gun.visible)m.officer?.lowerMusket?.();
   if(kit.gun.visible){
    if(m.officer?.posing)m.officer.endPose();
    if(!c.moving)m.root.rotation.y=t.rifleYaw??((t.z||duel.state.side)<0?Math.PI:0);
    DeckMusket.hold(m,kit,t,clock,c.moving);
    kit.flash.visible=kit.flash.visible&&t.rifleYaw!=null;
   }
   if(kit.blade.visible){
    const swing=Math.sin(clock*8+id);
    if(m.officer?.grip){
     m.parts.body.position.y=0;
     m.officer.grip(1,new T.Vector3(4.85,m.officer.shoulder+.2-1.6*swing,5.7+.5*swing));
    }else m.parts.armR.rotation.x=-1.4+swing*.55;
    kit.blade.rotation.set(-.56+.93*swing,.2-.23*swing,-.12,'YXZ');
    kit.blade.position.copy(DeckPoses.hand(m,id));
   }
  });
  for(const bed of beds)for(const item of Object.values(bed))item.visible=false;
  let slot=0;
  for(const t of rescue.state.transports){
   const patient=sailors[t.patient],kit=beds[t.patient];
   if(!patient.root.visible){
    for(const id of t.helpers)sailors[id].root.visible=false;
    continue;
   }
   const origin=patient.root.position.clone();
   origin.y=patient.shadow.floor??origin.y-3;
   if(t.phase==='treat')treat(t,kit,origin,slot++,clock);
   else if(t.phase==='carry')carry(t,kit,origin,clock);
  }
 }
 return {draw};
};
