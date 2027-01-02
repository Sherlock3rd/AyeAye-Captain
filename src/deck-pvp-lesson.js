/* The briefing runs before matchmaking. Only the page and its clock change
   while practicing, never an order, a battle RNG stream or a voyage save. */
window.DeckPvpLesson=(()=>{
'use strict';
const seen='ayeaye-pvp-lesson-v1';
const pad=n=>String(n).padStart(2,'0');
function chapters(touch){
 const {labels,rushDuration,rushCooldown,musketRange}=DeckOrders;
 const {fullSpeed,woundLimit}=DeckPvp;
 const {guns}=DeckDuel;
 const rounds=['solid','fireball','chain'].map((id,i)=>[id,labels[id],'UIO'[i]]);
 const skills=[['rush',labels.rush,'T'],['fullSpeed',labels.fullSpeed,'Y']];
 const range=id=>'射程 '+guns[id].range+' 米';
 const timing=(life,cool)=>'持续 '+life+' 秒 · 冷却 '+cool+' 秒';
 return [
  {id:'auto',group:'开火方式',title:labels.autoFire,tag:'默认模式 · 你指挥蓝帆',icon:'Cannon',
   text:(touch?'按住左舵或右舵':'按住 A 或 D 键')+'转向。让船侧对准红帆，图中金色扇区就是射界。',
   tip:'开火键显示「自动」时，炮手会自动选舷。炮弹装好、目标进入射程就会开火。',
   controls:[['manual',labels.autoFire,'K'],['fire','自动','J']]},
  {id:'manual',group:'开火方式',title:labels.silent,tag:'普通开火',icon:'Cannon',
   text:'点「自由开火」切到听令。等敌船露出侧舷，点最右边的「开火」齐射。',
   tip:'只有射界内装好的炮会发射。再点一次「听令开火」就能恢复自动。',
   controls:[['auto',labels.silent,'K'],['fire','开火','J']]},
  {id:'solid',group:'换弹时机',title:labels.solid,tag:range('solid'),icon:'Cannon',
   text:'敌船横过来时，用实心弹打穿水线附近的船板，让海水灌进船舱。',
   tip:'开局先用它。敌舰忙着堵漏时，继续齐射，扩大破口。换弹后需要重新装填。',
   controls:rounds},
  {id:'fireball',group:'换弹时机',title:labels.fireball,tag:range('fireball'),icon:'Fireball',
   text:'敌人正忙着抢修？用燃烧弹点着甲板，火势会蔓延，逼船员分头灭火。',
   tip:'也能打侧舷。穿甲稍弱，击穿后能引燃舱内。',
   controls:rounds},
  {id:'chain',group:'换弹时机',title:labels.chain,tag:range('chain'),icon:'Chain',
   text:'敌船想逃，或正加速冲撞时，换链弹打断船桅，拖慢它的速度。',
   tip:'断桅后，后续炮击更容易命中。换回实心弹追打船身。',
   controls:rounds},
  {id:'rush',group:'船长技能',title:labels.rush,tag:timing(rushDuration,rushCooldown),icon:'Crew',
   text:'多处破洞、积水上涨时点「高速维修」。全员跑得更快，补洞和舀水也更快。',
   tip:'自由开火时，进水达到危险值且技能已就绪，会自动发动。听令时要自己点。',
   controls:skills},
  {id:'fullSpeed',group:'船长技能',title:labels.fullSpeed,tag:timing(fullSpeed.duration,fullSpeed.cooldown),icon:'Helm',
   text:'对准敌舰再点「全速航行」，加速冲撞，船体防御也会暂时提高。',
   tip:'仅限竞技场。也可以留着脱身，先转向空旷海面，再加速甩开对方。',
   controls:skills},
  {id:'withdraw',group:'船员生存',title:'伤员多，拉开距离',tag:'留意「健康」人数',icon:'Crew',
   text:'拉到 '+musketRange+' 米外避开火枪，给船医时间救人。仍要避开侧舷炮火。',
   tip:'同一名船员本局第 '+woundLimit+' 次重伤会阵亡。救治后次数保留，下局清零。',
   controls:[['withdraw',labels.fullSpeed,'Y']]}
 ];
}
function mount(hud){
 const touch=matchMedia('(pointer:coarse)').matches,pages=chapters(touch);
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const last=pages.length-1,learn=hud.querySelector('#pvp-learn');
 const box=document.createElement('dialog');
 box.id='pvp-lesson';box.setAttribute('aria-labelledby','lesson-heading');
 box.innerHTML=`
  <div class="lesson-header">${DeckIcons.icon('hudLog')}<b>战斗教学</b><span id="lesson-group"></span>
   <button type="button" id="lesson-close">跳过教学</button></div>
  <div class="lesson-body">
   <div class="lesson-stage">
    <canvas aria-hidden="true"></canvas>
    <div class="lesson-caption">
     <button id="lesson-play" type="button"></button>
     <strong id="lesson-status"></strong><i></i>
    </div>
   </div>
   <section>
    <div aria-live="polite" aria-atomic="true">
     <h2 id="lesson-heading"></h2>
     <div id="lesson-tag"></div>
     <p id="lesson-text"></p>
     <p id="lesson-tip"></p>
    </div>
    <div class="lesson-practice"><span>试一试</span>
     <div id="lesson-controls"></div>
    </div>
   </section>
  </div>
  <footer>
   <button id="lesson-prev" type="button">上一页</button>
   <div class="lesson-pages"><span id="lesson-count"></span><div aria-hidden="true">${pages.map(()=>'<i></i>').join('')}</div></div>
   <button id="lesson-next" type="button" autofocus></button>
  </footer>`;
 hud.append(box);
 const $=id=>box.querySelector('#lesson-'+id);
 const stage=box.querySelector('canvas'),art=new Image();
 const player=DeckPvpDrill.create(stage,art),play=$('play'),controls=$('controls');
 const dots=[...box.querySelectorAll('.lesson-pages i')],progress=box.querySelector('.lesson-caption i');
 let index=0,paused=false,frame=0,previous=0,time=0;
 function render(){
   const id=pages[index].id,t=time/player.duration;
   const status=player.draw(id,t);
   if(id==='manual')controls.querySelector('[data-action=fire]').classList.toggle('firing',t>=.32&&t<.55);
   if($('status').textContent!==status)$('status').textContent=status;
   progress.style.transform='scaleX('+time/player.duration+')';
 }
 function animate(now){
   if(!previous)previous=now;
   const dt=now-previous;
   if(dt>=32){
     time=(time+Math.min(100,dt))%player.duration;previous=now;
     render();
   }
   frame=requestAnimationFrame(animate);
 }
 function playback(){
   cancelAnimationFrame(frame);previous=0;
   play.textContent=paused?'▶':'Ⅱ';
   play.title=paused?'播放演示':'暂停演示';play.setAttribute('aria-label',play.title);
   render();
   if(box.open&&!paused&&!document.hidden)frame=requestAnimationFrame(animate);
 }
 function show(i,practice=false){
   const old=document.activeElement;
   index=Math.max(0,Math.min(i,last));
   const page=pages[index];box.dataset.chapter=page.id;
   $('group').textContent=page.group;
   $('heading').textContent=page.title;
   $('tag').innerHTML=DeckIcons.icon('hud'+page.icon)+page.tag;
   $('text').textContent=page.text;$('tip').textContent=page.tip;
   $('count').textContent=pad(index+1)+' / '+pad(last+1);
   dots.forEach((dot,j)=>dot.classList.toggle('lit',j<=index));
   $('prev').disabled=!index;
   $('next').textContent=index===last?'进入备战':'下一页';
   controls.innerHTML=page.controls.map(([id,name,key])=>{
     const hot=touch?'':'<kbd>'+key+'</kbd>';
     const label='UIO'.includes(key)?name+hot:hot+name;
     return '<button type="button" data-action="'+id+'" aria-keyshortcuts="'+key+'" class="'+
       (id===page.id||id==='fire'?'chosen':'')+'">'+label+'</button>';
   }).join('');
   if(old?.dataset.action)controls.querySelector('[aria-keyshortcuts="'+old.getAttribute('aria-keyshortcuts')+'"]')?.focus({preventScroll:true});
   if(old===$('prev')&&!index)$('next').focus({preventScroll:true});
   time=paused?player.duration*.72:practice?player.duration*.24:0;
   playback();
 }
 function close(){
   if(!box.open)return;
   cancelAnimationFrame(frame);box.close();
   try{localStorage.setItem(seen,'1')}catch{}
   learn.focus({preventScroll:true});
 }
 function open(first){
   if(box.open||document.body.dataset.pvp!=='ready')return;
   if(!art.src)art.src=DeckPvpLessonArt;
   paused=reduced.matches;
   $('close').textContent=first?'跳过教学':'返回备战';
   box.showModal();show(0);
   $('next').focus({preventScroll:true});
 }
 function practice(id){
   if(id==='fire'||id===pages[index].id){
     time=player.duration*(paused?(id==='fire'?.43:.7):.32);playback();
     if(paused)$('status').textContent=id==='fire'?'已下令齐射':id==='withdraw'?'已驶出火枪射程':'已演示'+pages[index].title;
   }else show(pages.findIndex(p=>p.id===id),true);
 }
 function next(){if(index===last)close();else show(index+1)}
 function keydown(e){
   e.stopImmediatePropagation();
   if(e.metaKey||e.ctrlKey||e.altKey)return;
   const shortcut={KeyK:pages[index].id==='manual'?'auto':'manual',KeyJ:'fire',
     KeyU:'solid',KeyI:'fireball',KeyO:'chain',KeyT:'rush',KeyY:index===last?'withdraw':'fullSpeed'}[e.code];
   if(!shortcut&&!['Escape','ArrowLeft','ArrowRight'].includes(e.code))return;
   e.preventDefault();
   if(e.repeat)return;
   if(e.code==='Escape')close();
   else if(e.code==='ArrowRight')next();
   else if(e.code==='ArrowLeft'){if(index)show(index-1)}
   else if(shortcut==='fire'&&index>1)show(1,true);
   else practice(shortcut);
 }
 learn.onclick=()=>open(false);
 $('close').onclick=close;$('prev').onclick=()=>show(index-1);$('next').onclick=next;
 controls.onclick=e=>{const b=e.target.closest('button');if(b)practice(b.dataset.action)};
 play.onclick=()=>{paused=!paused;playback()};
 box.oncancel=e=>{e.preventDefault();close()};
 art.onload=()=>{if(box.open)render()};
 new ResizeObserver(()=>{if(box.open)render()}).observe(stage);
 document.addEventListener('visibilitychange',()=>{if(box.open)playback()});
 reduced.addEventListener('change',()=>{if(box.open){paused=reduced.matches;show(index)}});
 function firstVisit(){
   try{if(localStorage.getItem(seen)==='1')return}catch{}
   open(true);
 }
 return {firstVisit,close,keydown,get open(){return box.open}};
}
return {mount};
})();
