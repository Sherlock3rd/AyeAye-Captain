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
  const desktop=window.matchMedia('(min-width:960px) and (pointer:fine)');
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
    if(duel.pvpInput?.(key)){
      if(key==='silent'||key==='autoFire'){
        requested={silent:key==='silent',until:duel.state.elapsed+.8};
        draw();
      }
      return;
    }
    if(!orders.issue(key))return flash(flood.sinking?'船体正在下沉':
      key==='volley'?'当前没有能击中敌舰的炮位':'请先让炮组进入战斗岗位');
    if(isPaused())flash('继续航行后执行 · '+labels[key]);
    draw();
  }
  for(const b of buttons)b.onclick=()=>issue(b.dataset.order);
  $('tactical-toggle').addEventListener('click',()=>{
    if(!duel.state.pvp&&!$('helm').classList.contains('folded'))fold('helm',true);
  },true);
  // A remote commitment arrives on the next shared input frame. Only
  // preview the new label locally, never pre-fire or consume a round.
  let requested=null;
  function arenaSkill(b,timer,small,automatic=false){
    if(!timer)return;
    const key=b.dataset.order,repair=key==='rush',active=timer.left>0;
    const label=labels[key],short=repair?'维修':'全速';
    const blocked=!repair&&(s.anchored||!s.targetSail);
    b.disabled||=timer.cooldown>0||blocked;
    // The number always counts down from 60. Only the underline tracks
    // the brief boost, so expiry never changes a 1s reading back to 50s.
    if(active){
      const remaining=Math.ceil(100*timer.left/timer.duration)+'%';
      if(b.style.getPropertyValue('--remaining')!==remaining)b.style.setProperty('--remaining',remaining);
    }
    const note=timer.cooldown>0?(small?'':'冷却 ')+Math.ceil(timer.cooldown)+'s':
      blocked?(s.anchored?'需起锚':'需升帆'):automatic?'自动':'';
    const caption=active?short+'中':!small?label:note?short:label.slice(0,2)+'\n'+label.slice(2);
    if(!b.firstElementChild){
      const title=document.createElement('span');
      title.append(document.createElement('span'),document.createElement('small'));
      b.replaceChildren(title);
    }
    const title=b.firstElementChild;
    if(title.firstChild.textContent!==caption)title.firstChild.textContent=caption;
    if(title.lastChild.textContent!==note)title.lastChild.textContent=note;
    const name=label+(active?'生效中，':'')+(timer.cooldown>0&&small?'冷却 ':'')+note;
    if(b.getAttribute('aria-label')!==name)b.setAttribute('aria-label',name);
  }
  function batteryPanel(d,p){
    const trigger=$('salvo-trigger'),engage=$('engage-order'),mode=$('tactical-toggle');
    const live=d.active&&!d.result&&!duel.locked(),grid=engage.parentNode;
    if(requested&&(!live||d.silent===requested.silent||d.elapsed>=requested.until))requested=null;
    // Muster by itself leaves the guns at the ready. Show the switch as
    // soon as the first attack is ordered, even during its spoken lead-in.
    const attacking=key=>key==='engage'||key==='ram';
    const armed=live&&p.battle&&s.fteStage!=='battle'&&
      (d.auto||d.silent||attacking(o.pending)||o.queue.some(attacking));
    const manual=armed&&(requested?.silent??d.silent);
    const name=manual?'听令开火':'自由开火';
    const next=manual?'autoFire':'silent';
    const key=armed?next:'';
    if(mode.dataset.fire!==key)mode.dataset.fire=key;
    const opened=!$('tactical-more').hidden;
    text('auto-fire',armed?name:opened?'收起':'战术');
    const title=armed?'当前'+name+'，点击或按 K 切换为'+labels[next]+(d.pvp?'':'，点击同时展开战术'):opened?'收起战术':'展开战术';
    if(mode.title!==title){mode.title=title;mode.setAttribute('aria-label',title)}
    text('tactic-label',armed?(manual?'手动齐射':'炮手自动齐射'):'机动与炮术');
    const flag=armed?(manual?'silent':'auto'):'';
    if($('tactical-more').dataset.fire!==flag)$('tactical-more').dataset.fire=flag;
    $('salvo-mode').hidden=!live||!p.battle||s.fteStage==='battle';
    // PvP keeps its skills beside the firing controls. No drawer or
    // command relocation when changing fire discipline or orientation.
    const rush=$('rush-order'),speed=$('full-speed-order');
    const small=d.pvp&&DeckPvpView.compactControls.matches;
    if(d.pvp){
      if(rush.parentNode!==grid)grid.append(rush,speed,mode);
      arenaSkill(rush,o.rush,small,!manual);
      arenaSkill(speed,d.fullSpeed,small);
    }else{
      const bar=desktop.matches&&!$('salvo-mode').hidden?$('salvo-mode'):$('support-row');
      if(rush.parentNode!==bar)bar.append(rush);
    }
    if(armed){
      // Frequent actions stay under the right thumb. Keep keyboard focus order identical.
      if(trigger.parentNode!==grid)grid.append(trigger);
      if(manual)engage.hidden=true;
      trigger.hidden=false;
      trigger.disabled||=!!requested||!!o.pending||!!o.queue.length||!life.state.stock.ammo;
    }else{
      if(trigger.parentNode===grid)$('support-row').append(trigger);
      text('salvo-trigger','齐射');
      trigger.title='齐射';
    }
    const rail=$('round-meter');
    rail.hidden=!live||!p.battle||p.phase!=='ready';
    const chosen=p.side==='both'?d.side:p.side==='port'?-1:1;
    const percent=side=>Math.floor(100*orders.progress(side,p.ammo));
    const progress=rail.hidden?0:percent(chosen);
    if(!rail.hidden){
      for(const sign of [-1,1]){
        const el=$(sign<0?'load-port':'load-starboard');
        el.hidden=p.side!=='both'&&chosen!==sign;
        const value=percent(sign);
        if(el.getAttribute('aria-valuenow')!==String(value)){
          el.style.setProperty('--round',value+'%');
          el.setAttribute('aria-valuenow',value);
        }
      }
      const summary=(chosen<0?'左舷':'右舷')+' · '+labels[p.ammo]+' '+progress+'%';
      rail.title=summary;
      text('reload',summary);
    }
    if(rail.hidden)text('reload','装弹');
    $('ammo-rack').style.setProperty('--round',progress+'%');
    if(armed){
      const why=!life.state.stock.ammo?'弹尽':p.ammo!==o.ammo?'换弹':
        o.pending||o.queue.length?'传令':d.range>DeckDuel.guns[o.ammo].range?'射程外':
        d.off>DeckDuel.arc?'转舷':chosen!==d.side?'换舷':d.reload>0?(small?'':'冷却 ')+Math.ceil(d.reload)+'s':progress===100?'待命':progress+'%';
      text('salvo-trigger',!manual?'自动':trigger.disabled?'开火\n'+why:'开火');
      trigger.title='开火 J · '+(trigger.disabled?why:'立即发射射界内已装好的火炮，保持开火方式');
      trigger.style.setProperty('--round',progress+'%');
    }
  }
 // Browsers often omit a click for a second finger. Recognise a deliberate
  // tap on the same command, without disturbing the wheel's pointer capture.
  const taps=new Map();
  let handled=null;
  document.addEventListener('pointerdown',e=>{
    handled=null;
    if(e.pointerType!=='touch'||e.isPrimary||!pressed.size||!duel.state.active)return;
    const button=e.target.closest('#maneuvers button,#helm button,#pvp-tools button');
    if(!button||button.disabled)return;
    taps.set(e.pointerId,button);
  },true);
  document.addEventListener('pointerup',e=>{
    const button=taps.get(e.pointerId);taps.delete(e.pointerId);
    if(!button||!button.contains(document.elementFromPoint(e.clientX,e.clientY)))return;
    handled={button,id:e.pointerId};
    button.click();
  },true);
  document.addEventListener('pointercancel',e=>taps.delete(e.pointerId),true);
  addEventListener('blur',()=>taps.clear());
  document.addEventListener('click',e=>{
    if(handled&&e.isTrusted&&e.pointerId===handled.id&&handled.button.contains(e.target)){
      handled=null;e.preventDefault();e.stopImmediatePropagation();
    }
  },true);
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
    text('watch',flood.sinking?'已弃舵':h.engaged?'船长 · 手动掌舵':h.approaching?'船长前往舵楼':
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
    $('pilot').disabled=!!d.pvp||flood.sinking||duel.locked()||!!d.result;
    $('handover').disabled=$('handover').hidden=!!d.pvp;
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
    $('battery').hidden=!p.battle;
    text('loaded',o.blocked?'受损 '+o.blocked+' · 待射 '+o.loaded:'待射 '+o.loaded+' / '+(o.stations.length||DeckGuns.battery(p.side).length));
    text('anchor-state',o.anchor==='weigh'?'起锚 · '+o.anchorCrew+' 人':o.anchor?'下锚中':s.anchored?'已抛锚':'已起锚');
    for(const b of buttons){
      const k=b.dataset.order;
      const skill=k==='rush'?o.rush:k==='fullSpeed'?d.fullSpeed:null;
      const selected=b.dataset.sail!==undefined?+b.dataset.sail===s.targetSail:
        k===p.ammo||k===p.side||skill?.left>0||
        k===d.tactic||k===d.melee?.choice;
      b.classList.toggle('active',selected);
      if(b.getAttribute('aria-pressed')!==String(selected))b.setAttribute('aria-pressed',selected);
      b.classList.toggle('queued',k===o.pending||o.queue.includes(k)||k===o.sail||k===o.anchor);
      b.disabled=flood.sinking||!duel.permit(k,p)||k==='volley'&&(!o.loaded||p.phase!=='ready'||p.side!==o.side||p.ammo!==o.ammo)||
        k==='anchor'&&p.anchor||k==='weigh'&&!p.anchor||['volley','autoFire'].includes(k)&&life.state.stock.ammo<1;
      // Keep the primary buttons in place while the ram is recovering.
      const recovering=k==='ram'&&!h.engaged&&!d.pvp&&d.active&&!d.result&&s.shipId!=='cutter2'&&d.elapsed-d.lastRam<7;
      b.hidden=(d.pvp?k==='engage':k==='fullSpeed')||(b.disabled&&!recovering);
      if(k==='rush'&&!d.pvp){
        b.disabled||=skill.cooldown>0;
        const caption=skill.left>0?'维修中':labels[k];
        text(b.id,caption+(skill.cooldown>0?'\n冷却 '+Math.ceil(skill.cooldown)+'s':''));
      }
      if(k==='ram'){
        const label=recovering?'冲撞 '+Math.ceil(7-d.elapsed+d.lastRam)+'s':'冲撞';
        if(b.lastChild.textContent!==label)b.lastChild.textContent=label;
      }
    }
    batteryPanel(d,p);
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
