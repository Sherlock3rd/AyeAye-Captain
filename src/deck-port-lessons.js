/* Additional first-voyage prompts follow successful game actions. No guide
 * buys, sells, consumes, orders a refit or moves a stack for the player. */
window.DeckPortLessons=function({fte,ports,portView,shore,life,checkpoint,enabled,busy}){
 const $=id=>document.getElementById(id),find=sel=>document.querySelector(sel);
 const s=fte.state,cargo=life.cargo,panel=portView.panel,hold=$('life-panel');
 const note=document.createElement('aside');
 note.id='port-lesson';note.hidden=true;note.setAttribute('aria-live','polite');
 if(note.showPopover)note.setAttribute('popover','manual');
 const title=document.createElement('b'),line=document.createElement('span'),next=document.createElement('button');
 note.append(title,line,next);document.body.append(note);
 let focus=null,step='',action=null,openedBill=false,waitingForStock=false,frameWidth=0,frameHeight=0;
 const inStory=()=>enabled&&s.stage==='done';
 ports.onFirstReceipt=()=>{
  if(inStory()&&!s.portTrade)s.portTrade='supply';
 };
 cargo.onLastMeal=()=>{
  if(enabled&&!s.restockDone)s.restockDue=true;
 };
 function finishRestock(){
  s.restockDue=false;s.restockDone=true;waitingForStock=false;checkpoint.completeRestock();
 }
 function finishYard(){s.yardDone=true;checkpoint.completeYard();}
 function hide(){
  if(focus?.classList.contains('fte-target'))fte.guide.clear();
  focus=null;step='';action=null;
  if(note.hidden)return;
  if(note.matches('[popover]')&&note.matches(':popover-open'))note.hidePopover();
  note.hidden=true;
 }
 function show(id,label,text,target,button='',fn=null){
  const el=target&&find(target),host=el?.closest('dialog[open]')||document.body;
  if(!el||el.disabled||!el.getClientRects().length)return hide();
  if(step!==id||focus!==el||host!==note.parentElement||frameWidth!==innerWidth||frameHeight!==innerHeight){
   frameWidth=innerWidth;frameHeight=innerHeight;
   hide();step=id;focus=el;note.dataset.step=id;
   host.append(note);
   // The warehouse has a sticky footer. Nearest-edge scrolling can leave
   // the galley link or the selected ingredient underneath it on phones.
   const center=host===hold&&el.id!=='cargo-endurance'||id==='settle';
   if(host!==document.body)el.scrollIntoView({block:center?'center':'nearest',inline:'nearest',behavior:'instant'});
  }
  action=fn;
  if(title.textContent!==label)title.textContent=label;
  if(line.textContent!==text)line.textContent=text;
  if(next.textContent!==button)next.textContent=button;
  next.hidden=!button;
  note.hidden=false;
  if(note.showPopover&&!note.matches(':popover-open'))note.showPopover();
  // Keep the hand, prompt and action separate, even in a short landscape dialog.
  const r=el.getBoundingClientRect();
  const sheet=el.closest('.dialogue-sheet'),ribbon=sheet?.querySelector('.dialogue-ribbon');
  note.classList.toggle('beside',!!sheet&&sheet.getBoundingClientRect().left>innerWidth*.39&&innerWidth>610);
  const h=note.offsetHeight;
  const above=r.top>innerHeight-r.bottom;
  const gap=innerHeight<500?9:Math.max(14,Math.min(68,innerHeight*.08));
  let y=above?r.top-h-gap:r.bottom+gap;
  // The receipt, dialogue (including the actual price), and the ration
  // table are teaching material. Keep their text as well as the tap target clear.
  const guard=ribbon||(id==='range'?$('hold-routes'):id==='receipt'?host:null);
  if(note.classList.contains('beside'))y=innerHeight-h-18;
  else if(guard){
   const area=guard.getBoundingClientRect();
   if(area.top>=h+19&&id!=='range')y=area.top-h-12;
   else if(area.bottom+h+16<=innerHeight&&id!=='receipt')y=area.bottom+8;
   else if(sheet)y=8;
   else if(id==='range')y=innerHeight-h-10;
  }
  if(id==='part'&&r.top>h+105)y=innerHeight<650?12:Math.max(10,panel.getBoundingClientRect().top+42);
  note.style.top=Math.max(6,Math.min(innerHeight-h-6,y))+'px';
  fte.guide.point([target]);
 }
 next.onclick=()=>{if(action){action();hide();}};
 function warehouse(){
  s.portTrade='hold';
  if(panel.open)panel.close();
 }
 const storeButton=()=>ports.state.docked?'#shore-warehouse':
  $('warehouse-open').getClientRects().length?'#warehouse-open':'#hold-hud';
 function commerce(){
  const phase=s.portTrade;
  if($('expedition-board').open)
   return show('receipt','委托已交付','报酬到账了。先去集市补齐下一程的粮水。','#survey-close');
  if(hold.open)return ['selling','trading'].includes(phase)?warehouseLesson():hide();
  if(panel.open&&portView.tab==='board'&&!portView.service)
   return show('leave','吉布斯','船长，先到集市一键补给。想再赚点钱，咱们还能摆个摊。','#port-choice-leave');
  if(panel.open&&portView.tab!=='market')return hide();
  if(panel.open&&portView.service){
   if(phase==='trading')return hide();
   s.portTrade='selling';
   const acknowledge=()=>{s.portTrade='trading';};
   if(find('#cart-confirm:enabled'))
    return show('settle','摆摊 · 核对清单','看清本单收付再决定是否成交。收摊后，咱们去看看仓库。','#cart-confirm','知道了',acknowledge);
   if(find('#trade-inventory:not([hidden])')){
    const first=find('#ship-stacks [data-stack]');
    return first?
     show('wares','摆摊 · 挑船货','这里都是客人想买的货。点一件放上桌，确认成交前都能撤回。','#ship-stacks [data-stack]','知道了',acknowledge):
     show('no-order','摆摊 · 挑船货','这位客人没看中船上的货，可以换一位，也可以收摊去仓库。','#trade-inventory-close','知道了',acknowledge);
   }
   return show('sell','摆摊 · 挑船货','想多赚一点，就挑客人愿意收的货。也可以直接收摊去仓库。','#sell-list','知道了',acknowledge);
  }
  if(['selling','trading'].includes(phase)){
   if(panel.open)return show('back','摆摊 · 收摊','准备好就离开集市，看看船上的仓库。','#port-choice-leave');
   warehouse();return hide();
  }
  if(panel.open){
   if(portView.confirming){
    openedBill=true;
    return find('#port-choice-confirm')?
     show('bill','一键补给','核对数量和总价，确认才会扣金币。也可以暂不补给。','#port-choice-confirm'):
     show('no-bill','一键补给','这次不用结账。先返回，还能摆摊赚点钱。','#port-choice-cancel');
   }
   if(openedBill){openedBill=false;s.portTrade='stall';}
   if(s.portTrade==='supply')return show('supply','集市 · 一键补给','先看补给清单。这里只补缺少的那部分。','#port-choice-refill');
   return show('stall','集市 · 摆摊','想再赚点钱，就摆摊卖掉多余的货。记得给下趟航程留足粮水。','#port-choice-service','先看仓库',warehouse);
  }
  if(phase==='stall'||openedBill){openedBill=false;warehouse();return hide();}
  if(shore.state.actors[6]?.moving||shore.state.recalling)return hide();
  if($('shore-go-market').hidden)return show('center','吉布斯','点一下居中，找找补给集市的招牌。','#shore-camera');
  return show('market','吉布斯','去补给集市，先把下一程要用的物资备齐。','#shore-go-market');
 }
 function warehouseLesson(){
  if(!hold.open)return panel.open?hide():
   show('warehouse','吉布斯','出航前先看看仓库。下一程够不够吃，一眼就能看明白。',storeButton());
  const done=()=>{s.portTrade='done';};
  if(!s.rangeRead){
   if(!$('hold-routes').hidden)
    return show('range','仓库 · 航程配给','这里按航线列出熟食和淡水的缺口。再点一下收起。','#cargo-endurance');
   return show('stores','仓库 · 航程配给','点这里，看看下一程要带多少熟食和淡水。','#cargo-endurance');
  }
  if(find('#bin-grid[data-bin="galley"]')){done();return hide();}
  if(!s.pantryRead||!find('#bin-grid[data-bin="pantry"]'))
   return show('pantry','仓库 · 分类存放','主货舱装着不同用途的箱子。点食物箱，看看里面存了什么。','#hold-grid [data-item="pantry"]');
  return show('boxes','仓库 · 食材分开存','食物箱用来存货。只有放进烹饪材料箱的食材，厨师长才会拿去做饭。','#hold-open [data-do="galley"]','知道了',done);
 }
 function restock(){
  if(!hold.open)return show('empty','吉布斯','船长，最后一锅做好了。仓库里还有什么，给厨师长送点去吧。',storeButton());
  const pick=find('#galley-pick');
  if(pick){
   const options=Array.from(pick.querySelectorAll('[data-ingredient]'));
   if(!options.length)return show('out','烹饪材料箱','没有可用的食材了。钓鱼、种菜或去集市买些回来，再放进这里。','#warehouse-close','知道了',()=>{waitingForStock=true;});
   const choice=options.find(el=>{
    const id=cargo.location(el.dataset.ingredient)?.id;
    return id&&cargo.count(id)>=DeckCargo.perMeal(id);
   })||options[0];
   return show('choose','烹饪材料箱','选一种交给厨师长。每锅还要用一份淡水。','#galley-pick [data-ingredient="'+choice.dataset.ingredient+'"]');
  }
  if(find('#cargo-selected [data-do="reserve"]'))
   return show('reserve','烹饪材料箱','点这里放入食材。厨师长备餐时会从箱里取用。','#cargo-selected [data-do="reserve"]');
  if(find('#bin-grid[data-bin="galley"]')&&find('#cargo-selected [data-do="ingredients"]'))
   return show('more','烹饪材料箱','鲜鱼要两尾才够一锅。再放一尾，或换一种食材。','#cargo-selected [data-do="ingredients"]');
  if(find('#hold-open [data-do="galley"]'))
   return show('kitchen','仓库 · 添加食材','单放在食物箱里不会下锅。打开烹饪材料箱。','#hold-open [data-do="galley"]');
  const box=find('#hold-grid [data-item="galley"]')?'galley':'pantry';
  return show('kitchen-box','仓库 · 添加食材',box==='galley'?'打开烹饪材料箱，给厨师长挑些食材。':'打开食物箱，找到烹饪材料箱入口。','#hold-grid [data-item="'+box+'"]');
 }
 function yard(){
  if(!panel.open)return show('yard','吉布斯','船长，这座岛上有船厂！去看看能怎么改船。维修、涂装也在这儿。','#shipyard-open','知道了',finishYard);
  if(portView.tab!=='yard'||portView.confirming||portView.service==='paint')return hide();
  if(!portView.service)return show('refit','船厂 · 造船师','点「船只改造」，看看船上哪些部位能升级。','#port-choice-service','知道了',finishYard);
  return show('part','船厂 · 选择部位','选个部位，看看提升和花费。确认改造才会消耗金币或材料。','[data-refit-key="hull"]','知道了',finishYard);
 }
 document.addEventListener('click',e=>{
  if(!inStory())return;
  if(step==='range'&&e.target.closest('#cargo-endurance')&&$('hold-routes').hidden)s.rangeRead=true;
  if(step==='pantry'&&e.target.closest('[data-item="pantry"]')&&find('#bin-grid[data-bin="pantry"]'))s.pantryRead=true;
  if(step==='part'&&e.target.closest('[data-refit-key]'))finishYard();
  if(step==='stall'&&e.target.closest('#port-choice-leave'))warehouse();
  if(step==='settle'&&e.target.closest('#cart-confirm'))s.portTrade='trading';
 });
 function draw(){
  if(!inStory()||(!s.restockDue&&(!s.portTrade||s.portTrade==='done')&&(s.yardDone||!ports.shipyard())))return hide();
  if(DeckLoading.opening||busy()||!$('debug').hidden||
    find('dialog[open]:not(#life-panel,#port-panel,#expedition-board)'))return hide();
  if(s.restockDue&&!s.restockDone&&cargo.kitchen().batches>0)finishRestock();
  const trading=s.portTrade&&s.portTrade!=='done';
  if(trading&&ports.state.docked==='b'&&!shore.state.recalling){
   if(s.portTrade==='hold')return warehouseLesson();
   return commerce();
  }
  if($('expedition-board').open||shore.state.recalling)return hide();
  if(!s.yardDone&&!hold.open&&ports.shipyard())return yard();
  if(panel.open)return hide();
  if(s.restockDue&&!s.restockDone){
   if(waitingForStock){
    if(!['main','pantry'].some(key=>cargo.bin(key).some(a=>a?.id&&DeckCargo.boxes.galley.accept(DeckGoods.get(a.id)))))return hide();
    waitingForStock=false;
   }
   return restock();
  }
  hide();
 }
 return {draw,get step(){return step}};
};
