/* Hull impulses belong to the simulation. The renderer can sample the same
   contact at any frame rate without repeating damage or rolling for crew. */
(function(root){
'use strict';
const T=root.DeckTactics||(typeof require==='function'&&require('./deck-tactics.js'));
const G=root.DeckGunnery||(typeof require==='function'&&require('./deck-gunnery.js'));
const {abs,cos,sin,exp,max,min}=Math;
const unit=x=>max(0,min(1,x));
const fallChance=.12;
function strike(s,hit,seed,count,rescue,attackerHeading,attacking){
  const direction=(attackerHeading-s.heading)*T.rad,sign=attacking?1:-1;
  const power=.35+.65*unit((hit.speed-1)/13);
  // Both bows can strike on the same tick. One physical jolt and at most
  // one lost footing per hull, on a stream separate from shot dispersion.
  const last=s.ramPulse;
  if(last&&s.time-last.start<.22)return last;
  const point=T.local(s,hit),side=point.z<0?-1:1;
  const pulse=s.ramPulse={start:s.time,age:0,power,north:hit.north,east:hit.east,
    x:point.x,z:point.z,side,dx:cos(direction)*sign,dz:sin(direction)*sign,
    speed:hit.speed,attacking,heading:attackerHeading,
    seed:(seed^Math.imul(count,0x91e10da5)^(attacking?0x762cf245:0x358b89a3))>>>0};
  const roll=G.source(pulse.seed);
  if(hit.speed>=6&&roll()<fallChance){
    // Go over the open rail, away from the crushing gap between hulls.
    const rail=abs(point.z)>25?-side:roll()<.5?-1:1;
    pulse.lost=rescue?.washOver?.(rail,roll())??null;
  }
  return pulse;
}
// Visual response is additive to the simulated sea and draft. It must not
// accumulate in the physical pose or change the next targeting solution.
function rock(pose,p){
  if(!p||p.age>=1.65)return pose;
  const t=p.age,k=p.power*exp(-2.55*t),j=k*sin(t*11.5);
  return {...pose,heave:pose.heave-9.4*k*sin(t*14.3),
    pitch:pose.pitch-j*(.075*p.dx+.025*p.side),
    roll:pose.roll+j*(.125*p.dz+.055*p.side)};
}
function surge(s,d){
  if(!d?.active||d.result||s.anchored||!s.targetSail)return 0;
  const boost=d.fullSpeed,active=boost?.left>0?
    unit((boost.duration-boost.left)*3.6)*unit(boost.left*2.5):0;
  const closing=d.x>0&&!d.ramRunup&&d.range<123&&d.elapsed-d.lastRam>7;
  const aim=closing?unit((d.off-44)/30)*unit((123-d.range)/50):0;
  return max(active,aim*(d.tactic==='ram'?1:unit((s.speed-6)/8)*.68));
}
// A brief, staggered ballistic arc followed by a bent-knee landing.
function jolt(p,id){
  if(!p)return 0;
  const t=(p.age-.012*((id*7)%6))/(.43+.27*p.power);
  return t>0&&t<1?4*t*(1-t)*p.power*(.68+.08*(id%5)):0;
}
const api={strike,rock,surge,jolt,fallChance};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckImpact=api;
})(typeof window==='undefined'?globalThis:window);
