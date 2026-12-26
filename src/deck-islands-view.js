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
   const beach=port?.83:.83+.09*Math.sin(a*2+seed);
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
  const land=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));land.name='continuous-shoreline';g.add(land);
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
  // Stratified shoulders occupy only part of the island; beaches and planted slopes remain dominant.
  const ridge=new T.Group();ridge.name='weathered-ridge';g.add(ridge);
  for(let i=0;i<5;i++){
   const x=(i-2)*island.r*.105,z=-island.r*(.20+.055*Math.sin(i+seed)),y=DeckWorld.ground(island,x,z);
   const width=island.r*(.10+rand(i+300)*.06),height=island.r*(.07+rand(i+400)*.12);
   const geo=new T.CylinderGeometry(width*.66,width,height,7,2);const p=geo.attributes.position;
   for(let j=0;j<p.count;j++){const px=p.getX(j),py=p.getY(j),pz=p.getZ(j);p.setXYZ(j,px+Math.sin(py*.07+seed)*width*.12,py,pz+Math.cos(px*.09)*width*.08);}geo.computeVertexNormals();
   const m=mesh(ridge,geo,i%2?'#8c8d77':'#a19b81',x,y+height*.27,z);m.rotation.y=seed+i*.23;
   const cap=mesh(ridge,new T.IcosahedronGeometry(width*.7,1),'#617b52',x,y+height*.8,z);cap.scale.set(1,.17,.9);
  }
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
  const q=DeckShore.locations[id],z=q.z-40;
  if(id==='story'){mesh(g,new T.CylinderGeometry(19,30,116,10),'#e2d9b5',q.x,58,z);for(const y of [32,72])mesh(g,new T.CylinderGeometry(24,24,7,10),p.roof,q.x,y,z);mesh(g,new T.CylinderGeometry(21,21,21,8),'#ffe6a1',q.x,121,z);mesh(g,new T.ConeGeometry(33,22,8),p.roof,q.x,143,z);lantern(g,q.x,123,z,90,true);return;}
  const w=id==='crew'?106:id==='yard'?112:82,h=id==='crew'?67:47,color={board:'#d9bc86',market:'#d2ad76',crew:'#c6a17c',yard:'#958979'}[id];
  const house=new T.Group(),roof=new T.Group(),walls=new T.Group(),inside=new T.Group();house.name='house-'+p.id+'-'+id;house.position.set(q.x,2,z);g.add(house);house.add(walls,roof,inside);roof.name='roof';inside.name='interior-'+id;
  const entry={id,port:p.id,house,roof,walls,inside,open:false,w,h};buildings.push(entry);house.userData.building=entry;
  box(inside,0,0,0,w,3,70,'#ad8255');for(let k=-3;k<=3;k++)box(inside,0,1.7,k*10,w,0.3,.6,'#7c5b3f');
  box(walls,0,h/2,-33,w,h,4,color);for(const x of [-w/2+2,w/2-2])box(walls,x,h/2,0,4,h,70,color);
  for(const side of [-1,1])box(walls,side*(w/4+6),h/2,33,w/2-12,h,4,color);
  box(walls,0,h-6,33,24,12,4,color);
  for(const x of [-w*.32,w*.32]){box(walls,x,27,36,17,18,2,'#345a60');box(walls,x,27,38,2,18,2,'#d1bc8f');}
  const shape=new T.Shape();shape.moveTo(-w*.61,0);shape.lineTo(0,35);shape.lineTo(w*.61,0);shape.closePath();
  mesh(roof,new T.ExtrudeGeometry(shape,{depth:86,bevelEnabled:false}),p.roof,0,h-3,-43);box(roof,0,h+33,0,5,5,90,'#c5b58b');
  for(const side of [-1,1]){const fascia=box(roof,side*w*.3,h+14,44,w*.68,4,4,'#dec89a');fascia.rotation.z=-side*Math.atan2(35,w*.61);}
  const table=(x,z,ww=26,dd=17)=>{box(inside,x,14,z,ww,3,dd,'#725038');for(const dx of [-ww*.35,ww*.35])for(const dz of [-dd*.3,dd*.3])box(inside,x+dx,7,z+dz,3,14,3,'#573f31');};
  const stool=(x,z)=>{mesh(inside,new T.CylinderGeometry(6,6,3,8),'#c3a06d',x,9,z);box(inside,x,4,z,4,8,4,'#725038');};
  const shelf=(x,z)=>{for(const y of [9,22,35]){box(inside,x,y,z,25,3,9,'#77573d');for(let i=0;i<4;i++)box(inside,x-9+i*6,y+5,z,4,7,6,['#d0b06d','#758e7b','#bf795c'][i%3]);}};
  if(id==='crew'){box(inside,-25,2,0,33,1,42,'#a05c4c');table(-22,0);stool(-22,17);stool(-22,-17);table(22,5);stool(22,22);box(inside,18,14,-23,50,28,12,'#654731');shelf(-26,-26);box(inside,33,4,21,20,6,17,'#5f4941');box(inside,33,8,21,18,3,15,'#c9b894');}
  if(id==='board'){table(0,-8,44,22);box(inside,-7,16,-8,15,1,12,'#f0dba5');box(inside,13,18,-9,7,5,8,'#476e76');stool(0,13);shelf(-25,-25);box(inside,26,20,-29,18,28,2,'#a7845d');for(let k=0;k<3;k++)box(inside,21+k*5,22,-27,4,8,1,'#efdaa5');}
  if(id==='market'){table(0,-4,52,18);for(let k=-2;k<=2;k++){box(inside,k*10,18,-4,9,5,12,'#bf985f');mesh(inside,new T.SphereGeometry(3,6,4),k%2?'#c96845':'#bfc969',k*10,22,-4);}shelf(-24,-25);shelf(20,-25);for(const x of [-24,24])box(inside,x,8,20,18,16,15,'#a37d4d');}
  if(id==='yard'){table(10,-7,63,24);box(inside,8,17,-7,36,3,6,'#d3b27e');box(inside,-12,19,-7,5,5,12,'#4e5e5c');shelf(-32,-26);for(let k=0;k<4;k++)box(inside,-28+k*12,6,20,9,10,24,'#ab8658');box(inside,38,15,20,13,30,12,'#50616a');}
  box(g,q.x,35,q.z-1,w+14,4,29,id==='market'?'#e0bb5b':p.roof);for(const x of [-w/2,w/2])box(g,q.x+x,17,q.z+12,3,34,3,'#70583f');
  for(let i=0;i<3;i++)mesh(g,new T.CylinderGeometry(7,7,15,8),'#8c6744',q.x+w*.65+i*13,7,q.z-14);
  lantern(g,q.x-24,30,q.z-5,55,id==='crew');
 }
 function reveal(entry){entry.open=true;entry.roof.visible=false;entry.walls.scale.y=.18;}
 function resetRoofs(port){for(const b of buildings)if(!port||b.port===port){b.open=false;b.roof.visible=true;b.walls.scale.y=1;}}
 for(const island of DeckWorld.islands){const g=new T.Group();g.name=island.name;scene.add(g);const entry={g,island};entries.push(entry);
  if(!island.port){wildIsland(g,island);continue;}
  const p=DeckWorld.ports.find(p=>p.id===island.port),town=new T.Group();g.add(town);entry.town=town;if(p.id==='b')town.rotation.y=Math.PI;
  terrain(town,island);
  // A low rear ridge and vegetation frame the inhabited bay; service paths stay flat.
  for(let i=0;i<9;i++){const x=-225+i*53,z=-230-Math.sin(i*.6)*28;rock(town,x,z,36+(i%3)*10,44+(i%4)*12,p.id==='a'?'#7f8a77':'#798181');bush(town,x+16,z+17,28);}
  for(let i=0;i<18;i++){const a=2.8+i*.16;bush(town,Math.cos(a)*255,Math.sin(a)*255,18+i%4*3);}
  for(let i=0;i<7;i++)rock(town,-220+i*61,-285-Math.sin(i)*15,32+i%3*9,35+i%3*18,p.id==='a'?'#728276':'#717477');
  for(let i=0;i<5;i++){const patch=mesh(town,new T.CircleGeometry(40+i*4,9),'#75916a',-240+i*100,2,-190);patch.rotation.x=-Math.PI/2;}
  for(let i=0;i<10;i++){const a=i*2.1;palm(town,Math.cos(a)*290,Math.sin(a)*230,58+i%3*14,DeckWorld.ground(island,Math.cos(a)*290,Math.sin(a)*230));}
  mesh(town,new T.CylinderGeometry(65,69,3,14),'#bca579',0,3,100);
  for(const [a,b]of DeckShore.edges)path(town,DeckShore.nodes[a],DeckShore.nodes[b],a==='ship'||a==='dock'?44:30,a==='ship'||a==='dock'?'#a38159':'#c9ad77');
  if(p.id==='b')path(town,{x:0,z:650},{x:0,z:750},44,'#a38159');
  box(town,0,-4,570,330,8,54,'#99754f');
  for(let x=-155;x<=155;x+=13)box(town,x,1,570,10,3,53,'#b08c62');
  for(const x of [-138,138]){box(town,x,7,550,9,14,9,'#384c4b');box(town,x,14,550,24,4,6,'#384c4b');}
  for(const x of [-112,106]){box(town,x,10,580,21,20,21,'#9f7950');box(town,x,21,580,24,3,24,'#c1a072');}
  for(const z of [385,458]){box(town,-82,-3,z,150,8,29,'#98734e');for(const x of [-145,-70])box(town,x,-21,z,7,46,7,'#655440');}
  for(let i=0;i<4;i++){const x=-110+i*37;box(town,x,15,365,25,30,21,'#a58054');box(town,x,31,365,28,3,24,'#cfad79');}
  // Slatted market booths and cloth awnings make the waterfront readable from sea.
  for(let i=0;i<3;i++){const x=200+i*33;box(town,x,14,220,27,28,23,'#a17851');box(town,x,39,220,32,3,34,i%2?'#d4ac59':p.roof);for(const z of [205,235])box(town,x-13,22,z,3,44,3,'#715d42');}
for(let z=320;z<640;z+=24){box(town,0,4,z,44,3,3,'#b39568');for(const x of [-24,24])box(town,x,-24,z,5,55,5,'#63513f');}
  for(const x of [-150,-90,90,150])box(town,x,-20,570,9,60,9,'#67523c');
  for(const id of ['board','market','crew','yard','story'])building(town,id,p);
  for(const [x,z]of [[-55,120],[55,80],[-90,260],[70,360]]){box(town,x,26,z,3,52,3,'#5f513f');lantern(town,x,50,z,75,z===120);mesh(town,new T.ConeGeometry(9,6,4),'#51594c',x,60,z);}
 }
 function draw(mode){const night=Math.max(0,Math.min(1,(.55-(motion.state.daylight??1))/.4));for(const l of lamps){l.bulb.material.emissiveIntensity=night*1.8;l.pool.visible=night>0;l.pool.material.opacity=night;if(l.point)l.point.intensity=night*1.8;}for(const e of entries){const surf=e.g.getObjectByName('shore-breakers');if(surf){surf.scale.setScalar(1+Math.sin(motion.state.time*.7)*.006);surf.children.forEach(m=>m.material.opacity=.35+.16*Math.sin(motion.state.time*.8));}}const s=motion.state,a=s.heading*Math.PI/180;for(const {g,island}of entries){const n=island.north-s.north,e=island.east-s.east;g.visible=mode==='ship'&&Math.hypot(n,e)<9500;g.position.set(310+n*Math.cos(a)+e*Math.sin(a),0,e*Math.cos(a)-n*Math.sin(a));g.rotation.y=a;}}
 return {draw,entries,buildings,lamps,reveal,resetRoofs};
};
