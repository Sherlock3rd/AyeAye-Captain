/* The surface buoy, a single dive session and the ship's real cargo ledger. */
window.DeckDiveView=function({motion,ports,journal,life,sim,tasks,orders,ready,prepare,flash,renderer,rejoin}){
 const $=id=>document.getElementById(id),D=DeckDive,r=journal.passage,jobs=ports.expeditions;
 const readyPanel=document.createElement('section'),layer=document.createElement('section');
 // Reuse the same pixel sprites as the hold and deck HUD.
 const icon=id=>DeckCargoArt.icon(id,'dive-pixel');
 const pack=icon('main'),oxygen=icon('watch'),lift=icon('hudShip'),kick=icon('raw');
 readyPanel.id='dive-ready';readyPanel.hidden=true;
 readyPanel.innerHTML='<div><small></small><strong></strong></div><button id="dive-launch">下潜</button>';
 layer.id='dive-layer';layer.hidden=true;layer.tabIndex=-1;layer.setAttribute('aria-label','双人潜水');
 layer.innerHTML=`
 <canvas id="dive-water" aria-label="横版潜水。方向键或 WASD 移动，E 采集，空格冲刺，R 返航，P 暂停。"></canvas>
 <div id="dive-hud">
  <div id="dive-air" class="dive-glass">${oxygen}<div>
   <div><strong>屏息余时</strong><b id="dive-seconds"></b></div>
   <div id="dive-gauge" role="meter" aria-label="双人共用氧气剩余秒数" aria-valuemin="0" aria-valuemax="${D.air}"><i></i></div>
  </div><span id="dive-depth"></span></div>
  <div id="dive-location"></div>
  <div id="dive-pack" class="dive-glass">${pack}<strong></strong><button id="dive-pause" aria-label="暂停潜水" title="暂停 P">Ⅱ</button></div>
  <div id="dive-alert" role="status"></div>
  <div id="dive-companion" class="dive-glass">${icon('hudCrew')}<strong></strong><span></span></div>
  <div id="dive-controls">
   <button id="dive-collect">${pack}<span>指令采集</span><kbd>E</kbd></button>
   <button id="dive-burst">${kick}<span>冲刺</span><kbd>空格</kbd></button>
   <button id="dive-return">${lift}<span>立刻返航</span><kbd>R</kbd></button>
  </div>
  <div id="dive-stick"><i></i></div>
  <div id="dive-tip">WASD 游动　·　点击宝物采集　·　冲刺躲开鲨鱼</div>
  <button id="dive-resume" hidden>已暂停　▷ 继续潜水</button>
 </div>
 <div id="dive-summary" class="dive-glass" hidden>
  <small></small><h2></h2><div id="dive-rewards"></div><p></p>
  <button id="dive-finish">回到甲板</button>
 </div>`;
 document.body.append(readyPanel,layer);
 const pad=$('dive-stick'),canvas=$('dive-water'),keys=new Set(),stick={x:0,y:0,id:null};
 const scene=DeckDiveScene(canvas,renderer);
 let waiting=null,shown='',summary=null;
 const model=D.create({settle,event});
 const s=model.state;
 function event(key){
  if(['splash','dash','bite','ladder'].includes(key))DeckAudio.effect('splash');
  else if(['warning','shark','pickup','order'].includes(key))DeckAudio.effect('click');
 }
 const catches=site=>r.state.salvage[site.id]||[];
 function settle(kept,session){
  rejoin(session);
  const site=session.site,stored=[],missed=[],done=catches(site).slice();
  for(const q of kept){
   if(done.includes(q.id))continue;
   if(q.key==='gold')ports.state.gold+=q.n;
   else if(life.cargo.room(q.key)<q.n||!life.change(q.key,q.n,site.name+'潜水回收')){
    missed.push(q);continue;
   }
   done.push(q.id);stored.push(q);
  }
  r.state.salvage[site.id]=done;
  const amounts={};for(const q of stored)amounts[q.key]=(amounts[q.key]||0)+q.n;
  const haul=Object.entries(amounts).map(([key,n])=>D.names[key]+' ×'+n);
  journal.record('在'+site.name+'与'+session.crew.name+'下潜 '+Math.ceil(session.elapsed)+' 秒'+
   (session.emergency?'，紧急上浮':'，安全返航')+'。'+(haul.length?'带回'+haul.join('、')+'。':'')+(missed.length?'仓位不足，部分发现留在水下。':''),'dive');
  const commission=jobs.report(site.id);
  if(commission)journal.record(commission,'mission');
  return {stored,missed,haul,commission};
 }
 function member(allowStairs=false){
  const fit=c=>!!c&&!c.dead&&!tasks[c.id]?.dead&&!c.ashore&&!c.portAway&&!c.injured&&!tasks[c.id]?.injured&&
   !c.aerialReturn&&!c.lookoutDuty&&(allowStairs||!c.climbing);
  if(!fit(sim.crew[6]))return null;
  if(waiting&&fit(sim.crew[waiting.mate]))return sim.crew[waiting.mate];
  if(motion.state.shipId==='cutter2')return fit(sim.crew[7])?sim.crew[7]:null;
  const available=sim.crew.filter(c=>c.id!==6&&c.id!==7&&fit(c));
  return available.find(c=>c.deck===0&&!tasks[c.id]?.working)||available.find(c=>!tasks[c.id]?.working)||available[0];
 }
 function here(){
  const p=r.siteHere();
  return DeckPassage.divable(p)&&!journal.state.target&&motion.state.speed<.7&&
   ports.state.phase==='sailing'&&ready()?p:null;
 }
 function start(site){
  const mate=member();
  if(!mate)return flash('船长需要一位健康的船员一同下潜。');
  const job=jobs.pending(site.id)?DeckExpeditions.get(site.id):null;
  if(!model.start(site,mate,catches(site),job,motion.state.shipId))return flash('这里已经搜寻完毕。');
  waiting=null;summary=null;shown='';readyPanel.hidden=true;
  prepare();clear();document.body.dataset.diving='true';layer.hidden=false;
  $('dive-location').textContent=site.name;
  $('dive-hud').hidden=true;$('dive-summary').hidden=true;
  $('dive-tip').textContent=matchMedia('(pointer:coarse)').matches||innerWidth<700?'拖动游动 · 轻触宝物采集 · 冲刺躲开鲨鱼':'WASD 游动　·　点击宝物采集　·　冲刺躲开鲨鱼';
  layer.focus({preventScroll:true});draw();return true;
 }
 function launch(){
  const p=here(),mate=member()||member(true);
  if(!p||!mate||waiting)return false;
  if(!motion.state.anchored||orders.state.anchor||!member()){
   if(!orders.planned().anchor&&!orders.issue('anchor'))return false;
   waiting={id:p.id,mate:mate.id,until:motion.state.time+16};return true;
  }
  return start(p);
 }
 function surface(){
  if(!model.close())return;
  clear();layer.hidden=true;delete document.body.dataset.diving;
  flash('两人已回到甲板 · 收获已记入船长日志');
 }
 function showReady(){
  const p=here();readyPanel.hidden=!p;
  document.body.classList.toggle('at-dive-site',!!p);
  if(!p)return;
  const buddy=member()||member(true),empty=catches(p).length>=D.deposits(p).length;
  const note=empty?'已采空':waiting?(motion.state.anchored?'等待上甲板':'下锚中'):!buddy?'等待同伴':motion.state.anchored?'下潜':'下锚下潜';
  const sig=p.id+'-'+note+'-'+buddy?.id+'-'+jobs.report(p.id);
  if(sig===shown)return;shown=sig;
  readyPanel.querySelector('small').textContent=jobs.ready(p.id)?'调查完成 · 到'+jobs.target(p.id).name+'交付':
   (jobs.pending(p.id)?'委托目标':DeckExpeditions.labels[p.kind])+(buddy&&!empty?' · '+buddy.name+'同行 · '+D.air+' 秒':'');
  readyPanel.querySelector('strong').textContent=p.name;
  $('dive-launch').textContent=note;$('dive-launch').disabled=empty||!buddy||!!waiting;
 }
 function tick(){
  if(waiting){
   // A stair crossing can start while the anchor chain is paying out.
   // Wait for clear footing, but never dive after a new sailing order.
   if(r.siteHere()?.id!==waiting.id||journal.state.target||ports.state.phase!=='sailing'||
    !orders.planned().anchor||ports.inBattle()||ports.sinking()||motion.state.vortex)waiting=null;
   else if(motion.state.time>waiting.until){
    waiting=null;flash('下潜暂缓 · 等船长和同伴都能行动后再试。');
   }else if(motion.state.anchored&&!orders.state.anchor&&member()){
    const p=here();if(p)start(p);
   }
  }
 }
 function direction(){
  const held=(a,b)=>keys.has(a)||keys.has(b)?1:0;
  return [stick.x+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'),stick.y+held('KeyS','ArrowDown')-held('KeyW','ArrowUp')];
 }
 function clear(){
  keys.clear();stick.id=null;stick.x=stick.y=0;
  pad.querySelector('i').style.transform='';
 }
 function pause(){clear();model.pause();if(!s.paused)layer.focus({preventScroll:true});}
 function burst(){model.dash(...direction());}
 $('dive-launch').onclick=launch;
 $('dive-collect').onclick=()=>model.order();
 $('dive-burst').onclick=burst;
 $('dive-return').onclick=model.recall;
 $('dive-pause').onclick=pause;$('dive-resume').onclick=pause;
 $('dive-finish').onclick=surface;
 function keyboard(e){
  if(!model.active()||e.ctrlKey||e.altKey||e.metaKey)return;
  e.stopImmediatePropagation();
  if(e.code==='Tab'||e.code==='Enter'&&e.target.closest?.('button'))return;
  e.preventDefault();if(e.type==='keyup'){keys.delete(e.code);return;}
  if(e.repeat)return;
  if(s.phase==='summary'){if(['Escape','KeyR','Enter','Space'].includes(e.code))surface();return;}
  if(e.code==='KeyP'||s.paused&&['Escape','Space'].includes(e.code))pause();
  else if(e.code==='Escape'||e.code==='KeyR')model.recall();
  else if(e.code==='KeyE')model.order();
  else if(['Space','ShiftLeft','ShiftRight'].includes(e.code))burst();
  else if(!s.paused)keys.add(e.code);
 }
 for(const name of ['keydown','keyup'])window.addEventListener(name,keyboard,true);
 window.addEventListener('blur',clear);
 function point(e){
  const p=scene.worldAt(e.clientX,e.clientY),q=model.nearest(p);
  if(q&&Math.hypot(p.x-q.x,p.y-q.y)*scene.camera.scale<maxReach())model.order(q.id);
  else model.moveTo(p.x,p.y);
 }
 const maxReach=()=>Math.max(30,scene.camera.scale*38);
 function drag(e){
  if(e.pointerId!==stick.id)return;
  const x=e.clientX-stick.ox,y=e.clientY-stick.oy,len=Math.max(26,Math.hypot(x,y));
  if(Math.hypot(x,y)>6)stick.moved=true;
  if(!stick.moved)return;
  stick.x=x/len;stick.y=y/len;
  pad.querySelector('i').style.transform='translate('+stick.x*23+'px,'+stick.y*23+'px)';
 }
 for(const node of [pad,canvas]){
  node.onpointerdown=e=>{
   if(!model.playing()||stick.id!=null||e.button!==0)return;
   e.preventDefault();node.setPointerCapture(e.pointerId);
   const rect=pad.getBoundingClientRect();
   Object.assign(stick,{id:e.pointerId,moved:node===pad,
    ox:node===pad?rect.left+rect.width/2:e.clientX,oy:node===pad?rect.top+rect.height/2:e.clientY});
   drag(e);
  };
  node.onpointermove=drag;
  node.onpointerup=e=>{if(e.pointerId!==stick.id)return;if(!stick.moved)point(e);clear();};
  node.onpointercancel=node.onlostpointercapture=e=>{if(e.pointerId===stick.id)clear();};
 }
 function drawSummary(){
  if(s.report===summary)return;
  const report=summary=s.report;
  const panel=$('dive-summary');panel.hidden=false;
  panel.querySelector('small').textContent=s.site.name+' · 下潜 '+Math.ceil(s.elapsed)+' 秒';
  panel.querySelector('h2').textContent=s.emergency?'氧气耗尽，紧急上浮':'两人安全返航';
  const list=$('dive-rewards');list.replaceChildren();
  for(const line of report.haul){
   const row=document.createElement('span');const item=report.stored.find(e=>line.startsWith(D.names[e.key]+' ×'));
   if(item)row.innerHTML=icon(item.key);row.append(document.createTextNode(line));list.append(row);
  }
  if(!list.childElementCount)list.textContent='这趟没有带回物品';
  if(report.commission){const note=document.createElement('strong');note.textContent=report.commission;list.append(note);}
  panel.querySelector('p').textContent='船长采集 '+s.captain.found+' 处 · '+s.crew.name+'采集 '+s.crew.found+' 处'+
   (report.lost?' · 紧急上浮遗失 '+report.lost+' 份':'')+(report.missed.length?' · 仓位不足，'+report.missed.length+' 份留在原处':'');
  $('dive-finish').focus({preventScroll:true});
 }
 function draw(waterline){
  if(!model.active()){showReady();return;}
  const swim=s.phase==='swim';
  $('dive-hud').hidden=!swim;
  if(s.phase==='summary'){canvas.hidden=true;drawSummary();return;}
  canvas.hidden=s.phase==='climb';
  if(!canvas.hidden)scene.draw(s,waterline);
  if(!swim)return;
  const sec=Math.max(0,Math.ceil(s.o2));
  $('dive-seconds').textContent=sec+' 秒';$('dive-air').classList.toggle('low',s.o2<=12);
  $('dive-gauge').setAttribute('aria-valuenow',sec);$('dive-gauge').firstElementChild.style.width=(s.o2/D.air*100)+'%';
  $('dive-depth').textContent=(s.captain.y/31).toFixed(1)+' 英寻';
  $('dive-pack').querySelector('strong').textContent=s.haul.length+' / '+s.nodes.length;
  $('dive-resume').hidden=!s.paused;
  $('dive-pause').textContent=s.paused?'▷':'Ⅱ';$('dive-pause').setAttribute('aria-label',s.paused?'继续潜水':'暂停潜水');
  const note=$('dive-alert'),task=s.survey;
  note.hidden=s.ttl<=0&&!task||s.paused;
  if(!note.hidden){
   note.textContent=s.ttl>0?s.message:'委托 · '+task.title+'  '+task.progress+' / '+task.need;
   note.classList.toggle('danger',s.low||s.urgent>0||s.sharks.some(h=>h.mode==='warn'));
  }
  const buddy=$('dive-companion');buddy.querySelector('strong').textContent=s.crew.name;
  buddy.querySelector('span').textContent=s.crew.working?'正在采集':s.crew.job!=null?'游向目标':s.order==='follow'?'跟随船长':'搜寻附近宝物';
  const busy=s.captain.working;
  $('dive-collect').disabled=!model.free().length||s.paused;
  $('dive-collect').querySelector('span').textContent=busy?'采集中':!model.free().length?'已采空':'指令采集';
  $('dive-burst').disabled=s.captain.cooldown>0||s.paused;
  $('dive-burst').querySelector('span').textContent=s.captain.cooldown>0?s.captain.cooldown.toFixed(1)+'s':'冲刺';
  $('dive-tip').hidden=s.elapsed>7||s.cmd>0||s.burst>0||s.paused;
 }
 function framing(){
  const p=here();
  if(model.active()&&s.phase!=='summary'){
   return smooth(D.immersion(s));
  }
  return p?0:null;
 }
 function smooth(n){n=Math.min(1,Math.max(0,n));return n*n*(3-2*n);}
 return {state:s,scene,active:model.active,launch,draw,tick,framing,update:dt=>model.update(dt,...direction()),order:model.order,recall:model.recall,moveTo:model.moveTo,burst,pause,close:surface};
};
