/* Limited rigid hinges: gravity, angular velocity, deck contact and a repair winch. */
(function(root){
'use strict';
function create(){return {angle:0,velocity:0,fallen:false,impacts:0}}
function step(p,hp,progress,dt){
  if(!(dt>0&&Number.isFinite(dt)))return p;
  if(hp===0)p.fallen=true;
  if(!p.fallen)return p;
  const target=hp>=100?0:1.43*(1-Math.min(1,progress||0));
  for(let left=Math.min(dt,.25);left>0;){
    const h=Math.min(left,1/120);left-=h;
    const hauling=progress>0||hp>=100;
    const torque=hauling?(target-p.angle)*38-p.velocity*11:5.8*Math.sin(p.angle+.15)-p.velocity*.65;
    p.velocity+=torque*h;p.angle+=p.velocity*h;
    if(p.angle>1.43){p.angle=1.43;p.velocity=-Math.abs(p.velocity)*.22;p.impacts++}
    if(p.angle<0){p.angle=0;p.velocity=0}
  }
  if(hp>=100&&p.angle<.002&&Math.abs(p.velocity)<.02){p.angle=p.velocity=0;p.fallen=false}
  return p;
}
const api={create,step};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckPhysics=api;
})(typeof window==='undefined'?globalThis:window);
