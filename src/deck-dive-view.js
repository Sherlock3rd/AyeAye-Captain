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
 <canvas id="dive-water" aria-label="横版潜水。方向键或 WASD 移动，靠近自动采集，E 导航或互动，数字键切舱或操作机关，空格冲刺，R 返航，P 暂停。"></canvas>
 <div id="dive-hud">
  <div id="dive-air" class="dive-glass">${oxygen}<div>
   <div><strong id="dive-air-label">预计余时</strong><b id="dive-seconds"></b></div>
   <div id="dive-gauge" role="meter" aria-label="双人共用氧气余量" aria-valuemin="0" aria-valuemax="${D.air}"><i></i></div>
  </div><span id="dive-depth"></span></div>
  <div id="dive-location"></div>
  <div id="dive-pack" class="dive-glass">${pack}<strong></strong><button id="dive-pause" aria-label="暂停潜水" title="暂停 P">Ⅱ</button></div>
  <div id="dive-alert" role="status"></div>
  <div id="dive-rooms" aria-label="选择船舱" hidden>${Object.entries(D.rooms).map(([key,[name]],i)=>
    '<button data-room="'+key+'"><kbd>'+(i+1)+'</kbd>'+name+'<small></small></button>').join('')}</div>
  <section id="dive-puzzle" class="dive-glass" aria-label="遗迹机关" hidden></section>
  <div id="dive-companion" class="dive-glass">${icon('hudCrew')}<strong></strong><span></span></div>
  <div id="dive-controls">
   <button id="dive-collect">${pack}<span>游向目标</span><kbd>E</kbd></button>
   <button id="dive-burst">${kick}<span>冲刺</span><kbd>空格</kbd></button>
   <button id="dive-leave" hidden><span></span><kbd>Esc</kbd></button>
   <button id="dive-return">${lift}<span>立刻返航</span><kbd>R</kbd></button>
  </div>
  <div id="dive-stick"><i></i></div>
  <div id="dive-tip">WASD 游动　·　靠近自动采集　·　冲刺躲开鲨鱼</div>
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
 const puzzle=DeckDivePuzzle($('dive-puzzle'),model);
 const tabs=Array.from($('dive-rooms').querySelectorAll('button'));
 for(const tab of tabs)tab.onclick=()=>{clear();model.room(tab.dataset.room);};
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
   '，最深 '+session.deepest.toFixed(1)+' 英寻'+(session.emergency?'，紧急上浮':'，安全返航')+'。'+(haul.length?'带回'+haul.join('、')+'。':'')+(missed.length?'仓位不足，部分发现留在水下。':''),'dive');
  const commission=jobs.report(site.id);
  if(commission)journal.record(commission,'mission');
  return {stored,missed,haul,commission};
 }
 const outfit=DeckDiveGearView.outfit({ports,sim,confirm:start});
 function candidates(allowStairs=false){
  const fit=c=>!!c&&!c.dead&&!tasks[c.id]?.dead&&!c.ashore&&!c.portAway&&!c.injured&&!tasks[c.id]?.injured&&
   !c.aerialReturn&&!c.lookoutDuty&&(allowStairs||!c.climbing);
  if(!fit(sim.crew[6]))return [];
  if(motion.state.shipId==='cutter2')return fit(sim.crew[7])?[sim.crew[7]]:[];
  return sim.crew.filter(c=>c.id!==6&&c.id!==7&&fit(c));
 }
 function member(allowStairs=false){
  const available=candidates(allowStairs);
  if(!available.length)return null;
  const preferred=waiting?.mate??ports.diveGear.locker().mate;
  return available.find(c=>c.id===preferred)||available.find(c=>c.deck===0&&!tasks[c.id]?.working)||available.find(c=>!tasks[c.id]?.working)||available[0];
 }
 function here(){
  const p=r.siteHere();
  return DeckPassage.divable(p)&&!journal.state.target&&motion.state.speed<.7&&
   ports.state.phase==='sailing'&&ready()?p:null;
 }
 function start(site,draft){
  if(here()?.id!==site.id||!motion.state.anchored||orders.state.anchor||model.active())return false;
  const mate=candidates().find(c=>c.id===draft.mate);
  if(!mate)return flash('船长需要一位健康的船员一同下潜。');
  const job=jobs.pending(site.id)?DeckExpeditions.get(site.id):null;
  if(!ports.diveGear.save(draft))return flash('装备已变动，请重新整备。');
  if(!model.start(site,mate,catches(site),job,motion.state.shipId,draft))return flash('这里已经搜寻完毕。');
  waiting=null;summary=null;shown='';readyPanel.hidden=true;
  prepare();clear();document.body.dataset.diving='true';layer.hidden=false;
  $('dive-location').textContent=site.name;
  $('dive-hud').hidden=true;$('dive-summary').hidden=true;
  const touch=matchMedia('(pointer:coarse)').matches||innerWidth<700;
  $('dive-tip').textContent=site.kind==='wreck'?'前往舱门，进入沉船搜查各舱室':
   site.kind==='ruin'?'解开主机关取回遗物 · 两侧另有宝藏':
   touch?'拖动游泳 · 靠近自动采集 · 气泡补氧':'WASD 游泳　·　靠近自动采集　·　冲刺躲鲨鱼';
  layer.focus({preventScroll:true});draw();return true;
 }
 function plan(site,quick){
  const mate=member();waiting=null;
  if(!mate)return false;
  if(quick)return start(site,{...ports.diveGear.locker(),mate:mate.id});
  clear();return outfit.show(site,candidates(),mate);
 }
 function launch(quick=false){
  const p=here(),mate=member()||member(true);
  if(!p||!mate||waiting||model.active()||outfit.open||catches(p).length>=D.deposits(p).length)return false;
  if(!motion.state.anchored||orders.state.anchor||!member()){
   if(!orders.planned().anchor&&!orders.issue('anchor'))return false;
   waiting={id:p.id,quick,mate:mate.id,until:motion.state.time+16};return true;
  }
  return plan(p,quick);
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
  const note=empty?(p.kind==='harvest'?'已采空':'已搜遍'):waiting?(motion.state.anchored?'等待上甲板':'下锚中'):!buddy?'等待同伴':motion.state.anchored?'下潜整备':'下锚整备';
  const sig=p.id+'-'+note+'-'+buddy?.id+'-'+jobs.report(p.id);
  if(sig===shown)return;shown=sig;
  readyPanel.querySelector('small').textContent=jobs.ready(p.id)?'调查完成 · 到'+jobs.target(p.id).name+'交付':
   (jobs.pending(p.id)?'委托目标':DeckExpeditions.labels[p.kind])+(buddy&&!empty?' · '+buddy.name+'同行':'');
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
    const p=here();if(p)plan(p,waiting.quick);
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
 $('dive-launch').onclick=()=>launch();
 $('dive-collect').onclick=()=>model.order();
 $('dive-burst').onclick=burst;
 $('dive-leave').onclick=()=>{clear();model.leave();};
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
  else if(e.code==='Escape'&&s.area!=='sea'){clear();model.leave();}
  else if(e.code==='Escape'||e.code==='KeyR')model.recall();
  else if(/^(Digit|Numpad)[1-4]$/.test(e.code)){
   const i=Number(e.code.at(-1))-1;
   if(s.area==='cabin')model.room(tabs[i].dataset.room);
   else if(s.area==='puzzle')model.press(i);
  }
  else if(e.code==='KeyE')model.order();
  else if(['Space','ShiftLeft','ShiftRight'].includes(e.code))burst();
  else if(!s.paused)keys.add(e.code);
 }
 for(const name of ['keydown','keyup'])window.addEventListener(name,keyboard,true);
 window.addEventListener('blur',clear);
 function point(e){
  const marker=scene.markerAt(e.clientX,e.clientY);
  if(marker){model.order(marker.id);return;}
  const p=scene.worldAt(e.clientX,e.clientY),q=model.nearest(p);
  if(q&&Math.hypot(p.x-q.x,p.y-q.y)*scene.camera.scale<maxReach(q))model.order(q.id);
  else model.moveTo(p.x,p.y);
 }
 const maxReach=q=>Math.max(30,scene.camera.scale*(q.fixture?97:q.gate?69:38));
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
   if(!model.playing()||s.area==='puzzle'||stick.id!=null||e.button!==0)return;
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
  panel.querySelector('small').textContent=s.site.name+' · 下潜 '+Math.ceil(s.elapsed)+' 秒 · 最深 '+s.deepest.toFixed(1)+' 英寻';
  panel.querySelector('h2').textContent=s.emergency?'氧气耗尽，紧急上浮':'两人安全返航';
  const list=$('dive-rewards');list.replaceChildren();
  for(const line of report.haul){
   const row=document.createElement('span');const item=report.stored.find(e=>line.startsWith(D.names[e.key]+' ×'));
   if(item)row.innerHTML=icon(item.key);row.append(document.createTextNode(line));list.append(row);
  }
  if(!list.childElementCount)list.textContent='这趟没有带回物品';
  if(report.commission){const note=document.createElement('strong');note.textContent=report.commission;list.append(note);}
  const detail=s.site.kind==='wreck'?'舱内搜查 '+s.found+' 处':s.site.kind==='ruin'?'解开 '+s.sealCount+' 道机关 · 找到 '+s.found+' 份宝物':
   '船长采集 '+s.captain.found+' 处 · '+s.crew.name+'采集 '+s.crew.found+' 处';
  panel.querySelector('p').textContent=detail+
   (report.lost?' · 紧急上浮遗失 '+report.lost+' 份':'')+(report.missed.length?' · 仓位不足，'+report.missed.length+' 份留在原处':'');
  $('dive-finish').focus({preventScroll:true});
 }
 function draw(waterline){
  if(!model.active()){showReady();return;}
  const swim=s.phase==='swim';
  $('dive-hud').hidden=!swim;
  if(!swim)layer.classList.remove('low-oxygen');
  if(s.phase==='summary'){canvas.hidden=true;drawSummary();return;}
  canvas.hidden=s.phase==='climb';
  if(!canvas.hidden)scene.draw(s,waterline);
  if(!swim)return;
  if(layer.dataset.area!==s.area){clear();layer.dataset.area=s.area;}
  const cabin=s.area==='cabin',seal=s.area==='puzzle',outside=s.area==='sea';
  puzzle(s);
  $('dive-rooms').hidden=!cabin||s.paused;
  if(cabin)for(const tab of tabs){
   const key=tab.dataset.room,available=s.nodes.filter(q=>q.room===key&&!q.taken);
   const chosen=key===s.room,marked=available.some(q=>q.marked);
   tab.setAttribute('aria-pressed',String(chosen));
   tab.classList.toggle('mission',marked);
   tab.querySelector('small').textContent=marked?'委托':available.length?'余 '+available.length:'已搜完';
  }
  $('dive-leave').hidden=outside||s.paused;
  $('dive-leave').querySelector('span').textContent=cabin?'离开船舱':'离开机关';
  $('dive-stick').hidden=seal;
  $('dive-collect').hidden=seal;
  $('dive-burst').hidden=!outside;
  const sec=Math.max(0,Math.ceil(s.seconds)),air=$('dive-air'),gauge=$('dive-gauge');
  $('dive-air-label').textContent=s.low?'氧气不足':'预计余时';
  $('dive-seconds').textContent=sec+' 秒';
  air.classList.toggle('low',s.low);air.classList.toggle('critical',s.critical);
  layer.classList.toggle('low-oxygen',s.low&&!s.paused);
  gauge.setAttribute('aria-valuemax',s.airMax);gauge.setAttribute('aria-valuenow',Math.ceil(s.o2));
  gauge.firstElementChild.style.width=(s.o2/s.airMax*100)+'%';
  const depth=$('dive-depth'),rate='耗氧 ×'+Number(s.rate.toFixed(2));
  const level=cabin?D.rooms[s.room][0]:s.depth.toFixed(1)+' 英寻';
  if(depth.firstChild?.nodeValue!==level||depth.lastElementChild?.textContent!==rate){
   depth.textContent=level;
   const line=document.createElement('small');line.textContent=rate;depth.append(line);
  }
  $('dive-location').textContent=s.site.name+(s.site.kind==='harvest'?' · '+D.bands[s.band].name:'');
  $('dive-pack').querySelector('strong').textContent=s.haul.length+' / '+s.nodes.length;
  $('dive-resume').hidden=!s.paused;
  $('dive-pause').textContent=s.paused?'▷':'Ⅱ';$('dive-pause').setAttribute('aria-label',s.paused?'继续潜水':'暂停潜水');
  const note=$('dive-alert'),task=s.survey;
  note.hidden=s.ttl<=0&&!task||s.paused||seal;
  if(!note.hidden){
   note.textContent=s.ttl>0?s.message:'委托 · '+task.title+'  '+task.progress+' / '+task.need;
   note.classList.toggle('danger',s.low||s.urgent>0||outside&&s.sharks.some(h=>h.mode==='warn'));
  }
  const buddy=$('dive-companion');buddy.querySelector('strong').textContent=s.crew.name;
  buddy.hidden=seal;
  buddy.querySelector('span').textContent=s.gates.length?(cabin?'协助搜舱':'跟随船长'):
   s.crew.working?'正在采集':s.crew.job!=null?'游向目标':s.order==='follow'?'跟随船长':'搜寻附近宝物';
  const busy=s.captain.working;
  const next=model.nearest();
  $('dive-collect').disabled=!next||s.paused;
  let action;
  if(cabin)action=busy?'搜查中':next?'搜'+next.fixture:'本舱已搜完';
  else if(s.gates.length)action=!next?'已搜遍':s.site.kind==='wreck'?'进入船舱':'查看'+next.name;
  else action=busy?'采集中':next?'游向目标':model.free().length?'需要工具':'已采空';
  $('dive-collect').querySelector('span').textContent=action;
  $('dive-burst').disabled=s.captain.cooldown>0||s.paused;
  $('dive-burst').querySelector('span').textContent=s.captain.cooldown>0?s.captain.cooldown.toFixed(1)+'s':'冲刺';
  $('dive-tip').hidden=s.elapsed>7||s.cmd>0||s.burst>0||s.paused;
 }
 function framing(){
  if(outfit.open)return 0;
  const p=here();
  if(model.active()&&s.phase!=='summary'){
   return smooth(D.immersion(s));
  }
  return p?0:null;
 }
 function smooth(n){n=Math.min(1,Math.max(0,n));return n*n*(3-2*n);}
 return {state:s,scene,get preparing(){return outfit.open;},active:model.active,launch,draw,tick,framing,update:dt=>model.update(dt,...direction()),order:model.order,room:model.room,press:model.press,leave:model.leave,recall:model.recall,moveTo:model.moveTo,burst,pause,close:surface};
};
