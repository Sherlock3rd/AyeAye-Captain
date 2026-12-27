window.DeckIslandsView=function(scene,motion){
 const T=THREE,entries=[],materials=new Map(),buildings=[],lamps=[];
 const mat=c=>{if(!materials.has(c))materials.set(c,new T.MeshLambertMaterial({color:c}));return materials.get(c)};
 const mesh=(g,geo,c,x,y,z)=>{const m=new T.Mesh(geo,mat(c));m.position.set(x,y,z);g.add(m);return m};
 const box=(g,x,y,z,w,h,d,c)=>mesh(g,new T.BoxGeometry(w,h,d),c,x,y,z);
 function path(g,a,b,width=30,color='#c9ad77'){const dx=b.x-a.x,dz=b.z-a.z,m=box(g,(a.x+b.x)/2,3,(a.z+b.z)/2,width,2,Math.hypot(dx,dz),color);m.rotation.y=Math.atan2(dx,dz);}
 function rock(g,x,z,r,h,c){const m=mesh(g,new T.DodecahedronGeometry(r,0),c,x,h*.3-15,z);m.scale.set(1,h/r,.8);m.rotation.set(.2,x*.01,.1);}
 const foliage=(()=>{const pos=[],indices=[],col=[],points=[0,0,0,-11,3,22,0,7,26,11,3,22,0,-11,49],faces=[0,1,2,0,2,3,1,4,2,2,4,3];for(let i=0;i<7;i++){const a=i*Math.PI*2/7,c=new T.Color(i%2?'#4b9665':'#397e58');for(let j=0;j<5;j++){const x=points[j*3],y=points[j*3+1],z=points[j*3+2];pos.push(x*Math.cos(a)+z*Math.sin(a),y,z*Math.cos(a)-x*Math.sin(a));col.push(c.r,c.g,c.b);}indices.push(...faces.map(n=>n+i*5));}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(indices);geo.computeVertexNormals();return geo;})();
 const leafMaterial=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 function palm(g,x,z,h,y=0){
  const parent=g;g=new T.Group();g.position.y=y;parent.add(g);
  const trunk=mesh(g,new T.CylinderGeometry(2,5,h,6),'#886347',x,h/2,z);trunk.rotation.z=.13;
  const leaves=new T.Mesh(foliage,leafMaterial);leaves.position.set(x-h*.065,h,z);g.add(leaves);
 }
 function terrain(g,island){
  const segments=72,rings=[0,.12,.24,.36,.48,.6,.70,.77,.83,.89,.94,1,1.08],pos=[],col=[],indices=[];
  const port=island.port,seed=DeckWorld.landSeed(island),sand=new T.Color(port==='b'?'#c4b496':'#edd6a4'),grass=new T.Color('#638559'),stone=new T.Color('#8a8c78');
  for(let j=0;j<rings.length;j++)for(let i=0;i<=segments;i++){
   const a=i/segments*Math.PI*2,k=rings[j],r=island.r*DeckWorld.coast(island,a);
   const x=Math.cos(a)*r*k,z=Math.sin(a)*r*k,y=DeckWorld.ground(island,x,z);
   pos.push(x,y,z);
   const beach=port?.74:.83+.09*Math.sin(a*2+seed);
   const c=k>beach?sand.clone():grass.clone();
   if(k>=1)c.set('#8aada3');
   else if(k>beach-.07)c.lerp(sand,.6);
   if(!port&&k<beach){const slope=Math.hypot(DeckWorld.ground(island,x+3,z)-y,DeckWorld.ground(island,x,z+3)-y)/3;
    c.lerp(stone,Math.min(.86,Math.max(0,slope-.32)*.85));
    c.multiplyScalar(.89+.11*Math.sin(x*.018+seed)*Math.cos(z*.027));}
   c.multiplyScalar(.94+.06*Math.sin(x*.032+seed)*Math.cos(z*.023));col.push(c.r,c.g,c.b);
   if(j<rings.length-1&&i<segments){const n=j*(segments+1)+i,m=n+segments+1;indices.push(n,n+1,m,m,n+1,m+1);}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(indices);geo.computeVertexNormals();
  const land=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));land.name='continuous-shoreline';land.userData.collider={type:'terrain',island};g.add(land);
  // Broken strips follow the actual beach, never a perfect decorative circle.
  const surf=new T.Group();surf.name='shore-breakers';g.add(surf);
  const surfMat=new T.MeshBasicMaterial({color:'#c5e2d8',transparent:true,opacity:.48,depthWrite:false,side:T.DoubleSide});
  for(let i=0;i<40;i++){if(i%5<2)continue;const start=i*Math.PI*2/40,vertices=[],idx=[];
   for(let j=0;j<=4;j++){const a=start+j*.022,r=island.r*DeckWorld.coast(island,a)*1.01,w=Math.sin(j*Math.PI/4)*2.5;vertices.push(Math.cos(a)*(r-w),-70,Math.sin(a)*(r-w),Math.cos(a)*(r+w),-70,Math.sin(a)*(r+w));if(j<4){const n=j*2;idx.push(n,n+1,n+2,n+1,n+3,n+2);}}
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(idx);surf.add(new T.Mesh(geo,surfMat));}

 }
 function wildIsland(g,island){
  terrain(g,island);const seed=DeckWorld.landSeed(island),forest=new T.Group();forest.name='grounded-vegetation';g.add(forest);
  const rand=n=>{const v=Math.sin(n*127.1+seed*79.3)*43758.5453;return v-Math.floor(v);};
  for(let i=0;i<38;i++){
   const a=rand(i*3)*Math.PI*2,k=.2+rand(i*3+1)*.57,r=island.r*DeckWorld.coast(island,a)*k,x=Math.cos(a)*r,z=Math.sin(a)*r,y=DeckWorld.ground(island,x,z);
   const group=new T.Group();group.position.set(x,y,z);forest.add(group);
   if(i%3===0)palm(group,0,0,42+rand(i+100)*35);
   else{const m=mesh(group,new T.IcosahedronGeometry(16+rand(i+200)*14,1),i%2?'#487957':'#56855c',0,10,0);m.scale.set(1,.7,1);}
  }
  // Terrain itself supplies the hill silhouettes; no stacked stone pillars.

 }
 function bush(g,x,z,r){const m=mesh(g,new T.IcosahedronGeometry(r,1),'#477e58',x,r*.45,z);m.scale.y=.6;}
 function lantern(g,x,y,z,r=65,light=false){
  const material=new T.MeshLambertMaterial({color:'#ffe1a0',emissive:'#ffb74e',emissiveIntensity:0});
  const bulb=new T.Mesh(new T.BoxGeometry(7,10,7),material);bulb.position.set(x,y,z);g.add(bulb);
  const pixels=new Uint8Array(64*64*4);for(let y=0;y<64;y++)for(let x=0;x<64;x++){const i=(y*64+x)*4,r=Math.hypot(x-31.5,y-31.5)/32;pixels[i]=255;pixels[i+1]=191;pixels[i+2]=100;pixels[i+3]=Math.round(Math.max(0,1-r)**2*135);}const texture=new T.DataTexture(pixels,64,64,T.RGBAFormat);texture.needsUpdate=true;texture.magFilter=T.LinearFilter;
  const pool=new T.Mesh(new T.PlaneGeometry(r*2,r*2),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));pool.rotation.x=-Math.PI/2;pool.position.set(x,6,z);g.add(pool);
  const point=light?new T.PointLight('#ffc276',0,r*2,1.5):null;if(point){point.position.set(x,y,z);g.add(point);}
  lamps.push({bulb,pool,point,town:g});
 }
 function building(g,id,p){
  const q=DeckHarborGeometry.locations[id],z=q.z-44;

  const w=id==='crew'?106:id==='yard'?112:id==='story'?60:82,h=id==='crew'?67:47,color={board:'#d9bc86',market:'#d2ad76',crew:'#c6a17c',yard:'#958979',story:'#e2d9b5'}[id];
  const house=new T.Group(),roof=new T.Group(),walls=new T.Group(),inside=new T.Group();house.name='house-'+p.id+'-'+id;house.position.set(q.x,2,z);g.add(house);house.add(walls,roof,inside);roof.name='roof';inside.name='interior-'+id;
  const entry={id,port:p.id,house,roof,walls,inside,open:false,w,h};buildings.push(entry);house.userData.building=entry;house.userData.collider=DeckHarborGeometry.layout(p.id).solids.find(s=>s.id===id);
  box(inside,0,0,0,w,3,70,'#ad8255');for(let k=-3;k<=3;k++)box(inside,0,1.7,k*10,w,0.3,.6,'#7c5b3f');
  box(walls,0,h/2,-33,w,h,4,color);for(const x of [-w/2+2,w/2-2])box(walls,x,h/2,0,4,h,70,color);
  for(const side of [-1,1])box(walls,side*(w/4+6),h/2,33,w/2-12,h,4,color);
  box(walls,0,h-6,33,24,12,4,color);
  box(walls,0,5,0,w+5,7,74,'#9c947e');
  for(const x of [-w*.32,w*.32]){box(walls,x,27,36,17,18,2,'#345a60');box(walls,x,27,38,2,18,2,'#d1bc8f');box(walls,x,27,38,17,2,2,'#d1bc8f');for(const side of [-1,1])box(walls,x+side*11,27,37,5,20,2,p.roof);}
  const shape=new T.Shape();shape.moveTo(-w*.61,0);shape.lineTo(0,35);shape.lineTo(w*.61,0);shape.closePath();
  mesh(roof,new T.ExtrudeGeometry(shape,{depth:86,bevelEnabled:false}),p.roof,0,h-3,-43);box(roof,0,h+33,0,5,5,90,'#c5b58b');
  for(const side of [-1,1]){const fascia=box(roof,side*w*.3,h+14,44,w*.68,4,4,'#dec89a');fascia.rotation.z=-side*Math.atan2(35,w*.61);}
  for(const side of [-1,1])for(let row=1;row<=3;row++){const x=side*w*.61*row/4,y=h-3+35*(1-row/4);box(roof,x,y+1,0,2,2,86,'#365e5c');}
  const table=(x,z,ww=26,dd=17)=>{box(inside,x,14,z,ww,3,dd,'#725038');for(const dx of [-ww*.35,ww*.35])for(const dz of [-dd*.3,dd*.3])box(inside,x+dx,7,z+dz,3,14,3,'#573f31');};
  const stool=(x,z)=>{mesh(inside,new T.CylinderGeometry(6,6,3,8),'#c3a06d',x,9,z);box(inside,x,4,z,4,8,4,'#725038');};
  const shelf=(x,z)=>{for(const y of [9,22,35]){box(inside,x,y,z,25,3,9,'#77573d');for(let i=0;i<4;i++)box(inside,x-9+i*6,y+5,z,4,7,6,['#d0b06d','#758e7b','#bf795c'][i%3]);}};
  if(id==='crew'){box(inside,-25,2,0,33,1,42,'#a05c4c');table(-22,0);stool(-22,17);stool(-22,-17);table(22,5);stool(22,22);box(inside,18,14,-23,50,28,12,'#654731');shelf(-26,-26);box(inside,33,4,21,20,6,17,'#5f4941');box(inside,33,8,21,18,3,15,'#c9b894');}
  if(id==='board'){table(0,-2,44,16);box(inside,-7,16,-8,15,1,12,'#f0dba5');box(inside,13,18,-9,7,5,8,'#476e76');stool(-22,13);shelf(-25,-25);box(inside,26,20,-29,18,28,2,'#a7845d');for(let k=0;k<3;k++)box(inside,21+k*5,22,-27,4,8,1,'#efdaa5');}
  if(id==='market'){table(0,-4,52,18);for(let k=-2;k<=2;k++){box(inside,k*10,18,-4,9,5,12,'#bf985f');mesh(inside,new T.SphereGeometry(3,6,4),k%2?'#c96845':'#bfc969',k*10,22,-4);}shelf(-24,-25);shelf(20,-25);for(const x of [-24,24])box(inside,x,8,20,18,16,15,'#a37d4d');}
  if(id==='yard'){table(10,-3,63,20);box(inside,8,17,-7,36,3,6,'#d3b27e');box(inside,-12,19,-7,5,5,12,'#4e5e5c');shelf(-32,-26);for(let k=0;k<4;k++)box(inside,-44,6,-18+k*12,9,10,10,'#ab8658');box(inside,38,15,20,13,30,12,'#50616a');}
  if(id==='story'){roof.clear();mesh(roof,new T.CylinderGeometry(19,28,69,10),'#e2d9b5',0,79,0);mesh(roof,new T.CylinderGeometry(21,21,21,8),'#ffe6a1',0,121,0);mesh(roof,new T.ConeGeometry(33,22,8),p.roof,0,143,0);table(0,-5,26,16);box(inside,0,16,-5,20,1,12,'#ead5a2');lantern(roof,0,123,0,90,true);lantern(inside,-16,26,-20,35,false);}
  entry.canopy=box(g,q.x,35,q.z-1,w+14,4,29,id==='market'?'#e0bb5b':p.roof);for(const x of [-w/2,w/2])box(g,q.x+x,17,q.z+12,3,34,3,'#70583f');
  // Service fronts stay clear; cargo belongs to the shared solid layout.
  lantern(g,q.x-24,30,q.z-5,55,id==='crew');
 }
 function reveal(entry){entry.open=true;entry.roof.visible=false;entry.canopy.visible=false;entry.walls.scale.y=.18;}
 function resetRoofs(port){for(const b of buildings)if(!port||b.port===port){b.open=false;b.roof.visible=true;b.canopy.visible=true;b.walls.scale.y=1;}}
 for(const island of DeckWorld.islands){const g=new T.Group();g.name=island.name;scene.add(g);const entry={g,island};entries.push(entry);
  if(!island.port){wildIsland(g,island);continue;}
  const p=DeckWorld.ports.find(p=>p.id===island.port),town=new T.Group();g.add(town);entry.town=town;if(p.id==='b')town.rotation.y=Math.PI;
  terrain(town,island);
  const layout=DeckHarborGeometry.layout(p.id);entry.collision=layout;
  mesh(town,new T.CylinderGeometry(65,69,3,14),'#bca579',0,3,100);
  for(const [a,b]of layout.edges)if(!['ship','gangway','dock'].includes(a))path(town,layout.nodes[a],layout.nodes[b],30);
  for(const s of layout.surfaces){
   const deck=box(town,s.x,s.gangway?1.5:2,s.z,s.w,s.gangway?2:6,s.d,'#a38159');deck.name='surface-'+s.id;deck.userData.collider=s;
   if(s.gangway){deck.rotation.x=Math.atan2(5,s.d);(entry.gangways??=[]).push(deck);continue;}
   for(let z=s.z-s.d/2+6;z<s.z+s.d/2;z+=12)box(town,s.x,5.1,z,s.w,.25,.8,'#715039');
   const nx=Math.max(1,Math.ceil(s.w/80)),nz=Math.max(1,Math.ceil(s.d/80));
   for(let ix=0;ix<=nx;ix++)for(let iz=0;iz<=nz;iz++){const x=s.x-s.w/2+3+(s.w-6)*ix/nx,z=s.z-s.d/2+5+(s.d-10)*iz/nz;box(town,x,-34,z,8,82,8,'#63513f');}
   box(town,s.x,-5,s.z,s.w,9,7,'#69523c');
  }
  if(p.id==='a'&&typeof document!=='undefined')for(const [i,x]of [0,-520,-1040].entries()){
   const c=document.createElement('canvas');c.width=128;c.height=96;const ctx=c.getContext('2d');ctx.fillStyle='#173942';ctx.fillRect(0,0,128,96);ctx.strokeStyle='#dcc78f';ctx.lineWidth=7;ctx.strokeRect(4,4,120,88);ctx.fillStyle='#f5e0ac';ctx.font='bold 64px Georgia';ctx.textAlign='center';ctx.fillText('ABC'[i],64,72);
   const sign=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),depthTest:true}));sign.position.set(x,32,layout.quayZ-12);sign.scale.set(26,20,1);town.add(sign);box(town,x,13,layout.quayZ-12,3,26,3,'#665240');
  }
  for(const s of layout.solids){
   if(s.kind==='house'||s.kind==='tower')continue;
   const y=s.z>320?5:DeckWorld.ground(island,s.x,s.z),g=new T.Group();g.name='solid-'+s.id;g.position.y=y;g.userData.collider=s;town.add(g);
   if(s.kind==='rock'){const r=mesh(g,new T.DodecahedronGeometry(1,0),s.color,s.x,s.h*.45,s.z);r.scale.set(s.w/2,s.h*.55,s.d/2);}
   else if(s.kind==='palm')palm(g,s.x,s.z,s.h);
   else if(s.kind==='cargo'){box(g,s.x,s.h/2,s.z,s.w,s.h,s.d,s.color);box(g,s.x,s.h+1,s.z,s.w+1,2,s.d+1,'#cfad79');}
   else if(s.kind==='lamp'){box(g,s.x,26,s.z,6,52,6,s.color);lantern(g,s.x,50,s.z,75,s.id==='lamp-0');mesh(g,new T.ConeGeometry(9,6,4),'#51594c',s.x,60,s.z);}
  }
  for(const id of ['board','market','crew','yard','story'])building(town,id,p);
 }
 function draw(mode){const night=Math.max(0,Math.min(1,(.55-(motion.state.daylight??1))/.4));for(const l of lamps){l.bulb.material.emissiveIntensity=night*1.8;l.pool.visible=night>0;l.pool.material.opacity=night;if(l.point)l.point.intensity=night*1.8;}for(const e of entries){for(const ramp of e.gangways||[])ramp.visible=!!motion.state.docked;const surf=e.g.getObjectByName('shore-breakers');if(surf){surf.scale.setScalar(1+Math.sin(motion.state.time*.7)*.006);surf.children.forEach(m=>m.material.opacity=.35+.16*Math.sin(motion.state.time*.8));}}const s=motion.state,a=s.heading*Math.PI/180;for(const {g,island}of entries){const n=island.north-s.north,e=island.east-s.east;g.visible=!s.fteOcean&&mode==='ship'&&Math.hypot(n,e)<9500;g.position.set(310+n*Math.cos(a)+e*Math.sin(a),0,e*Math.cos(a)-n*Math.sin(a));g.rotation.y=a;}}
 return {draw,entries,buildings,lamps,reveal,resetRoofs};
};
