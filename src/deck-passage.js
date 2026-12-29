/* Directed chart with one reversible trail. A waypoint always represents an
   island. Fisheries, diving buoys and straits belong to edges, never to stages. */
(function(root){
'use strict';
const W=root.DeckWorld||(typeof require==='function'&&require('./deck-world.js'));
const {project,lane:world,waypoints:nodes}=W;
const titles=['晨潮群岛','铁湾水道','沉钟浅滩','月湾外海','燕尾水道','雾松列岛','望潮海域','黑塔海域','归鸟岛'];
const stages=titles.map((_,i)=>nodes.filter(n=>n.stage===i));
const byId=id=>nodes.find(n=>n.id===id);
const length=project(stages.at(-1)[0]).x,extent={left:-3400,right:length+3560,top:14700,bottom:-14700};
const radius=1980;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
function point(from,to,t,side=0){
 const dn=to.north-from.north,de=to.east-from.east,k=side/(W.dist(from,to)||1);
 return {north:from.north+t*dn-k*de,east:from.east+t*de+k*dn};
}
function along(p,from,to){
 const dn=to.north-from.north,de=to.east-from.east;
 return clamp(((p.north-from.north)*dn+(p.east-from.east)*de)/(dn*dn+de*de));
}
// Forward connections are intentionally sparse. A crossing on the chart
// cannot provide a shortcut into another channel.
const paths=[
 ['a','b','green'],['b','bell','wreck'],['green','wreck','gull'],
 ['bell','palms'],['wreck','palms','shell'],['gull','moon'],
 ['palms','tails'],['shell','tails','turtle'],['moon','turtle'],
 ['tails','red-rock','firs'],['turtle','firs','anchor'],
 ['red-rock','fangs'],['firs','fangs','watch'],['anchor','watch','pipes'],
 ['fangs','crown'],['watch','crown','black-tower'],['pipes','black-tower'],
 ['crown','return'],['black-tower','return']
];
const links=[],currents=[];
const feature=key=>nodes.find(n=>(n.feature||n.id)===key);
// Every passage has its own named wreck, submerged landmark, reef,
// fishing ground and strait. Site ids stay stable across both directions
// so the return trip cannot duplicate rewards or refresh looted chests.
const kinds=['wreck','ruin','harvest','fish','strait'];
const names=[
 '秋穗沉船 旧关税所 珊瑚扇礁 银鳞渔场 双灯海峡',
 '白帆沉船 溺钟礼堂 碧螺礁 暖湾渔场 南岬水门',
 '铸锚沉船 铜钟老港 金枝礁 青鲱渔场 锈链海峡',
 '破风沉船 守夜楼 砂糖礁 飞鱼渔场 南锚潮口',
 '素帆沉船 青砖船坞 绿裙贝床 石鲈渔场 逆帆海峡',
 '听涛沉船 白石哨塔 星沙礁 鸥群渔场 听涛门',
 '蜜酒沉船 沉香修院 红扇礁 竹荚渔场 椰风海峡',
 '棕叶沉船 半月海堡 棕帽礁 珊瑚渔场 断缆海峡',
 '紫螺沉船 水下市集 孔雀贝床 紫鳍渔场 海螺门',
 '月桂沉船 旧观星台 月牙礁 月光渔场 鸥鸣潮口',
 '风信沉船 南风驿站 双翼礁 燕鱼渔场 回燕海峡',
 '缎带沉船 石帆庭院 蜂巢礁 花鲷渔场 剪水门',
 '玳瑁沉船 白岩磨坊 玳瑁礁 银鲳渔场 螺纹峡',
 '夜航沉船 双月拱门 蓝瓷礁 夜潮渔场 背月海峡',
 '赤隼沉船 丹石岗楼 胭脂礁 赤鲷渔场 斜阳峡',
 '松脂沉船 寒水灯楼 雪冠礁 寒鳕渔场 白雾门',
 '老龟沉船 松根栈桥 青苔礁 海松渔场 伏龟口',
 '铁钩沉船 锚匠作坊 玄铁礁 铁背渔场 垂锚峡',
 '红铜沉船 南牙关隘 火珊瑚礁 红鳍渔场 裂岩海峡',
 '獠牙沉船 北牙炮台 霜齿礁 牙鲆渔场 犬齿门',
 '雾灯沉船 观潮钟楼 琥珀礁 晨雾渔场 瞭望峡',
 '深蓝沉船 测潮堤坝 海星礁 海鲂渔场 锚印海峡',
 '颂歌沉船 风琴石廊 雨笛礁 鸣沙渔场 风鸣口',
 '狮鹫沉船 旧王海堡 天鹅礁 金枪渔场 剑刃峡',
 '锡冠沉船 王冠宝库 翡翠礁 斑纹渔场 王冠峡',
 '黑曜沉船 长夜烽台 黑玉礁 暗礁渔场 守望门',
 '海燕沉船 无声剧场 彩笛礁 风笛渔场 暮色峡',
 '朝圣沉船 白羽圣堂 白羽礁 晴空渔场 飞羽海峡',
 '归途沉船 尽头灯塔 天光礁 归鸟渔场 归乡门'
].map(row=>row.split(' '));
const divable=p=>!!p&&['wreck','ruin','harvest'].includes(p.kind);
for(const [source,...destinations] of paths){
 const from=feature(source);
 for(const key of destinations){
  const to=feature(key),id=from.id+'>'+to.id,i=links.length,danger=to.stage;
  const sites=[];
  // Offset the marks along the route, leaving separate stopping circles.
  // The two original approaches and the first tutorial keep their fixes.
  const marks=i===0?[.19,.38,.57,0,0]:i===1?[.33,.515,.71,.16,.886]:
   [[.19,.59,.39,.79,.50],[.42,.21,.81,.62,.51],[.79,.39,.59,.19,.49],[.60,.80,.20,.40,.50]][i%4];
  for(const [slot,kind] of kinds.entries()){
   if(!i&&kind==='fish'){sites.push(W.targets.fish);continue;}
   if(!i&&kind==='strait'){sites.push(W.targets.gate,W.targets.pirate);continue;}
   const id=kind+'-'+i;
   sites.push({id,name:names[i][slot],kind,...point(from,to,marks[slot]),r:kind==='strait'?860:620});
  }
  links.push({id,from,to,sites,danger,distance:W.dist(from,to),enemies:Math.ceil(danger/2)});
 }
 if(destinations.length===2){
  const [a,b]=destinations.map(feature);
  const mid=point(a,b,.5);
  currents.push({id:'eddy-'+from.id,...point(from,mid,.71),r:Math.min(1380,W.dist(a,b)*.23)});
 }
}
const sites=links.flatMap(e=>e.sites);
// The haunted water occupies the strait, independently of the four
// stopping marks. The chart and both directions share one commission.
const haunted=links.find(e=>e.from===feature('bell')&&e.to===feature('palms'));
const zone={...haunted.sites.find(p=>p.kind==='strait'),id:'skeleton-sea',name:'丧钟海域',kind:'shoal',r:735,count:3};
haunted.zone=zone;haunted.enemies=zone.count;
const link=id=>links.find(e=>e.id===id);
const sources=new Map(links.flatMap(e=>e.sites.map(s=>[s.id,e])));
sources.set(zone.id,haunted);
const sourceOf=id=>sources.get(id);
const marks=new Map(sites.map(s=>[s.id,s]));
marks.set(zone.id,zone);
const siteById=id=>marks.get(id);
function forecast(a,b,time=0){
 const route=[.22,.48,.76].map(t=>{const p=point(a,b,t);return W.environment(p.north,p.east,time+t*W.dist(a,b)/74);});
 const peak=route.reduce((w,v)=>v.roughness>w.roughness?v:w);
 return {region:peak.region.name,wind:Math.round(peak.wind),rain:Math.max(...route.map(v=>v.rain)),roughness:peak.roughness,
  weather:peak.roughness>.86?'风暴':route.some(v=>v.rain>.48)?'阵雨':peak.cross>.52?'交叉浪':peak.roughness>.56?'长涌':'晴间多云'};
}
const initial=()=>({chart:2,stage:0,path:['a'],leg:null,stop:'',edge:'',notice:'',visits:{a:true},salvage:{},jobs:{},serial:0});
function create({motion,ports,life,journal,voyage,orders,random=Math.random,notify=()=>{}}){
 const state=initial();
 life?.provisions?.connect(()=>state.leg);
 if(voyage)voyage.state.managed=true;
 const current=()=>byId(state.path.at(-1));
 const active=()=>link(state.leg?.id);
 const goal=()=>byId(state.leg?.to);
 const progress=()=>state.leg?along(motion.state,current(),goal()):0;
 const west=()=>!!state.leg?.back;
 const title=()=>titles[state.stage];
 const dockable=()=>goal()?.id==='b'||goal()?.id==='a'?goal().id:current()?.id;
 function depart(port){
  if(current()?.id===port)return;
  Object.assign(state,initial());
  if(port==='b'){state.path.push('b');state.stage=1;state.visits.b=true;}
 }
 function required(){
  if(current()?.id!=='a')return null;
  const wait=id=>ports.contracts().some(m=>m.status==='active'&&m.id===id&&!ports.ready(id));
  return wait('fish')?W.targets.fish:wait('pirates')?W.targets.pirate:null;
 }
 const pending=()=>!!(required()&&state.stop===required().id);
 const committed=()=>!!state.leg&&(state.leg.locked||W.dist(motion.state,current())>radius*.83);
 const contractRoute=()=>current()?.id==='a'&&ports.contracts().some(m=>m.status==='active')?links[0]:null;
 function available(){
  if(committed())return [active()];
  const mandatory=contractRoute();
  if(mandatory)return [mandatory];
  return links.filter(e=>e.from===current()||e.to===current()&&e.from.id===state.path.at(-2));
 }
 const other=e=>e.from===current()?e.to:e.from;
 const next=()=>available().map(other);
 function choices(){
  const lock=required();
  // Ordinary port contracts still lead straight from fishing to Iron Bay.
  // An explicitly accepted survey on the way may be visited en route.
  if(lock){
   const before=links[0].sites.filter(p=>p!==lock&&p.id!==state.stop&&ports.expeditions?.pending(p.id)&&
    along(p,current(),links[0].to)<along(lock,current(),links[0].to));
   return [lock,...before];
  }
  const options=available();
  const points=options.map(other);
  for(const e of options){
   if(e.zone&&!state.leg?.raid)points.push(e.zone);
   for(const p of e.sites){
    const needed=ports.expeditions?.pending(p.id);
    if(e===links[0]&&ports.contracts().length&&!needed)continue;
    if(p.kind==='strait'||p.kind==='hunt'||p.id===state.stop&&W.dist(motion.state,p)<p.r)continue;
    if(!needed&&state.leg&&along(p,current(),other(e))<progress()-.06)continue;
    points.push(p);
   }
  }
  return points;
 }
 function restriction(p){
  const {x,y}=project(p);
  if(x<extent.left||x>extent.right||y<extent.bottom||y>extent.top)return '外缘无风带，无法航行';
  if(ports.inBattle())return '交战中，先处理敌舰';
  if(ports.state.docked)return '召回船员并完成收锚后可选航线';
  if(ports.state.phase==='weighing')return '请等船员收妥船锚';
  if(ports.state.phase==='approaching'||ports.state.phase==='berthing'||ports.state.phase==='anchoring')return '引航员正在靠泊';
  if(orders?.state?.anchor==='anchor')return '等船锚落定后再出发';
  const candidates=choices();
  if(candidates.some(n=>p.id===n.id&&W.dist(p,n)<1))return '';
  if(required())return '请先完成'+required().name+'的委托，或在日志放弃委托';
  if(p.kind==='strait')return '海峡在前往下一座岛时自动通过';
  return committed()?'漩涡海流阻断了航道，请沿当前航线航行':'请选择与当前岛屿相连的航点';
 }
 function retire(landfall=false){
  if(!voyage||!state.leg)return;
  for(const ship of voyage.state.ships){
   const previous=ship.passage===state.leg.serial||landfall&&ship.contract&&active()===links[0];
   if(previous&&ship.status==='patrol')ship.status='resolved';
  }
 }
 function commit(p){
  const e=available().find(e=>other(e).id===p.id||e.zone===p||e.sites.some(q=>q.id===p.id));
  if(!e)return false;
  if(e!==active()){
   retire();
   const to=other(e),previous=state.leg;
   state.leg={id:e.id,serial:++state.serial,to:to.id,back:e.to!==to,locked:false,danger:e.danger,seen:[],spawned:0,
    kraken:e.danger>4&&random()<.22,krakenSeen:false};
   life?.provisions?.prepare(state.leg,ports.diners?.()??14,W.dist(current(),to),previous);
  }
  // The return passage uses the opposing seasonal wind. The ordinary
  // wind model still turns the yards and handles gusts and head seas.
  motion.state.returnWind=west();
  state.edge='';state.notice='';state.stop='';return true;
 }
 function record(line){state.notice=line;journal.record(line,'navigation');notify(line);}
 function arrive(n){
  life?.provisions?.arrive(state.leg);
  const back=west();retire(true);
  if(back)state.path.pop();else state.path.push(n.id);
  state.stage=n.stage;state.leg=null;state.stop='';state.edge='';
  const first=!state.visits[n.id];state.visits[n.id]=true;
  if(n.boat){
   // The island's watch resupplies an arriving expedition once. Other
   // provisions are available from the corresponding trading boat.
   const gains=[];
   if(first)for(const [key,qty,label] of [['ammo',40+10*n.stage,'炮弹'],['timber',10,'修材'],['water',2,'淡水']]){
    const count=Math.min(life?.cargo?.room(key)??0,qty);
    if(count>0&&life.change(key,count,n.name+'水手站'))gains.push(label+' +'+count);
   }
   const reached=n.stage===stages.length-1?'已横渡群岛，抵达归鸟岛':'抵达'+n.name+'锚地';
   record(reached+(gains.length?' · '+gains.join(' '):'')+(ports.endurance?.().low?' · 粮水不足一趟，请向商艇补给':' · 可与商船交易'));
   if(!motion.state.anchored)orders?.issue('anchor');
   state.saveAt=n.id;
  }else record('抵达'+n.name+(n.id==='b'&&ports.contracts().length?' · 到委托所交付':' · 可上岸整备')+
   (ports.endurance?.().low?' · 粮水不足一趟，请到集市补给':''));
 }
 function constrain(a,dt){
  const {x,y}=project(a),px=clamp(x,extent.left,extent.right),py=clamp(y,extent.bottom,extent.top);
  let warning='';
  if(x!==px||y!==py){
   Object.assign(a,world(px,py));warning='外缘无风带 · 请转回群岛';
  }
  if(state.leg){
   const from=current(),to=goal(),q=point(from,to,along(a,from,to)),d=W.dist(q,a);
   // Deflect the ship back toward its own fairway before the hard limit.
   // Anchoring stops the drift. The central course never needs correction.
   const drift=a.anchored?0:dt*54*clamp((d/radius-.81)/.19);
   if(d>radius||drift>0)Object.assign(a,point(q,a,Math.min(radius,d-drift)/d));
   // The second, zero-time update after movement must preserve this
   // warning even when there is no more displacement to apply.
   if(d>radius*.9)warning||='漩涡海流 · 不能横跨航道';
   for(const eddy of currents){
    const gap=W.dist(a,eddy),edge=eddy.r+92;
    if(gap>edge+210)continue;
    const push=a.anchored?0:dt*65*clamp((edge+210-gap)/210);
    if(gap<=edge||push){
     // Move radially away from the same foam spiral visible at sea.
     const away=gap<1?q:a;
     Object.assign(a,point(eddy,away,Math.max(edge,gap+push)/W.dist(eddy,away)));
    }
    warning||='漩涡海流 · 请驶回航道中央';
   }
  }
  if(warning&&!state.edge)notify(warning);
  state.edge=warning;
 }
 function traffic(){
  const e=active(),leg=state.leg;
  if(!voyage?.ambush||e===links[0]&&ports.contracts().length||leg.spawned>=e.enemies)return;
  if(e.zone){
   if(voyage.reserve?.(leg,e.zone))leg.spawned=e.enemies;
   return;
  }
  const t=(leg.spawned+.98)/(e.enemies+1);
  // Place sentries ahead of the bow, with one additional reserve slot
  // for the next group. The chart never receives these coordinates.
  if(progress()<t-.43)return;
  if(progress()>t+.14){leg.spawned++;return;}
  const spot=point(current(),goal(),t,leg.spawned%2?440:-460);
  if(voyage.ambush(leg,spot,current()))leg.spawned++;
 }
 function update(dt=0){
  const a=motion.state;
  if(ports.state.docked){
   state.edge='';
   if(state.leg&&ports.state.docked===goal().id)arrive(goal());
   return;
  }
  if(!['sailing','approaching'].includes(ports.state.phase)||ports.sinking()||a.fteActive)return;
  if(!state.leg&&!a.practice&&W.dist(current(),a)>radius*.83&&W.dist(current(),a)<radius+400){
   // Taking the helm without a target locks the nearest outgoing branch.
   const nearest=available().map(e=>{const to=other(e);return {to,d:W.dist(a,point(current(),to,along(a,current(),to)))};}).sort((a,b)=>a.d-b.d)[0];
   if(nearest)commit(nearest.to);
  }
  constrain(a,clamp(dt,0,.25));
  if(ports.state.phase!=='sailing')return;
  if(!state.leg){voyage?.watch?.(dt);return;}
  const leg=state.leg,e=active();
  if(committed())leg.locked=true;
  if(leg.locked){
   life?.provisions?.issue(leg,progress());
   traffic();
  }
  voyage?.watch?.(dt,leg,e.zone);
  // A marked sea is entered at speed. Once inside, don't steer back to
  // its centre after the battle. Keep an island destination intact.
  if(leg.raid&&journal.state.target?.id===e.zone.id){
   journal.state.target=null;
   journal.state.status='已驶入'+e.zone.name;
   journal.state.arrivals=(journal.state.arrivals||0)+1;
  }
  for(const p of e.sites)if(p.kind==='strait'&&!leg.seen.includes(p.id)&&
     (W.dist(a,p)<=p.r||progress()>=along(p,current(),goal()))){
   leg.seen.push(p.id);
   record(e.zone?'丧钟海域 · 留意水下暗影':'通过'+p.name+' · 继续驶向'+goal().name);
  }
  if(ports.inBattle()||a.speed>=.7||a.vortex)return;
  // Let the pilot finish correcting an overshoot before dropping anchor.
  const stop=e.sites.find(p=>p.kind!=='strait'&&W.dist(a,p)<p.r&&
   (!journal.state.target||journal.state.target.id===p.id&&W.dist(a,p)<=360));
  if(stop&&state.stop!==stop.id){
   state.stop=stop.id;
   if(stop.kind==='fish'&&!required()&&!a.anchored){
    orders?.issue('anchor');record('抵达'+stop.name+' · 下锚后可在船边钓鱼');
   }
  }
  if(goal().boat&&!required()&&W.dist(a,goal())<=360)arrive(goal());
 }
 function siteHere(){
  const site=siteById(state.stop);
  return site&&W.dist(motion.state,site)<site.r?site:null;
 }
 function restore(port){
  if(state.chart!==2||current()?.id!==port)departLegacy(port);
  if(voyage)voyage.state.managed=true;
 }
 function departLegacy(port){
  Object.assign(state,initial());
  if(port==='b')depart('b');
 }
 return {state,current,next,choices,required,pending,contractRoute,restriction,update,west,title,depart,dockable,commit,active,goal,available,progress,siteHere,restore};
}
const api={create,stages,nodes,sites,links,link,byId,sourceOf,siteById,divable,point,along,currents,project,world,radius,titles,extent,length,forecast,initial,haunted,zone};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckPassage=api;
})(typeof window==='undefined'?globalThis:window);
