/* Inline illustrations are self-contained and work offline. */
window.DeckArt=(()=>{
function card(kind){
 const art={
 feast:'<path d="M55 89h130q-4 42-65 42T55 89" fill="#c97d53"/><path d="M65 89q55-35 110 0" fill="#efe1ac"/><path d="M92 65q-15-15 0-30m28 27q-15-15 0-30m28 33q-15-15 0-30" fill="none" stroke="#fce5b1" stroke-width="5"/>',
 rest:'<path d="M35 50v94m170-94v94" stroke="#967150" stroke-width="7"/><path d="M35 65q85 100 170 0-85 135-170 0" fill="#6eaab6"/><circle cx="94" cy="92" r="13" fill="#e6c29c"/><path d="m98 105 57 10" stroke="#e9b76a" stroke-width="19"/><path d="m170 36 10-13h-10m18-4 10-13h-10" fill="none" stroke="#e9d499" stroke-width="3"/>',
 care:'<rect x="68" y="65" width="105" height="69" rx="10" fill="#cbbb9b"/><path d="M98 65V49h45v16" fill="none" stroke="#d5b97e" stroke-width="6"/><path d="M110 82h20v12h12v19h-12v12h-20v-12H98V94h12" fill="#6caba1"/>',
 water:'<path d="M120 29Q54 100 82 127q38 30 76 0 29-29-38-98" fill="#65aec3"/><path d="M95 101q-7 15 12 24" fill="none" stroke="#c7ebec" stroke-width="6"/><path d="M25 147q20-12 40 0t40 0t40 0t40 0t40 0" fill="none" stroke="#6d9fae" stroke-width="3"/>',
 trade:'<path d="m54 73 66-28 66 28v64H54Z" fill="#ad7b4c"/><path d="m54 73 66 25 66-25M120 98v51m-44-85 66 27m0 0v53" fill="none" stroke="#e4bd79" stroke-width="5"/><circle cx="183" cy="126" r="19" fill="#eac46a"/><path d="M183 114v24m-5-18h10m-10 12h10" stroke="#a17c48" stroke-width="3"/>',
 fish:'<path d="M45 91q55-68 125 0-65 66-125 0m125 0 35-29v58Z" fill="#85c4c6"/><path d="m87 61 31-20 18 22" fill="#e4c178"/><circle cx="68" cy="87" r="5" fill="#173447"/><path d="M150 69q-19 23 0 44" fill="none" stroke="#3c8395" stroke-width="4"/>'
 };
 return '<svg viewBox="0 0 240 170" role="img" aria-label="'+({feast:'热饭与蒸汽',rest:'甲板吊床',care:'医务箱',water:'淡水',trade:'货物交换',fish:'海鱼'})[kind]+'"><rect width="240" height="170" rx="12" fill="#193e4c"/><circle cx="185" cy="36" r="20" fill="#eacb8a" opacity=".2"/><path d="M0 139q40-15 80 0t80 0t80 0v31H0" fill="#285465"/>'+ (art[kind]||art.trade)+'</svg>';
}
function specimen(d,locked=false){
 let shape='';const c=locked?'#5d747a':d.color;
 if(['box','treasure'].includes(d.shape))shape='<path d="M56 68h125v65H56Z"/><path d="M56 68q65-65 125 0M88 60v74m62-74v74" fill="none" stroke="#e7c878" stroke-width="8"/>';
 else if(d.shape==='boot')shape='<path d="M86 36h49v67l42 11v23H69v-30h17Z"/>';
 else if(d.shape==='bottle')shape='<path d="M107 29h26v30l20 18v64H87V77l20-18Z"/><path d="M110 27h20" stroke="#cbaa75" stroke-width="9"/>';
 else if(d.shape==='relic')shape='<circle cx="120" cy="88" r="47"/><circle cx="120" cy="88" r="34" fill="#31586a"/><path d="m120 55-12 43 12-10 12 10Z" fill="#e4ad82"/>';
 else if(d.shape==='coral')shape='<path d="M120 145V45m0 52-34-26V45m34 70 39-29V58m-39 8 24-21m-58 26-20-5" fill="none" stroke="'+c+'" stroke-width="13" stroke-linecap="round"/>';
 else if(d.shape==='star')shape='<path d="m120 25 15 42 48-7-34 33 20 45-49-23-49 23 20-45-34-33 48 7Z"/>';
 else if(d.shape==='shell')shape='<path d="M120 140Q32 90 65 49q55-44 110 0 33 41-55 91Z"/><path d="m120 140-40-85m40 85V43m0 97 40-85" stroke="#f2ddc4" stroke-width="3" fill="none"/>';
 else if(d.shape==='crab')shape='<ellipse cx="120" cy="95" rx="40" ry="28"/><path d="m85 83-27-22 6-26m91 48 27-22-6-26M83 102l-31 16m104-16 32 16M90 116l-27 23m87-23 27 23" stroke="'+c+'" stroke-width="9" fill="none"/><circle cx="65" cy="35" r="16"/><circle cx="175" cy="35" r="16"/>';
 else if(d.shape==='octopus')shape='<ellipse cx="120" cy="68" rx="35" ry="39"/><path d="M95 92q-45 60-53 27m62-27q-24 66-33 39m44-39q-3 80-16 53m25-53q15 69 25 41m-16-41q34 65 44 32m-34-32q58 45 59 15" stroke="'+c+'" stroke-width="10" fill="none"/>';
 else {const long=d.shape==='long',round=d.shape==='round';shape='<ellipse cx="112" cy="89" rx="'+(long?78:round?47:66)+'" ry="'+(long?16:round?49:34)+'"/><path d="m172 89 40-30v60Z"/><path d="m90 60 26-28 26 30m-45 54 25 23 18-22" fill="#d8be82"/>'+(d.shape==='wing'?'<path d="m110 85 38-67 25 55m-63 21 38 62 25-49" fill="#c3e6e8"/>':'')+'<circle cx="65" cy="82" r="5" fill="#162c3c"/>';
  for(let i=0;i<3;i++)shape+='<path d="M'+(105+i*16)+' 72v30" stroke="#ffffff" opacity=".22" stroke-width="4"/>';
 }
 return '<svg viewBox="0 0 240 170" role="img" aria-label="'+(locked?'未发现鱼获':d.name)+'"><g fill="'+c+'">'+shape+'</g></svg>';
}
return {card,specimen};
})();
