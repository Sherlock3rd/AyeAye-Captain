window.DeckIslandsView=function(scene,motion){
 const T=THREE,entries=[],materials=new Map();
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
 function building(g,id,p){const q=DeckShore.locations[id],colors={board:'#d9bc86',market:'#d2ad76',crew:'#c6a17c',yard:'#958979',story:'#e2d9b5'},z=q.z-40;
  if(id==='story'){mesh(g,new T.CylinderGeometry(19,30,116,10),colors[id],q.x,58,z);for(const y of [32,72])mesh(g,new T.CylinderGeometry(24,24,7,10),p.roof,q.x,y,z);mesh(g,new T.CylinderGeometry(21,21,21,8),'#ffe6a1',q.x,121,z);mesh(g,new T.ConeGeometry(33,22,8),p.roof,q.x,143,z);return;}
  const w=id==='crew'?106:id==='yard'?112:82,h=id==='crew'?67:47;
  box(g,q.x,h/2,z,w,h,70,colors[id]);for(const x of [-w/2,w/2])box(g,q.x+x,h/2,z+36,5,h+5,5,'#5b493b');
  const roofShape=new T.Shape();roofShape.moveTo(-w*.61,0);roofShape.lineTo(0,35);roofShape.lineTo(w*.61,0);roofShape.closePath();
  const roof=mesh(g,new T.ExtrudeGeometry(roofShape,{depth:86,bevelEnabled:false}),p.roof,q.x,h-3,z-43);
  for(const side of [-1,1]){const fascia=box(g,q.x+side*w*.3,h+14,z+44,w*.68,4,4,'#dec89a');fascia.rotation.z=-side*Math.atan2(35,w*.61);}
  box(g,q.x,h+33,z,5,5,90,'#c5b58b');
  for(let k=0;k<3;k++)box(g,q.x,h*(k+1)/4,z+36,w,2,2,'#ab8d64');
  if(id==='crew'){box(g,q.x,32,z+48,w+18,4,28,'#96734c');for(let k=-3;k<=3;k++)box(g,q.x+k*16,44,z+61,3,23,3,'#dfc58e');box(g,q.x,56,z+61,w+18,3,3,'#b89c6c');}
  box(g,q.x,16,z+36,21,32,3,'#3c403a');for(const x of [-w*.32,w*.32]){box(g,q.x+x,27,z+36,17,18,3,'#345a60');box(g,q.x+x,27,z+38,2,18,2,'#d1bc8f');}
  box(g,q.x,35,q.z-1,w+14,4,29,id==='market'?'#e0bb5b':p.roof);for(const x of [-w/2,w/2])box(g,q.x+x,17,q.z+12,3,34,3,'#70583f');
  for(let i=0;i<3;i++){const x=q.x+w*.65+i*13;mesh(g,new T.CylinderGeometry(7,7,15,8),'#8c6744',x,7,q.z-14);mesh(g,new T.CylinderGeometry(7.4,7.4,2,8),'#4e5751',x,10,q.z-14);}
  if(id==='yard'){box(g,q.x+4,5,q.z+45,102,9,27,'#775a43');for(let i=-2;i<=2;i++)box(g,q.x+i*19,16,q.z+45,4,25,32,'#b18c61');}
 }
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
  for(const [x,z]of [[-55,120],[55,80],[-90,260],[70,360]]){box(town,x,26,z,3,52,3,'#5f513f');box(town,x,50,z,10,13,10,'#ffdb88');mesh(town,new T.ConeGeometry(9,6,4),'#51594c',x,60,z);}
 }
 function draw(mode){const s=motion.state,a=s.heading*Math.PI/180;for(const {g,island}of entries){const n=island.north-s.north,e=island.east-s.east;g.visible=mode==='ship'&&Math.hypot(n,e)<9500;g.position.set(310+n*Math.cos(a)+e*Math.sin(a),0,e*Math.cos(a)-n*Math.sin(a));g.rotation.y=a;}}
 return {draw,entries};
};
