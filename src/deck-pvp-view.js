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
 const btn=make('button','pvp-open','PvP 对战　·　匹配对手');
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
 for(const b of [btn,dock]){b.title='PvP 对战 · 匹配对手';b.setAttribute('aria-haspopup','dialog');b.onclick=open;}
 window.addEventListener('message',e=>{
   if(panel.open&&e.source===panel.firstElementChild?.contentWindow&&e.data==='pvp:leave')leave();
 });
 panel.oncancel=e=>{e.preventDefault();panel.firstElementChild?.contentWindow.postMessage('pvp:cancel','*')};
 return panel;
}
// Use the project's battle cue directly. No recital, song selector or
// stored voyage preference is created in the match document.
function soundtrack(){
 const track=make('audio','pvp-bgm','');
 track.preload='none';track.loop=true;track.src=DeckPvpTheme;
 const button=DeckAudio.button,state={id:null,kind:null,phase:'idle'};
 let active=false,blocked=false;
 button.id='pvp-sound';button.removeAttribute('style');
 function label(){
   button.title=DeckAudio.state.enabled?'静音':'开启声音';
   button.setAttribute('aria-label',button.title);
 }
 function sync(){
   const play=active&&DeckAudio.state.enabled&&!document.hidden&&!window.DeckDemo?.paused;
   if(!play){if(!track.paused)track.pause();return;}
   track.volume=(DeckAudio.state.speaking?.14:.39)*DeckAudio.state.volume;
   if(track.paused&&!blocked){
     track.play().catch(e=>{
       if(e.name==='AbortError')return;
       blocked=true;
       if(e.name!=='NotAllowedError')DeckAudio.state.errors.push(e.message);
     });
   }
 }
 function retry(){if(blocked){blocked=false;sync();}}
 button.onclick=()=>{DeckAudio.mute();label();blocked=false;sync();};
 label();
 for(const event of ['pointerdown','keydown'])addEventListener(event,retry,true);
 document.addEventListener('visibilitychange',sync);
 addEventListener('pagehide',()=>track.pause());
 return {state,player:{mixHidden:()=>track.pause()},update:sync,
   start(){active=true;sync();},
   stop(){active=false;sync();}};
}
// The command and tactical drawers share one space. Neither drawer
// owns the physical wheel, its held pointers, or the camera control.
function controls(steering){
 const helm=$('helm-toggle'),tactics=$('tactical-toggle'),fleet=$('fleet-view');
 const tools=make('div','pvp-tools','',$('pvp-hud'));
 tools.append(helm,fleet,DeckAudio.button);
 // Browsers often omit a click for a second finger. Recognise a deliberate
 // tap on the same command, without disturbing the wheel's pointer capture.
 const taps=new Map();
 let handled=null;
 document.addEventListener('pointerdown',e=>{
   handled=null;
   if(e.pointerType!=='touch'||e.isPrimary||!steering())return;
   const button=e.target.closest('#maneuvers button,#helm button,#pvp-tools button,#handover');
   if(!button||button.disabled)return;
   taps.set(e.pointerId,button);
 },true);
 document.addEventListener('pointerup',e=>{
   const button=taps.get(e.pointerId);taps.delete(e.pointerId);
   if(!button||!button.contains(document.elementFromPoint(e.clientX,e.clientY)))return;
   handled={button,id:e.pointerId};
   button.click();
 },true);
 document.addEventListener('pointercancel',e=>taps.delete(e.pointerId),true);
 addEventListener('blur',()=>taps.clear());
 document.addEventListener('click',e=>{
   if(handled&&e.isTrusted&&e.pointerId===handled.id&&handled.button.contains(e.target)){
     handled=null;e.preventDefault();e.stopImmediatePropagation();
   }
 },true);
 helm.setAttribute('aria-controls','helm-menu');
 helm.addEventListener('click',()=>{
   if(!$('tactical-more').hidden)tactics.click();
 },true);
 tactics.addEventListener('click',()=>{
   if(!$('helm').classList.contains('folded'))helm.click();
 },true);
 document.querySelector('[data-order=ram]').title='用船首撞击敌舰，炮组仍按当前开火指令作战';
 document.querySelector('[data-order=engage]').title='交战并自由开火，交舵后自动列舷';
 document.querySelector('[data-order=hold]').title='交舵后自动保持距离并列舷开火';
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
 const presence=DeckCrewPresence({world,sailors,sim,rescue,duel:{get state(){return side.duel.state}}});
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
   presence.draw(m.time);
   fx.draw(dt,modules,flood,m,mode);
 };
 return side;
}
// Reuse a single batch for every striped marker and the broken waterline.
// Vertices are tied to an ocean bearing, never to a camera angle.
function buoys(scene){
 const count=256,body=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.74}),count*7);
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
function create({scene,duel,music,paint,clear,paused,pause,steering}){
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
    <div class="pvp-red"><strong><b id="pvp-kind">红帆</b><svg viewBox="0 0 100 100"><path d="${DeckLivery.marks.sun[1]}"/></svg></strong><span id="pvp-ai"></span><i></i></div>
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
   <button id="pvp-pause" aria-label="暂停对战">Ⅱ</button>`);
 const panels=DeckPvpPanels.mount($('pvp-hud'),duel);
 controls(steering);
 const exit=make('dialog','pvp-confirm','<h2>退出对战？</h2><p>本局进度将丢失，原航程不受影响。</p><div class="pvp-actions"><button id="pvp-quit">退出对战</button><button id="pvp-stay">继续对战</button></div>');
 const clock=$('pvp-clock');
 let phase='ready',left=0,restarting=false;
 function change(next){phase=next;body.dataset.pvp=next;clear();}
 const link=DeckPvpMatch.create({
   seed:d.seed,onSearch:panels.wait,onStatus:panels.status,
   onMatch(game){
     if(phase!=='search')return;
     body.toggleAttribute('data-pvp-players',!!game);
     left=3;change('match');panels.match(true,!!game);
     music.start();
   },
   onLoss(reason){
     if(exit.open)exit.close();
     music.stop();
     if(phase==='live'){
       change('drop');panels.interrupt(reason);
     }else{
       change('ready');panels.match(false);panels.search(false,reason+'，请重新匹配');
     }
     body.removeAttribute('data-pvp-players');
   }
 });
 duel.pvpInput=key=>phase==='live'&&link.command(key);
 addEventListener('pagehide',()=>link.close());
 function leave(){
   link.close();music.stop();
   if(window.top!==window&&new URLSearchParams(location.search).has('embedded'))parent.postMessage('pvp:leave','*');
   else{
     const url=new URL(location.href);
     for(const key of [...url.searchParams.keys()])if(key!=='v')url.searchParams.delete(key);
     url.hash='';location.replace(url.href);
   }
 }
 function cancel(){
   if($('pvp-review')?.open)return $('pvp-review').close();
   if(exit.open)return exit.close();
   if(phase==='ready'||phase==='end'||phase==='drop')return leave();
   if(phase==='search'||phase==='match'){
     link.close();music.stop();change('ready');
     body.removeAttribute('data-pvp-players');
     panels.match(false);panels.search(false);return;
   }
   exit.showModal();$('pvp-stay').focus();clear();
 }
 $('pvp-stay').onclick=()=>exit.close();$('pvp-quit').onclick=leave;
 if(window.top===window||!new URLSearchParams(location.search).has('embedded'))$('pvp-back').textContent='返回主菜单';
 $('pvp-exit').onclick=cancel;$('pvp-back').onclick=leave;
 $('pvp-pause').onclick=()=>{pause();$('pvp-pause').blur()};
 addEventListener('message',e=>{if(e.source===parent&&e.data==='pvp:cancel')cancel()});
 addEventListener('keydown',e=>{
   // Preserve native dialog dismissal and the chart slider's arrow keys.
   if($('pvp-review')?.open)return;
   if(e.code==='Escape'&&!e.repeat&&!document.querySelector('dialog[open]')){
     e.preventDefault();e.stopImmediatePropagation();
     if(phase==='live'&&!$('tactical-more').hidden)$('tactical-toggle').click();
     else if(phase==='live'&&!$('helm').classList.contains('folded'))$('helm-toggle').click();
     else cancel();
     return;
   }
   if(phase!=='live'||link.game&&e.code==='Space'||['KeyW','KeyS','KeyB','KeyM','KeyV','KeyF','KeyE','KeyQ','Digit1','Digit2','Digit3','Digit4'].includes(e.code)||e.key==='?')e.stopImmediatePropagation();
 },true);
 function ready(){
   if(phase==='search')return cancel();
   if(phase==='end'||phase==='drop'){
     if(restarting)return;
     restarting=true;
     const url=new URL(location.href);
     const seed=Math.floor(Math.random()*4294967296);
     url.searchParams.set('seed',seed===d.seed?(seed+1)>>>0:seed);
     // A fresh document resets both ship simulations. Consume the flag
     // once, so an ordinary refresh still returns to the briefing.
     url.hash='pvp-rematch';
     location.replace(url.href);return;
   }
   if(phase!=='ready')return;
   change('search');panels.search(true);
   if(!DeckLoading.opening)link.search();
 }
 $('pvp-start').onclick=ready;
 if(location.hash==='#pvp-rematch'){
   history.replaceState(history.state,'',location.href.split('#')[0]);
   ready();
 }
 function finish(){
   if(phase==='end')return;
   if(exit.open)exit.close();
   link.close(false);music.stop();
   change('end');
   panels.finish();
 }
 function text(el,str){if(el.textContent!==str)el.textContent=str;}
 const players=[[$('pvp-own'),$('pvp-blue-pin'),player],[$('pvp-ai'),$('pvp-red-pin'),bot]];
 for(const [tag,,side] of players){
   const bar=tag.nextElementSibling;
   bar.setAttribute('role','meter');
   bar.setAttribute('aria-label',side===player?'我方浮力':'红帆浮力');
   bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');
 }
 function draw(dt,mode,raider){
   const s=player.motion.state;
   if(!d.active)return;
   ring(s,mode);bot.draw(s,mode,dt);
   raider.drawClouds(d,s,foe,bot.world.root);
   // Keep bearings readable when the two 50 m hulls pass within a few
   // pixels at this chart scale. Fan the pins out along their actual line.
   const markers=players.map(([,,side])=>{
     const m=side.motion.state;
     return {x:(m.east-arena.east)*42/arena.radius,y:(arena.north-m.north)*42/arena.radius};
   });
   const [a,b]=markers,dx=b.x-a.x,dy=b.y-a.y,span=Math.hypot(dx,dy);
   if(span>0&&span<15){
     // Move the pair together along the rim so the two bearings cannot
     // collapse onto one point when either ship reaches the boundary.
     const x=(a.x+b.x)/2,y=(a.y+b.y)/2,k=32.5/max(32.5,Math.hypot(x,y));
     a.x=x*k-dx*7.5/span;a.y=y*k-dy*7.5/span;
     b.x=x*k+dx*7.5/span;b.y=y*k+dy*7.5/span;
   }
   for(const [i,[tag,pin,side]] of players.entries()){
     const m=side.motion.state,f=side.flood,hp=DeckPvp.buoyancy(f);
     const critical=hp>0&&f.total>=DeckFlood.danger;
     text(tag,critical?'抢险中':'浮力 '+hp+'%');
     tag.parentElement.classList.toggle('critical',critical);
     const bar=tag.nextElementSibling;
     if(bar.getAttribute('aria-valuenow')!==String(hp)){
       bar.style.setProperty('--buoyancy',hp+'%');
       bar.setAttribute('aria-valuenow',hp);
     }
     const point=markers[i];
     pin.setAttribute('transform','translate('+point.x+' '+point.y+') rotate('+m.heading+') scale(.82)');
   }
   text($('pvp-range'),player.returning?'转回界内':'距边界 '+max(0,round(clearance(s)/metre))+' 米');
   if(phase==='live'||phase==='end'){
     text(clock,d.result?'VS':round(d.range)+' 米');
     const frozen=paused();text($('pvp-pause'),frozen?'▶':'Ⅱ');
     $('pvp-pause').setAttribute('aria-label',frozen?'继续对战':'暂停对战');
     // Prioritise the boundary and critical flooding over routine orders.
     const warn=$('pvp-alert'),notice=$('notice');
     const message=link.stalled?'正在等待对手恢复连接':frozen?'已暂停，可继续下令':
       player.returning?'接近浮标，舵手正在转向':clearance(s)<14*metre?(player.helm.state.engaged?'接近浮标，请转舵':'接近浮标'):
       player.flood.total>=DeckFlood.danger?'进水危急，正在抢险！':
       notice.classList.contains('show')?notice.textContent:'';
     warn.hidden=!message;text(warn,message);
   }
 }
 // The same free rectangle frames the local ship and the tactical camera.
 // On portrait screens the drawer is below the action, in landscape it
 // sits to starboard. Neither mode needs to move the steering controls.
 function bounds(w,h){
   if(phase!=='live')return panels.bounds(w,h);
   const narrow=w<510||w<700&&h>510,short=h<=510;
   const frame={left:narrow?14:short?63:88,right:narrow?14:short?63:88,
     top:short?62:94,bottom:short?100:narrow&&player.helm.state.engaged?178:120};
   const menu=!$('tactical-more').hidden?$('tactical-more'):!$('helm').classList.contains('folded')?$('helm'):null;
   if(menu){
     const rect=menu.getBoundingClientRect();
     if(narrow){
       frame.top=max(h<650?134:150,$('pvp-tools').getBoundingClientRect().bottom+4);
       frame.bottom=h-rect.top+7;
     }else{
       const radar=$('pvp-radar').getBoundingClientRect();
       frame.left=radar.right+6;
       frame.right=w-rect.left+10;
       if(rect.left<210){frame.top=radar.bottom+2;frame.left=radar.left;frame.bottom=76;}
     }
   }
   return frame;
 }
 function tick(dt){
   if(phase==='match'){
     left=max(0,left-dt);
     if(left<=1e-7){change('live');panels.live();duel.begin(link.game);}
     else panels.countdown(left);
     return false;
   }
   return phase==='live'&&!d.result;
 }
 function input(turn){
   return link.game?link.advance(turn,duel.comparison):turn;
 }
 return {draw,tick,input,finish,bounds,loaded(){if(phase==='search')link.search();},get phase(){return phase}};
}
return {launcher,rival,alignHull,soundtrack,create};
})();
