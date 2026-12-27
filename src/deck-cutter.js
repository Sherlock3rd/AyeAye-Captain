/* A separate open cutter, with one mast and no gun decks. */
window.DeckCutter=function(world,sailors){
 const T=THREE,root=new T.Group();root.name='Two-person open cutter';world.root.add(root);
 const batch=StackShip.batch,group=StackShip.group;
 const deck=-44,half=x=>Math.max(0,32*Math.sin(Math.PI*(x-205)/210)**.55);
 batch(root,p=>{
  for(let x=209;x<413;x+=4){const b=half(x);p(x,0,deck-4,4,b*2,4,'#b7824e');
   for(let y=-72;y<deck+9;y+=4){const breadth=b*(.55+.45*(y+72)/37);for(const side of [-1,1])p(x,side*breadth,y,4,3,4,y>deck?'#d7a76c':y<-61?'#3a3735':'#805036');}
   for(const side of [-1,1])p(x,side*b,deck+9,4,4,2,'#e3bd80');
  }
  p(310,0,-75,175,5,5,'#42382b');
  for(const x of [233,365]){p(x,0,deck+5,10,half(x)*1.8,3,'#986b44');}
  p(310,-8,deck,5,5,150,'#80502c');p(310,-8,102,6,6,4,'#d4ae67');
  p(252,-12,deck,4,4,13,'#765037');p(247,20,deck,14,14,10,'#9a724e');
 });
 const sail=group(root);sail.name='Single gaff sail';sail.position.set(310,-8,-8);
 const shape=new T.Shape();shape.moveTo(0,0);shape.lineTo(0,102);shape.lineTo(62,83);shape.lineTo(75,0);shape.closePath();
 const cloth=new T.Mesh(new T.ShapeGeometry(shape,12),new T.MeshLambertMaterial({color:'#f4e0ae',side:T.DoubleSide}));sail.add(cloth);
 batch(sail,p=>{p(37,0,-2,79,3,3,'#976337');p.line([0,0,103],[62,0,84],2.5,'#976337');});
 const wheel=group(root);wheel.position.set(245,-31,-12);wheel.rotation.y=Math.PI/2;
 const ring=new T.Mesh(new T.TorusGeometry(6.5,1.1,6,16),new T.MeshLambertMaterial({color:'#9b693c'}));wheel.add(ring);
 for(let i=0;i<6;i++){const spoke=new T.Mesh(new T.BoxGeometry(17,1.2,1.2),ring.material);spoke.rotation.z=i*Math.PI/3;wheel.add(spoke);}
 const rope=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(310,90,-8),new T.Vector3(325,-32,9)]),new T.LineBasicMaterial({color:'#c7a77b'}));root.add(rope);
 let hidden=[];function restore(){for(const [o,v]of hidden)o.visible=v;hidden=[];}
 function point(v){return v.set(240+(v.x-118)*.43,deck+(v.y<0?0:Math.max(0,v.y-31)*.12),v.z*.55);}
 function draw(s){const active=s.shipId==='cutter2';root.visible=active;
  if(active){const originals=world.root.children.filter(o=>o!==root&&!sailors.some(p=>p.root===o)&&!o.userData.cutterKeep);hidden=originals.map(o=>[o,o.visible]);for(const o of originals)o.visible=false;sail.scale.y=.25+.75*s.sail;wheel.rotation.z=-s.helmRudder*Math.PI/180||0;if(s.helmOwner===6)sailors[7].root.position.z+=20;}

 }
 return {root,point,draw,restore};
};
