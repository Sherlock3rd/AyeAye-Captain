/* High-contrast foam ribbons sampled against the same live sea surface. */
window.DeckWake=function(scene){
 const T=THREE,max=13*2*36*6,positions=new Float32Array(max*3),colors=new Float32Array(max*3),geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(positions,3));geometry.setAttribute('color',new T.BufferAttribute(colors,3));
 const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.82,depthWrite:false,depthTest:false}));mesh.name='All-vessel bow wash and trailing foam';mesh.renderOrder=1;mesh.frustumCulled=false;scene.add(mesh);
 function draw(s,inspect){mesh.visible=!inspect;let count=0;const ships=[{north:s.north,east:s.east,heading:s.heading,speed:s.speed,own:true,small:s.shipId==='cutter2'},...(s.trafficWakes||[])];
  for(const ship of ships.slice(0,13)){if(!(ship.speed>.3))continue;const ownScale=ship.own?(s.shipScale?.[0]||1):1,small=ship.small,stern=small?100:ship.own?166*ownScale:100,width=small?24:ship.own?43*(s.shipScale?.[2]||1):31,scale=Math.min(1,ship.speed/7),len=100+scale*360;
   const a=(ship.heading-s.heading)*Math.PI/180,b=s.heading*Math.PI/180,n=ship.north-s.north,e=ship.east-s.east,cx=310+n*Math.cos(b)+e*Math.sin(b),cz=e*Math.cos(b)-n*Math.sin(b);
   const point=(x,z)=>{const X=cx+x*Math.cos(a)-z*Math.sin(a),Z=cz+x*Math.sin(a)+z*Math.cos(a);return [X,DeckWaves.surface(s,X,Z)+2.8,Z]};
   for(const side of [-1,1])for(let i=0;i<36;i++){
    if(i%5===Math.floor(s.time*5)%5)continue;
    const u=i/36,v=(i+.68)/36,spread=t=>side*(width+len*t*.21+Math.sin(t*28-s.time*4)*3),thickness=2+scale*3;
    const A=point(-stern-u*len,spread(u)-thickness),B=point(-stern-v*len,spread(v)-thickness),C=point(-stern-v*len,spread(v)+thickness),D=point(-stern-u*len,spread(u)+thickness),fade=.95-u*.42;
    for(const p of [A,B,C,A,C,D]){positions.set(p,count*3);colors.set([.76*fade,.96*fade,fade],count*3);count++;}
   }
  }
  geometry.setDrawRange(0,count);geometry.attributes.position.needsUpdate=true;geometry.attributes.color.needsUpdate=true;
 }
 return {mesh,draw};
};
