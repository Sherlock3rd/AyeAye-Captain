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
 // The captain is always actor 6. Choose a look before constructing the
 // voyage, without replacing the shared cast or the gallery's originals.
 let captainGender='male';
 function selectCaptain(value){captainGender=value==='female'?'female':'male';}
 function entry(id,gender=captainGender){
  const key=DeckCast[id];
  return {key:key==='captain'&&gender==='female'?'captainFemale':key};
 }
 function cinematic(id){
  const plate=DeckCinematicArt[id];
  return captainGender==='female'&&plate?.female?{...plate,...plate.female}:plate;
 }
 function html(id,cls='',name='人物'){
  const {key}=entry(id);
  if(!key)return '';
  return '<span role="img" aria-label="'+esc(name)+'原画" class="character-art '+cls+'" data-art-id="'+id+'" style="--art-image:var(--character-'+key+')"></span>';
 }
 return {entry,html,urls,selectCaptain,cinematic,get captainGender(){return captainGender},
  get stormCaptain(){return captainGender==='female'?'captainStormFemale':'captainStorm'}};
})();
