/* Personnel presentation uses existing roles, wages and simulation state. */
window.DeckPersonnel=(()=>{
 const roles={captain:'船长',helmsman:'大副 · 舵手',...Object.fromEntries(Object.entries(DeckRoster.ROLES).sort(([a],[b])=>(DeckShips.rank[a]??99)-(DeckShips.rank[b]??99)))};
 const duties={captain:'航线决策与全船指挥',helmsman:'舵楼操舵与航向执行',navigator:'航海与瞭望',engineer:'设备维修与损管',cook:'烹饪与食物供给',medic:'诊治与伤员救护',guard:'火炮与战斗',scholar:'学识与日常协作',rigger:'帆缆与桅间作业',carpenter:'船体修补与损管',lookout:'桅顶警戒与敌情观察',sailor:'甲板协作与搬运',loader:'弹药搬运与装填',boatswain:'甲板值守与船员协作'};
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const portrait=c=>DeckCharacterArt.html(c.id,'person-face',c.name);
 function status(c,rescue){return c.shipReserve?'留港待命':c.ashore?'离船候补':rescue.state.tasks[c.id]?.injured?'负伤':c.portAway?'上岸活动':'在船服役'}
 const badge=(text,warn=false)=>'<span class="person-badge'+(warn?' warning':'')+'">'+esc(text)+'</span>';
 function metrics(sim,ports,rescue){const active=sim.crew.filter(c=>!c.ashore);return [['服役船员',active.length+' / '+(ports.maxCrew||16)],['岗位空缺',Object.keys(roles).filter(role=>sim.crew.some(c=>c.role===role)&&!active.some(c=>c.role===role)).length],['每日工资',ports.dailyWages()+' 金币'],['未付工资',ports.debt()+' 金币']].map(([k,v])=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>').join('')}
 function overview(host,{sim,ports,rescue,needs,select,contracts}){
  let query='',filter='all',sort='role',mode='positions',last='';
  host.innerHTML='<div class="dossier-kicker">FLEET / 船员议事厅</div><div class="person-heading"><div><h3>职位总览</h3><p>先看岗位，再看人选与当前状态。</p></div><button id="crew-contracts">港口招募与解雇 →</button></div><div class="person-tabs"><button id="crew-positions" aria-pressed="true">职位部署</button><button id="crew-manifest" aria-pressed="false">全员名册</button></div><div class="person-tools"><label>查找船员<input id="crew-search" type="search" placeholder="姓名、职位或性格"></label><label>人员状态<select id="crew-filter"><option value="all">全部人员</option><option value="active">服役中</option><option value="reserve">离船候补</option><option value="attention">需要关注</option></select></label><label>排序<select id="crew-sort"><option value="role">职位顺序</option><option value="aim">瞄准从高到低</option><option value="wage">日薪从低到高</option></select></label></div><p class="person-note">职位沿用角色专长；任务由现有行为系统调度。选择人物查看档案，契约在港口酒馆办理。</p><div id="crew-results" class="position-grid"></div>';
  const $=id=>host.querySelector('#'+id),results=$('crew-results');
  $('crew-contracts').onclick=contracts;
  $('crew-search').oninput=e=>{query=e.target.value;render(true)};
  $('crew-filter').onchange=e=>{filter=e.target.value;render(true)};
  $('crew-sort').onchange=e=>{sort=e.target.value;render(true)};
  for(const [id,value]of [['crew-positions','positions'],['crew-manifest','manifest']])$(id).onclick=()=>{mode=value;render(true)};
  function render(force=false){
   const selected=sim.crew.filter(c=>(c.name+roles[c.role]+(c.trait||'')).includes(query.trim())&&(filter==='all'||filter==='active'&&!c.ashore||filter==='reserve'&&c.ashore||filter==='attention'&&!c.ashore&&(rescue.state.tasks[c.id]?.injured||needs[c.id]?.sick||ports.state.wages.owed[c.id]>0)));
   selected.sort((a,b)=>sort==='aim'?(b.aim||0)-(a.aim||0):sort==='wage'?ports.wage(a)-ports.wage(b):Object.keys(roles).indexOf(a.role)-Object.keys(roles).indexOf(b.role));
   const person=c=>'<button class="position-person" data-person="'+c.id+'">'+portrait(c)+'<span><b>'+esc(c.name)+'</b><small>'+esc(roles[c.role])+' · '+ports.wage(c)+' 金币 / 日</small><small>'+esc(status(c,rescue))+(needs[c.id]?.sick?' · 生病':'')+' · 瞄准 '+(c.aim??DeckRoster.aim[c.id])+'</small><small class="person-action">'+esc(c.shipReserve?'在船只检查中免费编回':c.ashore?'等待重新招募':rescue.state.tasks[c.id]?.action||'待命')+'</small></span><span aria-hidden="true">›</span></button>';
   let html='';
   if(mode==='manifest')html=selected.map(person).join('');
   else for(const role of Object.keys(roles)){const people=selected.filter(c=>c.role===role);if(!people.length)continue;const total=sim.crew.filter(c=>c.role===role&&!c.ashore).length;html+='<section class="position-card'+(!total?' vacant':'')+'"><div class="position-title"><h4>'+roles[role]+'</h4>'+badge(total?total+' 人在任':'岗位空缺',!total)+'</div><p>'+duties[role]+'</p>'+people.map(person).join('')+'</section>';}
   if(!html)html='<div class="person-empty">没有符合条件的船员。试试其他状态或清空搜索。</div>';
   if(force||html!==last){last=html;results.innerHTML=html;results.querySelectorAll('[data-person]').forEach(b=>b.onclick=()=>select(Number(b.dataset.person)));}
   results.classList.toggle('manifest',mode==='manifest');$('crew-positions').setAttribute('aria-pressed',mode==='positions');$('crew-manifest').setAttribute('aria-pressed',mode==='manifest');
  }render();return {render};
 }
 function contracts(host,{sim,ports,rescue,safe,onOverview}){
  let filter='active',role='all',sort='role',query='',selected=null,pending=false;
  host.classList.add('personnel-content');
  host.innerHTML='<div class="person-metrics">'+metrics(sim,ports,rescue)+'</div><div class="contract-top"><div><small>HARBOUR / 船员契约</small><h3>水手酒馆 · 人事账本</h3><p>比较人选、核对开支，再签订或解除契约。</p></div><button id="person-overview">查看船员总览</button></div><div class="person-tabs"><button data-contract-tab="active">在职船员</button><button data-contract-tab="reserve">招募候补</button><button data-contract-tab="all">全部人员</button></div><div class="person-tools"><label>查找人选<input id="contract-search" type="search" placeholder="姓名、职位或性格"></label><label>职位<select id="contract-role"><option value="all">所有职位</option>'+Object.entries(roles).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label><label>排序<select id="contract-sort"><option value="role">职位顺序</option><option value="aim">瞄准从高到低</option><option value="wage">日薪从低到高</option></select></label></div><div class="contract-layout"><div id="contract-candidates" aria-label="船员人选"></div><section id="contract-detail" aria-label="契约详情"></section></div><div class="payroll-strip"><div><b>工资账本</b><p>每日零点自动结算；船长不领工资。在岸休假仍计薪。</p><span id="payroll-balance"></span></div><button id="pay-wages">补发欠薪</button></div>';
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
   const rows=sim.crew.filter(c=>(filter==='all'||(filter==='reserve')===!!(c.ashore&&!c.shipReserve))&&(role==='all'||c.role===role)&&(c.name+roles[c.role]+(c.trait||'')).includes(query.trim()));
   rows.sort((a,b)=>sort==='aim'?(b.aim||0)-(a.aim||0):sort==='wage'?ports.wage(a)-ports.wage(b):Object.keys(roles).indexOf(a.role)-Object.keys(roles).indexOf(b.role));
   if(!rows.some(c=>c.id===selected))selected=rows[0]?.id??null;
   $('contract-candidates').innerHTML=rows.map(c=>'<button id="candidate-'+c.id+'" class="position-person" aria-pressed="'+(selected===c.id)+'">'+portrait(c)+'<span><b>'+esc(c.name)+'</b><small>'+roles[c.role]+' · '+ports.wage(c)+' 金币 / 日</small><small>'+status(c,rescue)+' · 瞄准 '+(c.aim??DeckRoster.aim[c.id])+'</small></span></button>').join('')||'<div class="person-empty">'+(filter==='reserve'?'暂无离船候补。现有船员全部在职；本版沿用原船员名单。':'没有符合条件的人选。')+'</div>';
   for(const c of rows)$('candidate-'+c.id).onclick=()=>{selected=c.id;pending=false;render();$('contract-detail').scrollIntoView({block:'start'})};
   const c=sim.crew.find(c=>c.id===selected),detail=$('contract-detail');
   $('payroll-balance').textContent='现有金币 '+ports.state.gold+' · 欠薪 '+ports.debt();$('pay-wages').disabled=!safe()||!ports.debt()||ports.state.gold<ports.debt();
   if(!c){detail.innerHTML='<div class="person-empty">从左侧名单选择一位船员，查看契约详情。</div>';return;}
   if(c.shipReserve){detail.innerHTML='<div class="dossier-kicker">CONTRACT / 在职契约</div><div class="dossier-person">'+portrait(c)+'<div><h3>'+esc(c.name)+'</h3><p>'+roles[c.role]+'</p>'+badge('留港待命')+'</div></div><p>保留契约，每日工资 '+ports.wage(c)+' 金币。请在船只检查中选择出航编制，免费重新编回。</p>';return;}
   const hire=!!c.ashore,reason=ports.personnelCheck(c.id,hire),daily=ports.dailyWages(),next=daily+(hire?1:-1)*ports.wage(c),peers=sim.crew.filter(p=>p.role===c.role&&!p.ashore&&p.id!==c.id);
   detail.innerHTML='<div class="dossier-kicker">'+(hire?'CANDIDATE / 待招募':'CONTRACT / 在职契约')+'</div><div class="dossier-person">'+portrait(c)+'<div><h3>'+esc(c.name)+'</h3><p>'+roles[c.role]+' · '+esc(c.trait||'沉稳')+'</p>'+badge(status(c,rescue),!!rescue.state.tasks[c.id]?.injured)+'</div></div><p>'+duties[c.role]+'</p><div class="contract-facts"><div><small>瞄准</small><strong>'+(c.aim??DeckRoster.aim[c.id])+' / 100</strong></div><div><small>每日工资</small><strong>'+ports.wage(c)+' 金币</strong></div><div><small>未付工资</small><strong>'+(ports.state.wages.owed[c.id]||0)+' 金币</strong></div><div><small>同职在任</small><strong>'+peers.length+' 人</strong></div></div><p class="person-note">'+esc(c.persona||'当前职位：'+roles[c.role]+'。角色专长与身份保持不变。')+'</p><div class="contract-preview"><b>'+(hire?'签约预览':'离职预览')+'</b><p>一次性支出：'+(hire?120:0)+' 金币 · 余额 '+ports.state.gold+' → '+(ports.state.gold-(hire?120:0))+'</p><p>全船日薪：'+daily+' → '+next+' 金币</p><p>服役人数：'+sim.crew.filter(p=>!p.ashore).length+' → '+(sim.crew.filter(p=>!p.ashore).length+(hire?1:-1))+' / '+(ports.maxCrew||16)+'</p><p>'+(!hire&&!peers.length?'离职后此职位将空缺。':hire?'签约后恢复此职位的船员身份。':'同职船员：'+peers.map(p=>p.name).join('、'))+'</p></div>'+(reason?'<p class="person-warning" role="status">'+esc(reason)+'</p>':'')+(pending?'<div class="contract-confirm" role="group" aria-label="确认人事变更"><b>确认'+(hire?'招募':'解雇')+' '+esc(c.name)+'？</b><p>'+(hire?'支付 120 金币；签约后纳入每日工资。':'解除契约并退出工作；重新招募需要 120 金币。')+'</p><button id="personnel-confirm"'+(reason?' disabled':'')+'>确认'+(hire?'招募 · 120 金币':'解雇')+'</button><button id="personnel-cancel">取消</button></div>':'<button id="personnel-'+c.id+'" class="contract-primary'+(hire?'':' danger')+'"'+(reason?' disabled':'')+'>'+(hire?'招募 · 120 金币':'办理解雇')+'</button>');
   const action=$('personnel-'+c.id);if(action)action.onclick=()=>{pending=true;render();$('personnel-cancel').focus()};
   if(pending){$('personnel-cancel').onclick=()=>{pending=false;render();$('personnel-'+c.id)?.focus()};$('personnel-confirm').onclick=()=>{const ok=ports.personnel(c.id,hire);pending=false;if(ok)filter=hire?'active':'reserve';render();document.getElementById('port-feedback').textContent=ports.state.message;const target=$('candidate-'+c.id);target?.focus()};}
  }render();return {render};
 }
 return {roles,duties,portrait,status,metrics,overview,contracts};
})();
