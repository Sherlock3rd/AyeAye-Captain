/* A side-on dive runs on its own clock. All session state is independent
   of rendering, cargo and the sailing scheduler. World units are pixels. */
(function(root){
'use strict';
const Gear=root.DeckDiveGear||(typeof require==='function'&&require('./deck-dive-gear.js'));
const Companion=root.DeckDiveCompanion||(typeof require==='function'&&require('./deck-dive-companion.js'));
const First=root.DeckDiveFirst||(typeof require==='function'&&require('./deck-dive-first.js'));
const Combat=root.DeckDiveCombat||(typeof require==='function'&&require('./deck-dive-combat.js'));
const fathom=31,deepHeight=4600;
const bands=[
 {start:0,name:'日光礁',rate:1},
 {start:25,name:'暮光带',rate:1.45},
 {start:48,name:'夜光海沟',rate:2.1},
 {start:82,name:'冷泉峡谷',rate:2.45},
 {start:113,name:'深渊海床',rate:2.85}
];
// height is the camera's reference frame, not a level boundary.
const width=2050,height=1030,air=55,transition=1.95,climbTime=6.35,burstDelay=2.65;
const {max,min,hypot,sin,cos,abs}=Math;
const clamp=(n,a=0,b=1)=>max(a,min(b,n));
const distance=(p,q)=>hypot(p.x-q.x,p.y-q.y);
const shelf=x=>881-128*Math.exp(-(((x-245)/194)**2))-164*Math.exp(-(((x-1780)/198)**2))
 +19*sin(.009*x)+12*cos(.024*x)+5*sin(.071*x);
const seabed=x=>4280+115*sin(.006*x+.76)+32*sin(.026*x)-420*Math.exp(-(((x-60)/318)**2))
 -366*Math.exp(-(((x-1990)/236)**2));
const surface={x:452,y:0};
function band(y){
 for(let i=bands.length-1;i>0;i--)if(y>bands[i].start*fathom)return i;
 return 0;
}
const tool=(p,id)=>p.gear.items.includes(id);
const usable=(p,q)=>!q.tool||tool(p,q.tool);
const radius=q=>q.gate?99:q.fixture?(q.salvage?182:91):q.kind==='school'?112:79;
function ascentTime(s){
 const span=max(distance(s.captain,surface),distance(s.crew,surface));
 return clamp(1.65+span/470,2.35,7.5);
}
// Integrate pressure along the same smooth ascent the camera follows.
// Inverting smoothstep gives the exact time spent below each boundary.
function ascentAir(y,t){
 let integral=t;
 for(let i=1;i<bands.length;i++){
  const edge=bands[i].start*fathom;if(y<=edge)break;
  const crossing=.5+sin(Math.asin(1-2*edge/y)/3);
  integral+=min(t,crossing)*(bands[i].rate-bands[i-1].rate);
 }
 return integral;
}
function personalAir(p,time,t=1,fromStart=false){
 return ascentAir(fromStart?p.from.y:p.y,t)*p.gear.draw*time;
}
function airToSurface(s,time=ascentTime(s),t=1,fromStart=false){
 const cost=personalAir(s.captain,time,t,fromStart);
 return s.independentAir?cost:(cost+personalAir(s.crew,time,t,fromStart))*.5;
}
function airStats(pool,rate,reserve){
 pool.rate=rate;pool.reserve=reserve;
 pool.seconds=pool.o2/rate;pool.returnSeconds=(pool.o2-reserve)/rate;
 pool.low=pool.seconds<=12||pool.o2<=.2*pool.airMax||pool.returnSeconds<=7;
 pool.critical=pool.seconds<=5||pool.returnSeconds<=2;
}
function oxygen(s){
 const a=s.captain,b=s.crew,time=ascentTime(s);
 s.depth=a.y/fathom;s.band=band(a.y);s.deepest=max(s.deepest,s.depth);
 const aRate=bands[s.band].rate*a.gear.draw,bRate=bands[band(b.y)].rate*b.gear.draw;
 if(!s.independentAir){
  airStats(s,(aRate+bRate)*.5,airToSurface(s,time));s.riskId=a.id;return;
 }
 // The HUD's legacy numbers track the captain, but both divers must
 // have enough breath to finish the same trip back to the ladder.
 airStats(a,aRate,personalAir(a,time));airStats(b,bRate,personalAir(b,time));
 s.rate=a.rate;s.reserve=a.reserve;s.seconds=a.seconds;
 const risk=b.returnSeconds<a.returnSeconds?b:a;
 s.low=a.low||b.low;s.critical=a.critical||b.critical;
 s.riskId=risk.id;s.returnSeconds=risk.returnSeconds;
}
const springs=site=>[...(site.kind==='wreck'?[[1390,1085],[454,1670]]:[[801,1060],[1380,1755]]),site.kind==='ruin'?[820,2050]:[526,2040],site.kind==='wreck'?[1340,2490]:[1065,2545],[648,3110],[1470,3680],[945,4020]]
 .map(([x,y])=>({x,y,spent:false}));
const streams=[{x:1130,y:1180,span:334,vy:67},{x:422,y:1620,span:352,vy:-83},
 {x:816,y:2260,span:410,vy:84},{x:1670,y:2610,span:482,vy:-94},
 {x:510,y:3330,span:395,vy:80},{x:1000,y:3920,span:371,vy:-88}];
const current=p=>streams.find(q=>abs(q.x-p.x)<78&&abs(q.y-p.y)<q.span*.5);
// The two cameras share the rail and waterline. Returning is a swim
// followed by a separate boarding sequence, never a reversed dive.
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const immersion=s=>s.phase==='swim'?1:s.phase==='enter'?clamp(s.clockPhase/transition):
 s.phase==='return'?.5+.5*smooth((s.ascent-s.clockPhase)/min(1.5,s.ascent*.85)):
 s.phase==='climb'?.5*(1-clamp(s.clockPhase/climbTime)):0;
// The last shot on deck and the first underwater shot share this viewport.
function seaView(s,w,h){
 const p=s.captain,scale=max(w/(width-8),h/(height-8),min(w>h?h/687:h/800,w/515));
 const cw=w/scale,ch=h/scale;
 // Leave enough space for the tablet on short phones without a camera
 // cut when it opens. Entry and return both use the same projection.
 const focusX=w>=480&&w<=560&&h<=530?.40:.46;
 const focusY=w<480&&h<=570?clamp((h-282)/h,.34,.46):.46;
 const follow=s.emergency&&s.crew.adrift?smooth(s.distressAge/.48):0;
 const x=follow?p.x+(s.crew.x-p.x)*follow:p.x,y=follow?p.y+(s.crew.y-p.y)*follow:p.y;
 return {scale,w:cw,h:ch,x:clamp(x-cw*focusX,0,width-cw),y:clamp(y-ch*focusY,0,(s.limit||height)-ch)};
}
const entryTime=slot=>slot ? .465 : .395;
const climbDelay=1.22;
function surfacing(s,slot){
 if(s.phase==='climb')return 1;
 return s.phase==='return'?smooth(1-(s.ascent-s.clockPhase)/(slot ? .65 : .52)):0;
}
function ladder(s,slot){
 // Fewer rungs on the cutter. Wait beside the ladder until the pilot
 // is over the rail instead of squeezing two sailors onto a short run.
 const small=s.shipId==='cutter2',delay=small?2.06:climbDelay,top=small?2.49:3.43;
 const t=s.phase==='climb'?s.clockPhase-(slot?0:delay):0;
 return {t,reach:smooth((t+.2)/.56),rise:clamp((t-.24)/(top-.24)),over:smooth((t-top)/.87),step:smooth((t-top-.87)/.75)};
}
const names={gold:'金币',timber:'修材',ammo:'炮弹',cargo:'货箱',pearl:'月湾珍珠',ruby:'红榴石',
 jade:'翡翠坠',watch:'鎏金怀表',ring:'珊瑚戒指',kit:'船医药箱',shrimp:'红壳虾'};
// Fixture and treasure IDs are stable across departures. The four
// decks and three seals all occupy ordinary coordinates in this world.
const centers={cargo:{x:835,y:970},captain:{x:1240,y:1780},sickbay:{x:790,y:2650},gun:{x:1215,y:3590}};
const rooms={
 cargo:['货舱',[0,'木料箱'],[1,'钱箱'],[11,'货柜']],
 captain:['船长室',[6,'书桌'],[5,'首饰匣'],[10,'保险箱']],
 sickbay:['医务舱',[7,'药柜'],[2,'瓷罐'],[3,'标本桶']],
 gun:['炮舱',[4,'弹药箱'],[8,'水手袋'],[9,'暗格']]
};
function fixtures(room){
 const {x,y}=centers[room];
 return rooms[room].slice(1).map(([id,fixture],i)=>({id,room,fixture,x:x+295*(i-1),y}));
}
function entrances(site,nodes){
 if(site.kind!=='ruin')return [];
 return [[-1,'主机关',1000,940,[1,6,10]],[-2,'西侧机关',440,2080,[0,2,3,4]],[-3,'东侧机关',1570,3410,[5,7,8,9,11]]]
  .map(([id,name,x,y,ids])=>({id,name,x,y,ids,gate:true,work:0,time:.24,
   taken:!nodes.some(n=>ids.includes(n.id)),marked:nodes.some(n=>ids.includes(n.id)&&n.marked)}));
}
function targets(s){
 // Caches inside a sealed vault never compete with a nearby shell.
 return s.interactables;
}
function mechanism(site,gate){
 const i=Number(site.id.split('-').at(-1))||0,side=-gate.id-1;
 const mode=['forward','reverse','dial'][(i+side)%3];
 const sequence=[[0,1,2],[1,2,0],[2,0,1],[1,0,2],[2,1,0],[0,2,1]];
 const clue=sequence[(i*5+Math.floor(i/3)+2*side+3)%6].slice();
 return {gate,mode,clue,dials:clue.map((value,k)=>(value+1+(i+k+side)%2)%3),step:0,wrong:false};
}
function deposits(site){
 // A newly defeated hull uses the normal dive geometry, but only one
 // known fixture. It must never inherit a permanent site's treasure table.
 if(site.prize){
  const p=site.prize;
  if(site.kind!=='wreck'||!Object.hasOwn(rooms,p.room))return [];
  const spot=fixtures(p.room).find(f=>f.id===p.fixture);
  return spot?[{...spot,salvage:true,kind:'chest',key:p.key,n:p.n,name:p.name,time:2.15,work:0,taken:false,seen:true}]:[];
 }
 const wreck=site.kind==='wreck',ruin=site.kind==='ruin';
 const lane=Number(site.id.split('-').at(-1))||0;
 const seed=Array.from(site.id).reduce((n,c)=>(n*33+c.charCodeAt(0))>>>0,537);
 const items=[
  [505,394,wreck?'crate':'shell',wreck?'timber':'pearl',wreck?6:1],
  [300,547,wreck?'chest':'crystal',wreck?'gold':'jade',wreck?32:1],
  [662,579,'shell','pearl',1],
  [176,0,'shell','shrimp',3],
  [494,0,wreck?'crate':'shell',wreck?'ammo':'pearl',wreck?14:1],
  [884,0,'crystal','ruby',1],
  [1112,548,'chest',wreck?'watch':'ring',1],
  [1306,0,'crate',wreck?'kit':'cargo',2],
  [1544,605,'shell','pearl',2],
  [1784,0,'crystal',wreck?'jade':'ruby',2],
  [1900,423,'chest','gold',wreck?110:85],
  [ruin&&lane%2===0?773:1430,347,'crate',wreck?'cargo':'shrimp',3]
 ];
 // Use the same 22 IDs on the reef as in previous saves. The old
 // treasure chests now rest on a shelf above a much deeper chasm.
 if(site.kind==='harvest')items.push(
  [582,1135,'shell','pearl',3,'knife'],[1470,1095,'crystal','ruby',2,'pick'],
  [910,1350,'school','shrimp',6,'net'],[293,1445,'chest','gold',125],
  [1240,1575,'shell','pearl',2],[1670,1820,'school','shrimp',8,'net'],
  [827,1810,'crystal','jade',3,'pick'],[546,1960,'shell','pearl',4,'knife'],
  [1136,2230,'chest','gold',180],[1430,2155,'crystal','ruby',2],
  [345,2460,'school','shrimp',9,'net'],[1403,2560,'crystal','ruby',3,'pick'],
  [803,2750,'shell','pearl',4],[1715,2880,'chest','gold',155],
  [408,3040,'crystal','jade',3],[1173,3215,'school','shrimp',10,'net'],
  [691,3440,'shell','pearl',5,'knife'],[1760,3570,'crystal','ruby',4],
  [300,3660,'chest','gold',190],[836,3836,'school','shrimp',12,'net'],
  [1340,3970,'shell','pearl',5,'knife'],[1060,0,'chest','gold',240]);
 else items.push(
  [508,424,'shell','pearl',1],[1595,660,'crystal','jade',1],
  [1790,1080,'school','shrimp',4,'net'],[415,1370,'crystal','ruby',1],
  [430,1830,'shell','pearl',3,'knife'],[1590,2110,'chest','gold',110],
  [1610,2560,'crystal','jade',3,'pick'],[505,2890,'shell','pearl',2],
  [1600,3020,'school','shrimp',8,'net'],[423,3480,'crystal','ruby',3],
  [970,3855,'shell','pearl',4,'knife'],[1390,0,'chest','gold',200]);
 if(First.is(site))items.splice(0,items.length,...First.loot);
 const furniture=wreck?Object.keys(rooms).flatMap(fixtures):[];
 return items.map(([x,y,kind,key,n,required],i)=>{
  const offset=First.is(site)||i<2?0:Math.round(sin(seed+i*17)*44);
  // Keep the first two courses familiar. Later sites have ledges at
  // different depths. The fighting top always stays on the wreck's spar.
  if(i<12&&lane>1&&y){
   const range=i===6?(wreck?0:ruin?61:111):i===11?84:i===0?46:75;
   y+=Math.round(range*cos(seed*.47+i*13.73));
  }
  const time=kind==='chest'?2.15:kind==='shell'?1.25:1.65;
  const a=x+offset,b=y||(i<12?shelf(a):seabed(a))-32;
  const node={id:i,x:a,y:b,kind,key,n,name:names[key],time,work:0,taken:false};
  if(wreck&&i<12)Object.assign(node,furniture.find(f=>f.id===i));
  if(ruin&&i<12)node.sealed=true;
  if(required)Object.assign(node,{tool:required,time:kind==='school'?.88:2.6});
  if(kind==='school')Object.assign(node,{homeX:a,homeY:b});
  return node;
 });
}
const diver=(id,name,x,y)=>({id,name,x,y,vx:0,vy:0,dir:1,pitch:.8,job:null,way:null,working:false,
  hurt:0,dash:0,cooldown:0,found:0,adrift:false});
function create({settle=()=>({}),event=()=>{}}={}){
 const state={phase:'idle',paused:false,
  get o2(){return this.captain?.o2;},
  set o2(value){this.captain.o2=value;}
 },s=state;
 const buddy=Companion.create(s,{targets,radius,usable,steer,gather,event,status,attack:Combat.attack});
 const active=()=>s.phase!=='idle';
 const playing=()=>s.phase==='swim'&&!s.paused;
 const free=()=>s.nodes.filter(q=>!q.taken);
 function status(text,duration=2){s.message=text;s.ttl=duration;}
 function start(site,mate,cleared=[],job=null,shipId='nemesis',kit=Gear.initial()){
  if(!kit||!Gear.valid(kit))return false;
  if(active()||!site||!['wreck','ruin','harvest'].includes(site.kind)||!mate||mate.id===6||mate.dead||mate.ashore||mate.portAway||mate.injured)return false;
  if(First.is(site)&&cleared.some(First.valid))return false;
  const layout=deposits(site),nodes=layout.filter(n=>!cleared.includes(n.id));
  if(!nodes.length)return false;
  const survey=job?.id===site.id?{title:job.title,need:job.need,progress:job.targets.filter(id=>cleared.includes(id)).length}:null;
  if(survey)survey.before=survey.progress;
  const captain=diver(6,'船长',surface.x,32),crew=diver(mate.id,mate.name,surface.x-64,24);
  const bonus=Gear.bonuses(kit);
  captain.gear=bonus.captain;crew.gear=bonus.crew;
  const independentAir=site.independentAir===true||First.is(site);
  if(independentAir)for(const p of [captain,crew])p.o2=p.airMax=air+(tool(p,'tank')?16:0);
  const airMax=independentAir?captain.airMax:air+bonus.reserve;
  if(survey&&survey.progress<survey.need)for(const q of nodes){
   q.marked=job.targets.includes(q.id)&&(usable(captain,q)||usable(crew,q));
  }
  const sharks=[[960,457,455,109,1],[1650,698,354,128,-1]].map(([x,y,span,speed,dir],i)=>({
   x:x+i*100,y,home:x,depth:y,dir,span,speed,vx:0,vy:0,mode:'patrol',clock:0,cooldown:2+i*1.4,turn:0,
   target:null,angle:0,size:i?1.13:1
  }));
  const lane=Number(site.id.split('-').at(-1))||0;
  if(lane>1){
   // Change patrol crossings along the chain without altering the warning
   // window or the cost of being bitten.
   for(const [i,h]of sharks.entries()){
    const sign=i?-1:1;
    h.depth+=sign*(lane%3-1)*(i?52:85);
    h.home+=Math.round(86*sin(lane*7.19+i*3));
    h.y=h.depth;h.x=h.home;
    h.span=min(h.span,width-h.home-80);
    if((lane+i)%4===0)h.dir*=-1;
   }
  }
  const gates=entrances(site,nodes);
  Object.assign(s,{phase:'enter',shipId,site:{id:site.id,kind:site.kind,name:site.name,...(site.prize?{prize:{...site.prize}}:{})},captain,crew,nodes,layout,sharks,survey,
   area:'sea',gates,interactables:[...gates,...nodes.filter(q=>!q.sealed)],room:null,puzzle:null,sealCount:0,
   reachedBand:0,springs:springs(site),limit:deepHeight,deepest:0,depth:0,rate:1,band:0,
   independentAir,victimId:null,distressAge:0,
   airMax,o2:airMax,clock:0,elapsed:0,clockPhase:0,order:'follow',haul:[],found:0,hits:0,report:null,paused:false,
   low:false,critical:false,message:'',ttl:0,urgent:0,emergency:false,lastStroke:false,reason:'',burst:0,effects:[],attacks:0});
  Combat.init(s,seabed);First.init(s);buddy.reset();
  oxygen(s);event('splash');return true;
 }
 function attack(){
  if(First.is(s.site)||!playing()||s.captain.attackCooldown>0||s.captain.dash>0)return false;
  // A nearby dial remains available during a parry.
  if(!Combat.attack(s,event,status))return false;
  s.attacks++;return true;
 }
 function dash(dx=0,dy=0){
  const a=s.captain;
  if(!playing()||a.cooldown>0||!Number.isFinite(dx)||!Number.isFinite(dy))return false;
  if(s.puzzle)leave();
  if(hypot(dx,dy)<.05){dx=a.dir*cos(a.pitch);dy=sin(a.pitch);}
  const scale=465/hypot(dx,dy);
  a.vx=dx*scale;a.vy=dy*scale;a.job=null;a.way=null;a.dash=.31;a.cooldown=burstDelay;
  a.hurt=max(a.hurt,.42);s.burst++;event('dash');return true;
 }
 function leave(){
  if(!playing()||!s.puzzle)return false;
  s.puzzle.gate.dismissed=true;s.puzzle=null;return true;
 }
 function press(index){
  if(!playing()||!s.puzzle||distance(s.puzzle.gate,s.captain)>134||!Number.isInteger(index)||index<0||index>2)return false;
  const p=s.puzzle;
  event('order');
  if(p.mode==='dial'){
   p.dials[index]=(p.dials[index]+1)%3;
   if(p.dials.some((value,i)=>p.clue[i]!==value))return true;
  }else{
   p.wrong=index!==p.clue[p.mode==='reverse'?2-p.step:p.step];
   if(p.wrong){p.step=0;return true;}
   if(++p.step<3)return true;
  }
  const prizes=free().filter(n=>p.gate.ids.includes(n.id)).sort((a,b)=>Number(!!b.marked)-Number(!!a.marked));
  s.puzzle=null;s.sealCount++;
  for(const [i,q] of prizes.entries())finish(s.captain,q,{x:p.gate.x,y:p.gate.y-i*34});
  status(p.gate.name+'已解开 · 取回 '+prizes.length+' 份宝物'+(!free().length?' · 可以返航':''),2.8);
  return true;
 }
 function emptyDiver(){
  return s.o2<1e-7?s.captain:s.independentAir&&s.crew.o2<1e-7?s.crew:null;
 }
 function distress(patient,reason){
  patient.o2=0;patient.adrift=true;s.victimId=patient.id;
  s.distressAge=0;s.emergency=true;s.reason=(s.independentAir?patient.name+' · ':'')+reason;
  oxygen(s);status('氧气耗尽 · 船员正在施救');event('empty');
 }
 function beginAscent(patient,reason=''){
  buddy.recall();
  const span=ascentTime(s);
  s.ascent=patient?span+1.25:span;s.startAir=s.o2;s.puzzle=null;s.room=null;
  s.phase='return';s.paused=false;s.clockPhase=0;s.order='return';
  if(s.independentAir)s.crew.startAir=s.crew.o2;
  for(const p of [s.captain,s.crew]){
   p.from={x:p.x,y:p.y,pitch:p.pitch};p.dash=p.hurt=p.swing=0;p.job=null;p.working=false;p.way=null;
   p.vx=p.vy=0;
  }
  if(patient)distress(patient,reason);
  else{status('正在上浮');event('recall');}
  return true;
 }
 function recall(){
  if(!playing())return false;
  // A late return still starts as a swim. Rescue takes over exactly
  // where one of the divers runs out of breath.
  return beginAscent(emptyDiver(),'氧气耗尽');
 }
 function damage(p,amount,vx,vy,source){
  if(!playing()||p.hurt>0||emptyDiver())return;
  // Do not discard the captain's puzzle because the buddy got hit.
  // The ordinary reach check closes the panel if a hit pushes us away.
  const pool=s.independentAir?p:s;
  pool.o2=max(0,pool.o2-amount);s.hits++;s.urgent=.66;
  p.hurt=2.4;p.dash=.16;p.vx=vx;p.vy=vy;
  p.working=false;p.job=null;p.way=null;
  if(!pool.o2)s.reason=source+'袭击耗尽氧气';
  s.effects.push({x:p.x,y:p.y-45,life:1.35,text:'氧气 −'+amount,who:p.id,kind:'damage'});
  status(source+'击中'+p.name+' · 氧气 −'+amount,1.65);event('bite');
 }
 function close(){
  if(s.phase!=='summary')return false;
  s.phase='idle';s.paused=false;return true;
 }
 function secure(){
  // The ship owns the previous ledger. A failed trip must not add even
  // the first item, nor erase an item brought home on a previous trip.
  s.phase='summary';
  const kept=s.emergency?[]:s.haul.slice(),lost=s.haul.length-kept.length;
  if(s.emergency){
   s.haul.length=0;
   if(s.survey)s.survey.progress=s.survey.before;
  }
  s.report={kept,lost,...settle(kept,s)};
  event('surface');
 }
 function finish(p,q,place=q){
  if(q.taken)return;
  p.job=null;p.working=false;
  if(q.gate){q.work=0;s.puzzle=mechanism(s.site,q);event('order');return;}
  p.found++;q.taken=true;
  const entry={id:q.id,key:q.key,n:q.n,who:p.id,name:q.name};
  s.haul.push(entry);s.found++;
  if(q.marked&&++s.survey.progress>=s.survey.need){
   for(const item of s.nodes)item.marked=false;
   status('已找到委托目标 · 安全上船后登记',2.5);
  }
  for(const gate of s.gates){
   gate.taken=!s.nodes.some(n=>!n.taken&&gate.ids.includes(n.id));
   gate.marked=s.nodes.some(n=>!n.taken&&n.marked&&gate.ids.includes(n.id));
  }
  s.effects.push({x:place.x,y:place.y,life:1.7,text:'+'+q.n+' '+q.name,who:p.id});
  event('pickup');
  if(!First.is(s.site)&&!free().length){s.order='follow';status(s.site.prize?'已装袋 · 立刻返航，登船后入仓':'已搜遍潜点 · 点击「立刻返航」',10);}
 }
 function steer(p,dt,dx,dy,speed){
  const dist=hypot(dx,dy),k=1-Math.exp(-dt*8.5);
  if(p.dash<=0){
   const scale=dist>0?speed*p.gear.speed/dist:0;
   p.vx+=(dx*scale-p.vx)*k;p.vy+=(dy*scale-p.vy)*k;
  }
  if(abs(p.vx)>10)p.dir=Math.sign(p.vx);
  const tilt=hypot(p.vx,p.vy)>10?clamp(Math.atan2(p.vy,abs(p.vx)),-1.21,1.21):.06*sin(s.clock*2.4);
  p.pitch+=(tilt-p.pitch)*(1-Math.exp(-dt*7));
  const jet=!p.working&&p.dash<=0&&current(p);
  const drift=jet?jet.vy*(speed>0 ? .55 : 1):0;
  p.x=clamp(p.x+p.vx*dt,40,width-40);
  p.y=clamp(p.y+(p.vy+drift)*dt,55,seabed(p.x)-25);
 }
 function gather(p,q,dt){
  p.job=q.id;p.working=true;
  p.hand=q.fixture||q.gate?'search':q.kind==='school'?'net':q.kind==='crystal'&&tool(p,'pick')?'pick':'knife';
  const fast=!q.fixture&&((q.kind==='shell'&&tool(p,'knife'))||(q.kind==='crystal'&&tool(p,'pick')));
  const speed=(p===s.captain?1:.82)*(fast?1.65:1);
  q.work=min(1,q.work+dt*speed/q.time);
  if(q.work>=1)finish(p,q);
 }
 // A commanded item is reserved until the buddy reaches it or is recalled.
 // Working it still requires physical proximity.
 function nearby(p,other){
  const captain=p===s.captain;
  if(!captain&&First.is(s.site))return null;
  let best=null,score=Infinity,missing;
  for(const q of targets(s)){
   if(s.site.prize&&s.room!==q.room)continue;
   if(captain&&q.id===s.buddy.target)continue;
   if(q.taken||q.dismissed||q.gate&&!captain||other.job===q.id&&(!captain||other.working))continue;
   const d=distance(p,q);
   if(d>radius(q))continue;
   if(!usable(p,q)){if(captain&&!usable(other,q))missing=q.tool;continue;}
   const rank=d-(p.job===q.id?500:0)-(q.marked?150:0);
   if(rank<score){score=rank;best=q;}
  }
  if(best&&best.id===other.job)other.job=null;
  if(!best&&missing&&!s.ttl)status('需要'+Gear.get(missing).name+' · 可在集市购买',1.8);
  return best;
 }
 function swim(p,dt,dx,dy){
  const c=s.captain,player=p===c,other=player?s.crew:c;
  p.hurt=max(0,p.hurt-dt);p.dash=max(0,p.dash-dt);p.cooldown=max(0,p.cooldown-dt);p.working=false;
  if(!player&&buddy.act(dt))return;
  const q=(!p.dash&&!p.swing&&!s.puzzle&&(!player?distance(p,c)<245:true))?nearby(p,other):null;
  if(!q)p.job=null;
  if(q){
   if(abs(q.x-p.x)>4)p.dir=Math.sign(q.x-p.x);
   gather(p,q,dt);
  }
  if(player){
   const power=min(1,hypot(dx,dy));
   // Holding a direction still traverses the find. Reverse or dash to
   // break away. Releasing the stick holds position in a current.
   const away=q&&(p.x-q.x)*dx+(p.y-q.y)*dy>34;
   const scale=q&&!away&&!q.gate ? .15 : 1;
   steer(p,dt,dx,dy,172*power*scale);
   return;
  }
  if(q||s.puzzle){steer(p,dt,0,0,0);return;}
  // If the only usable tool is on the buddy, the captain's discovery
  // calls them over. Limit this to the captain's immediate vicinity.
  const assist=targets(s).find(f=>!f.taken&&f.tool&&!usable(c,f)&&usable(p,f)&&distance(f,c)<=radius(f)+45);
  const x=assist?assist.x:c.x-c.dir*69,y=assist?assist.y:c.y-33+11*sin(s.clock*1.6);
  const d=hypot(x-p.x,y-p.y);
  steer(p,dt,x-p.x,y-p.y,d<9?0:min(distance(c,p)>180?260:182,d*3.3));
 }
 function wildlife(){
  for(const q of s.nodes){
   if(q.taken||q.kind!=='school')continue;
   q.x=q.homeX+102*sin(.93*s.clock+q.id);
   q.y=q.homeY+38*cos(s.clock*1.55+q.id);
  }
  for(const q of s.springs){
   if(q.spent)continue;
   const a=s.captain,b=s.crew;
   let p=s.o2<=s.airMax-1&&distance(a,q)<=76?a:null;
   if(s.independentAir&&b.o2<=b.airMax-1&&distance(b,q)<=76&&(!p||distance(b,q)<distance(p,q)))p=b;
   if(!p)continue;
   const pool=s.independentAir?p:s,amount=min(pool.airMax-pool.o2,14);
   q.spent=true;pool.o2+=amount;
   s.effects.push({x:q.x,y:q.y,life:1.9,text:'氧气 +'+Math.round(amount),who:p.id});
   status((s.independentAir?p.name:'')+'收集气泡 · 氧气已补充',1.6);event('pickup');
  }
 }
 function hunter(h,dt){
  h.clock+=dt;h.cooldown=max(0,h.cooldown-dt);
  const actors=[s.captain,s.crew];
  if(h.mode==='patrol'){
   if(abs(h.x-h.home)>h.span)h.dir=h.x>h.home?-1:1;
   h.x+=h.dir*h.speed*dt;
   h.y+=(h.depth+55*sin(s.clock*.93+h.home)-h.y)*min(1,dt*2);
   h.angle=.12*cos(s.clock*.93+h.home);
   if(!h.cooldown&&s.elapsed>3.5){
    const prey=actors.filter(a=>a.y>215&&a.hurt<=0&&distance(a,h)<303*h.size).sort((a,b)=>distance(a,h)-distance(b,h))[0];
    if(prey){
     h.mode='warn';h.clock=0;h.target={x:prey.x,y:prey.y};
     const dx=prey.x-h.x,dy=prey.y-h.y,k=425/max(1,hypot(dx,dy));
     h.dir=dx>0?1:-1;h.vx=dx*k;h.vy=dy*k;h.angle=Math.atan2(dy,abs(dx));
     status('鲨鱼突袭！避开红线',1.25);event('shark');
    }
   }
  }else if(h.mode==='warn'){
   if(h.clock>=1.18){h.mode='strike';h.clock=0;}
  }else if(h.mode==='strike'){
   h.x+=h.vx*dt;h.y+=h.vy*dt;
   const jaw={x:h.x+h.vx*.126,y:h.y+h.vy*.126};
   const hit=actors.find(p=>distance(jaw,p)<42*h.size&&p.hurt<=0);
   if(hit)damage(hit,7,h.vx*.72,h.vy*.66,'鲨鱼');
   if(hit||h.clock>.84||h.y<152||h.y>seabed(h.x)-35){h.mode='withdraw';h.clock=0;h.target=null;}
  }else{
   const toX=h.home-h.x,toY=h.depth-h.y,k=min(2,175/max(1,hypot(toX,toY)));
   if(abs(toX)>5)h.dir=Math.sign(toX);
   h.x+=toX*k*dt;h.y+=toY*k*dt;h.angle=.35*Math.sign(toY);
   if(h.clock>2.4){h.mode='patrol';h.clock=0;h.cooldown=3.5;}
  }
  h.x=clamp(h.x,70,width-68);h.y=clamp(h.y,138,seabed(h.x)-25);
 }
 function tick(dt,dx,dy){
  s.clock+=dt;s.clockPhase+=dt;
  if(s.emergency)s.distressAge+=dt;
  if(s.phase==='enter'||s.phase==='return'){
   const down=s.phase==='enter',t=clamp(s.clockPhase/(down?transition:s.ascent)),u=smooth(t);
   for(const [i,p] of [s.captain,s.crew].entries()){
    if(down){p.x=surface.x+(i?-75:8)*u;p.y=22+(i?181:223)*u;p.pitch=1.13-.54*u;}
    else{
     const dest=surface.x-38*i;
     if(s.emergency&&!s.lastStroke){
      // Buoyancy lifts the casualty first. Their partner catches up
      // on the left before both drift to the rail together.
      const lift=smooth(t/.71),tow=smooth((t-.48)/.52),follow=smooth(t/.34);
      const {x,y}=(s.captain.adrift?s.captain:s.crew).from;
      const offset=p.adrift?0:78;
      const line=max(38,x-78)+78-offset;
      p.x=(p.from.x+(line-p.from.x)*follow)*(1-tow)+(surface.x-offset)*tow;
      p.y=(p.from.y+(y-p.from.y)*follow)*(1-lift)+min(41,y)*lift*(1-smooth((t-.86)/.14));
      if(!p.adrift&&p.from.x>x-72){
       // Move around the patient when approaching from the far side.
       const gap=abs((p.from.x-x)*(1-follow)-78*follow);
       const arc=76*(1-smooth(gap/78))*smooth(follow/.24);
       p.y+=(p.from.y<y&&y>175?-1:1)*arc;
      }
      p.pitch=p.from.pitch+((p.adrift?-.12:-.7)-p.from.pitch)*follow;
     }else{
      p.x=p.from.x+(dest-p.from.x)*u;p.y=p.from.y*(1-u);
      const aim=Math.atan2(-p.from.y,abs(dest-p.from.x));
      p.pitch=p.from.pitch+(aim-p.from.pitch)*smooth(t*5);
      p.pitch+=(-1.48-p.pitch)*smooth((t-.65)/.35);
     }
     p.dir=s.emergency?(p.adrift?-1:1):dest>p.from.x?1:-1;
    }
   }
   if(!down&&!s.emergency){
    const remaining=s.startAir-airToSurface(s,s.ascent,t,true);
    s.o2=max(0,remaining);
    let patient=remaining < -1e-8?s.captain:null;
    if(s.independentAir){
     const left=s.crew.startAir-personalAir(s.crew,s.ascent,t,true);
     s.crew.o2=max(0,left);
     if(left < -1e-8&&(!patient||left/s.crew.rate<remaining/s.captain.rate))patient=s.crew;
    }
    oxygen(s);
    // A deficit smaller than one frame counts. An exact reserve is safe.
    if(patient){
     // At the waterline do not replay the ascent or cut the camera.
     if(s.ascent-s.clockPhase>1.5){beginAscent(patient,'返航途中耗尽氧气');return;}
     s.lastStroke=true;distress(patient,'返航途中耗尽氧气');
    }
   }
   if(t>=1-1e-8){
    if(down){s.phase='swim';s.clockPhase=0;oxygen(s);}
    else{s.phase='climb';s.clockPhase=0;event('ladder');}
   }
   return;
  }
  if(s.phase==='climb'){
   if(s.clockPhase>=climbTime-1e-8)secure();
   return;
  }
  const wasLow=s.low,wasCritical=s.critical;
  s.elapsed+=dt;oxygen(s);
  const spent=min(dt,s.seconds,s.independentAir?s.crew.seconds:Infinity);
  s.o2=max(0,s.o2-spent*s.rate);
  if(s.independentAir)s.crew.o2=max(0,s.crew.o2-spent*s.crew.rate);
  s.ttl=max(0,s.ttl-dt);s.urgent=max(0,s.urgent-dt);
  if(!emptyDiver()){
   wildlife();
   for(const q of targets(s))if(!q.seen&&distance(s.captain,q)<430)q.seen=true;
   for(const g of s.gates)if(g.dismissed&&distance(g,s.captain)>134)g.dismissed=false;
   swim(s.captain,dt,dx,dy);swim(s.crew,dt,0,0);
   if(s.puzzle&&distance(s.puzzle.gate,s.captain)>134)s.puzzle=null;
   if(s.site.kind==='wreck'){
    s.room=Object.keys(centers).find(key=>{
     const q=centers[key],p=s.captain;
     return abs(p.x-q.x)<525&&p.y>=q.y-392&&p.y<=q.y+94;
    })||null;
   }
   s.order=s.buddy.mode;
   s.sharks.forEach(h=>hunter(h,dt));
   if(!emptyDiver())Combat.tick(s,dt,event,status,damage);
  }
  for(const e of s.effects){e.life-=dt;e.y-=dt*27;}
  s.effects=s.effects.filter(e=>e.life>0);
  oxygen(s);
  const patient=emptyDiver();
  if(patient){beginAscent(patient,s.reason||'未及时返航，氧气耗尽');return;}
  const low=s.low,who=s.independentAir?(s.riskId===6?s.captain:s.crew).name:'';
  if(s.critical&&!wasCritical){status(who+'氧气将尽！立刻返航',5);event('warning');}
  else if(low&&!wasLow){status(who+'氧气不足 · 请尽快返航',2.2);event('warning');}
  if(s.band>s.reachedBand&&!low&&!s.urgent&&!s.skeletons.some(e=>e.mode==='warn')&&!s.sharks.some(h=>h.mode==='warn')){
   s.reachedBand=s.band;
   status(bands[s.band].name+' · 个人耗氧 ×'+bands[s.band].rate+(s.band===1&&s.springs.length?' · 绿十字补氧':''),2.8);
  }
 }
 function update(dt,dx=0,dy=0){
  if(!Number.isFinite(dt)||!Number.isFinite(dx)||!Number.isFinite(dy))return;
  while(dt>1e-8&&active()&&s.phase!=='summary'&&!s.paused){
   const t=min(dt,1/60);tick(t,dx,dy);dt-=t;
  }
 }
 function pause(){if(s.phase!=='swim')return false;s.paused=!s.paused;return true;}
 return {state,active,playing,start,free,command:buddy.command,candidate:buddy.candidate,press,leave,attack,dash,recall,pause,close,update};
}
const api={create,air,width,height,deepHeight,fathom,bands,band,usable,streams,current,seabed,centers,radius,airToSurface,transition,burstDelay,surface,names,deposits,rooms,fixtures,targets,immersion,seaView,entryTime,surfacing,ladder,climbTime,climbDelay};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckDive=api;
})(typeof window==='undefined'?globalThis:window);
