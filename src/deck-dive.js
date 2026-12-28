/* A side-on dive runs on its own clock. All session state is independent
   of rendering, cargo and the sailing scheduler. World units are pixels. */
(function(root){
'use strict';
const width=2050,height=1030,air=55,transition=1.95,climbTime=6.35,burstDelay=2.65;
const {max,min,hypot,sin,cos,abs}=Math;
const clamp=(n,a=0,b=1)=>max(a,min(b,n));
const distance=(p,q)=>hypot(p.x-q.x,p.y-q.y);
const seabed=x=>881-128*Math.exp(-(((x-245)/194)**2))-164*Math.exp(-(((x-1780)/198)**2))
 +19*sin(.009*x)+12*cos(.024*x)+5*sin(.071*x);
const surface={x:452,y:0};
// The two cameras share the rail and waterline. Returning is a swim
// followed by a separate boarding sequence, never a reversed dive.
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const immersion=s=>s.phase==='swim'?1:s.phase==='enter'?clamp(s.clockPhase/transition):
 s.phase==='return'?1-.50*smooth(s.clockPhase/s.ascent):
 s.phase==='climb'?.5*(1-clamp(s.clockPhase/climbTime)):0;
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
 return items.map(([x,y,kind,key,n],i)=>{
  const offset=i<2?0:Math.round(sin(seed+i*17)*44);
  // Keep the first two courses familiar. Later sites have ledges at
  // different depths. The fighting top always stays on the wreck's spar.
  if(lane>1&&y){
   const range=i===6?(wreck?0:ruin?61:111):i===11?84:i===0?46:75;
   y+=Math.round(range*cos(seed*.47+i*13.73));
  }
  const time=kind==='chest'?2.15:kind==='shell'?1.25:1.65;
  return {id:i,x:x+offset,y:y||seabed(x+offset)-28,kind,key,n,name:names[key],time,work:0,taken:false};
 });
}
const diver=(id,name,x,y)=>({id,name,x,y,vx:0,vy:0,dir:1,pitch:.8,job:null,way:null,working:false,
  hurt:0,dash:0,cooldown:0,found:0});
function create({settle=()=>({}),event=()=>{}}={}){
 const state={phase:'idle',paused:false},s=state;
 const active=()=>s.phase!=='idle';
 const playing=()=>s.phase==='swim'&&!s.paused;
 const free=()=>s.nodes.filter(q=>!q.taken);
 const slot=id=>s.nodes.find(q=>q.id===id&&!q.taken);
 function status(text,duration=2){s.message=text;s.ttl=duration;}
 function start(site,mate,cleared=[],job=null,shipId='nemesis'){
  if(active()||!site||!['wreck','ruin','harvest'].includes(site.kind)||!mate||mate.id===6||mate.dead||mate.ashore||mate.portAway||mate.injured)return false;
  const nodes=deposits(site).filter(n=>!cleared.includes(n.id));
  if(!nodes.length)return false;
  const survey=job?.id===site.id?{title:job.title,need:job.need,progress:job.targets.filter(id=>cleared.includes(id)).length}:null;
  if(survey&&survey.progress<survey.need)for(const q of nodes)q.marked=job.targets.includes(q.id);
  const captain=diver(6,'船长',surface.x,32),crew=diver(mate.id,mate.name,surface.x-64,24);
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
   o2:air,clock:0,elapsed:0,clockPhase:0,order:'follow',haul:[],found:0,hits:0,report:null,paused:false,
   low:false,critical:false,message:'',ttl:0,urgent:0,emergency:false,burst:0,effects:[],cmd:0});
  event('splash');return true;
 }
 function nearest(actor=s.captain,exclude=null){
  if(!s.nodes)return null;
  let near=null,d=Infinity;
  for(const q of s.nodes){
   if(q.taken||q.id===exclude)continue;
   const l=distance(actor,q)-(q.marked?width+height:0);if(l<d){near=q;d=l;}
  }
  return near;
 }
 function order(id){
  if(!playing())return false;
  const a=s.captain,b=s.crew;
  const item=id==null?nearest(a,b.job):slot(id);
  if(!item){
   status(!free().length?'此处已采空，随时可以返航':'船员正在采集最后一处');return false;
  }
  // A direct designation takes precedence. Never reserve one node twice.
  if(b.job===item.id){b.job=null;b.working=false;}
  s.order='collect';s.cmd++;a.job=item.id;a.way=null;
  status(item.marked?'委托目标 · '+item.name:s.cmd===1?'分头采集 · '+b.name+'会在附近搜寻':item.name+' · 前往采集',1.7);
  event('order');return true;
 }
 function moveTo(x,y){
  if(!playing()||!Number.isFinite(x)||!Number.isFinite(y))return false;
  const a=s.captain;a.job=null;a.working=false;
  x=clamp(x,42,width-42);a.way={x,y:clamp(y,58,seabed(x)-32)};return true;
 }
 function dash(dx=0,dy=0){
  const a=s.captain;
  if(!playing()||a.cooldown>0||!Number.isFinite(dx)||!Number.isFinite(dy))return false;
  if(hypot(dx,dy)<.05){dx=a.dir*cos(a.pitch);dy=sin(a.pitch);}
  const scale=465/hypot(dx,dy);
  a.vx=dx*scale;a.vy=dy*scale;a.job=null;a.way=null;a.dash=.31;a.cooldown=burstDelay;
  a.hurt=max(a.hurt,.42);s.burst++;event('dash');return true;
 }
 function recall(emergency=false){
  if(s.phase!=='swim')return false;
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
  if(q.taken)return;
  p.found++;q.taken=true;p.job=null;p.working=false;
  const entry={id:q.id,key:q.key,n:q.n,who:p.id,name:q.name};
  s.haul.push(entry);s.found++;
  if(q.marked&&++s.survey.progress>=s.survey.need){
   for(const item of s.nodes)item.marked=false;
   status('已找到委托目标 · 安全上船后登记',2.5);
  }
  s.effects.push({x:q.x,y:q.y,life:1.7,text:'+'+q.n+' '+q.name,who:p.id});
  event('pickup');
  if(!free().length){s.order='follow';status('已搜遍潜点 · 点击「立刻返航」',10);}
 }
 function steer(p,dt,dx,dy,speed){
  const dist=hypot(dx,dy),k=1-Math.exp(-dt*8.5);
  if(p.dash<=0){
   const scale=dist>0?speed/dist:0;
   p.vx+=(dx*scale-p.vx)*k;p.vy+=(dy*scale-p.vy)*k;
  }
  if(abs(p.vx)>10)p.dir=Math.sign(p.vx);
  const tilt=hypot(p.vx,p.vy)>10?clamp(Math.atan2(p.vy,abs(p.vx)),-1.21,1.21):.06*sin(s.clock*2.4);
  p.pitch+=(tilt-p.pitch)*(1-Math.exp(-dt*7));
  p.x=clamp(p.x+p.vx*dt,40,width-40);p.y=clamp(p.y+p.vy*dt,55,seabed(p.x)-25);
 }
 function swim(p,dt,dx,dy){
  const player=p===s.captain,c=s.captain;
  p.hurt=max(0,p.hurt-dt);p.dash=max(0,p.dash-dt);p.cooldown=max(0,p.cooldown-dt);p.working=false;
  if(player&&hypot(dx,dy)>.06){
   p.job=null;p.way=null;
   steer(p,dt,dx,dy,172*min(1,hypot(dx,dy)));return;
  }
  if(!player){
   if(p.job!=null&&(!slot(p.job)||distance(c,slot(p.job))>535))p.job=null;
   if(s.order==='collect'&&p.job==null){
    const near=free().filter(q=>q.id!==c.job&&distance(c,q)<420).sort((a,b)=>Number(!!b.marked)-Number(!!a.marked)||distance(p,a)-distance(p,b))[0];
    if(near)p.job=near.id;
   }
   p.way={x:c.x-c.dir*72,y:c.y-35+12*sin(s.clock*1.6)};
  }
  const target=slot(p.job);
  if(!target)p.job=null;
  const q=target||p.way;
  if(!q){steer(p,dt,0,0,0);return;}
  const d=distance(p,q);
  if(target&&d<=43){
   p.working=true;
   if(abs(q.x-p.x)>4)p.dir=Math.sign(q.x-p.x);
   steer(p,dt,0,0,0);p.pitch+=(.42-p.pitch)*dt*6;
   // Brace beside the chest. Keep the face and hands clear of the lid.
   const w=1-Math.exp(-dt*5);
   p.x+=(q.x-p.dir*31-p.x)*w;p.y+=(q.y-21-p.y)*w;
   q.work=min(1,q.work+dt/(q.time*(player?1:1.27)));
   if(q.work>=1)finish(p,q);
  }else if(!target&&d<12){steer(p,dt,0,0,0);if(player)p.way=null;}
  else steer(p,dt,q.x-p.x,q.y-p.y,min(player?160:distance(c,p)>240?204:135,d*3.3));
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
    hit.working=false;hit.job=null;hit.way=null;status(hit.name+'受到撞击 · 氧气 −7 秒',1.65);event('bite');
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
    if(down){s.phase='swim';s.clockPhase=0;}
    else{s.phase='climb';s.clockPhase=0;event('ladder');}
   }
   return;
  }
  if(s.phase==='climb'){
   if(s.clockPhase>=climbTime-1e-8)secure();
   return;
  }
  s.elapsed=min(air,s.elapsed+dt);s.o2=max(0,s.o2-dt);s.ttl=max(0,s.ttl-dt);s.urgent=max(0,s.urgent-dt);
  swim(s.captain,dt,dx,dy);swim(s.crew,dt,0,0);
  s.sharks.forEach(h=>hunter(h,dt));
  for(const e of s.effects){e.life-=dt;e.y-=dt*27;}
  s.effects=s.effects.filter(e=>e.life>0);
  if(s.o2<1e-7){s.o2=0;recall(true);}
  else if(s.o2<=5&&!s.critical){s.critical=true;status('氧气将尽！立刻返航',5);event('warning');}
  else if(s.o2<=12&&!s.low){s.low=true;status('剩余氧气不足 12 秒',2.2);event('warning');}
 }
 function update(dt,dx=0,dy=0){
  if(!Number.isFinite(dt)||!Number.isFinite(dx)||!Number.isFinite(dy))return;
  while(dt>1e-8&&active()&&s.phase!=='summary'&&!s.paused){
   const t=min(dt,1/60);tick(t,dx,dy);dt-=t;
  }
 }
 function pause(){if(s.phase!=='swim')return false;s.paused=!s.paused;return true;}
 return {state,active,playing,start,free,nearest,order,moveTo,dash,recall:()=>recall(false),pause,close,update};
}
const api={create,air,width,height,seabed,transition,burstDelay,surface,names,deposits,immersion,entryTime,surfacing,ladder,climbTime,climbDelay};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckDive=api;
})(typeof window==='undefined'?globalThis:window);
