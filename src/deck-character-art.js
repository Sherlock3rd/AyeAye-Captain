/* Stable actor IDs map all crew and both ports' residents to illustrated art. */
window.DeckCharacterArt=(()=>{
 const urls={};
 for(const [key,src]of Object.entries(DeckCharacterImages)){
  const bytes=Uint8Array.from(atob(src.slice(src.indexOf(',')+1)),c=>c.charCodeAt(0));
  urls[key]=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));
  document.documentElement.style.setProperty('--character-'+key,'url("'+urls[key]+'")');
 }
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function entry(id){
  if(id===102)return {key:'eve',col:0,row:0,cols:1,rows:1};
  if(id===6)return {key:'captain',col:0,row:0,cols:1,rows:1};
  if(id===7)return {key:'helm',col:0,row:0,cols:1,rows:1};
  const local=id>=100,n=local?id-100:id;
  return {key:local?'npc':'crew',col:n%4,row:Math.floor(n/4),cols:4,rows:local?2:4};
 }
 function html(id,cls='',name='人物'){
  const e=entry(id),x=e.cols===1?0:e.col/(e.cols-1)*100,y=e.rows===1?0:e.row/(e.rows-1)*100;
  const bust=['story-bust','fte-guide-portrait','npc-standing','resident-standing'].includes(cls);
  const markup='<span role="img" aria-label="'+esc(name)+'原画" class="character-art '+(bust?'bust-source':cls)+'" data-art-id="'+id+'" style="--art-image:var(--character-'+e.key+');--art-ratio:'+(e.cols===1?'2 / 3':'1')+';--art-size:'+e.cols*100+'% '+e.rows*100+'%;--art-x:'+x+'%;--art-y:'+y+'%"></span>';
  return bust?'<span class="character-bust '+cls+'" data-art-id="'+id+'">'+markup+'</span>':markup;
 }
 return {entry,html,urls};
})();
