/* Both counters use the same six original pixel emblems and price book. */
window.DeckDiveGearView=(()=>{
'use strict';
const G=DeckDiveGear;
const inks={
 tank:'<path fill="#774031" d="M12 3h8v5h3v20H9V8h3z"/><path fill="#429a9b" d="M11 9h10v17H11z"/><path fill="#97e8d4" d="M12 10h3v15h-3z"/><path fill="#efa352" d="M10 9h12v3H10zm0 12h12v3H10zm4-16h4v4h-4z"/><path fill="#ffde90" d="M10 2h12v3H10zm0 7h6v2h-6zm0 12h6v2h-6z"/>',
 valve:'<path fill="#9e6535" d="M13 3h6v6h-6zM4 22h24v6H4z"/><circle fill="#e89945" cx="16" cy="15" r="11"/><circle fill="#ffe098" cx="16" cy="14" r="9"/><circle fill="#224457" cx="16" cy="14" r="7"/><path fill="#93e6de" d="M11 10h2v3h-2zm4-2h2v3h-2zm4 2h2v3h-2z"/><path fill="#ff7552" d="M14 17l7-6-4 7z"/><path fill="#fdd676" d="M9 2h14v3H9zM4 23h3v4H4zm21 0h3v4h-3z"/>',
 fins:'<g transform="rotate(19 16 16)"><path fill="#196579" d="M6 3h8v9l2 15H4l2-15zm12 0h8v9l2 15H16l2-15z"/><path fill="#f2ad56" d="M6 4h8v9H6zm12 0h8v9h-8z"/><path fill="#293544" d="M8 5h4v5H8zm12 0h4v5h-4z"/><path fill="#59c9bc" d="M7 14h6l2 11H5zm12 0h6l2 11H17z"/><path fill="#aeedd5" d="M9 14h2v10H9zm12 0h2v10h-2z"/></g>',
 knife:'<path fill="#713d2e" d="M3 25l11-11 5 5L8 30z"/><path fill="#ee8332" d="M4 25l9-9 3 3-9 9z"/><path fill="#78aeb6" d="M12 14L28 2v7l-10 11z"/><path fill="#caece6" d="M15 16L28 2v6L18 19z"/><path fill="#fff9d2" d="M17 18L28 5v3L18 19z"/><path fill="#ffd36a" d="M8 13l3-3 11 11-3 3zM3 25l5 5-3 1-4-4z"/>',
 pick:'<path fill="#774130" d="M3 26L23 5l5 5L7 30z"/><path fill="#e6964a" d="M3 26L23 5l2 2L5 28z"/><path fill="#7492a6" d="M4 4l10-1 9 5 6 9-1 11-5-11-8-8z"/><path fill="#e0f2df" d="M4 4l10-1 9 5 6 9-1 11-2-10-5-8-8-4z"/><path fill="#ffce70" d="M14 11l7-7 6 6-7 7z"/><path fill="#925432" d="M18 10l3-3 3 3-3 3z"/>',
 net:'<path fill="#975636" d="M3 26l13-13 4 4L7 30z"/><path fill="#ecaa53" d="M3 26l13-13 2 2L5 28z"/><path fill="#2e797e" d="M10 10l7-7 11 4v9l-8 11-6-5z"/><path fill="none" stroke-width="1.4" stroke="#95dbca" d="M11 11l12 11m-7-15 10 11M16 23l11-13M14 18L24 6"/><circle fill="none" stroke="#ffd577" stroke-width="3" cx="19" cy="11" r="9"/>'
};
const image=id=>'<svg class="dive-art" viewBox="0 0 32 32" shape-rendering="crispEdges" aria-hidden="true">'+inks[id]+'</svg>';
function dialog(id,title){
 const el=document.createElement('dialog');el.id=id;el.className='dive-dialog';el.setAttribute('aria-labelledby',id+'-name');
 el.innerHTML='<div class="kit-heading"><div><small></small><h2 id="'+id+'-name">'+title+'</h2></div><strong></strong><button class="kit-close" aria-label="关闭">×</button></div><div class="kit-body"></div><footer></footer>';
 document.body.append(el);el.querySelector('.kit-close').onclick=()=>el.close();
 return el;
}
function shop({ports,refresh,canTrade}){
 const panel=dialog('dive-shop','潜水装备铺'),q=s=>panel.querySelector(s);
 q('footer').innerHTML='<span role="status"></span><button class="kit-gold" id="dive-shop-back">返回集市</button>';
 q('#dive-shop-back').onclick=()=>panel.close();
 function draw(message){
  const locker=ports.diveGear.locker(),cash=ports.state.gold;
  q('.kit-heading small').textContent=ports.market()?.name||'外岛商艇';
  q('.kit-heading strong').textContent=cash+' 金币';
  q('footer span').textContent=message||'买入后存入装备柜，下潜前穿戴。只能卖出闲置装备。';
  q('.kit-body').innerHTML='<div class="kit-goods">'+G.catalogue.map(item=>{
   const {id,name,price,detail}=item,n=locker.owned[id],used=G.count(locker,id);
   return '<section><div>'+image(id)+'<div><h3>'+name+'</h3><small>持有 '+n+' / 2'+(used?' · 已装 '+used:'')+'</small></div></div>'+
    '<p>'+detail+'</p><div><button data-gear-sell="'+id+'"'+(n<=used?' disabled':'')+'>卖出 '+Math.floor(price*.6)+'</button>'+
    '<button class="kit-gold" data-gear-buy="'+id+'"'+(n>=2||cash<price?' disabled':'')+'>'+(n>=2?'已满':'买入 '+price)+'</button></div></section>';
  }).join('')+'</div>';
 }
 panel.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  const id=b.dataset.gearBuy||b.dataset.gearSell;
  if(!id)return;
  if(!canTrade()){panel.close();return;}
  const ok=ports.diveGear.trade(id,b.dataset.gearBuy?'buy':'sell');
  draw(ports.state.message);if(ok)refresh();
 });
 return {open(){if(canTrade()&&!panel.open){draw();panel.showModal();}},close(){if(panel.open)panel.close();}};
}
function outfit({ports,sim,confirm}){
 const panel=dialog('dive-outfit','下潜整备'),q=s=>panel.querySelector(s);
 let draft,role,slot,buddies,site;
 q('footer').innerHTML='<span role="status" id="dive-plan"></span><button id="dive-cancel">取消</button><button class="kit-gold" id="dive-confirm">确认下潜</button>';
 q('#dive-cancel').onclick=()=>panel.close();
 q('#dive-confirm').onclick=()=>{
  if(!panel.open)return;
  panel.close();confirm(site,draft);
 };
 function draw(){
  const effects=G.bonuses(draft),rate=(effects.captain.draw+effects.crew.draw)*.5;
  const total=DeckDive.air+effects.reserve;
  q('.kit-heading small').textContent=site.name;
  const air=role=>DeckDive.air+(draft[role].includes('tank')?16:0);
  q('.kit-heading strong').textContent=DeckDiveFirst.is(site)?
   '氧气 · 船长 '+air('captain')+' / 副手 '+air('crew'):'共用氧气 '+total+' · 浅水约 '+Math.floor(total/rate)+' 秒';
  q('#dive-plan').textContent=site.kind==='harvest'?'靠近自动搜寻 · 为上浮留足氧气，遇险会丢失本潜收获':
   site.kind==='wreck'?'游进四层残骸 · 靠近箱柜自动搜寻，留氧返航':'靠近石台显现机关 · 看石刻解谜，留氧返航';
  function member(key){
   const captain=key==='captain',c=sim.crew[captain?6:draft.mate];
   return '<section><div class="kit-actor">'+DeckCharacterArt.html(c.id,'kit-face',c.name)+'<div>'+
    (captain?'<h3>船长</h3>':'<label>副手 <select aria-label="同行副手" id="dive-mate">'+buddies.map(p=>'<option value="'+p.id+'"'+(c.id===p.id?' selected':'')+'>'+p.name+'</option>').join('')+'</select></label>')+
    '<small>游速 '+Math.round(effects[key].speed*100)+'%　耗氧 '+Math.round(effects[key].draw*100)+'%</small></div></div>'+
    '<div class="kit-slots">'+draft[key].map((id,i)=>'<button data-diver="'+key+'" data-slot="'+i+'" aria-pressed="'+(key===role&&i===slot)+'" aria-label="'+(captain?'船长':'副手')+'第'+(i+1)+'格 '+(id?G.get(id).name:'空位')+'">'+
     (id?image(id)+'<span>'+G.get(id).name+'</span>':'<b>＋</b><span>槽位 '+(i+1)+'</span>')+'</button>').join('')+'</div></section>';
  }
  const last=sim.crew[ports.diveGear.locker().mate];
  const relief=last&&!buddies.some(c=>c.id===last.id);
  q('.kit-body').innerHTML=(relief?'<p id="dive-relief" role="status"></p>':'')+
   '<div class="kit-pair">'+G.roles.map(member).join('')+'</div>'+
   '<div class="kit-bar"><h3>装备柜</h3><span>选中'+(role==='captain'?'船长':'副手')+'第 '+(slot+1)+' 格</span>'+
   '<button id="dive-unequip"'+(draft[role][slot]?'':' disabled')+'>卸下</button></div>'+
   '<div class="kit-stock">'+G.catalogue.map(item=>{
    const {id,name,effect}=item,spare=draft.owned[id]-G.count(draft,id);
    const hint=!draft.owned[id]?'集市购买':draft[role].includes(id)?'已穿戴':spare?'可用 '+spare:'对方使用中';
    return '<button data-equip="'+id+'"'+(!spare||draft[role].includes(id)?' disabled':'')+'>'+image(id)+'<span><b>'+name+'</b><small>'+effect+'</small><em>'+hint+'</em></span></button>';
   }).join('')+'</div>';
  DeckDiveFirst.outfit(panel,site);
  if(relief){
   const why=last.lookoutDuty?'正在瞭望':last.climbing?'正在爬梯':last.ashore||last.portAway?'在岸上':last.injured?'正在养伤':'本次不能同行';
   const next=sim.crew[draft.mate].name;
   q('#dive-relief').textContent=last.name+why+'，'+(draft.crew.some(Boolean)?'副手装备由'+next+'接手。':'改由'+next+'同行。');
  }
 }
 panel.addEventListener('change',e=>{if(e.target.id==='dive-mate'){draft.mate=Number(e.target.value);draw();}});
 panel.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.dataset.diver){role=b.dataset.diver;slot=Number(b.dataset.slot);}
  else if(b.id==='dive-unequip')G.set(draft,role,slot,null);
  else if(b.dataset.equip){
   if(!G.set(draft,role,slot,b.dataset.equip))return;
   const next=draft[role].indexOf(null);if(next!==-1)slot=next;
  }else return;
  draw();q('[data-diver="'+role+'"][data-slot="'+slot+'"]').focus({preventScroll:true});
 });
 return {get open(){return panel.open;},show(place,choices,mate){
  if(!choices.length||panel.open)return false;
  site=place;buddies=choices;draft=G.copy(ports.diveGear.locker());draft.mate=mate.id;
  role='captain';slot=0;draw();panel.showModal();q('.kit-body').scrollTop=0;return true;
 }};
}
return {shop,outfit,image};
})();
