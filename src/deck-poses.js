/* Coordinates below are relative to the soles. Blocks in StackShip are
   bottom-anchored, while the hands are centred four units below the pivots. */
window.DeckPoses=(()=>{
 const {sin,cos,atan2,hypot}=Math;
 const width=id=>[1,4,6,8,10,13].includes(id)?4.5:4;
 const spread=id=>width(id);
 function reset(m){
  for(const leg of [m.parts.legL,m.parts.legR]){leg.scale.y=1;leg.position.y=6}
  for(const arm of [m.parts.armL,m.parts.armR]){arm.position.set(0,10,0);arm.rotation.z=0}
  m.parts.body.position.z=0;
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
 // Each row encodes stance, left/right arm rest, beat and gesture.
 // The head and boots stay attached even with a different cadence per sailor.
 const manner=[
  [.09,.25,1.98,.92,0], [.2,.36,1.36,1.38,1], [.06,1.25,.78,1.22,2], [.16,1.18,.55,.78,3],
  [.12,.32,1.1,1.6,4], [.09,1.52,1.34,1,5], [.02,.2,1.52,.88,6], [.08,1.12,1.12,.63,7],
  [.27,.46,.85,.83,8], [.12,1.66,.4,1.5,9], [.05,.48,1.67,.69,10], [.09,.26,2.23,1.1,11],
  [.18,1.45,1.28,1.73,12], [.03,1.65,.27,.93,13], [.13,.78,1.93,1.67,14], [.08,2.05,.43,.64,15]
 ];
 // Personal keepsakes only appear during a free gesture. Always use the
 // transformed wrist as the attachment, never the character's origin.
 function keepsake(m,id){
  const kit=m.keepsake??=StackShip.batch(m.root,p=>{
   const gold='#ffbe45',paper='#ffedad',iron='#4d5869',oak='#9c5930';
   if([5,6,13].includes(id)){
    p(0,0,-.4,5,3.6,.8,id===6?'#a3352b':'#795434');
    p(0,.1,.4,4.6,3.1,.25,paper);p(0,.1,.65,.26,3.1,.1,oak);
    for(const z of [-.7,0,.7])p(1.2,z,.68,1.6,.22,.12,iron);
   }else if([0,15].includes(id)){
    p(0,0,0,3.4,3.4,.8,gold);p(0,0,.81,2.7,2.7,.2,paper);
    p(0,.65,1,.5,1.3,.3,'#be2928');p(0,-.65,1,.5,1.3,.3,iron);
   }else if(id===12){
    p(0,0,0,3,.6,.6,gold);
    for(const x of [-1,0,1]){p(x,0,-2.7,.4,.5,3,gold);p(x+.2,0,-2.6,.8,.5,.5,iron)}
   }else if(id===9){
    for(let n=0;n<4;n++)p(0,0,n*.6-1.3,3.2,3.2,.5,n%2?'#ffe4a1':'#cf873b');
   }else if(id===8){
    p(0,0,-.5,3.4,5,.9,oak);p(0,0,.4,2.3,1.3,1.6,iron);
   }else if(id===1||id===2){
    p(0,0,-1,.8,.8,5,oak);p(0,0,3,id===1?4:2.5,2,1.6,id===1?iron:gold);
   }else if(id===3){
    p(0,0,0,2.7,2.7,2.3,paper);p(0,0,2.3,2.8,.7,.2,'#c32d2d');p(0,0,2.3,.7,2.8,.2,'#c32d2d');
   }else if([4,10].includes(id)){
    p(0,0,-.7,2.9,2.9,2.6,iron);p(0,0,1.9,1.9,1.9,.6,'#818c96');
   }else if(id===14){
    p(0,0,0,4,1.5,1.8,'#79cdd0');p(-2.2,0,-.4,1,1.5,2.5,'#4c8c9e');
   }else p(0,0,0,1.8,4,1.8,gold);
  });
  kit.visible=true;kit.position.copy(hand(m,id));kit.name='Watch item '+id;
 }
 function emergency(m,id,c,job,clock,damage){
  if(!job.working||job.injured||c.moving||!m.root.visible)return;
  const pump=job.kind==='pump',fire=job.kind==='fire'&&damage.firePoints.find(f=>f.id===job.targetId&&f.deck===c.deck);
  if(!pump&&!fire)return;
  const g=m.emergency??=(()=>{
   const root=StackShip.group(m.root);
   const part=paint=>StackShip.batch(root,paint);
   const handle=part(p=>p(0,0,-.6,11,1.2,1.2,'#a46836'));
   const tube=part(p=>{p(0,5,0,6,5,1.5,'#5b4135');p(0,5,1.5,3.6,3.6,3,'#625847');p(0,5,4,4,4,1,'#b18445')});
   const piston=part(p=>p(0,0,-.5,1.35,1.35,1,'#697585'));
   const bucket=part(p=>{p(0,0,-4.7,5,5,4.6,'#ad6d35');p(0,0,-3.7,5.2,5.2,.7,'#464a53');p(0,0,-.3,5.4,5.4,.6,'#414357');p(0,0,.3,4.6,4.6,.25,'#7bccda')});
   const splash=Array.from({length:6},()=>part(p=>p(0,0,0,.9,.95,.95,'#99e0ed')));
   return {root,handle,tube,piston,bucket,splash};
  })();
  g.root.visible=true;g.tube.visible=g.piston.visible=pump;g.bucket.visible=!pump;
  const phase=(clock*.92+id*.13)%1,beat=.5-.5*cos(phase*2*Math.PI);
  m.root.rotation.y=pump?(c.z<0?0:Math.PI):atan2(fire.x-c.x,fire.z-c.z);
  bend(m,.22+.17*beat,.95);
  m.parts.armL.rotation.x=m.parts.armR.rotation.x=pump?-1.62+.91*beat:-1.09-.83*beat;
  const h=hand(m,id).lerp(hand(m,id,-1),.5);g.handle.position.copy(h);
  if(pump)bar(g.piston,new THREE.Vector3(0,4.5,5),h);
  else{g.bucket.position.copy(h);g.bucket.rotation.x=1.6*beat}
  g.splash.forEach((o,n)=>{
   const u=(phase-.32-n*.025)/.43;o.visible=!pump&&u>=0&&u<=1;
   if(o.visible)o.position.set(sin(n*33)*1.6*u,h.y*(1-u)+u*2+14*u*(1-u),h.z+(hypot(fire.x-c.x,fire.z-c.z)-h.z)*u);
  });
 }
 function gesture(m,id,clock,active,c,crew){
  const [lean,l,r,rate]=manner[id],u=clock*rate+id,beat=sin(u*3);
  const talking=active?.id===id,other=talking&&active.toId!=null?crew[active.toId]:null;
  if(other&&other.deck===c.deck)m.root.rotation.y=atan2(other.x-c.x,other.z-c.z);
  if(!talking&&u%9>2.25)return;
  bend(m,lean+.035*beat);
  m.parts.armL.rotation.x=-l+(id===5||id===12?.21*beat:0);
  m.parts.armR.rotation.x=-r-(id===12?.28*Math.max(0,sin(7*u)):id===14?.46*beat:.15*beat);
  if(![7,11].includes(id))keepsake(m,id);
  if(!other&&[0,11,15].includes(id))m.root.rotation.y+=sin(u)*.5;
 }
 function workKit(m){
  const root=StackShip.group(m.root);root.visible=false;
  const mesh=(name,draw)=>{const o=StackShip.batch(root,draw);o.name=name;return o};
  const grip=mesh('Work grip',p=>{p(0,0,-.55,10.5,1.15,1.1,'#b47639');for(const x of [-5,5])p(x,0,-.68,1,1.35,1.36,'#e2be75')});
  const brush=mesh('Deck bristles',p=>{
   for(let x=-4;x<=4;x++)p(x,0,0,.89,3.6,1.05,x%2?'#ead295':'#ceac66');
   p(0,0,1,9.7,4.2,1.15,'#864529');p(0,0,2,2,2,.8,'#d1974a')
  });
  const shaft=mesh('Scrub shaft',p=>p(0,0,-.5,1.05,1,1,'#bb8045'));
  const rod=mesh('Fishing pole',p=>p(0,0,-.5,1,1,1,'#c29455'));
  const line=mesh('Fishing line',p=>p(0,0,-.5,.21,.21,1,'#eee5c4'));
  const cloth=mesh('Linen',p=>{p(0,.12,-6,10,.6,6,'#efdfba');p(0,.15,-5.5,10,.69,.8,'#438293')});
  const flag=mesh('Spare flag',p=>{p(0,9,.015,15,14,.15,'#282641');p(0,9,.17,5,4,.12,'#fff0c5');p(0,12,.17,2,2,.12,'#fff0c5')});
  return {root,brush,shaft,rod,line,grip,cloth,flag};
 }
 function work(m,id,c,kit,kind,clock,world,motion,elapsed){
  const {root,brush,shaft,grip,rod,line,cloth,flag}=kit;
  const washing=kind==='deck'||kind==='flag',fish=kind==='fishing';
  root.visible=true;brush.visible=shaft.visible=washing;rod.visible=line.visible=fish;
  cloth.visible=kind==='clothes';flag.visible=kind==='flag';
  const t=clock*(2.2+manner[id][3])+id;
  // The carpenter double-scrubs a seam. The bosun counts a pause on each return.
  const stroke=id===8?.77*sin(t)+.23*sin(3*t):id===13?Math.tanh(1.8*sin(t)):sin(t);
  m.root.rotation.y=fish?(c.z<0?Math.PI:0):kind==='clothes'?Math.PI:c.z<0?0:Math.PI;
  if(washing){
   bend(m,.48+.16*stroke,.89-.05*stroke);
   m.parts.armL.rotation.x=m.parts.armR.rotation.x=-(.89+.32*stroke);
   brush.position.set(0,flag.visible?.29:0,9+stroke*3.35);
  }else if(fish){
   bend(m,.1);m.parts.armL.rotation.x=m.parts.armR.rotation.x=-1.22-.13*sin(t*.29);
  }else{
   bend(m,.10);
   const lift=Math.min(1,elapsed/2.3);
   m.parts.armL.rotation.x=m.parts.armR.rotation.x=-.84-lift*1.50;
   if(lift===1)m.parts.armL.rotation.x+=.09*stroke;
  }
  const h=hand(m,id).lerp(hand(m,id,-1),.5);
  grip.position.copy(h);
  if(washing)bar(shaft,h,brush.position.clone().add(new THREE.Vector3(0,2,0)));
  else if(fish){
   const tip=new THREE.Vector3(0,22+sin(t*.29)*2,55);
   bar(rod,h,tip);
   root.updateWorldMatrix(true,false);
   const wet=root.localToWorld(new THREE.Vector3(0,0,55));
   wet.y=DeckWaves.surface(motion.state,wet.x,wet.z);
   bar(line,tip,root.worldToLocal(wet));
  }else {
   cloth.position.copy(h);
   if(elapsed>=2.3){cloth.position.set(0,14.3,4);grip.position.set(0,14.3,4)}
  }
 }
 return {reset,bend,hand,bar,gesture,emergency,workKit,work,spread};
})();