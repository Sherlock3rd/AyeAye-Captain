/* Surface HUD and manifest. It only issues commands, never pays rewards. */
window.DeckSalvageView=function({salvage:S,motion,life,journal,dive,scene,camera,world,cutter,flash,paused,clear,overview}){

 const A=DeckSalvage,C=life.cargo,s=motion.state,G=DeckGoods,Grid=DeckStowage;
 const $=id=>document.getElementById(id),sea=DeckSalvageSea(scene,camera,motion,S,world,cutter);
 const image=id=>DeckCargoArt.icon(id,'sal-art');
 const esc=str=>String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const make=(tag,id)=>{const el=document.createElement(tag);el.id=id;el.hidden=true;document.body.append(el);return el;};
 const hud=make('button','salvage-open'),pins=make('div','salvage-pins'),jump=make('button','salvage-log');
 $('journal-pages').after(jump);
 const panel=make('dialog','salvage-panel');panel.hidden=false;
 panel.setAttribute('aria-label','战后打捞');
 panel.innerHTML=`<div class="sal-head"><div>${image('hudWreck')}<b>战后打捞</b></div>
  <button data-act="list" id="salvage-index"></button><button data-act="close" id="salvage-close" aria-label="关闭打捞清单">×</button></div>
  <section id="salvage-body"></section><div id="salvage-foot"></div>`;
 const body=$('salvage-body'),foot=$('salvage-foot'),index=$('salvage-index');
 let ver=-1,records=[],live=[],found=[],until=0,hudFocus=null,sel=null,tab='surface',choices=[],view='goods';
 let msg='',receipt=null,signature='',beforeCompact=null,fromLog=false;
 const occupied=()=>!!(S.ticket||S.arrival);
 const distance=r=>A.dist(s,r);
 const left=r=>A.remaining(r).length;
 const nearest=rs=>rs.slice().sort((a,b)=>distance(a)-distance(b));
 const near=r=>distance(r)<=A.limit(tab);
 const label=r=>DeckMotion.nauticalMiles(distance(r)).toFixed(3)+' 海里';
 const direction=r=>['北','东北','东','东南','南','西南','西','西北'][Math.round(DeckJournal.bearing(s,A.position(r))/45)%8];
 const where=r=>direction(r)+' · '+label(r);
 const itemName=q=>G.get(q.id).name;
 const itemInfo=q=>itemName(q)+' × '+A.unit(q);
 const source=r=>r.result==='captured'?'俘获漂货':r.flotsam?'海怪漂货':'残骸';
 const textList=r=>left(r)?'海面 '+A.remaining(r,'surface').length+(r.flotsam?'　'+source(r):'　舱内 '+A.remaining(r,'cabin').length):'已搜清';
 const check=(r,t)=>A.remaining(r,t).map(q=>q.slot);
 function sync(){
  if(ver===S.version)return;
  records=S.list();ver=S.version;live=records.filter(left);
  jump.hidden=!records.length;
  if(records.length)jump.innerHTML=image('hudWreck')+' 战后打捞　'+live.length+' 处有货 / '+records.length+' 处　›';
 }
 function close(){
  if(panel.open)panel.close();
  clear();signature='';
 }
 function choose(r,t){
  sel=r;view='goods';msg='';receipt=null;
  tab=t||(!A.remaining(r,'surface').length&&left(r)?'cabin':'surface');
  choices=check(r,'surface');
  body.scrollTop=0;
 }
 function open(r,asList=false,log=false){
  sync();
  if(!records.length||dive.active()||dive.preparing||S.combat()||!log&&!S.safe())return false;
  if(document.querySelector('dialog[open]:not(#salvage-panel)'))return false;
  fromLog=log;
  choose(S.ticket?.r||S.arrival?.r||r||nearest(live)[0]||records[0],S.ticket?.kind||S.arrival?.kind);
  if(asList&&!occupied())view='list';
  if(S.ticket)choices=S.ticket.items.map(q=>q.slot);
  else if(S.arrival?.slots)choices=S.arrival.slots.slice();
  until=0;clear();render();
  if(!panel.open)panel.showModal();
  return true;
 }
 function event(type,o){
  signature='';
  if(type==='found'){
   sync();found=nearest(o.records);until=s.time+5.8;sea.appear(found);
   return;
  }
  if(type==='received'){
   sync();
   if(panel.open){sel=o.r;view='receipt';receipt=o;body.scrollTop=0;}
   else flash('打捞入仓 · '+o.items.map(itemInfo).join('、'));
  }
  if(type==='fired'){
   overview();
   if(!panel.open)flash('已进入射程，锚枪正在回收漂货。');
  }
  if(type==='arrived'){
   msg='船锚已落定，可以开始作业。';
   if(!panel.open)flash(msg);
  }
  if(type==='cancel'){
   msg=o.why;
   if(!panel.open)flash(msg);
  }
 }
 function button(act,title,style='',off=false){
  return `<button data-act="${act}" class="${style}" ${off?'disabled':''}>${title}</button>`;
 }
 function ship(){
  const disable=occupied()||records.length<2;
  const plate=sel.worldId.split('-')[1];
  return `<div class="sal-title">${button('prev','‹','sal-step',disable)}
   <div><strong>${esc(sel.salvage.name)}</strong><small>${source(sel)} #${plate}　<span id="salvage-range">${where(sel)}</span></small></div>
   ${button('next','›','sal-step',disable)}</div>`;
 }
 function row(q,plan){
  const cabin=q.tier==='cabin',g=G.get(q.id),on=cabin||choices.includes(q.slot);
  const target=plan.places[plan.fit.indexOf(q)];
  const line=q.taken?'已收 · '+A.boxName(q.bin||'main'):target?
    A.boxName(target.key)+(target.merge?' · 并入现有补给':target.rot?' · 旋转放入':' · '+g.w+' × '+g.h+' 格'):
    on?'缺少连续 '+g.w+' × '+g.h+' 格':'暂留海面';
  const dim=q.taken||cabin||occupied();
  const detail=cabin?A.roomNames[q.room]:g.prizes?'可整箱出售，或用 1 把宝箱钥匙开锁':
    g.source==='salvage'&&g.foodValue?'可做 '+g.foodValue+' 份熟食 · 基价 '+g.base+' 金':
    g.source==='salvage'?'可出售 · 参考价 '+g.base+' 金币':g.capacity?'当前 '+C.count(q.id)+' '+g.unit:g.note;
  return `<button class="sal-line ${on&&!q.taken?'on':''} ${q.taken?'done':''}" data-act="pick-${q.slot}"
    ${cabin?'':'aria-pressed="'+(on&&!q.taken)+'"'} ${dim?'disabled':''}>
    <span class="sal-img">${image(q.id)}</span><span class="sal-what"><b>${itemName(q)} <em>${A.unit(q)}</em></b>
    <small>${esc(detail)}</small><small class="${on&&!q.taken&&!target?'sal-warn':'sal-dest'}">${line}</small></span>
    <i>${q.taken?'已收':cabin?'◆':on?'✓':''}</i></button>`;
 }
 const selected=()=>A.remaining(sel,tab).filter(q=>tab==='cabin'||choices.includes(q.slot));
 function notice(text,warn=false){
  return text?`<div class="sal-note ${warn?'sal-warn':''}" role="status">${esc(text)}</div>`:'';
 }
 function goods(){
  const m=sel.salvage,cabin=tab==='cabin',items=selected(),plan=A.quote(C,items);
  const empty=!A.remaining(sel,tab).length,surface=A.remaining(sel,'surface').length,under=A.remaining(sel,'cabin').length;
  const reason=S.reason(sel,tab,choices),cant=reason&&journal.wreckRestriction(sel,tab),miss=plan.miss.length;
  const aim=cabin?null:A.aim(s,sel,choices);
  const action=cabin?'':!reason?'发射锚枪':distance(sel)>aim.origin+aim.range?'驶近并发射':'转向并发射';
  const buttons=sel.flotsam?'<div class="sal-beast">船首锚枪 · 全部漂浮在海面</div>':`<div class="sal-tabs">${[['surface','锚枪打捞',surface],['cabin','水下船舱',under]].map(([t,name,count])=>
   `<button data-act="${t}" aria-pressed="${t===tab}" ${occupied()?'disabled':''}>${name} <b>${count}</b></button>`).join('')}</div>`;
  let content=ship()+buttons+'<div class="sal-items">'+m.slots.filter(q=>q.tier===tab).map(q=>row(q,plan)).join('')+'</div>';
  if(sel.flotsam&&items.some(q=>G.get(q.id).illegal))content+=notice('海妖墨属于违禁品，将放入明仓。进港时可能被查没。',true);
  if(cabin&&!empty)content+=notice(m.slots[2].id==='bell'?'违禁品将放进明仓，进港时可能被查没。':'双人潜入指定舱室，游近箱柜自动搜寻。安全登船才入仓，遇险可再来。',m.slots[2].id==='bell');
  if(!empty&&!occupied()){
   content+=`<div class="sal-space"><span>主仓余 <b>${Grid.MAIN-Grid.used(C.bin('main'))}</b> 格</span>${button('layout','整理主仓　›','sal-link',!S.safe())}</div>`;
  }
  body.innerHTML=content;
  if(S.arrival||S.ticket){
   const work=S.ticket;
   foot.innerHTML=`<div class="sal-progress"><span id="salvage-job"></span><progress max="1" id="salvage-progress" ${work?'value="0"':''}></progress></div>`+
    button('stop',work?'中止打捞':cabin?'取消靠近':'取消','sal-back')+(work||!cabin?button('close','收起','sal-back'):'');
   return;
  }
  if(empty){
   foot.innerHTML=notice(!left(sel)?'这里的所有物品已入仓。':'这一层已搜清，另一层仍有货物。')+
    (left(sel)?button(cabin?'surface':'cabin',cabin?'查看海面漂货':'查看水下船舱','sal-main'):button('list','查看打捞记录','sal-main'));
   return;
  }
  const ready=cabin&&dive.wreckReady(),off=!!(cant||!items.length||miss||!S.safe()||paused()||!reason&&ready);
  let hint=msg||(!S.safe()?reason:paused()?'请先恢复游戏':cant||(!items.length?'至少选一件漂货':miss?'有 '+miss+' 件装不下，需腾出连续仓格。':reason?
   (cabin?(near(sel)?'下潜前请下锚停稳。':'潜水需要靠近到 0.036 海里内。'):(reason==='射线受阻'?'钩索前方有礁石，绕开后自动发射。':'船首 '+(2*aim.half)+'° 扇区 · 0.045 海里 · 对准后自动发射')):
   ready||(cabin?'已下锚 · 可整备下潜':'已对准 · 船首 '+(2*aim.half)+'° 扇区 · 射程 0.045 海里')));
  const primary=cabin?(reason?(near(sel)?'收帆下锚':'驶近并下锚'):'下潜整备'):
   action+' · '+items.length+' 件'+(reason?'':' · '+(2+items.length)+' 秒');
  foot.innerHTML=notice(hint,!!(miss||cant||ready))+(miss&&plan.fit.length?button('fit','只选能装的 '+plan.fit.length+' 件','sal-back'):'')+
    button(reason?'steer':cabin?'dive':'hoist',primary,'sal-main',off);
 }
 function layout(){
  const base=C.bin('main'),preview=C.previewCompact(),plan=preview&&A.quote(C,selected(),preview.bins);
  beforeCompact=C.revision;
  const chart=(bin,name)=>{
   const map=Grid.layout(bin);
   return `<div class="sal-map"><small>${name} · 空 ${Grid.MAIN-Grid.used(bin)} 格</small><div>${Array.from(map,v=>'<i class="'+(!v?'':bin[v-1].box?'box':'used')+'"></i>').join('')}</div></div>`;
  };
  body.innerHTML='<h3>整理主仓</h3><div class="sal-maps">'+chart(base,'当前')+(preview?chart(preview.bins.main,'整理后'):'')+'</div>'+
   notice('仅重排主仓、合并同类补给。箱内物品与总量不变，取消打捞不会撤销整理。');
  foot.innerHTML=notice(!preview?'无法重新摆放，保留原状。':plan.miss.length?'整理后仍有 '+plan.miss.length+' 件放不下。':'整理后，所选物品都能装下。',!plan||plan.miss.length)+
    '<div class="sal-actions">'+button('back','返回','sal-back')+button('compact','确认整理','sal-main',!preview)+'</div>';
 }
 function render(){
  if(!sel)return;
  const last=document.activeElement?.dataset?.act;
  panel.classList.toggle('sal-firing',(S.ticket||S.arrival)?.kind==='surface');
  panel.classList.toggle('sal-aim',view==='goods'&&tab==='surface'&&!occupied()&&!!A.remaining(sel,'surface').length);
  index.textContent='打捞点 '+(records.indexOf(sel)+1)+' / '+records.length+' ▾';index.disabled=occupied()||view==='list';
  if(view==='list'){
   body.innerHTML='<h3>打捞记录</h3>'+nearest(records).map(r=>`<button data-act="ship-${records.indexOf(r)}" class="sal-ship">
     ${image(left(r)?'hudWreck':'hudLog')}<span><b>${esc(r.salvage.name)}</b><small>${where(r)}　${textList(r)}</small></span>›</button>`).join('');
   foot.innerHTML=button('back','返回清单','sal-back');
  }else if(view==='layout')layout();
  else if(view==='receipt'){
   body.innerHTML=ship()+'<h3>打捞入仓</h3>'+receipt.items.map((q,i)=>
    `<div class="sal-reward">${image(q.id)} ${itemInfo(q)} <small>${A.boxName(receipt.places[i].key)} · 现有 ${C.count(q.id)} ${G.get(q.id).unit}</small></div>`).join('')+
    notice('剩余　'+textList(sel));
   const back=receipt.kind==='surface'&&!s.anchored?button('close','返回航行','sal-back'):
    button('resume',S.previous?'继续前往'+esc(S.previous.name):'起锚 · 半帆航行','sal-back');
   foot.innerHTML=button('more','继续搜寻','sal-main')+back;
  }else goods();
  if(last)panel.querySelector('[data-act="'+last+'"]')?.focus({preventScroll:true});
  signature=stamp();progress();
 }
 function stamp(){
  return [S.version,C.revision,!!S.ticket,!!S.arrival,S.safe(),paused(),near(sel),distance(sel)>A.gunOrigin(s)+A.gunRange,S.reason(sel,tab,choices),
   journal.wreckRestriction(sel,tab),tab==='cabin'?dive.wreckReady():''].join('|');
 }
 function progress(){
  const range=$('salvage-range');
  if(range&&range.textContent!==where(sel))range.textContent=where(sel);
  const job=$('salvage-job'),work=S.ticket;
  if(!job)return;
  if(work){
   job.textContent=(work.time<.5?'锚枪瞄准':work.time<1.3?'发射抓锚':work.time<1.65?'已挂住漂货':'绞盘回收')+' · '+Math.ceil(work.duration-work.time)+' 秒';
   $('salvage-progress').value=work.time/work.duration;
  }else if(S.arrival&&tab==='surface'){
   const a=A.aim(s,sel,choices),target=journal.state.target;
   const phase=s.anchored?'正在起锚':target?.clearCourse!=null?'拉开距离':
    distance(sel)>a.origin+a.range?'驶向漂货':'转船瞄准';
   job.textContent=phase+' · '+label(sel);
  }else if(S.arrival)job.textContent=near(sel)?'正在收帆下锚 · '+s.speed.toFixed(1)+' 节':'正在靠近 · '+label(sel);
 }
 function act(id){
  if(id==='close'){close();return;}
  if(id==='stop'){S.cancel('已中止，未取走的货物仍在原处。');render();return;}
  if(occupied())return;
  msg='';
  const i=records.indexOf(sel);
  if(id==='list')view='list';
  else if(id.startsWith('ship-'))choose(records[Number(id.slice(5))]);
  else if(id==='next'||id==='prev')choose(records[(i+(id==='next'?1:-1)+records.length)%records.length]);
  else if(id==='surface'||id==='cabin'){tab=id;view='goods';}
  else if(id.startsWith('pick-')){
   const k=Number(id.slice(5));
   choices=choices.includes(k)?choices.filter(v=>v!==k):choices.concat(k);
  }else if(id==='fit')choices=A.quote(C,selected()).fit.map(q=>q.slot);
  else if(id==='layout')view='layout';
  else if(id==='compact'){
   if(beforeCompact===C.revision&&S.safe())msg=C.compact()?'主仓已整理，已重新试装。':C.reason;
   else msg='仓储已经变化，请重新预览。';
   view='goods';
  }else if(id==='back')view='goods';
  else if(id==='more'){if(!left(sel)){view='list';}else choose(sel);}
  else if(id==='resume'){
   if(!S.resume())flash('请通过海图重新指定航向。');
   close();return;
  }else if(id==='steer'){
   if(!S.steer(sel,tab,tab==='surface'?choices:undefined))msg=journal.wreckRestriction(sel,tab)||
    (tab==='surface'?'无法发射，请检查距离与仓位。':'无法靠近，请手动驶近并下锚。');
   else if(tab==='surface')overview();
  }else if(id==='hoist'){
   if(!S.hoist(sel,choices))msg='暂时无法发射，请检查射程和仓位。';
   else overview();
  }else if(id==='dive'){
   const site=S.diveSite(sel);
   if(site&&!S.reason(sel,'cabin')&&!dive.wreckReady()){
    close();
    if(dive.launchWreck(site))return;
    open(sel);tab='cabin';msg='下潜暂不可用，请检查同伴和装备。';
   }
  }
  if(!id.startsWith('pick-'))body.scrollTop=0;
  render();
 }
 // Require a complete gesture within a single control. A scroll, a second
 // finger, a lost pointer, or a re-render during a press invalidates it.
 function bind(el,handle){
  let press=null,previous=null;
  el.addEventListener('pointerdown',e=>{
   const b=e.target.closest('button');
   press=e.isPrimary&&b&&!b.disabled?{b,id:e.pointerId,x:e.clientX,y:e.clientY}:null;

  });
  el.addEventListener('pointermove',e=>{
   if(press&&(!press.b.contains(document.elementFromPoint(e.clientX,e.clientY))||Math.hypot(e.clientX-press.x,e.clientY-press.y)>14))press=null;
  });
  el.addEventListener('pointercancel',()=>press=null);
  el.addEventListener('pointerup',e=>{
   if(press?.id!==e.pointerId||!press.b.contains(document.elementFromPoint(e.clientX,e.clientY)))press=null;
   if(press)press.up=true;
  });
  el.addEventListener('click',e=>{
   e.stopPropagation();
   const b=e.target.closest('button'),ok=press?.b===b&&press?.up;
   press=null;
   // Mobile browsers can count two taps on different actions as a
   // double click when the primary button stayed in the same place.
   if(!b||b.disabled||e.detail>1&&b===previous||e.detail&&!ok)return;
   previous=b;
   handle(b);
  });
 }
 bind(panel,b=>act(b.dataset.act));
 panel.oncancel=e=>{e.preventDefault();close();};
 bind(jump,()=>{$('journal-panel').close();open(null,true,true);});
 bind(hud,()=>open(hudFocus));
 bind(pins,b=>open(b.record,b.multiple));
 function markers(points,w,h){
  const groups=[];
  for(const point of points){
   if(point.x<30||point.x>w-30||point.y<94||point.y>h-78)continue;
   const other=groups.find(g=>Math.abs(point.x-g.x)<76&&Math.abs(point.y-g.y)<58);
   if(other){other.count++;continue;}
   groups.push({...point,count:1});
  }
  for(let i=0;i<groups.length;i++){
   const g=groups[i],b=pins.children[i]||document.createElement('button');
   if(!b.parentNode)pins.append(b);
   b.record=g.r;b.multiple=g.count>1;
   const tag=[g.r.worldId,g.n,g.count].join('-');
   if(tag!==b.dataset.tag){
    b.dataset.tag=tag;b.className=g.n?'':'submerged';
    b.innerHTML=image(g.n?'main':'tank')+(b.multiple?g.count+' 处':g.n||'潜');
    b.setAttribute('aria-label','查看'+g.r.salvage.name+(g.r.flotsam?'漂货':'残骸'));
   }
   b.style.transform='translate3d('+Math.round(g.x-31)+'px,'+Math.round(g.y-57)+'px,0)';
  }
  while(pins.children.length>groups.length)pins.lastElementChild.remove();
 }
 function draw(mode,w,h){
  sync();
  if(panel.open){
   if(S.combat()||dive.active()||dive.preparing||!fromLog&&!S.safe()||!records.includes(sel))close();
   else if(stamp()!==signature)render();else progress();
  }
  const sailing=S.safe()&&!dive.active()&&!dive.preparing;
  const show=!!live.length&&sailing;
  S.aimPreview=!S.ticket&&show&&mode==='ship'?
   S.arrival?.kind==='surface'?{r:S.arrival.r,slots:S.arrival.slots}:
   panel.open&&view==='goods'&&tab==='surface'&&choices.length&&A.remaining(sel,'surface').length?{r:sel,slots:choices}:null:null;
  if(S.aimPreview&&panel.open&&!S.arrival){
   const rect=panel.getBoundingClientRect();
   S.aimPreview.panel={left:rect.left,top:rect.top};
  }
  const points=sea.draw(live,sailing&&mode==='ship',w,h);
  const active=show&&!document.querySelector('dialog[open]');
  pins.hidden=!active||!points.length;
  if(!pins.hidden)markers(points,w,h);
  hud.hidden=!active;
  if(!active)return;
  const fresh=until>s.time?found.filter(left):[];
  const job=S.ticket||S.arrival;
  hudFocus=job?.r||fresh[0]||nearest(live)[0];
  hud.hidden=!job&&!fresh.length&&distance(hudFocus)>1600;
  if(hud.hidden)return;
  const title=job?(S.arrival?.kind==='surface'?'自动瞄准':S.arrival?'正在靠近':'打捞中')+' · 查看':
   fresh.length?(fresh.length===1?'发现'+source(fresh[0])+' · 查看':'发现 '+fresh.length+' 处战利品 · 查看'):
   A.remaining(hudFocus,'surface').length&&!S.reason(hudFocus)?'战后打捞 · 已对准':'战后打捞 · '+live.length+' 处';
  if(hud.dataset.title!==title){
   hud.dataset.title=title;hud.classList.toggle('fresh',!!fresh.length);
   hud.innerHTML=image('hudWreck')+'<span>'+title+'</span><b>›</b>';
  }
 }
 return {draw,event,open,close,framing:sea.framing,angle:sea.angle};
};
