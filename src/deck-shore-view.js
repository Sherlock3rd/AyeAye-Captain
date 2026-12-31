window.DeckShoreView=function({shore,ports,sim,rescue,scene,camera,islandsView,sailors,person,stage,clearInput}){
 const T=THREE,$=id=>document.getElementById(id),make=(tag,id,html)=>{const e=document.createElement(tag);e.id=id;e.innerHTML=html;document.body.append(e);return e};
 const bar=make('section','shore-toolbar','<div class="shore-heading"><div><small>OUTPOST / 港口生活</small><h2 id="shore-title"></h2></div><span id="shore-status"></span></div><div class="shore-footer"><button id="shore-transfer" hidden>搬运行李 · 登上 Nemesis</button><button id="shore-ship-overview" hidden>船只检查</button><button id="shore-crew-overview">船员</button><button id="shore-warehouse">仓库</button><button id="shore-recall">召回登船 · 起锚</button></div><p id="shore-recall-line" role="status" hidden></p><p class="shore-hint">滚轮 / 双指缩放 · 拖动环视 · 方向键 / 右键 / 双指平移 · 近景全岛掀顶 · 最远层恢复屋顶</p>');
 for(const [id,key]of [['shore-ship-overview','hudShip'],['shore-crew-overview','hudCrew'],['shore-warehouse','main']]){
  $(id).insertAdjacentHTML('afterbegin',DeckCargoArt.icon(key));
 }
 const centerButton=make('button','shore-camera',DeckCargoArt.icon('hudCenter'));
 centerButton.title='回到岛屿全景';centerButton.setAttribute('aria-label',centerButton.title);
 const labels=make('div','shore-building-labels',''),bubbles=make('div','shore-conversations','');
 const captainTag=make('button','shore-captain-marker',
  '<span>船长</span><svg aria-hidden="true" viewBox="0 0 22 16"><path d="M1 1h20L11 15Z" fill="#ffdd81" stroke="#40291e" stroke-width="2" stroke-linejoin="round"/><path d="M5 3h12l-6 8Z" fill="#fff4c8"/><path d="M11 3h6l-6 8Z" fill="#dfa749"/></svg>'+
  '<svg class="bearing" aria-hidden="true" viewBox="0 0 22 16"><path d="M3 1L11 5L19 1L11 15Z" fill="#ffdf8b" stroke="#40291e" stroke-width="1.5" stroke-linejoin="round"/><path d="M6 4L11 6V13Z" fill="#fff8d5"/></svg>');
 captainTag.title='定位船长';captainTag.setAttribute('aria-label',captainTag.title);
 captainTag.onclick=()=>{
  const a=shore.state.actors[6];
  if(!a||!ports.state.docked||shot!=='free')return;
  if(!steer())return;orbit.panX=a.x;orbit.panZ=a.z;
  // Bring the captain into view even under a roof or at a low viewing angle.
  orbit.zoom=Math.max(orbit.zoom,stage.clientWidth<600?5:3);
  orbit.tilt=Math.max(orbit.tilt,.72);
 };
 const labelIcons={board:'hudBoard',market:'hudMarket',crew:'hudTavern',story:'hudBeacon'};
 const leaders=document.createElementNS('http://www.w3.org/2000/svg','svg');leaders.setAttribute('class','shore-label-leaders');labels.append(leaders);
 const signs=Object.entries(labelIcons).map(([id,art])=>{const b=document.createElement('button');b.id='shore-go-'+id;b.className='shore-building-label';b.dataset.place=id;b.innerHTML=DeckCargoArt.icon(art)+'<span>'+shore.locations[id].name+'</span>';b.onclick=()=>{clearInput();shore.go(id)};labels.append(b);const line=document.createElementNS('http://www.w3.org/2000/svg','line');leaders.append(line);return {id,b,line};});
 const destination=make('div','shore-destination','');
 destination.hidden=true;
 const recallCaption=$('shore-recall-line');
 let speechNode=null,speechSerial=null,clearAfter=0;
 const chat=make('dialog','shore-dialogue');chat.setAttribute('aria-labelledby','shore-talk-title');
 const marker=new T.Mesh(new T.RingGeometry(7.5,10,32),new T.MeshBasicMaterial({color:'#ffda74',side:T.DoubleSide,depthTest:false,depthWrite:false}));
 marker.rotation.x=-Math.PI/2;marker.renderOrder=30;
 const puppets=sim.crew.map(c=>person(scene,c.id)),locals=[8,9,10,12,13,14].map(id=>person(scene,id));
 // A local prop in the carriers' hands follows their pose across the quay.
 for(const id of [6,7]){
  const m=puppets[id],chest=m.luggage=StackShip.group(m.root);
  chest.name='搬运物资箱';chest.visible=false;
  StackShip.batch(chest,p=>{
   const wood=id===6?'#bd7434':'#986041',rim='#4b2f29',strap='#70422b',brass='#f9c357';
   p(0,0,0,10,6,5,wood);p(0,0,5,10.4,6.4,.65,rim);p(0,0,5.65,10,6,1.5,'#df9d50');
   for(const sign of [-1,1]){
    p(3.3*sign,0,0,1.2,6.55,7.3,strap);p(0,sign*3.12,3.8,1.7,.5,2,brass);
    p(sign*5.08,0,.4,.4,6,1,rim);p(sign*5.08,0,4.6,.4,6,1,brass);
   }
  });
 }
 const orbit={yaw:.46,tilt:.79,zoom:1,panX:0,panZ:0},smooth={...orbit};let manualCamera=false,wasActive=false,lastPort=null;
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const ray=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),-4);
 function town(){return islandsView.entries.find(e=>e.island.port===ports.state.docked)?.town;}
 function point(x,z,y=0){return town()?.localToWorld(new T.Vector3(x,y,z));}
 function rotate(dx,dy){if(!steer())return;orbit.yaw+=dx*.006;orbit.tilt=clamp(orbit.tilt+dy*.005,.25,1.35);}
 function screenPoint(x,y){const rect=stage.getBoundingClientRect();ray.setFromCamera(new T.Vector2((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2),camera);return ray.ray.intersectPlane(ground,new T.Vector3());}
 function magnify(f,x,y){if(!steer())return;const next=clamp(orbit.zoom*f,.65,8),before=orbit.zoom;if(next===before)return;
  if(Number.isFinite(x)&&Number.isFinite(y)&&town()){const world=screenPoint(x,y);if(world){const p=town().worldToLocal(world),k=1-before/next;orbit.panX=clamp(orbit.panX+(p.x-orbit.panX)*k,-550,550);orbit.panZ=clamp(orbit.panZ+(p.z-orbit.panZ)*k,-400,800);}}
  orbit.zoom=next;if(next<=.651){islandsView.resetRoofs(ports.state.docked);orbit.panX=orbit.panZ=0;}
 }
 function pan(dx,dy){if(!steer())return;const size=Math.max(1260,1200*stage.clientHeight/stage.clientWidth)/orbit.zoom,k=size/stage.clientHeight,a=orbit.yaw-(town()?.parent.rotation.y||0)-(town()?.rotation.y||0);orbit.panX=clamp(orbit.panX-dx*k*Math.cos(a)+dy*k*Math.sin(a)/Math.max(.3,Math.sin(orbit.tilt)),-550,550);orbit.panZ=clamp(orbit.panZ+dx*k*Math.sin(a)+dy*k*Math.cos(a)/Math.max(.3,Math.sin(orbit.tilt)),-400,800);}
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
 if(DeckSceneLab.fleet)$('shore-ship-overview').onclick=()=>window.DeckDemo.shipView.open();
 $('shore-crew-overview').onclick=()=>{clearInput();$('routine-open').click()};
 $('shore-warehouse').onclick=()=>$('warehouse-open').click();
 $('shore-recall').onclick=()=>{clearInput();shore.recall()};centerButton.onclick=()=>{if(steer())reset()};
 function poseActor(m,a){const l=DeckHarborGeometry.layout(ports.state.docked);
  if(m.officer)DeckPoses.reset(m);
  const drop=DeckWaterline.gangwayDrop(window.DeckDemo?.sailing.shipId),start=l.nodes.gangway.z;
  const height=5-drop*clamp((a.z-start)/(l.shipZ-start),0,1);m.root.visible=true;m.root.position.copy(point(a.x,a.z,height));
  const sh=m.shadow;sh.lift=.92;sh.slope.set(0,0);sh.bounds.set(-38,38,-38,38);
  if(a.z>start&&a.z<=l.shipZ){
   const dz=point(a.x,a.z+1,height).sub(m.root.position),grade=drop/(l.shipZ-start);
   sh.slope.set(-grade*dz.x,-grade*dz.z);
  }
  const forward=point(a.x+Math.sin(a.heading),a.z+Math.cos(a.heading),height);m.root.lookAt(forward);
  const carrying=window.DeckDemo?.fte?.state.stage==='transfer'&&!!m.luggage;
  if(m.luggage){
   m.luggage.visible=carrying;
   if(carrying)m.luggage.position.set(0,5.35+.09*Math.abs(Math.sin(a.stride)),a.id===6?7.1:7.55);
  }
  const running=!!a.muster||shore.state.urgent&&a.id<100&&a.kind==='return',swing=a.moving?Math.sin(a.stride)*(running?.85:.42):0;for(const [part,dir]of [['legL',1],['legR',-1],['armL',-1],['armR',1]])m.parts[part].rotation.x=swing*dir;if(carrying){m.parts.armL.rotation.x=-1.09;m.parts.armR.rotation.x=-1.09;}m.parts.body.rotation.x=running&&a.moving?.20:0;if(!a.moving&&a.node.endsWith('Inside')){const key=a.home||a.node.replace(/Inside$/,''),beat=Math.sin(shore.state.clock*2.4+a.id);if(key==='crew'){m.parts.armR.rotation.x=-1.2+beat*.3;m.parts.armL.rotation.x=-.45;}else if(key==='board'||key==='story'){m.parts.armL.rotation.x=-1;m.parts.armR.rotation.x=-1.1+beat*.1;m.parts.body.rotation.x=.08;}else{m.parts.armR.rotation.x=-.55+beat*.25;m.parts.body.rotation.x=.08+beat*.05;}}m.parts.body.position.y=a.moving?Math.abs(Math.sin(a.stride))*.32:Math.sin(shore.state.clock*1.7+a.id)*.10;
  if(m.officer){
   const grade=a.z>start&&a.z<=l.shipZ?drop/(l.shipZ-start):0;
   const slope=grade?{x:grade*Math.sin(a.heading),z:-grade*Math.cos(a.heading)}:null;
   m.officer.finish({walking:a.moving,slope});
  }
 }
 // Keep the player's orbit separate from the tutorial shots. After the
 // handover the town has rotated 180 degrees in ship space, so preserve the
 // bearing relative to the island when the player gets the camera back.
 let shot='free',lastYaw=0;
 // Lead with a close view of the destination. In landscape the approach
 // is beyond the vertical edge, in portrait beyond the horizontal edge.
 // Wait one full simulation tick after framing it, then pick up the walkers.
 let following=null,interrupted=null;
 function steer(){
  const trip=shore.state.walkIn;
  if(trip&&!trip.cut)return false;
  manualCamera=true;interrupted=trip;
  return true;
 }
 function officeShot(w,h){
  const door=shore.locations.board;
  return {panX:door.x-7,panZ:door.z-7,yaw:harborYaw()-.07,tilt:.84,size:Math.max(166,192*h/w)};
 }
 function walkShot(trip,w,h){
  const {to,elapsed}=trip,quay=shore.nodes.dock,door=shore.locations.crew;
  const pose=to==='board'?officeShot(w,h):to==='crew'
   ?{panX:door.x-14,panZ:door.z-32,yaw:harborYaw()+(w>h*1.12?.60:-.28),tilt:.94,size:Math.max(152,172*h/w)}
   :to==='dock'
    ?{panX:quay.x,panZ:quay.z+32,yaw:harborYaw()+.66,tilt:.85,size:Math.max(168,176*h/w)}
    :{panX:shore.nodes.gangway.x,panZ:quay.z+78,yaw:harborYaw()-.55,tilt:.85,size:Math.max(194,205*h/w)};
  const u=trip.cut?clamp((elapsed-trip.cutAt)/1.4,0,1):0,k=u*u*(3-2*u);
  const a=shore.state.actors[6],b=shore.state.escort?shore.state.actors[7]:a;
  // Keep the destination ahead of the pair until they are at the door.
  pose.panX+=((a.x+b.x)/2-pose.panX)*.64*k;
  pose.panZ+=((a.z+b.z)/2-pose.panZ)*.64*k;
  pose.size+=(Math.max(226,242*h/w)-pose.size)*k;
  return pose;
 }
 function dockShot(fte,w,h){
  if(following)return walkShot(following,w,h);
  if(shot==='free')return null;
  if(shot==='board')return officeShot(w,h);
  const quay=DeckHarborGeometry.layout('a').quayZ;
  const ease=t=>(t=clamp(t,0,1),t*t*(3-2*t));
  if(shot==='transfer'){
   const t=fte.transferProgress(),a=shore.state.actors[6],wide=1-ease((t-.32)/.30);
   return {panX:a.x+10+70*wide,panZ:a.z-7-313*wide,yaw:harborYaw()+Math.PI+.23-.41*wide,
    tilt:.47+.56*wide,size:Math.max(127+562*wide,(209+310*wide)*h/w)};
  }
  const k=ease((shore.state.welcome?.progress||0)*1.02);
  return {panX:-354-104*k,panZ:quay+2+6*k,yaw:harborYaw()+Math.PI+.04+.24*k,
   tilt:.74-.065*k,size:Math.max(216-73*k,(418-180*k)*h/w)};
 }
 function draw(clock,frameDt=.016){
  const active=!!ports.state.docked,dt=Math.max(0,Math.min(.1,frameDt));document.body.classList.toggle('in-harbor',active);bar.hidden=centerButton.hidden=!active;labels.hidden=bubbles.hidden=captainTag.hidden=!active;
  puppets.forEach(m=>m.root.visible=false);locals.forEach(m=>m.root.visible=false);marker.visible=false;
  if(active!==wasActive||active&&lastPort!==ports.state.docked){
   wasActive=active;
   if(active){manualCamera=false;delete bar.dataset.cameraStep;reset();Object.assign(smooth,orbit)}
   else chat.close();
  }
  const fte=window.DeckDemo?.fte,step=fte?.state.stage;$('shore-transfer').hidden=step!=='switch';$('shore-ship-overview').hidden=!DeckSceneLab.fleet||!!fte?.active();
  // Establish the landing and island only once. A pan, orbit, zoom or
  // recenter hands the camera to the player for the entire port visit.
  if(active&&!manualCamera&&['landing','tavern'].includes(step)&&bar.dataset.cameraStep!==step){
   bar.dataset.cameraStep=step;
   const compact=stage.clientWidth<600,quay=DeckHarborGeometry.layout(ports.state.docked).quayZ;
   Object.assign(orbit,{yaw:harborYaw()+.26},step==='landing'
    ?{panX:-6,panZ:quay+87,zoom:compact?3.7:4,tilt:.74}
    :{panX:-38,panZ:137,zoom:compact?1.08:1.32,tilt:compact?.73:.54});
  }
  const t=active?town():null;
  // The captain starts at the quay. go() clears the service as soon as
  // a walk is accepted, before the path reaches the indoor service node.
  const toBoard=step==='world'&&shore.state.service==='dock';
  const trip=shore.state.walkIn;
  following=active&&trip&&trip!==interrupted?trip:null;
  const place=following?.to;
  // The office is already framed. Keep its name in view when its sign closes.
  destination.hidden=!following||(place!=='board'&&following.elapsed<.85)||following.cut&&following.elapsed-following.cutAt>.8;
  if(!destination.hidden){
   const name=place==='ship'?'登船栈桥 · 回船':shore.locations[place].name;
   if(destination.textContent!==name)destination.textContent=name;
  }
  shot=!active?'free':following&&!following.cut?'walk':step==='transfer'?'transfer':['transferCG','nemesisCG','welcome','crewCG'].includes(step)?'welcome':toBoard?'board':'free';
  if(shot!=='free'){
   bar.hidden=centerButton.hidden=bubbles.hidden=captainTag.hidden=true;
   labels.hidden=shot!=='board';
   if(shot==='walk'&&shore.state.recalling)bar.hidden=false;
  }
  if(active&&t){
   const nowYaw=harborYaw();
   if(shot==='welcome'&&lastYaw!==nowYaw){
    orbit.yaw+=nowYaw-lastYaw;smooth.yaw+=nowYaw-lastYaw;
   }
   lastYaw=nowYaw;
   lastPort=ports.state.docked;
   t.updateWorldMatrix(true,true);if(orbit.zoom>=1.8){for(const b of islandsView.buildings)if(b.port===ports.state.docked&&!b.open)islandsView.reveal(b);}if(orbit.zoom<=.651)islandsView.resetRoofs(ports.state.docked);const k=1-Math.exp(-dt*12);for(const key of Object.keys(orbit))smooth[key]+=(orbit[key]-smooth[key])*k;
   const w=stage.clientWidth,h=stage.clientHeight,ratio=w/h,tracking=dockShot(fte,w,h),pose=tracking||smooth;
   if(following?.cut&&['crew','board'].includes(following.to)){
    const a=shore.state.actors[6],door=shore.locations[following.to];
    if(Math.hypot(a.x-door.x,a.z-door.z)<80){
     const building=islandsView.buildings.find(b=>b.port===ports.state.docked&&b.id===following.to);
     if(building&&!building.open)islandsView.reveal(building);
    }
   }
   const center=point(pose.panX,pose.panZ,tracking?18:14),size=tracking?.size??Math.max(1260,1200*h/w)/smooth.zoom;
   const radius=Math.max(2100,size*1.8),flat=Math.cos(pose.tilt)*radius;
   camera.position.copy(center).add(new T.Vector3(Math.sin(pose.yaw)*flat,Math.sin(pose.tilt)*radius,Math.cos(pose.yaw)*flat));camera.lookAt(center);
   camera.userData.focusDistance=radius;camera.zoom=1;camera.left=-size*ratio/2;camera.far=Math.max(12000,radius*2+3000);
   camera.top=size*(tracking?.5:ports.state.docked==='b'&&w>=600?.46:.42);camera.bottom=camera.top-size;camera.right=size*ratio/2;
  }
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  if(!active||!t)return;
  const captain=shore.state.actors[6];if(!captain)return;
  for(const a of shore.state.actors){const c=sim.crew[a.id];if(!a.welcome&&!a.veteran&&(!c.portAway||c.ashore))continue;sailors[a.id].root.visible=false;poseActor(puppets[a.id],a);}
  shore.state.residents.forEach((a,i)=>poseActor(locals[i],a));
  if(marker.parent!==t)t.add(marker);
 }
 // Project after the director's final camera pass. Reserve the captain's
 // real position before arranging signs, never move the pointer to a free slot.
 function placeCaptain(w,h,top,bottom,occupied,overlap){
  const actor=puppets[6],a=shore.state.actors[6];
  const head=(actor.root.visible?actor.parts.body.localToWorld(new T.Vector3(0,24,0)):point(a.x,a.z,29)).project(camera);
  const x=(1+head.x)*w/2,y=(1-head.y)*h/2-3;
  const bw=captainTag.offsetWidth,bh=captainTag.offsetHeight;
  const left=8,right=w-bw-8,low=bottom-bh;
  let spot={x:clamp(x-bw/2,left,right),y:clamp(y-bh,top,low),w:bw,h:bh};
  for(const o of occupied){
   if(!overlap(spot,o))continue;
   const options=[[o.x+o.w+6,spot.y],[o.x-bw-6,spot.y],[spot.x,o.y+o.h+6],[spot.x,o.y-bh-6]]
    .map(([x,y])=>({x,y,w:bw,h:bh})).filter(r=>r.x>=left&&r.x<=right&&r.y>=top&&r.y<=low&&!occupied.some(a=>overlap(r,a)));
   const dist=r=>Math.hypot(r.x-spot.x,r.y-spot.y);
   if(options.length)spot=options.sort((a,b)=>dist(a)-dist(b))[0];
  }
  const dx=x-spot.x-bw/2,dy=y-spot.y-bh;
  const edge=Math.abs(dx)>0.5||Math.abs(dy)>0.5;
  captainTag.classList.toggle('offscreen',edge);
  captainTag.style.left=spot.x+'px';captainTag.style.top=spot.y+'px';
  captainTag.style.setProperty('--bearing',edge?Math.atan2(-dx,dy+bh/2)+'rad':'0rad');
  occupied.push(spot);
  if(!actor.root.visible)return;
  marker.position.copy(actor.root.position);
  marker.parent.worldToLocal(marker.position);marker.position.y+=.3;
  const pixelsPerUnit=h*camera.zoom/(camera.top-camera.bottom);
  // The outer radius is ten local units. Keep it at least ten CSS pixels.
  marker.visible=true;marker.scale.setScalar(Math.max(1.1,1/pixelsPerUnit));
  if(!edge)occupied.push({x:x-12,y,w:24,h:Math.max(18,28*pixelsPerUnit)});
 }
 function drawOverlays(){
  const pointing=shot==='board';
  const active=ports.state.docked&&town()&&shore.state.actors[6];
  const speech=active&&(shot==='free'||shot==='walk'&&shore.state.recalling)?shore.state.speech:null,now=shore.state.readingTime;
  if(speechSerial!==speech?.serial){
   speechNode?.remove();speechNode=null;speechSerial=speech?.serial;clearAfter=0;
   recallCaption.hidden=!speech?.recall;
   recallCaption.textContent=speech?.recall?(sim.crew[speech.id]?.name||'船长')+'：'+speech.text:'';
  }
  // Reserve the caption's actual height before testing heads near the bar.
  if(speech?.recall)DeckSpeech.animate(recallCaption,speech.serial,now-speech.start,speech.until-now);
  if(shot!=='free'&&!pointing&&!(shot==='walk'&&shore.state.recalling)||!active)return;
  const captain=shore.state.actors[6];
  const w=stage.clientWidth,h=stage.clientHeight,project=(x,z,y)=>{const p=point(x,z,y).project(camera);return {x:(p.x+1)*w/2,y:(1-p.y)*h/2,visible:p.z>-1&&p.z<1&&Math.abs(p.x)<1&&Math.abs(p.y)<1}};
  const recalling=shore.state.recalling;
  captainTag.hidden=recalling||pointing||!!document.querySelector('dialog[open]')||
   !!following&&!project(captain.x,captain.z,26).visible;
  const topEdge=h<=500?74:110,bottomEdge=h-bar.offsetHeight-20;
  const occupied=[],overlap=(a,b)=>a.x<b.x+b.w+4&&a.x+a.w+4>b.x&&a.y<b.y+b.h+4&&a.y+a.h+4>b.y;
  for(const id of ['debug-toggle','game-settings']){
   const r=$(id)?.getBoundingClientRect();
   if(r?.width)occupied.push({x:r.x,y:r.y,w:r.width,h:r.height});
  }
  const back=$('scene-exit')?.getBoundingClientRect();
  if(back?.width)occupied.push({x:back.x,y:back.y,w:back.width,h:back.height});
  const notice=$('notice'),banner=notice.classList.contains('show')&&notice.getBoundingClientRect();
  if(banner?.width)occupied.push({x:banner.x,y:banner.y,w:banner.width,h:banner.height});
  if(!captainTag.hidden){
   // In short landscape views the hat can sit just above the sign grid.
   const hudBottom=Math.max($('navigation-bar').getBoundingClientRect().bottom,$('gold-resource').getBoundingClientRect().bottom);
   placeCaptain(w,h,Math.max(hudBottom+3,topEdge-4),bottomEdge,occupied,overlap);
  }
  const compact=!pointing&&w<600&&smooth.zoom<1.66,centre=project(0,100,7);
  for(const {id,b,line}of signs){
   if(pointing&&(id!=='board'||window.DeckDemo.cameraDirector.transitioning)){
    b.hidden=true;line.style.display='none';continue;
   }
   const q=shore.locations[id],p=project(q.x,q.z+24,7);
   if(!b.hidden&&b.matches(':active')){
    const r=b.getBoundingClientRect();
    occupied.push({x:r.x,y:r.y,w:r.width,h:r.height});
    continue;
   }
   b.hidden=recalling||!p.visible||p.y<topEdge-60||p.y>bottomEdge+55;line.style.display='none';if(b.hidden)continue;
   const bw=b.offsetWidth,bh=b.offsetHeight;let placed=null;
   // At phone scale place signs outside the skyline, with a fine leader to
   // the real door. The direction follows the rotated town, not its map axes.
   let px=p.x,py=p.y;
   if(pointing){
    // Keep the button centre on the quay even on short landscape screens.
    px=w/2;py=Math.min(h*.69-bh/2,p.y+12);
   }else if(compact){
    const dx=p.x-centre.x,dy=p.y-centre.y;
    const top=dy<0&&Math.abs(dx)<Math.max(20,-dy*.67);
    if(top){px=centre.x+dx*1.35;py=Math.max(p.y-bh-54,banner?.width?banner.bottom+5:topEdge);}
    else {px=p.x+(dx<0?-1:1)*Math.max(60,w*.204);py=p.y-bh*.48+(dy>0?12:-10);}
   }else if(smooth.zoom<1.5&&Math.abs(p.x-centre.x)>26){
    px+=Math.sign(p.x-centre.x)*37;
   }
   // A half-row gap often fits between the resource strip and the captain.
   for(const row of (compact?[0,-.5,.5,1,-1,2,-2,3,-3,4]:[0,1,-1,2,-2,3,4,5])){
    if(placed)break;
    for(const dx of [0,-55,55,-102,102]){
     const r={x:clamp(px+dx-bw*.5,6,w-bw-6),y:clamp(py+row*(bh+6),topEdge,bottomEdge-bh),w:bw,h:bh};
     if(!occupied.some(o=>overlap(r,o))){placed=r;break;}
    }
   }
   if(!placed){b.hidden=true;continue;}
   occupied.push(placed);b.style.left=placed.x+'px';b.style.top=placed.y+'px';
   const x2=clamp(p.x,placed.x,placed.x+bw),y2=clamp(p.y,placed.y,placed.y+bh);
   if(Math.hypot(x2-p.x,y2-p.y)>8){
    line.style.display='';for(const [k,v]of Object.entries({x1:p.x,y1:p.y,x2,y2}))line.setAttribute(k,v);
   }
  }

  if(pointing)return;

  // Follow the same body transform as the deck. Never shift a reply to a
  // different character to make it fit between two clickable signs.
  const remaining=shore.state.actors.filter(a=>sim.crew[a.id].portAway).length;
  function reply(){
   const i=shore.state.residents.findIndex(a=>a.id===speech.id);
   const a=i<0?shore.state.actors[speech.id]:shore.state.residents[i],m=i<0?puppets[speech.id]:locals[i];
   if(bubbles.hidden||!a||!m?.root.visible||!m.parts.body.visible||document.querySelector('dialog[open],.management-panel:not([hidden])'))return false;
   if(a.node.endsWith('Inside')&&!islandsView.buildings.some(b=>b.id===a.node.slice(0,-6)&&b.port===ports.state.docked&&b.open))return false;
   const p=m.parts.body.localToWorld(new T.Vector3(0,24,0)).project(camera);
   if(Math.abs(p.z)>=1||Math.abs(p.x)>=1||Math.abs(p.y)>=1)return false;
   if(!speechNode){
    const e=speechNode=document.createElement('div');e.className='shore-speech';
    e.dataset.speaker=String(a.id);e.classList.toggle('urgent',speech.urgent);
    e.append(document.createElement('strong'),document.createElement('span'));
    e.firstElementChild.textContent=a.name||sim.crew[a.id]?.name||'船员';
    e.lastElementChild.textContent=speech.text;bubbles.append(e);
   }
   const x=(p.x+1)*w/2,y=(1-p.y)*h/2;
   if(speechNode.hidden)speechNode.hidden=false;
   const r=DeckSpeech.place(speechNode,x,y,back),box={x:r.x,y:r.y,w:r.width,h:r.height+7};
   return r.left>=6&&r.right<=w-6&&r.top>=topEdge&&y<=bottomEdge&&!occupied.some(b=>overlap(box,b));
  }
  if(speech){
   // Hide at once. Reappear only after a stable stretch clear of moving
   // signs, even when the user pans while the simulation is paused.
   const ending=(speech.shown||speech.recall)&&speech.until-now<.5&&(!speechNode||speechNode.hidden);
   const visible=!ending&&reply(),time=performance.now();
   if(!visible)clearAfter=time+140;
   if(speechNode){
    if(!visible||time<clearAfter)speechNode.hidden=true;
    else{
     shore.shown();
     DeckSpeech.animate(speechNode,speech.serial,now-speech.start,speech.until-now);
    }
   }
  }
  $('shore-title').textContent=ports.port().name;$('shore-status').textContent=shore.state.recalling?(shore.state.urgent?'正在跑步登船':'正在召回')+' · 岸上剩余 '+remaining+' 人':captain.action;
  $('shore-recall').textContent=shore.state.urgent?'全速返船中':shore.state.recalling?'立刻回船！':shore.state.readyToSail?'全员在船 · 起锚出航':'召回登船 · 起锚';$('shore-recall').disabled=shore.state.urgent;
  $('shore-recall').classList.toggle('urgent',shore.state.urgent);
 }
 function residentAt(x,y){
  if(!ports.state.docked||!town())return null;
  let id=null,best=25;
  for(const r of shore.state.residents){
   const place=r.node.replace(/Inside$/,'');
   if(r.node.endsWith('Inside')&&!islandsView.buildings.some(b=>b.port===ports.state.docked&&b.id===place&&b.open))continue;
   const p=point(r.x,r.z,16).project(camera);
   const d=Math.hypot((p.x+1)*stage.clientWidth/2-x,(1-p.y)*stage.clientHeight/2-y);
   if(p.z>-1&&p.z<1&&d<best){id=r.id;best=d;}
  }
  return id;
 }
 function tap(x,y,resident=residentAt(x,y)){
  if(!ports.state.docked)return false;
  if(resident!=null)return shore.converse(resident);
  const w=stage.clientWidth,h=stage.clientHeight;
  ray.setFromCamera(new T.Vector2(x/w*2-1,1-y/h*2),camera);const hits=ray.intersectObjects(islandsView.buildings.filter(b=>b.port===ports.state.docked).map(b=>b.house),true);if(hits.length){let o=hits[0].object;while(o&&!o.userData.building)o=o.parent;if(o)return shore.go(o.userData.building.id);}
  let d=38,loc=null;for(const [id,p]of Object.entries(shore.locations)){const s=point(p.x,p.z,15)?.project(camera);if(!s)continue;const n=Math.hypot((s.x+1)*w/2-x,(1-s.y)*h/2-y);if(n<d){d=n;loc=id;}}if(loc)shore.go(loc);return !!loc;
 }
 return {draw,drawOverlays,get shot(){return shot},
  get cameraKey(){return following?'walk-'+following.to:shot},
  get leadProgress(){return following?Math.min(1,following.elapsed/following.pan):null},
  residentAt,tap,point,puppets,locals,orbit,rotate,magnify,pan,reset,showTalk,get transitioning(){return !!window.DeckDemo?.cameraDirector.transitioning}};
};
