/* Run in the browser. Follow the same room markers and stone rubbing
 * shown to a player, without granting items or writing dive state. */
module.exports=function interact(){
 const s=DeckDemo.dive.state,el=selector=>document.querySelector(selector);
 if(s.phase!=='swim'||s.paused)return;
 if(s.area==='puzzle'){
  const panel=el('#dive-puzzle'),clue=Array.from(panel.querySelectorAll('.rubbing span'),n=>n.textContent);
  const buttons=Array.from(panel.querySelectorAll('[data-seal]'));
  if(panel.querySelector('p').textContent.includes('转动')){
   for(const [i,b] of buttons.entries()){
    for(let n=0;n<2&&!b.textContent.includes(clue[i]);n++){b.click();DeckDemo.advance(.03);}
   }
  }else{
   if(panel.querySelector('p').textContent.includes('从右往左'))clue.reverse();
   for(const symbol of clue)buttons.find(b=>b.textContent.includes(symbol)).click();
  }
  if(s.area==='puzzle')throw Error('Mechanism stayed locked at '+s.site.id);
 }else if(s.captain.job===null&&!s.captain.hurt){
  if(s.area==='cabin'){
   const tab=el('#dive-rooms .mission');
   if(!tab)throw Error('Missing cabin marker at '+s.site.id);
   if(tab.getAttribute('aria-pressed')!=='true'){tab.click();DeckDemo.advance(.03);}
  }
  el('#dive-collect').click();
 }
};
