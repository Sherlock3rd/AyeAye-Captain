(function(root){
'use strict';
function create(){return Array.from({length:8},(_,i)=>({id:i,hp:100,dead:false,x:-110+i*29,z:i%2?18:-18,action:'前往炮位',node:'attack',work:0,moving:false,attacks:0}))}
function update(crew,f,d,dt,systems){
 if(!(dt>0&&Number.isFinite(dt)))return;
 for(const p of crew){
  if(p.dead){p.moving=false;p.node='dead';p.action='战死';continue;}
  const job=Object.values(f.gear).find(q=>q.hp<100&&!q.delay);
  // Selector: survive -> restore offensive ability -> attack player.
  const node=f.fire&&p.id>=6?'fire':job&&p.id===7?'repair':d.phase==='boarding'?'boarding':'attack';
  if(p.node!==node)p.work=0;
  const side=d.side<0?1:-1;
  const goal=node==='fire'?{x:(p.id-6)*18,z:10}:node==='repair'?{x:job.id==='main'?-41:72,z:8}:
   node==='boarding'?{x:-65+(p.id%4)*40,z:side*(p.id<4?30:17)}:{x:-82+(p.id%4)*54,z:side*(p.id<4?(f.reload<3?29:12):(f.reload<3?14:-4))};
  const distance=Math.hypot(goal.x-p.x,goal.z-p.z),walk=Math.min(distance,dt*24);
  p.moving=distance>1;p.node=node;
  if(distance>0){p.x+=(goal.x-p.x)*walk/distance;p.z+=(goal.z-p.z)*walk/distance}
  p.action=p.moving?'前往'+({fire:'火点',repair:'损坏桅座',boarding:'接舷点',attack:'炮位'})[node]:({fire:'扑火',repair:'拉索维修',boarding:'攻击玩家船员',attack:f.reload<3?'瞄准玩家':'装填炮弹'})[node];
  if(!p.moving){p.work+=dt;if(node==='repair')systems.work(job.id,dt*.65);if(node==='fire'&&p.work>5){f.fire=Math.max(0,f.fire-1);p.work=0}}
  else p.work=0;
 }
 for(const p of Object.values(f.gear))p.delay=Math.max(0,p.delay-dt);
}
const api={create,update};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckEnemyCrew=api;
})(typeof window==='undefined'?globalThis:window);
