/* Project the next real control into the visual viewport. Never change the
 * control's position, hit area, focus order or event handlers. */
window.DeckTutorial=function(){
 'use strict';
 const root=document.createElement('div');
 root.id='fte-focus';root.setAttribute('aria-hidden','true');root.hidden=true;
 if(root.showPopover)root.setAttribute('popover','manual');
 root.innerHTML=
  '<i class="guide-ring"><i class="guide-sweep"></i></i>'.repeat(2)+
  '<div class="guide-hand">'+
  '<svg viewBox="0 0 130 130" class="guide-hook" xmlns="http://www.w3.org/2000/svg" fill="none">'+
  '<defs>'+
  '<linearGradient id="iron" x1="0" y1="0" x2="1" y2=".5"><stop stop-color="#2b3036"/><stop offset=".17" stop-color="#fff9e3"/><stop offset=".27" stop-color="#b5b9b4"/><stop offset=".46" stop-color="#515867"/><stop offset=".63" stop-color="#ede4d1"/><stop offset=".85" stop-color="#fff9e7"/><stop offset="1" stop-color="#625853"/></linearGradient>'+
  '<linearGradient id="sleeve" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#121c26"/><stop offset=".18" stop-color="#687883"/><stop offset=".34" stop-color="#c3c5b5"/><stop offset=".46" stop-color="#7c8581"/><stop offset=".69" stop-color="#35424a"/><stop offset=".86" stop-color="#19232f"/><stop offset="1" stop-color="#879994"/></linearGradient>'+
  '<linearGradient id="brass"><stop stop-color="#6f4024"/><stop offset=".22" stop-color="#ffe496"/><stop offset=".42" stop-color="#bb7837"/><stop offset=".69" stop-color="#ffdb7e"/><stop offset="1" stop-color="#744526"/></linearGradient></defs>'+
  // Hot-forged crook. The sharpened end at (116,56) is the transform origin.
  '<g stroke-linejoin="round" stroke-linecap="round">'+
  '<path d="M47 67C65 53 53 22 80 10C106 -2 133 20 116 56C115 29 103 16 88 22C69 29 79 58 60 74Z" fill="url(#iron)" stroke="#201e24" stroke-width="4"/>'+
  '<path d="M51 66C66 53 56 24 82 12C101 4 122 15 119 40M71 44Q72 35 76 27" stroke="#fffce8" stroke-width="2.4"/>'+
  '<path d="M58 67C72 52 61 27 86 16M99 17Q114 20 116 42" stroke="#333541" stroke-width="2" opacity=".65"/>'+
  '<path d="M84 12L88 17M80 15L82 17M67 35L71 37M65 40L70 42M64 46L68 47" stroke="#765948" stroke-width="1.2"/>'+
  '<g transform="translate(49 71) rotate(32)">'+
  '<path d="M-9 -9L-7 -15Q0 -18 8 -15L10 -8" fill="url(#iron)" stroke="#1c2028" stroke-width="3"/>'+
  '<path d="M-16 1Q-15 -11 0 -12Q15 -11 16 1L18 9H-18Z" fill="url(#brass)" stroke="#151d26" stroke-width="3"/>'+
  '<path d="M-17 2Q0 -4 17 2Q29 6 31 46Q0 54 -31 46Q-29 6 -17 2Z" fill="url(#sleeve)" stroke="#17212b" stroke-width="3"/>'+
  '<path d="M-20 5Q0 -2 20 5L22 10Q0 4 -22 10ZM-31 39Q0 47 31 39L32 47Q0 57 -32 47Z" fill="url(#brass)" stroke="#352219" stroke-width="2"/>'+
  '<path d="M-28 41Q-5 47 26 42M-17 6Q-2 1 12 5" stroke="#fff0b5" stroke-width="1.7"/>'+
  '<path d="M-21 15Q-11 12 -14 23Q-23 17 -23 27T-11 35M21 15Q11 12 14 23Q23 17 23 27T11 35" stroke="#d9cea9" stroke-width="2"/>'+
  '<circle cy="25" r="11" stroke="#34261c" fill="#16364a" stroke-width="3"/>'+
  '<circle cy="25" r="10.4" stroke="#e6b768" stroke-width="1.6"/>'+
  '<path d="M0 10L3 22L12 25L3 28L0 40L-3 28L-12 25L-3 22Z" fill="url(#brass)"/>'+
  '<path d="M0 11V25L-3 22ZM11 25L3 28L0 25ZM0 38L-3 28L0 25Z" fill="#fff0b0"/>'+
  '<g fill="#ffe299" stroke="#4c3423" stroke-width="1.2">'+
  '<circle cx="-23" cy="45" r="2.25"/><circle cx="23" cy="45" r="2.25"/><circle cy="48" r="2.25"/></g></g>'+
  '<path d="M100 2L102 10L110 12L102 14L100 22L98 14L90 12L98 10Z" fill="#fffbe0"/></g></svg></div>';
 document.body.append(root);
 const hand=root.querySelector('.guide-hand'),rings=root.querySelectorAll('.guide-ring');
 let targets=[],stamp='';
 function clear(){
  if(root.hidden&&!targets.length)return;
  for(const el of targets)el.classList.remove('fte-target');
  targets=[];stamp='';
  if(root.hidePopover&&root.matches(':popover-open'))root.hidePopover();
  root.hidden=true;
  for(const ring of rings)ring.hidden=true;
 }
 function rectOf(el){
  if(!el||!el.isConnected||el.matches(':disabled,[aria-disabled=true]')||el.closest('[hidden],[inert]'))return;
  const r=el.getBoundingClientRect();
  if(!r.width||!r.height||r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1)return;
  const head=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
  if(!head||!el.contains(head))return;
  const x=Math.max(2,Math.round(r.left)-5),y=Math.max(2,Math.round(r.top)-5);
  return {x,y,w:Math.min(innerWidth-2,Math.round(r.right)+5)-x,h:Math.min(innerHeight-2,Math.round(r.bottom)+5)-y};
 }
 function place(rects,modal){
  const {x,y,w,h}=rects[0],s=Math.max(47,Math.min(99,innerHeight*.128,innerWidth*.156));
  const shields=[...rects];
  const fishing=targets[0]?.closest('#fish-box');
  if(fishing)for(const el of fishing.querySelectorAll('button,#fish-status,#fish-progress,#fish-meter')){
   if(targets.includes(el))continue;
   const r=el.getBoundingClientRect();
   if(r.width)shields.push({x:r.x,y:r.y,w:r.width,h:r.height});
  }
  for(const el of document.querySelectorAll('#fte-guide:not([hidden]),dialog[open] .dialogue-words,dialog[open] .dialogue-ribbon,#crew-speech .crew-bubble[data-kind="passage"]:not([hidden]),#crew-speech .crew-bubble[data-kind="pursuit"]:not([hidden]),#pilot-strip:not([hidden])>*,#helm:not(.folded) button,#passage-head,.shore-building-label:not([hidden]),#shore-captain-marker:not([hidden]),#shore-toolbar:not([hidden]) button,#gold-resource,#shore-camera,#audio-toggle,#navigation-bar,#bottom-nav')){
   if(modal&&!modal.contains(el)||targets.includes(el))continue;
   const r=el.getBoundingClientRect();if(r.width)shields.push({x:r.x,y:r.y,w:r.width,h:r.height});
  }
  // Place the tip just outside the ring. Try all four edges, and both
  // handednesses, before choosing a position in cramped landscape layouts.
  const options=[
   [x-6,y+h/2,0],[x+w/2,y-6,90],[x+w+6,y+h/2,180],[x+w/2,y+h+6,-90]
  ];
  let best;
  const overlap=(a,b,c,d)=>Math.max(0,Math.min(b,d)-Math.max(a,c));
  for(const [px,py,angle]of options)for(const flip of [1,-1]){
   const shift=s*.445,off=flip*s*.065,side=angle===0||angle===-90?1:-1;
   const cx=px+side*(angle%180?off:-shift),cy=py+side*(angle%180?shift:off);
   const left=cx-s*.46,top=cy-s*.46,right=cx+s*.46,bottom=cy+s*.46;
   let penalty=Math.max(0,3-left,3-top,right-innerWidth+3,bottom-innerHeight+3)*s*10;
   for(const r of shields)penalty+=overlap(left,right,r.x,r.x+r.w)*overlap(top,bottom,r.y,r.y+r.h)*3;
   const blocked=document.elementFromPoint(cx,cy)?.closest('button,summary,input');
   if(blocked)penalty+=s*s;
   if(!best||penalty<best.penalty)best={penalty,px,py,angle,flip};
  }
  const {px,py,angle,flip}=best;
  hand.style.cssText='width:'+s+'px;height:'+s+'px;left:'+(px-s*116/130)+'px;top:'+(py-s*56/130)+
    'px;transform:rotate('+angle+'deg) scaleY('+flip+')';
  // With no safe edge on a phone, the animated ring alone marks the
  // action. Keep the tension bar and the exit button readable.
  if(fishing&&best.penalty>0)hand.style.display='none';
  root.classList.toggle('guide-dialog',!!modal);
 }
 function point(selectors,alternatives=false){
  if(!selectors||DeckLoading.opening||document.querySelector('#debug:not([hidden])')){clear();return;}
  // A service can open another dialog above the conversation. Let the
  // hit test in rectOf determine which controls are reachable on screen.
  let items=[];
  for(const selector of selectors){
   items=[...document.querySelectorAll(selector)].map(el=>({el,r:rectOf(el)})).filter(x=>x.r);
   if(items.length)break;
  }
  if(!items.length){clear();return;}
  const modal=items[0].el.closest('dialog[open]');
  items=items.slice(0,alternatives?2:1);
  if(targets.length!==items.length||targets.some((el,i)=>items[i].el!==el)){
   clear();targets=items.map(({el})=>el);
   for(const el of targets)el.classList.add('fte-target');
  }
  const rects=items.map(({r})=>r),key=JSON.stringify([innerWidth,innerHeight,rects,modal?.id]);
  if(stamp===key&&!root.hidden&&(!root.showPopover||root.matches(':popover-open')))return;
  stamp=key;
  for(const [i,ring]of rings.entries()){
   const r=rects[i];ring.hidden=!r;
   if(!r)continue;
   const radius=Math.min(22,r.h*.42,r.w*.4);
   ring.style.cssText='left:'+r.x+'px;top:'+r.y+'px;width:'+r.w+'px;height:'+r.h+'px;border-radius:'+radius+'px';
   ring.style.setProperty('--halo',Math.max(48,Math.min(98,r.h*1.25,r.w))+'px');
  }
  place(rects,modal);
  root.hidden=false;
  if(root.showPopover&&!root.matches(':popover-open'))root.showPopover();
 }
 // Popovers can outlive their originating dialog. Clear synchronously, even
 // while paused, and let the next projection resolve the new action.
 document.addEventListener('click',e=>{if(targets.some(el=>el.contains(e.target)))clear()},true);
 document.addEventListener('close',clear,true);
 document.addEventListener('visibilitychange',clear);
 addEventListener('resize',clear);
 return {point,clear};
};
