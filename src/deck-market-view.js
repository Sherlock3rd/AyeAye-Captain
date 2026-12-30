/* The manifest is local to this visit. Only checkout changes the ledgers. */
window.DeckMarketView=(()=>{
 'use strict';
 const $=id=>document.getElementById(id),G=DeckGoods,T=DeckTrade,C=DeckCargo,{icon}=DeckCargoArt;
 const ordered=[...G.supplies.map(G.get),...G.list.filter(g=>!G.supplies.includes(g.id))];
 const amount=n=>n>0?'+'+n:String(n);
 const size=g=>g.w+'×'+g.h;
 const cellStyle=(i,g,cols=C.COLS)=>'--x:'+i%cols+';--y:'+Math.floor(i/cols)+';--w:'+g.w+';--h:'+g.h;
 function neighbours(id){
  const chart=window.DeckDemo?.journal.passage;
  const sea=DeckPassage.crossings.find(c=>c.from.id===id||c.to.id===id||c.islands.some(p=>p.id===id));
  const choices=chart?.current()?.id===id?chart.next():
   DeckPassage.connections.filter(l=>l.to.id===id||l.from.id===id).map(l=>l.from.id===id?l.to:l.from);
  if(!sea)return choices;
  return [...new Set([...choices,sea.from,...sea.islands,sea.to])].filter(p=>p.id!==id);
 }
 function quotes(key,ports,life,guest=null){
  ports.refreshMarkets();
  if(!guest&&document.querySelector('#port-panel[data-market][open]')&&ports.canTrade())guest=ports.stall.status().active;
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
   <p>各岛价格为市场参考价。${guest?guest.name+'不收的货物在本地不列卖价和差价。':'实际收购价看顾客的兴趣和声望。'}</p>`;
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
    const local=guest&&q.id===origin.id?DeckStall.bid(guest,{id,unit:sell,n:1})?.value??null:sell;
    return {q,m,buy,sell:local,margin:local==null?null:local-base,near:linked.some(n=>n.id===q.id)};
   });
   prices.sort((a,b)=>ranked?(b.margin??-Infinity)-(a.margin??-Infinity):Number(b.near)-Number(a.near)||a.q.stage-b.q.stage);
   $('quote-compare').innerHTML=icon(id)+'<span>'+g.name+' · '+size(g)+' 格　'+T.byId[from].name+
    (left?' 买入 <b>'+base+'</b> 金币/'+g.unit+' · 余 '+left+g.unit:' 已售罄 · 差价仅供参考')+'</span>';
   sort.textContent=ranked?'邻岛优先':'按差价排序';
   panel.querySelector('tbody').innerHTML=prices.map(({q,m,buy,sell,margin,near})=>{
    const label=buy===null?'—':ports.state.markets[q.id][id]?buy:'售罄';
    return '<tr data-place="'+q.id+'" class="'+(from===q.id?'source':near?'near':'')+'"><td>'+q.name+(near?' <small>邻岛</small>':'')+'</td>'+
     '<td><span>'+G.groups[m.surplus]+'</span> / <em>'+G.groups[m.scarce]+'</em></td><td>'+label+'</td><td>'+(sell??'不收')+'</td>'+
     '<td class="'+(margin>0?'profit':margin<0?'loss':'')+'">'+(margin==null?'—':amount(margin))+'</td></tr>';
   }).join('');
   $('quote-scroll').scrollTop=0;
  }
  item.onchange=choose;source.onchange=draw;
  sort.onclick=()=>{ranked=!ranked;draw();};
  panel.querySelector('.hold-x').onclick=()=>panel.close();choose();panel.showModal();
 }
 function create({ports,life,panel,content,showCargo}){
  const c=life.cargo,s=ports.state,backLabel=$('port-service-back').textContent;
  const view=document.createElement('div');view.id='trade-desk';
  view.innerHTML=`
   <section class="store-mast">
    <div class="store-title"><h2></h2><small id="store-day"></small></div>
    <div class="store-wallet"><div class="hold-purse">${icon('gold')}<b></b></div></div>
    <button id="store-range" aria-haspopup="dialog" aria-controls="provision-bill"></button>
    <button id="port-refill" aria-haspopup="dialog" aria-controls="provision-bill"></button>
    <button id="store-diving" aria-haspopup="dialog">潜水装备</button>
    <button id="store-quotes">各岛行情</button>
    <button id="stall-renown" aria-haspopup="dialog">声望簿</button>
   </section>
   <div id="market-body">
    <aside id="stall-queue" class="market-frame" aria-label="候客名单">
     <div class="queue-head"><h3>摊前来客</h3><span><b id="stall-count"></b> 位</span></div>
     <div id="stall-split"></div>
     <p class="stall-time"></p>
     <div id="stall-line" class="stall-line"></div>
     <div id="store-news"></div>
    </aside>
    <section class="market-frame" id="ship-cargo">
     <button id="stall-guests" aria-haspopup="dialog"><b></b><small></small><span class="stall-time"></span> ›</button>
     <div id="stall-window"><div id="store-art"></div><div id="stall-scene"></div></div>
     <div id="counter-head"><h3></h3><span id="counter-info"></span><button id="stall-decline">婉拒</button></div>
     <div id="trade-counter" role="group" aria-label="交易桌，拖入船货或来客的货物"></div>
     <section id="market-browse" aria-label="来客带来的货物">
      <div class="shelf-heading"><h3>顾客带货</h3><small></small></div>
      <div id="market-shelf"></div>
     </section>
     <div class="ship-rail">
      <h3>本船货舱</h3><span id="trade-space"></span>
      <button id="sell-list" aria-controls="trade-inventory" aria-expanded="false">挑船货</button>
      <button id="store-hold" title="打开仓库整理货物">${icon('main')}<span>理货</span><em hidden></em></button>
     </div>
     <div id="trade-board">
      <div id="trade-grid" role="group" aria-label="船舱 ${C.ROWS} 行 ${C.COLS} 列。拖出船货上桌，点箱子查看内部"></div>
      <div id="trade-shadows"></div>
      <div id="trade-hover" hidden></div>
      <section id="trade-inventory" hidden>
       <div class="ship-rail"><h3></h3><input type="search" maxlength="36" id="market-search" placeholder="搜索船货" aria-label="找船上的货物">
        <button id="trade-inventory-close" aria-label="收起船货清单">×</button></div>
       <div id="ship-stacks"></div>
      </section>
     </div>
     <div id="trade-guide"><span></span><button id="trade-auto">放上桌</button><button id="trade-turn" title="旋转 · 拖动中可用滚轮或 Q / E / R">旋转</button></div>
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
   const bar=q('.trade-actions');
   dock.hidden=!trial||!compact.matches;
   if(!bar)return;
   if(dock.hidden)q('#trade-balance').before(bar);
   else dock.replaceChildren(bar);
  }
  const browse=q('#market-browse'),narrow=matchMedia('(max-width:710px)');
  function placeShelf(){
   if(narrow.matches)q('#counter-head').before(browse);
   else detail.prepend(browse);
  }
  narrow.addEventListener('change',placeShelf);
  const D=DeckItemDrag;
  view.style.setProperty('--hold-cols',C.COLS);view.style.setProperty('--hold-rows',C.ROWS);
  view.style.setProperty('--tray-rows',T.counter.h);
  let origin='',id='food',placement=null,turn=false,bin='';
  const stall=ports.stall;
  const guests=DeckStallView.create({view,ports,choose,hasOrder:()=>!!(cart.length||sales.length)});
  let visitors=null,guest=null,lot='',term='fair',minute=-1,lastBought='';
  const matches=k=>!!guest?.needs.includes(G.get(k)?.group);
  const quoteItem=from=>DeckStall.bid(guest,ports.saleItem(from));
  // Both sets occupy one grid. A matched bid is decided by the current customer.
  const order=()=>[...sales,...cart];
  const priceOrder=rows=>stall.quote(guest?.key,rows,term);
  const staged=row=>cart.some(l=>l.lot===row.lot);
  const pending=()=>cart.filter(l=>l.placement);
  const due=q=>!q?.quantity?'':q.net>0?'收 '+q.net+' 金':q.net<0?'付 '+(-q.net)+' 金':'抵清';
  let cart=[],sales=[],trial=null,reservedBins=null,last=-1,chosen=false,aiming=false,blocked='';
  let marked=[];
  function mark(addrs=[]){
   marked=addrs;
   for(const e of view.querySelectorAll('[data-stack]'))e.classList.toggle('marked',marked.includes(e.dataset.stack));
  }
  const saleIndex=from=>sales.findIndex(l=>l.from===from);
  const purchaseAt=to=>cart.findIndex(l=>l.placement?.to===to);
  const currentSale=()=>placement?saleIndex(placement.from):-1;
  const onTray=addr=>saleIndex(addr)>=0;
  const stockOnly=from=>G.units(c.location(from))===G.units(projected(from.split(':')[0])[Number(from.split(':')[1])]);
  function focusBuy(index=-1){
   if(marked.length)mark();
   const row=cart[index];
   chosen=false;aiming=false;last=index;placement=null;blocked='';lot='';
   turn=row?.placement?.rot??!!row?.rot;
   if(row)id=row.id;else if(!offer(id))id=visitors?.lots?.find(l=>!staged(l))?.id||'food';
  }
  function focusSale(row){
   if(marked.length)mark();
   chosen=false;aiming=false;turn=false;last=-1;blocked='';lot='';
   id=row.id;placement={from:row.from,value:row.n};
  }
  function focusRemaining(preferSale){
   if(sales.length&&(preferSale||!cart.length))focusSale(sales.at(-1));
   else focusBuy(cart.length-1);
  }
  const offer=(k,want='')=>visitors?.lots.find(row=>row.id===k&&!staged(row)&&(!want||row.lot===want));
  const line=()=>offer(id,lot);
  const projected=key=>reservedBins?.[key]||c.bin(key);
  const canTrade=()=>ports.market()?.id===origin&&ports.canTrade();
  const divingShop=DeckDiveGearView.shop({ports,refresh:render,canTrade});
  const station=()=>s.markets[origin];
  const activeSize=()=>C.span({id,rot:turn});
  const address=(key,i)=>key+':'+i;
  const stockText=(k,n)=>{const g=G.get(k);return g.name+(g.capacity?' · '+n+g.unit:'');};
  function feedback(text,error=false){
   const e=$('port-feedback');e.textContent=text;e.classList.toggle('short',error);
  }
  function clearOrder(){
   marked=[];cart=[];sales=[];trial=reservedBins=null;last=-1;chosen=aiming=false;blocked='';
   placement=null;turn=false;lot='';term='fair';closeDrawer();gesture.stop();
  }
  function reset(){
   divingShop.close();if(bill.open)bill.close();guests.close();
   origin='';guest=visitors=null;lastBought='';id='food';minute=-1;
   clearOrder();
  }
  function choose(key,decline){
   if(!canTrade())return;
   if(!(decline?stall.decline(key):stall.select(key))){render();feedback('来客已经更替，请重新接待。',true);return;}
   clearOrder();render();
   feedback(decline?s.message:'接待'+guest.name+'。其余客人会留在队伍里。');
  }
  function tick(){
   const m=life.state.day*1440+Math.floor(life.state.seconds/60);
   if(m===minute||!visitors)return;
   minute=m;const t=stall.now(),changed=t.cycle!==visitors.cycle;
   if(changed||visitors.day!==life.state.day){
    guests.close();clearOrder();render();
    feedback(changed?'新一批来客已经到了。':'新一天的报价已更新，请重新选货。');
   }else guests.timer(t);
  }
  function render(){
   const p=ports.market();
   if(!p||!ports.canTrade()||origin&&p.id!==origin){content.textContent='已离开交易地点。';return;}
   const first=!origin;origin=p.id;ports.refreshMarkets();
   visitors={...stall.status(),day:life.state.day};
   const next=visitors.active;
   if(first||guest?.key!==next?.key){
    clearOrder();guest=next;
    id=visitors.lots[0]?.id||'food';
    feedback(guest?'把船货或顾客带来的货物拖上交易桌，确认成交后才交换。':'本批来客已接待完毕。');
   }
   guest=next;
   trial=cart.length||sales.length?priceOrder(order()):null;
   reservedBins=cart.some(l=>l.placement)?c.packOrder(pending())?.bins:null;
   guests.render(visitors);
   if(view.parentNode!==content)content.replaceChildren(view);
   panel.setAttribute('data-market',p.boat?'boat':'shop');
   $('port-close').textContent='收摊';$('port-close').setAttribute('aria-label','收摊离开');
   $('port-service-back').textContent='返回';
   const m=T.conditions(origin,life.state.day);
   q('.store-title h2').textContent=p.name+' · 摆摊';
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
   refill.textContent=offer.cost?'完全补给 · '+offer.cost+' 金':'本摊已补齐';refill.disabled=!offer.cost;
   refill.title=offer.error||offer.items.filter(i=>i.quantity).map(i=>G.get(i.key).name+' +'+i.quantity).join(' / ')+'。补后'+ports.endurance(offer.changes).label;
   if(placement?.from&&currentSale()<0&&(c.location(placement.from)?.id!==id||G.units(c.location(placement.from))!==placement.value)){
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
   const rows=order();
   tray.classList.toggle('empty',!rows.length);tray.hidden=!guest;
   browse.hidden=!guest;q('#counter-head').hidden=!guest;q('#sell-list').hidden=!guest;
   if(!guest){tray.replaceChildren();return;}
   q('#counter-head h3').textContent='交易桌';
   const wanted=guest.needs.map(k=>{
    const rate=guest.rep.perks.premium+(k===guest.favorite?guest.premium:0);
    return G.groups[k]+(rate?'<em class="'+(rate<0?'loss':'')+'"> '+amount(rate)+'%</em>':'');
   }).join('、');
   q('#counter-info').innerHTML='<span>收 '+wanted+'</span><span class="separator"> · </span><span>预算 '+guest.budget+' 金</span>';
   q('#counter-info').title=guest.name+'偏爱'+G.groups[guest.favorite]+'，报价 +'+guest.premium+'%';
   tray.innerHTML=floor('选择交易桌空位')+rows.map((l,i)=>{
    const ship=!!l.from,idx=ship?i:i-sales.length,price=trial?.details?.[i]?.value;
    const label=(ship?'船货':'客货')+' · '+stockText(l.id,l.n)+' · '+(ship&&!matches(l.id)?'不收，留在船上':price==null?'请重新选货':price+' 金')+' · 拖回原处撤回';
    return `<button class="sale-piece" data-${ship?'sale':'purchase'}="${idx}" data-side="${ship?'ship':'guest'}"
     data-skipped="${ship&&!matches(l.id)}" style="${cellStyle(l.at,C.span(l),T.counter.w)}"
     aria-pressed="${ship?idx===currentSale():idx===last}" title="${label}" aria-label="${label}">${icon(l.id)}
     ${ship&&!matches(l.id)?'<em>不收</em>':G.get(l.id).capacity?'<b>'+l.n+'</b>':''}</button>`;
   }).join('');
  }
  function returnSlot(from,style){
   const i=saleIndex(from),l=sales[i],label='取回'+stockText(l.id,l.n);
   return '<button type="button" class="sale-origin" data-restore-sale="'+i+'" style="'+style+'" title="'+label+'" aria-label="'+label+'">↩</button>';
  }
  function drawOffers(){
   const lots=visitors.lots,range=ports.endurance();
   browse.querySelector('small').textContent=!guest?'':lots.length?lots.length+' 件 · 拖到交易桌':'只收货，未带货';
   shelf.hidden=!lots.length;
   shelf.style.setProperty('--shelf-cols',Math.min(5,lots.length)||1);
   shelf.innerHTML=lots.map(row=>{
    const g=G.get(row.id),inCart=staged(row);
    const low=(g.id==='food'||g.id==='water')&&range.free[g.id]<range.normal[g.id];
    const level=low?(c.count(g.id)?'low':'empty'):'ok';
    const fits=inCart?!!trial?.packed:c.fitsOffer(g.id,row.n,trial);
    const label=stockText(g.id,row.n)+' · '+G.tags[g.tag]+' · '+size(g)+' 格 · '+row.price+' 金'+(inCart?' · 已上桌，点此取回':fits?' · 拖到交易桌':' · 暂时放不下，可先卖货腾出仓格');
    return `<button class="store-cell" data-good="${row.id}" data-lot="${row.lot}" data-illegal="${g.illegal}"
     data-staged="${inCart}" data-fit="${fits}" data-level="${level}" aria-pressed="${chosen&&lot===row.lot}" draggable="false" title="${label}" aria-label="${label}">
     <span class="offer-well"><span class="offer-shape" style="--w:${g.w};--h:${g.h}">${icon(g.id)}</span>
      ${g.capacity?'<b>'+row.n+'</b>':''}</span>
     <span class="offer-caption">${g.name}</span>
     <span class="price-tag">${inCart?'已上桌':row.price+' 金'}</span></button>`;
   }).join('');
  }
  function drawGrid(){
   grid.innerHTML=floor('选择货舱空位')+c.bin('main').map((a,i)=>{
    if(!a)return '';
    const g=a.box?C.boxes[a.box]:G.get(a.id),n=a.box?C.used(projected(a.box))+'/'+g.size:a.value;
    const label=g.name+' · '+G.tags[g.tag]+(a.box?' · '+n+' 格，打开箱子':(n?' · '+G.contents(g,n):'')+bidLabel(address('main',i)));
    const span=C.span(a);
    if(onTray(address('main',i)))return returnSlot(address('main',i),cellStyle(i,span));
    return `<button type="button" class="trade-stack ${a.box?'crate':g.illegal?'illegal':''} ${Math.min(span.w,span.h)<2?'narrow':''}"
      style="${cellStyle(i,span)}" data-wanted="${!a.box&&matches(a.id)}" data-tag="${g.tag}" data-at="${i}" ${a.box?'data-crate="'+a.box+'"':'data-stack="main:'+i+'"'} title="${label}" aria-label="${label}">
      ${icon(a.box||a.id)}${a.box?'<span>'+g.name+'</span>':''}${n?'<b>'+n+'</b>':''}</button>`;
   }).join('');
  }
  function closeDrawer(){
   if(marked.length){focusRemaining(true);refreshSelection();}
   bin='';search.value='';drawer.hidden=true;
   q('#sell-list').textContent='挑船货';q('#sell-list').setAttribute('aria-expanded','false');
  }
  function openDrawer(key=''){
   if(marked.length){mark();focusRemaining(true);refreshSelection();}
   bin=key;search.value='';drawer.hidden=false;
   q('#sell-list').textContent='看仓格';q('#sell-list').setAttribute('aria-expanded','true');
   drawDrawer();q('#ship-stacks').scrollTop=0;
  }
  function drawDrawer(){
   const term=search.value.trim().toLowerCase(),stacks=[];
   const container=q('#ship-stacks'),box=C.boxes[bin];
   search.hidden=!!box;container.classList.toggle('opened-crate',!!box);
   q('#trade-inventory h3').textContent=box?box.name+' · '+C.used(projected(bin))+'/'+box.size+' 格':'符合需求的船货';
   if(box){
    const cells=projected(bin),map=C.layout(cells,bin);
    container.innerHTML='<div id="trade-bin" class="crate-grid" data-bin="'+bin+'" style="--cols:'+box.w+';--rows:'+box.h+'">'+cells.map((a,i)=>{
     if(map[i]&&map[i]!==i+1)return '';
     const rect=a?C.span(a):{w:1,h:1},g=a&&G.get(a.id),owned=G.units(c.bin(bin)[i]),extra=G.units(a)-owned;
     const sell=owned&&bin!=='galley';
     const from=address(bin,i);
     if(onTray(from))return returnSlot(from,cellStyle(i,rect,box.w));
     const purchase=extra&&reservedBins?purchaseAt(from):-1;
     const attrs=purchase>=0?' data-purchase="'+purchase+'"':sell?' data-ship-good="'+a.id+'" data-stack="'+from+'"':'';
     const label=a?stockText(a.id,G.units(a))+' · '+size(rect)+' 格'+(extra?' · 指定收货位':sell?bidLabel(from):''):'空格，第 '+(Math.floor(i/box.w)+1)+' 行第 '+(i%box.w+1)+' 列';
     return '<button class="crate-piece'+(extra?' pending':'')+'" data-cell="'+i+'" style="'+cellStyle(i,rect,box.w)+'"'+attrs+
      ' data-wanted="'+(!!sell&&matches(a.id))+'" data-tag="'+(g?.tag||'')+'" title="'+label+'" aria-label="'+label+'">'+(a?icon(a.id)+(a.value?'<b>'+a.value+'</b>':''):'')+'</button>';
    }).join('')+'</div><button id="'+(bin==='galley'?'trade-galley':'trade-organize')+'">'+(bin==='galley'?'厨师长留用 · 查看':'整理箱内货物')+' ›</button>';
    return;
   }
   for(const [key,items] of Object.entries(c.hold.bins)){
    if(key==='galley')continue;
    items.forEach((a,i)=>{if(a?.id&&matches(a.id)&&!onTray(address(key,i)))stacks.push({id:a.id,n:G.units(a),from:address(key,i)});});
   }
   const rows=stacks.filter(a=>{
    const g=G.get(a.id);
    return [g.name,G.groups[g.group],G.tags[g.tag],g.id,DeckLife.names[g.id]].some(s=>s?.toLowerCase().includes(term));
   });
   q('#ship-stacks').innerHTML=rows.map(a=>{
    const g=G.get(a.id),sell=quoteItem(a.from).value;
    return `<button data-ship-good="${g.id}" data-stack="${a.from}" aria-label="上桌 ${stockText(g.id,a.n)}，收 ${sell} 金">
     ${icon(g.id)}<span><strong>${stockText(g.id,a.n)}</strong><small>${locationText({to:a.from})} · ${sell} 金</small></span></button>`;
   }).join('')||'<p>'+(term?'没有匹配的船货。':'这里没有可以卖出的货物。')+'</p>';
  }
  function select(k,which){
   if(!G.get(k))return;
   if(!bin)closeDrawer();
   focusBuy();chosen=true;id=k;lot=which;
   feedback('点交易桌空格指定位置，或点「放上桌」。');
   refreshSelection();
  }
  function inspectOwned(from){
   const item=ports.saleItem(from);
   if(!item)return;
   focusSale(item);chosen=true;
   feedback(stockText(id,item.n)+bidLabel(from)+'。可点仓格整理，或点桌面摆货。');
   refreshSelection();
  }
  function refreshSelection(){
   for(const b of shelf.children)b.setAttribute('aria-pressed',String(chosen&&!placement&&b.dataset.lot===lot));
   for(const b of view.querySelectorAll('[data-stack]'))b.classList.toggle('inspecting',!!placement&&b.dataset.stack===placement.from);
   drawCounter();showOrder();
  }
  function bidLabel(from){
   if(!guest)return '';
   const bid=quoteItem(from);
   return !bid?' · 不收':' · 收 '+bid.value+' 金'+(bid.percent?'（含客人报价调整 '+amount(bid.percent)+'%）':'');
  }
  function recommendations(){
   const rows=[];
   for(const [key,bin] of Object.entries(c.hold.bins)){
    if(key==='galley')continue;
    for(const [i,a] of bin.entries())if(a?.id&&matches(a.id)){
     const row=ports.saleItem(address(key,i));
     if(row)rows.push(row);
    }
   }
   if(!rows.length)return '<p>这位客人没看中船上的货。</p>';
   return `<div class="pick-head"><b>对方想买 · ${rows.length} 件</b><small>点选上桌</small></div><div class="order-picks">${rows.map(row=>{
    const source=locationText({to:row.from}),bid=DeckStall.bid(guest,row);
    return `<button data-pick-from="${row.from}" title="${source+bidLabel(row.from)}">
     ${icon(row.id)}<span>${stockText(row.id,row.n)}<small>${source}</small></span><strong>${bid.value} 金</strong><b>＋</b></button>`;
   }).join('')}</div>`;
  }
  function showOrder(){
   dock.replaceChildren();dock.hidden=true;
   q('#trade-guide').hidden=!guest;
   browse.remove();
   if(!guest){
    detail.innerHTML=`<div class="closed-book">${icon('paper')}<h3>本批生意已结束</h3>
     <p>每 3 个航海日更换来客，第 ${visitors.nextDay} 日零时开新市。</p>
     <p>本摊补给、各岛行情和声望簿仍可使用。</p></div>`;
    placeShelf();shadows();return;
   }
   const g=G.get(id),rows=order(),pack=cart[last]||line();
   const n=placement?.value||pack?.n||1;
   const tag=placement?bidLabel(placement.from):pack?' · 付 '+pack.price+' 金':'';
   const focus=placement||chosen?`<div class="trade-name" title="${g.note}">
    ${icon(g.id)}<div><strong>${stockText(id,n)}</strong>
     <small>${G.tags[g.tag]} · ${size(g)} 格${tag}</small></div></div>`:'';
   const valid=trial?.quantity||0,skip=trial?.skipped||0;
   const total=valid?(trial.net>0?'本单收款':trial.net<0?'本单付款':'双方抵清'):'待结算';
   const adj=trial?.percent?((trial.percent<0?'让利':'争价')+' · '+trial.volume+' × '+Math.abs(trial.percent)+'%'):'双方货值合计';
   detail.innerHTML=`<div class="order-head"><h3>交易清单</h3><small>${skip?skip+' 件不收 · ':''}${valid?'可成交 '+valid+' 件':'等待选货'}</small></div>
    <div id="trade-cart" hidden></div>
    <div class="order-note" ${rows.length?'hidden':''}>${rows.length?'':focus||recommendations()}
     <p class="item-advice">${focus?'点交易桌空位上桌，或拖动摆放。':'可单买、单卖或互换，只结算差额。'}</p></div>
    <div class="order-reckon"><div><span>船货 · 卖出</span><b>${trial?.give?'+'+trial.give+' 金':'—'}</b></div>
     <div><span>客货 · 买入</span><b>${trial?.take?'−'+trial.take+' 金':'—'}</b></div>
     <div><span>${adj}</span><b>${valid?(trial.percent?amount(trial.delta):trial.volume)+' 金':'—'}</b></div>
     <div class="order-total"><span>${total}</span>${icon('gold')}<b>${valid?Math.abs(trial.net):'—'}</b></div></div>
    ${guests.terms(trial)}
    <div id="trade-packing" role="status"></div>
    <div class="trade-actions"><button id="cart-confirm" data-trade="confirm" class="hold-gold"></button></div>
    <div id="trade-balance"></div>`;
   placeShelf();guests.respond(trial);drawCart();refreshOrder();placeAction();
  }
  function shadows(){
   if(!reservedBins){ghost.replaceChildren();return;}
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
    const label=b.box?C.boxes[b.box].name+'内有指定收货位':stockText(b.id,cart[idx]?.n||diff)+' · 收货预览';
    const attrs=b.box?'class="trade-shadow in box-preview" tabindex="-1" aria-hidden="true"':'class="trade-shadow in" data-purchase="'+idx+'"';
    out.push('<button type="button" data-preview-at="'+i+'" '+attrs+' title="'+label+'" aria-label="'+label+
     '" style="'+cellStyle(i,C.span(b))+'">'+(!a?icon(b.id):'')+
     (b.box?'<b>收货</b>':b.value?'<b>'+b.value+'</b>':'')+'</button>');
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
   const rows=order(),el=q('#trade-cart');
   el.hidden=!rows.length;if(el.hidden)return;
   el.innerHTML='<div class="cart-heading"><strong>成交前可撤回</strong><button id="cart-clear">清空</button></div>'+
    '<div id="cart-lines">'+rows.map((l,i)=>{
     const ship=!!l.from,price=trial?.details?.[i]?.value,skip=ship&&!matches(l.id);
     const sub=skip?'不收 · 留在原位':ship?'卖出 · '+locationText({to:l.from}):'买入 · '+locationText(l.placement);
     return `<div class="cart-line" data-line="${i}" data-side="${ship?'ship':'guest'}" data-skipped="${skip}">
      ${icon(l.id)}<span>${stockText(l.id,l.n)}<small>${sub}</small></span><b>${price==null?'':(ship?'+':'−')+price+' 金'}</b>
      <button data-remove="${i}" aria-label="撤回第 ${i+1} 件${G.get(l.id).name}">×</button></div>`;
    }).join('')+'</div>';
   const lines=q('#cart-lines'),active=currentSale()>=0?currentSale():last>=0?sales.length+last:rows.length-1;
   const row=lines.children[active];
   if(row){
    row.classList.add('focused');
    lines.scrollTop=Math.max(0,row.offsetTop+row.offsetHeight-lines.clientHeight);
   }
   if(lines.scrollHeight>lines.clientHeight+1)el.querySelector('.cart-heading strong').textContent=rows.length+' 件 · 上下滚动查看';
  }
  function refreshOrder(){
   shadows();
   if(!guest)return;
   const g=G.get(id),action=q('[data-trade]'),packing=q('#trade-packing'),bill=trial;
   const sellingIndex=currentSale(),onCounter=sellingIndex>=0||last>=0;
   const warning=blocked||bill?.error||(chosen&&!placement&&line()&&!c.fitsOffer(id,line().n,bill)?
    '暂时没有连续仓格，可先卖出船货腾位置':'');
   const used=C.used(c.bin('main')),space=bill?.used??used;
   packing.classList.toggle('blocked',!!warning);
   packing.textContent=warning||(bill?.skipped?bill.skipped+' 件不收，成交后留在船上':bill?'成交后主仓 '+space+' / '+C.MAIN+' 格':'双方货值相加后计算让利或争价');
   action.disabled=!bill?.ready;
   action.textContent='确认成交'+(bill?.quantity?' · '+due(bill):'');
   if(bill?.quantity){
    const rep=guest.faction+'声望 '+(bill.gain?amount(bill.gain):'已满');
    action.dataset.rep=rep;action.setAttribute('aria-label',action.textContent+'，'+rep);
   }
   const balance=q('#trade-balance'),changes=bill?.changes;
   const after=changes?.food||changes?.water?ports.endurance(changes):null;
   balance.classList.toggle('short',!!after?.low);
   balance.textContent=bill?.ready?'成交后余额 '+bill.balance+' 金'+(after?' · '+after.label:''):'整单确认后才收付金币';
   balance.title=after?.detail||'';
   const label=q('#trade-guide span'),auto=q('#trade-auto'),rotate=q('#trade-turn');
   label.classList.remove('received');
   label.textContent=onCounter?(placement?(matches(id)?'拖回船舱取回，或在桌上移位':'这件不收，不计价，成交后留在船上'):aiming?'点仓格指定收货位':cart[last]?.placement?'已指定收货位，可旋转或重新拖动':'拖回带货区撤回，拖到仓格指定收货位'):
    placement?stockText(id,placement.value)+bidLabel(placement.from):
    chosen?stockText(id,line()?.n)+' · '+size(activeSize())+' 格 · 点桌面放入':
    guest.carries?'把顾客的货和船货拖上交易桌':'把船货拖上交易桌';
   auto.textContent=onCounter?'撤回此件':'放上桌';
   auto.disabled=!onCounter&&!chosen;
   auto.title=onCounter?'让这件货物回到原处':'放上交易桌，最后一键成交';
   rotate.hidden=(!chosen&&!onCounter)||g.w===g.h;
   if(marked.length){
    const count=marked.filter(from=>quoteItem(from)).length;
    label.textContent='已选 '+marked.length+' 件 · 对方收 '+count+' 件';
    auto.textContent='放上桌';auto.disabled=false;rotate.hidden=true;
   }
   rotate.setAttribute('aria-pressed',String(placement?!!sales[sellingIndex]?.rot:turn));
   tray.classList.toggle('choosing',chosen);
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
   const ok=box?c.transfer(from,undefined,to,pending()):c.move(from,to,undefined,rotate,pending());
   if(!ok){reject(c.reason);return;}
   if(takeBack>=0)sales.splice(takeBack,1);
   const rest=c.location(from)?.value;
   let note=from===to?g.name+'已旋转':g.name+'已移至'+locationText({to});
   if(merging||box&&rest)note=g.name+'已合并'+(merging?'至 '+G.contents(g,c.location(to).value):'')+(rest?'，原位剩 '+rest+g.unit:'');
   if(from===to&&takeBack<0){focusSale(ports.saleItem(from));chosen=true;}
   else focusRemaining(true);
   render();feedback(note);
  }
  function reservePlan(row,loc,index){
   if(index==null||!cart[index])return {error:'先把顾客的货拖到交易桌'};
   if(onTray(loc.to))return {error:'此处已为桌上物品留位，请另选空格'};
   const rows=cart.slice();
   rows[index]={...row,placement:loc};
   const planned=rows.filter(l=>l.placement),trial=c.packOrder(planned);
   if(!trial)return {error:c.reason};
   rows[index].placement=trial.placements[planned.indexOf(rows[index])];
   const quote=priceOrder([...sales,...rows]);
   if(!quote.packed)return {error:quote.error};
   return {rows};
  }
  function reservePurchase(row,loc,index){
   const plan=reservePlan(row,loc,index);
   if(plan.error){reject(plan.error);return;}
   cart=plan.rows;focusBuy(index);render();
   feedback('成交后将把'+G.get(row.id).name+'放入'+locationText(cart[index].placement)+'。');
  }
  function stagePlan(row,cell,at=null,index=-1){
   if(!guest||!row)return {error:'这件货物已经不在原处'};
   const ship=!!row.from;
   if(ship&&!stockOnly(row.from))return {error:'这件货已有收货安排，请先撤回对应的客货'};
   if(index<0&&(ship?onTray(row.from):staged(row)))return {error:'这件货物已在桌上'};
   const pos=index<0?-1:ship?index:sales.length+index;
   const place=T.counterSpot(order(),cell,at,pos);
   if(!place)return {error:'这里放不下，请换个空位或旋转'};
   return {placed:{...row,...place}};
  }
  function putItem(row,cell,at=null,index=-1){
   const plan=stagePlan(row,cell,at,index);
   if(plan.error){reject(plan.error);return;}
   const rows=row.from?sales:cart,i=index<0?rows.length:index;
   rows[i]=plan.placed;
   if(row.from)focusSale(rows[i]);else focusBuy(i);
   render();
   if(row.from&&!matches(row.id)){feedback('这件货对方不收，不计价，成交时会留在船上。');return;}
   feedback(trial.error||('交易桌上有 '+trial.quantity+' 件可成交，本单'+due(trial)+'。'),!trial.ready);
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
   if(!row){focusRemaining(true);refreshSelection();return;}
   focusSale(row);mark(addrs);refreshSelection();
   feedback('已选 '+addrs.length+' 件，拖到交易桌或点「放上桌」。点空格取消选择。');
  }
  function groupPlan(group,at,turns){
   if(group.some(row=>!row||!stockOnly(row.from)))return {error:'船货已变化，请重新框选'};
   const rows=order(),all=T.counterBatch(rows,group,at,turns);
   if(!all)return {error:'桌上放不下全部所选物品，已保留原位'};
   return {added:all.slice(rows.length)};
  }
  function putGroup(group,at=null,turns=0){
   const plan=groupPlan(group,at,turns);
   if(plan.error){reject(plan.error);return;}
   sales.push(...plan.added);focusSale(sales.at(-1));render();
   feedback(trial.error||('已摆上 '+group.length+' 件，'+trial.quantity+' 件可成交，本单'+due(trial)+'。'),!trial.ready);
  }
  function removeLine(ship,i){
   if(i===undefined){sales=[];cart=[];}else (ship?sales:cart).splice(i,1);
   if(!sales.length&&!cart.length)term='fair';
   focusRemaining(ship);render();
   feedback(i===undefined?'交易桌已清空，所有物品留在原处。':'已撤回该件货物。');
  }
  function rotate(){
   const g=G.get(id);
   if(g.w===g.h)return;
   if(placement){
    const index=currentSale(),row=sales[index];
    if(row)putItem(row,DeckStowage.turn(row),row.at,index);
    else if(chosen)moveOwned(placement.from,placement.from,true);
    return;
   }
   const item=cart[last];
   if(item){
    if(item.placement)reservePurchase(item,{...item.placement,rot:!item.placement.rot},last);
    else putItem(item,DeckStowage.turn(item),item.at,last);
    return;
   }
   if(chosen){turn=!turn;blocked='';showOrder();feedback('已旋转，点交易桌空格放入。');}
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
   if(!refill&&!trial?.ready)return;
   const receipt=trial;
   const ok=refill?ports.refill(refill):stall.deal(guest?.key,order(),term,receipt);
   if(ok){lastBought=refill?'':cart.at(-1)?.id;clearOrder();}
   render();feedback(s.message,!ok);
   if(ok&&!refill){
    const {guest:g,after,gain,skipped}=receipt;
    const msg=due(receipt)+' · '+g.faction+'声望 '+(gain?amount(gain):'已满')+
     (after.title!==g.rep.title?' · '+(gain>0?'升至':'降至')+after.title:'')+(skipped?' · '+skipped+' 件留船':'');
    const el=q('#trade-guide span');
    if(guest){el.textContent=msg;el.classList.add('received');}
    else q('.stall-empty p:last-child').textContent=msg;
   }
  }
  view.addEventListener('click',e=>{
   const btn=e.target.closest('button'),d=btn?.dataset||{};
   if(btn&&(btn.disabled||!btn.isConnected))return;
   if(btn&&guests.handle(btn))return;
   if(d.pickFrom){
    putItem(ports.saleItem(d.pickFrom),c.location(d.pickFrom));return;
   }
   if(d.term){
    term=d.term;blocked='';render();
    feedback(trial.error||(due(trial)+' · '+guest.faction+'声望 '+amount(trial.gain)+'。确认后整单成交。'),!!trial.error);return;
   }
   if(d.good){
    const i=cart.findIndex(l=>l.lot===d.lot);
    if(i>=0){removeLine(false,i);return;}
    if(e.ctrlKey){putItem(offer(d.good,d.lot),{id:d.good});return;}
    select(d.good,d.lot);return;
   }
   if(d.sale!==undefined){
    const i=Number(d.sale);if(e.ctrlKey){removeLine(true,i);return;}
    focusSale(sales[i]);refreshSelection();return;
   }
   if(d.restoreSale!==undefined){removeLine(true,Number(d.restoreSale));return;}
   if(d.purchase!==undefined){
    const i=Number(d.purchase);if(e.ctrlKey){removeLine(false,i);return;}
    focusBuy(i);aiming=true;refreshSelection();return;
   }
   if(onFloor(e.target,tray)){
    if(marked.length){putGroup(marked.map(ports.saleItem),D.square(tray,T.counter,e)?.hit);return;}
    const at=D.square(tray,T.counter,e)?.hit;
    if(chosen&&placement)putItem(ports.saleItem(placement.from),c.location(placement.from),at);
    else if(chosen)putItem(line(),{id,rot:turn},at);
    else if(currentSale()>=0)putItem(sales[currentSale()],sales[currentSale()],at,currentSale());
    else if(last>=0)putItem(cart[last],cart[last],at,last);
    return;
   }
   if(marked.length&&(onFloor(e.target,grid)||d.cell!==undefined&&!d.stack)){
    focusRemaining(true);refreshSelection();feedback('已取消框选。');return;
   }
   if(onFloor(e.target,grid)){
    if(!chosen&&!aiming)return;
    const at=D.square(grid,DeckStowage.grid(),e)?.hit;
    if(at==null)return;
    const to=address('main',at);
    if(aiming)reservePurchase(cart[last],{to,rot:turn},last);
    else if(placement)moveOwned(placement.from,to);
    else reject('先把顾客的货放到交易桌');
    return;
   }
   if(!btn)return;
   if(btn.id==='cart-clear'||d.remove!==undefined){
    const i=Number(d.remove),ship=i<sales.length;
    removeLine(ship,d.remove===undefined?undefined:ship?i:i-sales.length);return;
   }
   if(d.crate){openDrawer(d.crate);return;}
   if(d.stack||d.cell!==undefined){
    const to=d.stack||address(bin,d.cell),a=c.location(to);
    if(aiming&&bin&&(!a||a.id===id&&G.get(id).capacity)){
     reservePurchase(cart[last],{to,rot:turn},last);return;
    }
    if(guest&&d.stack&&(e.ctrlKey||!drawer.hidden&&!bin)){
     putItem(ports.saleItem(to),a);return;
    }
    if(chosen&&placement&&(!a||a.id===id&&a.value&&a.value<G.get(id).capacity&&placement.from!==to)){
     moveOwned(placement.from,to);return;
    }
    if(d.stack)inspectOwned(d.stack);return;
   }
   if(d.trade){checkout(false);return;}
   if(btn.id==='trade-auto'){
    if(marked.length)putGroup(marked.map(ports.saleItem));
    else if(currentSale()>=0)removeLine(true,currentSale());
    else if(last>=0)removeLine(false,last);
    else if(placement)putItem(ports.saleItem(placement.from),c.location(placement.from));
    else if(chosen)putItem(line(),{id,rot:turn});
    return;
   }
   if(btn.id==='trade-turn'){rotate();return;}
   if(btn.id==='store-diving'){divingShop.open();return;}
   if(btn.id==='store-quotes'){quotes(id,ports,life,guest);return;}
   if(btn.id==='trade-galley'||btn.id==='trade-organize'){showCargo(bin);return;}
   if(btn.id==='store-hold'){showCargo(bin||(!chosen&&lastBought?lastBought:c.count(id)?id:''));return;}
   if(btn.id==='store-range'){showBill();return;}
   if(btn.id==='port-refill'){showBill(true);return;}
   if(btn.id==='sell-list'){if(drawer.hidden||bin)openDrawer();else closeDrawer();return;}
   if(btn.id==='trade-inventory-close')closeDrawer();
  });
  // Neither inventory changes on drag. Only the common table can stage
  // a line. A staged purchase may also be assigned a receiving slot.
  function source(e){
   if(guest&&e.pointerType==='mouse'&&view.isConnected&&canTrade()){
    if(onFloor(e.target,grid))return marquee(grid);
    if(bin&&e.target.closest('#trade-bin [data-cell][data-tag=""]'))return marquee(q('#trade-bin'));
   }
   const handle=e.target.closest('[data-stack],[data-good],[data-sale],[data-purchase]');
   if(!handle||!view.contains(handle)||!canTrade())return;
   const {stack:from,good,sale:forSale,purchase}=handle.dataset;
   if(good){
    const row=offer(good,handle.dataset.lot);
    if(row)return {kind:'offer',handle,picture:handle.querySelector('.offer-shape'),row,cell:{id:good,rot:chosen&&lot===row.lot&&turn}};
   }else if(purchase!==undefined){
    const index=Number(purchase),row=cart[index];
    if(row)return {kind:'purchase',handle,index,row,cell:{id:row.id,rot:row.rot}};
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
   const same=owned?d.from===over:d.kind==='purchase'&&d.row.placement?.to===over;
   const useTarget=occupied&&(!same||returning);
   const at=useTarget?owner:hit.at,to=occupied?.box||address(key,at);
   const rect=useTarget&&(occupied.box||occupied.id===cell.id&&occupied.value)?C.span(occupied):C.span(cell);
   const area=hit.area(at<0?hit.hit:at,rect);
   if(at<0)return {area,error:'超出仓格边缘，货物保留在原位'};
   if(!owned){
    const loc={to,rot:!!cell.rot},plan=reservePlan(d.row,loc,d.index);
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
   const valid=occupied?.box?c.previewTransfer(d.from,to,pending()):c.preview(d.from,to,undefined,flip,pending());
   return {area,to,flip,valid};
  }
  function locate(d,node){
   if(!canTrade())return;
   if(d.group)tray.querySelectorAll('.batch-preview').forEach(b=>b.remove());
   if(d.kind==='purchase'&&node.closest('#market-browse'))return {valid:true,restore:true};
   if(guest&&node.closest('#trade-counter,#counter-head')){
    const hit=D.square(tray,T.counter,d,d),cell=D.shape(d);
    const at=hit?hit.edge:null;
    if(d.group){
     const plan=groupPlan(d.group,at,d.turns);
     if(plan.error)return {error:plan.error};
     tray.insertAdjacentHTML('beforeend',plan.added.map(row=>
      '<span class="sale-piece batch-preview" style="'+cellStyle(row.at,C.span(row))+'">'+icon(row.id)+'</span>').join(''));
     return {at,stage:true,valid:true,painted:true};
    }
    const plan=stagePlan(d.row,cell,at,d.index);
    const placed=plan.placed,target=placed?.at??(at<0?hit.hit:at);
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
    view.dataset.drag=d.kind;
    chosen=aiming=false;tray.classList.remove('choosing');
    if(!d.from&&!bin)closeDrawer();
   },
   end(d,released){
    view.removeAttribute('data-drag');
    if(d.select)view.querySelectorAll('.marking').forEach(b=>b.classList.remove('marking'));
    if(d.group)tray.querySelectorAll('.batch-preview').forEach(b=>b.remove());
    if(!released&&origin&&view.isConnected&&panel.open){focusRemaining(!!d.from);refreshSelection();}
   },
   drop(d,spot){
    if(d.select){finishMarquee(spot.selected);return;}
    if(!spot){focusRemaining(!!d.from);refreshSelection();return;}
    if(spot.error){focusRemaining(!!d.from);reject(spot.error);refreshSelection();return;}
    if(spot.restore){removeLine(d.kind==='sale',d.index);return;}
    if(spot.stage){
     if(d.group)putGroup(d.group,spot.at,d.turns);
     else putItem(d.row,D.shape(d),spot.at,d.index);
     return;
    }
    if(d.from)moveOwned(d.from,spot.to,spot.flip,d.kind==='sale'?d.index:-1);
    else reservePurchase(d.row,spot.loc,d.index);
   }
  });
  panel.addEventListener('cancel',e=>{
   if(marked.length){e.preventDefault();e.stopImmediatePropagation();focusRemaining(true);refreshSelection();feedback('已取消框选。');}
  },true);
  view.addEventListener('keydown',e=>{
   if(e.target.matches('input,select')||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
   if(e.key==='Escape'&&!drawer.hidden){e.preventDefault();closeDrawer();return;}
   if(e.code==='KeyR'){e.preventDefault();rotate();}
  });
  search.oninput=drawDrawer;
  $('life-panel').addEventListener('close',()=>{
   if(panel.open&&panel.hasAttribute('data-market')){
    if(placement&&currentSale()<0)focusRemaining(false);
    render();
   }
  });
  function exit(){
   panel.removeAttribute('data-market');
   $('port-service-back').textContent=backLabel;
   $('port-close').textContent='返回港口 ×';$('port-close').setAttribute('aria-label','关闭港口');
   $('port-feedback').classList.remove('short');reset();
  }
  return {render,exit,reset,tick};
 }
 return {create,quotes};
})();
