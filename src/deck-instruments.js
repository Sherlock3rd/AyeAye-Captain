/* Outdoor upright and string rack. Use the same local +Z axis for the
   player's hands, the keyboard and the bench. */
window.DeckInstruments=(()=>{
 'use strict';
 const {sin,cos,PI}=Math,{layered:batch,group}=StackShip;
 const stations={
  piano:DeckRoutes.piano,
  violin:{deck:0,x:316,z:16},
  guitar:{deck:0,x:468,z:-16}
 };
 const ebony='#201927',walnut='#552938',cherry='#8c3e2b',amber='#d97331',
  maple='#f4b55b',brass='#cd843b',gold='#ffda81',ivory='#fff4ce',velvet='#1f5159';
 const pitch=.61;
 // Offset of the palm centre above the lowest voiced fingertip on each rig.
 const wristLift=[0,.12,.12,0,.19,.12,0,0,.34,0,.19,0,0,0,0,0];
 function upright(p){
  // A short, stepped lid lets the aft shrouds clear the outside corners.
  // The under-key area stays open for the knees and a side entrance.
  p(0,12.67,0,18.6,5.8,8.9,walnut);
  p(0,9.68,.45,17.6,.3,7.75,cherry);
  for(let i=-3;i<=3;i++)p(i*2.38,9.49,1,2.19,.21,6.6,i%2?walnut:'#74362c');
  p(0,10.2,.02,18.7,1.83,.78,ebony);
  for(const x of [-1.28,0,1.28]){
   p(x,9.25,.63,.42,1.5,.4,brass);
   p(x,8.46,.55,.88,.95,.36,gold);
  }
  p(0,12.6,8.8,18.75,6.1,6.65,walnut);
  p(0,12.6,15.45,18.55,6.6,.32,brass);
  p(0,12.6,15.77,18.55,6.7,.52,ebony);
  p(0,12.7,16.29,16,6.2,.33,cherry);
  p(0,12.7,16.62,15.46,5.9,.19,walnut);
  p(0,8.55,7.3,18.85,5.15,.99,ebony);
  p(0,5.97,7.39,18.75,.18,.29,brass);
  p(0,9.18,8.45,15.3,.46,.89,'#a33336');
  for(const s of [-1,1]){
   p(s*8.66,8.78,0,1.17,4.15,8.94,walnut);
   p(s*8.66,7.19,.48,1.25,1.28,7.83,cherry);
   for(const h of [0,7.85])p(s*8.66,7.19,h,1.42,1.36,.74,brass);
   p(s*8.62,7.81,9.97,1.79,3.83,1.17,walnut);
   p(s*8.62,7.81,11.14,1.79,3.83,.14,brass);
   p(s*8.62,9.29,11.28,1.42,.9,4.17,ebony);
   p(s*8.62,8.8,11.31,.52,.22,4.01,brass);
   for(const x of [4.66,7.47])p(s*x,9.44,11.52,.22,.36,3.2,brass);
   for(const y of [11.45,14.75])p(s*6.09,9.44,y,3.1,.36,.19,brass);
   for(let i=-1;i<=1;i++)p(s*(6.07+i*.7),9.45,11.91+.45*Math.abs(i),.38,.29,2.55-.9*Math.abs(i),ebony);
  }
  for(let i=0;i<24;i++)if(i%7!==2&&i%7!==6)
   p((i-11.5)*pitch,8.58,8.95,.36,1.55,.45,ebony);
  // Gilded lip, folded score, red ribbon and two banks of ink strokes.
  p(0,8.55,11.76,9.05,2.27,.44,brass);
  p(0,9.15,12.2,8.76,.62,5.75,ebony);
  for(const s of [-1,1]){
   p(s*2.08,8.67,12.27,4,.34,5.34,ivory);
   p(s*2.07,8.43,16.77,2.42,.16,.23,cherry);
   for(let j=0;j<4;j++){
    p(s*2,8.43,13.1+j*.81,3.25,.15,.1,walnut);
    p(s*(1.34+(j*2%3)*.7),8.37,13.02+j*.81,.44,.19,.32,ebony);
   }
  }
  p(0,8.4,11.41,.26,.19,5.98,'#ac3424');
 }
 function stool(p){
  // Feet and brass shoes, a cross brace and a buttoned sea-green cushion.
  for(const x of [-3.34,3.34])for(const z of [-2.6,.25]){
   p(x,z,0,.94,.94,3.14,walnut);
   p(x,z,0,1.06,1.06,.47,brass);
   p(x,z,2.25,1.02,1.02,.32,brass);
  }
  for(const x of [-3.34,3.34])p(x,-1.15,1.03,.56,3,.47,cherry);
  p(0,-1.14,1.03,6.72,.52,.47,walnut);
  p(0,-1.14,2.73,8.38,4.25,.57,walnut);
  p(0,-1.14,3.3,8.34,4.21,.16,gold);
  p(0,-1.14,3.46,8.18,4.09,.52,velvet);
  p(0,-1.14,3.98,7.59,3.7,.16,'#38756c');
  for(const x of [-2.5,0,2.5])p(x,-1.14,4.14,.36,.36,.05,brass);
 }
 // The crew looks down +Z, so the player's left is +X. The bows and
 // picks must be in the other hand. The art calls put(x,z,y,...) in
 // stack coordinates; reflect the outline without reflecting its normals.
 function strings(put,fiddle){
  const p=(x,z,y,...args)=>put(-x,z,y,...args);
  const rows=fiddle?[1.22,1.84,1.95,1.6,1.15,1.36,2,2.23,1.97,1.34]:
   [1.6,2.46,2.66,2.41,2.12,2.26,2.97,3.35,3.5,3.24,2.54,1.72];
  const step=fiddle?.59:.73,top=fiddle?.55:.8,end=fiddle?-8.2:-11.2;
  rows.forEach((r,i)=>{
   const x=(i-(rows.length-1)/2)*step;
   // Build the dark ribs, binding and top plate in separate slices.
   p(x,0,.22-r,step,2*top,r*2-.44,cherry);
   for(const side of [-1,1]){
    const y=side>0?r-.22:-r;
    p(x,.225,y,step,2*top-.45,.22,i%4?walnut:cherry);
    p(x,.39-top,y,step,.12,.22,gold);
   }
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
  // A raised nut and saddle physically support the strings at both ends.
  p(end,top+.49,-.58,.24,.39,1.16,ivory);
  p(fiddle?1.96:2.45,top+.49,-.53,.18,.41,1.06,ebony);
  const bridge=fiddle?1.96:2.45,count=fiddle?4:6;
  for(let i=0;i<count;i++){
   const y=(i-(count-1)*.5)*(fiddle?.21:.173);
   p((end+bridge)/2,top+.72,y-.036,bridge-end,.09,.072,i%2?ivory:gold,null,true);
  }
  if(fiddle){
   // Chin rest and raised carved bridge behind the bow contact.
   p(2,top+.43,-1.3,1.42,.26,1.05,walnut);
   p(1.98,top+.55,-1.27,1.14,.18,.8,ebony);
   p(-.04,top+.57,-.61,.18,.23,1.22,maple);
   p(end-1.77,top,-.43,.87,.99,.86,maple);
  }else{
   for(let i=0;i<20;i++){
    const a=2*PI*i/20;
    p(-.6+1.18*cos(a),top+.53,1.18*sin(a)-.075,.15,.1,.15,i%2?amber:brass);
    p(-.6+1.34*cos(a),top+.42,1.34*sin(a)-.1,.23,.13,.2,i%2?walnut:ivory);
   }
   p(.04,top+.28,-1.9,1.32,.15,.64,cherry);
   p(.85,top+.28,-1.56,.63,.15,1.13,cherry);
  }
 }
 // Two separate elbows let the right hand pass over the soundboard
 // while the other supports the neck from below. Both arms use the
 // current sailor's inks. The walking rigs are restored on handoff.
 function stringArms(violin,guitar,bow){
  const T=THREE,color=new T.Color(),palm=new T.Vector3();
  const bowFrame=new T.Quaternion().setFromEuler(new T.Euler(PI/2,0,-PI/2,'ZXY'));
  const wrist=new T.Vector3(),stop=new T.Vector3(),contact=new T.Vector3(),elbow=new T.Vector3(),shoulder=new T.Vector3();
  // Front clearance for each sculpt, including the scarf, coat and beard.
  const shoulderPad=[1.11,.86,1.03,1.07,.92,.92,0,0,.97,.97,.92,.67,1.02,1.1,.87,.87];
  const waistPad=[0,0,.17,0,.42,.9,0,0,0,.42,0,.22,.72,.45,0,.27];
  let fit,neck,stroke;
  function arm(label,grip){
   const root=new T.Group(),panels=[];
   root.name=label;
   function paint(name,fn){
    const inks=[];
    const part=batch(root,p=>fn((x,z,y,w,d,h,ink)=>{
     inks.push(ink);p(x,z,y,w,d,h,ivory);return inks.length-1;
    }));
    part.name=label+' · '+name;
    panels.push({part,inks});return part;
   }
   const upper=paint('sleeve',p=>{
    p(0,0,-.57,2.06,2.24,1.13,3);
    p(0,0,-.43,2.35,2.08,.62,4);
    p(0,0,-.29,2.42,2.15,.055,2);
    p(0,0,.1,2.4,2.14,.085,5);
   });
   const lower=paint('cuff',p=>{
    p(0,0,-.59,1.78,1.96,1.07,3);
    p(0,0,-.46,2.08,1.95,.6,4);
    p(0,0,.06,2.07,2.03,.17,2);
    p(0,0,.15,2.12,2.1,.055,5);
    p(0,0,.22,1.32,1.4,.36,0);
   });
   const hand=paint('grip',grip);
   let sleeve,visible;
   function take(m,side){
    sleeve=side>0?m.parts.armR:m.parts.armL;
    visible=sleeve.visible;sleeve.visible=false;
    m.root.add(root);
    const palette=[fit.skin[2],fit.skin[3],fit.sleeve[1],fit.sleeve[2],fit.sleeve[3],fit.coat[4],ivory,brass];
    for(const {part,inks} of panels){
     inks.forEach((k,i)=>part.setColorAt(i,color.set(palette[k])));
     part.instanceColor.needsUpdate=true;
    }
   }
   function release(){
    sleeve.visible=visible;root.removeFromParent();
   }
   function pose(m,at,rotation,x,y,z){
    hand.position.copy(at);hand.quaternion.copy(rotation);
    shoulder.set(sleeve.userData.hingeX,fit.S*.35,0)
     .applyQuaternion(m.parts.body.quaternion).add(m.parts.body.position);
    elbow.set(x,y,z);
    // The sleeve ends at the heel of the palm. Keep it clear of the
    // curved sound box when the elbow folds in or the pick comes down.
    if(sleeve===m.parts.armR)wrist.set(0,-.67,-.13);
    else wrist.set(-.31,0,.23);
    wrist.applyQuaternion(rotation).add(at);
    DeckPoses.bar(upper,shoulder,elbow);DeckPoses.bar(lower,elbow,wrist);
    // Keep the public hand anchor (including the animated deck shadow)
    // tied to the new wrist while the straight sleeve is stowed.
    sleeve.children[0].position.set(0,0,0);
    sleeve.rotation.set(0,0,0);sleeve.scale.y=1;
    sleeve.position.set(at.x-Math.sign(sleeve.userData.hingeX)*fit.wrist*.35,at.y+10-fit.palm*.35,at.z-.175);
   }
   return {take,pose,release,hand};
  }
  const fingertips=[],pad=new T.Matrix4();
  const fretting=arm('Fretting arm',p=>{
   // The thumb curls behind the neck and the pads come up in front.
   p(0,0,-.61,1.78,1.36,.97,0);
   p(.42,-.56,-.14,.57,.48,1.42,1);
   for(let i=0;i<3;i++){
    const x=(i-1)*.54;
    p(x,.66,-.33,.44,.96,.58,1);
    fingertips.push(p(x,1.12,-.26,.44,.37,1.68-i*.23,1));
   }
  });
  const bowing=arm('Bowing arm',p=>{
   p(.21,.38,-.74,1.73,.97,1.48,0);
   p(-.12,-.3,-.72,.55,.76,.54,1);
   for(let i=0;i<3;i++)p(i*.46-.5,-.31,.35-i*.04,.38,.88,.51,1);
   p(.75,.1,-.64,.49,1.16,1.33,1);
  });
  const strumming=arm('Strumming arm',p=>{
   p(-.17,.12,-.73,1.44,1.49,1.53,0);
   for(let i=0;i<3;i++)p(.41,-.36,.19-i*.39,.65,.84,.32,1);
   p(.54,.07,.29,.84,.72,.51,1);
   p(.77,-.65,-.23,.49,.26,.47,7);
   p(.88,-.83,-.21,.21,.18,.31,6);
  });
  function release(){
   if(stroke){neck.release();stroke.release();stroke=neck=null;}
  }
  function take(m,kind){
   fit=DeckCrewShapes.profile(m.officer.id);
   neck=fretting;stroke=kind==='violin'?bowing:strumming;
   neck.take(m,1);stroke.take(m,-1);
  }
  function place(v,obj){
   return v.multiply(obj.scale).applyQuaternion(obj.quaternion).add(obj.position);
  }
  function pressStrings(instrument,time){
   // One fingertip holds the note while the others lift to change pitch.
   // Follow the soundboard's depth even on the smaller shoulder violin.
   const hand=neck.hand;
   hand.scale.z=instrument.scale.z;
   for(let i=0;i<fingertips.length;i++){
    hand.getMatrixAt(fingertips[i],pad);
    pad.elements[14]=1.12+.16*Math.max(0,sin(time*10+i*2*PI/3));
    hand.setMatrixAt(fingertips[i],pad);
   }
   hand.instanceMatrix.needsUpdate=true;
  }
  function draw(m,fiddle,time,sway){
   const h=fit.S*.35,side=fit.hinge*.35;
   const beat=sin(time*9.4),change=sin(time*3.34);
   const {body,head}=m.parts;
   DeckPoses.bend(m,fiddle?.029:.021);
   head.rotation.set(fiddle?.034:.13+.047*beat,fiddle?.28:.18,fiddle?-.093:.03*sway);
   body.rotation.z=.013*sway;
   if(fiddle){
    // Chamber the chin rest below the jaw. Local +X follows the neck,
    // +Z is the soundboard normal. Slide the bow *along* its hair,
    // perpendicular to the strings, without pivoting it through the plate.
    violin.scale.setScalar(.86);
    violin.position.set(1.75+.16*sway,h-.56,4.96+(fit.D-6)*.19+shoulderPad[m.officer.id]);
    violin.rotation.set(-1.155,-1.06,.035+.02*sway,'YXZ');
    place(stop.set(4.97+.33*change+.057*beat,-1.12,.37),violin);
    neck.pose(m,stop,violin.quaternion,1.87,h-5.22,7.32+.17*change);
    const travel=5.93+2.76*sin(5.7*time+.21*sin(2.85*time));
    place(contact.set(.63,0,1.315),violin);
    bow.quaternion.copy(violin.quaternion).multiply(bowFrame);
    bow.position.set(travel,0,0).applyQuaternion(bow.quaternion).add(contact);
    stroke.pose(m,bow.position,bow.quaternion,-side-1.81-.33*travel,h+.15-.25*travel,3.84+.22*travel);
   }else{
    // Align the pick over the rosette. The hand rolls back on upstrokes
    // and the elbow leads the short arc, leaving clearance for the rim.
    guitar.position.set(-1.06,h*.66+.38,4.14+(fit.D-6)*.36+waistPad[m.officer.id]);
    guitar.rotation.set(-.06,-.058,.213+.018*sway);
    place(stop.set(7.5+.55*change,-1.12,.62),guitar);
    neck.pose(m,stop,guitar.quaternion,side+1.82,h-4.94,2.98+.13*change);
    place(palm.set(-.31+.14*beat*beat,.08+1.54*beat,2.44),guitar);
    stroke.pose(m,palm,guitar.quaternion,-side-2.98,h+.91+.34*beat,guitar.position.z+2.79);
   }
   pressStrings(fiddle?violin:guitar,time);
  }
  return {take,draw,release};
 }
 function create(world,sailors){
  const cabin=group(world.levels[0].cargo);
  cabin.name='Cabin concert';
  const piano=batch(cabin,upright);
  piano.name='Upright piano';
  const bench=batch(cabin,stool);
  bench.name='Piano bench';
  const keys=batch(cabin,p=>{
   for(let i=0;i<25;i++)p((i-12)*pitch,7.31,8.45,.568,3.6,.52,ivory);
  });
  keys.name='Piano keys';
  for(const piece of [piano,keys,bench]){
   piece.position.set(stations.piano.x,0,stations.piano.z);
   piece.rotation.y=-PI/2;
  }
  // Short brass guides allow the stool to roll out of the aisle.
  bench.position.x+=1.13;
  bench.scale.set(.9,.98,.88);
  const runners=batch(cabin,p=>{
   for(const x of [162.92,165.45]){
    p(x,39.25,.01,.4,17.72,.08,walnut);
    p(x,39.25,.09,.16,17.68,.05,brass);
   }
  });
  runners.name='Piano stool guides';
  function slide(crew){
   let f=0;
   for(const c of crew)if(!c.ashore&&!c.portAway&&!c.dead)f=Math.max(f,DeckRoutes.pianoSlide(c));
   bench.position.z=stations.piano.z+10.1*f;
  }
  const keyPose=new THREE.Matrix4(),down=[-1,-1];
  function press(i,next){
   if(next===down[i])return;
   for(const k of [down[i],next])if(k>=0){
    keys.getMatrixAt(k,keyPose);
    keyPose.elements[13]=8.71-(k===next?.25:0);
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
   p(-5.5,0,0,12.3,.15,.12,ivory,null,true);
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
   mesh.rotation.set(0,PI/2,mesh===bow?-PI/2:PI/2,'YXZ');
  }
  function stow(){
   violin.scale.setScalar(1);
   hang(violin,-19,8.3);
   hang(guitar,-27,8.25);
   hang(bow,-15.45,6);
  }
  stow();
  let holder=null,kind=null;
  const strum=stringArms(violin,guitar,bow);
  const aim=new THREE.Vector3();
  function draw(id,instrument,playing,time){
   const m=playing&&id!=null&&sailors[id];
   const active=m&&DeckCrewShapes.has(id)&&Object.hasOwn(stations,instrument)?m:null;
   if(active!==holder||(active&&kind!==instrument)){
    strum.release();stow();press(0,-1);press(1,-1);
    holder=active;kind=active?instrument:null;
    if(kind==='violin')holder.root.add(violin,bow);
    if(kind==='guitar')holder.root.add(guitar);
    if(kind==='violin'||kind==='guitar')strum.take(holder,kind);
   }
   if(!active)return;
   const {armR,body}=m.parts;
   m.officer.carry=true;
   const sway=sin(time*2.8),beat=sin(time*9.4);
   m.root.rotation.y=kind==='piano'?-PI/2:0;
   body.position.y=0;
   body.rotation.z=.017*sway;
   if(kind==='piano'){
    sit(m,1,sway);
    for(let i=0;i<2;i++){
     const side=i?1:-1,tap=i?beat:cos(time*8.6);
     const dx=side*(Math.abs(armR.userData.hingeX)+1.45)+.85*sin(time*(i?3.5:2.7)+i);
     const extra=wristLift[id];
     m.officer.reach(side,aim.set(dx,10.09+extra-.32*tap,6.2));
     const hand=DeckPoses.hand(m,id,side);
     const key=12+Math.round(hand.x/pitch);
     press(i,hand.y<10.04+extra?key:-1);
    }
   }else strum.draw(m,kind==='violin',time,sway);
  }
  function sit(m,k,sway){
   m.root.rotation.y=-PI/2;
   m.officer.seat=k;
   const {body,head,legL,legR}=m.parts;
   const lean=m.officer.id===3?.152:.019;
   body.rotation.x=k*(lean+.01*sway);
   body.position.y=-.8*k;
   body.position.z=-.1-k*5*(lean-.019);
   head.rotation.x=k*(.15+.05*sway);
   legL.rotation.x=legR.rotation.x=-1.37*k;
  }
  function approach(m,c,t){
   if(!DeckCrewShapes.has(m.officer.id))return;
   const k=DeckRoutes.pianoSeat(c);
   if(DeckRoutes.pianoLanding(c)){
    // Side-step the narrow gap between the two ladder rails.
    m.root.rotation.y=-PI/2;
    m.officer.tuck=1;
    m.officer.crossStep=c.z*.83;
    m.parts.legL.rotation.x=m.parts.legR.rotation.x=0;
    m.parts.armL.rotation.x=m.parts.armR.rotation.x=0;
    m.parts.armL.rotation.z=-.08;m.parts.armR.rotation.z=.08;
    m.parts.body.position.y=.16*Math.sin(c.z*1.66);
    return;
   }
   if(k||c.x<171){
    m.officer.tuck=Math.min(1,(171-c.x)/3);
    sit(m,k,0);
    const stride=sin(t*9)*(1-k);
    m.parts.legL.rotation.x+=.12*stride;m.parts.legR.rotation.x-=.12*stride;
    for(const side of [-1,1])m.officer.reach(side,aim.set(side*4.41,12.94-1.37*k,3.85+1.5*k));
   }
  }
  return {draw,approach,slide};
 }
 return {stations,create};
})();
