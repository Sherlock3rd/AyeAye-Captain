/* The match runs in its own document. Leaving the iframe resumes the
   original simulation with its exact crew paths, voyage and storage. */
window.DeckPvpView=(()=>{
'use strict';
const $=id=>document.getElementById(id),T=THREE,{sin,cos,PI,round,abs,max}=Math;
const {arena,clearance}=DeckPvp,{local,rad,metre}=DeckTactics;
const blue={hull:'#184886',trim:'#62ddff',sails:{base:'#17429e',end:'#51dffe',ink:'#fffbde',mark:'star',scope:'lower'}};
const red={hull:'#932c33',trim:'#ffaf73',sails:{base:'#a61537',end:'#ff8154',ink:'#fff2c6',mark:'sun',scope:'lower'}};
function make(tag,id,html,parent=document.body){
 const el=document.createElement(tag);el.id=id;el.innerHTML=html;parent.append(el);return el;
}
function launcher(clear){
 const btn=make('button','pvp-open','PvP 对战　·　匹配 AI');
 $('scene-debug-open').after(btn);
 const dock=make('button','pvp-port','<svg aria-hidden="true"><use href="#i-swords"/></svg> PvP',document.querySelector('#shore-toolbar .shore-heading'));
 const panel=make('dialog','pvp-window','');
 panel.setAttribute('aria-label','PvP 对战');
 function leave(){
   panel.close();panel.replaceChildren();clear();
 }
 function open(){
   if(panel.open)return;
   clear();
   const url=new URL(location.href);
   const version=url.searchParams.get('v');
   url.hash='';url.search='sandbox=1&scene=pvp&embedded=1';
   if(version)url.searchParams.set('v',version);
   const child=document.createElement('iframe');child.title='PvP · 同船对战';
   child.src=url.href;panel.append(child);panel.showModal();child.focus();
 }
 for(const b of [btn,dock]){b.title='PvP 对战 · 匹配 AI';b.setAttribute('aria-haspopup','dialog');b.onclick=open;}
 window.addEventListener('message',e=>{
   if(panel.open&&e.source===panel.firstElementChild?.contentWindow&&e.data==='pvp:leave')leave();
 });
 panel.oncancel=e=>{e.preventDefault();panel.firstElementChild?.contentWindow.postMessage('pvp:cancel','*')};
 return panel;
}
function alignHull(root,pose,pivot){
 root.rotation.set(pose.roll,0,pose.pitch);
 root.position.copy(pivot).applyQuaternion(root.quaternion).negate().add(pivot);
 root.position.y+=pose.heave;
 root.updateWorldMatrix(true,false);
}
function rival(scene,clearance,observer){
 const anchor=new T.Group(),base=new T.Group();
 anchor.name='PvP / nemesis / red';scene.add(anchor);anchor.add(base);base.position.x=-310;anchor.visible=false;
 const world=StackShip.create(base),motion=DeckMotion.create(),wind=DeckWind.create(),life=DeckLife.create();
 const flooding=DeckFlood.create((x,y)=>StackShip.slice(y).beam(x)),{modules,state:flood}=flooding;
 const damage=DeckDamage.create(scene,world,modules,(x,z)=>DeckWaves.surface(observer,x,z),flood);
 const sim=DeckRoutes.create(DeckRoster.fresh().crew,clearance,{capstan:true,stations:DeckInstruments.stations});
 const helm=DeckHelm.create(sim);
 sim.enlist(DeckRoster.reserve());
 const systems=DeckSystems.create(false,undefined,life.change);
 const rescue=DeckRescue.create(sim,systems,life.change,()=>life.state.stock.timber);
 const orders=DeckOrders.create({sim,motion,rescue,damage,wind,flood,modules,pay:life.change,onVolley:shots=>side.duel.launch(shots)});
 const side={anchor,world,motion,wind,helm,crew:sim.crew,sim,life,flooding,modules,flood,damage,rescue,orders,systems,
   muzzle:g=>DeckSalvo.muzzle(g.x,g.side,g.deck).applyMatrix4(world.root.matrix)};
 const sailors=sim.crew.map(c=>DeckPerson(world.root,c.id)),duty=DeckDuty.create(world,sailors),tools=DeckTools.create(world,sailors);
 for(const level of world.levels.slice(1)){
   level.cargo.visible=false;
   if(level.stairs)level.stairs.visible=false;
   for(const wall of level.walls)wall.mesh.visible=false;
 }
 DeckPaint.bind(world.root)(red);
 const pivot=new T.Vector3(310,-50,0),fx=DeckFloodFX.create(scene,world),rudder=DeckPhysics.create();
 side.align=s=>{
   const p=local(s,motion.state),m=motion.state;
   anchor.position.set(310+p.x,0,p.z);anchor.rotation.y=(s.heading-m.heading)*rad;
   alignHull(world.root,flooding.pose(m),pivot);
 };
 side.draw=(s,mode,dt)=>{
   anchor.visible=mode==='ship'&&!flood.sunk;
   const m=motion.state;
   flooding.syncSurface(m);side.align(s);
   anchor.updateMatrixWorld(true);world.trim(m);
   DeckPhysics.step(rudder,systems.parts.rudder.hp,systems.parts.rudder.progress,dt);
   world.rudder.rotation.z=rudder.angle*.65;
   world.rudder.position.y=-34-rudder.angle*9;
   world.rudder.rotation.y=-helm.state.rudder*rad;world.brokenHelm.visible=systems.steer<1;
   const tasks=rescue.state.tasks;
   for(const [i,actor] of sailors.entries()){
     const c=sim.crew[i],job=tasks[i],walking=c.moving&&!job?.injured;
     const t=m.time*12+i*1.5,swing=walking?sin(t)*.66:0;
     DeckPoses.reset(actor);
     actor.root.visible=!c.dead&&c.deck<=0&&!flood.sunk;
     actor.root.position.set(c.x,(198-c.y)*.8,c.z);
     DeckOfficers.wheelStep(actor.root.position,c);
     actor.root.rotation.y=walking?Math.atan2(c.dx,c.dz):c.dir*.52;
     actor.root.rotation.z=job?.injured?1.32:0;
     actor.parts.legL.rotation.x=actor.parts.armR.rotation.x=swing;
     actor.parts.legR.rotation.x=actor.parts.armL.rotation.x=-swing;
     actor.parts.body.position.y=walking?abs(sin(t))*.72:0;
     actor.shadow.floor=actor.root.position.y;actor.shadow.mesh.visible=!c.climbing;
     if(actor.officer){
       DeckOfficers.tick(actor,false,dt);actor.officer.display(m.time,false);
       actor.officer.finish({walking,climbing:c.climbing,stairs:null});
     }
   }
   tools.draw(m.time,sim.crew,tasks,modules,wind.state,mode);
   duty.draw(m.time,sim.crew,tasks,orders.state,m);
   fx.draw(dt,modules,flood,m,mode);
 };
 return side;
}
// Reuse a single batch for every striped marker and the broken waterline.
// Vertices are tied to an ocean bearing, never to a camera angle.
function buoys(scene){
 const count=64,body=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.74}),count*7);
 const stamp=new T.Object3D(),ink=new T.Color();
 body.name='PvP / arena buoys';body.frustumCulled=false;scene.add(body);
 body.instanceMatrix.setUsage(T.DynamicDrawUsage);
 let n=0;
 function box(x,y,z,w,h,l,color,yaw){
   stamp.position.set(x,y,z);stamp.scale.set(w,h,l);stamp.rotation.y=yaw;
   stamp.updateMatrix();body.setMatrixAt(n,stamp.matrix);body.setColorAt(n++,ink.set(color));
 }
 return (s,mode)=>{
   body.visible=mode==='ship';
   if(!body.visible)return;
   n=0;
   const center=local(s,arena);
   for(let i=0;i<count;i++){
     const a=2*PI*i/count-s.heading*rad;
     const x=310+center.x+cos(a)*arena.radius,z=center.z+sin(a)*arena.radius;
     const y=DeckWaves.surface(s,x,z);
     box(x,y+1,z,25,13,25,0x203748,-a);
     box(x,y+9,z,21,11,21,0xff8e28,-a);
     box(x,y+17,z,12,7,12,0xfff4c5,-a);
     box(x,y+25,z,9,11,9,0xf15028,-a);
     if(!(i%4)){
       box(x,y+49,z,3,38,3,0x433328,-a);
       box(x-10*sin(a),y+62,z+10*cos(a),3,13,22,0xffbf3c,-a);
     }
     const half=a+PI/count,dx=310+center.x+cos(half)*arena.radius,dz=center.z+sin(half)*arena.radius;
     box(dx,DeckWaves.surface(s,dx,dz)+1,dz,5,3,51,0xffdd82,-half);
   }
   body.count=n;body.instanceMatrix.needsUpdate=body.instanceColor.needsUpdate=true;
 };
}
function create({scene,duel,paint,clear,paused,pause}){
 const [player,bot]=duel.seats,d=duel.state,foe=bot.duel.state;
 const ring=buoys(scene),body=document.body;
 body.dataset.pvp='ready';
 document.title='PvP · 1 对 1 海战 / 是的，船长';
 paint(blue);
 make('section','pvp-hud',`
   <button id="pvp-exit" aria-label="退出对战">‹ <span>返回</span></button>
   <div id="pvp-score">
    <div class="pvp-blue"><strong><svg viewBox="0 0 100 100"><path d="${DeckLivery.marks.star[1]}"/></svg>我方 · 蓝帆</strong><span id="pvp-own"></span><i></i></div>
    <b id="pvp-clock">1 VS 1</b>
    <div class="pvp-red"><strong>红帆 · AI<svg viewBox="0 0 100 100"><path d="${DeckLivery.marks.sun[1]}"/></svg></strong><span id="pvp-ai"></span><i></i></div>
   </div>
   <div id="pvp-radar">
    <svg viewBox="-50 -50 100 100" role="img" aria-label="海域位置，北朝上">
     <circle r="47" fill="#072537dc" stroke="#efbc68" stroke-width="2" stroke-dasharray="5 3"/>
     <circle r="24" stroke="#c8efed55" fill="none"/><path d="M-45 0H45M0 -45V45" stroke="#b9fff42b"/>
     <path id="pvp-blue-pin" d="M0 -8L5 6 0 4-5 6Z" fill="#27bbff" stroke="#e3ffff" stroke-width="1.5"/>
     <path id="pvp-red-pin" d="M0 -8L5 6 0 4-5 6Z" fill="#ff5735" stroke="#ffeed5" stroke-width="1.5"/>
    </svg><span id="pvp-range"></span>
   </div>
   <div id="pvp-alert" role="status" hidden></div>
   <button id="pvp-pause" aria-label="暂停对战">Ⅱ</button>
   <section id="pvp-card">
    <small>NEMESIS　 /　 PvP</small>
    <h1>海上对决</h1>
    <p>同款三桅舰，浮标圈内交战。<br>击沉对手获胜，原航程和存档保留。</p>
    <div class="pvp-actions"><button id="pvp-back" hidden>返回航程</button><button id="pvp-start">匹配 AI 对手</button></div>
   </section>
   <div id="pvp-countdown" role="status" hidden><small>已匹配 · 红帆 AI</small><b></b></div>`);
 const exit=make('dialog','pvp-confirm','<h2>退出对战？</h2><p>本局进度将丢失，原航程不受影响。</p><div class="pvp-actions"><button id="pvp-quit">退出对战</button><button id="pvp-stay">继续对战</button></div>');
 const card=$('pvp-card'),count=$('pvp-countdown'),clock=$('pvp-clock');
 let phase='ready',left=0;
 function change(next){phase=next;body.dataset.pvp=next;clear();}
 function leave(){
   if(window.top!==window&&new URLSearchParams(location.search).has('embedded'))parent.postMessage('pvp:leave','*');
   else{
     const url=new URL(location.href);
     for(const key of [...url.searchParams.keys()])if(key!=='v')url.searchParams.delete(key);
     url.hash='';location.replace(url.href);
   }
 }
 function cancel(){
   if(exit.open)return exit.close();
   if(phase==='ready'||phase==='end')return leave();
   exit.showModal();$('pvp-stay').focus();clear();
 }
 $('pvp-stay').onclick=()=>exit.close();$('pvp-quit').onclick=leave;
 if(window.top===window)$('pvp-back').textContent='返回主菜单';
 $('pvp-exit').onclick=cancel;$('pvp-back').onclick=leave;
 $('pvp-pause').onclick=()=>{pause();$('pvp-pause').blur()};
 addEventListener('message',e=>{if(e.source===parent&&e.data==='pvp:cancel')cancel()});
 addEventListener('keydown',e=>{
   if(e.code==='Escape'&&!e.repeat&&!document.querySelector('dialog[open]')){
     e.preventDefault();e.stopImmediatePropagation();
     if(!$('tactical-more').hidden)$('tactical-toggle').click();
     else if(!$('helm').classList.contains('folded'))$('helm-toggle').click();
     else cancel();
     return;
   }
   if(phase!=='live'||['KeyW','KeyS','KeyB','KeyM','KeyV','KeyF','KeyE','KeyQ','Digit1','Digit2','Digit3','Digit4'].includes(e.code)||e.key==='?')e.stopImmediatePropagation();
 },true);
 function ready(){
   if(phase==='end'){
     const url=new URL(location.href);
     url.searchParams.set('seed',Math.floor(Math.random()*4294967296));
     location.replace(url.href);return;
   }
   if(phase!=='ready')return;
   change('match');left=3;count.hidden=false;card.hidden=true;
   count.lastElementChild.textContent='3';
 }
 $('pvp-start').onclick=ready;
 function finish(){
   change('end');
   card.hidden=false;
   const draw=d.result==='draw',won=d.result==='sunk';
   card.querySelector('small').textContent=draw?'双方同时沉没':won?'红帆已沉没':'蓝帆已沉没';
   card.querySelector('h1').textContent=draw?'平局':won?'胜利':'战败';
   card.querySelector('p').textContent='对战 '+round(d.elapsed)+' 秒　·　命中 '+d.hits+' / '+d.fired+'　·　撞击 '+d.rams+' 次';
   $('pvp-back').hidden=false;$('pvp-start').textContent='再战一局';
 }
 function text(el,str){if(el.textContent!==str)el.textContent=str;}
 const players=[[$('pvp-own'),$('pvp-blue-pin'),player],[$('pvp-ai'),$('pvp-red-pin'),bot]];
 function draw(dt,mode,raider){
   const s=player.motion.state;
   if(!d.active)return;
   if(d.result&&phase!=='end')finish();
   if(phase==='live'&&(player.flood.sinking||bot.flood.sinking)){
     // Gunnery stops at capsize. Keep watching the actual hulls until one
     // sinks, even if both have passed the point of no return.
     const hull=player.flood.sinking?'blue':'red';
     if(body.dataset.pvpSinking!==hull){
       body.dataset.pvpSinking=hull;
       if(!$('tactical-more').hidden)$('tactical-toggle').click();
     }
   }
   ring(s,mode);bot.draw(s,mode,dt);
   raider.drawClouds(d,s,foe);
   for(const [tag,pin,side] of players){
     const m=side.motion.state,water=round(side.flood.total*100);
     text(tag,side.flood.sunk?'已沉没':side.flood.sinking?'下沉中':'积水 '+water+'%');
     tag.nextElementSibling.style.setProperty('--water',water+'%');
     pin.setAttribute('transform','translate('+((m.east-arena.east)*47/arena.radius)+' '+((arena.north-m.north)*47/arena.radius)+') rotate('+m.heading+')');
   }
   text($('pvp-range'),player.returning?'转回界内':'距边界 '+max(0,round(clearance(s)/metre))+' 米');
   if(phase==='live'||phase==='end'){
     text(clock,d.result?'VS':round(d.range)+' 米');
     const frozen=paused();text($('pvp-pause'),frozen?'▶':'Ⅱ');
     $('pvp-pause').setAttribute('aria-label',frozen?'继续对战':'暂停对战');
     // One message at a time. A command toast must never cover either
     // ship while the captain needs the boundary or capsize warning.
     const warn=$('pvp-alert'),notice=$('notice');
     const message=frozen?(body.dataset.pvpSinking?'已暂停':'已暂停，可继续下令'):
       player.flood.sinking&&bot.flood.sinking?'双方都在下沉':player.flood.sinking?'我舰正在下沉':bot.flood.sinking?'敌舰正在下沉':
       player.returning?'接近浮标，舵手正在转向':clearance(s)<14*metre?(player.helm.state.engaged?'接近浮标，请转舵':'接近浮标'):
       notice.classList.contains('show')?notice.textContent:'';
     warn.hidden=!message;text(warn,message);
   }
 }
 function tick(dt){
   if(phase==='match'){
     left=max(0,left-dt);
     text(count.lastElementChild,String(Math.ceil(left)));
     if(left<=0){change('live');count.hidden=true;duel.begin();}
     return false;
   }
   return phase==='live'&&!d.result;
 }
 return {draw,tick,get phase(){return phase}};
}
return {launcher,rival,alignHull,create};
})();
