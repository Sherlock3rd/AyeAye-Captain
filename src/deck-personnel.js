/* Personnel presentation uses existing roles, wages and simulation state. */
window.DeckPersonnel=(()=>{
 const roles=DeckRoster.professions;
 const duties={captain:'航线决策与全船指挥',helmsman:'舵楼操舵与航向执行',navigator:'航海与瞭望',engineer:'设备维修与损管',cook:'烹饪与食物供给',medic:'诊治与伤员救护',guard:'火炮与战斗',scholar:'学识与日常协作',rigger:'帆缆与桅间作业',carpenter:'船体修补与损管',lookout:'桅顶警戒与敌情观察',sailor:'甲板协作与搬运',loader:'弹药搬运与装填',boatswain:'甲板值守与船员协作'};
 function radar(c){const values=DeckRoster.stats(c),point=(i,r)=>[130+Math.sin(i*Math.PI/3)*r,116-Math.cos(i*Math.PI/3)*r],polygon=r=>values.map((v,i)=>point(i,typeof r==='number'?r:v*.72).join(',')).join(' ');return '<div class="skill-radar"><svg viewBox="0 0 260 240" role="img" aria-label="'+c.name+' 六维能力，统一0到100刻度">'+[24,48,72].map(r=>'<polygon points="'+polygon(r)+'" fill="none" stroke="#55737a"/>').join('')+values.map((v,i)=>'<line x1="130" y1="116" x2="'+point(i,72)[0]+'" y2="'+point(i,72)[1]+'" stroke="#55737a"/>').join('')+'<polygon points="'+polygon(null)+'" fill="#61d7ca55" stroke="#7de5d4" stroke-width="2"/>'+values.map((v,i)=>{const p=point(i,98);return '<text x="'+p[0]+'" y="'+p[1]+'" text-anchor="middle" fill="#f4dfb0" font-size="11">'+DeckRoster.axes[i]+' '+v+'</text>'}).join('')+'</svg><p>统一 0–100 · 维修影响修补，战斗影响命中，医术影响治疗，视野影响发现距离，掌舵影响舵响应，日常维护影响烹饪与维护</p></div>';}
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const portrait=c=>DeckCharacterArt.html(c.id,'person-face',c.name);
 function status(c,rescue){return c.shipReserve?'留港待命':c.ashore?'未随船':rescue.state.tasks[c.id]?.injured?'负伤':c.portAway?'上岸活动':'在船服役'}
 const badge=(text,warn=false)=>'<span class="person-badge'+(warn?' warning':'')+'">'+esc(text)+'</span>';
 function metrics(sim,ports,rescue){const active=sim.crew.filter(c=>!c.ashore);return [['服役船员',active.length+' / '+(ports.maxCrew||16)],['职业空缺',Object.keys(roles).filter(role=>sim.crew.some(c=>DeckRoster.profession(c)===role)&&!active.some(c=>DeckRoster.profession(c)===role)).length],['每日工资',ports.dailyWages()+' 金币'],['未付工资',ports.debt()+' 金币']].map(([k,v])=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>').join('')}
 function overview(host,{sim,ports,rescue,needs,select,contracts}){
  const emblems={sailor:'hudAnchor',cook:'food',medic:'herb',carpenter:'hudTools',lookout:'hudSpy'};
  let mode='positions',last='';
  host.id='crew-book';
  host.innerHTML=`<div class="crew-tools">
   <div class="person-tabs" role="group" aria-label="船员视图">
    <button id="crew-positions" aria-pressed="true">职位部署</button>
    <button id="crew-manifest" aria-pressed="false">全员名册</button>
   </div>
   <div class="person-tools">
    <input id="crew-search" type="search" aria-label="查找船员" placeholder="姓名、职位或性格">
    <select id="crew-filter" aria-label="人员状态"><option value="all">全部人员</option><option value="active">服役中</option><option value="reserve">未随船</option><option value="attention">需要关注</option></select>
    <select id="crew-sort" aria-label="排序"><option value="role">职位顺序</option><option value="aim">战斗从高到低</option><option value="wage">日薪从低到高</option></select>
   </div>
   ${ports.crewChanges?'<button id="crew-contracts" title="港口招募与解雇">'+DeckCargoArt.icon('hudTavern','crew-icon')+'招募与解雇</button>':''}
  </div>
  <div id="crew-results" class="position-grid"></div>`;
  const $=id=>host.querySelector('#'+id),results=$('crew-results'),search=$('crew-search'),filter=$('crew-filter'),sort=$('crew-sort');
  if(ports.crewChanges)$('crew-contracts').onclick=contracts;
  search.oninput=filter.onchange=sort.onchange=()=>render(true);
  for(const id of ['positions','manifest'])$('crew-'+id).onclick=()=>{mode=id;render(true)};
  results.onclick=e=>{
   const card=e.target.closest('[data-person]');
   if(card)select(Number(card.dataset.person));
   if(e.target.closest('#crew-reset')){
    search.value='';filter.value='all';render(true);search.focus();
   }
  };
  const action=c=>c.shipReserve?'留港待命':c.ashore?'暂未随船':rescue.state.tasks[c.id]?.action||'待命';
  const alerts=c=>[rescue.state.tasks[c.id]?.injured?'负伤':'',needs[c.id]?.sick?'生病':'',ports.state.wages.owed[c.id]>0?'欠薪':''].filter(Boolean).join(' · ');
  function person(c){
   const warn=alerts(c),state=status(c,rescue);
   const flag=warn||state,rank=c.id===7?'大副 / 舵手':roles[DeckRoster.profession(c)];
   return `<button class="position-person${warn?' needs-care':c.ashore?' on-shore':''}" id="crew-card-${c.id}" data-person="${c.id}">
    <span class="crew-plate">${portrait(c)}</span>
    <span class="crew-name"><b>${esc(c.name)}</b><span>${esc(rank)}</span></span>
    <span class="crew-state">${flag}</span>
    <small class="person-action">${esc(action(c))}</small>
    <span class="crew-skill">战斗 <b>${DeckRoster.stats(c)[1]}</b></span>
    <span class="crew-pay"><b>${ports.wage(c)}</b> 金币 / 日</span>
    <span class="crew-next" aria-hidden="true">›</span>
   </button>`;
  }
  function render(force=false){
   const query=search.value.trim(),scope=filter.value;
   const selected=sim.crew.filter(c=>(c.name+DeckRoster.title(c)+(c.trait||'')+(c.id===6?'杰克':'')).includes(query)&&
    (scope==='all'||scope==='active'&&!c.ashore||scope==='reserve'&&c.ashore||scope==='attention'&&!c.ashore&&alerts(c)));
   selected.sort((a,b)=>sort.value==='aim'?DeckRoster.stats(b)[1]-DeckRoster.stats(a)[1]:sort.value==='wage'?ports.wage(a)-ports.wage(b):DeckShips.compare(a,b));
   // Actions change every watch. Updating them in place keeps a touch or keyboard selection stable.
   const key=JSON.stringify(selected.map(c=>[c.id,c.name,DeckRoster.title(c),status(c,rescue),alerts(c),ports.wage(c),DeckRoster.stats(c)[1]]));
   if(!force&&key===last){
    for(const b of results.querySelectorAll('[data-person]')){
     const label=b.querySelector('.person-action'),next=action(sim.crew[b.dataset.person]);
     if(label.textContent!==next)label.textContent=next;
    }
    return;
   }
   last=key;
   const focused=results.contains(document.activeElement)?document.activeElement.id:null;
   let html='';
   if(mode==='manifest')html=selected.map(person).join('');
   else for(const [role,name] of Object.entries(roles)){
    const people=selected.filter(c=>DeckRoster.profession(c)===role);
    if(!people.length)continue;
    const total=sim.crew.filter(c=>DeckRoster.profession(c)===role&&!c.ashore).length;
    html+=`<section class="position-card ${people.length>2?'group':people.length===2?'pair':'single'}${total?'':' vacant'}">
     <div class="position-title">${DeckCargoArt.icon(emblems[role],'crew-icon')}<h4>${name}</h4>
      <span class="crew-duty">${duties[role]}</span><span class="crew-count">${total?total+' 人在任':'岗位空缺'}</span>
     </div>
     <div class="position-members">${people.map(person).join('')}</div>
    </section>`;
   }
   results.innerHTML=html||'<div class="person-empty">没有符合条件的船员<button id="crew-reset">清空筛选</button></div>';
   results.classList.toggle('manifest',mode==='manifest');
   for(const id of ['positions','manifest'])$('crew-'+id).setAttribute('aria-pressed',mode===id);
   if(focused)($(focused)||search).focus({preventScroll:true});
  }
  render();return {render};
 }
 function contracts(host,{sim,ports,rescue,safe,onOverview}){
  if(!ports.crewChanges)return false;
  let filter='active',role='all',sort='role',query='',selected=null,pending=false;const batch=new Set();
  host.classList.add('personnel-content');
  host.innerHTML='<div class="person-metrics">'+metrics(sim,ports,rescue)+'</div><div class="contract-top"><div><small>HARBOUR / 船员契约</small><h3>水手酒馆 · 人事账本</h3><p>比较人选、核对开支，再签订或解除契约。</p></div><button id="person-overview">查看船员总览</button></div><div class="person-tabs"><button data-contract-tab="active">在职船员</button><button data-contract-tab="reserve">招募候补</button><button data-contract-tab="all">全部人员</button></div><div class="person-tools"><label>查找人选<input id="contract-search" type="search" placeholder="姓名、职位或性格"></label><label>职位<select id="contract-role"><option value="all">所有职位</option>'+Object.entries(roles).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label><label>排序<select id="contract-sort"><option value="role">职位顺序</option><option value="aim">战斗从高到低</option><option value="wage">日薪从低到高</option></select></label></div><section id="batch-recruit"></section><div class="contract-layout"><div id="contract-candidates" aria-label="船员人选"></div><section id="contract-detail" aria-label="契约详情"></section></div><div class="payroll-strip"><div><b>工资账本</b><p>每日零点自动结算；船长不领工资。在岸休假仍计薪。</p><span id="payroll-balance"></span></div><button id="pay-wages">补发欠薪</button></div>';
  const $=id=>host.querySelector('#'+id);
  $('person-overview').onclick=onOverview;
  for(const b of host.querySelectorAll('[data-contract-tab]'))b.onclick=()=>{filter=b.dataset.contractTab;selected=null;pending=false;render()};
  $('contract-search').oninput=e=>{query=e.target.value;pending=false;render()};
  $('contract-role').onchange=e=>{role=e.target.value;selected=null;pending=false;render()};
  $('contract-sort').onchange=e=>{sort=e.target.value;pending=false;render()};
  $('pay-wages').onclick=()=>{ports.payWages();pending=false;render();document.getElementById('port-feedback').textContent=ports.state.message};
  function render(){
   host.querySelector('.person-metrics').innerHTML=metrics(sim,ports,rescue);
   for(const b of host.querySelectorAll('[data-contract-tab]')){const key=b.dataset.contractTab;b.setAttribute('aria-pressed',key===filter);b.textContent=({active:'在职船员',reserve:'招募候补',all:'全部人员'}[key])+' '+sim.crew.filter(c=>key==='all'||(key==='reserve')===!!(c.ashore&&!c.shipReserve)).length;}
   const rows=sim.crew.filter(c=>(filter==='all'||(filter==='reserve')===!!(c.ashore&&!c.shipReserve))&&(role==='all'||DeckRoster.profession(c)===role)&&(c.name+DeckRoster.title(c)+(c.trait||'')).includes(query.trim()));
   rows.sort((a,b)=>sort==='aim'?DeckRoster.stats(b)[1]-DeckRoster.stats(a)[1]:sort==='wage'?ports.wage(a)-ports.wage(b):DeckShips.compare(a,b));
   if(!rows.some(c=>c.id===selected))selected=rows[0]?.id??null;
   $('contract-candidates').innerHTML=rows.map(c=>'<button id="candidate-'+c.id+'" class="position-person" aria-pressed="'+(selected===c.id)+'">'+portrait(c)+'<span><b>'+esc(c.name)+'</b><small>'+DeckRoster.title(c)+' · '+ports.wage(c)+' 金币 / 日</small><small>'+status(c,rescue)+' · 战斗 '+DeckRoster.stats(c)[1]+'</small></span></button>').join('')||'<div class="person-empty">'+(filter==='reserve'?'暂无离船候补。现有船员全部在职；本版沿用原船员名单。':'没有符合条件的人选。')+'</div>';
   for(const c of rows)$('candidate-'+c.id).onclick=()=>{selected=c.id;pending=false;render();$('contract-detail').scrollIntoView({block:'start'})};
   const eligible=rows.filter(c=>c.ashore&&!c.shipReserve);for(const id of [...batch])if(!sim.crew[id]?.ashore||sim.crew[id]?.shipReserve)batch.delete(id);
   $('batch-recruit').innerHTML='<h4>批量招募</h4>'+eligible.map(c=>'<label><input type="checkbox" data-hire="'+c.id+'" '+(batch.has(c.id)?'checked':'')+'>'+esc(c.name)+' · '+DeckRoster.title(c)+'</label>').join('')+'<p>已选 '+batch.size+' 人 · 签约 '+batch.size*120+' 金币 · 日薪增加 '+[...batch].reduce((n,id)=>n+ports.wage(sim.crew[id]),0)+' 金币</p><button id="batch-confirm" '+(!batch.size||ports.batchCheck([...batch])?'disabled':'')+'>确认批量招募</button><p>'+ (batch.size?ports.batchCheck([...batch]):'勾选候补后统一签约')+'</p>';
   host.querySelectorAll('[data-hire]').forEach(b=>b.onchange=()=>{b.checked?batch.add(+b.dataset.hire):batch.delete(+b.dataset.hire);render()});$('batch-confirm').onclick=()=>{ports.recruitBatch([...batch]);batch.clear();render();document.getElementById('port-feedback').textContent=ports.state.message;};
   const c=sim.crew.find(c=>c.id===selected),detail=$('contract-detail');
   $('payroll-balance').textContent='现有金币 '+ports.state.gold+' · 欠薪 '+ports.debt();$('pay-wages').disabled=!safe()||!ports.debt()||ports.state.gold<ports.debt();
   if(!c){detail.innerHTML='<div class="person-empty">从左侧名单选择一位船员，查看契约详情。</div>';return;}
   if(c.shipReserve){detail.innerHTML='<div class="dossier-kicker">CONTRACT / 在职契约</div><div class="dossier-person">'+portrait(c)+'<div><h3>'+esc(c.name)+'</h3><p>'+DeckRoster.title(c)+'</p>'+badge('留港待命')+'</div></div><p>保留契约，每日工资 '+ports.wage(c)+' 金币。本航次留港待命。</p>'+radar(c);return;}
   const hire=!!c.ashore,reason=ports.personnelCheck(c.id,hire),daily=ports.dailyWages(),next=daily+(hire?1:-1)*ports.wage(c),peers=sim.crew.filter(p=>DeckRoster.profession(p)===DeckRoster.profession(c)&&!p.ashore&&p.id!==c.id);
   detail.innerHTML='<div class="dossier-kicker">'+(hire?'CANDIDATE / 待招募':'CONTRACT / 在职契约')+'</div><div class="dossier-person">'+portrait(c)+'<div><h3>'+esc(c.name)+'</h3><p>'+DeckRoster.title(c)+' · '+esc(c.trait||'沉稳')+'</p>'+badge(status(c,rescue),!!rescue.state.tasks[c.id]?.injured)+'</div></div><p>'+duties[DeckRoster.profession(c)]+'</p><div class="contract-facts"><div><small>战斗</small><strong>'+DeckRoster.stats(c)[1]+' / 100</strong></div><div><small>每日工资</small><strong>'+ports.wage(c)+' 金币</strong></div><div><small>未付工资</small><strong>'+(ports.state.wages.owed[c.id]||0)+' 金币</strong></div><div><small>同职在任</small><strong>'+peers.length+' 人</strong></div></div><p class="person-note">'+esc(c.persona||'当前职位：'+DeckRoster.title(c)+'。角色专长与身份保持不变。')+'</p><div class="contract-preview"><b>'+(hire?'签约预览':'离职预览')+'</b><p>一次性支出：'+(hire?120:0)+' 金币 · 余额 '+ports.state.gold+' → '+(ports.state.gold-(hire?120:0))+'</p><p>全船日薪：'+daily+' → '+next+' 金币</p><p>服役人数：'+sim.crew.filter(p=>!p.ashore).length+' → '+(sim.crew.filter(p=>!p.ashore).length+(hire?1:-1))+' / '+(ports.maxCrew||16)+'</p><p>'+(!hire&&!peers.length?'离职后此职位将空缺。':hire?'签约后恢复此职位的船员身份。':'同职船员：'+peers.map(p=>p.name).join('、'))+'</p></div>'+radar(c)+(reason?'<p class="person-warning" role="status">'+esc(reason)+'</p>':'')+(pending?'<div class="contract-confirm" role="group" aria-label="确认人事变更"><b>确认'+(hire?'招募':'解雇')+' '+esc(c.name)+'？</b><p>'+(hire?'支付 120 金币；签约后纳入每日工资。':'解除契约并退出工作；重新招募需要 120 金币。')+'</p><button id="personnel-confirm"'+(reason?' disabled':'')+'>确认'+(hire?'招募 · 120 金币':'解雇')+'</button><button id="personnel-cancel">取消</button></div>':'<button id="personnel-'+c.id+'" class="contract-primary'+(hire?'':' danger')+'"'+(reason?' disabled':'')+'>'+(hire?'招募 · 120 金币':'办理解雇')+'</button>');
   const action=$('personnel-'+c.id);if(action)action.onclick=()=>{pending=true;render();$('personnel-cancel').focus()};
   if(pending){$('personnel-cancel').onclick=()=>{pending=false;render();$('personnel-'+c.id)?.focus()};$('personnel-confirm').onclick=()=>{const ok=ports.personnel(c.id,hire);pending=false;if(ok)filter=hire?'active':'reserve';render();document.getElementById('port-feedback').textContent=ports.state.message;const target=$('candidate-'+c.id);target?.focus()};}
  }render();return {render};
 }
 return {roles,duties,portrait,status,metrics,overview,contracts,radar};
})();
