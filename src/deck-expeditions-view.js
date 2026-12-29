/* Shared by the two shore offices and the trading boats. The chart only
 * navigates. Contracts are signed and paid in person. */
window.DeckExpeditionsView=function({ports,journal,clearInput,refreshPort}){
 const $=id=>document.getElementById(id),jobs=ports.expeditions,r=journal.passage;
 function node(parent,tag,className,text){
  const el=document.createElement(tag);if(className)el.className=className;
  if(text)el.textContent=text;parent.append(el);return el;
 }
 const icon=id=>DeckCargoArt.icon(id,'survey-icon');
 const board=node(document.body,'dialog');board.id='expedition-board';
 board.setAttribute('aria-labelledby','survey-title');
 board.innerHTML=`
  <div class="survey-head"><div class="survey-seal">${icon('hudBoard')}</div>
   <div><small id="survey-port"></small><h2 id="survey-title">航道委托</h2></div>
   <strong id="survey-wallet"></strong><button id="survey-close" aria-label="关闭航道委托">返回 ×</button>
  </div>
  <div id="survey-routes" aria-label="选择相邻航道"></div>
  <div id="survey-body"><div id="survey-route-note"></div><section id="survey-list"></section></div>
  <footer id="survey-feedback" role="status"></footer>`;
 let selected='',lastOrigin='';
 const close=()=>board.close();
 $('survey-close').onclick=close;
 board.addEventListener('close',()=>{if(!board.open)refreshPort();});
 function render(feedback=''){
  const routes=jobs.local(),origin=r.current(),due=jobs.deliverable();
  if(lastOrigin!==origin.id){lastOrigin=origin.id;selected='';}
  const live=routes.find(g=>g.route.id===selected)||routes.find(g=>g.to.stage>origin.stage)||routes[0];
  const settle=selected==='pay'||!live;
  if(!settle)selected=live.route.id;
  $('survey-port').textContent=origin.name+(origin.boat?' · 锚地商艇':' · 委托所');
  $('survey-wallet').textContent=ports.state.gold+' 金币';
  const nav=$('survey-routes');nav.replaceChildren();
  function tab(id,text){
   const b=node(nav,'button','',text);b.dataset.branch=id;
   b.setAttribute('aria-pressed',String(id===selected));
   b.onclick=()=>{selected=id;render();$('survey-body').scrollTop=0;};
  }
  for(const g of routes)tab(g.route.id,(g.to.stage>origin.stage?'往 ':'返 ')+g.to.name);
  tab('pay','交付领奖 · '+due.length);
  const list=$('survey-list');list.replaceChildren();
  const note=$('survey-route-note');
  if(settle)note.textContent='交付已完成的调查，带回的物品归船队所有。';
  else{
   const need=DeckProvisions.required(ports.diners(),live.route.rationBasis),range=ports.endurance();
   note.textContent=origin.name+' → '+live.to.name+'　·　危险 '+live.route.danger+'/8　·　沿途 '+(live.offers.length-(live.route.zone?1:0))+' 处'+(live.route.zone?'，另有海域探索':'')+'，按航程排列';
   if(ports.diners()){
    const missing=['food','water'].filter(k=>range.free[k]<need[k]).map(k=>(k==='food'?'熟食':'淡水')+' '+(need[k]-range.free[k]));
    const info=node(note,'span',missing.length?'short':'',missing.length?'缺 '+missing.join(' / '):
     (need.long?'长途':'预计')+'用粮 '+need.food+' / 水 '+need.water);
    info.title='整条航道预计消耗，停靠中途点不会重复配给。'+range.detail;
   }
  }
  const offers=settle?due:live.offers;
  if(!offers.length)node(list,'p','survey-empty','目前没有可在这里领取的报酬。到指定地点完成委托，再来交付。');
  for(const q of offers){
   const row=node(list,'article','survey-row');row.dataset.site=q.id;
   const m=jobs.entry(q.id),paid=!!m?.paid,done=jobs.ready(q.id),can=jobs.payable(q.id);
   const glyph=node(row,'div','survey-glyph');glyph.innerHTML=icon(q.icon);
   const text=node(row,'div','survey-text');
   node(text,'small','',q.label+'　/　'+q.client);
   node(text,'h3','',q.site.name+' · '+q.title);
   node(text,'p','',q.objective);
   const to=m?jobs.target(q.id):live.to;
   node(text,'b','',paid?'已结清 · 第 '+m.paid+' 日':
    (m?(done?'调查完成':'已接取 '+jobs.progress(q.id)+' / '+q.need)+' · ':'')+'在'+to.name+(to.boat?'商艇':'委托所')+'交付');
   const actions=node(row,'div','survey-act');
   node(actions,'strong','',q.reward+' 金币');
   const b=node(actions,'button','',paid?'已结清':can?'交付领奖':done?'待交付':m?'已接取':'接取委托');
   b.disabled=paid||!jobs.here()||!!m&&!can;
   if(!m)b.dataset.acceptSite=q.id;else if(can)b.dataset.claimSite=q.id;
   b.onclick=()=>{
    if(can)jobs.claim(q.id);else if(!m)jobs.accept(q.id);
    render(ports.state.message);
   };
   if(m&&!paid)row.classList.add('signed');
   if(paid)row.classList.add('paid');
  }
  $('survey-feedback').textContent=feedback||jobs.routeNote()||'可同时接取多份。海图会标出已接目标，可在船长日志中查看或放弃。';
 }
 function open(branch){
  if(!jobs.here())return false;
  clearInput();lastOrigin=r.current().id;selected=typeof branch==='string'?branch:jobs.deliverable().length?'pay':'';
  render();if(!board.open)board.showModal();$('survey-body').scrollTop=0;return true;
 }
 function boardLink(parent){
  const b=node(parent,'button','survey-port-link');
  b.id='port-expeditions';b.innerHTML=icon('hudBoard')+'<span>航道委托</span><small></small><b>›</b>';
  const due=jobs.deliverable().length;
  b.querySelector('small').textContent=due?'可交付 '+due+' 份':jobs.local().map(g=>g.to.name).join(' / ')+' · 探险与采集';
  b.onclick=open;
 }
 const dock=node(document.body,'div');dock.id='anchorage-actions';
 const badge=$('harbor-badge');dock.append(badge);
 const atSea=node(dock,'button','','航道委托');atSea.id='boat-expeditions';atSea.hidden=true;atSea.onclick=open;
 let notice='';
 function draw(){
  const show=!badge.hidden&&r.current()?.boat&&jobs.here();
  dock.classList.toggle('trading',!!show);atSea.hidden=!show;
  if(!show){notice='';return;}
  const key=r.current().id+' '+ports.state.gold+' '+Object.keys(r.state.jobs||{}).length;
  if(notice!==key){notice=key;atSea.textContent=jobs.deliverable().length?'交付委托':'航道委托';}
 }
 return {open,draw,board,boardLink};
};
