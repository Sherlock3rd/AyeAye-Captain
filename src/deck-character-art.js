/* Stable actor IDs map all crew and both ports' residents to illustrated art. */
window.DeckCharacterArt=(()=>{
 const urls={};
 for(const [key,src]of Object.entries(DeckCharacterImages)){
  if(src.startsWith('data:')){
   const bytes=Uint8Array.from(atob(src.slice(src.indexOf(',')+1)),c=>c.charCodeAt(0));
   urls[key]=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));
  }else urls[key]=new URL(src,document.baseURI).href;
  document.documentElement.style.setProperty('--character-'+key,'url("'+urls[key]+'")');
 }
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function entry(id){return {key:DeckCast[id]}}
 function html(id,cls='',name='人物'){
  const key=DeckCast[id];
  if(!key)return '';
  return '<span role="img" aria-label="'+esc(name)+'原画" class="character-art '+cls+'" data-art-id="'+id+'" style="--art-image:var(--character-'+key+')"></span>';
 }
 return {entry,html,urls};
})();
