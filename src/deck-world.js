/* One geography source for chart, collision, scenery and environment. */
(function(root){
'use strict';
// Only world geography scales. Hulls, quay offsets and interaction radii are local.
const routeScale=5;
const axis=Math.hypot(7200,4300),c=7200/axis,s=4300/axis;
function lane(x,y){return {north:x*c+y*s,east:x*s-y*c};}
function project(p){return {x:p.north*c+p.east*s,y:p.north*s-p.east*c};}
const chartPoint=(x,y)=>lane(x*routeScale,y*routeScale);
// Leave room for a westbound turn and both half-sail harbour approaches.
const Fairway=root.DeckFairway||(typeof require==='function'&&require('./deck-fairway.js'));
const iron=lane(14700,7100);
const ports=[
 {id:'a',name:'晨潮港',stage:0,north:0,east:0,islandNorth:0,islandEast:-1050,r:720,color:'#e4c790',roof:'#409ca0',subtitle:'背风湾 / 补给与启航'},
 {id:'b',name:'铁湾港',stage:1,...iron,islandNorth:iron.north,islandEast:iron.east+750,r:470,color:'#b9aba0',roof:'#b8664e',subtitle:'东部商路 / 集市与远航'}
];
// Preserve terrain seeds and trading IDs across geography revisions.
const features=['tails 燕尾岛','shell 贝壳洲','palms 棕榈岛','fangs 双牙岛','green 绿脊岛','turtle 龟背岛','moon 月湾岛','wreck 断帆岛','gull 灰鸥岛','watch 望潮岛','red-rock 赤岩岛','firs 雾松岛','anchor 小锚岛','bell 沉钟岛','crown 碎冠岛','pipes 风笛岛','black-tower 黑塔岛','return 拉夫坦路-传说中的大秘宝',
 'confluence 合潮岛','whitesail 白帆屿','dawntide 东汐岛','channel 引潮岛',
 'fourwinds 汇风岛','cloudgate 云门岛','dusk 暮岬岛','stormgate 风暴角']
 .map((entry,i)=>{const [feature,name]=entry.split(' ');return {id:'island-'+i,feature,name};});
// The original eighteen landmarks have bespoke crew dialogue. Gate
// islands announce their onward passage in the arrival log instead.
const landmarks=features.slice(0,18);
// Stage, terrain seed, safe anchorage in chart axes, shore radius.
// The trading boat and navigation target share this point, never the island centre.
const formerShores=[
 [1,4,11150,-5120,380],
 [2,13,23700,10100,380], [2,7,25700,1260,440], [2,8,21100,-9420,290],
 [3,2,32900,8040,360], [3,1,35100,-1760,300], [3,6,31700,-10400,360],
 [4,0,43400,5160,460], [4,5,41100,-6280,420],
 [5,10,52600,10000,410], [5,11,51500,610,370], [5,12,53100,-9440,330],
 [6,3,63500,7260,410], [6,9,61600,-1270,420], [6,15,63800,-10500,330],
 [7,14,73200,5390,450], [7,16,74600,-5170,450],
 [8,17,85600,0,510]
];
// The former anchorage centres are retained for departure saves and
// the established provision tiers. A quay and its island move together.
const former=new Map([['a',lane(0,0)],['b',lane(14300,6000)],...formerShores.map(([,i,x,y])=>[landmarks[i].id,lane(x,y)])]);
const previousIsles=[
 [13000,-6450],
 [25800,12660],[27200,1490],[25200,-12250],
 [37500,10240],[39000,-2370],[37800,-13420],
 [51000,6480],[49500,-7430],
 [63000,12950],[62800,1090],[63400,-12530],
 [76000,9160],[75100,-1720],[76600,-13800],
 [89000,6800],[89400,-6730],
 [102000,0]
];
const previous=new Map(formerShores.map(([,i],n)=>[landmarks[i].id,lane(...previousIsles[n])]));
const positions=[
 [11740,-5940],
 [24380,10880],
 [26660,-440],
 [24220,-11640],
 [33900,11660],
 [39960,-3450],
 [38680,-14200],
 [47460,7980],
 [47760,-6400],
 [60380,15300],
 [60300,3040],
 [61920,-10640],
 [72220,10040],
 [70820,-1880],
 [72640,-12940],
 [84820,6170],
 [84200,-5300],
 [95680,-520]
];
// Edition 4 remains the reference for departure saves. Insert two broad
// basins without renumbering a trader or changing the original coast seeds.
const archived=new Map(formerShores.map(([,i],n)=>[landmarks[i].id,lane(...positions[n])]));
// The chart, the lookout and the rudder all use the very same coastline.
// Each vertex is surveyed relative to the centre, in chart coordinates.
// Edges turn anticlockwise around an interior point, including the bays.
function basin(id,name,x,y,vertices){
 const polygon=vertices.map(([dx,dy])=>({x:x+dx*seaWidth,y:y+dy}));
 const edges=polygon.map((p,i)=>{
  const q=polygon[(i+1)%polygon.length],dx=q.x-p.x,dy=q.y-p.y;
  const length=Math.hypot(dx,dy);
  return {x:p.x,y:p.y,dx,dy,length,inv:1/(length*length)};
 });
 const rx=seaWidth*Math.max(...vertices.map(v=>Math.abs(v[0]))),ry=Math.max(...vertices.map(v=>Math.abs(v[1])));
 return {id,name,x,y,rx,ry,span:seaWidth,polygon,edges,islands:[]};
}
// Lengthen the entire archipelago on the east-west axis. Scale only
// geographical offsets, keeping hulls, local landing and encounter radii.
const seaWidth=1.18,firstExtra=Math.round(50400*(seaWidth-1));
const bothExtra=firstExtra+Math.round(54400*(seaWidth-1));
const basinShift=[9200+firstExtra/2,21600+(firstExtra+bothExtra)/2];
const seas=[
 basin('azure','澄蓝海',81200+basinShift[0],-300,[
  [-27200,-3600],[-24700,-10200],[-18000,-13500],[-14600,-21500],
  [-6100,-23200],[-1700,-20500],[6200,-23900],[15900,-21800],
  [20600,-15700],[20400,-11500],[26000,-8300],[27200,2100],
  [23400,10500],[17400,13100],[14300,20100],[7100,22500],
  [-800,20000],[-8800,24000],[-16800,20900],[-18900,15200],
  [-24200,14100],[-27000,6500]
 ]),
 basin('twilight','暮光海',195400+basinShift[1],-1000,[
  [-29100,2300],[-27000,-7300],[-21000,-14700],[-20800,-19400],
  [-12000,-23700],[-5900,-21800],[5100,-26100],[16300,-24600],
  [18500,-19400],[24000,-17900],[28800,-9000],[29000,1000],
  [25300,5700],[26100,13700],[19200,20500],[11800,20800],
  [3800,25600],[-6800,24600],[-11000,19500],[-16600,21000],
  [-24100,15600],[-24000,10700]
 ])
];
// Find the coast in a direction without approximating a bay as an ellipse.
function seaRadius(sea,p){
 const {x,y}=project(p),a=x-sea.x,b=y-sea.y;
 if(Math.abs(a)+Math.abs(b)<1e-7)return 0;
 for(const {x,y,dx,dy} of sea.edges){
  const u=x-sea.x,v=y-sea.y;
  if(u*b-v*a>=-1e-6&&(u+dx)*b-(v+dy)*a<=1e-6)
   return (a*dy-b*dx)/(u*dy-v*dx);
 }
 return Infinity;
}
function seaProfile(sea,t){
 return 1/seaRadius(sea,lane(sea.x+Math.cos(t)*sea.rx,sea.y+Math.sin(t)*sea.ry));
}
// Physical clearance is the shortest distance to a segment or a vertex.
// A radial push would slide a ship sideways into a narrow bay.
function seaBoundary(sea,p){
 const {x,y}=project(p);
 let best=Infinity,nx=0,ny=0,nearest;
 for(const edge of sea.edges){
  const a=x-edge.x,b=y-edge.y;
  const f=Math.max(0,Math.min(1,(a*edge.dx+b*edge.dy)*edge.inv));
  const u=a-edge.dx*f,v=b-edge.dy*f,d=u*u+v*v;
  if(d<best){best=d;nx=u;ny=v;nearest=edge;}
 }
 const d=Math.sqrt(best);
 if(d<1e-7)return {clearance:0,...lane(-nearest.dy/nearest.length,nearest.dx/nearest.length)};
 const clearance=seaRadius(sea,p)<=1?d:-d;
 return {clearance,...lane(nx/clearance,ny/clearance)};
}
// Island ids survive resurveying the two basins. Moor on the side facing
// open water, including the two off-centre islands in the interior.
const coves=[
 [
  [26,'cedar','云杉屿',-16600,11000,510,'firs'],
  [27,'whale','白鲸岛',-5700,-14700,710,'gull'],
  [28,'crescent','月牙洲',2700,3650,660,'moon'],
  [30,'vine','青藤岛',16250,-11300,610,'palms']
 ],[
  [31,'ember','余烬屿',-16300,-12600,440,'red-rock'],
  [32,'star','孤星岛',-14500,11800,550,'pipes'],
  [34,'amethyst','紫晶屿',-3900,-3450,700,'crown'],
  [35,'thunder','雷鸣岛',10800,-16500,760,'anchor'],
  [37,'surf','逐浪岛',13800,11500,540,'watch']
 ]
];
// A danger circle is water, never an extra leg, route target or obstacle.
// Its centre and radius are shared by the chart, lookout and ship spawner.
const haunts=[
 [['knell','雾钟暗涌',-13200,-5450,3650],['shroud','白雾浅湾',12900,9600,4150]],
 [['echo','回声暗涌',1800,13700,4050],['ash','灰烬漩流',13700,-6200,3900]]
];
function anchorage(sea,dx,dy,r){
 const off=1-(r+1020)/Math.hypot(dx,dy);
 return lane(sea.x+dx*off,sea.y+dy*off);
}
const islets=[],innerShores=[];
seas.forEach((sea,k)=>{
 sea.hazards=haunts[k].map(([tag,name,dx,dy,r])=>{
  const x=sea.x+dx*sea.span,y=sea.y+dy;
  return {id:'haunt-'+tag,name,x,y,r,...lane(x,y)};
 });
 for(const [number,feature,name,localX,dy,r,market] of coves[k]){
  const dx=localX*sea.span;
  const id='island-'+number;
  const identity={id,name,feature,seaId:sea.id,islet:true};
  const anchor={...identity,kind:'islet',boat:true,stage:k?12:5,market,r:850,...anchorage(sea,dx,dy,r)};
  sea.islands.push(anchor);islets.push(anchor);
  innerShores.push({...identity,...lane(sea.x+dx,sea.y+dy),r,color:k?'#bd9ab8':'#8ac890'});
 }
});
// Local preview saves can still be moored at an earlier position. Only
// the three retired berths redirect to another island in the same sea.
const previewMoorings=new Map([
 [26,-18700,9100,510],[27,-11500,-15200,710],[28,-4100,14900,390],
 [29,9700,-16200,550,30],[30,16600,7500,610],
 [31,-19300,-9400,440],[32,-13500,12300,550],[33,-7700,-15300,580,31],
 [34,-2600,17300,430],[35,9300,-18500,760],[36,11400,13000,520,37],[37,20400,6700,410]
].map(([id,dx,dy,r,to=id])=>{
 const i=id<31?0:1,sea=seas[i];
 return ['island-'+id,{...anchorage({x:sea.x-basinShift[i],y:sea.y},dx,dy,r),to:'island-'+to}];
}));
const gates=[
 [4,18,44300,-90,400], [5,19,56000,-1280,380],
 [6,20,106400,1000,410], [7,21,114200,300,360],
 [11,22,160000,-700,420], [12,23,168200,250,360],
 [13,24,222600,-2250,440], [14,25,230800,-980,470]
];
const previewShores=formerShores.map(([stage,i,,,r],n)=>{
 const inserted=stage>6?2:stage>3?1:0,[x,y]=positions[n];
 return [stage+4*inserted,i,x+[0,78000,158000][inserted],y,r];
}).concat(gates);
const previewStops=new Map(previewShores.map(([,i,x,y])=>[features[i].id,lane(x,y)]));
for(const [k,sea] of seas.entries())for(const [id,,,dx,dy,r] of coves[k]){
 previewStops.set('island-'+id,anchorage({x:sea.x-basinShift[k],y:sea.y},dx,dy,r));
}
// The tutorial quays stay fixed. The short transfer runs have more
// headroom than the long sweeps with several stops, so space the islands
// individually rather than stretching every bend and harbour by a factor.
const eastings=[
 11740,26580,26660,26100,36900,41650,41020,
 ...[139960,140260,153880,153800,154420,167470,165970,167740].map(x=>x+firstExtra),
 ...[267920,268500,281480].map(x=>x+bothExtra),
 48600,seas[0].x-25200*seaWidth,seas[0].x+25200*seaWidth,127500+firstExtra,
 178450+firstExtra,seas[1].x-27200*seaWidth,seas[1].x+27200*seaWidth,255900+bothExtra
];
const shores=previewShores.map(([stage,id,,y,r],i)=>[stage,id,eastings[i],y,r]);
const roadsteads=shores.map(([stage,i,x,y])=>({...features[i],gateway:i>=18,stage,shipyard:stage>=2,...lane(x,y),boat:true,r:850}));
const waypoints=[...ports,...roadsteads];
// Set the shore back from the fairway on the open side of its anchorage.
const shoreAngles={4:-40,7:-30,1:-55,0:75,5:-45,11:-5,3:10,9:-25,12:-10,18:147,19:-12,20:20,21:-24,22:138,23:-9,24:3,25:-156};
function shore(i,x,y,r){
 const a=(shoreAngles[i]||0)*Math.PI/180,d=r+1250;
 return lane(x+d*Math.sin(a),y+(Math.sign(y)||1)*d*Math.cos(a));
}
const islands=[
 ...ports.map(p=>({id:'island-'+p.id,name:p.name,north:p.islandNorth,east:p.islandEast,r:p.r,port:p.id,color:p.color})),
 ...shores.map(([,i,x,y,r])=>({...features[i],gateway:i>=18,...shore(i,x,y,r),r,color:i%3?'#cebe8b':'#b6aaa0'})),
 ...innerShores
];
const anchorages=[...waypoints,...islets];
// Workboats and floating slips sit just outside the sand, on the side
// facing the anchorage. Local +z points out to sea. The view, the pilot
// and hull contact all use these same moorings, even before a first visit.
function waterfront(i){
 const p=anchorages.find(q=>q.id===i.id);
 // At the five inside bends, moor along the sheltered shoulder to
 // preserve a full ship's turning circle on the surveyed centreline.
 const offset={wreck:-20,moon:-15,tails:15,firs:15,fangs:20}[i.feature]||0;
 const angle=Math.atan2(p.north-i.north,p.east-i.east)+offset*Math.PI/180;
 const c=Math.cos(angle),s=Math.sin(angle),front=i.r+(p.islet?132:162);
 const boats=p.shipyard?
  [[-310,-58,-.16,.96],[-110,-64,.18,.90],[-202,78,.11,1.08]]:
  [[-119,-73,-.17,1.04],[98,-76,.13,.99],[-95,77,.15,.93],[118,73,-.12,1.02]];
 const yard=p.shipyard?{x:196,z:0}:null,centre=yard?-206:0;
 // Slide the pier towards the yard so the commission pennant and the
 // striped awning behind it have separate silhouettes on arrival.
 const marketX=centre+(yard?32:0);
 const board=p.islet?null:{x:marketX+147,z:9};
 // Overlapping pairs cover both rows and the planks between them.
 // A separate circle per launch leaves a narrow gap across the pier.
 const footprints=[-1,1].map(k=>[centre+k*(yard?92:105),0,154]);
 if(yard)for(const x of [-81,81])footprints.push([yard.x+x,yard.z,154]);
 const floats=footprints.map(([x,z,r],index)=>({
  id:'float-'+p.id+'-'+index,kind:'float',port:p.id,r,
  north:i.north+x*c+(front+z)*s,east:i.east-x*s+(front+z)*c
 }));
 return {id:p.id,angle,front,boats,marketX,board,yard,floats};
}
const waterfronts=islands.filter(i=>!i.port).map(waterfront);
const reefs=[];
for(const [x,y] of [[4850,11200],[17700,-15100],[34400,15700],[46400,-16500],[142400+firstExtra,15700],[163300+firstExtra,-16300],[265500+bothExtra,13400],[280800+bothExtra,-12900]]){
 for(let i=0;i<3;i++){
  const id=reefs.length;
  reefs.push({id:'chain-'+id,...lane(x+i*320,y+Math.sin(id*1.7)*480),r:30+(id%5)*9});
 }
}
// Inside bends are marked by real rocks, shared by the lookout, the
// collision model and the chart. Each one interrupts a direct bearing.
const station=id=>waypoints.find(q=>q.id===(typeof id==='number'?'island-'+id:id));
const shoals=[
 ["a","b",0.61],
 ["b",7,0.32],
 [4,8,0.29],
 [7,2,0.54],
 [7,1,0.25],
 [8,6,0.73],
 [21,0,0.48],
 [6,18,0.72],
 [0,10,0.29],
 [0,11,0.36],
 [5,12,0.47],
 [10,3,0.54],
 [12,9,0.66],
 [12,15,0.54],
 [15,22,0.49],
 [14,17,0.35]
].map(([from,to,t],i)=>({id:'bend-'+i,...Fairway.line(station(from),station(to),t),r:61+9*(i%5)}));
reefs.push(...shoals);
const firstTrack=Fairway.chart(ports[0],ports[1],[-1690,340]);
const targets={
 fish:{id:'fishing',kind:'fish',name:'银鳞渔场',...firstTrack.at(.5,620),r:650},
 gate:{id:'gate',kind:'strait',name:'双灯海峡',...firstTrack.at(.846),r:1000},
 pirate:{id:'pirates',kind:'hunt',name:'黑帆锚地',...firstTrack.at(.735,-880),r:850}
};
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)},dist=(a,b)=>Math.hypot(a.north-b.north,a.east-b.east);
const regions=[{id:'bay',name:'背风港湾',sea:0,color:'#427d7e'},{id:'swell',name:'群岛长涌',sea:1,color:'#275c72'},{id:'cross',name:'东部交叉浪',sea:3,color:'#4f7b87'},{id:'storm',name:'北境风暴',sea:2,color:'#514963'},{id:'squall',name:'西部阵飑',sea:4,color:'#536778'},
 {id:'jade',name:'翡翠浅滩',sea:0,color:'#2e9c98'},
 {id:'race',name:'双礁潮口',sea:3,color:'#366390'},
 {id:'shower',name:'绿脊雨带',sea:4,color:'#495978'},
 {id:'silver',name:'银鳞暖流',sea:1,color:'#467f90'}];
