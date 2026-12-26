window.DeckShoreView=function({shore,ports,sim,rescue,scene,camera,islandsView,sailors,person,stage,clearInput}){
 const T=THREE,$=id=>document.getElementById(id),make=(tag,id,html)=>{const e=document.createElement(tag);e.id=id;e.innerHTML=html;document.body.append(e);return e};
 const bar=make('section','shore-toolbar','<div class="shore-heading"><div><small>OUTPOST / 港口生活</small><h2 id="shore-title"></h2></div><span id="shore-status"></span></div><div class="shore-footer"><details id="shore-places"><summary>地点与岛民</summary><div id="shore-destinations"></div><div id="shore-residents"></div></details><button id="shore-crew-overview">船员</button><button id="shore-camera" title="回到岛屿全景" aria-label="回到岛屿全景">◎</button><button id="shore-recall">召回登船 · 收锚</button></div><p class="shore-hint">滚轮 / 双指缩放 · 拖动环视 · 右键 / 双指平移 · 近看点屋顶，拉到最远复原</p>');
 const gold=make('div','gold-resource','');gold.setAttribute('aria-live','off');
 const chat=make('dialog','shore-dialogue','<button id="shore-talk-close" aria-label="结束交谈">×</button><h2 id="shore-talk-title"></h2><div id="shore-talk-lines"></div><button id="shore-talk-service">办理事务</button>');
 const marker=new T.Mesh(new T.RingGeometry(8,10,32),new T.MeshBasicMaterial({color:'#ffe1a0',side:T.DoubleSide}));marker.rotation.x=-Math.PI/2;
 const puppets=sim.crew.map(c=>person(scene,c.id)),locals=Array.from({length:7},(_,i)=>person(scene,8+i));
 for(const [id,p]of Object.entries(shore.locations)){const b=document.createElement('button');b.id='shore-go-'+id;b.textContent=p.name;b.onclick=()=>{clearInput();$('shore-places').open=false;shore.go(id)};$('shore-destinations').append(b);}
 const orbit={yaw:.46,tilt:.79,zoom:1,panX:0,panZ:0},smooth={...orbit};let wasActive=false,lastPort=null,lastPose=null,transition=null;
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const ray=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),-4);
 function town(){return islandsView.entries.find(e=>e.island.port===ports.state.docked)?.town;}
 function point(x,z,y=0){return town()?.localToWorld(new T.Vector3(x,y,z));}
 function rotate(dx,dy){orbit.yaw+=dx*.006;orbit.tilt=clamp(orbit.tilt+dy*.005,.25,1.35);}
 function screenPoint(x,y){const rect=stage.getBoundingClientRect();ray.setFromCamera(new T.Vector2((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2),camera);return ray.ray.intersectPlane(ground,new T.Vector3());}
 function magnify(f,x,y){const next=clamp(orbit.zoom*f,.65,8),before=orbit.zoom;if(next===before)return;
  if(Number.isFinite(x)&&Number.isFinite(y)&&town()){const world=screenPoint(x,y);if(world){const p=town().worldToLocal(world),k=1-before/next;orbit.panX=clamp(orbit.panX+(p.x-orbit.panX)*k,-550,550);orbit.panZ=clamp(orbit.panZ+(p.z-orbit.panZ)*k,-400,800);}}
  orbit.zoom=next;if(next<=.651){islandsView.resetRoofs(ports.state.docked);orbit.panX=orbit.panZ=0;}
 }
 function pan(dx,dy){const size=Math.max(1260,1200*stage.clientHeight/stage.clientWidth)/orbit.zoom,k=size/stage.clientHeight,a=orbit.yaw-(town()?.parent.rotation.y||0)-(town()?.rotation.y||0);orbit.panX=clamp(orbit.panX-dx*k*Math.cos(a)+dy*k*Math.sin(a)/Math.max(.3,Math.sin(orbit.tilt)),-550,550);orbit.panZ=clamp(orbit.panZ+dx*k*Math.sin(a)+dy*k*Math.cos(a)/Math.max(.3,Math.sin(orbit.tilt)),-400,800);}
 function reset(){Object.assign(orbit,{yaw:.46+(ports.state.docked==='b'?Math.PI:0),tilt:.79,zoom:.65,panX:0,panZ:0});islandsView.resetRoofs(ports.state.docked);}
 function showTalk(r){const d=shore.dialogue(r);$('shore-talk-title').textContent=d.title;$('shore-talk-lines').replaceChildren(...d.lines.map(text=>{const p=document.createElement('p');p.textContent=text;return p;}));$('shore-talk-service').hidden=!d.service;$('shore-talk-service').onclick=()=>{chat.close();shore.go(d.service)};if(!chat.open)chat.showModal();}
 $('shore-talk-close').onclick=()=>chat.close();chat.addEventListener('close',()=>shore.state.talking=null);
 $('shore-crew-overview').onclick=()=>{clearInput();$('routine-open').click()};
 $('shore-recall').onclick=()=>{clearInput();$('shore-places').open=false;shore.recall()};$('shore-camera').onclick=reset;
 function populate(){const container=$('shore-residents');container.replaceChildren();for(const r of shore.state.residents){const b=document.createElement('button');b.id='shore-talk-'+r.id;b.textContent=r.name+' · '+r.role;b.onclick=()=>{clearInput();$('shore-places').open=false;shore.converse(r.id)};container.append(b);}}
 function poseActor(m,a){const l=DeckHarborGeometry.layout(ports.state.docked),height=5*Math.min(1,Math.max(0,(l.shipZ-a.z)/80));m.root.visible=true;m.root.position.copy(point(a.x,a.z,height));const forward=point(a.x+Math.sin(a.heading),a.z+Math.cos(a.heading),height);m.root.lookAt(forward);const swing=a.moving?Math.sin(a.stride)*.42:0;for(const [part,dir]of [['legL',1],['legR',-1],['armL',-1],['armR',1]])m.parts[part].rotation.x=swing*dir;m.parts.body.position.y=a.moving?Math.abs(Math.sin(a.stride))*.32:Math.sin(shore.state.clock*1.7+a.id)*.10;}
 function draw(clock,frameDt=.016){
  const active=!!ports.state.docked,dt=Math.max(0,Math.min(.1,frameDt));document.body.classList.toggle('in-harbor',active);bar.hidden=!active;
  gold.textContent='金币 '+ports.state.gold+' · 日薪 '+ports.dailyWages()+(ports.debt()?' · 欠薪 '+ports.debt():'');
  puppets.forEach(m=>m.root.visible=false);locals.forEach(m=>m.root.visible=false);marker.visible=active;
  if(active!==wasActive){transition=lastPose?{from:lastPose,time:0}:null;wasActive=active;if(active){Object.assign(orbit,{yaw:.46+(ports.state.docked==='b'?Math.PI:0),tilt:.79,zoom:1,panX:0,panZ:0});Object.assign(smooth,orbit);islandsView.resetRoofs(ports.state.docked);}else {chat.close();$('shore-places').open=false;}}
  const t=active?town():null;
  if(active&&t){
   if(lastPort!==ports.state.docked){lastPort=ports.state.docked;populate();}
   t.updateWorldMatrix(true,true);const k=1-Math.exp(-dt*12);for(const key of Object.keys(orbit))smooth[key]+=(orbit[key]-smooth[key])*k;
   const w=stage.clientWidth,h=stage.clientHeight,ratio=w/h,center=point(smooth.panX,smooth.panZ,14),size=Math.max(1260,1200*h/w)/smooth.zoom;
   const radius=Math.max(2100,size*1.8),flat=Math.cos(smooth.tilt)*radius;
   camera.position.copy(center).add(new T.Vector3(Math.sin(smooth.yaw)*flat,Math.sin(smooth.tilt)*radius,Math.cos(smooth.yaw)*flat));camera.lookAt(center);
   camera.top=size*.42;camera.bottom=-size*.58;camera.right=size*ratio/2;
  }
  if(transition){transition.time+=dt;const t=clamp(transition.time/2.4,0,1),k=t*t*t*(10+t*(-15+6*t)),p=transition.from;
   camera.position.lerpVectors(p.position,camera.position,k);camera.quaternion.slerpQuaternions(p.quaternion,camera.quaternion,k);camera.top=p.top+(camera.top-p.top)*k;camera.bottom=p.bottom+(camera.bottom-p.bottom)*k;camera.right=p.right+(camera.right-p.right)*k;if(t>=1)transition=null;
  }
  camera.left=-camera.right;camera.far=Math.max(12000,camera.position.length()*2+3000);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  lastPose={position:camera.position.clone(),quaternion:camera.quaternion.clone(),top:camera.top,bottom:camera.bottom,right:camera.right};
  if(!active||!t)return;
  const captain=shore.state.actors[6];if(!captain)return;
  for(const a of shore.state.actors){const c=sim.crew[a.id];if(!c.portAway||c.ashore)continue;sailors[a.id].root.visible=false;poseActor(puppets[a.id],a);}
  shore.state.residents.forEach((a,i)=>poseActor(locals[i],a));
  if(marker.parent!==t)t.add(marker);marker.position.set(captain.x,4.4,captain.z);
  $('shore-title').textContent=ports.port().name;$('shore-status').textContent=shore.state.recalling?'全员返船后收锚，等待航向指示':captain.action;$('shore-recall').disabled=shore.state.recalling;
 }
 function tap(x,y){if(!ports.state.docked)return false;const w=stage.clientWidth,h=stage.clientHeight;
  if(orbit.zoom>=1.8){ray.setFromCamera(new T.Vector2(x/w*2-1,1-y/h*2),camera);const targets=islandsView.buildings.filter(b=>b.port===ports.state.docked);const hits=ray.intersectObjects(targets.map(b=>b.house),true);if(hits.length){let o=hits[0].object;while(o&&!o.userData.building)o=o.parent;if(o){islandsView.reveal(o.userData.building);return true;}}}
  let best=null,d=25;for(const r of shore.state.residents){const s=point(r.x,r.z,16).project(camera),dist=Math.hypot((s.x+1)*w/2-x,(1-s.y)*h/2-y);if(s.z>-1&&s.z<1&&dist<d){best=r;d=dist;}}if(best)return shore.converse(best.id);
  d=38;let loc=null;for(const [id,p]of Object.entries(shore.locations)){const s=point(p.x,p.z,15)?.project(camera);if(!s)continue;const n=Math.hypot((s.x+1)*w/2-x,(1-s.y)*h/2-y);if(n<d){d=n;loc=id;}}if(loc)shore.go(loc);return !!loc;
 }
 return {draw,tap,point,puppets,locals,orbit,rotate,magnify,pan,reset,showTalk,get transitioning(){return !!transition}};
};