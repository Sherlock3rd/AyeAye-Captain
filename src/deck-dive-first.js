/* Silver Shoal uses normal cargo keys and permanent cache ids. Only a
 * recovered item advances the voyage. Three captain finds are a hint. */
(function(root){
'use strict';
const is=site=>site?.id==='first-salvage'&&site.kind==='harvest';
const loot=[
 [505,394,'shell','pearl',1], [330,360,'crystal','jade',1],
 [640,535,'shell','pearl',1], [456,590,'crystal','ruby',1],
 [227,571,'shell','shrimp',1], [99,427,'chest','ring',1],
 [787,321,'crystal','jade',1], [983,533,'shell','pearl',1],
 [791,752,'chest','watch',1], [478,792,'shell','pearl',1]
];
const valid=id=>Number.isInteger(id)&&id>=0&&id<loot.length;
function receipt(items){
 if(!Array.isArray(items)||!items.length||items.length>loot.length)return null;
 const ids=[],goods={};
 for(const q of items){
  if(!valid(q?.id)||ids.includes(q.id))return null;
  const [,,,key,n]=loot[q.id];
  if(key!==q.key||n!==q.n)return null;
  ids.push(q.id);goods[key]=(goods[key]||0)+n;
 }
 return {ids,goods};
}
function init(s){
 if(!is(s.site))return;
 s.sharks.length=s.springs.length=0;
 s.skeletons.length=0;
}
function outfit(panel,site){
 const first=is(site);
 panel.classList.toggle('first-salvage',first);
 if(!first)return;
 const note=document.createElement('div');
 note.className='first-brief';
 note.innerHTML=DeckCargoArt.icon('pearl','first-pearl')+
  '<div><strong>银鳞浅滩 · 10 处宝物</strong><p>游近宝物会自动采集。点「前往采集」派同伴帮忙。两人各有氧气，带回任意一件即可。</p></div>';
 panel.querySelector('.kit-body').prepend(note);
 panel.querySelector('#dive-plan').textContent='不用买装备，选好副手即可下潜。';
}
function summary(panel,s){
 const first=is(s.site);
 panel.classList.toggle('first-salvage',first);
 if(!first)return;
 const title=panel.querySelector('h2'),detail=panel.querySelector('p');
 if(s.emergency){
  const who=s.victimId===s.crew.id?s.crew.name:'船长';
  title.textContent=who+'获救，本次收获遗失';
  if(root.DeckFirstStory)detail.textContent+=' '+root.DeckFirstStory.recovery(s);
  return;
 }
 const count=s.report.stored.length,miss=s.report.missed.length;
 title.textContent=count?'已入舱 '+count+' 件 · 打捞完成':miss?'货舱已满':'还没采到宝物';
 detail.textContent=count?'船长亲采 '+s.captain.found+' 件 · '+s.crew.name+'采到 '+s.crew.found+' 件'+
  (miss?' · '+miss+' 件未装下':'')+'。接着去银鳞渔场钓鱼。':
  miss?'腾出货位，再来银鳞浅滩打捞。':'回到甲板后可以重试。游近宝物，或派同伴去采集。';
 if(root.DeckFirstStory){
  const aside=s.crew.name+'　'+root.DeckFirstStory.recovery(s);
  detail.textContent=(count?detail.textContent+' ':'')+aside;
 }
}
function guide(layer,scene){
 const ring=document.createElement('div'),tip=document.createElement('div');
 ring.id='first-bed';tip.id='first-swim';tip.setAttribute('role','status');
 const sweep=document.createElement('i');sweep.id='first-sweep';sweep.hidden=true;
 layer.querySelector('#dive-hud').append(ring,tip,sweep);
 let last=null;
 function highlight(node,ally){
  ring.hidden=!node;
  sweep.hidden=!node||ally;
  if(!node){last=null;return;}
  if(last!==node&&!ally){
   // Start a new full-screen sweep only when the target changes.
   if(last)for(const a of sweep.getAnimations())a.currentTime=0;
  }
  last=node;
  ring.classList.toggle('buddy',ally);
  const c=scene.camera,x=(node.x-c.x)*c.scale,y=(node.y-c.y)*c.scale;
  const r=Math.min(55,Math.max(28,c.scale*48),Math.max(21,Math.min(x,innerWidth-x)-10));
  const left=Math.max(r+10,Math.min(innerWidth-r-10,x));
  const top=Math.max(108+r,Math.min(innerHeight-r-94,y));
  const edge=Math.abs(left-x)>1||Math.abs(top-y)>1;
  ring.style.left=left+'px';ring.style.top=top+'px';
  ring.style.width=ring.style.height=r*2+'px';
  ring.classList.toggle('offscreen',edge);
  const half=edge?19.5:r;
  sweep.style.left=left-half+'px';sweep.style.top=top-half+'px';
  sweep.style.width=sweep.style.height=half*2+'px';
  if(edge)ring.style.setProperty('--bearing',Math.atan2(y-top,x-left)+'rad');
 }
 return (s,model)=>{
  const first=is(s.site),swim=first&&s.phase==='swim'&&!s.paused;
  layer.classList.toggle('first-salvage',first);
  const count=s.captain.found,home=swim&&count>=3;
  layer.classList.toggle('first-return',home);
  tip.hidden=!swim||s.low;
  if(!swim||s.low){highlight(null,false);return home?'#dive-return':null;}
  const c=s.captain,b=s.buddy,move=matchMedia('(pointer:coarse)').matches||innerWidth<700?'拖动摇杆':'用方向键';
  const pending=b.mode==='collect',offer=count>0&&!b.dispatches&&model.candidate(scene.camera);
  let text='',mark=null,control=null,ally=false;
  if(home){
   text='亲采 '+count+' 件了！点「立刻返航」';control='#dive-return';
  }else if(offer){
   text='点「前往采集」，让同伴取青圈里的宝物';control='#buddy-collect';mark=offer;ally=true;
  }else{
   const own=s.nodes.filter(q=>!q.taken&&q.id!==b.target);
   const near=q=>Math.hypot(q.x-c.x,q.y-c.y);
   const path=own.find(q=>[0,3,9].includes(q.id)&&near(q)<300);
   mark=own.find(q=>q.id===c.job)||path||own.sort((a,b)=>near(a)-near(b))[0];
   if(!mark)text=pending?'同伴正在采集最后一件':'浅滩的宝物已采完';
   else if(pending)text='同伴采集中 · 点「跟随」可召回护卫';
   else if(!count)text=c.working?'正在采集，停在金圈里':move+'，游到金圈里的宝物旁';
   else if(count===1&&b.completed)text='同伴已跟随护卫 · 继续亲采金圈里的宝物';
   else text=c.working?'正在采集，停在金圈里':'向金圈游去，靠近后停一下';
  }
  highlight(mark,ally);
  const next=home?text:'亲采 '+count+'  ·  '+text;
  if(tip.textContent!==next)tip.textContent=next;
  return control;
 };
}
const api={is,init,loot,valid,receipt,outfit,summary,guide};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckDiveFirst=api;
})(typeof window==='undefined'?globalThis:window);
