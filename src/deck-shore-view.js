window.DeckShoreView=function({shore,ports,sim,rescue,scene,camera,islandsView,sailors,person,stage,clearInput}){
 const T=THREE,$=id=>document.getElementById(id),make=(tag,id,html)=>{const e=document.createElement(tag);e.id=id;e.innerHTML=html;document.body.append(e);return e};
 const bar=make('section','shore-toolbar','<div><small>OUTPOST / 港口生活</small><h2 id="shore-title"></h2><p id="shore-status"></p></div><div id="shore-destinations"></div><div class="shore-footer"><button id="shore-recall">召回登船 · 收锚</button><button id="shore-camera">复位视角</button><button id="shore-higher" aria-label="抬高港口镜头">抬高</button><button id="shore-lower" aria-label="降低港口镜头">降低</button><button id="shore-near" aria-label="拉近港口镜头">拉近</button><button id="shore-far" aria-label="拉远港口镜头">拉远</button><button id="shore-crew-overview">船员总览</button><button id="shore-roster-toggle">船员动向</button><button id="shore-pause">暂停 / 继续</button></div>');
 const roster=make('section','shore-roster','');roster.hidden=true;
 const gold=make('div','gold-resource','');gold.setAttribute('aria-live','off');
 const marker=new T.Mesh(new T.RingGeometry(8,10,32),new T.MeshBasicMaterial({color:'#ffe1a0',side:T.DoubleSide}));marker.rotation.x=-Math.PI/2;
 const puppets=sim.crew.map(c=>person(scene,c.id));
 const labels=Object.entries(shore.locations).map(([id,p])=>{const e=make('button','shore-label-'+id,p.name);e.className='shore-label';e.onclick=()=>{clearInput();shore.go(id)};const b=document.createElement('button');b.id='shore-go-'+id;b.textContent=p.name;b.onclick=e.onclick;$('shore-destinations').append(b);return {id,p,e};});
 let lastRoster=-1,wasActive=false,blend=0,lastTime=performance.now(),pose=null;
 const orbit={yaw:.46,tilt:.79,zoom:1};
 function rotate(dx,dy){orbit.yaw+=dx*.006;orbit.tilt=Math.max(.25,Math.min(1.35,orbit.tilt+dy*.005));}
 function magnify(f){orbit.zoom=Math.max(.65,Math.min(2.8,orbit.zoom*f));}
 function reset(){Object.assign(orbit,{yaw:.46+(ports.state.docked==='b'?Math.PI:0),tilt:.79,zoom:1});}
 $('shore-higher').onclick=()=>rotate(0,28);$('shore-lower').onclick=()=>rotate(0,-28);
 $('shore-near').onclick=()=>magnify(1.2);$('shore-far').onclick=()=>magnify(1/1.2);
 $('shore-crew-overview').onclick=()=>{clearInput();$('routine-open').click()};
 $('shore-pause').onclick=()=>$('pause').click();
 $('shore-recall').onclick=()=>{clearInput();shore.recall()};$('shore-camera').onclick=reset;$('shore-roster-toggle').onclick=()=>roster.hidden=!roster.hidden;
 function town(){return islandsView.entries.find(e=>e.island.port===ports.state.docked)?.town;}
 function point(x,z,y=0){return town()?.localToWorld(new T.Vector3(x,y,z));}
 function draw(clock){
  const active=!!ports.state.docked;document.body.classList.toggle('in-harbor',active);bar.hidden=!active;if(!active)roster.hidden=true;
  gold.textContent='金币 '+ports.state.gold+' · 日薪 '+ports.dailyWages()+(ports.debt()?' · 欠薪 '+ports.debt():'');
  puppets.forEach(m=>m.root.visible=false);labels.forEach(l=>l.e.hidden=true);marker.visible=active;
  const now=performance.now(),dt=Math.min(.1,(now-lastTime)/1000);lastTime=now;
  if(active!==wasActive){blend=0;wasActive=active;if(active)reset();}blend=Math.min(1,blend+dt/1.1);
  const t=active?town():null;
  if(active&&t){
   t.updateWorldMatrix(true,true);
   const rect=stage.getBoundingClientRect(),w=rect.width,h=rect.height,ratio=w/h;
   const center=point(0,0,14),size=Math.max(1260,1200*h/w)/orbit.zoom;
   // The shared island center is the fixed orbit pivot, in the same world scene.
   const radius=2100,flat=Math.cos(orbit.tilt)*radius;
   camera.position.copy(center).add(new T.Vector3(Math.sin(orbit.yaw)*flat,Math.sin(orbit.tilt)*radius,Math.cos(orbit.yaw)*flat));
   camera.lookAt(center);camera.top=size*(.5-.13);camera.bottom=size*(-.5-.13);camera.right=size*ratio/2;
  }
  if(pose&&blend<1){const k=1-Math.exp(-dt*5);camera.position.lerpVectors(pose.position,camera.position,k);camera.quaternion.slerpQuaternions(pose.quaternion,camera.quaternion,k);camera.top=pose.top+(camera.top-pose.top)*k;camera.bottom=pose.bottom+(camera.bottom-pose.bottom)*k;camera.right=pose.right+(camera.right-pose.right)*k;}
  camera.left=-camera.right;camera.far=9000;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  pose={position:camera.position.clone(),quaternion:camera.quaternion.clone(),top:camera.top,bottom:camera.bottom,right:camera.right};
  if(!active||!t)return;
  const a=shore.state.actors[6],w=stage.clientWidth,h=stage.clientHeight;
  for(const actor of shore.state.actors){const c=sim.crew[actor.id],m=puppets[actor.id];if(!c.portAway||c.ashore)continue;sailors[actor.id].root.visible=false;m.root.visible=true;m.root.position.copy(point(actor.x+(actor.id===6?0:(actor.id%3-1)*8),actor.z,4));const forward=point(actor.x+Math.sin(actor.heading||0),actor.z+Math.cos(actor.heading||0));m.root.lookAt(forward.x,m.root.position.y,forward.z);const swing=actor.moving?Math.sin(clock*9+actor.id)*.65:0;for(const [part,dir]of [['legL',1],['legR',-1],['armL',-1],['armR',1]])m.parts[part].rotation.x=swing*dir;}
  if(marker.parent!==town())town().add(marker);marker.position.set(a.x,4.4,a.z);marker.visible=true;
  for(const l of labels){const p=point(l.p.x,l.p.z,35).project(camera),x=(p.x+1)*w/2,y=(1-p.y)*h/2;const visible=p.z>-1&&p.z<1&&x>30&&x<w-30&&y>75&&y<h-(w<650?210:175);l.e.hidden=!visible;if(visible){l.e.style.left=x+'px';l.e.style.top=y+'px';l.e.classList.toggle('available',shore.canUse(l.id));}}
  $('shore-title').textContent=ports.port().name;$('shore-status').textContent=shore.state.recalling?'全员正在返船，随后绞盘收锚并等待航向指示':a.action+' · 点选地点，船长到场后办理';$('shore-recall').disabled=shore.state.recalling;
  if(Math.floor(clock)!==lastRoster){lastRoster=Math.floor(clock);roster.innerHTML='<b>船员动向 · '+sim.crew.filter(c=>c.portAway&&!c.ashore).length+' 人在岸</b>'+shore.state.actors.map(a=>'<p>'+sim.crew[a.id].name+' <span>'+a.action+'</span></p>').join('');}
 }
 function tap(x,y){if(!ports.state.docked)return false;const w=stage.clientWidth,h=stage.clientHeight;let best=null,d=55;for(const [id,p]of Object.entries(shore.locations)){const s=point(p.x,p.z,15)?.project(camera);if(!s)continue;const n=Math.hypot((s.x+1)*w/2-x,(1-s.y)*h/2-y);if(n<d){d=n;best=id;}}if(best)shore.go(best);return !!best;}
 return {draw,tap,point,puppets,orbit,rotate,magnify,reset};
};
