window.DeckShoreView=function({shore,ports,sim,rescue,scene,camera,islandsView,sailors,person,stage,clearInput}){
 const T=THREE,$=id=>document.getElementById(id),make=(tag,id,html)=>{const e=document.createElement(tag);e.id=id;e.innerHTML=html;document.body.append(e);return e};
 const bar=make('section','shore-toolbar','<div class="shore-heading"><div><small>OUTPOST / 港口生活</small><h2 id="shore-title"></h2></div><span id="shore-status"></span></div><div class="shore-footer"><details id="shore-places"><summary>地点与岛民</summary><div id="shore-destinations"></div><div id="shore-residents"></div></details><button id="shore-transfer" hidden>搬运行李 · 登上 Nemesis</button><button id="shore-ship-overview">船只检查</button><button id="shore-crew-overview">船员</button><button id="shore-camera" title="回到岛屿全景" aria-label="回到岛屿全景">◎</button><button id="shore-recall">召回登船 · 起锚</button></div><p id="shore-recall-line" role="status" hidden></p><p class="shore-hint">滚轮 / 双指缩放 · 拖动环视 · 右键 / 双指平移 · 近景全岛掀顶 · 最远层恢复屋顶</p>');
 const gold=make('div','gold-resource','');gold.setAttribute('aria-live','off');
 const labels=make('div','shore-building-labels',''),bubbles=make('div','shore-conversations',''),captainTag=make('button','shore-captain-marker','▼ 船长');captainTag.title='定位船长';captainTag.onclick=()=>{const a=shore.state.actors[6];if(a){orbit.panX=a.x;orbit.panZ=a.z;}};
 const labelIcons={board:'<path d="M5 3h14v18H5zM8 7h8M8 11h8M8 15h5"/>',market:'<path d="M3 10h18L18 3H6zM5 10v11h14V10M9 21v-7h6v7"/>',crew:'<path d="M5 4h11v15H5zM16 7h3v8h-3M4 21h14"/>',yard:'<path d="m4 20 11-11M13 3l8 8M12 4l7 7M3 17l4 4"/>',story:'<path d="m7 21 2-13h6l2 13M7 8h10L12 2zM10 12h4M4 21h16"/>'};
 const leaders=document.createElementNS('http://www.w3.org/2000/svg','svg');leaders.setAttribute('class','shore-label-leaders');labels.append(leaders);
 const signs=Object.entries(labelIcons).map(([id,art])=>{const b=document.createElement('button');b.className='shore-building-label';b.dataset.place=id;b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+art+'</svg><span>'+shore.locations[id].name+'</span>';b.onclick=()=>{clearInput();shore.go(id)};labels.append(b);const line=document.createElementNS('http://www.w3.org/2000/svg','line');leaders.append(line);return {id,b,line};});
 const speechNodes=Array.from({length:2},()=>{
  const e=document.createElement('div');e.className='shore-speech';
  e.append(document.createElement('strong'),document.createElement('span'));bubbles.append(e);return e;
 });
 function speak(e,p,w,name,line){
  e.hidden=false;e.style.left=clamp(p.x,105,w-105)+'px';e.style.top=p.y+'px';
  if(e.firstElementChild.textContent!==name)e.firstElementChild.textContent=name;
  if(e.lastElementChild.textContent!==line)e.lastElementChild.textContent=line;
 }
 const chat=make('dialog','shore-dialogue');chat.setAttribute('aria-labelledby','shore-talk-title');
 const marker=new T.Mesh(new T.RingGeometry(8,10,32),new T.MeshBasicMaterial({color:'#ffe1a0',side:T.DoubleSide}));marker.rotation.x=-Math.PI/2;
 const puppets=sim.crew.map(c=>person(scene,c.id)),locals=Array.from({length:7},(_,i)=>person(scene,8+i));
 for(const [id,p]of Object.entries(shore.locations)){const b=document.createElement('button');b.id='shore-go-'+id;b.textContent=p.name;b.onclick=()=>{clearInput();$('shore-places').open=false;shore.go(id)};$('shore-destinations').append(b);}
 const orbit={yaw:.46,tilt:.79,zoom:1,panX:0,panZ:0},smooth={...orbit};let wasActive=false,lastPort=null;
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
 function harborYaw(){const t=town();return (t?.rotation.y||0)+(t?.parent.rotation.y||0)}
 function reset(){
  const west=ports.state.docked==='a',mobile=stage.clientWidth<600;
  Object.assign(orbit,{yaw:harborYaw()+(west?.16:.28),tilt:mobile?.68:west?.5:.45,
   zoom:west?(mobile?.74:.91):(mobile?1.09:.99),panX:west?(mobile?-156:-108):0,panZ:west?246:mobile?146:75});
  islandsView.resetRoofs(ports.state.docked);
 }
 function showTalk(r){
  const d=shore.dialogue(r);
  clearInput();
  DeckDialogueWindow.mount(chat,{kind:'shore',id:r.id,name:d.title,title:ports.port().name,
    art:DeckPortArt[r.home]||DeckPortArt.harbor,artAlt:shore.locations[r.home]?.name||'码头与广场',
    text:d.lines.join(''),
    label:d.service?'办理事务':'结束交谈',showLabel:!!d.service,tap:!d.service,
    onNext(){chat.close();if(d.service)shore.go(d.service)}
  });
  const close=document.createElement('button');close.id='shore-talk-close';
  close.setAttribute('aria-label','结束交谈');close.textContent='×';close.onclick=()=>chat.close();
  chat.append(close);
  if(!chat.open)chat.showModal();
 }
 chat.addEventListener('close',()=>{if(!chat.open)shore.state.talking=null});
 $('shore-transfer').onclick=()=>window.DeckDemo.fte.startTransfer();
 $('shore-ship-overview').onclick=()=>window.DeckDemo.shipView.open();
 $('shore-crew-overview').onclick=()=>{clearInput();$('routine-open').click()};
 $('shore-recall').onclick=()=>{clearInput();$('shore-places').open=false;shore.recall()};$('shore-camera').onclick=reset;
 function populate(){const container=$('shore-residents');container.replaceChildren();for(const r of shore.state.residents){const b=document.createElement('button');b.id='shore-talk-'+r.id;b.textContent=r.name+' · '+r.role;b.onclick=()=>{clearInput();$('shore-places').open=false;shore.converse(r.id)};container.append(b);}}
 function poseActor(m,a){const l=DeckHarborGeometry.layout(ports.state.docked),height=5-(window.DeckDemo?.sailing.shipId==='cutter2'?46:5)*clamp((a.z-l.quayZ)/(l.shipZ-l.quayZ),0,1);m.root.visible=true;m.root.position.copy(point(a.x,a.z,height));
  const sh=m.shadow;sh.lift=.92;sh.slope.set(0,0);sh.bounds.set(-38,38,-38,38);
  if(a.z>l.quayZ+18&&a.z<=l.shipZ){
   const dz=point(a.x,a.z+1,height).sub(m.root.position),grade=(window.DeckDemo.sailing.shipId==='cutter2'?46:5)/(l.shipZ-l.quayZ);
   sh.slope.set(-grade*dz.x,-grade*dz.z);
  }
  const forward=point(a.x+Math.sin(a.heading),a.z+Math.cos(a.heading),height);m.root.lookAt(forward);const carrying=window.DeckDemo?.fte?.state.stage==='transfer'&&[6,7].includes(a.id);a.moving=carrying||a.moving;if(carrying){m.root.traverse(o=>o.visible=true);}const running=shore.state.urgent&&a.id<100&&a.kind==='return',swing=a.moving?Math.sin(a.stride)*(running?.85:.42):0;for(const [part,dir]of [['legL',1],['legR',-1],['armL',-1],['armR',1]])m.parts[part].rotation.x=swing*dir;if(carrying){m.parts.armL.rotation.x=-1.1;m.parts.armR.rotation.x=-1.1;}m.parts.body.rotation.x=running&&a.moving?.20:0;if(!a.moving&&a.node.endsWith('Inside')){const key=a.home||a.node.replace(/Inside$/,''),beat=Math.sin(shore.state.clock*2.4+a.id);if(key==='crew'){m.parts.armR.rotation.x=-1.2+beat*.3;m.parts.armL.rotation.x=-.45;}else if(key==='board'||key==='story'){m.parts.armL.rotation.x=-1;m.parts.armR.rotation.x=-1.1+beat*.1;m.parts.body.rotation.x=.08;}else if(key==='yard'){m.parts.armR.rotation.x=-.85+Math.sin(shore.state.clock*4+a.id)*.5;m.parts.armL.rotation.x=-.5;}else{m.parts.armR.rotation.x=-.55+beat*.25;m.parts.body.rotation.x=.08+beat*.05;}}m.parts.body.position.y=a.moving?Math.abs(Math.sin(a.stride))*.32:Math.sin(shore.state.clock*1.7+a.id)*.10;}
 function draw(clock,frameDt=.016){
  const active=!!ports.state.docked,dt=Math.max(0,Math.min(.1,frameDt));document.body.classList.toggle('in-harbor',active);bar.hidden=!active;labels.hidden=bubbles.hidden=captainTag.hidden=!active;
  gold.textContent='金币 '+ports.state.gold+' · 日薪 '+ports.dailyWages()+(ports.debt()?' · 欠薪 '+ports.debt():'');
  puppets.forEach(m=>m.root.visible=false);locals.forEach(m=>m.root.visible=false);marker.visible=active&&!window.DeckDemo?.fte?.automatic();
  if(active!==wasActive||active&&lastPort!==ports.state.docked){
   wasActive=active;
   if(active){reset();Object.assign(smooth,orbit)}
   else {chat.close();$('shore-places').open=false;}
  }
  const fte=window.DeckDemo?.fte,step=fte?.state.stage;const transferring=step==='transfer';$('shore-transfer').hidden=step!=='switch';$('shore-ship-overview').hidden=!!fte?.active();
  if(active&&fte?.active()){
   const quay=DeckHarborGeometry.layout(ports.state.docked).quayZ,dock=['switch','transfer','transferCG','nemesisCG','returnDock','welcome','crewCG'].includes(step),target=dock?{panX:-260,panZ:quay-66,zoom:stage.clientWidth<600?.99:1.12,tilt:.6}:['landing','tavern','crew','world','mission'].includes(step)?{panX:-38,panZ:137,zoom:stage.clientWidth<600?1.08:1.32,tilt:stage.clientWidth<600?.73:.54}:null;
   if(step==='landing')Object.assign(target,{panX:-6,panZ:quay+87,zoom:stage.clientWidth<600?3.7:4,tilt:.74});
    if(step==='welcome')Object.assign(target,{panX:-352,panZ:quay-6,zoom:stage.clientWidth<600?2.68:3.45,tilt:.79});
   if(transferring)Object.assign(target,{panX:-250,panZ:quay+20,zoom:2.8,tilt:.72,yaw:Math.PI+.12});else if(target)target.yaw=harborYaw()+(dock?.32:.26);
   const leader=shore.state.actors[6];
   // Stay with the pair on the long pier. Return to the destination
   // overview once the player can make the next choice.
   const travelling=leader&&(step==='returnDock'||['tavern','world'].includes(step)&&leader.path.length||step==='depart'&&shore.state.recalling);
   if(travelling){
    const compact=stage.clientWidth<600;
    Object.assign(orbit,{yaw:harborYaw()+.35,tilt:.72,zoom:compact?5.1:3.55,panX:leader.x,panZ:leader.z-22});
    bar.dataset.cameraStep='walk';
   }else if(step!==bar.dataset.cameraStep&&target){Object.assign(orbit,target);bar.dataset.cameraStep=step;}
  }
  const t=active?town():null;
  if(active&&t){
   if(lastPort!==ports.state.docked){lastPort=ports.state.docked;populate();}
   t.updateWorldMatrix(true,true);if(orbit.zoom>=1.8){for(const b of islandsView.buildings)if(b.port===ports.state.docked&&!b.open)islandsView.reveal(b);}if(orbit.zoom<=.651)islandsView.resetRoofs(ports.state.docked);const k=1-Math.exp(-dt*12);for(const key of Object.keys(orbit))smooth[key]+=(orbit[key]-smooth[key])*k;
   const w=stage.clientWidth,h=stage.clientHeight,ratio=w/h,center=point(smooth.panX,smooth.panZ,14),size=Math.max(1260,1200*h/w)/smooth.zoom;
   const radius=Math.max(2100,size*1.8),flat=Math.cos(smooth.tilt)*radius;
   camera.position.copy(center).add(new T.Vector3(Math.sin(smooth.yaw)*flat,Math.sin(smooth.tilt)*radius,Math.cos(smooth.yaw)*flat));camera.lookAt(center);
   camera.userData.focusDistance=radius;camera.zoom=1;camera.left=-size*ratio/2;camera.far=Math.max(12000,radius*2+3000);
   camera.top=size*(ports.state.docked==='b'&&w>=600?.46:.42);camera.bottom=camera.top-size;camera.right=size*ratio/2;
  }
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  if(!active||!t)return;
  const captain=shore.state.actors[6];if(!captain)return;
  for(const a of shore.state.actors){const c=sim.crew[a.id];if(!a.welcome&&(!c.portAway||c.ashore))continue;sailors[a.id].root.visible=false;poseActor(puppets[a.id],a);}
  shore.state.residents.forEach((a,i)=>poseActor(locals[i],a));
  if(marker.parent!==t)t.add(marker);marker.position.set(captain.x,4.4,captain.z);
  marker.scale.setScalar(1.3+Math.sin(clock*3)*.12);marker.material.depthTest=false;marker.renderOrder=30;
 }
 function drawOverlays(){
  if(!ports.state.docked||!town()||!shore.state.actors[6])return;
  const captain=shore.state.actors[6],clock=shore.state.clock;
  const w=stage.clientWidth,h=stage.clientHeight,project=(x,z,y)=>{const p=point(x,z,y).project(camera);return {x:(p.x+1)*w/2,y:(1-p.y)*h/2,visible:p.z>-1&&p.z<1&&Math.abs(p.x)<1&&Math.abs(p.y)<1}};
  const recalling=shore.state.recalling;
  captainTag.hidden=recalling;
  const cp=project(captain.x,captain.z,38);captainTag.style.left=clamp(cp.x,42,w-42)+'px';captainTag.style.top=clamp(cp.y,110,h-155)+'px';captainTag.classList.toggle('offscreen',!cp.visible);captainTag.textContent=cp.visible?'▼ 船长':'◎ 船长';
  const occupied=[{x:clamp(cp.x,42,w-42)-38,y:clamp(cp.y,110,h-155)-28,w:76,h:28}],overlap=(a,b)=>a.x<b.x+b.w+4&&a.x+a.w+4>b.x&&a.y<b.y+b.h+4&&a.y+a.h+4>b.y;
  const compact=w<600&&smooth.zoom<1.66,centre=project(0,100,7);
  for(const {id,b,line}of signs){
   const q=shore.locations[id],p=project(q.x,q.z+24,7);
   b.hidden=recalling||!p.visible||p.y<100||p.y>h-150;line.style.display='none';if(b.hidden)continue;
   const bw=b.offsetWidth,bh=b.offsetHeight;let placed=null;
   // At phone scale place signs outside the skyline, with a fine leader to
   // the real door. The direction follows the rotated town, not its map axes.
   let px=p.x,py=p.y;
   if(compact){
    const dx=p.x-centre.x,dy=p.y-centre.y;
    const top=dy<0&&Math.abs(dx)<Math.max(20,-dy*.67);
    if(top){px=centre.x+dx*1.35;py=p.y-bh-54;}
    else {px=p.x+(dx<0?-1:1)*Math.max(60,w*.204);py=p.y-bh*.48+(dy>0?12:-10);}
   }else if(smooth.zoom<1.5&&Math.abs(p.x-centre.x)>26){
    px+=Math.sign(p.x-centre.x)*37;
   }
   for(const row of (compact?[0,1,-1,2,-2,3,-3,4]:[0,1,-1,2,-2,3,4,5])){
    if(placed)break;
    for(const dx of [0,-55,55,-102,102]){
     const r={x:clamp(px+dx-bw*.5,6,w-bw-6),y:py+row*(bh+6),w:bw,h:bh};
     if(r.y>118&&r.y+bh<h-140&&!occupied.some(o=>overlap(r,o))){placed=r;break;}
    }
   }
   if(!placed){b.hidden=true;continue;}
   occupied.push(placed);b.style.left=placed.x+bw/2+'px';b.style.top=placed.y+'px';
   const x2=clamp(p.x,placed.x,placed.x+bw),y2=clamp(p.y,placed.y,placed.y+bh);
   if(Math.hypot(x2-p.x,y2-p.y)>8){
    line.style.display='';for(const [k,v]of Object.entries({x1:p.x,y1:p.y,x2,y2}))line.setAttribute(k,v);
   }
  }

  speechNodes.forEach(e=>e.hidden=true);shore.state.conversations.slice(-2).forEach((c,i)=>{const replying=shore.state.clock-c.start>=3,a=replying?shore.state.residents.find(a=>a.id===c.b):shore.state.actors[c.a],p=a&&project(a.x,a.z,44);if(!p?.visible||p.y<120||p.y>h-170)return;const home=a.home||a.node.replace(/Inside$/,''),house=islandsView.buildings.find(b=>b.id===home&&b.port===ports.state.docked);if(a.node.endsWith('Inside')&&!house?.open)return;speak(speechNodes[i],p,w,a.name||sim.crew[a.id]?.name||'船员',c.lines[replying?1:0]);});
  const remaining=shore.state.actors.filter(a=>sim.crew[a.id].portAway).length;
  const lines=shore.state.recallSpeech.filter(q=>q.start<=shore.state.clock&&q.until>shore.state.clock),line=lines.at(-1);
  $('shore-recall-line').hidden=!line;$('shore-recall-line').textContent=line?(sim.crew[line.id]?.name||'船长')+'：'+line.text:'';
  if(shore.state.recalling){speechNodes.forEach(e=>e.hidden=true);lines.slice(-2).forEach((q,i)=>{const a=shore.state.actors[q.id];if(!sim.crew[q.id].portAway)return;const p=project(a.x,a.z,44);if(!p.visible||p.y<120||p.y>h-170)return;const house=islandsView.buildings.find(b=>b.port===ports.state.docked&&b.id===a.node.replace(/Inside$/,''));if(a.node.endsWith('Inside')&&!house?.open)return;speak(speechNodes[i],p,w,sim.crew[q.id].name,q.text);});}
  // Test the final sizes of the speech balloons against the sign layout,
  // including the captain, the preceding reply and the bottom action bar.
  for(const node of speechNodes){
   if(node.hidden)continue;
   const r=node.getBoundingClientRect();
   let spot=null;
   for(const dz of [0,-r.height-8,r.height+12,-2*r.height-14]){
    for(const dx of [0,r.width*.65,-r.width*.65]){
     const t={x:clamp(r.x+dx,6,w-r.width-6),y:r.y+dz,w:r.width,h:r.height};
     if(t.y>112&&t.y+t.h<h-bar.offsetHeight-20&&!occupied.some(b=>overlap(t,b))){spot=t;break;}
    }
    if(spot)break;
   }
   if(!spot){node.hidden=true;continue;}
   node.style.left=spot.x+spot.w/2+'px';node.style.top=spot.y+spot.h+'px';occupied.push(spot);
  }
  $('shore-title').textContent=ports.port().name;$('shore-status').textContent=shore.state.recalling?(shore.state.urgent?'正在跑步登船':'正在召回')+' · 岸上剩余 '+remaining+' 人':captain.action;
  $('shore-recall').textContent=shore.state.urgent?'全速返船中':shore.state.recalling?'立刻回船！':shore.state.readyToSail?'全员在船 · 起锚出航':'召回登船 · 起锚';$('shore-recall').disabled=shore.state.urgent;
  $('shore-recall').classList.toggle('urgent',shore.state.urgent);
 }
 function tap(x,y){if(!ports.state.docked)return false;const w=stage.clientWidth,h=stage.clientHeight;

  let best=null,d=25;for(const r of shore.state.residents){if(r.node.endsWith('Inside')&&!islandsView.buildings.some(b=>b.port===ports.state.docked&&b.id===r.home&&b.open))continue;const s=point(r.x,r.z,16).project(camera),dist=Math.hypot((s.x+1)*w/2-x,(1-s.y)*h/2-y);if(s.z>-1&&s.z<1&&dist<d){best=r;d=dist;}}if(best)return shore.converse(best.id);
  ray.setFromCamera(new T.Vector2(x/w*2-1,1-y/h*2),camera);const hits=ray.intersectObjects(islandsView.buildings.filter(b=>b.port===ports.state.docked).map(b=>b.house),true);if(hits.length){let o=hits[0].object;while(o&&!o.userData.building)o=o.parent;if(o)return shore.go(o.userData.building.id);}
  d=38;let loc=null;for(const [id,p]of Object.entries(shore.locations)){const s=point(p.x,p.z,15)?.project(camera);if(!s)continue;const n=Math.hypot((s.x+1)*w/2-x,(1-s.y)*h/2-y);if(n<d){d=n;loc=id;}}if(loc)shore.go(loc);return !!loc;
 }
 return {draw,drawOverlays,tap,point,puppets,locals,orbit,rotate,magnify,pan,reset,showTalk,get transitioning(){return !!window.DeckDemo?.cameraDirector.transitioning}};
};
