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
function head(parent){
 const group=new T.Group();group.rotation.order='YXZ';group.name='Kraken · lantern eyes';parent.add(group);
 const sphere=new T.SphereGeometry(1,24,14),ring=new T.TorusGeometry(1,.12,8,36);
 const shell=new T.SphereGeometry(1,56,34),attr=shell.attributes.position;
 const mask=new Float32Array(attr.count*3),c=color(0),point=new V();
 const indigo=color(0x191931),velvet=color(0x694260),aqua=color(0x39bcca);
 for(let i=0;i<attr.count;i++){
  const {x,y,z}=point.fromBufferAttribute(attr,i),a=Math.atan2(x,z);
  const rib=cos(11*a+2*y),grain=cos(29*x-5*z)*sin(33*y+3*x);
  c.copy(indigo).lerp(velvet,.42+.14*grain+.21*rib+.18*y);
  c.lerp(aqua,clamp((cos(7*a+y*3+sin(9*y)*.22)-.79)*4)*ease(1.15-abs(y))*ease(y*3+.4));
  if(grain>.76&&y>-.35)c.lerp(aqua,.46);
  c.toArray(mask,3*i);
  const w=(1-y*.16)*(1+.041*rib+.013*grain);
  attr.setXYZ(i,x*w,y,z*w-.26*y-.37*y*y);
 }
 shell.setAttribute('color',new T.BufferAttribute(mask,3));shell.computeVertexNormals();
 mesh(group,shell,skin(),0,44,-19).scale.set(75,106,75);
 const iris=new T.MeshStandardMaterial({color:0xffbc46,emissive:0xf96808,emissiveIntensity:.85,roughness:.18});
 const pupil=new T.MeshStandardMaterial({color:0x130e21,roughness:.14});
 const dot=new T.MeshBasicMaterial({color:0xfffdda});
 const ridge=new T.MeshStandardMaterial({color:0x3b2446,roughness:.28});
 const trim=new T.MeshStandardMaterial({color:0xbb6061,roughness:.32});
 const accent=new T.MeshStandardMaterial({color:0x70d1c6,emissive:0x135355});
 const eyes=[],feelers=[];
 // Short paired barbels ripple below the eye ridges and merge into the water.
 // Taper the tube around its centreline rather than stretching a cone.
 function barbel(side,j){
  const outer=j/3;
  const path=new T.CatmullRomCurve3([
   new V(0,0,0),new V(side*(5+j*2),-18,12),
   new V(side*(6+j*7),-38-outer*13,24),
   new V(side*(3+j*11),-66,22-outer*9),
   new V(side*(17+j*11),-89+outer*10,38),
   new V(side*(22+j*13),-76,51)
  ]);
  const geometry=new T.TubeGeometry(path,24,1,10,false);
  const vertex=geometry.attributes.position,tint=[],c=color(0),a=color(0x37203e),b=color(0x855172);
  const p=new V(),mid=new V();
  for(let i=0;i<vertex.count;i++){
   const u=Math.floor(i/11)/24;
   path.getPointAt(u,mid);
   const radius=(14-1.7*outer)*(1-u**1.35)+.55;
   p.fromBufferAttribute(vertex,i).sub(mid).multiplyScalar(radius).add(mid);
   vertex.setXYZ(i,p.x,p.y,p.z);
   c.copy(a).lerp(b,.28+.23*sin(u*19+j)+.18*cos(i%11*.628));
   if(i%11===4&&u<.76)c.lerp(aqua,.47);
   c.toArray(tint,i*3);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  const node=mesh(group,geometry,skin(),side*(8+j*14),22-j*3,45-j*6);
  feelers.push(node);
 }
 for(const side of [-1,1]){
  const socket=new T.Group();socket.position.set(side*39,40,35);socket.rotation.y=side*.42;group.add(socket);
  mesh(socket,sphere,ridge).scale.set(33,32,25);
  const lid=new T.Group();socket.add(lid);eyes.push(lid);
  mesh(lid,sphere,pupil,0,0,14).scale.set(24,23,14);
  mesh(lid,ring,trim,0,0,18).scale.set(23,21,22);
  mesh(lid,sphere,iris,0,0,20).scale.set(20,18,12);
  mesh(lid,sphere,pupil,0,0,29).scale.set(5,15,4);
  mesh(lid,sphere,dot,5,6,32).scale.setScalar(2.8);
  const brow=mesh(socket,sphere,ridge,0,19,15);brow.scale.set(33,9,12);brow.rotation.z=side*.34;
  for(let j=0;j<3;j++)mesh(socket,sphere,accent,side*(23-j*7),-16-j*3,17).scale.setScalar(2.4-j*.3);
  for(let j=0;j<4;j++)barbel(side,j);
  for(let i=0;i<4;i++){
   const line=mesh(socket,sphere,ridge,side*(19+i),15+i*7,5-i*6);
   line.scale.set(20-i*2.5,5,8);line.rotation.z=side*.67;
  }
 }
 return {group,pose(time,yaw,angle){
   group.rotation.z=sin(time*1.8)*.038;group.rotation.x=sin(time*1.42)*.045-angle;
   group.rotation.y=yaw;
   for(let j=0;j<feelers.length;j++)feelers[j].rotation.set(.12*sin(time*2+j),.05*cos(time+j),.16*sin(time*1.92+j*.73));
   for(const e of eyes)e.scale.y=1-.87*ease((sin(time*1.19)-.984)*64);}};
}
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
 function shape(cups,discs,pulse,hit){
  for(let i=0;i<=segments;i++)curve.getPoint(i/segments,spine[i]);
  // Parallel transport a normal so the ribbons of suckers stay attached
  // through a grip, without the flips of an up-vector based sweep.
  u.set(sin(id*3)*.48,0,1).normalize();
  for(let i=0;i<=segments;i++){
   const t=i/segments,r=.66+34*max(0,1-t**1.44)**.83*(1+.031*sin(t*61));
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
  limb.material.emissive.set(hit?0xffaf69:0xff290d);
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
 const beast=head(base),arms=Array.from({length:8},(_,id)=>arm(base,id));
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
 function poseArm(a,up,hoist,split,submerge,grab,finish){
  const limb=arms[a.id],p=limb.points,side=a.side,x=a.x,z=a.z,t=k.elapsed,w=t*1.84+a.wave;
  const since=a.sunkAt===null?-1:k.clock-a.sunkAt+(k.phase==='retreat'?k.time:0);
  const fall=since<0?0:ease(since/1.08);
  const alive=up>0&&fall<1&&submerge<1;
  limb.limb.visible=alive;
  if(!alive)return;
  const blink=clamp(1-(k.clock-a.lastHit+(k.phase==='fight'?0:k.time))*4.2),lean=x>=0?-1:1;
  const at=a.swing?k.clock-a.swing.at:-20;
  const prepare=ease((at+1.32)/.84)*(1-ease((at+.49)/.49));
  const strike=ease((at+.49)/.49)*(1-ease(at/.83));
  const curl=sin(.81*t+1.93*a.id),sway=sin(w*.64+a.id*2);
  const dx=sin(w)*25,reach=24+cos(w)*18,shrug=sin(w*.75)*23+blink*17+17*cos(a.id*2.7);
  const twist=lean*(a.id%3===0?1:-1)*sway*38,fan=side*(.85+.32*curl);
  const scale=k.scripted?.87:1;
  p[0].set(x+lean*41,-159,z+side*33);
  p[1].set(x-dx*.37,-69,z);
  p[2].set(x,18,z);
  p[3].set(x+dx*.88,74+shrug*.41,z+side*(reach*.71+prepare*14));
  p[4].set(x+dx+lean*14+twist*.4,120+shrug,z+side*(reach*.34+prepare*45));
  p[5].set(x+dx+lean*27+twist*.71,149+shrug+prepare*33,z-fan*33);
  p[6].set(x+dx*.67+lean*45+twist,133+shrug+prepare*91+24*curl,z-fan*81);
  p[7].set(x+lean*49+twist*.85,87+shrug+prepare*123+20*curl,z-fan*80);
  p[8].set(x+lean*30+twist*.48,99+shrug+prepare*135+9*sway,z-fan*43);
  if(k.scripted)for(let j=3;j<p.length;j++)p[j].y*=scale;
  if(strike>0){
   const a1=a.swing;
   hitPoint.set(310+a1.x,a1.y,a1.z).applyMatrix4(world.root.matrixWorld).applyMatrix4(toLair);
   for(let j=3;j<=8;j++){
    const u=(j-2)/6;
    grip.copy(p[2]).lerp(hitPoint,u);grip.y+=sin(PI*u)*91;
    p[j].lerp(grip,strike);
   }
  }
  if(finish){
   const sign=x<0||x===0&&side<0?-1:1;
   // Some limbs brace the keel; others curl over the bulwarks.
   const width=k.scripted?46:73,anchor=a.id%2===0?22:-15;
   const span=sign*(36+abs(x)*.49)+sign*split*154;
   const top=hoist+anchor;
   const arc=[
    [x,-69,z],[x*.8+sign*split*92,hoist*.49-53,side*(width+74)],
    [span+sign*15,hoist-60,side*(width+20)],[span,top-7,side*(width+8)],
    [span+lean*26,top+43,side*(width-19)],[span+lean*33,top+50,side*5],
    [span+lean*19,top+29,-side*(width-29)],[span+lean*3,top-1,-side*(width-14)]
   ];
   for(let j=1;j<=8;j++)p[j].lerp(grip.set(...arc[j-1]),grab);
  }
  const drop=(1-up)*363+fall*314+submerge*367;
  for(const pos of p)pos.y-=drop;
  limb.shape(cups,discs,at<0&&at>-1.32?.64+.36*cos(at*24):0,blink);
  if(up>.54&&fall<.4&&submerge<.35)foam(x,z,33,t,a.wave);
  if(k.phase==='rise')splash(x,z,k.time-.3-a.id*.046,a.wave,1.6);
  if(since>=0)splash(x,z,since-.24,a.wave,1.55);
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
 function draw(yaw=0,pitch=1){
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
  const plunge=ease((tearTime-.59)/2.14);
  const submerge=stage==='retreat'?ease(progress):ease((tearTime-1.13)/1.89);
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
  beast.group.visible=up>0&&submerge<1;
  // Swim up behind the victim, into the gap between the broken halves.
  const show=k.scripted?1:ease((hoist/189-.15)/.85);
  const hx=-339+show*315,hz=-31-show*(172-134*split);
  beast.group.position.set(hx+sin(t*.86)*7,-52-(1-up)*264+sin(t*1.89)*9+hoist*.27-submerge*313,hz+sin(t*.9)*8);
  beast.group.scale.setScalar(1+.31*show);
  beast.pose(t,yaw+.18*(1-show),pitch*.77);
  if(up>.66&&submerge<.54)foam(hx,hz,77+show*22,t,4);
  if(stage==='rise')splash(hx,hz,k.time-.45,4,2.45);
  for(const limb of arms)limb.limb.visible=false;
  for(const a of k.arms)poseArm(a,up,hoist,split,submerge,grab,finish);
  for(const q of k.shots)fx.flight(s,q);
  for(const m of [cups,discs]){m.visible=m.count>0;m.instanceMatrix.needsUpdate=true;}
  fx.end();
 }
 return {base,arms,draw,get hull(){return hull;}};
}
return {create};
})();
