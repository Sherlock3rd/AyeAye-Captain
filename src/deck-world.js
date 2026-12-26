/* One geography source for chart, collision, scenery and environment. */
(function(root){
'use strict';
const ports=[
 {id:'a',name:'晨潮港',north:0,east:0,islandNorth:0,islandEast:-650,r:370,color:'#e4c790',roof:'#409ca0',subtitle:'背风湾 / 补给与启航'},
 {id:'b',name:'铁湾港',north:7200,east:4300,islandNorth:7200,islandEast:5050,r:400,color:'#b9aba0',roof:'#b8664e',subtitle:'东部商路 / 船厂与远航'}
];
const rows=[[-1700,-2400,340],[-2400,1400,270],[1300,-2100,320],[2300,1600,250],[3600,-700,380],[4300,3000,270],[5400,1600,310],[6300,-2300,440],[8600,1900,290],[9700,4800,420],[8100,7100,320],[4800,6500,360],[1600,4900,280],[-1500,5200,350],[3100,-4200,300],[7800,-4600,370],[10800,-900,450],[-3600,-4200,390]];
const names=['燕尾岛','贝壳洲','棕榈岛','双牙岛','绿脊岛','龟背岛','月湾岛','断帆岛','灰鸥岛','望潮岛','赤岩岛','雾松岛','小锚岛','沉钟岛','碎冠岛','风笛岛','黑塔岛','归鸟岛'];
const islands=[...ports.map(p=>({id:'island-'+p.id,name:p.name,north:p.islandNorth,east:p.islandEast,r:p.r,port:p.id,color:p.color})),...rows.map(([north,east,r],i)=>({id:'island-'+i,name:names[i],north,east,r,color:i%3?'#cebe8b':'#b6aaa0'}))];
const reefs=[];for(let i=0;i<42;i++){const north=-2300+i*300,east=(i%3===0?-3100:i%3===1?2700:5900)+Math.sin(i*1.7)*400;const r=30+(i%5)*9;if(!islands.some(p=>Math.hypot(north-p.north,east-p.east)<p.r+400)&&!ports.some(p=>Math.hypot(north-p.north,east-p.east)<800))reefs.push({id:'chain-'+i,north,east,r});}
const targets={fish:{id:'fishing',name:'银鳞渔场',north:2000,east:-800,r:700},pirate:{id:'pirates',name:'黑帆锚地',north:9200,east:-2600,r:1000}};
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)},dist=(a,b)=>Math.hypot(a.north-b.north,a.east-b.east);
const regions=[{id:'bay',name:'背风港湾',sea:0,color:'#427d7e'},{id:'swell',name:'群岛长涌',sea:1,color:'#275c72'},{id:'cross',name:'东部交叉浪',sea:3,color:'#4f7b87'},{id:'storm',name:'北境风暴',sea:2,color:'#514963'},{id:'squall',name:'西部阵飑',sea:4,color:'#536778'}];
function environment(north,east,time=0){
 const p={north,east},storm=smooth((north-5500)/3500),cross=smooth((east-1500)/3000),squall=smooth((-east-1300)/2800),bay=Math.max(...ports.map(q=>1-smooth((dist(p,q)-450)/1250)));
 let shelter=0,shoal=0;for(const i of islands){const d=dist(p,i),near=1-smooth((d-i.r)/700);shoal=Math.max(shoal,near*.2);if(north>i.north&&east>i.east)shelter=Math.max(shelter,near*.55);}
 const pulse=.5+.5*Math.sin(time*.06+north*.0004+east*.0007),roughness=clamp((.38+.57*storm+.2*cross+.25*squall*pulse+shoal)*(1-.92*bay)*(1-shelter));
 const region=bay>.5?regions[0]:storm>.6?regions[3]:squall>.5?regions[4]:cross>.5?regions[2]:regions[1];
 return {region,roughness,cross:cross*(1-bay),rain:clamp(storm*.65+squall*pulse)*(1-bay*.8),wind:12+12*storm+7*squall*pulse-5*bay,source:225+cross*25-squall*35,shelter,shoal};
}
function obstacles(){return [...islands,...reefs]}
const api={ports,islands,reefs,targets,regions,environment,obstacles,dist};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckWorld=api;
})(typeof window==='undefined'?globalThis:window);
