window.DeckIslandsView=function(scene,motion){
 const T=THREE,entries=[],materials=new Map(),buildings=[],lamps=[],beacons=[];
 const mat=c=>{if(!materials.has(c))materials.set(c,new T.MeshLambertMaterial({color:c}));return materials.get(c)};
 const mesh=(g,geo,c,x,y,z)=>{const m=new T.Mesh(geo,mat(c));m.position.set(x,y,z);g.add(m);return m};
 const box=(g,x,y,z,w,h,d,c)=>mesh(g,new T.BoxGeometry(w,h,d),c,x,y,z);
 function path(g,a,b,width=30,color='#c9ad77'){const dx=b.x-a.x,dz=b.z-a.z,m=box(g,(a.x+b.x)/2,3,(a.z+b.z)/2,width,2,Math.hypot(dx,dz),color);m.rotation.y=Math.atan2(dx,dz);}
 function terrain(g,island){
  const port=island.port,seed=DeckWorld.landSeed(island),kind=DeckWorld.terrain(island);
  const warm=['lagoon','grove','cay','crescent'].includes(kind)&&!['firs','cedar'].includes(island.feature),segments=port?128:76,n=port?34:20;
  const rings=[...Array.from({length:n},(_,i)=>i/n),1,1.04,1.11],pos=[],col=[],indices=[];
  const sand=new T.Color(warm?'#ffe1a4':'#e9c69b'),grass=new T.Color(warm?'#84aa48':'#508059');
  const pine=new T.Color(warm?'#337246':'#31594b'),stone=new T.Color(warm?'#bf9369':'#74787e');
  if(island.feature==='red-rock'||island.feature==='ember')stone.set('#bf6135');
  if(island.feature==='whale')stone.set('#e2dfcb');
  if(island.feature==='amethyst')stone.set('#846596');
  if(island.feature==='coral')sand.set('#ffbd9e');
  if(island.feature==='vine'){grass.set('#66a24c');pine.set('#207647');}
  if(island.feature==='green')grass.set('#6eaa42');
  for(let j=0;j<rings.length;j++)for(let i=0;i<=segments;i++){
   const a=i/segments*Math.PI*2,k=rings[j],r=island.r*DeckWorld.coast(island,a);
   const x=Math.cos(a)*r*k,z=Math.sin(a)*r*k,y=DeckWorld.ground(island,x,z);
   pos.push(x,y,z);
   const f=.5+.5*Math.cos(x*.034+seed)*Math.sin(z*.032+seed);
   const slope=Math.hypot(DeckWorld.ground(island,x+4,z)-y,DeckWorld.ground(island,x,z+4)-y)/4;
   const beach=(port?.716:kind==='cay'?.602:.78)+.053*Math.sin(a*3+seed)+.04*Math.cos(9*a)+.06*(f-.5);
   const c=grass.clone().lerp(pine,f*.78);
   if(port&&k<beach&&z>-225)c.lerp(sand,.14+.07*Math.cos(x*.08-z*.09));
   if(k<beach+.035)c.lerp(stone,Math.min(island.feature==='green'?.48:.91,Math.max(0,slope-.43)*.87));
   c.lerp(sand,Math.min(1,Math.max(0,(k-beach+.055)/.10)));
   if(y>38&&port)c.lerp(stone,Math.min(.96,(y-38)/65)).lerp(pine,Math.max(0,.77-slope*.65)*(.24+.55*f));
   if(k>.936)c.lerp(new T.Color('#dca370'),Math.min(.58,(k-.936)*7));
   if(k>=1)c.set('#83bbad');
   c.multiplyScalar(.96+.12*f+.044*Math.sin(x*.147+seed)*Math.cos(z*.17));
   col.push(c.r,c.g,c.b);
   if(j<rings.length-1&&i<segments){const n=j*(segments+1)+i,m=n+segments+1;indices.push(n,n+1,m,m,n+1,m+1);}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(indices);geo.computeVertexNormals();
  const land=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));land.name='continuous-shoreline';land.userData.collider={type:'terrain',island};g.add(land);
 }
 function beacon(parent,x,y,z,length,offset){
  beacons.push(DeckIslandsView.beacon(parent,x,y,z,length,offset));
 }
 // Reuse a single falloff map for every quayside lamp and halo.
 const texture=DeckIslandsView.lightFalloff();
 // Reuse the town lamp falloff. Halos follow the glass on each heaving
 // hull and never enlarge its tap target.
 const amber=new T.SpriteMaterial({map:texture,color:'#ffcd77',transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 function floatLights(group){
  const bulbs=[];
  group.traverse(m=>{if(m.userData.lanterns)bulbs.push(m)});
  const matrix=new T.Matrix4();
  for(const m of bulbs)for(let i=0;i<m.count;i++){
   const halo=new T.Sprite(amber);m.getMatrixAt(i,matrix);
   halo.position.setFromMatrixPosition(matrix);halo.scale.setScalar(69);
   halo.raycast=()=>{};m.parent.add(halo);
  }
 }
 function lantern(g,x,y,z,r=65,light=false){
  const material=new T.MeshLambertMaterial({color:'#ffe1a0',emissive:'#ffb74e',emissiveIntensity:0});
  const bulb=new T.Mesh(new T.BoxGeometry(7,10,7),material);bulb.position.set(x,y,z);g.add(bulb);
  const pool=new T.Mesh(new T.PlaneGeometry(r*2,r*2),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));pool.rotation.x=-Math.PI/2;pool.position.set(x,6,z);g.add(pool);
  const point=light?new T.PointLight('#ffc276',0,r*2,1.5):null;if(point){point.position.set(x,y,z);g.add(point);}
  const halo=new T.Sprite(new T.SpriteMaterial({map:texture,color:'#ffbd67',transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  halo.position.copy(bulb.position);halo.scale.setScalar(y>100?142:57);g.add(halo);
  lamps.push({bulb,pool,point,halo,town:g});
 }
 function building(g,id,p){
  const q=DeckHarborGeometry.layout(p.id).locations[id],z=q.z-44;
  const tile=({crew:p.id==='a'?'#146699':'#c35133',board:p.id==='a'?'#ba4d32':p.roof,market:'#ce693c',story:'#b83e31'})[id];

  const w=id==='crew'?106:id==='story'?60:82,h=id==='crew'?67:47,color={board:'#d9bc86',market:'#d2ad76',crew:'#c6a17c',story:'#e2d9b5'}[id];
  const house=new T.Group(),roof=new T.Group(),walls=new T.Group(),inside=new T.Group();house.name='house-'+p.id+'-'+id;house.position.set(q.x,2,z);g.add(house);house.add(walls,roof,inside);roof.name='roof';inside.name='interior-'+id;
  const entry={id,port:p.id,house,roof,walls,inside,open:false,w,h};buildings.push(entry);house.userData.building=entry;house.userData.collider=DeckHarborGeometry.layout(p.id).solids.find(s=>s.id===id);
  box(inside,0,0,0,w,3,70,'#ad8255');for(let k=-3;k<=3;k++)box(inside,0,1.7,k*10,w,0.3,.6,'#7c5b3f');
  box(walls,0,h/2,-33,w,h,4,color);for(const x of [-w/2+2,w/2-2])box(walls,x,h/2,0,4,h,70,color);
  for(const side of [-1,1])box(walls,side*(w/4+6),h/2,33,w/2-12,h,4,color);
  box(walls,0,h-6,33,24,12,4,color);
  box(walls,0,1,0,w+5,3,74,'#9c947e');
  for(const x of [-w*.32,w*.32]){box(walls,x,27,36,17,18,2,'#345a60');box(walls,x,27,38,2,18,2,'#d1bc8f');box(walls,x,27,38,17,2,2,'#d1bc8f');for(const side of [-1,1])box(walls,x+side*11,27,37,5,20,2,p.roof);}
  const shape=new T.Shape();shape.moveTo(-w*.61,0);shape.lineTo(0,35);shape.lineTo(w*.61,0);shape.closePath();
  mesh(roof,new T.ExtrudeGeometry(shape,{depth:86,bevelEnabled:false}),tile,0,h-3,-43);box(roof,0,h+33,0,5,5,90,'#c5b58b');
  for(const side of [-1,1]){const fascia=box(roof,side*w*.3,h+14,44,w*.68,4,4,'#dec89a');fascia.rotation.z=-side*Math.atan2(35,w*.61);}
  for(const side of [-1,1])for(let row=1;row<=3;row++){const x=side*w*.61*row/4,y=h-3+35*(1-row/4);box(roof,x,y+1,0,2,2,86,'#365e5c');}
  const table=(x,z,ww=26,dd=17)=>{box(inside,x,14,z,ww,3,dd,'#725038');for(const dx of [-ww*.35,ww*.35])for(const dz of [-dd*.3,dd*.3])box(inside,x+dx,7,z+dz,3,14,3,'#573f31');};
  const stool=(x,z)=>{mesh(inside,new T.CylinderGeometry(6,6,3,8),'#c3a06d',x,9,z);box(inside,x,4,z,4,8,4,'#725038');};
  const shelf=(x,z)=>{for(const y of [9,22,35]){box(inside,x,y,z,25,3,9,'#77573d');for(let i=0;i<4;i++)box(inside,x-9+i*6,y+5,z,4,7,6,['#d0b06d','#758e7b','#bf795c'][i%3]);}};
  if(id==='crew'){box(inside,-25,2,0,33,1,42,'#a05c4c');table(-22,0);stool(-22,17);stool(-22,-17);table(22,5);stool(22,22);box(inside,18,14,-23,50,28,12,'#654731');shelf(-26,-26);box(inside,33,4,21,20,6,17,'#5f4941');box(inside,33,8,21,18,3,15,'#c9b894');}
  if(id==='board'){table(0,-2,44,16);box(inside,-7,16,-8,15,1,12,'#f0dba5');box(inside,13,18,-9,7,5,8,'#476e76');stool(-22,13);shelf(-25,-25);box(inside,26,20,-29,18,28,2,'#a7845d');for(let k=0;k<3;k++)box(inside,21+k*5,22,-27,4,8,1,'#efdaa5');}
  if(id==='market'){table(0,-4,52,18);for(let k=-2;k<=2;k++){box(inside,k*10,18,-4,9,5,12,'#bf985f');mesh(inside,new T.SphereGeometry(3,6,4),k%2?'#c96845':'#bfc969',k*10,22,-4);}shelf(-24,-25);shelf(20,-25);for(const x of [-24,24])box(inside,x,8,20,18,16,15,'#a37d4d');}
  if(id==='story'){roof.clear();mesh(roof,new T.CylinderGeometry(19,28,69,10),'#e2d9b5',0,79,0);mesh(roof,new T.CylinderGeometry(21,21,21,8),'#ffe6a1',0,121,0);mesh(roof,new T.ConeGeometry(33,22,8),p.roof,0,143,0);table(0,-5,26,16);box(inside,0,16,-5,20,1,12,'#ead5a2');lantern(roof,0,123,0,90,true);beacon(roof,0,123,0,1230,p.id==='a'?0:-.32);lantern(inside,-16,26,-20,35,false);}
  DeckScenery.facade(entry,tile);
  entry.canopy=new T.Group();g.add(entry.canopy);
  const width=w+14;
  for(let i=0;i<11;i++){
   const stripe=box(entry.canopy,q.x+(i-5)*width/11,35,q.z-1,width/11+.13,3,29,i%2?'#ffe2a8':id==='market'?'#e29a32':tile);
   stripe.rotation.x=.17;
   box(entry.canopy,stripe.position.x,30,q.z+13,width/11+.13,6,2,stripe.material.color.getHex());
  }
  for(const x of [-w/2,w/2])box(entry.canopy,q.x+x,17,q.z+12,3,34,3,'#70583f');
  // Service fronts stay clear; cargo belongs to the shared solid layout.
  lantern(g,q.x-24,29,q.z+9,67,id==='crew');
  for(const part of [inside,roof,walls,entry.canopy])DeckScenery.pack(part);
 }
 function reveal(entry){entry.open=true;entry.roof.visible=false;entry.canopy.visible=false;entry.walls.scale.y=.18;}
 function resetRoofs(port){for(const b of buildings)if(!port||b.port===port){b.open=false;b.roof.visible=true;b.canopy.visible=true;b.walls.scale.y=1;}}
 for(const island of DeckWorld.islands){const g=new T.Group();g.name=island.name;scene.add(g);const entry={g,island};entries.push(entry);
  if(!island.port){terrain(g,island);entry.plants=DeckScenery.habitat(g,island);entry.waterfront=DeckScenery.waterfront(g,island);floatLights(entry.waterfront.g);continue;}
  const p=DeckWorld.ports.find(p=>p.id===island.port),town=new T.Group();g.add(town);entry.town=town;if(p.id==='b')town.rotation.y=Math.PI;
  terrain(town,island);
  const layout=DeckHarborGeometry.layout(p.id);entry.collision=layout;
  entry.plants=DeckScenery.habitat(town,island,layout);DeckScenery.district(town,layout,island);DeckScenery.docks(town,layout,island);
  for(const [a,b]of layout.edges)if(!['ship','gangway','dock'].includes(a))path(town,layout.nodes[a],layout.nodes[b],30);
  for(const s of layout.surfaces){
   if(s.id==='quay'&&p.id==='a')continue;
   const deck=box(town,s.x,s.gangway?1.5:2,s.z,s.w,s.gangway?2:6,s.d,p.id==='a'?'#775036':'#8b7664');
   deck.name='surface-'+s.id;deck.userData.collider=s;
   if(s.gangway){
    const ramp=new T.Group();ramp.name='gangway-'+s.x;town.add(ramp);
    ramp.position.copy(deck.position);ramp.add(deck);deck.position.set(0,0,0);ramp.userData.collider=s;
    const a=DeckScenery.assembly(ramp,'Gangway planks');
    for(let j=0;j<21;j++)a.box(0,1.3,(j-10)*s.d/21,s.w,.8,s.d/21-.64,j%2?'#c18a58':'#e1a868');
    for(const sign of [-1,1])a.box(sign*12,2,0,1.4,2,s.d,'#775135');
    a.finish();(entry.gangways??=[]).push(ramp);
   }else box(town,s.x,-33,s.z,s.w-3,67,s.d-4,p.id==='a'?'#654532':'#90806b').visible=p.id==='b';
  }
  for(const s of layout.solids){
   if(s.kind!=='lamp')continue;
   const g=new T.Group();g.userData.collider=s;g.name='solid-'+s.id;
   g.position.y=layout.surfaces.some(q=>Math.abs(q.x-s.x)<=q.w/2&&Math.abs(q.z-s.z)<=q.d/2)?5:DeckWorld.ground(island,s.x,s.z);town.add(g);
   box(g,s.x,26,s.z,5,52,5,s.color);lantern(g,s.x,50,s.z,88,s.id==='lamp-0');
   mesh(g,new T.ConeGeometry(9,6,6),'#51594c',s.x,60,s.z);
  }
  for(const id of ['board','market','crew','story'])building(town,id,p);
  const signal=layout.solids.find(q=>q.kind==='signal');
  if(signal){lantern(town,signal.x,105,signal.z,124);beacon(town,signal.x,105,signal.z,830,.48);}
  for(const x of (p.id==='a'?[-644,-564,-350,-184,139]:[-129,129])){
   lantern(town,x,40,layout.quayZ-19,78);
   box(town,x,19,layout.quayZ-19,4,36,4,'#574335');
  }
  town.traverse(o=>{
   if(o.isMesh&&!o.material.transparent){o.castShadow=o.name!=='continuous-shoreline';o.receiveShadow=true}
  });
 }
 function draw(mode,occupied=[]){
  const s=motion.state,night=Math.max(0,Math.min(1,(.62-(s.daylight??1))/.48)),a=s.heading*Math.PI/180;
  DeckScenery.night(night);amber.visible=night>0;amber.opacity=night*.93;
  for(const light of beacons)light.draw(s);
  for(const l of lamps){
   l.bulb.material.emissiveIntensity=night*1.9;l.pool.visible=l.halo.visible=night>0;
   l.pool.material.opacity=night*.79;l.halo.material.opacity=night;
   if(l.point)l.point.intensity=night*1.8;
  }
  for(const {g,island,plants,waterfront,gangways=[]}of entries){
   for(const ramp of gangways){
    const q=ramp.userData.collider,berth=occupied.find(b=>b.port===island.port&&b.x===q.x);
    ramp.visible=!!berth;
    if(!berth)continue;
    const drop=DeckWaterline.gangwayDrop(berth.id);
    // Begin the slope at the rim of the quay, where the crew start descending.
    const {shipZ,nodes}=DeckHarborGeometry.layout(berth.port),length=shipZ-nodes.gangway.z;
    ramp.rotation.x=Math.atan2(drop,length);
    ramp.position.y=5-1.65-drop*.5;ramp.position.z=shipZ-length*.5;
    ramp.scale.z=Math.hypot(length,drop)/q.d;
   }
   const n=island.north-s.north,e=island.east-s.east;
   g.visible=!s.fteOcean&&mode==='ship'&&Math.hypot(n,e)<9500;
   if(g.visible){
    plants?.userData.fly?.(s);
    const cascade=plants?.userData.cascade;
    if(cascade){cascade.clock.value=s.time;cascade.light.value=.24+.76*(s.daylight??1);}
   }
   g.position.set(310+n*Math.cos(a)+e*Math.sin(a),0,e*Math.cos(a)-n*Math.sin(a));g.rotation.y=a;
   if(g.visible&&waterfront)waterfront.draw(s);
  }
 }
 // Resolve the same anchorage as commerce, including the two free seas.
 // Measure it in ship space before draw() moves the island groups this frame.
 function mooring(id){
  const entry=entries.find(e=>e.waterfront&&e.island.id===id);
  if(!entry)return null;
  const {waterfront:water,island}=entry,s=motion.state,a=s.heading*Math.PI/180;
  const n=island.north-s.north,e=island.east-s.east;
  const angle=water.plan.angle+a,front=water.plan.front;
  const x=n*Math.cos(a)+e*Math.sin(a)+front*Math.sin(angle);
  const z=e*Math.cos(a)-n*Math.sin(a)+front*Math.cos(angle);
  return {water,id,x,z,angle,front};
 }
 function frame({water,x,z,angle,front},{w,h,c,s,u,v,left,right,compact,fit,back}){
  // Fit the full floating installation, both ends of the player's hull
  // and a slice of land. Never let a tall peak shrink the working area.
  const hull=compact?145:295,beam=compact?49:89;
  const half=hull*Math.abs(c)+beam*Math.abs(s);
  const reach=hull*Math.abs(s)+beam*Math.abs(c);
  let x0=Infinity,x1=-Infinity,y0=-78*u-reach*v,y1=(compact?143:246)*u+reach*v;
  const across=x*c-z*s,up=-(x*s+z*c)*v;
  const ca=Math.cos(angle),sa=Math.sin(angle),dx=ca*c+sa*s,dz=sa*c-ca*s;
  const include=(i,j,low,high)=>{
   const ax=across+i*dx+j*dz,ay=up+v*(i*dz-j*dx);
   x0=Math.min(x0,ax);x1=Math.max(x1,ax);
   y0=Math.min(y0,ay+low*u);y1=Math.max(y1,ay+high*u);
  };
  for(const [i,j,,size]of water.plan.boats){
   for(const k of [-1,1])for(const t of [-1,1])include(i+99*k*size,j+46*t*size,-78,43);
  }
  if(water.board)include(water.plan.board.x,water.plan.board.z,-70,54);
  if(water.yard){
   for(const i of [40,352])for(const j of [-125,125])include(i,j,-78,55);
   include(333,28,-72,142);
  }
  const dockL=x0,dockR=x1;
  x0=Math.min(x0,-half);x1=Math.max(x1,half);
  include(0,-front*.70,-72,70);
  // In landscape on phones the actions and chart occupy the middle
  // of the upper half. Keep the working waterfront to one side of them.
  const short=w>=520&&h<=500;
  const top=short?107:w<h?214:179,bottom=short?69:w<h?104:78;
  const fitX=Math.max(170,w-left-right)/(x1-x0),fitY=Math.max(130,h-top-bottom)/(y1-y0);
  const centre=(x0+x1)*.5*back,height=(y0+y1)*.5*back;
  let size=Math.min(fit,fitX,fitY),shift=(right-left)*.5;
  if(short){
   const margin=123;
   size=Math.min(size,(w/2-margin-(across>0?right:left))/(dockR-dockL));
   const aim=(across>0?(dockL-centre)*size-margin:(dockR-centre)*size+margin);
   shift=Math.max((x1-centre)*size-w/2+right,Math.min((x0-centre)*size+w/2-left,aim))*back;
  }
  return {x:310+centre*c-height*s*v,y:height*u+(1-back)*46,z:-centre*s-height*c*v,
   fit:fit+back*(size-fit),
   dx:shift,dy:(top-bottom)*.5*back};
 }
 function serviceAt({water},ray,ship){
  // Test the model, not a screen rectangle. The beach and the player's
  // rig can hide a mooring as the camera orbits.
  if(!water.g.visible||!water.g.parent.visible)return null;
  const visible=hit=>{
   for(let p=hit.object;p;p=p.parent)if(!p.visible)return false;
   return true;
  };
  const first=ray.intersectObject(water.g,true).find(visible);
  if(!first)return null;
  let part=first.object;
  while(part&&!part.userData.service)part=part.parent;
  if(!part)return null;
  const covers=model=>ray.intersectObject(model,true).some(h=>h.distance<first.distance&&visible(h));
  if(covers(ship)||water.g.parent.children.some(o=>o!==water.g&&covers(o)))return null;
  return part.userData.service;
 }
 return {draw,entries,mooring,frame,serviceAt,buildings,lamps,beacons,reveal,resetRoofs};
};

// The same moving lens lights harbour entrances and offshore gates. Project
// a soft cone into the scene so the hull, land and water can occlude it.
window.DeckIslandsView.lightFalloff=function(){
 const T=THREE;
 if(DeckIslandsView.texture)return DeckIslandsView.texture;
 const pixels=new Uint8Array(64*64*4);
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const i=(y*64+x)*4,r=Math.hypot(x-31.5,y-31.5)/32;
  pixels[i]=255;pixels[i+1]=191;pixels[i+2]=100;pixels[i+3]=Math.round(Math.max(0,1-r)**2*211);
 }
 const texture=new T.DataTexture(pixels,64,64,T.RGBAFormat);texture.needsUpdate=true;texture.magFilter=T.LinearFilter;
 return DeckIslandsView.texture=texture;
};
window.DeckIslandsView.beacon=function(parent,x,y,z,length,offset,side=0){
 const T=THREE,pivot=new T.Group();
 parent.add(pivot);pivot.name=side?'Channel light':'Harbour light';pivot.position.set(x,y,z);
 const geo=new T.CylinderGeometry(7,.086*length,length,32,1,true);
 geo.translate(0,-length/2,0);geo.rotateX(-Math.PI*.5+Math.asin((side?134:172)/length));
 const material=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  uniforms:{brightness:{value:0}},
  vertexShader:`varying vec2 beam;
   void main(){
    beam=vec2(uv.y,(normalMatrix*normal).z);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`uniform float brightness; varying vec2 beam;
   void main(){
    float soft=smoothstep(.02,.79,beam.y);
    float density=soft*(.74+.26*soft)*pow(clamp(beam.x,0.,1.),1.12);
    gl_FragColor=vec4(1.,.84,.48,brightness*density);
   }`
 });
 const beam=new T.Mesh(geo,material);beam.raycast=()=>{};pivot.add(beam);
 // Offshore lenses have no building lantern or pooled lighting.
 let halo;
 if(side){
  const map=DeckIslandsView.lightFalloff();
  halo=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  halo.scale.setScalar(148);halo.raycast=()=>{};pivot.add(halo);
 }
 function draw(s){
  const night=Math.min(1,Math.max(0,1-(s.daylight??1)));
  pivot.rotation.y=offset+Math.sin(s.time*(side ? .57 : .36)+offset)*(side ? 1.31 : .99);
  material.uniforms.brightness.value=(side ? .46 : .24)+.29*night;
  if(halo)halo.material.opacity=.45+.55*night;
 }
 return {pivot,material,draw};
};
