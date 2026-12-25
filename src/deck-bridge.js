/* The compass, work orders and dialogue log read the same tasks that move
   the actors. Navigation here never gives an order to a crew member. */
window.DeckBridge=function({motion,wind,rescue,crew,portraits,flood,modules,talk,flash,locate,selected,openBook,repairSpot}){
  const $=id=>document.getElementById(id), {round,abs,min,max,PI}=Math;
  const el=(tag,text)=>{const p=document.createElement(tag);p.textContent=text;return p};
  function label(n,t){if(n.textContent!==t)n.textContent=t}
  function active(n,v){if(n.getAttribute('aria-pressed')!==String(v))n.setAttribute('aria-pressed',v)}
  const {tasks}=rescue.state, dial=$('dial'), report=$('dispatch'),bubble=$('speech');
  const angles=[], rows=[];
  const dirs=['正前','右前','右舷','右后','正后','左后','左舷','左前'];
  for(let i=0;i<8;i++){
    const deg=i*45,a=deg*PI/180,b=el('button','');
    b.dataset.wind=deg;b.title=dirs[i]+'来风 · '+deg+'°';b.setAttribute('aria-label',b.title);
    b.style.left=(50+39*Math.sin(a))+'%';b.style.top=(50-39*Math.cos(a))+'%';
    b.onclick=()=>{wind.setDirection(deg);flash(dirs[i]+'来风 · '+deg+'°')};
    dial.append(b);angles.push(b);
  }
  for(const id of ['fore','main','aft']){
    const yard=wind.state.yards.find(y=>y.id===id);
    const b=el('button',''),value=el('b',''),agent=el('em','');
    b.append(el('span',yard.name),value,agent);b.dataset.yard=id;
    b.onclick=()=>{
      const worker=tasks.findIndex(t=>t.kind==='trim'&&t.targetId===id);
      if(worker>=0)locate(worker);else flash(yard.name+(yard.unfinished?' · 等待水手':' · 已调好'));
    };
    $('yards').append(b);rows.push({yard,b,value,agent});
  }
  function dock(){
    const compact=true;
    (compact?$('wind-dock'):document.body).append($('wind'));
    $('wind').classList.toggle('panel',!compact);
  }
  addEventListener('resize',dock);dock();
  const signed=a=>(round(a)>0?'+':'')+round(a)+'°';
  function compass(){
    const w=wind.state,s=motion.state;
    $('needle').setAttribute('transform','rotate('+w.bearing+' 50 50)');
    for(const a of angles)active(a,abs(DeckWind.delta(+a.dataset.wind,w.order))<.5);
    $('wind-source').setAttribute('transform','rotate('+w.order+' 50 50)');
    label($('wind-name'),DeckWind.bearingName(w.bearing)+' '+round(w.bearing)%360+'°');
    label($('wind-power'),w.knots.toFixed(1)+' 节');
    const rig=Object.values(s.gear).reduce((sum,p)=>sum+p.hp*p.weight,0);
    label($('drive'),'帆效 '+round(w.trim*s.sail*rig)+'%');
    for(const {yard,b,value,agent} of rows){
      const who=tasks.findIndex(t=>t.kind==='trim'&&t.targetId===yard.id);
      const part=s.gear[yard.id];
      label(value,yard.broken?'断桅':signed(yard.angle));
      label(agent,part.hp<100?(part.progress?round(part.progress*100)+'%':'受损'):who>=0?crew[who].name:s.targetSail===0?'已收':yard.unfinished?'待调':'就绪');
      b.classList.toggle('damaged',part.hp<100);
      b.title=yard.name+'目标 '+signed(yard.target)+(who>=0?' · 查看'+crew[who].name+'调帆':'');
      b.classList.toggle('turning',yard.unfinished&&s.targetSail!==0);
      b.style.setProperty('--ratio',round((1-min(1,abs(yard.angle-yard.target)/90))*100)+'%');
    }
    const working=tasks.some(t=>t.kind==='trim'&&t.working);
    const underway=tasks.some(t=>t.kind==='trim');
    const hint=s.targetSail===0?'收帆 · 重新升帆后调向':abs(DeckWind.delta(w.bearing,0))<1?'顶风 · 方帆失去推力':
      wind.jobs.length?(working?'水手正在拉索 · ':underway?'水手前往绞盘 · ':'等待可用水手 · ')+'目标 '+signed(w.yards[0].target):
      s.sea===4?'阵飑 · 风向随阵风偏转':s.sea===5?'巨浪 · 留意浪线破口':
        $('debug').hidden?'船首朝上 · '+DeckMotion.profiles[s.sea]+'海况':'点圆盘调试来风 · 上为船首';
    label($('wind-hint'),hint);
  }
  let watch=-1,prev=0,sealHold=0;
  const tags=tasks.map((_,i)=>{
    const b=el('button','');
    b.hidden=true;b.className='repair-tag';
    b.innerHTML='<svg viewBox="0 0 24 24"><path d="M2 20L13 9l3 3L5 23zM8 6l5-5 10 10-5 5z"/></svg><span></span>';
    b.onclick=()=>locate(i);
    b.title='跟随'+crew[i].name+'查看堵漏';
    $('repair-tags').append(b);return b;
  });
  function dispatch(dt){
    const holes=modules.filter(m=>m.grade===2&&!m.patched);
    const workers=tasks.map((t,i)=>({...t,i})).filter(t=>t.kind==='patch');
    tags.forEach((tag,i)=>{
      const t=tasks[i];
      const site=t.kind==='patch'&&holes.find(m=>m.id===t.targetId);
      const p=site&&!flood.sinking&&repairSpot(site);
      tag.hidden=!p;
      if(!p)return;
      tag.style.left=round(p.x)+'px';tag.style.top=round(p.y)+'px';
      tag.style.setProperty('--done',round(t.progress*100)+'%');
      label(tag.lastElementChild,crew[i].name+' '+(t.working?round(t.progress*100)+'%':'赶来中'));
    });
    if(prev>0&&!holes.length&&modules.some(m=>m.patched))sealHold=3.2;
    if(!modules.some(m=>m.patched))sealHold=0;
    prev=holes.length;sealHold-=dt;
    report.hidden=flood.sinking||(!holes.length&&sealHold<=0);
    if(report.hidden)return;
    const lead=workers.find(t=>t.working)||workers[0];
    watch=lead?.i??-1;
    const site=lead&&modules.find(m=>m.id===lead.targetId);
    const action=lead?.working?'敲板封堵 '+round(lead.progress*100)+'%':lead?.reason.includes('工位')?'等待工位':'正在赶往破口';
    const blocked=tasks.some(t=>t.kind==='fire'&&t.reason.includes('挡路'));
    const auto=rescue.state.enabled;
    const done=!holes.length;
    label(report.firstElementChild,done?'破口已封堵':!auto?'救援已关闭':workers.length?
      workers.map(t=>crew[t.i].name).join('、')+' · 堵漏':'破口待修');
    label(report.children[1],done?(flood.total>.001?'继续排水':'船体已止漏'):site?
      (site.side>0?'右':'左')+'舷 '+(site.section+1)+' · '+action:
      holes.length+' 个破口'+(auto?blocked?' · 先扑灭挡路的火':' · 等待人手':' · 点击恢复'));
    label(report.lastElementChild,done?'✓':!auto?'开启':lead?'查看':'…');
    report.style.setProperty('--progress',round((done?1:lead?.progress||0)*100)+'%');
    report.title=workers.map(t=>crew[t.i].name+' · '+t.reason+' · '+t.action).join(' / ');
  }
  report.onclick=()=>{
    if(watch>=0)locate(watch);
    else if(!rescue.state.enabled&&prev)$('auto-rescue').click();
    else if(prev)flash('等待可用船员 · 伤员需先接受救护');
    else sealHold=0;
  };
  let spoken=-1;
  function speech(position){
    const e=talk.active;
    bubble.hidden=!e||flood.sinking;
    if(bubble.hidden)return;
    const p=position(crew[e.id]),w=innerWidth,h=innerHeight;
    const narrow=w<900&&(!$('debug').hidden||!$('helm').classList.contains('folded'));
    const right=(!$('debug').hidden&&w>=1000?430:$('helm').classList.contains('folded')?80:210);
    const fleet=document.body.hasAttribute('data-fleet');
    const detached=fleet||narrow||!p||p.x<100||p.x>w-94-right||p.y<147||p.y>h-82;
    if(e.serial!==spoken){
      spoken=e.serial;
      label(bubble.firstElementChild,e.to?e.name+' → '+e.to:e.name);
      label(bubble.lastElementChild,e.text);
      bubble.style.setProperty('--speaker',crew[e.id].color);
    }
    bubble.classList.toggle('radio',detached);
    const x=detached?w/2:max(110,min(w-110,p.x));
    const y=detached?(w<570?212:$('notice').classList.contains('show')?164:130):p.y-7;
    bubble.style.left=round(x)+'px';bubble.style.top=round(y)+'px';
  }
  const book=$('journal'),bio=$('bios'),profile=$('profile'),quotes=$('quotes'),history=$('talk-history');
  let who=0,category='patrol';
  const topics=Object.entries({...DeckTalk.labels,...DeckSignals.labels});
  function showLines(){
    profile.hidden=false;history.classList.remove('active');
    const c=DeckLines[who],extra=DeckSignals.pools[who];
    if(!c.lines[category]&&!extra[category])category='patrol';
    const lines=c.lines[category]||extra[category];
    const role=who===6?'':(who===7?'舵手':DeckRoster.ROLES[crew[who].role])+' · ';
    const count=Object.values({...c.lines,...extra}).reduce((n,a)=>n+a.length,0);
    const skill=crew[who].aim?' · 瞄准 '+crew[who].aim:'';
    label(profile.firstElementChild,c.name+' · '+role+c.trait+skill+' · '+count+' 句');
    label(profile.children[1],c.persona);
    [...bio.children].forEach((b,i)=>b.classList.toggle('active',i===who));
    [...$('topics').children].forEach(b=>{
      b.hidden=!c.lines[b.dataset.topic]&&!extra[b.dataset.topic];
      b.classList.toggle('active',b.dataset.topic===category);
    });
    quotes.replaceChildren(...lines.map(line=>el('p',line)));quotes.scrollTop=0;
  }
  for(const [id,c] of DeckLines.entries()){
    const b=el('button',c.name);b.dataset.actor=id;
    b.prepend(portraits[id].querySelector('img').cloneNode());
    b.onclick=()=>{who=id;showLines()};bio.append(b);
  }
  for(const [kind,title] of topics){
    const b=el('button',title);b.dataset.topic=kind;
    b.onclick=()=>{category=kind;showLines()};$('topics').append(b);
  }
  history.onclick=()=>{
    profile.hidden=true;history.classList.add('active');
    for(const b of bio.children)b.classList.remove('active');
    quotes.replaceChildren(...talk.log.map(e=>{
      const p=el('p',e.text);
      const kindLabel=DeckTalk.labels[e.kind]||DeckSignals.labels[e.kind]||window.DeckDialogue?.label(e.kind)||'说话';
      p.prepend(el('b',(e.to?e.name+' → '+e.to:e.name)+' · '+kindLabel+'　'));return p;
    }));
    if(!talk.log.length)quotes.append(el('p','船员还没开口。'));
    quotes.scrollTop=0;
  };
  $('journal-close').onclick=()=>book.close();
  $('log-open').onclick=()=>{
    const id=selected();who=id;
    category=talk.log.find(e=>e.id===who)?.kind||'patrol';
    showLines();openBook();book.showModal();
  };
  return {dock,draw(dt,position){compass();dispatch(dt);speech(position)}};
};