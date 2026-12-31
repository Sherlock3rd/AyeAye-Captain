/* The queue and reputation book share the same market session. This layer
   holds no goods, money or points. */
window.DeckStallView=(()=>{
 'use strict';
 const {icon}=DeckCargoArt,G=DeckGoods;
 const needs=g=>g.needs.map(k=>G.groups[k]).join('、');
 const names={favor:'让利',fair:'原价',press:'争价'};
 const cash=n=>n>0?'收 '+n:n<0?'付 '+(-n):'抵清';
 const signed=n=>n>0?'+'+n:String(n);
 const rank=r=>r.level?'Lv.'+r.level+' '+r.title:r.title;
 const emblems={sailor:'rope',guild:'cargo',noble:'crown',underworld:'dice',wanderer:'boots'};
 const meter=(rep,gain=0)=>{
  const scale=n=>rep.next!=null?Math.max(0,Math.min(100,100*(n-rep.min)/(rep.next-rep.min))):100;
  return `<span class="renown-track${gain<0?' losing':''}${rep.penalty?' debt':''}"><i style="width:${scale(rep.points+gain)}%"></i><b style="width:${scale(rep.points)}%"></b></span>`;
 };
 const progress=r=>r.next!=null?r.points+' / '+r.next:'已满级';
 function portrait(g,cls){
  const art=DeckStall.portraits[g.portrait];
  return `<span role="img" class="${cls}" aria-label="${g.name}" data-portrait="${g.portrait}" data-ink-key="${art}">
    <img alt="" draggable="false" src="${DeckCharacterArt.urls[art]}"></span>`;
 }
 function create({view,ports,choose,hasOrder}){
  const q=sel=>view.querySelector(sel);
  const popup=document.createElement('dialog');
  popup.id='stall-book';popup.className='cargo-window';popup.setAttribute('aria-labelledby','stall-book-title');
  document.body.append(popup);
  let status=null,action=null;
  function close(){
   if(popup.open)popup.close();
   action=null;
  }
  function open(kind,title,body){
   popup.dataset.kind=kind;
   popup.innerHTML=`<div class="book-head"><h2 id="stall-book-title">${title}</h2><button data-book-close aria-label="返回摊位">×</button></div>${body}`;
   if(!popup.open)popup.showModal();
   popup.scrollTop=0;
  }
  function book(group){
   const reps=ports.stall.reputation();
   const selected=reps.find(r=>r.id===group)||reps[0];
   const cards=reps.map(r=>`<button data-faction="${r.id}" aria-pressed="${r===selected}">
    ${icon(emblems[r.id])}<strong>${r.name}</strong><span>${rank(r)}</span>${meter(r)}<small>${progress(r)}</small></button>`).join('');
   const ranks=selected.ranks.map(r=>`<li class="${r.active?'earned':''} ${r.level===selected.level?'current':''}">
    <b>${r.level}</b><strong>${r.title}</strong><span>${r.text}</span><small>${r.active?'已生效':r.at+' 声望'}</small></li>`).join('');
   const penalties=DeckStall.penalties.map(p=>`<p class="${selected.penalty===p?'current':''}"><b>${p.at}　${p.title}</b> ${p.text}</p>`).join('');
   const hint=selected.penalty?'再获 '+(-selected.points)+' 点恢复初识':selected.next!=null?'再获 '+(selected.next-selected.points)+' 声望升级':'全部加成已解锁';
   open('reputation','客群声望',`<section id="renown-list">${cards}</section>
    <section id="renown-levels"><h3>${selected.name} <span>${hint}</span></h3>
     <details ${selected.penalty?'open':''}><summary>负声望与来客变化${selected.penalty?' · '+selected.title:''}</summary>
      ${penalties}<p>抵触时仍有客人偶尔上门。给他们让利能修复关系，来客数量在下一批更新。</p></details>
     <ol>${ranks}</ol>
     <p>同一客群在各地共享声望。原价 +4，让利 +8，争价 −4，另计客群加成。降级后失去对应加成。议价按桌上双方愿意交易的货值总和计算，最后只收付差额。</p>
    </section>`);
  }
  function list(){
   return status.list.map((g,i)=>`<button data-guest="${g.key}" data-group="${g.group}" aria-pressed="${!i}"
    title="${g.faction} · ${g.name} · 收购${needs(g)}，预算 ${g.budget} 金 · ${g.carries?'带货 '+g.pieces+' 件'+(g.sellsKey?'，有宝箱钥匙':''):'只收货'}">
    ${portrait(g,'guest-token')}<span><b>${g.name}</b><small>${g.faction} · ${g.returning?'回头客':g.rep.penalty?g.rep.title:'Lv.'+g.rep.level}</small></span>
    <em class="${g.carries?'brings':'wants'}">${g.sellsKey?'售钥匙':g.carries?'带货 '+g.pieces:'只收货'}</em></button>`).join('');
  }
  function queue(){
   open('queue','候客名单 · '+status.count+' 位',`<p class="queue-copy">带货 ${status.carriers} 位　只收货 ${status.onlyBuyers} 位　·　下批约 ${status.remaining}后到</p>
    <div class="stall-line">${list()||'本批来客已全部接待完毕。'}</div>`);
  }
  function ask(key,decline=false){
   const active=status.active;
   if(!active||(!decline&&key===active.key)){close();return;}
   if(!decline&&!hasOrder()){close();choose(key,false);return;}
   action={key,decline,previous:active.key};
   open('confirm',decline?'婉拒这位客人？':'换一位客人？',
    `<div class="stall-question"><p>${decline?active.name+' 将离开本批队伍，声望不变。':active.name+' 会留在队伍里。'}
     ${hasOrder()?'本单货物将放回原处，不收付金币。':''}</p>
     <div><button data-book-close>继续接待</button><button id="stall-accept" class="hold-gold">${decline?'确认婉拒':'换人接待'}</button></div></div>`);
  }
  popup.onclick=e=>{
   const btn=e.target.closest('button');if(!btn||!btn.isConnected)return;
   if(btn.dataset.guest){ask(btn.dataset.guest);return;}
   if(btn.dataset.faction){book(btn.dataset.faction);popup.querySelector('[aria-pressed=true]').focus({preventScroll:true});return;}
   const plan=action;close();
   if(btn.id==='stall-accept'&&plan&&plan.previous===status.active?.key)choose(plan.key,plan.decline);
  };
  function handle(btn){
   if(btn.dataset.guest)ask(btn.dataset.guest);
   else if(btn.id==='stall-guests')queue();
   else if(btn.id==='stall-renown'||btn.id==='stall-rep')book(status.active?.group);
   else if(btn.id==='stall-decline'&&status.active)ask(status.active.key,true);
   else return false;
   return true;
  }
  function timer(t){
   const text='下批约 '+t.remaining+'后到';
   for(const el of view.querySelectorAll('.stall-time')){
    el.textContent=text;
    el.title='每 3 个航海日换一批，下批在第 '+t.nextDay+' 日零时抵达。游戏暂停时倒计时同步暂停。';
   }
  }
  function render(next){
   status=next;
   const {active:g,count,carriers,onlyBuyers,capacity}=status;
   view.dataset.guest=g?g.carries?'both':'buyer':'none';
   q('#stall-count').textContent=count;
   q('#stall-split').textContent='带货 '+carriers+' · 只收货 '+onlyBuyers;
   q('#stall-guests b').textContent='来客 '+count+' 位';
   q('#stall-guests small').textContent='带货 '+carriers+' / 只收 '+onlyBuyers;
   const line=q('#stall-line'),scroll=line.scrollTop;
   line.innerHTML=list()||'<p>本批 '+capacity+' 位来客已全部接待完毕。</p>';
   line.scrollTop=scroll;
   const stage=q('#stall-scene');
   const key=g?.key||'empty';
   if(stage.dataset.active!==key){
    stage.dataset.active=key;
    stage.innerHTML=g?`${DeckCharacterArt.html(6,'stall-captain','杰克')}${portrait(g,'stall-figure')}<div class="stall-talk">
      <div><span>${g.faction} · ${g.carries?'买卖':'只收货'}</span><b>${g.name}</b></div><p>${g.voice}</p></div>`:
     '<div class="stall-empty"><h3>客人都散了</h3><p class="stall-time"></p><p>可以收摊出航，也可以继续补给或理货。</p></div>';
   }
   timer(status);
  }
  function terms(bill){
   const guest=status.active;
   if(!guest)return '';
   const rep=guest.rep,gain=bill?.gain||0;
   const buttons=(bill?.options||DeckStall.prices(0,0,rep)).map(o=>{
    const short=o.net>guest.budget?'超预算':-o.net>ports.state.gold?'钱不足':'';
    const limited=o.term==='press'&&rep.points===DeckStall.bottom;
    const hint=limited?'声望已到底':o.volume?'声望 '+signed(o.gain):
     o.term==='favor'?'声望上升':o.term==='press'?'声望下降':'正常成交';
    const rate=o.percent?' '+signed(o.percent)+'%':'';
    return `<button data-term="${o.term}" aria-pressed="${(bill?.term||'fair')===o.term}" ${o.feasible?'':'disabled'}
     class="${short?'over':''}" title="${names[o.term]+(rate?' · 双方货值之和 ×'+rate:'')} · ${hint}">
     <span>${names[o.term]+rate}</span><b>${o.volume?cash(o.net):'—'}</b><small>${short||hint}</small></button>`;
   }).join('');
   const change=bill?.after&&bill.after.title!==rep.title;
   const desc=rep.penalty?'进货贵 '+rep.penalty.extra+'% · 收购价低 '+rep.penalty.cut+'%':rep.ranks[rep.level-1].text;
   const next=change?(gain>0?'升至':'降至')+bill.after.title+' · '+(bill.after.penalty?'进货贵 '+bill.after.penalty.extra+'%':bill.after.ranks[bill.after.level-1].text):desc;
   return `<div class="stall-terms" aria-label="整单议价">${buttons}</div>
    <button id="stall-rep" aria-haspopup="dialog" title="查看全部声望加成与减益">
     <span>${guest.faction} · ${rank(rep)} <em>${progress(rep)}${gain?' '+signed(gain):''}</em></span>
     ${meter(rep,gain)}<small>${next} ›</small></button>`;
  }
  function respond(bill){
   const g=status.active,line=q('.stall-talk p');
   if(!line||!g)return;
   if(!bill?.table)line.textContent=g.voice;
   else if(!bill.quantity)line.textContent='桌上这些我不收。我只要'+needs(g)+'。';
   else if(bill.net>g.budget)line.textContent='我只有 '+g.budget+' 金。'+(g.carries?'便宜点，或挑点我的货？':'少给我一件或便宜点？');
   else if(!bill.packed)line.textContent='船舱还装得下吗？先腾个位置吧。';
   else if(bill.balance<0)line.textContent='金币不够？你还有别的货吗？';
   else if(bill.skipped)line.textContent='有 '+bill.skipped+' 件我不收，你留着吧。其余的咱们照谈。';
   else if(bill.term==='favor')line.textContent='你肯让 '+(-bill.delta)+' 金，这份人情我记下了。';
   else if(bill.term==='press')line.textContent='再让你 '+bill.delta+' 金？行吧，这笔账我可记下了。';
   else line.textContent=bill.net>0?'我补给你 '+bill.net+' 金，成交吗？':bill.net<0?'你再付我 '+(-bill.net)+' 金，就这么定？':'两边正好抵清，咱们换吧。';
  }
  return {render,timer,terms,handle,close,book,respond};
 }
 return {create};
})();
