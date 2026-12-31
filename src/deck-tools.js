/* Local +Z points out of each sailor's chest. All poses are absolute
   functions of simulation time, so a stopped clock freezes every tool. */
window.DeckTools=(()=>{
'use strict';
const {sin,cos,PI,hypot,atan2}=Math;
const board='#e49b48',edge='#ffd998';
const sideOf=(job,c)=>Math.sign(job.z||c?.z||1);
function makeCapstans(top){
  const capstans=window.DeckRoutes?.braces?.map(({id,side,drumX:x,drumZ:z})=>({id,side,x,z}));
  if(!capstans?.length)return [];
  return capstans.map(station=>{
    const {x,z}=station;
    const foot=DeckProps.make(top,'braceBase','Brace pedestal');
    foot.position.set(x,0,z);
    const drum=StackShip.group(top);
    drum.name='Brace drum '+station.id+(station.side<0?' port':' starboard');
    drum.position.set(station.x,6,station.z);
    DeckProps.make(drum,'braceDrum','Brace spindle');
    return {...station,drum,foot};
  });
}

function makeHammer(puppet){
  const mallet=DeckProps.make(puppet.root,'mallet','Repair mallet');
  const slats=DeckProps.make(puppet.root,'patch','Repair planks');
  const chips=StackShip.batch(puppet.root,p=>{
    for(let i=0;i<9;i++)p(0,0,0,1,1,1,[edge,board,'#fff6bb'][i%3]);
  });
  chips.frustumCulled=false;
  return {mallet,slats,chips};
}

function hammer(gear,puppet,clock,index,plank,crew,mat){
  const phase=(clock*1.58+index*.17)%1;
  const windup=phase<.68?sin(phase/.68*PI*.5):1-((phase-.68)/.32)**2;
  const o=puppet.officer;
  puppet.root.rotation.y=atan2(plank.x-crew.x,plank.z-crew.z);
  const S=o?.shoulder||10;
  // Crouch over the near edge. At contact the 3.125-unit face is
  // horizontal on the nail (4.75, 5.25, 9), for every arm length.
  DeckPoses.bend(puppet,.325-.035*windup,.94-Math.max(0,S-9.8)*.08);
  const palm=new THREE.Vector3(4.75+2.6*windup,8.375+(S-7.95)*windup,4.25+1.07*windup);
  DeckPoses.hold(puppet,-1,new THREE.Vector3(-4.25,5.08,5.62));
  DeckPoses.hold(puppet,1,palm);
  gear.mallet.position.copy(o?o.hand(1):palm);
  gear.mallet.rotation.set(-PI/2-1.27*windup,0,-.28*windup,'ZXY');
  gear.mallet.visible=gear.slats.visible=true;
  const chips=gear.chips;
  chips.visible=phase<.55;
  if(!chips.visible)return;
  const t=phase/.55;
  for(let i=0;i<chips.count;i++){
    const angle=i*2.4,dist=t*(5+i*.98);
    const y=5.35+(5+i%4)*4*t*(1-t)-4.6*t;
    const f=(1-t*.78),w=f*(1.5+(i%3)*.45),h=f*.94;
    const a=angle+t*8,c=cos(a),s=sin(a);
    mat.set(w*c,-h*s,0,4.75+cos(angle)*dist, w*s,h*c,0,y,
      0,0,h,9+sin(angle)*dist, 0,0,0,1);
    chips.setMatrixAt(i,mat);
  }
  chips.instanceMatrix.needsUpdate=true;
}

function makeHaul(puppet){
  const grip=DeckProps.make(puppet.root,'braceGrip','Brace grip');
  const line=DeckProps.make(puppet.root,'braceLine','Brace hauling line');
  return {grip,line};
}
function haul(gear,puppet,clock,station,crew){
  const dx=station.x-crew.x,dz=station.z-crew.z;
  const pull=.5-.5*cos(clock*8.8);
  const S=puppet.officer?.shoulder||10;
  puppet.root.rotation.y=atan2(dx,dz);
  const height=S-.86-3.65*pull,reach=6.62-(1.57-(puppet.officer?.clearance||0))*pull;
  DeckPoses.bend(puppet,.17-.28*pull,1-.16*pull);
  for(const s of [-1,1])DeckPoses.hold(puppet,s,new THREE.Vector3(s*4.5,height,reach));
  const rise=7-height,run=hypot(dx,dz)-reach;
  const {grip,line}=gear;
  grip.visible=line.visible=true;
  grip.position.set(0,height,reach);
  line.position.set(0,height+rise*.5,reach+run*.5);
  line.scale.z=hypot(rise,run)+.5;
  line.rotation.x=-atan2(rise,run);
}
// As each row is nailed down the plank also appears on the exterior.
// When the last nail lands, DeckDamage takes over with the full patch.
function makeShoring(world,m){
  const rows=[];
  for(let k=0;k<world.levels.length;k++){
    const hull=world.levels[k].hull[m.side>0?1:0];
    DeckDamage.repairCourses(hull,k,m).forEach((boxes,stage)=>{
      if(!boxes.length)return;
      const mesh=StackShip.batch(hull,p=>{
        for(const [x,y,z,w,h,d,color] of boxes)p(x,z,y+32*k-h/2,w,d,h,color);
      });
      mesh.name='Shoring '+m.id+' / '+stage;
      rows.push({mesh,stage});
    });
  }
  return rows;
}
function create(world,sailors){
  const drums=makeCapstans(world.levels[0].base);
  if(world.rig)world.rig.userData.showBraceDrums=masts=>{
    for(const s of drums)s.foot.visible=s.drum.visible=!masts||masts.includes(s.id);
  };
  const repairs=new Map();
  const tools=sailors.map(()=>({})),matrix=new THREE.Matrix4();
  function draw(clock,crew,tasks,modules,wind,mode){
    for(const [m,rows] of repairs)if(m.patched||m.grade!==2)for(const r of rows)r.mesh.visible=false;
    for(const job of tasks)if(job.kind==='patch'&&job.working){
      const m=modules.find(p=>p.id===job.targetId);
      if(!m||m.patched||m.grade!==2)continue;
      if(!repairs.has(m))repairs.set(m,makeShoring(world,m));
      for(const {mesh,stage} of repairs.get(m))mesh.visible=job.progress>=(stage+1)*.21;
    }
    for(const station of drums){
      const yard=wind.yards.find(y=>y.id===station.id);
      const sail=tasks.find((j,i)=>j?.kind==='sail'&&j.working&&j.yardId===station.id&&sideOf(j,crew[i])===station.side);
      station.drum.rotation.y=station.side*((yard?.angle??0)*PI/35+(sail?.progress||0)*4*PI);
    }
    for(let i=0;i<sailors.length;i++){
      const puppet=sailors[i],gear=tools[i],job=tasks[i];
      if(gear.hammer)gear.hammer.chips.visible=gear.hammer.slats.visible=gear.hammer.mallet.visible=false;
      if(gear.rope)gear.rope.grip.visible=gear.rope.line.visible=false;
      if(!puppet.root.visible||!job?.working||job.injured||crew[i].moving)continue;
      if(job.kind==='refit'){
        const c=crew[i];
        gear.hammer??=makeHammer(puppet);
        hammer(gear.hammer,puppet,clock,i,{x:job.x,z:job.targetId==='rudder'?0:-10},c,matrix);
      }else if(job.kind==='patch'){
        const plank=modules.find(m=>m.id===job.targetId);
        if(!plank||plank.patched)continue;
        gear.hammer??=makeHammer(puppet);
        hammer(gear.hammer,puppet,clock,i,plank,crew[i],matrix);
      }else if(job.kind==='trim'||job.kind==='sail'){
        const id=job.kind==='sail'?job.yardId:job.targetId;
        const station=drums.find(s=>s.id===id&&s.side===sideOf(job,crew[i]));
        if(!station?.drum.visible)continue;
        gear.rope??=makeHaul(puppet);
        haul(gear.rope,puppet,clock,station,crew[i]);
      }
    }
  }
  return {draw};
}
// Boarders and skeletons use the same contacts with their simpler sleeves.
function brigWork(m,a,clock){
  const kit=m.service??={};
  if(kit.hammer)kit.hammer.chips.visible=kit.hammer.slats.visible=kit.hammer.mallet.visible=false;
  if(kit.rope)kit.rope.grip.visible=kit.rope.line.visible=false;
  if(!a||a.moving||a.injured||a.dead)return;
  const {node,objective}=a;
  if(node==='pump'||node==='fire'){
    const fire=objective&&{...objective,z:objective.z??(objective.side||1)*32};
    DeckPoses.emergency(m,a.id,a,{kind:node,working:true,targetId:fire?.id},clock,{firePoints:fire?[fire]:[]});
  }else if(node==='patch'){
    kit.hammer??=makeHammer(m);
    hammer(kit.hammer,m,clock,a.id,{x:a.x,z:Math.sign(a.z||1)*36},a,kit.matrix??=new THREE.Matrix4());
  }else if(node==='repair'){
    kit.rope??=makeHaul(m);
    haul(kit.rope,m,clock,{x:a.x,z:-6},a);
  }
}
return {create,brigWork};
})();
