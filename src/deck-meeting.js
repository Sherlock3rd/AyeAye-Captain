// Presentation only. Crew assembly, the two decision clocks and every
// resource change belong to DeckRoutine. Never reconstruct a vote on resize.
window.DeckMeetingView=function({model,life,sim,motion,duel,talk,flash}){
 const $=id=>document.getElementById(id);
 const meeting=document.createElement('div'),command=document.createElement('button'),vote=document.createElement('dialog');
 const escape=text=>String(text).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const icon=kind=>'<span class="meeting-prop" aria-hidden="true">'+DeckArt.card(kind)+'</span>';
 const bell=icon('bell');
 const propForPlan={maintenance:'tools',festival:'rum'};
 // Alternate props for proposals which shared a generic trade or food icon.
 const propForEvent={
  'event-01':'rum','event-05':'lamp','event-07':'bread','event-10':'bread','event-11':'raft',
  'event-12':'timber','event-13':'shot','event-15':'scrub','event-17':'cloth','event-18':'book',
  'event-19':'lamp','event-20':'tools','event-21':'water','event-23':'timber','event-24':'shot',
  'event-25':'book','event-26':'scrub','event-27':'timber','event-28':'gift','event-29':'rum'
 };
 const member=id=>sim.crew[id],role=id=>DeckRoster.ROLES[member(id)?.role]||'船员';
 const name=id=>member(id)?.name||'船员';
 const changeText=(el,value)=>{if(el.textContent!==value)el.textContent=value};
 DeckArt.mountCards();
 command.id='morning-open';command.hidden=true;command.setAttribute('aria-controls','morning-box');
 command.innerHTML=bell+'<b></b><span class="meeting-command-state"></span>';
 $('life-toolbar').append(command);
 meeting.id='morning-box';meeting.hidden=true;meeting.setAttribute('aria-label','甲板会议');
 document.body.append(meeting);
 vote.id='morning-dialogue';vote.setAttribute('aria-label','甲板朝会');
 let expanded=false,last='',seenDay=null;
 function foldMeeting(){expanded=false;vote.close();meeting.hidden=true;command.setAttribute('aria-expanded','false')}
 command.onclick=()=>{if(expanded)foldMeeting();else expanded=true};
 vote.oncancel=e=>{e.preventDefault();foldMeeting()};
 function closeButton(title,host){
  const close=document.createElement('button');close.id='morning-close';close.type='button';
  close.setAttribute('aria-label','收起'+title);close.title='收起'+title;
  close.innerHTML='<span aria-hidden="true">×</span>';close.onclick=foldMeeting;host.prepend(close);
 }
 function timer(host){
  const el=document.createElement('span');el.id='morning-timer';
  el.innerHTML='<progress aria-label="决策剩余时间" max="'+DeckRoutine.decisionSeconds+'"></progress><span></span>';
  host.append(el);
 }
 function plan(c){
  const label=escape(name(c.who)),job=escape(role(c.who));
  const id=escape(c.id);
  return '<button type="button" class="plan-card" data-policy="'+id+'">'+
   '<span class="dialogue-plan-scene">'+
    DeckDialogueWindow.portrait(c.who,label)+icon(propForPlan[c.id]||c.art)+
    '<span class="plan-who"><b>'+label+'</b><em>'+job+'</em></span></span>'+
   '<span class="plan-name">'+escape(c.name)+'</span>'+
   '<span class="event-quote">'+DeckDialogueWindow.words(c.text)+'</span>'+
   '<span class="plan-effect">'+c.effect.split(' · ').map(s=>{
    const spends=/^(货物|修材|酒) −|^每 .*熟食/.test(s);
    return '<span'+(spends?' class="plan-cost"':'')+'>'+escape(s)+'</span>';
   }).join('')+'</span>'+
   '<span class="plan-shortage"></span></button>';
 }
 function arrangements(m,title){
  const ready=m.phase==='open';
  vote.close();
  meeting.innerHTML='<div class="meeting-head">'+bell+'<div class="meeting-heading">'+
   '<span class="meeting-kicker">第 '+m.day+' 日　·　'+title+'</span>'+
   '<h2 class="morning-title">今日安排</h2></div>'+
   '<div id="morning-status"></div></div>'+
   '<div class="card-row">'+(m.cards||DeckAdventure.plans.slice(0,3)).map(plan).join('')+'</div>'+
   '<div class="meeting-rule"><strong>'+(ready?'选择一项安排，随后听取船员提议':'船员到齐后可选择一项安排')+
   '</strong><span>每天从 6 项安排中抽取 3 项　·　30 项提议轮流出现，抽完重洗</span></div>';
  closeButton(title,meeting);
  if(ready)timer($('morning-status'));
  else $('morning-status').innerHTML='<progress aria-label="集合进度"></progress><span></span>';
  const scenes=meeting.querySelectorAll('.dialogue-plan-scene');
  scenes.forEach(el=>{const art=new Image();art.src=DeckPortArt.deck;art.alt='';art.draggable=false;el.prepend(art)});
  meeting.querySelectorAll('[data-policy]').forEach(btn=>btn.onclick=()=>{
   if(!model.decide(btn.dataset.policy))flash('船员未到齐、正在战备或加工食物不足');
  });
 }
 function conversation(m,title){
  const done=!!m.eventResult,c=m.event,selected=m.cards?.find(p=>p.id===m.decision);
  if(!vote.isConnected)meeting.replaceChildren(vote);
  vote.setAttribute('aria-label',title+' · '+c.name);
  const stage=DeckDialogueWindow.mount(vote,{
   kind:'event',id:c.who,name:name(c.who)+' · '+role(c.who),
   title:c.name,art:DeckPortArt.deck,artAlt:'日光下的甲板',
   text:done?m.eventReply||c.text:c.text,
   choices:!done,onNext:done?foldMeeting:null,tap:done,label:'散会',showLabel:true
  });
  stage.classList.toggle('settled',done);
  const heading=stage.querySelector('.dialogue-caption'),topic=heading.firstElementChild;
  topic.textContent=c.name;
  const tag=document.createElement('small');tag.className='meeting-kicker';
  tag.textContent='第 '+m.day+' 日 · '+title+' / '+(done?'决议结果':'船员提议');
  topic.prepend(tag);
  const item=document.createElement('div');item.className='dialogue-event-art';
  item.innerHTML=icon(propForEvent[c.id]||c.art);stage.querySelector('.dialogue-cast').append(item);
  const record=document.createElement('div');record.className='meeting-record';
  record.textContent='今日安排　'+(selected?.name||DeckAdventure.plans.find(p=>p.id===m.decision)?.name||'已决定');
  stage.querySelector('.dialogue-cast').append(record);
  const foot=stage.querySelector('.dialogue-foot');
  if(done){
   const result=document.createElement('div');result.className='meeting-result';result.dataset.accepted=String(m.eventYes);
   result.setAttribute('role','status');
   const [choice,...outcome]=m.eventResult.split(' · ');
   result.innerHTML='<strong>'+escape(choice)+'</strong><span>'+escape(outcome.join(' · '))+'</span>';
   foot.prepend(result);
  }else{
   timer(heading);
   const choices=stage.querySelector('.dialogue-options');
   choices.classList.add('event-actions');
   for(const [key,answer] of [['yes','同意'],['no','谢绝']]){
    const option=document.createElement('button'),effect=document.createElement('small');
    option.dataset.event=key;option.textContent=answer;
    effect.textContent=DeckAdventure.effects(c[key]);option.append(effect);choices.append(option);
    option.onclick=()=>{
     if(model.resolveEvent(key==='yes')){
      flash(m.eventResult);if(m.eventReply)talk.respond(c.who,6,m.eventReply,'reply',.1);
     }else flash('物资不足、货舱已满或正在备战，暂时办不了');
    };
   }
   const shortage=document.createElement('span');shortage.id='event-shortage';foot.prepend(shortage);
  }
  closeButton(title,stage);
 }
 function availability(m){
  meeting.querySelectorAll('[data-policy]').forEach(btn=>{
   const id=btn.dataset.policy,plan=DeckAdventure.plans.find(p=>p.id===id);
   const meals=id==='rations'?DeckProvisions.extra(sim.crew):0;
   const low=id==='rations'&&(!meals||life.state.stock.food<meals);
   const blocked=!DeckAdventure.canApply(life,plan?.changes||{});
   btn.disabled=m.phase!=='open'||low||blocked;
   changeText(btn.querySelector('.plan-shortage'),low?(meals?'熟食不足':'暂无用餐船员'):blocked?'库存或仓位不足':'');
  });
  const yes=meeting.querySelector('[data-event="yes"]');
  if(yes){
   yes.disabled=m.phase!=='open'||!DeckAdventure.canApply(life,m.event.yes);
   changeText($('event-shortage'),yes.disabled?'请检查库存和仓位，也可谢绝本次提议。':'');
  }
 }
 function meetingDraw(){
  const m=model.state.meeting,active=m.phase==='gathering'||m.phase==='open';
  const away=motion.state.docked||duel.all.some(d=>d.state.active&&!d.state.result)||!!motion.state.vortex||document.body.classList.contains('fishing-mode');
  const title=m.kind==='departure'?'启航会议':'朝会';
  const count=m.expected?(m.present||0)+' / '+m.expected:'集合中';
  const pending=m.decision?'船员提议':'今日安排';
  const hideCommand=!active||away;
  if(command.hidden!==hideCommand)command.hidden=hideCommand;
  if(!command.hidden){
   changeText(command.children[1],title);changeText(command.children[2],m.phase==='open'?pending:count);
  }
  if(m.phase==='open'&&seenDay!==m.day&&!away){seenDay=m.day;expanded=true}
  const hideSheet=!expanded||away||(!active&&!m.eventResult);
  if(meeting.hidden!==hideSheet)meeting.hidden=hideSheet;
  if(command.getAttribute('aria-expanded')!==String(!meeting.hidden))command.setAttribute('aria-expanded',String(!meeting.hidden));
  if(meeting.hidden){
   if(vote.open)vote.close();
   if(!active&&!m.eventResult&&last){meeting.replaceChildren();last=''}
   return;
  }
  const key=[m.kind,m.day,m.phase,m.decision,m.event?.id,m.eventResult,m.eventReply].join('|');
  if(key!==last){
   last=key;const talking=!!(m.decision&&m.event);
   meeting.classList.toggle('meeting-dialogue',talking);meeting.dataset.phase=m.phase;
   if(talking)conversation(m,title);else arrangements(m,title);
  }
  if(m.phase==='gathering'){
   const status=$('morning-status');status.firstChild.max=m.expected||1;status.firstChild.value=m.present||0;
   changeText(status.lastChild,m.expected?'集合中　'+count:'召集船员中');
  }
  if(m.phase==='open'){
   const clock=$('morning-timer'),left=m.remaining??DeckRoutine.decisionSeconds;
   clock.firstChild.value=left;clock.classList.toggle('urgent',left<=5);
   changeText(clock.lastChild,Math.ceil(left)+' 秒 · 超时不选择');
  }
  availability(m);
  if(vote.isConnected&&!vote.open&&!document.querySelector('dialog[open]'))vote.showModal();
 }
 return {meetingDraw,foldMeeting};
};
