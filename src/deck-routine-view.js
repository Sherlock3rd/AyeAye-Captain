window.DeckRoutineView=function({life,sim,rescue,motion,flood,duel,orders,world,sailors,talk,flash,captainBusy}){
const $=id=>document.getElementById(id),D=DeckRoutine;
const model=D.create({life,sim,captainBusy,tasks:rescue.state.tasks,motion,flood,duel,orders,onCommand:DeckAudio.command,onCoo:DeckAudio.coo,
 socialSay:(id,text,to)=>talk.speak(id,'chat',text,to),wound:rescue.wound,
 speak(id,kind,phase,target=null){const text=DeckSignals.pools[id]?.[kind]?.[phase];
  if(text)talk.speak(id,kind,text,target);
  // The patient answers the medic once treatment actually begins.
  if(kind==='treat'&&phase===1&&target!==null&&window.DeckDialogue)talk.respond(target,id,DeckDialogue.patientLine(target,id,sim.crew[id].name),'reply',.4)}});
const s=model.state;
const status=document.createElement('button');status.id='routine-open';status.textContent='船员生活';$('life-toolbar').append(status);
const panel=document.createElement('dialog');panel.id='routine-panel';panel.innerHTML='<h2>船员生活 · 行为树</h2><p id="routine-overview"></p><div id="routine-crew"></div><details><summary>休息位置与姿态（含20个舱内卧铺）</summary><div id="rest-locations"></div></details><details><summary>近期生活记录</summary><div id="routine-events"></div></details><p><button id="routine-close">返回甲板</button></p>';document.body.append(panel);
const style=document.createElement('style');style.textContent='#routine-panel{width:min(680px,94vw);max-height:82vh;overflow:auto;background:#152735;color:#f3dfb6;border:1px solid #8298a3;border-radius:14px;padding:18px}#routine-panel::backdrop{background:#00101c99}#routine-crew p{border-bottom:1px solid #526674;padding:6px 0;font-size:13px}#routine-panel button{padding:8px}';document.head.append(style);
status.onclick=()=>{refresh();panel.showModal()};$('routine-close').onclick=()=>panel.close();
const {meetingDraw,foldMeeting}=DeckMeetingView({model,life,sim,motion,duel,talk,flash});
const debug=document.createElement('section');debug.innerHTML='<div class="legend"><b>船员生活验证</b></div><button id="debug-sickness">船员生病</button><button id="debug-hungry">全员饥饿</button><button id="debug-tired">全员疲劳</button><button id="debug-meeting">次日早会</button>';$('debug').append(debug);
$('debug-sickness').onclick=()=>{model.infect(1);flash('马星生病，等待船医诊治')};
$('debug-hungry').onclick=()=>s.needs.forEach(n=>{if(n.id!==6&&n.id!==7&&!sim.crew[n.id].ashore)n.hunger=90});
$('debug-tired').onclick=()=>{s.needs.forEach(n=>{if(n.id!==7&&!sim.crew[n.id].ashore){n.fatigue=95;n.hunger=0}});life.state.seconds=14*3600;for(const id of model.jobs.keys())model.cancel(id)};
$('debug-meeting').onclick=()=>{life.state.day++;life.state.seconds=7*3600;model.beginMeeting()};
const lanterns=s.lamps.map(l=>{
 const g=StackShip.group(world.levels[l.deck].base);g.position.set(l.x,0,l.deck||l.x<140?l.z:(l.z>0?38:-38));
 DeckProps.make(g,'lantern');
 const glow=DeckProps.make(g,'lampGlass');
 glow.material=new THREE.MeshBasicMaterial();glow.position.y=24;
 const light=new THREE.PointLight(0xffc783,0,135,2);light.position.set(0,25,0);/* No unshadowed point light through sealed decks. */
 const pool=new THREE.Mesh(new THREE.CircleGeometry(23,24),new THREE.MeshBasicMaterial({color:0xffac45,transparent:true,opacity:.22,depthWrite:false,blending:THREE.AdditiveBlending}));pool.rotation.x=-Math.PI/2;pool.position.set(0,.8,l.z>0?-12:12);g.add(pool);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32);gradient.addColorStop(0,'rgba(255,236,153,1)');gradient.addColorStop(.2,'rgba(255,178,61,.8)');gradient.addColorStop(1,'rgba(255,115,20,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
 pool.material.map=new THREE.CanvasTexture(canvas);pool.material.opacity=.19;pool.geometry.dispose();pool.geometry=new THREE.PlaneGeometry(l.x<140?32:42,l.deck>0?16:28);
 const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));halo.position.y=24;halo.scale.set(22,22,1);g.add(halo);
 return {glow,light,pool,halo};
});
const transmission={glass:.82,opening:1,timber:0,metal:0};
const outlets=s.lamps.flatMap((l,i)=>[-1,1].map(side=>{
 const cabin=l.deck===0&&l.x<140,chart=l.deck===1&&l.x<178;
 const gun=DeckGuns.row(1,side).reduce((a,b)=>Math.abs(a.x-l.x)<Math.abs(b.x-l.x)?a:b);
 const open=l.deck===1&&Math.abs(gun.x-l.x)<85;
 const material=cabin||chart?'glass':l.deck===0||open?'opening':'timber';
 const x=open?gun.x:l.x,z=side*(cabin?57:StackShip.slice(-32*Math.max(0,l.deck-1)).beam(x)+4.1);
 const g=new THREE.Group();world.levels[l.deck].base.add(g);g.position.set(x,16,z);
 const paneMaterial=new THREE.MeshBasicMaterial({color:0xffd28a,side:THREE.DoubleSide,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
 const pane=new THREE.Group();g.add(pane);
 function windowPane(px,py,pz,w,h){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),paneMaterial);m.position.set(px-x,py-16,pz-z);pane.add(m);}
 if(cabin)for(const px of [89,101,113,125]){const edge=side*(Math.max(52,StackShip.slice(0).beam(px)+3)+4.05);for(const dx of [-2.5,2.5])for(const y of [12,18])windowPane(px+dx,y,edge,3.1,4.3);}
 if(chart)for(const px of [96,122,148])for(const dx of [-5,5]){const edge=side*(StackShip.slice(0).beam(px)+4.05);for(const offset of [-1.8,1.8])for(const y of [14,19])windowPane(px+dx+offset,y,edge,2.3,3.8);}
 return {lamp:i,material,transmission:transmission[material],g,pane,paneMaterial};
}));
const spillLights=[180,400].flatMap(x=>[-1,1].map(side=>{const light=new THREE.PointLight(0xffbf75,0,200,1.8);light.position.set(x,-12,side*62);return light}));
// Fade rigging that crosses the fishing camera during the walk.
const foreground=[];
function foregroundLine(mesh,x,radius){
 const normal=mesh.material,fade=normal.clone();
 fade.transparent=true;fade.depthWrite=false;
 foreground.push({mesh,x,radius,normal,fade});
}
// Keep the same masts in both shots, and ease the lines back as the
// camera leaves the captain. The sea view uses their normal material.
const stays=world.rig.children.find(o=>o.isLineSegments);
if(stays)foregroundLine(stays);
function clearFishingView(shot,dt){
 const c=sim.crew[6];
 for(const f of foreground){
  const amount=f.mesh===stays?Number(shot==='walk'):
   shot&&c.deck===0?Math.max(0,Math.min(1,(f.radius-Math.abs(c.x-f.x))/18)):0;
  const goal=1-.94*amount;
  if(f.fade.opacity===goal)continue;
  f.fade.opacity+=Math.sign(goal-f.fade.opacity)*Math.min(dt*5,Math.abs(goal-f.fade.opacity));
  f.mesh.material=f.fade.opacity<1?f.fade:f.normal;
 }
}
// Low mast rest straps and the lookout platform are attached to their mast.
for(const p of D.spots.filter(p=>p.pose==='hang')){
 const mast=world.rig.children.find(o=>o.name==='Rigid mast '+p.x);
 if(mast)foregroundLine(StackShip.batch(mast,b=>{for(const x of [-4.5,4.5])b.line([x,12,48],[x,12,28],.7,'#c7ac7b');b(0,12,28,11,2,1,'#ba925d')}),p.x,38);
}
const closeRig=[['main',286],['aft',163],['fore',429]].map(([id,x])=>{
 const group=StackShip.group(world.levels[0].base);
 StackShip.batch(group,p=>{
  const post=DeckRoutes.lookouts[id];
  if(post){p(x,post.z,0,6,6,post.height-3,'#794129');deckRig.watchPlatform(p,post)}
  else{p(x,-10,0,6,6,36,'#794129');p.line([x,-10,35],[x,2,29],1,'#c7ac7b');p.line([x,2,29],[x,2,16],1,'#c7ac7b')}
 });
 if(id!=='main')StackShip.batch(group,p=>{for(const dx of [-4.5,4.5])p.line([x,-10,35],[x+dx,12,28],.7,'#c7ac7b');p(x,12,28,11,2,1,'#ba925d')});
 return {id,group,x};
});
for(const spot of D.spots.filter(p=>p.pose==='sleep'))StackShip.batch(world.levels[1].base,p=>{p(spot.x,spot.bedZ,spot.height-2,23,11,2,'#e8dfb8');p(spot.x+6,spot.bedZ,spot.height,11,10,1,'#377487');p(spot.x-8,spot.bedZ,spot.height,5,9,2,'#fff4d5');for(const dx of [-11,11])p(spot.x+dx,spot.bedZ,0,1.2,12,spot.height,'#745238')});
const props=sailors.map((m,id)=>{
 const group=StackShip.group(m.root);group.visible=false;
 const item=key=>DeckProps.make(group,key);
 const bowl=item('bowl'),spoon=item('spoon'),bottle=item('medicine');
 const scope=DeckPoses.telescope(group,id);
 const rag=item('rag'),taper=item('taper'),ember=item('ember');
 return {group,bowl,spoon,bottle,scope,rag,taper,ember};
});
function refresh(){
 const m=s.meeting;$('routine-overview').textContent='船灯 '+s.lamps.filter(l=>l.lit).length+'/'+s.lamps.length+' · 今日早会 '+({waiting:'尚未开始',gathering:'集合中',open:'等待决策',done:'已散会',deferred:'紧急任务延期'})[m.phase]+' · 治疗每次消耗酒 '+s.treatmentCost;
 $('routine-crew').replaceChildren();
 sim.crew.forEach(c=>{const n=s.needs[c.id],t=rescue.state.tasks[c.id],p=document.createElement('p');p.textContent=c.name+' · '+(n.sick?'生病':'健康')+' · 饥饿 '+Math.round(n.hunger)+' / 疲劳 '+Math.round(n.fatigue)+' · '+(t.action||'舵楼值守')+' — '+(t.reason||'');$('routine-crew').append(p)});
 $('rest-locations').textContent=D.spots.map(p=>p.name+'：'+({rail:'攀上护栏坐歇',ram:'爬到撞角休息',sit:'坐姿',lean:'倚靠',lie:'躺卧',hang:'悬索吊环',sleep:'舱内卧铺睡眠'})[p.pose]).join('；');
 $('routine-events').textContent=s.events.join(' / ');
}
// Each traveller owns a rope. An interrupted crossing can overlap the
// next sailor's ascent, especially when the lookout is called down.
const rigging=new Map();
function swing(m,id,a,clock){
 const kit=rigging.get(id)||{};
 rigging.set(id,kit);
 const V=(x,y,z)=>new THREE.Vector3(x,y,z);
 const piece=(slot,key='haulLine')=>{
  const prop=kit[slot]??=DeckProps.make(world.root,key);
  prop.visible=true;return prop;
 };
 const base=m.root.position.y-a.height,o=m.officer;
 m.root.rotation.y=Math.PI;m.parts.body.position.y=0;
 o.carry=true;
 const grip=(side,point)=>{
  DeckPoses.hold(m,side,point);
  return o.hand(side).applyQuaternion(m.root.quaternion).add(m.root.position);
 };
 if(a.anchor){
  const first=a.anchor.x<286,lean=a.lean*.22;
  m.parts.body.rotation.z=lean;
  const y=Math.min(15,o.shoulder+3.97);
  const left=grip(-1,V(-3.91,y,4.93)),right=grip(1,V(3.91,y,4.93));
  const bar=piece('bar','belayBar');
  bar.position.copy(left).lerp(right,.5);
  DeckPoses.bar(piece('fall'),bar.position,V(a.anchor.x,base+a.anchor.y,-10));
  DeckPoses.bar(piece('stay','cord'),first?V(163,base+166,-10):V(286,base+241,-10),
   first?V(286,base+241,-10):V(429,base+195,-10));
  m.parts.legL.rotation.x=.45+lean;m.parts.legR.rotation.x=.35-lean;
  return;
 }
 const mast=[163,286,429].sort((x,y)=>Math.abs(x-a.x)-Math.abs(y-a.x))[0];
 const top=mast===163?166:mast===286?241:195;
 const apex=V(mast,base+Math.max(a.height+20,top-2),-10);
 const wave=Math.sin(clock*5.6);
 for(const side of [-1,1]){
  const x=a.x-side*3.89,z=a.z-4.96,leaf=V(x,apex.y-4,z);
  const u=(a.height/4.65+(side>0?1:0))%2;
  const hand=V(side*3.89,o.shoulder+1.13+(Math.abs(1-u)-.5)*4.65,4.96);
  grip(side,hand);
  DeckPoses.bar(piece('climb'+side),V(x,base,z),leaf);
  DeckPoses.bar(piece('link'+side,'cord'),leaf,apex);
 }
 m.parts.legL.rotation.x=wave*.46;m.parts.legR.rotation.x=-wave*.46;
}
let ui=0;
function draw(clock,dt){
 for(const kit of rigging.values())for(const part of Object.values(kit))part.visible=false;
 // In a close follow shot the full-height mast can screen the entire worker.
 const followed=window.DeckDemo?.pose.follow&&sim.crew[DeckDemo.selection];
 closeRig.forEach(p=>{
  p.group.visible=!world.rig.visible&&(motion.state.gear?.[p.id]?.hp??100)>0;
  if(!p.group.visible||!followed||followed.deck!==0||followed.lookoutDuty||followed.aerialReturn)return;
  const job=model.jobs.get(followed.id);if(job?.kind==='swing'||job?.pose==='hang')return;
  const ray=DeckDemo.camera.getWorldDirection(new THREE.Vector3()).transformDirection(world.root.matrixWorld.clone().invert());
  const dx=p.x-followed.x,dz=-10-followed.z;
  if(dx*ray.x+dz*ray.z<0&&Math.abs(dx*ray.z-dz*ray.x)<11*Math.hypot(ray.x,ray.z))p.group.visible=false;
 });
 const night=1-life.daylight;
 lanterns.forEach((v,i)=>{const lit=s.lamps[i].lit&&!flood.sunk;v.glow.visible=v.pool.visible=v.halo.visible=lit;v.light.intensity=lit?4.8:0;v.halo.scale.setScalar(26);});
 motion.state.lampSpill=outlets.map(o=>{const lit=s.lamps[o.lamp].lit&&!flood.sunk,p=o.g.getWorldPosition(new THREE.Vector3()),strength=lit?o.transmission:0;o.paneMaterial.opacity=strength*.9;o.pane.visible=strength>0&&o.material==='glass';return [p.x,p.z,strength*(.3+.7*night),80];});
 motion.state.daylight=life.daylight;
 const total=motion.state.lampSpill.reduce((n,p)=>n+p[2],0)/outlets.length;
 spillLights.forEach(l=>l.intensity=total*6);
 world.root.userData.lighting={outlets:outlets.map(o=>({material:o.material,transmission:o.transmission,lit:s.lamps[o.lamp].lit})),spill:total};
 meetingDraw();
 for(const [id,kit] of props.entries()){
  kit.group.visible=false;const j=model.jobs.get(id),c=sim.crew[id],m=sailors[id];
  const task=rescue.state.tasks[id];
  if(!j||j.tool||c.moving||!m.root.visible||task.injured||!task.working||task.kind!==j.kind)continue;
  const {hand,bend,bar,hold}=DeckPoses,S=m.officer.shoulder||11.35;
  const right=()=>hand(m,id),left=()=>hand(m,id,-1);
  m.parts.armL.rotation.x=m.parts.armR.rotation.x=0;m.parts.body.position.y=0;
  const f=Math.min(1,j.elapsed/3),w=Math.sin(clock*4);
  for(const part of ['bowl','spoon','bottle','scope','rag','taper','ember'])kit[part].visible=false;
  kit.group.visible=true;
  if(kit.ledger)kit.ledger.visible=false;
  if(j.kind==='inventory'){
   // Count the stacked boxes from the near side of the hold. The ledger
   // follows the left hand while the right hand points to each row.
   const ledger=kit.ledger??=DeckProps.make(kit.group,'ledger','Stores ledger '+id);
   m.root.rotation.y=Math.PI+.24*Math.sin(clock*1.4);
   bend(m,.14);
   hold(m,-1,new THREE.Vector3(-3.64,S-1.9,6.54));
   hold(m,1,new THREE.Vector3(2.51,S-.35+.52*w,6.22+.71*w));
   ledger.visible=true;ledger.position.copy(left()).add(new THREE.Vector3(1.64,.42,.58));
   ledger.rotation.x=-.25;
  }
  if(j.kind==='cook'||j.kind==='eat'||j.dining)DeckPoses.meal(m,kit,j.kind==='cook',clock);
  if(j.kind==='treat'){
   const patient=sim.crew[j.patient],dx=patient.x-c.x,dz=patient.z-c.z;
   m.root.rotation.y=Math.atan2(dx,dz);
   const step=Math.max(0,Math.hypot(dx,dz)-10)*Math.min(1,j.elapsed*2);
   m.root.position.x+=step*Math.sin(m.root.rotation.y);m.root.position.z+=step*Math.cos(m.root.rotation.y);
   bend(m,.27,.94);
   hold(m,-1,new THREE.Vector3(-4.75,S-2.26,5.5));
   hold(m,1,new THREE.Vector3(2.52+.51*w,S-.32+w*.24,7.1));
   kit.bottle.visible=kit.rag.visible=true;kit.bottle.position.copy(left());kit.rag.position.copy(right());
  }
  if(j.kind==='sick'){bend(m,.31+.04*w,.88);m.parts.armL.rotation.x=-.5}
  if(j.kind==='light'){
   const lamp=lanterns[j.lamp].glow.parent.position,dx=lamp.x-c.x,dz=lamp.z-c.z;
   const raise=Math.min(1,j.elapsed/.85),reach=Math.hypot(dx,dz)-2.48;
   m.root.rotation.y=Math.atan2(dx,dz);
   hold(m,1,new THREE.Vector3(3.85-.69*raise,S+.8+3.03*raise,5.33+.54*raise));
   const wick=new THREE.Vector3(0,24,reach),palm=right();
   const length=wick.distanceTo(new THREE.Vector3(3.16,S+3.83,5.87));
   const v=new THREE.Vector3(.71,.35,.66).normalize().lerp(wick.clone().sub(palm).normalize(),raise).normalize();
   kit.ember.visible=kit.taper.visible=true;
   kit.ember.position.copy(palm).addScaledVector(v,length);
   bar(kit.taper,palm,kit.ember.position);
  }
  if(j.kind==='pet')DeckPetArt.stroke(m,c,j.companion,j.elapsed);
  if(j.kind==='captainWatch'){m.root.rotation.y=Math.PI/2+.55*Math.sin(clock*.6);m.parts.armR.rotation.x=-2.75;}
  if(j.kind==='meeting'){m.root.rotation.y=Math.atan2(310-c.x,-c.z);DeckPoses.gesture(m,id,clock,talk.active,c,sim.crew)}
  if(j.kind==='rest'){
   const r=DeckRest.sample(j);
   if(r){m.root.position.x=r.x;m.root.position.z=r.z;m.root.position.y+=r.height;m.root.rotation.y=r.yaw;
    if(r.climbing){m.parts.armL.rotation.x=-2.5+w*.35;m.parts.armR.rotation.x=-2.5-w*.35;m.parts.legL.rotation.x=w*.45;m.parts.legR.rotation.x=-w*.45;}
    else {m.parts.legL.rotation.x=m.parts.legR.rotation.x=-1.5;m.parts.armL.rotation.x=-.6;m.parts.armR.rotation.x=-.4;}
   }
   if(j.pose==='sit'){m.parts.legL.rotation.x=m.parts.legR.rotation.x=-1.5*f;m.root.rotation.y=c.z>0?0:Math.PI;m.root.position.y+=1.4*f}
   if(j.pose==='lean'){m.root.rotation.z=.24*f;m.parts.armL.rotation.x=-.6;m.parts.legR.rotation.x=.3}
   if(j.pose==='sleep'||j.pose==='lie'){
    const angle=DeckPoses.restPosition(m.root.position,m.officer,j);
    m.root.rotation.set(angle,Math.PI/2,0,'YXZ');
    m.parts.legL.rotation.x=m.parts.legR.rotation.x=0;
    m.parts.body.position.y=.04*(1+Math.sin(clock*1.4));
   }
   if(j.pose==='hang'){m.root.position.x+=(j.x-m.root.position.x)*f;m.root.position.z+=(12-m.root.position.z)*f;m.root.rotation.y=0;m.root.position.y+=14.6*f;m.parts.armL.rotation.x=m.parts.armR.rotation.x=-3*f;m.parts.legL.rotation.x=.3;m.parts.legR.rotation.x=-.3}
  }
  const a=D.aerial(j);
  if(a){
   m.root.position.x=a.x;m.root.position.z=a.z;m.root.position.y+=a.height;
   m.root.rotation.y=0;
   if(j.kind==='swing')swing(m,id,a,clock);
   else DeckPoses.lookout(m,id,a,clock,j.dining?null:kit.scope);
  }
 }
 for(const d of s.descents){
  const m=sailors[d.id];m.root.position.y+=d.height;
  if(d.watch&&(motion.state.gear?.[d.watch.mast]?.hp??100)>0){
   m.parts.body.position.y=0;DeckPoses.lookout(m,d.id,D.aerial(d.watch),clock,null);continue;
  }
  if(!d.landing){
   swing(m,d.id,{x:m.root.position.x,z:m.root.position.z,height:d.height},clock);
   continue;
  }
  m.parts.armL.rotation.x=-2.5+Math.sin(clock*5)*.45;m.parts.armR.rotation.x=-2.5-Math.sin(clock*5)*.45;m.parts.legL.rotation.x=Math.sin(clock*5)*.45;m.parts.legR.rotation.x=-Math.sin(clock*5)*.45;
 }
 for(const fall of s.falls){const m=sailors[fall.id];m.root.position.y+=fall.height;m.root.rotation.z=1-fall.height/20;m.parts.armL.rotation.x=-2.6;m.parts.armR.rotation.x=-2.2;}
 ui+=dt;if(ui>.4){ui=0;if(panel.open)refresh()}
}
return {...model,panel,draw,refresh,foldMeeting,clearFishingView,get lighting(){return world.root.userData.lighting},get visuals(){return lanterns.map(v=>({lit:v.glow.visible,intensity:v.light.intensity,position:v.glow.getWorldPosition(new THREE.Vector3()).toArray(),ancestors:(()=>{const a=[];let p=v.glow;while(p){a.push({name:p.type,visible:p.visible});p=p.parent}return a})()}))}};
};
