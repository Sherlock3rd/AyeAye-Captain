window.DeckFishingView=function({life,sim,motion,world,sailors,camera,view,getMode,clearInput,safe,flash,talk,rescue,getRoutine}){
const T=THREE,A=DeckAdventure,$=id=>document.getElementById(id),s=life.state,saveKey=DeckCheckpoint.CATCH_KEY;
let active=false,oldMode='ship',lastFish=null,celebration=0,saveWarning='',lastPhase='',specimen=null,meshId='',attendees=[];
try{s.collection=A.cleanBook(DeckSceneLab.preview?{}:JSON.parse(localStorage.getItem(saveKey)||'{}'))}catch{saveWarning='图鉴存储不可用，本次捕获仅在当前页面保留。'}
const group=new T.Group();world.root.add(group);group.visible=false;group.name='Captain fishing';
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
// The camera director owns transitions; this module supplies a target shot.
function applyCam(c){camera.userData.focusDistance=c.distance||1700;camera.position.copy(c.position);camera.quaternion.copy(c.quaternion);camera.zoom=c.zoom;camera.left=c.left;camera.right=c.right;camera.top=c.top;camera.bottom=c.bottom;camera.updateProjectionMatrix();camera.updateMatrixWorld()}
// A cloth banner carried by two crew when a rare catch comes aboard.
const bannerCanvas=document.createElement('canvas');bannerCanvas.width=640;bannerCanvas.height=200;
const bannerTex=new T.CanvasTexture(bannerCanvas);bannerTex.colorSpace=T.SRGBColorSpace;
const bannerMat=new T.MeshBasicMaterial({map:bannerTex,transparent:true,side:T.DoubleSide,depthWrite:false});
const banner=new T.Mesh(new T.PlaneGeometry(64,20),bannerMat);banner.visible=false;banner.renderOrder=4;world.root.add(banner);
const bannerPoles=new T.Group();world.root.add(bannerPoles);bannerPoles.visible=false;
const poleMat=new T.MeshLambertMaterial({color:0x8a6a44});
for(let i=0;i<2;i++)bannerPoles.add(new T.Mesh(new T.CylinderGeometry(1,1.2,46,6),poleMat));
let bannerText='';
function paintBanner(text,sub){if(bannerText===text)return;bannerText=text;const x=bannerCanvas.getContext('2d'),w=bannerCanvas.width,h=bannerCanvas.height;
 x.clearRect(0,0,w,h);x.fillStyle='#8f2f2a';x.fillRect(0,0,w,h);x.fillStyle='#f3d48a';x.fillRect(0,0,w,14);x.fillRect(0,h-14,w,14);
 x.fillStyle='#c94b3c';x.fillRect(24,28,w-48,h-56);x.fillStyle='#ffe9b0';x.textAlign='center';x.textBaseline='middle';x.font='900 84px "Microsoft YaHei",sans-serif';x.fillText(text,w/2,h/2-12);
 x.font='700 30px "Microsoft YaHei",sans-serif';x.fillStyle='#ffd98c';x.fillText(sub,w/2,h-46);bannerTex.needsUpdate=true}
function hideBanner(){banner.visible=bannerPoles.visible=false;bannerText=''}
const RARE=new Set(['catch-09','catch-15','catch-16','catch-08','catch-30']);
const rod=new T.Mesh(new T.CylinderGeometry(.5,.8,48,8),new T.MeshLambertMaterial({color:0xc2a06c}));group.add(rod);
const lineGeo=new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]);
const line=new T.Line(lineGeo,new T.LineBasicMaterial({color:0xffe9b8}));group.add(line);
const bobber=new T.Mesh(new T.SphereGeometry(1.9,10,8),new T.MeshBasicMaterial({color:0xf5bd6e}));bobber.name='Fishing float';group.add(bobber);
const ring=new T.Mesh(new T.RingGeometry(4,4.8,32),new T.MeshBasicMaterial({color:0xa6e5e5,transparent:true,opacity:.7,side:T.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;group.add(ring);
const caption=document.createElement('div');caption.id='fishing-caption';caption.hidden=true;document.body.append(caption);
const progress=document.createElement('div');progress.id='fish-progress';progress.innerHTML='<i></i>';$('fish-meter').after(progress);
const result=document.createElement('div');result.id='catch-result';$('fish-status').after(result);
const bookButton=document.createElement('button');bookButton.id='catch-book-open';bookButton.textContent='鱼获图鉴 · 0/30';$('life-panel').append(bookButton);
const fishBook=document.createElement('button');fishBook.textContent='图鉴';fishBook.onclick=()=>openBook();$('fish-box').append(fishBook);
const book=document.createElement('dialog');book.id='catch-book';book.innerHTML='<header><h2>海上鱼获图鉴</h2><button id="catch-book-close">返回</button></header><p id="catch-book-count"></p><small>同种鱼获保留捕获次数、最轻/最重、最小/最大尺寸与每次破纪录历史。记录保存在当前浏览器。</small><p id="book-save-warning"></p><div id="catch-grid"></div><section id="catch-detail"></section>';document.body.append(book);
$('catch-book-close').onclick=()=>book.close();bookButton.onclick=()=>openBook();
function showDetail(id){const d=A.species.find(v=>v.id===id),v=s.collection[id];$('catch-detail').innerHTML=DeckArt.specimen(d,!v)+'<h3>'+d.name+(v?'':' · 尚未发现')+'</h3><p>'+d.text+'</p>'+(v?'<p>捕获 '+v.count+' 次 · 重量 '+v.minKg+'–'+v.maxKg+' kg · 尺寸 '+v.minCm+'–'+v.maxCm+' cm</p><b>纪录迭代</b><ul>'+v.records.map(r=>'<li>第 '+r.day+' 日 · '+r.kg+' kg / '+r.cm+' cm · '+(r.weight?'重量新高 ':'')+(r.length?'尺寸新高':'')+'</li>').join('')+'</ul>':'<p>等待第一次亲手钓获。</p>')}
function openBook(){clearInput();life.setReeling(false);renderBook();if(!book.open)book.showModal()}
function renderBook(){const n=Object.keys(s.collection).length;$('catch-book-count').textContent='已发现 '+n+' / 30 · 总捕获 '+Object.values(s.collection).reduce((a,v)=>a+v.count,0)+' 次';$('book-save-warning').textContent=saveWarning;$('catch-grid').replaceChildren();for(const d of A.species){const b=document.createElement('button'),v=s.collection[d.id];b.innerHTML=DeckArt.specimen(d,!v)+'<b>'+d.name+'</b><small>'+(v?v.maxKg+' kg · '+v.maxCm+' cm':'未发现')+'</small>';b.onclick=()=>showDetail(d.id);$('catch-grid').append(b)}showDetail(Object.keys(s.collection)[0]||A.species[0].id)}
function save(){if(DeckSceneLab.preview)return;try{localStorage.setItem(saveKey,JSON.stringify(s.collection));saveWarning=''}catch{saveWarning='浏览器无法保存图鉴；关闭页面后本次新记录可能丢失。';flash(saveWarning)}}
function releaseAudience(){for(const {id,path} of attendees){const c=sim.crew[id];if(c.path===path&&!c.captainOrder)sim.release(id);if(rescue.state.tasks[id]?.kind==='celebrate')rescue.state.tasks[id].kind='patrol'}attendees=[]}
function reset(){releaseAudience();lastFish=null;celebration=0;result.innerHTML='';hideBanner()}
function stop(){if(!active)return;active=false;reset();hideBanner();life.setReeling(false);group.visible=false;caption.hidden=true;document.body.classList.remove('fishing-mode');clearInput();if(book.open)book.close();view(oldMode)}
function start(){oldMode=getMode();active=true;reset();hideBanner();view('ship');clearInput();document.body.classList.add('fishing-mode');caption.hidden=false}
function meshFor(d){if(meshId===d.id)return;if(specimen){group.remove(specimen);specimen.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})}meshId=d.id;specimen=new T.Group();group.add(specimen);specimen.name=d.name;
 const mat=color=>new T.MeshLambertMaterial({color});
 const add=(geo,color,x,y,z,sx=1,sy=1,sz=1)=>{const m=new T.Mesh(geo,mat(color));m.position.set(x,y,z);m.scale.set(sx,sy,sz);specimen.add(m);return m};
 const sphere=(color,x,y,z,sx,sy,sz)=>add(new T.SphereGeometry(1,12,8),color,x,y,z,sx,sy,sz);
 const c=d.color;
 if(['box','treasure','boot','bottle','relic','coral'].includes(d.shape)){
  if(d.shape==='bottle'){add(new T.CylinderGeometry(2,2,9,12),c,0,0,0);add(new T.CylinderGeometry(.8,.8,3,8),0xe4c891,0,6,0)}
  else if(d.shape==='relic'){const m=add(new T.CylinderGeometry(5,5,1.5,16),c,0,0,0);m.rotation.x=Math.PI/2;add(new T.ConeGeometry(1.2,6,3),0x335c71,0,0,1)}
  else if(d.shape==='coral'){for(let i=0;i<5;i++){const b=add(new T.CylinderGeometry(.6,1,8+i,6),c,(i-2)*2,0,0);b.rotation.z=(i-2)*.35}}
  else {add(new T.BoxGeometry(d.shape==='boot'?4:12,8,7),c,0,0,0);if(d.shape==='boot')add(new T.BoxGeometry(8,3,7),c,2,-3,0);else{add(new T.BoxGeometry(13,1,8),0xd8bd72,0,1,0);add(new T.BoxGeometry(2,3,1),0xecc866,0,0,4)}}
 }else if(['crab','octopus','star','shell'].includes(d.shape)){
  sphere(c,0,0,0,5,3,4);
  if(d.shape==='shell'){for(let i=0;i<7;i++)add(new T.ConeGeometry(1,7,4),c,(i-3)*1.4,0,0).rotation.z=(i-3)*.2}
  else for(let i=0;i<(d.shape==='star'?5:8);i++){const a=i*Math.PI*2/(d.shape==='star'?5:8),m=add(new T.CylinderGeometry(.5,1.2,9,6),c,Math.cos(a)*5,0,Math.sin(a)*5);m.rotation.set(Math.PI/2,0,a);if(d.shape==='crab'&&i<2)sphere(c,Math.cos(a)*9,0,Math.sin(a)*9,2,2,2)}
 }else{
  const long=d.shape==='long',round=d.shape==='round';sphere(c,0,0,0,long?11:round?5:8,round?5:long?2:3.8,round?5:2.4);
  const tail=add(new T.ConeGeometry(4,6,3),c,10,0,0);tail.rotation.z=-Math.PI/2;tail.scale.z=.5;
  add(new T.ConeGeometry(2.8,4,3),0xe7c888,0,4,0).scale.z=.3;
  if(d.shape==='wing')for(const side of [-1,1]){const wing=add(new T.ConeGeometry(4,10,3),0xc2e1db,1,0,side*5);wing.rotation.x=side*Math.PI/2}
  if(d.id==='catch-16')sphere(c,-7,0,0,2,2,7);
  for(const side of [-1,1])sphere(0x102c3b,-5,1,side*2.3,.65,.65,.65);
 }
}
function audience(d){const r=getRoutine();const crew=sim.crew.filter(c=>c.id!==6&&c.id!==7&&!r.state.needs[c.id].sick&&!rescue.state.tasks[c.id]?.injured&&!c.captainOrder&&!c.lookoutDuty&&!c.aerialReturn&&['patrol','manual','fishing','deck','clothes','flag'].includes(rescue.state.tasks[c.id]?.kind)).slice(0,5);
 const rareCatch=RARE.has(d.id)&&crew.length>=2,cx=sim.crew[6].x;
 crew.forEach((c,i)=>{r.cancel(c.id);const holder=rareCatch&&i<2,x=holder?cx+(i?26:-26):320+i*14,z=holder?-2:i%2?8:-10;if(sim.order(c.id,0,x,z,{autonomous:true})){rescue.state.tasks[c.id].kind='celebrate';rescue.state.tasks[c.id].action='围观船长鱼获';rescue.state.tasks[c.id].reason='等待鱼获展示结束';attendees.push({id:c.id,path:c.path})}});
 const banner=rareCatch&&attendees.length>=2&&attendees[0].id===crew[0].id&&attendees[1].id===crew[1].id;
 if(banner){attendees[0].holder=-1;attendees[1].holder=1}
 // The captain speaks first; each onlooker then answers him in turn.
 talk.speak(6,'fishing',DeckDialogue.cheer(6,d.kind));
 const speakers=attendees.slice(0,banner?4:3);
 for(const a of speakers)a.cheer=DeckDialogue.cheer(a.id,d.kind);
}
function draw(clock,dt){
 const n=Object.keys(s.collection).length;bookButton.textContent='鱼获图鉴 · '+n+'/30';if(!active)return;
 const f=s.fish,c=sim.crew[6];group.visible=!!f;caption.hidden=!f;
 if(!f){$('fish-meter').hidden=progress.hidden=true;return;}
 caption.textContent=f.phase==='landed'?'鱼获登船 · '+(f.record.first?'图鉴新发现':f.record.weight||f.record.length?'打破纪录':'收入仓库'):f.phase==='fight'?'看准鱼的挣扎，稳住收线张力':'船边垂钓 · 观察浮漂与鱼影';
 const d=A.species.find(v=>v.id===f.catch.id);meshFor(d);
 const cast=Math.min(1,f.age/1.5),fighting=f.phase==='fight',landed=f.phase==='landed';
 if(landed&&lastFish!==f){lastFish=f;save();audience(d);result.innerHTML=DeckArt.specimen(d)+'<p>'+(RARE.has(d.id)?'<span class="rare-tag">稀有</span> ':'')+d.text+'<br>'+ (f.record.first?'首次发现已记入图鉴。':f.record.weight||f.record.length?'已更新重量或尺寸纪录。':'本次尺寸已计入捕获统计。')+'</p>';}
 if(landed)celebration+=dt;
 const lift=landed?Math.min(1,celebration/2):0;
 const fishX=c.x+Math.sin(clock*2)* (fighting?12:6)*(1-lift),fishZ=105+(fighting?1-f.progress:1)*18;
 const seaY=(x,z)=>{const q=new T.Vector3(x,0,z).applyMatrix4(world.root.matrixWorld);q.y=DeckWaves.surface(motion.state,q.x,q.z);return world.root.worldToLocal(q).y};
 const end=new T.Vector3(c.x,seaY(c.x,123)+Math.sin(clock*3)*.8,38+cast*85);
 if(f.phase==='bite')end.y-=4+Math.sin(clock*16)*2;
 if(fighting)end.set(fishX,seaY(fishX,fishZ)+1,fishZ);
 if(landed)end.set(c.x+(d.kind==='junk'?Math.sin(celebration*8)*2:0),seaY(c.x,fishZ)*(1-lift)+lift*15,fishZ+(36-fishZ)*lift);
 bobber.position.copy(end);bobber.visible=!landed;
 ring.position.set(end.x,seaY(end.x,end.z)+.8,end.z);ring.scale.setScalar(1+(fighting?.4:.1)*Math.sin(clock*7));ring.visible=!landed;
 const m=sailors[6];m.root.rotation.y=0;DeckPoses.bend(m,.12);
 m.parts.armR.rotation.x=-1.45+Math.sin(clock*(fighting?9:2))*.19;m.parts.armL.rotation.x=-.8;
 const hand=DeckPoses.hand(m,6).add(m.root.position),tip=new T.Vector3(c.x,40-28*cast,34+40*cast);
 if(fighting)tip.y+=Math.sin(clock*6)*3;if(landed){tip.y=45;tip.z=42}
 rod.position.copy(hand).lerp(tip,.5);rod.scale.y=hand.distanceTo(tip)/48;rod.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),tip.clone().sub(hand).normalize());
 const attr=lineGeo.attributes.position;attr.setXYZ(0,tip.x,tip.y,tip.z);attr.setXYZ(1,end.x,end.y,end.z);attr.needsUpdate=true;lineGeo.computeBoundingSphere();
 specimen.visible=f.age>1.5&&f.phase!=='escaped';specimen.position.copy(end);if(!landed)specimen.position.y=seaY(end.x,end.z)+2;specimen.rotation.set(landed?Math.sin(clock*8)*.12:0,Math.sin(clock*2)*.5,landed&&d.kind==='junk'?Math.sin(clock*7)*.2:0);specimen.scale.setScalar(Math.max(.55,Math.min(1.65,.55+f.catch.cm/120)));

 // Two crew stand behind the captain and raise a cloth banner between them.
 const holders=attendees.filter(a=>a.holder).map(a=>({a,c:sim.crew[a.id],m:sailors[a.id]}));
 const ready=holders.length===2&&holders.every(h=>h.c.path===h.a.path&&!h.c.moving);
 const showBanner=landed&&ready&&celebration>.4;
 if(showBanner){
  paintBanner(d.kind==='treasure'?'宝匣出水！':'稀有大鱼！',d.name+' · '+f.catch.kg+' kg');banner.visible=bannerPoles.visible=true;
  const [L,R]=holders[0].a.holder<0?holders:[holders[1],holders[0]];
  const grip=h=>{h.m.root.rotation.y=0;h.m.parts.armL.rotation.x=h.m.parts.armR.rotation.x=-2.9+Math.sin(clock*4+h.a.id)*.12;return DeckPoses.hand(h.m,h.a.id,-h.a.holder).add(h.m.root.position)};
  const pl=grip(L),pr=grip(R),up=ease((celebration-.4)/1.2),span=Math.max(20,Math.hypot(pr.x-pl.x,pr.z-pl.z));
  banner.position.set((pl.x+pr.x)/2,pl.y+4+18*up+Math.sin(clock*1.7)*.6,(pl.z+pr.z)/2);
  banner.rotation.set(0,-Math.atan2(pr.z-pl.z,pr.x-pl.x),Math.sin(clock*2.1)*.03);
  banner.scale.set(span/64,.55+.45*up,1);
  bannerPoles.children.forEach((pole,i)=>{const p=i?pr:pl;pole.position.set(p.x,p.y+(banner.position.y-p.y+8)/2,p.z);pole.scale.y=(banner.position.y-p.y+12)/46});
  bannerPoles.position.set(0,0,0);bannerPoles.rotation.set(0,0,0);
 }else banner.visible=bannerPoles.visible=false;
 for(const attendee of attendees){const {id,path,holder}=attendee,c=sim.crew[id],m=sailors[id];if(c.path!==path)continue;const task=rescue.state.tasks[id];task.action=c.moving?'前往围观鱼获':holder?'举横幅':'围观船长鱼获';task.reason='鱼获演出：'+d.name;if(c.moving)continue;
  if(attendee.cheer&&celebration<9&&c.deck===0&&!task.injured&&(!holder||showBanner)){
   talk.respond(id,6,attendee.cheer,'cheer',.3,9);attendee.cheer=null
  }
  if(holder&&showBanner){m.root.rotation.y=0;m.parts.armL.rotation.x=m.parts.armR.rotation.x=-2.9+Math.sin(clock*4+id)*.12;m.parts.body.position.y=Math.abs(Math.sin(clock*4+id))*.8;m.parts.legL.rotation.x=m.parts.legR.rotation.x=0;continue}
  m.root.rotation.y=Math.atan2(sim.crew[6].x-c.x,sim.crew[6].z-c.z);const jump=d.kind==='treasure'||d.kind==='fish'&&f.record.first;m.root.position.y+=jump?Math.abs(Math.sin(clock*5+id))*2:0;m.parts.armL.rotation.x=-1.8+Math.sin(clock*6+id)*.4;m.parts.armR.rotation.x=-1.8-Math.sin(clock*6+id)*.4;
  if(d.kind==='junk'){m.parts.body.rotation.x=-.15;m.parts.armL.rotation.x=-.5;m.parts.armR.rotation.x=-1.1+Math.sin(clock*5)*.2}
  if(d.kind==='salvage'){m.parts.body.rotation.x=.2;m.parts.armL.rotation.x=m.parts.armR.rotation.x=-1.1}
  if(d.kind==='relic'){m.parts.body.rotation.x=.25;m.parts.armL.rotation.x=-.5;m.parts.armR.rotation.x=-.8}
 }
 if(celebration>12)releaseAudience();
 $('fish-meter').hidden=f.done;$('fish-meter').classList.toggle('fight',fighting);$('fish-marker').style.left=(fighting?f.tension*100:Math.min(100,f.age/9*100))+'%';progress.firstChild.style.width=f.progress*100+'%';progress.hidden=!fighting;
 $('reel-fish').disabled=book.open||landed&&celebration<3;
 if(lastPhase!==f.phase){lastPhase=f.phase;clearInput()}
}
// The actual cast starts after pathfinding has put the captain at the
// rail. A time-based cue would pan away too early on a longer route.
function shot(){return !s.fish?'walk':s.fish.phase==='landed'?'landed':'cast'}
let frameWidth=0,frameHeight=0,controlLeft=0;
function targetPose(){
 const walk=shot()==='walk',landed=shot()==='landed',c=sim.crew[6];
 const target=walk?sailors[6].root.position.clone().add(new T.Vector3(0,9,0)):
   new T.Vector3(c.x,landed?9:-25,landed?25:102);
 const pos=walk?target.clone().add(new T.Vector3(-58,137,103)):
   new T.Vector3(c.x-80,landed?80:100,landed?140:180);
 target.applyMatrix4(world.root.matrixWorld);pos.applyMatrix4(world.root.matrixWorld);
 const aspect=innerWidth/innerHeight;
 // On short phones the two HUD rows sit above the captain's hat.
 const shortPortrait=aspect<1&&innerHeight<=620;
 const half=walk?Math.max(61,36/aspect):Math.max(58/aspect,shortPortrait?128:innerHeight<500?115:innerWidth<600?110:105);
 const q=new T.Quaternion();const m=new T.Matrix4().lookAt(pos,target,camera.up);q.setFromRotationMatrix(m);
 // In portrait, move the left edge just enough to include the hand at
 // the rail. A wide screen keeps the original float-centred framing.
 const radius=half*aspect;
 let shift=walk||landed?0:Math.min(0,.65*radius-55);
 if(!walk&&!landed&&aspect>1&&innerHeight<=500){
  // The reel panel sits on the right in a short landscape viewport.
  // Leave room for the fish to pull the line sideways in a fight.
  if(frameWidth!==innerWidth||frameHeight!==innerHeight){
   frameWidth=innerWidth;frameHeight=innerHeight;
   controlLeft=$('fish-box').getBoundingClientRect().left;
  }
  shift=Math.max(0,Math.min(radius-78,44+radius-controlLeft*2*half/innerHeight));
 }
 return {distance:pos.distanceTo(target),position:pos,quaternion:q,zoom:1,left:shift-radius,right:shift+radius,top:half,bottom:-half}}
// Called after the ship camera has been placed for this frame. dt is real
// elapsed time, so the glide keeps moving while the simulation is paused.
function cameraFrame(dt){
 getRoutine().clearFishingView(active?shot():null,dt);
 if(!active)return;
 applyCam(targetPose());
}
return {start,stop,reset,draw,cameraFrame,get shot(){return active?shot():null},get stats(){return {active,blending:active&&!!window.DeckDemo?.cameraDirector.transitioning,returning:!active&&!!window.DeckDemo?.cameraDirector.transitioning,phase:s.fish?.phase,visible:!!specimen?.visible,species:meshId,audience:attendees.map(v=>v.id),celebration,banner:banner.visible,bannerText,saveWarning,camera:camera.position.toArray()}}};
};
