/* One geography source for chart, collision, scenery and environment. */
(function(root){
'use strict';
const ports=[
 {id:'a',name:'晨潮港',north:0,east:0,islandNorth:0,islandEast:-1050,r:720,color:'#e4c790',roof:'#409ca0',subtitle:'背风湾 / 补给与启航'},
 {id:'b',name:'铁湾港',north:7200,east:4300,islandNorth:7200,islandEast:5050,r:470,color:'#b9aba0',roof:'#b8664e',subtitle:'东部商路 / 船厂与远航'}
];
const rows=[[-1700,-2400,340],[-2400,1400,270],[1300,-2100,320],[2300,1600,250],[3600,-700,380],[4300,3000,270],[5400,1600,310],[6300,-2300,440],[8600,1900,290],[9700,4800,420],[8100,7100,320],[4800,6500,360],[1600,4900,280],[-1500,5200,350],[3100,-4200,300],[7800,-4600,370],[10800,-900,450],[-3600,-4200,390]];
const names=['燕尾岛','贝壳洲','棕榈岛','双牙岛','绿脊岛','龟背岛','月湾岛','断帆岛','灰鸥岛','望潮岛','赤岩岛','雾松岛','小锚岛','沉钟岛','碎冠岛','风笛岛','黑塔岛','归鸟岛'];
const islands=[...ports.map(p=>({id:'island-'+p.id,name:p.name,north:p.islandNorth,east:p.islandEast,r:p.r,port:p.id,color:p.color})),...rows.map(([north,east,r],i)=>({id:'island-'+i,name:names[i],north,east,r,color:i%3?'#cebe8b':'#b6aaa0'}))];
const reefs=[];for(let i=0;i<42;i++){const north=-2300+i*300,east=(i%3===0?-3100:i%3===1?2700:5900)+Math.sin(i*1.7)*400;const r=30+(i%5)*9;if(!islands.some(p=>Math.hypot(north-p.north,east-p.east)<p.r+400)&&!ports.some(p=>Math.hypot(north-p.north,east-p.east)<800))reefs.push({id:'chain-'+i,north,east,r});}
// Align the fishing ground and the anchorage with the two outbound forks.
const axis=Math.hypot(ports[1].north,ports[1].east),c=ports[1].north/axis,s=ports[1].east/axis;
function lane(x,y){return {north:x*c+y*s,east:x*s-y*c};}
function project(p){return {x:p.north*c+p.east*s,y:p.north*s-p.east*c};}
// Leave the four passages clear of the bow's full turning envelope.
for(const [i,x,y] of [[3,2870,-2010],[5,5000,-1900],[6,5310,1910]])Object.assign(islands[i+2],lane(x,y));
for(const q of reefs){
 const {x,y}=project(q);
 if(x>0&&x<8400&&Math.abs(y)<1850)Object.assign(q,lane(x,Math.sign(y)*(1950+Number(q.id.slice(6))%4*110)));
}
const targets={fish:{id:'fishing',name:'银鳞渔场',...lane(2050,1150),r:650},pirate:{id:'pirates',name:'黑帆锚地',...lane(6150,1120),r:850}};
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
function coast(i,a){
 const s=landSeed(i);
 if(i.port)return .94+.035*Math.sin(a*3+s)+.025*Math.cos(a*5+s*.3)-.035*Math.max(0,Math.cos(a-1.2))**6;
 const kind=s%5,bay=Math.pow(Math.max(0,Math.cos(a-s*.7)),8);
 return .77+.13*Math.sin(a*2+s)+.055*Math.cos(a*5+s*.4)-bay*(kind===0?.30:.12);
}
function ground(i,x,z){
 const s=landSeed(i),a=Math.atan2(z,x),k=Math.hypot(x,z)/(i.r*coast(i,a));
 if(k>=1)return -72-(k-1)*260;
 if(i.port){const hill=90*smooth((-z-215)/110)*(1-smooth((k-.72)/.28));if(k<.78)return 1.5+hill;return 1.5-73.5*smooth((k-.78)/.22)+hill;}
 const kind=s%5,base=-61+23*(1-smooth((k-.65)/.35));
 const u=x/i.r,v=z/i.r,dx=u-.19*Math.cos(s),dz=v-.19*Math.sin(s);
 const ridge=Math.exp(-(dx*dx*2.8+dz*dz*5.5))*i.r*(kind===1?.28:kind===2?.61:.43);
 const fold=1+.24*Math.sin(u*8+s)*Math.cos(v*6-s*.4);
 return base+ridge*fold*(1-smooth((k-.48)/.36));
}
const harborRadius=1500,inHarbor=p=>ports.some(q=>dist(p,q)<=harborRadius);
const api={lane,project,ports,islands,reefs,targets,regions,environment,obstacles,dist,landSeed,coast,ground,harborRadius,inHarbor};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckWorld=api;
})(typeof window==='undefined'?globalThis:window);
