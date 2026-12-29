/* Test piloting for the full voyage suite. Use directional inputs and the
 * actual interaction radius, with no changes to a diver or to a reward. */
module.exports=function swim({model,seconds=2,solve=true,aim,stopNear=false}={}){
 const api=model||DeckDemo.dive,s=api.state,a=s.captain;
 const emit=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true,cancelable:true}));
 function drive(dt,x,y){
  if(model)return model.update(dt,x,y);
  const keys=[x<0?'KeyA':x>0?'KeyD':null,y<0?'KeyW':y>0?'KeyS':null].filter(Boolean);
  for(const key of keys)emit('keydown',key);
  api.update(dt);
  for(const key of keys)emit('keyup',key);
 }
 function unlock(){
  if(model){
   const {mode,clue,dials}=s.puzzle;
   const moves=mode==='dial'?clue.flatMap((value,i)=>Array((value-dials[i]+3)%3).fill(i)):
    mode==='reverse'?[...clue].reverse():clue;
   for(const n of moves)model.press(n);
  }else{
   DeckDemo.advance(0);
   const panel=document.querySelector('#dive-puzzle');
   const clue=Array.from(panel.querySelectorAll('.rubbing span'),n=>n.textContent);
   const buttons=Array.from(panel.querySelectorAll('[data-seal]'));
   if(panel.querySelector('p').textContent.includes('转动')){
    for(const [i,b] of buttons.entries()){
     for(let n=0;n<2&&!b.textContent.includes(clue[i]);n++){b.click();DeckDemo.advance(.03);}
    }
   }else{
    if(panel.querySelector('p').textContent.includes('从右往左'))clue.reverse();
    for(const symbol of clue)buttons.find(b=>b.textContent.includes(symbol)).click();
   }
  }
  if(s.puzzle)throw Error('Mechanism stayed locked at '+s.site.id);
 }
 const distance=q=>Math.hypot(q.x-a.x,q.y-a.y);
 for(let t=0;t<seconds-1e-8&&s.phase==='swim'&&!s.paused;t+=.12){
  if(s.puzzle){
   if(!solve)break;
   unlock();continue;
  }
  const dt=Math.min(.12,seconds-t);
  if(!aim&&s.survey&&s.survey.progress>=s.survey.need)break;
  let target=aim?.x!=null?aim:s.interactables.filter(q=>!q.taken&&(aim?q.id===aim.id:q.marked))
   .sort((q,r)=>q.y-r.y||distance(q)-distance(r))[0];
  if(!target||s.o2<=s.reserve+.85)break;
  if(stopNear&&distance(target)<64)break;
  // Long descents visit the vents, just like a player on a first outing.
  if(target.y>2300){
   const vent=s.springs.find(q=>!q.spent&&q.y>a.y-90&&q.y<target.y-140&&Math.abs(q.x-target.x)<900);
   if(vent&&s.o2<s.airMax-3)target=vent;
  }
  const threat=s.skeletons.some(q=>q.hp>0&&distance(q)<101)||s.sharks.some(q=>q.mode!=='withdraw'&&distance(q)<119);
  if(threat&&!a.attackCooldown&&!a.dash){
   if(model)model.attack();
   else{emit('keydown','KeyF');emit('keyup','KeyF');}
  }
  const dx=target.x-a.x,dy=target.y-a.y;
  const x=Math.abs(dx)>24?Math.sign(dx):0,y=Math.abs(dy)>24?Math.sign(dy):0;
  drive(dt,x,y);
 }
 if(!model)DeckDemo.advance(0);
 return [s.phase,s.room,s.puzzle?.mode,s.haul.map(n=>n.id),s.o2];
};
