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
 {id:'b',name:'铁湾港',stage:1,...iron,islandNorth:iron.north,islandEast:iron.east+750,r:470,color:'#b9aba0',roof:'#b8664e',subtitle:'东部商路 / 船厂与远航'}
];
// Preserve terrain seeds and trading IDs across geography revisions.
const landmarks=['tails 燕尾岛','shell 贝壳洲','palms 棕榈岛','fangs 双牙岛','green 绿脊岛','turtle 龟背岛','moon 月湾岛','wreck 断帆岛','gull 灰鸥岛','watch 望潮岛','red-rock 赤岩岛','firs 雾松岛','anchor 小锚岛','bell 沉钟岛','crown 碎冠岛','pipes 风笛岛','black-tower 黑塔岛','return 归鸟岛']
 .map((entry,i)=>{const [feature,name]=entry.split(' ');return {id:'island-'+i,feature,name};});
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
const shores=formerShores.map(([stage,i,,,r],n)=>[stage,i,...positions[n],r]);
const roadsteads=shores.map(([stage,i,x,y])=>({...landmarks[i],stage,...lane(x,y),boat:true,r:850}));
const waypoints=[...ports,...roadsteads];
// Set the shore back from the fairway on the open side of its anchorage.
const shoreAngles={4:-40,7:-30,1:-55,0:75,5:-45,11:-5,3:10,9:-25,12:-10};
function shore(i,x,y,r){
 const a=(shoreAngles[i]||0)*Math.PI/180,d=r+1250;
 return lane(x+d*Math.sin(a),y+(Math.sign(y)||1)*d*Math.cos(a));
}
const islands=[
 ...ports.map(p=>({id:'island-'+p.id,name:p.name,north:p.islandNorth,east:p.islandEast,r:p.r,port:p.id,color:p.color})),
 ...shores.map(([,i,x,y,r])=>({...landmarks[i],...shore(i,x,y,r),r,color:i%3?'#cebe8b':'#b6aaa0'}))
];
const reefs=[];
for(const [x,y] of [[4850,11200],[16900,-15100],[32300,15700],[42700,-16500],[49900,15700],[69000,-16300],[82400,13400],[95000,-12900]]){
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
 [2,0,0.48],
 [6,5,0.72],
 [0,10,0.29],
 [0,11,0.36],
 [5,12,0.47],
 [10,3,0.54],
 [12,9,0.66],
 [12,15,0.54],
 [15,16,0.49],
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
 let bay=0;for(const q of waypoints)bay=Math.max(bay,1-smooth((dist(p,q)-450)/(q.boat?690:1250)));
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
function obstacles(){return [...islands,...reefs]}
// Visual shore stays within the conservative navigation envelope. The same outline
// drives the chart, ground mesh and planting heights; no camera-dependent geometry.
function landSeed(i){return i.port?(i.port==='a'?2:5):Number(i.id.slice(7))+11;}
const terrainTypes=['ridge','cay','grove','twin','ridge','peak','crescent','twin','cay','peak','ridge','grove','cay','crescent','twin','ridge','peak','grove'];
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
const api={previous,shoals,firstTrack,former,routeScale,chartPoint,landmarks,lane,project,ports,waypoints,roadsteads,islands,reefs,targets,regions,environment,obstacles,dist,landSeed,terrain,terrainBearing,coast,ground,harborRadius,inHarbor};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckWorld=api;
})(typeof window==='undefined'?globalThis:window);
