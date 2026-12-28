/* One HUD and one orthographic view for both the encounter and the scripted
 * hoist. Target marks are real buttons; the curved mesh is also pickable. */
window.DeckKrakenView=function({scene,camera,world,motion,kraken,paused,pause,retry}){

 const {min,max,PI,sin,cos}=Math,T=THREE,k=kraken.state,s=motion.state;
 const clamp=t=>min(1,max(0,t)),ease=t=>(t=clamp(t),t*t*(3-2*t));
 const ui=document.createElement('section');
 ui.id='kraken-ui';ui.hidden=true;ui.setAttribute('aria-label','克拉肯海战');
 const crest='<svg viewBox="0 0 48 48" aria-hidden="true" class="kraken-crest">'+
 '<path fill="currentColor" fill-rule="evenodd" d="M24 2C12 2 8 13 13 22c2 4-1 7-4 7-5 0-5-7-1-6-3-5-10 1-7 7 2 5 9 5 13 2-2 5-9 10-12 4 0 9 14 6 17-6 3 10-10 11-5 16 0-4 12-3 9-17h2c-3 14 9 13 9 17 5-5-8-6-5-16 3 12 17 15 17 6-3 6-10 1-12-4 4 3 11 3 13-2 3-6-4-12-7-7 4-1 4 6-1 6-3 0-6-3-4-7C40 13 36 2 24 2ZM14 16l8 3c0 6-7 5-8-3Zm20 0-8 3c0 6 7 5 8-3Z"/></svg>';
 ui.innerHTML='<div class="kraken-bar">'+crest+'<div class="kraken-heading"><strong>克拉肯</strong><small></small></div>'+
  '<div id="kraken-flood" hidden><span>积水</span><b></b></div>'+
  '<div class="kraken-clock"><time></time><span></span></div>'+
  '<button id="kraken-pause" type="button" aria-label="暂停"><svg viewBox="0 0 24 24"><use href="#i-pause"/></svg></button>'+
  '<div class="kraken-meter"><i></i></div></div>'+
  '<div id="kraken-targets"></div><div id="kraken-status">'+
  '<span id="kraken-notice" role="status"></span>'+
  '<div id="kraken-threats"><b data-attack="deck"></b><strong></strong><b data-attack="pierce"></b></div>'+
  '<div id="kraken-battery"><span id="kraken-order" role="status"></span><span id="kraken-load"></span>'+
  '<div id="kraken-reload" role="progressbar" aria-label="炮组装填" aria-valuemin="0" aria-valuemax="100"><i></i></div></div></div>'+
  '<section id="kraken-lost" hidden>'+crest+'<h2>沉入深渊</h2><p></p><button type="button"></button></section>';
 document.body.append(ui);
 const $=selector=>ui.querySelector(selector);
 const aim=$('#kraken-targets'),status=$('#kraken-status'),lost=$('#kraken-lost'),stop=$('#kraken-pause');
 const threats=$('#kraken-threats'),order=$('#kraken-order'),battery=$('#kraken-battery');
 const reload=$('#kraken-reload'),notice=$('#kraken-notice'),flood=$('#kraken-flood');
 const deck=$('[data-attack=deck]'),pierce=$('[data-attack=pierce]'),countdown=$('#kraken-threats strong');
 const marks=Array.from({length:8},(_,id)=>{
  const button=document.createElement('button');button.type='button';button.className='kraken-aim';
  button.dataset.arm=id;button.innerHTML='<span>'+(id+1)+'</span><em></em><i></i><i></i>';
  button.onclick=()=>shoot(id);button.hidden=true;aim.append(button);return button;
 });
 stop.onclick=pause;$('#kraken-lost button').onclick=retry;
 const model=DeckKrakenModel.create({scene,world,kraken,motion});
 const ray=new T.Raycaster(),pointer=new T.Vector2(),point=new T.Vector3(),focus=new T.Vector3();
 function shoot(id){return !paused()&&!k.scripted&&kraken.target(id);}
 function tap(x,y){
  if(!kraken.active())return false;
  if(!k.scripted&&k.phase==='fight'&&!paused()){
   pointer.set(x/innerWidth*2-1,1-y/innerHeight*2);
   ray.setFromCamera(pointer,camera);
   const hits=ray.intersectObjects(model.arms.filter((m,i)=>m.limb.visible&&k.arms[i]?.hp>0).map(m=>m.limb),false);
   if(hits.length)shoot(hits[0].object.userData.arm);
  }
  return true;
 }
 function sea(){
  if(!kraken.active()){if(s.vortex)delete s.vortex;return;}
  const p=k.scripted?DeckTactics.local(s,k.enemy):{x:0,z:0};
  const end=k.phase==='retreat'?kraken.progress():k.phase==='tear'?ease((k.time-1.5)/1.75):k.phase==='lost'?1:0;
  const intensity=k.phase==='fight'?.62:k.phase==='lift'?1:k.phase==='rise'?1-.38*ease(kraken.progress()):1;
  s.vortex={x:310+p.x,z:p.z,time:k.elapsed,amount:ease(k.elapsed/1.9)*intensity*(1-end),
   arms:k.arms,angle:k.scripted?(k.enemy.heading-s.heading)*Math.PI/180:0};
 }
 function cameraFrame(w,h){
  if(!kraken.active()){
   if(model.base.visible)model.draw();
   return;
  }
  const ratio=w/h,portrait=ratio<.91,compact=h<=560,story=k.scripted,hoist=k.phase==='lift'||k.phase==='tear';
  const zoomIn=story?ease(k.elapsed/4.1):1;
  const lift=k.phase==='lift'?ease(kraken.progress()):k.phase==='tear'?1-ease((k.time-.96)/1.66):0;
  const orbit=portrait?(story?1.44-1.25*zoomIn:1.44):.15;
  const pitch=story?.69-.25*lift:1.03-.37*lift;
  model.draw(orbit,pitch);
  const lair=model.base.position,yaw=orbit+model.base.rotation.y;
  const span=story?(portrait?max(1050,810/ratio):max(692,878/ratio)):
   // Reserve space above and below the projected reticles for the timer,
   // durability pips and warning bar, including short landscape phones.
   portrait?max(1080,674/ratio):max(768,990/ratio,456*h/max(100,h-(compact?(w<540?202:183):265)));
  const units=span*(1+(1-zoomIn)*.51+.08*lift);
  focus.copy(lair);
  // Start wide enough to show the escaping cutter and her pursuer together.
  if(story)focus.lerp(point.set(310,0,0),(1-zoomIn)*.46);
  const dx=story?-18:-37;
  focus.x+=dx*cos(model.base.rotation.y);
  focus.z-=dx*sin(model.base.rotation.y);
  focus.y=(story?25:portrait?54:24)+lift*120;
  const radius=2400;
  camera.far=6800;camera.zoom=1;camera.userData.focusDistance=radius;
  camera.position.set(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)).multiplyScalar(radius).add(focus);
  camera.lookAt(focus);
  camera.left=-units*ratio*.5;camera.right=-camera.left;
  camera.top=units*.5;camera.bottom=-camera.top;
  if(!story&&!hoist){
   const pad=(compact?0:5)/h;
   camera.top+=units*pad;camera.bottom+=units*pad;
  }
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
 }
 function write(el,value){if(el.textContent!==value)el.textContent=value;}
 const seconds=value=>(Math.ceil(max(0,value)*10-1e-7)/10).toFixed(1)+' 秒';
 const attacks={deck:'砸甲板',pierce:'穿船底'};
 function telegraph(){
  // A swing remains on the mesh after contact. Use the active warnings and
  // the actual strike/intercept logs, so a neutralized arm never warns again.
  const active=k.attackers.map(id=>k.arms[id]).filter(a=>a.hp&&a.swing);
  const recent=k.strikes.at(-1),hit=recent&&k.clock-recent.at<1.9;
  const last=k.intercepts.at(-1),blocked=last&&k.clock-last.at<1.9;
  const flashing=!!active.length;
  for(const label of [deck,pierce]){
   const kind=label.dataset.attack,arm=active.find(a=>a.swing.kind===kind);
   const intercept=k.intercepts.findLast(e=>e.kind===kind&&k.clock-e.at<DeckKraken.interval&&
    (flashing?e.at>k.next-DeckKraken.interval:e.at>k.next-2*DeckKraken.interval));
   const strike=hit&&k.strikes.findLast(e=>e.at===recent.at&&e.kind===kind);
   let text='',state='';
   if(arm){text=(arm.id+1)+' 号 '+(kind==='deck'?'砸甲板 · 伤人':'穿船底 · 进水');state='danger';}
   else if(strike&&!flashing){text=(strike.arm+1)+' 号 '+(kind==='deck'?'砸中甲板':'刺穿船底');state='damage';}
   else if(intercept&&(flashing||hit||blocked)){text=(intercept.arm+1)+' 号 已拦截';state='safe';}
   write(label,text);label.dataset.state=state;
  }
  const danger=flashing||!!hit;
  status.classList.toggle('danger',danger);
  const message=flashing?seconds(k.next-k.clock):hit?'受击':blocked?'拦截成功':'';
  threats.classList.toggle('quiet',!message);
  write(countdown,message||'每根需命中两发 · 换目标不重置装填');
 }
 function gunnery(){
  const current=k.arms[k.selected],remaining=k.cooldown;
  const fraction=clamp(1-remaining/k.reloadTime),value=Math.round(fraction*100);
  const defeated=k.hits.findLast(e=>!k.arms[e.arm].hp);
  const available=current&&kraken.load(current);
  const firing=k.lastFire&&k.clock-k.lastFire.at<.28;
  const guidance=current?(current.id+1)+' 号 · '+(available?'炮组持续集火':'本舷无炮可用'):
   defeated?(defeated.arm+1)+' 号已击退 · 请再指挥':'点触手或按 1–'+k.total+' 集火';
  write(order,guidance);
  write($('#kraken-load'),remaining>0?'装填 '+seconds(remaining):'装填就绪');
  reload.setAttribute('aria-valuenow',value);
  reload.firstElementChild.style.transform='scaleX('+fraction+')';
  battery.classList.toggle('ready',remaining<=0);
  battery.classList.toggle('firing',!!firing);
  const percent=Math.round(clamp(k.flooding)*100);
  write(flood.lastElementChild,percent+'%');flood.classList.toggle('high',k.flooding>=.64);
 }
 function controls(w,h){
  if(!kraken.active()){
   if(document.body.dataset.kraken)delete document.body.dataset.kraken;
   if(!ui.hidden){ui.hidden=true;for(const b of marks)b.hidden=true;}
   return;
  }
  const kind=k.scripted?'story':'encounter';
  if(document.body.dataset.kraken!==kind)document.body.dataset.kraken=kind;
  ui.hidden=k.scripted;
  if(k.scripted)return;
  const stage=k.phase,fight=stage==='fight',halt=paused(),ending=stage==='lift'||stage==='tear'||stage==='lost';
  if(ui.dataset.phase!==stage)ui.dataset.phase=stage;
  ui.classList.toggle('urgent',fight&&k.remaining<=10);
  ui.classList.toggle('paused',halt);
  lost.hidden=stage!=='lost';
  if(!lost.hidden){
   write($('#kraken-lost p'),(k.overwhelmed?'进水失控，船身被撕碎。':'克拉肯撕碎了船身。')+'击退触手 '+(k.total-k.alive)+' / '+k.total);
   write($('#kraken-lost button'),k.practice?'再次挑战':'返回上次出航点');
  }
  const small={warning:'海面出现漩涡',rise:'触手正在出水',fight:'触手 '+k.alive+' / '+k.total,
   lift:'船身被举起',tear:'龙骨断裂',retreat:'触手全部击退'};
  write($('.kraken-heading small'),halt?'已暂停':small[stage]||'');
  const remaining=Math.ceil(k.remaining-1e-7);
  write($('time'),stage==='retreat'?'脱险':ending&&k.overwhelmed?Math.round(k.flooding*100)+'%':ending?'00:00':remaining>=60?'01:00':'00:'+String(remaining).padStart(2,'0'));
  write($('.kraken-clock span'),stage==='retreat'?'恢复航行':ending?(k.overwhelmed?'进水失控':'终结攻击'):'距终结攻击');
  $('.kraken-meter i').style.transform='scaleX('+k.remaining/60+')';
  if(stop.dataset.paused!==String(halt)){
   stop.dataset.paused=halt;stop.setAttribute('aria-label',halt?'继续':'暂停');
   $('use').setAttribute('href',halt?'#i-play':'#i-pause');
  }
  const feedback=stage==='warning'?'深海异动 · 准备迎击':stage==='rise'?'点选触手持续集火 · 每根两发':stage==='retreat'?'已挣脱克拉肯':'';
  battery.hidden=threats.hidden=flood.hidden=!fight;notice.hidden=fight;
  status.hidden=!fight&&!halt&&!feedback;
  if(fight){telegraph();gunnery();}
  else{status.classList.remove('danger');write(notice,halt?'航行已暂停':feedback);}
  for(let id=0;id<marks.length;id++){
   const btn=marks[id],a=k.arms[id];
   btn.hidden=!(fight&&a?.hp);
   if(btn.hidden)continue;
   point.set(a.x,18,a.z).applyMatrix4(model.base.matrixWorld).project(camera);
   const x=(1+point.x)*w/2,y=(1-point.y)*h/2;
   btn.style.left=x.toFixed(1)+'px';btn.style.top=y.toFixed(1)+'px';
   const threat=k.attackers.includes(id),kind=threat?a.swing.kind:'',locked=k.selected===id;
   btn.classList.toggle('threat',threat);btn.classList.toggle('locked',locked);
   btn.setAttribute('aria-pressed',locked);btn.disabled=halt||a.hp<=a.queued;
   if(+btn.dataset.hp!==a.hp||btn.dataset.kind!==kind){
    btn.dataset.hp=a.hp;btn.dataset.kind=kind;
    write(btn.querySelector('em'),threat?(kind==='deck'?'砸':'刺'):'');
    btn.setAttribute('aria-label','集火 '+(id+1)+' 号触手，还需命中 '+a.hp+' 发'+(threat?'，即将'+attacks[kind]:''));
   }
  }
 }
 return {cameraFrame,sea,tap,shoot,controls,model};
};
