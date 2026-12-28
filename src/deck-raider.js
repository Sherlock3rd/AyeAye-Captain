/* The Red Kite. Two masts, clinker bands, brass gun ports and a white
   chevron on red canvas distinguish her from the player's three-master. */
window.DeckRaider=(()=>{
'use strict';
const T=THREE,{batch,group}=StackShip,{local,rad}=DeckTactics;
const {sin,cos,abs,min,max,PI,round,hypot}=Math;
const paint=['#172537','#253344','#303947','#213042'];
const brass='#e3a249',black='#211d2a',oak='#8a4530',copper='#ad5438';
const beam=DeckWaterline.raiderBeam;
function brig(parent,blackSails=false){
  const body=group(parent),mast=group(body),yards=[],flags=[],panels=[];
  const posts={main:group(mast),fore:group(mast)},stubs={};
  const tiller=group(body);
  tiller.position.x=-159;
  batch(tiller,p=>{
    p(0,0,-82,6,7,54,black);
    p(-9,0,-79,14,6,33,oak);
    for(const h of [-76,-55])p(-7,0,h,22,7,3,brass);
  });
  const post=x=>x<0?'main':'fore';
  const hull=batch(body,p=>{
    // A solid underwater body. Start below the waterline so swells expose
    // a narrowing keel rather than a gap between the ship and the sea.
    for(let y=-100;y<-20;y+=4){
      const a=max(0,(-y-45)/58);
      for(let x=-157;x<170;x+=6){
        const z=beam(x)-a*a*23;
        if(z<2||x<-157+a*a*45||x>170-a*a*31)continue;
        const c=y<=-72?'#602e32':y===-68||y===-24?brass:
          y===-28||y===-52?'#873034':y===-32?'#b43b30':paint[(-y/4|0)%4];
        // Leave a rebate in the armed belt for the two lower barrels.
        const port=y>=-48&&y<=-40&&abs(abs(x)-82)<9;
        p(x,0,y,6,2*(port?z-7:z),4,c);
      }
    }
    for(let x=-155;x<168;x+=6){
      p(x,0,-20,6,beam(x)*2,2,x%4===-1?'#ba7240':'#a25b37');
      for(const m of [-1,1]){
        p(x,m*beam(x),-18,6,3,5,black);
        p(x,m*beam(x),-13,6,4,2,brass);
      }
    }
    // Raised stern gallery, lit cabin windows and quarter lanterns.
    p(-125,0,-18,66,65,22,'#482836');p(-126,0,4,68,70,4,brass);
    p(-126,0,8,68,67,1,oak);
    for(const m of [-1,1]){
      for(let i=0;i<5;i++){
        const x=-149+i*12;
        p(x,33*m,-13,9,2,11,'#ffda82');p(x,m*34,-13,1,1,11,black);
        p(x,34*m,-8,10,1,1,black);
      }
      p(-157,m*33,9,4,4,9,black);p(-157,m*33,18,6,6,7,'#ffe8a4');p(-157,m*33,25,7,7,2,brass);
      p(-122,33*m,10,69,3,3,brass);
      for(const g of DeckGuns.row(1,m)){
        const x=g.enemy,z=beam(x),tip=DeckGuns.enemyMuzzle(g);
        p(x,m*(z-6),-49,16,3,15,black);
        for(const a of [-1,1])p(x+a*7,m*(z+1),-49,3,5,15,copper);
        p(x,m*(z+1),-49,15,5,3,copper);
        p(x,m*(z+2),-44.5,6,18,6,'#424252');p(x,tip.z-m,tip.y-2,5,2,4,'#101223');
        p(x,m*(z+3),-35,16,5,3,brass);
      }
      for(const g of DeckGuns.row(0,m)){
        const x=g.enemy,tip=DeckGuns.enemyMuzzle(g);
        p(x,m*30,-18,14,17,7,'#662e2b');p(x,m*38,-11.5,7,24,6,'#323646');
        p(x,tip.z-m,tip.y-2,5,2,4,'#101223');
      }
      for(const x of [-119,-47,-15,17,49,119]){
        const z=beam(x);
        p(x,m*(z+1),-64,3,3,33,black);
        for(let y=-60;y<-31;y+=12)p(x,m*(z+3),y,2,1,2,brass);
      }
    }
    for(let z=-30;z<=30;z+=10)p(-159,z,-12,3,7,12,'#ffcf77');
    p(-161,0,-16,3,68,4,brass);
    p.line([136,0,-12],[219,0,23],4,oak);
    p.line([138,0,-9],[220,0,26],2,brass);
    for(const x of [-71,8,96]){
      p(x,0,-18,18,27,3,black);
      for(let z=-12;z<=12;z+=4)p(x,z,-15,16,2,1,'#da8f46');
    }
    // Raised bulwarks, beak ornament, stern gallery and cargo fittings.
    // Keep the open decks and all gun mouths free of rails and deadeyes.
    for(const side of [-1,1]){
      for(let x=-153;x<=164;x+=6){
        const z=side*(beam(x)-.6);
        if(x>110||x<-94){
          const height=x<-94?9:round(4+(x-110)*.2);
          const y=x<-94?8:-14;
          p(x,z,y,6,3,height,blackSails?'#223539':'#7b2732');p(x,z,y+height,6.1,3.4,1.8,brass);
        }
        if(x<-102||x>103){
          p(x,z,-36,6.1,2.4,2.4,brass);p(x,z,-54,6.1,2.4,1.8,copper);
          if(x%4!==1)p(x,z+side,-33,1.4,1.8,2.1,brass);
        }
      }
      for(const x of [-150,-105,127,151]){
        const h=x>0?(x===127?-5:1):17,z=side*(beam(x)-2);
        p(x,z,h,4,4,6,black);p(x,z,h+6,5.3,5.3,1.7,brass);
      }
      for(let x=-148;x<=-100;x+=8){
        p(x,side*34,8,2.8,3.5,10,oak);p(x,side*34,14,3.4,4,2,brass);
      }
      for(const x of [-77,-26,28,85]){
        const z=side*22;p(x,z,-18,9,9,13,oak);p(x,z,-16,10,10,9,'#b3672f');
        for(const y of [-15,-9])p(x,z,y,11,11,1.6,black);
        p(x,z,-5,8.6,8.6,1.3,'#e8a855');
      }
      for(let j=0;j<17;j++){
        const t=j/16;
        p(142+41*t,side*(22-20*t),-10+28*t*t,4.5,3,3,j%3?brass:'#f6c668');
      }
      p.line([159,side*6,-20],[180,side*2,11],4,brass);
      p.line([179,side*2,11],[165,side*12,17],2.4,'#ffda8b');
    }
    for(let x=-149;x<-101;x+=8)p(x,0,9,7.4,62,.6,x%3?'#aa6937':'#b97c4c');
    for(let i=0;i<7;i++)p(-99+i*2.9,19,6-i*3.9,4,16,2,i%2?oak:brass);
    for(let z=-28;z<=28;z+=7)p(-161,z,1,4,2.6,16,brass);
    p(-161,0,16,4,64,2,brass);p(182,0,12,10,8,6,'#f4b554');
  });
  const ropes={main:[],fore:[],cross:[]};
  function rope(x,y,z,u,v,w){
    const key=post(x)===post(u)?post(x):'cross';
    ropes[key].push(x,y,z,u,v,w);
  }
  function canvas(x,y,half,height,top,logo){
    const yard=group(posts[post(x)]);yard.position.set(x,y,0);yards.push(yard);
    batch(yard,p=>{
      p(0,0,0,4,half*2+11,4,oak);
      p(0,0,4,2,half*2+10,1,brass);
      for(let z=-half;z<=half;z+=14)p(0,z,0,5.5,1.8,5.4,'#e4b56e');
    });
    panels.push(DeckSailcloth.create(yard,{width:half*2,height,style:blackSails?'black':'scarlet',stamp:logo?'chevron':'',seed:x*.03}));
  }
  for(const [x,h,b] of [[-41,160,70],[72,129,55]]){
    const id=post(x);
    stubs[id]=batch(mast,p=>{
      p(x,0,-18,8,8,28,oak);
      for(let i=-1;i<=1;i++)p(x+i*2,0,8,2,6,i===0?4:9,'#ffd980');
      p(x,0,1,9,9,3,black);p.line([x-9,8,-14],[x+21,19,-13],5,copper);
    });
    batch(posts[id],p=>{
      p(x,0,-18,6,6,h+18,oak);p(x+3,0,-18,1,5,h+18,brass);
      p(x,0,h-53,17,17,4,black);p(x,0,h-49,19,19,2,brass);
      for(let y=0;y<h;y+=27)p(x,0,y,7,7,3,black);
    });
    canvas(x,h-62,b,67,false,x<0);
    canvas(x,h-17,b*.72,38,true,false);
    for(const m of [-1,1]){
      for(let i=-2;i<3;i++)rope(x+i*11,-12,m*36,x,h-51,0);
      for(let j=0;j<11;j++){
        const a=j/12;
        rope(x-22*(1-a),-12+(h-39)*a,m*36*(1-a),x+22*(1-a),-12+(h-39)*a,m*36*(1-a));
      }
      rope(x,h-17,0,x,h-60,m*b);
    }
    const pennant=group(posts[id]);pennant.position.set(x,h-5,0);flags.push(pennant);
    batch(pennant,p=>{
      for(let i=0;i<10;i++)p(-i*4-2,sin(i*.6)*2,-5,4,2,12-i*.9,i===1?brass:'#ec3041');
    });
  }
  rope(-153,10,0,-41,158,0);rope(-41,158,0,72,126,0);rope(72,126,0,218,25,0);
  rope(-41,104,0,72,76,0);rope(72,84,0,206,18,0);
  batch(posts.fore,p=>{
    for(let i=0;i<26;i++){
      const t=i/26;
      p(103+94*t,0,3,4,3,92*(1-t),blackSails?(i%4?'#263444':'#415359'):i===0?'#6c1930':i%4?'#a72735':'#c73139');
    }
  });
  const cross=group(mast);
  for(const [key,points] of Object.entries(ropes)){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    (posts[key]||cross).add(new T.LineSegments(geo,new T.LineBasicMaterial({color:0x38232a})));
  }
  const falls={};
  for(const [id,x] of [['main',-41],['fore',72]]){
    const pivot=group(mast);pivot.position.set(x,-18,0);pivot.add(posts[id]);posts[id].position.sub(pivot.position);
    falls[id]={pivot,body:{angle:0,velocity:0,fallen:false,impacts:0}};
  }
  const door=group(body);door.position.set(-91,-18,-8);door.name='Enemy captain door';
  batch(door,p=>{p(0,8,0,1.5,16,21,oak);for(const y of [2,18])p(1,8,y,1,15,1,brass);p(2,13,9,2,2,2,brass);});
  const shipAnchor=group(body);shipAnchor.name='Single enemy anchor';
  batch(shipAnchor,p=>{p.line([132,48,-13],[132,48,-48],2,black);p.line([123,48,-40],[132,48,-48],3,black);p.line([141,48,-40],[132,48,-48],3,black);p(132,48,-21,17,3,3,oak);});
  const cabinLight=new T.PointLight(0xffce91,0,160,2);cabinLight.position.set(-124,4,0);const enemyLamps=new T.Group();body.add(enemyLamps);
  const lampMat=new T.MeshBasicMaterial({color:'#ffcb78'});
  for(const x of [-124,100])for(const z of [-30,30]){const lantern=new T.Mesh(new T.BoxGeometry(4,7,4),lampMat);lantern.position.set(x,-3,z);enemyLamps.add(lantern);const pool=new T.Mesh(new T.PlaneGeometry(32,18),new T.MeshBasicMaterial({color:'#ffbc63',transparent:true,opacity:.18,depthWrite:false}));pool.rotation.x=-Math.PI/2;pool.position.set(x,-17,z*.7);enemyLamps.add(pool);}
  cabinLight.userData.lamps=enemyLamps;
  const originals=Array.from({length:hull.count},(_,i)=>{const m=new T.Matrix4();hull.getMatrixAt(i,m);return m});
  // Identify the dark bore by its actual instance. Its outer face, not
  // the centre of the decorative frame, is the launch anchor.
  const barrels={};
  for(const gun of DeckGuns.ship){
    const tip=DeckGuns.enemyMuzzle(gun);
    const part=(z,d)=>originals.findIndex(({elements:e})=>
      e[12]===tip.x&&e[13]===tip.y&&e[14]===z&&e[10]===d);
    const index=part(tip.z-gun.side,2);
    if(index<0)throw Error('Missing bore '+gun.key);
    barrels[gun.key]={index,gun,tip,tube:gun.deck?-1:part(gun.side*38,24)};
  }
  const bore=new T.Matrix4(),muzzlePoint=new T.Vector3(),boreAxis=new T.Vector3();
  function muzzle(gun,s){
    const {index}=barrels[gun.key];
    hull.getMatrixAt(index,bore);bore.premultiply(hull.matrixWorld);
    muzzlePoint.set(0,0,gun.side*.5).applyMatrix4(bore);
    boreAxis.set(0,0,gun.side).transformDirection(bore);
    const p=DeckTactics.offset(s,muzzlePoint.x-310,muzzlePoint.z),a=s.heading*rad;
    return {...p,y:muzzlePoint.y,axis:{north:boreAxis.x*cos(a)-boreAxis.z*sin(a),
      east:boreAxis.x*sin(a)+boreAxis.z*cos(a),y:boreAxis.y}};
  }
  // The two exposed pursuit guns pivot on deck. Transform both the tube
  // and the bore about the same trunnion, preserving all eight ports.
  function train(gun,aim,amount){
    const {index,tube,tip}=barrels[gun.key];
    if(tube<0||gun.deck)return;
    const joint=new T.Vector3(tip.x,tip.y,tip.z-gun.side*12);
    const forward=new T.Vector3(0,0,gun.side),goal=joint.clone();
    goal.z+=gun.side*6*amount;goal.y+=4*amount;
    const dir=hull.worldToLocal(aim.clone()).sub(goal).normalize();
    const q=new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(forward,dir),amount);
    const swivel=new T.Matrix4().makeRotationFromQuaternion(q).setPosition(goal)
      .multiply(new T.Matrix4().makeTranslation(-joint.x,-joint.y,-joint.z));
    for(const i of [index,tube])hull.setMatrixAt(i,new T.Matrix4().multiplyMatrices(swivel,originals[i]));
    hull.instanceMatrix.needsUpdate=true;
  }
  const floor=x=>x<-100?8:x<-82?-18+26*(-82-x)/18:-18;const people=Array.from({length:8},(_,i)=>{const m=DeckPerson(body,[4,1,13,2,8,11,14,5][i]);m.sword=group(m.parts.armR);batch(m.sword,p=>{p(0,3,-5,2,10,2,'#705135');p(0,11,-5,2,12,1,'#d2d5c6');});return m;});
  function crewDraw(actors,time,side=1,tied=false){for(let i=0;i<people.length;i++){const m=people[i],a=actors?.[i];m.root.visible=!a?.dead;const moving=!!a?.moving,step=moving?Math.sin(time*10+i)*.55:0;const x=a?.x??(-100+(i%4)*62),z=a?.z??(i<4?-22:22);m.root.position.set(x,floor(x),z);m.shadow.lift=x<-100?1.86:.68;m.shadow.slope.set(x>=-100&&x<-82?-26/18:0,0);m.shadow.bounds.set(-153-x,155-x,-beam(x)-z,beam(x)-z);m.sword.visible=tied;m.root.rotation.x=0;m.root.rotation.y=a?.heading??(z>0?0:Math.PI);for(const p of Object.values(m.parts))p.rotation.set(0,0,0);m.parts.legL.rotation.x=step;m.parts.legR.rotation.x=-step;m.parts.armL.rotation.x=-step*.7;m.parts.armR.rotation.x=step*.7;if(!moving&&['patch','pump'].includes(a?.node)){
      const swing=Math.sin(time*(a.node==='patch'?10:6)+i);
      m.root.rotation.x=.24+.13*swing;
      m.parts.armR.rotation.x=-1.05+swing*.84;
      m.parts.armL.rotation.x=a.node==='pump'?m.parts.armR.rotation.x:-.85;
    }else if(tied||['repair','fire','attack'].includes(a?.node)){m.parts.armR.rotation.x=-.8+Math.sin(time*7+i)*.4;m.parts.armL.rotation.x=-.5;}}}
  return {body,mast,flags,yards,panels,posts,stubs,cross,tiller,falls,hull,originals,barrels,muzzle,train,cabinLight,shipAnchor,door,people,crewDraw,floor};
}
function create(scene,world,sailors){
  const anchor=group(scene),boat=brig(anchor);
  anchor.name='赤隼号';anchor.visible=false;
  const ordnance=DeckSalvo.effects(scene,'Duel cannonballs');
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),2500);
  mesh.frustumCulled=false;mesh.visible=false;mesh.name='Duel effects';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
  const stamp=new T.Object3D(),ink=new T.Color(),v=new T.Vector3(),b=new T.Vector3();
  const forward=new T.Vector3(0,0,1),inverse=new T.Matrix4();
  let n=0;
  function emit(color){
    if(n>=mesh.instanceMatrix.count)return;
    stamp.updateMatrix();mesh.setMatrixAt(n,stamp.matrix);
    mesh.setColorAt(n++,ink.set(color));
  }
  function box(x,y,z,w,h,d,c,a=0,yaw=0,r=0){
    if(min(w,h,d)<.1)return;
    stamp.position.set(x,y,z);stamp.scale.set(w,h,d);stamp.rotation.set(a,yaw,r);emit(c);
  }
  function bar(a,b,width,height,c){
    stamp.position.copy(a).lerp(b,.5);
    stamp.scale.set(width,height,a.distanceTo(b));
    stamp.quaternion.setFromUnitVectors(forward,v.copy(b).sub(a).normalize());emit(c);
  }
  function clouds(d,s){
    for(const q of d.shots)ordnance.flight(s,q);
    for(const e of d.effects){
      if(e.kind==='splash'){ordnance.hitWater(s,e,e.age,e.seed,e.ammo);continue;}
      const p=local(s,e),u=e.age/1.07;
      if(u<.36){
        // Hot timber splinters radiate from the exact last point of the
        // ballistic arc. Only a missed shot throws up a water column.
        const k=1-u/.36;
        const core=e.ammo==='chain'?0xc1ffff:0xffed92;
        box(310+p.x,e.y,p.z,25*k,32*k,25*k,core,u,u);
        for(let j=0;j<9;j++){
          const t=2*PI*j/9+e.seed,reach=16+110*u;
          box(310+p.x+cos(t)*reach,e.y+sin(t)*reach,p.z+sin(t*4)*reach*.6,
            23*k,3.5*k,3.5*k,j%3?core:0xff812b,0,0,t);
        }
      }
      for(let j=0;j<25;j++){
        const t=j*2.4+e.seed,k=1-u,r=5+u*(30+j%7*5);
        const y=4*u*k*(24+j%7*8);
        const size=12*k;
        const c=u<.18?(j%3?0xff9723:0xfff4b0):
          j%3?0x6f5551:j%2?0x3c2629:0xac997e;
        box(310+p.x+r*cos(t),e.y+y,p.z+r*sin(t),size,size,size,c,j,t,u);
      }
    }
  }
  const lineStart=new T.Vector3(),lineEnd=new T.Vector3();
  const blue=sailors.map(()=>new T.Vector3());
  const speechHeads=new Map();
  function boarding(d,s,crew,tasks){
    const tied=d.melee||d.phase==='grapple';
    const time=s.time,side=d.side;
    const from=(x,z,y=2)=>new T.Vector3(x,y,z).applyMatrix4(world.root.matrixWorld);
    const onBrig=(x,z,y=-18)=>new T.Vector3(x,y,z).applyMatrix4(boat.body.matrixWorld);
    if(tied){
      inverse.copy(world.root.matrixWorld).invert();
      for(const x of [-105,99]){
        const a=from(310+x,side*53,11),end=onBrig(x,-side*32,-11);
        const z=a.clone().lerp(end,min(1,d.grapple*3.2));
        bar(a,z,2.5,2.5,0x613721);box(z.x,z.y,z.z,6,6,6,0x333544);
      }
      const stride=min(1,max(0,(d.grapple-.28)/.72));
      for(const x of [-68,-8,47]){
        const a=from(310+x,side*38,11),end=onBrig(x,-side*21,-10);
        const tip=a.clone().lerp(end,stride);
        if(stride<.02)continue;
        bar(a,tip,22,3,0x613924);
        for(let j=0;j<10;j++){
          lineStart.lerpVectors(a,tip,j/10);lineEnd.lerpVectors(a,tip,(j+.93)/10);
          lineStart.y+=2;lineEnd.y+=2;bar(lineStart,lineEnd,21,2,j%2?0xb97945:0xd29556);
        }
      }
    }
    // Animate the actual crew meshes across the planks. Their physical
    // posts remain reserved for a retreat, casualty or emergency recall.
    if(d.melee){
      const m=d.melee;
      for(let i=0;i<crew.length;i++){
        const c=crew[i],sailor=sailors[i],job=tasks[i];
        if(!job.working||job.kind!=='boarding'||!sailor.root.visible)continue;
        const file=i<6?i:i-2;
        const x=[-68,-68,-8,-8,47,47][file%6]+(file<6?0:file<12?18:file===12?-11:99);
        const t=clamp01((d.lockTime-3.4-file*.14)/2.2);
        const z=(i%2?20:31)+(100-m.red)*.17-(file>5?6:0);
        const a=from(c.x,c.z,0),q=onBrig(x+(i%2?7:-6),side*(z-45),-18);
        const p=blue[i].lerpVectors(a,q,t);
        p.y+=sin(t*PI)*14+abs(sin(time*8+i))*1.9;
        sailor.root.position.copy(p).applyMatrix4(inverse);
        sailor.root.rotation.y=side>0?0:PI;
        sailor.parts.armR.rotation.x=-1.35-.9*sin(time*8+i);
        // DeckCrewPresence renders the single wrist-bound weapon.
      }
    }
    for(let i=0;i<(d.foe.crew?.length||6);i++){
      const actor=d.foe.crew?.[i];if(actor?.dead)continue;
      const row=i%2;
      const x=tied?[-68,-68,-8,-8,47,47][i%6]+(row?8:-6):actor?.x??-102+i*42;
      const retreat=d.melee?(100-d.melee.red)*.17:0;
      const z=tied?side*(row?4:15)+side*retreat:actor?.z??(row?26:-26);
      const p=onBrig(x,z,boat.floor(x)+(actor?.moving||tied?abs(sin(time*7+i))*1.3:0));
      const {x:u,y,z:v}=p;
      speechHeads.set(i,{head:new T.Vector3(u,y+24,v),samples:[new T.Vector3(u,y+19,v),new T.Vector3(u-3,y+16,v),new T.Vector3(u+3,y+16,v)]});

    }
  }
  const clamp01=x=>max(0,min(1,x));
  let lastTime=0,lastFoe=null,scarCount=-1,lastScar=null;
  const rudderPhysics=DeckPhysics.create();
  function draw(d,s,mode,crew,tasks){
    ordnance.begin();
    n=0;speechHeads.clear();mesh.visible=false;anchor.visible=d.active&&mode==='ship';
    if(!anchor.visible)return;
    const f=d.foe,r=(f.heading-s.heading)*rad,t=s.time;
    const dt=Math.max(0,Math.min(.13,t-lastTime));lastTime=t;
    if(lastFoe!==f){lastFoe=f;scarCount=-1;Object.assign(rudderPhysics,DeckPhysics.create());for(const fall of Object.values(boat.falls))Object.assign(fall.body,DeckPhysics.create())}
    if(scarCount!==(f.scars?.length||0)||lastScar!==f.scars?.at(-1)){
      lastScar=f.scars?.at(-1);
      scarCount=f.scars?.length||0;
      for(let i=0;i<boat.originals.length;i++){
        const m=boat.originals[i],x=m.elements[12],y=m.elements[13],z=m.elements[14];
        const out=m.clone();
        // Each plank instance spans the full beam. Cut the struck side
        // only, keeping the far side intact unless both sides are open.
        if(y<=-24&&z===0){
          const holes=f.scars.filter(hit=>Math.abs(x-hit.x)<15&&Math.abs(y-hit.y)<10);
          const port=holes.some(h=>h.z<0),starboard=holes.some(h=>h.z>0);
          if(port||starboard){
            out.elements[14]+=(Number(port)-Number(starboard))*m.elements[10]*.18;
            out.elements[10]*=1-(Number(port)+Number(starboard))*.36;
          }
        }
        boat.hull.setMatrixAt(i,out);
      }boat.hull.instanceMatrix.needsUpdate=true;
    }
    const sink=f.flood.sink;
    anchor.position.set(310+d.x,0,d.z);anchor.rotation.y=-r;
    boat.pose=f.pose||DeckVesselPose(s,f,boat.pose,dt);
    const {roll,pitch,heave}=boat.pose;
    // Rotate around the water solver's (0,-50,0) pivot.
    boat.body.rotation.set(roll+(f.flash||0)*.09*sin(35*t),0,pitch);
    boat.body.position.set(-50*sin(pitch),heave+50*(cos(roll)*cos(pitch)-1),50*sin(roll)*cos(pitch));
    boat.cabinLight.intensity=(1-(s.daylight??1))*5;boat.cabinLight.userData.lamps.visible=(s.daylight??1)<.4;
    boat.mast.visible=!d.melee;
    for(const id of ['main','fore']){
      const fall=boat.falls[id];DeckPhysics.step(fall.body,f.gear[id].hp,f.gear[id].progress,dt);
      fall.pivot.rotation.z=-fall.body.angle;boat.posts[id].visible=true;
      boat.stubs[id].visible=f.gear[id].hp===0;
    }
    boat.cross.visible=f.gear.fore.hp>0&&f.gear.main.hp>0;
    DeckPhysics.step(rudderPhysics,f.gear.rudder.hp,f.gear.rudder.progress,dt);
    boat.tiller.visible=true;boat.tiller.rotation.y=-f.rate*.04;
    boat.tiller.rotation.z=rudderPhysics.angle*.65;boat.tiller.position.y=-rudderPhysics.angle*9;
    for(const [i,y] of boat.yards.entries()){
      y.rotation.y=.875-clamp01(.5+DeckWind.delta(s.wind?.world??225,f.heading+180)/180)*1.75;
      const condition=f.gear[i<2?'main':'fore'].hp/100;
      boat.panels[i].trim(s,.53+.47*condition);
      y.rotation.x=(1-condition)*(i%2?.28:-.2);
    }
    for(const flag of boat.flags)flag.rotation.y=sin(t*4)*.17;
    anchor.updateMatrixWorld(true);
    const muzzleWorld={};
    for(const gun of DeckGuns.ship){
      const m=boat.muzzle(gun,s),p=local(f,m);
      muzzleWorld[gun.key]={...m,fore:p.x,beam:p.z};
    }
    Object.defineProperty(f,'renderMuzzles',{value:muzzleWorld,writable:true,configurable:true,enumerable:false});
    for(const scar of f.scars||[]){
      if(scar.age>8)continue;
      for(let j=0;j<6;j++){
        const age=scar.age,p=b.set(scar.x+sin(j*7)*age*12,Math.max(-72,scar.y+age*16-age*age*30),scar.z+cos(j*7)*age*18).applyMatrix4(boat.body.matrixWorld);
        box(p.x,p.y,p.z,8,3,3,j%2?0x9b613d:0xe4b27a,age+j,age*.8,j);
      }
    }
    boat.crewDraw(f.crew,t,d.side,!!d.melee);if(sink<.92)boarding(d,s,crew,tasks);else for(const p of boat.people)p.root.visible=false;
    for(let j=0;j<f.fire;j++){
      const v=b.set(f.fires[j].x,-17,f.fires[j].z).applyMatrix4(boat.body.matrixWorld);
      for(let i=0;i<30;i++){
        const u=(t*.76+i*.43)%1,w=(1-u)*15+4;
        const c=u<.18?0xffeb6e:u<.34?0xff6215:u<.55?0x5c3c39:0x4b4144;
        box(v.x+cos(i*4)*12-u*27,v.y+u*95,v.z+sin(i)*9,w,w*1.36,w,c,i,u,i+u);
      }
    }
    clouds(d,s);ordnance.end();
    mesh.count=n;mesh.visible=!!n;
    if(n){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
  }
  return {draw,anchor,speechHeads,boat};
}
return {create,brig};
})();