function environment(north,east,time=0){
 const p={north,east},{x,y}=project(p),ocean=smooth((x-14800)/16200);
 const storm=ocean*smooth((Math.sin(x*.00033-y*.00016)-.3)/.69);
 const cross=ocean*smooth((Math.cos(x*.00061+y*.00022)+.35)/1.15);
 const squall=ocean*smooth((Math.cos(x*.00025+y*.0004)-.36)/.62);
 let bay=0;for(const q of anchorages)bay=Math.max(bay,1-smooth((dist(p,q)-450)/(q.boat?690:1250)));
 let shelter=0,shoal=0;for(const i of islands){const d=dist(p,i),near=1-smooth((d-i.r)/700);shoal=Math.max(shoal,near*.2);if(north>i.north&&east>i.east)shelter=Math.max(shelter,near*.55);}
 // The outward passage crosses shallow water, a tidal race and a short
 // rain front before the fishery. Blend by distance, including on return.
 const channel=1-smooth((Math.abs(y)-12000)/3500);
 const band=(a,b,fade)=>channel*smooth((x-a)/fade)*smooth((b-x)/fade);
 const jade=band(830,2730,460),race=band(2210,4600,830);
 const shower=band(3970,6700,870),silver=band(6520,10300,690);
 const pulse=.5+.5*Math.sin(time*.06+north*.0004+east*.0007);
 const swell=.38+.57*storm+.2*cross+.25*squall*pulse+shoal;
 const roughness=clamp((swell-.24*jade+.28*race+(.32+.13*pulse)*shower-.19*silver)*(1-.92*bay)*(1-shelter));
 const region=bay>.5?regions[0]:storm>.6?regions[3]:squall>.5?regions[4]:cross>.5?regions[2]:
  jade>.35?regions[5]:race>.35?regions[6]:shower>.3?regions[7]:silver>.35?regions[8]:regions[1];
 return {region,roughness,cross:clamp(cross+.84*race+.36*shower)*(1-bay),
  rain:clamp(storm*.65+squall*pulse+shower*(.67+.3*pulse))*(1-bay*.8),
  wind:12+12*storm+7*squall*pulse+4*race+shower*(6+3*pulse),
  source:225+cross*25-squall*35+race*15-shower*17,shelter,shoal,jade,silver};
}
// The navigation survey is loaded after the terrain. Register the fixed
// tower foundations once so the watch, hull solver and patrols agree even
// before a particular strait has been drawn or a route selected.
let lights=[];
function registerLighthouses(list){lights=list;}
function obstacles(near){
 const list=[...islands,...reefs];
 for(const {floats}of waterfronts){
  const p=floats[0];
  if(!near||Math.abs(near.north-p.north)<3500&&Math.abs(near.east-p.east)<3500)list.push(...floats);
 }
 for(const q of lights)if(!near||Math.abs(near.north-q.north)<2800&&Math.abs(near.east-q.east)<2800)list.push(q);
 return list;
}
// Visual shore stays within the conservative navigation envelope. The same outline
// drives the chart, ground mesh and planting heights; no camera-dependent geometry.
function landSeed(i){return i.port?(i.port==='a'?2:5):Number(i.id.slice(7))+11;}
const terrainTypes=['ridge','cay','grove','twin','ridge','peak','crescent','twin','cay','peak','ridge','grove','cay','crescent','twin','ridge','peak','grove','twin','cay','crescent','ridge','peak','grove','crescent','twin',
 'grove','ridge','crescent','cay','twin','ridge','cay','twin','crescent','peak','grove','ridge'];
