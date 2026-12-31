/* Player-facing battle instruments. Scripted setups and time scaling are
   confined to the drill console. The same orders drive every scenario. */
window.DeckBattle=function({duel,motion,flood,damage,helm,orders,command,bridge,flash,life,
  focus,restore,closeCamera,clearInput,systems,rescue,crew,locate}){
  const d=duel.state,s=motion.state,h=helm.state,o=orders.state;
  const $=id=>document.getElementById(id),body=document.body;
  const {round,ceil,max,min,sin,cos,abs}=Math,{rad,rangeLabel}=DeckTactics;
  const labels=DeckOrders.labels;
  const text=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v};
  const fill=(id,v)=>$(id).style.width=max(0,min(100,v))+'%';
  let speed=1,setup='duel',overview=false,revealUntil=0,started=false,tied=false,oldPhase='';
  let approaching=false;
  let query='';
  function rate(value){
    speed=value;
    for(const b of document.querySelectorAll('[data-rate]')){
      b.classList.toggle('active',+b.dataset.rate===value);
      b.setAttribute('aria-pressed',+b.dataset.rate===value);
    }
    text('sim-badge','× '+speed);$('sim-badge').hidden=speed===1;
  }
  for(const b of document.querySelectorAll('[data-rate]'))b.onclick=()=>rate(+b.dataset.rate);
  $('sim-badge').onclick=()=>rate(1);
  const icons={},parts=Object.values(systems.parts);
  for(const b of document.querySelectorAll('[data-break]')){
    const id=b.dataset.break,part=systems.parts[id];
    b.onclick=()=>{
      if(d.result||duel.locked())return;
      systems.damage(id,100,true);
      flash(part.name+'损毁 · '+(rescue.state.enabled?'船员准备抢修':'自主救援已关闭'));
    };
    const entry=icons[id]=document.createElement('button');
    entry.onclick=()=>{
      const i=rescue.state.tasks.findIndex(t=>t.kind==='refit'&&t.targetId===id);
      if(i<0)return flash(rescue.state.enabled?'等待空闲船员':'可在调试中开启自主救援');
      command.debug(false);locate(i);
    };
    $('equipment').append(entry);
  }
  const percent=x=>round(x*100)+'%';
  function maintenance(){
    $('equipment').hidden=parts.every(p=>p.hp===100);
    for(const p of parts){
      const b=icons[p.id];b.hidden=p.hp===100;
      if(b.hidden)continue;
      const i=rescue.state.tasks.findIndex(t=>t.kind==='refit'&&t.targetId===p.id);
      const t=rescue.state.tasks[i];
      const note=i<0?(rescue.state.enabled?'待修':'抢修暂停'):crew[i].name+' '+(t.working?percent(p.progress):'赶来中');
      const msg=p.name+' '+(p.hp?ceil(p.hp)+'%':'损毁')+' · '+note;
      if(b.textContent!==msg)b.textContent=msg;
      b.style.setProperty('--fixed',percent(p.progress));
    }
    if(!$('debug').hidden){
      for(const b of document.querySelectorAll('[data-break]')){
        b.disabled=!!d.result||duel.locked()||systems.parts[b.dataset.break].hp===0;
      }
      if($('shot-log').open){
        const list=d.active?d.records.slice(0,12).map(r=>(r.ours?'我 ':'敌 ')+r.name+' · '+r.skill+' / '+
          percent(r.chance)+' · '+r.place):[];
        text('ballistics',list.length?'炮手 · 瞄准 / 命中率 · 落点\n'+list.join('\n')+'\n本局种子 '+d.seed:'遭遇战中双方开火后显示');
      }
    }
  }
  // One shot for the entire arrival. Ship time survives a target switch.
  function reveal(){
    started=true;overview=false;
    if(d.pvp){revealUntil=0;approaching=true;return;}
    const f=d.foe,last=f.squad?.entries?.at(-1)?.at||0;
    revealUntil=s.time+(f.kind==='skeleton'?DeckSkeleton.land+last+.35:2.8);
    focus(false);
  }
  function release(restore=true){
    overview=false;revealUntil=0;
    return closeCamera(restore);
  }
  function toggleView(){
    if(!d.active||d.result||duel.locked()||s.fteOcean||flood.sinking)return;
    approaching=false;
    if(overview)sync(release()||'ship');
    else{
      overview=true;
      if(!revealUntil)focus(false);
      revealUntil=0;sync('ship');
    }
  }
  $('fleet-view').onclick=toggleView;
  function start(preset='duel',fresh=false,closeAction=false){
    if(s.fteActive)return flash('请先完成序航教学，再进行自由遭遇战。');
    if(fresh)restore();
    if(!duel.start(preset))return flash('请先修复船体或重新试航');
    if(!fresh&&preset==='duel'&&!closeAction){
      // Start well within visual contact (the fleet loses a target at 157 m).
      const f=d.foe,reach=DeckTactics.metre*80;
      Object.assign(f,DeckTactics.offset(s,reach,-reach));
      f.heading=f.course=DeckTactics.bearing(s.north-f.north,s.east-f.east);
      Object.assign(d,DeckTactics.relative(s,f));
      flash('瞭望员警报：左舷远处发现敌舰，正在接近！',true);
    }
    setup=preset;oldPhase='';clearInput();command.debug(false);
    release();reveal();
    if(preset==='near')command.issue('board');
    if(preset==='far')command.issue('ram');
    draw('ship');
  }
  function resume(){
    if(!h.engaged)h.course=h.heading;
    rate(1);command.debug(false);started=false;release();clearInput();
  }
  $('encounter').onclick=()=>{
    if(!d.active)return start();
    if(revealUntil)sync(release()||'ship');else toggleView();
  };
  for(const b of document.querySelectorAll('[data-spawn]'))b.onclick=()=>start(b.dataset.spawn,true);
  $('reset-duel').onclick=()=>start(setup,true);
  $('leave').onclick=()=>{duel.continueVoyage();resume();draw('ship')};
  $('closer').onclick=()=>duel.pvpInput?.('closer')||duel.setRange(d.hold-10);
  $('farther').onclick=()=>duel.pvpInput?.('farther')||duel.setRange(d.hold+10);
  function expand(open){
    $('tactical-toggle').setAttribute('aria-expanded',String(open));
    $('tactical-toggle').lastElementChild.textContent=open?'收起':'战术';
    $('tactical-more').hidden=!open;
  }
  $('tactical-toggle').onclick=()=>expand($('tactical-more').hidden);
  // Showing the order and executing it must use the same eligibility rule.
  // A second hull may already exist below the sea before the player sees it.
  function nextTarget(){
    if(!d.active||d.result||duel.locked()||d.melee)return -1;
    for(let j=1;j<duel.all.length;j++){
      const i=(duel.active+j)%duel.all.length,other=duel.all[i],q=other.state;
      if(!q.active||q.result||q.foe.flood.sinking||other.locked())continue;
      if(q.phase==='rising'&&q.elapsed<DeckSkeleton.launch)continue;
      return i;
    }
    return -1;
  }
  $('switch-foe').onclick=()=>{
    const next=nextTarget(),tactic=d.tactic||d.foe?.nextOrder,hold=d.hold,free=d.auto;
    if(next<0||!duel.select(next))return;
    if(tactic==='hold')duel.setRange(hold);
    if(['engage','hold','evade'].includes(tactic))duel.execute(tactic);
    d.auto=free;
  };
  function sync(mode){
    if(!d.active||d.result||s.fteOcean||flood.sinking){
      if(started){started=false;mode=release(!flood.sinking)||mode}
    }else if(!started){
      reveal();mode='ship';
    }else if(d.pvp&&approaching&&d.range<DeckDuel.guns.solid.range+16){
      // Approach on the local ship. Open up once before the first
      // broadside, unless the captain has already chosen a view.
      approaching=false;overview=true;focus(false);
    }else if(mode!=='ship'&&(overview||revealUntil)){
      // Inspecting a deck supersedes the entrance shot.
      release(false);
    }else if(revealUntil&&s.time>=revealUntil){
      mode=release()||mode;
    }
    const clash=!d.result&&(duel.locked()||!!d.melee);
    if(clash!==tied){
      tied=clash;clearInput();
      if(clash){revealUntil=0;focus(true);mode='ship'}
      else if(overview)focus(false);
      else mode=release()||mode;
    }
    if(d.phase!==oldPhase&&d.result){command.debug(false);clearInput()}
    oldPhase=d.phase;
    const fleet=d.active&&!d.result&&!s.fteOcean&&!flood.sinking&&(overview||revealUntil>0||clash)&&mode==='ship';
    const debug=!$('debug').hidden;
    const defeat=!d.pvp&&(d.result==='wreck'||d.result==='overrun');
    const key=[fleet,overview,d.active,h.engaged,clash,d.result,mode,debug,s.fteOcean,flood.sinking].join(',');
    if(key!==query){
      query=key;
      body.toggleAttribute('data-fleet',fleet);
      body.toggleAttribute('data-duel',d.active&&!d.result);
      body.toggleAttribute('data-wheel',h.engaged&&!clash&&!d.result);
      body.toggleAttribute('data-clash',clash);
      body.toggleAttribute('data-end',defeat);
      const live=d.active&&!d.result&&!clash;
      const camera=$('fleet-view'),label=overview?'回本船':'看全局';
      camera.hidden=!live||!!s.fteOcean||!!flood.sinking;
      camera.setAttribute('aria-pressed',String(overview));
      camera.title=label;
      camera.lastElementChild.textContent=label;
      $('battle').hidden=!live||!debug;
      $('battle-feed').hidden=!live;
      if(!live){expand(false);$('switch-foe').hidden=true}
      $('boarding').hidden=!clash||!!d.result;
      $('duel-result').hidden=!defeat;
      $('encounter').disabled=!!d.result||clash;
      const button=!d.active?'遭遇战':clash?'接舷中':fleet?'回本船':'看全局';
      $('encounter').lastElementChild.textContent=button;
      $('encounter').title=d.active?button:'遭遇赤隼号，进入双船对战';
      bridge.dock();
    }
  }
  function situation(){
    if(o.pending)return '船长发令 · '+labels[o.pending];
    if(d.pvp&&h.approaching)return '船长前往舵轮';
    if(h.engaged&&!d.pvp)return '手动打舵 · 按 G 恢复机动';
    if(!d.tactic)return '选择机动 · 交战会自动开炮';
    if(s.anchored||!s.targetSail)return s.anchored?'船锚已下 · 下令起锚':'帆面已收 · 下令升帆';
    if(d.tactic==='evade')return d.escape?'脱离倒计时 '+ceil(3-d.escape)+' 秒':'脱离至 '+rangeLabel(91)+' · 坚持 3 秒';
    if(o.phase==='cover')return '正在隐蔽 · 选作战舷恢复装填';
    if(d.tactic==='board')return d.range>23?'停火靠拢 · '+rangeLabel(23)+'内准备搭钩':
      abs(d.x)>DeckTactics.metre*14||d.off>=36?'错开船尾 · 等待并航':'稳住船速 · 等待搭钩';
    if(d.tactic==='ram'&&!d.pvp)return d.ramRunup?'拉开距离 · 准备冲撞':d.ramTack?'迎风转舵 · 寻找撞击角度':'撞角冲锋 · '+s.speed.toFixed(1)+' 节';
    if(o.manualSide&&o.side!=='both'&&o.side!==(d.side<0?'port':'starboard')&&!o.stations.some(duel.canFire))return '炮组在对侧 · 请切换作战舷';
    if(d.pvp){
      if(!d.auto)return '听令开火';
      if(d.tactic==='hold'&&h.engaged)return '交舵后保持距离';
      if(d.tactic==='ram'&&d.off>DeckDuel.arc)return h.engaged?'用船首撞击':'正在冲撞';
      if(d.range>DeckDuel.guns[o.ammo].range)return '射程外';
      if(d.off>DeckDuel.arc)return '等待转入射界';
      if(d.reload>0)return '装填 '+ceil(d.reload)+' 秒';
      return d.tactic==='ram'?'撞击 · 自由开火':'自由开火';
    }
    if(d.auto)return (o.side==='both'?'双舷迎敌':o.manualSide?'指定作战舷':'自动换舷')+' · 自由开火';
    return '等待船长下令齐射';
  }
  function draw(mode){
    sync(mode);
    maintenance();
    $('reset-duel').disabled=!d.active;
    text('duel-debug',d.active?d.hits+' 中 / '+d.fired+' 发':'无敌舰');
    if(!d.active)return;
    const f=d.foe,rising=d.phase==='rising',bones=f.kind==='skeleton',group=f.squad;
    if(d.result){
      if(d.result!=='wreck'&&d.result!=='overrun')return;
      text('result-kicker','战败  /  DEFEAT');
      text('result-title',DeckDuel.results[d.result]);
      text('final-score',round(d.elapsed)+' 秒 · 命中 '+d.hits+' / '+d.fired+' · 我舰破口 '+damage.state.breaches+' · 积水 '+round(flood.total*100)+'%');
      return;
    }
    if(duel.locked()){
      const m=d.melee;
      text('round',m?'交锋  ·  第 '+m.round+' 轮':'搭钩 · 集结 '+o.stationed+' / '+o.count);
      text('duel-blue','我方 '+(m?.blue??100));text('duel-red','敌方 '+(m?.red??100));
      fill('blue-morale',m?.blue??100);fill('red-morale',m?.red??100);
      text('challenge',!m?d.grapple<1?'收紧钩索，准备放下跳板':'等待水手登上甲板':
        '敌方'+labels[m.enemy]+'　'+(m.choice?'我方'+labels[m.choice]:o.pending?'正在传令':'请选择应对')+'　'+m.left.toFixed(1)+' 秒');
      fill('time-left',m?m.left/5.5*100:d.grapple*100);
      text('exchange',m?m.report+' · 参战 '+o.stationed+' 人':'抢修与救护优先，其他人赶往舷边');
      return;
    }
    $('switch-foe').hidden=nextTarget()<0;
    if(!$('battle').hidden)drawTarget(f,rising);
    text('captain-mode',h.engaged?(d.pvp?'船长掌舵':'手动掌舵'):d.tactic?labels[d.tactic]:'等待命令');
    $('range-choice').hidden=d.tactic!=='hold';
    text('hold-range',d.pvp?d.hold+' 米':'目标 '+rangeLabel(d.hold));
    $('closer').disabled=d.hold<=40;$('farther').disabled=d.hold>=90;
    $('board').lastElementChild.textContent=d.tactic==='board'?'接舷靠拢中':bones?'接舷清敌':'接舷夺船';
    const guidance=rising&&!d.tactic?'可先下令交战或避战':situation();
    text('instruction',guidance);
    const dry=life.state.stock.ammo<1&&!['ram','evade','board'].includes(d.tactic);
    const feed=$('battle-feed'),debug=!$('battle').hidden;
    const detail=dry?(d.pvp?'炮弹耗尽 · 用撞角击沉对手':bones?'炮弹耗尽 · 可撞击或避战':'炮弹耗尽 · 可撞击、接舷或避战'):debug&&d.notice>0?d.lastEvent:guidance;
    const {fires,burned,breaches}=damage.state;
    const score=d.pvp?'炮弹 '+life.state.stock.ammo+' · 木材 '+life.state.stock.timber+' · 破口 '+breaches:
      '我舰破口 '+breaches+' · 积水 '+round(flood.total*100)+'%';
    const risk=(fires?'起火 '+fires+' 处':'')+(fires&&burned?' · ':'')+(burned?'烧穿 '+burned+' 处':'');
    const instruction=!dry&&!debug&&risk?risk:detail;
    if(feed.firstElementChild.textContent!==score)feed.firstElementChild.textContent=score;
    if(feed.lastElementChild.textContent!==instruction)feed.lastElementChild.textContent=instruction;
    feed.classList.toggle('alert',dry||!!fires);
  }
  function drawTarget(f,rising){
    const group=f.squad,bones=f.kind==='skeleton';
    const hidden=rising&&d.elapsed<DeckSkeleton.launch;
    text('foe-name',hidden?'水下暗影':group?.count>1?f.name+' '+['Ⅰ','Ⅱ','Ⅲ'][f.ordinal-1]:f.name||'赤隼号');
    text('intent',f.intent);text('distance',rangeLabel(d.range));
    text('foe-flood','破口 '+f.breaches+' · 积水 '+round(f.flood.total*100)+'%');
    DeckRaiderDamage.section($('foe-section'),f,s.time);
    $('foe-flood').title=f.flood.water.map((v,i)=>DeckGunnery.positions[i]+' '+round(v*100)+'%').join(' · ');
    $('foe-section').title=$('foe-flood').title;
    const work=f.crew.filter(c=>!c.dead&&['patch','pump','repair','fire'].includes(c.node));
    const patch=work.filter(c=>c.node==='patch'),pump=work.filter(c=>c.node==='pump'&&!c.moving);
    const report=[];
    const wounded=f.crew.filter(c=>!c.dead&&c.injured),medic=f.crew.find(c=>!c.dead&&c.node==='medic');
    const guns=f.crew.filter(c=>!c.dead&&c.node==='musket');
    if(wounded.length)report.push(wounded.length+'人负伤 '+(!f.medicine?'缺药':!medic?'待救':medic.moving?'救援中':'包扎'+percent(medic.progress)));
    if(guns.length)report.push('火枪'+(guns.some(c=>c.shotFlash)?'开火':guns.every(c=>c.moving)?'就位中':guns.some(c=>c.aimTime>0)?'瞄准':guns.every(c=>c.weaponReload)?'装填':'警戒'));
    if(patch.length)report.push(patch.length+'人堵漏 '+(patch.every(c=>c.moving)?'赶往破口':percent(max(...patch.map(c=>c.progress||0)))));
    if(pump.length)report.push(pump.length+'人排水');
    if(work.some(c=>c.node==='fire'))report.push('扑火');
    if(work.some(c=>c.node==='repair'))report.push('抢修帆舵');
    if(!f.planks)report.push('补板用尽');
    text('foe-duty',f.flood.sinking?'敌舰正在下沉':hidden?'海面冒泡，准备迎战':rising?'待敌船落水后开火':f.abandoned?'无人抢修 · 击沉才算赢':
      report.slice(0,2).join(' · ')||(bones?'骷髅 '+f.crew.filter(p=>!p.dead).length+' / 8 · '+(group?.count>1?'击沉 '+group.sunk+'/'+group.count:'击沉获胜'):'已封堵 '+f.patched+' 处 · 补板 '+f.planks));
    $('foe-duty').title=[...report,'已封堵 '+f.patched+' 处，余 '+f.planks+' 块补板','救治 '+f.treated+' 人，余 '+f.medicine+' 份药品','火枪 '+f.rifleShots+' 发'].join(' · ');
    text('foe-rig','帆'+ceil(f.rig)+'%');
    text('foe-rudder','舵'+ceil(f.rudder)+'%');
    if(f.fire&&!f.flood.sinking)text('intent','火×'+f.fire);
    text('foe-speed',f.speed.toFixed(1)+' 节');fill('enemy-water',100*f.flood.total);
    const r=min(40,max(16,d.range*.48));
    $('bearing-dot').setAttribute('cx',48+r*sin(d.angle*rad));
    $('bearing-dot').setAttribute('cy',48-r*cos(d.angle*rad));
    const ok=!rising&&DeckDuel.inRange(d,o.ammo);
    for(const id of ['port','starboard']){
      const arc=$('arc-'+id);
      arc.classList.toggle('aimed',ok&&id===(d.side<0?'port':'starboard'));
      arc.classList.toggle('manned',o.battle&&(o.side===id||o.side==='both'));
    }
    const port=d.side<0?'左舷':'右舷';
    text('solution',port+' · '+(hidden?'保持警戒':rising?'等待落水':ok?'在射界内':d.off>DeckDuel.arc?'偏离射界':'超出射程'));
    const chances=o.stations.filter(g=>g.side===d.side&&!g.blocked).map(duel.chance).filter(v=>v!=null);
    const avg=chances.reduce((a,b)=>a+b,0)/chances.length;
    text('range-note',ok&&chances.length?labels[o.ammo]+' · 命中 '+percent(avg):labels[o.ammo]+' '+rangeLabel(DeckDuel.guns[o.ammo].range));
    $('range-note').title='当前炮手的平均命中率，每发独立判定。射程 '+rangeLabel(DeckDuel.guns[o.ammo].range);
    const warning=group?.count>1&&duel.all.find(({state:q})=>q.active&&!q.result&&!q.foe.flood.sinking&&q.foe.squad===group&&q.foe.warning)?.state;
    text('enemy-volley',warning?(warning.side<0?'左':'右')+'舷 '+['Ⅰ','Ⅱ','Ⅲ'][warning.foe.ordinal-1]+' 瞄准 '+warning.foe.reload.toFixed(1)+'s':
      f.flood.sinking?'敌舰正在沉没':rising?port+'海面翻涌':f.abandoned?'敌炮已哑火':d.practice?'靶船停火':f.brokeOff?'敌舰放弃追击':f.warning?'敌炮瞄准 '+f.reload.toFixed(1)+'s':
      f.reload>0?'敌炮装填 '+ceil(f.reload)+'s':'敌炮已就绪');
    $('enemy-volley').classList.toggle('alert',!!warning||f.warning);
  }
  return {draw,sync,start,resume,rate,get speed(){return speed},get fleet(){return body.hasAttribute('data-fleet')}};
};
