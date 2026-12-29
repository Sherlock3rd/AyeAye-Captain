/* Speech shares the actor's rendered transform and the camera's depth test. */
window.DeckSpeech=(()=>{
 'use strict';
 function create({camera,obstacles,framing=()=>null}){
  const T=THREE,ray=new T.Raycaster(),nodes=new Map(),layer=document.createElement('div');
  layer.id='crew-speech';layer.setAttribute('aria-label','船员对话');document.body.append(layer);
  const setting=document.getElementById('speech-limit'),counter=document.getElementById('speech-count');
  const visible=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true};
  const belongs=(o,owner)=>{for(;o;o=o.parent)if(o===owner)return true;return false};
  let meshes=[],shown=[];
  function project(point){const p=point.clone().project(camera);return {x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2,z:p.z}}
  function clear(point,owner){
   const p=project(point);
   if(p.z < -1||p.z>1||p.x<0||p.x>innerWidth||p.y<0||p.y>innerHeight)return false;
   ray.setFromCamera(new T.Vector2(p.x/innerWidth*2-1,1-p.y/innerHeight*2),camera);
   ray.far=ray.ray.origin.distanceTo(point)-4.5;
   if(ray.far<=0)return false;
   return !ray.intersectObjects(meshes.filter(m=>!belongs(m,owner)),false).some(hit=>{
    const m=Array.isArray(hit.object.material)?hit.object.material[hit.face?.materialIndex||0]:hit.object.material;
    return !(m.clippingPlanes?.length&&(m.clipIntersection?m.clippingPlanes.every(p=>p.distanceToPoint(hit.point)<0):m.clippingPlanes.some(p=>p.distanceToPoint(hit.point)<0)));
   });
  }
  const overlaps=(a,b,gap=6)=>a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;
  const rect=(left,top,width,height)=>({left,top,right:left+width,bottom:top+height,width,height});
  const inside=b=>b.left>=8&&b.right<=innerWidth-8&&b.top>=8&&b.bottom<=innerHeight-8;
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  function silhouette(frame){
   const points=frame.cutter?[[202,-65,0],[421,-65,0],[310,128,0]]:
    [[80,-63,35],[537,-63,30],[606,55,0],[163,180,-10],[286,271,-10],[429,208,-10]];
   const box={left:Infinity,top:Infinity,right:-Infinity,bottom:-Infinity};
   for(const xyz of points){
    const p=project(new T.Vector3(...xyz).applyMatrix4(frame.world.root.matrixWorld));
    box.left=Math.min(box.left,p.x);box.right=Math.max(box.right,p.x);
    box.top=Math.min(box.top,p.y);box.bottom=Math.max(box.bottom,p.y);
   }
   return box;
  }
  function route(box){
   const flag=document.getElementById('navigation-target');
   if(!flag)return;
   const reset=()=>{flag.style.removeProperty('left');flag.style.removeProperty('top')};
   if(!box||flag.hidden||innerWidth<720||document.querySelector('#harbor-badge:not([hidden]),#anchorage-actions.trading,body[data-fleet]')){
    if(flag.style.left)reset();return;
   }
   const bar=document.getElementById('gold-resource').getBoundingClientRect();
   const w=flag.offsetWidth,h=flag.offsetHeight;
   if(!w||!bar.width)return;
   // Keep the route stable as the lookout bobs. Short landscape screens
   // have a second space to the left of the two-row resource strip.
   const free=[...document.querySelectorAll('#navigation-bar,#gold-resource,#layers,#audio-toggle,#notice.show,#debug-toggle,#monitor:not(.folded),#helm:not(.folded)')]
    .filter(e=>e.checkVisibility()).map(e=>e.getBoundingClientRect());
   const y=Math.ceil(bar.bottom)+8;
   for(const [left,top] of [[bar.left,y],[bar.right-w,y],[bar.left-w-12,Math.max(bar.top,78)],[82,94],[innerWidth-w-68,110],[innerWidth*.5-w/2,y]]){
    const r=rect(left,top,w,h);
    if(!inside(r)||overlaps(r,box,12)||free.some(b=>overlaps(r,b)))continue;
    flag.style.left=Math.round(left+w/2)+'px';flag.style.setProperty('top',Math.round(top)+'px','important');
    return;
   }
   reset();
  }
  function locate(p,w,h,boat,protectedAreas,panels,urgent){
   const valid=b=>inside(b)&&!panels.some(r=>overlaps(b,r))&&!protectedAreas.some(r=>overlaps(b,r,3));
   const normal=rect(p.x-w/2,p.y-h-7,w,h);
   if(!boat&&valid(normal))return normal;
   const x=clamp(p.x-w/2,9,innerWidth-w-9);
   if(boat){
    const above=boat.top-h-14,below=boat.bottom+18;
    const spots=[rect(x,above,w,h),rect(x,below,w,h),
     rect(boat.left-w-18,p.y-h/2,w,h),rect(boat.right+18,p.y-h/2,w,h)];
    for(const y of [above,below])for(const dx of [-w*.65,w*.65])spots.push(rect(clamp(x+dx,9,innerWidth-w-9),y,w,h));
    const dist=b=>Math.hypot(b.left+w/2-p.x,b.top+h/2-p.y);
    const best=spots.filter(valid).sort((a,b)=>dist(a)-dist(b))[0];
    if(best)return best;
   }
   for(const pad of [7,35,64,100]){
    const b=rect(boat?x:p.x-w/2,p.y-pad-h,w,h);
    if(valid(b))return b;
   }
   if(urgent){
    for(const dy of [42,78,112,-h-12]){
     const b=rect(x,p.y+dy,w,h);
     if(valid(b))return b;
    }
   }
   return null;
  }
  let focus=0,until=0;
  function draw(entries,blocked=false){
   shown=[];for(const n of nodes.values())n.hidden=n.tail.hidden=true;
   const limit=setting.value==='auto'?(innerWidth<600?2:3):Number(setting.value);
   if(blocked){counter.textContent='0 / '+limit;return}
   const frame=framing(),boat=frame?.cruise?silhouette(frame):null;
   route(boat);
   if(!entries.length){counter.textContent='0 / '+limit;return}
   meshes=[];
   for(const root of obstacles())if(root&&visible(root))root.traverseVisible(o=>{
    if(!o.isMesh)return;const mats=Array.isArray(o.material)?o.material:[o.material];
    if(mats.some(m=>m.visible&&m.depthWrite&&(!m.transparent||m.opacity>=.9)))meshes.push(o);
   });
   const occupied=[];
   const panels=[...document.querySelectorAll('dialog[open],.management-panel:not([hidden]),#debug:not([hidden]),#helm:not(.folded),#bottom-nav,#view-dock,#monitor:not(.folded),#gold-resource,#navigation-bar,#navigation-target:not([hidden]),#galley-guide:not([hidden]),#topline,#battle:not([hidden]),#social-cards:not([hidden])')]
    .filter(e=>e.checkVisibility()).map(e=>e.getBoundingClientRect());
   const keep=[];
   if(frame&&(boat||frame.mode==='0'||frame.mode==='1'||frame.mode==='2')){
    for(const actor of frame.sailors){
     if(!visible(actor.root))continue;
     const a=project(actor.parts.body.localToWorld(new T.Vector3(0,18,0)));
     const b=project(actor.root.getWorldPosition(new T.Vector3()));
     const radius=clamp(Math.abs(a.y-b.y)*.38,5,24);
     keep.push(rect(a.x-radius,Math.min(a.y,b.y)-3,2*radius,Math.abs(b.y-a.y)+7));
    }
   }
   if(boat){
    for(const n of document.querySelectorAll('#notice.show,#layers,#helm-toggle,#audio-toggle,#debug-toggle,#ship-interactions button:not([hidden])')){
     if(n.checkVisibility())panels.push(n.getBoundingClientRect());
    }
   }
   const compact=boat&&setting.value==='auto'&&(innerWidth<600||innerHeight<480);
   const order=e=>!compact?0:frame.time<until?(e.serial===focus?-1:0):(e.serial<=focus?1:0);
   for(const e of entries.sort((a,b)=>b.priority-a.priority||order(a)-order(b)||a.serial-b.serial)){
    if(shown.length>=limit)break;
    if(compact&&shown.length&&!e.urgent)continue;
    if(e.owner&&!visible(e.owner))continue;
    const p=project(e.head);
    if(p.z < -1||p.z>1||p.x<10||p.x>innerWidth-10||p.y<12||p.y>innerHeight-16)continue;
    if(!e.samples.some(s=>clear(s,e.owner)))continue;
    let n=nodes.get(e.key);
    if(!n){
     n=document.createElement('div');n.className='crew-bubble';n.innerHTML='<strong></strong><span></span>';
     n.tail=document.createElement('i');n.tail.className='crew-leader';n.tail.hidden=true;
     layer.append(n.tail,n);nodes.set(e.key,n);
    }
    n.classList.toggle('at-sea',!!boat);
    n.classList.toggle('urgent',e.urgent);n.classList.toggle('enemy',!!e.enemy);
    n.dataset.speaker=e.key;n.dataset.kind=e.kind;n.dataset.priority=e.priority;
    n.firstElementChild.textContent=(e.urgent?'紧急 · ':'')+e.name;
    n.lastElementChild.textContent=e.text;n.style.setProperty('--speaker',e.color||'#f4b6a0');
    if(panels.some(r=>p.x>=r.left&&p.x<=r.right&&p.y>=r.top&&p.y<=r.bottom)||
       shown.some(r=>Math.hypot(p.x-r.head.x,p.y-r.head.y)<9))continue;
    n.hidden=false;
    const box=locate(p,n.offsetWidth,n.offsetHeight,boat,keep,[...panels,...occupied],e.urgent);
    if(!box){n.hidden=true;continue}
    const cx=box.left+box.width/2;
    n.style.left=cx+'px';n.style.top=box.bottom+'px';
    const leader=Math.abs(cx-p.x)>1||Math.abs(box.bottom-p.y+7)>1;
    n.classList.toggle('offset',leader);
    if(leader){
     const dx=clamp(p.x,box.left+6,box.right-6)-p.x,dy=clamp(p.y,box.top+5,box.bottom-5)-p.y;
     n.tail.hidden=false;n.tail.style.width=Math.hypot(dx,dy)+'px';
     n.tail.style.transform='translate('+p.x+'px,'+p.y+'px) rotate('+Math.atan2(dy,dx)+'rad)';
    }
    if(compact&&focus!==e.serial){focus=e.serial;until=frame.time+1.65}
    occupied.push(box);shown.push({key:e.key,kind:e.kind,urgent:e.urgent,head:p,box:{x:box.left,y:box.top,width:box.width,height:box.height}});
   }
   counter.textContent=shown.length+' / '+limit;
  }
  return {draw,get shown(){return shown}};
 }
 return {create};
})();