const terrain=i=>i.port?(i.port==='a'?'lagoon':'citadel'):terrainTypes[Number(i.id.slice(7))]||'ridge';
function terrainBearing(i){
 if(terrain(i)==='twin')return i.feature==='wreck'?-.21:i.feature==='fangs'?.25:-.35;
 if(terrain(i)==='crescent')return -.38;
 return landSeed(i)*.83;
}
function coast(i,a){
 const s=landSeed(i),{sin,cos,pow,max,min}=Math;
 const inlet=(dir,n)=>pow(max(0,cos(a-dir)),n);
 if(i.port==='a')return .928+.033*sin(a*3+s)+.028*cos(a*6)-.27*inlet(1.54,12)
    -.108*inlet(2.35,31)-.085*inlet(2.87,24)-.076*inlet(.91,27);
 if(i.port==='b')return .91+.032*cos(a*4)+.026*sin(a*7)-.172*inlet(1.6,13)
    -.089*inlet(.97,24)-.084*inlet(2.33,24)-.07*inlet(-.6,17);
 const kind=terrain(i),dir=s*.73;
 if(kind==='crescent'){
  const turn=i.feature==='moon'?1.27:2.02;
  return min(.982,max(.14,.872+.068*cos(a*3+s)+.032*sin(a*8)-.729*inlet(turn,6)));
 }
 if(i.feature==='tails')return min(.978,.83+.119*cos(2*a)+.036*sin(7*a)-.4*inlet(1.76,14));
 const cut=kind==='twin'?.23:kind==='cay'?.18:.10;
 return min(.984,.805+.11*sin(a*2+s)+.081*cos(a*3+s*.4)+.038*sin(a*7-s)+.015*cos(12*a+s)-cut*inlet(dir,9));
}
function ground(i,x,z){
 const s=landSeed(i),a=Math.atan2(z,x),k=Math.hypot(x,z)/(i.r*coast(i,a));
 if(k>=1)return -72-(k-1)*280;
 const {sin,cos,exp}=Math,u=x/i.r,v=z/i.r;
 const peak=(x,z,w,d)=>exp(-(((u-x)/w)**2+((v-z)/d)**2));
 if(i.port){
  // Level foundations at the waterfront, ridges behind the playable streets.
  const east=i.port==='b';
  const hills=east?305*peak(-.15,-.69,.35,.28)+168*peak(.47,-.54,.27,.3):
    159*peak(-.33,-.53,.28,.25)+112*peak(.28,-.57,.34,.23);
  const hillside=smooth((-z-(east?220:248))/(east?59:86));
  const shore=smooth((k-(east?.8:.765))/(east?.2:.235));
  return 1.5-73.5*shore+hills*hillside*(1-shore)*(1+.13*sin(19*u+s)*cos(13*v));
 }
 const kind=terrain(i),b=terrainBearing(i),U=u*cos(b)+v*sin(b),V=v*cos(b)-u*sin(b);
 const up=(x,z,w,d)=>exp(-(((U-x)/w)**2+((V-z)/d)**2));
 let ridge;
 if(kind==='cay')ridge=.098*up(-.2,.12,.44,.41)+.163*up(.31,-.2,.26,.23);
 else if(kind==='twin')ridge=.42*up(-.27,.05,.18,.21)+.39*up(.28,-.02,.19,.22);
 else if(i.feature==='turtle')ridge=.46*up(0,-.09,.54,.49);
 else if(kind==='peak')ridge=.62*up(.02,.02,.36,.38)+.29*up(-.27,.25,.29,.25);
 else if(kind==='grove')ridge=.24*up(.06,.02,.59,.55);
 else if(kind==='crescent')ridge=.29*up(-.21,-.24,.4,.34)+.23*up(.38,-.1,.3,.28);
 else ridge=.43*up(-.14,.1,.48,.27)+.24*up(.26,-.1,.34,.28);
 const fold=1+.155*sin(u*17+s)*cos(v*15-s*.4)+.06*cos(u*29+v*11);
 const base=-72+31*(1-smooth((k-.67)/.33));
 return base+i.r*ridge*fold*(1-smooth((k-.53)/.34));
}
const harborRadius=1500,inHarbor=p=>ports.some(q=>dist(p,q)<=harborRadius);
const api={waterfronts,seas,seaProfile,seaRadius,seaBoundary,islets,anchorages,previewMoorings,previewStops,archived,previous,shoals,firstTrack,former,routeScale,chartPoint,landmarks,lane,project,ports,waypoints,roadsteads,islands,reefs,targets,regions,environment,obstacles,registerLighthouses,dist,landSeed,terrain,terrainBearing,coast,ground,harborRadius,inHarbor};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckWorld=api;
})(typeof window==='undefined'?globalThis:window);
