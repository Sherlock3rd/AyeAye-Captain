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
const compactControls=matchMedia('(max-width:899px),(max-height:510px),(pointer:coarse) and (max-height:600px)');
// Only the helm menu folds. Fire controls stay on the command bar.
function controls(){
 const helm=$('helm-toggle'),fleet=$('fleet-view');
 const tools=make('div','pvp-tools','',$('pvp-hud'));
 tools.append(helm,fleet,DeckAudio.button);
 helm.setAttribute('aria-controls','helm-menu');
 const mode=$('tactical-toggle');
 mode.removeAttribute('aria-expanded');
 mode.removeAttribute('aria-controls');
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
 side.sailors=sailors;
 const impactDraw=DeckImpactView.create(scene,world,sailors,observer);
 const grips=[6,7].map(id=>DeckWheel.create(world,sailors[id],id));
 const presence=DeckCrewPresence({world,sailors,sim,rescue,duel:{get state(){return side.duel.state}}});
 for(const level of world.levels.slice(1)){
   level.cargo.visible=false;
   if(level.stairs)level.stairs.visible=false;
   for(const wall of level.walls)wall.mesh.visible=false;
 }
 DeckPaint.bind(world.root)(red);
 const pivot=new T.Vector3(310,-50,0),fx=DeckFloodFX.create(scene,world),rudder=DeckPhysics.create();
 side.align=(s,render=false)=>{
   const p=local(s,motion.state),m=motion.state;
   anchor.position.set(310+p.x,0,p.z);anchor.rotation.y=(s.heading-m.heading)*rad;
   const pose=flooding.pose(m);
   alignHull(world.root,render?DeckImpact.rock(pose,m.ramPulse):pose,pivot);
 };
 side.draw=(s,mode,dt)=>{
   anchor.visible=mode==='ship'&&!flood.sunk;
   const m=motion.state;
   flooding.syncSurface(m);side.align(s,true);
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
     actor.root.rotation.set(0,walking?Math.atan2(c.dx,c.dz):c.dir*.52,0);
     actor.parts.legL.rotation.x=actor.parts.armR.rotation.x=swing;
     actor.parts.legR.rotation.x=actor.parts.armL.rotation.x=-swing;
     actor.parts.body.position.y=walking?abs(sin(t))*.72:0;
     actor.shadow.floor=actor.root.position.y;actor.shadow.mesh.visible=!c.climbing;
     if(actor.officer){
       DeckOfficers.tick(actor,false,dt);actor.officer.display(m.time,false);
     }
     if(job?.working)DeckPoses.emergency(actor,i,c,job,m.time,damage.state);
   }
   tools.draw(m.time,sim.crew,tasks,modules,wind.state,mode);
   duty.draw(m.time,sim.crew,tasks,orders.state,m,side.duel.state.fullSpeed);
   presence.draw(m.time);
   for(const [i,grip] of grips.entries())grip.draw(m.time,sim.crew[6+i],helm.state);
   const call=side.captainCall,age=call&&side.duel.state.elapsed-call.at;
   if(call&&age<1.6&&!flood.sinking&&helm.state.owner!==6&&!tasks[6]?.injured){
     const captain=sailors[6];
     captain.root.rotation.y=PI/2;
     captain.parts.armR.rotation.x=-1.65*sin(PI*age/1.6);
   }
   for(const [i,actor] of sailors.entries())if(actor.root.visible&&actor.officer){
     const c=sim.crew[i],walking=c.moving&&!tasks[i]?.injured;
     actor.officer.finish({walking,climbing:c.climbing,stairs:walking&&c.climbing?DeckOfficers.flight(c):null});
   }
   impactDraw(m,side.duel.state,sim.crew,tasks,anchor.visible);
   fx.draw(dt,modules,flood,m,mode);
 };
 return side;
}
function create({scene,camera,duel,music,paint,clear,paused,pause}){
 const [player,bot]=duel.seats,d=duel.state,foe=bot.duel.state;
 const ring=DeckPvpCanyon(scene,camera),lines=DeckPvpCalls(duel),body=document.body;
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
     <defs>
      <radialGradient id="pv-depth"><stop stop-color="#125569"/><stop offset=".8" stop-color="#083446"/><stop offset="1" stop-color="#268282"/></radialGradient>
      <path id="pv-rock" d="M-18 -45 L-12 -46 -6 -49 -1 -47 4 -49 10 -46 16 -46 14 -40 7 -41 3 -39 -4 -42 -8 -39 -16 -39Z" fill="#b87547" stroke="#f8c378" stroke-width=".85"/>
     </defs>
     <circle r="47" fill="url(#pv-depth)" stroke="#584442" stroke-width="4"/>
     ${Array.from({length:8},(_,i)=>'<use href="#pv-rock" transform="rotate('+i*45+')"/>').join('')}
     <circle r="39" fill="none" stroke="#fff2bb" stroke-width=".9" stroke-dasharray="3 3"/>
     <path id="pvp-edge" d="M-17 -36 Q0 -45 17 -36" stroke="#ff7349" stroke-width="5" fill="none" opacity="0"/>
     <text x="0" y="-31" fill="#fff6de" font-size="8" text-anchor="middle">北</text>
     <circle r="24" stroke="#c8efed55" fill="none"/><path d="M-45 0H45M0 -45V45" stroke="#b9fff42b"/>
      <g id="pvp-wind-pin" fill="#fff6c2" stroke="#063948" stroke-width="1" stroke-linejoin="round"><path d="M-6 -43H6L0 -31Z"/><path d="M-3 -30L0 -26 3 -30" fill="none" stroke="#fff6c2" stroke-width="1.6"/></g>
     <path id="pvp-blue-pin" d="M0 -8L5 6 0 4-5 6Z" fill="#27bbff" stroke="#e3ffff" stroke-width="1.5"/>
     <path id="pvp-red-pin" d="M0 -8L5 6 0 4-5 6Z" fill="#ff5735" stroke="#ffeed5" stroke-width="1.5"/>
    </svg><span id="pvp-range"></span>
    <div id="pvp-weather"><b id="pvp-wind"></b><small id="pvp-sea"></small></div>
   </div>
   <div id="pvp-alert" role="status" hidden></div>
   <button id="pvp-pause" aria-label="暂停对战">Ⅱ</button>`);
 const sailTags=[make('span','pvp-self-tag','我方',$('pvp-hud')),make('span','pvp-foe-tag','红帆',$('pvp-hud'))];
 const target=new T.Vector3();
 function markShips(){
   const active=phase==='live'&&body.hasAttribute('data-fleet')&&(camera.right-camera.left)>innerWidth*6;
   for(const [i,tag] of sailTags.entries()){
     if(!active){tag.hidden=true;continue}
     const pos=local(player.motion.state,duel.seats[i].motion.state);
     target.set(310+pos.x,20,pos.z).project(camera);
     const x=round((1+target.x)*innerWidth/2),y=round((1-target.y)*innerHeight/2);
     tag.hidden=x<18||x>innerWidth-18||y<35||y>innerHeight-15;
     if(!tag.hidden)tag.style.transform='translate('+x+'px,'+y+'px) translate(-50%,calc(-100% - 10px))';
   }
 }
 const panels=DeckPvpPanels.mount($('pvp-hud'),duel);
 controls();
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
     if(phase==='live'&&!$('helm').classList.contains('folded'))$('helm-toggle').click();
     else cancel();
     return;
   }
   if(phase!=='live'||link.game&&e.code==='Space'||['KeyG','KeyW','KeyS','KeyB','KeyM','KeyV','KeyF','KeyE','KeyQ','Digit1','Digit2','Digit3','Digit4'].includes(e.code)||e.key==='?')e.stopImmediatePropagation();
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
   raider.drawClouds(d,s,foe,bot.world.root,bot.sailors);
   // Keep bearings readable when the two 50 m hulls pass within a few
   // pixels at this chart scale. Fan the pins out along their actual line.
   const markers=players.map(([,,side])=>{
     const m=side.motion.state;
     return {x:(m.east-arena.east)*37/arena.radius,y:(arena.north-m.north)*37/arena.radius};
   });
   const [a,b]=markers,dx=b.x-a.x,dy=b.y-a.y,span=Math.hypot(dx,dy);
   if(span>0&&span<15){
     // Move the pair together along the rim so the two bearings cannot
     // collapse onto one point when either ship reaches the boundary.
     const x=(a.x+b.x)/2,y=(a.y+b.y)/2,k=30/max(30,Math.hypot(x,y));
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
   const gap=max(0,round(clearance(s)/metre)),near=gap<160;
   const home=DeckTactics.bearing(arena.north-s.north,arena.east-s.east);
   const turn=DeckWind.delta(home,s.heading),outward=abs(turn)>78;
   const wind=player.wind.state,sky=duel.weather;
   const from=['北','东北','东','东南','南','西南','西','西北'][round(wind.world/45)%8];
   $('pvp-edge').setAttribute('opacity',near?'1':'0');
   $('pvp-edge').setAttribute('transform','rotate('+(home+180)+')');
   $('pvp-wind-pin').setAttribute('transform','rotate('+wind.world+')');
   $('pvp-radar').classList.toggle('near',near);
   text($('pvp-range'),'距界 '+gap+' 米');
   text($('pvp-wind'),from+'风 '+round(wind.knots)+'节');
   text($('pvp-sea'),sky.name+' · '+sky.waves);
   $('pvp-weather').title=round(wind.world)%360+'° 来风 · '+DeckWind.bearingName(wind.bearing)+' · 船帆推进 '+round(wind.drive*100)+'%';
   if(phase==='live'||phase==='end'){
     text(clock,d.result?'VS':round(d.range)+' 米');
     const frozen=paused();text($('pvp-pause'),frozen?'▶':'Ⅱ');
     $('pvp-pause').setAttribute('aria-label',frozen?'继续对战':'暂停对战');
     // Prioritise the boundary and critical flooding over routine orders.
     const warn=$('pvp-alert'),notice=$('notice');
     const message=link.stalled?'正在等待对手恢复连接':frozen?'已暂停，可继续下令':
       player.flood.total>=DeckFlood.danger?'进水危急，正在抢险！':
       near&&outward?(gap<2?'已到崖边':'前方峭壁')+' · 向'+(turn<0?'左':'右')+'转舵':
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
     top:short?62:94,bottom:short?124:narrow&&player.helm.state.engaged?216:147};
   if(compactControls.matches){
     // Reclaim the space above the single firing row, including inset phones.
     frame.top=$('pvp-score').getBoundingClientRect().bottom+9;
     frame.bottom=h-$('maneuvers').getBoundingClientRect().top+7;
   }
   if(body.hasAttribute('data-fleet')&&d.range>260){
     frame.left=narrow?38:short?108:137;
     frame.right=narrow?38:short?82:108;
     frame.top+=22;
   }
   const menu=!$('helm').classList.contains('folded')?$('helm'):null;
   if(menu){
     const rect=menu.getBoundingClientRect();
     if(narrow){
       frame.top=max(h<650?134:150,$('pvp-tools').getBoundingClientRect().bottom+4);
       frame.bottom=h-rect.top+7;
     }else{
       const radar=$('pvp-radar').getBoundingClientRect();
       frame.left=radar.right+20;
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
 return {markShips,lines:actors=>sailTags[0].hidden?lines(actors):[],draw,tick,input,finish,bounds,loaded(){if(phase==='search')link.search();},get phase(){return phase}};
}
return {launcher,rival,alignHull,soundtrack,create,compactControls};
})();
