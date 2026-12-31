/* The order book is player input. The separate drill console never
   manufactures an able gunner, a repaired port or a loaded round. */
window.DeckCommand=function({motion,helm,orders,wind,salvo,damage,flood,duel,life,toggleHelm,fire,flash,fold,isPaused,manualInput=()=>{}}){
  const $=id=>document.getElementById(id),{abs,round}=Math;
  const {state:o}=orders,{state:s}=motion,{state:h}=helm,{labels}=DeckOrders;
  const compass=['北','东北','东','东南','南','西南','西','西北'];
  const buttons=[...document.querySelectorAll('[data-order]')];
  const turns=[...document.querySelectorAll('[data-turn]')],pressed=new Map();
  const direction=b=>Number(b.dataset.turn);
  const text=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v};
  const compact=()=>innerWidth<960||innerHeight<680;
  const touch=window.matchMedia('(pointer:coarse)');
  function debug(show){
    if(show)$('debug-toggle').hidden=false;
    $('debug').hidden=!show;
    $('debug-toggle').setAttribute('aria-expanded',show);
    if(show&&compact())fold('helm',true);
  }
  $('debug-toggle').onclick=()=>debug($('debug').hidden);
  $('debug-close').onclick=()=>debug(false);
  $('debug-hide').onclick=()=>{
    debug(false);$('debug-toggle').hidden=true;flash('已隐藏调试入口 · 按 B 或点 ? 恢复');
  };
  $('restore-debug').onclick=()=>{$('manual').close();debug(true)};
  $('manual-close').onclick=()=>$('manual').close();
  // The online guide lives beside the Pages entry. The offline bundle
  // still has all controls and help when copied as one HTML file.
  if(/^https?:$/.test(location.protocol)&&/\/(index\.html)?$/.test(location.pathname))
    $('manual-guide').hidden=$('manual-gallery').hidden=false;
  $('test-volley').onclick=()=>{
    if(isPaused())return flash('继续航行后试射');
    fire(orders.volley());
  };
  $('pilot').onclick=$('handover').onclick=toggleHelm;
  function issue(key){
    if(duel.pvpInput?.(key))return;
    if(!orders.issue(key))return flash(flood.sinking?'船体正在下沉':duel.locked()?'正在接舷交锋':
      key==='volley'?'当前没有能击中敌舰的炮位':'请先让炮组进入战斗岗位');
    if(isPaused())flash('继续航行后执行 · '+labels[key]);
    draw();
  }
  for(const b of buttons)b.onclick=()=>issue(b.dataset.order);
  for(const b of turns){
    b.onpointerdown=e=>{
      if(e.button!==0||!h.engaged||isPaused())return;
      b.setPointerCapture(e.pointerId);pressed.set(e.pointerId,direction(b));manualInput(direction(b));
    };
    b.onclick=e=>{if(!e.detail&&h.engaged&&!isPaused())manualInput(direction(b))};
    b.onlostpointercapture=b.onpointerup=b.onpointercancel=e=>pressed.delete(e.pointerId);
    b.oncontextmenu=e=>e.preventDefault();
  }
  function draw(){
    const p=orders.planned(),a=round(h.heading)%360,w=wind.state,d=duel.state;
    if(!h.engaged||isPaused())pressed.clear();
    $('bow').setAttribute('transform','rotate('+h.heading+' 30 30)');
    text('heading',compass[round(a/45)%8]+' '+String(a).padStart(3,'0')+'°');
    text('watch',flood.sinking?'已弃舵':duel.locked()?'接舷 · 已收舵':h.engaged?'船长 · 手动掌舵':h.approaching?'船长前往舵楼':
      h.owner===7?(window.DeckCrewNames?.name(7)||'吉布斯')+' · '+(d.course!=null?labels[d.tactic]:'自动掌舵'):'舵手交接中');
    const relative=abs(DeckWind.delta(w.bearing,0));
    const angle=innerWidth<1120||innerHeight<740?' '+round(w.bearing)%360+'°':'';
    const canvas=Object.values(s.gear).reduce((n,p)=>n+p.hp*p.weight,0);
    text('effect',(relative<60?'逆风':relative<=120?'侧风':'顺风')+angle+' · 推力 '+round(w.drive*s.sail**.78*canvas)+'%');
    $('effect').title='海上来风 '+round(w.world)%360+'° · 相对船首 '+round(w.bearing)%360+'° · 计入风速、帆面和调帆效率';
    text('rudder',(abs(h.rudder)<.5?'正舵':(h.rudder<0?'左':'右')+'舵 '+round(abs(h.rudder))+'°')+
      (abs(h.rate)<.1?'':(' · '+(h.rate<0?'左':'右')+abs(h.rate).toFixed(1)+'°/秒')));
    $('tiller').style.setProperty('--tiller',50+h.rudder*1.38+'%');
    const touchPilot=d.pvp&&touch.matches;
    text('pilot',h.engaged?(touchPilot?'交舵':'交舵 G'):h.approaching?'取消前往舵轮':touchPilot?'接掌舵轮':'接掌舵轮  G');
    $('pilot').disabled=flood.sinking||duel.locked()||!!d.result;
    const manual=h.engaged&&!duel.locked()&&!d.result;
    $('pilot-strip').hidden=!manual;
    if(manual){
      text('helm-angle',$('heading').textContent+' · '+s.speed.toFixed(1)+' 节');
      text('helm-rate',s.gear.rudder.hp?$('rudder').textContent:'船舵损毁');
      $('handover').querySelector('svg').style.transform='rotate('+h.rudder*2+'deg)';
    }
    for(const b of turns){
      b.disabled=!manual||isPaused();
      b.classList.toggle('active',direction(b)*h.rudder>1);
    }
    $('combat').dataset.order=p.battle?'standDown':'ready';
    text('combat',p.battle?'取消战斗准备':'全员战斗准备');
    $('battery').hidden=!p.battle;
    $('salvo-mode').hidden=!d.active;
    $('auto-fire').dataset.order=d.auto?'silent':'autoFire';
    text('auto-fire',d.auto?'切换听令开火':'切换自由开火');
    text('reload',d.reload>0?'冷却 '+d.reload.toFixed(1)+'s':d.auto?'自动齐射':'手动齐射');
    text('loaded',o.blocked?'受损 '+o.blocked+' · 待射 '+o.loaded:'待射 '+o.loaded+' / '+(o.stations.length||DeckGuns.battery(p.side).length));
    text('anchor-state',o.anchor==='weigh'?'起锚 · '+o.anchorCrew+' 人':o.anchor?'下锚中':s.anchored?'已抛锚':'已起锚');
    for(const b of buttons){
      const k=b.dataset.order;
      const selected=b.dataset.sail!==undefined?+b.dataset.sail===s.targetSail:
        k===p.ammo||k===p.side&&p.phase!=='cover'||k==='cover'&&p.phase==='cover'||
        k===d.tactic||k===d.melee?.choice;
      b.classList.toggle('active',selected);
      if(b.getAttribute('aria-pressed')!==String(selected))b.setAttribute('aria-pressed',selected);
      b.classList.toggle('queued',k===o.pending||o.queue.includes(k)||k===o.sail||k===o.anchor);
      b.disabled=flood.sinking||!duel.permit(k,p)||k==='volley'&&(!o.loaded||p.phase!=='ready'||p.side!==o.side||p.ammo!==o.ammo)||
        k==='anchor'&&p.anchor||k==='weigh'&&!p.anchor||['volley','autoFire'].includes(k)&&life.state.stock.ammo<1;
      // Keep the primary buttons in place while the ram is recovering.
      const recovering=k==='ram'&&d.active&&!d.result&&s.shipId!=='cutter2'&&d.elapsed-d.lastRam<7;
      b.hidden=b.disabled&&!recovering;
      if(k==='ram'){
        const label=recovering?'撞击 '+Math.ceil(7-d.elapsed+d.lastRam)+'s':'撞击';
        if(b.lastChild.textContent!==label)b.lastChild.textContent=label;
      }
    }
    text('order-progress',(o.pending?'船长发令 · '+labels[o.pending]:o.summary)+(o.queue.length?' · 排队 '+o.queue.length:''));
    $('pilot').hidden=$('pilot').disabled;
    text('ship-status','裂板 '+damage.state.cracks+' · 破口 '+damage.state.breaches+' · 积水 '+round(flood.total*100)+'%'+
      (damage.state.fires?' · 火 '+damage.state.fires:''));
    $('ship-status').classList.toggle('danger',!!(damage.state.breaches||damage.state.danger||flood.total>.1));
    if(!$('debug').hidden){
      text('sea-now',DeckMotion.profiles[s.sea]);
      text('shots','已发 '+salvo.state.fired+' · 在飞 '+salvo.state.active);
      const ready=o.stations.filter(g=>g.ready),left=ready.filter(g=>g.side<0).length;
      text('gun-report',o.battle?'就位 '+o.stationed+' · 左 '+left+' / 右 '+(ready.length-left)+' · 受损 '+o.blocked:
        '从船长命令进入战备后可试射');
      $('test-volley').disabled=!o.loaded||flood.sinking||!duel.permit('volley',p);
    }
  }
  return {issue,draw,debug,clear:()=>pressed.clear(),get turn(){return [...pressed.values()].at(-1)||0}};
};
