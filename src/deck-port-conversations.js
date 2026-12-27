/* Building-specific dialogue layered over the existing validated services. */
window.DeckPortConversations=function({ports,shore:readShore,sim}){
 const $=id=>document.getElementById(id),root=document.createElement('section');root.id='port-conversation';
 root.innerHTML='<div class="port-scene"><img id="port-scene-art" alt=""><div class="port-scene-shade"></div><div id="port-npc-portrait"></div><div class="port-speaker"><small id="port-building"></small><h3 id="port-speaker-name"></h3><p id="port-npc-line" role="status"></p></div></div><div id="port-choices" aria-label="对话选项"></div>';
 $('port-overview').after(root);
 let current=null,reply='',service=false;
 const definitions={
  crew:{intro:'船长，靴子上的盐还没干呢。想喝一杯，听点风声，还是找几个靠得住的人？',choices:[['round','请所有人喝一杯 · 60 金币'],['rumor','打听消息'],['service','招募人手与结清薪资']]},
  market:{intro:'淡水、干粮、木材都在这里。先看船舱缺什么，别把金币都花在漂亮的酒瓶上。',choices:[['service','看看货物'],['refill','一键补给'],['stock','询问补给储量']]},
  board:{intro:'契约上的封蜡还热着。告诉我，你想带着船员赚哪一笔？',choices:[['service','看看有什么工作'],['prepare','出航前该准备什么？'],['deliver','交付委托，领取报酬']]},
  yard:{intro:'船板的呻吟可骗不了人。把损伤报给我，我会让她重新挺起桅杆。',choices:[['service','检查船只与改造'],['quote','询问维修报价'],['repair','按报价维修']]},
  story:{intro:'灯还亮着，归航的人就有方向。摊开海图吧，船长。',choices:[['weather','现在海上天气怎样？'],['routes','请教附近航路'],['departure','怎样安全离港？']]}
 };
 function facts(key){const d=DeckDemo,s=ports.state;
  if(key==='rumor')return (s.mission?'你接了 '+s.missions.length+' 份委托，可以同时推进，分别交付。别把普通货物当封存货箱。':'委托所现在有捕鱼、载客、运货和清剿海盗的活。')+' 港口近海是安全水域，外海仍有巡逻船，别以为海面安静就没人盯着。';
  if(key==='stock'||key==='prepare')return '船上加工食物 '+d.life.stock.food+'/'+DeckLife.capacities.food+'，淡水 '+d.life.stock.water+'/'+DeckLife.capacities.water+'，修复材料 '+d.life.stock.timber+'/'+DeckLife.capacities.timber+'。'+(key==='stock'?'本港现存食物 '+s.markets[s.docked].food+'、淡水 '+s.markets[s.docked].water+'、修复材料 '+s.markets[s.docked].timber+'。':'')+(ports.debt()?'还有欠薪 '+ports.debt()+' 金币，出航前记得结清。':'记得为下一日的船员薪资留足金币。');
  if(key==='quote')return '当前维修报价 '+ports.repairCost()+' 金币。维修包括船壳、桅杆、船舵和排水；改造另外计价。';
  if(key==='weather')return '此刻观测：'+($('hud-weather')?.textContent?.trim()||'请查看顶部天气仪表')+'。海上天气会变化，出发前再看一眼风向。';
  if(key==='routes')return '晨潮港出发，走银鳞渔场或沉钟浅滩，到双灯海峡会合。再选黑帆锚地或白帆商道，最后到铁湾港交差。两侧无风，跟紧航标。';
  return '先召回岸上船员；再次点击召回可催他们跑回船。全员上船后收锚，等到待命，再打开海图选择航行地点。船首会先沿安全航道驶离码头。';
 }
 function render(tab,safe){
  const shore=readShore(),p=ports.port(),def=definitions[tab];root.hidden=!p||!def;if(root.hidden){service=false;$('port-content').hidden=false;$('port-service-back').hidden=true;$('port-actions').hidden=false;$('port-feedback').hidden=false;return;}
  const identity=p.id+':'+tab;if(identity!==current){current=identity;reply='';service=false;}
  const resident=shore?.state.residents.find(r=>r.home===tab),art=$('port-scene-art');art.src=DeckPortArt[tab];art.alt=shore.locations[tab].name+'场景原画';
  $('port-building').textContent=p.name+' / '+shore.locations[tab].name;$('port-speaker-name').textContent=resident?resident.name+' · '+resident.role:shore.locations[tab].name;
  const fte=window.DeckDemo?.fte;const teaching=false?({crew:'欢迎，Nemesis 的新船长。老船员已归队，你还需要两位伙伴。点击招募人手，查看候选人的本领与日薪，可以勾选多人统一确认契约。',market:'你的第一趟东行航程需要粮水。点看看货物，买入食物或淡水；至少备齐24份食物、32份淡水。',board:'人手和粮水齐了，来接第一份东行工作吧。点看看有什么工作，核对目标后接受委托。'})[tab]:null;$('port-npc-line').textContent=fte?.state.stage==='tavern'&&tab==='crew'?'伊芙：你终于来了！小时候你总坐在窗边等父亲返港，还记得吗？他把 Nemesis 的船籍和老伙伴托付给我，就等你亲自来。':reply||(fte?.state.stage==='world'&&tab==='board'?'你就是那位新船长？你父亲也曾在这张桌前接过第一份工作。坐吧，我们聊聊这片海。':fte?.state.stage==='crew'?'他们把旧船服都穿上了，像当年第一次出航那样。去吧，船长，大家等着你。':teaching)||def.intro;
  root.hidden=service; $('port-content').hidden=!service; $('port-service-back').hidden=!service; $('port-actions').hidden=!service; $('port-feedback').hidden=!service;
  $('port-npc-portrait').innerHTML=DeckCharacterArt.html(resident?.id??100,'npc-standing');
  const choices=$('port-choices');choices.replaceChildren();
  for(const [id,label]of (fte?.state.stage==='tavern'&&tab==='crew'?[['inheritance','与伊芙叙旧 · 领取父亲的船']]:fte?.state.stage==='crew'&&tab==='crew'?[['reunion','邀请父亲的老船员归队']]:fte?.state.stage==='world'&&tab==='board'?[['world','听米拉讲述航路']]:fte?.state.stage==='mission'&&tab==='board'?[['service','看看有什么工作']]:def.choices)){const b=document.createElement('button');b.id='port-choice-'+id;b.textContent=label;b.disabled=!safe;
   if(id==='round'){const used=ports.state.rounds?.[p.id]===DeckDemo.life.day;b.disabled=!safe||used||ports.state.gold<60;b.textContent=used?'今日已请过一轮':label+' · 疲劳 −8';}
   if(id==='refill'){const q=ports.refillQuote();b.textContent='一键补给 · '+q.cost+' 金币';b.disabled=!safe||!q.ready;}
   if(id==='repair')b.disabled=!safe||!ports.repairCost()||ports.state.gold<ports.repairCost();
   if(id==='deliver')b.disabled=!safe||p.id!=='b'||!ports.contracts().some(m=>ports.ready(m.id));
   b.onclick=()=>{
    if(!ports.safe()||!readShore()?.canUse(tab))return;
    if(id==='world'){fte.worldIntro();return;}if(id==='reunion'){fte.reunion();return;}if(id==='inheritance'){fte.inherit();return;}
    if(id==='service'||id==='deliver'){service=true;reply=({crew:'人手和薪资簿已为你备好。看清本领与日薪，再签契约。',market:'货物账本已打开，船舱装满了可不能硬塞。',board:'这里是现有工作和你手头的契约。',yard:'这里是维修报价和改造项目。'})[tab];}
    else if(['round','refill','deliver','repair'].includes(id)){if(id==='round')ports.buyRound(DeckDemo.routine.needs);else ports[id]();reply=ports.state.message;}
    else reply=facts(id);
    DeckDemo.portView.render();if(id==='service'){$('port-content').scrollIntoView({behavior:'smooth',block:'start'});$('port-content').setAttribute('tabindex','-1');$('port-content').focus({preventScroll:true});}
   };choices.append(b);
  }
 }
 return {render,back(){service=false;DeckDemo.portView.render();$('port-choice-service')?.focus()},get service(){return service},reset(){current=null;reply='';service=false}};
};
