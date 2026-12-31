/* Local +Z points out of each sailor's chest. All poses are absolute
   functions of simulation time, so a stopped clock freezes every tool. */
window.DeckTools=(()=>{
'use strict';
const {sin,cos,PI,hypot,atan2}=Math;
const wood='#894329',oak='#c07535',board='#e49b48',edge='#ffd998',
  iron='#243045',steel='#637186',shine='#ccd7d6',gold='#ffbd3d',
  cord='#f8d187',twine='#985433',dark='#432c32';
const sideOf=(job,c)=>Math.sign(job.z||c?.z||1);
function makeCapstans(top){
  const capstans=window.DeckRoutes?.braces?.map(({id,side,drumX:x,drumZ:z})=>({id,side,x,z}));
  if(!capstans?.length)return [];
  return capstans.map(station=>{
    const {x,z}=station;
    const foot=StackShip.batch(top,p=>{
      p(x,z,0,8,7,1,wood);
      p(x,z,1,7.7,6.8,.65,iron);
      for(const dx of [-3,3])for(const dz of [-2.6,2.6])
        p(x+dx,z+dz,1.65,.8,.8,.65,gold);
      p(x,z,1.65,5,5,5.35,wood);
      for(let j=0;j<4;j++){
        const y=2+j;
        p(x,z,y,6,4,.78,board);p(x,z,y+.03,4,6,.8,cord);
        p(x,z,y+.8,5.2,5.2,.2,twine);
      }
    });
    const drum=StackShip.group(top);
    drum.name='Brace drum '+station.id+(station.side<0?' port':' starboard');
    drum.position.set(station.x,6,station.z);
    StackShip.batch(drum,p=>{
      p(0,0,0,6.5,5.2,1.2,iron);
      p(0,0,.04,5.2,6.5,1.2,iron);
      p(0,0,1.24,6.2,5.5,.78,oak);
      p(0,0,2.02,7.6,1.5,1.1,wood);
      p(0,0,3.12,2.3,2.3,.8,gold);
      for(const side of [-1,1]){
        p(side*3.25,0,1.99,1.25,1.65,1.2,gold);
        p(0,side*2.1,2.05,.85,.85,.6,shine);
      }
    });
    return {...station,drum,foot};
  });
}

function makeHammer(puppet){
  // Parent the grip to the wrist. The striking face reaches the brass nail
  // when the arm is at the bottom of its arc.
  const mallet=StackShip.batch(puppet.parts.armR,p=>{
    p(4.4,0,-5.4,1.3,1.4,2.8,wood);
    for(let j=0;j<6;j++)p(4.65+j*.47,0,-5.75-j*.87,1.68,1.7,1.34,j%2?oak:board);
    p(7,0,-9.5,2.2,2.4,.98,gold);
    p(7,0,-12.4,4,5.1,3.8,iron);
    p(7,.15,-11.97,4.15,4.85,2.9,steel);
    p(7,-2.9,-12.7,4.5,1.32,4.3,shine);
    p(7,2.95,-12.5,4.25,1.25,4.05,iron);
    p(7,3.57,-12.1,3.6,.4,3.4,shine);
    p(7,0,-12.74,1.9,1.9,.6,gold);
  });
  const slats=StackShip.batch(puppet.root,p=>{
    for(const x of [-6,6])p(x,8,0,3,8,2.2,dark);
    for(let i=0;i<3;i++){
      const z=5.2+2.7*i;
      p(0,z,2.2,19-i,2.68,1.25,wood);
      p(0,z,3.45,19-i,2.5,.47,i===1?oak:board);
      p(-3+i,z+.3,3.92,5, .36,.14,edge);
    }
    p(-6.6,7.95,3.92,1.75,7.5,.54,steel);
    for(const z of [5.3,10.6])p(-6.6,z,4.46,.95,.95,.36,shine);
    p(7,9.1,3.9,1,1,1.1,iron);
    p(7,9.1,5,1.7,1.7,.42,gold);
  });
  const chips=StackShip.batch(puppet.root,p=>{
    for(let i=0;i<9;i++)p(0,0,0,1,1,1,[edge,board,'#fff6bb'][i%3]);
  });
  chips.frustumCulled=false;
  return {mallet,slats,chips};
}

function hammer(gear,puppet,clock,index,plank,crew,mat){
  const phase=(clock*1.58+index*.17)%1;
  const windup=phase<.68?sin(phase/.68*PI*.5):1-((phase-.68)/.32)**2;
  const {body,armL,armR}=puppet.parts;
  puppet.root.rotation.y=atan2(plank.x-crew.x,plank.z-crew.z);
  armR.rotation.x=-1.44-1.13*windup;
  armL.rotation.x=-.74-.17*windup;
  body.position.y=-1.2+1.64*windup;
  if(puppet.officer){
    // Align the handle's local grip with the palm after shoulder anchoring.
    puppet.officer.carry=true;
    const grip=gear.mallet.position.copy(puppet.officer.hand(1));
    grip.sub(armR.position).applyQuaternion(armR.quaternion.clone().invert()).divide(armR.scale);
    grip.x-=4.4;grip.y+=4;
  }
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
    mat.set(w*c,-h*s,0,7+cos(angle)*dist, w*s,h*c,0,y,
      0,0,h,9.1+sin(angle)*dist, 0,0,0,1);
    chips.setMatrixAt(i,mat);
  }
  chips.instanceMatrix.needsUpdate=true;
}

function makeHaul(puppet){
  const grip=StackShip.batch(puppet.root,p=>{
    p(0,0,-.65,11.7,1.35,1.3,wood);
    p(0,0,-.55,5.2,1.55,1.1,cord);
    for(const s of [-1,1])p(s*5.45,0,-.71,.92,1.55,1.42,gold);
    p(0,0,-1,1.65,1.95,2,twine);
  });
  const line=StackShip.batch(puppet.root,p=>{
    p(0,0,-.48,.98,.98,.96,twine);
    p(-.15,0,.48,.45,.97,.18,cord);
  });
  grip.name='Brace grip';line.name='Brace hauling line';
  return {grip,line};
}
function haul(gear,puppet,clock,station,crew){
  const dx=station.x-crew.x,dz=station.z-crew.z;
  const pull=.5-.5*cos(clock*8.8);
  const angle=puppet.officer?1.51-.52*pull:1.62-1.13*pull;
  const {body,armL,armR}=puppet.parts;
  puppet.root.rotation.y=atan2(dx,dz);
  armL.rotation.x=armR.rotation.x=-angle;
  body.position.y=-pull*(puppet.officer?.64:1.46);
  // Match the moving grip to the hands, extending the line to the actual
  // capstan even if an occupied station left the worker one space to the side.
  const hands=puppet.officer&&puppet.officer.hand(-1).lerp(puppet.officer.hand(1),.5);
  const height=hands?.y??10-4*cos(angle),reach=hands?.z??4*sin(angle);
  const rise=7-height,run=hypot(dx,dz)-reach;
  const {grip,line}=gear;
  grip.visible=line.visible=true;
  // Give broad sleeves enough handle beyond both palms.
  if(hands)grip.scale.x=Math.max(1,Math.abs(puppet.officer.hand(1).x)/5.2);
  else grip.scale.x=1;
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
return {create};
})();
