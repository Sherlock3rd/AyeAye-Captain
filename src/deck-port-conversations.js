/* Building-specific dialogue layered over the existing validated services. */
window.DeckPortConversations=function({ports,shore:readShore,sim}){
 const $=id=>document.getElementById(id),root=document.createElement('section');root.id='port-conversation';
 root.setAttribute('aria-label','港口交谈');
 $('port-overview').after(root);
 let current=null,reply='',service=false;
 const definitions={
  crew:{intro:'船长，靴子上的盐还没干呢。想喝一杯，听点风声，还是找几个靠得住的人？',choices:[['round','请所有人喝一杯 · 60 金币'],['rumor','打听消息'],['service','招募人手与结清薪资']]},
  market:{intro:'每天都有新行情。货架上挑好货，再看看邻岛愿意出多少。出海钓鱼，记得备上鱼饵。',choices:[['service','看看货物'],['refill','一键补给'],['stock','询问补给储量']]},
  board:{intro:'契约上的封蜡还热着。告诉我，你想带着船员赚哪一笔？',choices:[['service','看看有什么工作'],['expeditions','航道委托 · 探险与采集'],['prepare','出航前该准备什么？'],['deliver','交付委托，领取报酬']]},
  yard:{intro:'船板的呻吟可骗不了人。把损伤报给我，我会让她重新挺起桅杆。',choices:[['service','检查船只与改造'],['quote','询问维修报价'],['repair','按报价维修']]},
  story:{intro:'灯还亮着，归航的人就有方向。摊开海图吧，船长。',choices:[['weather','现在海上天气怎样？'],['routes','请教附近航路'],['departure','怎样安全离港？']]}
 };
 function facts(key){const d=DeckDemo,s=ports.state;
  if(key==='rumor')return (s.mission?'你接了 '+s.missions.length+' 份委托，可以同时推进，分别交付。别把普通货物当封存货箱。':'委托所现在有捕鱼、载客、运货和清剿海盗的活。')+' 港口近海是安全水域，外海仍有巡逻船，别以为海面安静就没人盯着。';
  if(key==='stock'||key==='prepare'){
   const range=ports.endurance(),supply=ports.refillTargets;
   return '船上有熟食 '+d.life.stock.food+' 份、淡水 '+d.life.stock.water+' 份，'+range.label+'。'+
    (key==='stock'?'一键补给会把熟食补到 '+supply.food+' 份，淡水补到 '+supply.water+' 份。船长的鱼饵还剩 '+d.life.stock.bait+' 份。':range.detail)+
    '每天要发 '+ports.dailyWages()+' 金币的薪水。'+(ports.debt()?'还欠 '+ports.debt()+' 金币。':'');
  }
  if(key==='quote')return '当前维修报价 '+ports.repairCost()+' 金币。维修包括船壳、桅杆、船舵和排水；改造另外计价。';
  if(key==='weather')return '此刻观测：'+($('hud-weather')?.textContent?.trim()||'这阵风还没定下来')+'。海上天气会变化，出发前再看一眼风向。';
  if(key==='routes')return '二十座岛一直连到东边的归鸟岛。去铁湾港，途中会穿过双灯海峡。船要靠岛才能换航道，当心夹在航道间的漩涡。海图最外圈是无风带。';
  return '人齐了才能起锚。要是那帮醉鬼还赖在岸上，我就替你再喊一嗓子。出了栈桥，领航员会带你们绕过浅滩。';
 }
 function render(tab,safe,enterMarket=false){
  const shore=readShore(),p=ports.port(),def=definitions[tab];root.hidden=!p||!def;if(root.hidden){service=false;$('port-content').hidden=false;$('port-service-back').hidden=true;$('port-actions').hidden=false;$('port-feedback').hidden=false;return;}
  const identity=p.id+':'+tab;if(identity!==current){current=identity;reply='';service=false;}
  if(enterMarket&&tab==='market'&&safe)service=true;
  root.hidden=service; $('port-content').hidden=!service; $('port-service-back').hidden=!service; $('port-actions').hidden=!service; $('port-feedback').hidden=!service;
  if(service)return;
  const resident=shore?.state.residents.find(r=>r.home===tab),fte=window.DeckDemo?.fte;
  const isStage=key=>fte?.state.stage===key;
  const greeting=isStage('tavern')&&tab==='crew'?'你终于来了！小时候你总坐在窗边等父亲返港，还记得吗？他把 Nemesis 的船籍和老伙伴托付给我，就等你亲自来。':
    isStage('world')&&tab==='board'?'你就是那位新船长？你父亲也曾在这张桌前接过第一份工作。坐吧，我们聊聊这片海。':
    isStage('crew')&&tab==='crew'?'他们把旧船服都穿上了，像当年第一次出航那样。去吧，船长，大家等着你。':def.intro;
  const place=shore.locations[tab].name;
  DeckDialogueWindow.mount(root,{kind:'port',title:p.name+' · '+place,
   art:DeckPortArt[tab],artAlt:place,
   page:fte?.active()?'':ports.state.gold+' 金币',
   id:resident?.id??100,name:resident?resident.name+' · '+resident.role:place,text:reply||greeting});
  const choices=$('port-choices');
  for(const [id,label]of (fte?.state.stage==='tavern'&&tab==='crew'?[['inheritance','与伊芙叙旧 · 领取父亲的船']]:fte?.state.stage==='crew'&&tab==='crew'?[['reunion','邀请父亲的老船员归队']]:fte?.state.stage==='world'&&tab==='board'?[['world','听米拉讲述航路']]:fte?.state.stage==='mission'&&tab==='board'?[['service','看看有什么工作']]:def.choices)){const b=document.createElement('button');b.id='port-choice-'+id;b.textContent=label;b.disabled=!safe;
   if(id==='round'){const used=ports.state.rounds?.[p.id]===DeckDemo.life.day;b.disabled=!safe||used||ports.state.gold<60;b.textContent=used?'今日已请过一轮':label+' · 疲劳 −8';}
   if(id==='refill'){const q=ports.refillQuote();b.textContent=q.cost?'一键补给 · '+q.cost+' 金币':'本摊已补齐';b.disabled=!safe||!q.ready;b.title=q.error||'补后'+ports.endurance(q.changes).label;}
   if(id==='repair')b.disabled=!safe||!ports.repairCost()||ports.state.gold<ports.repairCost();
   if(id==='deliver')b.disabled=!safe||p.id!=='b'||!ports.contracts().some(m=>ports.ready(m.id));
   b.onclick=()=>{
    if(!ports.safe()||!readShore()?.canUse(tab))return;
    if(id==='expeditions'){DeckDemo.portView.surveys.open();return;}
    if(id==='world'){fte.worldIntro();return;}if(id==='reunion'){fte.reunion();return;}if(id==='inheritance'){fte.inherit();return;}
    if(id==='service'||id==='deliver'){service=true;reply=({crew:'人手和薪资簿已为你备好。看清本领与日薪，再签契约。',market:'货物账本已打开，船舱装满了可不能硬塞。',board:'这里是现有工作和你手头的契约。',yard:'这里是维修报价和改造项目。'})[tab];}
    else if(['round','refill','deliver','repair'].includes(id)){if(id==='round')ports.buyRound(DeckDemo.routine.needs);else ports[id]();reply=ports.state.message;}
    else reply=facts(id);
    DeckDemo.portView.render();if(id==='service'){if(tab==='market')$('port-panel').scrollTop=0;else $('port-content').scrollIntoView({behavior:'smooth',block:'start'});$('port-content').setAttribute('tabindex','-1');$('port-content').focus({preventScroll:true});}
   };choices.append(b);
  }
 }
 return {render,back(){service=false;DeckDemo.portView.render();$('port-choice-service')?.focus()},get service(){return service},reset(){current=null;reply='';service=false}};
};
