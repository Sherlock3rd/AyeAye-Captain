/* The surface buoy, a single dive session and the ship's real cargo ledger. */
window.DeckDiveView=function({motion,ports,journal,life,sim,tasks,orders,ready,prepare,flash,renderer,rejoin,guide,recovered,salvage}){
 const $=id=>document.getElementById(id),D=DeckDive,r=journal.passage,jobs=ports.expeditions;
 const readyPanel=document.createElement('section'),layer=document.createElement('section');
 // Reuse the same paintings as the hold and deck HUD.
 const icon=id=>DeckCargoArt.icon(id,'dive-pixel');
 const pack=icon('main'),oxygen=icon('tank'),lift=icon('hudShip'),kick=icon('fins');
 readyPanel.id='dive-ready';readyPanel.hidden=true;
 readyPanel.innerHTML='<div><small></small><strong></strong></div><button id="dive-launch">下潜</button>';
 layer.id='dive-layer';layer.hidden=true;layer.tabIndex=-1;layer.setAttribute('aria-label','双人潜水');
 layer.innerHTML=`
 <canvas id="dive-water" aria-label="横版潜水。方向键或 WASD 移动，靠近自动搜寻，F 近战攻击，Q 跟随，E 前往采集，数字键操作附近机关，空格冲刺，R 返航，P 暂停。"></canvas>
 <div id="dive-hud">
  <div id="dive-air" class="dive-glass">${oxygen}<div>
   <div><strong id="dive-air-label">预计余时</strong><b id="dive-seconds"></b></div>
   <div id="dive-gauge" role="meter" aria-label="双人共用氧气余量" aria-valuemin="0" aria-valuemax="${D.air}"><i></i></div>
   <section id="buddy-air" hidden><strong></strong><b></b>
    <div id="buddy-gauge" role="meter" aria-label="同伴氧气余量" aria-valuemin="0"><i></i></div>
   </section>
  </div><span id="dive-depth"></span></div>
  <div id="dive-location"></div>
  <div id="dive-pack" class="dive-glass">${pack}<strong></strong><button id="dive-pause" aria-label="暂停潜水" title="暂停 P">Ⅱ</button></div>
  <div id="dive-alert" role="status"></div>
  <section id="dive-puzzle" class="dive-glass" aria-label="遗迹机关" hidden></section>
  <div id="dive-companion" class="dive-glass" role="group" aria-label="同伴指令">
   <div id="buddy-status">${icon('hudCrew')}<strong></strong><span></span></div>
   <button id="buddy-follow" aria-pressed="true" title="跟随并护卫船长，协助战斗">跟随<kbd>Q</kbd></button>
   <button id="buddy-collect" aria-pressed="false" title="派同伴采集附近一件宝物">前往采集<kbd>E</kbd></button>
  </div>
  <div id="dive-controls">
   <button id="dive-attack" aria-label="近战攻击" title="近战攻击 F">${icon('knife')}<span>攻击</span><kbd>F</kbd></button>
   <button id="dive-burst">${kick}<span>冲刺</span><kbd>空格</kbd></button>
   <button id="dive-return">${lift}<span>立刻返航</span><kbd>R</kbd></button>
  </div>
  <div id="dive-stick"><i></i></div>
  <div id="dive-tip"></div>
  <div id="dive-margin" hidden></div>
  <button id="dive-resume" hidden>已暂停　▷ 继续潜水</button>
 </div>
 <div id="dive-ascent" role="status" hidden></div>
 <div id="dive-summary" class="dive-glass" hidden>
  <small></small><h2></h2><div id="dive-rewards"></div><p></p>
  <button id="dive-finish">回到甲板</button>
 </div>`;
 document.body.append(readyPanel,layer);
 const pad=$('dive-stick'),canvas=$('dive-water'),keys=new Set(),stick={x:0,y:0,id:null};
 const scene=DeckDiveScene(canvas,renderer);
 const firstGuide=DeckDiveFirst.guide(layer,scene);
 let waiting=null,shown='',summary=null,prizeJob=null;
 const model=D.create({settle,event});
 const s=model.state;
 const puzzle=DeckDivePuzzle($('dive-puzzle'),model);
 const diveSounds={
  splash:['dive',.79],ladder:['reentry',.52,.87],surface:['splash',.38,.85],
  dash:['kick',.55],bite:['thud',.78],slash:['slash',.42],clash:['clash',.58],
  shark:['rush',.86,1.3],skeleton:['clash',.31,.62],pickup:['bubble',.51,1.09],
  recall:['bubbles',.46,1.18],warning:['bubbles',.76,.82],empty:['rush',.67,.78]
 };
 function event(key){
  if(key==='order')return DeckAudio.effect('click');
  const cue=diveSounds[key];
  if(!cue)return;
  const [clip,level,rate=1]=cue;
  const pan=key==='dash'||key==='slash'?(s.captain?.dir||1)*.23:0;
  DeckAudio.seaEvent(clip,level,pan,rate);
  if(key==='warning'||key==='empty')DeckAudio.seaEvent('bubble',.71,0,key==='empty'?.54:.71);
 }
 const catches=site=>r.state.salvage[site.id]||[];
 const depleted=site=>DeckDiveFirst.is(site)?catches(site).some(DeckDiveFirst.valid):catches(site).length>=D.deposits(site).length;
 const victim=session=>session.victimId===session.crew.id?session.crew:session.captain;
 function settle(kept,session){
  rejoin(session);
  if(session.site.prize){
   // Do not mark a permanent dive site, pay a commission or write the
   // first-dive checkpoint. Only a valid job may credit a boarded item.
   const receipt=salvage.returnDive(prizeJob,kept);prizeJob=null;
   const haul=receipt?[kept[0].name+' ×'+kept[0].n+' · '+DeckSalvage.boxName(receipt.places[0].key)]:[];
   const commission=receipt?'已实收 · 这处藏物已取走':kept.length?'仓位或作业条件有变，藏物仍在原处':'藏物仍在原处，可以再来';
   journal.record(session.site.name+' · '+(session.emergency?victim(session).name+'遇险获救':haul[0]||'空手返航')+'。'+commission,'dive');
   return {stored:receipt?kept:[],missed:receipt?[]:kept,haul,commission};
  }
  const site=session.site,stored=[],missed=[],done=catches(site).slice();
  for(const q of kept){
   if(done.includes(q.id))continue;
   if(q.key==='gold')ports.state.gold+=q.n;
   else if(life.cargo.room(q.key)<q.n||!life.change(q.key,q.n,site.name+'潜水回收')){
    missed.push(q);continue;
   }
   done.push(q.id);stored.push(q);
  }
  if(stored.length){r.state.salvage[site.id]=done;recovered?.(site,stored);}
  const amounts={};for(const q of stored)amounts[q.key]=(amounts[q.key]||0)+q.n;
  const haul=Object.entries(amounts).map(([key,n])=>D.names[key]+' ×'+n);
  if(session.emergency||haul.length)journal.record('在'+site.name+'与'+session.crew.name+'下潜 '+Math.ceil(session.elapsed)+' 秒'+
   '，最深 '+session.deepest.toFixed(1)+' 英寻'+(session.emergency?'，'+session.reason+'。船员救起'+victim(session).name+'，打捞物全部丢失，伤员等待救治':'，安全返航')+'。'+(haul.length?'带回'+haul.join('、')+'。':'')+(missed.length?'仓位不足，部分发现留在水下。':''),'dive');
  const commission=jobs.report(site.id);
  return {stored,missed,haul,commission};
 }
 const outfit=DeckDiveGearView.outfit({ports,sim,confirm:start});
 function candidates(allowStairs=false){
  const fit=c=>!!c&&!c.dead&&!tasks[c.id]?.dead&&!c.ashore&&!c.portAway&&!c.injured&&!tasks[c.id]?.injured&&
   !c.aerialReturn&&!c.recital&&!c.lookoutDuty&&(allowStairs||!c.climbing);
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
  if((site.prize?!ready():here()?.id!==site.id)||!motion.state.anchored||orders.state.anchor||model.active())return false;
  const mate=candidates().find(c=>c.id===draft.mate);
  if(!mate)return flash('船长需要一位健康的船员一同下潜。');
  const job=!site.prize&&jobs.pending(site.id)?DeckExpeditions.get(site.id):null;
  if(!ports.diveGear.save(draft))return flash('装备已变动，请重新整备。');
  if(site.prize&&!(prizeJob=salvage.beginDive(site))){
   flash('请重新确认残骸、锚位和舱位。藏物没有取走。');return false;
  }
  if(!model.start(site,mate,site.prize?[]:catches(site),job,motion.state.shipId,draft)){
   if(prizeJob){salvage.cancel();prizeJob=null;}
   flash('这里已经搜寻完毕。');return false;
  }
  waiting=null;summary=null;shown='';readyPanel.hidden=true;
  prepare();clear();document.body.dataset.diving='true';layer.hidden=false;
  $('dive-location').textContent=site.name;
  $('dive-hud').hidden=true;$('dive-summary').hidden=true;
  const touch=matchMedia('(pointer:coarse)').matches||innerWidth<700;
  const move=touch?'拖动游泳':'WASD 游泳';
  $('dive-tip').textContent=move+' · '+(site.kind==='wreck'?'游近残骸内的箱柜自动搜寻':
   site.kind==='ruin'?'游近石台解谜 · 游开即可离开':'靠近自动搜寻 · 气泡补氧');
  layer.focus({preventScroll:true});draw();return true;
 }
 function plan(site,quick){
  const mate=member();waiting=null;
  if(!mate)return false;
  if(quick&&!DeckDiveFirst.is(site))return start(site,{...ports.diveGear.locker(),mate:mate.id});
  clear();return outfit.show(site,candidates(),mate);
 }
 function wreckReady(){
  if(waiting||model.active()||outfit.open)return '另一项潜水作业正在进行';
  if(member())return '';
  if(member(true))return '船员正在上下甲板，请稍候';
  if(tasks[6]?.injured||sim.crew[6]?.injured)return '船长受伤，请等待治疗';
  return '需要一位健康且空闲的同行船员';
 }
 function launchWreck(site){
  if(!site?.prize||!ready()||wreckReady())return false;
  return plan(site,false);
 }
 function launch(quick=false){
  const p=here(),mate=member()||member(true);
  if(!p||!mate||waiting||model.active()||outfit.open||depleted(p))return false;
  if(!motion.state.anchored||orders.state.anchor||!member()){
   if(!orders.planned().anchor&&!orders.issue('anchor'))return false;
   waiting={id:p.id,quick,mate:mate.id,until:motion.state.time+16};return true;
  }
  return plan(p,quick);
 }
 function surface(){
  if(!model.close())return;
  if(DeckDiveFirst.is(s.site))guide.clear();
  clear();layer.hidden=true;delete document.body.dataset.diving;
  flash(s.emergency?victim(s).name+'受伤 · '+(tasks[victim(s).id]?.reason||'等待船医救治'):s.report?.haul.length?'两人已回到甲板 · 收获已记入船长日志':'两人已回到甲板 · 本次未带回物品');
 }
 function showReady(){
  const p=here();readyPanel.hidden=!p;
  document.body.classList.toggle('at-dive-site',!!p);
  if(!p)return;
  const buddy=member()||member(true),empty=depleted(p);
  const patient=tasks[6]?.injured?sim.crew[6]:motion.state.shipId==='cutter2'&&tasks[7]?.injured?sim.crew[7]:null;
  const note=patient?'等待救治':empty?(p.kind==='harvest'?'已采空':'已搜遍'):waiting?(motion.state.anchored?'等待上甲板':'下锚中'):!buddy?'等待同伴':motion.state.anchored?'下潜整备':'下锚整备';
  const reason=patient?(tasks[patient.id].reason||'等待船医救治'):'';
  const sig=p.id+'-'+note+'-'+buddy?.id+'-'+jobs.report(p.id)+'-'+reason;
  if(sig===shown)return;shown=sig;
  readyPanel.querySelector('small').textContent=patient?patient.name+'受伤 · '+reason:jobs.ready(p.id)?'调查完成 · 到'+jobs.target(p.id).name+'交付':
   (jobs.pending(p.id)?'委托目标':DeckExpeditions.labels[p.kind])+(buddy&&!empty?' · '+buddy.name+'同行':'');
  readyPanel.querySelector('strong').textContent=patient&&reason==='缺少治疗用酒'?'靠港治疗或补充酒':p.name;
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
 // When a thumb is still on the stick, browsers can omit the synthetic
 // click of a second finger. Handle these controls on the pointer itself.
 function bind(id,act,instant){
  const button=$(id);let pointer=null,lastTouch=-Infinity;
  const touch=e=>e.pointerType==='touch'||e.pointerType==='pen';
  button.onpointerdown=e=>{
   if(!touch(e)||button.disabled||pointer!=null)return;
   pointer=e.pointerId;lastTouch=performance.now();
   button.setPointerCapture(pointer);e.preventDefault();
   if(instant)act();
  };
  button.onpointerup=e=>{
   if(pointer!==e.pointerId)return;
   pointer=null;lastTouch=performance.now();
   if(!instant&&!button.disabled&&button.contains(document.elementFromPoint(e.clientX,e.clientY)))act();
  };
  button.onlostpointercapture=button.onpointercancel=e=>{if(e.pointerId===pointer)pointer=null;};
  button.onclick=e=>{
   if(touch(e)||e.detail&&e.pointerType!=='mouse'&&performance.now()-lastTouch<800)return;
   act();
  };
 }
 const command=mode=>model.command(mode,scene.camera);
 bind('buddy-follow',()=>command('follow'),false);
 bind('buddy-collect',()=>command('collect'),false);
 bind('dive-attack',()=>model.attack(),true);
 bind('dive-burst',burst,true);
 bind('dive-return',model.recall,false);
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
  else if(e.code==='Escape'&&s.puzzle)model.leave();
  else if(e.code==='Escape'||e.code==='KeyR')model.recall();
  else if(/^(Digit|Numpad)[1-3]$/.test(e.code)&&s.puzzle)model.press(Number(e.code.at(-1))-1);
  else if(e.code==='KeyQ'||e.code==='KeyE')command(e.code==='KeyQ'?'follow':'collect');
  else if(e.code==='KeyF'||e.code==='KeyJ')model.attack();
  else if(['Space','ShiftLeft','ShiftRight'].includes(e.code))burst();
  else if(!s.paused)keys.add(e.code);
 }
 for(const name of ['keydown','keyup'])window.addEventListener(name,keyboard,true);
 window.addEventListener('blur',clear);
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
  const release=e=>{
   if(e.pointerId!==stick.id)return;
   stick.id=null;stick.x=stick.y=0;pad.querySelector('i').style.transform='';
  };
  node.onpointerup=node.onpointercancel=node.onlostpointercapture=release;
 }
 function drawSummary(){
  if(s.report===summary)return;
  const report=summary=s.report;
  const panel=$('dive-summary');panel.hidden=false;
  panel.querySelector('small').textContent=s.site.name+' · 下潜 '+Math.ceil(s.elapsed)+' 秒 · 最深 '+s.deepest.toFixed(1)+' 英寻';
  panel.querySelector('h2').textContent=s.emergency?victim(s).name+'获救，等待治疗':'两人安全返航';
  panel.classList.toggle('distress',s.emergency);
  const list=$('dive-rewards');list.replaceChildren();
  for(const line of report.haul){
   const row=document.createElement('span');const item=report.stored.find(e=>line.startsWith((e.name||D.names[e.key])+' ×'));
   if(item)row.innerHTML=icon(item.key);row.append(document.createTextNode(line));list.append(row);
  }
  if(s.emergency){
   const loss=document.createElement('div');
   loss.textContent=report.lost?'这次捞到的 '+report.lost+' 份物品全部遗失':'这次没有带回物品';
   list.append(document.createTextNode(s.reason),loss);
  }
  else if(!list.childElementCount)list.textContent='这趟没有带回物品';
  if(report.commission){const note=document.createElement('strong');note.textContent=report.commission;list.append(note);}
  const detail=(s.sealCount?'解开 '+s.sealCount+' 道机关 · ':'')+'船长搜得 '+s.captain.found+' 份 · '+s.crew.name+'搜得 '+s.crew.found+' 份';
  const help=s.victimId===s.crew.id?s.captain:s.crew;
  const medic=s.shipId==='cutter2'?help.name+'会在甲板急救，缺酒时急救需要更久。':'船员已把伤者捞回甲板。请等船医包扎，缺酒时可靠港救治。';
  panel.querySelector('p').textContent=s.emergency?medic+victim(s).name+'康复后才能再次下潜。':
   detail+(!s.site.prize&&report.missed.length?' · 仓位不足，'+report.missed.length+' 份留在原处':'');
  DeckDiveFirst.summary(panel,s);
  $('dive-finish').focus({preventScroll:true});
 }
 function draw(waterline){
  if(!model.active()){
   showReady();
   if(outfit.open&&$('dive-outfit').classList.contains('first-salvage'))guide.point(['#dive-confirm']);
   return;
  }
  const first=DeckDiveFirst.is(s.site);
  const swim=s.phase==='swim';
  $('dive-hud').hidden=!swim;
  if(!swim)layer.classList.remove('low-oxygen');
  const ascent=$('dive-ascent');
  ascent.hidden=s.phase!=='return'&&(s.phase!=='climb'||!s.emergency);
  if(!ascent.hidden){
   ascent.classList.toggle('distress',s.emergency);
   ascent.textContent=s.emergency?(s.phase==='climb'?'船员正在把'+victim(s).name+'拉上甲板':(s.clockPhase>s.ascent*.65?'船员正在接应'+victim(s).name:'失去控制 · 正在上浮')):
    '上浮中 · 剩余氧气 '+Math.ceil(s.o2);
  }
  if(s.phase==='summary'){
   canvas.hidden=true;drawSummary();
   if(first)guide.point(['#dive-finish']);
   return;
  }
  canvas.hidden=s.phase==='climb';
  if(!canvas.hidden)scene.draw(s,waterline);
  const aim=firstGuide(s,model);
  if(first)guide.point(aim?[aim]:null);
  if(!swim)return;
  const seal=!!s.puzzle;
  if(layer.classList.contains('near-seal')!==seal)layer.classList.toggle('near-seal',seal);
  puzzle(s);
  const sec=Math.max(0,Math.ceil(s.seconds)),air=$('dive-air'),gauge=$('dive-gauge');
  const twin=!!s.independentAir,other=$('buddy-air'),bar=$('buddy-gauge');
  other.hidden=!twin;air.classList.toggle('individual',twin);
  $('dive-air-label').textContent=twin?'船长':s.low?'氧气不足':'预计余时';
  gauge.setAttribute('aria-label',twin?'船长氧气余量':'双人共用氧气余量');
  if(twin){
   const mate=s.crew;
   other.querySelector('strong').textContent=mate.name;
   other.querySelector('b').textContent=Math.ceil(mate.seconds)+' 秒';
   other.classList.toggle('low',mate.low);
   bar.setAttribute('aria-valuemax',mate.airMax);bar.setAttribute('aria-valuenow',Math.ceil(mate.o2));
   bar.firstElementChild.style.width=(100*mate.o2/mate.airMax)+'%';
   bar.style.setProperty('--return-air',100*mate.reserve/mate.airMax+'%');
  }
  $('dive-seconds').textContent=sec+' 秒';
  air.classList.toggle('low',twin?s.captain.low:s.low);air.classList.toggle('critical',s.critical);
  layer.classList.toggle('low-oxygen',s.low&&!s.paused);
  gauge.setAttribute('aria-valuemax',s.airMax);gauge.setAttribute('aria-valuenow',Math.ceil(s.o2));
  gauge.firstElementChild.style.width=(s.o2/s.airMax*100)+'%';
  gauge.style.setProperty('--return-air',100*s.reserve/s.airMax+'%');
  const spare=Math.max(0,Math.floor(s.returnSeconds));
  const margin=$('dive-margin');margin.hidden=!s.low||s.paused;
  const atRisk=s.riskId===s.crew.id?s.crew:s.captain;
  const prefix=twin?atRisk.name+'氧气不足 · ':'';
  margin.textContent=prefix+(spare>0?'约 '+spare+' 秒内返航':s.returnSeconds>=0?'立刻返航':s.springs.some(q=>!q.spent)?'返航缺氧 · 找气泡补氧':'余氧不足以返航');
  const depth=$('dive-depth'),rate='耗氧 ×'+Number(s.rate.toFixed(2));
  const level=s.depth.toFixed(1)+' 英寻';
  if(depth.firstChild?.nodeValue!==level||depth.lastElementChild?.textContent!==rate){
   depth.textContent=level;
   const line=document.createElement('small');line.textContent=rate;depth.append(line);
  }
  const zone=s.room?D.rooms[s.room][0]:D.bands[s.band].name;
  $('dive-location').textContent=s.site.name+' · '+zone;
  $('dive-pack').querySelector('strong').textContent=s.haul.length+' / '+s.nodes.length;
  $('dive-resume').hidden=!s.paused;
  $('dive-pause').textContent=s.paused?'▷':'Ⅱ';$('dive-pause').setAttribute('aria-label',s.paused?'继续潜水':'暂停潜水');
  const note=$('dive-alert'),task=s.survey,prize=s.site.prize;
  let hint='';
  if(prize){
   const q=s.nodes[0],dx=q.x-s.captain.x,dy=q.y-s.captain.y;
   const arrow=['→','↘','↓','↙','←','↖','↑','↗'][(Math.round(Math.atan2(dy,dx)*4/Math.PI)+8)%8];
   hint=q.taken?'已装袋 · 安全登船后入仓':Math.hypot(dx,dy)<=D.radius(q)?'搜寻中 · '+q.fixture:
    arrow+' '+DeckSalvage.roomNames[q.room]+'  '+(q.y/D.fathom).toFixed(1)+' 英寻';
  }
  note.hidden=s.ttl<=0&&!task&&!prize||s.paused||seal||s.low;
  if(!note.hidden){
   note.textContent=s.ttl>0?s.message:prize?hint:'委托 · '+task.title+'  '+task.progress+' / '+task.need;
   note.classList.toggle('danger',s.urgent>0||s.sharks.some(h=>h.mode==='warn')||s.skeletons.some(h=>h.mode==='warn'));
  }
  const buddy=$('dive-companion');buddy.querySelector('strong').textContent=s.crew.name;
  buddy.hidden=seal;
  const assigned=s.buddy.mode==='collect';
  $('buddy-status').querySelector('span').textContent=s.crew.working?'采集中':assigned?'前往采集':s.buddy.guarding?'正在护卫':'跟随护卫';
  $('buddy-follow').setAttribute('aria-pressed',String(!assigned));
  $('buddy-collect').setAttribute('aria-pressed',String(assigned));
  $('buddy-follow').disabled=$('buddy-collect').disabled=s.paused||seal;
  const hit=$('dive-attack'),wait=s.captain.attackCooldown;
  hit.disabled=s.paused||s.captain.dash>0||wait>0;
  hit.style.setProperty('--ready',100*(1-wait/DeckDiveCombat.cooldown)+'%');
  hit.classList.toggle('recharging',wait>0);
  $('dive-return').disabled=s.paused;
  $('dive-burst').disabled=s.captain.cooldown>0||s.paused;
  $('dive-burst').querySelector('span').textContent=s.captain.cooldown>0?s.captain.cooldown.toFixed(1)+'s':'冲刺';
  $('dive-tip').hidden=s.elapsed>7||s.found>0||seal||s.low||s.attacks>0||s.burst>0||s.paused;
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
 return {state:s,scene,get preparing(){return outfit.open;},active:model.active,launch,launchWreck,wreckReady,draw,tick,framing,update:dt=>model.update(dt,...direction()),attack:model.attack,command,press:model.press,leave:model.leave,recall:model.recall,burst,pause,close:surface};
};
