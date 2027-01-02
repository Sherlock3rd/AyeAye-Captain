/* The pre-battle flags, countdown and after-action book share the actual
   sail insignia. No cloned ships, opponents or save data live here. */
window.DeckPvpPanels=(()=>{
'use strict';
const $=id=>document.getElementById(id);
const {round,ceil,min,max}=Math;
const icon=name=>DeckIcons.icon('hud'+name);
const team=i=>i?'red':'blue';
const name=i=>i?'红帆':'蓝帆';
const casualties=s=>s.wounded+' 伤 · '+s.dead+' 亡';
function stamp(seconds){
 const t=Math.floor(seconds+1e-7);
 return [Math.floor(t/60),t%60].map(n=>String(n).padStart(2,'0')).join(':');
}
function marks(){
 return `<svg width="0" height="0" class="pvp-dies" aria-hidden="true"><defs>
   <linearGradient id="pv-gold" x2=".22" y2="1">
    <stop stop-color="#fff1ae"/><stop offset=".32" stop-color="#daa359"/><stop offset=".64" stop-color="#f7d88b"/><stop offset="1" stop-color="#955221"/>
   </linearGradient>
   <linearGradient id="pv-folds">
    <stop stop-color="#151229" stop-opacity=".46"/><stop offset=".15" stop-color="#373052" stop-opacity=".03"/>
    <stop offset=".35" stop-color="#ffffff" stop-opacity=".10"/><stop offset=".61" stop-color="#1b0921" stop-opacity=".22"/>
    <stop offset=".83" stop-color="#fffddd" stop-opacity=".06"/><stop offset="1" stop-color="#1b0921" stop-opacity=".4"/>
   </linearGradient>
   <linearGradient id="pv-blue" x1=".28" x2=".62" y2="1">
    <stop stop-color="#226ece"/><stop offset=".5" stop-color="#114b9b"/><stop offset="1" stop-color="#0b2f68"/>
   </linearGradient>
   <linearGradient id="pv-red" x1=".28" x2=".62" y2="1">
    <stop stop-color="#d24636"/><stop offset=".5" stop-color="#a82231"/><stop offset="1" stop-color="#631a24"/>
   </linearGradient>
   <path id="pv-tip" d="M0 -13 4 -4 12 0 4 4 0 13 -4 4 -12 0 -4 -4Z" fill="url(#pv-gold)"/>
   <path id="pv-cloth" d="M16 9H104V104L60 128 16 104Z"/>
   <path id="pv-flare" d="M60 32 54 11H66Z M60 94 54 116H66Z"/>
   <g id="pv-branch" fill="currentColor">
    <path d="M47 87Q9 65 23 12" stroke="currentColor" stroke-width="2" fill="none"/>
    ${[[-1,-8,-12],[-6,6,-25],[-6,20,-37],[-2,34,-52],[5,47,-69],[14,58,-82]].map(([x,y,r])=>`<path transform="translate(${x+24} ${y+21}) rotate(${r})" d="M0 12Q-10 6-8-10Q1-3 0 12M1 12Q1 0 9-5Q10 5 1 12"/>`).join('')}
    <path d="M23 15Q22 6 32 0Q31 8 23 15"/>
   </g>
   <g id="pv-wing" fill="currentColor">
    <path d="M0 0 63-1.6 102 0 63 1.6ZM41-5 79-5 93-3 78-3Z M41 5 79 5 93 3 78 3Z"/>
    <path d="M10 0 16-3 22 0 16 3ZM28 0 31-2 34 0 31 2Z"/>
   </g>
   <g id="pv-chart-rose" fill="none" stroke="currentColor">
    <circle r="217"/><circle r="208" stroke-dasharray="1 3.53786" stroke-width="6"/>
    <circle r="198" stroke-dasharray="1 16.2788" stroke-width="12"/>
    <circle r="187" stroke-opacity=".7"/>
    ${Array.from({length:8},(_,i)=>`<g transform="rotate(${i*45})">
     <path d="M-30-214Q0-227 30-214M0-222V-180"/>
     <path d="M0-228 6-208 0-181 -6-208Z" fill="#204449"/><path d="M0-228 6-208 0-181Z" fill="currentColor"/>
    </g>`).join('')}
   </g>
  </defs></svg>`;
}
function pennant(i){
 const ink=DeckLivery.marks[i?'sun':'star'][1];
 return `<svg class="pv-flag" aria-hidden="true" viewBox="0 0 120 132" fill="none">
   <use href="#pv-cloth" fill="url(#pv-${team(i)})" stroke="#321f1b" stroke-width="3"/>
   <g fill="#ffd98b" opacity=".11">
    ${[0,15,30,45,60,75,90,105,120,135,150,165].map(a=>`<use href="#pv-flare" transform="rotate(${a} 60 63) scale(.84) translate(11 12)"/>`).join('')}
   </g>
   <use href="#pv-cloth" fill="url(#pv-folds)" stroke="url(#pv-gold)" stroke-width="2.5"/>
   <path d="M21 14V100L60 121 99 100V14Z" stroke="#ffe4a4" stroke-opacity=".74"/>
   <path d="M25 18V97L60 116 95 97V18" stroke="#f5c175" stroke-dasharray="2 3" opacity=".62"/>
   <circle cx="60" cy="62" r="31" stroke="#ffe2a8" opacity=".44" stroke-dasharray="1 3.05" stroke-width="2.5"/>
   <g fill-rule="evenodd" transform="translate(32 34) scale(.56)">
    <path d="${ink}" fill="#260e10" opacity=".64" transform="translate(0 4)"/>
    <path d="${ink}" fill="#fff1c4" stroke="#ffda80" stroke-width=".8"/>
   </g>
   <use href="#pv-tip" transform="translate(60 104) scale(.47)"/>
   <path d="M7 7H113" stroke="#482d1b" stroke-width="9"/><path d="M7 6H113" stroke="#cc8f4a" stroke-width="5"/>
   <path d="M7 5H113" stroke="#ffeaab" stroke-width="2"/>
   <g fill="url(#pv-gold)" stroke="#674125" stroke-width=".7">
    <circle cx="7" cy="6.5" r="6"/><circle cx="113" cy="6.5" r="6"/>
    <path d="M23 2H32V15H23ZM88 2H97V15H88Z"/>
   </g>
  </svg>`;
}
function fillet(content){
 return `<span class="pv-fillet"><svg viewBox="0 -7 102 14" aria-hidden="true"><use href="#pv-wing"/></svg>${content}<svg viewBox="0 -7 102 14" aria-hidden="true"><use href="#pv-wing"/></svg></span>`;
}
function sides(center,compact=false){
 const flag=i=>`<div class="pv-side pvp-${team(i)}">${pennant(i)}<strong>${i?'对手 · 红帆':'我方 · 蓝帆'}</strong></div>`;
 return `<div class="pv-duo${compact?' pv-mini':''}">${flag(0)}${center}${flag(1)}</div>`;
}
function layout(){
 const leaf=`<svg class="pv-laurel" viewBox="0 0 55 94" aria-hidden="true"><use href="#pv-branch"/></svg>`;
 const corners=['','scale(-1 1) translate(-80 0)','scale(1 -1) translate(0 -80)','scale(-1 -1) translate(-80 -80)'];
 return marks()+`<section id="pvp-sheet" aria-labelledby="pvp-heading">
   <div class="pv-spread">
    <div id="pvp-stage">
     <div id="pvp-sight"><svg class="pv-halo" viewBox="-230 -230 460 460" aria-hidden="true"><use href="#pv-chart-rose"/></svg>
      <div id="pvp-lost" hidden>${icon('Wreck')}<strong>双舰沉没</strong></div>
     </div>
     <div id="pvp-keel">${fillet('<b>NEMESIS</b>')}<span>三桅战舰</span></div>
    </div>
    <section id="pvp-card">
     <div class="pv-face">
      <div class="pv-rim" aria-hidden="true">${corners.map(a=>`<svg viewBox="0 0 80 80"><g transform="${a}" fill="none" stroke="url(#pv-gold)">
       <path d="M4 68V20L20 4H78M4 48 9 40V22L22 9H40L48 4" stroke-width="1.5"/>
       <path d="M14 41V24L24 14H41L24 17Z" fill="url(#pv-gold)"/>
       <use href="#pv-tip" transform="translate(23 23) rotate(45) scale(.64)"/>
      </g></svg>`).join('')}</div>
      <div class="pv-heading-group">
       <div id="pvp-kicker">${fillet('<b>1 V 1</b>')}</div>
       <div class="pv-heading">${leaf}<h1 id="pvp-heading" tabindex="-1">海上对决</h1>${leaf}</div>
       <p id="pvp-reason">峡谷海域 · 击沉对手获胜</p>
      </div>
      ${sides('<div class="pv-versus"><b>VS</b></div>')}
      <div id="pvp-orders-help">
       <div>${icon('Helm')}<span><b>船长掌舵</b>${matchMedia('(pointer:coarse)').matches?'按住左右舵转向':'按住 A / D 转向'}</span></div>
       <div>${icon('Cannon')}<span><b>侧舷开炮</b>船首可直接冲撞</span></div>
      </div>
      <div id="pvp-queue-info">
       <div id="pvp-search-bar" role="progressbar" aria-label="等待对手" aria-valuemin="0" aria-valuemax="30" hidden><i></i></div>
       <span>优先匹配玩家，30 秒无人应战则匹配 AI</span>
      </div>
      <div id="pvp-tally" hidden></div>
      <button id="pvp-track" aria-haspopup="dialog" hidden>${icon('Map')}航迹回放</button>
      <div class="pvp-actions">
       <button id="pvp-back" hidden>返回航程</button>
       <button id="pvp-learn" aria-haspopup="dialog" aria-controls="pvp-lesson">${icon('Log')}战斗教学</button>
       <button id="pvp-start">${icon('Blades')}<span>匹配对手</span></button>
      </div>
     </div>
    </section>
   </div>
  </section>
  <div id="pvp-countdown" role="status" tabindex="-1" hidden>
   ${sides(`<div id="pvp-dial"><svg viewBox="-50 -50 100 100" aria-hidden="true">
    <circle r="48" fill="#081f2f" stroke="#a26c33" stroke-width="2"/>
    <circle r="44" stroke="#84684a" fill="none" stroke-width="3"/>
    <circle id="pvp-dial-hand" r="44" transform="rotate(-90)" fill="none" stroke="#ffda88" pathLength="100" stroke-dasharray="100" stroke-width="4"/>
    <circle r="37" fill="none" stroke="#edc684" stroke-dasharray="1 2.875" stroke-width="3"/>
   </svg><b>3</b></div>`,true)}
   <span id="pvp-signal"></span>
  </div>`;
}
function mount(hud,duel){
 hud.insertAdjacentHTML('beforeend',layout());
 const sheet=$('pvp-sheet'),count=$('pvp-countdown'),start=$('pvp-start');
 const exit=$('pvp-exit'),label=exit.querySelector('span');
 const announce=count.querySelector('b'),range=round(duel.state.range);
 const queue=$('pvp-queue-info'),bar=$('pvp-search-bar');
 const online=window.DeckPvpCloud?.enabled(location);
 if(online){
   const privacy=document.createElement('small');
   privacy.textContent='PeerJS 直连，双方可能互见 IP 地址';
   queue.append(privacy);
 }
 function status(text){$('pvp-reason').textContent=text;}
 const versus=sheet.querySelector('.pv-versus');
 const playerLabel=label=>hud.querySelectorAll('.pv-side.pvp-red strong').forEach(el=>el.textContent=label);
 function search(active,reason){
   $('pvp-heading').textContent=active?'正在匹配':'海上对决';
   const waiting=online?'正在寻找其他玩家':location.pathname==='/pvp-room.html'?'等待房间内的另一位船长':'等待同一浏览器中的另一位船长';
   status(reason||(active?waiting:'峡谷海域 · 击沉对手获胜'));
   playerLabel(active?'等待对手':'对手 · 红帆');
   versus.innerHTML=active?'<b id="pvp-wait">00:00</b>':'<b>VS</b>';
   bar.hidden=!active;
   start.querySelector('span').textContent=active?'取消匹配':'匹配对手';
   if(active)wait(0);
 }
 function wait(seconds){
   const clock=$('pvp-wait');
   if(!clock)return;
   const label=stamp(seconds);
   if(clock.textContent!==label)clock.textContent=label;
   bar.style.setProperty('--waiting',Math.min(100,seconds/30*100)+'%');
   bar.setAttribute('aria-valuenow',Math.floor(seconds));
 }
 function countdown(left){
   const num=String(max(1,ceil(left-1e-7)));
   if(announce.textContent!==num)announce.textContent=num;
   $('pvp-dial-hand').style.strokeDashoffset=String(100*(1-left/3));
 }
 function match(active,human){
   sheet.hidden=active;count.hidden=!active;
   exit.setAttribute('aria-label',active?'取消匹配':'退出对战');
   label.textContent=active?'取消':'返回';
   if(active){
     const kind=human?'红帆 · 玩家':'红帆 · AI';
     playerLabel(kind);$('pvp-kind').textContent=kind;
     $('pvp-signal').textContent=(human?'匹配成功':'AI 应战')+' · 对向接敌 '+range+' 米';
     countdown(3);
     count.focus({preventScroll:true});
   }else start.focus({preventScroll:true});
 }
 function interrupt(reason){
   sheet.hidden=false;count.hidden=true;queue.hidden=true;
   $('pvp-heading').textContent='对战中断';
   $('pvp-reason').textContent=reason+'，本局不计胜负';
   $('pvp-back').hidden=false;$('pvp-orders-help').hidden=true;
   versus.innerHTML='<b>VS</b>';
   start.querySelector('span').textContent='重新匹配';
 }
 function live(){
   count.hidden=true;label.textContent='返回';exit.setAttribute('aria-label','退出对战');
   if(document.activeElement===exit)exit.blur();
 }
 function finish(){
   const {result}=duel.state,draw=result==='draw',win=result==='sunk';
   const {ships,time}=duel.log.frames.at(-1);
   sheet.dataset.result=result;
   sheet.hidden=false;queue.hidden=true;
   const heading=$('pvp-heading');
   heading.textContent=draw?'平局':win?'胜利':'战败';
   $('pvp-reason').textContent=draw?'双方同时下沉':win?'红帆确认下沉':'蓝帆确认下沉';
   $('pvp-kicker').innerHTML=fillet('<b>战 报</b>');
   sheet.querySelector('.pv-versus').innerHTML='<span>对战时长</span><b>'+stamp(time)+'</b>';
   sheet.querySelectorAll('.pv-side').forEach((el,i)=>{
     el.classList.toggle('pv-down',!ships[i].hp);
   });
   $('pvp-orders-help').hidden=true;
   $('pvp-lost').hidden=!draw;
   if(!draw)$('pvp-keel').lastElementChild.textContent=(win?'蓝帆':'红帆')+' · 胜方战舰';
   const tally=$('pvp-tally');
   const rows=[
     ['剩余浮力',s=>s.hp+'%',s=>s.hp],
     ['命中 / 发射',s=>s.hits+' / '+s.fired],
     ['命中率',s=>s.fired?round(100*s.hits/s.fired)+'%':'—'],
     ['有效撞击',s=>s.rams],
     ['船员伤亡',casualties],
     ['剩余木材',s=>s.timber]
   ];
   tally.innerHTML=rows.map(([title,value,bar])=>{
     const cell=i=>`<b class="pvp-${team(i)}">${value(ships[i])}${bar?'<i style="--fill:'+bar(ships[i])+'%"></i>':''}</b>`;
     return `<div>${cell(0)}<span>${title}</span>${cell(1)}</div>`;
   }).join('');
   tally.hidden=false;
   const track=$('pvp-track');
   track.hidden=false;track.onclick=()=>review(hud,duel.log);
   $('pvp-back').hidden=false;
   start.querySelector('span').textContent='再战一局';
   heading.focus({preventScroll:true});
 }
 // Base the in-world camera on the same cutout that holds the insignia.
 // It follows notch insets, orientation and text sizes without a second
 // set of JS breakpoints for all the panel shapes.
 function bounds(w,h){
   if(!count.hidden){
     const top=$('pvp-exit').getBoundingClientRect().bottom;
     return {left:18,right:18,top:top+4,bottom:h-count.getBoundingClientRect().top+8};
   }
   const r=$('pvp-sight').getBoundingClientRect();
   const x=r.width*.04,y=r.height*.035;
   return {left:r.left+x,right:w-r.right+x,top:r.top+y,bottom:h-r.bottom+y};
 }
 return {search,wait,status,match,countdown,live,finish,bounds,interrupt};
}
// The chart interpolates positions only. Counters and the last point of
// buoyancy always come from an already reached entry of the battle log.
function review(hud,{frames,events}){
 const dialog=document.createElement('dialog'),last=frames.at(-1),duration=last.time;
 const radius=DeckPvp.arena.radius/DeckTactics.metre;
 const extent=frames.reduce((r,{ships})=>max(r,...ships.map(p=>Math.hypot(p.x,p.y))),155);
 const scale=193/min(radius,extent+25);
 const x=s=>s.x*scale,y=s=>s.y*scale;
 const points=last.ships.map((s,i)=>frames.map(f=>x(f.ships[i]).toFixed(2)+','+y(f.ships[i]).toFixed(2)));
 const limits=round(duration*1000);
 const jumps=[{time:0,title:'开战'},...events.map(e=>({time:e.time,title:name(e.side)+(e.stat==='hits'?'首次命中':'首次撞击')})),{time:duration,title:'确认下沉'}];
 const vessel=i=>`<g class="pvp-${team(i)}">
  <polyline points="${points[i].join(' ')}" stroke="var(--team)" opacity=".28" stroke-width="2" stroke-dasharray="3 4"/>
  <polyline id="pv-wake-${i}" stroke="var(--team)" stroke-linejoin="round" stroke-width="3"/>
  <circle cx="${x(frames[0].ships[i])}" cy="${y(frames[0].ships[i])}" r="5" stroke="var(--team)" fill="#0c2a35" stroke-width="2"/>
 </g>`;
 const marker=i=>`<line id="pv-lead-${i}" class="pvp-${team(i)}" stroke="var(--team)" stroke-width="2"/>
   <g id="pv-cursor-${i}" class="pvp-${team(i)}" stroke-linejoin="round">
    <path d="M0-13 8 9 0 5 -8 9Z" stroke="#021828" stroke-width="5"/>
    <path d="M0-13 8 9 0 5 -8 9Z" stroke="#fff6d7" stroke-width="1.5" fill="var(--team)"/>
    <path d="M0-9 0 3 -5 6Z" fill="#082533" opacity=".45"/>
   </g>`;
 const card=i=>`<div class="pvp-${team(i)}">${pennant(i)}<b>${name(i)}</b><span id="pv-water-${i}"></span>
  <small id="pv-hit-${i}"></small><small id="pv-loss-${i}"></small></div>`;
 dialog.id='pvp-review';
 dialog.setAttribute('aria-labelledby','pv-review-title');
 dialog.innerHTML=`<div class="pv-book">
  <div class="pv-book-head"><h2 id="pv-review-title">${icon('Map')}航迹回放</h2><button id="pv-close">返回战报</button></div>
  <div class="pv-cartography">
   <div class="pv-map"><svg viewBox="-233 -254 466 487" fill="none" role="img" aria-label="北朝上的双舰航迹图">
     <defs>
      <clipPath id="pv-round"><circle r="204"/></clipPath>
      <pattern id="pv-grid" patternUnits="userSpaceOnUse" width="${scale*50}" height="${scale*50}">
       <path d="M0 ${scale*50} V0H${scale*50}" stroke="#8bd1cb" stroke-width="1" opacity=".29"/>
      </pattern>
     </defs>
     <use href="#pv-chart-rose" color="#dcb878" opacity=".83"/>
     <g clip-path="url(#pv-round)">
      <circle r="204" fill="#0b3443"/><circle r="204" fill="url(#pv-grid)"/>
      <path d="M0 -204V204M-204 0H204M-145 -145 145 145M-145 145 145-145" stroke="#bbd7b0" opacity=".19"/>
      <circle r="${radius*scale}" stroke="#e6b966" stroke-width="2.5" stroke-dasharray="5 4"/>
      ${vessel(0)}${vessel(1)}
     </g>
     ${marker(0)}${marker(1)}
     <text x="0" y="-232" fill="#ffda88" font-family="Georgia,serif" font-size="22" text-anchor="middle">N</text>
   </svg></div>
   <div class="pv-inspector">
    <div class="pv-twins">${card(0)}<span><small>船距</small><b id="pv-separation"></b></span>${card(1)}</div>
    <div class="pv-seek"><button id="pv-play">播放</button>
     <div>
      <div class="pv-stamps"><output id="pv-pos" for="pv-slider"></output><span>${stamp(duration)}</span></div>
      <input type="range" id="pv-slider" min="0" max="${limits}" value="0" step="1" aria-label="回放进度">
     </div>
    </div>
    <div class="pv-events">${jumps.map((j,i)=>`<button data-step="${i}"><time>${stamp(j.time)}</time>${j.title}</button>`).join('')}</div>
   </div>
  </div>
 </div>`;
 hud.append(dialog);
 const slider=$('pv-slider'),play=$('pv-play'),pos=$('pv-pos'),meters=$('pv-separation');
 const teams=last.ships.map((s,i)=>({wake:$('pv-wake-'+i),lead:$('pv-lead-'+i),cursor:$('pv-cursor-'+i),
   hp:$('pv-water-'+i),hits:$('pv-hit-'+i),loss:$('pv-loss-'+i)}));
 const links=Array.from(dialog.querySelectorAll('[data-step]'));
 let playing=false,request,prev,t=0,index=0;
 function seek(next){
   t=min(duration,max(0,next));
   if(t*1000>=limits)t=duration;
   while(index>0&&frames[index].time>t)index--;
   while(index+1<frames.length&&frames[index+1].time<=t)index++;
   const a=frames[index],b=frames[index+1]||a;
   const f=a===b?0:(t-a.time)/(b.time-a.time);
   const [blue,red]=teams.map(({wake,hp,hits,loss},i)=>{
     const from=a.ships[i],to=b.ships[i];
     const px=x(from)+(x(to)-x(from))*f,py=y(from)+(y(to)-y(from))*f;
     const ang=from.heading+((to.heading-from.heading+540)%360-180)*f;
     wake.setAttribute('points',points[i].slice(0,index+1).join(' ')+' '+px+','+py);
     hp.textContent=from.hp?'浮力 '+from.hp+'%':'已下沉';
     hits.textContent='命中 '+from.hits+' 发';
     loss.textContent=casualties(from);
     return {x:px,y:py,ang};
   });
   // Preserve each path's true endpoint. Only separate the arrowheads
   // when both hulls occupy the same few pixels on this chart.
   const dx=red.x-blue.x,dy=red.y-blue.y,d=Math.hypot(dx,dy);
   const pad=max(0,(29-d)/2);
   for(const [i,p] of [blue,red].entries()){
     const {cursor,lead}=teams[i],sign=i?1:-1;
     const px=p.x+sign*pad*(d?dx/d:1),py=p.y+sign*pad*(d?dy/d:0);
     cursor.setAttribute('transform','translate('+px+' '+py+') rotate('+p.ang+')');
     lead.setAttribute('x1',p.x);lead.setAttribute('y1',p.y);
     lead.setAttribute('x2',px);lead.setAttribute('y2',py);
   }
   meters.textContent=round(d/scale)+' 米';
   slider.value=round(t*1000);pos.value=stamp(t);
   slider.setAttribute('aria-valuetext',stamp(t)+' / '+stamp(duration));
   links.forEach((el,i)=>el.classList.toggle('pv-here',t>=jumps[i].time&&(i===links.length-1||t<jumps[i+1].time)));
 }
 function frame(now){
   if(!playing||!dialog.open)return;
   if(!document.hidden)seek(t+min(.2,(now-prev)/1000)*max(1,duration/16));
   prev=now;
   if(t>=duration)toggle(false);
   else request=requestAnimationFrame(frame);
 }
 function toggle(run){
   cancelAnimationFrame(request);playing=run;
   if(run){
     if(t>=duration)seek(0);
     prev=performance.now();request=requestAnimationFrame(frame);
   }
   play.textContent=playing?'暂停':t>=duration?'重放':'播放';
 }
 play.onclick=()=>toggle(!playing);
 slider.oninput=()=>{seek(Number(slider.value)/1000);toggle(false)};
 slider.onkeydown=e=>{
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
     e.preventDefault();seek(t+(e.key==='ArrowLeft'?-1:1));toggle(false);
   }
 };
 links.forEach((el,i)=>el.onclick=()=>{seek(jumps[i].time);toggle(false);});
 $('pv-close').onclick=()=>dialog.close();
 dialog.onclose=()=>{toggle(false);dialog.remove();$('pvp-track').focus({preventScroll:true});};
 dialog.showModal();
 seek(0);toggle(!matchMedia('(prefers-reduced-motion: reduce)').matches);
}
return {mount};
})();
