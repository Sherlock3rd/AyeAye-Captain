window.DeckRoutineView=function({life,sim,rescue,motion,flood,duel,orders,world,sailors,talk,flash,captainBusy}){
const $=id=>document.getElementById(id),D=DeckRoutine;
const model=D.create({life,sim,captainBusy,tasks:rescue.state.tasks,motion,flood,duel,orders,onCommand:DeckAudio.command,onCoo:DeckAudio.coo,
 socialSay:(id,text,to)=>talk.speak(id,'chat',text,to),wound:rescue.wound,
 speak(id,kind,phase,target=null){const text=DeckSignals.pools[id]?.[kind]?.[phase];
  if(text)talk.speak(id,kind,text,target);
  // The patient answers the medic once treatment actually begins.
  if(kind==='treat'&&phase===1&&target!==null&&window.DeckDialogue)talk.respond(target,id,DeckDialogue.patientLine(target,id,sim.crew[id].name),'reply',.4)}});
const s=model.state;
const status=document.createElement('button');status.id='routine-open';status.textContent='船员生活';$('life-toolbar').append(status);
const panel=document.createElement('dialog');panel.id='routine-panel';panel.innerHTML='<h2>船员生活 · 行为树</h2><p id="routine-overview"></p><div id="routine-crew"></div><details><summary>休息位置与姿态（含20个舱内卧铺）</summary><div id="rest-locations"></div></details><details><summary>近期生活记录</summary><div id="routine-events"></div></details><p><button id="routine-close">返回甲板</button></p>';document.body.append(panel);
const style=document.createElement('style');style.textContent='#routine-panel{width:min(680px,94vw);max-height:82vh;overflow:auto;background:#152735;color:#f3dfb6;border:1px solid #8298a3;border-radius:14px;padding:18px}#routine-panel::backdrop{background:#00101c99}#routine-crew p{border-bottom:1px solid #526674;padding:6px 0;font-size:13px}#morning-box{position:fixed;right:18px;top:120px;width:290px;max-width:85vw;background:#173442f2;border:1px solid #d0ad65;color:#f3dfb6;padding:12px;z-index:17;border-radius:10px}#morning-box button{margin:4px;padding:7px}#morning-box[hidden]{display:none}#routine-panel button{padding:8px}@media(max-width:600px){#morning-box{top:156px;right:8px;font-size:12px;width:230px}}';document.head.append(style);
status.onclick=()=>{refresh();panel.showModal()};$('routine-close').onclick=()=>panel.close();
const meeting=document.createElement('div');meeting.id='morning-box';meeting.hidden=true;document.body.append(meeting);
let meetingExpanded=false,meetingKey='',seenDay=0;
const morningOpen=document.createElement('button');morningOpen.id='morning-open';morningOpen.textContent='朝会';$('life-toolbar').append(morningOpen);
morningOpen.onclick=()=>{meetingExpanded=!meetingExpanded};
function crewName(id){const c=sim.crew[id];return c?c.name+' · '+(DeckRoster.ROLES[c.role]||'船员'):'船员'}
function crewChip(id){const c=sim.crew[id];return c?'<i class="crew-dot" style="background:'+c.color+'"></i><b>'+c.name+'</b><em>'+crewName(id).split(' · ')[1]+'</em>':''}
const vote=document.createElement('dialog');vote.id='morning-dialogue';
vote.setAttribute('aria-label','甲板朝会');
function foldMeeting(){meetingExpanded=false;vote.close();meeting.hidden=true}
vote.oncancel=e=>{e.preventDefault();foldMeeting()};
function meetingDraw(){
 const m=s.meeting,active=['gathering','open'].includes(m.phase);
 // A pending vote belongs on deck. Keep it intact while visiting a port.
 const away=motion.state.docked||duel.all.some(d=>d.state.active&&!d.state.result)||!!motion.state.vortex||document.body.classList.contains('fishing-mode');
 const title=m.kind==='departure'?'启航会议':'朝会';
 morningOpen.hidden=!active||away;morningOpen.textContent=title+(m.phase==='open'?' · '+(m.decision?'事件抉择':'抽今日安排'):' '+(m.present||0)+'/'+(m.expected||0));
 if(m.phase==='open'&&seenDay!==m.day&&!away){seenDay=m.day;meetingExpanded=true}
 meeting.hidden=!meetingExpanded||away||!active&&!m.eventResult;
 if(meeting.hidden&&vote.open)vote.close();
 const key=[m.day,m.phase,m.decision,m.event?.id,m.eventResult,m.eventReply].join('|');
 if(key!==meetingKey){meetingKey=key;
  const talking=!!(m.decision&&m.event),day='第 '+m.day+' 日 · 甲板'+title;
  vote.setAttribute('aria-label','甲板'+title);
  const close=foldMeeting;
  meeting.classList.toggle('meeting-dialogue',talking);
  if(talking){
   const finished=!!m.eventResult,proposal=m.event;
   if(!vote.isConnected)meeting.replaceChildren(vote);
   const stage=DeckDialogueWindow.mount(vote,{
    kind:'event',id:proposal.who,name:crewName(proposal.who),
    title:day+' · '+proposal.name,page:proposal.id.slice(-2)+' / 30',
    text:finished?m.eventReply||proposal.text:proposal.text,tip:finished?m.eventResult:'',
    choices:!finished,onNext:finished?close:null,tap:finished,label:'散会',showLabel:true
   });
   stage.querySelector('.dialogue-ribbon').classList.add('event-speaker');
   const illustration=document.createElement('div');illustration.className='dialogue-event-art';
   illustration.innerHTML=DeckArt.card(proposal.art);stage.querySelector('.dialogue-cast').append(illustration);
   if(!finished){
    const choices=stage.querySelector('.dialogue-options');
    choices.classList.add('event-actions');
    for(const [key,answer] of [['yes','同意'],['no','谢绝']]){
     const option=document.createElement('button'),effect=document.createElement('small');
     option.dataset.event=key;option.textContent=answer;
     effect.textContent=DeckAdventure.effects(proposal[key]);option.append(effect);choices.append(option);
    }
    const shortage=document.createElement('span');shortage.id='event-shortage';
    stage.querySelector('.dialogue-foot').prepend(shortage);
   }
  }else{
   let html='<small>'+day+'</small>';
   html+='<h2>今日安排 · 船员提议</h2><p id="morning-status">'+(m.phase==='open'?'选择一项今日安排。':'船员正在集合 '+(m.present||0)+' / '+(m.expected||0))+'</p><div class="card-row">'+(m.cards||DeckAdventure.plans.slice(0,3)).map(c=>'<button class="plan-card" data-policy="'+c.id+'">'+'<span class="dialogue-plan-scene">'+DeckArt.card(c.art)+DeckDialogueWindow.portrait(c.who,sim.crew[c.who].name)+'</span>'+'<h3>'+c.name+'</h3><span class="plan-who">'+crewChip(c.who)+'提议</span><blockquote class="event-quote">'+DeckDialogueWindow.words(c.text)+'</blockquote><small>'+c.effect+'</small></button>').join('')+'</div><p><small>6 种安排随机抽 3 选 1；事件牌库共 30 张，一轮抽尽后重新洗牌。资源不足不能同意，谢绝仍可继续。</small></p>';
   vote.close();meeting.innerHTML=html;
  }
  if(m.phase==='open'){
   const timer=document.createElement('span');timer.id='morning-timer';
   timer.innerHTML='<progress aria-label="决策剩余时间" max="'+D.decisionSeconds+'"></progress><span></span>';
   if(talking)vote.querySelector('.dialogue-caption').append(timer);else $('morning-status').replaceChildren(timer);
  }
  const fold=document.createElement('button');fold.id='morning-close';
  fold.setAttribute('aria-label','收起'+title);
  fold.textContent=talking?'×':'收起 ×';fold.onclick=close;(talking?vote:meeting).prepend(fold);
  meeting.querySelectorAll('[data-policy]').forEach(b=>b.onclick=()=>{if(!model.decide(b.dataset.policy))flash('船员未到齐、正在战备或加工食物不足')});
  meeting.querySelectorAll('[data-event]').forEach(b=>b.onclick=()=>{if(model.resolveEvent(b.dataset.event==='yes')){flash(m.eventResult);if(m.eventReply)talk.respond(m.event.who,6,m.eventReply,'reply',.1)}else flash('资源不足或正在战备，尚未结算')});
 }
 if(m.phase==='gathering')$('morning-status').textContent='船员正在集合 '+(m.present||0)+' / '+(m.expected||0);
 if(m.phase==='open'){
  const timer=$('morning-timer'),left=m.remaining??D.decisionSeconds;
  timer.firstChild.value=left;
  const line=Math.ceil(left)+' 秒 · 超时不选择';
  if(timer.lastChild.textContent!==line)timer.lastChild.textContent=line;
 }
 if(!meeting.hidden&&vote.isConnected&&!vote.open&&!document.querySelector('dialog[open]'))vote.showModal();
 meeting.querySelectorAll('[data-policy]').forEach(b=>b.disabled=m.phase!=='open'||b.dataset.policy==='rations'&&(!DeckProvisions.extra(sim.crew)||life.state.stock.food<DeckProvisions.extra(sim.crew))||!DeckAdventure.canApply(life,DeckAdventure.plans.find(v=>v.id===b.dataset.policy)?.changes||{}));
 const yes=meeting.querySelector('[data-event="yes"]');if(yes){yes.disabled=m.phase!=='open'||!DeckAdventure.canApply(life,m.event.yes);$('event-shortage').textContent=yes.disabled?'请检查库存和仓位，也可谢绝本次提议。':''}
}
const debug=document.createElement('section');debug.innerHTML='<div class="legend"><b>船员生活验证</b></div><button id="debug-sickness">船员生病</button><button id="debug-hungry">全员饥饿</button><button id="debug-tired">全员疲劳</button><button id="debug-meeting">次日早会</button>';$('debug').append(debug);
$('debug-sickness').onclick=()=>{model.infect(1);flash('阿砾生病，等待船医诊治')};
$('debug-hungry').onclick=()=>s.needs.forEach(n=>{if(n.id!==6&&n.id!==7&&!sim.crew[n.id].ashore)n.hunger=90});
$('debug-tired').onclick=()=>{s.needs.forEach(n=>{if(n.id!==7&&!sim.crew[n.id].ashore){n.fatigue=95;n.hunger=0}});life.state.seconds=14*3600;for(const id of model.jobs.keys())model.cancel(id)};
$('debug-meeting').onclick=()=>{life.state.day++;life.state.seconds=7*3600;model.beginMeeting()};
const lanterns=s.lamps.map(l=>{
 const g=StackShip.group(world.levels[l.deck].base);g.position.set(l.x,0,l.deck||l.x<140?l.z:(l.z>0?38:-38));
 StackShip.batch(g,p=>{p(0,0,0,2,2,21,'#80613f');p(0,0,20,6,6,1,'#302b32');p(0,0,27,6,6,1,'#302b32');for(const x of [-2.4,2.4])p(x,0,21,.8,4,6,'#a98c52')});
 const glow=new THREE.Mesh(new THREE.BoxGeometry(5,6,5),new THREE.MeshBasicMaterial({color:0xffde87}));glow.position.y=24;g.add(glow);
 const light=new THREE.PointLight(0xffc783,0,135,2);light.position.set(0,25,0);/* No unshadowed point light through sealed decks. */
 const pool=new THREE.Mesh(new THREE.CircleGeometry(23,24),new THREE.MeshBasicMaterial({color:0xffac45,transparent:true,opacity:.22,depthWrite:false,blending:THREE.AdditiveBlending}));pool.rotation.x=-Math.PI/2;pool.position.set(0,.8,l.z>0?-12:12);g.add(pool);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32);gradient.addColorStop(0,'rgba(255,236,153,1)');gradient.addColorStop(.2,'rgba(255,178,61,.8)');gradient.addColorStop(1,'rgba(255,115,20,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
 pool.material.map=new THREE.CanvasTexture(canvas);pool.material.opacity=.19;pool.geometry.dispose();pool.geometry=new THREE.PlaneGeometry(l.x<140?32:42,l.deck>0?16:28);
 const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));halo.position.y=24;halo.scale.set(22,22,1);g.add(halo);
 return {glow,light,pool,halo};
});
const transmission={glass:.82,opening:1,timber:0,metal:0};
const outlets=s.lamps.flatMap((l,i)=>[-1,1].map(side=>{
 const cabin=l.deck===0&&l.x<140,chart=l.deck===1&&l.x<178;
 const gun=DeckGuns.row(1,side).reduce((a,b)=>Math.abs(a.x-l.x)<Math.abs(b.x-l.x)?a:b);
 const open=l.deck===1&&Math.abs(gun.x-l.x)<85;
 const material=cabin||chart?'glass':l.deck===0||open?'opening':'timber';
 const x=open?gun.x:l.x,z=side*(cabin?57:StackShip.slice(-32*Math.max(0,l.deck-1)).beam(x)+4.1);
 const g=new THREE.Group();world.levels[l.deck].base.add(g);g.position.set(x,16,z);
 const paneMaterial=new THREE.MeshBasicMaterial({color:0xffd28a,side:THREE.DoubleSide,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
 const pane=new THREE.Group();g.add(pane);
 function windowPane(px,py,pz,w,h){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),paneMaterial);m.position.set(px-x,py-16,pz-z);pane.add(m);}
 if(cabin)for(const px of [89,101,113,125]){const edge=side*(Math.max(52,StackShip.slice(0).beam(px)+3)+4.05);for(const dx of [-2.5,2.5])for(const y of [12,18])windowPane(px+dx,y,edge,3.1,4.3);}
 if(chart)for(const px of [96,122,148])for(const dx of [-5,5]){const edge=side*(StackShip.slice(0).beam(px)+4.05);for(const offset of [-1.8,1.8])for(const y of [14,19])windowPane(px+dx+offset,y,edge,2.3,3.8);}
 return {lamp:i,material,transmission:transmission[material],g,pane,paneMaterial};
}));
const spillLights=[180,400].flatMap(x=>[-1,1].map(side=>{const light=new THREE.PointLight(0xffbf75,0,200,1.8);light.position.set(x,-12,side*62);return light}));
const furniture=StackShip.group(world.levels[0].base);
furniture.name='Rest rigging (no deck stools)';
// The starboard hammock and the climbing lines pass directly in front
// of the fishing camera. Give just those batches their own fade material.
const foreground=[];
function foregroundLine(mesh,x,radius){
 const normal=mesh.material,fade=normal.clone();
 fade.transparent=true;fade.depthWrite=false;
 foreground.push({mesh,x,radius,normal,fade});
}
// Keep the same masts in both shots, and ease the lines back as the
// camera leaves the captain. The sea view uses their normal material.
const stays=world.rig.children.find(o=>o.isLineSegments);
if(stays)foregroundLine(stays);
function clearFishingView(shot,dt){
 const c=sim.crew[6];
 for(const f of foreground){
  const amount=f.mesh===stays?Number(shot==='walk'):
   shot&&c.deck===0?Math.max(0,Math.min(1,(f.radius-Math.abs(c.x-f.x))/18)):0;
  const goal=1-.94*amount;
  if(f.fade.opacity===goal)continue;
  f.fade.opacity+=Math.sign(goal-f.fade.opacity)*Math.min(dt*5,Math.abs(goal-f.fade.opacity));
  f.mesh.material=f.fade.opacity<1?f.fade:f.normal;
 }
}
for(const spot of D.spots.filter(p=>p.pose==='net')){
 const t=DeckRest.target(spot);
 const mesh=StackShip.batch(furniture,p=>{
  for(const x of [spot.x-14,spot.x+14]){p(x,t.z,0,1.5,1.5,48,'#896344');p.line([x,t.z,48],[x,t.z,32],.6,'#dcc18b')}
  for(let x=spot.x-14;x<=spot.x+14;x+=3.5)p.line([x,t.z-6,32],[x,t.z+6,32],.5,'#d8bc83');
  for(let z=t.z-6;z<=t.z+6;z+=3)p.line([spot.x-14,z,32],[spot.x+14,z,32],.5,'#d8bc83');
  for(let y=3;y<=32;y+=3)p.line([spot.x-4,spot.z,y],[spot.x+4,spot.z,y],.6,'#d8bc83');
 });
 if(t.z>0)foregroundLine(mesh,spot.x,48);
}
// Low mast rest straps and the lookout platform are attached to their mast.
const main=world.rig.children.find(o=>o.name==='Rigid mast 286');
for(const p of D.spots.filter(p=>p.pose==='hang')){
 const mast=world.rig.children.find(o=>o.name==='Rigid mast '+p.x);
 if(mast)foregroundLine(StackShip.batch(mast,b=>{for(const x of [-4.5,4.5])b.line([x,12,48],[x,12,28],.7,'#c7ac7b');b(0,12,28,11,2,1,'#ba925d')}),p.x,38);
}
const closeRig=[['main',286],['aft',163],['fore',429]].map(([id,x])=>{
 const group=StackShip.group(world.levels[0].base);
 StackShip.batch(group,p=>{if(id==='main'||id==='fore'){const height=id==='main'?241:195;p(x,-10,0,6,6,height,'#794129');p(x,-10,height-2,22,18,2,'#a27c4f');p.line([x-10,1,height-2],[x-10,1,0],1,'#b49d70')}else{p(x,-10,0,6,6,36,'#794129');p.line([x,-10,35],[x,2,29],1,'#c7ac7b');p.line([x,2,29],[x,2,16],1,'#c7ac7b')}});
 if(id!=='main')StackShip.batch(group,p=>{for(const dx of [-4.5,4.5])p.line([x,-10,35],[x+dx,12,28],.7,'#c7ac7b');p(x,12,28,11,2,1,'#ba925d')});
 return {id,group,x};
});
for(const spot of D.spots.filter(p=>p.pose==='sleep'))StackShip.batch(world.levels[1].base,p=>{p(spot.x,spot.bedZ,spot.height-2,23,11,2,'#e8dfb8');p(spot.x+6,spot.bedZ,spot.height,11,10,1,'#377487');p(spot.x-8,spot.bedZ,spot.height,5,9,2,'#fff4d5');for(const dx of [-11,11])p(spot.x+dx,spot.bedZ,0,1.2,12,spot.height,'#745238')});
const props=sailors.map((m,id)=>{
 const group=StackShip.group(m.root);group.visible=false;
 const bowl=StackShip.batch(group,p=>{p(0,0,-2.2,5.5,5,2.3,'#d7c5a3');p(0,0,.1,4.3,4,.4,'#df9d58')});
 const spoon=StackShip.batch(group,p=>p(0,0,-.5,.85,.85,1,'#b99261'));
 const bottle=StackShip.batch(group,p=>{p(0,0,-2,2.6,2.6,4,'#68b18c');p(0,0,2,1.4,1.4,1.4,'#bcbd91');p(0,1.35,-1,2,.5,2,'#eee3b7')});
 const scope=StackShip.batch(group,p=>{p(2,9.6,13.6,2.6,12,2.6,'#bba26b');p(2,15,13.4,3.2,1.3,3.2,'#443e36');p(3,4.4,12.5,2.5,1.8,1.7,'#bba26b')});
 scope.name='Watch telescope '+id;
 const rag=StackShip.batch(group,p=>p(0,0,-.5,3,3,1,'#e2eddd'));
 const taper=StackShip.batch(group,p=>p(0,0,-.5,.7,.7,1,'#dc9b4e'));
 const ember=StackShip.batch(group,p=>p(0,0,-.8,1.2,1.2,1.6,'#ffdd61'));
 return {group,bowl,spoon,bottle,scope,rag,taper,ember};
});
function refresh(){
 const m=s.meeting;$('routine-overview').textContent='船灯 '+s.lamps.filter(l=>l.lit).length+'/'+s.lamps.length+' · 今日早会 '+({waiting:'尚未开始',gathering:'集合中',open:'等待决策',done:'已散会',deferred:'紧急任务延期'})[m.phase]+' · 治疗每次消耗酒 '+s.treatmentCost;
 $('routine-crew').replaceChildren();
 sim.crew.forEach(c=>{const n=s.needs[c.id],t=rescue.state.tasks[c.id],p=document.createElement('p');p.textContent=c.name+' · '+(n.sick?'生病':'健康')+' · 饥饿 '+Math.round(n.hunger)+' / 疲劳 '+Math.round(n.fatigue)+' · '+(t.action||'舵楼值守')+' — '+(t.reason||'');$('routine-crew').append(p)});
 $('rest-locations').textContent=D.spots.map(p=>p.name+'：'+({rail:'攀上护栏坐歇',net:'攀上绳网躺卧',ram:'爬到撞角休息',sit:'坐姿',lean:'倚靠',lie:'躺卧',hang:'悬索吊环',sleep:'舱内卧铺睡眠'})[p.pose]).join('；');
 $('routine-events').textContent=s.events.join(' / ');
}
const swingRope=new THREE.Line(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array(12),3)),new THREE.LineBasicMaterial({color:0xdfbc80}));swingRope.frustumCulled=false;world.root.add(swingRope);
let ui=0;
function draw(clock,dt){
 swingRope.visible=false;
 // In a close follow shot the full-height mast can screen the entire worker.
 const followed=window.DeckDemo?.pose.follow&&sim.crew[DeckDemo.selection];
 closeRig.forEach(p=>{
  p.group.visible=!world.rig.visible&&(motion.state.gear?.[p.id]?.hp??100)>0;
  if(!p.group.visible||!followed||followed.deck!==0||followed.lookoutDuty||followed.aerialReturn)return;
  const job=model.jobs.get(followed.id);if(job?.kind==='swing'||job?.pose==='hang')return;
  const ray=DeckDemo.camera.getWorldDirection(new THREE.Vector3()).transformDirection(world.root.matrixWorld.clone().invert());
  const dx=p.x-followed.x,dz=-10-followed.z;
  if(dx*ray.x+dz*ray.z<0&&Math.abs(dx*ray.z-dz*ray.x)<11*Math.hypot(ray.x,ray.z))p.group.visible=false;
 });
 const night=1-life.daylight;
 lanterns.forEach((v,i)=>{const lit=s.lamps[i].lit&&!flood.sunk;v.glow.visible=v.pool.visible=v.halo.visible=lit;v.light.intensity=lit?4.8:0;v.halo.scale.setScalar(26);});
 motion.state.lampSpill=outlets.map(o=>{const lit=s.lamps[o.lamp].lit&&!flood.sunk,p=o.g.getWorldPosition(new THREE.Vector3()),strength=lit?o.transmission:0;o.paneMaterial.opacity=strength*.9;o.pane.visible=strength>0&&o.material==='glass';return [p.x,p.z,strength*(.3+.7*night),80];});
 motion.state.daylight=life.daylight;
 const total=motion.state.lampSpill.reduce((n,p)=>n+p[2],0)/outlets.length;
 spillLights.forEach(l=>l.intensity=total*6);
 world.root.userData.lighting={outlets:outlets.map(o=>({material:o.material,transmission:o.transmission,lit:s.lamps[o.lamp].lit})),spill:total};
 meetingDraw();
 for(const [id,kit] of props.entries()){
  kit.group.visible=false;const j=model.jobs.get(id),c=sim.crew[id],m=sailors[id];
  const task=rescue.state.tasks[id];
  if(!j||j.tool||c.moving||!m.root.visible||task.injured||!task.working||task.kind!==j.kind)continue;
  const {hand,bend,bar}=DeckPoses;
  const right=()=>hand(m,id),left=()=>hand(m,id,-1);
  m.parts.armL.rotation.x=m.parts.armR.rotation.x=0;m.parts.body.position.y=0;
  const f=Math.min(1,j.elapsed/3),w=Math.sin(clock*4);
  for(const part of ['bowl','spoon','bottle','scope','rag','taper','ember'])kit[part].visible=false;
  kit.group.visible=true;
  if(kit.ledger)kit.ledger.visible=false;
  if(j.kind==='inventory'){
   // Count the stacked boxes from the near side of the hold. The ledger
   // follows the left hand while the right hand points to each row.
   const ledger=kit.ledger??=StackShip.batch(kit.group,p=>{
    p(0,0,0,5,4,.7,'#603521');p(0,0,.7,4.6,3.5,.25,'#f7e4be');
    for(const y of [-1,0,1])p(0,y,1,3.2,.25,.15,'#704c35');
   });
   m.root.rotation.y=Math.PI+.24*Math.sin(clock*1.4);
   bend(m,.14);m.parts.armL.rotation.x=-1.4;m.parts.armR.rotation.x=-1.25-.45*w;
   ledger.name='Stores ledger '+id;
   ledger.visible=true;ledger.position.copy(left()).add(new THREE.Vector3(1.5,.3,1));
  }
  if(j.kind==='cook'||j.kind==='eat'||j.dining){
   const cook=j.kind==='cook',bite=.5+.5*w;
   if(cook)m.root.rotation.y=Math.PI;
   bend(m,cook?.14:.06);
   m.parts.armL.rotation.x=cook?-1.25:-1.3-.85*bite;
   m.parts.armR.rotation.x=cook?-1.65-.35*w:-1.35-.9*bite;
   kit.bowl.visible=true;kit.bowl.rotation.x=0;kit.bowl.scale.x=1;kit.bowl.position.copy(left()).add(new THREE.Vector3(1.8,.5,1.3));
   if(cook){
    const tip=kit.bowl.position.clone().add(new THREE.Vector3(Math.sin(clock*4)*1.2,0,Math.cos(clock*4)));
    kit.spoon.visible=true;bar(kit.spoon,right(),tip);
   }else{
    kit.bowl.position.copy(right().lerp(left(),.5));kit.bowl.position.z+=1.4;
    kit.bowl.rotation.x=-bite*.38;kit.bowl.scale.x=1.45;
   }
  }
  if(j.kind==='treat'){
   const patient=sim.crew[j.patient],dx=patient.x-c.x,dz=patient.z-c.z;
   m.root.rotation.y=Math.atan2(dx,dz);
   const step=Math.max(0,Math.hypot(dx,dz)-10)*Math.min(1,j.elapsed*2);
   m.root.position.x+=step*Math.sin(m.root.rotation.y);m.root.position.z+=step*Math.cos(m.root.rotation.y);
   bend(m,.34,.92);m.parts.armL.rotation.x=-1.1;m.parts.armR.rotation.x=-1.5+w*.16;
   kit.bottle.visible=kit.rag.visible=true;kit.bottle.position.copy(left());kit.rag.position.copy(right());kit.rag.position.z+=1;
  }
  if(j.kind==='sick'){bend(m,.31+.04*w,.88);m.parts.armL.rotation.x=-.5}
  if(j.kind==='light'){
   const lamp=lanterns[j.lamp].glow.parent.position,dx=lamp.x-c.x,dz=lamp.z-c.z;
   m.root.rotation.y=Math.atan2(dx,dz);m.parts.armR.rotation.x=-2.27-w*.1;
   const wick=new THREE.Vector3(0,24,Math.hypot(dx,dz)-2.4);
   kit.ember.visible=kit.taper.visible=true;kit.ember.position.copy(right()).lerp(wick,Math.min(1,j.elapsed/.85));
   bar(kit.taper,right(),kit.ember.position);
  }
  if(j.kind==='pet'){
   const cat=j.companion,dx=cat.x-c.x,dz=cat.z-c.z;
   if(!cat.moving&&Math.hypot(dx,dz)<=12){
    bend(m,.4,.85);m.parts.armR.rotation.x=-2+.1*w;
    const palm=right(),head=new THREE.Vector3(cat.x+Math.sin(cat.heading)*6,0,cat.z+Math.cos(cat.heading)*6);
    m.root.rotation.y=Math.atan2(head.x-c.x,head.z-c.z)-Math.atan2(palm.x,palm.z);
    const offset=palm.clone().applyAxisAngle(new THREE.Vector3(0,1,0),m.root.rotation.y),f=Math.min(1,j.elapsed);
    m.root.position.x+=(head.x-offset.x-m.root.position.x)*f;m.root.position.z+=(head.z-offset.z-m.root.position.z)*f;
   }
  }
  if(j.kind==='captainWatch'){m.root.rotation.y=Math.PI/2+.55*Math.sin(clock*.6);m.parts.armR.rotation.x=-2.75;}
  if(j.kind==='meeting'){m.root.rotation.y=Math.atan2(310-c.x,-c.z);DeckPoses.gesture(m,id,clock,talk.active,c,sim.crew)}
  if(j.kind==='rest'){
   const r=DeckRest.sample(j);
   if(r){m.root.position.x=r.x;m.root.position.z=r.z;m.root.position.y+=r.height;m.root.rotation.y=r.yaw;
    if(r.climbing){m.parts.armL.rotation.x=-2.5+w*.35;m.parts.armR.rotation.x=-2.5-w*.35;m.parts.legL.rotation.x=w*.45;m.parts.legR.rotation.x=-w*.45;}
    else if(j.pose==='net'){m.root.rotation.z=Math.PI/2;m.parts.armL.rotation.x=-1.8;m.parts.armR.rotation.x=-1.8;}
    else {m.parts.legL.rotation.x=m.parts.legR.rotation.x=-1.5;m.parts.armL.rotation.x=-.6;m.parts.armR.rotation.x=-.4;}
   }
   if(j.pose==='sit'){m.parts.legL.rotation.x=m.parts.legR.rotation.x=-1.5*f;m.root.rotation.y=c.z>0?0:Math.PI;m.root.position.y+=1.4*f}
   if(j.pose==='lean'){m.root.rotation.z=.24*f;m.parts.armL.rotation.x=-.6;m.parts.legR.rotation.x=.3}
   if(j.pose==='lie'){m.root.rotation.z=1.48*f;m.root.position.y+=5*f;m.parts.armL.rotation.x=-1.8;m.parts.armR.rotation.x=-1.8}
   if(j.pose==='sleep'){m.root.position.x+=(j.x+9-m.root.position.x)*f;m.root.position.z+=(j.bedZ-m.root.position.z)*f;m.root.position.y+=(j.height+4)*f;m.root.rotation.y=0;m.root.rotation.z=Math.PI/2*f;m.parts.armL.rotation.x=m.parts.armR.rotation.x=0;m.parts.legL.rotation.x=m.parts.legR.rotation.x=0;m.parts.body.position.y=Math.sin(clock*1.4)*.12;}
   if(j.pose==='hang'){m.root.position.x+=(j.x-m.root.position.x)*f;m.root.position.z+=(12-m.root.position.z)*f;m.root.rotation.y=0;m.root.position.y+=14.6*f;m.parts.armL.rotation.x=m.parts.armR.rotation.x=-3*f;m.parts.legL.rotation.x=.3;m.parts.legR.rotation.x=-.3}
  }
  const a=D.aerial(j);
  if(a){
   m.root.position.x=a.x;m.root.position.z=a.z;m.root.position.y+=a.height;
   m.root.rotation.y=0;
   kit.scope.visible=j.kind==='lookout'&&!j.dining&&(j.mast==='deck'||j.elapsed>=6);
   if(j.kind==='swing'){m.parts.body.rotation.z=a.lean||0;m.parts.armL.rotation.x=-Math.PI+(a.climbing?w*.45:0);m.parts.armR.rotation.x=-Math.PI-(a.climbing?w*.45:0);m.parts.legL.rotation.x=a.climbing?w*.45:.45;m.parts.legR.rotation.x=a.climbing?-w*.45:.35;}
   else if(j.elapsed<6&&j.mast!=='deck'){m.root.rotation.y=Math.PI;m.parts.armL.rotation.x=-2.5+w*.5;m.parts.armR.rotation.x=-2.5-w*.5;m.parts.legL.rotation.x=w*.4;m.parts.legR.rotation.x=-w*.4}
   else if(!j.dining){m.parts.armR.rotation.x=-2.38;m.root.rotation.y=Math.sin(clock*(id===11?.34:.21))*1.3}
   if(a.anchor){swingRope.visible=true;const v=swingRope.geometry.attributes.position.array;v.set([a.anchor.x,m.root.position.y-a.height+a.anchor.y,a.anchor.z,a.x,m.root.position.y+15,a.z,a.x-3.5,m.root.position.y+15,a.z,a.x+3.5,m.root.position.y+15,a.z]);swingRope.geometry.attributes.position.needsUpdate=true;}
  }
 }
 for(const d of s.descents){const m=sailors[d.id];m.root.position.y+=d.height;m.parts.armL.rotation.x=-2.5+Math.sin(clock*5)*.45;m.parts.armR.rotation.x=-2.5-Math.sin(clock*5)*.45;m.parts.legL.rotation.x=Math.sin(clock*5)*.45;m.parts.legR.rotation.x=-Math.sin(clock*5)*.45;}
 for(const fall of s.falls){const m=sailors[fall.id];m.root.position.y+=fall.height;m.root.rotation.z=1-fall.height/20;m.parts.armL.rotation.x=-2.6;m.parts.armR.rotation.x=-2.2;}
 ui+=dt;if(ui>.4){ui=0;if(panel.open)refresh()}
}
return {...model,panel,draw,refresh,foldMeeting,clearFishingView,get lighting(){return world.root.userData.lighting},get visuals(){return lanterns.map(v=>({lit:v.glow.visible,intensity:v.light.intensity,position:v.glow.getWorldPosition(new THREE.Vector3()).toArray(),ancestors:(()=>{const a=[];let p=v.glow;while(p){a.push({name:p.type,visible:p.visible});p=p.parent}return a})()}))}};
};
