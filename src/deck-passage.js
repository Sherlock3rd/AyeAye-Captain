/* Directed chart with one reversible trail. A waypoint always represents an
   island. Fisheries, diving buoys and straits belong to edges, never to stages. */
(function(root){
'use strict';
const First=root.DeckDiveFirst||(typeof require==='function'&&require('./deck-dive-first.js'));
const W=root.DeckWorld||(typeof require==='function'&&require('./deck-world.js'));
const Boundary=root.DeckBoundary||(typeof require==='function'&&require('./deck-boundary.js'));
const Supplies=root.DeckRefitSupplies||(typeof require==='function'&&require('./deck-refit-supplies.js'));
const {project,lane:world,waypoints:nodes}=W;
const Fairway=root.DeckFairway||(typeof require==='function'&&require('./deck-fairway.js'));
const titles=['晨潮群岛','铁湾水道','沉钟浅滩','月湾外海',
 '合潮岛','澄蓝海西岸','澄蓝海东岸','引潮岛','燕尾水道','雾松列岛','望潮海域',
 '汇风岛','暮光海西岸','暮光海东岸','风暴角','黑塔海域',nodes.find(n=>n.feature==='return').name];
// A new landfall need not incur a new level of danger.
const tiers=[0,1,2,3,4,4,4,4,4,5,6,7,7,7,7,7,8];
const stages=titles.map((_,i)=>nodes.filter(n=>n.stage===i));
const byId=id=>W.anchorages.find(n=>n.id===id);
const length=project(stages.at(-1)[0]).x,extent={left:-3400,right:length+3560,top:30000,bottom:-30000};
const {radius,lockDistance}=Boundary,geography=6;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const routes=new Map();
function between(a,b){
 if(!a?.id||!b?.id)return;
 return routes.get(a.id+'>'+b.id)||routes.get(b.id+'>'+a.id);
}
function point(from,to,t,side=0){
 const e=between(from,to);
 if(!e?.track)return Fairway.line(from,to,t,side);
 return e.from.id===from.id?e.track.at(t,side):e.track.at(1-t,-side);
}
function along(p,from,to){
 const e=between(from,to);
 if(e?.track){
  const u=e.track.nearest(p).t;
  return e.from.id===from.id?u:1-u;
 }
 const dn=to.north-from.north,de=to.east-from.east;
 return clamp(((p.north-from.north)*dn+(p.east-from.east)*de)/(dn*dn+de*de));
}
// Forward connections are intentionally sparse. A crossing on the chart
// cannot provide a shortcut into another channel.
const oldPaths=[
 ['a','b','green'],['b','bell','wreck'],['green','wreck','gull'],
 ['bell','palms'],['wreck','palms','shell'],['gull','moon'],
 ['palms','tails'],['shell','tails','turtle'],['moon','turtle'],
 ['tails','red-rock','firs'],['turtle','firs','anchor'],
 ['red-rock','fangs'],['firs','fangs','watch'],['anchor','watch','pipes'],
 ['fangs','crown'],['watch','crown','black-tower'],['pipes','black-tower'],
 ['crown','return'],['black-tower','return']
];
// Keep both halves of each gate as real landfalls. No fairway runs
// across a sea. It connects its two shores only for the voyage ledger.
const paths=[
 ...oldPaths.slice(0,6),
 ['palms','confluence'],['shell','confluence'],['confluence','whitesail'],['moon','confluence'],
 ...oldPaths.slice(9,14),
 ['fangs','fourwinds'],['watch','fourwinds'],['fourwinds','cloudgate'],['pipes','fourwinds'],
 ['crown','return'],['black-tower','return'],
 ['dawntide','channel'],['channel','tails','turtle'],
 ['dusk','stormgate'],['stormgate','crown','black-tower']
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
 [-2200,-200,100,-26],
 [460,1420,510,-14],
 [2030,-1280,250,-12],
 [-650,-200,200,20],
 [-620,110,0,-18],
 [180,-20,0,27],
 [600,-1200,0,-20],
 [-1530,-650,-580,-24],
 [1760,1290,-130,-14],
 [-260,-670,55,-23],
 [2570,-840,-360,4],
 [-2410,860,80,26],
 [-2530,260,400,21],
 [60,440,0,-20],
 [-1530,1240,290,-7],
 [2100,-420,0,27],
 [-1510,-630,-250,10],
 [-1250,370,0,-49],
 [680,740,55,8],
 [1200,800,-250,-10],
 [1700,-50,-150,20],
 [260,120,0,-38],
 [470,130,0,0],[-2100,360,40,0],[1620,-540,-260,12],
 [490,80,0,0],[-1630,760,120,14],[1760,930,-105,-16]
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
 [['wreck-3',.72,800],['ruin-3',.397,-400],['harvest-3',.524,600],['fish-3',.304,970],['fish-2',.845,600],['harvest-2',.634,620],['strait-3',.72,0]], // 铁湾港 → 断帆岛
 [['wreck-4',.189,-2020],['harvest-4',.723,1060],['fish-4',.37,-1490],['strait-4',.54,0]], // 绿脊岛 → 断帆岛
 [['wreck-5',.147,-1000],['ruin-5',.597,2050],['harvest-5',.395,1800],['fish-5',.301,850],['ruin-4',.829,700],['strait-5',.52,0]], // 绿脊岛 → 灰鸥岛
 [['ruin-6',.267,1550],['harvest-6',.554,-1410],['strait-6',.5,0]], // 沉钟岛 → 棕榈岛
 [['wreck-6',.138,-480],['ruin-7',.336,420],['wreck-7',.48,1360],['fish-7',.699,1200],['fish-6',.872,520],['strait-7',.61,0]], // 断帆岛 → 棕榈岛
 [['harvest-7',.141,-950],['fish-8',.379,-1080],['wreck-8',.504,1120],['harvest-8',.652,1830],['ruin-8',.858,1500],['strait-8',.76,0]], // 断帆岛 → 贝壳洲
 [['wreck-9',.511,-810],['ruin-9',.763,-1750],['harvest-9',.189,2000],['fish-9',.373,1250],['strait-9',.25,0]], // 灰鸥岛 → 月湾岛
 [['wreck-10',.27,520],['ruin-10',.65,-440],['strait-10',.5,0]], // 棕榈岛 → 合潮岛
 [['fish-11',.26,730],['ruin-11',.72,-700],['strait-11',.5,0]], // 贝壳洲 → 合潮岛
 [['wreck-12',.292,1410],['harvest-12',.737,-1490],['strait-12',.53,0]], // 合潮岛 → 白帆屿
 [['harvest-13',.19,600],['fish-13',.71,-800],['strait-13',.5,0]], // 月湾岛 → 合潮岛
 [['ruin-14',.201,1370],['harvest-14',.449,980],['fish-14',.642,-620],['strait-14',.32,0]], // 燕尾岛 → 赤岩岛
 [['wreck-15',.168,-1140],['ruin-15',.446,1650],['harvest-15',.301,980],['fish-15',.849,1190],['strait-15',.75,0]], // 燕尾岛 → 雾松岛
 [['fish-16',.225,1290],['wreck-16',.408,1880],['harvest-16',.769,-600],['strait-16',.58,0]], // 龟背岛 → 雾松岛
 [['wreck-17',.451,-1060],['ruin-17',.806,2000],['harvest-17',.671,1260],['fish-17',.267,-2000],['strait-17',.32,0]], // 龟背岛 → 小锚岛
 [['wreck-18',.535,-1490],['ruin-18',.241,-920],['harvest-18',.416,-2040],['fish-18',.781,1630],['strait-18',.65,0]], // 赤岩岛 → 双牙岛
 [['fish-19',.238,-650],['wreck-19',.327,670],['harvest-19',.51,1330],['ruin-19',.668,1520],['wreck-20',.803,1590],['strait-19',.75,0]], // 雾松岛 → 双牙岛
 [['ruin-20',.769,-1220],['fish-20',.315,1780],['strait-20',.52,0]], // 雾松岛 → 望潮岛
 [['fish-21',.139,-860],['fish-22',.379,-1560],['harvest-21',.729,700],['wreck-21',.823,-700],['strait-21',.34,0]], // 小锚岛 → 望潮岛
 [['wreck-22',.441,730],['ruin-22',.827,-1890],['harvest-22',.258,2030],['strait-22',.66,0]], // 小锚岛 → 风笛岛
 [['wreck-23',.22,1170],['ruin-23',.51,-930],['harvest-23',.79,1220],['strait-23',.36,0]], // 双牙岛 → 汇风岛
 [['wreck-24',.558,-1580],['harvest-24',.309,1460],['strait-24',.77,0]], // 望潮岛 → 汇风岛
 [['wreck-25',.26,-940],['ruin-25',.72,970],['strait-25',.47,0]], // 汇风岛 → 云门岛
 [['wreck-26',.27,-480],['ruin-26',.73,520],['strait-26',.48,0]], // 风笛岛 → 汇风岛
 [['fish-28',.096,1280],['wreck-27',.247,880],['ruin-27',.367,-840],['harvest-27',.479,-800],['fish-27',.845,-1520],['strait-27',.77,0]], // 碎冠岛 → 拉夫坦路
 [['ruin-28',.301,1430],['harvest-28',.532,-1550],['strait-28',.76,0]], // 黑塔岛 → 拉夫坦路
 [['ruin-12',.27,-940],['wreck-13',.7,990]], // 东汐岛 → 引潮岛
 [['wreck-11',.26,1000],['harvest-11',.69,-1200]], // 引潮岛 → 燕尾岛
 [['ruin-13',.28,-1140],['harvest-10',.75,1340]], // 引潮岛 → 龟背岛
 [['harvest-25',.26,1120],['fish-25',.68,-910]], // 暮岬岛 → 风暴角
 [['fish-23',.28,1260],['ruin-24',.67,-1300]], // 风暴角 → 碎冠岛
 [['fish-26',.32,-900],['harvest-26',.72,1350]], // 风暴角 → 黑塔岛
];
// Survey marks move with their basin. There is no prescribed order.
const basins=[
 ['whitesail','dawntide',[['fish-10',-14600,6700],['wreck-14',-5300,-7250],['ruin-16',6200,8300],['fish-12',17500,-3750]]],
 ['cloudgate','dusk',[['harvest-20',-15600,-4450],['fish-24',-5000,7950],['ruin-21',6500,-7400],['wreck-28',16400,5000]]]
];
function marker(id,position){
 const [kind,sheet]=id.split('-'),survey=Number(sheet),name=names[survey][kinds.indexOf(kind)];
 return {id,name,kind,survey,...position,r:kind==='strait'?860:620};
}
const divable=p=>!!p&&['wreck','ruin','harvest'].includes(p.kind);
for(const [source,...destinations] of paths){
 const from=feature(source);
 for(const key of destinations){
  const to=feature(key),id=from.id+'>'+to.id,i=links.length,danger=tiers[to.stage];
  const sites=[],track=i?Fairway.chart(from,to,bends[i]):W.firstTrack;
  // Ration tiers belong to the island pair. Extending a fairway changes
  // the miles sailed, without charging an extra pack on the same voyage.
  const book=from.gateway||to.gateway?W.previewStops:W.former;
  const oldA=book.get(from.id),oldB=book.get(to.id);
  const rationBasis=oldA&&oldB?W.dist(oldA,oldB):W.dist(from,to);
  const entry={id,from,to,sites,danger,track,distance:track.length,rationBasis,
   finalStretch:from.stage>=14,enemies:Math.ceil(danger/2)};
  routes.set(id,entry);
  for(const [id,t,side] of fixes[i])sites.push(marker(id,point(from,to,t,side)));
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
const crossings=basins.map(([a,b,pins],i)=>{
 const sea=W.seas[i],from=feature(a),to=feature(b),distance=W.dist(from,to);
 const sites=pins.map(([id,x,y])=>marker(id,world(sea.x+x*sea.span,sea.y+y)));
 const rationBasis=W.dist(W.previewStops.get(from.id),W.previewStops.get(to.id));
 const area={id:from.id+'>'+to.id,from,to,sea,islands:sea.islands,sites,danger:tiers[to.stage],distance,rationBasis,enemies:2};
 routes.set(area.id,area);
 return area;
});
const connections=[...links,...crossings];
const sites=connections.flatMap(e=>e.sites);
// The haunted water occupies the strait, independently of the
// stopping marks. The chart and both directions share one commission.
const haunted=links.find(e=>e.from===feature('bell')&&e.to===feature('palms'));
const zone={...haunted.sites.find(p=>p.kind==='strait'),id:'skeleton-sea',name:'丧钟海域',kind:'shoal',r:735,count:3};
haunted.zone=zone;haunted.enemies=zone.count;
const link=id=>routes.get(id);
const sources=new Map(connections.flatMap(e=>e.sites.map(s=>[s.id,e])));
sources.set(zone.id,haunted);
const sourceOf=id=>sources.get(id);
const marks=new Map(sites.map(s=>[s.id,s]));
for(const e of crossings)for(const p of e.islands){
 marks.set(p.id,p);sources.set(p.id,e);
}
marks.set(zone.id,zone);
// A one-off lead, outside the permanent survey catalogue and scene lab.
const firstDive={id:'first-salvage',kind:'harvest',name:'银鳞浅滩',r:620,...point(links[0].from,W.targets.fish,.63)};
const firstStops=[firstDive,...links[0].sites];
sources.set(firstDive.id,links[0]);marks.set(firstDive.id,firstDive);
// Surveyed cross-sections of the straits. Offset in sailing units from the
// chart mark, then distance to each bank. These are fixed in the world,
// including on the return run. Keep all three skeleton lanes clear.
const lightBanks={
 gate:[160,410],1:[0,450,1050],2:[0,380,1330],3:[720,450,1810],
 4:[0,1050,810],5:[-520,930,770],6:[-600,1520],7:[0,450,2050],
 8:[160,450,570],9:[-200,450,1090],10:[0,770,690],11:[0,930,970],
 12:[-40,1130,1010],13:[0,690,530],14:[0,450,1650],15:[600,450],
 16:[40,650,1170],17:[0,1010,450],18:[0,1410,1450],19:[520,450,490],
 20:[0,890,1290],21:[800,570,450],22:[400,450,690],23:[80,930,1050],
 24:[-40,1650,770],25:[0,1010,930],26:[40,730,570],27:[0,530,450],28:[0,1050,450]
};
const lighthouses=[];
for(const e of links)for(const p of e.sites){
 if(p.kind!=='strait'||!e.track)continue;
 const [ahead,port,starboard=port]=lightBanks[p.survey??p.id]||[0,410];
 const t=e.track.nearest(p).t+ahead/e.track.length;
 const a=e.track.at(t,-port),b=e.track.at(t,starboard);
 const bearing=Math.atan2(a.north-b.north,b.east-a.east);
 for(const side of [-1,1])lighthouses.push({id:'light-'+p.id+(side<0?'-port':'-starboard'),
  kind:'lighthouse',siteId:p.id,...(side<0?a:b),bearing,side,r:87});
}
W.registerLighthouses(Object.freeze(lighthouses));
const siteById=id=>marks.get(id);
// Edition 3 uses each site's survey number. Edition 4 moved 21 sites.
// Keep retired pairs out of the navigable graph, but honour signed jobs.
const retired=oldPaths.flatMap(([a,...ends])=>ends.map(b=>{
 const from=feature(a),to=feature(b),id=from.id+'>'+to.id;
 return link(id)||{id,from,to,danger:tiers[to.stage]};
}));
const edition4={
 'harvest-0':1,'fish-2':3,'harvest-2':3,'ruin-4':5,'wreck-6':7,'fish-6':7,'harvest-7':8,
 'wreck-11':10,'harvest-11':10,'fish-12':11,'ruin-12':13,'wreck-14':15,'ruin-16':15,
 'wreck-20':19,'fish-22':21,'harvest-20':21,'ruin-24':23,'fish-24':25,'harvest-26':25,
 'fish-28':27,'wreck-28':27
};
function previousRoute(id,edition=3){
 const sheet=edition===4&&Object.hasOwn(edition4,id)?edition4[id]:siteById(id)?.survey;
 return retired[sheet]||sourceOf(id);
}
// Check the old sequence before inserting a gate. A damaged or forged
// itinerary must not become valid merely because the coastline moved.
function restoredPath(p){
 if(!p||!Array.isArray(p.path)||p.path[0]!=='a'||p.stage!==p.path.length-1)return null;
 const legacy=p.geography!==geography;
 if(legacy&&p.geography!=null&&![3,4].includes(p.geography))return null;
 const path=['a'];
 for(let i=1;i<p.path.length;i++){
  const from=path.at(-1),to=p.path[i],id=from+'>'+to;
  if(legacy){
   if(!retired.some(e=>e.id===id))return null;
   if(i===4)path.push('island-18','island-19','island-20','island-21');
   if(i===7)path.push('island-22','island-23','island-24','island-25');
  }
  path.push(to);
 }
 return path.every((n,i)=>byId(n)?.stage===i&&(!i||link(path[i-1]+'>'+n)))?path:null;
}
// Open sea has no surveyed lane. Take a direct bearing wherever possible.
// Only if land or a headland hides a destination, find the shortest clear
// series of turns. The temporary pilot's course belongs to this order only.
const seaPilots=new WeakMap();
function seaCourse(sea,start,end){
 let pilot=seaPilots.get(sea);
 if(!pilot){
  const rocks=W.obstacles().filter(p=>W.seaBoundary(sea,p).clearance>-(p.r+900));
  const bends=[],banks=sea.polygon.map(q=>world(q.x,q.y));
  const inside=p=>W.seaBoundary(sea,p).clearance>620&&rocks.every(q=>W.dist(q,p)>q.r+560);
  for(const q of rocks)for(let i=0;i<10;i++){
   const a=i*Math.PI/5,d=q.r+900;
   const p={north:q.north+d*Math.cos(a),east:q.east+d*Math.sin(a)};
   if(inside(p))bends.push(p);
  }
  // A course between adjacent bays may need to round a re-entrant corner.
  const centre=world(sea.x,sea.y);
  for(let i=0;i<banks.length;i++){
   const a=sea.edges[(i+banks.length-1)%banks.length],b=sea.edges[i];
   if(a.dx*b.dy>a.dy*b.dx)continue;
   const q=banks[i],p=Fairway.line(q,centre,1450/W.dist(q,centre));
   if(inside(p))bends.push(p);
  }
  const side=(a,b,p)=>(b.north-a.north)*(p.east-a.east)-(b.east-a.east)*(p.north-a.north);
  function clear(a,b){
   const n=b.north-a.north,m=b.east-a.east,d=n*n+m*m||1;
   for(const q of rocks){
    const x=q.north-a.north,y=q.east-a.east,t=clamp((x*n+y*m)/d);
    // When the order starts close to shore, allow a course away from it.
    if(t>0&&t<1&&(x-t*n)**2+(y-t*m)**2<(q.r+555)**2)return false;
   }
   for(let i=0;i<banks.length;i++){
    const c=banks[i],q=banks[(i+1)%banks.length];
    if(side(a,b,c)*side(a,b,q)<0&&side(c,q,a)*side(c,q,b)<0)return false;
   }
   return true;
  }
  pilot={bends,clear};seaPilots.set(sea,pilot);
 }
 const a={north:start.north,east:start.east},b={north:end.north,east:end.east};
 const {bends,clear}=pilot;
 if(clear(a,b))return Fairway.path([a,b]);
 const pts=[a,b,...bends],n=pts.length,cost=Array(n).fill(Infinity),prev=[],done=[];
 const h=pts.map(p=>W.dist(p,b));cost[0]=0;
 for(let k=0;k<n;k++){
  let best=Infinity,j=-1;
  for(let i=0;i<n;i++)if(!done[i]&&cost[i]+h[i]<best){best=cost[i]+h[i];j=i;}
  if(j<0)break;
  if(j===1){
   const points=[];
   for(let i=1;i!=null;i=prev[i])points.push(pts[i]);
   return Fairway.path(points.reverse());
  }
  done[j]=true;
  for(let i=1;i<n;i++)if(!done[i]){
   const d=cost[j]+W.dist(pts[i],pts[j]);
   if(d<cost[i]&&clear(pts[j],pts[i])){cost[i]=d;prev[i]=j;}
  }
 }
 // Very close to shore the ship's own lookout controls the first turn.
 return Fairway.path([a,b]);
}
function forecast(a,b,time=0,course=null){
 const route=[.22,.48,.76].map(t=>{const p=course?course.at(t):point(a,b,t);return W.environment(p.north,p.east,time+t*(course?.length||W.dist(a,b))/74);});
 const peak=route.reduce((w,v)=>v.roughness>w.roughness?v:w);
 return {region:peak.region.name,wind:Math.round(peak.wind),rain:Math.max(...route.map(v=>v.rain)),roughness:peak.roughness,
  weather:peak.roughness>.86?'风暴':route.some(v=>v.rain>.48)?'阵雨':peak.cross>.52?'交叉浪':peak.roughness>.56?'长涌':'晴间多云'};
}
// Preview builds used the same main trail but different optional berths.
// Move only a verified old mooring. The checkpoint still validates its
// crossing, position, paid provisions and trail before applying anything.
function updatePreviewMooring(snapshot){
 const p=snapshot?.data?.passage,s=snapshot?.data?.motion;
 if(p?.chart!==2||p.geography!==5||!Number.isFinite(s?.north)||!Number.isFinite(s.east))return;
 const id=snapshot.port,oldIsland=W.previewMoorings.get(id);
 const place=byId(oldIsland?.to||id);
 if(!place)return;
 if(place.boat){
  const old=[W.previewStops.get(id),oldIsland].find(q=>q&&W.dist(s,q)<place.r);
  if(!old)return;
  if(place.islet){
   if(p.stop!==id||!p.visits?.[id])return;
   snapshot.port=p.stop=place.id;p.visits[place.id]=true;
   p.notice='已停泊'+place.name;
  }
  s.north+=place.north-old.north;s.east+=place.east-old.east;
 }
 p.geography=geography;
}
// Translate a verified old anchorage with its local mooring offset intact.
function previousStop(data,port){
 const edition=data?.passage?.geography;
 const oldStops=edition===4?W.archived:edition===3?W.previous:edition==null?W.former:null;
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
 const p=data.passage;
 if(p.chart===2&&p.geography!==geography){
  const path=restoredPath(p);
  if(path){
   p.path=path;p.stage=path.length-1;
   p.visits??={};
   for(const id of path)if(byId(id).gateway)p.visits[id]=true;
  }
  for(const [id,row] of Object.entries(p.jobs||{})){
   const edition=p.geography===4&&!row.prior?4:3;
   if(previousRoute(id,edition)===sourceOf(id))continue;
   row.prior=true;
   if(edition===4)row.signedChart=4;
  }
  p.geography=geography;
 }
}
const initial=()=>({chart:2,geography,stage:0,path:['a'],leg:null,stop:'',edge:'',notice:'',visits:{a:true},salvage:{},jobs:{},serial:0});
function create({motion,ports,life,journal,voyage,orders,random=Math.random,notify=()=>{}}){
 const state=initial();
 let supplyStop=null;
 life?.provisions?.connect(()=>state.leg);
 if(voyage)voyage.state.managed=true;
 const current=()=>byId(state.path.at(-1));
 const active=()=>link(state.leg?.id);
 const boundary=Boundary.create({active,extent,currents,links});
 if(voyage)voyage.boundary=boundary;
 const opposite=()=>byId(state.leg?.to);
 const goal=()=>state.leg?.returning?current():opposite();
 function progress(){
  if(!state.leg)return 0;
  if(!active().sea)return along(motion.state,current(),goal());
  // A crossing has no centre line. Provisions follow the distance made
  // from shore and are never billed twice after a change of destination.
  const a=W.dist(motion.state,current()),b=W.dist(motion.state,opposite());
  return a/(a+b);
 }
 let plan=null;
 function itinerary(target){
  const e=sourceOf(target?.id)||between(current(),target)||
   (target?.id==='sea-point'||target?.id===current()?.id?openSea():null);
  if(!e)return;
  const p=motion.state;
  if(plan?.e===e&&plan.target===target&&plan.n===p.north&&plan.x===p.east)return plan;
  const route=e.sea?seaCourse(e.sea,p,target):Fairway.excursion(e.track,p,target);
  return plan={e,target,n:p.north,x:p.east,route};
 }
 // Maintain a fixed path for a sailing order. Project the ship back
 // onto it after a manual detour or a fight. Braking still uses the
 // actual distance to the stop and the crew's usual arrival tolerance.
 let pilot=null;
 function pilotLeg(target){
  const e=active();
  if(!target||!e)return;
  if(pilot?.target!==target||pilot.e!==e||pilot.leg!==state.leg||
     e.sea&&pilot.route.nearest(motion.state).gap>1250){
   const route=e.sea?seaCourse(e.sea,motion.state,target):Fairway.excursion(e.track,motion.state,target);
   pilot={e,leg:state.leg,target,route};
  }
  return pilot.route;
 }
 function ahead(target){
  const route=pilotLeg(target),p=motion.state;
  if(!route||W.dist(p,target)<980||!route.length||active().sea&&route.points.length===2)return target;
  const here=route.nearest(p);
  const look=clamp(760+p.speed*14,680,1040);
  return route.at(here.t+look/route.length);
 }
 function remaining(target){
  const p=motion.state,route=target===journal.state.target&&pilotLeg(target);
  if(!route)return itinerary(target)?.route.length??W.dist(p,target);
  if(active().sea&&route.points.length===2)return W.dist(p,target);
  const here=route.nearest(p);
  return Math.max(W.dist(p,target),route.length*(1-here.t)+here.gap);
 }
 const west=()=>state.leg?.returning?!state.leg.back:!!state.leg?.back;
 const title=()=>active()?.sea?.name||titles[state.stage];
 const dockable=()=>goal()?.id==='b'||goal()?.id==='a'?goal().id:current()?.id;
 function depart(port){
  if(current()?.id===port)return;
  supplyStop=null;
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
 // The departure choice closes independently of the room for combat.
 const committed=()=>!!state.leg&&(state.leg.locked||W.dist(motion.state,current())>lockDistance);
 const contractRoute=()=>current()?.id==='a'&&ports.contracts().some(m=>m.status==='active')?links[0]:null;
 function available(){
  if(committed())return [active()];
  const mandatory=contractRoute();
  if(mandatory)return [mandatory];
  return connections.filter(e=>e.from===current()||e.to===current()&&e.from.id===state.path.at(-2));
 }
 const other=e=>e.from===current()?e.to:e.from;
 const next=()=>available().map(other);
 const openSea=()=>available().find(e=>e.sea);
 function waterTarget(p){
  const area=openSea();
  if(!area||!Number.isFinite(p?.north)||!Number.isFinite(p.east))return null;
  const {sea,from,to}=area;
  // Keep the whole hull and the stopping circle inside the chart. The
  // anchorages themselves have explicit targets, even while turning back.
  if(W.seaBoundary(sea,p).clearance<450||
     Math.min(W.dist(from,p),W.dist(to,p))<850||sea.islands.some(q=>W.dist(q,p)<q.r)||
     W.obstacles().some(q=>W.dist(q,p)<q.r+580))return null;
  return {id:'sea-point',kind:'water',name:sea.name+' · 自选水面',north:p.north,east:p.east};
 }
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
  if(active()?.sea&&W.dist(motion.state,current())>360)points.push(current());
  for(const e of options){
   if(e.zone&&!state.leg?.raid)points.push(e.zone);
   if(e.sea)for(const p of e.islands)if(state.stop!==p.id||W.dist(motion.state,p)>=p.r)points.push(p);
   for(const p of e.sites){
    if(!charted(p))continue;
    const needed=ports.expeditions?.pending(p.id);
    if(e===links[0]&&ports.contracts().length&&!needed)continue;
    if(p.kind==='strait'||p.kind==='hunt'||p.id===state.stop&&W.dist(motion.state,p)<p.r)continue;
    if(!e.sea&&!needed&&state.leg&&along(p,current(),other(e))<progress()-.06)continue;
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
  if(p.id==='sea-point')return waterTarget(p)?'':'请在当前开放海域内选择远离岸礁的水面';
  const candidates=choices();
  if(candidates.some(n=>p.id===n.id&&W.dist(p,n)<1))return '';
  if(required()===firstDive)return '先去银鳞浅滩带回任意一件收获，再去银鳞渔场钓鱼。';
  if(required())return '请先完成'+required().name+'的委托，或在日志放弃委托';
  if(p.kind==='strait')return '海峡在前往下一座岛时自动通过';
  if(active()?.sea&&committed())return '先抵达海域另一侧的岛屿，再进入下一段航道';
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
  const returning=active()?.sea&&p.id===current().id&&W.dist(p,current())<1;
  const e=returning?active():p.id==='sea-point'?waterTarget(p)&&openSea():
   available().find(e=>other(e).id===p.id||e.zone===p||e.islands?.some(q=>q.id===p.id&&W.dist(q,p)<1)||stops(e).some(q=>q.id===p.id));
  if(!e)return false;
  if(e!==active()){
   retire();
   supplyStop=null;
   const to=other(e),previous=state.leg;
   state.leg={id:e.id,serial:++state.serial,to:to.id,back:e.to!==to,locked:false,danger:e.danger,seen:[],spawned:0,
    kraken:e.danger>4&&random()<.22,krakenSeen:false};
   life?.provisions?.prepare(state.leg,ports.diners?.()??14,e.rationBasis,previous);
  }
  if(e.sea)state.leg.returning=!!returning;
  // The return passage uses the opposing seasonal wind. The ordinary
  // wind model still turns the yards and handles gusts and head seas.
  motion.state.returnWind=west();
  state.edge='';state.notice='';state.stop='';delete state.saveAt;return true;
 }
 function record(line,kind='navigation',entry=line){state.notice=line;journal.record(entry,kind);notify(line);}
 // Only an actual completed leg can open a delivery. The anchor may take
 // several ticks to fall. Settle once before the anchorage is autosaved.
 function settleSupplies(){
  const place=supplyStop,a=motion.state;
  if(!place||state.leg||current()!==place||!a.anchored||orders?.state?.anchor||
     a.vortex||ports.inBattle()||W.dist(a,place)>=place.r)return;
  supplyStop=null;
  const line=Supplies.award(ports.state,place);
  if(line)record(line,'refit');
 }
 function arrive(n){
  if(active()?.sea&&n===current()){
   // Retiring to the near shore does not push or pop the itinerary.
   // Packs already used are retained, without charging the far shore.
   retire(true);state.leg=null;state.stop='';state.edge='';
   if(!motion.state.anchored)orders?.issue('anchor');
   state.saveAt=n.id;record('返回'+n.name+'锚地');return;
  }
  life?.provisions?.arrive(state.leg);
  const back=west();retire(true);
  if(back)state.path.pop();else state.path.push(n.id);
  state.stage=n.stage;state.leg=null;state.stop='';state.edge='';
  const first=!state.visits[n.id];state.visits[n.id]=true;
  if(n.boat){
   // The island's watch resupplies an arriving expedition once. Other
   // provisions are available from the corresponding trading boat.
   const gains=[];
   if(first)for(const [key,qty,label] of [['ammo',40+10*tiers[n.stage],'炮弹'],['timber',10,'修材'],['water',2,'淡水']]){
    const count=Math.min(life?.cargo?.room(key)??0,qty);
    if(count>0&&life.change(key,count,n.name+'水手站'))gains.push(label+' +'+count);
   }
   const reached=n.stage===stages.length-1?'已横渡群岛，抵达'+n.name:'抵达'+n.name+'锚地';
   const water=openSea();
   const hint=water?' · '+water.sea.name+'可点选水面或驶往'+other(water).name:
    n.feature==='stormgate'?' · 前方为危险航段，请整备弹药':'';
   record(reached+(n.shipyard?' · 岛上有船厂':'')+hint+(gains.length?' · '+gains.join(' '):'')+(ports.endurance?.().low?' · 粮水不足一趟，请向商艇补给':' · 可与商船交易'),'arrival',reached+'。');
   if(!motion.state.anchored)orders?.issue('anchor');
   state.saveAt=n.id;
   if(Supplies.hint(n)){supplyStop=n;settleSupplies();}
  }else record('抵达'+n.name+(n.id==='b'&&ports.contracts().length?' · 到委托所交付':' · 可上岸整备')+
   (ports.endurance?.().low?' · 粮水不足一趟，请到集市补给':''));
 }
 function constrain(a,dt){
  const warning=boundary.constrain(a,dt);
  if(warning&&!state.edge)notify(warning);
  state.edge=warning;
 }
 let approachingHaunt=null;
 function traffic(){
  const e=active(),leg=state.leg;
  if(!voyage?.ambush||e===links[0]&&ports.contracts().length||leg.spawned>=e.enemies)return;
  if(e.zone){
   if(voyage.reserve?.(leg,e.zone))leg.spawned=e.enemies;
   return;
  }
  if(e.sea){
   // Guard separate fishing grounds, leaving the rest of the sea open.
   const mark=e.sites[leg.spawned?2:1];
   const post=Fairway.line(mark,world(e.sea.x,e.sea.y),.17,leg.spawned?900:-900);
   if(voyage.ambush(leg,post,current()))leg.spawned++;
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
  if(supplyStop&&ports.state.phase==='sailing')settleSupplies();
  if(!state.leg&&!a.practice&&W.dist(current(),a)>lockDistance&&W.dist(current(),a)<radius+400){
   // Taking the helm without a target locks the nearest outgoing branch.
   const nearest=available().map(e=>{
    const to=other(e),inBasin=e.sea&&W.seaRadius(e.sea,a)<=1;
    return {to,d:inBasin?0:W.dist(a,point(current(),to,along(a,current(),to)))};
   }).sort((a,b)=>a.d-b.d)[0];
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
  const nearby=leg.locked&&e.sea?.hazards.find(h=>W.dist(a,h)<=h.r+1450);
  if(nearby&&nearby!==approachingHaunt&&!leg.seen.includes(nearby.id)&&!ports.inBattle()){
   record('接近'+nearby.name+' · 骷髅船出没，可绕行');
  }
  approachingHaunt=nearby||null;
  const inside=nearby&&W.dist(a,nearby)<=nearby.r?nearby:null;
  const raised=voyage?.watch?.(dt,leg,e.zone,inside);
  if(raised&&raised===inside)record('驶入'+raised.name+' · 骷髅船破水来袭！');
  // A marked sea is entered at speed. Once inside, don't steer back to
  // its centre after the battle. Keep an island destination intact.
  if(e.zone&&leg.raid&&journal.state.target?.id===e.zone.id){
   journal.state.target=null;
   journal.state.status='已驶入'+e.zone.name;
   journal.state.arrivals=(journal.state.arrivals||0)+1;
  }
  for(const p of e.sites)if(p.kind==='strait'&&!leg.seen.includes(p.id)&&
     (W.dist(a,p)<=p.r||progress()>=along(p,current(),goal()))){
   leg.seen.push(p.id);
   const note=p.id==='gate'&&current().id==='a'&&root.DeckFirstStory&&
    ports.contracts().some(m=>m.id==='fish'&&m.firstSalvage&&m.status==='active');
   record(e.zone?'丧钟海域 · 留意水下暗影':note?'毛子　'+root.DeckFirstStory.text.gate:'通过'+p.name+' · 继续驶向'+goal().name);
  }
  if(ports.inBattle()||a.speed>=.7||a.vortex)return;
  // Let the pilot finish correcting an overshoot before dropping anchor.
  const stop=(e.islands?[...e.sites,...e.islands]:stops(e)).find(p=>p.kind!=='strait'&&W.dist(a,p)<p.r&&
   (!journal.state.target||journal.state.target.id===p.id&&W.dist(a,p)<=360));
  if(stop&&state.stop!==stop.id){
   state.stop=stop.id;leg.locked=true;
   if(stop.islet){
    state.visits[stop.id]=true;
    if(!a.anchored)orders?.issue('anchor');
    state.saveAt=stop.id;
    record('抵达'+stop.name+' · 下锚后可交易，离岛可继续自由航行','arrival','抵达'+stop.name+'。');
   }
   if(stop.kind==='fish'&&!required()&&!a.anchored){
    orders?.issue('anchor');record('抵达'+stop.name+' · 下锚后可在船边钓鱼');
   }
  }
  if(e.sea&&leg.locked&&W.dist(a,current())<=360&&
     (!journal.state.target||journal.state.target.id===current().id))arrive(current());
  else if(goal().boat&&!required()&&W.dist(a,goal())<=360)arrive(goal());
 }
 function siteHere(){
  const site=siteById(state.stop);
  if(site===firstDive&&!charted(site))return null;
  return site&&W.dist(motion.state,site)<site.r?site:null;
 }
 function restore(port){
  supplyStop=null;
  if(state.chart!==2||current()?.id!==port)departLegacy(port);
  if(voyage)voyage.state.managed=true;
 }
 function departLegacy(port){
  Object.assign(state,initial());
  if(port==='b')depart('b');
 }
 return {state,boundary,current,next,choices,waterTarget,firstSalvage,charted,stops,required,remaining,itinerary,ahead,pending,contractRoute,restriction,update,west,title,depart,dockable,commit,active,goal,available,progress,siteHere,restore};
}
const api={create,firstDive,geography,connections,crossings,previousRoute,previousStop,restoredPath,relocate,updatePreviewMooring,between,stages,nodes,sites,links,link,byId,sourceOf,siteById,divable,point,along,currents,project,world,radius,lockDistance,titles,extent,length,forecast,seaCourse,initial,haunted,zone,lighthouses};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckPassage=api;
})(typeof window==='undefined'?globalThis:window);
