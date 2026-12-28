(function(root){
'use strict';
// Each position has a recognizable voice and a separate approach call.
const voices=[
 ['炮长','炮组归位，等我点火！','炮口压低，打她的腰！','压实了，别给我留哑炮！','守桥头，别放一个上来！'],
 ['装药手','借道！火药怕碰！','火门清了，就等你一句！','药包送到底，火星离远点！','药箱先锁，刀给我！'],
 ['老炮手','让老骨头过去！','我等她从浪尖下来。','这门老炮吃得可真多。','来，尝尝老子的刀背！'],
 ['新兵','给我留个炮位！','我、我瞄住黑旗了！','药、弹、推杆……没漏吧？','别挤，我可不想下海！'],
 ['索手','先松炮索，我来牵！','扣紧炮索，等她露舷！','绳圈里那只脚，挪开！','钩索一咬，谁也别想跑！'],
 ['弹药手','铁丸来了，给我让条道！','稳住炮架，我盯弹着！','炮子管够，别省着！','把弹箱推过来堵路！'],
 ['救火手','火桶边上给我留条路！','火绳有我盯着。','先备湿布，再碰火药！','别让他们碰火药！'],
 ['木匠','谁又把炮轮撞裂了？','炮床稳着，放心打！','楔块给我，别让炮倒走！','想过跳板？问我这把斧！']
];
function create(){return Array.from({length:8},(_,i)=>({id:i,role:voices[i][0],hp:100,dead:false,x:-110+i*29,z:i%2?18:-18,action:'前往炮位',node:'attack',work:0,moving:false,attacks:0}))}
// Reserve actual jobs for the four hands behind the gun line. Keep each
// assignment until the plank is sealed. A passing wave changes the measured
// flow several times a second and must not restart a carpenter's walk.
function detail(crew,f){
 const orders=new Map(),hands=[7,5,6,4].map(id=>crew[id]).filter(p=>p&&!p.dead);
 const take=(p,node,target)=>{orders.set(p,{node,target});hands.splice(hands.indexOf(p),1)};
 const leaks=(f.modules||[]).filter(m=>m.grade===2&&!m.patched)
  .sort((a,b)=>b.band-a.band||b.flow-a.flow||a.section-b.section);
 const fires=(f.fires||[]).slice();
 let teams=Math.min(2,f.planks||0);
 const reservePump=f.flood?.total>.001||leaks.some(m=>m.band===2);
 if(reservePump&&hands.length>1)take(hands.find(p=>p.id===6)||hands.at(-1),'pump');
 for(const p of [...hands]){
  if(!teams||p.node!=='patch'||!leaks.includes(p.objective))continue;
  take(p,'patch',p.objective);leaks.splice(leaks.indexOf(p.objective),1);teams--;
 }
 function seal(){
  while(teams&&hands.length&&leaks.length){
   const m=leaks.shift();
   take(hands[0],'patch',m);teams--;
  }
 }
 if(leaks[0]?.band===2||leaks[0]?.flow)seal();
 while(hands.length&&fires.length)take(hands.at(-1),'fire',fires.shift());
 seal();
 if(hands.length&&f.flood?.total>.08)take(hands.at(-1),'pump');
 const job=Object.values(f.gear).find(q=>q.hp<100&&!q.delay);
 if(job&&hands.length)take(hands[0],'repair',job);
 return orders;
}
function update(crew,f,d,dt,systems){
 if(!(dt>0&&Number.isFinite(dt)))return;
 f.voiceClock=(f.voiceClock||0)+dt;if(f.speech)f.speech.ttl-=dt;
 const assignments=detail(crew,f);
 for(const p of crew){
  if(p.dead){p.moving=false;p.node='dead';p.action='战死';continue;}
  const order=assignments.get(p),objective=order?.target;
  const node=order?.node||(d.phase==='boarding'?'boarding':'attack');
  const leak=objective,fire=objective,job=objective;
  if(p.node!==node||p.objective!==objective)p.work=0;
  p.objective=objective;
  const side=d.side<0?1:-1;
  const goal=node==='patch'?{x:leak.x-310,z:leak.side*(leak.band===2?24:leak.band===1?17:10)}:node==='pump'?{x:p.id===6?-18:18,z:3}:
   node==='fire'?{x:fire?.x??0,z:(fire?.side??1)*(p.id===6?10:20)}:node==='repair'?{x:job.id==='main'?-41:72,z:8}:
   node==='boarding'?{x:-65+(p.id%4)*40,z:side*(p.id<4?30:17)}:{x:-82+(p.id%4)*54,z:side*(p.id<4?(f.reload<3?29:12):(f.reload<3?14:-4))};
  const routeKey=node+':'+goal.x+':'+goal.z;
  if(p.routeKey!==routeKey){const lane=goal.x<p.x?21:-21;p.routeKey=routeKey;p.route=!order&&Math.abs(goal.x-p.x)>8?[{x:p.x,z:lane},{x:goal.x,z:lane},goal]:[goal];}
  while(p.route.length>1&&Math.hypot(p.route[0].x-p.x,p.route[0].z-p.z)<3)p.route.shift();
  const waypoint=p.route[0]||goal;
  const distance=Math.hypot(waypoint.x-p.x,waypoint.z-p.z),walk=Math.min(distance,dt*(order?48:24));
  p.moving=Math.hypot(goal.x-p.x,goal.z-p.z)>(order?6:1);p.node=node;
  if(order&&!p.moving)p.heading=Math.atan2(goal.x-p.x,goal.z-p.z);
  if(distance>0&&p.moving){
   const heading=Math.atan2(waypoint.z-p.z,waypoint.x-p.x);
   // Small local detours keep crossing crew from locking each other's aisle.
   for(const turn of [0,.65,-.65,1.25,-1.25,1.7,-1.7]){
    const nx=p.x+Math.cos(heading+turn)*walk,nz=p.z+Math.sin(heading+turn)*walk;
    if(Math.abs(nz)>33||crew.some(q=>q!==p&&!q.dead&&Math.hypot(q.x-nx,q.z-nz)<5))continue;
    p.heading=Math.atan2(nx-p.x,nz-p.z);p.x=nx;p.z=nz;break;
   }
  }
  p.action=p.moving?'前往'+({patch:'破口',pump:'舱泵',fire:'火点',repair:'损坏桅座',boarding:'接舷点',attack:'炮位'})[node]:({patch:'堵漏',pump:'排水',fire:'扑火',repair:'拉索维修',boarding:'攻击玩家船员',attack:f.reload<3?'瞄准玩家':'装填炮弹'})[node];
  const stage=node==='attack'?(p.moving?'approach':f.reload<3?'aim':'load'):node+(p.moving?'-walk':'');
  if(stage!==p.voiceStage){p.voiceStage=stage;p.spoken=false}
  if(f.speech?.id===p.id&&f.speech.stage!==stage)f.speech.ttl=0;
  if(!p.spoken&&f.voiceClock>=(f.nextVoice||0)){
   const v=voices[p.id],lines={approach:v[1],aim:v[2],load:v[3],boarding:v[4],
    'boarding-walk':'跳板那头有刀，跟紧我！','fire-walk':p.id===6?'火桶让路！':'我去截火，守住舱口！',
    fire:p.id===6?'水往火根泼！':'湿毯给我，别烧穿船板！',
    'patch-walk':'船壳破了！把木楔递过来！',patch:'扶住补板，别松手！',
    'pump-walk':'舱底进水，快去开泵！',pump:'再使把劲，把水排出去！',
    'repair-walk':'让开，木匠带楔子来了！',repair:job?.id==='rudder'?'压住舵链，我上铜箍！':'桅座给我顶住，落锤了！'};
   f.speech={id:p.id,stage,text:lines[stage],ttl:4};p.spoken=true;f.nextVoice=f.voiceClock+5;
  }
  p.progress=0;
  if(!p.moving){
   p.work+=dt;
   if(node==='repair')p.progress=systems.work(job.id,dt,p.id===7);
   if(node==='patch'){
    p.progress=Math.min(1,p.work/(p.id===7?3.3:4.2));
    if(p.progress>=1){f.hull.patch(leak);f.planks--;f.patched++;p.work=0}
   }
   if(node==='pump'){
    const water=f.flood.water;
    f.drained+=f.flood.drain(water.indexOf(Math.max(...water)),dt*(p.id===6?.12:.08));
   }
   if(node==='fire'){p.progress=Math.min(1,p.work/3.8);if(p.progress===1){f.hull.extinguish(fire);p.work=0}}
  }
  else p.work=0;
 }
 for(const p of Object.values(f.gear))p.delay=Math.max(0,p.delay-dt);
}
const api={create,update};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckEnemyCrew=api;
})(typeof window==='undefined'?globalThis:window);
