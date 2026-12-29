/* Directed chart with one reversible trail. A waypoint always represents an
   island. Fisheries, diving buoys and straits belong to edges, never to stages. */
(function(root){
'use strict';
const First=root.DeckDiveFirst||(typeof require==='function'&&require('./deck-dive-first.js'));
const W=root.DeckWorld||(typeof require==='function'&&require('./deck-world.js'));
const {project,lane:world,waypoints:nodes}=W;
const Fairway=root.DeckFairway||(typeof require==='function'&&require('./deck-fairway.js'));
const titles=['晨潮群岛','铁湾水道','沉钟浅滩','月湾外海','燕尾水道','雾松列岛','望潮海域','黑塔海域','归鸟岛'];
const stages=titles.map((_,i)=>nodes.filter(n=>n.stage===i));
const byId=id=>nodes.find(n=>n.id===id);
const length=project(stages.at(-1)[0]).x,extent={left:-3400,right:length+3560,top:18800,bottom:-18800};
const radius=2580,geography=4;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const routes=new Map();
function between(a,b){
 if(!a?.id||!b?.id)return;
 return routes.get(a.id+'>'+b.id)||routes.get(b.id+'>'+a.id);
}
function point(from,to,t,side=0){
 const e=between(from,to);
 if(!e)return Fairway.line(from,to,t,side);
 return e.from.id===from.id?e.track.at(t,side):e.track.at(1-t,-side);
}
function along(p,from,to){
 const e=between(from,to);
 if(e){
  const u=e.track.nearest(p).t;
  return e.from.id===from.id?u:1-u;
 }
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
// Three signed bend amplitudes plus the skew of the bends in percent.
// A shallow run can sit beside a tight meander. The first is surveyed
// in DeckWorld so the tutorial can use it even before the chart loads.
const bends=[
 null,
 [2460,480,-310,21],
 [-310,40,0,-44],
 [-1080,-1510,-260,14],
 [-550,-320,-210,27],
 [1080,1310,40,-13],
 [-380,-160,0,-35],
 [-2390,-490,340,-26],
 [460,1420,510,-14],
 [2030,-1280,250,-12],
 [-2940,140,350,14],
 [-460,-1150,100,-29],
 [180,-20,0,27],
 [1240,-1220,180,-8],
 [-1530,-650,-580,-24],
 [1760,1290,-130,-14],
 [-260,-670,55,-23],
 [2570,-840,-360,4],
 [-2410,860,80,26],
 [-2530,260,400,21],
 [60,440,0,-20],
 [-1530,1240,290,-7],
 [2100,-420,0,27],
 [-1670,-970,-520,10],
 [-1250,370,0,-49],
 [1100,1440,390,8],
 [2450,650,-640,-18],
 [-1460,-1390,120,5],
 [260,120,0,-38]
];
const links=[],currents=[];
const feature=key=>nodes.find(n=>(n.feature||n.id)===key);
// The original survey sheets give each site a permanent name, treasure
// ledger and commission. The number in an id identifies that sheet,
// not the channel the mark is now on.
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
// Each entry is [permanent id, fraction of route miles, offset to starboard].
// The chart was scattered once, then checked in both directions. Nothing
// moves when the player changes course or reloads an existing voyage.
const fixes=[
 [['wreck-0',.194,-1080],['ruin-0',.475,-1250]], // 晨潮港 → 铁湾港
 [['wreck-1',.476,780],['ruin-1',.59,2040],['harvest-1',.822,610],['fish-1',.183,-1880],['harvest-0',.35,-1040],['strait-1',.66,0]], // 晨潮港 → 绿脊岛
 [['wreck-2',.686,1000],['ruin-2',.431,-1970],['strait-2',.22,0]], // 铁湾港 → 沉钟岛
 [['wreck-3',.72,1610],['ruin-3',.397,-730],['harvest-3',.524,1290],['fish-3',.304,970],['fish-2',.845,600],['harvest-2',.634,620],['strait-3',.72,0]], // 铁湾港 → 断帆岛
 [['wreck-4',.189,-2020],['harvest-4',.723,1060],['fish-4',.37,-1490],['strait-4',.54,0]], // 绿脊岛 → 断帆岛
 [['wreck-5',.147,-1000],['ruin-5',.597,2050],['harvest-5',.395,1800],['fish-5',.301,850],['ruin-4',.829,700],['strait-5',.52,0]], // 绿脊岛 → 灰鸥岛
 [['ruin-6',.267,1550],['harvest-6',.554,-1410],['strait-6',.5,0]], // 沉钟岛 → 棕榈岛
 [['wreck-6',.138,-690],['ruin-7',.336,750],['wreck-7',.48,1710],['fish-7',.699,1500],['fish-6',.872,1540],['strait-7',.61,0]], // 断帆岛 → 棕榈岛
 [['harvest-7',.141,-950],['fish-8',.379,-1080],['wreck-8',.504,1120],['harvest-8',.652,1830],['ruin-8',.858,1500],['strait-8',.76,0]], // 断帆岛 → 贝壳洲
 [['wreck-9',.511,-810],['ruin-9',.763,-1750],['harvest-9',.189,2000],['fish-9',.373,1250],['strait-9',.25,0]], // 灰鸥岛 → 月湾岛
 [['wreck-10',.697,-2020],['ruin-10',.16,1490],['harvest-10',.596,-620],['fish-10',.441,1770],['wreck-11',.285,950],['harvest-11',.864,-730],['strait-10',.72,0]], // 棕榈岛 → 燕尾岛
 [['fish-11',.151,1080],['fish-12',.394,1920],['ruin-11',.812,-1520],['strait-11',.59,0]], // 贝壳洲 → 燕尾岛
 [['wreck-12',.292,1410],['harvest-12',.737,-1490],['strait-12',.53,0]], // 贝壳洲 → 龟背岛
 [['harvest-13',.161,-1020],['fish-13',.264,-1910],['ruin-12',.405,-1310],['wreck-13',.582,600],['ruin-13',.759,-760],['strait-13',.3,0]], // 月湾岛 → 龟背岛
 [['ruin-14',.201,1370],['harvest-14',.449,980],['fish-14',.642,-620],['strait-14',.32,0]], // 燕尾岛 → 赤岩岛
 [['wreck-15',.168,-1140],['ruin-15',.446,1650],['harvest-15',.301,980],['fish-15',.849,1190],['wreck-14',.68,1520],['ruin-16',.549,740],['strait-15',.75,0]], // 燕尾岛 → 雾松岛
 [['fish-16',.225,1290],['wreck-16',.408,1880],['harvest-16',.769,-600],['strait-16',.58,0]], // 龟背岛 → 雾松岛
 [['wreck-17',.451,-1060],['ruin-17',.806,2000],['harvest-17',.671,1260],['fish-17',.267,-2000],['strait-17',.32,0]], // 龟背岛 → 小锚岛
 [['wreck-18',.535,-1490],['ruin-18',.241,-920],['harvest-18',.416,-2040],['fish-18',.781,1630],['strait-18',.65,0]], // 赤岩岛 → 双牙岛
 [['fish-19',.238,-650],['wreck-19',.327,670],['harvest-19',.51,1330],['ruin-19',.668,1520],['wreck-20',.803,1590],['strait-19',.75,0]], // 雾松岛 → 双牙岛
 [['ruin-20',.769,-1220],['fish-20',.315,1780],['strait-20',.52,0]], // 雾松岛 → 望潮岛
 [['fish-21',.139,-860],['fish-22',.379,-1560],['ruin-21',.513,-810],['harvest-20',.643,-670],['harvest-21',.729,700],['wreck-21',.823,-700],['strait-21',.34,0]], // 小锚岛 → 望潮岛
 [['wreck-22',.441,730],['ruin-22',.827,-1890],['harvest-22',.258,2030],['strait-22',.66,0]], // 小锚岛 → 风笛岛
 [['wreck-23',.174,1490],['ruin-23',.563,-770],['harvest-23',.812,-780],['fish-23',.72,-2050],['ruin-24',.396,-1280],['strait-23',.28,0]], // 双牙岛 → 碎冠岛
 [['wreck-24',.558,-1580],['harvest-24',.309,1460],['strait-24',.77,0]], // 望潮岛 → 碎冠岛
 [['wreck-25',.872,-1440],['ruin-25',.654,1220],['harvest-25',.255,-1370],['fish-25',.755,-990],['fish-24',.393,1110],['harvest-26',.505,1610],['strait-25',.47,0]], // 望潮岛 → 黑塔岛
 [['wreck-26',.219,-1740],['ruin-26',.53,-1910],['fish-26',.757,660],['strait-26',.34,0]], // 风笛岛 → 黑塔岛
 [['fish-28',.096,1660],['wreck-27',.247,1010],['ruin-27',.367,-960],['harvest-27',.479,-1110],['wreck-28',.637,-1030],['fish-27',.845,-1570],['strait-27',.77,0]], // 碎冠岛 → 归鸟岛
 [['ruin-28',.301,1430],['harvest-28',.532,-1550],['strait-28',.76,0]], // 黑塔岛 → 归鸟岛
];
const divable=p=>!!p&&['wreck','ruin','harvest'].includes(p.kind);
for(const [source,...destinations] of paths){
 const from=feature(source);
 for(const key of destinations){
  const to=feature(key),id=from.id+'>'+to.id,i=links.length,danger=to.stage;
  const sites=[],track=i?Fairway.chart(from,to,bends[i]):W.firstTrack;
  // Ration tiers belong to the island pair. Extending a fairway changes
  // the miles sailed, without charging an extra pack on the same voyage.
  const rationBasis=W.dist(W.former.get(from.id),W.former.get(to.id));
  const entry={id,from,to,sites,danger,track,distance:track.length,rationBasis,enemies:Math.ceil(danger/2)};
  routes.set(id,entry);
  for(const [id,t,side] of fixes[i]){
   const [kind,sheet]=id.split('-'),survey=Number(sheet);
   const name=names[survey][kinds.indexOf(kind)];
   sites.push({id,name,kind,survey,...point(from,to,t,side),r:kind==='strait'?860:620});
  }
  if(!i)sites.push(W.targets.fish,W.targets.gate,W.targets.pirate);
  links.push(entry);
 }
 if(destinations.length===2){
  const [a,b]=destinations.map(feature);
  // Iron Bay's southern exit first turns north around the jetty.
  const split=from.id==='b'?.85:.72;
  const left=point(from,a,split),right=point(from,b,split);
  currents.push({id:'eddy-'+from.id,...Fairway.line(left,right,from.id==='b'?.4:.5),r:Math.min(1580,W.dist(left,right)*.19)});
 }
}
const sites=links.flatMap(e=>e.sites);
// The haunted water occupies the strait, independently of the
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
// A one-off lead, outside the permanent survey catalogue and scene lab.
const firstDive={id:'first-salvage',kind:'harvest',name:'银鳞浅滩',r:620,...point(links[0].from,W.targets.fish,.63)};
const firstStops=[firstDive,...links[0].sites];
sources.set(firstDive.id,links[0]);marks.set(firstDive.id,firstDive);
const siteById=id=>marks.get(id);
const previousRoute=id=>links[siteById(id)?.survey]||sourceOf(id);
function forecast(a,b,time=0,course=null){
 const route=[.22,.48,.76].map(t=>{const p=course?course.at(t):point(a,b,t);return W.environment(p.north,p.east,time+t*(course?.length||W.dist(a,b))/74);});
 const peak=route.reduce((w,v)=>v.roughness>w.roughness?v:w);
 return {region:peak.region.name,wind:Math.round(peak.wind),rain:Math.max(...route.map(v=>v.rain)),roughness:peak.roughness,
  weather:peak.roughness>.86?'风暴':route.some(v=>v.rain>.48)?'阵雨':peak.cross>.52?'交叉浪':peak.roughness>.56?'长涌':'晴间多云'};
}
// Chart 2 saves use the same route ids. Only translate a verified old
// anchorage, retaining the offset of the moored hull from the trade boat.
function previousStop(data,port){
 const oldStops=data?.passage?.geography===3?W.previous:data?.passage?.geography==null?W.former:null;
 const old=oldStops?.get(port?.id),p=data?.motion;
 return port?.boat&&old&&
  Number.isFinite(p?.north)&&Number.isFinite(p.east)&&W.dist(p,old)<port.r?old:null;
}
function relocate(data,port){
 const old=previousStop(data,port);
 if(old){
  data.motion.north+=port.north-old.north;
  data.motion.east+=port.east-old.east;
 }
 // For an already signed commission honour the original delivery island.
 // Salvage, catches and payments remain keyed by the same site id.
 if(data.passage.chart===2&&data.passage.geography!==geography){
  for(const [id,row] of Object.entries(data.passage.jobs||{})){
   if(previousRoute(id)!==sourceOf(id))row.prior=true;
  }
  data.passage.geography=geography;
 }
}
const initial=()=>({chart:2,geography,stage:0,path:['a'],leg:null,stop:'',edge:'',notice:'',visits:{a:true},salvage:{},jobs:{},serial:0});
function create({motion,ports,life,journal,voyage,orders,random=Math.random,notify=()=>{}}){
 const state=initial();
 life?.provisions?.connect(()=>state.leg);
 if(voyage)voyage.state.managed=true;
 const current=()=>byId(state.path.at(-1));
 const active=()=>link(state.leg?.id);
 const goal=()=>byId(state.leg?.to);
 const progress=()=>state.leg?along(motion.state,current(),goal()):0;
 let plan=null;
 function itinerary(target){
  const e=sourceOf(target?.id)||between(current(),target);
  if(!e)return;
  const p=motion.state;
  if(plan?.e===e&&plan.target===target&&plan.n===p.north&&plan.x===p.east)return plan;
  const route=Fairway.excursion(e.track,p,target);
  return plan={e,target,n:p.north,x:p.east,route};
 }
 // Maintain a fixed path for a sailing order. Project the ship back
 // onto it after a manual detour or a fight. Braking still uses the
 // actual distance to the stop and the crew's usual arrival tolerance.
 let pilot=null;
 function pilotLeg(target){
  const e=active();
  if(!target||!e)return;
  if(pilot?.target!==target||pilot.e!==e||pilot.leg!==state.leg){
   const route=Fairway.excursion(e.track,motion.state,target);
   pilot={e,leg:state.leg,target,route};
  }
  return pilot.route;
 }
 function ahead(target){
  const route=pilotLeg(target),p=motion.state;
  if(!route||W.dist(p,target)<980||!route.length)return target;
  const here=route.nearest(p);
  const look=clamp(760+p.speed*14,680,1040);
  return route.at(here.t+look/route.length);
 }
 function remaining(target){
  const p=motion.state,route=target===journal.state.target&&pilotLeg(target);
  if(!route)return itinerary(target)?.route.length??W.dist(p,target);
  const here=route.nearest(p);
  return Math.max(W.dist(p,target),route.length*(1-here.t)+here.gap);
 }
 const west=()=>!!state.leg?.back;
 const title=()=>titles[state.stage];
 const dockable=()=>goal()?.id==='b'||goal()?.id==='a'?goal().id:current()?.id;
 function depart(port){
  if(current()?.id===port)return;
  Object.assign(state,initial());
  if(port==='b'){state.path.push('b');state.stage=1;state.visits.b=true;}
 }
 // Only the commissioned journey carries this lead. Older saves and repeat
 // fishing contracts continue to use the direct route to the fishery.
 function firstSalvage(){
  if(!ports.contracts().some(m=>m.id==='fish'&&m.status==='active'&&m.firstSalvage))return null;
  return state.salvage[firstDive.id]?.some(First.valid)?'done':'pending';
 }
 const stops=e=>e===links[0]&&firstSalvage()==='pending'?firstStops:e.sites;
 // Signed surveys stay on the chart until all requested goods are aboard.
 // Unsigned permanent sites can still be encountered by sailing past them.
 function charted(p){
  if(p?.id===firstDive.id)return firstSalvage()==='pending';
  return !divable(p)||!!ports.expeditions?.pending(p.id);
 }
 function required(){
  if(current()?.id!=='a')return null;
  if(firstSalvage()==='pending')return firstDive;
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
  if(lock===firstDive)return [lock];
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
    if(!charted(p))continue;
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
  if(required()===firstDive)return '先去银鳞浅滩带回任意一件收获，再去银鳞渔场钓鱼。';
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
  const e=available().find(e=>other(e).id===p.id||e.zone===p||stops(e).some(q=>q.id===p.id));
  if(!e)return false;
  if(e!==active()){
   retire();
   const to=other(e),previous=state.leg;
   state.leg={id:e.id,serial:++state.serial,to:to.id,back:e.to!==to,locked:false,danger:e.danger,seen:[],spawned:0,
    kraken:e.danger>4&&random()<.22,krakenSeen:false};
   life?.provisions?.prepare(state.leg,ports.diners?.()??14,e.rationBasis,previous);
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
   const course=active().track,near=course.nearest(a),q=course.at(near.t),d=near.gap;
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
   const note=p.id==='gate'&&current().id==='a'&&root.DeckFirstStory&&
    ports.contracts().some(m=>m.id==='fish'&&m.firstSalvage&&m.status==='active');
   record(e.zone?'丧钟海域 · 留意水下暗影':note?'砚青　'+root.DeckFirstStory.text.gate:'通过'+p.name+' · 继续驶向'+goal().name);
  }
  if(ports.inBattle()||a.speed>=.7||a.vortex)return;
  // Let the pilot finish correcting an overshoot before dropping anchor.
  const stop=stops(e).find(p=>p.kind!=='strait'&&W.dist(a,p)<p.r&&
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
  if(site===firstDive&&!charted(site))return null;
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
 return {state,current,next,choices,firstSalvage,charted,stops,required,remaining,itinerary,ahead,pending,contractRoute,restriction,update,west,title,depart,dockable,commit,active,goal,available,progress,siteHere,restore};
}
const api={create,firstDive,geography,previousRoute,previousStop,relocate,between,stages,nodes,sites,links,link,byId,sourceOf,siteById,divable,point,along,currents,project,world,radius,titles,extent,length,forecast,initial,haunted,zone};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckPassage=api;
})(typeof window==='undefined'?globalThis:window);
