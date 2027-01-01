/* Coordinates below are relative to the soles. Blocks in StackShip are
   bottom-anchored, while the hands are centred four units below the pivots. */
window.DeckPoses=(()=>{
 const {sin,cos,atan2,hypot}=Math;
 const width=id=>[1,4,6,8,10,13].includes(id)?4.5:4;
 const spread=id=>width(id);
 function reset(m){
  m.braced=false;
  m.root.rotation.order='XYZ';
  for(const leg of [m.parts.legL,m.parts.legR]){leg.scale.y=1;leg.position.y=6;leg.rotation.set(0,0,0)}
  for(const arm of [m.parts.armL,m.parts.armR]){arm.position.set(0,10,0);arm.scale.y=1;arm.rotation.set(0,0,0)}
  m.parts.body.position.set(0,0,0);m.parts.body.rotation.set(0,0,0);
  if(m.officer){m.officer.endPose?.();m.officer.carry=false}
  if(m.keepsake)m.keepsake.visible=false;if(m.emergency)m.emergency.root.visible=false;
 }
 function bend(m,a=0,rise=1){
  const {body,legL,legR,armL,armR}=m.parts;
  for(const leg of [legL,legR]){leg.position.y=6*rise;leg.scale.y=rise;leg.rotation.x=0}
  body.rotation.x=a;body.position.y=4.7*(rise-cos(a));body.position.z=-4.7*sin(a);
  for(const arm of [armL,armR])arm.position.set(0,4.7*rise+5.3*cos(a),5.3*sin(a));
 }
 function hand(m,id,side=1){
  if(m.officer)return m.officer.hand(side);
  const p=side>0?m.parts.armR:m.parts.armL;
  return new THREE.Vector3(side*width(id),-4,0).applyQuaternion(p.quaternion).add(p.position);
 }
 function bar(mesh,a,b){
  const d=b.clone().sub(a);
  mesh.position.copy(a).lerp(b,.5);mesh.scale.y=d.length();
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
 }
 // Lower the back in the aisle before sliding under the upper bunk.
 // Camera tracking and the rendered rig use the same point on the mattress.
 function restPosition(v,o,j){
  const bed=j.pose==='sleep',cot=j.private;
  const rest=o.recline(bed?(cot?.52:1):0);
  const f=Math.min(1,j.elapsed/3);
  const ease=u=>u*u*(3-2*u);
  const tilt=ease(Math.min(1,f/.62));
  const across=ease(Math.max(0,(f-.62)/.38));
  v.x+=(j.x+rest.half-v.x)*tilt;
  if(bed)v.z+=(j.bedZ-v.z)*across;
  v.y+=((bed?j.height+(cot?1.5:1):0)+rest.height+.04)*tilt;
  return (rest.angle-Math.PI/2)*tilt;
 }
 function telescope(parent,id){
  return DeckProps.make(parent,'scope','Watch telescope '+id);
 }
 const easeStep=t=>{const f=Math.max(0,Math.min(1,t));return f*f*(3-2*f)};
 function lookout(m,id,a,clock,scope){
  const o=m.officer,p=m.parts;
  const turn=sin(clock*(id===11?.34:.21))*.96;
  m.root.rotation.y=Math.PI/2;
  if(a.climbing||a.step<.38){
   // Advance from the height actually travelled, including reverse travel
   // and mid-climb recalls. Each hand releases while the other supports.
   const {pitch,railAt,railX}=a.post,walk=a.height/pitch;
   o.ladder=a;
   p.head.rotation.x=-.18*(1-easeStep((a.step-.21)/.17));
   for(const side of [-1,1]){
    const phase=walk+(side===1?1:0),u=phase%2;
    const swing=u>1?sin(Math.PI*(u-1)):0;
    const y=o.shoulder+(Math.abs(1-u)-.5)*pitch;
    const goal=new THREE.Vector3(side*railAt(a.height+y),y,railX(a.height+y)-a.x-1.12*swing);
    // Transfer weight to the leading boot before letting go, one hand
    // at a time. A recalled lookout follows the same motion in reverse.
    const release=side<0?.16:.25;
    if(a.step>release)goal.lerp(o.hand(side),easeStep((a.step-release)/(.38-release)));
    o.grip(side,goal);
   }
   return;
  }
  if(a.step<1){
   const f=(a.step-.38)/.62,beat=sin(4*Math.PI*f);
   p.legL.rotation.x=beat*.4;p.legR.rotation.x=-beat*.4;
   p.armL.rotation.x=-beat*.38;p.armR.rotation.x=beat*.38;
   m.root.rotation.y-=Math.sign(a.z-a.post.z)*.59*sin(Math.PI*f);
   m.root.rotation.y+=turn*easeStep((f-.65)/.35);
   o.landing=true;
   return;
  }
  m.root.rotation.y+=turn;
  if(!scope)return;
  const head=p.head;
  head.rotation.x=.035*sin(clock*.73);
  scope.visible=true;
  scope.quaternion.copy(head.quaternion);
  scope.position.copy(o.eye).sub(head.position).applyQuaternion(head.quaternion).add(head.position);
  o.grip(1,new THREE.Vector3(.68,-.64,1.67).applyQuaternion(scope.quaternion).add(scope.position));
  o.grip(-1,new THREE.Vector3(-3.35,o.shoulder-4.2,3.15));
 }
 // Each row encodes stance, left/right arm rest, beat and gesture.
 // The head and boots stay attached even with a different cadence per sailor.
 const manner=[
  [.09,.25,1.98,.92,0], [.2,.36,1.36,1.38,1], [.06,1.25,.78,1.22,2], [.16,1.18,.55,.78,3],
  [.12,.32,1.1,1.6,4], [.09,1.52,1.34,1,5], [.02,.2,1.52,.88,6], [.08,1.12,1.12,.63,7],
  [.27,.46,.85,.83,8], [.12,1.66,.4,1.5,9], [.05,.48,1.67,.69,10], [.09,.26,2.23,1.1,11],
  [.18,1.45,1.28,1.73,12], [.03,1.65,.27,.93,13], [.13,.78,1.93,1.67,14], [.08,2.05,.43,.64,15]
 ];
 // The captain has a pocket log. Crew portraits bring their own tools.
 function keepsake(m,id){
  const kit=m.keepsake??=DeckProps.make(m.root,id===6?'ledger':'compass','Watch item '+id);
  kit.visible=true;kit.position.copy(hand(m,id));kit.position.y+=.7;
 }
 function hold(m,side,point){
  const o=m.officer;
  if(!o)DeckMusket.enemyGrip(m,side,point);
  else if(o.grip)o.grip(side,point);
  else{o.carry=true;o.reach(side,point)}
 }
 function meal(m,kit,cook,age){
  const o=m.officer,S=o.shoulder||11.35,{head,body}=m.parts,{bowl,spoon}=kit;
  const V=(x,y,z)=>new THREE.Vector3(x,y,z),clear=o.clearance||0;
  const pulse=(t,a,b,c,d)=>easeStep((t-a)/(b-a))*(1-easeStep((t-c)/(d-c)));
  const grip=(side,p)=>{hold(m,side,p);return o.hand(side)};
  // Spoon local +Y goes from the handle butt to the tip, +Z is
  // the open side. Keep the thumb on the handle and the scoop upright.
  const serve=(side,tip,direction,amount=0)=>{
   const axis=direction.normalize(),across=axis.clone().cross(V(0,1,0)).normalize();
   const up=across.clone().cross(axis);
   const palm=grip(side,tip.clone().addScaledVector(axis,-3.84));
   spoon.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across,axis,up));
   spoon.scale.set(1,4.8,1);
   spoon.position.copy(palm).addScaledVector(axis,1.44);
   if(amount>0){
    const food=kit.food??=DeckProps.make(kit.group||m.root,'spoonful');
    food.visible=true;food.scale.setScalar(amount);
    food.position.copy(spoon.position).addScaledVector(axis,1.4).addScaledVector(up,.22);
    food.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across,up,axis.clone().negate()));
   }
  };
  bowl.visible=spoon.visible=true;
  bowl.rotation.set(0,0,0);
  if(kit.tankard)kit.tankard.visible=false;
  if(kit.food)kit.food.visible=false;
  if(cook){
   const beat=age*5.3+.36*sin(age*6),stir=sin(beat),lift=pulse(age%2.8,1.3,1.85,2.03,2.55);
   m.root.rotation.y=Math.PI;
   bend(m,.129+.038*cos(beat)-.055*lift,.993+.007*cos(beat));
   body.rotation.y=-.045+.045*stir;
   head.rotation.set(.17+.07*cos(beat-.8),-.14+.12*stir,-.05*cos(beat));
   bowl.position.set(-1.43+.18*stir,S-1.75+.16*cos(beat)+.43*lift,7.24+clear);
   grip(-1,bowl.position.clone().add(V(-3.48,-.5,-.25)));
   const tip=bowl.position.clone().add(V(1.36*stir,-.29+2.24*lift,1.36*cos(beat)));
   serve(1,tip,V(-3,-2.24+.83*lift,1.14+.26*stir));
   return;
  }
  const side=o.id%2?-1:1;
  const beat=(age*(1+.035*(o.id%3))+.49*(o.id%4))%2.04;
  const bite=pulse(beat,.28,.89,1.08,1.71),chew=pulse(beat,.94,1.21,1.56,1.91);
  bend(m,.052+.044*bite,.993+.007*cos(age*4));
  body.rotation.y=side*.055*bite;
  body.rotation.z=side*.023*sin(age*3);
  head.rotation.set(.24-.17*bite+.04*sin(beat*22)*chew,
   side*(.05*sin(age*3)-.1),side*.064*chew);
  bowl.position.set(-side*1.58,S-1.73+.54*bite+.13*sin(age*4),7.12+clear);
  const handle=V(-side*3.55,-.5,-.25);
  const support=grip(-side,handle.clone().add(bowl.position));
  bowl.position.copy(support).sub(handle);
  // First lift clear of the rim, then approach the moving lip.
  const lift=pulse(beat,.23,.61,1.31,1.82);
  const approach=pulse(beat,.54,.91,1.09,1.5);
  const lip=o.lip.clone().applyQuaternion(head.quaternion).add(head.position)
   .applyQuaternion(body.quaternion).add(body.position);
  const tip=bowl.position.clone().add(V(-side*(.59+.28*cos(beat*3.08)),
   -.16+2.22*lift,.26*sin(beat*3.08)));
  tip.lerp(lip.add(o.id===2?V(0,-.04,.23):V(0,-.19,.08)),approach);
  // Approach the chef's projecting whiskers more from the side, so
  // his wrist stays within reach without dragging the scoop back.
  const direction=V(-side*3,-2.48+2.71*lift,.32).lerp(V(-side*2.96,.41,o.id===2?-1.37:-2.37),approach);
  serve(side,tip,direction,pulse(beat,.23,.48,.87,1.04));
 }
 function drink(m,kit,job){
  const o=m.officer,S=o.shoulder||11.35,{head,body}=m.parts;
  const V=(x,y,z)=>new THREE.Vector3(x,y,z),clear=o.clearance||0,beard=o.id===2?1.49:0;
  const t=job.elapsed,paired=job.clink!=null,side=job.side||1;
  const pulse=(a,b,c,d)=>easeStep((t-a)/(b-a))*(1-easeStep((t-c)/(d-c)));
  const fetch=easeStep(t/.34),raise=easeStep((t-.26)/.87);
  const reach=paired?pulse(1.06,1.59,1.68,2.19):0;
  const turn=paired?pulse(.24,1.1,1.85,2.38):0;
  const offsetTime=paired?0:-.67;
  const sip=pulse(2.02+offsetTime,2.68+offsetTime,3.29,3.96);
  const tilt=pulse(2.59+offsetTime,2.94+offsetTime,3.27,3.69);
  const lower=easeStep((t-3.72)/.72);
  kit.bowl.visible=kit.spoon.visible=false;
  if(kit.food)kit.food.visible=false;
  if(job.yaw!=null)m.root.rotation.y=job.yaw+side*(.16+.31*turn);
  bend(m,.052+.058*reach-.127*tilt,.993+.007*cos(t*4));
  body.rotation.y=side*.056*turn;body.rotation.z=side*(.023*sin(t*3)-.034*reach);
  head.rotation.set(.03-.31*tilt+.13*lower,side*(.05*sin(t*3)+(beard?.26:.5)*turn),side*(.069*tilt-.068*reach));
  const free=side>0?m.parts.armL:m.parts.armR;
  free.rotation.x=-.23+.18*sin(t*2.2)-.21*turn;
  free.rotation.z=-side*(.09+.09*reach);
  const mug=kit.tankard??=DeckProps.make(kit.group||m.root,'tankard','Rum tankard '+o.id);
  mug.visible=fetch>0&&lower<1;
  const scale=fetch*(1-easeStep((lower-.62)/.38));
  mug.scale.setScalar(scale);
  const lift=raise*(1-lower);
  mug.position.set(side*(4.33-.83*lift),S-4.73+5.64*lift+.17*sin(t*4),5.24+2.29*lift+clear);
  mug.position.lerp(V(side*1.14,S+1.02+.66*tilt,6.14+clear+.78*beard-.49*tilt),sip);
  mug.rotation.set(-.025*lift-.81*tilt,-side*(1.19+.31*sip)*(1-reach),side*.047*lift*(1-reach));
  if(reach){
   // Meet halfway between the two shipside positions, clear of both handles.
   const target=V(side*(job.gap*.5-1.575),12.55,6.36+Math.max(0,15-job.gap)*.5).applyAxisAngle(V(0,1,0),-.47*side);
   mug.position.lerp(target,reach);
  }
  const offset=V(0,-.15,-2.25).multiplyScalar(scale).applyQuaternion(mug.quaternion);
  hold(m,side,mug.position.clone().add(offset));
  mug.position.copy(o.hand(side)).sub(offset);
 }
 function emergency(m,id,c,job,clock,damage){
  if(!job.working||job.injured||c.moving||!m.root.visible)return;
  const pump=job.kind==='pump',fire=job.kind==='fire'&&damage.firePoints.find(f=>f.id===job.targetId&&f.deck===c.deck);
  if(!pump&&!fire)return;
  const g=m.emergency??=(()=>{
   const root=StackShip.group(m.root);
   const part=key=>DeckProps.make(root,key);
   const handle=part('pumpGrip'),tube=part('pump'),piston=part('piston'),bucket=part('bucket');
   const water=DeckProps.make(bucket,'water');
   tube.position.z=7.5;
   const splash=Array.from({length:8},()=>part('drop'));
   return {root,handle,tube,piston,bucket,water,splash};
  })();
  g.root.visible=true;g.tube.visible=g.piston.visible=g.handle.visible=pump;g.bucket.visible=!pump;
  const phase=(clock*.92+id*.13)%1,beat=.5-.5*cos(phase*2*Math.PI);
  m.root.rotation.y=pump?(c.z<0?0:Math.PI):atan2(fire.x-c.x,fire.z-c.z);
  const o=m.officer,S=o?.shoulder||10;
  bend(m,pump?.21+.113*beat:.13+.036*beat-.12*(o?.clearance||0),.93);
  const h=pump?new THREE.Vector3(0,S-.66-Math.min(3.48,S-7.21)*beat,7.5):new THREE.Vector3(0,S-2.20+.39*beat,7.1+.3*beat+(o?.clearance||0));
  if(!o||o.grip){
   for(const side of [-1,1])hold(m,side,h.clone().setX(side*4.5));
  }else{
   m.parts.armL.rotation.x=m.parts.armR.rotation.x=pump?-1.62+.91*beat:-1.09-.83*beat;
   h.copy(hand(m,id)).lerp(hand(m,id,-1),.5);
  }
  if(pump){
   g.handle.position.copy(h);
   bar(g.piston,new THREE.Vector3(0,4.5,g.tube.position.z),h);
  }else{
   // Rotate around the side trunnions, not the rim. The far lip leads
   // the pour, while the bottom stays ahead of the sailor's jacket.
   const a=1.85*beat;
   g.bucket.rotation.x=a;
   g.bucket.position.set(0,1.54,0).applyQuaternion(g.bucket.quaternion).add(h);
   g.water.visible=phase<.44||phase>.87;
   g.water.position.y=-.5-Math.min(2.48,Math.tan(Math.min(1.04,a))*1.59);
   g.water.rotation.x=-a;g.water.scale.z=Math.max(.1,cos(a));
  }
  g.splash.forEach((drop,n)=>{
   const u=(phase-.29-n*.026)/.32;
   drop.visible=!pump&&u>=0&&u<=1;
   if(!drop.visible)return;
   const v=drop.position.set(.8*sin(n*33),0,1.64).applyQuaternion(g.bucket.quaternion).add(g.bucket.position);
   const end=Math.max(v.z+2,hypot(fire.x-c.x,fire.z-c.z));
   v.x+=sin(n*33)*1.6*u;v.y=v.y*(1-u)+u*1.2+12*u*(1-u);v.z+=(end-v.z)*u;
   drop.scale.y=1+u;
  });
 }
 function gesture(m,id,clock,active,c,crew){
  const [lean,l,r,rate]=manner[id],u=clock*rate+id,beat=sin(u*3);
  const talking=active?.id===id,other=talking&&active.toId!=null?crew[active.toId]:null;
  if(other&&other.deck===c.deck)m.root.rotation.y=atan2(other.x-c.x,other.z-c.z);
  if(m.officer?.watch)return m.officer.watch(clock,talking);
  if(!talking&&u%9>2.25)return;
  bend(m,lean+.035*beat);
  m.parts.armL.rotation.x=-l+(id===5?.21*beat:0);
  m.parts.armR.rotation.x=-r-.15*beat;
  if(id!==7)keepsake(m,id);
  if(!other&&id===15)m.root.rotation.y+=sin(u)*.5;
 }
 const clothesline={z:-20.32,y:14.25};
 function workKit(m){
  const root=StackShip.group(m.root);root.visible=false;
  const piece=(key,name)=>DeckProps.make(root,key,name);
  const grip=piece('workGrip','Work grip'),brush=piece('brush','Deck bristles'),shaft=piece('scrubPole','Scrub shaft');
  const cloth=piece('linen','Linen'),flag=piece('flag','Spare flag');
  return {root,brush,shaft,grip,cloth,flag};
 }
 function work(m,id,c,kit,kind,clock,world,motion,elapsed){
  const {root,brush,shaft,grip,cloth,flag}=kit;
  const washing=kind==='deck'||kind==='flag',fish=kind==='fishing';
  root.visible=true;brush.visible=shaft.visible=washing;grip.visible=!fish;
  if(kit.angling)kit.angling.root.visible=false;
  cloth.visible=kind==='clothes';flag.visible=kind==='flag';
  const t=clock*(2.2+manner[id][3])+id;
  // The carpenter double-scrubs a seam. The bosun counts a pause on each return.
  const stroke=id===8?.77*sin(t)+.23*sin(3*t):id===13?Math.tanh(1.8*sin(t)):sin(t);
  m.root.rotation.y=fish?(c.z<0?Math.PI:0):kind==='clothes'?Math.PI:c.z<0?0:Math.PI;
  if(fish)return DeckAngling.crew(kit,m,id,motion,clock,elapsed);
  const S=m.officer.shoulder,at=grip.position;
  if(washing){
   bend(m,.30+.105*stroke,.92-.032*stroke);
   brush.position.set(0,flag.visible?.29:0,10.85+stroke*3.35);
   at.set(0,S-2.85+.41*stroke,7.36+.54*stroke+m.officer.clearance);
   bar(shaft,at,brush.position.clone().add(new THREE.Vector3(0,2.44,0)));
  }else{
   const u=Math.min(1,elapsed/2.3),lift=u*u*(3-2*u);
   bend(m,.10-.09*lift);
   at.set(0,(S-2.72)*(1-lift)+clothesline.y*lift,6.65*(1-lift)+(c.z-clothesline.z)*lift);
   cloth.position.copy(at);
   cloth.rotation.x=-.055*stroke*lift;
  }
  for(const side of [-1,1])hold(m,side,at.clone().setX(side*4.5));
 }
 return {reset,bend,hand,bar,hold,meal,drink,gesture,emergency,workKit,work,clothesline,spread,telescope,lookout,restPosition};
})();
