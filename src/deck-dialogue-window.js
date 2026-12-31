/* Only the presentation is shared. The caller owns the next line, the
 * available replies, their costs and the lifetime of the simulation pause. */
window.DeckDialogueWindow=(()=>{
 'use strict';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const layouts={
  brief:{portrait:'fte-guide-portrait',copy:'fte-briefing-copy',title:'fte-briefing-title',next:'fte-briefing-next'},
  story:{portrait:'story-bust',copy:'story-copy',next:'fte-cg-next'},
  port:{portrait:'npc-standing',copy:'port-speaker',title:'port-building',name:'port-speaker-name',line:'port-npc-line',actions:'port-choices'},
  shore:{portrait:'resident-standing',name:'shore-talk-title',line:'shore-talk-lines',next:'shore-talk-service'},
  event:{copy:'meeting-speaker',line:'morning-line',next:'morning-finish'}
 };
 // Match phrases, never HTML, and leave punctuation and the original spoken
 // text intact. Give a repeated term emphasis only on its first occurrence.
 const subjects=['轻轻带一点舵','把舵交给我','水手酒馆','搬去隔壁的 Nemesis','三尾鲜鱼','钓三尾鲜鱼','去银鳞渔场','银鳞渔场',
  '升满帆','避战逃离','船舵','拉索','灯塔','黑帆','甩开他们','交给你','委托所','码头','铁湾港','晨潮港','委托板','全员上船',
  '第一份工作','船籍','十六个人','亲眼看看','老伙伴','全帆','帆索','船匠','改造','海图','行李','收锚','维修','召回','补给',
  '口粮','热食','淡水','修材','木材','渔网','药箱','委托','伙伴','工资','海峡','通缉','金币','粮水','伊芙','米拉','Nemesis'];
 function words(text,focus){
  const s=String(text||'');
  const phrase=focus||subjects.find(term=>s.includes(term));
  const index=phrase?s.indexOf(phrase):-1;
  if(index<0)return esc(s);
  const tail=s.slice(index+phrase.length),stop=tail.match(/^[，。！？、…”」）》]+/)?.[0]||'';
  const accent='<mark>'+esc(phrase)+'</mark>';
  return esc(s.slice(0,index))+(stop?'<span class="dialogue-phrase">'+accent+stop+'</span>':accent)+esc(tail.slice(stop.length));
 }
 function portrait(id,name,cls=''){
  const art=DeckCharacterArt.entry(id);
  return '<span class="dialogue-portrait '+cls+'" data-sheet="'+art.key+'" aria-hidden="true">'+
    DeckCharacterArt.html(id,'dialogue-actor',name)+'</span>';
 }
 const attr=id=>id?' id="'+id+'"':'';
 function mount(host,o){
  const spec=layouts[o.kind],{id,kind}=o,hasNext=!!o.onNext,select=!!spec.actions||o.choices;
  const [speaker,role]=String(o.name).split(' · ');
  const name=window.DeckCrewNames?.label(id,speaker)||speaker;
  const label=o.label||'继续';
  const stage=document.createElement('div');
  stage.className='dialogue-stage dialogue-'+kind+(o.art?' illustrated':'')+(select?' has-options':'');
  stage.dataset.actorId=id;
  stage.setAttribute('role','group');stage.setAttribute('aria-label',o.title||name);
  const atPort=kind==='port',atSea=kind==='brief',story=kind==='story';
  if(atPort)stage.classList.add('port-scene');
  const art=portrait(id,name,'character-bust '+(spec.portrait||''));
  stage.innerHTML=
   '<div class="dialogue-scenery'+(story?' fte-scene-art':'')+'"></div>'+
   '<div class="dialogue-cast"'+attr(atPort?'port-npc-portrait':kind==='shore'?'shore-talk-art':null)+'>'+art+'</div>'+
   (!atSea&&!story?'<div class="dialogue-caption"'+attr(spec.title)+'><span>'+esc(o.title)+'</span>'+
    (o.page?'<small>'+esc(o.page)+'</small>':'')+'</div>':'')+
   '<div class="dialogue-sheet '+(spec.copy||'')+(story?' story-dialogue':'')+'">'+
    '<div class="dialogue-ribbon"'+attr(spec.name)+'><b>'+esc(name)+'</b>'+(role?'<span>'+esc(role)+'</span>':'')+'</div>'+
    '<p class="dialogue-words"'+attr(spec.line)+' role="status" aria-live="polite" aria-atomic="true">'+words(o.text,o.focus)+'</p>'+
    '<footer class="dialogue-foot">'+
     (select?'<div class="dialogue-options"'+attr(spec.actions)+' role="group" aria-label="对话选项"></div>':'')+
     (hasNext?'<button type="button" class="dialogue-next"'+attr(spec.next)+' aria-label="'+esc(label)+'"'+(atSea&&top===window?' autofocus':'')+'>'+
       (o.showLabel?'<span>'+esc(label)+'</span>':'')+
       '<svg class="page-cue" aria-hidden="true" viewBox="0 0 45 40"><circle cx="6" cy="20" r="4.5" fill="#dca559"/>'+
       '<path d="M17 6 36 20 17 34" fill="none" stroke="#d39846" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>'+
       '<path d="M17 4 36 18" fill="none" stroke="#f4c776" stroke-width="5" stroke-linecap="round"/></svg></button>':'')+
    '</footer></div>';
  if(o.portrait&&DeckCharacterArt.urls[o.portrait]){
    // All portraits carry their own alpha. Keep each scene variant on the original cast ID.
    const face=stage.querySelector('.dialogue-actor');
    face.style.setProperty('--art-image','var(--character-'+o.portrait+')');
    face.parentElement.dataset.sheet=o.portrait;
  }
  if(o.art){
    const layer=stage.querySelector('.dialogue-scenery');
    const old=host.querySelector('.dialogue-scenery img');
    const img=old&&old.getAttribute('src')===o.art?old:new Image();
    img.alt=o.artAlt||o.title;layer.append(img);
    if(img!==old){img.fetchPriority='high';img.src=o.art;}
    if(story&&img!==old){
      // The first line waits for the full-bleed plate. Following lines reuse
      // the same decoded image and never replay the reveal.
      stage.classList.add('waiting-for-art');
      const decode=img.decode?img.decode().catch(()=>{}):Promise.resolve();
      const delay=ms=>new Promise(r=>setTimeout(r,ms));
      Promise.race([decode,delay(2400)]).then(async()=>{
        if(!stage.isConnected)return;
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches)await delay(320);
        stage.classList.remove('waiting-for-art');
        if(stage.isConnected&&host.open)stage.querySelector('.dialogue-next')?.focus({preventScroll:true});
      });
    }
  }
  if(hasNext){
    const next=stage.querySelector('.dialogue-next');
    next.onclick=o.onNext;
    // Advancing a single line is safe. A purchase, vote, handover or other
    // explicit decision must still be made on the action itself.
    if(o.tap){
      const box=stage.querySelector('.dialogue-sheet');
      box.classList.add('can-advance');
      box.onclick=e=>{
        if(e.target.closest('button')||window.getSelection()?.toString()||!next.isConnected)return;
        next.click();
      };
    }
  }
  host.replaceChildren(stage);
  if(o.onNext&&host.open)stage.querySelector('.dialogue-next').focus({preventScroll:true});
  return stage;
 }
 // A standalone painting has no active speaker, line or reply controls.
 function showEvent(host,plate,onNext){
  const button=document.createElement('button'),img=new Image(),cue=document.createElement('span');
  button.type='button';button.id='fte-cg-next';button.className='story-event';
  button.setAttribute('aria-label',plate.title+' · 继续');
  img.fetchPriority='high';img.alt=plate.alt;img.draggable=false;
  // A native picture swaps composition on rotation without advancing the story.
  if(plate.portraitSrc){
    const picture=document.createElement('picture'),source=document.createElement('source');
    source.media=plate.portraitMedia;source.srcset=plate.portraitSrc;
    picture.append(source,img);button.append(picture);
  }else button.append(img);
  img.src=plate.src;
  cue.textContent='继续';
  button.append(cue);host.replaceChildren(button);
  button.onclick=()=>{if(button.isConnected&&host.open)onNext();};
  if(host.open)button.focus({preventScroll:true});
 }
 function spoken(){
  const host=document.querySelector('#port-panel[open][data-tavern] .tavern-host');
  if(host)return {id:Number(host.dataset.actorId),text:host.querySelector('#port-npc-line').textContent.trim()};
  const line=document.querySelector('dialog[open] .dialogue-stage .dialogue-words');
  if(!line||line.closest('[hidden]'))return null;
  return {id:Number(line.closest('.dialogue-stage').dataset.actorId),text:line.textContent.trim()};
 }
 return {mount,showEvent,portrait,spoken,words};
})();
