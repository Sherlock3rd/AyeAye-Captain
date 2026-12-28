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
  '<div class="kraken-clock"><time></time><span></span></div>'+
  '<button id="kraken-pause" type="button" aria-label="暂停"><svg viewBox="0 0 24 24"><use href="#i-pause"/></svg></button>'+
  '<div class="kraken-meter"><i></i></div></div>'+
  '<div id="kraken-targets"></div><output id="kraken-status" aria-live="polite"></output>'+
  '<section id="kraken-lost" hidden>'+crest+'<h2>沉入深渊</h2><p></p><button type="button"></button></section>';
 document.body.append(ui);
 const $=selector=>ui.querySelector(selector);
 const aim=$('#kraken-targets'),status=$('#kraken-status'),lost=$('#kraken-lost'),stop=$('#kraken-pause');
 const marks=Array.from({length:8},(_,id)=>{
  const button=document.createElement('button');button.type='button';button.className='kraken-aim';
  button.dataset.arm=id;button.innerHTML='<span>'+(id+1)+'</span><i></i><i></i>';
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
  s.vortex={x:310+p.x,z:p.z,time:k.elapsed,amount:ease(k.elapsed/1.9)*intensity*(1-end)};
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
   portrait?max(1080,674/ratio):max(760,990/ratio,438*h/max(100,h-(compact?168:187)));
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
   const pad=min(.035,(compact?3:18)/h);
   camera.top+=units*pad;camera.bottom+=units*pad;
  }
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
 }
 function write(el,value){if(el.textContent!==value)el.textContent=value;}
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
   write($('#kraken-lost p'),'克拉肯撕碎了船身。击退触手 '+(k.total-k.alive)+' / '+k.total);
   write($('#kraken-lost button'),k.practice?'再次挑战':'返回上次出航点');
  }
  const small={warning:'海面出现漩涡',rise:'触手正在出水',fight:'剩余触手 '+k.alive+' / '+k.total,
   lift:'船身被举起',tear:'龙骨断裂',retreat:'触手全部击退'};
  write($('.kraken-heading small'),halt?'已暂停':small[stage]||'');
  write($('time'),stage==='retreat'?'脱险':ending?'00:00':Math.ceil(k.remaining)>=60?'01:00':'00:'+String(Math.ceil(k.remaining)).padStart(2,'0'));
  write($('.kraken-clock span'),stage==='retreat'?'恢复航行':ending?'终结攻击':'距终结攻击');
  $('.kraken-meter i').style.transform='scaleX('+k.remaining/60+')';
  if(stop.dataset.paused!==String(halt)){
   stop.dataset.paused=halt;stop.setAttribute('aria-label',halt?'继续':'暂停');
   $('use').setAttribute('href',halt?'#i-play':'#i-pause');
  }
  let feedback=stage==='warning'?'深海异动':stage==='rise'?'瞄准触手 · 每根两发':stage==='retreat'?'已挣脱克拉肯':'';
  if(fight){
   const d=k.damage;
   if(k.attacker!=null)feedback='第 '+(k.attacker+1)+' 根触手即将挥击';
   else if(d&&k.clock-d.at<1.58)feedback=(d.side<0?'左舷':'右舷')+['船尾','后段','中段','前段','船首'][d.section]+'受损';
   else if(k.pending!=null)feedback='炮组装填中 · 已锁定 '+(k.pending+1)+' 号';
   else feedback=k.hitCount?'点按触手开炮':'点按触手开炮 · 每根两发';
  }
  status.classList.toggle('danger',fight&&(k.attacker!=null||k.damage&&k.clock-k.damage.at<1.58));
  write(status,halt?'航行已暂停':feedback);status.hidden=!halt&&!feedback;
  for(let id=0;id<marks.length;id++){
   const btn=marks[id],a=k.arms[id];
   btn.hidden=!(fight&&a?.hp);
   if(btn.hidden)continue;
   point.set(a.x,18,a.z).applyMatrix4(model.base.matrixWorld).project(camera);
   const x=(1+point.x)*w/2,y=(1-point.y)*h/2;
   btn.style.left=x.toFixed(1)+'px';btn.style.top=y.toFixed(1)+'px';
   btn.classList.toggle('threat',k.attacker===id);btn.classList.toggle('locked',k.selected===id);
   btn.classList.toggle('loading',k.pending===id);btn.disabled=halt||a.hp<=a.queued;
   if(+btn.dataset.hp!==a.hp){
    btn.dataset.hp=a.hp;btn.setAttribute('aria-label','瞄准第 '+(id+1)+' 根触手开炮，剩余 '+a.hp+' 发');
   }
  }
 }
 return {cameraFrame,sea,tap,shoot,controls,model};
};
