/* A steering pose uses two articulated sleeves, leaving the walking arms
   untouched. The grip targets and the spokes use the same shaft angle. */
window.DeckWheel=(()=>{
'use strict';
const {sin,cos,sqrt,min,max,PI}=Math;
function create(world,sailor,id=6){
  const T=THREE,{wheel}=world,{root,parts}=sailor;
  const pose=StackShip.group(root);
  pose.visible=false;
  const axis=new T.Vector3(0,1,0),dir=new T.Vector3(),bend=new T.Vector3();
  const shoulder=new T.Vector3(),elbow=new T.Vector3(),hand=new T.Vector3();
  const navy=id===6?'#173866':'#157e88',dark='#101f40',gold=id===6?'#ffbe39':'#efebd0',pale=id===6?'#ffe587':'#8fe8cf';

  StackShip.batch(pose,p=>{
    for(const s of [-1,1]){
      p(s*4.6,0,9.1,2.4,3,1.8,navy);
      p(s*4.65,0,10.2,3.5,4.2,1.18,gold);
      p(s*4.65,0,11.38,3,3.55,.55,pale);
      p(s*5.97,0,9.1,.8,3.65,1.7,'#db8827');
    }
  });
  const arms=[-1,1].map(side=>{
    const upper=StackShip.batch(pose,p=>{
      p(0,0,-.1,2.45,2.6,1.24,navy);
      p(0,0,.83,2.56,2.66,.18,dark);
    });
    const sleeve=StackShip.batch(pose,p=>{
      p(0,0,-.1,2.27,2.42,1.03,navy);
      p(0,0,.46,2.35,2.5,.15,gold);
      p(0,0,.65,2.37,2.52,.08,pale);
    });
    const palm=StackShip.batch(pose,p=>{
      p(0,0,-1.06,2.42,2,2.12,id===6?'#fac38b':'#cf875f');
      p(-side*.7,.7,.45,1.27,1.44,1.12,'#ffdb9c');
      p(0,1.04,-.86,2.12,.75,1.43,'#cf7a47');
    });
    return {side,upper,sleeve,palm};
  });
  function segment(part,start,end){
    dir.subVectors(end,start);
    part.position.copy(start);
    part.scale.y=dir.length();
    part.quaternion.setFromUnitVectors(axis,dir.normalize());
  }
  function draw(clock,captain,steering,smallWheel=null){
    const shaft=smallWheel||wheel;
    const angle=shaft.rotation.x=max(-35,min(35,steering.rudder))*PI/180*(smallWheel?-2.4:1);
    const active=steering.owner===id && captain.deck===-1;
    if(pose.visible!==active){
      pose.visible=active;
      parts.armL.visible=parts.armR.visible=!active;
    }
    if(!active)return;
    // The controller has already placed the captain's feet. In this pose
    // local +Z points toward the bow and local +X toward the port rail.
    root.rotation.y=PI/2;
    const lift=.12*sin(clock*2.1);
    pose.position.y=lift;
    for(const {side,upper,sleeve,palm} of arms){
      shoulder.set(side*4.65,10.2,.18);
      hand.set((smallWheel?root.position.z:captain.z)-shaft.position.z+side*7.15*cos(angle),
        shaft.position.y-(smallWheel?root.position.y:31)+side*7.15*sin(angle)-lift,
        shaft.position.x-(smallWheel?root.position.x:captain.x)-1.55);
      // Solve the elbow on the outward/downward side of the shoulder–hand
      // line. A fixed pole direction avoids an elbow flip when passing centre.
      dir.subVectors(hand,shoulder);
      const span=dir.length();
      dir.normalize();
      bend.set(side*.52,-1,-.08);
      bend.addScaledVector(dir,-bend.dot(dir)).normalize();
      const reach=min(4.42,span*.5+.14);
      elbow.copy(shoulder).addScaledVector(dir,reach)
        .addScaledVector(bend,sqrt(max(0,4.42**2-reach**2)));
      segment(upper,shoulder,elbow);
      segment(sleeve,elbow,hand);
      palm.position.copy(hand);
      palm.rotation.z=angle;
    }
  }
  return {draw};
}
return {create};
})();
