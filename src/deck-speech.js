/* Speech shares the actor's rendered transform and the camera's depth test. */
window.DeckSpeech=(()=>{
 'use strict';
 const motions=new WeakMap();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function animate(node,serial,age=0,remaining=Infinity){
  let state=motions.get(node);
  if(!state||state.serial!==serial){
   state?.animation?.cancel();
   motions.set(node,state={serial});
   node.style.removeProperty('opacity');node.style.removeProperty('transform');
   if(!reduced.matches&&age<.26){
    const frame=(scale,opacity,offset)=>({transform:base(node)+' scale('+scale+')',opacity,offset});
    state.animation=node.animate([frame(.66,.22,0),frame(1.055,1,.52),frame(.982,1,.8),frame(1,1,1)],
     {duration:260,easing:'ease-out'});
    state.animation.currentTime=Math.max(0,age*1000);
   }
  }
  if(remaining<.2&&!reduced.matches){
   const t=1-Math.max(0,remaining)/.2;
   node.style.transform=base(node)+' scale('+(1-.28*t*t)+')';
   node.style.opacity=String(1-t*t);
  }
 }
 function base(node){
  if(node.id==='fte-caption')return 'translateX(-50%)';
  if(node.id==='shore-recall-line')return '';
  return 'translate(-50%,-100%)';
 }
 // Measure layout, never the animated rectangle. Otherwise the spring can
 // repeatedly cross the clipping threshold or change the line wrapping.
 function place(node,x,y,back,dock){
  const bottom=y-7;
  node.style.left=x+'px';node.style.top=bottom+'px';
  const box=()=>{
   const width=node.offsetWidth,height=node.offsetHeight,left=x-width/2,top=bottom-height;
   return {x:left,y:top,left,top,width,height,right:left+width,bottom};
  };
  const previous=parseFloat(node.style.maxWidth);
  if(previous)node.style.removeProperty('max-width');
  const full=box();
  // Keep the same anchor as a walking speaker approaches either side
  // toolbar. Leave a wider release margin so swaying doesn't toggle wrap.
  const near=r=>r?.width&&full.top<r.bottom+6&&bottom>r.top-6;
  const margin=previous?14:6;
  let available=Infinity;
  if(near(back)&&full.left<back.right+margin){
   available=2*Math.floor(x-back.right-8);
   if(available<110)return full;
  }
  if(near(dock)&&full.right>dock.left-margin){
   const room=2*Math.floor(dock.left-x-7);
   if(room<86)return full;
   // Change width in steps, not by a pixel every few frames.
   available=Math.min(available,86+24*Math.floor((room-86)/24));
  }
  if(!Number.isFinite(available))return full;
  node.style.boxSizing='border-box';
  node.style.maxWidth=(previous<=available&&available-previous<12?previous:available)+'px';
  return box();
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
  // On the cutter the two speakers pass behind the rigging. Keep the
  // speech tail on the same projected head while the card clears an edge.
  function storyBox(node,p,panels,occupied){
   const w=node.offsetWidth,h=node.offsetHeight;
   const left=Math.max(8,Math.min(innerWidth-w-8,p.x-w/2));
   const obstacles=[...panels,...occupied];
   for(const below of [false,true]){
    const top=below?p.y+7:p.y-7-h;
    const row=obstacles.filter(r=>top<r.bottom+6&&top+h>r.top-6);
    const choices=[left,...row.flatMap(r=>[r.right+7,r.left-w-7])];
    for(const x of choices){
     if(p.x<x+8||p.x>x+w-8)continue;
     const box=rect(x,top,w,h);
     if(!inside(box)||row.some(r=>overlaps(box,r)))continue;
     const tail=(p.x-x)+'px';
     node.style.left=(x+w/2)+'px';node.style.top=box.bottom+'px';
     node.style.setProperty('--tail-x',tail);
     node.style.transformOrigin=tail+(below?' 0%':' 100%');
     node.classList.toggle('below-head',below);
     return box;
    }
   }
  }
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
   shown=[];
   const used=new Set();
   const limit=setting.value==='auto'?(innerWidth<600?2:3):Number(setting.value);
   function finish(){
    for(const [key,state] of nodes)if(!used.has(key)){
     if(!state.node.hidden)state.node.hidden=true;
     if(!state.checking)state.clearSince=null;
    }
    counter.textContent=shown.length+' / '+limit;
   }
   for(const state of nodes.values())state.checking=false;
   if(blocked)return finish();
   const frame=framing();
   route(frame?.cruise?silhouette(frame):null);
   if(!entries.length||!limit)return finish();
   meshes=[];
   if(entries.some(e=>!e.story))for(const root of obstacles())if(root&&visible(root))root.traverseVisible(o=>{
    if(!o.isMesh)return;const mats=Array.isArray(o.material)?o.material:[o.material];
    if(mats.some(m=>m.visible&&m.depthWrite&&(!m.transparent||m.opacity>=.9)))meshes.push(o);
   });
   const occupied=[],spoken=new Set();
   const panels=[...document.querySelectorAll('#notice.show,#layers,#helm-toggle,#audio-toggle,#debug-toggle,#game-settings,#ship-interactions button:not([hidden]),dialog[open],.management-panel:not([hidden]),#debug:not([hidden]),#helm:not(.folded),#bottom-nav,#view-dock,#monitor:not(.folded),#gold-resource,#navigation-bar,#navigation-target:not([hidden]),#galley-guide:not([hidden]),#topline,#battle:not([hidden]),#social-cards:not([hidden])')]
    .filter(e=>e.checkVisibility()).map(e=>e.getBoundingClientRect());
   if(document.body.dataset.pvp){
    for(const e of document.querySelectorAll('#pvp-score,#pvp-tools,#pvp-radar,#pvp-alert,#pvp-exit,#pvp-pause,#maneuvers,#tactical-more,#pilot-strip')){
     if(!e.hidden&&e.checkVisibility())panels.push(e.getBoundingClientRect());
    }
   }
   const storyPanels=entries.some(e=>e.story)?[...document.querySelectorAll(
    '#pilot-strip,#maneuvers,#helm-toggle,#helm:not(.folded),#fte-guide,#debug-toggle,#debug'
   )].filter(e=>!e.hidden&&e.checkVisibility({visibilityProperty:true})).map(e=>e.getBoundingClientRect()):[];
   const back=document.getElementById('scene-exit')?.getBoundingClientRect();
   const dock=document.getElementById('view-dock')?.getBoundingClientRect();
   if(back?.width)panels.push(back);
   for(const e of entries.sort((a,b)=>Number(!!b.urgent)-Number(!!a.urgent)||b.priority-a.priority||a.serial-b.serial)){
    if(shown.length>=limit)break;
    if(e.call&&spoken.has(e.call))continue;
    if(e.owner&&!visible(e.owner))continue;
    const p=project(e.head);
    if(p.z < -1||p.z>1||p.x<10||p.x>innerWidth-10||p.y<12||p.y>innerHeight-16)continue;
    if(e.story&&e.enemy&&shown.some(line=>Math.hypot(line.head.x-p.x,line.head.y-p.y)<24))continue;
    if(!e.story&&!e.samples.some(s=>clear(s,e.owner)))continue;
    let state=nodes.get(e.key);
    if(!state){
     const node=document.createElement('div');node.className='crew-bubble';node.innerHTML='<strong></strong><span></span>';
     node.dataset.speaker=e.key;layer.append(node);nodes.set(e.key,state={node});
    }
    const n=state.node,serial=e.enemy?e.kind+'/'+e.text:e.serial;
    if(state.serial!==serial){
     state.serial=serial;state.last=null;state.clearSince=null;
     n.classList.toggle('urgent',!!e.urgent);n.classList.toggle('enemy',!!e.enemy);
     n.dataset.kind=e.kind;n.dataset.priority=e.priority;
     n.firstElementChild.textContent=(e.urgent?'紧急 · ':'')+e.name;
     n.lastElementChild.textContent=e.text;n.style.setProperty('--speaker',e.color||'#f4b6a0');
     n.style.removeProperty('max-width');
     n.classList.remove('below-head');n.style.removeProperty('--tail-x');n.style.removeProperty('transform-origin');
     if(e.story&&!e.enemy)n.setAttribute('aria-live','polite');else n.removeAttribute('aria-live');
    }
    const returning=n.hidden&&state.last;
    if(!e.story&&returning&&e.remaining<.5)continue;
    if(n.hidden)n.hidden=false;
    // Keep the tail anchored. If the rectangle will not fit, omit it rather
    // than inventing an off-screen radio or shifting it onto another actor.
    const box=e.story?storyBox(n,p,storyPanels,occupied):place(n,p.x,p.y,back,dock);
    if(!box)continue;
    if(!e.story&&(!inside(box)||
      occupied.some(r=>overlaps(box,r))||panels.some(r=>overlaps(box,r))||
      panels.some(r=>p.x>=r.left&&p.x<=r.right&&p.y>=r.top&&p.y<=r.bottom)))continue;
    // Hide at once behind geometry. Near the same edge, require a short
    // stretch of clear frames before restoring this line without another pop.
    if(!e.story&&returning&&state.backWidth===back?.width&&Math.hypot(p.x-returning.x,p.y-returning.y)<32){
     state.checking=true;state.clearSince??=performance.now();
     if(performance.now()-state.clearSince<110)continue;
    }
    state.last=p;state.backWidth=back?.width;state.clearSince=null;
    animate(n,serial,e.age,e.remaining);
    if(e.call){spoken.add(e.call);e.spoken()}
    used.add(e.key);occupied.push(box);
    shown.push({key:e.key,id:e.id,kind:e.kind,urgent:e.urgent,head:p,box:{x:box.left,y:box.top,width:box.width,height:box.height}});
   }
   finish();
  }
  return {draw,get shown(){return shown}};
 }
 return {create,place,animate};
})();
