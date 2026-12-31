/* Hand props and crew poses used by DeckOrders. Called after the normal
   walking / rescue poses. Everything is driven by task progress and clock. */
window.DeckDuty=(()=>{
'use strict';
const {cos,sin,atan2,PI,min,max}=Math;
const iron='#27283b',steel='#697387',brass='#e4ab48';
function makeWindlass(world){
  const {anchor}=world,deck=world.levels[0];
  const drum=StackShip.group(deck.base);
  drum.position.set(DeckOrders.anchorCenter.x,0,DeckOrders.anchorCenter.z);drum.name='Anchor capstan';world.capstan=drum;
  DeckProps.make(drum,'windlass','Anchor barrel and bars');
  const {x:drumX,z:drumZ}=DeckOrders.anchorCenter;
  const z=StackShip.slice(-16).beam(475)+12;
  const cable=StackShip.batch(deck.base,p=>{
    // Recess the lead beneath the deck so it cannot trip the circling crew.
    p.line([drumX,drumZ,2.2],[drumX,drumZ,-5],1.1,iron);
    p.line([drumX,drumZ,-5],[475,0,-5],1.1,iron);
    p.line([475,0,-5],[475,z,-5],1.1,iron);
  });cable.name='Capstan cable guide';
  // Lead the cable between the two gun rows, clear of the lower bore at 473.
  const lead=length=>min(7,length*.21);
  const links=StackShip.batch(anchor,p=>{
    for(let i=0;i<24;i++){
      const y=-5-i*4,x=473+lead(i*4+2);
      p(x,z,y-4,i%2?1.7:3.2,i%2?3.2:1.7,4.4,iron);
      p(x,z+.6,y-2,i%2?1.9:3.3,2.3,.83,i%4?steel:brass);
    }
  });
  links.name='Anchor chain';
  let last=0,drop=0,velocity=0;
  return (orders,motion)=>{
    const f=orders.anchorProgress||0;
    const paid=orders.anchor==='weigh'?1-f:orders.anchor==='anchor'?f:motion.anchored?1:0;
    const dt=Math.max(0,Math.min(.13,(motion.time||0)-last));last=motion.time||0;
    const target=anchor.broken?74*(1-(anchor.haulProgress||0)):0;
    velocity+=((target-drop)*28-velocity*8)*dt;drop+=velocity*dt;
    if(drop>78){drop=78;velocity=-Math.abs(velocity)*.2}
    const length=paid*96+drop;
    anchor.userData.paid=paid;drum.rotation.y=paid*5*PI;
    links.count=2*Math.ceil(length/4);
    links.visible=length>0;
    anchor.stock.position.set(lead(length),-length,0);
    anchor.stock.rotation.z=0;
    anchor.userData.drop=drop;
    anchor.visible=deck.hull[1].visible;
  };
}
function prop(parent,kind){
  const rod=kind==='rod';
  const handle=DeckProps.make(parent,rod?'rammerGrip':'trayGrip','Duty '+kind);
  if(rod){
    handle.shaft=DeckProps.make(handle,'rammerShaft','Rammer shaft');
    handle.head=DeckProps.make(handle,'rammerHead','Rammer face');
  }else{
    DeckProps.make(handle,'tray','Shot tray');
    const round=DeckProps.make(handle,kind,'Round '+kind);
    round.position.set(0,kind==='chain'?1.7:2.55,2.6);
  }
  return handle;
}
function load(kit,m,c,job,f){
  const gun={x:job.gunX,deck:job.deck,side:job.side};
  const breech=DeckGuns.playerBreech(gun,StackShip.slice(gun.deck?-16:0).beam(gun.x));
  const dx=breech.x-c.x,dz=breech.z-c.z,d=Math.hypot(dx,dz);
  m.root.rotation.y=atan2(dx,dz);
  if(job.kind==='battle')return;
  const secure=job.kind==='standDown',rod=secure||f>.55;
  const kind=rod?'rod':job.kind==='load'?job.targetId:'solid';
  const tool=kit.last=kit.props[kind]??=prop(m.root,kind);
  const o=m.officer,S=o?.shoulder||10;
  // Offer the shot on a level tray. Draw the rammer back along its own
  // axis, so the far end reaches the breech only at full extension.
  const t=secure?f:(f-.55)/.45;
  const push=rod?.5-.5*cos(4*PI*t):.5-.5*cos(PI*f/.55);
  const y0=rod?(gun.deck?S+.4-2.45*(o?.clearance||0):9.55):min(S-.63,gun.deck?12.1:8.8);
  const z0=rod?7.68:min(7.96,d-5.45);
  const run=max(0,d-z0),rise=breech.y-y0;
  const pitch=rod?atan2(rise,run):0;
  const pull=(1-push)*(rod?1.08-(o?.clearance||0):1.25);
  const y=rod?y0-pull*sin(pitch):y0-(y0-(S-3.6))*(1-push);
  const z=z0-pull*cos(pitch);
  tool.visible=true;
  DeckPoses.bend(m,.115+.12*push,.935-.038*push);
  for(const side of [-1,1])DeckPoses.hold(m,side,new THREE.Vector3(side*4.5,y,z));
  if(o)tool.position.copy(o.hand(-1)).lerp(o.hand(1),.5);
  else tool.position.set(0,y,z);
  tool.rotation.x=-pitch;
  if(rod){
    const length=Math.hypot(run,rise);
    tool.shaft.scale.z=max(.01,length-2.3);
    tool.head.position.z=length;
  }
}
// One shared billboard texture. Leave depth testing on so the deck hides
// the crew below it, including their markers.
let chevrons,ring;
function rushMarker(parent,speed=false){
  if(!chevrons){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=64;
    const ctx=canvas.getContext('2d');
    ctx.lineJoin='round';
    for(const y of [6,31]){
      ctx.beginPath();ctx.moveTo(7,y+15);ctx.lineTo(32,y);ctx.lineTo(57,y+15);
      ctx.lineTo(57,y+26);ctx.lineTo(32,y+12);ctx.lineTo(7,y+26);ctx.closePath();
      ctx.strokeStyle='#10363b';ctx.lineWidth=6;ctx.stroke();
      ctx.fillStyle='#ffe487';ctx.fill();
    }
    chevrons=new THREE.CanvasTexture(canvas);
    chevrons.colorSpace=THREE.SRGBColorSpace;
    ring=new THREE.RingGeometry(6.7,8.6,24);
  }
  const group=new THREE.Group(),halo=new THREE.Mesh(ring,new THREE.MeshBasicMaterial({
    color:speed?0x81dbff:0x63ffdc,transparent:true,depthWrite:false,side:THREE.DoubleSide
  }));
  const arrow=new THREE.Sprite(new THREE.SpriteMaterial({map:chevrons,transparent:true,depthWrite:false}));
  group.name=speed?'Full speed ahead':'High-speed repair';halo.rotation.x=-PI/2;halo.position.y=.8;
  arrow.scale.setScalar(20);group.add(halo,arrow);parent.add(group);
  return {group,halo,arrow};
}
function drawRush(kit,m,left,id){
  if(!left){if(kit.rush)kit.rush.group.visible=false;return}
  const {group,halo,arrow}=kit.rush??=rushMarker(m.root);
  const age=DeckOrders.rushDuration-left,beat=age*5+id*.4;
  group.visible=true;
  halo.scale.setScalar(1+.12*sin(beat));
  halo.material.opacity=(.52+.12*cos(beat)+.3*max(0,1-age))*min(1,left*3);
  arrow.visible=age<1.2;
  if(arrow.visible){
    arrow.position.y=26+age*10;
    arrow.material.opacity=min(1,(1.2-age)*3);
  }
}
function drawSpeed(kit,m,boost,c){
  // A brief acknowledgement travels forward, leaving only the bridge
  // marker for the rest of the sprint.
  const skipper=c.id===6;
  const age=boost?.left?boost.duration-boost.left-(skipper?0:.24+max(0,c.x-150)*.0045):-1;
  const end=skipper?2.05:.72;
  if(age<0||!skipper&&age>=end){if(kit.speed)kit.speed.group.visible=false;return}
  const {group,halo,arrow}=kit.speed??=rushMarker(m.root,true);
  group.visible=true;halo.scale.setScalar((skipper?1.45:1)+.19*sin(age*7));
  halo.material.opacity=skipper?.79*min(1,boost.left*3):.66*sin(PI*age/end);
  arrow.visible=age<end;
  if(arrow.visible){
    arrow.scale.setScalar(skipper?25:19);arrow.position.y=28+11*(age%1);
    arrow.material.opacity=min(1,(end-age)*4,age*10);
  }
}
function create(world,sailors){
  const windlass=makeWindlass(world);
  const gear=sailors.map(()=>({props:{}}));
  function draw(clock,crew,tasks,orders={},motion={},boost){
    windlass(orders,motion);
    for(let i=0;i<gear.length;i++){
      const m=sailors[i],job=tasks[i],kit=gear[i],c=crew[i];
      const ready=job&&!job.injured&&!c.dead&&!c.overboard&&!c.ashore&&!c.portAway;
      const relay=ready&&c.deck===0&&!c.lookoutDuty&&!c.climbing&&!orders.rush?.left;
      if(boost||kit.speed)drawSpeed(kit,m,i===6||relay?boost:null,c);
      drawRush(kit,m,ready&&!(i===6&&boost?.left)&&orders.rush?.left,i);
      if(kit.last)kit.last.visible=false;
      if(!job||job.injured||!m.root.visible||c.moving)continue;
      const f=min(1,max(0,job.progress||0));
      const haul=job.kind==='anchor',boss=job.kind==='giantGun'||job.kind==='krakenGun';
      if(boss&&(!job.loading||m.braced))continue;
      if(!haul&&!boss&&!['load','battle','standDown'].includes(job.kind))continue;
      if(!job.working&&job.kind!=='battle')continue;
      if(haul&&job.working){const a=(1-f)*5*PI-(job.anchorSlot||0)*PI/2;const dir=-1;
        m.parts.armL.rotation.x=m.parts.armR.rotation.x=-Math.PI/3;
        m.parts.body.position.y=0;
        if(m.officer)m.officer.landing=true;
        const reach=m.officer?.capstan?.()??Math.sqrt(12);
        m.root.position.x=DeckOrders.anchorCenter.x+Math.sin(a)*10-dir*Math.cos(a)*reach;
        m.root.position.z=DeckOrders.anchorCenter.z+Math.cos(a)*10+dir*Math.sin(a)*reach;
        m.root.rotation.y=a+dir*Math.PI/2;
        m.parts.legL.rotation.x=Math.sin(clock*8)*.4;m.parts.legR.rotation.x=-Math.sin(clock*8)*.4;continue;}
      load(kit,m,c,job,f);
    }
  }
  return {draw};
}
// Keep the operator on the firing mark, even on the swivelling guns.
// There's room for a cartridge at the breech and a tray in the aisle.
function brigLoad(m,a,barrel,clock){
  const kit=m.loader??={};
  if(kit.last)kit.last.visible=false;
  if(!a||a.injured||a.moving||a.node!=='attack'||a.gunKick||a.voiceStage!=='load')return false;
  const tool=kit.last=barrel?(kit.bag??=DeckProps.make(m.root,'cartridge')):(kit.tray??=prop(m.root,'solid'));
  const push=.5-.5*cos(clock*3.6+a.id),y=barrel?.height??9.5;
  tool.visible=true;
  tool.position.set(0,barrel?7.24+(y-7.24)*push:7.78+.36*push,barrel?4.14+.84*push:6.2);
  DeckPoses.bend(m,.08+.1*push,.98);
  for(const side of [-1,1])DeckPoses.hold(m,side,tool.position.clone().setX(side*(barrel?3.15:4.5)));
  return true;
}
return {create,brigLoad};
})();
