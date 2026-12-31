/* Physical props share the actor transforms; all events use the simulation clock. */
window.DeckCrewPresence=function({world,sailors,sim,rescue,duel}){
 const T=THREE, kits=sailors.map(m=>{
  const gun=StackShip.group(m.root),blade=StackShip.group(m.root);
  StackShip.batch(gun,p=>{p(3,8,11,3,13,3,'#80523c');p(3,16,12,1.5,17,1.5,'#343843');p(3,6,11,3.2,2,3.2,'#ba9454')});
  StackShip.batch(blade,p=>{p(5,6,10,1.5,1.5,6,'#694337');p(5,6,16,6,2,1,'#bca469');p(5,6,17,2,1,13,'#d0deea')});
  const flash=new T.Mesh(new T.SphereGeometry(2.5,6,4),new T.MeshBasicMaterial({color:0xffd984}));flash.position.set(3,12,25);gun.add(flash);
  gun.name='Crew musket';blade.name='Boarding cutlass';flash.name='Musket flash';
  gun.visible=blade.visible=false;return {gun,blade,flash};
 });
 const stretchers=sailors.map(()=>{const g=StackShip.group(world.root);StackShip.batch(g,p=>{p(0,0,8,26,11,1,'#ddd3ac');for(const z of [-6,6])p(0,z,8,38,1.5,1.5,'#937548');for(const x of [-17,17])p(x,0,8,1.6,13,1.5,'#937548')});g.visible=false;return g});
 function draw(clock){
  kits.forEach((kit,id)=>{
   const t=rescue.state.tasks[id],m=sailors[id],c=sim.crew[id];
   const active=m.root.visible&&!c.dead&&!t?.injured&&!duel.state.result;
   const station=t?.kind==='smallarms'||t?.kind==='boarding';
   kit.gun.visible=active&&(t?.rifleYaw!=null||station&&t.weapon==='musket');
   kit.blade.visible=active&&t?.kind==='boarding'&&t.weapon==='cutlass';
   kit.flash.visible=kit.gun.visible&&t.rifleYaw!=null&&t.shotFlash>0;
   if(kit.gun.visible){
    if(!c.moving){
     m.parts.armL.rotation.x=-1.3;m.parts.armR.rotation.x=-1.5;
     m.root.rotation.y=t.rifleYaw??(duel.state.side<0?Math.PI:0);
    }
    kit.gun.position.copy(DeckPoses.hand(m,id)).sub(new T.Vector3(3,12,5.5));
   }
   if(kit.blade.visible){
    const swing=t.kind==='boarding'?Math.sin(clock*8+id)*.55:0;
    m.parts.armR.rotation.x=-1.4+swing;kit.blade.rotation.x=.5+swing;
    kit.blade.position.copy(DeckPoses.hand(m,id)).sub(new T.Vector3(5,12,6).applyQuaternion(kit.blade.quaternion));
   }
  });
  stretchers.forEach(g=>g.visible=false);
  for(const t of rescue.state.transports){
   const patient=sailors[t.patient],c=sim.crew[t.patient],visible=patient.root.visible;
   if(!visible)continue;
   const origin=patient.root.position.clone();origin.y-=3;
   patient.root.rotation.set(0,0,Math.PI/2);patient.root.position.x+=10;
   if(t.mode==='stretcher'&&t.phase==='carry'){
    const bed=stretchers[t.patient];bed.visible=true;bed.position.copy(origin);patient.root.position.y=origin.y+14;
    t.helpers.forEach((id,i)=>{const m=sailors[id];m.root.visible=visible;m.root.position.copy(origin);m.root.position.x+=(i?-20.8:20.8);m.root.rotation.y=i?Math.PI/2:-Math.PI/2;m.parts.armL.rotation.x=m.parts.armR.rotation.x=-1.25;});
   }else if(t.phase==='carry'){
    patient.root.position.y=origin.y+4;const m=sailors[t.helpers[0]];m.root.position.copy(origin);m.root.position.x+=17;m.root.rotation.y=-Math.PI/2;DeckPoses.bend(m,.54,.84);m.parts.armL.rotation.x=m.parts.armR.rotation.x=-.93;
   }
  }
 }
 return {draw};
};
