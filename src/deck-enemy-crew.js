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
const Control=root.DeckDamageControl||(typeof require==='function'&&require('./deck-damage-control.js'));
// The standalone bundle installs DeckGuns after this module.
const weapons=()=>root.DeckGuns||require('./deck-guns.js');
const stations=new WeakMap();
function create(){
 return Array.from({length:8},(_,i)=>{
  // Lower crews start in their own compartment, inside the gun ports.
  const gun=weapons().enemyGun(i,1),deck=gun?.deck??0;
  return {id:i,role:voices[i][0],profession:i===7?'carpenter':'sailor',hp:100,dead:false,deck,
   x:deck?gun.enemy*.75:-110+i*29,z:gun?(deck?-7:10):i%2?18:-18,
   action:gun?'前往炮位':'准备弹药',node:'attack',work:0,moving:false,attacks:0};
 });
}
function hurt(f,p,amount){
 if(!p||p.dead||!(amount>0))return;
 p.hp=Math.max(0,p.hp-amount);p.flinch=.55;
 if(p.hp<=0){
  p.dead=true;p.injured=false;p.node='dead';p.action='战死';
 }else if(p.hp<=74){
  p.injured=true;p.node='wounded';p.action='受伤待救';
  p.medical=p.medical||0;
 }else return;
 p.objective=null;p.work=p.progress=p.aimTime=p.shotFlash=0;p.moving=false;
 p.routeKey=p.gunKey=null;p.gunKick=0;
 if(f.speech?.id===p.id)f.speech=null;
}
// A solid hit breaks wood at deck level. Only a nearby, exposed hand
// can be hit by splinters. A waterline hole alone never hits a sailor.
function splinters(f,x,side,band){
 if(band===2)return;
 const range=p=>Math.hypot(p.x-x,side*30-p.z);
 const nearest=f.crew.filter(p=>!p.dead&&!p.injured&&p.deck===band).sort((a,b)=>range(a)-range(b))[0];
 if(nearest&&range(nearest)<(band===0?53:32))hurt(f,nearest,band===0?40:30);
}
// Reserve real hands for medical and shipboard duties. Retain a job
// across passing waves so a change in flow doesn't restart the walk.
function detail(crew,f,control,systems,d){
 const orders=new Map(),hands=[7,5,6,4].map(id=>crew[id]).filter(p=>p&&!p.dead&&!p.injured);
 function take(node,target,preferred){
  if(!hands.length)return;
  const p=hands.find(h=>h.node===node&&h.objective===target)||
    hands.find(h=>h.id===preferred)||hands[0];
  orders.set(p,{node,target});hands.splice(hands.indexOf(p),1);
 }
 const patient=crew.filter(p=>p.injured&&!p.dead)
  .sort((a,b)=>(b.medical||0)-(a.medical||0)||a.hp-b.hp)[0];
 if(patient&&f.medicine>0&&d.phase!=='boarding'){
  // In a depleted crew a gunner can leave the battery to save a mate.
  if(!hands.length){
   const helper=crew.find(p=>!p.dead&&!p.injured);
   if(helper)hands.push(helper);
  }
  take('medic',patient,5);
 }
 const fires=(f.fires||[]).slice(0,2);
 const retained=m=>hands.some(p=>p.node==='patch'&&p.objective===m);
 const plan=f.flood?control.plan(f.modules||[],f.flood,f.planks,retained):[];
 for(const job of plan){
  if(job.kind==='patch')take('patch',job.module,7);
  if(job.kind==='pump')take('pump',job.slot,job.slot?4:6);
  if(job.kind==='fires')for(const fire of fires)take('fire',fire,4);
 }
 const repairs=systems.jobs?.()||Object.values(f.gear).filter(p=>p.hp<100).map(part=>({part}));
 for(const {part} of Control.refits(repairs,f.planks??Infinity))take('repair',part,7);
 if(d.phase==='sailing'&&!d.practice&&!f.brokeOff&&d.range<=45){
  for(let slot=0;slot<2&&hands.length;slot++)take('musket',slot,slot?5:4);
 }
 return orders;
}
function update(crew,f,d,dt,systems){
 if(!(dt>0&&Number.isFinite(dt))||f.flood?.sinking||f.flood?.sunk)return;
 f.voiceClock=(f.voiceClock||0)+dt;if(f.speech)f.speech.ttl-=dt;
 if(!stations.has(f))stations.set(f,Control.create());
 const control=stations.get(f),assignments=detail(crew,f,control,systems,d),guns=weapons();
 for(const p of crew){
  p.flinch=Math.max(0,(p.flinch||0)-dt);
  p.bandage=Math.max(0,(p.bandage||0)-dt);
  p.shotFlash=Math.max(0,(p.shotFlash||0)-dt);
  p.gunKick=Math.max(0,(p.gunKick||0)-dt);
  p.weaponReload=Math.max(0,(p.weaponReload||0)-dt);
  if(p.dead){p.moving=false;p.node='dead';p.action='战死';continue;}
  if(p.injured){p.moving=false;p.node='wounded';p.action=f.medicine?'受伤待救':'缺少药品';continue;}
  const order=assignments.get(p),objective=order?.target;
  const node=order?.node||(d.phase==='boarding'?'boarding':'attack');
  const leak=objective,fire=objective,job=objective;
  if(p.node!==node||p.objective!==objective)p.work=p.aimTime=0;
  p.objective=objective;
  const side=f.facingSide||(d.side<0?1:-1);
  const gun=node==='attack'&&guns.enemyGun(p.id,side);
  if(p.gunKey!==gun?.key)p.gunKick=p.work=0;
  p.gunKey=gun?.key;
  const goal=node==='medic'?{x:objective.x,z:objective.z+(objective.z>0?-9:9),deck:objective.deck}:
   node==='musket'?{x:objective?32:-66,z:side*28}:
   node==='patch'?{x:leak.x-310,z:leak.side*(leak.band===2?24:leak.band===1?17:10)}:node==='pump'?{x:objective?18:-18,z:3}:
   node==='fire'?{x:fire?.x??0,z:(fire?.side??1)*(p.id===6?10:20)}:node==='repair'?{x:job.id==='main'?-41:72,z:8}:
   node==='boarding'?{x:-65+(p.id%4)*40,z:side*(p.id<4?30:17)}:
   gun?guns.enemyStation(gun):{x:[-77,-26,28,85][p.id-4],z:side*7};
  const deck=goal.deck??0,routeKey=[node,deck,goal.x,goal.z].join(':');
  if(p.routeKey!==routeKey){
   p.routeKey=routeKey;p.route=[];
   if(p.deck!==deck){
    const cost=x=>Math.abs(x-p.x)+Math.abs(x-goal.x);
    const hatch=[-71,8,96].sort((a,b)=>cost(a)-cost(b))[0];
    p.route.push({x:hatch,z:0,deck});
   }else if(!order&&Math.abs(goal.x-p.x)>8){
    const lane=goal.x<p.x?12:-12;
    p.route.push({x:p.x,z:lane},{x:goal.x,z:lane});
   }
   p.route.push(goal);
  }
  while(p.route.length>1&&Math.hypot(p.route[0].x-p.x,p.route[0].z-p.z)<3){
   const passed=p.route.shift();p.deck=passed.deck??p.deck;
  }
  const waypoint=p.route[0]||goal;
  const distance=Math.hypot(waypoint.x-p.x,waypoint.z-p.z),walk=Math.min(distance,dt*(order?48:24));
  p.moving=p.deck!==deck||Math.hypot(goal.x-p.x,goal.z-p.z)>(order?6:1);p.node=node;
  if(order&&!p.moving)p.heading=Math.atan2(goal.x-p.x,goal.z-p.z);
  if(distance>0&&p.moving){
   const heading=Math.atan2(waypoint.z-p.z,waypoint.x-p.x);
   // Small local detours keep crossing crew from locking each other's aisle.
   for(const turn of [0,.65,-.65,1.25,-1.25,1.7,-1.7]){
    const nx=p.x+Math.cos(heading+turn)*walk,nz=p.z+Math.sin(heading+turn)*walk;
    if(Math.abs(nz)>33||crew.some(q=>q!==p&&!q.dead&&q.deck===p.deck&&Math.hypot(q.x-nx,q.z-nz)<5))continue;
    p.heading=Math.atan2(nx-p.x,nz-p.z);p.x=nx;p.z=nz;break;
   }
  }
  if(!p.moving){
   if(node==='medic')p.heading=Math.atan2(objective.x-p.x,objective.z-p.z);
   if(gun)Object.assign(p,goal);
   else if(node==='attack'||node==='musket')p.heading=side>0?0:Math.PI;
  }
  p.action=p.moving?'前往'+({medic:'伤员身边',musket:'迎敌舷',patch:'破口',pump:'舱泵',fire:'火点',repair:'损坏桅座',boarding:'接舷点',attack:'炮位'})[node]:({medic:'包扎伤员',musket:p.weaponReload?'装填火枪':'举枪瞄准',patch:'堵漏',pump:'排水',fire:'扑火',repair:'拉索维修',boarding:'攻击玩家船员',attack:f.reload<3?'瞄准玩家':'装填炮弹'})[node];
  if(node==='attack'&&!gun)p.action=p.moving?'前往弹药箱':'准备弹药';
  if(p.gunKick)p.action='点火开炮';
  const stage=node==='attack'?(p.moving?'approach':gun&&f.reload<3?'aim':'load'):node+(p.moving?'-walk':'');
  if(stage!==p.voiceStage){p.voiceStage=stage;p.spoken=false}
  if(f.speech?.id===p.id&&f.speech.stage!==stage)f.speech.ttl=0;
  if(!p.deck&&d.phase!=='rising'&&!p.spoken&&f.voiceClock>=(f.nextVoice||0)){
   const v=voices[p.id],lines={approach:v[1],aim:v[2],load:v[3],boarding:v[4],
    'medic-walk':'让开，我去救人！',medic:'按住这里，我来包扎！',
    'musket-walk':'火枪手，到舷边！',musket:'等他们露头再打！',
    'boarding-walk':'跳板那头有刀，跟紧我！','fire-walk':p.id===6?'火桶让路！':'我去截火，守住舱口！',
    fire:p.id===6?'水往火根泼！':'湿毯给我，别烧穿船板！',
    'patch-walk':'船壳破了！把木楔递过来！',patch:'扶住补板，别松手！',
    'pump-walk':'舱底进水，快去开泵！',pump:'再使把劲，把水排出去！',
    'repair-walk':'让开，木匠带楔子来了！',repair:job?.id==='rudder'?'压住舵链，我上铜箍！':'桅座给我顶住，落锤了！'};
   if(f.kind==='skeleton')Object.assign(lines,{
    approach:'捡好下巴，各就炮位！',aim:'等浪头过去，瞄水线！',load:'装铁弹！别把指骨塞进去。',
    boarding:'把他们赶回去！',patch:'快钉上！我可刚从海底回来。',
    pump:'骨头缝里全是水！',fire:'快！别烧了我的腿！'
   });
   f.speech={id:p.id,stage,text:lines[stage],ttl:4};p.spoken=true;f.nextVoice=f.voiceClock+5;
  }
  p.progress=0;
  if(!p.moving){
   p.work+=dt;
   if(node==='medic'&&objective.injured&&!objective.dead&&f.medicine>0){
    p.progress=objective.medical=Math.min(1,(objective.medical||0)+dt/6);
    if(p.progress===1){
     f.medicine--;f.treated++;
     Object.assign(objective,{injured:false,medical:0,hp:100,bandage:14,action:'包扎完成',routeKey:null});
    }
   }
   if(node==='repair')p.progress=systems.work(job.id,Control.effort(p,0,dt),p.profession==='carpenter');
   if(node==='patch'){
    p.progress=control.patch(leak,p,dt,f.hull.spend,m=>f.hull.patch(m))??.99;
    if(p.progress>=1){f.patched++;p.work=0}
   }
   if(node==='pump')f.drained+=Control.pump(f.flood,objective,p,dt);
   if(node==='fire'){
    p.progress=Math.min(1,Control.effort(p,5,p.work)/Control.fireSeconds);
    if(p.progress===1){f.hull.extinguish(fire);p.work=0}
   }
  }
  else p.work=0;
 }
 for(const p of crew)if(p.node==='medic'&&!p.moving&&p.objective?.injured)p.objective.action='正在包扎';
 for(const p of Object.values(f.gear))p.delay=Math.max(0,p.delay-dt);
}
const api={create,update,hurt,splinters};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckEnemyCrew=api;
})(typeof window==='undefined'?globalThis:window);
