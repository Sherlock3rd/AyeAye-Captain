/* Transient debris renderer: shared meshes, bounded pools, 60 Hz integration. */
(function(root){'use strict';
root.ShipDestructionView={create(T,scene,player,enemy){
 const D=root.ShipDestruction,bodies=[],sprays=[],seen=new Map();let accumulator=0,time=0,impacts=0,peak=0;
 const splinterGeo=new T.BoxGeometry(1,1,1),splinterMat=new T.MeshStandardMaterial({color:0xb88b52,roughness:.85});
 const splashGeo=new T.SphereGeometry(1,6,4),splashMat=new T.MeshBasicMaterial({color:0xc8eff1,transparent:true,opacity:.65,depthWrite:false});
 const dustMat=new T.MeshBasicMaterial({color:0x9d8a6b,transparent:true,opacity:.3,depthWrite:false});
 let seed=8472;function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 function removeBody(body){scene.remove(body.mesh);}
 function clear(view){for(let i=bodies.length-1;i>=0;i--)if(!view||bodies[i].view===view){removeBody(bodies[i]);bodies.splice(i,1);}for(let i=sprays.length-1;i>=0;i--)if(!view||sprays[i].view===view){scene.remove(sprays[i].mesh);sprays.splice(i,1);}}
 function puff(x,y,z,view,water){
  for(let i=0;i<(water?6:5);i++){
   if(sprays.length>=90){scene.remove(sprays[0].mesh);sprays.shift();}
   const mesh=new T.Mesh(splashGeo,water?splashMat:dustMat);mesh.position.set(x,y,z);scene.add(mesh);
   sprays.push({mesh,view,x,y,z,vx:(random()-.5)*5,vy:water?2+random()*4:random()*2,vz:(random()-.5)*5,age:0,water});
  }
 }
 function body(mesh,view,radius,big){
  while(bodies.length>=144){const i=bodies.findIndex(b=>!b.big);const index=i<0?0:i;removeBody(bodies[index]);bodies.splice(index,1);}
  scene.add(mesh);const p=mesh.position,r=mesh.rotation,dir=mesh.position.clone().sub(view.root.position);dir.y=0;if(dir.lengthSq()<.01)dir.set(0,0,1);dir.normalize();
  const b={mesh,view,big,radius,age:0,wet:false,x:p.x,y:p.y,z:p.z,rx:r.x,ry:r.y,rz:r.z,vx:dir.x*(2+random()*3),vy:big?2:2+random()*6,vz:dir.z*(2+random()*3),wx:(random()-.5)*(big?1.4:9),wy:(random()-.5)*(big?.5:8),wz:(random()-.5)*(big?1.4:9)};
  bodies.push(b);peak=Math.max(peak,bodies.length);return b;
 }
 function detach(view,id,animate){
  const original=view.parts[id];if(!original)return;original.visible=false;if(!animate)return;
  const clone=original.clone(true);clone.visible=true;const p=new T.Vector3(),q=new T.Quaternion(),scale=new T.Vector3();original.matrixWorld.decompose(p,q,scale);clone.position.copy(p);clone.quaternion.copy(q);clone.scale.copy(scale);
  clone.traverse(o=>{o.userData={};});
  const def=D.defs.find(d=>d.id===id),radius=def.kind==='mast'?1.8:def.kind==='deck'?1.9:.8;
  const b=body(clone,view,radius,true);if(def.kind==='mast'){b.wx=.65*(random()>.5?1:-1);b.wz=.3;}
  puff(p.x,p.y,p.z,view,false);
  for(let i=0;i<7;i++){const piece=new T.Mesh(splinterGeo,splinterMat);piece.position.copy(p).add(new T.Vector3((random()-.5)*2,random()*1.3,(random()-.5)*2));piece.scale.set(.2+random()*.5,.08+random()*.16,.5+random()*1.5);piece.castShadow=false;body(piece,view,.16,false);}
 }
 function syncShip(view,state){
  const prior=seen.get(view),structure=state?.structure;
  if(!structure){if(prior){clear(view);seen.delete(view);}return;}
  if(!prior||prior.structure!==structure){clear(view);for(const [id,p]of Object.entries(view.parts))p.visible=!structure.parts[id].detached;seen.set(view,{structure,revision:structure.revision,missing:new Set(D.defs.filter(p=>structure.parts[p.id].detached).map(p=>p.id))});return;}
  if(prior.revision===structure.revision)return;
  for(const def of D.defs)if(structure.parts[def.id].detached&&!prior.missing.has(def.id)){detach(view,def.id,true);prior.missing.add(def.id);}
  prior.revision=structure.revision;
 }
 function sync(state){syncShip(player,state);syncShip(enemy,state.combat?.enemy);}
 function advance(dt,clock){
  accumulator+=Math.min(.1,Math.max(0,dt));let steps=0;
  while(accumulator>=1/60&&steps++<6){const step=1/60;time+=step;accumulator-=step;
   for(const b of bodies)if(D.integrate(b,step,time)){impacts++;puff(b.x,.1,b.z,b.view,true);}
   // Pair contacts for nearby debris. The pool cap also bounds the broad phase.
   for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++)if(bodies[i].view===bodies[j].view&&Math.abs(bodies[i].x-bodies[j].x)<4&&Math.abs(bodies[i].z-bodies[j].z)<4)D.collide(bodies[i],bodies[j]);
   for(let i=bodies.length-1;i>=0;i--){const b=bodies[i];if(b.age>(b.big?24:10)||b.y< -30){removeBody(b);bodies.splice(i,1);continue;}b.mesh.position.set(b.x,b.y,b.z);b.mesh.rotation.set(b.rx,b.ry,b.rz);}
   for(let i=sprays.length-1;i>=0;i--){const p=sprays[i];p.age+=step;if(p.age>(p.water?1:1.7)){scene.remove(p.mesh);sprays.splice(i,1);continue;}p.vy-=(p.water?5:0)*step;p.x+=p.vx*step;p.y+=p.vy*step;p.z+=p.vz*step;p.mesh.position.set(p.x,p.y,p.z);p.mesh.scale.setScalar(p.water?.09+Math.sin(p.age*Math.PI)*.2:.3+p.age*.8);}
  }
 }
 return{sync,advance,stats:()=>({bodies:bodies.length,sprays:sprays.length,peak,waterContacts:impacts,cap:144}),inspect:()=>bodies.map(({x,y,z,rx,ry,rz,age,big})=>({x,y,z,rx,ry,rz,age,big})),clear:()=>clear()};
}};
})(window);
