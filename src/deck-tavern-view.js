/* Eve's tavern and the price letters kept in the hold. */
window.DeckTavernView=(()=>{
 'use strict';
 const $=id=>document.getElementById(id),T=DeckTrade,G=DeckGoods;
 const icon=(id,cls='')=>DeckIcons.icon(id,cls);
 const name=id=>T.byId[id].name;
 const stamp=r=>'第 '+r.day+' 日 '+[Math.floor(r.seconds/3600),Math.floor(r.seconds/60)%60].map(n=>String(n).padStart(2,'0')).join(':');
 const money=n=>n===null?'—':String(n);
 const signed=n=>n===0?'持平':n>0?'↑ +'+n:'↓ −'+Math.abs(n);
 const option=(id,text)=>'<option value="'+id+'">'+text+'</option>';
 function report(r,day,focus,guest=null,base=null){
  const local=!!r.live,here=name(r.id);
  const source=local?'本地实价 · 第 '+day+' 日':name(r.source)+'酒馆 · '+stamp(r);
  const all=Object.keys(r.goods),keys=all.filter(id=>r.goods[id].ask!==null);
  if(focus&&all.includes(focus))keys.unshift(focus);
  const lines=[...new Set(keys)].map(id=>{
   const g=G.get(id),{ask,bid,left}=r.goods[id];
   const sale=local&&guest?DeckStall.bid(guest,{id,unit:bid,n:1})?.value??null:bid;
   const cost=base?.goods[id]?.ask??null;
   const delta=cost!==null&&base.goods[id].left&&sale!==null?sale-cost:null;
   return '<tr data-place="'+r.id+'" data-item="'+id+'"'+(id===focus?' class="news-focus"':'')+'>'+
    '<td>'+icon(id)+'<span>'+g.name+'</span></td><td>'+money(left)+'</td>'+
    '<td>'+(ask===null?'—':left?ask:'售罄')+'</td><td>'+(sale===null?'不收':sale)+'</td>'+
    (base?'<td class="'+(delta>0?'news-profit':delta<0?'news-loss':'')+'">'+(delta===null?'—':signed(delta))+'</td>':'')+'</tr>';
  }).join('');
  return '<div class="news-sheet" data-island="'+r.id+'" data-state="'+(local?'local':'fresh')+'">'+
   '<div class="news-head"><h3>'+here+'</h3><strong>'+(local?'本地':stamp(DeckTavern.expiry(r))+' 到期')+'</strong></div>'+
   '<div class="news-source">'+source+'</div>'+
   '<div class="news-tides"><span>↓ 过剩　'+G.groups[r.surplus]+'</span><span>↑ 紧缺　'+G.groups[r.scarce]+'</span></div>'+
   '<div id="quote-scroll" tabindex="0" aria-label="'+here+'价单"><table><thead><tr><th>货物</th><th>余量</th><th>买入</th><th>卖出</th>'+
   (base?'<th>差价</th>':'')+'</tr></thead><tbody>'+lines+'</tbody></table></div></div>';
 }
 // Local prices are transient and require physical trading access. Never
 // fall back to the last island visited when the ship is out at sea.
 function live(ports,day){
  if(!ports.canTrade())return null;
  const id=ports.market()?.id;
  if(!id)return null;
  const {surplus,scarce}=T.conditions(id,day),goods={};
  for(const g of G.list){
   const ask=ports.price(g.id);
   goods[g.id]={ask,left:ask===null?null:ports.state.markets[id][g.id],bid:ports.price(g.id,true)};
  }
  return {id,day,live:true,goods,surplus,scarce};
 }
 function quotes(key,ports,life,guest=null){
  const day=life.state.day,local=live(ports,day),known=ports.tavern.known();
  if(local&&!guest&&document.querySelector('#port-panel[data-market][open]'))guest=ports.stall.status().active;
  // Personal stock belongs only to the guest at the table. A purchased
  // letter for a different island never promises that another seller has it.
  if(local&&guest?.sellsKey){
   const fair=ports.stall.status(),key=fair.active?.key===guest.key&&fair.lots.find(l=>l.id==='chestKey');
   if(key)Object.assign(local.goods.chestKey,{ask:key.price,left:key.n});
  }
  let panel=$('cargo-prices');
  if(!panel){panel=document.createElement('dialog');panel.id='cargo-prices';document.body.append(panel);}
  panel.className='news-book';panel.setAttribute('aria-labelledby','quotes-title');
  const letters=[...(local?[local]:[]),...known.filter(r=>r.id!==local?.id)];
  const focus=G.get(key)?key:'food';
  panel.innerHTML='<div class="news-mast">'+icon('hudLog')+'<h3 id="quotes-title">市场消息</h3><small>第 '+day+' 日</small><button class="hold-x" aria-label="关闭市场消息">×</button></div>'+
   (letters.length?'<div class="news-filters"><label>岛港<select id="quote-origin">'+letters.map(r=>option(r.id,name(r.id)+(r.live?' · 本地':' · 价单'))).join('')+
    '</select></label><label>查货<select id="quote-item">'+G.list.map(g=>option(g.id,g.name)).join('')+'</select></label></div>':'')+
   '<div id="news-page"></div><p id="news-note"></p>';
  const body=$('news-page'),note=$('news-note'),select=$('quote-origin'),item=$('quote-item');
  const empty='尚未打听到有效行情。到水手酒馆花 '+ports.tavern.fees.letter+' 金，打听一座邻岛的消息。';
  if(!letters.length){
   body.innerHTML='<div id="quote-scroll" class="news-blank">'+icon('paper')+'<h3>暂无有效价单</h3><p>消息能保留 3～7 天，过期后可回酒馆打听下一座岛。</p></div>';
   note.textContent=empty;
  }else{
   function draw(){
    const r=letters.find(l=>l.id===select.value),base=!r.live&&local||null;
    if(!r.live&&!ports.tavern.read(r.id)){quotes(item.value,ports,life);return;}
    body.innerHTML=report(r,life.state.day,item.value,guest,base);
    note.textContent=(r.live?(guest?'卖出按'+guest.name+'的收购意愿报价。':'本地买卖按实际来客结算。')+
      (letters.length>1?'切换岛港可翻看有效价单。':known.length?'':empty):
      '价单只记录打听时的行情。'+
      (base?'差价为当地卖出参考价减去'+name(base.id)+'买入价。':'实际出价取决于顾客的喜好与声望。'))+' 价格按单份计，单位为金。';
   }
   item.value=focus;select.onchange=item.onchange=draw;draw();
  }
  panel.querySelector('.hold-x').onclick=()=>panel.close();
  if(!panel.open)panel.showModal();
  panel.scrollTop=0;
  // Sailing continues with the book open. A price letter can expire mid-day.
  clearInterval(panel.newsClock);
  panel.newsClock=setInterval(()=>{
   if(!panel.open){clearInterval(panel.newsClock);return;}
   const here=ports.canTrade()?ports.market()?.id:null;
   if(life.state.day===day&&here===(local?.id??null)&&known.every(r=>ports.tavern.read(r.id)===r))return;
   const selected=select?.value;
   quotes(item?.value||key,ports,life);
   const next=$('quote-origin');
   if(next&&[...next.options].some(o=>o.value===selected)){next.value=selected;next.onchange();}
  },500);
  panel.onclose=()=>{if(!panel.open)clearInterval(panel.newsClock);};
 }
 function create(){
  let page='drink',receipt='',newsClock;
  function reset(){clearInterval(newsClock);page='drink';receipt='';}
  function show({root,ports,resident,contracts}){
   const d=DeckDemo,svc=ports.tavern,s=ports.state,here=s.docked,day=d.life.day;
   const panel=$('port-panel'),crew=d.routine.needs;
   panel.setAttribute('data-tavern','');
   $('port-title').innerHTML=icon('hudTavern')+'水手酒馆';
   $('port-subtitle').textContent=name(here);
   $('port-overview').innerHTML=icon('gold')+'<strong>'+s.gold+'</strong> 金';
   clearInterval(newsClock);
   const speaker=resident?.name||'伊芙',id=resident?.id??102;
   const offer=page==='news'?svc.letterQuote():null;
   const text=!offer?'海风吹了一路，坐下暖暖身子吧。':offer.current?
    '价单收好。下趟船来了，我再替你问问。':'刚靠岸的船带了封价单。你要看看吗？';
   root.innerHTML='<div class="tavern-layout">'+
    '<div class="tavern-host" data-actor-id="'+id+'">'+
    '<div class="dialogue-scenery"><img alt="水手酒馆"></div>'+
    DeckCharacterArt.html(id,'tavern-portrait',speaker)+
    '<div class="tavern-greeting"><b id="port-speaker-name">'+speaker+' · 酒馆老板</b><p id="port-npc-line">'+text+'</p></div></div>'+
    '<section class="tavern-desk"><div role="group" id="port-choices" aria-label="酒馆服务">'+
     '<button id="tavern-drink" aria-pressed="'+(page==='drink')+'">喝酒</button>'+
     '<button id="port-choice-rumor" aria-pressed="'+(page==='news')+'">打听消息</button>'+
     (ports.crewChanges?'<button id="port-choice-service">船员契约</button>':'')+'</div>'+
    '<div id="tavern-work"></div></section></div>';
   root.querySelector('.dialogue-scenery img').src=DeckPortArt.crew;
   const work=$('tavern-work');
   const touch=()=>panel.open&&panel.hasAttribute('data-tavern')&&here===s.docked&&work.isConnected;
   const redraw=focus=>{d.portView.render();$(focus)?.focus({preventScroll:true});};
   const tab=(key,focus)=>{if(!touch())return;page=key;receipt='';redraw(focus);};
   $('tavern-drink').onclick=()=>tab('drink','tavern-drink');
   $('port-choice-rumor').onclick=()=>tab('news','port-choice-rumor');
   if(ports.crewChanges)$('port-choice-service').onclick=()=>{if(touch()&&ports.safe()&&d.shore.canUse('crew'))contracts();};
   function footer(key,label,quote,action){
    const foot=document.createElement('footer');foot.className='tavern-foot';
    foot.innerHTML='<p role="status" aria-live="polite"></p><button id="'+key+'"></button>';work.append(foot);
    const btn=$(key),status=foot.querySelector('p');
    status.textContent=receipt||(quote.current?'到期后再来打听下一座岛。':quote.error)||(page==='drink'?'每港每天限请一轮':'在货舱的「市场消息」里随时查看。');
    status.classList.toggle('problem',!!quote.error&&!quote.current&&!receipt);
    btn.disabled=!quote.ready;
    btn.innerHTML=label+(quote.used||quote.current?'':'　'+icon('gold')+quote.cost+' 金');
    btn.onclick=()=>{if(!touch()||btn.disabled)return;btn.disabled=true;action();receipt=s.message;redraw(key);};
   }
   if(page==='drink'){
    // The contract desk used to be the only way to settle missed payroll.
    const owed=ports.debt();
    if(owed&&!ports.crewChanges){
     const pay=document.createElement('button');
     pay.id='pay-wages';pay.textContent='补发欠薪 · '+owed+' 金';
     pay.disabled=s.gold<owed||!ports.safe()||!d.shore.canUse('crew');
     if(s.gold<owed)pay.title='还差 '+(owed-s.gold)+' 金';
     pay.onclick=()=>{
      if(!touch()||pay.disabled||!ports.safe()||!d.shore.canUse('crew'))return;
      if(ports.debt()!==owed){redraw('tavern-drink');return;}
      pay.disabled=true;ports.payWages();receipt=s.message;redraw('tavern-drink');
     };
     $('port-npc-line').replaceChildren(pay);
    }
    const q=svc.roundQuote(crew);
    work.innerHTML='<div class="tavern-toast">'+icon('rum','toast-art')+
     '<h3>请船员喝一轮</h3><p>每位现役船员基础士气 +'+svc.fees.spirit+'，疲劳 −'+svc.fees.fatigue+'。</p>'+
     '<div class="toast-numbers">'+icon('hudMorale')+'全船士气 <b>'+q.before+'</b><span>/ 100</span>'+
     (q.ready?'<strong>预计 +'+q.gain+'</strong>':'')+'</div>'+
     '<div class="toast-meter" aria-hidden="true"><i style="width:'+q.after+'%"></i><b style="width:'+q.before+'%"></b></div>'+
     '<small>饥饿、疲劳和伤病都会影响士气，最高为 100。</small></div>';
    footer('port-choice-round',q.used?'今日已请':'喝一杯',q,()=>ports.buyRound(crew,q));
   }else{
    const q=offer;
    work.innerHTML=q.current?report(q.current,day):
     '<div id="news-offer" class="news-blank" data-island="'+q.id+'">'+icon('paper')+
     '<h3>'+name(q.id)+'的行情</h3><strong>尚未打听 · 有效 '+q.days+' 天</strong>'+
     '<p>价单上有余货、买卖价和紧缺的货物。<br>从到手时起算，过期才换下一座岛。</p></div>';
    footer('news-buy',q.current?'已打听':'打听消息',q,()=>svc.inquire(q.id,q));
    if(q.current)newsClock=setInterval(()=>{
     if(!touch()){clearInterval(newsClock);return;}
     if(!svc.read(q.id)){receipt='';redraw('port-choice-rumor');}
    },500);
   }
  }
  return {show,reset};
 }
 return {create,quotes};
})();
