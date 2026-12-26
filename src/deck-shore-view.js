window.DeckShoreView=function({shore,ports,sim,rescue,scene,camera,islandsView,sailors,person,stage,clearInput}){
 const T=THREE,$=id=>document.getElementById(id),make=(tag,id,html)=>{const e=document.createElement(tag);e.id=id;e.innerHTML=html;document.body.append(e);return e};
 const bar=make('section','shore-toolbar','<div><small>OUTPOST / 港口生活</small><h2 id="shore-title"></h2><p id="shore-status"></p></div><div id="shore-destinations"></div><div class="shore-footer"><button id="shore-recall">鸣钟召回 · 离港</button><button id="shore-camera">跟随船长</button><button id="shore-crew-overview">船员总览</button><button id="shore-roster-toggle">船员动向</button><button id="shore-pause">暂停 / 继续</button></div>');
 const roster=make('section','shore-roster','');roster.hidden=true;
 const gold=make('div','gold-resource','');gold.setAttribute('aria-live','off');
 const marker=new T.Mesh(new T.RingGeometry(8,10,32),new T.MeshBasicMaterial({color:'#ffe1a0',side:T.DoubleSide}));marker.rotation.x=-Math.PI/2;
 const puppets=sim.crew.map(c=>person(scene,c.id));
 const labels=Object.entries(shore.locations).map(([id,p])=>{const e=make('button','shore-label-'+id,p.name);e.className='shore-label';e.onclick=()=>{clearInput();shore.go(id)};const b=document.createElement('button');b.id='shore-go-'+id;b.textContent=p.name;b.onclick=e.onclick;$('shore-destinations').append(b);return {id,p,e};});
 let close=false,lastRoster=-1;
 $('shore-crew-overview').onclick=()=>{clearInput();$('routine-open').click()};
 $('shore-pause').onclick=()=>$('pause').click();
 $('shore-recall').onclick=()=>{clearInput();shore.recall()};$('shore-camera').onclick=()=>{close=!close;$('shore-camera').textContent=close?'港口全景':'跟随船长'};$('shore-roster-toggle').onclick=()=>roster.hidden=!roster.hidden;
 function town(){return islandsView.entries.find(e=>e.island.port===ports.state.docked)?.town;}
 function point(x,z,y=0){return town()?.localToWorld(new T.Vector3(x,y,z));}
 function draw(clock){
  const active=!!ports.state.docked;document.body.classList.toggle('in-harbor',active);bar.hidden=!active;if(!active)roster.hidden=true;
  gold.textContent='金币 '+ports.state.gold+' · 日薪 '+ports.dailyWages()+(ports.debt()?' · 欠薪 '+ports.debt():'');
  puppets.forEach(m=>m.root.visible=false);labels.forEach(l=>l.e.hidden=true);if(!active||!town())return;
  town().updateWorldMatrix(true,true);
  const a=shore.state.actors[6],cp=point(a?.x||0,a?.z||580,15),center=close?cp:point(0,195,20),rect=stage.getBoundingClientRect(),w=rect.width,h=rect.height;
  const size=close?Math.max(160,260*h/w):Math.max(760,1150*h/w),ratio=w/h;
  // Calm overhead framing keeps pier and service doors in view, independent of ship cameras.
  const bias=w<650?size*.08:size*.04;center.y-=bias;
  camera.position.copy(center).add(new T.Vector3(420,760,820));camera.lookAt(center);camera.left=-size*ratio/2;camera.right=-camera.left;camera.top=size/2;camera.bottom=-size/2;camera.far=6000;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  for(const actor of shore.state.actors){const c=sim.crew[actor.id],m=puppets[actor.id];if(!c.portAway||c.ashore)continue;sailors[actor.id].root.visible=false;m.root.visible=true;m.root.position.copy(point(actor.x+(actor.id===6?0:(actor.id%3-1)*8),actor.z,4));const forward=point(actor.x+Math.sin(actor.heading||0),actor.z+Math.cos(actor.heading||0));m.root.lookAt(forward.x,m.root.position.y,forward.z);const swing=actor.moving?Math.sin(clock*9+actor.id)*.65:0;for(const [part,dir]of [['legL',1],['legR',-1],['armL',-1],['armR',1]])m.parts[part].rotation.x=swing*dir;}
  if(marker.parent!==town())town().add(marker);marker.position.set(a.x,4.4,a.z);marker.visible=true;
  for(const l of labels){const p=point(l.p.x,l.p.z,35).project(camera),x=(p.x+1)*w/2,y=(1-p.y)*h/2;const visible=p.z>-1&&p.z<1&&x>30&&x<w-30&&y>75&&y<h-(w<650?210:175);l.e.hidden=!visible;if(visible){l.e.style.left=x+'px';l.e.style.top=y+'px';l.e.classList.toggle('available',shore.canUse(l.id));}}
  $('shore-title').textContent=ports.port().name;$('shore-status').textContent=shore.state.recalling?'全员正在返船，集结完成后起航':a.action+' · 点选地点，船长到场后办理';$('shore-recall').disabled=shore.state.recalling;
  if(Math.floor(clock)!==lastRoster){lastRoster=Math.floor(clock);roster.innerHTML='<b>船员动向 · '+sim.crew.filter(c=>c.portAway&&!c.ashore).length+' 人在岸</b>'+shore.state.actors.map(a=>'<p>'+sim.crew[a.id].name+' <span>'+a.action+'</span></p>').join('');}
 }
 function tap(x,y){if(!ports.state.docked)return false;const w=stage.clientWidth,h=stage.clientHeight;let best=null,d=55;for(const [id,p]of Object.entries(shore.locations)){const s=point(p.x,p.z,15)?.project(camera);if(!s)continue;const n=Math.hypot((s.x+1)*w/2-x,(1-s.y)*h/2-y);if(n<d){d=n;best=id;}}if(best)shore.go(best);return !!best;}
 return {draw,tap,point,puppets};
};
