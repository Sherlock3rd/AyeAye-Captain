/* The Red Kite. Two masts, clinker bands, brass gun ports and a white
   chevron on red canvas distinguish her from the player's three-master. */
window.DeckRaider=(()=>{
'use strict';
const T=THREE,{batch,group}=StackShip,{local,rad}=DeckTactics;
const {sin,cos,abs,min,max,PI,round,hypot}=Math;
const paint=['#172537','#253344','#303947','#213042'];
const brass='#e3a249',black='#211d2a',oak='#8a4530',copper='#ad5438';
const beam=DeckWaterline.raiderBeam;
const paintAt=y=>y<=-72?'#602e32':y===-68||y===-24?brass:
  y===-28||y===-52?'#873034':y===-32?'#b43b30':paint[(-y/4|0)%4];
function brig(parent,blackSails=false,role='patrol',bones=false){
  const style=bones?DeckSkeletonView:null,planks=style?.paint||paintAt;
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
  const hull=batch(body,put=>{
    const p=style?style.timber(put):put;
    // In battle the keel and fittings stay fixed while the two sides
    // above the keel can be breached and patched independently.
    for(let y=-100;y<(role==='patrol'?-20:-80);y+=4){
      const a=max(0,(-y-45)/58);
      for(let x=-157;x<170;x+=6){
        const z=beam(x)-a*a*23;
        if(z<2||x<-157+a*a*45||x>170-a*a*31)continue;
        // Leave a rebate in the armed belt for the two lower barrels.
        const port=y>=-48&&y<=-40&&abs(abs(x)-82)<9;
        p(x,0,y,6,2*(port?z-7:z),4,planks(y));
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
        // A real gun deck and carriage behind the lower port. The
        // weather deck occludes this crew just like the rest of the hull.
        if(role!=='patrol'){
          p(x,m*16,-53,32,32,2,oak);
          p(x,m*31,-51,14,17,7,'#662e2b');
          p(x,m*32,-44.5,6,12,6,'#424252');
        }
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
    const stamp=bones?(logo?'skull':x>0?'fore':'aft'):logo?'chevron':'';
    panels.push(DeckSailcloth.create(yard,{width:half*2,height,style:bones?'drowned':blackSails?'black':'scarlet',stamp,seed:x*.03}));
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
    canvas(x,h-62,b,bones&&x>0?48:67,false,x<0);
    canvas(x,h-17,b*.72,38,true,false);
    for(const m of [-1,1]){
      for(let i=-2;i<3;i++)if(!bones||abs(i)===2)rope(x+i*11,-12,m*36,x,h-51,0);
      for(let j=0;j<(bones?6:11);j++){
        const a=j/12;
        rope(x-22*(1-a),-12+(h-39)*a,m*36*(1-a),x+22*(1-a),-12+(h-39)*a,m*36*(1-a));
      }
      rope(x,h-17,0,x,h-60,m*b);
    }
    const pennant=group(posts[id]);pennant.position.set(x,h-5,0);flags.push(pennant);
    batch(pennant,p=>{
      if(bones)return style.pennant(p);
      for(let i=0;i<10;i++)p(-i*4-2,sin(i*.6)*2,-5,4,2,12-i*.9,i===1?brass:'#ec3041');
    });
  }
  rope(-153,10,0,-41,158,0);rope(-41,158,0,72,126,0);rope(72,126,0,218,25,0);
  rope(-41,104,0,72,76,0);rope(72,84,0,206,18,0);
  batch(posts.fore,p=>{
    if(bones)return style.jib(p);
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
  const lampMat=new T.MeshBasicMaterial({color:bones?'#79ecc9':'#ffcb78'});
  for(const x of [-124,100])for(const z of [-30,30]){const lantern=new T.Mesh(new T.BoxGeometry(4,7,4),lampMat);lantern.position.set(x,-3,z);enemyLamps.add(lantern);const pool=new T.Mesh(new T.PlaneGeometry(32,18),new T.MeshBasicMaterial({color:'#ffbc63',transparent:true,opacity:.18,depthWrite:false}));pool.rotation.x=-Math.PI/2;pool.position.set(x,-17,z*.7);enemyLamps.add(pool);}
  cabinLight.userData.lamps=enemyLamps;
  const originals=Array.from({length:hull.count},(_,i)=>{const m=new T.Matrix4();hull.getMatrixAt(i,m);return m});
  // Identify the dark bore by its actual instance. Its outer face, not
  // the centre of the decorative frame, is the launch anchor.
  const barrels={};
  for(const gun of DeckGuns.ship){
    const tip=DeckGuns.enemyMuzzle(gun);
    const part=(z,d,y=tip.y)=>originals.findIndex(({elements:e})=>
      e[12]===tip.x&&e[13]===y&&e[14]===z&&e[10]===d);
    const index=part(tip.z-gun.side,2);
    if(index<0)throw Error('Missing bore '+gun.key);
    const tube=gun.deck?-1:part(gun.side*38,24),cart=gun.deck?-1:part(gun.side*30,17,-14.5);
    if(!gun.deck&&(tube<0||cart<0))throw Error('Missing gun carriage '+gun.key);
    barrels[gun.key]={index,gun,tip,tube,cart};
  }
  const bore=new T.Matrix4(),muzzlePoint=new T.Vector3(),boreAxis=new T.Vector3();
  function muzzle(gun,s){
    const {index}=barrels[gun.key];
    hull.getMatrixAt(index,bore);bore.premultiply(hull.matrixWorld);
    muzzlePoint.set(0,0,gun.side*.5).applyMatrix4(bore);
    boreAxis.set(0,0,gun.side).transformDirection(bore);
    const p=DeckTactics.offset(s,muzzlePoint.x-310,muzzlePoint.z),a=s.heading*rad;
    return {...p,y:muzzlePoint.y,station:barrels[gun.key].station,axis:{north:boreAxis.x*cos(a)-boreAxis.z*sin(a),
      east:boreAxis.x*sin(a)+boreAxis.z*cos(a),y:boreAxis.y}};
  }
  // Pivot at the carriage instead of pushing the pivot out over the rail
  // when the pursuit guns train forward. Only the tube and bore elevate.
  function train(gun,aim,amount){
    const {index,tube,cart,tip}=barrels[gun.key];
    if(tube<0||gun.deck)return;
    const joint=new T.Vector3(tip.x,tip.y,tip.z-gun.side*21);
    const forward=new T.Vector3(0,0,gun.side);
    const dir=hull.worldToLocal(aim.clone()).sub(joint).normalize();
    const q=new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(forward,dir),amount);
    const axis=forward.clone().applyQuaternion(q);
    barrels[gun.key].station=DeckGuns.enemyStation(gun,joint.clone().addScaledVector(axis,21),axis);
    const centre=new T.Matrix4().makeTranslation(-joint.x,-joint.y,-joint.z);
    const swivel=new T.Matrix4().makeRotationFromQuaternion(q).setPosition(joint).multiply(centre);
    const yaw=Math.atan2(gun.side*axis.x,gun.side*axis.z);
    const carriage=new T.Matrix4().makeRotationY(yaw).setPosition(joint).multiply(centre);
    hull.setMatrixAt(cart,carriage.multiply(originals[cart]));
    for(const i of [index,tube])hull.setMatrixAt(i,new T.Matrix4().multiplyMatrices(swivel,originals[i]));
    hull.instanceMatrix.needsUpdate=true;
  }
  const lights=style?.fittings(body,posts)||[];
  if(role==='wreck')for(const lamp of lights)lamp.visible=false;
  const floor=x=>x<-100?8:x<-82?-18+26*(-82-x)/18:-18;
  const people=Array.from({length:role==='wreck'?0:8},(_,i)=>{
    const m=bones?DeckPerson(body,i,style.sailor):DeckPerson(body,[4,1,13,2,8,11,14,5][i],DeckPerson.raider);
    if(bones)m.root.name='Skeleton mariner '+i;
    m.sword=group(m.parts.armR);
    batch(m.sword,p=>{p(0,3,-5,2,10,2,'#705135');p(0,11,-5,2,12,1,'#d2d5c6');});
    m.gun=group(m.root);m.gun.name='Enemy musket';
    batch(m.gun,p=>{
      p(0,2,0,3.5,12,3.1,'#994420');p(0,11,.3,2.1,13,2.1,'#784020');
      p(0,15,1.5,1.8,21,1.8,'#41424a');p(0,24.5,1.45,2.2,2.2,2.1,'#151e2a');
      for(const z of [7,14,20])p(0,z,.8,2.6,1,3,'#e8bd62');
      p(1.75,5,1,1.4,2.5,2,'#e8bd62');
    });
    m.kit=group(m.root);m.kit.name='Field dressing';
    batch(m.kit,p=>{
      p(0,-3,6,7.5,4,6,'#176657');p(0,-5.2,8,6,.7,1.5,'#fffcdf');
      p(0,-5.2,6,1.5,.7,5,'#fffcdf');p(0,-3,12,7.5,4,.85,'#d7b174');
    });
    m.wrap=group(m.root);m.wrap.name='Bandaged sailor';
    batch(m.wrap,p=>{p(0,0,15.8,9.6,8.6,2.1,'#fff0cc');p(-4,1,14,2,4,3,'#eadab9')});
    m.gun.visible=m.kit.visible=m.wrap.visible=false;
    return m;
  });
  function crewDraw(actors,time,side=1,tied=false){
    for(let i=0;i<people.length;i++){
      const m=people[i],a=actors?.[i],moving=!!a?.moving,step=moving?sin(time*10+i)*.55:0;
      const x=a?.x??(-100+(i%4)*62),z=a?.z??(i<4?-22:22),node=a?.node;
      m.root.visible=!a?.dead;
      m.root.userData.enemyHand=i;
      m.root.position.set(x,a?.deck===2?-78:a?.deck===1?-51:floor(x),z);
      m.shadow.lift=!a?.deck&&x<-100?1.86:.68;m.shadow.slope.set(!a?.deck&&x>=-100&&x<-82?-26/18:0,0);
      m.shadow.bounds.set(-153-x,155-x,-beam(x)-z,beam(x)-z);
      m.sword.visible=tied&&!a?.injured;
      m.gun.visible=node==='musket'&&!a.injured&&!tied;
      m.kit.visible=node==='medic'&&!a.injured;
      m.wrap.visible=!!a?.bandage||a?.medical>.32;
      m.root.rotation.set(0,a?.heading??(z>0?0:PI),0,'YXZ');
      for(const p of Object.values(m.parts))p.rotation.set(0,0,0);
      const {armR,armL,legL,legR}=m.parts;
      legL.rotation.x=step;legR.rotation.x=-step;armL.rotation.x=-step*.7;armR.rotation.x=step*.7;
      if(a?.injured){
        const fall=clamp01(1-a.flinch/.55),sway=.035*sin(time*3+i);
        m.root.rotation.set(0,z>0?0:PI,(1.35+sway)*fall,'YXZ');
        m.root.position.y+=3*fall;armL.rotation.x=-.9;armR.rotation.z=.74;
        legR.rotation.x=-.46;legL.rotation.x=.21;
      }else if(m.gun.visible){
        const kick=a.shotFlash/.22,ram=!moving&&a.weaponReload>1.2&&!kick;
        m.gun.position.set(3,10.7,1.2-kick*3);
        m.gun.rotation.x=moving?-.85:ram?-1.05+.11*sin(time*5):-.04-.16*kick;
        armR.rotation.x=-1.38+.3*kick;armL.rotation.x=ram?-1.2+.49*sin(time*6):-1.52;
        armL.rotation.z=.48;m.root.rotation.x=kick*-.15;
      }else if(!moving&&node==='medic'){
        const beat=sin(time*6);
        m.root.position.y-=3;m.root.rotation.x=.57+.09*beat;
        armL.rotation.x=-.76-.33*beat;armR.rotation.x=-.76+.33*beat;
        legL.rotation.x=-1.07;legR.rotation.x=.58;
      }else if(!moving&&['patch','pump','repair','fire'].includes(node)){
        const swing=sin(time*(node==='patch'?10:6)+i);
        m.root.rotation.x=.24+.13*swing;
        armR.rotation.x=-1.05+swing*.84;
        armL.rotation.x=node==='pump'?armR.rotation.x:-.85;
      }else if(!moving&&node==='attack'){
        const kick=(a.gunKick||0)/.55,aim=a.voiceStage==='aim';
        m.root.rotation.x=kick?.23-.48*kick:aim?.28:.15+.13*sin(time*3+i);
        armR.rotation.x=kick?-1.4-.54*kick:aim?-1.35:-.89+.52*sin(time*4+i);
        armL.rotation.x=kick?-1.1-.28*kick:aim?-1.24:-.72-.41*sin(time*4+i);
        if(!a.gunKey)m.root.rotation.y+=.42*sin(time*1.6+i);
      }else if(tied){
        armR.rotation.x=-.8+sin(time*7+i)*.4;armL.rotation.x=-.5;
      }
      if(!a?.injured&&a?.flinch)m.root.rotation.x-=.38*a.flinch/.55;
    }
  }
  return {body,mast,flags,yards,panels,posts,stubs,cross,tiller,falls,hull,originals,barrels,muzzle,train,cabinLight,shipAnchor,door,people,crewDraw,floor,lights,bones,planks,ribs:style?.ribs};
}
function place(anchor,boat,f,s,pose,shock=0){
  const p=local(s,f),roll=pose.roll+shock,{pitch,heave}=pose;
  anchor.position.set(310+p.x,0,p.z);anchor.rotation.y=-(f.heading-s.heading)*rad;
  // Rotate around the water solver's (0,-50,0) pivot.
  boat.body.rotation.set(roll,0,pitch);
  boat.body.position.set(-50*sin(pitch),heave+50*(cos(roll)*cos(pitch)-1),50*sin(roll)*cos(pitch));
}
function rig(boat,s,f,sink,broken){
  for(const [i,y] of boat.yards.entries()){
    const id=i<2?'main':'fore';
    const condition=broken?(broken.includes(id)?0:1):f.gear[id].hp/100;
    const wind=.875-clamp01(.5+DeckWind.delta(s.wind?.world??225,f.heading+180)/180)*1.75;
    y.rotation.y=wind*(1-sink)+sink*(i%2?.53:-.23);
    boat.panels[i].trim(s,(.53+.47*condition)*(1-sink)**2);
    y.rotation.x=(1-condition)*(1-sink)*(i%2?.28:-.2)+sink*(i%2?.63:-.38);
  }
  for(const flag of boat.flags)flag.rotation.y=sin(s.time*4)*.17*(1-sink);
}
const clamp01=x=>max(0,min(1,x));
// The sea renders at -10. Draw the actual submerged timbers first, then
// let the depth-tested surface tint them. Never modify a shared material.
function submerge(boat,under){
  if(!!boat.under===under&&boat.lastShell===boat.shell)return;
  boat.under=under;boat.lastShell=boat.shell;
  boat.body.traverse(o=>{
    if(under){
      if(o.userData.landOrder==null)o.userData.landOrder=o.renderOrder;
      o.renderOrder=-20;
    }else if(o.userData.landOrder!=null)o.renderOrder=o.userData.landOrder;
  });
}
function seabed(anchor){
  const bottom=batch(anchor,p=>{
    // The downturned bilge rests in shingle. Keep this in ocean space,
    // independent of mast hinges, wind, camera and the next opponent.
    for(let j=0;j<135;j++){
      const a=j*2.4,r=Math.sqrt((j+1)/135);
      const x=175*cos(a)*r,z=74*sin(a)*r,h=3+(j%6);
      p(x,z,-329,13+8*(j%4),11+7*(j%3),h,['#194145','#376461','#315357','#255054'][j%4]);
    }
  });
  bottom.name='Wreck seabed';bottom.renderOrder=-21;
}
// Combat slots can be reused without erasing a ship from the ocean.
// Reuse uncrewed brigs for the wrecks inside the camera frustum.
function wrecks(scene){
  const pools=[[],[]],frustum=new T.Frustum(),matrix=new T.Matrix4();
  const bounds=new T.Sphere(new T.Vector3(),310);
  return function draw(history,s,mode,camera){
    const used=[0,0];
    if(mode==='ship'&&history.length){
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      for(const record of history){
        const f=record.wreck;if(!f)continue;
        const p=local(s,f);
        bounds.center.set(310+p.x,-230,p.z);
        if(!frustum.intersectsSphere(bounds))continue;
        const bones=f.kind==='skeleton',index=Number(bones),pool=pools[index],slot=used[index]++;
        if(!pool[slot]){
          const anchor=group(scene),boat=brig(anchor,false,'wreck',bones);
          anchor.name='Enemy wreck';boat.cabinLight.userData.lamps.visible=false;seabed(anchor);
          pool.push({anchor,boat});
        }
        const {anchor,boat}=pool[slot];
        anchor.visible=true;
        // Older saves retained the mid-roll pose above the waterline.
        const pose=f.pose.heave> -180?{...f.pose,heave:-230,pitch:Math.sign(f.pose.pitch)*.05}:f.pose;
        place(anchor,boat,f,s,pose);
        DeckRaiderDamage.belt(boat,f.modules,0,boat.planks);
        submerge(boat,true);
        for(const id of ['main','fore']){
          const lost=f.broken.includes(id);
          boat.falls[id].pivot.rotation.z=lost?-1.43:id==='fore'?-1.12:-.92;
          boat.stubs[id].visible=lost;
        }
        boat.tiller.rotation.z=f.broken.includes('rudder')?.93:0;
        boat.tiller.position.y=f.broken.includes('rudder')?-12.87:0;
        boat.cross.visible=false;
        rig(boat,s,f,1,f.broken);
      }
    }
    pools.forEach((pool,k)=>{for(let i=used[k];i<pool.length;i++)pool[i].anchor.visible=false;});
  };
}
function create(scene,world,sailors){
  const anchor=group(scene),standard=brig(anchor,false,'combat');
  let boat=standard,skeleton=null;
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
  function skirmish(d,boat,time){
    const deck=(x,z,y)=>new T.Vector3(x,y,z).applyMatrix4(boat.body.matrixWorld);
    const ours=(x,z,y)=>new T.Vector3(x,y,z).applyMatrix4(world.root.matrixWorld);
    for(const a of d.foe.crew){
      if(a.dead||a.deck>0||(!a.injured&&!(a.bandage>=13)))continue;
      const y=boat.floor(a.x)+(a.injured?25:35)+1.7*sin(time*4);
      const at=deck(a.x,a.z,y);
      const tint=a.injured?(a.medical>0?0x53ffba:0xff6254):0x83fdb8;
      box(at.x,at.y,at.z,14,4,4,tint);box(at.x,at.y,at.z,4,14,4,tint);
      box(at.x,at.y,at.z,4,4,14,tint);
      if(a.medical>0){
        const u=deck(a.x,a.z,y-11);
        box(u.x,u.y,u.z,21,3.5,3.5,0x143346);
        box(u.x-10*(1-a.medical),u.y+.4,u.z+.5,20*a.medical,3.9,4,0x7fffd0);
      }
    }
    tracers(d.musketFire,ours,(x,z,y)=>deck(x,z,boat.floor(x)+y-1));
  }
  function tracers(shots,ours,deck){
    for(const q of shots||[]){
      const time=q.age,source=(q.ours?ours:deck)(q.ax,q.az,13);
      const target=(q.ours?deck:ours)(q.bx,q.bz,q.by??11);
      if(!q.hit)target.y+=22;
      const direction=target.clone().sub(source).normalize();
      source.addScaledVector(direction,24);
      if(time<.2){
        const heat=1-time/.2;
        bar(source,source.clone().addScaledVector(direction,26*heat),9*heat,8*heat,0xffae3e);
        box(source.x,source.y,source.z,12*heat,12*heat,12*heat,0xffffcd);
      }
      if(time<.3){
        const u=time/.3;
        bar(source.clone().lerp(target,Math.max(0,u-.22)),source.clone().lerp(target,u),1.65,1.65,0xffe2a5);
      }
      for(let i=0;i<8;i++){
        const u=time-i*.017;if(u<0)continue;
        const v=source.clone().addScaledVector(direction,4+u*(12+i*3));
        const size=(5+i%4*2)*sin(PI*u);
        box(v.x+sin(i*6.8)*u*19-u*16,v.y+u*(17+i*3),v.z+cos(i*4)*u*16,size,size,size,
          i%2?0xcccbc0:0xf1e2cc,i,u,i+u);
      }
    }
  }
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
      const actor=d.foe.crew?.[i];if(actor?.dead||actor?.deck>0)continue;
      const row=i%2;
      const x=tied?[-68,-68,-8,-8,47,47][i%6]+(row?8:-6):actor?.x??-102+i*42;
      const retreat=d.melee?(100-d.melee.red)*.17:0;
      const z=tied?side*(row?4:15)+side*retreat:actor?.z??(row?26:-26);
      const p=onBrig(x,z,boat.floor(x)+(actor?.moving||tied?abs(sin(time*7+i))*1.3:0));
      const {x:u,y,z:v}=p;
      speechHeads.set(i,{head:new T.Vector3(u,y+24,v),samples:[new T.Vector3(u,y+19,v),new T.Vector3(u-3,y+16,v),new T.Vector3(u+3,y+16,v)]});

    }
  }
  let lastTime=0,lastFoe=null;
  const rudderPhysics=DeckPhysics.create();
  function draw(d,s,mode,crew,tasks){
    ordnance.begin();
    n=0;speechHeads.clear();mesh.visible=false;anchor.visible=d.active&&d.result!=='sunk'&&mode==='ship';
    if(!anchor.visible)return;
    const f=d.foe,t=s.time;
    const dt=Math.max(0,Math.min(.13,t-lastTime));lastTime=t;
    if(boat.bones!==(f.kind==='skeleton')){
      boat.body.visible=false;
      boat=f.kind==='skeleton'?(skeleton??=brig(anchor,false,'combat',true)):standard;
      boat.body.visible=true;
    }
    if(lastFoe!==f){lastFoe=f;Object.assign(rudderPhysics,DeckPhysics.create());for(const fall of Object.values(boat.falls))Object.assign(fall.body,DeckPhysics.create())}
    anchor.name=f.name||'赤隼号';
    DeckRaiderDamage.belt(boat,f.modules,f.hull.revision,boat.planks);
    const sink=f.flood.sink;
    submerge(boat,sink>0);
    boat.pose=f.pose||DeckVesselPose(s,f,boat.pose,dt);
    place(anchor,boat,f,s,boat.pose,(f.flash||0)*.09*sin(35*t));
    boat.cabinLight.intensity=(1-(s.daylight??1))*5*(1-sink);boat.cabinLight.userData.lamps.visible=sink<.4&&(s.daylight??1)<.4;
    boat.mast.visible=!d.melee;
    for(const id of ['main','fore']){
      const fall=boat.falls[id];DeckPhysics.step(fall.body,f.gear[id].hp,f.gear[id].progress,dt);
      const progress=clamp01((sink-.14)/.76),collapse=progress**2*(3-2*progress);
      const tilt=f.gear[id].hp===0?1.43:id==='fore'?1.12:.92;
      fall.pivot.rotation.z=-(fall.body.angle*(1-collapse)+tilt*collapse);boat.posts[id].visible=true;
      boat.stubs[id].visible=f.gear[id].hp===0;
    }
    boat.cross.visible=sink<.2&&f.gear.fore.hp>0&&f.gear.main.hp>0;
    DeckPhysics.step(rudderPhysics,f.gear.rudder.hp,f.gear.rudder.progress,dt);
    boat.tiller.visible=true;boat.tiller.rotation.y=-f.rate*.04;
    boat.tiller.rotation.z=rudderPhysics.angle*.65;boat.tiller.position.y=-rudderPhysics.angle*9;
    rig(boat,s,f,sink);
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
    if(boat.bones){
      for(const lamp of boat.lights)lamp.visible=sink<.6;
      DeckSkeletonView.surge(boat,f,s,d.elapsed,box,bar);
    }
    DeckRaiderDamage.flood(boat,f,s,box,bar);
    if(sink>.28&&sink<1){
      const origin=local(s,f);
      for(let j=0;j<64;j++){
        const phase=(t*(.68+.07*(j%4))+j*.618)%1;
        const x=310+origin.x+cos(j*6.7)*118+phase*5,z=origin.z+sin(j*7.1)*42;
        const size=(2+3*(j%4))*sin(PI*phase)*sin(PI*(sink-.28)/.72);
        box(x,DeckWaves.surface(s,x,z)+1+phase*5,z,size,1.9,size*.82,j%3?0x88dfdc:0xdefeff,0,j*.6);
      }
    }
    boat.crewDraw(f.crew,t,d.side,!!d.melee);
    if(sink<.6){
      boarding(d,s,crew,tasks);
      if(!sink)skirmish(d,boat,t);
    }else for(const p of boat.people)p.root.visible=false;
    for(let j=0;j<f.fire;j++){
      const fire=f.fires[j],below=fire.deck>0;
      const y=below?(fire.deck===1?-50:-77):boat.floor(fire.x)+1;
      const v=b.set(fire.x,y,fire.z).applyMatrix4(boat.body.matrixWorld);
      for(let i=0;i<30;i++){
        const u=(t*.76+i*.43)%1,w=((1-u)*15+4)*(below?.48:1);
        const c=u<.18?0xffeb6e:u<.34?0xff6215:u<.55?0x5c3c39:0x4b4144;
        box(v.x+cos(i*4)*12-u*(below?5:27),v.y+u*(below?22:95),v.z+sin(i)*9,w,w*1.36,w,c,i,u,i+u);
      }
    }
    drawClouds(d,s);
  }
  function drawSupport(shots,mode){
    anchor.visible=false;speechHeads.clear();n=0;ordnance.begin();ordnance.end();
    if(mode==='ship'&&shots.length)tracers(shots,
      (x,z,y)=>new T.Vector3(x,y,z).applyMatrix4(world.root.matrixWorld),
      (x,z,y)=>new T.Vector3(x,y,z));
    updateMesh();
  }
  function drawClouds(d,s,other,rival){
    if(other){
      ordnance.begin();n=0;
      clouds(other,s);
      if(rival&&(d.musketFire.length||other.musketFire.length)){
        const at=root=>(x,z,y)=>new T.Vector3(x,y,z).applyMatrix4(root.matrixWorld);
        const blue=at(world.root),red=at(rival);
        tracers(d.musketFire,blue,red);
        tracers(other.musketFire,red,blue);
      }
    }
    clouds(d,s);ordnance.end();
    updateMesh();
  }
  function updateMesh(){
    mesh.count=n;mesh.visible=!!n;
    if(n){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
  }
  return {draw,drawClouds,drawSupport,anchor,speechHeads,get boat(){return boat}};
}
return {create,brig,wrecks};
})();
