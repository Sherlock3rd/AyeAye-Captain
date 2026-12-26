window.DeckIslandsView=function(scene,motion){
 const T=THREE,entries=[],materials=new Map();
 const mat=c=>{if(!materials.has(c))materials.set(c,new T.MeshLambertMaterial({color:c}));return materials.get(c)};
 const mesh=(g,geo,c,x,y,z)=>{const m=new T.Mesh(geo,mat(c));m.position.set(x,y,z);g.add(m);return m};
 const box=(g,x,y,z,w,h,d,c)=>mesh(g,new T.BoxGeometry(w,h,d),c,x,y,z);
 function path(g,a,b,width=30,color='#c9ad77'){const dx=b.x-a.x,dz=b.z-a.z,m=box(g,(a.x+b.x)/2,3,(a.z+b.z)/2,width,2,Math.hypot(dx,dz),color);m.rotation.y=Math.atan2(dx,dz);}
 function rock(g,x,z,r,h,c){const m=mesh(g,new T.DodecahedronGeometry(r,0),c,x,h*.3-15,z);m.scale.set(1,h/r,.8);m.rotation.set(.2,x*.01,.1);}
 function palm(g,x,z,h){const trunk=mesh(g,new T.CylinderGeometry(2,5,h,5),'#886347',x,h/2,z);trunk.rotation.z=.13;for(let i=0;i<6;i++){const leaf=box(g,x+Math.cos(i*Math.PI/3)*18,h,z+Math.sin(i*Math.PI/3)*18,12,2,48,'#347f60');leaf.rotation.y=-i*Math.PI/3+Math.PI/2;leaf.rotation.z=.18;}}
 function building(g,id,p){const q=DeckShore.locations[id],colors={board:'#d9bc86',market:'#d2ad76',crew:'#c6a17c',yard:'#958979',story:'#e2d9b5'},z=q.z-40;
  if(id==='story'){mesh(g,new T.CylinderGeometry(19,30,116,10),colors[id],q.x,58,z);for(const y of [32,72])mesh(g,new T.CylinderGeometry(24,24,7,10),p.roof,q.x,y,z);mesh(g,new T.CylinderGeometry(21,21,21,8),'#ffe6a1',q.x,121,z);mesh(g,new T.ConeGeometry(33,22,8),p.roof,q.x,143,z);return;}
  const w=id==='crew'?106:id==='yard'?112:82,h=id==='crew'?67:47;
  box(g,q.x,h/2,z,w,h,70,colors[id]);for(const x of [-w/2,w/2])box(g,q.x+x,h/2,z+36,5,h+5,5,'#5b493b');
  const roof=mesh(g,new T.CylinderGeometry(0,1,1,4),p.roof,q.x,h+17,z);roof.scale.set(w*.8,34,65);roof.rotation.y=Math.PI/4;
  box(g,q.x,16,z+36,21,32,3,'#3c403a');for(const x of [-w*.32,w*.32]){box(g,q.x+x,27,z+36,17,18,3,'#345a60');box(g,q.x+x,27,z+38,2,18,2,'#d1bc8f');}
  box(g,q.x,35,q.z-1,w+14,4,29,id==='market'?'#e0bb5b':p.roof);for(const x of [-w/2,w/2])box(g,q.x+x,17,q.z+12,3,34,3,'#70583f');
  for(let i=0;i<3;i++){const x=q.x+w*.65+i*13;mesh(g,new T.CylinderGeometry(7,7,15,8),'#8c6744',x,7,q.z-14);mesh(g,new T.CylinderGeometry(7.4,7.4,2,8),'#4e5751',x,10,q.z-14);}
  if(id==='yard'){box(g,q.x+4,5,q.z+45,102,9,27,'#775a43');for(let i=-2;i<=2;i++)box(g,q.x+i*19,16,q.z+45,4,25,32,'#b18c61');}
 }
 for(const island of DeckWorld.islands){const g=new T.Group();g.name=island.name;scene.add(g);const entry={g,island};entries.push(entry);
  if(!island.port){rock(g,0,0,island.r,island.r*.55,island.color);for(let i=0;i<7;i++)palm(g,Math.cos(i*2.4)*island.r*.55,Math.sin(i*2.4)*island.r*.55,65);continue;}
  const p=DeckWorld.ports.find(p=>p.id===island.port),town=new T.Group();g.add(town);entry.town=town;if(p.id==='b')town.rotation.y=Math.PI;
  const shape=new T.Shape();for(let i=0;i<=36;i++){const a=i/36*Math.PI*2,r=island.r*(.91+.06*Math.sin(i*2.1)+.035*Math.cos(i*3.7)),x=Math.cos(a)*r,z=Math.sin(a)*r;i?shape.lineTo(x,z):shape.moveTo(x,z);}
  const land=mesh(town,new T.ExtrudeGeometry(shape,{depth:48,bevelEnabled:true,bevelSize:13,bevelThickness:10,bevelSegments:1,steps:1}),p.id==='a'?'#dec696':'#c7b99b',0,-8,0);land.rotation.x=Math.PI/2;
  for(let i=0;i<7;i++)rock(town,-220+i*61,-285-Math.sin(i)*15,32+i%3*9,35+i%3*18,p.id==='a'?'#728276':'#717477');
  for(let i=0;i<5;i++){const patch=mesh(town,new T.CircleGeometry(40+i*4,9),'#75916a',-240+i*100,2,-190);patch.rotation.x=-Math.PI/2;}
  for(let i=0;i<10;i++){const a=i*2.1;palm(town,Math.cos(a)*290,Math.sin(a)*230,58+i%3*14);}
  mesh(town,new T.CylinderGeometry(65,69,3,14),'#bca579',0,3,100);
  for(const [a,b]of DeckShore.edges)path(town,DeckShore.nodes[a],DeckShore.nodes[b],a==='ship'||a==='dock'?44:30,a==='ship'||a==='dock'?'#a38159':'#c9ad77');
  if(p.id==='b')path(town,{x:0,z:650},{x:0,z:750},44,'#a38159');
  box(town,0,-4,570,330,8,54,'#99754f');for(let z=320;z<640;z+=24){box(town,0,4,z,44,3,3,'#b39568');for(const x of [-24,24])box(town,x,-24,z,5,55,5,'#63513f');}
  for(const x of [-150,-90,90,150])box(town,x,-20,570,9,60,9,'#67523c');
  for(const id of ['board','market','crew','yard','story'])building(town,id,p);
  for(const [x,z]of [[-55,120],[55,80],[-90,260],[70,360]]){box(town,x,26,z,3,52,3,'#5f513f');box(town,x,50,z,10,13,10,'#ffdb88');mesh(town,new T.ConeGeometry(9,6,4),'#51594c',x,60,z);}
 }
 function draw(mode){const s=motion.state,a=s.heading*Math.PI/180;for(const {g,island}of entries){const n=island.north-s.north,e=island.east-s.east;g.visible=mode==='ship'&&Math.hypot(n,e)<9500;g.position.set(310+n*Math.cos(a)+e*Math.sin(a),0,e*Math.cos(a)-n*Math.sin(a));g.rotation.y=a;}}
 return {draw,entries};
};
