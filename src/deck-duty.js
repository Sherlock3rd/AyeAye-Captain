/* Hand props and crew poses used by DeckOrders. Called after the normal
   walking / rescue poses. Everything is driven by task progress and clock. */
window.DeckDuty=(()=>{
'use strict';
const {cos,sin,atan2,PI,min,max}=Math;
const iron='#27283b',steel='#697387',brass='#e4ab48',wood='#864c35';
function makeWindlass(world){
  const {anchor}=world,deck=world.levels[0];
  const drum=StackShip.group(deck.base);
  drum.position.set(DeckOrders.anchorCenter.x,0,DeckOrders.anchorCenter.z);drum.name='Anchor capstan';world.capstan=drum;
  StackShip.batch(drum,p=>{
    p(0,0,0,9,8,2,iron);
    p(0,0,2,6,6,5,wood);
    for(let i=0;i<4;i++)p(0,0,2+i,7,7,.68,i%2?steel:iron);
    p(0,0,6,8,8,1,brass);
    p(0,0,7,30,2,2,wood);p(0,0,7,2,30,2,wood);for(let i=0;i<12;i++){const a=i*Math.PI/6;p(Math.cos(a)*6,Math.sin(a)*6,8,3,3,2,brass);}
    p(0,0,8.6,2,2,.7,brass);
  });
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
  const mesh=StackShip.batch(parent,p=>{
    p(0,0,-.75,10.5,1.6,1.5,wood);
    for(const s of [-1,1])p(4.8*s,0,-.78,.7,1.7,1.6,brass);
    if(kind==='rod'){
      p(0,5,-.74,1.5,19,1.5,'#d79142');
      p(0,13,-1.25,2.7,4,2.6,iron);p(0,11.8,-1.33,2.8,.8,2.7,brass);
    }else if(kind==='haul'){
      p(0,4,-.7,1.5,8,1.4,steel);p(0,3,-.55,2,1.5,1.15,brass);
    }else{
      p(0,1,-.48,8,5,1,iron);
      if(kind==='chain'){
        for(const s of [-1,1]){
          p(2.35*s,1,.5,3.3,3.4,3.1,iron);
          p(2.35*s,1,3.6,2.5,2.5,.65,steel);
        }
        for(let j=0;j<5;j++)p((j-2)*1.25,2.9,1+j%2*.5,1.5,1,1,j%2?brass:steel);
      }else{
        const hot=kind==='fireball';
        p(0,1,.5,5,5,4.2,hot?'#b13b2a':iron);
        p(0,1,4.7,3.7,3.7,.8,hot?'#ffb44b':steel);
        p(0,1,2.4,5.2,5.2,.8,hot?'#ff791b':'#44465a');
        p(-1,2.7,3.9,1.7,1.3,1,hot?'#fff08b':'#cbd2d5');
      }
    }
  });
  mesh.name='Duty '+kind;
  return mesh;
}
function create(world,sailors){
  const windlass=makeWindlass(world);
  const gear=sailors.map(()=>({props:{},cover:false}));
  function crouch(m,f){
    const {body,armL,armR,legL,legR}=m.parts;
    // Pivot at the waist, keep boot soles on the deck and tuck both hands
    // over the head. Undo these extra transforms before any other job.
    const angle=.78*f,rise=1-.4*f;
    body.rotation.x=angle;body.position.z=-4.7*sin(angle);
    if(f)body.position.y=4.7*(rise-cos(angle));
    for(const leg of [legL,legR]){
      leg.scale.y=rise;leg.position.y=6*rise;
      if(f)leg.rotation.x=0;
    }
    for(const arm of [armL,armR]){
      arm.position.y=4.7*rise+5.3*cos(angle);arm.position.z=5.3*sin(angle);
      if(f)arm.rotation.x=-2.45*f;
    }
  }
  function draw(clock,crew,tasks,orders={},motion={}){
    windlass(orders,motion);
    for(let i=0;i<gear.length;i++){
      const m=sailors[i],job=tasks[i],kit=gear[i],c=crew[i];
      if(kit.last)kit.last.visible=false;
      if(kit.cover){crouch(m,0);kit.cover=false}
      if(!job||job.injured||!m.root.visible||c.moving)continue;
      const f=min(1,max(0,job.progress||0));
      if(job.kind==='cover'&&f){
        crouch(m,f);kit.cover=true;
        continue;
      }
      const haul=job.kind==='anchor';
      if(!haul&&!['load','battle','standDown'].includes(job.kind))continue;
      if(!job.working&&job.kind!=='battle')continue;
      if(haul&&job.working){const a=(1-f)*5*PI-(job.anchorSlot||0)*PI/2;const dir=-1;
        m.parts.armL.rotation.x=m.parts.armR.rotation.x=-Math.PI/3;
        m.parts.body.position.y=0;
        const reach=m.officer?.capstan?.()??Math.sqrt(12);
        m.root.position.x=DeckOrders.anchorCenter.x+Math.sin(a)*10-dir*Math.cos(a)*reach;
        m.root.position.z=DeckOrders.anchorCenter.z+Math.cos(a)*10+dir*Math.sin(a)*reach;
        m.root.rotation.y=a+dir*Math.PI/2;
        m.parts.legL.rotation.x=Math.sin(clock*8)*.4;m.parts.legR.rotation.x=-Math.sin(clock*8)*.4;continue;}
      const z=haul?33:job.side*(StackShip.slice(job.deck?-16:0).beam(job.gunX)-13);
      m.root.rotation.y=atan2((haul?476:job.gunX)-c.x,z-c.z);
      if(job.kind==='battle')continue;
      const {armL,armR,body}=m.parts;
      const kind=haul?'haul':job.kind==='standDown'||f>.55?'rod':job.targetId;
      const tool=kit.last=kit.props[kind]??=prop(m.root,kind);
      const angle=kind==='rod'?1.15+.58*sin(f*PI*10):
        haul?1.15+.51*sin(f*PI*12):.45+1.25*sin(f*2.7);
      body.position.y=-.48*(1+cos(angle*2));
      armL.rotation.x=armR.rotation.x=-angle;
      tool.visible=true;
      if(m.officer){
        m.officer.carry=true;
        tool.position.copy(m.officer.hand(-1)).lerp(m.officer.hand(1),.5);
      }else tool.position.set(0,10-4*cos(angle),4*sin(angle));
      if(kind==='rod')tool.rotation.x=.25*cos(angle);
    }
  }
  return {draw};
}
return {create};
})();
