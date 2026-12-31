/* One simulation for both hulls. A fresh ignition owns its own clock, so
   neither another burning bay nor switching targets accelerates it. */
(function(root){
'use strict';
const limit=6,spreadAt=8,breachAt=12,acrossAt=16,burnSeconds=3.5;
const rate=guard=>Number.isFinite(guard)?1-Math.min(1,Math.max(0,guard)):1;
// Snap a fractional final tick to its event. This prevents both missed
// thresholds and a second zero-length step at fast-forward speeds.
function progress(before,dt,speed,at){
 const value=before+dt*speed;
 return before<at&&speed>0&&value>=at-1e-9?at:value;
}
const live=p=>p.cool==null;
const side=p=>p.side??Math.sign(p.z);
// An incendiary leaves hot pitch behind. Give only the impacted bay a head
// start. Crossing the actual thresholds stays in advance(), even on a repeat.
function heat(fires,s,deck,section){
 const p=fires.find(f=>live(f)&&!f.contained&&side(f)===s&&f.deck===deck&&f.section===section);
 if(!p)return;
 const spread=p.spread??p.age,burn=p.burn??p.age;
 if(spread<spreadAt)p.spread=Math.max(spread,Math.min(spreadAt-.5,spread+6));
 if(burn<breachAt)p.burn=Math.max(burn,Math.min(breachAt-.5,burn+4));
}
// The same fill profile drives the visible water surfaces. Ignore numerical
// traces below the pump threshold diffusing across several bulkheads.
function fill(deck,v){
 if(deck===2)return v>.0005?Math.min(1,v/.55):0;
 if(deck===1)return Math.max(0,Math.min(1,(v-.55)/.45));
 return 0;
}
function wet(flood,deck,section){
 return !!(flood?.sinking||flood?.sunk||fill(deck,flood?.water?.[section]||0)>0);
}
function canLight(fires,flood,s,deck,section){
 if(section<0||section>=5||deck<0||deck>2||wet(flood,deck,section))return false;
 let count=0;
 for(const p of fires)if(live(p)){
  if(p.deck===deck&&p.section===section&&side(p)===s)return false;
  count++;
 }
 return count<limit;
}
function douse(fires,flood){
 let changed=false;
 for(let i=fires.length-1;i>=0;i--){
  const p=fires[i];
  if(wet(flood,p.deck,p.section)){fires.splice(i,1);changed=true}
 }
 return changed;
}
function advance(fires,dt,flood,spark,breach,guards){
 douse(fires,flood);
 if(!(dt>0&&Number.isFinite(dt)))return;
 const spreadRate=rate(guards?.fireGuard),burnRate=rate(guards?.burnGuard);
 // Step to the next event, not just the end of a fast-forward. A child
 // fire only ages for time after its actual ignition.
 while(dt>0){
  const active=fires.filter(live);
  if(!active.length)break;
  let step=dt;
  for(const p of active)if(!p.contained){
   // A pre-refit save only has age. In that version both clocks ran
   // at full speed, so earned progress is exactly its elapsed age.
   if(!Number.isFinite(p.spread)||p.spread<0)p.spread=p.age;
   if(!Number.isFinite(p.burn)||p.burn<0)p.burn=p.age;
   const next=p.spread<spreadAt?spreadAt:acrossAt;
   if(spreadRate>0&&p.spread<next)step=Math.min(step,(next-p.spread)/spreadRate);
   if(burnRate>0&&p.burn<breachAt)step=Math.min(step,(breachAt-p.burn)/burnRate);
  }
  for(const p of active){
   p.age+=step; // Crew exposure, smoke and the kitchen lesson use real time.
   if(p.contained)continue;
   const {spread,burn}=p;
   p.spread=progress(spread,step,spreadRate,spread<spreadAt?spreadAt:acrossAt);
   p.burn=progress(burn,step,burnRate,breachAt);
   const s=side(p),k=p.deck,i=p.section;
   const across=()=>spark(s,k,i-1)||spark(s,k,i+1);
   if(spread<spreadAt&&p.spread>=spreadAt){
    // Spread through the hatch first. If the next deck is flooded or
    // already burning, try adjacent dry planks on the current deck.
    if(!spark(s,k===2?1:k+1,i))across();
   }
   if(burn<breachAt&&p.burn>=breachAt)breach(s,k,i);
   if(spread<acrossAt&&p.spread>=acrossAt)across();
  }
  dt-=step;
 }
}
function nearby(crew,fires){
 return fires.find(p=>live(p)&&p.deck===crew.deck&&p.age>=4&&Math.hypot(crew.x-p.x,crew.z-p.z)<24);
}
function exposure(burn,dt,exposed){
 return Math.max(0,(burn||0)+dt*(exposed?1:-2));
}
const api={fill,wet,canLight,heat,douse,advance,nearby,exposure,burnSeconds,limit,spreadAt,breachAt,acrossAt};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.DeckFire=api;
})(typeof window==='undefined'?globalThis:window);
