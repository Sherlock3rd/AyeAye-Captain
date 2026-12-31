/* A rehearsal loads the same offline game inside a modal. The original
 * document and all of its live objects remain in place until the crew
 * returns. No serialization of a running fight or dive is involved. */
window.DeckSceneLab=(()=>{
'use strict';
const A=DeckPassage,query=new URLSearchParams(location.search);
const scenario=query.has('sandbox')?query.get('scene'):'';
const preview=query.has('sandbox')&&(['kraken','giant','encounter','dive','fishery'].some(k=>query.has(k))||!!scenario);
const $=id=>document.getElementById(id);
const sections=[
 ['航道与委托',[
  ['office','委托所接单','查看本港工作','hudBoard'],
  ['chart','航图选路','起航前选定目标','hudMap'],
  ['route','航段试航','驶向下一座岛','hudShip'],
  ['delivery','到港交付','结算已完成委托','gold']
 ]],
 ['探索与采集',[
  ['wreck','沉船搜舱','游进残骸，靠近箱柜搜寻','hudWreck'],
  ['ruin','遗迹解谜','游到石台，按石刻破解机关','hudRuin'],
  ['outfit','下潜整备','选择副手与两套装备','fins'],
  ['harvest','潜水采集','靠近贝床自动采集','pearl'],
  ['trench','夜光海沟','深潜、洋流与气泡补氧','tank'],
  ['outfitter','潜水装备铺','集市买卖与库存','hudMarket'],
  ['fish','渔场钓鱼','跃鱼和船员垂钓','hudFish'],
  ['dive-skeleton','骷髅近战','近身挥刀，也能冲刺闪避','hudBlades'],
  ['rescue','水下遇险','受击失氧、打捞救治','kit'],
  ['shark','鲨鱼突袭','侧移或冲刺闪避','hudShark'],
  ['breath','屏息告急','预留返程氧气或等待救援','valve'],
  ['ladder','返船演出','上浮、抓梯和登船','hudLaunch'],
  ['strait','经过海峡','沿双灯自动通过','hudBeacon']
 ]],
 ['海战与海况',[
  ['encounter','首次遇敌','瞭望警报与交战教学','hudSpy'],
  ['ram','撞角冲锋','转舵、接敌和冲撞','hudShip'],
  ['board','接舷战','登船与防御','hudBlades'],
  ['battle','火炮与抢修','检验敌船损管','hudCannon'],
  ['salvage','战后打捞','起捞漂货或下潜搜舱','hudWreck'],
  ['skeleton','骷髅船突袭','破浪出水，击沉敌船','hudWreck'],
  ['shoal','丧钟海域','三艘骷髅船破浪围攻','bell'],
  ['kraken','克拉肯','六条触腕围攻','shrimp'],
  ['giant','烬鳃巨鲨','航行选弹，整舷齐射','raw'],
  ['current','漩涡海流','航道边界的阻挡','hudCurrent']
 ]]
];
const cards=new Map(sections.flatMap(s=>s[1]).map(a=>[a[0],a]));
// A saved place is enough to open its three practice actions. Preserve a
// reverse sailing direction only when the supplied port belongs to this leg.
const bookmark=scenario==='shoal'||scenario==='salvage'&&query.get('drill')==='bones'||query.get('play')==='shoal'?A.zone:A.siteById(query.get('place'));
const markedRoute=bookmark&&cards.has(bookmark.kind)?A.sourceOf(bookmark.id):null;
const other=(e,p)=>p===e.to?e.from:e.to;
const adjacent=p=>A.connections.filter(e=>e.from===p||e.to===p).sort((a,b)=>other(b,p).stage-other(a,p).stage);
function trail(p){
 const incoming=A.connections.find(e=>e.to===p);
 return incoming?[...trail(incoming.from),p.id]:[p.id];
}
// Prefer the actual bookmarked mark, even when two fisheries or wrecks
// share the channel. A generic practice card may need a nearby channel.
function exercise(e,from,key,id){
 if(key==='shoal'||id===A.zone.id){
  const leg=A.haunted;
  return {e:leg,from:from===leg.to?from:leg.from,site:A.zone};
 }
 const kind=['shark','dive-skeleton','rescue','breath','ladder','outfit','trench'].includes(key)?'harvest':key;
 const type=['wreck','ruin','harvest','fish','strait'].includes(kind);
 // A saved point can identify the route without turning a sailing or
 // combat rehearsal into a dive at that point.
 if(!type&&!['office','delivery','chart'].includes(key))return {e,from};
 const chosen=e.sites.find(p=>p.id===id&&(!type||p.kind===kind));
 if(chosen||!type)return {e,from,site:chosen};
 for(const leg of [e,...adjacent(from),...A.connections]){
  const options=leg.sites.filter(p=>p.kind===kind);
  const start=leg.to===from?leg.to:leg.from;
  const site=options.sort((a,b)=>A.along(a,start,other(leg,start))-A.along(b,start,other(leg,start)))[0];
  if(site)return {e:leg,from:start,site};
 }
 return {e,from};
}
function plan(){
 const origin=query.get('origin'),requested=A.nodes.find(n=>n.id===origin);
 const start=markedRoute?(requested===markedRoute.to?requested:markedRoute.from):requested||A.nodes[0];
 const routes=adjacent(start);
 const leg=markedRoute||routes.find(q=>q.id===query.get('leg'))||routes[0];
 const {from,e,site}=exercise(leg,start,scenario,bookmark?.id);
 const to=other(e,from);
 const path=e.to===from?[...trail(to),from.id]:trail(from);

 return {from,to,e,path,site};
}
function mount({clear}){
 const button=document.createElement('button');
 button.id='scene-debug-open';button.type='button';button.textContent='玩法调试 · 选择场景';
 button.setAttribute('aria-haspopup','dialog');
 const inert={get visible(){return false;}};
 if(preview){
  $('reset-account').hidden=true;$('practice-kraken').hidden=true;
  if(window.top===window&&scenario!=='pvp'){
   const back=document.createElement('button');back.id='scene-exit';back.type='button';back.setAttribute('aria-label','返回游戏');
   back.innerHTML='<span aria-hidden="true">‹</span><span>返回游戏</span>';
   back.onclick=()=>{const url=new URL(location.href);url.search='';url.hash='';location.replace(url.href);};
   document.body.append(back);
  }
  return inert;
 }
 $('debug-menu').prepend(button);
 const pvp=DeckPvpView.launcher(clear);
 const lab=document.createElement('dialog');lab.id='scene-lab';lab.setAttribute('aria-labelledby','lab-title');
 lab.innerHTML=`<div id="lab-bar"><button id="lab-leave">‹ 返回调试台</button><strong id="lab-title">玩法调试</strong>
   <button id="lab-change" hidden>换场景</button><button id="lab-replay" hidden>重来</button></div>
  <div id="lab-catalogue"><div id="lab-trail"><label>出发岛<select id="lab-from"></select></label>
  <label>目的岛<select id="lab-to"></select></label><span id="lab-distance"></span>
  <input id="lab-search" type="search" autocomplete="off" placeholder="搜索地点、委托或海峡" aria-label="搜索地点、委托或海峡" aria-controls="lab-hits"></div>
  <p>原航程暂停保留。练习使用独立船队，返回后不带走奖励，也不会改写存档或图鉴。</p>
  <div id="lab-results" hidden><div><strong id="lab-count" role="status"></strong>
   <button id="lab-clear">全部场景</button></div><div id="lab-hits"></div></div>
  <div id="lab-list"></div></div><div id="lab-stage" hidden></div>`;
 document.body.append(lab);
 const from=$('lab-from'),to=$('lab-to'),title=$('lab-title'),stage=$('lab-stage'),list=$('lab-list');
 const search=$('lab-search'),hits=$('lab-hits');
 for(const p of [...A.nodes].sort((a,b)=>a.stage-b.stage)){
  from.add(new Option(p.name,p.id));
 }
 let current='',mark='';
 // A named location determines one passage. Keep the return direction
 // when starting from the far end, including the office and pay desk.
 function findSites(){
  const text=search.value.trim();
  hits.replaceChildren();$('lab-results').hidden=!text;list.hidden=!!text;
  if(!text)return;
  const ordered=[A.link(to.value),...A.connections.filter(e=>e.id!==to.value)];
  for(const e of ordered){
   const start=from.value===e.to.id?e.to:e.from,end=other(e,start);
   for(const p of e.zone?[...e.sites,e.zone]:e.sites){
    const q=DeckExpeditions.get(p.id);
    if(!q&&p.kind!=='strait')continue;
    const activity=A.divable(p)?cards.get(p.kind)[1]:q?.label||'经过海峡';
    const words=[p.name,p.id,start.name,end.name,activity,q?.label,q?.title,q?.client,q?.objective].filter(Boolean);
    if(!words.some(v=>v.includes(text)))continue;
    const row=document.createElement('div');row.dataset.place=p.id;
    function action(key,label){
     const b=document.createElement('button');b.textContent=label;b.dataset.play=key;
     b.onclick=()=>{
      from.value=start.id;routes();to.value=e.id;change();play(key,p.id);
     };
     row.append(b);return b;
    }
    const site=action(p.kind,p.name+(q?' · '+q.title:''));
    const detail=document.createElement('small');
    detail.textContent=start.name+' → '+end.name+' · '+activity;
    site.append(detail);
    if(q){action('office','接单');action('delivery','交付');}
    hits.append(row);
   }
  }
  $('lab-count').textContent=hits.childElementCount?'全图找到 '+hits.childElementCount+' 处 · 点地点进入练习':'没找到地点，试试「观星台」或「怀表」';
 }
 search.oninput=findSites;
 search.onkeydown=e=>{
  e.stopPropagation();
  if(e.isComposing)return;
  if(e.key==='Enter'&&!e.repeat)hits.querySelector('button')?.click();
  if(e.key==='Escape'&&search.value){e.preventDefault();$('lab-clear').click();}
 };
 $('lab-clear').onclick=()=>{search.value='';findSites();search.focus();};
 const change=()=>{
  const origin=A.byId(from.value),e=A.link(to.value);
  if(!origin||!e)return;
  $('lab-distance').textContent=(e.sea?e.sea.name+' · ':'')+'危险 '+e.danger+'/8 · '+DeckMotion.formatMiles(e.distance);
  for(const kind of ['wreck','ruin','harvest','fish','strait']){
   const hint=list.querySelector('[data-scene="'+kind+'"] small');
   const trial=exercise(e,origin,kind);
   const count=e.sites.filter(p=>p.kind===kind).length;
   const note=trial.e!==e?' · '+other(trial.e,trial.from).name+'航道':count>1?' 等'+count+'处':'';
   if(hint)hint.textContent=trial.site.name+note;
  }
  if(search.value)findSites();
 };
 const routes=()=>{
  const origin=A.byId(from.value);to.replaceChildren();
  for(const e of adjacent(origin)){
   const dest=other(e,origin);
   to.add(new Option((dest.stage<origin.stage?'返航 · ':'')+dest.name+(e.sea?' · 自由航行':''),e.id));
  }
  change();
 };
 const select=()=>{
  current='';lab.classList.remove('playing');stage.replaceChildren();stage.hidden=true;
  $('lab-catalogue').hidden=false;$('lab-change').hidden=$('lab-replay').hidden=true;
  title.textContent='玩法调试';from.focus({preventScroll:true});
 };
 function play(key,id=''){
  if(!cards.has(key))return;
  if(!lab.open)show();
  current=key;mark=id;lab.classList.add('playing');
  const {e,from:origin,site:stop}=exercise(A.link(to.value),A.byId(from.value),key,id);
  const dest=other(e,origin);
  const url=new URL(location.href);url.hash='';url.search='sandbox=1&seed=171';
  if(query.has('v'))url.searchParams.set('v',query.get('v'));
  url.searchParams.set('scene',key);url.searchParams.set('origin',origin.id);url.searchParams.set('leg',e.id);
  if(key==='kraken')url.searchParams.set('kraken','6');

  if(stop)url.searchParams.set('place',stop.id);
  title.textContent=cards.get(key)[1]+' · '+(stop?stop.name:origin.name+' → '+dest.name);
  const frame=document.createElement('iframe');frame.title=title.textContent;
  frame.id='lab-frame';frame.src=url.href;
  $('lab-catalogue').hidden=true;$('lab-change').hidden=$('lab-replay').hidden=stage.hidden=false;
  stage.replaceChildren(frame);frame.focus();
 }
 function show(){
  if(lab.open)return;
  clear();search.value='';findSites();
  const preset=query.has('lab')&&(query.has('origin')||markedRoute)?plan():null;
  from.value=(preset?.from||DeckDemo.journal.passage.current()).id;
  routes();
  if(preset){
   to.value=preset.e.id;
   if(markedRoute)search.value=bookmark.name;
   change();
  }
  select();lab.showModal();
 }
 function leave(){
  stage.replaceChildren();lab.close();clear();button.focus({preventScroll:true});
 }
 from.onchange=routes;to.onchange=change;
 for(const [label,items] of sections){
  const group=document.createElement('section'),h=document.createElement('h3');
  h.textContent=label;group.append(h);list.append(group);
  for(const [key,name,hint,icon] of items){
   const b=document.createElement('button');b.dataset.scene=key;
   b.innerHTML=DeckCargoArt.icon(icon,'lab-icon')+'<span><b>'+name+'</b><small>'+hint+'</small></span>';
   b.onclick=()=>play(key);group.append(b);
  }
 }
 $('lab-replay').onclick=()=>play(current,mark);$('lab-change').onclick=select;$('lab-leave').onclick=leave;
 lab.oncancel=event=>{event.preventDefault();if(current)select();else leave();};
 button.onclick=show;$('practice-kraken').onclick=()=>play('kraken');
 return {show,play,leave,get visible(){return lab.open||pvp.open;}};
}
// Only the isolated document runs this function. A backward route uses
// a real outbound trail so all regular route locks and pilot checks apply.
function start(d,battle,voyage,damage,fleet){
 // A direct local preview uses the normal merchant, chest and contract
 // controls with one short trip's supplies missing. Never read a save here.
 // The rehearsal uses the first free-route anchorage and the real yard service.
 if(scenario==='refit'){
  const scale=d.life.scale,ps=d.ports.state;
  d.life.scale=0;d.routine.meeting.phase='done';d.advance(22);
  if(query.get('place')!=='early'){
   ps.gold=12000;
   Object.assign(ps.upgrades,{hull:3,fire:3,masts:1,sails:2,galley:1,bay0:1});
   for(const m of DeckRefitSupplies.list)ps.materials[m.id]=m.qty;
   ps.materials.steel=9; // A full set for both the hull and fire protection.
   d.ports.applyRefit();
  }
  if(query.get('place')==='fleet'){
   // A comparison in this isolated rehearsal only. Normal purchases start at zero.
   d.ships.buy('brig8');d.ships.buy('cutter2');
   Object.assign(ps.upgradesByShip.brig8,{sails:1,fire:1});
   d.life.scale=scale;d.shipView.open();return;
  }
  const p=DeckWorld.roadsteads.find(p=>p.stage===2),path=trail(p);
  Object.assign(d.journal.passage.state,{path,stage:p.stage,leg:null,visits:Object.fromEntries(path.map(id=>[id,true]))});
  Object.assign(ps,{docked:null,phase:'sailing',berth:null});
  Object.assign(d.sailing,{north:p.north,east:p.east,docked:false,anchored:true,harborHold:false,speed:0,sail:0,targetSail:0});
  d.advance(.1);d.life.scale=scale;
  d.portView.openYard();
  $(query.get('place')==='paint'?'port-choice-paint':'port-choice-service').click();
  if(query.get('place')==='fire')$('port-content').querySelector('[data-refit-key=fire]')?.click();
  return;
 }
 if(scenario==='trade'){
  const place=query.get('place'),scale=d.life.scale;
  d.life.scale=0;d.routine.meeting.phase='done';d.advance(22);
  if(place==='crew'||place==='journal'){
   d.life.scale=scale;
   $(place==='crew'?'shore-crew-overview':'journal-open').click();return;
  }
  if(place==='berth'){
   // Isolated handover rehearsal: just inside the normal 500-unit
   // pilot radius. The real port button still owns the entire approach.
   d.shore.recall();d.advance(100);d.journal.cancel();
   const p=DeckWorld.ports.find(p=>p.id==='a');
   Object.assign(d.ports.state,{docked:null,phase:'sailing',berth:null});
   d.journal.passage.depart(p.id);
   Object.assign(d.sailing,{north:p.north-470,east:p.east,heading:0,speed:0,sail:0,targetSail:0,anchored:false,docked:false,harborHold:false});
   Object.assign(d.steering,{heading:0,course:0,engaged:false,approaching:false});
   d.advance(.1);d.life.scale=scale;return;
  }
  if(place==='haul'){
   // Isolated samples to try both routes: keep a chest or trade it, and
   // open the fishing coffer without having to finish a battle first.
   const items=['captainChest','pilotChest','coralChest','krakenArm',
    'catch-25','catch-26','catch-27','catch-28','catch-29','catch-30','sharkMeat'];
   d.cargo.receive(items.map((id,i)=>({id,n:1,placement:{to:'main:'+(205+(i%5)*3+Math.floor(i/5)*75)}})),'试航货样');
   d.shore.go('market');d.advance(38);
   const fair=d.ports.stall,seller=fair.status().list.find(g=>g.sellsKey);
   if(seller)fair.select(seller.key);
   $('port-choice-service').click();d.life.scale=scale;return;
  }
  Object.assign(d.life.stock,{food:22,water:28,ammo:144});
  if(place==='tavern'){
   d.routine.needs.forEach(n=>{n.fatigue=36;n.hunger=16;});
   d.shore.go('crew');d.advance(38);d.life.scale=scale;return;
  }
  if(['sell','stall','buyer','exchange','debt'].includes(place)){
   // A few loose wares make both the counter and a partial sale easy to try.
   d.cargo.receive([{id:'pepper',n:1,placement:{to:'main:206'}},
    {id:'flag',n:1,placement:{to:'main:211'}},
    {id:'food',n:['stall','exchange'].includes(place)?50:16,placement:{to:'main:218'}}],'试航货样');
  }
  if(place==='merge'){
   // Two whole, partly used provisions for testing overflow in the shop.
   d.life.stock.food=0;
   d.cargo.receive([{id:'food',n:40,placement:{to:'main:208'}},
    {id:'food',n:32,placement:{to:'main:216'}}],'试航备餐');
  }
  d.shore.go(place==='board'?'board':'market');d.advance(38);
  d.life.scale=scale;
  if(['stall','buyer','seller','renown','empty','counter','sell','merge','wanderer','debt','exchange'].includes(place)){
   const fair=d.ports.stall;
   if(['stall','exchange'].includes(place))d.ports.state.markets.a.water=40;
   if(place==='debt'){
    fair.status();
    const ledger=d.ports.state.stall;
    ledger.points.sailor=DeckStall.bottom;ledger.turnout={sailor:2};delete ledger.queues.a;
   }
   const lineup=fair.status().list;
   const carries=!['buyer','wanderer'].includes(place);
   const faction=place==='sell'?'underworld':place==='wanderer'?'wanderer':'sailor';
   const first=lineup.find(g=>g.carries===carries&&g.group===faction);
   if(first)fair.select(first.key);
   if(place==='empty')d.ports.state.stall.queues.a.open.length=0;
   if(place==='renown')Object.assign(d.ports.state.stall.points,{sailor:28,guild:50,noble:8,underworld:-16,wanderer:80});
   $('port-choice-service').click();
   if(place==='renown')$('stall-renown').click();
  }
  return;
 }
 if(!cards.has(scenario))return;
 const {from,to,e,path,site}=plan(),r=d.journal.passage,s=d.sailing,ps=d.ports.state;
 // Start parallel to the quay, keeping the stern clear of the jetty.
 const {bearing}=DeckJournal,heading=scenario==='chart'&&!from.boat?0:bearing(from,to);
 const outfitter=scenario==='outfitter';
 const office=scenario==='office'||scenario==='delivery'||outfitter,chart=scenario==='chart';
 const port=scenario==='delivery'?to:from;
 if(port===to){if(e.from===from)path.push(to.id);else path.pop();}
 Object.assign(r.state,{path,stage:port.stage,visits:Object.fromEntries(path.map(id=>[id,true]))});
 const night=scenario==='strait'&&query.get('night')==='1';
 d.life.seconds=(night?21:11)*3600;d.routine.meeting.phase='done';d.routine.meeting.day=d.life.day;
 d.routine.fallChance=d.routine.illnessChance=0;d.social.state.enabled=false;
 d.voyage.ships.length=0;
 const moored=office&&!port.boat;
 Object.assign(ps,{docked:moored?port.id:null,phase:moored?'moored':chart&&!port.boat?'awaiting':'sailing',berth:null});
 Object.assign(s,{north:port.north,east:port.east,heading,docked:moored,anchored:true,harborHold:moored,sail:0,targetSail:0,speed:0});
 Object.assign(d.steering,{heading,course:heading,owner:7});
 d.shore.state.port=null;d.shore.update(0);
 if(!moored)for(const c of d.sim.crew)c.portAway=false;
 function sign(p,complete=false){
  const q=DeckExpeditions.get(p.id);
  if(!q)return;
  r.state.jobs[p.id]={from:from.id,caught:complete&&!A.divable(p)?q.need:0,paid:0,serial:d.life.catchSerial||0};
  if(complete&&A.divable(p))r.state.salvage[p.id]=q.targets.slice(0,q.need);
 }
 if(outfitter){
  if(moored){d.advance(10);d.shore.go('market');d.advance(45);}
  ps.gold=1200;
  if(d.portView.openMarket())$('store-diving').click();
  return;
 }
 if(office){
  const marks=e.zone?[...e.sites,e.zone]:e.sites;
  const selected=marks.find(p=>p.id===query.get('place')&&DeckExpeditions.get(p.id));
  if(scenario==='delivery')for(const p of selected?[selected]:marks)sign(p,true);
  if(moored){
   d.advance(10);d.shore.go('board');d.advance(45);
  }
  d.portView.surveys.open(scenario==='office'?e.id:'pay');
  if(selected){
   const row=$('survey-list').querySelector('[data-site="'+selected.id+'"]');
   if(row){
    row.classList.add('rehearsal');
    row.scrollIntoView({block:'center'});row.querySelector('button').focus({preventScroll:true});
   }
  }
  return;
 }
 if(chart){
  s.anchored=!!port.boat;s.harborHold=!s.anchored;
  if(query.get('free')!=='1')sign(site||e.sites.find(p=>p.kind==='ruin')||e.sites.find(A.divable)||e.sites[0]);
  const haunt=e.sea?.hazards.find(h=>h.id===query.get('haunt'));
  if(haunt){
   // Rehearse the real approach, without injecting an encounter or a
   // sighting. The lookout, two patrols and trigger still use world space.
   const aim=bearing(from,to);
   const start=DeckTactics.offset({...haunt,heading:aim},-haunt.r-430,0);
   Object.assign(s,start,{heading:aim,sail:1,targetSail:1,speed:11,anchored:false,harborHold:false});
   Object.assign(d.steering,{heading:aim,course:aim});
   d.fte.state.encounterDone=true;
   d.voyage.region=DeckWorld.environment(s.north,s.east,s.time).region;
   if(d.journal.select(r.waterTarget(haunt))){
    Object.assign(r.state.leg,{kraken:false,giant:false});
    r.update(.01);return;
   }
  }
  const islet=e.islands?.find(p=>p.id===query.get('anchorage'));
  if(islet){
   r.commit(islet);
   Object.assign(r.state.leg,{spawned:e.enemies,kraken:false,giant:false});
   const h=DeckJournal.bearing(from,islet);
   Object.assign(s,{north:islet.north,east:islet.east,heading:h});
   Object.assign(d.steering,{heading:h,course:h});
   r.update();d.advance(1);
   if(query.get('view')==='ship')return;
  }
  d.advance(.05);
  if(port.boat&&query.get('view')==='ship')return;
  $('map-open').click();
  if(query.get('overview')==='1')$('chart-overview').click();
  return;
 }
 const diving=A.divable(site),stop=diving||site?.kind==='fish';
 const t=stop?0:scenario==='strait'?A.along(site,from,to)-(night?.007:.067):
  scenario==='shoal'?A.along(site,from,to)-.06:scenario==='route'?.145:.43;
 const place=stop?DeckTactics.offset({...site,heading},site.kind==='fish'?-100:-175,0):A.point(from,to,t);
 const sail=stop?0:night?.5:1;
 Object.assign(s,place,{sail,targetSail:sail,anchored:stop,speed:12*sail,harborHold:false});
 if(stop)sign(site);
 r.commit(stop?site:to);
 const leg=r.state.leg;
 if(scenario!=='route'&&scenario!=='shoal'){leg.spawned=e.enemies;leg.kraken=false;}
 if(scenario==='salvage')return DeckSalvageDemo(d,voyage,fleet,leg,query.get('drill'));
 if(stop){
  r.update();d.advance(.12);
  if(scenario==='outfit'||scenario==='trench'){
   const gear=d.ports.diveGear.locker();
   for(const q of DeckDiveGear.catalogue)gear.owned[q.id]=2;
   if(scenario==='outfit'){d.dive.launch();return;}
   gear.captain=['tank','fins','knife'];gear.crew=['valve','net','pick'];
  }
  if(diving&&d.dive.launch(true)){
   // Start each site at the first playable moment of its signed dive.
   const v=d.dive.state;d.advance(DeckDive.transition+.12);
   if(scenario==='trench'){
    Object.assign(v.captain,{x:1000,y:1545});Object.assign(v.crew,{x:930,y:1520});
    d.advance(.05);
   }else if(scenario==='shark'){
    Object.assign(v.captain,{x:718,y:478});Object.assign(v.crew,{x:657,y:392});
    Object.assign(v.sharks[0],{x:958,y:478,dir:-1,cooldown:0});v.elapsed=4;v.o2=DeckDive.air-v.elapsed;
   }else if(scenario==='dive-skeleton'){
    v.sharks=[]; // Isolate the sword exercise from passing shark patrols.
    const p=v.skeletons[0];
    Object.assign(v.captain,{x:p.x-84,y:p.y});
    Object.assign(v.crew,{x:p.x-155,y:p.y-30});
    d.advance(.04);
   }else if(['breath','ladder','rescue'].includes(scenario)){
    // The practice presets still collect through normal proximity and
    // settle on the same ship, with no credit written to the main voyage.
    const first=v.nodes.find(q=>q.id===0);
    Object.assign(v.captain,{x:first.x,y:first.y});d.advance(1.45);
    if(scenario==='ladder')d.dive.recall();
    else{
     if(scenario==='rescue'){
      v.sharks=[];
      const p=v.skeletons[0],x=v.captain.x+63,y=v.captain.y;
      Object.assign(p,{x,y,home:{x,y}});
     }
     v.o2=scenario==='breath'?8:4;v.elapsed=DeckDive.air-v.o2;d.advance(.03);
    }
   }
  }
 }else if(scenario==='kraken'){
  leg.krakenSeen=true;
  d.kraken.start({practice:true,count:6});
 }else if(scenario==='giant'){
  leg.giantSeen=true;
  d.giant.start({practice:true});
 }else if(scenario==='encounter'){
  voyage.ambush(leg,A.point(from,to,.49,-400),from);
 }else if(scenario==='shoal'){
  // Match the pilot at this bend, in either direction, before the
  // first ship rises. The bearing between the two ports cuts the bend.
  const course=bearing(s,r.ahead(to));
  s.heading=d.steering.heading=d.steering.course=course;
  sign(site);
  d.fte.state.encounterDone=true;
  d.voyage.region=DeckWorld.environment(s.north,s.east,s.time).region;
  r.update(.001);
 }else if(scenario==='skeleton'){
  // A rehearsal starts at sea, without crossing a weather boundary.
  d.voyage.region=DeckWorld.environment(s.north,s.east,s.time).region;
  battle.start('skeleton');
 }else if(['ram','board','battle'].includes(scenario)){
  const close=scenario==='battle'&&query.get('drill')==='crew';
  const gunnery=scenario==='battle'&&query.get('drill')==='guns';
  const victory=scenario==='battle'&&query.get('drill')==='victory';
  const crossfire=scenario==='battle'&&query.get('drill')==='crossfire';
  const fire=scenario==='battle'&&query.get('drill')==='fire';
  const seabed=scenario==='battle'&&(victory||query.get('drill')==='seabed');
  battle.start(seabed||fire?'practice':({ram:'far',board:'near',battle:'duel'})[scenario],false,close||gunnery||crossfire||fire);
  const foe=d.duel.foe;
  foe.planks=6+2*e.danger;
  if(scenario==='battle'){
   // Put the damaged starboard side in view for this rehearsal. Actual
   // encounters retain their patrol position, heading and damage.
   Object.assign(foe,DeckTactics.offset(s,close||gunnery?30:185,close?-300:gunnery?-505:-495),{heading:s.heading,course:s.heading});
   // Start the approach inside the bank, with an outward component.
   // After these initial positions both ships use the normal combat helm.
   if(query.get('drill')==='boundary'&&e.track&&r.boundary){
    const t=.52,axis=A.point(from,to,t),tangent=bearing(axis,A.point(from,to,t+.01));
    let candidate;
    for(let side=1;side<=2;side++){
     const sign=side===1?-1:1;
     for(let off=A.radius-260;off>2100;off-=100){
      const p=A.point(from,to,t,sign*off),wall=r.boundary.sample(p);
      if(wall.kind!=='channel'||wall.clearance<250||wall.clearance>440)continue;
      const h=DeckTactics.norm(tangent+sign*30);
      const own=DeckTactics.offset({...p,heading:tangent},-230,-sign*600);
      if(r.boundary.sample(own).clearance<660||
         DeckWorld.obstacles().some(q=>Math.min(DeckWorld.dist(q,p),DeckWorld.dist(q,own))<q.r+610))continue;
      candidate={p,h,own};break;
     }
     if(candidate)break;
    }
    if(candidate){
     Object.assign(s,candidate.own,{heading:tangent,speed:8});
     Object.assign(d.steering,{heading:tangent,course:tangent});
     Object.assign(foe,candidate.p,{heading:candidate.h,course:candidate.h,speed:9});
    }
   }
   Object.assign(d.duel,DeckTactics.relative(s,foe));
   if(fire){
    // Stand down the automatic party only in this explicit fire drill.
    // The player can bring them back through the usual rescue toggle.
    if(d.rescue.enabled)document.getElementById('auto-rescue').click();
    for(const [band,section] of [[0,1],[2,3]]){
     damage.ignite(d.modules.find(m=>m.side===1&&m.band===band&&m.section===section));
    }
    foe.hull.ignite(1,1);
   }else if(crossfire){
    // Two ordinary captains, already alongside. Both ships use the live
    // helm, damage, gun crews and fire control from here on.
    const alongside=side=>({...DeckTactics.offset(s,-7*DeckTactics.metre,side*56*DeckTactics.metre),
      heading:s.heading,course:s.heading,speed:s.speed});
    Object.assign(foe,alongside(-1));
    Object.assign(d.duel,DeckTactics.relative(s,foe));
    fleet.encounterAt({...alongside(1),name:'海隼号',danger:e.danger});
   }else if(gunnery){
    foe.observeCrew='guns';foe.reload=7;
   }else if(seabed){
    // Start late in the damage drill. The regular hull solver and
    // combat camera take it all the way through to the wreck handoff.
    // Keep the seabed inspection moored. The victory replay sails past it.
    if(victory)Object.assign(s,{speed:4,sail:.5,targetSail:.5,anchored:false});
    else Object.assign(s,{speed:0,sail:0,targetSail:0,anchored:true});
    Object.assign(foe,DeckTactics.offset(s,150,-525),{speed:0,planks:0});
    for(let i=0;i<5;i++){
     foe.hull.hit(1,2,i,2);
     foe.hull.flooding.ingress(i,1,.54);
    }
    foe.hull.hit(1,1,3,2);
    Object.assign(d.duel,DeckTactics.relative(s,foe));
   }else if(close){
    foe.observeCrew=true;
    const x=foe.crew[3].x;
    foe.hull.hit(1,0,2,2,x);
    DeckEnemyCrew.splinters(foe,x,1,0);
   }else for(const section of [1,3]){
    foe.hull.hit(1,2,section,2);
    if(query.get('drill')==='both'){
     const plate=d.modules.find(m=>m.side===-1&&m.band===2&&m.section===section);
     damage.hit(-1,plate,2);
    }
   }
   d.advance(.12);
  }
 }else if(scenario==='current'){
  const mid=A.point(from,to,.6);
  const whirl=[...A.currents].sort((a,b)=>DeckWorld.dist(a,mid)-DeckWorld.dist(b,mid))[0];
  const side=(to.north-from.north)*(whirl.east-from.east)-(to.east-from.east)*(whirl.north-from.north);
  Object.assign(s,A.point(from,to,Math.max(.28,Math.min(.78,A.along(whirl,from,to))),Math.sign(side)*(A.radius-54)));
  s.heading=DeckTactics.norm(heading+Math.sign(side)*62);d.steering.heading=d.steering.course=s.heading;
 }else d.journal.select(to);
}
// Rehearsals control the draw only. The real hook, hold and settlement
// paths are shared with regular play. No scenario query affects a voyage.
const catchDraw=scenario==='fish'&&query.get('drill')==='coffer'?()=>.99:undefined;
let haulIndex=0;
const salvageDraw=scenario!=='salvage'||!query.has('drill')?undefined:
 query.get('drill')==='treasure'?()=>(haulIndex++===0 ? .8 : .62):()=>0;
return {mount,preview,scenario,plan,start,catchDraw,salvageDraw,fleet:preview&&scenario==='refit'&&query.get('place')==='fleet'};
})();
