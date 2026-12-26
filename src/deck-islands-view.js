window.DeckIslandsView=function(scene,motion){
 const T=THREE,entries=[];
 const mesh=(g,geo,color,x,y,z)=>{const m=new T.Mesh(geo,new T.MeshLambertMaterial({color}));m.position.set(x,y,z);g.add(m);return m};
 const box=(g,x,y,z,w,h,d,c)=>mesh(g,new T.BoxGeometry(w,h,d),c,x,y,z);
 for(const island of DeckWorld.islands){const g=new T.Group();g.name=island.name;scene.add(g);entries.push({g,island});
  mesh(g,new T.CylinderGeometry(island.r*.93,island.r,28,13),island.color,0,-61,0);
  mesh(g,new T.CylinderGeometry(island.r*.64,island.r*.9,75,11),island.port?'#65936b':'#637e65',0,-22,0);
  mesh(g,new T.ConeGeometry(island.r*.42,island.r*.42,7),'#727f78',-60,40,40);
  for(let i=0;i<9;i++){const a=i*2.4,r=island.r*(.3+.045*i),x=Math.cos(a)*r,z=Math.sin(a)*r;box(g,x,18,z,10,70,10,'#87633f');const leaf=mesh(g,new T.ConeGeometry(35,60,5),'#376d54',x,66,z);leaf.rotation.z=.12*Math.sin(i);}
  if(island.port){const p=DeckWorld.ports.find(p=>p.id===island.port),side=p.id==='a'?1:-1;
   box(g,0,-34,side*430,420,14,100,'#a27b50');box(g,0,-34,side*255,70,14,290,'#a27b50');
   for(let i=-2;i<=2;i++){box(g,i*90,-61,side*400,14,70,14,'#634e39');box(g,i*90,-61,side*470,14,70,14,'#634e39');}
   for(let i=0;i<4;i++){const x=(i-1.5)*100,z=side*170;box(g,x,3,z,70,68,68,'#e5d6ac');const roof=mesh(g,new T.ConeGeometry(58,38,4),p.roof,x,56,z);roof.rotation.y=Math.PI/4;box(g,x,0,z+side*35,18,35,3,'#4e5148');}
   mesh(g,new T.CylinderGeometry(20,32,140,9),'#f0dfb5',-200,65,-70);mesh(g,new T.ConeGeometry(37,28,9),p.roof,-200,148,-70);mesh(g,new T.SphereGeometry(15,8,6),'#ffe797',-200,135,-70);
   box(g,180,-30,side*370,100,12,160,'#6c5d49');
  }
 }
 function draw(mode){const s=motion.state,a=s.heading*Math.PI/180;for(const {g,island}of entries){const n=island.north-s.north,e=island.east-s.east;g.visible=mode==='ship'&&Math.hypot(n,e)<9500;g.position.set(310+n*Math.cos(a)+e*Math.sin(a),0,e*Math.cos(a)-n*Math.sin(a));g.rotation.y=a;}}
 return {draw,entries};
};
