/* One pointer owns each gesture. A click never starts a drag. The aligned
   preview is the only image carried over a grid: no native HTML drag ghost. */
window.DeckItemDrag=(()=>{
 'use strict';
 const {span,turn}=DeckStowage;
 const shape=d=>d.flip?turn(d.cell):d.cell;
 const clamp=(x,n)=>Math.max(0,Math.min(n-1,x));
 function areaOf(r,{w:cols,h:rows},i,rect){
  return {x:r.left+(i%cols)*r.width/cols,y:r.top+Math.floor(i/cols)*r.height/rows,
   w:rect.w*r.width/cols,h:rect.h*r.height/rows};
 }
 function square(surface,{w:cols,h:rows},point,d){
  const r=surface?.getBoundingClientRect();
  if(!r?.width||!r.height)return null;
  const col=Math.floor((point.clientX-r.left)*cols/r.width),row=Math.floor((point.clientY-r.top)*rows/r.height);
  if(col<0||row<0||col>=cols||row>=rows)return null;
  const x=col-(d?.dx||0),y=row-(d?.dy||0);
  const area=(i,rect)=>areaOf(r,{w:cols,h:rows},i,rect);
  return {hit:row*cols+col,at:x<0||y<0?-1:y*cols+x,edge:Math.max(0,y)*cols+Math.max(0,x),area};
 }
 function attach(panel,{source,start,locate,drop,end,preview}){
  let press=null,held=null,skip=false,frame=0,lastScroll=0;
  const hand=preview||document.createElement('div');
  hand.classList.add('item-in-hand');hand.setAttribute('aria-hidden','true');hand.hidden=true;
  panel.append(hand);
  const current=()=>held;
  function stop(released=false){
   const pointer=press?.pointerId,old=held;
   held=press=null;
   if(pointer!=null&&panel.hasPointerCapture(pointer))panel.releasePointerCapture(pointer);
   if(frame)cancelAnimationFrame(frame);
   frame=lastScroll=0;
   if(!old)return;
   skip=true;hand.hidden=true;hand.replaceChildren();
   panel.classList.remove('item-dragging');old.handle.classList.remove('item-source');
   end?.(old,released===true);
  }
  function target(){
   const d=held;
   if(d.select)return d.select(d);
   const node=document.elementFromPoint(d.clientX,d.clientY);
   return node&&panel.contains(node)?locate(d,node):null;
  }
  function paint(){
   if(!held)return;
   const d=held,spot=target(),rect=d.select?null:span(shape(d)),unit=d.unit;
   const area=spot?.area||{x:d.clientX-(d.dx+.5)*unit,y:d.clientY-(d.dy+.5)*unit,w:rect.w*unit,h:rect.h*unit};
   Object.assign(hand.style,{left:area.x+'px',top:area.y+'px',width:area.w+'px',height:area.h+'px'});
   hand.classList.toggle('blocked',!!spot&&!spot.valid);
   hand.classList.toggle('free',!spot);
   hand.hidden=!!spot?.painted;
  }
  // Short displays may not fit both containers. Slide the dialog under the
  // held item at its top/bottom edge, recomputing the target after scrolling.
  function scroll(now){
   frame=0;
   if(!held||held.select||panel.scrollHeight<=panel.clientHeight)return;
   const r=panel.getBoundingClientRect(),y=held.clientY;
   if(y<r.top||y>r.bottom||held.clientX<r.left||held.clientX>r.right)return;
   const edge=Math.min(40,r.height*.1),speed=Math.min(0,y-r.top-edge)+Math.max(0,y-r.bottom+edge);
   if(!speed)return;
   const before=panel.scrollTop;
   panel.scrollTop+=Math.sign(speed)*Math.max(1,Math.abs(speed)*.023*Math.min(32,now-lastScroll));
   lastScroll=now;
   if(panel.scrollTop!==before){paint();frame=requestAnimationFrame(scroll);}
  }
  function rotate(back){
   if(held.select)return;
   const d=held,{w,h}=span(shape(d));if(w===h&&!d.group)return;
   const {dx,dy}=d;
   d.dx=back?dy:h-1-dy;d.dy=back?w-1-dx:dx;
   d.turns=((d.turns||0)+(back?3:1))%4;
   d.flip=!d.flip;paint();
  }
  function begin(){
   const d=press;
   if(!d.handle.isConnected||!panel.open){stop();return;}
   held=d;
   panel.setPointerCapture(d.pointerId);
   hand.classList.toggle('item-marquee',!!d.select);
   hand.dataset.count=d.group?.length||'';
   if(d.select){start?.(d);return;}
   const {w,h}=span(shape(d)),r=(d.picture||d.handle).getBoundingClientRect();
   // Grab the cell that was actually pressed. A press on a text label
   // uses the centre of the item, not the corner of its card.
   const inArt=!d.center&&d.x>=r.left&&d.x<r.right&&d.y>=r.top&&d.y<r.bottom;
   d.dx=clamp(Math.ceil((inArt?(d.x-r.left)/r.width:.5)*w-.02)-1,w);
   d.dy=clamp(Math.ceil((inArt?(d.y-r.top)/r.height:.5)*h-.02)-1,h);
   d.unit=d.unit||Math.max(15,Math.min(52,r.width/w,r.height/h));
   panel.classList.add('item-dragging');d.handle.classList.add('item-source');
   hand.innerHTML=DeckCargoArt.icon(d.cell.id||d.cell.box);
   start?.(d);
  }
  panel.addEventListener('dragstart',e=>{if(press||e.target.closest('[data-slot],[data-stack],[data-sale],[data-purchase],[data-good]'))e.preventDefault();});
  panel.addEventListener('pointerdown',e=>{
   if(e.button!==0||!e.isPrimary){if(held&&e.button===2)stop();return;}
   skip=false;
   if(press)stop();
   const d=source(e);
   if(!d?.handle||!d.cell&&!d.select)return;
   press={...d,pointerId:e.pointerId,x:e.clientX,y:e.clientY};
  },true);
  window.addEventListener('pointermove',e=>{
   if(press?.pointerId!==e.pointerId)return;
   if(!(e.buttons&1)){stop();return;}
   if(!held){
    if(Math.hypot(e.clientX-press.x,e.clientY-press.y)<(e.pointerType==='touch'?7:4))return;
    begin();if(!held)return;
   }
   e.preventDefault();
   held.clientX=e.clientX;held.clientY=e.clientY;
   paint();
   if(!frame)frame=requestAnimationFrame(scroll);
  },true);
  window.addEventListener('pointerup',e=>{
   if(press?.pointerId!==e.pointerId)return;
   if(!held){stop();return;}
   e.preventDefault();
   const d=held;d.clientX=e.clientX;d.clientY=e.clientY;
   const spot=target();stop(true);drop(d,spot);
  },true);
  // A compatibility click after release must not pick up another object.
  panel.addEventListener('click',e=>{
   if(skip&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();skip=false;}
  },true);
  panel.addEventListener('wheel',e=>{
   if(!held||!e.deltaY)return;
   e.preventDefault();
   if(held.wheelAt==null||e.timeStamp-held.wheelAt>100){rotate(e.deltaY<0);held.wheelAt=e.timeStamp;}
  },{passive:false,capture:true});
  window.addEventListener('keydown',e=>{
   if(!held||!['Escape','KeyQ','KeyE','KeyR'].includes(e.code))return;
   e.preventDefault();e.stopImmediatePropagation();
   if(e.code==='Escape')stop();else if(!e.repeat)rotate(e.code==='KeyQ');
  },true);
  // A suppressed touch callout must not cancel a hold before the finger moves.
  panel.addEventListener('contextmenu',e=>{if(!e.defaultPrevented&&(press||skip)){e.preventDefault();stop();}});
  panel.addEventListener('lostpointercapture',e=>{if(e.target===panel&&press?.pointerId===e.pointerId)stop();});
  window.addEventListener('pointercancel',e=>{if(press?.pointerId===e.pointerId)stop();},true);
  window.addEventListener('blur',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  panel.addEventListener('close',stop);
  return {stop,current};
 }
 return {attach,square,shape,areaOf};
})();
