/* World-space strata, talus and pine stands. Each wedge shares its two
   seams with its neighbours. The same reef radius drives the surf shader. */
window.DeckPvpCanyon=function(scene,camera){
 'use strict';
 const T=THREE,{sin,cos,PI,max}=Math,{arena}=DeckPvp;
 const rock=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 const land=new T.Group(),tau=2*PI,count=56,step=12,n=count*step,scale=tau/n;
 land.name='峡谷 / 岩壁';scene.add(land);
 const profiles=[],random=DeckGunnery.source(70931),c=new T.Color();
 const point=(a,r,y,d=0)=>[cos(a)*r-sin(a)*d,y,sin(a)*r+cos(a)*d];
 for(let i=0;i<n;i++){
   const a=i*scale,r=arena.radius;
   const uplift=sin(a*18)+.43*sin(a*57)+.51*cos(a*8);
   const high=332+uplift*89+random()*140,beach=13+random()*45;
   const shelf=beach+52+random()*52,peak=shelf+35+random()*95;
   profiles.push([[beach,-110],[beach,13+random()*8],[beach+14,high*.17],
     [shelf,high*.21],[shelf+8,high*.34],[shelf+22,high*.365],
     [shelf+15,high*.61],[peak,high*.64],[peak-5,high*.92],
     [peak+14,high*.97],[peak+17,high],[peak+180,high+random()*30],
     [710,high+90+random()*360],[1460,740+random()*345],[4600,480]]
     .map(([dr,h])=>point(a,r+dr,h)));
 }
 const colours=[0x3e4347,0x67473d,0xb47b4e,0x864834,0xe4ae66,0xab6042,
   0xde9a57,0xb76542,0xcf8051,0xf0b762,0x788238,0x675244,0x9e6448,0x7c4b39];
 // Lower only the bank between the camera and the ship. Use the
 // vertex bearing, not the wedge centre, so both sides of a seam agree.
 const cut=new T.Vector3();
 rock.onBeforeCompile=shader=>{
   shader.uniforms.bankCut={value:cut};
   shader.vertexShader='uniform vec3 bankCut;\n'+shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\ntransformed.y*=1.-bankCut.z*smoothstep(.04,.57,dot(normalize(position.xz),bankCut.xy));');
 };
 for(let j=0;j<count;j++){
   const vertices=[],colors=[];
   function face(a,b,d,tint,light=1){
     vertices.push(...a,...b,...d);
     c.set(tint).multiplyScalar(light);
     for(let k=0;k<3;k++)colors.push(c.r,c.g,c.b);
   }
   function patch(a,b,d,e,tint,light){
     face(a,b,d,tint,light);face(a,d,e,tint,light*.94);
   }
   function pillar(a,dr,y,dx,dz,height,base,top,tint,cap,sides=6){
     const corners=(radius,h)=>Array.from({length:sides},(_,k)=>{
       const t=tau*k/sides;
       return point(a,arena.radius+dr+dx*radius*cos(t),h,dz*radius*sin(t));
     });
     const low=corners(base,y),hi=corners(top,y+height);
     for(let k=0;k<sides;k++){
       const q=(k+1)%sides;
       patch(low[k],low[q],hi[q],hi[k],tint,.84+.05*(k%4));
       if(k>0&&k<sides-1)face(hi[0],hi[k],hi[q],cap);
     }
   }
   for(let k=0;k<step;k++){
     const i=j*step+k,a=i*scale,section=profiles[i],other=profiles[(i+1)%n];
     const shade=.79+random()*.36;
     for(let l=0;l<colours.length;l++){
       patch(section[l],other[l],other[l+1],section[l+1],colours[l],shade);
     }
     // Sea stacks, ledges and chips above the foam.
     for(let v=0;v<3;v++){
       const width=10+random()*30,h=14+random()*60;
       pillar(a+random()*scale,7+random()*58,-24,width,width*.86,h+24,1,.74,0x714735,0xc3844c,5);
     }
     if(i%3===1){
       const height=80+random()*142,w=32+random()*45;
       pillar(a,77,-16,w,54,height,1,.87,0x965039,0xe99b61);
       pillar(a,77,height-16,w,54,10,.9,.86,0xe59553,0x949040);
     }
     if(i%3===0){
       const ht=section[10][1],dr=Math.hypot(section[10][0],section[10][2])-arena.radius+54;
       const h=44+random()*72;
       pillar(a,dr,ht-33,5,5,60,1,1,0x563428,0x563428,4);
       pillar(a,dr,ht+10,h*.29,h*.29,h,.95,.05,0x285746,0x67824b,5);
       pillar(a,dr,ht+h*.47,h*.22,h*.22,h*.78,1,.03,0x42764b,0x71884c,5);
     }
   }
   // The warning pennants stand on their own stone foundations.
   const mid=(j+.5)*step*scale;
   pillar(mid,25,-21,31,31,62,1,.78,0x383538,0xe8ba70,8);
   for(let i=0;i<5;i++)pillar(mid,25,41+17*i,17,17,17,1-i*.075,.93-i*.075,i%2?0xf6d68e:0xce3825,0xf4c771,8);
   pillar(mid,25,126,15,15,8,1,1,0x502e2a,0xeeab59,8);
   pillar(mid,25,134,10,10,19,1,1,0xffbd35,0xffedaa);
   pillar(mid,25,153,17,17,15,1,.15,0x7f281f,0x5d3021);
   pillar(mid,25,161,2,2,65,1,1,0x663826,0xf4c94a,4);
   face(point(mid,arena.radius+25,221),point(mid,arena.radius+25,185),point(mid,arena.radius+25,204,64),0xff5525);
   const geometry=new T.BufferGeometry();
   geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
   geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   geometry.computeVertexNormals();geometry.computeBoundingSphere();
   const mesh=new T.Mesh(geometry,rock);
   mesh.name='峡谷 / 岩层 '+j;
   land.add(mesh);
 }
 const direction=new T.Vector3();
 return function draw(s,mode){
   land.visible=mode==='ship';
   if(!land.visible)return;
   const center=DeckTactics.local(s,arena),angle=s.heading*DeckTactics.rad;
   land.position.set(310+center.x,DeckWaves.mean,center.z);land.rotation.y=angle;
   // Cut away only the foreground rim, so a mast or wheel cannot be
   // hidden behind the near bank while the captain turns back.
   camera.getWorldDirection(direction);
   const edge=DeckPvp.clearance(s);
   cut.set(-direction.x*cos(angle)+direction.z*sin(angle),
     -direction.x*sin(angle)-direction.z*cos(angle),.87*max(0,1-edge/1300));
 };
};
