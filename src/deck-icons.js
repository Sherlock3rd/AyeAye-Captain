/* All paintings are local and offline. Convert once on first use so an item
   repeated throughout a full hold or a shop has a short, stable image URL. */
window.DeckIcons=(()=>{
 'use strict';
 const paintings=window.DeckIconPaintings,cache=new Map();
 delete window.DeckIconPaintings;
 const ink='#121d23',paper='#ffedcc',gold='#f3c370',dark='#884529',teal='#759995',red='#c34934';
 const path=(d,fill='none',stroke=ink,w=2)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
 const circle=(x,y,r,fill,stroke=ink,w=2)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
 const brass='url(#brass)',linen='url(#linen)',blue='url(#blue)';
 const def=(name,stops)=>'<linearGradient id="'+name+'" x1="20%" y1="0%" x2="65%" y2="100%">'+stops.map((c,i)=>'<stop offset="'+i/(stops.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>';
 const defs=def('brass',['#ffefbd','#ecb258','#b55d28','#ffe0a1'])+def('linen',['#fff7d9','#efd29f','#997954'])+def('blue',['#70a0aa','#294e5b','#142939']);
 function image(body){
  return '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 64 64" stroke-linejoin="round" stroke-linecap="round"><defs>'+defs+'</defs>'+body+'</svg>';
 }
 function deck(level){
  return [2,1,0].map(i=>{
   const y=15+i*14,chosen=i===level;
   return '<g transform="translate(0 '+y+')">'+path('M4 1 32-11 60 1v6L32 19 4 7Z',chosen?dark:'#263b40',ink,2.5)+
    path('M4 0 32-12 60 0 32 12Z',chosen?brass:blue,chosen?'#ffe6a7':'#90ada8',2)+
    path('M6 2 32 13 58 2','none',chosen?paper:'#739291',2)+
    (chosen?path('M13-2 32 6 51-2M22-6l18 8','none','#914b2f',1.8)+path('M29 14h6v5h-6Z',gold,ink,1):'')+'</g>';
  }).join('');
 }
 function sail(fraction){
  const y=13+Math.round(fraction*28);
  return path('M3 45Q27 50 61 43L50 56 13 58Z',brass,ink,3)+path('M11 50Q36 54 54 48','none',paper,2.3)+
   path('M28 49V4h5v44',brass,ink,2)+path('M32 3 56 6 32 11Z',red,ink,1.5)+
   path('M10 16 52 12M11 17 5 43m45-30 11 29','none',ink,4)+
   path('M9 15 52 12','none',gold,3)+
   path('M12 16 49 13Q44 '+(.5*y+6)+' 51 '+y+'Q30 '+(y+9)+' 9 '+(y+3)+'Q18 '+(.5*y+8)+' 12 16Z',linen,ink,2.5)+
   path('M15 18 45 15','none',paper,2.8)+
   (fraction?path('M19 20q1 '+(y-20)+' 16 '+(y-18)+'l-20 0Z',paper,'none'):'');
 }
 const preview=path('M2 17 61 12 56 37 44 50H17L6 39Z',blue,ink,3)+
  path('M7 20 57 16 55 25 9 28Z',linen,ink,1.8)+path('M10 30 54 27 51 35 13 38Z',teal,ink,1.8)+
  path('M13 39 51 36 43 46 19 48Z',brass,ink,2)+
  path('M16 17v11m12-12v11m13-12v11M21 30v9m13-10v8m11-9v8M27 39v9m12-10v9','none',ink,3)+
  path('M2 13q24 1 59-5M7 54q5-4 11 0t12 0 12 0 12 0','none',gold,3.2);
 const center=circle(32,32,22,blue,gold,3)+circle(32,32,15,'none',teal,2)+
  path('M32 2v12m0 36v12M2 32h12m36 0h12','none',paper,4)+path('m32 15 10 28-10-5-10 5Z',brass,ink,2)+path('M32 16v21l-8 4Z',paper,'none');
 const sun=circle(32,32,15,brass,gold,3)+path('M32 3v8m0 42v8M3 32h8m42 0h8M11 11l6 6m30 30 6 6M11 53l6-6m30-30 6-6','none',paper,4);
 const moon=path('M53 43Q23 41 29 6C-1 14 3 53 30 57Q46 58 53 43Z',linen,paper,2)+path('M47 5l3 11 11 3-11 3-3 11-3-11-11-3 11-3Z',gold,'none');
 const rain=path('M13 37a10 10 0 0 1 0-20q9-22 30-7l5 6q17 2 11 17l-8 4Z',blue,paper,3.2)+
  path('m33 20-13 23h10l-4 17 18-26H33l9-14Z',gold,ink,2)+path('M15 43 9 54m42-11-6 11','none','#89d3cf',4);
 const weather=path('M4 19q22-9 34-3t14-8M5 33h42q13 0 10-9M9 47h23q11 0 7 10','none',paper,5);
 const flag=path('M10 56V8','none',gold,5)+circle(10,6,4,gold,'none')+path('M12 11Q21 4 35 11t24-1L47 24l12 9q-13 8-27 1t-20 3Z',red,gold,3)+path('M18 13q6-3 14 0','none',paper,2);
 const whirl=path('M59 26C51 3 23 10 14 23 3 42 26 57 40 45S36 22 28 29s3 11 5 7M5 33c4 26 39 33 52 6','none',gold,5);
 const glyphs={hudPreview:preview,hudCenter:center,hudTop:deck(0),hudMiddle:deck(1),hudLow:deck(2),
  sail0:sail(0),sail50:sail(.5),sail100:sail(1),sun,moon,rain,weather,hudFlag:flag,hudCurrent:whirl};
 const has=id=>Object.hasOwn(paintings,id)||Object.hasOwn(glyphs,id);
 function src(id){
  if(!has(id))throw Error('Missing maritime icon '+id);
  if(!cache.has(id)){
   const type=Object.hasOwn(glyphs,id)?'image/svg+xml':'image/webp';
   const data=type==='image/svg+xml'?image(glyphs[id]):Uint8Array.from(atob(paintings[id]),c=>c.charCodeAt(0));
   cache.set(id,URL.createObjectURL(new Blob([data],{type})));
  }
  return cache.get(id);
 }
 // The twenty chart seals share a decoded bitmap per island. Preserve
 // the engraved chart path while the first frame is decoding or if a
 // newly added island does not have its own miniature yet.
 const chart=new Map();
 for(const id of Object.keys(paintings))if(id.startsWith('land-')){
  const img=new Image();img.decoding='async';img.src=src(id);chart.set(id.slice(5),img);
 }
 function landmark(context,feature){
  const img=chart.get(feature);if(!img?.complete||!img.naturalWidth)return false;
  context.save();context.beginPath();context.arc(0,0,18.8,0,2*Math.PI);context.clip();
  context.drawImage(img,-17.5,-17.5,35,35);context.restore();return true;
 }
 function icon(id,cls=''){
  return '<img class="cargo-pixel '+cls+'" data-ink="'+id+'" src="'+src(id)+'" draggable="false" alt="">';
 }
 function specimen(d,locked=false){
  return '<svg class="ink-specimen'+(locked?' undiscovered':'')+'" viewBox="0 0 240 170" role="img" aria-label="'+(locked?'未发现鱼获':d.name)+'">'+
   '<image width="240" height="170" href="'+src(d.id)+'" data-ink="'+d.id+'"/></svg>';
 }
 // Buttons whose label is rewritten by the simulation use decorative CSS.
 // Their textContent, accessibility name, listeners and hit area stay intact.
 for(const key of ['hudAnchor','hudHelm','hudCrew','hudFlag','hudFish','hudCannon','hudBlades','hudFireball','hudChain','hudMap','hudLog','hudSpy','hudBoard','hudCards','hudRam','hudEvade','ammo','lantern','sail0','sail50','sail100','sun','moon','rain','weather']){
  document.documentElement.style.setProperty('--ink-'+key,'url("'+src(key)+'")');
 }
 return {has,src,icon,specimen,landmark,ids:Object.freeze([...Object.keys(paintings),...Object.keys(glyphs)])};
})();
