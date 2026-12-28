window.DeckPortsView=function({ports,life,motion,journal,sim,rescue,showCargo,clearInput}){
 const $=id=>document.getElementById(id),make=(tag,id,parent,html='')=>{const e=document.createElement(tag);e.id=id;e.innerHTML=html;parent.append(e);return e};
 const open=make('button','port-open',$('bottom-nav'),'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v17M5 10h14M3 14c0 8 18 8 18 0M8 5a4 4 0 0 1 8 0Z"/></svg>');open.className='hud-icon';open.title='港口与委托';open.setAttribute('aria-label','港口与委托');
 const panel=make('dialog','port-panel',document.body);panel.className='management';
 panel.innerHTML='<div class="management-header"><div><small>ARCHIPELAGO / 港口事务</small><h2 id="port-title"></h2><p id="port-subtitle"></p></div><button id="port-close" aria-label="关闭港口">返回港口 ×</button></div><div id="port-overview"></div><div id="port-tabs" aria-label="港口服务"></div><button id="port-service-back" hidden>← 返回交谈</button><div id="port-content" hidden></div><p id="port-feedback" role="status"></p><footer id="port-actions"></footer>';
 const conversations=DeckPortConversations({ports,shore:()=>shore,sim});
 const marketView=DeckMarketView.create({ports,life,panel,showCargo,content:$('port-content')});
 $('port-service-back').onclick=()=>{conversations.back();panel.scrollTop=0};
 const tabs={board:'委托所',market:'集市',crew:'招募所',yard:'船厂',story:'港口传闻'};let tab='board',shore=null;
 for(const [id,label]of Object.entries(tabs)){const b=make('button','port-tab-'+id,$('port-tabs'),label);b.onclick=()=>{if(shore&&ports.state.docked){panel.close();shore.go(id);return;}tab=id;render()};}
 function button(parent,text,action,disabled=false,id){const b=document.createElement('button');b.textContent=text;b.disabled=disabled;if(id)b.id=id;b.onclick=()=>{action();render()};parent.append(b);return b;}
 function card(title,text){const c=make('section','',$('port-content'));c.className='port-card';make('h3','',c,title);make('p','',c,text);return c;}
 function missionText(m){if(Array.isArray(m))return m.length?m.map(missionText).join('；'):'暂无委托。';if(!m)return '暂无委托。到港后选择航程，采购补给再出发。';if(m.status==='failed')return m.name+' · 失败：'+m.reason;return m.name+' → 铁湾港 · '+(m.id==='fish'?'目标渔场鱼获 '+m.caught+'/3':m.id==='pirates'?'已歼灭 '+m.defeated.length+'/3':(m.sealed?'封存货物 '+m.sealed+' 箱':'旅客 '+m.passengers+' 人'));}
 function navigate(){panel.close();if(ports.state.docked)shore.recall();else $('map-open').click();}
 function render(enterMarket=false){
  const s=ports.state,p=ports.port(),m=s.mission,safe=ports.safe()&&(!shore||shore.canUse(tab));$('port-tabs').hidden=!!p;$('port-title').textContent=p?p.name:'航海事务';$('port-subtitle').textContent=p?p.subtitle:'靠近港口码头、减速后可申请靠泊';
  $('port-overview').textContent=s.gold+' 金币 · 在船 '+sim.crew.filter(c=>!c.ashore).length+'/16 人 · '+(p?'已系泊':'航行中');$('port-feedback').textContent=s.message;
  for(const id of Object.keys(tabs))$('port-tab-'+id).setAttribute('aria-pressed',String(tab===id));$('port-content').classList.remove('personnel-content');$('port-content').replaceChildren();$('port-actions').replaceChildren();
  conversations.render(tab,safe,enterMarket);
  if(panel.hasAttribute('data-market')&&(tab!=='market'||p&&!conversations.service||!ports.canTrade()))marketView.exit();
  panel.dataset.page=p&&!conversations.service?'dialogue':'service';
  if(p&&!conversations.service)return;
  if(tab==='board'){
   if((!motion.state.fteActive||motion.state.fteStage==='depart')&&ports.expeditions.here())surveys.boardLink($('port-content'));
   card('港口委托 · '+s.missions.length+' / '+ports.offers.length,'港口委托可同时接取，分别交付。'+ports.expeditions.routeNote(!!p));
   for(const [index,m]of s.missions.entries()){
    const current=card(m.name,missionText(m)),suffix=index?'-'+m.id:'';
    make('p','',current,'奖励 '+m.reward+' 金币');if(m.id==='fish')make('p','',current,'到渔场下锚，船员自动钓鱼。点船边的「船长钓鱼」也能帮忙，三尾后去铁湾港交付。');
    if(p?.id!=='b')button(current,p?'登船收锚，选择东行航线':'打开海图选路',navigate,m.status==='failed','port-navigate'+suffix);
    button(current,'交付并领奖',()=>ports.deliver(m.id),!safe||!ports.ready(m.id)||p?.id!=='b','port-deliver'+suffix);
    button(current,'放弃委托',()=>ports.abandon(m.id),false,'port-abandon'+suffix);
   }
   if(p?.id==='b')card('铁湾港交付处','在这里结算晨潮港的委托。补给后可选择下一座岛，继续向东航行。');else for(const o of ports.offers){const taken=s.missions.some(m=>m.id===o.id),c=card(o.name,o.description+' 奖励 '+o.reward+' 金币。');button(c,taken?'已接取':'接取委托',()=>ports.accept(o.id),!safe||taken,'accept-'+o.id);}
   if(s.completed.length)card('已完成航程',s.completed.map(q=>q.name+' +'+q.reward+' 金币').join(' / '));
  }else if(tab==='market'){
   if(ports.canTrade())marketView.render();
   else card('集市未开放','到港后前往集市，或在外岛商艇旁停稳下锚。');
  }else if(tab==='crew'){
   DeckPersonnel.contracts($('port-content'),{sim,ports,rescue,safe:()=>ports.safe()&&(!shore||shore.canUse('crew')),onOverview(){panel.close();$('routine-open').click()}});
  }else if(tab==='yard'){
   const cost=ports.repairCost(),r=card('船坞维修','修复船壳、桅杆、船舵并排水。当前报价 '+cost+' 金币。');button(r,'确认维修',()=>ports.repair(),!safe||!cost,'port-repair');
   for(const [key,name,desc]of [['sails','帆装','每级增加 6% 驱动力'],['pumps','排水泵','每级增加 20% 工作排水量']]){const level=s.upgrades[key],c=card(name+' '+level+'/3',desc+'；'+(level>=3?'已达上限':'下级 '+180*(level+1)+' 金币'));button(c,'改造',()=>ports.upgrade(key),!safe||level>=3,'upgrade-'+key);}
  }else card('灯塔守望','与守望者交谈，可了解当前天气、已知航路和安全离港流程。');
  if(p)button($('port-actions'),'预览航海图',()=>{$('map-open').click()},false,'port-map');
  if(p)button($('port-actions'),'召回登船 · 起锚待命',()=>{panel.close();shore.recall()},false,'port-leave');else {if(ports.canDock())button($('port-actions'),'自动停靠',()=>{panel.close();clearInput();ports.dock()},false,'port-dock');button($('port-actions'),'查看航线',navigate);}
 }
 function openMarket(){
  if(!ports.canTrade())return false;
  clearInput();conversations.reset();tab='market';render(true);
  if(!panel.open)panel.showModal();
  panel.scrollTop=0;return true;
 }
 open.onclick=()=>{clearInput();if(shore&&ports.state.docked&&!shore.canUse(tab)){shore.go(tab);return;}conversations.reset();render();panel.showModal()};$('port-close').onclick=()=>panel.close();panel.addEventListener('close',()=>{if(!panel.open){conversations.reset();if(panel.hasAttribute('data-market'))marketView.exit();}});
 panel.addEventListener('cancel',e=>{if(conversations.service){e.preventDefault();conversations.back();panel.scrollTop=0;}});
 const badge=make('button','harbor-badge',document.body);badge.onclick=()=>{clearInput();if(ports.market()?.boat&&openMarket())return;if(ports.state.phase==='awaiting')$('map-open').click();else ports.dock()};
 const surveys=DeckExpeditionsView({ports,journal,clearInput,refreshPort(){if(panel.open)render();}});
 function draw(){
  updateBadge();surveys.draw();
 }
 function updateBadge(){
  open.hidden=true;
  const phase=ports.state.phase,working=['approaching','berthing','anchoring','weighing'].includes(phase);
  const boat=phase==='sailing'&&ports.market();
  if(boat?.boat&&ports.canTrade()){
   badge.hidden=false;badge.disabled=false;badge.textContent='与'+boat.name+'商艇交易';badge.title='打开货架，买卖货物与补给';return;
  }
  badge.hidden=!!ports.state.docked||(!working&&phase!=='awaiting'&&!ports.canDock());badge.disabled=working;
  badge.textContent=({approaching:'自动停靠 · 收帆接管中',berthing:'自动停靠 · 靠齐泊位',anchoring:'正在抛锚 · 落定后下船',weighing:'绞盘收锚中',awaiting:'船锚已收妥 · 选择航行地点'})[phase]||'停靠 · '+ports.nearest().name;
  badge.title=phase==='awaiting'?'打开海图，下达航向':'点击后由引航员自动收帆、靠泊和抛锚';
 }

 return {draw,render,panel,surveys,openMarket,openCrew(){tab='crew';open.click()},open:()=>open.click(),missionText,bindShore(s){shore=s;ports.locationGate=key=>s.canUse(key)},atLocation(key){conversations.reset();tab=key;render();if(!panel.open)panel.showModal()}};
};
