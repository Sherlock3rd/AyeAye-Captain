window.DeckPortsView=function({ports,life,motion,journal,sim,rescue,showCargo,clearInput}){
 const $=id=>document.getElementById(id),make=(tag,id,parent,html='')=>{const e=document.createElement(tag);e.id=id;e.innerHTML=html;parent.append(e);return e};
 const open=make('button','port-open',$('bottom-nav'),DeckIcons.icon('hudAnchor'));open.className='hud-icon';open.title='港口与委托';open.setAttribute('aria-label','港口与委托');
 const panel=make('dialog','port-panel',document.body);panel.className='management';
 panel.innerHTML='<div class="management-header"><div><small>ARCHIPELAGO / 港口事务</small><h2 id="port-title"></h2><p id="port-subtitle"></p></div><button id="port-close" aria-label="关闭港口">返回港口 ×</button></div><div id="port-overview"></div><div id="port-tabs" aria-label="港口服务"></div><button id="port-service-back" hidden>← 返回交谈</button><div id="port-content" hidden></div><p id="port-feedback" role="status"></p><footer id="port-actions"></footer>';
 const conversations=DeckPortConversations({ports,shore:()=>shore,sim});
 const marketView=DeckMarketView.create({ports,life,panel,showCargo,content:$('port-content')});
 const refitView=DeckRefitView.create({ports,panel,refresh:()=>render(),paint:()=>conversations.paint()});
 const paintView=DeckPaintView.create({ports,panel});
 $('port-service-back').onclick=()=>{conversations.back();panel.scrollTop=0};
 const tabs={board:'委托所',market:'集市',...(ports.crewChanges?{crew:'水手酒馆'}:{}),story:'港口传闻'};let tab='board',shore=null;
 for(const [id,label]of Object.entries(tabs)){const b=make('button','port-tab-'+id,$('port-tabs'),label);b.onclick=()=>{if(shore&&ports.state.docked){panel.close();shore.go(id);return;}tab=id;render()};}
 function button(parent,text,action,disabled=false,id,refresh=render){const b=document.createElement('button');b.textContent=text;b.disabled=disabled;if(id)b.id=id;b.onclick=()=>{action();refresh()};parent.append(b);return b;}
 function card(title,text,parent=$('port-content')){const c=make('section','',parent);c.className='port-card';make('h3','',c,title);make('p','',c,text);return c;}
 function fishProgress(m){
  const catchText='银鳞渔场鲜鱼 '+m.caught+'/3';
  if(!m.firstSalvage)return '目标渔场鱼获 '+m.caught+'/3';
  const recovered=journal.passage.firstSalvage()==='done';
  return '银鳞浅滩带回收获 '+(recovered?'1/1':'0/1')+' → '+catchText;
 }
 function missionText(m){if(Array.isArray(m))return m.length?m.map(missionText).join('；'):'暂无委托。';if(!m)return '暂无委托。到港后选择航程，采购补给再出发。';if(m.status==='failed')return m.name+' · 失败：'+m.reason;return m.name+' → 铁湾港 · '+(m.id==='fish'?fishProgress(m):m.id==='pirates'?'已歼灭 '+m.defeated.length+'/3':(m.sealed?'封存货物 '+m.sealed+' 箱':'旅客 '+m.passengers+' 人'));}
 function navigate(){if(surveys.board.open)surveys.board.close();panel.close();if(ports.state.docked)shore.recall();else $('map-open').click();}
 function showContracts(parent,due=null,refresh=render){
  const s=ports.state,p=ports.port(),safe=ports.safe()&&(!shore||shore.canUse('board'));
  const list=due||(p?.id==='b'?s.missions:ports.offers);
  if(!due&&p?.id==='a')card('港口委托 · '+s.missions.length+' / '+ports.offers.length,'可同时接取，分别交付。'+ports.expeditions.routeNote(true),parent).classList.add('contract-note');
  for(const o of list){
   const index=s.missions.findIndex(m=>m.id===o.id),m=s.missions[index],suffix=index>0?'-'+o.id:'';
   const row=card(o.name,m?missionText(m):(o.id==='fish'&&journal.passage.firstSalvage()==='pending'?'先去银鳞浅滩，带回任意一件收获。':'')+o.description,parent);
   make('p','',row,'奖励 '+(m||o).reward+' 金币');
   if(due){
    button(row,'交付并领奖',()=>{
     if(ports.deliver(o.id)&&m?.id==='fish'&&m.firstSalvage){
      s.message+=' 赛拉说，'+DeckFirstStory.text.receipt;
      conversations.invited();
     }
    },false,'port-deliver'+suffix,refresh);
    continue;
   }
   if(p?.id!=='b')button(row,m?'已接取':'接取委托',()=>ports.accept(o.id),!safe||!!m,'accept-'+o.id,refresh);
   if(!m)continue;
   if(m.id==='fish')make('p','',row,journal.passage.firstSalvage()==='pending'?'渔民的消息已标上海图。先到银鳞浅滩下潜，带回任意一件收获，再去银鳞渔场。':'到渔场下锚，船员自动钓鱼。点船边的「船长钓鱼」也能帮忙，三尾后去铁湾港交付。');
   if(p?.id!=='b')button(row,p?'登船收锚，选择东行航线':'打开海图选路',navigate,m.status==='failed','port-navigate'+suffix,refresh);
   button(row,'放弃委托',()=>ports.abandon(m.id),false,'port-abandon'+suffix,refresh);
  }
  if(!due&&s.completed.length)card('已完成航程',s.completed.map(q=>q.name+' +'+q.reward+' 金币').join(' / '),parent);
 }
 function render(enterMarket=false){
  if(tab==='crew'&&!ports.crewChanges&&!ports.port())tab='board';
  const inYard=tab==='yard',s=ports.state,p=inYard?ports.shipyard():ports.port();
  if(inYard&&!p){panel.close();return;}
  const safe=inYard||ports.safe()&&(!shore||shore.canUse(tab));
  $('port-tabs').hidden=!!p;$('port-title').textContent=p?p.name:'航海事务';$('port-subtitle').textContent=inYard?'船只改造、维修与涂装':p?p.subtitle:'靠近港口码头、减速后可申请靠泊';
  $('port-overview').textContent=s.gold+' 金币 · 在船 '+sim.crew.filter(c=>!c.ashore).length+'/16 人 · '+(inYard?'已下锚':p?'已系泊':'航行中');$('port-feedback').textContent=s.message;
  for(const id of Object.keys(tabs))$('port-tab-'+id).setAttribute('aria-pressed',String(tab===id));$('port-content').classList.remove('personnel-content');$('port-content').replaceChildren();$('port-actions').replaceChildren();
  conversations.render(tab,safe,enterMarket);
  if(panel.hasAttribute('data-market')&&(tab!=='market'||p&&!conversations.service||!ports.canTrade()))marketView.exit();
  if(!panel.hasAttribute('data-market')){
   $('port-close').textContent=inYard?'离开船厂 ×':'返回港口 ×';
   $('port-close').setAttribute('aria-label',inYard?'离开船厂':'关闭港口');
  }
  panel.dataset.page=panel.hasAttribute('data-tavern')?'tavern':p&&!conversations.service?'dialogue':'service';
  panel.toggleAttribute('data-refit',tab==='yard'&&panel.dataset.page==='service');
  panel.toggleAttribute('data-paint',tab==='yard'&&conversations.service==='paint');
  $('port-close').hidden=panel.dataset.page==='dialogue'&&(tab==='board'||tab==='market');
  if(p&&!conversations.service)return;
  if(tab==='board'){
   showContracts($('port-content'));
  }else if(tab==='market'){
   if(ports.canTrade())marketView.render();
   else card('集市未开放','到港后前往集市，或在外岛商艇旁停稳下锚。');
  }else if(tab==='crew'&&ports.crewChanges){
   DeckPersonnel.contracts($('port-content'),{sim,ports,rescue,safe:()=>ports.safe()&&(!shore||shore.canUse('crew')),onOverview(){panel.close();$('routine-open').click()}});
  }else if(tab==='yard'){
   if(conversations.service==='paint'){paintView.render();return;}
   refitView.render(safe);return;
  }else card('灯塔守望','与守灯人交谈，可了解附近航路和安全离港流程。');
  if(p)button($('port-actions'),'预览航海图',()=>{$('map-open').click()},false,'port-map');
  if(p)button($('port-actions'),'召回登船 · 起锚待命',()=>{panel.close();shore.recall()},false,'port-leave');else {if(ports.canDock())button($('port-actions'),'自动停靠',()=>{panel.close();clearInput();ports.dock()},false,'port-dock');button($('port-actions'),'查看航线',navigate);}
 }
 function openMarket(){
  if(!ports.canTrade())return false;
  clearInput();conversations.reset();tab='market';render(true);
  if(!panel.open)panel.showModal();
  panel.scrollTop=0;return true;
 }
 open.onclick=()=>{clearInput();if(tab==='yard')tab='board';if(shore&&ports.state.docked&&!shore.canUse(tab)){shore.go(tab);return;}conversations.reset();render();panel.showModal()};$('port-close').onclick=()=>panel.close();panel.addEventListener('close',()=>{if(!panel.open){conversations.reset();if(panel.hasAttribute('data-market'))marketView.exit();}});
 panel.addEventListener('cancel',e=>{if(conversations.service||conversations.confirming){e.preventDefault();conversations.back();panel.scrollTop=0;}});
 const badge=make('button','harbor-badge',document.body);badge.onclick=()=>{clearInput();if(ports.market()?.boat&&openMarket())return;if(ports.state.phase==='awaiting')$('map-open').click();else ports.dock()};
 const surveys=DeckExpeditionsView({ports,journal,clearInput,showContracts,refreshPort(){if(panel.open)render();}});
 const yard=make('button','shipyard-open',$('anchorage-actions'),'船厂');
 yard.hidden=true;yard.title='船只改造、维修与涂装';
 function openYard(){
  if(!ports.shipyard())return false;
  clearInput();conversations.reset();tab='yard';render();
  if(!panel.open)panel.showModal();
  return true;
 }
 yard.onclick=openYard;
 function draw(){
  updateBadge();surveys.draw();
  yard.hidden=!ports.shipyard();
  if(yard.hidden&&tab==='yard'&&panel.open)panel.close();
  if(panel.open&&panel.hasAttribute('data-market'))marketView.tick();
 }
 function updateBadge(){
  open.hidden=true;
  const phase=ports.state.phase,working=['approaching','berthing','anchoring','weighing'].includes(phase);
  const boat=phase==='sailing'&&ports.market();
  if(boat?.boat&&ports.canTrade()){
   badge.hidden=false;badge.disabled=false;badge.textContent=ports.shipyard()?'商艇交易':'与'+boat.name+'商艇交易';badge.title='摆摊接待顾客，或完全补给';return;
  }
  badge.hidden=!!ports.state.docked||(!working&&phase!=='awaiting'&&!ports.canDock());badge.disabled=working;
  badge.textContent=({approaching:'自动停靠 · 收帆接管中',berthing:'自动停靠 · 靠齐泊位',anchoring:'正在抛锚 · 落定后下船',weighing:'绞盘收锚中',awaiting:'船锚已收妥 · 选择航行地点'})[phase]||'停靠 · '+ports.nearest().name;
  badge.title=phase==='awaiting'?'打开海图，下达航向':'点击后由引航员自动收帆、靠泊和抛锚';
 }

 return {draw,render,panel,surveys,openMarket,openYard,get tab(){return tab},get service(){return conversations.service},get confirming(){return conversations.confirming},openCrew(){if(!ports.crewChanges)return false;tab='crew';open.click()},open:()=>open.click(),missionText,bindShore(s){shore=s;ports.locationGate=key=>s.canUse(key)},atLocation(key){if(key==='yard')return openYard();conversations.reset();tab=key;render();if(!panel.open)panel.showModal()}};
};
