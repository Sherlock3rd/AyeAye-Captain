/* Ship actions are explicit dock controls; close views never add world labels. */
window.DeckInteractions=function({stations,state,act}){
 const $=id=>document.getElementById(id);
 const art={sleep:'<path d="M3 19V7m0 8h18v4M3 10h6v5m0-4h9a3 3 0 0 1 3 3v1"/>',helm:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v8m0 4v8M2 12h8m4 0h8M5 5l5 5m4 4 5 5M5 19l5-5m4-4 5-5"/>',watch:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',anchor:'<circle cx="12" cy="4" r="2"/><path d="M12 6v15M7 10h10M3 13v4c4 0 4 4 9 4s5-4 9-4v-4"/>'};
 const svg=id=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+art[id]+'</svg>';
 const nav=$('bottom-nav'),toggle=document.createElement('button');toggle.id='ship-interact';toggle.className='hud-icon';toggle.innerHTML=svg('helm');toggle.title='舰上互动';toggle.setAttribute('aria-label','舰上互动');toggle.setAttribute('aria-expanded','false');nav.prepend(toggle);
 const dock=document.createElement('div');dock.id='station-dock';dock.hidden=true;dock.setAttribute('role','group');dock.setAttribute('aria-label','舰上互动快捷操作');nav.prepend(dock);toggle.setAttribute('aria-controls',dock.id);
 let open=false,last=0;
 const setOpen=value=>{open=value;dock.hidden=!value;document.body.classList.toggle('station-menu-open',value);toggle.setAttribute('aria-expanded',String(value));toggle.setAttribute('aria-label',value?'收起舰上互动':'舰上互动');toggle.title=value?'收起舰上互动':'舰上互动';toggle.innerHTML=value?'<span aria-hidden="true">×</span>':svg('helm');draw(true)};
 toggle.onclick=()=>setOpen(!open);
 const unavailable=()=>{const s=state();return !s.close||s.blocked||!!document.querySelector('dialog[open]')};
 const label=(p,s)=>p.id==='anchor'?(s.anchorBusy?'作业中':s.anchored?'升锚':'抛锚'):p.id==='helm'&&s.helming?'交舵':p.text;
 function run(p){const s=state();if(unavailable()||p.id==='anchor'&&s.anchorBusy)return;act(p);if(open)setOpen(false);draw(true)}
 for(const p of stations){
  const make=id=>{const b=document.createElement('button');b.id=id;b.className='station-action';b.innerHTML=svg(p.id)+'<span>'+p.text+'</span>';b.title=p.place+' · '+p.text;b.setAttribute('aria-label',p.place+' · '+p.text);b.onclick=()=>run(p);return b};
  p.quick=make('quick-'+p.id);dock.append(p.quick);
 }
 document.addEventListener('keydown',e=>{if(e.code==='Escape'&&open){e.preventDefault();e.stopImmediatePropagation();setOpen(false);toggle.focus()}},true);
 function draw(force=false){
  const now=performance.now();if(!force&&now-last<90)return;last=now;
  const s=state(),blocked=unavailable();toggle.hidden=!s.close;toggle.disabled=blocked;
  if(blocked&&open){open=false;dock.hidden=true;document.body.classList.remove('station-menu-open');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','舰上互动');toggle.innerHTML=svg('helm')}
  for(const p of stations){
   const text=label(p,s);
   for(const b of [p.quick]){b.querySelector('span').textContent=text;b.title=p.place+' · '+text;b.setAttribute('aria-label',p.place+' · '+text);b.disabled=blocked||p.id==='anchor'&&s.anchorBusy;}
  }
 }
 return {draw};
};
