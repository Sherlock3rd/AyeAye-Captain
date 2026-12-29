/* One model tick per dive substep. Hits use the same local x/y coordinates
 * as swimming. Only the dive session decides what losing oxygen means. */
(function(root){
'use strict';
const {min,max,sin,cos,hypot,atan2}=Math;
const clamp=(v,a,b)=>max(a,min(v,b));
const cooldown=.62,swingTime=.30,reach=108,warning=.88,enemyReach=74;
const distance=(a,b)=>hypot(a.x-b.x,a.y-b.y);
const floors=new WeakMap();
function init(s,seabed){
 floors.set(s,seabed);
 Object.assign(s.captain,{attackCooldown:0,swing:0,swingAngle:0});
 // Keep the drop point, the three puzzle panels and room for retreat clear.
 const patrols=[[1110,540],[1660,1110],[695,1480],[1220,2010],
  [395,2650],[1660,2840],[866,3420],[1320,3980]];
 const lane=Number(s.site.id.split('-').at(-1))||0;
 s.skeletons=patrols.map(([x,y],i)=>{
  x+=Math.round(sin(lane*7+i*19)*72);
  y=min(y,seabed(x,s.site)-135);
  return {x,y,home:{x,y},hp:2,dir:i%2?1:-1,clock:0,mode:'patrol',target:null,
   angle:0,flash:0,phase:i*1.8+lane,knockX:0,knockY:0};
 });
}
function change(e,mode){
 e.clock=0;e.mode=mode;
 if(mode!=='warn'&&mode!=='strike')e.target=null;
}
const playing=s=>s.phase==='swim'&&!s.paused&&s.area==='sea';
function attack(s,event,status,a=s.captain){
 if(!playing(s)||a.attackCooldown>0||a.dash>0)return false;
 const contacts=[];
 function check(e,shark){
  // A shark's jaw is in front of its centre. Project onto its body axis
  // so its snout can be parried without reaching through empty water.
  let dx=e.x-a.x,dy=e.y-a.y;
  if(shark){
   const ux=e.dir*cos(e.angle),uy=sin(e.angle),k=clamp(-dx*ux-dy*uy,-50*e.size,65*e.size);
   dx+=k*ux;dy+=k*uy;
  }
  const d=hypot(dx,dy);
  if(d<=reach)contacts.push({e,shark,d,angle:d>1?atan2(dy,dx):a.dir<0?Math.PI:0});
 }
 for(const e of s.skeletons)if(e.hp>0)check(e,false);
 for(const h of s.sharks)if(h.mode!=='withdraw')check(h,true);
 // A raised blade or a charging jaw is a more urgent parry than
 // an idle patrol passing a few pixels closer on the opposite side.
 const threatening=hit=>Number(hit.e.mode==='warn'||hit.e.mode==='strike');
 contacts.sort((a,b)=>threatening(b)-threatening(a)||a.d-b.d);
 // A guarding companion swings only when an actual opponent is within reach.
 if(a!==s.captain&&!contacts.length)return false;
 const angle=contacts[0]?.angle??atan2(sin(a.pitch),a.dir*cos(a.pitch));
 a.swingAngle=angle;a.swing=swingTime;a.attackCooldown=cooldown;
 a.job=null;a.working=false;a.way=null;
 if(Math.abs(cos(angle))>.1)a.dir=Math.sign(cos(angle));
 event('slash');
 // The arc may clip two attackers in front, but never one behind the blade.
 for(const hit of contacts){
  if(cos(angle-hit.angle)<.44)continue;
  const {e,shark}=hit;
  let text;
  if(shark){
   change(e,'withdraw');e.cooldown=3.5;e.vx=e.vy=0;
   text='驱退鲨鱼';
  }else{
   e.hp--;e.flash=.19;e.knockX=cos(hit.angle)*130;e.knockY=sin(hit.angle)*130;
   change(e,e.hp?'stun':'dead');
   text=e.hp?'骷髅 −1':'击散骷髅';
  }
  s.effects.push({x:e.x,y:e.y-58,life:1.6,text:a===s.captain?text:a.name+'护卫 · '+text,who:a.id,kind:'strike'});
 }
 if(contacts.length)event('clash');
 else status('挥空了 · 靠近敌人再挥刀',.95);
 return true;
}
function updateEnemy(s,e,dt,event,status,damage){
 e.clock+=dt;e.flash=max(0,e.flash-dt);
 if(e.mode==='dead')return;
 const divers=[s.captain,s.crew];
 if(e.mode==='patrol'||e.mode==='chase'){
  let prey=null,d=e.mode==='patrol'?265:366;
  for(const p of divers){
   const gap=distance(e,p);
   if(p.y>330&&p.hurt<=0&&gap<d&&distance(e.home,p)<390){prey=p;d=gap;}
  }
  if(!prey&&e.mode==='chase')change(e,'withdraw');
  else if(!prey){
   const t=s.clock*.57+e.phase,u=min(1,dt*3),dx=e.home.x+90*sin(t)-e.x;
   e.x+=dx*u;e.y+=(e.home.y+28*sin(t*1.6)-e.y)*u;
   if(Math.abs(dx)>1)e.dir=Math.sign(dx);
  }else{
   const dx=prey.x-e.x,dy=prey.y-e.y;
   if(Math.abs(dx)>1)e.dir=Math.sign(dx);
   if(d>89){
    if(e.mode!=='chase')change(e,'chase');
    const scale=min(1,111*dt/d);e.x+=dx*scale;e.y+=dy*scale;
   }else{
    // Lock the aim now. The wind-up does not track a sidestep.
    change(e,'warn');e.target={x:prey.x,y:prey.y};
    e.angle=d>1?atan2(dy,dx):e.dir<0?Math.PI:0;
    event('skeleton');status('骷髅举刀 · 闪开或挥刀打断',warning);
   }
  }
 }else if(e.mode==='warn'){
  if(e.clock>=warning)change(e,'strike');
 }else if(e.mode==='strike'){
  const x=cos(e.angle),y=sin(e.angle);
  e.x+=x*205*dt;e.y+=y*205*dt;
  const hit=divers.find(p=>{
   if(p.hurt>0||p.dash>0)return false;
   const gap=distance(e,p);
   return gap<=enemyReach&&(gap<22||(p.x-e.x)*x+(p.y-e.y)*y>=.56*gap);
  });
  if(hit)damage(hit,5,x*230,y*230,'骷髅');
  if(hit||e.clock>=.16)change(e,'withdraw');
 }else if(e.mode==='stun'){
  if(e.clock<.2){e.x+=e.knockX*dt;e.y+=e.knockY*dt;}
  if(e.clock>.49)change(e,'chase');
 }else{
  const dx=e.home.x-e.x,dy=e.home.y-e.y,d=hypot(dx,dy);
  if(Math.abs(dx)>1)e.dir=Math.sign(dx);
  const step=min(1,140*dt/max(1,d));
  e.x+=dx*step;e.y+=dy*step;
  if(d<4&&e.clock>2.4)change(e,'patrol');
 }
 e.x=clamp(e.x,50,2000);
 e.y=clamp(e.y,320,floors.get(s)(e.x,s.site)-47);
}
function tick(s,dt,event,status,damage){
 if(!playing(s))return;
 const a=s.captain;
 a.attackCooldown=max(0,a.attackCooldown-dt);a.swing=max(0,a.swing-dt);
 for(const e of s.skeletons)updateEnemy(s,e,dt,event,status,damage);
}
const api={init,attack,tick,warning,reach,cooldown,swingTime,enemyReach};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckDiveCombat=api;
})(typeof window==='undefined'?globalThis:window);
