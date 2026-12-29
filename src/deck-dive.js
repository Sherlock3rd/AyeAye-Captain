/* A side-on dive runs on its own clock. All session state is independent
   of rendering, cargo and the sailing scheduler. World units are pixels. */
(function(root){
'use strict';
const Gear=root.DeckDiveGear||(typeof require==='function'&&require('./deck-dive-gear.js'));
const fathom=31,deepHeight=2490;
const bands=[
 {start:0,name:'日光礁',rate:1},
 {start:25,name:'暮光带',rate:1.45},
 {start:48,name:'夜光海沟',rate:2.1}
];
const width=2050,height=1030,air=55,transition=1.95,climbTime=6.35,burstDelay=2.65;
const {max,min,hypot,sin,cos,abs}=Math;
const clamp=(n,a=0,b=1)=>max(a,min(b,n));
const distance=(p,q)=>hypot(p.x-q.x,p.y-q.y);
const seabed=(x,site)=>site?.kind==='harvest'?
 2210+109*sin(.006*x+.76)+24*sin(.026*x)-426*Math.exp(-(((x-60)/318)**2))-350*Math.exp(-(((x-1990)/236)**2)):
 881-128*Math.exp(-(((x-245)/194)**2))-164*Math.exp(-(((x-1780)/198)**2))
 +19*sin(.009*x)+12*cos(.024*x)+5*sin(.071*x);
const surface={x:452,y:0};
const band=y=>y>bands[2].start*fathom?2:y>bands[1].start*fathom?1:0;
const tool=(p,id)=>p.gear.items.includes(id);
const usable=(p,q)=>!q.tool||tool(p,q.tool);
const radius=(p,q)=>q.kind==='school'?110:72;
function oxygen(s){
 // A shared reserve feeds both divers. Each regulator applies only to its
 // wearer. The pressure at a cabin or seal is the pressure at its entrance.
 const depth=p=>s.area==='sea'?p.y:s.doorDepth;
 s.depth=depth(s.captain)/fathom;s.band=band(depth(s.captain));
 s.deepest=max(s.deepest,s.depth);
 s.rate=[s.captain,s.crew].reduce((rate,p)=>rate+bands[band(depth(p))].rate*p.gear.draw*.5,0);
 s.seconds=s.o2/s.rate;
}
const springs=()=>[{x:801,y:1060},{x:1380,y:1755}].map(q=>({...q,spent:false}));
const streams=[{x:1130,y:1180,span:334,vy:67},{x:422,y:1620,span:352,vy:-83}];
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
 return {scale,w:cw,h:ch,x:clamp(p.x-cw*.46,0,width-cw),y:clamp(p.y-ch*.46,0,(s.limit||height)-ch)};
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
// Keep the original salvage IDs in the voyage ledger, including partial
// dives from older saves. A doorway or seal is never itself a reward.
const rooms={
 cargo:['货舱',[0,'木料箱'],[1,'钱箱'],[11,'货柜']],
 captain:['船长室',[6,'书桌'],[5,'首饰匣'],[10,'保险箱']],
 sickbay:['医务舱',[7,'药柜'],[2,'瓷罐'],[3,'标本桶']],
 gun:['炮舱',[4,'弹药箱'],[8,'水手袋'],[9,'暗格']]
};
function fixtures(room){
 return rooms[room].slice(1).map(([id,fixture],i)=>({id,room,fixture,x:730+295*i,y:582}));
}
function entrances(site,layout,nodes){
 const gate=(id,name,spot,ids)=>({id,name,x:spot.x,y:spot.y,ids,gate:true,work:0,time:.28,
  taken:!nodes.some(n=>ids.includes(n.id)),marked:nodes.some(n=>ids.includes(n.id)&&n.marked)});
 if(site.kind==='wreck'){
  for(const room of Object.keys(rooms))for(const spot of fixtures(room)){
   const n=nodes.find(n=>n.id===spot.id);
   if(n)Object.assign(n,spot);
  }
  return [gate(-1,'进入船舱',{x:805,y:714},nodes.map(q=>q.id))];
 }
 if(site.kind==='ruin')return [
  gate(-1,'主机关',layout[6],[1,6,10]),
  gate(-2,'西侧机关',layout[1],[0,2,3,4]),
  gate(-3,'东侧机关',layout[10],[5,7,8,9,11])
 ];
 return [];
}
function targets(s){
 if(s.area==='puzzle')return [];
 if(s.area==='cabin')return s.nodes.filter(q=>q.room===s.room);
 return s.gates.length?s.gates:s.nodes;
}
function mechanism(site,gate){
 const i=Number(site.id.split('-').at(-1))||0,side=-gate.id-1;
 const mode=['forward','reverse','dial'][(i+side)%3];
 const sequence=[[0,1,2],[1,2,0],[2,0,1],[1,0,2],[2,1,0],[0,2,1]];
 const clue=sequence[(i*5+Math.floor(i/3)+2*side+3)%6].slice();
 return {gate,mode,clue,dials:clue.map((value,k)=>(value+1+(i+k+side)%2)%3),step:0,wrong:false};
}
function deposits(site){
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
 // The twelve old IDs remain in the original shallows. Rare deposits
 // are optional; ordinary requests never demand a purchased tool.
 if(site.kind==='harvest')items.push(
  [582,1135,'shell','pearl',3,'knife'],[1470,1095,'crystal','ruby',2,'pick'],
  [910,1350,'school','shrimp',6,'net'],[293,1445,'chest','gold',125],
  [1240,1575,'shell','pearl',2],[1670,1820,'school','shrimp',8,'net'],
  [827,1810,'crystal','jade',3,'pick'],[546,1960,'shell','pearl',4,'knife'],
  [1136,0,'chest','gold',180],[1430,0,'crystal','ruby',2]);
 return items.map(([x,y,kind,key,n,required],i)=>{
  const offset=i<2?0:Math.round(sin(seed+i*17)*44);
  // Keep the first two courses familiar. Later sites have ledges at
  // different depths. The fighting top always stays on the wreck's spar.
  if(i<12&&lane>1&&y){
   const range=i===6?(wreck?0:ruin?61:111):i===11?84:i===0?46:75;
   y+=Math.round(range*cos(seed*.47+i*13.73));
  }
  const time=kind==='chest'?2.15:kind==='shell'?1.25:1.65;
  const a=x+offset,b=y||seabed(a,i>=12?site:null)-28;
  const node={id:i,x:a,y:b,kind,key,n,name:names[key],time,work:0,taken:false};
  if(required)Object.assign(node,{tool:required,time:kind==='school'?.88:2.6});
  if(kind==='school')Object.assign(node,{homeX:a,homeY:b});
  return node;
 });
}
const diver=(id,name,x,y)=>({id,name,x,y,vx:0,vy:0,dir:1,pitch:.8,job:null,way:null,working:false,
  hurt:0,dash:0,cooldown:0,found:0});
function create({settle=()=>({}),event=()=>{}}={}){
 const state={phase:'idle',paused:false},s=state;
 const active=()=>s.phase!=='idle';
 const playing=()=>s.phase==='swim'&&!s.paused;
 const free=()=>s.nodes.filter(q=>!q.taken);
 const slot=id=>id==null?null:targets(s).find(q=>q.id===id&&!q.taken);
 function status(text,duration=2){s.message=text;s.ttl=duration;}
 function start(site,mate,cleared=[],job=null,shipId='nemesis',kit=Gear.initial()){
  if(!kit||!Gear.valid(kit))return false;
  if(active()||!site||!['wreck','ruin','harvest'].includes(site.kind)||!mate||mate.id===6||mate.dead||mate.ashore||mate.portAway||mate.injured)return false;
  const layout=deposits(site),nodes=layout.filter(n=>!cleared.includes(n.id));
  if(!nodes.length)return false;
  const survey=job?.id===site.id?{title:job.title,need:job.need,progress:job.targets.filter(id=>cleared.includes(id)).length}:null;
  const captain=diver(6,'船长',surface.x,32),crew=diver(mate.id,mate.name,surface.x-64,24);
  const bonus=Gear.bonuses(kit),airMax=air+bonus.reserve,rich=site.kind==='harvest';
  captain.gear=bonus.captain;crew.gear=bonus.crew;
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
  Object.assign(s,{phase:'enter',shipId,site:{id:site.id,kind:site.kind,name:site.name},captain,crew,nodes,sharks,survey,
   area:'sea',gates:entrances(site,layout,nodes),room:null,puzzle:null,sealCount:0,
   reachedBand:0,springs:rich?springs():[],limit:rich?deepHeight:height,deepest:0,depth:0,rate:1,band:0,doorDepth:0,
   airMax,o2:airMax,clock:0,elapsed:0,clockPhase:0,order:'follow',haul:[],found:0,hits:0,report:null,paused:false,
   low:false,critical:false,message:'',ttl:0,urgent:0,emergency:false,burst:0,effects:[],cmd:0});
  oxygen(s);event('splash');return true;
 }
 function nearest(actor=s.captain,exclude=null){
  if(!s.nodes)return null;
  let near=null,d=Infinity;
  for(const q of targets(s)){
   if(q.taken||q.id===exclude)continue;
   if(actor===s.captain&&!usable(actor,q)&&!usable(s.crew,q))continue;
   // A tap is spatial. Only the keyboard shortcut prioritises a mission.
   const priority=actor===s.captain&&(q.marked||q.id===-1);
   const l=distance(actor,q)-(priority?width+height:0);if(l<d){near=q;d=l;}
  }
  return near;
 }
 function order(id){
  if(!playing()||s.area==='puzzle')return false;
  const a=s.captain,b=s.crew;
  const item=id==null?nearest(a,b.job):slot(id);
  if(!item){
   if(s.gates.length)return false;
   status(!free().length?'此处已采空，随时可以返航':'船员正在采集最后一处');return false;
  }
  if(s.gates.length){
   s.order=item.gate?'approach':'search';s.cmd++;a.job=item.id;a.way=null;
   status(item.gate?'游向'+(s.site.kind==='wreck'?'沉船舱门':item.name):'搜查'+item.fixture,1.65);
   event('order');return true;
  }
  if(!usable(a,item)){
   if(!usable(b,item)){status('需要'+Gear.get(item.tool).name+' · 可在集市购买',2.5);return false;}
   a.way={x:item.x,y:item.y-58};a.job=null;b.job=item.id;s.order='collect';s.cmd++;
   status(b.name+'携带'+Gear.get(item.tool).name+' · 一起前往',1.8);event('order');return true;
  }
  // A direct designation takes precedence. Never reserve one node twice.
  if(b.job===item.id){b.job=null;b.working=false;}
  s.order='collect';s.cmd++;a.job=item.id;a.way=null;
  status(item.marked?'委托目标 · '+item.name:'游向'+item.name+' · 靠近自动采集',1.7);
  event('order');return true;
 }
 function moveTo(x,y){
  if(!playing()||s.area==='puzzle'||!Number.isFinite(x)||!Number.isFinite(y))return false;
  const a=s.captain;a.job=null;a.working=false;
  if(s.area==='cabin'){a.way={x:clamp(x,565,1485),y:clamp(y,272,605)};return true;}
  x=clamp(x,42,width-42);a.way={x,y:clamp(y,58,seabed(x,s.site)-32)};return true;
 }
 function dash(dx=0,dy=0){
  const a=s.captain;
  if(!playing()||s.area==='puzzle'||a.cooldown>0||!Number.isFinite(dx)||!Number.isFinite(dy))return false;
  if(hypot(dx,dy)<.05){dx=a.dir*cos(a.pitch);dy=sin(a.pitch);}
  const scale=465/hypot(dx,dy);
  a.vx=dx*scale;a.vy=dy*scale;a.job=null;a.way=null;a.dash=.31;a.cooldown=burstDelay;
  a.hurt=max(a.hurt,.42);s.burst++;event('dash');return true;
 }
 function station(x,y){
  s.order='follow';s.effects=[];s.ttl=0;
  for(const [i,p] of [s.captain,s.crew].entries()){
   Object.assign(p,{x:x-i*96,y:y-32*i,dir:1,pitch:0,vx:0,vy:0,job:null,way:null,working:false,dash:0});
  }
 }
 function room(key){
  if(!playing()||s.area!=='cabin'||!Object.hasOwn(rooms,key)||s.room===key)return false;
  s.room=key;station(1025,425);event('order');return true;
 }
 function enter(gate){
  gate.work=0;s.doorDepth=gate.y;
  if(s.site.kind==='wreck'){
   s.area='cabin';
   room(free()[0].room);
  }else{
   s.area='puzzle';s.puzzle=mechanism(s.site,gate);
   station(gate.x-44,gate.y-30);event('order');
  }
 }
 function exitArea(){
  const gate=s.puzzle?.gate||s.gates[0];
  station(gate.x-44,gate.y-30);
  s.area='sea';s.room=null;s.puzzle=null;
  for(const h of s.sharks){h.mode='patrol';h.clock=0;h.cooldown=2;h.target=null;}
 }
 function leave(){
  if(!playing()||s.area==='sea')return false;
  exitArea();return true;
 }
 function press(index){
  if(!playing()||s.area!=='puzzle'||!Number.isInteger(index)||index<0||index>2)return false;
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
  exitArea();s.sealCount++;
  for(const q of prizes)finish(s.captain,q);
  status(p.gate.name+'已解开 · 取回 '+prizes.length+' 份宝物'+(!free().length?' · 可以返航':''),2.8);
  return true;
 }
 function recall(emergency=false){
  if(s.phase!=='swim')return false;
  if(s.area!=='sea')exitArea();
  const span=max(...[s.captain,s.crew].map(p=>distance(p,surface)));
  s.ascent=clamp(1.65+span/345,2.35,5.45);
  s.phase='return';s.paused=false;s.clockPhase=0;s.order='return';s.emergency=emergency;
  for(const p of [s.captain,s.crew]){
   p.from={x:p.x,y:p.y,pitch:p.pitch};p.dash=p.hurt=0;p.job=null;p.working=false;p.way=null;
  }
  status(emergency?'氧气耗尽 · 紧急上浮':'全员返航');event(emergency?'empty':'recall');return true;
 }
 function close(){
  if(s.phase!=='summary')return false;
  s.phase='idle';s.paused=false;return true;
 }
 function secure(){
  // The final bag may be torn off during an emergency ascent. The caller
  // owns the ledger and resolves available hold space exactly once.
  s.phase='summary';
  const kept=s.haul.slice(0,s.emergency?Math.ceil(s.haul.length/2):s.haul.length);
  s.report={kept,lost:s.haul.length-kept.length,...settle(kept,s)};
  event('surface');
 }
 function finish(p,q){
  if(q.gate){enter(q);return;}
  if(q.taken)return;
  p.found++;q.taken=true;p.job=null;p.working=false;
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
  s.effects.push({x:q.x,y:q.y,life:1.7,text:'+'+q.n+' '+q.name,who:p.id});
  event('pickup');
  if(!free().length){s.order='follow';status('已搜遍潜点 · 点击「立刻返航」',10);}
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
  if(s.area==='cabin'){
   p.x=clamp(p.x+p.vx*dt,565,1485);p.y=clamp(p.y+p.vy*dt,272,605);
  }else{
   const jet=s.site.kind==='harvest'&&!p.working&&p.dash<=0&&current(p);
   const drift=jet?jet.vy*((p.job!=null||p.way) ? .35 : 1):0;
   p.x=clamp(p.x+p.vx*dt,40,width-40);p.y=clamp(p.y+(p.vy+drift)*dt,55,seabed(p.x,s.site)-25);
  }
 }
 function gather(p,q,dt){
  p.job=q.id;p.working=true;
  p.hand=q.kind==='school'?'net':q.kind==='crystal'&&tool(p,'pick')?'pick':'knife';
  const fast=(q.kind==='shell'&&tool(p,'knife'))||(q.kind==='crystal'&&tool(p,'pick'));
  const speed=(p===s.captain?1:.82)*(fast?1.65:1);
  q.work=min(1,q.work+dt*speed/q.time);
  if(q.work>=1)finish(p,q);
 }
 // Steering through a find slows the diver's stroke while the hands work.
 // Swimming away or dashing releases it. Neither actor can claim the
 // other's find and no proximity check can open a cabin or a seal.
 function nearby(p,other){
  const captain=p===s.captain;
  const available=free().filter(q=>distance(q,p)<=radius(p,q)&&
   (q.id!==other.job||captain&&!other.working&&usable(p,q)));
  const nearest=available.filter(q=>usable(p,q)).sort((a,b)=>
   Number(b.id===p.job)-Number(a.id===p.job)||Number(!!b.marked)-Number(!!a.marked)||distance(a,p)-distance(b,p))[0];
  if(nearest&&nearest.id===other.job)other.job=null;
  if(!nearest&&captain&&!s.ttl){
   const need=available.find(q=>q.tool&&!usable(other,q));
   if(need)status('需要'+Gear.get(need.tool).name+' · 可在集市购买',1.8);
  }
  return nearest;
 }
 function swim(p,dt,dx,dy){
  const player=p===s.captain,c=s.captain,other=player?s.crew:c;
  const auto=s.site.kind==='harvest',manual=player&&hypot(dx,dy)>.06;
  p.hurt=max(0,p.hurt-dt);p.dash=max(0,p.dash-dt);p.cooldown=max(0,p.cooldown-dt);p.working=false;
  if(manual){p.job=null;p.way=null;}
  if(!player){
   if(p.job!=null&&(!slot(p.job)||distance(c,slot(p.job))>535))p.job=null;
   if(auto&&p.job==null){
    const near=free().filter(q=>q.id!==c.job&&usable(p,q)&&distance(c,q)<(s.order==='collect'?420:q.tool&&!usable(c,q)?165:0))
     .sort((a,b)=>Number(!!b.marked)-Number(!!a.marked)||distance(p,a)-distance(p,b))[0];
    if(near)p.job=near.id;
   }
   p.way={x:c.x-c.dir*72,y:c.y-35+12*sin(s.clock*1.6)};
  }
  if(auto&&!p.dash&&p.job==null){
   const find=nearby(p,other);
   if(find){
    p.job=find.id;s.order='collect';
    if(player&&p.way&&distance(p.way,find)<radius(p,find))p.way=null;
   }
  }
  const target=slot(p.job);
  if(!target)p.job=null;
  const reach=target&&(auto?radius(p,target):43);
  if(manual){
   const handling=target&&distance(p,target)<=reach;
   if(handling){gather(p,target,dt);s.order='collect';}
   const leaving=handling&&((p.x-target.x)*dx+(p.y-target.y)*dy>32);
   steer(p,dt,dx,dy,172*min(1,hypot(dx,dy))*(handling&&!leaving ? .26 : 1));return;
  }
  const q=target||p.way;
  if(!q){steer(p,dt,0,0,0);return;}
  const d=distance(p,q);
  if(target&&d<=reach&&p.dash<=0){
   p.working=true;
   if(abs(q.x-p.x)>4)p.dir=Math.sign(q.x-p.x);
   steer(p,dt,0,0,0);p.pitch+=(.42-p.pitch)*dt*6;
   const w=1-Math.exp(-dt*5);
   p.x+=(q.x-p.dir*31-p.x)*w;p.y+=(q.y-21-p.y)*w;
   gather(p,q,dt);
  }else if(!target&&d<12){steer(p,dt,0,0,0);if(player)p.way=null;}
  else steer(p,dt,q.x-p.x,q.y-p.y,min(player?160:distance(c,p)>240?204:135,d*3.3));
 }
 function wildlife(){
  for(const q of s.nodes){
   if(q.taken||q.kind!=='school')continue;
   q.x=q.homeX+102*sin(.93*s.clock+q.id);
   q.y=q.homeY+38*cos(s.clock*1.55+q.id);
  }
  for(const q of s.springs){
   if(q.spent||s.o2>s.airMax-1||distance(s.captain,q)>76)continue;
   const amount=min(s.airMax-s.o2,14);
   q.spent=true;s.o2+=amount;
   s.effects.push({x:q.x,y:q.y,life:1.9,text:'氧气 +'+Math.round(amount),who:s.captain.id});
   status('收集气泡 · 氧气已补充',1.6);event('pickup');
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
   if(hit){
    s.o2=max(0,s.o2-7);s.hits++;s.urgent=.66;
    hit.hurt=2.4;hit.dash=.16;hit.vx=h.vx*.72;hit.vy=h.vy*.66;
    hit.working=false;hit.job=null;hit.way=null;status(hit.name+'受到撞击 · 氧气 −7',1.65);event('bite');
   }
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
  if(s.phase==='enter'||s.phase==='return'){
   const down=s.phase==='enter',t=clamp(s.clockPhase/(down?transition:s.ascent)),u=smooth(t);
   for(const [i,p] of [s.captain,s.crew].entries()){
    if(down){p.x=surface.x+(i?-75:8)*u;p.y=22+(i?181:223)*u;p.pitch=1.13-.54*u;}
    else{
     const dest=surface.x-38*i;
     p.x=p.from.x+(dest-p.from.x)*u;p.y=p.from.y*(1-u);
     const aim=Math.atan2(-p.from.y,abs(dest-p.from.x));
     p.pitch=p.from.pitch+(aim-p.from.pitch)*smooth(t*5);
     p.pitch+=(-1.48-p.pitch)*smooth((t-.65)/.35);
     p.dir=dest>p.from.x?1:-1;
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
  s.elapsed+=dt;oxygen(s);s.o2=max(0,s.o2-dt*s.rate);s.ttl=max(0,s.ttl-dt);s.urgent=max(0,s.urgent-dt);
  if(s.springs.length&&s.o2>0)wildlife();
  if(s.area!=='puzzle'){
   swim(s.captain,dt,dx,dy);swim(s.crew,dt,0,0);
  }
  if(s.area==='sea')s.sharks.forEach(h=>hunter(h,dt));
  for(const e of s.effects){e.life-=dt;e.y-=dt*27;}
  s.effects=s.effects.filter(e=>e.life>0);
  oxygen(s);
  if(s.o2<1e-7){s.o2=s.seconds=0;recall(true);return;}
  const low=s.seconds<=12||s.o2<=.2*s.airMax,critical=s.seconds<=5;
  if(critical&&!s.critical){status('氧气将尽！立刻返航',5);event('warning');}
  else if(low&&!s.low){status('氧气不足 · 请尽快返航',2.2);event('warning');}
  s.low=low;s.critical=critical;
  if(s.band>s.reachedBand&&s.springs.length&&!low&&!s.urgent&&!s.sharks.some(h=>h.mode==='warn')){
   s.reachedBand=s.band;
   status(bands[s.band].name+' · 个人耗氧 ×'+bands[s.band].rate+(s.band===1?' · 绿十字补氧':''),2.8);
  }
 }
 function update(dt,dx=0,dy=0){
  if(!Number.isFinite(dt)||!Number.isFinite(dx)||!Number.isFinite(dy))return;
  while(dt>1e-8&&active()&&s.phase!=='summary'&&!s.paused){
   const t=min(dt,1/60);tick(t,dx,dy);dt-=t;
  }
 }
 function pause(){if(s.phase!=='swim')return false;s.paused=!s.paused;return true;}
 return {state,active,playing,start,free,nearest,order,room,press,leave,moveTo,dash,recall:()=>recall(false),pause,close,update};
}
const api={create,air,width,height,deepHeight,fathom,bands,band,usable,streams,current,seabed,transition,burstDelay,surface,names,deposits,rooms,fixtures,targets,immersion,seaView,entryTime,surfacing,ladder,climbTime,climbDelay};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckDive=api;
})(typeof window==='undefined'?globalThis:window);
