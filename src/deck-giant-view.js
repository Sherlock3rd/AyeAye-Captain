window.DeckGiantView=function(options){
'use strict';
const {scene,camera,motion,giant,stock,paused,pause,retry,crew,passage,target}=options;
const T=THREE,k=giant.state,s=motion.state,G=DeckGiant,{PI,min,max,abs,sin,cos}=Math;
const clamp=t=>max(0,min(1,t)),ease=t=>(t=clamp(t),t*t*(3-2*t)),mix=(a,b,t)=>a+(b-a)*t;
const ui=document.createElement('section');ui.id='giant-ui';ui.hidden=true;ui.setAttribute('aria-label','烬鳃巨鲨');
const crest='<svg viewBox="0 0 72 52" aria-hidden="true" class="ember-crest"><path fill="currentColor" fill-rule="evenodd" d="M2 7Q15 7 22 20L30 15Q31 9 23 2Q40 3 43 13Q61 15 70 26L52 26L61 34Q50 38 39 36L27 49L28 33L21 29Q13 42 3 43L11 26ZM53 20Q55 26 60 21ZM41 17Q33 22 39 29Q37 22 41 17ZM46 18Q39 23 45 31Q43 23 46 18Z"/><path fill="currentColor" d="M55 26l4 4 1-4 4 3 1-3M15 18L4 12l8 8M22 32l-6 8 8-6"/></svg>';
const icons={
 solid:'<circle cx="12" cy="12" r="9.8"/><path d="M5 12q1-6 8-7M7 16l3 2" stroke="#2b3231" stroke-width="2" fill="none"/>',
 fireball:'<path d="M12 1Q23 9 20 17C17 25 4 24 3 15Q2 10 6 6Q5 11 9 11Q14 8 12 1Z"/><path fill="#70281e" d="M12 12Q20 21 11 21Q6 20 12 12"/>',
 chain:'<circle cx="5.3" cy="18.7" r="4.6"/><circle cx="18.7" cy="5.3" r="4.6"/><path stroke="currentColor" stroke-width="2.8" fill="none" d="M6 18L18 6M6 15l3 3m6-12 3 3"/>'
};
ui.innerHTML='<div class="ember-top">'+crest+'<div class="ember-label"><strong>烬鳃巨鲨</strong><small></small></div>'+
 '<div class="ember-count"><div class="ember-pips">'+Array(G.required).fill('<b></b>').join('')+'</div><small></small></div>'+
 '<div class="ember-clock"><time></time><small></small></div>'+
 '<button id="giant-pause" type="button" aria-label="暂停"><svg viewBox="0 0 24 24"><use href="#i-pause"/></svg></button><i class="ember-timer"></i></div>'+
 '<div class="ember-thread" hidden></div><div class="ember-call" role="status" aria-live="polite" hidden><small></small><strong></strong></div>'+
 '<div class="ember-travel"><b></b><span></span></div>'+
 '<div class="ember-orders"><div class="ember-row"><strong role="status"></strong><span></span></div>'+
 '<div class="ember-reload" role="progressbar" aria-label="装填进度" aria-valuemin="0" aria-valuemax="100"><i></i></div>'+
 '<div class="ember-actions"><div class="ember-ammo" role="group" aria-label="选择弹药"></div>'+
 '<button type="button" id="giant-ram"><svg viewBox="0 0 26 24" aria-hidden="true"><path d="M2 5h6l12 7L8 19H2l9-7zM23 4v16"/></svg>撞击<kbd>R</kbd></button>'+
 '<button type="button" id="giant-evade"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14m3-11h9l-3 4 3 4h-9M3 20h8"/></svg><span>避战<small>承受 3 撞</small></span><kbd>B</kbd></button></div></div>'+
 '<div id="giant-summary" hidden>'+crest+'<h2></h2><p></p><button type="button">再战一次</button></div>';
document.body.append(ui);
const $=x=>ui.querySelector(x),summary=$('#giant-summary'),panel=$('.ember-orders'),ram=$('#giant-ram'),pauseButton=$('#giant-pause');
const ammo=$('.ember-ammo'),bar=$('.ember-reload'),meter=$('.ember-timer'),evade=$('#giant-evade'),tally=$('.ember-count small');
const bubble=$('.ember-call'),thread=$('.ember-thread'),travel=$('.ember-travel'),heading=$('.ember-top');
const stageLabel=$('.ember-label small'),time=$('time'),clock=$('.ember-clock small');
const line=$('.ember-row strong'),capacity=$('.ember-row span'),pips=[...ui.querySelectorAll('.ember-pips b')];
const write=(node,text)=>{if(node.textContent!==text)node.textContent=text};
const mark=(key,value)=>{if(ui.dataset[key]!==value)ui.dataset[key]=value};
function select(key){
 if(paused())return;
 const prev=k.ammo;
 if(giant.selectAmmo(key)&&key!==prev)DeckAudio.command(key);
}
function charge(){if(!paused()&&giant.ram())DeckAudio.command('sail100');}
function withdraw(){if(!paused())giant.evade();}
pauseButton.onclick=pause;ram.onclick=charge;evade.onclick=withdraw;summary.querySelector('button').onclick=retry;
const shells=Object.entries(G.rounds).map(([key,r])=>{
 const b=document.createElement('button');b.type='button';b.dataset.shell=key;
 b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[key]+'</svg><span>'+r.name+'</span><kbd>'+r.key+'</kbd>';
 b.setAttribute('aria-label',r.name+' '+r.key);b.onclick=()=>select(key);ammo.append(b);return b;
});
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let model=null;
const lens={aim:new T.Vector3(),direction:new T.Vector3(),span:0,time:0,session:null,w:0,h:0};
const focus=new T.Vector3(),probe=new T.Vector3(),up=new T.Vector3(),right=new T.Vector3(),back=new T.Vector3();
function cameraFrame(w,h){
 if(!k.active){if(model?.base.visible)model.draw();return;}
 if(!model)model=DeckGiantModel({scene,motion,giant});
 model.draw();crew.draw();
 const a=w/h,narrow=a<.95,short=h<=540,ph=k.phase,pr=giant.pct(),r=k.run;
 const end=['window','charge','impact','sink'].includes(ph),transition=ph==='roll'?ease(pr):end?1:0;
 // Hold the horizon relative to the ship during a turn. Rotating the
 // camera through the same angle as the fish would cancel its yaw.
 const leg=ph==='evade'?k.chase:null;
 const orbital=leg?clamp((k.evaded-leg.start)/leg.duration):pr;
 const jump=ph==='leap'?sin(PI*pr):0;
 const response=ph==='flinch'||ph==='bite',reaction=response?k.response.phase:null;
 const rushing=ph==='turn'?ease(pr):ph==='rush'?1:reaction==='rush'?1-ease((pr-.23)/.77):0;
 let yaw=narrow?1.18:.105;
 let pitch=.83-jump*.26;
 if(rushing){
  yaw=mix(yaw,narrow?1.14:-(k.direction*k.side)*.34,rushing);
  pitch=mix(pitch,k.side<0?.73:.97,rushing);
 }
 if(ph==='dive'||leg)pitch+=.32*sin(PI*orbital)**2;
 if(leg)yaw+=narrow?0:.16;
 const close=ph==='charge'?ease(r.approach):ph==='impact'?1:ph==='sink'?1-ease(pr):0;
 yaw=mix(yaw,narrow?1.1-.28*close:-.83+.28*close,transition);
 pitch=mix(pitch,.57-.14*close,transition);
 const age=r?.hit?k.elapsed-r.hit.elapsed:0;
 const part=ease((age-.085)/1.51),crewShot=ease((age-2.08)/2.03);
 if(age>0){
  yaw=mix(yaw,narrow?.91:-.31,part);
  pitch=mix(pitch,.76,part)+.14*crewShot;
 }
 yaw+=k.cameraYaw*.91;
 back.set(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch));
 right.set(cos(yaw),0,-sin(yaw));up.crossVectors(back,right);
 const compact=short||w<=550;
 const margin=(narrow?26:38),padT=short?64:compact?78:110,padB=short?88:compact?127:157;
 let ax=1e6,bx=-1e6,ay=1e6,by=-1e6;
 const add=(x,y,z)=>{
  probe.set(x,y,z);const px=probe.dot(right),py=probe.dot(up);
  ax=min(ax,px);bx=max(bx,px);ay=min(ay,py);by=max(by,py);
 };
 for(const x of [-263,275])for(const z of [-62,62]){add(x,-76,z);add(x,64,z);}
 add(-166,225,0);add(-31,235,0);add(113,200,0);
 // Fit the actual animated landmarks. A pre-authored rectangle at
 // each side misses the outer half of a sweeping turn and hides its radius.
 const body=giant.rig();
 for(const [x,y,z] of [[-516,182,0],[-462,-112,0],[-171,221,0],[235,22,0],[-101,42,-214],[-101,42,214],[90,81,66],[90,81,-66]]){
  const q=G.point(body,x,y,z);
  add(q.x,max(-100,q.y),q.z);
 }
 let span=(1.044+.061*jump)*max((bx-ax)*h/max(126,w-margin*2),(by-ay)*h/max(144,h-padT-padB));
 const focusX=(ax+bx)/2,focusY=(ay+by)/2+(padB-padT)*span/(2*h);
 focus.set(310,0,0).addScaledVector(right,focusX).addScaledVector(up,focusY);
 focus.z-=k.cameraSlip*.58;
 if(transition>0){
  const center=DeckTactics.local(s,r);
  const target=probe.set(310+center.x-mix(152,25,close),mix(21,5,close),-k.side*mix(-47,38,close));
  const total=narrow?max(1100,806/a):max(749,1356/a);
  const hero=narrow?max(870,565/a):max(614,1030/a);
  span=mix(span,mix(total,hero,close),transition);
  if(r.hit){
   // First follow the animal clear of the bow, then ride with the
   // continuing ship and the hands celebrating on the open deck.
   target.x=mix(target.x,405,part);target.y=mix(target.y,-32,part);
   target.z=mix(target.z,-r.flank*149,part);
   span=mix(span,narrow?max(1090,785/a):max(817,1200/a),part);
   target.x=mix(target.x,321,crewShot);target.y=mix(target.y,40,crewShot);
   target.z=mix(target.z,0,crewShot);
   span=mix(span,narrow?max(663,403/a):max(381,677/a),crewShot);
  }
  focus.lerp(target,transition);
 }
 // Follow the rig with a little inertia. Entering recoil, a dive or an
 // evasion does not immediately replace the last camera angle.
 if(lens.session!==k.history||lens.w!==w||lens.h!==h||k.elapsed<lens.time){
  lens.session=k.history;lens.w=w;lens.h=h;lens.aim.copy(focus);lens.direction.copy(back);lens.span=span;
 }else{
  const dt=max(0,k.elapsed-lens.time),t=1-Math.exp(-dt*(ph==='charge'?9:6.2));
  lens.aim.lerp(focus,t);lens.direction.lerp(back,t).normalize();lens.span=mix(lens.span,span,t);
 }
 lens.time=k.elapsed;focus.copy(lens.aim);back.copy(lens.direction);span=lens.span;
 if(ph==='impact'&&!reduce.matches){
  const t=k.time,m=9*Math.exp(-5.1*t);focus.x+=m*sin(38*t);focus.y+=m*sin(63*t);
 }
 if(k.lastBite&&!reduce.matches){
  const a=k.elapsed-k.lastBite.at,m=10*Math.exp(-4.7*a);
  focus.x+=m*sin(45*a);focus.y+=m*sin(36*a);focus.z+=k.lastBite.side*m*sin(33*a);
 }
 camera.far=6800;camera.zoom=1;camera.userData.focusDistance=2400;
 camera.position.copy(back).multiplyScalar(2400).add(focus);camera.lookAt(focus);
 camera.left=-span*a*.5;camera.right=-camera.left;camera.top=span*.5;camera.bottom=-camera.top;
 camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
}
// Anchor the lookout's cry to a live deckhand. Pick the clearest side of
// the head and keep the leader visible even when it approaches a screen edge.
function shout(w,h){
 const msg=k.call,point=crew.head();
 bubble.hidden=thread.hidden=!msg;
 if(!msg)return;
 write(bubble.firstElementChild,msg.name||'值更水手');
 const extra=msg.key==='victory'?'sharkWin':msg.key==='clear'?'sharkClear':null;
 const opening=extra&&window.DeckDemo?.ports.contracts().some(m=>m.firstSalvage&&m.status==='active');
 write(bubble.lastElementChild,opening?DeckFirstStory.text[extra]:msg.text);
 bubble.dataset.speaker=msg.id??'';bubble.dataset.kind=msg.key;
 const a=point?.project(camera),x=a?(a.x+1)*w/2:w*.5,y=a?(1-a.y)*h/2:h*.64;
 const bw=bubble.offsetWidth,bh=bubble.offsetHeight;
 const clamp=(x,l,r)=>max(l,min(r,x));
 const t=max(heading.offsetTop+heading.offsetHeight,travel.hidden?0:travel.offsetTop+travel.offsetHeight)+9,base=panel.hidden?h-10:panel.offsetTop-9;
 const drop=(k.phase==='window'||y<t+bh+28)&&y+bh+31<base;
 const cy=clamp(y+(drop?1:-1)*(h<500?26:61)-(drop?0:bh),t,base-bh);
 const cx=clamp(x-bw*.5+(x>w*.53?-1:1)*(w>690?68:0),8,w-8-bw);
 bubble.style.transform='translate('+Math.round(cx)+'px,'+Math.round(cy)+'px)';
 const dx=clamp(x,cx+14,cx+bw-14)-x,dy=cy+(drop?0:bh)-y;
 thread.hidden=!point||Math.hypot(dx,dy)<6||x<0||y<0||x>w||y>h;
 thread.style.width=Math.hypot(dx,dy)+'px';
 thread.style.transform='translate('+x+'px,'+y+'px) rotate('+Math.atan2(dy,dx)+'rad)';
}
const side=f=>f===1?'右舷':'左舷';
function controls(w,h){
 if(!k.active&&!k.practice){
  if(!ui.hidden){ui.hidden=true;delete document.body.dataset.giant;}
  return;
 }
 const ph=k.phase,ended=ph==='lost'||!k.active&&k.result;
 mark('won',String(k.result==='defeated'));
 if(ui.hidden)ui.hidden=false;
 document.body.dataset.giant=ended?'done':ph;
 mark('phase',ended?'done':ph);
 summary.hidden=!ended;
 if(ended){
  const won=k.result==='defeated';
  write(summary.querySelector('h2'),won?'击败烬鳃巨鲨':ph==='lost'?'船只沉没':'甩开了巨鲨');
  write(summary.querySelector('p'),(won?'船首以 '+k.run.hit.speed.toFixed(1)+' 节撞中巨鲨':k.reason)+'。齐射 '+k.volleys.length+' 轮，消耗 '+k.spent+' 发。船体受击 '+k.bites.length+' 次，'+k.hurt+' 人次受伤。');
  write(summary.querySelector('button'),k.practice?'再战一次':'返回上次出航点');return;
 }
 const text={
  stalk:'船尾出现涌浪',pass:side(k.side)+' · 横撞',leap:'跃起扑咬',turn:'巨鲨回身',rush:side(k.side)+' · 扑咬',tail:side(k.side)+' · 甩尾',flinch:'巨鲨受创',bite:'船舷受损',
  dive:'绕行回身',roll:'巨鲨失衡',window:'横在船前',charge:'撞角冲锋',impact:'撞角命中',sink:'击败巨鲨',evade:'满帆避战',clear:'甩开巨鲨'
 };
 const firing=giant.firing(),evading=k.wasEvading&&ph!=='founder',halt=paused();
 const wait=evading?max(0,G.escapeSeconds-k.evaded):giant.left();
 const label={window:'撞击时机'};
 const wave=k.shock?.first!=null&&k.elapsed-k.shock.first<1.5;
 const hurt=k.lastBite&&k.elapsed-k.lastBite.at<2.48;
 const nextHit=evading&&ph==='evade'?k.chase.end-k.evaded:Infinity;
 const danger=ph==='founder';
 const critical=k.flooding>=DeckFlood.danger*.66&&!danger;
 const approach=firing&&k.attack?.result==='closing';
 const closingTime=approach?k.attack.contact-k.elapsed:wait;
 const armed=approach&&k.attack?.phase===ph&&!!k.attack.volley;
 const exposure=approach&&closingTime<1.8;
 const damage=w<740&&h<=540?'积水 '+Math.round(k.flooding*100)+'% · 伤员 '+(k.patients||0):'积水 '+Math.round(k.flooding*100)+'% / '+Math.round(DeckFlood.danger*100)+'% · 伤员 '+(k.patients||0);
 mark('warn',String(!halt&&(danger||critical||exposure||hurt||nextHit<1.5||ph==='window'&&wait<3)));
 mark('evading',String(evading));mark('critical',String(critical));mark('attacking',String(exposure));
 ui.style.setProperty('--ember-danger',String(approach?clamp((2.15-closingTime)/1.95):hurt?1-clamp((k.elapsed-k.lastBite.at)/1.26):0));
 write(stageLabel,halt?'已暂停':danger?'船只下沉':wave?'浪头推船 · 回舵':evading?
  ph==='clear'?'拉开距离':nextHit<1.6?'巨鲨追撞！':'满帆避战':ph==='leap'&&k.time>=G.landing?'砸落海面':text[ph]);
 write(time,danger?'进水':evading?wait.toFixed(1)+'″':label[ph]?
  wait.toFixed(1)+'″':s.speed.toFixed(1));
 write(clock,danger?Math.round(k.flooding*100)+'%':evading?'脱离追击':label[ph]||'航速 · 节');
 meter.style.transform='scaleX('+(ph==='charge'?k.run.approach:danger?k.flooding:evading?k.evaded/G.escapeSeconds:ph==='window'?1-giant.pct():k.wins/G.required)+')';
 pauseButton.setAttribute('aria-label',halt?'继续':'暂停');pauseButton.querySelector('use').setAttribute('href',halt?'#i-play':'#i-pause');
 for(const [i,b] of pips.entries()){
  b.hidden=evading&&i>=G.collisions.length;
  b.dataset.state=i<(evading?k.collisions:k.wins)?'lit':'';
 }
 write(tally,ph==='sink'?'继续航行':danger?'积水失控':evading?'追撞 '+k.collisions+'/'+G.collisions.length:k.wins>=G.required?(ph==='window'?'可撞击':'已重创'):'击退 '+k.wins+'/'+G.required);
 ammo.hidden=!firing;bar.hidden=!firing&&!evading;capacity.hidden=!firing&&!evading;
 ram.hidden=ph!=='window';panel.hidden=['charge','impact','sink','founder'].includes(ph);
 evade.hidden=!giant.canEvade();evade.parentElement.hidden=evading;
 const escapeLabel='满帆避战，20 秒内承受三次追撞，会进水并有船员受伤';
 evade.title=escapeLabel;evade.setAttribute('aria-label',escapeLabel);
 const tip={
  stalk:'留意水手喊话，选弹迎击',pass:'横撞 · 燃烧弹',tail:'甩尾 · 链弹',
  leap:'跃起扑咬 · 实心弹',turn:'张口扑咬 · 实心弹',rush:'扑咬 · 实心弹',bite:'船舷破损',flinch:'击退巨鲨',
  dive:firing?'留意下一次进攻':'巨鲨失衡，准备撞击',roll:'巨鲨翻身，准备撞击',window:w<360?'趁现在，撞过去！':'趁它侧身，直冲水线！'
 };
 const note=k.note&&k.note.until>k.elapsed&&ph!=='window'?k.note:null;
 const pursuit=ph==='clear'?'三次追撞结束，正在脱离':nextHit<1.6?'巨鲨加速，抓紧！':'满帆航行，撑过三次追撞';
 const reloadCount=giant.battery().length;
 const compact=w<720&&h<540;
 const fresh=k.lastFire&&k.elapsed-k.lastFire.at<.62&&firing;
 const broadside=side(k.side)+' '+reloadCount+' 门齐射';
 write(line,halt?'已暂停':hurt&&note?compact&&k.lastBite.name?k.lastBite.name+'受伤':note.text:wave?'浪头推偏船首，舵手回正':evading?pursuit:
  note?note.text:fresh||armed?broadside:tip[ph]||'');
 line.dataset.kind=note?.kind||'';
 if(firing||evading){
  const r=evading?k.evaded/G.escapeSeconds:clamp(1-k.cooldown/G.reload);
  bar.firstElementChild.style.transform='scaleX('+r+')';bar.setAttribute('aria-valuenow',Math.round(r*100));
  bar.setAttribute('aria-label',evading?'避战进度':'整舷装填进度');
  const countdown=k.cooldown>.001?'装填中':'齐射就绪';
  write(capacity,evading||compact&&k.bites.length&&hurt?damage:stock()+' 发 · '+reloadCount+' 门'+countdown);
  for(const b of shells){
   b.setAttribute('aria-pressed',b.dataset.shell===k.ammo);
   b.classList.toggle('suggest',!!k.call?.want&&b.dataset.shell===k.call.want&&k.ammo!==k.call.want);
  }
 }
 travel.hidden=(!passage?.state.leg&&!k.bites.length&&!critical)||['charge','impact','sink','founder'].includes(ph);
 if(!travel.hidden){
  write(travel.firstElementChild,critical&&!evading?'进水警报':passage?.state.leg?'前往'+(target()?.name||passage.goal().name):'海上演练');
  write(travel.lastElementChild,(k.bites.length||critical)&&!evading?damage:(passage?.state.leg?Math.round(passage.progress()*100)+'% · ':'')+s.speed.toFixed(1)+' 节 · '+(Math.round(s.heading)%360)+'°');
 }
 shout(w,h);
}
function tap(){return k.active||!!k.practice;}
function hotkey(e){
 if(!k.active&&!k.practice)return false;
 if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return true;
 if(e.code==='Enter'&&e.target.closest?.('button'))return true;
 if(e.code==='Space'&&k.active&&k.phase!=='lost'){e.preventDefault();pause();}
 if(!paused()&&k.active){
  if(e.code==='KeyR')charge();
  if(e.code==='KeyB')withdraw();
  for(const [key,r] of Object.entries(G.rounds))if(e.code==='Key'+r.key)select(key);
 }
 return true;
}
return {cameraFrame,controls,hotkey,tap,get model(){return model;}};
};
