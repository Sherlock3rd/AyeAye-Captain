/* Local x,z,y coordinates match deck-stack.js. Keep the hatch trim out of
   the scaled group so its lamps and handrails stay small in exploded view. */
(() => {
  'use strict';
  const oak='#994c2e', shade='#572c30', plank='#c9763b', honey='#eda954',
    navy='#163d51', brass='#d98a28', gold='#ffca55', glow='#fff7a0';
  const flights=k=>DeckRoutes.STAIRS.filter(([a])=>a.y===DeckRoutes.DECKS[k].y);

  function lamp(p,x,z,y) {
    p(x,z,y,3.6,3.6,.8,navy);
    p(x,z,y+.8,2.8,2.8,2.9,'#ff9e2e');
    p(x,z,y+1.1,2,3.1,2.3,glow);
    p(x,z,y+1.1,3.1,2,2.3,glow);
    p(x,z,y+3.7,3.8,3.8,.7,navy);
    p(x,z,y+4.4,2.2,2.2,.65,gold);
  }
  // Each flight runs from the upper lip toward its lower landing.
  function flight(p,upper,lower,z,top,bottom,helm=false) {
    const count=helm?12:10;
    const run=(lower-upper)/count, span=Math.abs(run), rise=(top-bottom)/count;
    const dir=Math.sign(run);
    for(let i=0;i<count;i++){
      const x=upper+run*(i+.5), y=top-rise*(i+.5);
      p(x,z,y-1.32,span+.12,14,1.05,shade);
      p(x,z,y-.27,span,14,.57,i%2?plank:oak);
      p(x+dir*(span*.5-.37),z,y-.34,.82,14.1,.7,i%3? honey:gold);
      for(const s of [-1,1]){
        // Solid cheek pieces support both ends of each tread.
        const edge=z+s*7.12;
        const base=Math.max(bottom,y-rise-.9);
        p(x,edge,base,span+.13,1.85,y+.32-base,shade);
        p(x,edge,y+.32,span+.08,1.88,.66,oak);
        if(!helm) continue;
        // The raised wheelhouse stair never stretches, allowing taller rails.
        if(i%3===0 || i===count-1) p(x,edge,y+.98,1.5,1.5,4.8,navy);
        p(x,edge,y+4.9,span+.15,1.7,rise+.15,oak);
        p(x,edge,y+rise+5.05,span+.05,1.7,.63,gold);
      }
    }
  }
  window.deckStairs = function deckStairs(put,k) {
    for(const [a,b] of flights(k)) flight(put,a.x,b.x,a.z,0,-32);
  };
  window.deckHatch = function deckHatch(put,k) {
    if(k>=2) return;
    for(const [a,b] of flights(k)){
      const dir=Math.sign(b.x-a.x);
      const center=a.x+dir*14;
      // Stop short on the aisle side so the sailors can turn onto either
      // flight from z=0. The long rail guards the outboard side.
      for(const s of [-1,1]){
        const z=a.z+s*9, l=s<0?6:12;
        for(const end of [-1,1]){
          const x=center+dir*l*end;
          put(x,z,1.98,2.4,2.4,4.1,navy);
          put(x,z,5.45,2.7,2.7,1.1,brass);
          if(end<0 && s>0) lamp(put,x,z,6.55);
          else put(x,z,6.55,2.3,2.3,.65,gold);
        }
        put(center,z,4.35,2*l-2,1.6,1.15,oak);
        put(center,z,5.5,2*l-2,1.6,.64,gold);
      }
      // Bright brass nosing across the top edge of the opening.
      put(a.x-dir*.8,a.z,.07,1.5,15.9,.5,gold);
    }
    if(k===0){
      flight(put,139,171,16,31,0,true);
      for(const s of [-1,1]){
        put(139,16+7.12*s,31,2.55,2.55,6.5,navy);
        put(139,16+7.12*s,37.5,2.9,2.9,1.1,gold);
      }
      lamp(put,139,23.12,38.6);
    }
  };
})();
