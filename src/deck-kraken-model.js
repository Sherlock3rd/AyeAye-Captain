/* Sea monster in ship coordinates. All tentacle segments, suckers and strike
 * positions share one moving spine. No camera-facing damage impostors. */
const DeckKrakenModel=(()=>{
'use strict';
const T=THREE,V=T.Vector3,{PI,cos,sin,abs,min,max,sqrt}=Math;
const tau=2*PI,clamp=t=>max(0,min(1,t)),ease=t=>(t=clamp(t),t*t*(3-2*t));
const color=n=>new T.Color(n);
function mesh(parent,geo,mat,x=0,y=0,z=0){
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;
}

function skin(){return new T.MeshStandardMaterial({vertexColors:true,roughness:.37,metalness:.05,side:T.DoubleSide});}
// Only the arms breach the surface. The mantle is a refracted shadow in
// deck-sea, even while the two halves of the victim are pulled apart.
const segments=48,sides=18;
const grape=color(0x231e3c),plum=color(0x854966),body=color(0x252046),glow=color(0x1b8ea3);
const belly=color(0xbc625b),lip=color(0xffbe80);
function arm(parent,id){
 const geo=new T.BufferGeometry(),size=(segments+1)*sides;
 const coords=new T.BufferAttribute(new Float32Array(size*3),3).setUsage(T.DynamicDrawUsage);
 const normals=new T.BufferAttribute(new Float32Array(size*3),3).setUsage(T.DynamicDrawUsage);
 const tint=new Float32Array(size*3),indices=[],ink=color(0);
 const radial=[];
 for(let j=0;j<sides;j++)radial.push([cos(tau*j/sides),sin(tau*j/sides)]);
 for(let i=0;i<=segments;i++)for(let j=0;j<sides;j++){
  const k=i*sides+j,n=i*sides+(j+1)%sides,[c,d]=radial[j];
  if(i<segments)indices.push(k,n,k+sides,n,n+sides,k+sides);
  const ripple=sin(i*.68+d*1.64+id+sin(i*.37+id+d*2)),scale=sin(11*i+id*7)*cos(4*j+i*3);
  ink.copy(grape).lerp(plum,.36+.15*ripple+.13*scale).lerp(body,clamp(-c));
  ink.lerp(glow,ease((ripple-.66)*3)*(.66+.16*scale));
  if(scale>.72)ink.lerp(glow,.33);
  ink.lerp(belly,ease((c-.37)*2.2)).lerp(lip,ease((c-.96)*25)*.43);
  ink.toArray(tint,k*3);
 }
 geo.setIndex(indices);geo.setAttribute('position',coords);geo.setAttribute('normal',normals);
 geo.setAttribute('color',new T.BufferAttribute(tint,3));
 const limb=mesh(parent,geo,skin());limb.frustumCulled=false;
 limb.name='Kraken · arm '+(id+1);limb.userData.arm=id;
 const points=Array.from({length:9},()=>new V()),curve=new T.CatmullRomCurve3(points);
 const spine=Array.from({length:segments+1},()=>new V());
 const f=new V(),g=new V(),u=new V(),v=new V(),n=new V(),p=new V(),m=new T.Matrix4();
 function shape(cups,discs,pulse,hit,slam,pierce){
  for(let i=0;i<=segments;i++)curve.getPoint(i/segments,spine[i]);
  // Parallel transport a normal so the ribbons of suckers stay attached
  // through a grip, without the flips of an up-vector based sweep.
  u.set(sin(id*3)*.48,0,1).normalize();
  for(let i=0;i<=segments;i++){
   const t=i/segments;
   const r=.66+34*max(0,1-t**1.44)**.83*(1+.031*sin(t*61))
    +slam*10*ease((t-.71)/.23)*(1-ease((t-.94)/.06));
   const center=spine[i];
   f.subVectors(spine[min(i+1,segments)],spine[max(0,i-1)]).normalize();
   v.crossVectors(f,u).normalize();u.crossVectors(v,f).normalize();
   for(let j=0;j<sides;j++){
    const k=i*sides+j,[c,d]=radial[j];
    n.copy(u).multiplyScalar(c).addScaledVector(v,d);
    p.copy(center).addScaledVector(n,r);
    coords.setXYZ(k,p.x,p.y,p.z);
    n.addScaledVector(f,t*.17).normalize();normals.setXYZ(k,n.x,n.y,n.z);
   }
   if(i%2===0&&i>=6&&i<segments-1)for(const sign of [-1,1]){
    const a=sign*.41;
    n.copy(u).multiplyScalar(cos(a)).addScaledVector(v,sin(a));
    g.crossVectors(n,f).normalize();
    p.copy(center).addScaledVector(n,r*.995);
    const width=min(r*.253,center.distanceTo(spine[i+1])*.78);
    m.makeBasis(f,g,n).scale(n.set(width,width,width)).setPosition(p);
    cups.setMatrixAt(cups.count++,m);discs.setMatrixAt(discs.count++,m);
   }
  }
  coords.needsUpdate=normals.needsUpdate=true;geo.computeBoundingSphere();
  limb.material.emissive.set(hit?0xffaf69:pierce?0xcf116e:0xff470d);
  limb.material.emissiveIntensity=hit?hit:Math.max(0,pulse)*.58;
 }
 return {limb,points,shape};
}
/* Snapshot the actual vessel only once at the first hoist frame. Partition
 * batches at their world-space centres, including the current crew and scars.
 * GPU instance buffers are ours; geometry and materials belong to the ship. */
function fracture(parent,source){
 const parts=[-1,1].map(sign=>{const g=new T.Group();g.name=sign>0?'Broken prow':'Broken stern';parent.add(g);return g;});
 const inv=parent.matrixWorld.clone().invert(),mat=new T.Matrix4(),tmp=new T.Matrix4(),pt=new V(),c=new T.Color();
 source.updateWorldMatrix(true,true);
 source.traverseVisible(o=>{
  if(!o.isMesh||o.material?.visible===false||o.material?.opacity===0)return;
  mat.multiplyMatrices(inv,o.matrixWorld);
  if(o.isInstancedMesh){
   const groups=[[],[]];
   for(let i=0;i<o.count;i++){
    o.getMatrixAt(i,tmp);tmp.premultiply(mat);
    groups[+(tmp.elements[12]>0)].push(i);
   }
   groups.forEach((list,j)=>{
    if(!list.length)return;
    const batch=new T.InstancedMesh(o.geometry,o.material,list.length);
    list.forEach((index,k)=>{
     o.getMatrixAt(index,tmp);batch.setMatrixAt(k,tmp.premultiply(mat));
     if(o.instanceColor){o.getColorAt(index,c);batch.setColorAt(k,c);}
    });
    batch.frustumCulled=false;parts[j].add(batch);
   });
  }else{
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
   const side=+(o.geometry.boundingBox.getCenter(pt).applyMatrix4(mat).x>0);
   const piece=new T.Mesh(o.geometry,o.material);piece.matrixAutoUpdate=false;piece.matrix.copy(mat);
   parts[side].add(piece);
  }
 });
 source.visible=false;
 function release(){
  source.visible=true;
  for(const p of parts){
   p.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
   parent.remove(p);
  }
 }
 return {parts,release,source};
}
function create({scene,world,kraken,motion}){
 const k=kraken.state,s=motion.state,base=new T.Group();
 base.name='Kraken · maelstrom';base.visible=false;scene.add(base);
 const arms=Array.from({length:8},(_,id)=>arm(base,id));
 const cups=new T.InstancedMesh(new T.TorusGeometry(.82,.25,6,12),
  new T.MeshStandardMaterial({color:0xffb372,roughness:.39}),384);
 const discs=new T.InstancedMesh(new T.CircleGeometry(.81,12),
  new T.MeshStandardMaterial({color:0x7b2642,side:T.DoubleSide}),384);
 for(const m of [cups,discs]){base.add(m);m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);}
 const toLair=new T.Matrix4();
 const fx=DeckSalvo.effects(scene,'Tentacle spray',2304);
 const spray=new V(),hitPoint=new V(),grip=new V(),zero=new V(),splashLevel=(x,z)=>DeckWaves.surface(s,x,z);
 const wood=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial(),70),stamp=new T.Object3D();
 for(let i=0;i<wood.count;i++)wood.setColorAt(i,color([0x63351f,0xae7646,0xecba71,0x331c19][i%4]));
 base.add(wood);wood.frustumCulled=false;
 let hull=null;
 function release(){if(hull)hull.release();hull=null;}
 function foam(x,z,r,time,id){
  for(let i=0;i<14;i++){
   const a=id+i*tau/14+time*1.12,w=r+4*cos(i*3+id+time*5);
   spray.set(x+w*cos(a),0,z+w*sin(a)).applyMatrix4(base.matrixWorld);
   const px=spray.x,pz=spray.z,y=splashLevel(px,pz);
   fx.oval(px,y+1.3,pz,4+2*cos(i+id+time*7),r*.49,3,i%3?0xb7f4ee:0xf3ffff,
    -sin(a-base.rotation.y),0,cos(a-base.rotation.y));
   if(i%3===1)fx.puff(px,y+2,pz,r*.76,r*.48,0xcefaff,.5);
  }
 }
 function splash(x,z,t,id,size){
  if(t<0||t>1.07)return;
  spray.set(x,0,z).applyMatrix4(base.matrixWorld);fx.splash(spray.x,spray.z,t,id,splashLevel,'solid',size);
 }
 function fragments(t,split){
  wood.visible=t>=0&&t<2.12;
  if(!wood.visible)return;
  for(let i=0;i<wood.count;i++){
   const x=sin(i*4.76),z=cos(i*2.28),age=max(0,t-(i%4)*.031),v=i%19;
   stamp.position.set(x*(8+age*214),135+(i%11)*7+(72+v*9)*age-226*age*age,z*(46+age*117));
   stamp.rotation.set(age*v,age*(i%7),i*3+age*4);
   stamp.scale.set(7+(i%7)*4,2.5,3+(i%4));stamp.updateMatrix();wood.setMatrixAt(i,stamp.matrix);
  }
  wood.instanceMatrix.needsUpdate=true;
  for(let j=0;j<16;j++){
   const a=j*3.2;
   spray.set(cos(a)*split*41,158+sin(a)*26+t*24,sin(a)*57).applyMatrix4(base.matrixWorld);
   fx.puff(spray.x,spray.y,spray.z,32+t*63,42+t*87,j%3?0xffe5b9:0x654553,.85*clamp(1-t/.76));
  }
 }
 function impact(a,age,pierce){
  if(age<0||age>=.86)return;
  const {x,y,z}=hitPoint,fade=1-age/.86;
  if(pierce){
   // The tip vanishes below the surface. A rising jet marks the point of
   // entry, just outside the opening, even when the wave covers the hull.
   splash(x,z+a.side*28,age,a.wave,1.6);
  }else{
   // Splinters spray outwards from the plank instead of the waterline.
   for(let i=0;i<23;i++){
    const angle=i*2.4+a.wave,r=4+age*(66+i%6*23);
    const h=age*(84+i%8*19)-age*age*238;
    if(h<0)continue;
    spray.set(x+r*cos(angle),y+h+4,z+r*sin(angle)).applyMatrix4(base.matrixWorld);
    fx.oval(spray.x,spray.y,spray.z,3*fade,(7+i%4*3)*fade,3*fade,i%3?0xc88950:0xffdf97,
     cos(angle),sin(angle+age*15),sin(angle));
   }
   spray.set(x,y+12,z).applyMatrix4(base.matrixWorld);
   fx.puff(spray.x,spray.y+age*36,spray.z,82+age*98,47+age*88,0xffdc9c,fade*.88);
  }
 }
 function swing(a,target,p,age,weight,pierce,intercepted){
  const {x,z,side}=a;
  hitPoint.set(310+target.x,target.y,target.z).applyMatrix4(world.root.matrixWorld).applyMatrix4(toLair);
  const h=hitPoint,dx=h.x-x;
  // Wind up, accelerate into contact, then pull free. Keep the root and
  // the exposed target at p[2] fixed throughout both kinds of attack.
  const wind=span=>1-clamp(1+age/span)**2;
  const back=wind(pierce?.48:.56);
  const wave=sin(k.elapsed*3.4+a.wave)*back;
  const place=(i,x,y,z)=>p[i].lerp(grip.set(x,y,z),weight);
  if(pierce){
   // Coil outboard and drive the last section straight through the side.
   const inboard=20*ease(age/.11)*(1-ease((age-.16)/.21));
   const tip=h.z+side*(111*back-inboard);
   place(3,x+.07*dx,71+24*back,z+side*(27+32*back));
   place(4,x+.31*dx,65+23*back,z+side*(34+65*back));
   place(5,x+.71*dx,h.y+77+30*back,z+side*(4+65*back));
   place(6,h.x,h.y+17+35*back,tip+side*94);
   place(7,h.x,h.y+36*back,tip+side*45);
   place(8,h.x,h.y+39*back+7*wave,tip);
  }else{
   // Lift the heavy pad clear of the rail. At impact the final section
   // is vertical, with its tip on the deck even while the vessel rolls.
   // Drive from the shoulder. The tip trails the bend, then the pad
   // compresses against the wood and recoils before withdrawing.
   const shoulder=wind(.91),elbow=wind(.74),pad=wind(.59);
   const recoil=age>0?sin(PI*clamp(age/.28)):0;
   const top=h.y+back*185+wave*12+recoil*9;
   place(3,x+.13*dx,93+23*shoulder,z+side*(13+shoulder*14));
   place(4,x+.37*dx,137+51*shoulder,z-side*(22-shoulder*25));
   place(5,x+.76*dx,h.y+143+85*elbow-11*recoil,h.z+side*(99+elbow*28));
   place(6,h.x,h.y+97+149*pad-9*recoil,h.z+side*(29+25*elbow+10*recoil));
   place(7,h.x,h.y+47+182*pad,h.z+side*(6*back+15*recoil));
   place(8,h.x,top,h.z+side*(back*14+wave*7));
  }
  if(!intercepted)impact(a,age,pierce);
 }
 function poseArm(a,up,tearTime,grab,finish){
  const limb=arms[a.id],p=limb.points,side=a.side,x=a.x,z=a.z;
  const since=a.sunkAt===null?-1:k.elapsed-a.sunkElapsed;
  const t=a.sunkElapsed??k.elapsed,w=t*1.84+a.wave;
  const fall=since<0?0:ease(since/1.52);
  const alive=up>0&&fall<1&&tearTime<2.94;
  limb.limb.visible=alive;
  if(!alive)return;
  const blink=clamp(1-(k.clock-a.lastHit+(k.phase==='fight'?0:k.time))*4.2),lean=x>=0?-1:1;
  const target=a.swing||a.lastSwing;
  const elapsed=target?(a.sunkAt??k.clock)-target.at:-20,pierce=target?.kind==='pierce';
  const at=Math.abs(elapsed)<1e-8?0:elapsed;
  const charge=ease((at+DeckKraken.telegraph)/2.4);
  const strike=charge*(1-ease((at-.15)/.8));
  const curl=sin(.81*t+1.93*a.id),sway=sin(w*.64+a.id*2);
  const dx=sin(w)*25,reach=24+cos(w)*18,shrug=sin(w*.75)*23+blink*17+17*cos(a.id*2.7);
  const twist=lean*(a.id%3===0?1:-1)*sway*38,fan=side*(.85+.32*curl);
  const scale=k.scripted?.87:1;
  p[0].set(x+lean*41,-159,z+side*33);
  p[1].set(x-dx*.37,-69,z);
  p[2].set(x,18,z);
  p[3].set(x+dx*.88,74+shrug*.41,z+side*reach*.71);
  p[4].set(x+dx+lean*14+twist*.4,120+shrug,z+side*reach*.34);
  p[5].set(x+dx+lean*27+twist*.71,149+shrug,z-fan*33);
  p[6].set(x+dx*.67+lean*45+twist,133+shrug+24*curl,z-fan*81);
  p[7].set(x+lean*49+twist*.85,87+shrug+20*curl,z-fan*80);
  p[8].set(x+lean*30+twist*.48,99+shrug+9*sway,z-fan*43);
  if(k.scripted)for(let j=3;j<p.length;j++)p[j].y*=scale;
  if(strike>0)swing(a,target,p,at,strike,pierce,since>=0);
  if(finish&&hull&&since<0){
   const sign=x<0||x===0&&side<0?-1:1,part=hull.parts[+(sign>0)];
   // The grip follows the corresponding broken half, including its roll.
   // The two lowest joints stay in the sea as the upper ones uncurl.
   const width=k.scripted?46:73,top=a.id%2===0?22:-15,span=sign*(36+abs(x)*.49);
   const arc=[
    [span+sign*15,-60,side*(width+20)],[span,top-7,side*(width+8)],
    [span+lean*26,top+43,side*(width-19)],[span+lean*33,top+50,side*5],
    [span+lean*19,top+29,-side*(width-29)],[span+lean*3,top-1,-side*(width-14)]
   ];
   const delay=.12*(1+cos(a.wave*3.2));
   for(let j=3;j<=8;j++){
    const u=(j-3)/5;
    grip.set(...arc[j-3]).applyEuler(part.rotation).add(part.position);
    const open=ease((tearTime-.54-delay-.32*u)/.77);
    grip.x+=open*(sign*(28+27*u)+twist*.52);
    grip.z+=side*open*(50+124*u);
    grip.y+=open*(42*u-18+21*curl);
    p[j].lerp(grip,grab);
   }
   p[1].lerp(grip.set(x,-79-60*ease((tearTime-1.36-delay)/.86),z),grab);
   p[2].lerp(grip.copy(p[1]).lerp(p[3],.52),grab);
  }
  for(let j=1;j<=8;j++){
   const u=j/8,q=p[j];
   q.y-=(1-up)*(135+226*min(1,2*u));
   if(since<0)continue;
   // A severed stroke starts from its actual wind-up, not an idle pose.
   // Successive joints lose tension, swing out and meet water resistance.
   const age=max(0,since-.2*u),slack=ease(age/.91);
   q.x+=slack*(u*lean*41+twist*.6);
   q.z+=(z+side*(18+u*63)-q.z)*slack;
   const y=q.y-485*age*age*(.52+u*.48);
   q.y=DeckWaves.mean+100*Math.expm1(min(0,y-DeckWaves.mean)/100)+max(0,y-DeckWaves.mean);
  }
  const pulse=a.swing&&at<0?.47+.3*charge+.22*cos(at*(7-1.8*at)):0;
  limb.shape(cups,discs,pulse,blink,pierce?0:strike,pierce);
  if(up>.54&&fall<.4&&tearTime<1.77)foam(p[2].x,p[2].z,33,t,a.wave);
  if(k.phase==='rise')splash(x,z,k.time-.3-a.id*.046,a.wave,1.6);
  if(since>=0)splash(x,z,since-.58,a.wave,1.55);
  if(tearTime>1.46)splash(x*1.42,z,tearTime-1.46-.12*(1+cos(a.wave*3.2)),a.wave,1.3);
  const age=k.clock-a.lastHit+(k.phase==='fight'?0:k.time);
  if(age>=0&&age<.57){
   const fade=1-age/.57;
   for(let j=0;j<15;j++){
    const a1=j*2.4+a.wave;
    spray.set(x+cos(a1)*(31+age*99),18+age*(75+(j%7)*22)-age*age*194,z+sin(a1)*(31+age*99)).applyMatrix4(base.matrixWorld);
    fx.oval(spray.x,spray.y,spray.z,7*fade,15*fade,7*fade,j%3?0xffdf9b:0xd45256,cos(a1),1,sin(a1));
   }
   spray.set(x,18,z).applyMatrix4(base.matrixWorld);
   fx.puff(spray.x,spray.y,spray.z,94,94,0xffd094,fade);
  }
 }
 function draw(){
  fx.begin();cups.count=discs.count=0;
  if(!kraken.active()){
   base.visible=false;release();fx.end();return;
  }
  const t=k.elapsed,stage=k.phase,progress=kraken.progress();
  const finish=stage==='lift'||stage==='tear'||stage==='lost',torn=stage==='tear'||stage==='lost';
  const tearTime=stage==='lost'?DeckKraken.tear:torn?k.time:-1;
  const rel=k.scripted?DeckTactics.local(s,k.enemy):zero;
  base.visible=true;base.position.set(310+rel.x,0,rel.z);
  base.rotation.y=k.scripted?-(k.enemy.heading-s.heading)*PI/180:0;
  base.updateMatrixWorld(true);toLair.copy(base.matrixWorld).invert();
  const grab=torn?1:finish?ease(progress*2.4):0;
  const hoist=189*(torn?1:finish?ease((progress-.22)/.78):0);
  const split=ease(tearTime/1.17);
  // Ballistic through the air. Meet the surface at 1.50 s, then
  // decelerate below the foam without stopping at the waterline.
  const fall=max(0,tearTime-.45)/1.05;
  const plunge=fall<=1?.4*fall**2:1-.6*(1-clamp((fall-1)/1.5))**2;
  const up=stage==='warning'?0:stage==='rise'?ease(progress*1.19):1;
  const source=k.scripted?k.enemy.vessel:world.root;
  if(finish&&source&&!hull)hull=fracture(base,source);
  if(hull){
   hull.source.visible=false;
   for(let j=0;j<2;j++){
    const sign=j===1?1:-1,part=hull.parts[j];
    part.visible=plunge<1;
    part.position.set(sign*split*147,hoist-plunge*656+sin(t*16)*grab*3,sign*split*28);
    part.rotation.set(sign*(.11*grab+plunge*.87),sign*(.063*grab+split*.24),sign*(-.055*grab+split*.61-plunge*1.4));
    splash(sign*189,sign*14,tearTime-1.49-j*.15,tau*j,3.65);
    splash(sign*99,sign*57,tearTime-1.83-j*.19,5*j,2.45);
    if(!torn&&progress>.23)for(let i=0;i<37;i++){
     const u=(t*1.5+i*.117)%1,x=sign*(24+(i%8)*16),z=sin(i*5.8)*42;
     spray.set(x,hoist-52-u*u*257,z).applyMatrix4(base.matrixWorld);
     if(spray.y>-69)fx.oval(spray.x,spray.y,spray.z,2.5,5+u*15,2.5,0xa8e5ec);
    }
   }
  }
  fragments(tearTime,split);
  for(const limb of arms)limb.limb.visible=false;
  for(const a of k.arms)poseArm(a,up,tearTime,grab,finish);
  for(const q of k.shots)fx.flight(s,q);
  for(const m of [cups,discs]){m.visible=m.count>0;m.instanceMatrix.needsUpdate=true;}
  fx.end();
 }
 return {base,arms,draw,get hull(){return hull;}};
}
return {create};
})();
