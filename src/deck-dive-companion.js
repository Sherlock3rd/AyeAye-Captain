/* A command sends the buddy to one visible find. It never moves the player.
   Reaching and working the find uses the same physics and hands as swimming. */
(function(root){
'use strict';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function create(s,{targets,radius,usable,steer,gather,event,status,attack}){
 function reset(){
  s.buddy={mode:'follow',target:null,dispatches:0,completed:0,swings:0,guarding:false};
  Object.assign(s.crew,{attackCooldown:0,swing:0,swingAngle:0});
 }
 function recall(){
  s.buddy.mode='follow';s.buddy.target=null;s.buddy.guarding=false;
  s.crew.working=false;s.crew.job=null;
 }
 function candidate(camera){
  const c=s.captain,b=s.crew;
  let next=null,best=Infinity;
  for(const q of targets(s)){
   if(s.site?.prize&&s.room!==q.room)continue;
   if(q.gate||q.taken||q.dismissed||q.id===c.job||!usable(b,q))continue;
   if(camera?.w&&(q.x<camera.x+12||q.x>camera.x+camera.w-12||
     q.y<camera.y+18||q.y>camera.y+camera.h-18))continue;
   const d=dist(c,q);
   if(d>430||d<=radius(q)&&usable(c,q))continue;
   const score=dist(b,q)-(q.marked?200:0);
   if(score<best){next=q;best=score;}
  }
  return next;
 }
 function command(mode,camera){
  if(s.phase!=='swim'||s.paused||s.puzzle||s.crew.adrift||s.captain.adrift)return false;
  if(mode==='follow'){
   recall();event('order');status(s.crew.name+'跟随护卫',1.6);return true;
  }
  if(mode!=='collect'||s.buddy.mode==='collect')return false;
  const q=candidate(camera);
  if(!q){status('附近没有同伴能采的物品，游近一点再派人。',2);return false;}
  Object.assign(s.buddy,{mode,target:q.id,dispatches:s.buddy.dispatches+1,guarding:false});
  s.crew.job=null;s.crew.working=false;
  event('order');status(s.crew.name+'前往采集'+q.name,1.6);return true;
 }
 // Stay between the captain and a nearby attacker. Never hunt off-screen.
 function threat(){
  let enemy=null,nearest=235;
  for(const group of [s.skeletons,s.sharks])for(const e of group){
   if(e.mode!=='chase'&&e.mode!=='warn'&&e.mode!=='strike')continue;
   const d=dist(e,s.captain);
   if(d<nearest){enemy=e;nearest=d;}
  }
  return enemy;
 }
 function act(dt){
  const b=s.crew,c=s.captain,order=s.buddy;
  b.attackCooldown=Math.max(0,b.attackCooldown-dt);b.swing=Math.max(0,b.swing-dt);
  if(b.dash>0)return true;
  if(order.mode==='collect'){
   const q=targets(s).find(f=>f.id===order.target);
   if(!q||q.taken||s.site?.prize&&s.room!==q.room||!usable(b,q)||dist(c,q)>650){recall();return false;}
   if(s.puzzle||b.swing>0){steer(b,dt,0,0,0);return true;}
   const gap=dist(b,q);
   if(gap>radius(q)){
    b.job=null;steer(b,dt,q.x-b.x,q.y-b.y,Math.min(224,gap*3.8));
   }else{
    b.dir=q.x<b.x?-1:1;
    steer(b,dt,0,0,0);gather(b,q,dt);
    if(q.taken){order.completed++;recall();}
   }
   return true;
  }
  const e=b.attackCooldown>0||b.hurt>0?null:threat();
  order.guarding=!!e;
  if(!e)return false;
  b.job=null;
  const d=Math.max(1,dist(c,e)),k=Math.min(73,d*.72)/d;
  const x=c.x+(e.x-c.x)*k,y=c.y+(e.y-c.y)*k;
  if(!b.swing)steer(b,dt,x-b.x,y-b.y,Math.min(236,Math.hypot(x-b.x,y-b.y)*4));
  else steer(b,dt,0,0,0);
  if(!b.attackCooldown&&dist(c,b)<225&&b.hurt<=0&&attack(s,event,status,b)){
   b.attackCooldown=1.55;order.swings++;
  }
  return true;
 }
 return {reset,command,candidate,recall,act};
}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckDiveCompanion=api;
})(typeof window==='undefined'?globalThis:window);
