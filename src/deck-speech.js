/* Speech shares the actor's rendered transform and the camera's depth test. */
window.DeckSpeech=(()=>{
 'use strict';
 // A standalone practice scene has a fixed return button on the left.
 // Only wrap a line that crosses it. Never move the speaker's anchor.
 function measure(node,x,back){
  if(node.style.maxWidth)node.style.removeProperty('max-width');
  const box=node.getBoundingClientRect();
  if(!back||box.left>=back.right+6||box.top>=back.bottom+6||box.bottom<=back.top-6)return box;
  const available=2*Math.floor(x-back.right-8);
  if(available<110)return box;
  node.style.boxSizing='border-box';
  node.style.maxWidth=available+'px';
  return node.getBoundingClientRect();
 }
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
  // Only the destination flag avoids the sail silhouette. Speech stays
  // attached to the projected head or is omitted when space runs out.
  const overlaps=(a,b,gap=6)=>a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;
  const rect=(left,top,width,height)=>({left,top,right:left+width,bottom:top+height,width,height});
  const inside=b=>b.left>=8&&b.right<=innerWidth-8&&b.top>=8&&b.bottom<=innerHeight-8;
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
  function draw(entries,blocked=false){
   shown=[];for(const n of nodes.values())n.hidden=true;
   const limit=setting.value==='auto'?(innerWidth<600?2:3):Number(setting.value);
   if(blocked){counter.textContent='0 / '+limit;return}
   const frame=framing();
   route(frame?.cruise?silhouette(frame):null);
   if(!entries.length){counter.textContent='0 / '+limit;return}
   meshes=[];
   for(const root of obstacles())if(root&&visible(root))root.traverseVisible(o=>{
    if(!o.isMesh)return;const mats=Array.isArray(o.material)?o.material:[o.material];
    if(mats.some(m=>m.visible&&m.depthWrite&&(!m.transparent||m.opacity>=.9)))meshes.push(o);
   });
   const occupied=[];
   const panels=[...document.querySelectorAll('#notice.show,#layers,#helm-toggle,#audio-toggle,#debug-toggle,#ship-interactions button:not([hidden]),dialog[open],.management-panel:not([hidden]),#debug:not([hidden]),#helm:not(.folded),#bottom-nav,#view-dock,#monitor:not(.folded),#gold-resource,#navigation-bar,#navigation-target:not([hidden]),#galley-guide:not([hidden]),#topline,#battle:not([hidden]),#social-cards:not([hidden])')]
    .filter(e=>e.checkVisibility()).map(e=>e.getBoundingClientRect());
   const back=document.getElementById('scene-exit')?.getBoundingClientRect();
   if(back?.width)panels.push(back);
   for(const e of entries.sort((a,b)=>Number(!!b.urgent)-Number(!!a.urgent)||b.priority-a.priority||a.serial-b.serial)){
    if(shown.length>=limit)break;
    if(e.owner&&!visible(e.owner))continue;
    const p=project(e.head);
    if(p.z < -1||p.z>1||p.x<10||p.x>innerWidth-10||p.y<12||p.y>innerHeight-16)continue;
    if(!e.samples.some(s=>clear(s,e.owner)))continue;
    let n=nodes.get(e.key);
    if(!n){n=document.createElement('div');n.className='crew-bubble';n.innerHTML='<strong></strong><span></span>';layer.append(n);nodes.set(e.key,n)}
    n.classList.toggle('urgent',e.urgent);n.classList.toggle('enemy',!!e.enemy);
    n.dataset.speaker=e.key;n.dataset.kind=e.kind;n.dataset.priority=e.priority;
    n.firstElementChild.textContent=(e.urgent?'紧急 · ':'')+e.name;
    n.lastElementChild.textContent=e.text;n.style.setProperty('--speaker',e.color||'#f4b6a0');
    n.style.left=p.x+'px';n.style.top=(p.y-7)+'px';n.hidden=false;
    // Keep the tail anchored. If the rectangle will not fit, omit it rather
    // than inventing an off-screen radio or shifting it onto another actor.
    const box=measure(n,p.x,back);
    if(box.left<8||box.right>innerWidth-8||box.top<8||box.bottom>innerHeight-8||
      occupied.some(r=>overlaps(box,r))||panels.some(r=>overlaps(box,r))||
      panels.some(r=>p.x>=r.left&&p.x<=r.right&&p.y>=r.top&&p.y<=r.bottom))n.hidden=true;
    else {occupied.push(box);shown.push({key:e.key,kind:e.kind,urgent:e.urgent,head:p,box:{x:box.x,y:box.y,width:box.width,height:box.height}})}
   }
   counter.textContent=shown.length+' / '+limit;
  }
  return {draw,get shown(){return shown}};
 }
 return {create,measure};
})();
