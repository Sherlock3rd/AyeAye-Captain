/* Brass controls and the stone rubbing above them use the same three
 * engraved emblems. The dive model owns all input, progress and rewards. */
window.DeckDivePuzzle=function(panel,model){
 const names=['日','月','星'];
 const shapes=[
  '<circle cx="24" cy="24" r="10"/>'+Array.from({length:8},(_,i)=>'<path transform="rotate('+45*i+' 24 24)" d="M21 11 24 1 27 11Z"/>').join(''),
  '<path d="M32 4A20.5 20.5 0 1 0 44 32 18 18 0 0 1 32 4Z"/><path d="M33 11 35 17 41 19 35 21 33 27 31 21 25 19 31 17Z"/>',
  '<path fill-rule="evenodd" d="M24 1 30 17 46 24 30 30 24 47 18 30 2 24 18 17Z M24 16 19 24 24 32 29 24Z"/><path d="M36 11 41 6 39 13 34 15ZM8 35 14 33 12 38 6 41Z"/>'
 ];
 const symbols=shapes.map(shape=>'<svg aria-hidden="true" viewBox="0 0 48 48" fill="currentColor">'+shape+'</svg>');
 panel.innerHTML='<h2></h2><div class="rubbing" aria-label="石刻线索"></div><p></p><div class="tumblers">'+
  [0,1,2].map(i=>'<button type="button" data-seal="'+i+'"><span></span><b></b></button>').join('')+
  '</div><div class="seal-feedback" role="status"></div>';
 const buttons=Array.from(panel.querySelectorAll('button'));
 for(const [i,b] of buttons.entries())b.onclick=()=>model.press(i);
 let previous=null,signature='';
 return function draw(s){
  const p=s.puzzle;
  panel.hidden=!p||s.paused;
  if(panel.hidden)return;
  const dial=p.mode==='dial',back=p.mode==='reverse';
  const sig=p.step+'-'+p.wrong+'-'+p.dials.join('');
  if(previous===p&&signature===sig)return;
  if(previous!==p){
   panel.querySelector('h2').textContent=s.site.name+' · '+p.gate.name;
   panel.querySelector('.rubbing').innerHTML=p.clue.map(i=>'<span>'+symbols[i]+names[i]+'</span>').join('');
   panel.querySelector('p').textContent=dial?'转动下方圆盘，让图案与上方石刻对齐':back?'从右往左，依次按下石刻上的图案':'从左往右，依次按下石刻上的图案';
  }
  signature=sig;previous=p;
  for(const [i,b] of buttons.entries()){
   const symbol=dial?p.dials[i]:i;
   b.querySelector('span').innerHTML=symbols[symbol];
   b.querySelector('b').textContent=(i+1)+' · '+names[symbol]+(dial?' ↻':'');
   b.setAttribute('aria-label',(dial?'转动第'+(i+1)+'盘 · ':'按下')+names[symbol]);
   b.classList.toggle('aligned',dial&&symbol===p.clue[i]);
  }
  panel.querySelectorAll('.rubbing span').forEach((el,i)=>{
   el.classList.toggle('aligned',dial?p.dials[i]===p.clue[i]:(back?2-i:i)<p.step);
  });
  const note=panel.querySelector('.seal-feedback');
  note.classList.toggle('miss',p.wrong);
  const n=dial?p.dials.filter((v,i)=>v===p.clue[i]).length:p.step;
  note.textContent=p.wrong?'顺序不对，请从头再试':(dial?'已对齐 ':'已点亮 ')+n+' / 3';
 };
};
