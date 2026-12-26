/* Ship actions share one dispatcher across world markers and the compact dock. */
window.DeckInteractions=function({stations,project,state,act,avoid=()=>[]}){
 const $=id=>document.getElementById(id),ns='http://www.w3.org/2000/svg';
 const art={sleep:'<path d="M3 19V7m0 8h18v4M3 10h6v5m0-4h9a3 3 0 0 1 3 3v1"/>',helm:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v8m0 4v8M2 12h8m4 0h8M5 5l5 5m4 4 5 5M5 19l5-5m4-4 5-5"/>',watch:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',anchor:'<circle cx="12" cy="4" r="2"/><path d="M12 6v15M7 10h10M3 13v4c4 0 4 4 9 4s5-4 9-4v-4"/>'};
 const svg=id=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+art[id]+'</svg>';
 const layer=document.createElement('div');layer.id='station-actions';document.body.append(layer);
 const wires=document.createElementNS(ns,'svg');wires.id='station-wires';wires.setAttribute('aria-hidden','true');layer.append(wires);
 const nav=$('bottom-nav'),toggle=document.createElement('button');toggle.id='ship-interact';toggle.className='hud-icon';toggle.innerHTML=svg('helm');toggle.title='舰上互动';toggle.setAttribute('aria-label','舰上互动');toggle.setAttribute('aria-expanded','false');nav.prepend(toggle);
 const dock=document.createElement('div');dock.id='station-dock';dock.hidden=true;dock.setAttribute('role','group');dock.setAttribute('aria-label','舰上互动快捷操作');nav.prepend(dock);toggle.setAttribute('aria-controls',dock.id);
 let open=false,last=0,holdUntil=0;
 const setOpen=value=>{open=value;dock.hidden=!value;document.body.classList.toggle('station-menu-open',value);toggle.setAttribute('aria-expanded',String(value));toggle.setAttribute('aria-label',value?'收起舰上互动':'舰上互动');toggle.title=value?'收起舰上互动':'舰上互动';toggle.innerHTML=value?'<span aria-hidden="true">×</span>':svg('helm');draw(true)};
 toggle.onclick=()=>setOpen(!open);
 const unavailable=()=>{const s=state();return s.blocked||!!document.querySelector('dialog[open]')};
 const label=(p,s)=>p.id==='anchor'?(s.anchorBusy?'作业中':s.anchored?'升锚':'抛锚'):p.id==='helm'&&s.helming?'交舵':p.text;
 function run(p){const s=state();if(unavailable()||p.id==='anchor'&&s.anchorBusy)return;act(p);if(open)setOpen(false);draw(true)}
 for(const p of stations){
  const make=id=>{const b=document.createElement('button');b.id=id;b.className='station-action';b.innerHTML=svg(p.id)+'<span>'+p.text+'</span>';b.title=p.place+' · '+p.text;b.setAttribute('aria-label',p.place+' · '+p.text);b.onclick=()=>run(p);return b};
  p.button=make('station-'+p.id);p.button.hidden=true;layer.append(p.button);
  p.quick=make('quick-'+p.id);dock.append(p.quick);
  p.line=document.createElementNS(ns,'line');wires.append(p.line);
  p.dot=document.createElementNS(ns,'circle');p.dot.setAttribute('r','3');wires.append(p.dot);
  // Freeze the target during a pointer press; ship movement cannot steal a tap.
  p.button.onpointerdown=()=>{holdUntil=performance.now()+900};
  p.button.onpointerup=p.button.onpointercancel=()=>{holdUntil=0};
 }
 document.addEventListener('keydown',e=>{if(e.code==='Escape'&&open){e.preventDefault();e.stopImmediatePropagation();setOpen(false);toggle.focus()}},true);
 const blockers=['#navigation-bar','#layers','#monitor:not(.folded)','#helm','#debug:not([hidden])','#bottom-nav','#notice.show','#morning-box:not([hidden])','#captain-fish:not([hidden])','#fishing-panel:not([hidden])','#debug-toggle'];
 const overlaps=(a,b,g=7)=>a.left<b.right+g&&a.right>b.left-g&&a.top<b.bottom+g&&a.bottom>b.top-g;
 function draw(force=false){
  const now=performance.now();if(!force&&now-last<90)return;last=now;
  const s=state(),blocked=unavailable();toggle.disabled=blocked;
  if(blocked&&open){open=false;dock.hidden=true;document.body.classList.remove('station-menu-open');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','舰上互动');toggle.innerHTML=svg('helm')}
  const w=visualViewport?.width||innerWidth,h=visualViewport?.height||innerHeight;
  wires.setAttribute('viewBox','0 0 '+w+' '+h);
  const occupied=blockers.flatMap(sel=>[...document.querySelectorAll(sel)]).filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(e=>e.getBoundingClientRect());
  occupied.push(...avoid());
  // Labels must not cover the very object they are meant to make accessible.
  for(const p of stations){
   const points=[];for(const x of [-16,16])for(const z of [-12,12])for(const height of [0,28])points.push(project({...p,x:p.x+x,z:p.z+z,y:p.y-height/.8}));
   occupied.push({left:Math.min(...points.map(q=>q.x)),right:Math.max(...points.map(q=>q.x)),top:Math.min(...points.map(q=>q.y)),bottom:Math.max(...points.map(q=>q.y))});
  }
  for(const p of stations){
   const text=label(p,s);
   for(const b of [p.button,p.quick]){b.querySelector('span').textContent=text;b.title=p.place+' · '+text;b.setAttribute('aria-label',p.place+' · '+text);b.disabled=blocked||p.id==='anchor'&&s.anchorBusy;}
   const q=project(p);let box=null;
   if(s.near&&!blocked&&!open&&q.x>=0&&q.x<=w&&q.y>=0&&q.y<=h){
    if(now<holdUntil&&!p.button.hidden){box=p.button.getBoundingClientRect()}
    else {
     // Work with complete rectangles, including both screen edges and HUD panels.
     for(const [dx,dy] of [[0,-76],[-64,-32],[64,-32],[0,40],[-64,40],[64,40],[0,-130],[-118,-32],[118,-32]]){
      const x=Math.round(q.x+dx-24),y=Math.round(q.y+dy-26),r={left:x,top:y,right:x+48,bottom:y+52};
      if(x<8||y<88||r.right>w-8||r.bottom>h-82||occupied.some(b=>overlaps(r,b)))continue;
      box=r;break;
     }
    }
   }
   p.button.hidden=!box;p.line.style.display=p.dot.style.display=box?'':'none';
   if(!box)continue;
   occupied.push(box);p.button.style.left=box.left+'px';p.button.style.top=box.top+'px';
   p.line.setAttribute('x1',q.x);p.line.setAttribute('y1',q.y);p.line.setAttribute('x2',(box.left+box.right)/2);p.line.setAttribute('y2',(box.top+box.bottom)/2);
   p.dot.setAttribute('cx',q.x);p.dot.setAttribute('cy',q.y);
  }
 }
 return {draw};
};
