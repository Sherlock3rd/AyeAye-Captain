/* The ship profile is also the control surface. Each cell below the rig is a
   native button, ordered as in DeckMonitor from the stern to the bow. */
(function(root){
'use strict';
// Use the same ship plates as the loading screen and the fleet register.
// Only the room buttons are hit targets, including the wheelhouse over the stern.
const icons={
 wheelhouse:'hudHelm',captain:'officer',aftDeck:'hudAnchor',mainDeck:'hudShip',
 foreDeck:'hudSpy',chart:'hudMap',berths:'bedding',infirmary:'bandage',
 hold:'cargo',galley:'pot',magazine:'ammo',hull:'lumber',masts:'rope',sails:'sail100',fire:'hudFireball',pumps:'valve'
};
function emblem(item){
 if(icons[item.key])return DeckIcons.icon(icons[item.key],'refit-emblem');
 const bay=item.unit==='bay';
 return '<svg class="refit-emblem" aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'+
  (bay?'<path d="M5 4v13q0 6 11 11 11-5 11-11V4M5 11h22m-17 5q3-2 6 0t6 0m-10 5q2-1 4 0t4 0"/>':
   '<path d="M7 28 15 4M17 28 25 4M8 24h10m-8-5h10m-8-5h10M13 9h10"/>')+'</svg>';
}
// Refit supplies are separate from ordinary trading goods. Give them their
// own marks so a roll of windcloth is never quoted as ordinary cargo canvas.
const marks={
 ironwood:'<path fill="#91572f" d="M3 12 16 3l5 6-13 10ZM3 18 17 9l4 3-13 10Z"/><path d="M3 12l5 3 13-9M8 15v4m0 3v-3l13-9M6 10l5 3M14 4l4 4" fill="none" stroke="#efc37f"/>',
 steel:'<path fill="#69818a" d="M2 15l2-5 12-6 5 3 1 6-13 7Z"/><path fill="#d0d7cf" d="M4 10l12-6 5 3-12 6Z"/><path d="M9 13v7l13-7-1-6Z" fill="#435764"/><path d="m14 4 4 4M7 9l5 3" stroke="#fff0c8"/>',
 sailcloth:'<path fill="#fff1c8" d="M3 16 7 5q0-2 3-2h10l-4 14Z"/><path fill="#b79460" d="M3 16q1-4 4-2l11 2-1 5-12-1q-3-1-2-4"/><path d="M16 16q-3 5 1 5m-6-7 3-10M8 9q5 1 6-2t3 0" stroke="#753e2c" fill="none"/>'
};
function supply(key){
 if(key==='gold')return DeckIcons.icon('gold','refit-material');
 return marks[key]?'<svg class="refit-material" viewBox="0 0 24 24" aria-hidden="true" stroke="#593920" stroke-width="1.1" stroke-linejoin="round">'+marks[key]+'</svg>':'';
}
function add(host,tag,cls,label){
 const node=document.createElement(tag);
 if(cls)node.className=cls;
 if(label!=null)node.textContent=label;
 host.append(node);
 return node;
}
function group(host,cls,name){
 const bar=add(host,'div',cls);
 bar.setAttribute('role','group');
 bar.setAttribute('aria-label',name);
 return bar;
}
function costs(host,item,gold){
 const box=add(host,'div','refit-cost');
 const heading=add(box,'div','refit-cost-heading');
 add(heading,'b','','强化消耗');
 add(heading,'span','','持有 / 需要');
 function line(key,name,have,need){
  const row=add(box,'div','refit-resource');
  const label=add(row,'span','refit-resource-name');
  label.innerHTML=supply(key);
  label.append(name);
  const amount=add(row,'b');
  add(amount,'span',need>have?'refit-short':'',have);
  amount.append(' / '+need);
 }
 if(item.gold)line('gold','金币',gold,item.gold);
 for(const part of item.materials)line(part.key,part.name,part.have,part.need);
 for(const mat of item.futureMaterials){
  const hint=add(box,'div','refit-source');
  const title=add(hint,'div','refit-heading');
  const label=add(title,'b','refit-resource-name');
  label.innerHTML=supply(mat.key);
  label.append(mat.start+' 级起 · '+mat.name);
  add(title,'span','','持有 '+mat.have);
  add(hint,'span','',mat.source);
 }
}
function detail(host,item,quote,confirm){
 host.replaceChildren();
 const maxed=item.level===item.max;
 host.dataset.refitDetail=item.key;
 host.classList.toggle('refit-maxed',maxed);
 const title=add(host,'div','refit-heading refit-title');
 title.innerHTML=emblem(item);
 add(title,'h3','',item.unit==='bay'?'水密舱 · '+item.name:item.name);
 add(title,'b','refit-rank',item.level+' / '+item.max+' 级');
 const steps=add(host,'div','refit-steps');
 steps.setAttribute('aria-hidden','true');
 for(let n=1;n<=item.max;n++){
  const step=add(steps,'i',n<=item.level?'done':n===item.level+1?'next':'');
  if(n===item.materialStart)step.classList.add('later');
 }
 const stages=add(host,'div','refit-stages');
 add(stages,'span','','1–'+(item.materialStart-1)+' 级仅需金币');
 add(stages,'span','',item.materialStart+'–'+item.max+' 级追加材料');
 for(const metric of [item,item.secondary]){
  if(!metric)continue;
  const stats=add(host,'div','refit-stat');
  add(stats,'b','',metric.stat);
  add(stats,'strong','',metric.current);
  if(!maxed){
   add(stats,'span','','→');
   add(stats,'strong','refit-gain',metric.next);
  }
 }
 add(host,'p','refit-description',item.description);
 if(maxed){
  const yard=add(host,'div','refit-yard');
  const plate=add(yard,'img');
  plate.alt='';
  plate.draggable=false;
  plate.src=DeckPortArt.yard;
 }else costs(host,item,quote.gold);
 if(!maxed&&!item.ok)add(host,'p','refit-short',item.reason);
 const button=add(host,'button','',maxed?'已满级':'强化至 '+(item.level+1)+' 级');
 button.id='refit-upgrade';
 button.disabled=maxed||!item.ok;
 button.onclick=()=>confirm(button,item);
}
function create({ports,panel,refresh}){
 const $=id=>document.getElementById(id);
 let active='mainDeck';
 function render(safe){
  const quote=ports.refit(),items=quote.items;
  const content=$('port-content'),feedback=$('port-feedback');
  $('port-title').textContent='船只改造';
  $('port-subtitle').textContent=ports.port()?.name||'航行中';
  $('port-overview').innerHTML=DeckIcons.icon('gold');
  $('port-overview').append(quote.gold+' 金币');
  feedback.textContent='';
  const view=add(content,'section','refit-plan');
  view.dataset.vessel=quote.shipId;
  const head=add(view,'div','refit-heading');
  add(head,'h3','',quote.shipName);
  add(head,'span','','点选部位预览强化');
  const drawing=add(view,'div','refit-drawing');
  const sky=add(drawing,'div','refit-sky');
  const plate=add(sky,'img','refit-rig');
  plate.alt='';
  plate.draggable=false;
  plate.src=DeckShipImages[quote.shipId];
  const body=add(drawing,'div','refit-hull');
  const buttons=new Map();
  const inspector=add(content,'section','refit-detail');
  inspector.id='refit-detail';
  inspector.setAttribute('aria-live','polite');
  function apply(button,action){
   if(!panel.open||!button.isConnected||button.disabled)return;
   button.disabled=true;
   action();
   refresh();
   feedback.textContent=ports.state.message;
   feedback.scrollIntoView({block:'nearest'});
   const renewed=$(button.id);
   (renewed?.disabled?content.querySelector('[aria-pressed=true]'):renewed)?.focus({preventScroll:true});
  }
  function select(item){
   active=item.key;
   for(const [key,b]of buttons)b.setAttribute('aria-pressed',String(key===active));
   feedback.textContent='';
   detail(inspector,item,quote,(b,i)=>apply(b,()=>ports.upgrade(i.key,i.level,quote.shipId)));
  }
  function part(host,item){
   const b=add(host,'button','refit-part');
   buttons.set(item.key,b);
   b.dataset.refitKey=item.key;
   b.setAttribute('aria-controls',inspector.id);
   b.setAttribute('aria-label',item.name+' '+item.level+' 级');
   if(item.unit!=='bay')b.innerHTML=emblem(item);
   const text=add(b,'span');
   add(text,'b','',item.name);
   add(text,'span','refit-level',item.level===item.max?'满级':item.level+' 级');
   b.onclick=()=>{
    select(item);
    // Bring the quote and confirmation into view on a short phone. The
    // desktop inspector already fits, so this leaves the chart in place.
    $('refit-upgrade').scrollIntoView({block:'nearest'});
   };
  }
  for(const deck of [-1,0,1,2]){
   const rooms=items.filter(i=>i.unit==='room'&&i.deck===deck);
   if(!rooms.length)continue;
   const row=group(deck<0?sky:body,'refit-deck',['舵楼','露天甲板','生活甲板','底舱'][deck+1]);
   row.dataset.deck=deck;
   for(const room of rooms)part(row,room);
  }
  const watertight=group(drawing,'refit-bays','水密舱');
  for(const bay of items.filter(i=>i.unit==='bay'))part(watertight,bay);
  const caption=add(view,'div','refit-heading refit-ship-label');
  add(caption,'b','','整船强化');
  add(caption,'span','','仅本船生效，换回保留');
  const ship=group(view,'refit-systems','整船强化');
  for(const system of items.filter(i=>i.unit==='ship'))part(ship,system);
  select(items.find(i=>i.key===active)||items[0]);
  const repair=add($('port-actions'),'div','refit-repair'),cost=ports.repairCost();
  add(repair,'span','',cost?'船壳、桅杆、船舵修复与排水':'船体与设备完好');
  const fix=add(repair,'button','',cost?'确认维修 · '+cost+' 金币':'无需维修');
  fix.id='port-repair';
  fix.disabled=!safe||!cost||cost>quote.gold;
  fix.onclick=()=>apply(fix,()=>ports.repair());
 }
 return {render};
}
root.DeckRefitView={create};
})(window);
