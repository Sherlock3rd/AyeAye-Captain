/* A counter, the ship's physical hold, and one order. Clicking or dragging
   only prepares the order. Checkout revalidates everything at the dock. */
window.DeckMarketView=(()=>{
 'use strict';
 const $=id=>document.getElementById(id),G=DeckGoods,T=DeckTrade,C=DeckCargo,{icon}=DeckCargoArt;
 const ordered=[...G.supplies.map(G.get),...G.list.filter(g=>!G.supplies.includes(g.id))];
 const amount=n=>n>0?'+'+n:String(n);
 const value=n=>Number.isInteger(n)?n:n.toFixed(1);
 const size=g=>g.w+'×'+g.h;
 const group=(m,g)=>g.store||g.id==='bait'?'':m.surplus===g.group?'过剩':m.scarce===g.group?'紧缺':'';
 const cellStyle=(i,g)=>'--x:'+i%C.COLS+';--y:'+Math.floor(i/C.COLS)+';--w:'+g.w+';--h:'+g.h;
 function neighbours(id){
  const chart=window.DeckDemo?.journal.passage;
  if(chart?.current()?.id===id)return chart.next();
  return DeckPassage.links.filter(l=>l.to.id===id||l.from.id===id).map(l=>l.from.id===id?l.to:l.from);
 }
 function quotes(key,ports,life){
  ports.refreshMarkets();
  const origin=ports.market()||DeckDemo.journal.passage.current(),day=life.state.day;
  let panel=$('cargo-prices');
  if(!panel){panel=document.createElement('dialog');panel.id='cargo-prices';document.body.append(panel);}
  panel.setAttribute('aria-labelledby','quotes-title');
  panel.innerHTML=`
   <div class="hold-label"><h3 id="quotes-title">群岛行情 · 第 ${day} 日</h3><button class="hold-x" aria-label="关闭行情">×</button></div>
   <div id="quote-bar"><label>货物<select id="quote-item" aria-label="行情商品">${ordered.map(g=>'<option value="'+g.id+'">'+g.name+'</option>').join('')}</select></label>
    <label>进货地<select id="quote-origin" aria-label="进货地点"></select></label>
    <button id="quote-sort">按差价排序</button></div>
   <p id="quote-compare"></p>
   <div id="quote-scroll"><table><thead><tr><th>岛屿</th><th>过剩 / 紧缺</th><th>买价</th><th>卖价</th><th>差价</th></tr></thead><tbody></tbody></table></div>
   <p>「只收」的商人能收购你带来的货物。差价按今日进货价和各地收价估算，未扣除工资与消耗。</p>`;
  const item=$('quote-item'),source=$('quote-origin'),sort=$('quote-sort');
  item.value=G.get(key)?key:'food';
  let ranked=false;
  function choose(){
   const id=item.value,merchants=T.places.filter(p=>T.offers(p.id,id));
   const available=merchants.filter(p=>ports.state.markets[p.id][id]>0);
   const first=available.find(p=>p.id===origin.id)||available.sort((a,b)=>T.price(a.id,id,day)-T.price(b.id,id,day))[0]||merchants[0];
   source.innerHTML=merchants.map(p=>'<option value="'+p.id+'">'+p.name+(ports.state.markets[p.id][id]?'':' · 售罄')+'</option>').join('');
   source.value=first.id;
   draw();
  }
  function draw(){
   const from=source.value,id=item.value,g=G.get(id),base=T.price(from,id,day),linked=neighbours(from);
   const left=ports.state.markets[from][id];
   const prices=T.places.map(q=>{
    const m=T.conditions(q.id,day),buy=T.price(q.id,id,day),sell=T.price(q.id,id,day,true);
    return {q,m,buy,sell,margin:sell-base,near:linked.some(n=>n.id===q.id)};
   });
   prices.sort((a,b)=>ranked?b.margin-a.margin:Number(b.near)-Number(a.near)||a.q.stage-b.q.stage);
   $('quote-compare').innerHTML=icon(id)+'<span>'+g.name+' · '+size(g)+' 格/堆　'+T.byId[from].name+
    (left?' 买入 <b>'+base+'</b> 金币/件 · 余 '+left+' 件':' 已售罄 · 差价仅供参考')+'</span>';
   sort.textContent=ranked?'邻岛优先':'按差价排序';
   panel.querySelector('tbody').innerHTML=prices.map(({q,m,buy,sell,margin,near})=>{
    const label=buy===null?'只收':ports.state.markets[q.id][id]?buy:'售罄';
    return '<tr data-place="'+q.id+'" class="'+(from===q.id?'source':near?'near':'')+'"><td>'+q.name+(near?' <small>邻岛</small>':'')+'</td>'+
     '<td><span>'+G.groups[m.surplus]+'</span> / <em>'+G.groups[m.scarce]+'</em></td><td>'+label+'</td><td>'+sell+'</td>'+
     '<td class="'+(margin>0?'profit':margin<0?'loss':'')+'">'+amount(margin)+'</td></tr>';
   }).join('');
   $('quote-scroll').scrollTop=0;
  }
  item.onchange=choose;source.onchange=draw;
  sort.onclick=()=>{ranked=!ranked;draw();};
  panel.querySelector('.hold-x').onclick=()=>panel.close();choose();panel.showModal();
 }
 function create({ports,life,panel,content,showCargo}){
  const c=life.cargo,s=ports.state;
  const view=document.createElement('div');view.id='trade-desk';
  view.innerHTML=`
   <section class="store-mast">
    <div id="store-art">${DeckCharacterArt.html(101,'store-seller','集市商贩')}</div>
    <div class="store-title"><small id="store-day"></small><h2></h2><div id="store-news"></div></div>
    <div class="store-wallet"><div class="hold-purse">${icon('gold')}<b></b></div><div class="kit-actions"><button id="store-diving" aria-haspopup="dialog">潜水装备</button><button id="store-quotes">各岛行情</button></div></div>
   </section>
   <section id="market-browse" aria-label="商人柜台">
    <div class="counter-rail">
     <h3>商人柜台 <b id="counter-count"></b></h3>
     <span id="counter-tip">点选商品或拖至下方试放</span>
     <button id="store-range" aria-haspopup="dialog" aria-controls="provision-bill"></button>
     <button id="counter-margin" aria-pressed="false" title="标出今日带到邻岛能赚取差价的商品">有差价</button>
     <button id="port-refill"></button>
    </div>
    <div id="market-shelf" aria-label="本地在售商品"></div>
   </section>
   <div id="market-body">
    <section class="market-frame" id="ship-cargo">
     <div class="ship-rail">
      <h3>本船货舱</h3><span id="trade-space"></span>
      <button id="sell-list" aria-controls="trade-inventory" aria-expanded="false">卖船货</button>
      <button id="store-hold" title="打开仓库整理货物">${icon('main')}<span>理货</span><em hidden></em></button>
     </div>
     <div id="trade-board">
      <div id="trade-grid" role="group" aria-label="船舱 20 行 40 列。点空格试放，点船货出售，点箱子查看内部"></div>
      <div id="trade-shadows" aria-hidden="true"></div>
      <div id="trade-hover" hidden></div>
      <section id="trade-inventory" hidden>
       <div class="ship-rail"><h3></h3><input type="search" maxlength="36" id="market-search" placeholder="搜索船货" aria-label="找船上的货物">
        <button id="trade-inventory-close" aria-label="收起船货清单">×</button></div>
       <div id="ship-stacks"></div>
      </section>
     </div>
     <div id="trade-guide"><span></span><button id="trade-auto">自动装箱</button><button id="trade-turn" title="旋转待放的第一堆 · R">旋转</button></div>
    </section>
    <section class="market-frame" id="market-item" aria-label="交易单"></section>
   </div>`;
  const scene=new Image();scene.alt='';scene.src=DeckPortArt.market;
  view.querySelector('#store-art').prepend(scene);
  const bill=document.createElement('dialog');
  bill.id='provision-bill';bill.className='cargo-window';bill.setAttribute('aria-labelledby','bill-title');
  document.body.append(bill);
  const q=sel=>view.querySelector(sel),shelf=q('#market-shelf'),detail=q('#market-item'),grid=q('#trade-grid');
  const drawer=q('#trade-inventory'),search=q('#market-search'),hover=q('#trade-hover'),ghost=q('#trade-shadows');
  let origin='',id='food',qty=1,selling=false,placement=null,turn=false,ranked=false,bin='',drag=null;
  const canTrade=()=>ports.market()?.id===origin&&ports.canTrade();
  const divingShop=DeckDiveGearView.shop({ports,refresh:render,canTrade});
  const station=()=>s.markets[origin];
  const activeSize=()=>C.span({id,rot:turn});
  const address=(key,i)=>key+':'+i;
  const stockText=(k,n)=>G.get(k).name+' × '+n;
  function feedback(text,error=false){
   const e=$('port-feedback');e.textContent=text;e.classList.toggle('short',error);
  }
  function reset(){
   divingShop.close();if(bill.open)bill.close();
   origin='';id='food';qty=1;placement=null;selling=ranked=turn=false;
   closeDrawer();stopDrag();
  }
  function render(){
   const p=ports.market();
   if(!p||!ports.canTrade()||origin&&p.id!==origin){content.textContent='已离开交易地点。';return;}
   const first=!origin;
   if(first){
    origin=p.id;id=T.catalogue(origin)[0];
    feedback('点上方商品买入，点下方船货卖出。确认交易前可以随时改选。');
   }
   ports.refreshMarkets();
   if(view.parentNode!==content)content.replaceChildren(view);
   panel.setAttribute('data-market',p.boat?'boat':'shop');
   $('port-close').textContent='×';$('port-close').setAttribute('aria-label','关闭集市');
   const m=T.conditions(origin,life.state.day);
   q('.store-title h2').textContent=p.name+(p.boat?' · 海上商艇':' · 港口集市');
   q('#store-day').textContent='第 '+life.state.day+' 日   /   '+(m.rate?'海关抽检 '+Math.round(m.rate*100)+'%':'外岛锚地');
   q('#store-news').innerHTML='<span>↓ 过剩 · '+G.groups[m.surplus]+'</span><span>↑ 紧缺 · '+G.groups[m.scarce]+'</span>';
   q('.store-wallet b').textContent=s.gold;
   const risk=c.risk().exposed,alert=q('#store-hold em');
   alert.hidden=!risk;alert.textContent=risk?'! '+risk:'';
   const occupied=C.used(c.bin('main'));
   q('#trade-space').textContent=occupied+' / '+C.MAIN+' 格 · 空余 '+(C.MAIN-occupied);
   const offer=ports.refillQuote(),refill=q('#port-refill');
   const stores=q('#store-range'),range=ports.endurance();
   stores.textContent=range.label;stores.title='查看补给清单 · '+range.detail;
   stores.setAttribute('aria-label','查看补给清单，'+range.label);
   stores.classList.toggle('short',range.low);
   refill.textContent=offer.cost?'补给 · '+offer.cost+' 金币':'本摊已补齐';refill.disabled=!offer.ready;
   refill.title=offer.error||offer.items.filter(i=>i.quantity).map(i=>G.get(i.key).name+' +'+i.quantity).join(' / ')+'。补后'+ports.endurance(offer.changes).label;
   // A completed sale must never turn a second tap into a purchase.
   if(selling&&!c.available(id)){qty=1;placement=null;}
   if(placement?.from&&c.location(placement.from)?.id!==id)placement=null;
   drawOffers();drawGrid();if(!drawer.hidden)drawDrawer();showOrder();
  }
  function drawOffers(){
   const m=T.conditions(origin,life.state.day),next=neighbours(origin);
   const offers=T.catalogue(origin).map(k=>{
    const g=G.get(k),stock=station()[k],price=ports.price(k),room=c.room(k);
    const delta=Math.max(...next.map(p=>T.price(p.id,k,life.state.day,true)))-price;
    return {g,k,stock,price,delta,room};
   });
   if(ranked)offers.sort((a,b)=>b.delta-a.delta);
   q('#counter-count').textContent=offers.length+' 种';
   const control=q('#counter-margin');
   control.setAttribute('aria-pressed',String(ranked));
   control.textContent=ranked?'原顺序':'有差价 '+offers.filter(o=>o.stock&&o.delta>0).length;
   q('#counter-tip').textContent=ranked?'绿字为邻岛最高单件差价':'点选商品或拖至下方试放';
   const range=ports.endurance();
   shelf.innerHTML=offers.map(({g,k,stock,price,delta,room})=>{
    const scarce=(k==='food'||k==='water')&&range.free[k]<range.normal[k];
    const level=scarce?c.count(k)?'low':'empty':'ok';
    const status=!stock?'售罄':!room?(c.count(k)>=G.capacities[k]?'已满':'放不下'):scarce?(k==='food'?'缺粮':'缺水'):ranked&&delta>0?amount(delta):g.illegal?'禁运':group(m,g);
    const label=g.name+'，每堆 '+g.stack+' 件，占 '+size(g)+' 格，单价 '+price+'，店存 '+stock+'，'+(room?'可再装 '+room+' 件':'装不下');
    return `<button class="store-cell" data-good="${k}" data-level="${level}" data-fit="${!!room}" data-stock="${stock}" data-illegal="${g.illegal}"
      aria-pressed="${!selling&&id===k}" draggable="${!!stock}" aria-label="${label}" title="${label}">
      <span class="offer-top"><i class="${!stock||!room||scarce||status==='禁运'?'alert':''}">${status}</i><small>×${stock}</small></span>
      <span class="offer-well"><span class="offer-shape" style="--w:${g.w};--h:${g.h}">${icon(k)}</span></span>
      <strong>${g.name}</strong><span class="offer-size">${size(g)} 格</span>
      <span class="price-tag">${icon('gold')}${price}</span></button>`;
   }).join('');
  }
  function drawGrid(){
   grid.innerHTML=c.bin('main').map((a,i)=>{
    if(!a)return '';
    const g=a.box?C.boxes[a.box]:G.get(a.id),n=a.box?C.used(c.bin(a.box))+'/'+g.size:a.n;
    const label=g.name+' · '+n+(a.box?' 堆，打开箱子':' 件，点此卖出');
    const span=C.span(a);
    return `<button type="button" class="trade-stack ${a.box?'crate':g.illegal?'illegal':''} ${Math.min(span.w,span.h)<2?'narrow':''}"
      style="${cellStyle(i,span)}" data-at="${i}" ${a.box?'data-crate="'+a.box+'"':'draggable="true" data-stack="main:'+i+'"'} title="${label}" aria-label="${label}">
      ${icon(a.box||a.id)}${a.box?'<span>'+g.name+'</span>':''}<b>${n}</b></button>`;
   }).join('');
  }
  function closeDrawer(){
   bin='';search.value='';drawer.hidden=true;
   q('#sell-list').textContent='卖船货';q('#sell-list').setAttribute('aria-expanded','false');
  }
  function openDrawer(key=''){
   bin=key;search.value='';drawer.hidden=false;
   q('#sell-list').textContent='看仓格';q('#sell-list').setAttribute('aria-expanded','true');
   drawDrawer();q('#ship-stacks').scrollTop=0;
  }
  function drawDrawer(){
   const term=search.value.trim().toLowerCase(),stacks=[];
   q('#trade-inventory h3').textContent=bin?C.boxes[bin].name:'本船货单';
   if(bin==='galley'){
    q('#ship-stacks').innerHTML='<p>这里的食材留给厨师长，取回后才可出售。</p><button id="trade-galley">查看烹饪材料箱 ›</button>';
    return;
   }
   if(bin)c.bin(bin).forEach((a,i)=>{if(a)stacks.push({...a,from:address(bin,i)});});
   else for(const g of ordered)if(c.available(g.id))stacks.push({id:g.id,n:c.available(g.id)});
   const rows=stacks.filter(a=>{
    const g=G.get(a.id);
    return [g.name,G.groups[g.group],g.id,DeckLife.names[g.id]].some(s=>s?.toLowerCase().includes(term));
   });
   q('#ship-stacks').innerHTML=rows.map(a=>{
    const g=G.get(a.id),sell=ports.price(g.id,true);
    return `<button draggable="true" data-ship-good="${g.id}" data-stack="${a.from||''}" aria-label="卖出${stockText(g.id,a.n)}，每件${sell}金币">
     ${icon(g.id)}<span><strong>${g.name} ×${a.n}</strong><small>${size(g)} 格/堆 · 收 ${sell} 金</small></span></button>`;
   }).join('')||'<p>'+(term?'没有匹配的船货。':'这里没有可以卖出的货物。')+'</p>';
  }
  function select(k,sell=false,from='',n=1){
   if(!G.get(k))return;
   closeDrawer();hover.hidden=true;
   id=k;selling=sell;qty=n;turn=false;placement=from?{from}:null;
   for(const b of shelf.children)b.setAttribute('aria-pressed',String(!sell&&b.dataset.good===k));
   showOrder();
  }
  function showOrder(){
   const g=G.get(id),buy=ports.price(id),sell=ports.price(id,true),held=c.available(id),reserved=c.reserved(id);
   const note=reserved?'另有 '+reserved+' 件在烹饪材料箱中，取回后才可出售。':g.illegal?'私货先装明仓，进港前请在「理货」中藏入暗格。':g.note;
   const avg=c.basis(id);
   const related=neighbours(origin).map(p=>({...p,price:T.price(p.id,id,life.state.day,true)})).sort((a,b)=>b.price-a.price);
   const from=placement?.from;
   const sourceName=from?(from.startsWith('main:')?'主仓':C.boxes[from.split(':')[0]].name)+'本堆 '+c.location(from).n+' 件':'可卖 '+held+' 件';
   detail.innerHTML=`
    <div class="trade-name">
     ${icon(id)}<div><small>${G.groups[g.group]} · ${selling?sourceName:buy===null?'只收购':'店存 '+station()[id]+' 件'}</small><h3>${g.name}</h3></div>
     <div class="trade-size"><b></b><small>每堆 ${g.stack} 件</small></div>
    </div>
    <p class="trade-description ${g.illegal?'short':''}">${note}</p>
    <div class="trade-rates">
     <button data-side="buy" aria-pressed="${!selling}" ${buy===null?'disabled':''}>${buy===null?'本地只收':'买入 <b>'+buy+'</b> /件'}</button>
     <button data-side="sell" aria-pressed="${selling}" ${held?'':'disabled'}>卖出 <b>${sell}</b> /件</button>
    </div>
    <div class="trade-count"><span>件数</span><div><button data-amount="-1" aria-label="减少一件">−</button>
     <input id="trade-qty" type="number" min="1" max="99999" inputmode="numeric" aria-label="交易数量" value="${qty}">
     <button data-amount="1" aria-label="增加一件">＋</button></div>
     <button data-amount="5">+5</button><button data-max="${selling?'sell':'buy'}">${selling?from?'整堆':'全卖':'最多买'}</button>
    </div>
    <div id="trade-packing" role="status"><div><b></b><span></span></div><small></small></div>
    <div class="trade-actions"><button data-trade="${selling?'sell':'buy'}" class="${selling?'hold-primary':'hold-gold'}"></button></div>
    <div id="trade-balance"></div>
    <div class="trade-routes">
     <div><b>邻岛收价</b><small>${selling?'与本地收价相比':'比本地进价'}</small></div>
     ${related.map(p=>{const delta=p.price-(selling?sell:buy);return '<div><span>'+p.name+'</span><b>'+p.price+'</b><em class="'+(delta>0?'profit':'loss')+'">'+amount(delta)+'</em></div>';}).join('')}
    </div>
    <p id="trade-basis">${held?'可卖 '+held+' 件 · 均价 '+value(avg)+' · 本地卖出每件 '+amount(+(sell-avg).toFixed(1))+' 金':'邻岛差价以今天的报价估算，每日换价。'}</p>`;
   refreshCount();
  }
  function preview(estimate){
   const main=c.bin('main'),g=G.get(id),shadows=[];
   let inBin=0,newStacks=0,merge=0;
   const key=C.binFor(id);
   if(estimate?.inside){
    const n=arr=>arr.reduce((sum,a)=>sum+(a?.id===id?a.n:0),0);
    inBin=Math.abs(n(estimate.inside)-n(c.bin(key)));
   }
   if(estimate)for(let i=0;i<C.MAIN;i++){
    const a=main[i],b=estimate.main[i],v=a||b;
    if(!v)continue;
    let diff;
    if(v.box)diff=v.box===key?inBin:0;
    else if(v.id===id){
     diff=Math.abs((a?.n||0)-(b?.n||0));
     if(!a||!b)newStacks++;else merge+=diff;
    }
    if(!diff)continue;
    const rect=C.span(v);
    shadows.push(`<div class="trade-shadow ${selling?'out':'in'}" style="${cellStyle(i,rect)}">
     ${!a?icon(id):''}<b>${selling?'−':'+'}${diff}</b></div>`);
   }
   if(!estimate&&placement?.to?.startsWith('main:')){
    const i=Number(placement.to.split(':')[1]),{w,h}=activeSize();
    shadows.push('<div class="trade-shadow out" style="'+cellStyle(i,{w:Math.min(w,C.COLS-i%C.COLS),h:Math.min(h,C.ROWS-Math.floor(i/C.COLS))})+'"></div>');
   }
   ghost.innerHTML=shadows.join('');
   const packing=q('#trade-packing'),used=C.used(main),delta=estimate?estimate.used-used:0;
   const what=[];
   if(inBin)what.push(C.boxes[key].name+(selling?' −':' +')+inBin+' 件');
   if(merge)what.push((selling?'主仓取出 ':'主仓并堆 ')+merge+' 件');
   if(newStacks)what.push((selling?'取走 ':'新增 ')+newStacks+' 堆');
   if(estimate&&key&&inBin)what.push('箱内 '+estimate.slots+'/'+C.boxes[key].size+' 堆');
   packing.classList.toggle('blocked',!estimate);
   packing.querySelector('b').textContent=estimate?(selling?'卖出后':'买入后')+' '+estimate.used+' / '+C.MAIN+' 格':selling?'存货不足':'无法装入';
   packing.querySelector('span').textContent=estimate?delta?(delta>0?'占用 +':'腾出 ')+Math.abs(delta)+' 格':'主仓占格不变':'';
   const err=ports.tradeError(id,qty,selling,placement);
   packing.querySelector('small').textContent=estimate?what.join(' · '):err||'请减少数量或改选仓位';
   return err;
  }
  function refreshCount(){
   const max=ports.tradeLimit(id,selling,placement),estimate=c.forecast(id,selling?-qty:qty,placement);
   const error=preview(estimate),total=ports.price(id,selling)*qty,action=q('[data-trade]');
   action.id=(selling?'sell-':'buy-')+id+'-'+qty;
   action.disabled=!!error||!estimate;
   action.textContent=(selling?'确认卖出':'确认买入')+' × '+qty+'　·　'+total+' 金币';
   q('[data-max]').disabled=!max;
   q('[data-amount="-1"]').disabled=qty<=1;
   const balance=q('#trade-balance');
   const after=(!error&&(id==='water'||id==='food'))?ports.endurance({[id]:selling?-qty:qty}):null;
   balance.classList.toggle('short',!!error||!!after?.low);
   balance.textContent=error||(selling?'卖后余额 ':'买后余额 ')+(s.gold+(selling?total:-total))+' 金币'+(after?' · '+after.label:selling?'':' · 最多买 '+max+' 件');
   balance.title=after?.detail||'';
   const label=q('#trade-guide span'),auto=q('#trade-auto'),rotate=q('#trade-turn');
   const to=placement?.to,manual=to?.startsWith('main:');
   const where=manual?'主仓 '+(Number(to.slice(5))%C.COLS+1)+' 列 '+(Math.floor(Number(to.slice(5))/C.COLS)+1)+' 行':to?C.boxes[to].name:'自动装载';
   label.textContent=selling?(placement?.from?'仅出售选中的这一堆，可切换为整船库存。':'点船货或打开箱子，选择具体的一堆。'):
    where+' · '+size(activeSize())+' 格　'+(to?'点空格可改位置':'点空格指定位置，点船货卖出');
   auto.textContent=selling?'整船出售':'自动装载';auto.disabled=!placement&&!turn;auto.hidden=selling&&!placement;
   const g=G.get(id),shape=selling&&placement?.from?C.span(c.location(placement.from)):activeSize();
   q('.trade-size b').textContent=size(shape)+' · '+g.w*g.h+' 格';
   rotate.hidden=selling||g.w===g.h;
   rotate.setAttribute('aria-pressed',String(turn));
   grid.classList.toggle('buying',!selling);
  }
  function quantity(n){
   qty=Math.max(1,Math.min(99999,Math.floor(Number(n))||1));
   q('#trade-qty').value=qty;refreshCount();
  }
  function position(event){
   const r=grid.getBoundingClientRect();
   const x=Math.floor((event.clientX-r.left)*C.COLS/r.width),y=Math.floor((event.clientY-r.top)*C.ROWS/r.height);
   if(x<0||x>=C.COLS||y<0||y>=C.ROWS)return null;
   const i=x+y*C.COLS,a=c.location('main:'+i);
   if(a?.box)return {to:a.box};
   return {to:'main:'+(a?.id?c.owner(i):i),rot:turn};
  }
  function indicate(e){
   if(selling||!drawer.hidden)return;
   const loc=position(e);if(!loc){hover.hidden=true;return;}
   const main=loc.to.startsWith('main:');
   const i=main?Number(loc.to.slice(5)):c.bin('main').findIndex(a=>a?.box===loc.to);
   const a=c.location('main:'+i);
   if(!drag&&a){hover.hidden=true;return;}
   const rect=a?C.span(a):activeSize();
   const token=[id,qty,loc.to,turn,c.revision].join('/');
   if(!hover.hidden&&hover.dataset.token===token)return;
   hover.dataset.token=token;
   const w=Math.min(rect.w,C.COLS-i%C.COLS),h=Math.min(rect.h,C.ROWS-Math.floor(i/C.COLS));
   hover.setAttribute('style',cellStyle(i,{w,h}));
   hover.classList.toggle('blocked',!c.forecast(id,qty,loc));
   hover.hidden=false;
  }
  function chooseSpot(loc){
   if(!loc||selling)return;
   hover.hidden=true;placement=loc;
   const trial=c.forecast(id,qty,placement);
   feedback(trial?'已试放，确认买入后才会扣款。':ports.tradeError(id,qty,false,placement),!trial);
   refreshCount();
  }
  function rotate(){
   const g=G.get(id);
   if(selling||g.w===g.h)return;
   turn=!turn;hover.hidden=true;
   if(placement?.to?.startsWith('main:'))placement.rot=turn;
   else{
    // Rotating an automatically boxed offer explicitly chooses a free
    // position on deck, just as tapping the board would.
    const {w,h}=activeSize(),map=C.layout(c.bin('main'));
    let i=0;
    while(i<C.MAIN&&!DeckStowage.canPlace(map,i,w,h))i++;
    if(i===C.MAIN){turn=!turn;feedback('没有能按此方向放下整堆货物的空位。',true);return;}
    placement={to:'main:'+i,rot:turn};
   }
   chooseSpot(placement);
  }
  function revealOrder(){
   if(window.innerWidth>=820&&window.innerHeight>=540)return;
   const btn=q('[data-trade]'),r=btn.getBoundingClientRect(),bounds=panel.getBoundingClientRect();
   const offset=r.bottom-bounds.bottom+$('port-feedback').offsetHeight+10;
   if(offset>0)panel.scrollTop+=offset;
   else if(r.top<bounds.top)btn.scrollIntoView({block:'nearest'});
  }
  function showBill(){
   if(!canTrade())return;
   const full=ports.refillQuote(),core=ports.refillQuote('essentials'),range=ports.endurance();
   const wages=ports.dailyWages(),debt=ports.debt();
   const same=full.cost===core.cost,after=ports.endurance(full.changes);
   const summary='<span class="'+(range.low?'short':'')+'">当前'+range.label+'</span>'+
    (core.cost?' → <span>补后'+after.label+'</span>':'');
   const line=({key,held,target,quantity,unit,cost})=>{
    const short=quantity>station()[key];
    return '<tr class="'+(short?'short':quantity?'needed':'enough')+'">'+
     '<th scope="row">'+icon(key)+G.get(key).name+'</th><td>'+held+' / '+target+'</td>'+
     '<td>'+(short?'仅余 '+station()[key]:quantity?'+'+quantity:'齐备')+'</td><td>'+unit+'</td><td>'+cost+'</td></tr>';
   };
   function option(quote,kind,text){
    const cash=s.gold-quote.cost,low=cash<wages+debt;
    if(!quote.cost)return '<div><button disabled data-supply="'+kind+'">'+quote.error+'</button></div>';
    const info=quote.error||(low?'余 '+cash+' 金，发薪差 '+(wages+debt-cash)+' 金':'余 '+cash+' 金币');
    return '<div><button data-supply="'+kind+'" class="'+(kind==='all'?'hold-gold':'hold-primary')+'"'+(quote.ready?'':' disabled')+'>'+
     text+' · '+quote.cost+' 金</button><small class="'+(quote.cost&&(!quote.ready||low)?'short':'')+'">'+info+'</small></div>';
   }
   bill.innerHTML='<div class="bill-top"><div><small>'+ports.market().name+'　/　第 '+life.state.day+' 日</small><h2 id="bill-title">补给清单</h2></div>'+
    '<div class="hold-purse">'+icon('gold')+'<b>'+s.gold+'</b></div><button id="bill-close" aria-label="关闭补给清单" autofocus>×</button></div>'+
    '<div class="bill-body"><p class="bill-range">'+summary+'</p>'+
    '<table><thead><tr><th>本摊物资</th><th>现有 / 目标</th><th>补入</th><th>单价</th><th>小计</th></tr></thead><tbody>'+
    full.items.map(line).join('')+'</tbody></table>'+
    '<p class="bill-note">'+range.detail+'</p>'+
    '<p class="bill-wage">明日薪资 '+wages+' 金币'+(debt?'　·　欠薪 '+debt+' 金币':'')+'　·　超出目标的库存保留</p>'+
    '<div class="bill-options">'+(same?'':option(core,'essentials','只补粮水'))+option(full,'all','本摊补齐')+'</div></div>';
   bill.showModal();
  }
  bill.onclick=e=>{
   const btn=e.target.closest('button');
   if(!btn||btn.disabled)return;
   if(btn.id==='bill-close'){bill.close();return;}
   if(btn.dataset.supply){bill.close();checkout(btn.dataset.supply);}
  };
  function checkout(refill){
   if(!canTrade()){feedback('交易地点已变化，本次未成交。',true);return;}
   const ok=refill?ports.refill(refill):ports.trade(id,qty,selling,placement);
   if(ok){qty=1;turn=false;placement=null;closeDrawer();}
   render();feedback(s.message,!ok);
  }
  function pickSale(k,from){
   select(k,true,from);
   feedback(from?'已选中这一堆。选择件数后确认卖出。':'按全船库存出售，优先卖出明仓的货物。');
   revealOrder();
  }
  view.addEventListener('click',e=>{
   const btn=e.target.closest('button');
   if(!btn){if(e.target===grid&&!selling)chooseSpot(position(e));return;}
   if(btn.disabled)return;
   const d=btn.dataset;
   if(d.good){
    select(d.good);feedback('点主仓空位试放，或直接确认买入并自动装载。');
    revealOrder();return;
   }
   if(d.crate){openDrawer(d.crate);return;}
   if(d.shipGood||d.stack){
    const key=d.shipGood||c.location(d.stack)?.id;
    if(key)pickSale(key,d.stack);return;
   }
   if(d.side){
    const sell=d.side==='sell';
    if(sell!==selling)select(id,sell);
    return;
   }
   if(d.amount){quantity(qty+Number(d.amount));return;}
   if(d.max){quantity(ports.tradeLimit(id,selling,placement));return;}
   if(d.trade){checkout(false);return;}
   if(btn.id==='trade-auto'){select(id,selling,'',qty);feedback(selling?'已切换到整船库存。':'将自动并堆、装箱，再使用主仓。');return;}
   if(btn.id==='trade-turn'){rotate();return;}
   if(btn.id==='counter-margin'){ranked=!ranked;drawOffers();return;}
   if(btn.id==='store-diving'){divingShop.open();return;}
   if(btn.id==='store-quotes'){quotes(id,ports,life);return;}
   if(btn.id==='trade-galley'){closeDrawer();showCargo('galley');return;}
   if(btn.id==='store-hold'){showCargo(c.count(id)?id:'');return;}
   if(btn.id==='store-range'){showBill();return;}
   if(btn.id==='port-refill'){checkout('all');return;}
   if(btn.id==='sell-list'){if(drawer.hidden||bin)openDrawer();else closeDrawer();return;}
   if(btn.id==='trade-inventory-close')closeDrawer();
  });
  grid.onpointermove=e=>{if(e.pointerType==='mouse'&&!drag)indicate(e);};
  grid.onpointerleave=()=>{hover.hidden=true;};
  function stopDrag(){
   drag=null;hover.hidden=true;view.removeAttribute('data-drag');
  }
  view.addEventListener('dragstart',e=>{
   const b=e.target.closest('[draggable="true"]');
   if(!b){e.preventDefault();return;}
   const {good,stack,shipGood}=b.dataset,k=good||shipGood||c.location(stack)?.id;
   if(!k){e.preventDefault();return;}
   drag={k,from:stack,sell:!good};
   if(good){closeDrawer();if(selling||id!==k)select(k);}
   view.dataset.drag=drag.sell?'sell':'buy';
   e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',k);
  });
  view.addEventListener('dragover',e=>{
   if(!drag)return;
   const where=e.target.closest(drag.sell?'#market-browse':'#trade-board');
   if(!where)return;
   e.preventDefault();e.dataTransfer.dropEffect='move';
   if(!drag.sell)indicate(e);
  });
  view.addEventListener('drop',e=>{
   if(!drag)return;
   e.preventDefault();
   const {sell,k,from}=drag;stopDrag();
   if(sell&&e.target.closest('#market-browse'))pickSale(k,from);
   else if(!sell&&e.target.closest('#trade-board'))chooseSpot(position(e));
  });
  view.addEventListener('dragend',stopDrag);
  view.addEventListener('keydown',e=>{
   if(e.target.matches('input,select')||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
   if(e.key==='Escape'&&!drawer.hidden){e.preventDefault();closeDrawer();return;}
   if(e.code==='KeyR'){e.preventDefault();rotate();}
  });
  search.oninput=drawDrawer;
  view.addEventListener('input',e=>{if(e.target.id==='trade-qty'&&e.target.value)quantity(e.target.value);});
  view.addEventListener('change',e=>{if(e.target.id==='trade-qty')quantity(e.target.value);});
  $('life-panel').addEventListener('close',()=>{
   if(panel.open&&panel.hasAttribute('data-market')){
    if(placement?.from)placement=null;
    render();
   }
  });
  function exit(){
   panel.removeAttribute('data-market');
   $('port-close').textContent='返回港口 ×';$('port-close').setAttribute('aria-label','关闭港口');
   $('port-feedback').classList.remove('short');reset();
  }
  return {render,exit,reset};
 }
 return {create,quotes};
})();
