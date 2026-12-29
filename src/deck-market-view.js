/* The manifest is local to this visit. Only checkout changes the ledgers. */
window.DeckMarketView=(()=>{
 'use strict';
 const $=id=>document.getElementById(id),G=DeckGoods,T=DeckTrade,C=DeckCargo,{icon}=DeckCargoArt;
 const ordered=[...G.supplies.map(G.get),...G.list.filter(g=>!G.supplies.includes(g.id))];
 const amount=n=>n>0?'+'+n:String(n);
 const value=n=>Number.isInteger(n)?n:n.toFixed(1);
 const size=g=>g.w+'×'+g.h;
 const group=(m,g)=>g.store||g.id==='bait'?'':m.surplus===g.group?'过剩':m.scarce===g.group?'紧缺':'';
 const cellStyle=(i,g,cols=C.COLS)=>'--x:'+i%cols+';--y:'+Math.floor(i/cols)+';--w:'+g.w+';--h:'+g.h;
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
   $('quote-compare').innerHTML=icon(id)+'<span>'+g.name+' · '+size(g)+' 格　'+T.byId[from].name+
    (left?' 买入 <b>'+base+'</b> 金币/'+g.unit+' · 余 '+left+g.unit:' 已售罄 · 差价仅供参考')+'</span>';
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
   <section id="market-browse" aria-label="商人货架">
    <div class="counter-rail">
     <h3>商人货架 <b id="counter-count"></b></h3>
     <span id="counter-tip">拖到货舱待购</span>
     <button id="store-range" aria-haspopup="dialog" aria-controls="provision-bill"></button>
     <button id="counter-margin" aria-pressed="false" title="标出今日带到邻岛能赚取差价的商品">有差价</button>
     <button id="port-refill" aria-haspopup="dialog" aria-controls="provision-bill"></button>
    </div>
    <div id="market-shelf" aria-label="本地在售商品"></div>
   </section>
   <div id="market-body">
    <section class="market-frame" id="ship-cargo">
     <div id="counter-head">
      <h3>商人柜台</h3><span id="counter-info"></span>
      <button id="counter-focus" hidden>查看待售</button>
     </div>
     <div id="trade-counter" role="group" aria-label="商人柜台，拖入船货待售"></div>
     <div class="ship-rail">
      <h3>本船货舱</h3><span id="trade-space"></span>
      <button id="sell-list" aria-controls="trade-inventory" aria-expanded="false">卖船货</button>
      <button id="store-hold" title="打开仓库整理货物">${icon('main')}<span>理货</span><em hidden></em></button>
     </div>
     <div id="trade-board">
      <div id="trade-grid" role="group" aria-label="船舱 ${C.ROWS} 行 ${C.COLS} 列。拖入商品试放，拖出船货待售，点箱子查看内部"></div>
      <div id="trade-shadows"></div>
      <div id="trade-hover" hidden></div>
      <section id="trade-inventory" hidden>
       <div class="ship-rail"><h3></h3><input type="search" maxlength="36" id="market-search" placeholder="搜索船货" aria-label="找船上的货物">
        <button id="trade-inventory-close" aria-label="收起船货清单">×</button></div>
       <div id="ship-stacks"></div>
      </section>
     </div>
     <div id="trade-guide"><span></span><button id="trade-auto">放入待购</button><button id="trade-turn" title="旋转 · 拖动中可用滚轮或 Q / E / R">旋转</button></div>
    </section>
    <section class="market-frame" id="market-item" aria-label="交易单"></section>
   </div><div id="trade-dock" hidden></div>`;
  const scene=new Image();scene.alt='';scene.src=DeckPortArt.market;
  view.querySelector('#store-art').prepend(scene);
  const bill=document.createElement('dialog');
  bill.id='provision-bill';bill.className='cargo-window';bill.setAttribute('aria-labelledby','bill-title');
  document.body.append(bill);
  const q=sel=>view.querySelector(sel),shelf=q('#market-shelf'),detail=q('#market-item'),grid=q('#trade-grid');
  const drawer=q('#trade-inventory'),search=q('#market-search'),hover=q('#trade-hover'),ghost=q('#trade-shadows');
  const tray=q('#trade-counter'),dock=q('#trade-dock');
  const compact=matchMedia('(max-width:819px),(max-height:650px)');
  compact.addEventListener('change',()=>{if(view.isConnected)placeAction();});
  function placeAction(){
   const active=selling?sale:trial,bar=q('.trade-actions');
   dock.hidden=!active||!compact.matches;
   if(!bar)return;
   if(dock.hidden)q('#trade-balance').before(bar);
   else dock.replaceChildren(bar);
  }
  const D=DeckItemDrag;
  view.style.setProperty('--hold-cols',C.COLS);view.style.setProperty('--hold-rows',C.ROWS);
  view.style.setProperty('--tray-rows',T.counter.h);
  let origin='',id='food',selling=false,placement=null,turn=false,ranked=false,bin='';
  let cart=[],sales=[],trial=null,sale=null,last=-1,chosen=false,blocked='';
  let marked=[];
  function mark(addrs=[]){
   marked=addrs;
   for(const e of view.querySelectorAll('[data-stack]'))e.classList.toggle('marked',marked.includes(e.dataset.stack));
  }
  const saleIndex=from=>sales.findIndex(l=>l.from===from);
  const purchaseAt=to=>cart.findIndex(l=>l.placement.to===to);
  const sum=rows=>rows.reduce((v,l)=>v+l.unit*l.n,0);
  const currentSale=()=>selling&&placement?saleIndex(placement.from):-1;
  const onTray=addr=>saleIndex(addr)>=0;
  const stockOnly=from=>G.units(c.location(from))===G.units(projected(from.split(':')[0])[Number(from.split(':')[1])]);
  function focusBuy(index=-1){
   if(marked.length)mark();
   const row=cart[index];
   selling=chosen=false;last=index;placement=null;blocked='';
   turn=!!row?.placement.rot;
   if(row)id=row.id;else if(!T.offers(origin,id))id=T.catalogue(origin)[0];
  }
  function focusSale(row){
   if(marked.length)mark();
   selling=true;chosen=false;turn=false;last=-1;blocked='';
   id=row.id;placement={from:row.from,value:row.n};
  }
  function focusRemaining(preferSale){
   if(sales.length&&(preferSale||!cart.length))focusSale(sales.at(-1));
   else focusBuy(cart.length-1);
  }
  const offer=k=>ports.offerItem(k,pending(k));
  const line=(loc=null)=>{const next=offer(id);return next&&{...next,placement:loc};};
  const projected=key=>trial?.ready?trial.bins[key]:c.bin(key);
  const pending=k=>trial?.changes?.[k]||0;
  const canTrade=()=>ports.market()?.id===origin&&ports.canTrade();
  const divingShop=DeckDiveGearView.shop({ports,refresh:render,canTrade});
  const station=()=>s.markets[origin];
  const activeSize=()=>C.span({id,rot:turn});
  const address=(key,i)=>key+':'+i;
  const stockText=(k,n)=>{const g=G.get(k);return g.name+(g.capacity?' · '+n+g.unit:'');};
  function feedback(text,error=false){
   const e=$('port-feedback');e.textContent=text;e.classList.toggle('short',error);
  }
  function reset(){
   divingShop.close();if(bill.open)bill.close();
   origin='';id='food';placement=null;selling=ranked=turn=false;
   marked=[];cart=[];sales=[];trial=sale=null;last=-1;chosen=false;blocked='';
   closeDrawer();gesture.stop();
  }
  function render(){
   const p=ports.market();
   if(!p||!ports.canTrade()||origin&&p.id!==origin){content.textContent='已离开交易地点。';return;}
   const first=!origin;
   if(first){
    origin=p.id;id=T.catalogue(origin)[0];
    feedback('拖商品到货舱待购，拖船货到柜台待售。选好后点「购买」或「出售」。');
   }
   ports.refreshMarkets();
   trial=cart.length?ports.cartQuote(cart):null;
   sale=sales.length?ports.saleQuote(sales):null;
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
   const occupied=C.used(projected('main'));
   q('#trade-space').textContent=occupied+' / '+C.MAIN+' 格 · 空余 '+(C.MAIN-occupied);
   const offer=ports.refillQuote(),refill=q('#port-refill');
   const stores=q('#store-range'),range=ports.endurance();
   stores.textContent=range.label;stores.title='查看补给清单 · '+range.detail;
   stores.setAttribute('aria-label','查看补给清单，'+range.label);
   stores.classList.toggle('short',range.low);
   refill.textContent=offer.cost?'补给 · '+offer.cost+' 金币':'本摊已补齐';refill.disabled=!offer.ready;
   refill.title=offer.error||offer.items.filter(i=>i.quantity).map(i=>G.get(i.key).name+' +'+i.quantity).join(' / ')+'。补后'+ports.endurance(offer.changes).label;
   if(selling&&currentSale()<0&&(!placement?.from||c.location(placement.from)?.id!==id||G.units(c.location(placement.from))!==placement.value)){
    focusRemaining(false);
   }
   drawOffers();drawGrid();if(!drawer.hidden)drawDrawer();
   if(marked.length)mark(marked.filter(from=>ports.saleItem(from)&&!onTray(from)));
   drawCounter();showOrder();
  }
  // On a phone the UA can snap taps on bare divs to a nearby button.
  // Give unoccupied space its own hit surface behind all placed objects.
  const floor=label=>'<button class="trade-floor" type="button" tabindex="-1" aria-label="'+label+'"></button>';
  const onFloor=(node,surface)=>node===surface||node.parentNode===surface&&node.classList.contains('trade-floor');
  function drawCounter(){
   const filled=sales.length>0;
   tray.classList.toggle('empty',!filled);
   const selected=marked.map(ports.saleItem).filter(Boolean);
   q('#counter-info').textContent=selected.length?'已选 '+selected.length+' 件 · 收价 '+sum(selected)+' 金币':
    filled?sales.length+' 件待售 · 共 '+sum(sales)+' 金币':matchMedia('(max-width:819px) and (pointer:coarse)').matches?'从下方拖入船货':'从空格拖框，可多选船货';
   q('#counter-focus').hidden=!filled||selling;
   tray.innerHTML=floor('选择柜台空位')+sales.map((l,i)=>{
    const label=stockText(l.id,l.n)+' · '+l.n*l.unit+' 金币 · 拖回船舱取回';
    return '<button class="sale-piece" data-sale="'+i+'" style="'+cellStyle(l.at,C.span(l),T.counter.w)+'"'+
     ' aria-pressed="'+(i===currentSale())+'" title="'+label+'" aria-label="'+label+'">'+icon(l.id)+
     (G.get(l.id).capacity?'<b>'+l.n+'</b>':'')+'</button>';
   }).join('');
  }
  function returnSlot(from,style){
   const i=saleIndex(from),l=sales[i],label='取回'+stockText(l.id,l.n);
   return '<button type="button" class="sale-origin" data-restore-sale="'+i+'" style="'+style+'" title="'+label+'" aria-label="'+label+'">↩</button>';
  }
  function drawOffers(){
   const m=T.conditions(origin,life.state.day),next=neighbours(origin);
   const offers=T.catalogue(origin).map(k=>{
    const g=G.get(k),pack=offer(k),stock=pack?.left||0,price=pack?.cost||0;
    const delta=(Math.max(...next.map(p=>T.price(p.id,k,life.state.day,true)))-ports.price(k))*(pack?.n||1);
    const room=stock>0&&c.fitsOffer(k,pack.n,trial);
    return {g,k,stock,price,delta,room,pack};
   });
   if(ranked)offers.sort((a,b)=>b.delta-a.delta);
   q('#counter-count').textContent=offers.length+' 种';
   const control=q('#counter-margin');
   control.setAttribute('aria-pressed',String(ranked));
   control.textContent=ranked?'原顺序':'有差价 '+offers.filter(o=>o.stock&&o.delta>0).length;
   q('#counter-tip').textContent=ranked?'绿字为邻岛最高单件差价':'拖商品到下方货舱待购';
   const range=ports.endurance();
   shelf.innerHTML=offers.map(({g,k,stock,price,delta,room,pack})=>{
    const scarce=(k==='food'||k==='water')&&range.free[k]<range.normal[k];
    const level=scarce?c.count(k)?'low':'empty':'ok';
    const status=!stock?'售罄':!room?'放不下':scarce?(k==='food'?'缺粮':'缺水'):ranked&&delta>0?amount(delta):g.illegal?'禁运':group(m,g);
    const inside=g.capacity&&stock?G.contents(g,pack.n):'';
    const label=g.name+'，'+G.tags[g.tag]+'，占 '+size(g)+' 格'+(inside?'，余量 '+inside:'')+
     (stock?'，本件 '+price+' 金币，库存 '+stock+g.unit:'，已售罄');
    return `<button class="store-cell" data-good="${k}" data-tag="${g.tag}" data-level="${level}" data-fit="${!!room}" data-stock="${stock}" data-illegal="${g.illegal}"
      aria-pressed="${chosen&&!selling&&id===k}" draggable="false" aria-label="${label}" title="${label}">
      <span class="offer-top"><i class="${!stock||!room||scarce||status==='禁运'?'alert':''}">${status}</i><small>${stock?(inside?pack.n+'/'+g.capacity:'余 '+stock):''}</small></span>
      <span class="offer-well"><span class="offer-shape" style="--w:${g.w};--h:${g.h}">${icon(k)}</span></span>
      <strong>${g.name}</strong><span class="offer-size">${size(g)} 格</span>
      <span class="price-tag">${icon('gold')}${price||'—'}</span></button>`;
   }).join('');
  }
  function drawGrid(){
   grid.innerHTML=floor('选择货舱空位')+c.bin('main').map((a,i)=>{
    if(!a)return '';
    const g=a.box?C.boxes[a.box]:G.get(a.id),n=a.box?C.used(projected(a.box))+'/'+g.size:a.value;
    const label=g.name+' · '+G.tags[g.tag]+(a.box?' · '+n+' 格，打开箱子':(n?' · '+G.contents(g,n):'')+'，拖到柜台待售');
    const span=C.span(a);
    if(onTray(address('main',i)))return returnSlot(address('main',i),cellStyle(i,span));
    return `<button type="button" class="trade-stack ${a.box?'crate':g.illegal?'illegal':''} ${Math.min(span.w,span.h)<2?'narrow':''}"
      style="${cellStyle(i,span)}" data-tag="${g.tag}" data-at="${i}" ${a.box?'data-crate="'+a.box+'"':'data-stack="main:'+i+'"'} title="${label}" aria-label="${label}">
      ${icon(a.box||a.id)}${a.box?'<span>'+g.name+'</span>':''}${n?'<b>'+n+'</b>':''}</button>`;
   }).join('');
  }
  function closeDrawer(){
   if(marked.length){focusRemaining(selling);refreshSelection();}
   bin='';search.value='';drawer.hidden=true;
   q('#sell-list').textContent='卖船货';q('#sell-list').setAttribute('aria-expanded','false');
  }
  function openDrawer(key=''){
   if(marked.length){mark();focusRemaining(selling);refreshSelection();}
   bin=key;search.value='';drawer.hidden=false;
   q('#sell-list').textContent='看仓格';q('#sell-list').setAttribute('aria-expanded','true');
   drawDrawer();q('#ship-stacks').scrollTop=0;
  }
  function drawDrawer(){
   const term=search.value.trim().toLowerCase(),stacks=[];
   const container=q('#ship-stacks'),box=C.boxes[bin];
   search.hidden=!!box;container.classList.toggle('opened-crate',!!box);
   q('#trade-inventory h3').textContent=box?box.name+' · '+C.used(projected(bin))+'/'+box.size+' 格':'本船货单';
   if(box){
    const cells=projected(bin),map=C.layout(cells,bin);
    container.innerHTML='<div id="trade-bin" class="crate-grid" data-bin="'+bin+'" style="--cols:'+box.w+';--rows:'+box.h+'">'+cells.map((a,i)=>{
     if(map[i]&&map[i]!==i+1)return '';
     const rect=a?C.span(a):{w:1,h:1},g=a&&G.get(a.id),owned=G.units(c.bin(bin)[i]),extra=G.units(a)-owned;
     const sell=owned&&bin!=='galley';
     const from=address(bin,i);
     if(onTray(from))return returnSlot(from,cellStyle(i,rect,box.w));
     const purchase=extra&&trial?.ready?purchaseAt(from):-1;
     const attrs=purchase>=0?' data-purchase="'+purchase+'"':sell?' data-ship-good="'+a.id+'" data-stack="'+from+'"':'';
     const label=a?stockText(a.id,G.units(a))+' · '+size(rect)+' 格'+(extra?' · 待购':''):'空格，第 '+(Math.floor(i/box.w)+1)+' 行第 '+(i%box.w+1)+' 列';
     return '<button class="crate-piece'+(extra?' pending':'')+'" data-cell="'+i+'" style="'+cellStyle(i,rect,box.w)+'"'+attrs+
      ' data-tag="'+(g?.tag||'')+'" title="'+label+'" aria-label="'+label+'">'+(a?icon(a.id)+(a.value?'<b>'+a.value+'</b>':''):'')+'</button>';
    }).join('')+'</div><button id="'+(bin==='galley'?'trade-galley':'trade-organize')+'">'+(bin==='galley'?'厨师长留用 · 查看':'整理箱内货物')+' ›</button>';
    return;
   }
   for(const [key,items] of Object.entries(c.hold.bins)){
    if(key==='galley')continue;
    items.forEach((a,i)=>{if(a?.id&&!onTray(address(key,i)))stacks.push({id:a.id,n:G.units(a),from:address(key,i)});});
   }
   const rows=stacks.filter(a=>{
    const g=G.get(a.id);
    return [g.name,G.groups[g.group],G.tags[g.tag],g.id,DeckLife.names[g.id]].some(s=>s?.toLowerCase().includes(term));
   });
   q('#ship-stacks').innerHTML=rows.map(a=>{
    const g=G.get(a.id),sell=ports.price(g.id,true);
    return `<button data-ship-good="${g.id}" data-stack="${a.from||''}" aria-label="放上柜台待售${stockText(g.id,a.n)}，收 ${sell*a.n} 金币">
     ${icon(g.id)}<span><strong>${stockText(g.id,a.n)}</strong><small>${locationText({to:a.from})} · ${sell*a.n} 金</small></span></button>`;
   }).join('')||'<p>'+(term?'没有匹配的船货。':'这里没有可以卖出的货物。')+'</p>';
  }
  function select(k){
   if(!G.get(k))return;
   if(!bin)closeDrawer();
   focusBuy();chosen=true;id=k;
   feedback('点空格指定位置，或点「放入待购」自动装载。');
   refreshSelection();
  }
  function inspectOwned(from){
   const item=ports.saleItem(from);
   if(!item)return;
   focusSale(item);chosen=true;
   feedback('将'+stockText(id,item.n)+'拖上柜台待售，或点空格移动。');
   refreshSelection();
  }
  function refreshSelection(){
   for(const b of shelf.children)b.setAttribute('aria-pressed',String(chosen&&!selling&&b.dataset.good===id));
   for(const b of view.querySelectorAll('[data-stack]'))b.classList.toggle('inspecting',selling&&b.dataset.stack===placement?.from);
   drawCounter();showOrder();
  }
  function showOrder(){
   const g=G.get(id),buy=ports.price(id),sell=ports.price(id,true),held=c.available(id),reserved=c.reserved(id);
   const note=reserved?'另有 '+reserved+g.unit+'在烹饪材料箱中，取回后才可出售。':g.illegal?'私货先装明仓，进港前请在「理货」中藏入暗格。':g.note;
   const avg=c.basis(id);
   const related=neighbours(origin).map(p=>({...p,price:T.price(p.id,id,life.state.day,true)})).sort((a,b)=>b.price-a.price);
   const pack=offer(id),selected=selling?placement.value:pack?.n||cart[last]?.n;
   const label=selling?(currentSale()>=0?'待售 · ':'')+locationText({to:placement.from}):cart[last]?(pack?'下一件 · 每'+g.unit+' '+buy+' 金':'已全部放入待购'):!pack?'本摊售罄':G.groups[g.group]+' · '+(g.capacity?'每'+g.unit+' '+buy+' 金':'柜台现货');
   const inside=g.capacity&&selected?G.contents(g,selected):'';
   dock.replaceChildren();
   detail.innerHTML=`
    <div class="trade-name">
     ${icon(id)}<div><small>${label}</small><h3>${g.name}</h3></div>
     <div class="trade-size"><b></b><small>${G.tags[g.tag]}${inside?' · 余量 '+inside:''}</small></div>
    </div>
    <p class="trade-description ${g.illegal?'short':''}">${note}</p>
    <div class="trade-rates">
     ${selling?'<button data-side="buy" '+(!pack?'disabled':'')+'>'+(buy===null?'本地只收':!pack?'已售罄':'返回选购')+'</button>':
       '<span class="item-price">'+(selected?'本件 <b>'+buy*selected+'</b> 金币':'已售罄')+'</span>'}
     ${selling?'<span class="item-price sale">本件收 <b>'+sell*selected+'</b> 金币</span>':'<button data-side="sell" '+(held?'':'disabled')+'>选船货待售</button>'}
    </div>
    <div id="trade-packing" role="status"><div><b></b><span></span></div><small></small></div>
    <div id="trade-cart" hidden></div>
    <div class="trade-actions"><button data-trade="${selling?'sell':'buy'}" class="${selling?'hold-primary':'hold-gold'}"></button></div>
    <div id="trade-balance"></div>
    <div class="trade-routes">
     <div><b>邻岛收价 / ${g.unit}</b><small>${selling?'与本地收价相比':'比本地进价'}</small></div>
     ${related.map(p=>{const delta=p.price-(selling?sell:buy);return '<div><span>'+p.name+'</span><b>'+p.price+'</b><em class="'+(delta>0?'profit':'loss')+'">'+amount(delta)+'</em></div>';}).join('')}
    </div>
    <p id="trade-basis">${held?'可卖 '+held+g.unit+' · 均价 '+value(avg)+' · 本地卖出每'+g.unit+' '+amount(+(sell-avg).toFixed(1))+' 金':'邻岛差价以今天的报价估算，每日换价。'}</p>`;
   drawCart();refreshOrder();placeAction();
  }
  function shadows(){
   const main=c.bin('main'),after=projected('main'),out=[];
   for(let i=0;i<C.MAIN;i++){
    const a=main[i],b=after[i];if(!b)continue;
    const slot=address('main',i),idx=purchaseAt(slot);
    let diff=G.units(b)-G.units(a);
    if(b.box){
     const here=c.bin(b.box),next=projected(b.box);
     diff=Number(next.some((x,j)=>x?.id!==here[j]?.id||x?.value!==here[j]?.value));
    }
    if(!diff)continue;
    const label=b.box?C.boxes[b.box].name+'内有待购货物':stockText(b.id,cart[idx]?.n||diff)+' · 待购，可拖回货架';
    const attrs=b.box?'class="trade-shadow in box-preview" tabindex="-1" aria-hidden="true"':'class="trade-shadow in" data-purchase="'+idx+'"';
    out.push('<button type="button" data-preview-at="'+i+'" '+attrs+' title="'+label+'" aria-label="'+label+
     '" style="'+cellStyle(i,C.span(b))+'">'+(!a?icon(b.id):'')+
     (b.box?'<b>待购</b>':b.value?'<b>'+b.value+'</b>':'')+'</button>');
   }
   ghost.innerHTML=out.join('');
  }
  function locationText(loc){
   if(!loc)return '自动装载';
   const [key,i]=loc.to.split(':'),name=key==='main'?'主仓':C.boxes[key].name;
   if(i==null)return name;
   const cols=DeckStowage.grid(key).w;
   return name+' '+(Math.floor(Number(i)/cols)+1)+' 行 '+(Number(i)%cols+1)+' 列';
  }
  function drawCart(){
   const rows=selling?sales:cart,other=selling?cart:sales,el=q('#trade-cart');
   el.hidden=!rows.length&&!other.length;
   if(el.hidden)return;
   el.innerHTML='<div class="cart-heading"><strong>'+(selling?'待售':'待购')+' · '+rows.length+' 件</strong><b>'+sum(rows)+' 金币</b>'+
    (other.length?'<button id="cart-resume">'+(selling?'待购':'待售')+' '+other.length+'</button>':'')+
    (rows.length?'<button id="cart-clear">清空</button>':'')+'</div>'+
    '<div id="cart-lines">'+rows.map((l,i)=>'<div class="cart-line" data-line="'+i+'">'+
      icon(l.id)+'<span>'+stockText(l.id,l.n)+'<small>'+locationText(selling?{to:l.from}:l.placement)+'</small></span><b>'+l.unit*l.n+' 金</b>'+
      '<button data-remove="'+i+'" aria-label="'+(selling?'取回':'移除')+'第 '+(i+1)+' 件'+G.get(l.id).name+'">×</button></div>').join('')+'</div>';
   const lines=q('#cart-lines');lines.scrollTop=lines.scrollHeight;
  }
  function refreshOrder(){
   shadows();
   const g=G.get(id),action=q('[data-trade]'),packing=q('#trade-packing'),bill=selling?sale:trial;
   const item=selling?null:line(),next=item?ports.cartQuote([...cart,item]):null;
   const sellingIndex=currentSale(),onCounter=sellingIndex>=0;
   const warning=bill?.error||blocked||(!selling&&!cart.length&&chosen&&(next?.error||(!item?'这件商品已售罄':'')))||'';
   const used=C.used(c.bin('main')),space=bill?.used??used,delta=space-used;
   packing.classList.toggle('blocked',!!warning);
   packing.querySelector('b').textContent=bill?.error?'无法结算':(bill?(selling?'卖出后':'买入后'):'主仓')+' '+space+' / '+C.MAIN+' 格';
   packing.querySelector('span').textContent=delta?(delta>0?'占用 +':'腾出 ')+Math.abs(delta)+' 格':'空余 '+(C.MAIN-used)+' 格';
   packing.querySelector('small').textContent=warning||(selling?'只出售已摆上柜台的船货':cart.length?'仅结算待购清单中的货物':'拖至空格或点「放入待购」，可选多件');
   const total=selling?sale?.income:trial?.cost;
   action.id=selling?'cart-sell':'cart-buy';
   action.disabled=!bill?.ready;
   action.textContent=(selling?'出售':'购买')+(total?' · '+total+' 金币':'');
   const balance=q('#trade-balance'),changes=bill?.changes;
   const after=changes?.food||changes?.water?ports.endurance(changes):null;
   balance.classList.toggle('short',!!warning||!!after?.low);
   balance.textContent=bill?.error||blocked||(!bill?(selling?'先把船货放上柜台，点出售后收款':'先放入货舱，点购买后扣款'):
    (selling?'卖后余额 ':'买后余额 ')+(s.gold+(selling?total:-total))+' 金币'+(after?' · '+after.label:''));
   balance.title=after?.detail||'';
   const label=q('#trade-guide span'),auto=q('#trade-auto'),rotate=q('#trade-turn');
   label.textContent=selling?(onCounter?'继续拖入船货，或拖回货舱取回':g.capacity?'点同类补给合并，点空格移动':'点柜台待售，点空格移动'):
    !chosen?(last>=0?'拖回货架可撤销，拖到空格可移位':'将商品拖入货舱，船货拖上柜台'):
     !item?'这件商品已全部放入待购':stockText(id,item.n)+' · '+size(activeSize())+' 格 · 点空格放入';
   auto.textContent=selling?(onCounter?'取回此件':'放上柜台'):(last>=0?'再放一件':'放入待购');
   auto.disabled=selling?!placement:!(chosen||last>=0)||!next?.ready;
   auto.title=selling?(onCounter?'从柜台取回这一件':'放上柜台，点出售后收款'):next?.error||'自动选择空位，最后点购买';
   const shape=selling?C.span(onCounter?sales[sellingIndex]:c.location(placement.from))||g:activeSize();
   q('.trade-size b').textContent=size(shape)+' · '+g.w*g.h+' 格';
   rotate.hidden=(!chosen&&!onCounter&&last<0)||g.w===g.h;
   if(marked.length){
    label.textContent='已框选 '+marked.length+' 件 · 拖到商人柜台';
    auto.textContent='放上柜台';auto.disabled=false;rotate.hidden=true;
   }
   rotate.setAttribute('aria-pressed',String(selling?!!sales[sellingIndex]?.rot:turn));
   grid.classList.toggle('buying',!selling&&chosen);
  }
  function reject(message){
   blocked=message;feedback(message,true);refreshOrder();
  }
  function moveOwned(from,to,rotate=false,takeBack=-1){
   const src=c.location(from),dest=c.location(to),box=C.boxes[to];
   if(!src?.id)return;
   if(from===to&&!rotate){if(takeBack>=0)removeLine(true,takeBack);return;}
   if(onTray(to)&&from!==to||!stockOnly(from)){reject('这件货物已有交易安排，请先从清单取回。');return;}
   const g=G.get(src.id),merging=g.capacity&&dest?.id===src.id&&src!==dest;
   if(dest&&dest!==src&&dest.id===src.id&&!g.capacity){reject('每件'+g.name+'需单独占格，请放到空格。');return;}
   const ok=box?c.transfer(from,undefined,to,cart):c.move(from,to,undefined,rotate,cart);
   if(!ok){reject(c.reason);return;}
   if(takeBack>=0)sales.splice(takeBack,1);
   const rest=c.location(from)?.value;
   let note=from===to?g.name+'已旋转':g.name+'已移至'+locationText({to});
   if(merging||box&&rest)note=g.name+'已合并'+(merging?'至 '+G.contents(g,c.location(to).value):'')+(rest?'，原位剩 '+rest+g.unit:'');
   if(from===to&&takeBack<0){focusSale(ports.saleItem(from));chosen=true;}
   else focusRemaining(selling);
   render();feedback(note);
  }
  function buyPlan(row,loc,index=-1){
   if(!row)return {error:'柜台已经没有这件商品了'};
   if(loc&&onTray(loc.to))return {error:'此处已为待售物品留位，请另选空格'};
   const order=cart.slice(),i=index<0?cart.length:index;
   order[i]={...row,placement:loc};
   const quote=ports.cartQuote(order);
   if(!quote.ready)return {error:quote.error};
   order[i].placement=quote.placements[i];
   return {order,i,quote};
  }
  function putPurchase(row,loc,index=-1){
   const plan=buyPlan(row,loc,index);
   if(plan.error){reject(plan.error);return;}
   cart=plan.order;focusBuy(plan.i);
   render();feedback(stockText(row.id,row.n)+(index<0?' 已放入待购':' 已移位')+'，共 '+plan.quote.cost+' 金币。点「购买」后才扣款。');
  }
  function salePlan(row,cell,at=null,index=-1){
   if(!row||!stockOnly(row.from))return {error:'货物正在待购清单中，请先完成或撤销购买'};
   if(index<0&&onTray(row.from))return {error:'这件货物已在柜台上'};
   const place=T.counterSpot(sales,cell,at,index);
   if(!place)return {error:'柜台这里放不下，请换个空位或旋转'};
   const order=sales.slice(),i=index<0?sales.length:index;
   order[i]={...row,...place};
   const quote=ports.saleQuote(order);
   if(!quote.ready)return {error:quote.error};
   return {order,i,quote};
  }
  function putSale(row,cell,at=null,index=-1){
   const plan=salePlan(row,cell,at,index);
   if(plan.error){reject(plan.error);return;}
   sales=plan.order;focusSale(sales[plan.i]);
   render();feedback('柜台上有 '+sales.length+' 件船货，点「出售」一起收取 '+plan.quote.income+' 金币。');
  }
  // A marquee only includes owned, unsold goods. Crates, pending purchases
  // and ingredients reserved for the chef never join a sale.
  function marquee(surface){
   const r=surface.getBoundingClientRect();
   const items=[...surface.querySelectorAll('[data-stack]')].filter(b=>stockOnly(b.dataset.stack))
    .map(b=>({b,rect:b.getBoundingClientRect()}));
   return {handle:surface,kind:'marquee',select(d){
    const x=Math.max(r.left,Math.min(d.x,d.clientX)),y=Math.max(r.top,Math.min(d.y,d.clientY));
    const right=Math.min(r.right,Math.max(d.x,d.clientX)),bottom=Math.min(r.bottom,Math.max(d.y,d.clientY));
    const selected=[];
    for(const {b,rect} of items){
     const match=rect.left<right&&rect.right>x&&rect.top<bottom&&rect.bottom>y;
     b.classList.toggle('marking',match);if(match)selected.push(b.dataset.stack);
    }
    return {selected,area:{x,y,w:right-x,h:bottom-y},valid:true};
   }};
  }
  function finishMarquee(addrs){
   const row=ports.saleItem(addrs[0]);
   if(!row){focusRemaining(selling);refreshSelection();return;}
   focusSale(row);mark(addrs);refreshSelection();
   feedback('已选 '+addrs.length+' 件，拖到柜台或点「放上柜台」。点空格取消选择。');
  }
  function groupPlan(group,at,turns){
   if(group.some(row=>!row||!stockOnly(row.from)))return {error:'船货已变化，请重新框选'};
   const order=T.counterBatch(sales,group,at,turns);
   if(!order)return {error:'柜台放不下全部所选物品，已保留原位'};
   const quote=ports.saleQuote(order);
   return quote.ready?{order,quote}:{error:quote.error};
  }
  function putGroup(group,at=null,turns=0){
   const plan=groupPlan(group,at,turns);
   if(plan.error){reject(plan.error);return;}
   sales=plan.order;focusSale(sales.at(-1));render();
   feedback('已摆上 '+group.length+' 件，点「出售」共收取 '+plan.quote.income+' 金币。');
  }
  function removeLine(sell,i){
   const rows=sell?sales:cart;
   if(i===undefined)rows.length=0;else rows.splice(i,1);
   focusRemaining(sell);render();
   feedback(sell?(rows.length?'已从柜台取回这一件。':'待售已清空，货物已全部放回。'):(rows.length?'已退回这一件。':'待购已清空，没有扣款。'));
  }
  function rotate(){
   const g=G.get(id);
   if(g.w===g.h)return;
   if(selling){
    const index=currentSale(),row=sales[index];
    if(row)putSale(row,DeckStowage.turn(row),row.at,index);
    else if(chosen)moveOwned(placement.from,placement.from,true);
    return;
   }
   const item=cart[last];
   if(item){
    putPurchase(item,{...item.placement,rot:!item.placement.rot},last);return;
   }
   if(chosen){turn=!turn;blocked='';showOrder();feedback('已旋转，点空格放入。');}
  }
  let invoice=null;
  function showBill(confirmAll=false,changed=false){
   if(!canTrade())return;
   const full=ports.refillQuote(),core=ports.refillQuote('essentials'),range=ports.endurance();
   invoice={all:full,essentials:core,confirmAll};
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
    '<div class="bill-body">'+(changed?'<p class="short" role="alert">清单有变，请重新核对数量和价格。</p>':'')+'<p class="bill-range">'+summary+'</p>'+
    '<table><thead><tr><th>本摊物资</th><th>现有 / 目标</th><th>补入</th><th>单价</th><th>小计</th></tr></thead><tbody>'+
    full.items.map(line).join('')+'</tbody></table>'+
    '<p class="bill-note">'+range.detail+'</p>'+
    '<p class="bill-wage">明日薪资 '+wages+' 金币'+(debt?'　·　欠薪 '+debt+' 金币':'')+'　·　超出目标的库存保留</p>'+
    '<div class="bill-options">'+(confirmAll?'<div><button id="bill-cancel">暂不补给</button></div>':same?'':option(core,'essentials','只补粮水'))+
    option(full,'all',confirmAll?'确认补给':'本摊补齐')+'</div></div>';
   if(!bill.open)bill.showModal();
  }
  bill.onclick=e=>{
   const btn=e.target.closest('button');
   if(!btn||btn.disabled||!bill.open)return;
   if(btn.id==='bill-close'||btn.id==='bill-cancel'){bill.close();return;}
   const kind=btn.dataset.supply;
   if(!kind)return;
   if(!canTrade()){bill.close();feedback('交易地点已变化，本次未成交。',true);return;}
   if(!T.sameRefill(invoice[kind],ports.refillQuote(kind))){showBill(invoice.confirmAll,true);return;}
   bill.close();checkout(kind);
  };
  function checkout(refill){
   if(!canTrade()){feedback('交易地点已变化，本次未成交。',true);return;}
   if(!refill&&!(selling?sales:cart).length)return;
   const ok=refill?ports.refill(refill):selling?ports.sellCart(sales):ports.buyCart(cart);
   if(ok){
    if(!refill){if(selling)sales=[];else cart=[];}
    focusRemaining(selling);closeDrawer();
   }
   render();feedback(s.message,!ok);
  }
  view.addEventListener('click',e=>{
   const btn=e.target.closest('button'),d=btn?.dataset||{};
   if(btn&&(btn.disabled||!btn.isConnected))return;
   if(d.good){
    if(e.ctrlKey){putPurchase(offer(d.good),null);return;}
    select(d.good);return;
   }
   if(d.sale!==undefined){
    const i=Number(d.sale);if(e.ctrlKey){removeLine(true,i);return;}
    focusSale(sales[i]);refreshSelection();return;
   }
   if(d.restoreSale!==undefined){removeLine(true,Number(d.restoreSale));return;}
   if(d.purchase!==undefined){
    const i=Number(d.purchase);if(e.ctrlKey){removeLine(false,i);return;}
    focusBuy(i);refreshSelection();return;
   }
   if(onFloor(e.target,tray)){
    if(marked.length){putGroup(marked.map(ports.saleItem),D.square(tray,T.counter,e)?.hit);return;}
    if(selling&&chosen){
     const from=placement.from;
     putSale(ports.saleItem(from),c.location(from),D.square(tray,T.counter,e)?.hit);
    }else if(sales.length){focusSale(sales.at(-1));refreshSelection();}
    return;
   }
   if(marked.length&&(onFloor(e.target,grid)||d.cell!==undefined&&!d.stack)){
    focusRemaining(selling);refreshSelection();feedback('已取消框选。');return;
   }
   if(onFloor(e.target,grid)){
    if(!chosen)return;
    const at=D.square(grid,DeckStowage.grid(),e)?.hit;
    if(at==null)return;
    const to=address('main',at);
    if(selling)moveOwned(placement.from,to);else putPurchase(line(),{to,rot:turn});
    return;
   }
   if(!btn)return;
   if(btn.id==='cart-clear'||d.remove!==undefined){
    removeLine(selling,d.remove===undefined?undefined:Number(d.remove));return;
   }
   if(btn.id==='cart-resume'||btn.id==='counter-focus'){
    if(selling)focusBuy(cart.length-1);else focusSale(sales.at(-1));
    refreshSelection();return;
   }
   if(d.crate){openDrawer(d.crate);return;}
   if(d.stack||d.cell!==undefined){
    const to=d.stack||address(bin,d.cell),a=c.location(to);
    if(d.stack&&(e.ctrlKey||!drawer.hidden&&!bin)){
     putSale(ports.saleItem(to),a);return;
    }
    if(chosen&&selling&&(!a||a.id===id&&a.value&&a.value<G.get(id).capacity&&placement.from!==to)){
     moveOwned(placement.from,to);return;
    }
    if(chosen&&!selling&&(!a||a.id===id&&G.get(id).capacity)){
     putPurchase(line(),{to,rot:turn});return;
    }
    if(d.stack)inspectOwned(d.stack);return;
   }
   if(d.side){
    if(d.side==='sell'&&!selling){
     openDrawer();search.value=G.get(id).name;drawDrawer();feedback('点货单中的一件，或拖上柜台待售。');
    }else if(d.side==='buy'&&selling){closeDrawer();select(id);}
    return;
   }
   if(d.trade){checkout(false);return;}
   if(btn.id==='trade-auto'){
    if(marked.length)putGroup(marked.map(ports.saleItem));
    else if(!selling)putPurchase(line(),null);
    else if(currentSale()>=0)removeLine(true,currentSale());
    else putSale(ports.saleItem(placement.from),c.location(placement.from));
    return;
   }
   if(btn.id==='trade-turn'){rotate();return;}
   if(btn.id==='counter-margin'){ranked=!ranked;drawOffers();return;}
   if(btn.id==='store-diving'){divingShop.open();return;}
   if(btn.id==='store-quotes'){quotes(id,ports,life);return;}
   if(btn.id==='trade-galley'||btn.id==='trade-organize'){showCargo(bin);return;}
   if(btn.id==='store-hold'){showCargo(bin||(c.count(id)?id:''));return;}
   if(btn.id==='store-range'){showBill();return;}
   if(btn.id==='port-refill'){showBill(true);return;}
   if(btn.id==='sell-list'){if(drawer.hidden||bin)openDrawer();else closeDrawer();return;}
   if(btn.id==='trade-inventory-close')closeDrawer();
  });
  // The shelf, pending goods, the hold and the merchant's tray are four
  // distinct sources. Moving a staged line always reuses the same invoice.
  function source(e){
   if(e.pointerType==='mouse'&&view.isConnected&&canTrade()){
    if(onFloor(e.target,grid))return marquee(grid);
    if(bin&&e.target.closest('#trade-bin [data-cell][data-tag=""]'))return marquee(q('#trade-bin'));
   }
   const handle=e.target.closest('[data-stack],[data-good],[data-sale],[data-purchase]');
   if(!handle||!view.contains(handle)||!canTrade())return;
   const {stack:from,good,sale:forSale,purchase}=handle.dataset;
   if(good){
    if(e.pointerType==='touch'&&!e.target.closest('.offer-well'))return;
    const row=offer(good);
    if(row)return {kind:'offer',handle,picture:handle.querySelector('.offer-shape'),row,cell:{id:good,rot:chosen&&!selling&&id===good&&turn}};
   }else if(purchase!==undefined){
    const index=Number(purchase),row=cart[index];
    if(row)return {kind:'purchase',handle,index,row,cell:{id:row.id,rot:row.placement.rot}};
   }else if(forSale!==undefined){
    const index=Number(forSale),row=sales[index];
    if(row)return {kind:'sale',handle,index,from:row.from,row,cell:{id:row.id,rot:row.rot}};
   }else if(from){
    const cell=c.location(from),row=ports.saleItem(from),list=handle.parentNode===q('#ship-stacks');
    if(list&&e.pointerType==='touch'&&!e.target.closest('img'))return;
    const group=marked.length>1&&marked.includes(from)?[from,...marked.filter(k=>k!==from)].map(ports.saleItem):null;
    if(cell?.id&&row)return {kind:'owned',handle,from,cell,row,group,center:list,unit:list?grid.clientWidth/C.COLS:undefined};
   }
  }
  function toShip(d,node){
   const key=bin||'main',surface=bin?q('#trade-bin'):grid;
   if(!surface||!drawer.hidden&&!bin||!node.closest('#trade-board'))return;
   const hit=D.square(surface,DeckStowage.grid(key),d,d);if(!hit)return;
   const cells=projected(key),owner=C.layout(cells,key)[hit.hit]-1;
   const occupied=owner>=0&&cells[owner],over=address(key,owner);
   const owned=!!d.from,returning=d.kind==='sale',cell=D.shape(d);
   const same=owned?d.from===over:d.kind==='purchase'&&d.row.placement.to===over;
   const useTarget=occupied&&(!same||returning);
   const at=useTarget?owner:hit.at,to=occupied?.box||address(key,at);
   const rect=useTarget&&(occupied.box||occupied.id===cell.id&&occupied.value)?C.span(occupied):C.span(cell);
   const area=hit.area(at<0?hit.hit:at,rect);
   if(at<0)return {area,error:'超出仓格边缘，货物保留在原位'};
   if(!owned){
    const loc={to,rot:!!cell.rot},plan=buyPlan(d.row,loc,d.index);
    return {area,loc,valid:!plan.error,error:plan.error};
   }
   if(returning&&same)return {area,valid:true,restore:true};
   const original=c.location(d.from);
   if(!original||original.id!==d.row.id||G.units(original)!==d.row.n||!!original.rot!==d.row.sourceRot)
    return {area,error:'船货已变化，请重新选择'};
   const flip=!!original.rot!==!!cell.rot;
   if(onTray(to)||!stockOnly(d.from)||!occupied?.box&&purchaseAt(to)>=0)
    return {area,error:'这格已有交易安排，请先从清单取回'};
   if(occupied&&occupied.id===cell.id&&!same&&!occupied.value)
    return {area,error:'普通货物需要独立的仓格'};
   const valid=occupied?.box?c.previewTransfer(d.from,to,cart):c.preview(d.from,to,undefined,flip,cart);
   return {area,to,flip,valid};
  }
  function locate(d,node){
   if(!canTrade())return;
   if(d.group)tray.querySelectorAll('.batch-preview').forEach(b=>b.remove());
   if(node.closest('#market-browse,#trade-counter,#counter-head')){
    if(d.kind==='purchase')return {valid:true,restore:true};
    if(!d.from)return;
    const hit=D.square(tray,T.counter,d,d),cell=D.shape(d);
    const at=hit?(d.kind==='owned'?hit.edge:hit.at):null;
    if(d.group){
     const plan=groupPlan(d.group,at,d.turns);
     if(plan.error)return {error:plan.error};
     tray.insertAdjacentHTML('beforeend',plan.order.slice(sales.length).map(row=>
      '<span class="sale-piece batch-preview" style="'+cellStyle(row.at,C.span(row))+'">'+icon(row.id)+'</span>').join(''));
     return {at,stage:true,valid:true,painted:true};
    }
    const plan=salePlan(d.row,cell,at,d.index);
    const placed=plan.order?.[plan.i],target=placed?.at??(at<0?hit.hit:at);
    const area=target==null?null:D.areaOf(tray.getBoundingClientRect(),T.counter,target,C.span(placed||cell));
    return {stage:true,valid:!plan.error,error:plan.error,at,area};
   }
   if(d.group)return null;
   if(d.kind==='sale'&&node.closest('#ship-cargo')&&(!node.closest('#trade-board')||!drawer.hidden&&!bin))
    return {valid:true,restore:true};
   return toShip(d,node);
  }
  const gesture=D.attach(panel,{source,locate,preview:hover,
   start(d){
    if(d.select){mark();return;}
    view.dataset.drag=d.from?'sell':'buy';
    chosen=false;grid.classList.remove('buying');
    if(!d.from&&!bin)closeDrawer();
   },
   end(d,released){
    view.removeAttribute('data-drag');
    if(d.select)view.querySelectorAll('.marking').forEach(b=>b.classList.remove('marking'));
    if(d.group)tray.querySelectorAll('.batch-preview').forEach(b=>b.remove());
    if(!released&&origin&&view.isConnected&&panel.open){focusRemaining(selling);refreshSelection();}
   },
   drop(d,spot){
    if(d.select){finishMarquee(spot.selected);return;}
    if(!spot){focusRemaining(selling);refreshSelection();return;}
    if(spot.error){focusRemaining(selling);reject(spot.error);refreshSelection();return;}
    if(spot.restore){removeLine(d.kind==='sale',d.index);return;}
    if(spot.stage){
     if(d.group)putGroup(d.group,spot.at,d.turns);
     else putSale(d.row,D.shape(d),spot.at,d.index);
     return;
    }
    if(d.from)moveOwned(d.from,spot.to,spot.flip,d.kind==='sale'?d.index:-1);
    else putPurchase(d.row,spot.loc,d.index);
   }
  });
  panel.addEventListener('cancel',e=>{
   if(marked.length){e.preventDefault();e.stopImmediatePropagation();focusRemaining(selling);refreshSelection();feedback('已取消框选。');}
  },true);
  view.addEventListener('keydown',e=>{
   if(e.target.matches('input,select')||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
   if(e.key==='Escape'&&!drawer.hidden){e.preventDefault();closeDrawer();return;}
   if(e.code==='KeyR'){e.preventDefault();rotate();}
  });
  search.oninput=drawDrawer;
  $('life-panel').addEventListener('close',()=>{
   if(panel.open&&panel.hasAttribute('data-market')){
    if(selling&&currentSale()<0)focusRemaining(false);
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
