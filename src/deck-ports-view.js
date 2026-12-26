window.DeckPortsView=function({ports,motion,journal,sim,rescue,clearInput}){
 const $=id=>document.getElementById(id),make=(tag,id,parent,html='')=>{const e=document.createElement(tag);e.id=id;e.innerHTML=html;parent.append(e);return e};
 const open=make('button','port-open',$('bottom-nav'),'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v17M5 10h14M3 14c0 8 18 8 18 0M8 5a4 4 0 0 1 8 0Z"/></svg>');open.className='hud-icon';open.title='港口与委托';open.setAttribute('aria-label','港口与委托');
 const panel=make('dialog','port-panel',document.body);panel.className='management';
 panel.innerHTML='<div class="management-header"><div><small>ARCHIPELAGO / 港口事务</small><h2 id="port-title"></h2><p id="port-subtitle"></p></div><button id="port-close" aria-label="关闭港口">返回港口 ×</button></div><div id="port-overview"></div><div id="port-tabs" aria-label="港口服务"></div><div id="port-content"></div><p id="port-feedback" role="status"></p><footer id="port-actions"></footer>';
 const tabs={board:'委托所',market:'集市',crew:'招募所',yard:'船厂',story:'港口传闻'};let tab='board',shore=null;
 for(const [id,label]of Object.entries(tabs)){const b=make('button','port-tab-'+id,$('port-tabs'),label);b.onclick=()=>{if(shore&&ports.state.docked){panel.close();shore.go(id);return;}tab=id;render()};}
 function button(parent,text,action,disabled=false,id){const b=document.createElement('button');b.textContent=text;b.disabled=disabled;if(id)b.id=id;b.onclick=()=>{action();render()};parent.append(b);return b;}
 function card(title,text){const c=make('section','',$('port-content'));c.className='port-card';make('h3','',c,title);make('p','',c,text);return c;}
 function missionText(m){if(!m)return '暂无委托。到港后选择航程，采购补给再出发。';if(m.status==='failed')return m.name+' · 失败：'+m.reason;return m.name+' · '+(m.id==='fish'?'目标渔场鱼获 '+m.caught+'/3':m.id==='pirates'?'已歼灭 '+m.defeated.length+'/3':'已遭遇 '+m.spawned+'/'+m.enemies+' 艘 · '+(m.sealed?'封存货物 '+m.sealed+' 箱':'旅客 '+m.passengers+' 人'));}
 function navigate(target){if(ports.state.docked){panel.close();ports.state.pendingNavigation=target;shore.recall();return;}if(journal.select(target))panel.close();}
 function render(){
  const s=ports.state,p=ports.port(),m=s.mission,safe=ports.safe()&&(!shore||shore.canUse(tab));$('port-tabs').hidden=!!p;$('port-title').textContent=p?p.name:'航海事务';$('port-subtitle').textContent=p?p.subtitle:'靠近港口码头、减速后可申请靠泊';
  $('port-overview').textContent=s.gold+' 金币 · 在船 '+sim.crew.filter(c=>!c.ashore).length+'/16 人 · '+(p?'已系泊':'航行中');$('port-feedback').textContent=s.message;
  for(const id of Object.keys(tabs))$('port-tab-'+id).setAttribute('aria-pressed',String(tab===id));$('port-content').replaceChildren();$('port-actions').replaceChildren();
  if(tab==='board'){
   const current=card('当前委托',missionText(m));
   if(m){const destination=ports.ready()?DeckWorld.ports.find(p=>p.id===(['fish','pirates'].includes(m.id)?m.from:m.to)):m.target;
    make('p','',current,'目标：'+destination.name+' · 奖励 '+m.reward+' 金币');if(m.id==='fish')make('p','',current,'到达渔场后抛锚，切到甲板近景钓鱼；船员在目标区域的鱼获也计数。');button(current,'导航至'+destination.name,()=>navigate(destination),m.status==='failed','port-navigate');button(current,'交付并领奖',()=>ports.deliver(),!safe||!ports.ready(),'port-deliver');button(current,'放弃委托',()=>ports.abandon(),false,'port-abandon');
   }
   for(const o of ports.offers){const c=card(o.name,o.description+' 奖励 '+o.reward+' 金币。');button(c,'接取委托',()=>ports.accept(o.id),!safe||!!m,'accept-'+o.id);}
   if(s.completed.length)card('已完成航程',s.completed.map(q=>q.name+' +'+q.reward+' 金币').join(' / '));
  }else if(tab==='market'){
   if(!safe)card('集市未开放','靠泊后可买卖商品及补给。任务封存货物不参与普通库存交易。');
   for(const [key,name]of Object.entries(DeckLife.names)){const c=card(name,'船上 '+window.DeckDemo.life.stock[key]+' · 港存 '+(p?s.markets[p.id][key]:'—')+' · 买价 '+(ports.price(key)||'—')+' / 卖价 '+(ports.price(key,true)||'—'));for(const n of [1,5]){button(c,'买 '+n,()=>ports.trade(key,n),!safe,'buy-'+key+'-'+n);button(c,'卖 '+n,()=>ports.trade(key,n,true),!safe,'sell-'+key+'-'+n);}}
  }else if(tab==='crew'){
   const payroll=card('工资账本','每日零点自动结算，在港与航行均计时；船长不领工资。每日总额 '+ports.dailyWages()+' 金币 · 欠薪 '+ports.debt()+' 金币。');button(payroll,'补发欠薪',()=>ports.payWages(),!safe||!ports.debt(),'pay-wages');card('船员契约','现有角色保留身份、模型与台词；离船人员退出全部工作。保留至少 6 人，船长与舵手不可解雇。再招募费用 120 金币。');
   for(const c of sim.crew){const row=card(c.name+' · '+(DeckRoster.ROLES[c.role]||({captain:'船长',helmsman:'舵手'}[c.role])),c.ashore?'候补 / 可重新雇佣':rescue.state.tasks[c.id]?.action||'在船');make('p','',row,'日薪 '+ports.wage(c)+' 金币 · 欠薪 '+(s.wages.owed[c.id]||0));button(row,c.ashore?'招募 · 120 金币':'解雇',()=>ports.personnel(c.id,!!c.ashore),!safe||[6,7].includes(c.id),'personnel-'+c.id);}
  }else if(tab==='yard'){
   const cost=ports.repairCost(),r=card('船坞维修','修复船壳、桅杆、船舵并排水。当前报价 '+cost+' 金币。');button(r,'确认维修',()=>ports.repair(),!safe||!cost,'port-repair');
   for(const [key,name,desc]of [['sails','帆装','每级增加 6% 驱动力'],['pumps','排水泵','每级增加 20% 工作排水量']]){const level=s.upgrades[key],c=card(name+' '+level+'/3',desc+'；'+(level>=3?'已达上限':'下级 '+180*(level+1)+' 金币'));button(c,'改造',()=>ports.upgrade(key),!safe||level>=3,'upgrade-'+key);}
  }else for(const [id,title,desc]of [['letter','灯塔来信','一封尚未拆封的信，等待后续主线开启。'],['customs','封存海关','关门后的账册留给未来的势力与走私故事。'],['chart','旧航海图','缺失的航路留给后续探索章节。']]){const c=card(title,desc);c.dataset.storySlot=(p?.id||'sea')+'-'+id;make('small','',c,'尚未开放 · 叙事预留');}
  if(p)button($('port-actions'),'召回全员并离港',()=>{panel.close();shore.recall()},false,'port-leave');else {button($('port-actions'),'申请靠泊',()=>ports.dock(),false,'port-dock');for(const p of DeckWorld.ports)button($('port-actions'),'前往'+p.name,()=>navigate(p));}
 }
 open.onclick=()=>{clearInput();if(shore&&ports.state.docked&&!shore.canUse(tab)){shore.go(tab);return;}render();panel.showModal()};$('port-close').onclick=()=>panel.close();
 const badge=make('button','harbor-badge',document.body);badge.onclick=()=>open.click();
 let last=0;function draw(){const p=ports.port();badge.textContent=p?'⚓ '+p.name+' · 上岸整备':'⚑ '+(ports.state.mission?missionText(ports.state.mission):'港口与委托');badge.title='打开港口事务';if(panel.open&&performance.now()-last>500){last=performance.now();/* explicit actions refresh the form without moving keyboard focus */}}
 return {draw,render,panel,open:()=>open.click(),missionText,bindShore(s){shore=s;ports.locationGate=key=>s.canUse(key)},atLocation(key){tab=key;render();if(!panel.open)panel.showModal()}};
};
