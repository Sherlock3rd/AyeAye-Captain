/* The main hold and open crates share rectangular cell placement.
   Crafting is independent of the grid and survives rearranging it. */
window.DeckCargoView=function({life,living,sim,ports,motion,resources,clearInput}){
 const $=id=>document.getElementById(id),C=DeckCargo,G=DeckGoods,H=DeckHudData,{icon}=DeckCargoArt;
 const c=life.cargo,s=life.state,panel=living.panel,book=$('catch-book-open');
 const keys=['food','water','raw','rum','timber','ammo','cargo'];
 const labels={food:'熟食',water:'淡水',raw:'鲜鱼',rum:'朗姆酒',timber:'修材',ammo:'炮弹',cargo:'货物'};
 const title=k=>C.boxes[k]?.name||C.stations[k]?.name||G.get(k)?.name;
 const stamp=(el,v)=>{if(el.textContent!==String(v))el.textContent=v;};
 const btn=(key,name,cls='')=>'<button type="button" data-do="'+key+'" class="'+cls+'">'+name+'</button>';
 const frame=(name,tag)=>'<div class="hold-label"><h3>'+name+'</h3>'+tag+'</div>';
 const emptyText='点箱子看内部，点空格取消选择，拖动物品可移位。';
 const esc=t=>String(t).replace(/[&<>]/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[a]));
 const size=cell=>{const {w,h}=C.span(cell);return w+'×'+h;};
 const {COLS,ROWS,MAIN}=C;
 panel.className='cargo-window';panel.setAttribute('aria-labelledby','hold-title');
 panel.innerHTML=`
  <div class="hold-mast management-header" id="life-panel-header">
   <div><div id="hold-clock"></div><h2 id="hold-title">舰船仓库</h2></div>
   <button id="cargo-endurance" aria-controls="hold-routes" aria-expanded="false"></button>
   <div class="hold-purse">${icon('gold')}<b id="hold-gold"></b></div>
   <button id="warehouse-close" class="hold-x" aria-label="关闭舰船仓库"${top===window?' autofocus':''}>×</button>
  </div>
  <section id="hold-routes" aria-label="航程配给" hidden></section>
  <div class="hold-strip">
   <div id="hold-cap"></div>
   <button id="hold-risk"></button>
   <button data-do="quotes">市场消息</button>
   <button data-do="log">收支</button>
   <button id="hold-craft" class="hold-primary" aria-controls="craft-view" aria-expanded="false">制作</button>
   <button id="hold-market" class="hold-gold"></button>
   <button id="hold-close-small" aria-label="关闭仓库">×</button>
  </div>
  <div id="cargo-layout">
   <section id="cargo-main" class="hold-frame">
    ${frame('主货舱','<span id="grid-size">'+ROWS+' 行 × '+COLS+' 列</span><span id="hold-free"></span><button id="hold-find" aria-controls="hold-search" aria-expanded="false" title="搜索主仓和各箱中的货物">找货</button><button id="hold-zoom" aria-pressed="false">放大</button>'+btn('compact','整理'))}
    <div class="hold-label" id="hold-search" role="search" hidden>
     <input id="hold-query" type="search" placeholder="货名或类别" maxlength="36" aria-label="搜索主仓和各箱中的货物">
     <output id="hold-found" aria-live="polite"></output>
     <button id="hold-prev" aria-label="上一处匹配" title="上一处">‹</button>
     <button id="hold-next" aria-label="下一处匹配" title="下一处">›</button>
     <button id="hold-end-find" aria-label="结束找货" title="结束找货">×</button>
    </div>
    <div id="grid-scroll"><div id="hold-grid" role="group" aria-label="主货舱，${ROWS} 行 ${COLS} 列"></div></div>
    <div id="grid-help"><span>每件物品单独占格</span><span>按 R 旋转</span></div>
   </section>
   <section id="hold-open" class="hold-frame">
    <div id="hold-interior"></div><div id="cargo-selected"></div>
    <div id="craft-view" hidden>
     ${frame('制作','<button data-do="back">返回箱内</button>')}
     <div id="craft-tabs"><button data-list="ready">可制作</button><button data-list="all">全部配方</button></div>
     <div id="craft-list" aria-live="polite"></div>
     <small>菜圃、酿酒桶、作坊各可开工一批。完成后点收货。</small>
    </div>
   </section>
  </div>
  <aside id="cargo-detail" class="hold-frame">
   <div id="hold-provisions">
    <table id="stock-list" aria-label="航行储备，点按查看物资"><tbody>${keys.map(k=>'<tr tabindex="0" role="button" data-stock="'+k+'"><td>'+icon(k,'stock-ink')+labels[k]+'</td><td></td><td></td></tr>').join('')}</tbody></table>
    <button id="hold-bait" title="船长专用，每次抛竿消耗一份">${icon('bait')}<span>船长鱼饵</span><b id="bait-left"></b></button>
   </div>
   <div id="hold-tools">
    <span id="cleanliness"></span><div id="hold-book"></div>
    <button id="auto-fish" title="船员自备钓具，可以在没有船长鱼饵的情况下垂钓"></button>
   </div>
  </aside>
  <div class="hold-foot"><span id="hold-status" role="status"></span><span id="hold-time"></span></div>
  <section class="hold-drawer" hidden>
   <div class="hold-label"><h3>船舱收支</h3>${btn('close-log','返回仓库')}</div>
   <div id="hold-log-tip"></div><div id="stock-log"></div>
  </section>`;
 const backdrop=new Image();backdrop.alt='';backdrop.className='hold-backdrop';backdrop.src=DeckHoldArt;
 panel.querySelector('.hold-mast').prepend(backdrop);
 $('hold-book').append(book);
 const drawer=panel.querySelector('.hold-drawer');
 const hud=document.createElement('button');hud.id='hold-hud';hud.title='打开舰船仓库';
 hud.innerHTML=icon('main')+'<span></span><b hidden></b>';
 resources.append(hud);
 const report=document.createElement('aside');report.id='customs-report';report.hidden=true;report.setAttribute('role','status');
 report.innerHTML=icon('officer')+'<div><b></b><p></p></div><button id="customs-receipt">查货单</button><button aria-label="收起查验回执">×</button>';
 document.body.append(report);
 report.lastElementChild.onclick=()=>{report.hidden=true;};
 $('customs-receipt').onclick=()=>{
  report.hidden=true;show();panel.querySelector('[data-do=log]').click();
 };
 let previousVisit=null,reportUntil=0;
 let open='pantry',selection='',identity='',armed=false,moving=false,turn=false,focusId='',previous='';
 let crafting=false,allRecipes=false,zoom=false,gridVersion=-1,cursor=0,hover='';
 const target=()=>c.location(selection),stackKey=cell=>cell?.id||cell?.box||'';
 const gearAddr=k=>{
  const i=c.bin('main').findIndex(a=>a?.box===k);
  return i<0?'':'main:'+i;
 };
 const grid=$('hold-grid'),scroller=$('grid-scroll');
 grid.style.setProperty('--cols',COLS);grid.style.setProperty('--rows',ROWS);
 grid.innerHTML=Array.from({length:MAIN},(_,i)=>'<button type="button" tabindex="-1" class="deck-square" data-slot="main:'+i+'" style="--x:'+(i%COLS+1)+';--y:'+(Math.floor(i/COLS)+1)+'"></button>').join('')+'<span id="hold-preview" hidden></span>';
 const preview=$('hold-preview');
 function message(text='',warning=false){
  $('hold-status').textContent=text||emptyText;
  $('hold-status').classList.toggle('warning',warning);
 }
 function clearPreview(){preview.hidden=true;hover='';}
 function select(addr='',preferred=''){
  selection=addr;const a=target();$('cargo-selected').dataset.sig='';
  identity=stackKey(a);
  focusId=a?.id||preferred;moving=armed=turn=false;clearPreview();
 }
 function reveal(key,id=''){
  crafting=false;open=key;
  const n=id?c.bin(key).findIndex(a=>a?.id===id):-1;
  select(n>=0?key+':'+n:gearAddr(key),id);
 }
 function find(id){
  crafting=false;
  const key=C.binFor(id),index=key?c.bin(key).findIndex(a=>a?.id===id):-1;
  const main=c.bin('main').findIndex(a=>a?.id===id);
  if(key)open=key;
  if(index>=0&&!(key==='secret'&&main>=0))reveal(key,id);
  else if(main<0&&c.reserved(id))reveal('galley',id);
  else select(main>=0?'main:'+main:'',id);
 }
 function show(id){
  if(panel.open)return;
  clearInput();drawer.hidden=true;crafting=false;allRecipes=false;closeSearch();toggleRoutes(false);
  const recent=!id&&life.takeCatch();
  if(recent){
   open=recent.addr.startsWith('main:')?'pantry':recent.addr.split(':')[0];
   select(recent.addr);
  }else if(Object.hasOwn(C.boxes,id))reveal(id);
  else if(id||c.count('bait'))find(id||'bait');else reveal('pantry','bait');
  if(recent)message('已选中刚钓到的'+title(recent.id)+'。');
  else if(id&&G.get(id)?.illegal&&selection.startsWith('main:'))message('本批私货在明仓，点「藏入暗格」防止被查收。');
  else if(!s.stock.bait)message('船长鱼饵用尽。点「制作」补充鱼饵，船员仍能垂钓。',true);
  else message();
  render(true);panel.showModal();panel.scrollTop=0;
  scroller.scrollLeft=scroller.scrollTop=0;centerSelection();
  if(recent&&G.get(recent.id).source==='fishing')inspect();
 }
 $('warehouse-open').onclick=()=>show();
 hud.onclick=()=>{
  show();
  if(c.risk().exposed)inspectRisk();
  else if(Object.values(c.hold.jobs).some(j=>j.left===0))$('hold-craft').click();
 };
 $('warehouse-close').onclick=$('hold-close-small').onclick=()=>panel.close();
 panel.onscroll=()=>panel.classList.toggle('hold-scrolled',panel.scrollTop>$('life-panel-header').offsetHeight-15);
 panel.addEventListener('cancel',e=>{
  if(drawer.hidden&&!search.hidden){e.preventDefault();closeSearch(true);return;}
  if(!drawer.hidden||armed||moving||crafting){
   e.preventDefault();
   if(!drawer.hidden)drawer.hidden=true;
   else{crafting=armed=moving=turn=false;clearPreview();}
   message();render(true);
  }
 });
 function respond(ok,good){
  message(ok?good:c.reason||'本次操作未完成',!ok);armed=moving=turn=false;clearPreview();
  render(true);return ok;
 }
 function inspect(){
  if(innerWidth>860&&innerHeight>=560)return;
  $('hold-open').scrollIntoView({block:'nearest'});
  // A sticky receipt can obscure the final row on phones. Keep the actual
  // item action in sight without changing the selected slot or moving cargo.
  const action=$('cargo-selected').querySelector('[data-do=unlock], [data-do=reserve], [data-do=reclaim]');
  if(action&&!crafting){
   const below=action.getBoundingClientRect().bottom-$('hold-status').parentElement.getBoundingClientRect().top;
   if(below>0)panel.scrollTop+=below+12;
  }
 }
 function onStock(id){find(id);message();render(true);inspect();}
 const routes=$('hold-routes'),rangeButton=$('cargo-endurance');
 function toggleRoutes(on){
  routes.hidden=!on;rangeButton.setAttribute('aria-expanded',String(on));
  if(on)drawRoutes();
 }
 function drawRoutes(){
  const list=ports.provisionRoutes(),hands=ports.diners(),wages=ports.dailyWages();
  const key=JSON.stringify([list,hands,wages]);
  if(routes.dataset.key===key)return;
  routes.dataset.key=key;
  const heading=list[0]?.active?'本程还需':'下一航程';
  const details=list.map(t=>{
   const need=[t.missingFood?'粮 '+t.missingFood:'',t.missingWater?'水 '+t.missingWater:''].filter(Boolean).join('、');
   return '<div data-destination="'+t.id+'"><b>'+esc(t.name)+'</b><small>'+(t.long?'长途':'普通')+'</small>'+
    '<span>熟食 '+t.food+'</span><span>淡水 '+t.water+'</span>'+
    (need?'<strong class="short">缺'+need+'</strong>':'<strong>充足</strong>')+'</div>';
  }).join('');
  routes.innerHTML='<div class="hold-route-title"><b>'+heading+'</b><span>'+hands+' 人用餐 · 日薪 '+wages+' 金币</span></div>'+
   '<div class="hold-route-list">'+details+'</div><p>两人共用一份口粮，沿途用餐计入配给。靠港或靠岛停稳落锚后，日常用餐不消耗船上粮水。海上停锚、加餐和制作仍会消耗。</p>';
 }
 rangeButton.onclick=()=>toggleRoutes(routes.hidden);
 $('stock-list').onclick=e=>{const row=e.target.closest('[data-stock]');if(row)onStock(row.dataset.stock);};
 $('stock-list').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onStock(e.target.closest('[data-stock]').dataset.stock);}};
 $('hold-bait').onclick=()=>onStock('bait');
 $('auto-fish').onclick=()=>{
  s.hold.autoFish=!s.hold.autoFish;
  respond(true,s.hold.autoFish?'船员自动垂钓，使用自备钓具':'已暂停船员自动垂钓，已抛出的竿会收完');
 };
 function inspectRisk(){
  closeSearch();
  const loose=c.bin('main').find(a=>a?.id&&G.get(a.id).illegal);
  const finished=s.hold.jobs.workshop?.left===0;
  if(loose){
   find(loose.id);
   message('明仓内有'+title(loose.id)+'，点「藏入暗格」。进港抽检会查收未藏的私货。',true);
  }else if(finished){
   select();crafting=true;allRecipes=false;
   message('作坊里已完工的私货也会被查收，请先收货再藏入暗格。',true);
  }else{
   reveal('secret');
   const rates=DeckTrade.places.filter(p=>!p.boat).map(p=>p.name+' '+Math.round(DeckTrade.conditions(p.id).rate*100)+'%');
   message('箱内私货受保护。进港抽检概率  '+rates.join(' · '));
  }
  render(true);centerSelection();inspect();
  if(finished&&!loose)$('craft-list').querySelector('[data-collect=workshop]')?.scrollIntoView({block:'nearest'});
 }
 $('hold-risk').onclick=inspectRisk;
 $('hold-market').onclick=()=>{
  panel.close();
  if($('port-panel').open)return;
  if(ports.canTrade())DeckDemo.portView.openMarket();
  else if(ports.state.docked)DeckDemo.shore.go('market');
 };
 $('hold-craft').onclick=()=>{
  closeSearch();
  crafting=!crafting;allRecipes=armed=moving=turn=false;clearPreview();
  $('craft-list').scrollTop=0;message(crafting?'点配方旁的「制作」开工，原料会从仓库里扣除。':'');
  render(true);inspect();
 };
 $('hold-zoom').onclick=()=>{
  zoom=!zoom;scroller.classList.toggle('zoom',zoom);
  $('hold-zoom').setAttribute('aria-pressed',String(zoom));
  stamp($('hold-zoom'),zoom?'全览':'放大');
  centerSelection();
 };
 function centerSelection(){
  if(!zoom)return;
  const index=Number((selection.startsWith('main:')?selection:gearAddr(open)).split(':')[1]);
  const b=grid.children[index];
  if(b){
   scroller.scrollLeft=b.offsetLeft+b.offsetWidth/2-scroller.clientWidth/2;
   scroller.scrollTop=b.offsetTop+b.offsetHeight/2-scroller.clientHeight/2;
  }
 }
 // Search works with stack addresses, including stacks inside crates. Locating
 // an item must never transfer it or change the actual storage layout.
 const search=$('hold-search'),query=$('hold-query');
 function closeSearch(focus=false){
  search.hidden=true;search.previousElementSibling.hidden=false;query.value='';
  $('hold-find').setAttribute('aria-expanded','false');
  for(const el of panel.querySelectorAll('.hold-match'))el.classList.remove('hold-match');
  if(focus){$('hold-find').focus();message();}
 }
 function matches(){
  const term=query.value.trim().toLowerCase(),out=[];
  if(!term)return out;
  for(const [k,bin] of Object.entries(c.hold.bins)){
   bin.forEach((a,i)=>{
    if(!a)return;
    const id=stackKey(a),g=G.get(id),group=g?G.groups[g.group]:'箱子';
    if([title(id),group,id,DeckLife.names[id],labels[id],G.tags[g?.tag||'special']].some(n=>n?.toLowerCase().includes(term)))out.push(k+':'+i);
   });
  }
  return out;
 }
 function markMatches(){
  if(search.hidden)return;
  const found=matches(),index=found.indexOf(selection);
  for(const el of panel.querySelectorAll('.hold-match'))el.classList.remove('hold-match');
  for(const addr of found){
   const [key,n]=addr.split(':');
   if(key==='main')grid.children[Number(n)].classList.add('hold-match');
   else{
    grid.children[Number(gearAddr(key).split(':')[1])]?.classList.add('hold-match');
    if(key===open)$('bin-grid')?.children[n]?.classList.add('hold-match');
   }
  }
  stamp($('hold-found'),query.value.trim()?found.length?(index+1)+' / '+found.length:'无匹配':'全船');
  $('hold-prev').disabled=$('hold-next').disabled=!found.length||found.length===1&&index>=0;
 }
 function seek(step=0){
  const found=matches();
  if(!found.length){
   select();message(query.value.trim()?'未找到这种货物。试试「食物」「酒水」或「违禁品」。':'输入货名或类别，查找主仓和箱内的物品。');
  }else{
   const i=found.indexOf(selection),n=step&&i>=0?(i+step+found.length)%found.length:step<0?found.length-1:0;
   const addr=found[n],a=c.location(addr),key=addr.split(':')[0];
   open=key==='main'?a.box||C.binFor(a.id)||open:key;
   select(addr);
   message((key==='main'?'主货舱':title(key))+' · '+title(stackKey(a))+(a.value?' · '+G.contents(G.get(a.id),a.value):'')+'，点 ‹ › 查找其他位置。');
  }
  render(true);centerSelection();
 }
 $('hold-find').onclick=()=>{
  crafting=armed=moving=turn=false;clearPreview();
  search.previousElementSibling.hidden=true;search.hidden=false;
  $('hold-find').setAttribute('aria-expanded','true');
  render(true);query.focus();message('输入货名或类别，查找主仓和箱内的物品。');
 };
 query.oninput=e=>{if(!e.isComposing)seek();};
 query.oncompositionend=()=>seek();
 query.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Enter'){e.preventDefault();seek(e.shiftKey?-1:1);}
  if(e.key==='Escape'){e.preventDefault();closeSearch(true);}
 };
 $('hold-prev').onclick=()=>seek(-1);$('hold-next').onclick=()=>seek(1);
 $('hold-end-find').onclick=()=>closeSearch(true);
 function drawGrid(){
  const cells=c.bin('main');
  if(gridVersion!==c.revision){
   gridVersion=c.revision;
   for(let i=0;i<MAIN;i++){
    const b=grid.children[i],cell=cells[i],owner=c.owner(i);
    if(owner>=0&&owner!==i){
     if(!b.hidden){
      b.hidden=true;b.textContent='';b.tabIndex=-1;b.draggable=false;
      delete b.dataset.draw;delete b.dataset.item;delete b.dataset.kind;delete b.dataset.tag;
     }
     continue;
    }
    b.hidden=false;
    const id=stackKey(cell),extra=cell?.box?C.used(c.bin(id))+'/'+c.bin(id).length:cell?.value||'';
    const token=[id,extra,!!cell?.rot].join('|');
    if(b.dataset.draw===token)continue;
    const {w,h}=cell?C.span(cell):{w:1,h:1};
    b.dataset.draw=token;b.dataset.item=id;b.draggable=false;
    b.dataset.kind=cell?.box?'box':cell?'stack':'empty';
    b.className='deck-square'+(G.get(id)?.illegal?' illegal':'')+(w===1&&h===1?' tiny':'')+(!cell?.box&&(w<4||h<3)?' mini':'');
    b.style.setProperty('--w',w);b.style.setProperty('--h',h);
    b.tabIndex=cell?0:-1;
    b.dataset.tag=cell?(cell.box?'special':G.get(id).tag):'';
    b.title=cell?title(id)+' · '+G.tags[b.dataset.tag]+(cell.box?' · '+extra+' 格已用':extra?' · '+G.contents(G.get(id),extra):'')+' · '+size(cell)+' 格':'';
    b.setAttribute('aria-label',b.title||'空位，第 '+(Math.floor(i/COLS)+1)+' 行第 '+(i%COLS+1)+' 列');
    b.innerHTML=cell?icon(id)+'<span>'+title(id)+'</span>'+(extra?'<b>'+extra+'</b>':''):'';
   }
  }
  for(const el of grid.querySelectorAll('.opened,[aria-pressed=true]')){
   el.classList.remove('opened');el.removeAttribute('aria-pressed');
  }
  if(!crafting){
   grid.querySelector('[data-item="'+open+'"]')?.classList.add('opened');
   if(selection.startsWith('main:'))grid.children[Number(selection.split(':')[1])].setAttribute('aria-pressed','true');
  }
  const a=target(),cell=a&&turn?DeckStowage.turn(a):a;
  stamp($('grid-help').firstElementChild,cell?title(stackKey(cell))+' · '+size(cell)+' 格'+(a?.value?' · '+G.contents(G.get(a.id),a.value):''):'选择物品查看占格');
  stamp($('grid-help').lastElementChild,moving?'点目标格放下 · Esc 取消':'按 R 旋转');
  grid.classList.toggle('placing',moving);
 }
 function galleyInfo(){
  const chef=sim.crew.find(p=>!p.ashore&&(p.profession||p.role)==='cook');
  const away=!chef||chef.portAway,meal=c.kitchen(),onDuty=chef&&living.routine.jobs.get(chef.id)?.kind==='cook';
  const done=living.routine.state.daily?.work;
  const staying=life.provisions.atIsland();
  const status=staying?'靠岛停留，暂停备餐':chef?.portAway?'在岸上':chef&&living.routine.state.needs[chef.id].sick?'生病休养':onDuty?'正在备餐':done?.dinner?'今日已备晚餐':done?.lunch?'等待晚餐':'午晚餐自动备餐';
  const heading=!chef?'船上没有厨师长':'厨师长 '+chef.name+' · '+status;
  const next=meal.id?'下一锅 '+title(meal.id)+' ×'+meal.n+' ＋ 1 份淡水 → '+meal.output+' 份熟食':'1 点食物值可做 1 份熟食，每锅用 1 份淡水';
  const label=$('galley-note');
  label.classList.toggle('waiting',staying||!!away||!meal.ready);
  stamp(label.firstElementChild,(meal.total?'食材共可做 '+meal.total+' 份熟食 · ':'')+heading);
  stamp(label.lastElementChild,meal.ready?next:meal.error+' · '+next);
 }
 function drawInterior(){
  const box=C.boxes[open],el=$('hold-interior');
  el.hidden=$('cargo-selected').hidden=crafting;$('craft-view').hidden=!crafting;
  if(crafting){drawCraft();return;}
  const addr=gearAddr(open),a=c.location(addr),cells=c.bin(open);
  const sig=[open,moving,moving&&selection===addr,a?.rot,!!a].join('/');
  if(el.dataset.sig!==sig){
   el.dataset.sig=sig;
   const controls=a?btn('turn-box','旋转')+btn('module',moving&&selection===addr?'取消':'移位'):'';
   el.innerHTML=frame(box.name,'<span id="bin-used"></span>'+btn('sort','整理')+controls)+
    '<div id="bin-grid" class="crate-grid" role="group" aria-label="'+box.name+' '+box.w+' 列 '+box.h+' 行" data-bin="'+open+'" style="--cols:'+box.w+';--rows:'+box.h+'">'+
     cells.map((v,i)=>'<button type="button" class="hold-cell crate-piece" style="--x:'+i%box.w+';--y:'+Math.floor(i/box.w)+'" data-slot="'+open+':'+i+'"></button>').join('')+'</div>'+
    (open==='galley'?'<div id="galley-note"><strong></strong><span></span></div>':
     open==='pantry'?'<div class="hold-hint pantry-link"><span>食物箱里的货物不会下锅</span>'+btn('galley','烹饪材料箱 ›')+'</div>':
     '<p class="hold-hint">'+box.w+'×'+box.h+' 格 · '+box.hint+'</p>');
  }
  if(open==='galley')galleyInfo();
  if(open==='pantry')stamp(el.querySelector('[data-do="galley"]'),'烹饪材料箱 '+C.used(c.bin('galley'))+'/'+C.boxes.galley.size+' ›');
  const bin=$('bin-grid');
  stamp($('bin-used'),C.used(cells)+' / '+box.size+' 格');
  cells.forEach((cell,i)=>{
   const b=bin.children[i],id=cell?.id,owner=c.owner(i,open),token=[id,cell?.value,cell?.rot].join('|');
   b.hidden=owner>=0&&owner!==i;
   if(b.hidden){b.textContent='';b.draggable=false;delete b.dataset.draw;delete b.dataset.item;delete b.dataset.kind;delete b.dataset.tag;return;}
   if(b.dataset.draw!==token){
    b.dataset.draw=token;b.draggable=false;b.dataset.item=id||'';
    b.dataset.kind=cell?'stack':'empty';
    const {w,h}=cell?C.span(cell):{w:1,h:1};
    b.style.setProperty('--w',w);b.style.setProperty('--h',h);
    b.classList.toggle('compact',w<2||h<2);
    b.dataset.tag=G.get(id)?.tag||'';
    const label=cell?title(id)+(cell.value?' · '+G.contents(G.get(id),cell.value):'')+' · '+G.tags[b.dataset.tag]+' · '+size(cell)+' 格':'空格，第 '+(Math.floor(i/box.w)+1)+' 行第 '+(i%box.w+1)+' 列';
    const value=cell&&G.get(id).foodValue,portions=value&&open==='galley'&&!cell.value?value+'份':'';
    b.title=label+(value?' · 食物值 '+value+'，每锅可做 '+(value*C.perMeal(id))+' 份熟食':'');
    b.setAttribute('aria-label',b.title);
    const tag=cell?.value||portions;
    b.innerHTML=cell?icon(id)+'<span>'+title(id)+'</span>'+(tag?'<b>'+tag+'</b>':''):'<i></i>';
   }
   b.setAttribute('aria-pressed',String(b.dataset.slot===selection));
  });
 }
 function doMove(from,to,flip=turn){
  const a=c.location(from),b=c.location(to),merge=a?.value&&a!==b&&a.id===b?.id;
  const ok=c.move(from,to,undefined,flip);
  let result=a?.id?title(a.id)+'已移动':'箱子位置已调整';
  if(ok&&merge){
   const rest=c.location(from)?.value,g=G.get(a.id);
   result=title(a.id)+'已合并至 '+G.contents(g,c.location(to).value)+(rest?'，原位剩 '+rest+g.unit:'');
  }
  if(ok){
   crafting=false;
   if(a.box)open=a.box;
   else if(to.startsWith('main:'))open=C.binFor(a.id)||open;
   const [key,i]=to.split(':');to=key+':'+c.owner(Number(i),key);
   select(to);
  }
  respond(ok,result);
 }
 function rotate(addr){
  const a=c.location(addr);if(!a)return;
  const {w,h}=C.span(a);
  if(w===h){message('该物品为正方形，无需旋转。');return;}
  if(!c.rotate(addr)){
   if(selection!==addr)select(addr);
   turn=!turn;moving=true;armed=false;clearPreview();
   const cell=turn?DeckStowage.turn(a):a;
   message('选择 '+size(cell)+' 格连续空位放下'+title(stackKey(a))+'。');
   render(true);return;
  }
  respond(true,title(stackKey(a))+'已旋转，占 '+size(c.location(addr))+' 格');
 }
 function tap(addr){
  const a=c.location(addr),b=target(),key=a?.box;
  if(selection&&identity!==stackKey(b)){select();message('库存已变化，请重新选择',true);render(true);return;}
  if(moving&&b&&addr!==selection){doMove(selection,addr);return;}
  if(key){reveal(key);message(C.boxes[key].hint+' · 箱内按实际尺寸摆放，可旋转');}
  else if(!crafting&&b?.id&&addr!==selection&&a?.id===b.id&&a.value&&a.value<G.get(a.id).capacity){
   doMove(selection,addr);return;
  }else if(a?.id){
   crafting=false;
   if(addr.startsWith('main:'))open=C.binFor(a.id)||open;
   select(addr);message(a.value?'点空格取消选择。点同类补给合并，多出的留在原位。':'点空格取消选择。拖动或点「移位」调整位置。');
  }else{select();message();}
  render(true);
  if(a&&(addr.startsWith('main:')||G.get(a.id)?.foodValue))inspect();
 }
 const gesture=DeckItemDrag.attach(panel,{
  source(e){
   const handle=e.target.closest('[data-slot]'),from=handle?.dataset.slot,cell=c.location(from);
   if(!cell||!drawer.hidden)return;
   return {handle,from,cell,flip:from===selection&&turn};
  },
  start(){clearPreview();moving=armed=turn=false;},
  locate(d,node){
   const button=node.closest('[data-slot]');if(!button)return;
   const addr=button.dataset.slot,[key,slot]=addr.split(':'),cell=c.location(addr);
   const surface=key==='main'?grid:$('bin-grid'),dims=DeckStowage.grid(key);
   const point=DeckItemDrag.square(surface,dims,d);if(!point)return;
   if(cell?.box&&d.cell.id&&d.from.split(':')[0]!==cell.box){
    return {box:cell.box,valid:c.previewTransfer(d.from,cell.box),area:point.area(Number(slot),C.span(cell))};
   }
   const over=cell&&cell!==d.cell;
   const index=over?Number(slot):point.at,to=key+':'+index;
   const rect=over&&cell.id===d.cell.id&&cell.value?C.span(cell):C.span(DeckItemDrag.shape(d));
   return {to,valid:index>=0&&c.preview(d.from,to,undefined,d.flip),area:point.area(index<0?point.hit:index,rect)};
  },
  drop(d,spot){
   if(!spot)return;
   if(c.location(d.from)!==d.cell){message('库存已变化，请重新选择',true);return;}
   if(spot.box){
    const ok=c.transfer(d.from,undefined,spot.box);
    if(ok)reveal(spot.box,d.cell.id);
    respond(ok,'已装入'+title(spot.box));
   }else if(spot.to!==d.from||d.flip)doMove(d.from,spot.to,d.flip);
  }
 });
 // The explicit “移位” action also works without dragging.
 panel.addEventListener('pointermove',e=>{
  if(gesture.current())return;
  const addr=e.target.closest('[data-slot]')?.dataset.slot,a=target();
  if(!addr||e.pointerType!=='mouse'||!moving||!a||addr===selection){clearPreview();return;}
  const [key,num]=addr.split(':'),i=Number(num),token=[selection,addr,turn,c.revision].join('/');
  if(hover===token)return;
  hover=token;
  const {w:cols,h:rows}=DeckStowage.grid(key),{w,h}=C.span(turn?DeckStowage.turn(a):a);
  preview.classList.toggle('blocked',!c.preview(selection,addr,undefined,turn));
  const surface=key==='main'?grid:$('bin-grid');
  if(preview.parentNode!==surface)surface.append(preview);
  Object.assign(preview.style,{left:i%cols/cols*100+'%',top:Math.floor(i/cols)/rows*100+'%',
   width:Math.min(w,cols-i%cols)*100/cols+'%',height:Math.min(h,rows-Math.floor(i/cols))*100/rows+'%'});
  preview.hidden=false;
 });
 panel.addEventListener('pointerleave',clearPreview);
 panel.addEventListener('keydown',e=>{
  if(e.target.matches('input,select')||e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.code==='KeyR'&&!e.repeat&&target()&&!crafting&&drawer.hidden){e.preventDefault();rotate(selection);return;}
  const b=e.target.closest('#hold-grid [data-slot]'),v={ArrowRight:1,ArrowLeft:-1,ArrowDown:COLS,ArrowUp:-COLS}[e.key];
  if(!v||!b)return;
  e.preventDefault();
  const i=Number(b.dataset.slot.split(':')[1]),a=c.location(b.dataset.slot),{w,h}=a?C.span(a):{w:1,h:1};
  cursor=i+(v===1?w:v===COLS?h*COLS:v);
  if(cursor<0||cursor>=MAIN||Math.abs(v)===1&&Math.floor(cursor/COLS)!==Math.floor(i/COLS))return;
  grid.children[c.owner(cursor)<0?cursor:c.owner(cursor)].focus();
 });
 function duration(seconds){
  const minutes=Math.ceil(seconds/60);
  return (minutes>=60?Math.floor(minutes/60)+'时':'')+(minutes%60?minutes%60+'分':'');
 }
 function batchOptions(){
  const quick={bait:{at:'tackle',input:{[c.available('raw')?'raw':'food']:1},out:4}};
  return Object.entries({...quick,...C.recipes}).map(([id,r])=>{
   const busy=s.hold.jobs[r.at],job=busy?.id===id?busy:null;
   const have=Object.entries(r.input).every(([k,n])=>c.available(k)>=n);
   const changes=Object.fromEntries(Object.entries(r.input).map(([k,n])=>[k,-n]));
   const space=r.minutes||!have||c.can({...changes,[id]:r.out});
   const error=busy?'占用中':!have?'缺原料':!space?'仓满':'';
   return {id,r,job,error};
  });
 }
 function drawCraft(){
  const el=$('craft-list'),sig=[c.revision,allRecipes].join('/');
  if(el.dataset.sig!==sig){
   const old=el.scrollTop,choices=batchOptions(),available=choices.filter(x=>!x.error);
   const active=choices.filter(x=>x.job),waiting=choices.filter(x=>!x.job&&x.error);
   const rows=[...active,...available,...(allRecipes?waiting:[])];
   stamp(panel.querySelector('[data-list=ready]'),'可制作 '+available.length);
   stamp(panel.querySelector('[data-list=all]'),'全部配方 '+choices.length);
   for(const b of panel.querySelectorAll('[data-list]'))b.setAttribute('aria-pressed',String((b.dataset.list==='all')===allRecipes));
   el.dataset.sig=sig;
   el.innerHTML=rows.map(({id,r,job,error})=>{
    const g=G.get(id),bay=title(r.at)||'船长钓具';
    const ingredients=Object.entries(r.input).map(([key,n])=>
     '<span class="'+(!job&&c.available(key)<n?'short':'')+'">'+title(key)+' '+(job?'×'+n:c.available(key)+'/'+n)+'</span>').join(' · ');
    const quickId=id==='bait'?'id="make-bait"':'';
    const action=job?job.left?'<span data-left></span>':'<button class="hold-gold" data-collect="'+r.at+'">收货</button>':
     '<button class="hold-primary" '+quickId+' data-start="'+id+'" '+(error?'disabled':'')+'>'+(error||'制作')+'</button>';
    return '<article class="craft-recipe'+(job?' active':'')+'" data-product="'+id+'">'+
     icon(id)+'<div><b>'+g.name+' × '+r.out+'</b><small>'+bay+' · '+(r.minutes?duration(r.minutes*60):'即刻')+'</small></div>'+action+
     (job?'<progress max="100" aria-label="'+g.name+'进度"></progress>':'')+
     '<p>'+ingredients+'</p>'+(g.illegal?'<p class="short">完工即有查收风险，收货后请藏入暗格。</p>':'')+
     (id==='bait'?'<p>船长专用。优先用鲜鱼，缺鱼可用熟食。厨师长留用的食材除外。</p>':'')+'</article>';
   }).join('')||'<p class="craft-none">当前没有可制作的配方。点「全部配方」查看原料和仓位需求。</p>';
   el.scrollTop=old;
  }
  for(const row of el.querySelectorAll('.active')){
   const id=row.dataset.product,r=C.recipes[id],j=s.hold.jobs[r.at];
   if(!j)continue;
   row.querySelector('progress').value=100*(1-j.left/(r.minutes*60));
   if(j.left)stamp(row.querySelector('[data-left]'),duration(j.left));
  }
 }
 function produce(id){
  const ok=id==='bait'?c.makeBait():c.start(id);
  const text=id==='bait'?'船长鱼饵 +4，现有 '+s.stock.bait+' 份':title(id)+'已开工，原料已扣除';
  if(ok)$('craft-list').scrollTop=0;
  respond(ok,text);
 }
 function ingredients(){
  const stacks=[];
  for(const key of ['pantry','main'])c.bin(key).forEach((a,i)=>{
   if(!a?.id||!C.boxes.galley.accept(G.get(a.id)))return;
   const item=title(a.id)+(a.value?' · '+G.contents(G.get(a.id),a.value):''),addr=key+':'+i;
   stacks.push('<button data-ingredient="'+addr+'" title="'+(key==='main'?'主仓':'食物箱')+' · '+item+'">'+icon(a.id)+'<span>'+item+'<small>每锅 '+(G.get(a.id).foodValue*C.perMeal(a.id))+' 份熟食</small></span></button>');
  });
  return '<div id="galley-pick"><h3>可放入的食材</h3><p>1 点食物值做 1 份熟食。每锅另用 1 份淡水。</p><div>'+
   (stacks.join('')||'<small>暂无可放入的食材。可去钓鱼、种菜或到集市购买。</small>')+'</div></div>';
 }
 function detail(){
  const a=target(),id=focusId,g=G.get(id),el=$('cargo-selected');
  const sig=[id,a?.value,selection,open,c.revision,moving,turn,armed,s.day,diners()].join('|');
  if(el.dataset.sig===sig)return;
  el.dataset.sig=sig;
  if(!g){
   if(open==='galley'&&!moving){el.innerHTML=ingredients();return;}
   el.innerHTML='<div class="hold-empty">'+icon(open)+'<h3>'+title(open)+'</h3><p>'+(moving?'点主仓空位移动箱子，也可以跟其他物品交换。':open==='secret'?'选择明仓中的私货，点「藏入暗格」。':'点选物品可装箱或取回主货舱。同类补给可以合并。')+'</p></div>';
   return;
  }
  const inside=selection&&!selection.startsWith('main:'),destination=inside?'main':C.binFor(id);
  const action=inside?'取出到主仓':g.illegal?'藏入暗格':'装入'+title(destination);
  const held=selection.startsWith('galley:');
  const reserve=C.boxes.galley.accept(g)&&!held;
  const yieldText=g.foodValue?'食物值 '+g.foodValue+(id==='raw'?' / 尾 · 每锅 2 尾':'')+' → '+(C.perMeal(id)*g.foodValue)+' 份熟食'+
   (g.source==='salvage'?' · 基价 '+g.base+' 金':''):'';
  const unlock=g.coins?'使用 · 取出 '+g.coins+' 金币':g.prizes?(c.count('chestKey')?'开箱 · 消耗 1 把钥匙':'开箱 · 缺少钥匙'):'';
  const use=id==='soap'?'刷洗 · 清洁 +15':id==='kit'||id==='tonic'?'照料病员':'';
  const selected=a?.id===id;
  const where=held?'厨师长留用':g.illegal?(inside?'暗格保护':'明仓 · 查收风险'):G.groups[g.group];
  const supply=G.supplies.includes(id)&&id!=='bait'?H.supplies(id,s.stock,diners(),galleyPlan()):null;
  const estimate=held?'':id==='raw'?'厨师长留用 '+c.reserved('raw')+' 尾':supply?.hours!=null&&supply.count?
   '普通航程约需 '+ports.endurance().normal[id]+' 份，海上停锚可供 '+supply.remaining:supply?.remaining||'';
  el.innerHTML='<div class="hold-info">'+icon(id)+'<div><h3>'+title(id)+'</h3><span class="'+(g.illegal&&!inside?'short':'')+'">'+where+' · 全船 '+c.count(id)+g.unit+'</span></div>'+
   '<button data-do="quotes" title="参考基价，点此翻看已打听的市场消息">'+icon('gold')+g.base+'</button></div>'+
   '<p>'+(yieldText?'<strong class="meal-yield">'+yieldText+'</strong>':'')+(held?'已留给厨师长，取回后可出售。':g.note)+(estimate?' '+estimate+'。':'')+'</p>'+
   (selected?'<div class="hold-item-size"><span>'+G.tags[g.tag]+' · '+size(a)+' 格</span>'+
     (g.capacity?'<strong>余量 '+G.contents(g,a.value)+'</strong>':'')+'</div><div class="hold-stack-actions">'+
     (armed?btn('discard','确认丢弃'+(a.value?' '+a.value+g.unit:'这件物品'),'hold-alert')+btn('cancel','取消'):
      (reserve?btn('reserve','放入烹饪材料箱','hold-primary'):held?btn('reclaim','退回食物箱','hold-primary'):'')+
      (open==='galley'&&(held||reserve)&&!moving?
       (held?btn('transfer','取出到主仓')+btn('move','移位')+(g.w!==g.h?btn('rotate','旋转'):''):'')+btn('ingredients',held?'添加食材':'重新挑选'):
       (unlock?btn('unlock',unlock,'hold-gold'):'')+(destination?btn('transfer',action,reserve?'':'hold-primary'):'')+(use?btn('use',use,'hold-gold'):'')+btn('move',moving?'取消移位':'移位')+(g.w!==g.h?btn('rotate','旋转'):'')+btn('arm','丢弃','danger')))+'</div>':
      '<p class="hold-hint">'+(g.source==='salvage'?'可从战后打捞或宝箱中获得':g.source==='fishing'?'可由船长钓得':g.source==='visitor'?'可向部分商会或黑市客人购买':'暂无库存 · 可在集市进货')+'</p>');
 }
 function drawLog(){
  $('stock-log').innerHTML=s.ledger.map(r=>'<div><span>第 '+r.day+' 日 '+String(r.hour).padStart(2,'0')+' 时</span><b>'+esc(r.why)+'</b><span>'+esc(title(r.key)||'物资')+'</span><em class="'+(r.n<0?'short':'')+'">'+(r.n>0?'+':'')+r.n+'</em></div>').join('')||'<p>还没有收支记录。</p>';
  $('hold-log-tip').textContent=ports.state.customs?.text||'最近 50 笔物资变动。海关查收的货物也会记入船长日志。';
 }
 panel.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const {slot,do:action,list,start,collect,ingredient}=b.dataset;
  if(ingredient){
   const item=c.location(ingredient);
   if(!item?.id||!C.boxes.galley.accept(G.get(item.id)))return respond(false,'');
   select(ingredient);message('点「放入烹饪材料箱」交给厨师长，点空格取消选择。');
   render(true);return;
  }
  if(action==='galley'||action==='ingredients'){
   crafting=false;open='galley';select();
   message('材料箱由厨师长领用。点选食材放入，随时可以取回。');
   render(true);centerSelection();inspect();return;
  }
  if(slot){
   if(moving&&slot===selection&&e.detail){
    const key=slot.split(':')[0],{x,y,cols}=gridPoint(e,key);return tap(key+':'+(y*cols+x));
   }
   return tap(slot);
  }
  if(list){allRecipes=list==='all';$('craft-list').scrollTop=0;render(true);return;}
  if(start)return produce(start);
  if(collect){
   const product=s.hold.jobs[collect]?.id,ok=c.collect(collect);
   if(ok&&G.get(product).illegal)find(product);
   return respond(ok,title(product)+'已入仓'+(G.get(product)?.illegal?'，点「藏入暗格」防止进港时被查收':''));
  }
  if(!action)return;
  if(action==='back'){crafting=false;message();render(true);return;}
  if(action==='quotes'){DeckMarketView.quotes(focusId||'bait',ports,life);return;}
  if(action==='log'){drawLog();drawer.hidden=false;drawer.scrollTop=0;drawer.querySelector('button').focus();return;}
  if(action==='close-log'){drawer.hidden=true;return;}
  if(action==='compact'||action==='sort'){
   const ok=c.compact(action==='compact'?'main':open);if(ok)select();
   return respond(ok,action==='compact'?'主货舱已重新排放，箱内货物不变':'已整理箱子并合并同类补给');
  }
  if(action==='module'){
   if(moving&&selection===gearAddr(open)){moving=turn=false;message();clearPreview();}
   else{select(gearAddr(open));moving=true;message('点主仓目标格放下箱子，按 R 可旋转。');}
   render(true);return;
  }
  if(action==='turn-box')return rotate(gearAddr(open));
  const a=target(),id=a?.id;
  if(!id||id!==identity){select();render(true);message('库存已变化，请重新选择',true);return;}
  if(action==='rotate')return rotate(selection);
  if(action==='move'){moving=!moving;turn=false;clearPreview();message(moving?'点目标格放下。也可与其他物品交换，或合并同类补给。':'');}
  if(action==='arm'){armed=true;moving=turn=false;message('丢弃的货物无法找回。',true);}
  if(action==='cancel'){armed=moving=turn=false;message();}
  if(action==='discard'){
   const ok=c.discard(selection);if(ok)select();
   return respond(ok,'已丢弃所选货物');
  }
  if(action==='unlock'){
   const loot=c.openTreasure(selection,ports.state);
   if(!loot)return respond(false);
   select(loot.placements?.[0].to);
   respond(true,'打开'+title(id)+'，获得 '+(loot.coins?loot.coins+' 金币':loot.items.map(title).join('、')));
   if(loot.items)centerSelection();
   return;
  }
  if(action==='use'){
   const ok=c.use(id,living.routine.state.needs);if(ok)find(id);
   return respond(ok,'已使用 1 份'+title(id));
  }
  if(['transfer','reserve','reclaim'].includes(action)){
   const key=selection.split(':')[0],dest=action==='reserve'?'galley':action==='reclaim'?'pantry':key==='main'?C.binFor(id):'main';
   const old=c.bin(dest),from=selection,ok=c.transfer(from,undefined,dest);
   if(ok){
    const at=c.bin(dest).findIndex((v,i)=>v?.id===id&&G.units(v)!==G.units(old[i]));
    if(dest!=='main'){crafting=false;open=dest;}
    select(dest+':'+at);
   }
   const rest=ok&&c.location(from)?.value;
   return respond(ok,title(id)+'已移至'+(dest==='main'?'主货舱':title(dest))+(rest?'，原位剩 '+rest+G.get(id).unit:''));
  }
  render(true);
 });
 const diners=ports.diners;
 const galleyPlan=()=>sim.crew.some(life.isChef)?c.kitchen():undefined;
 function drawSupplies(){
  const count=diners(),plan=galleyPlan(),range=ports.endurance(),badge=$('cargo-endurance');
  const compact=range.label.replaceAll(' ','').replace('·','\n').replace('本程后','本程后\n');
  stamp(badge,innerWidth<=380?compact:range.label);
  badge.title='查看各航段用量 · '+range.detail;badge.classList.toggle('short',range.low);
  badge.setAttribute('aria-label','查看航程配给，'+range.label);
  for(const row of $('stock-list').rows){
   const k=row.dataset.stock,v=H.supplies(k,s.stock,count,plan);
   const provision=count&&(k==='food'||k==='water');
   const trips=provision?Math.max(0,Math.floor(range.free[k]/range.normal[k])):null;
   row.dataset.level=provision&&v.count?(trips?'ok':'low'):v.level;
   row.title=labels[k]+' · '+(provision?range.detail+' 海上停锚可供 '+v.remaining:k==='raw'?'厨师长留用 '+c.reserved('raw')+' 尾':v.remaining);
   row.classList.toggle('chosen',focusId===k);
   stamp(row.cells[1],v.count);
   stamp(row.cells[2],v.count===0?'用尽':provision?trips?'约 '+trips+' 趟':'不足 1 趟':k==='raw'?'留用 '+c.reserved(k):v.hours!==null?v.hours>=24?(v.hours/24).toFixed(1)+'天':Math.floor(v.hours)+'时':G.get(k).unit);
  }
  stamp($('cleanliness'),'清洁 '+Math.round(s.clean)+'%');
  stamp($('bait-left'),s.stock.bait);
  stamp($('auto-fish'),s.hold.autoFish?'船员垂钓 · 开':'船员垂钓 · 关');
  $('auto-fish').setAttribute('aria-pressed',String(s.hold.autoFish));
 }
 let usedVersion=-1,usedMain=0;
 function filled(){
  if(c.revision!==usedVersion){usedVersion=c.revision;usedMain=C.used(c.bin('main'));}
  return usedMain;
 }
 function render(force=false){
  const space=filled(),risk=c.risk();
  const time='第 '+s.day+' 日  '+String(Math.floor(s.seconds/3600)).padStart(2,'0')+':'+String(Math.floor(s.seconds/60)%60).padStart(2,'0');
  const ship=(DeckShips.byId(motion.state.shipId)?.name||'NEMESIS').toUpperCase();
  stamp($('hold-clock'),innerWidth<=380?time:ship+'   /   '+time);
  const back=$('port-panel').hasAttribute('data-market')&&$('port-panel').open;
  stamp($('hold-time'),back?'交易期间暂停':DeckDemo.paused?'已暂停':!s.scale?'教学期间暂停':'整理时游戏时间继续');
  stamp($('hold-market'),back?'返回集市':ports.canTrade()?'打开集市':'前往集市');
  $('hold-market').hidden=!back&&!ports.state.docked&&!ports.canTrade();
  if(!routes.hidden)drawRoutes();
  const sig=[c.revision,s.day,ports.state.gold,open,focusId,innerWidth<=380,diners(),!!life.provisions.remaining(),Math.round(s.clean),s.hold.autoFish,crafting,allRecipes].join('/');
  if(force||sig!==previous){
   if(!force&&(gesture.current()||panel.querySelector('button:active')))return;
   previous=sig;
   const a=target();
   if(selection&&stackKey(a)!==identity){select();message('库存已变化，请重新选择');}
   stamp($('hold-gold'),ports.state.gold);
   stamp($('hold-cap'),'仓位 '+space+' / '+MAIN);
   stamp($('hold-free'),'空余 '+(MAIN-space)+' 格');
   $('hold-free').dataset.total=ROWS+'×'+COLS+' = '+MAIN;
   const riskBtn=$('hold-risk'),craft=$('hold-craft');
   stamp(riskBtn,risk.exposed?'⚠ 私货 '+risk.exposed+' 件':'暗格 '+C.used(c.bin('secret'))+' / '+C.boxes.secret.size);
   riskBtn.classList.toggle('warning',risk.exposed>0);
   riskBtn.title=risk.exposed?'定位未藏的私货':'打开违禁品箱并查看各港抽检概率';
   const ready=Object.values(s.hold.jobs).filter(j=>!j.left).length;
   stamp(craft,crafting?'收起':ready?'制作 · '+ready+' 可收':'制作');
   craft.setAttribute('aria-expanded',String(crafting));
   drawGrid();drawInterior();markMatches();if(!crafting)detail();drawSupplies();
   if(!drawer.hidden)drawLog();
  }else if(crafting)drawCraft();
  else if(open==='galley')galleyInfo();
 }
 function draw(){
  const used=filled(),risk=c.risk(),ready=Object.values(c.hold.jobs).filter(j=>j.left===0).length;
  const slots=hud.querySelector('span'),badge=hud.lastChild;
  stamp(slots,used+'/'+C.MAIN);
  slots.classList.toggle('low',used===C.MAIN);
  badge.hidden=!risk.exposed&&!ready;
  if(!badge.hidden)stamp(badge,risk.exposed?'!':ready);
  const hint='仓位 '+used+'/'+C.MAIN+' · '+ports.endurance().label+' · '+ready+' 批可收货'+(risk.exposed?' · '+risk.exposed+' 件私货有查收风险':'');
  if(hud.title!==hint){hud.title=hint;hud.setAttribute('aria-label',hint+(risk.exposed?'，定位私货':ready?'，前往收货':'，打开仓库'));}
  const last=ports.state.customs;
  if(previousVisit===null)previousVisit=last?.visit||0;
  if(last&&last.visit!==previousVisit){
   previousVisit=last.visit;
   if(ports.state.docked===last.port){
    report.classList.toggle('inspecting',!!last.checked);
    report.querySelector('b').textContent='海关查验官 · '+DeckTrade.byId[last.port].name;
    report.querySelector('p').textContent=last.checked?last.text.split(' · ').slice(1).join(' · '):last.text;
    report.classList.toggle('seized',!!Object.keys(last.seized).length);
    report.hidden=false;reportUntil=performance.now()+11000;
   }
  }
  if(!report.hidden&&(!ports.state.docked||performance.now()>reportUntil))report.hidden=true;
  if(panel.open)render();
 }
 return {draw,show};
};
