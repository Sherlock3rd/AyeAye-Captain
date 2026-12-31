/* The first commission follows the actual dive ledger, casts and rail jobs.
 * Existing fishing contracts without the lead still sail directly to the fishery. */
window.DeckFishMission=function({fte,diveReady,motion,life,living,orders,ports,shore,journal,kraken,flood,view,fold,clearInput}){
 const $=id=>document.getElementById(id),s=motion.state,spot=DeckWorld.targets.fish;
 const note=$('fte-briefing'),guide=fte.guide,meter=document.createElement('aside');
 meter.id='fish-watch';meter.hidden=true;meter.setAttribute('aria-label','银鳞渔场');
 meter.innerHTML='<div><b>银鳞渔场</b><strong></strong></div><progress max="3" value="0" aria-label="已钓获鲜鱼"></progress><div class="fish-line"><span></span><small></small></div><i><em></em></i>';
 document.body.append(meter);
 const total=meter.querySelector('strong'),fill=meter.querySelector('progress'),status=meter.querySelector('span'),count=meter.querySelector('small'),cast=meter.querySelector('em');
 const copy=DeckFirstStory.text;
 const mission=()=>ports.contracts().find(m=>m.id==='fish'&&m.status==='active');
 const active=()=>!fte.active()&&!ports.inBattle()&&!orders.state.battle&&!kraken.active()&&!flood.sinking;
 const passage=journal.passage;
 const onShallow=()=>passage.siteHere()===DeckPassage.firstDive&&!journal.state.target&&s.speed<.7;
 const near=()=>DeckWorld.dist(s,spot)<=spot.r;
 const reached=()=>journal.passage.state.stop==='fishing'&&!journal.state.target&&s.speed<.7&&near();
 const busy=()=>!!(orders.state.anchor||['anchor','weigh'].includes(orders.state.pending)||orders.state.queue.some(k=>['anchor','weigh'].includes(k)));
 let opening=0,flight=0,lastRun=null,owned=false,lastStop='';
 function tell(key,text,focus){
  clearInput();guide.clear();note.dataset.fish=key;
  DeckDialogueWindow.mount(note,{kind:'brief',id:7,name:'吉布斯',text,focus,tap:true,onNext(){
   clearInput();delete note.dataset.fish;note.close();
  }});
  note.showModal();
 }
 function tick(dt){
  const m=mission();
  if(!m||!active()||ports.state.docked){opening=flight=0;return;}
  if(lastRun!==m.run){lastRun=m.run;flight=opening=0;}
  if(document.querySelector('dialog[open]')||living.fishing.stats.active)return;
  if(m.firstSalvage){
   if(passage.firstSalvage()==='pending'){
    flight=opening=0;
    if(!m.diveTold&&onShallow()&&!busy()&&diveReady()){
     m.diveTold=true;
     const launch=s.anchored?'下潜整备':'下锚整备';
     tell('salvage',copy.dive.replace('{整备}',launch),launch);
    }
    return;
   }
   if(!m.pearlTold&&passage.state.stop===DeckPassage.firstDive.id&&!journal.state.target){
    m.pearlTold=true;
    tell('pearl',copy.pearl,'银鳞渔场');
    return;
   }
  }
  if(m.caught>=3){
   flight=opening=0;
   if(!m.deliveryTold&&!journal.state.target&&journal.passage.state.stop==='fishing'){
    m.deliveryTold=true;
    tell('deliver',m.firstSalvage?DeckFirstStory.haul(m,passage.required()?.id===DeckWorld.targets.pirate.id):'三尾鲜鱼齐了！打开海图，直接点「铁湾港」。我会带船穿过双灯海峡。靠岸后去委托所领赏。');
   }
   return;
  }
  if(!reached()||busy()){flight=opening=0;return;}
  if(!s.anchored){
   if(!m.anchorTold){m.anchorTold=true;tell('anchor',m.firstSalvage?copy.anchor:'银鳞渔场到了！收了帆，海浪照样会把咱们推走。打开船长命令，点一下「下锚」，我让伙计们去船边下竿。');}
   return;
  }
  if(!m.invited&&s.fishWatch&&s.speed<.2){
   if(!opening){fold('helm',true);view('ship');opening=1;}
   flight=Math.min(2.5,flight+dt);
   if(flight>=2.49){
    m.invited=true;opening=0;flight=0;
    tell('invite',m.firstSalvage?copy.invite:'伙计们自备钓具。点「船长钓鱼」来帮忙，每一竿要用一份船长专用鱼饵。浮漂一沉就提竿，按住收线，张力高了就松手。');
   }
  }
 }
 function camera(w,h){
  if(!opening||!s.fishWatch||living.fishing.stats.active)return;
  const t=Math.min(1,Math.max(0,(flight-.55)/1.8)),u=t*t*(3-2*t);
  return {x:313,y:10+32*u,z:20*(1-u),fit:Math.min((w-34)/(176+400*u),Math.max(140,h-200)/(130+164*u)),dx:0,dy:10};
 }
 function drawMeter(m,place=spot,need=3){
  const jobs=[...living.routine.jobs].filter(([,j])=>j.contract===m.run);
  const working=jobs.filter(([,j])=>j.started);
  const progress=Math.min(1,Math.max(0,...working.map(([,j])=>j.elapsed/DeckRoutine.durations.fishing)));
  const n=m.caught;
  meter.setAttribute('aria-label',place.name);meter.querySelector('b').textContent=place.name;
  fill.max=need;fill.value=n;total.textContent=Math.min(need,n)+' / '+need+' 尾';
  count.textContent=m.run===place.id?'渔场调查':'船员 '+(m.crewCaught||0)+' · 船长 '+(m.captainCaught||0);
  status.textContent=n>=need?'鱼篓已满':DeckWorld.dist(s,place)>place.r?'已漂出渔场 · 请返航':busy()?'锚链作业中':
   !s.anchored?'下锚稳住船身':working.length?working.length+' 人垂钓 · '+Math.floor(progress*100)+'%':
   !life.state.hold.autoFish?'自动垂钓已关':m.run===place.id&&!life.cargo.hasRoom('raw')?'请为鲜鱼腾出仓位':
   jobs.length?'船员正走向舷边':'等候空闲船员';
  cast.style.width=(n>=need?100:progress*100)+'%';
 }
 function route(){
  if(ports.state.docked==='b'){
   if($('port-panel').open){
    if(!shore.canUse('board'))return;
    return ['#port-choice-deliver','#port-deliver-fish',...(ports.state.mission?.id==='fish'?['#port-deliver']:[])];
   }
   if(shore.state.actors[6]?.moving)return;
   return ['#shore-go-board','#shore-camera'];
  }
  if(ports.state.phase!=='sailing'||journal.state.target||busy()||s.speed>=.7)return;
  if(ports.canDock())return ['#harbor-badge'];
  if($('chart-panel').open){
   const choices=passage.choices(),next=passage.required()||choices.find(p=>p.id==='b')||choices[0];
   if(next)return ['#passage-choices [data-route="'+next.id+'"]'];
  }else return ['#map-open','#navigation-target'];
 }
 function draw(){
  if(fte.active()||document.body.dataset.diving||$('dive-outfit')?.open)return;
  const m=mission(),ok=m&&active(),fishing=living.fishing.stats.active;
  const salvage=ok&&passage.firstSalvage();
  const local=ok&&salvage!=='pending'&&journal.passage.state.stop==='fishing'&&!ports.state.docked&&!journal.state.target;
  // Close an unattended gathering once per landfall. Its vote remains
  // available in the morning menu and the captain can reopen it.
  const stop=ok&&!journal.state.target&&ports.state.phase==='sailing'&&(s.speed<.7||ports.canDock())?m.run+'-'+journal.passage.state.stage:'';
  if(stop&&stop!==lastStop&&!$('morning-box').hidden&&!document.querySelector('dialog[open]')){
   lastStop=stop;living.routine.foldMeeting();
  }else if(!stop)lastStop='';
  const place=journal.passage.siteHere(),survey=ports.expeditions;
  const watching=!m&&active()&&place?.kind==='fish'&&survey.active(place.id)&&
   !journal.state.target&&s.speed<.7&&(survey.pending(place.id)||fishing);
  const show=!!((watching||local&&(m.anchorTold||s.anchored||m.caught>0)&&(m.caught<3||fishing))&&!document.querySelector('dialog[open]'));
  meter.hidden=!show;document.body.classList.toggle('at-fishery',show);
  if(show){
   if(watching)drawMeter({run:place.id,caught:survey.progress(place.id)},place,DeckExpeditions.get(place.id).need);
   else drawMeter(m);
  }
  if(!ok){if(owned){guide.clear();owned=false;}return;}
  let target;
  if(salvage==='pending'){
   if(onShallow()){
    if(m.diveTold&&!busy())target=['#dive-launch'];
   }else target=route();
  }else if(fishing){
   const f=life.state.fish;
   $('quit-fish').textContent=m.caught>=3?'收竿去交付':'结束钓鱼';
   if(m.caught>=3&&(!f||f.done))target=['#quit-fish'];
   else if(f?.phase==='bite'||f?.phase==='fight'&&!f.reeling||f?.done&&f.phase!=='landed')target=['#reel-fish'];
  }else if(m.caught>=3)target=route();
  else if(local&&!busy()&&!opening){
   if(!near())target=route();
   else if(!s.anchored&&m.anchorTold)target=[$('helm').classList.contains('folded')?'#helm-toggle':'[data-order="anchor"]'];
   else if(s.anchored&&m.invited&&!m.captainCaught)target=['#captain-fish'];
  }else if(salvage==='done'&&!local)target=route();
  if(target)guide.point(target);
  else if(owned)guide.clear();
  owned=!!target;
 }
 return {draw,tick,camera,get guiding(){return owned}};
};
