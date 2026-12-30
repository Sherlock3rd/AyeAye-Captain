(function(root){
'use strict';
// Rows follow crew ids. A call is picked only after the original combat
// scheduler has a free speech slot and an exposed, able speaker.
const roles=['炮长','装药手','老炮手','新兵','索手','弹药手','救火手','木匠'];
const stages=['approach','aim','load','boarding-walk','boarding'];
const voices=[
`
到炮位！小的跟着老的。|看船身！别追那面旗！|装好了挨个报给我！|跳板口集合！我先上！|背靠背！守住这头！
当心药包，借个道！|我等你喊，别催我先点。|我数着呢，别塞第二包！|收好火药，我去守跳板！|先护住药箱，刀给我！
给这把老腰挪条道。|浪一落，正好。瞧着啊。|别急，咱俩头一回也慢。|来，跟着我踩这几块板。|小的，后背交给我！
这门归我？好、好！|我瞧见他们船长了！|刚数到哪儿了？我再数一遍。|等等，刀鞘还没拔掉！|师父！这回我没闭眼！
给炮绳留条缝！|我盯着炮索，大胆瞄！|往里拉，哎，别压我手！|索头在我手里，跟上！|谁砍我的绳，我跟谁急！
让让！这兜铁球没长眼！|炮口挪点，我看不见落点！|最后一排先别动，我得数！|别搬弹箱了，跟我去堵人！|把他们挡在弹箱外头！
水桶搁这儿，都绕开走！|火绳离我这桶水远点。|湿布接着！别又燎了眉毛！|桶放下了，我也去守！|别过来！我手里可有桶！
我来瞧瞧谁又踹了炮轮。|炮床没晃，瞄不准别赖我。|先把轮子卡牢，我刚修好！|让让，我带斧子去桥头！|拿我补的板子挡刀？！
`,
`
各回各位！别让我再点名！|别瞄海鸟！压低些！|装好了再叫，听见没？|守跳板的，跟我走！|护着后面的人！别挤！
我手里这包可怕火！|炮长，我这头等你的信儿。|你递药，我来推。别抢。|扣上箱盖，抄家伙！|火药在后头呢，退不得！
这门炮比你岁数大，轻点。|见着舷窗再打，不差这一眨眼。|我来推。小的，歇口气。|我先去试试那桥结不结实。|手抖什么？我在呢！
老规矩是……站哪边来着？|师父，是那条白线吗？|药包进去了！这回没洒！|我跟上了！您慢点儿！|我也能挡了！看我这刀！
解绳的来这头！|索扣压住了，让它响吧！|拽这头，别踩那头！|等我拽住跳板再走！|绳子别放！桥上还有人！
我在送弹！别把路占了！|我倒要看看这发值不值。|哎，谁拿走我脚边那发了？|弹先搁着，我去挡一阵！|来，猜猜这箱子有多重！
炮位边上别堆引火的！|火门有人照看，专心瞄！|上回烧掉的袖子还没补呢！|带桶过去，兴许用得上。|当心脚底！我刚洒了水！
我那块垫木谁借走了？|架子我撑着，你看准再打。|这门炮一响，就得换俩轮。|桥头缺人？锤子也算一把！|别剁桥！我的脚也在上头！
`];
const bones=[
`
按老规矩点名！一副骨头只答一次！|瞄船！别挑你生前的仇人！|拿铁弹！谁又把头塞进去了？|到桥头去！胳膊腿儿带齐！|守住这条船！底下太冷了！
把火药递来！别从我肋骨缝里塞！|我这儿干了，你瞄吧！|药包漏了？哦，是我漏了。|收药箱！别让活人碰！|别砍我手！上回找了半年！
又到这门炮了，老伙计。|我生前等浪落，现在也等。|学着点，指头得留在外头。|我带路。桥下那条路走腻了。|跟着我！断一根还能接上！
师父，我的炮位还留着啊？|瞄准了！两只眼窝都对着呢！|师父，刚掉进去的是我的手指吗？|我来啦！谁帮我扣一下下巴？|我上来了！师父你看见没！
别拿我脊梁当绳梯！|绳结锁住了，比我关节还紧。|索头别穿我身子，解不开！|去桥头！绳子拴腰……算了。|砍绳的！把我的手还来！
抱紧铁弹！肋骨漏得慌！|这距离，我那颗头都扔得到。|圆的是弹，带牙的放回去！|弹先放下，去抢块干甲板！|我不回海底去数炮弹了！
我去看火！谁身上还有海水？|点火时躲开我的胡子……哦。|先抖干净，骨头里还藏着水。|让我去！桶套头上还能挡刀！|那是我的桶，拿你自己的头挡！
让个道！先修炮，后接腿！|炮架补好了，比我这腰直。|装弹慢些！这炮跟我同岁。|去桥头看看，谁的腿又卡了？|想拆船？先过我这把锯！
`,
`
都到炮位！缺胳膊的两人一组！|等他们转身，别光顾着笑！|快点装！咱们没一辈子……有倒是有。|去守桥！别叫人踩散了！|别追！回头捡齐自己！
药箱借过，这次得保持干燥！|我等口令，反正等得起。|装实点！上回泡了三十年！|我去守桥。箱盖谁扣上？|刀收着点！那是我仅剩的手！
老炮还在，炮台倒换了几回。|瞄低些。上回听我的就不至于了。|手伸进去几个，出来也得几个。|小的，桥滑，抓我这根骨头。|过了一百年，还用这招啊？
我第一次……死后第一次上炮位！|那艘船上有人冲我挥手！|我记得下一步！别提醒我！|师父，等我把腿换个边！|谁说新来的没骨气！
把绳子从我眼窝里抽出来！|炮索归我，眼神归你！|打个死结。笑什么？|我把桥系紧，你们先别散架！|脚下是缆绳，别连我一块儿砍！
有牙印的那颗别推走！|水花起多高，我就记多高。|数少了一颗，谁拿去当脑袋了？|往桥边去，弹箱给我留着！|别挤！你们踩着我半个脚了！
刚晒干的桶又要上工了。|瞄稳点，火星我来盯。|药渣掸掉！我这骨头怕烤。|我也去，谁敢再把我踹下去？|活的别乱扔火把！
腿借我撑一下炮架！|瞄准点，我不想白钉这一回。|先卡住轮子！别再拿我的腿垫！|让我先过，我比这桥结实。|别拿我的骨头补跳板！
`];
function parseRows(page){
 return page.trim().split('\n').map(row=>Object.fromEntries(row.split('|').map((line,i)=>[stages[i],line])));
}
const crews=[voices.map(parseRows),bones.map(parseRows)];
// These jobs can be reassigned. Use the actual patient or damaged part.
const support={
 'medic-walk':['谁在叫我？我带药来了！','把路让出来，先让我看伤！','先别动他！我这就到！'],
 medic:['按住这儿。疼就掐我。','先欠我一杯，活着回来还。','看着我，慢点喘。'],
 'musket-walk':['给火枪留个空！','提枪的往舷边来！','我带枪去盯着跳板！'],
 musket:['别探头！我替你盯着。','看准再打，别伤了自己人。','我守着这道缝，谁也别露头。'],
 'fire-walk':['我去抢火，路给我腾开！','桶递来！火要跑了！','着火的地方我去！'],
 fire:['往底下泼！别光泼我！','这头我压着，再来桶水！','还有火星，给我块湿布！'],
 'patch-walk':['我去堵漏！把干木头给我！','谁空着手，帮我拿块板！','靴子里有水！找破口去！'],
 patch:['拿肩顶住，手给我腾出来！','别撒手，钉子还差两颗！','都按稳，水在往外顶！'],
 'pump-walk':['泵在哪儿？我去搭手！','水都漫上来了，去开泵！','让我过去，泵那儿缺人！'],
 pump:['接着压！换手别停！','我一松手你就接，排水！','又灌进来了！把泵压到底！'],
 'repair-walk':['锤子在我这儿！我去修！','拿上铜箍，跟我来！','木头裂了，我去补！'],
 rudder:['给我托住舵链，上箍了！','别急着转！舵轴还差一锤！','先扶正舵，我来套链！'],
 repair:['扛住桅杆，我来打楔！','缆绳绷紧！别让桅杆倒了！','再抱会儿桅杆，我下钉！']
};
const drowned={
 'medic-walk':['散了的先别动！我来拼！','谁少了根骨头？我这儿有！','别踩，底下躺着咱们的人！'],
 medic:['还认得我不？下巴给你安回去。','别笑，骨头接歪了又得拆。','躺好！这回我照我自己给你装。'],
 'musket-walk':['带上枪去舷边！指头也带上！','把枪捡上，牙掉了回头找！','给我把枪，我去舷边守着！'],
 musket:['别晃，我拿你肩骨架下枪。','手指够用，枪也能响。','瞄稳了，别拿自己人试枪。'],
 'fire-walk':['哪个骨头冒烟了？水来！','快拿桶！我这把老骨头怕火！','糟糕，船上要有骨灰了！'],
 fire:['泼准点！我昨天才晾干！','把火压下去！别烧了我的脚！','还冒烟呢，桶底给我翻过来！'],
 'patch-walk':['漏了！我可不想又沉回去！','谁拆船补的腿？还我块板！','带板子来！底下在漏水！'],
 patch:['按住板子！别把我手也钉了！','钉船！我这把骨头经不起敲！','把缝封死，海底那帮人认识我！'],
 'pump-walk':['我去开泵！刚跟海底告完别！','让让，膝盖里进水了！得抽！','泵在那头！爬也得爬过去！'],
 pump:['骨头缝里都进水了！接着压！','抽出去！我不想再见那条鱼！','一起压！下面没给咱们留床！'],
 'repair-walk':['拿锤来！这回修船不接骨！','我去修！别拿我当木料！','把手借我！我得带上两把锤！'],
 rudder:['把舵扶正！我的手别卷进去！','舵链卡了，谁的肋骨在里面？','我来套舵链，脚趾头先拿开！'],
 repair:['顶住桅杆！别拿我的腿当楔子！','补桅杆要木头，不要骨头！','桅座还得敲两下，手先数好！']
};
const voiceTurns=new WeakMap();
function voice(f,p,stage,job){
 const undead=f.kind==='skeleton',key=stage==='repair'&&job?.id==='rudder'?'rudder':stage;
 let counts=voiceTurns.get(p);
 if(!counts){counts=Object.create(null);voiceTurns.set(p,counts)}
 const n=counts[key]||0;
 counts[key]=n+1;
 const special=crews[Number(undead)][n%2][p.id][key];
 if(special)return special;
 if(key==='medic'&&roles[job?.id]&&n%3===0){
  if(p.id===2&&job.id===3)return undead?'小的，腿没丢！在我手上呢。':'小的，跟着我喘。学过的，记得吗？';
  if(p.id===3&&job.id===2)return undead?'师父，这回换我把您拼回去。':'师父，您教过我的。让我来！';
  return roles[job.id]+'，'+(undead?'别急着散架，我给你接。':'看着我，先把血止住。');
 }
 const pool=(undead?drowned:support)[key];
 return pool[(n+p.id)%pool.length];
}
const Fire=root.DeckFire||(typeof require==='function'&&require('./deck-fire.js'));
const Control=root.DeckDamageControl||(typeof require==='function'&&require('./deck-damage-control.js'));
// The standalone bundle installs DeckGuns after this module.
const weapons=()=>root.DeckGuns||require('./deck-guns.js');
const stations=new WeakMap();
function create(){
 return Array.from({length:8},(_,i)=>{
  // Lower crews start in their own compartment, inside the gun ports.
  const gun=weapons().enemyGun(i,1),deck=gun?.deck??0;
  return {id:i,role:roles[i],profession:i===7?'carpenter':'sailor',hp:100,dead:false,deck,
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
 const burningPatient=patient&&Fire.nearby(patient,f.fires||[]);
 if(patient&&!burningPatient&&f.medicine>0&&d.phase!=='boarding'){
  // In a depleted crew a gunner can leave the battery to save a mate.
  if(!hands.length){
   const helper=crew.find(p=>!p.dead&&!p.injured);
   if(helper)hands.push(helper);
  }
  take('medic',patient,5);
 }
 const fires=f.fires||[];
 const retained=m=>hands.some(p=>p.node==='patch'&&p.objective===m);
 const blocking=new Set(burningPatient?[burningPatient]:[]);
 const plan=f.flood?control.plan(f.modules||[],f.flood,f.planks,retained,m=>{
  const fire=fires.find(p=>p.deck===m.band&&p.side===m.side&&p.section===m.section);
  if(fire)blocking.add(fire);
  return !!fire;
 }):[];
 const fireJobs=[...fires].sort((a,b)=>Number(blocking.has(b))-Number(blocking.has(a))||b.age-a.age).slice(0,2);
 for(const p of fireJobs)if(blocking.has(p))take('fire',p,4);
 for(const job of plan){
  if(job.kind==='patch')take('patch',job.module,7);
  if(job.kind==='pump')take('pump',job.slot,job.slot?4:6);
  if(job.kind==='fires')for(const fire of fireJobs)if(!blocking.has(fire))take('fire',fire,4);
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
 for(const p of crew){
  if(p.dead||p.injured)continue;
  const hot=p.node!=='fire'&&!(p.bandage>9)&&Fire.nearby(p,f.fires||[]);
  p.burn=Fire.exposure(p.burn,dt,hot);
  if(p.burn>=Fire.burnSeconds){
   p.burn=0;hurt(f,p,35);p.burned=true;
  }
 }
 const control=stations.get(f),assignments=detail(crew,f,control,systems,d),guns=weapons();
 const side=f.facingSide||(d.side<0?1:-1);
 // Only the battery anticipates a turn. Riflemen and boarding parties
 // stay at the rail currently facing the target.
 f.gunSide=f.plannedSide||side;
 for(const p of crew){
  p.flinch=Math.max(0,(p.flinch||0)-dt);
  p.bandage=Math.max(0,(p.bandage||0)-dt);
  p.shotFlash=Math.max(0,(p.shotFlash||0)-dt);
  p.gunKick=Math.max(0,(p.gunKick||0)-dt);
  p.weaponReload=Math.max(0,(p.weaponReload||0)-dt);
  if(p.dead){p.moving=false;p.node='dead';p.action='战死';continue;}
  if(p.injured){p.moving=false;p.node='wounded';p.action=f.medicine?(p.burned?'烧伤待救':'受伤待救'):'缺少药品';continue;}
  const order=assignments.get(p),objective=order?.target;
  const node=order?.node||(d.phase==='boarding'?'boarding':'attack');
  const leak=objective,fire=objective,job=objective;
  if(p.node!==node||p.objective!==objective)p.work=p.aimTime=0;
  p.objective=objective;
  const gun=node==='attack'&&guns.enemyGun(p.id,f.gunSide);
  if(p.gunKey!==gun?.key)p.gunKick=p.work=0;
  p.gunKey=gun?.key;
  const goal=node==='medic'?{x:objective.x,z:objective.z+(objective.z>0?-9:9),deck:objective.deck}:
   node==='musket'?{x:objective?32:-66,z:side*28}:
   node==='patch'?{x:leak.x-310,z:leak.side*(leak.band===2?24:leak.band===1?17:10)}:node==='pump'?{x:objective?18:-18,z:3}:
   node==='fire'?{deck:fire.deck,x:fire.x,z:(fire?.side??1)*(p.id===6?10:20)}:node==='repair'?{x:job.id==='main'?-41:72,z:8}:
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
  if(gun&&f.gunSide!==side)p.action=p.moving?'转舷前往炮位':'候舷待射';
  else if(gun&&!p.moving&&f.fireNode==='轮射待命')p.action='轮射待命';
  if(p.gunKick)p.action='点火开炮';
  const stage=node==='attack'?(p.moving?'approach':gun&&f.reload<3?'aim':'load'):node+(p.moving?'-walk':'');
  if(stage!==p.voiceStage){p.voiceStage=stage;p.spoken=false}
  if(f.speech?.id===p.id&&f.speech.stage!==stage)f.speech.ttl=0;
  if(!p.deck&&d.phase!=='rising'&&!p.spoken&&f.voiceClock>=(f.nextVoice||0)){
   f.speech={id:p.id,stage,text:voice(f,p,stage,job),ttl:4};p.spoken=true;f.nextVoice=f.voiceClock+5;
  }
  p.progress=0;
  if(!p.moving){
   p.work+=dt;
   if(node==='medic'&&objective.injured&&!objective.dead&&f.medicine>0){
    p.progress=objective.medical=Math.min(1,(objective.medical||0)+dt/6);
    if(p.progress===1){
     f.medicine--;f.treated++;
     Object.assign(objective,{injured:false,burned:false,burn:0,medical:0,hp:100,bandage:14,action:'包扎完成',routeKey:null});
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
const api={create,update,hurt,splinters,voice};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckEnemyCrew=api;
})(typeof window==='undefined'?globalThis:window);
