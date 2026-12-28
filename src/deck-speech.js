/* Speech shares the actor's rendered transform and the camera's depth test. */
window.DeckSpeech=(()=>{
 'use strict';
 function create({camera,obstacles}){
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
  function draw(entries,blocked=false){
   shown=[];for(const n of nodes.values())n.hidden=true;
   const limit=setting.value==='auto'?(innerWidth<600?2:3):Number(setting.value);
   if(blocked){counter.textContent='0 / '+limit;return}
   meshes=[];
   for(const root of obstacles())if(root&&visible(root))root.traverseVisible(o=>{
    if(!o.isMesh)return;const mats=Array.isArray(o.material)?o.material:[o.material];
    if(mats.some(m=>m.visible&&m.depthWrite&&(!m.transparent||m.opacity>=.9)))meshes.push(o);
   });
   const occupied=[];
   const panels=[...document.querySelectorAll('dialog[open],.management-panel:not([hidden]),#debug:not([hidden]),#helm:not(.folded),#bottom-nav,#view-dock,#monitor:not(.folded),#gold-resource,#navigation-bar,#navigation-target:not([hidden]),#galley-guide:not([hidden]),#topline,#battle:not([hidden]),#social-cards:not([hidden])')]
    .filter(e=>e.checkVisibility()).map(e=>e.getBoundingClientRect());
   const overlaps=(a,b,gap=6)=>a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;
   for(const e of entries.sort((a,b)=>b.priority-a.priority||a.serial-b.serial)){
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
    const box=n.getBoundingClientRect();
    if(box.left<8||box.right>innerWidth-8||box.top<8||box.bottom>innerHeight-8||
      occupied.some(r=>overlaps(box,r))||panels.some(r=>overlaps(box,r))||
      panels.some(r=>p.x>=r.left&&p.x<=r.right&&p.y>=r.top&&p.y<=r.bottom))n.hidden=true;
    else {occupied.push(box);shown.push({key:e.key,kind:e.kind,urgent:e.urgent,head:p,box:{x:box.x,y:box.y,width:box.width,height:box.height}})}
   }
   counter.textContent=shown.length+' / '+limit;
  }
  return {draw,get shown(){return shown}};
 }
 return {create};
})();
