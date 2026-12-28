/* One geography source for chart, collision, scenery and environment. */
(function(root){
'use strict';
const ports=[
 {id:'a',name:'晨潮港',north:0,east:0,islandNorth:0,islandEast:-1050,r:720,color:'#e4c790',roof:'#409ca0',subtitle:'背风湾 / 补给与启航'},
 {id:'b',name:'铁湾港',north:7200,east:4300,islandNorth:7200,islandEast:5050,r:470,color:'#b9aba0',roof:'#b8664e',subtitle:'东部商路 / 船厂与远航'}
];
// Positions along and across the two-berth axis, then the safe navigation radius.
// Keep IDs in chart order for existing saves, terrain seeds and landmark names.
const axis=Math.hypot(ports[1].north,ports[1].east),c=ports[1].north/axis,s=ports[1].east/axis;
function lane(x,y){return {north:x*c+y*s,east:x*s-y*c};}
function project(p){return {x:p.north*c+p.east*s,y:p.north*s-p.east*c};}
const shores=[
 ['tails','燕尾岛',-1880,590,340],
 ['shell','贝壳洲',-590,-2230,270],
 ['palms','棕榈岛',80,2430,320],
 ['fangs','双牙岛',2870,-2010,250],
 ['green','绿脊岛',2660,2110,380],
 ['turtle','龟背岛',5000,-1900,270],
 ['moon','月湾岛',5070,1900,310],
 ['wreck','断帆岛',3950,1720,440],
 ['gull','灰鸥岛',8820,2200,290],
 ['watch','望潮岛',8770,-2200,420],
 ['red-rock','赤岩岛',7560,-1730,320],
 ['firs','雾松岛',6330,-2050,360],
 ['anchor','小锚岛',3990,-1640,280],
 ['bell','沉钟岛',1310,-1820,350],
 ['crown','碎冠岛',1400,1950,300],
 ['pipes','风笛岛',6880,2450,370],
 ['black-tower','黑塔岛',7870,1610,450],
 ['return','归鸟岛',-1750,-860,390]
];
const islands=[
 ...ports.map(p=>({id:'island-'+p.id,name:p.name,north:p.islandNorth,east:p.islandEast,r:p.r,port:p.id,color:p.color})),
 ...shores.map(([feature,name,x,y,r],i)=>({id:'island-'+i,name,feature,...lane(x,y),r,color:i%3?'#cebe8b':'#b6aaa0'}))
];
// Reject hidden rocks after moving the shoal chain clear of the four passages.
const reefs=[],anchorage={x:6150,y:1120};
for(let i=0;i<42;i++){
 const q={id:'chain-'+i,north:-2300+i*300,east:(i%3===0?-3100:i%3===1?2700:5900)+Math.sin(i*1.7)*400,r:30+(i%5)*9};
 const {x,y}=project(q);
 const across=x>0&&x<8400&&Math.abs(y)<1850?Math.sign(y)*(1950+i%4*110):y;
 if(across!==y)Object.assign(q,lane(x,across));
 // Preserve an approach from the open sea between Moon Bay and the pipes.
 if(across>anchorage.y&&Math.abs(x-anchorage.x)<q.r+320+(across-anchorage.y)*.18)continue;
 if(islands.some(p=>Math.hypot(p.north-q.north,p.east-q.east)<p.r+q.r+180))continue;
 if(ports.some(p=>Math.hypot(p.north-q.north,p.east-q.east)<800))continue;
 reefs.push(q);
}
const targets={fish:{id:'fishing',name:'银鳞渔场',...lane(2050,1150),r:650},pirate:{id:'pirates',name:'黑帆锚地',...lane(anchorage.x,anchorage.y),r:850}};
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)},dist=(a,b)=>Math.hypot(a.north-b.north,a.east-b.east);
const regions=[{id:'bay',name:'背风港湾',sea:0,color:'#427d7e'},{id:'swell',name:'群岛长涌',sea:1,color:'#275c72'},{id:'cross',name:'东部交叉浪',sea:3,color:'#4f7b87'},{id:'storm',name:'北境风暴',sea:2,color:'#514963'},{id:'squall',name:'西部阵飑',sea:4,color:'#536778'}];
function environment(north,east,time=0){
 const p={north,east},storm=Math.max(smooth((north-5500)/3500),.84*smooth(1-dist(p,targets.pirate)/1400)),cross=smooth((east-1500)/3000),squall=smooth((-east-1300)/2800),bay=Math.max(...ports.map(q=>1-smooth((dist(p,q)-450)/1250)));
 let shelter=0,shoal=0;for(const i of islands){const d=dist(p,i),near=1-smooth((d-i.r)/700);shoal=Math.max(shoal,near*.2);if(north>i.north&&east>i.east)shelter=Math.max(shelter,near*.55);}
 const pulse=.5+.5*Math.sin(time*.06+north*.0004+east*.0007),roughness=clamp((.38+.57*storm+.2*cross+.25*squall*pulse+shoal)*(1-.92*bay)*(1-shelter));
 const region=bay>.5?regions[0]:storm>.6?regions[3]:squall>.5?regions[4]:cross>.5?regions[2]:regions[1];
 return {region,roughness,cross:cross*(1-bay),rain:clamp(storm*.65+squall*pulse)*(1-bay*.8),wind:12+12*storm+7*squall*pulse-5*bay,source:225+cross*25-squall*35,shelter,shoal};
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
const api={lane,project,ports,islands,reefs,targets,regions,environment,obstacles,dist,landSeed,terrain,terrainBearing,coast,ground,harborRadius,inHarbor};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckWorld=api;
})(typeof window==='undefined'?globalThis:window);
