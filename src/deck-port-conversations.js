/* Building-specific dialogue layered over the existing validated services. */
window.DeckPortConversations=function({ports,shore:readShore,sim}){
 const $=id=>document.getElementById(id),root=document.createElement('section');root.id='port-conversation';
 root.setAttribute('aria-label','港口交谈');
 $('port-overview').after(root);
 const tavern=DeckTavernView.create();
 let current=null,reply='',service=false,bill=null,estimate=null;
 const definitions={
  crew:{intro:'欢迎回来，船长。',choices:[]},
  market:{intro:'来客每三天换一批，需要补给随时来找我。',choices:[['service','摆摊'],['refill','完全补给'],['leave','离开']]},
  board:{intro:'契约上的封蜡还热着。告诉我，你想带着船员赚哪一笔？',choices:[['expeditions','这趟有哪些航道委托？'],['deliver','交付委托，领取报酬']]},
  yard:{intro:'船长，今天想加固船板，还是给船换身新漆？要修船的话，我先替你算算工钱。',choices:[['service','船只改造'],['paint','船身涂装'],['quote','查看维修报价']]},
  story:{intro:'灯还亮着，归航的人就有方向。摊开海图吧，船长。',choices:[['routes','请教附近航路'],['departure','怎样安全离港？'],['leave','离开']]}
 };
 function facts(key){
  if(key==='routes')return '去铁湾港要穿过双灯海峡。靠岛才能换航道。经过合潮岛和汇风岛，再往前就是开阔水面。横渡澄蓝海、暮光海，过了风暴角再去拉夫坦路。';
  return '人齐了才能起锚。要是那帮醉鬼还赖在岸上，我就替你再喊一嗓子。出了栈桥，领航员会带你们绕过浅滩。';
 }
 function quoteLine(q){
  if(!q.cost)return '船上的补给都齐了，这趟不用再买。';
  const total='合计 '+q.cost+' 金币。';
  if(q.ready)return total+'要我把这些货装上船吗？';
  if(q.short.length)return total+q.short.map(i=>DeckGoods.get(i.key).name).join('、')+'的存货不够，暂时凑不齐这单。';
  if(q.error==='金币不足')return total+'还差 '+(q.cost-ports.state.gold)+' 金币。';
  return total+q.error+'，这单暂时办不了。';
 }
 function showBill(q){
  const list=document.createElement('span');list.className='refill-lines';
  for(const {key,quantity,unit,cost} of q.items){
   if(!quantity)continue;
   const row=document.createElement('span'),name=document.createElement('b'),price=document.createElement('span');
   row.dataset.supplyKey=key;
   name.textContent=DeckGoods.get(key).name+' × '+quantity;
   price.textContent='单价 '+unit+'　小计 '+cost+' 金币';
   row.append(name,price);list.append(row);
  }
  $('port-npc-line').append(list);
 }
 function confirmBill(){
  if(!bill?.ready)return;
  const next=ports.refillQuote();
  if(!DeckTrade.sameRefill(bill,next)){
   bill=next;reply='补给清单有变，请再核对一下。';return;
  }
  bill=null;
  ports.refill('all');reply=ports.state.message;
 }
 function quoteRepair(changed=false){
  const cost=ports.repairCost();
  estimate={cost,ship:ports.refit().shipId};
  reply=changed?'船况有变，得重新算一算。':'';
  if(!cost){reply+='船板、桅杆和船舵都完好，舱里也没积水。这趟不用修。';return;}
  reply+='修好船壳、桅杆和船舵，排清舱底积水，一共 '+cost+' 金币。';
  reply+=ports.state.gold<cost?'还差 '+(cost-ports.state.gold)+' 金币。':'现在开工吗？';
 }
 function confirmRepair(){
  if(!estimate)return;
  if(ports.repairCost()!==estimate.cost||ports.refit().shipId!==estimate.ship)return quoteRepair(true);
  if(!estimate.cost||ports.state.gold<estimate.cost)return quoteRepair();
  estimate=null;
  ports.repair();reply=ports.state.message;
 }
 function reset(){current=null;reply='';service=false;bill=null;estimate=null;tavern.reset();$('port-panel').removeAttribute('data-tavern');}
 function render(tab,safe,enterMarket=false){
  $('port-panel').removeAttribute('data-tavern');
  const shore=readShore(),p=tab==='yard'?ports.shipyard():ports.port(),def=definitions[tab];root.hidden=!p||!def;if(root.hidden){reset();$('port-content').hidden=false;$('port-service-back').hidden=true;$('port-actions').hidden=false;$('port-feedback').hidden=false;return;}
  const identity=p.id+':'+tab;if(identity!==current){reset();current=identity;}
  if(enterMarket&&tab==='market'&&safe){bill=null;service=true;}
  root.hidden=service; $('port-content').hidden=!service; $('port-service-back').hidden=!service; $('port-actions').hidden=!service; $('port-feedback').hidden=!service;
  if(service)return;
  const resident=tab==='yard'?{id:103,name:'罗恩',role:'造船师'}:shore?.state.residents.find(r=>r.home===tab),fte=window.DeckDemo?.fte;
  const isStage=key=>fte?.state.stage===key;
  if(tab==='crew'&&!fte?.active()){
   tavern.show({root,ports,resident,contracts(){
    service=true;DeckDemo.portView.render();$('port-panel').scrollTop=0;
    $('port-service-back').focus({preventScroll:true});
   }});
   return;
  }
  const fair=tab==='market'&&safe?ports.stall.status():null;
  const greeting=fair?(fair.count?'还有 '+fair.count+' 位客人等你，其中 '+fair.carriers+' 位也带了货，另有 '+fair.onlyBuyers+' 位只收货。':'这批客人都走了，补给照常供应。')+
    '每 3 天换一批，距下批约 '+fair.remaining+'。':tab==='board'&&DeckFirstStory.landing(ports)?DeckFirstStory.text.counter:
    isStage('tavern')&&tab==='crew'?DeckFirstStory.text.inn:
    isStage('world')&&tab==='board'?DeckFirstStory.text.office:
    isStage('crew')&&tab==='crew'?'他们把旧船服都穿上了，像当年第一次出航那样。去吧，船长，大家等着你。':def.intro;
  const place=tab==='yard'?'船厂':shore.locations[tab].name;
  DeckDialogueWindow.mount(root,{kind:'port',title:p.name+' · '+place,
   art:DeckPortArt[tab],artAlt:place,
   page:fte?.active()?'':ports.state.gold+' 金币',
   id:resident?.id??100,name:resident?resident.name+' · '+resident.role:place,text:bill?reply+quoteLine(bill):reply||greeting});
  const choices=$('port-choices');
  let options=def.choices;
  if(tab==='market'&&['supply','stall'].includes(fte?.state.portTrade))
   options=[['refill','一键补给'],['service','摆摊'],['leave','离开']];
  if(tab==='yard'&&estimate){
   const {cost}=estimate;
   options=cost&&cost<=ports.state.gold?[['repair','确认维修 · '+cost+' 金币'],['cancel','暂不维修']]:[['cancel','返回工坊']];
  }
  if(bill){
   if(bill.cost)showBill(bill);
   options=bill.ready?[['confirm','确认补给'],['cancel','暂不补给']]:[['cancel','返回']];
  }
  if(tab==='crew'&&isStage('tavern'))options=[['inheritance','与伊芙叙旧 · 领取父亲的船']];
  if(tab==='crew'&&isStage('crew'))options=[['reunion','邀请父亲的老船员归队']];
  if(tab==='board'){
   if(isStage('world'))options=[['world','听米拉讲述航路']];
   else if(isStage('mission'))options=[['service','看看银鳞渔场的委托']];
   options=[...options,['leave','离开']];
  }
  for(const [id,label]of options){
   if(id==='deliver'&&(!safe||!DeckDemo.portView.surveys.canDeliver()))continue;
   const b=document.createElement('button');b.id='port-choice-'+id;b.textContent=label;b.disabled=!safe&&id!=='leave'&&id!=='cancel';
   b.onclick=()=>{
    if(!b.isConnected||!$('port-panel').open)return;
    if(id==='leave'){$('port-panel').close();return;}
    if(id==='cancel'){back();return;}
    if(tab==='yard'?!ports.shipyard():!ports.safe()||!readShore()?.canUse(tab))return;
    if(id==='expeditions'||id==='deliver'){DeckDemo.portView.surveys.open(id==='deliver'?'pay':'');return;}
    if(id==='world'){fte.worldIntro();return;}if(id==='reunion'){fte.reunion();return;}if(id==='inheritance'){fte.inherit();return;}
    if(id==='paint'){paint();return;}
    if(id==='quote')quoteRepair();
    else if(id==='repair')confirmRepair();
    else if(id==='refill'){bill=ports.refillQuote();reply='';}
    else if(id==='confirm')confirmBill();
    else if(id==='service'){service=true;reply=({market:'柜台给你收拾好了。',board:'这是银鳞渔场的委托。',yard:'想加固哪一处？'})[tab];}
    else reply=facts(id);
    DeckDemo.portView.render();if(id==='service'){if(tab==='market')$('port-panel').scrollTop=0;else $('port-content').scrollIntoView({behavior:'smooth',block:'start'});$('port-content').setAttribute('tabindex','-1');$('port-content').focus({preventScroll:true});}
   };choices.append(b);
  }
 }
 function paint(){
  if(ports.paintAccess())return;
  service='paint';bill=null;
  DeckDemo.portView.render();
  $('port-panel').scrollTop=0;
 }
 function back(){
  const focus=estimate?'quote':bill?'refill':service==='paint'?'paint':'service';
  service=false;bill=null;estimate=null;reply='';
  DeckDemo.portView.render();$('port-choice-'+focus)?.focus({preventScroll:true});
 }
 function invited(){reply=DeckFirstStory.text.inviteBack;}
 return {render,back,invited,paint,get service(){return service},get confirming(){return !!(bill||estimate)},reset};
};
