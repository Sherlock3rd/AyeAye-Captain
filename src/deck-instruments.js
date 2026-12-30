/* Deck zero. Keep the keys against the chart table, clear of the door
   swing, the companionway and the captain's berth. Positions are in deck
   space. A held instrument instead uses the player's local +Z forward. */
window.DeckInstruments=(()=>{
 'use strict';
 const {sin,cos,PI}=Math,{batch,group}=StackShip;
 const stations={
  piano:{deck:0,x:108,z:10},
  violin:{deck:0,x:151,z:-24},
  guitar:{deck:0,x:151,z:-27}
 };
 const ebony='#201927',walnut='#552938',cherry='#8c3e2b',amber='#d97331',
  maple='#f4b55b',brass='#cd843b',gold='#ffda81',ivory='#fff4ce',velvet='#1f5159';
 // The existing desk forms the key bed. Box in the lower case, leaving a
 // recessed foot space for the brass pedals and a shelf for the open book.
 function upright(p){
  p(0,21,0,24.8,6,7,walnut);
  p(0,17.9,1,21,.4,5.9,velvet);
  p(0,16,7,25.4,3.5,2.2,ebony);
  p(0,14.16,8,25.6,.36,.32,brass);
  for(const x of [-1.4,0,1.4]){
   p(x,17.5,1,.5,.5,2.3,brass);
   p(x,15.9,.72,.92,3.7,.52,gold);
  }
  p(0,23.5,9,25.6,9.5,11,walnut);
  p(0,18.6,10.8,23,.55,8.45,velvet);
  p(0,23.2,20,26,10.4,.46,brass);
  p(0,23.2,20.46,26.4,10.8,1,ebony);
  p(0,23.2,21.46,24.6,9.6,.23,cherry);
  p(0,23.2,21.69,23.7,8.8,.21,walnut);
  for(const s of [-1,1]){
   p(s*12.1,21.3,0,1.5,12.1,7.1,walnut);
   p(s*12,15.4,.5,1.2,1,6.5,cherry);
   p(s*12,15.3,0,1.7,1.6,1.1,brass);
   p(s*11.8,16.4,9,2.1,4.8,2.1,walnut);
   p(s*11.8,16.4,11.1,2.1,4.8,.28,brass);
   p(s*11.9,18.27,10.85,1.6,1.15,9.2,ebony);
   p(s*11.9,17.56,11.1,.48,.33,8.1,brass);
   for(const y of [11.45,18.85])p(s*11.9,17.65,y,1.8,.62,.64,gold);
   for(const x of [6,10.5])p(s*x,18.25,12,.26,.32,6.4,brass);
   for(const y of [12,18.2])p(s*8.25,18.22,y,4.7,.31,.27,brass);
   // Paired sound holes.
   for(let i=-1;i<=1;i++){
    p(s*(8.25+i),18.27,13.1+Math.abs(i),.54,.37,4-2*Math.abs(i),ebony);
   }
  }
  p(0,16.7,9.18,21.6,4.8,.87,ebony);
  p(0,17.85,10.2,21.6,.58,.95,'#aa3132');
  for(let i=0;i<24;i++)if(i%7!==2&&i%7!==6)
   p((i-11.5)*.848,16.9,10.54,.5,2.1,.65,ebony);
  p(0,17.48,12,11.4,2.1,.63,brass);
  p(0,18.05,12.63,10.5,.56,6.5,ebony);
  for(const s of [-1,1]){
   p(s*2.5,17.65,12.72,4.9,.28,6.22,ivory);
   p(s*2.5,17.46,17.9,2.8,.14,.3,cherry);
   for(let j=0;j<4;j++){
    p(s*2.5,17.45,13.6+j*.89,3.9,.15,.12,walnut);
    p(s*(1.55+(j*2%3)),17.4,13.56+j*.89,.5,.18,.42,ebony);
   }
  }
 }
 // Both necks point along local -X. Stepped bouts, dark ribs and a
 // lighter inlaid edge keep the wooden silhouettes legible at deck scale.
 function strings(p,fiddle){
  const rows=fiddle?[1.22,1.84,1.95,1.6,1.15,1.36,2,2.23,1.97,1.34]:
   [1.6,2.46,2.66,2.41,2.12,2.26,2.97,3.35,3.5,3.24,2.54,1.72];
  const step=fiddle?.59:.73,top=fiddle?.55:.8,end=fiddle?-8.2:-11.2;
  rows.forEach((r,i)=>{
   const x=(i-(rows.length-1)/2)*step;
   p(x,0,-r,step,2*top,r*2,cherry);
   p(x,top,-r,step,.14,r*2,gold);
   p(x,top+.14,.19-r,step,.14,r*2-.38,fiddle?amber:maple);
  });
  const len=-end-1.4;
  p(end+len/2,top-.22,-.65,len,.79,1.3,cherry);
  p(end+len/2,top+.26,-.57,len,.2,1.14,ebony);
  p(end-.8,top-.25,-.87,2,.74,1.74,walnut);
  p(end-1.58,top+.09,-.72,.88,.36,1.44,brass);
  for(const side of [-1,1])for(let i=0;i<(fiddle?2:3);i++)
   p(end-.24-i*.58,top-.18,side>0?.83:-1.37,.34,.45,.54,gold);
  if(fiddle){
   p(2.1,top+.24,-.56,1.42,.39,1.12,ebony);
   p(.23,top+.27,-.84,.3,.48,1.68,ivory);
   for(const s of [-1,1]){
    p(0,top+.28,s*.91-.12,1.6,.12,.24,walnut);
    p(.85,top+.28,s*.87-.27,.28,.14,.54,ebony);
    p(-.85,top+.28,s*1.05-.25,.28,.14,.5,ebony);
   }
  }else{
   p(-.6,top+.27,-1.42,2.45,.12,2.84,brass);
   p(-.6,top+.39,-1.17,1.95,.12,2.34,ebony);
   p(-.6,top+.39,-.85,2.31,.12,1.7,ebony);
   p(2.42,top+.26,-1.12,.68,.41,2.24,walnut);
   for(let i=0;i<9;i++)p(end+.2+i*.86,top+.46,-.58,.12,.1,1.16,brass);
  }
  const bridge=fiddle?1.96:2.45;
  for(const y of [-.36,0,.36])p((end+bridge)/2,top+.72,y-.04,bridge-end,.09,.08,ivory);
 }
 // A rigid, straight sleeve would travel through the soundboard. Bend
 // around the lower bout, keeping this sailor's own sleeve and skin inks.
 function strummingArm(){
  const rig=new THREE.Group(),color=new THREE.Color();
  rig.name='Strumming arm';
  const upper=batch(rig,p=>{
   p(0,0,-.58,2.32,2.36,1.16,ivory);
   p(0,0,-.54,2.43,2.47,.12,gold);
  });
  const lower=batch(rig,p=>{
   p(0,0,-.6,2.14,2.16,.94,ivory);
   p(0,0,.2,2.22,2.24,.18,gold);
  });
  const palm=batch(rig,p=>p(0,0,-.96,1.9,1.85,1.92,ivory));
  let sleeve,visible,fit;
  function take(m){
   sleeve=m.parts.armR;
   visible=sleeve.visible;sleeve.visible=false;
   m.root.add(rig);
   fit=DeckCrewShapes.profile(m.officer.id);
   const palette=[fit.skin[3],fit.sleeve[4],fit.sleeve[3],fit.coat[4]];
   for(const [mesh,inks] of [[upper,[2,3]],[lower,[2,1]],[palm,[0]]]){
    inks.forEach((k,i)=>{
     mesh.setColorAt(i,color.set(palette[k]));
    });
    mesh.instanceColor.needsUpdate=true;
   }
  }
  function release(){
   if(!sleeve)return;
   sleeve.visible=visible;sleeve=null;rig.removeFromParent();
  }
  const shoulder=new THREE.Vector3(),elbow=new THREE.Vector3();
  function draw(m,guitar,beat){
   const hand=palm.position;
   hand.set(.88,beat*1.16,2.83).applyQuaternion(guitar.quaternion).add(guitar.position);
   palm.quaternion.copy(guitar.quaternion);
   shoulder.set(sleeve.userData.hingeX,fit.S*.35,0).applyQuaternion(m.parts.body.quaternion).add(m.parts.body.position);
   elbow.set(6.75,shoulder.y-1.1+.38*beat,6.55);
   DeckPoses.bar(upper,shoulder,elbow);DeckPoses.bar(lower,elbow,hand);
   // Keep the standard hand anchor for the animated deck shadow.
   sleeve.rotation.set(0,0,0);
   sleeve.position.set(hand.x-fit.wrist*.35,hand.y+10-fit.palm*.35,hand.z-.175);
  }
  return {take,release,draw};
 }
 function create(world,sailors){
  const cabin=group(world.levels[0].cargo);
  cabin.name='Cabin concert';
  const piano=batch(cabin,upright);
  piano.name='Upright piano';
  piano.position.x=stations.piano.x;
  const keys=batch(cabin,p=>{
   for(let i=0;i<25;i++)p((i-12)*.848,16.26,10.05,.793,3.6,.52,ivory);
  });
  keys.name='Piano keys';
  keys.position.x=stations.piano.x;
  const keyPose=new THREE.Matrix4(),down=[-1,-1];
  function press(i,next){
   if(next===down[i])return;
   for(const k of [down[i],next])if(k>=0){
    keys.getMatrixAt(k,keyPose);
    keyPose.elements[13]=10.31-(k===next?.25:0);
    keys.setMatrixAt(k,keyPose);
   }
   keys.instanceMatrix.needsUpdate=true;
   down[i]=next;
  }
  const rack=batch(cabin,p=>{
   p(141.3,-23,4.1,1.65,18.2,16.8,walnut);
   p(142.16,-23,4.6,.27,17.1,15.8,velvet);
   for(const y of [4.2,20.5])p(142,-23,y,1.3,18.2,.38,brass);
   for(const z of [-31.6,-23,-14.4])p(142.36,z,4.7,.22,.33,15.7,brass);
   for(const z of [-27,-19])for(const s of [-1,1])
    p(143.04,z+s,13,1.58,.4,.44,gold);
  });
  rack.name='String rack';
  const violin=batch(cabin,p=>strings(p,true)),guitar=batch(cabin,p=>strings(p,false));
  guitar.scale.set(.91,.87,1);
  const bow=batch(cabin,p=>{
   p(-5.5,0,.35,13,.28,.23,cherry);
   p(-5.5,0,0,12.3,.15,.12,ivory);
   p(0,0,-.13,1.56,.53,.73,ebony);
   p(-.7,0,-.13,.19,.57,.78,gold);
   p(-11.72,0,0,.47,.28,.58,maple);
  });
  violin.name='Violin';guitar.name='Guitar';bow.name='Bow';
  // Reparent only at pickup and return. A hidden actor carries the hidden
  // instrument; it can never stay floating in another cutaway.
  function hang(mesh,z,y){
   if(mesh.parent!==cabin)cabin.add(mesh);
   mesh.position.set(143.5,y,z);
   mesh.rotation.set(0,PI/2,-PI/2,'YXZ');
  }
  function stow(){
   hang(violin,-19,8.3);
   hang(guitar,-27,8.25);
   hang(bow,-15.45,6);
  }
  stow();
  let holder=null,kind=null;
  const strum=strummingArm();
  const aim=new THREE.Vector3(),axis=new THREE.Vector3(1,0,0);
  function draw(id,instrument,playing,time){
   const m=playing&&id!=null&&sailors[id];
   const active=m&&DeckCrewShapes.has(id)&&Object.hasOwn(stations,instrument)?m:null;
   if(active!==holder||(active&&kind!==instrument)){
    strum.release();stow();press(0,-1);press(1,-1);
    holder=active;kind=active?instrument:null;
    if(kind==='violin')holder.root.add(violin,bow);
    if(kind==='guitar'){holder.root.add(guitar);strum.take(holder)}
   }
   if(!active)return;
   const {armR,body}=m.parts;
   m.officer.carry=true;
   const sway=sin(time*2.8),beat=sin(time*9.4);
   // Turn the scroll just clear of the mizzen step when bowing.
   m.root.rotation.y=kind==='piano'?0:kind==='violin'?1.2:PI/2;
   body.position.y=0;
   body.rotation.z=.017*sway;
   if(kind==='piano'){
    DeckPoses.bend(m,.012*sway);
    for(let i=0;i<2;i++){
     const side=i?1:-1,tap=i?beat:cos(time*8.6);
     const dx=side*(Math.abs(armR.userData.hingeX)+1.45)+.85*sin(time*(i?3.5:2.7)+i);
     const key=12+Math.round(dx/.848);
     m.officer.reach(side,aim.set(dx,11.64-.46*tap,5.52));
     const hand=DeckPoses.hand(m,id,side);
     press(i,hand.y<11.54?key:-1);
    }
   }else if(kind==='violin'){
    const stroke=sin(time*5.7);
    DeckPoses.bend(m,.042);
    const height=DeckCrewShapes.profile(id).S*.35;
    violin.position.set(-1.65,height-.38,7.39+.29*(height-11.2));
    violin.rotation.set(-1.05,-.48,-.06,'YXZ');
    aim.set(-4.95+.25*beat,.12,.75).applyQuaternion(violin.quaternion).add(violin.position);
    m.officer.reach(-1,aim);
    m.officer.reach(1,aim.set(4.5+1.45*stroke,height-.52+.4*stroke,5.56-.28*stroke));
    bow.position.copy(DeckPoses.hand(m,id));
    aim.set(.23,0,1.34).applyQuaternion(violin.quaternion).add(violin.position);
    bow.quaternion.setFromUnitVectors(axis,aim.sub(bow.position).normalize().negate());
   }else{
    DeckPoses.bend(m,.035);
    guitar.position.set(.56,6.49,4.51);
    // Turn the neck inwards for a shorter reach, without moving the soundboard into the chest.
    const fit=DeckCrewShapes.profile(id);
    const yaw=Math.min(.17,.17+((fit.S-fit.palm)*.35-6.45)*.15);
    guitar.rotation.set(.02,yaw,-.24+.018*sway);
    aim.set(-6.1+.42*sin(time*3.7),0,.87).multiply(guitar.scale).applyQuaternion(guitar.quaternion).add(guitar.position);
    m.officer.reach(-1,aim);
    strum.draw(m,guitar,beat);
   }
  }
  return {draw};
 }
 return {stations,create};
})();
