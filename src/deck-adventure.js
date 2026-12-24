/* Content and deterministic rules for daily cards and the catch journal. */
(function(root){
'use strict';
const plans=[
 {id:'rations',name:'热饭暖心',art:'feast',text:'今天给全员加餐。',effect:'加工食物 −14 · 饥饿 −25'},
 {id:'rest',name:'轮班休整',art:'rest',text:'调换值班，让疲惫的人歇一歇。',effect:'全员疲劳 −20'},
 {id:'care',name:'清洁巡诊',art:'care',text:'优先卫生和病情巡查。',effect:'今日生病概率降低 55%'},
 {id:'stores',name:'补给交换',art:'trade',text:'拿出一批货物，换取航行补给。',effect:'货物 −3 · 淡水 +12 · 鲜食 +4',changes:{cargo:-3,water:12,raw:4}},
 {id:'maintenance',name:'整备甲板',art:'water',text:'用木料整修清洁工位。',effect:'修材 −4 · 清洁度 +25',changes:{timber:-4}},
 {id:'festival',name:'举杯鼓劲',art:'feast',text:'举杯庆祝又一个航行日。',effect:'酒 −2 · 生活士气 +5',changes:{rum:-2,morale:5}}
];
const rows=[
 ['一杯归乡酒','老水手想举杯祝愿平安返航。',{rum:-2,morale:6},{morale:-1},'feast'],
 ['渔网破洞','渔网需要补线，修好后能换回一篮鲜鱼。',{timber:-3,raw:8},{},'fish'],
 ['客船换水','擦肩而过的客船愿意用淡水换货。',{cargo:-3,water:14},{},'trade'],
 ['甲板小宴','厨师提议用库存办一场甲板聚餐。',{food:-8,rum:-1,morale:8},{},'feast'],
 ['守夜津贴','夜班水手想领取一份额外物资。',{cargo:-2,morale:5},{morale:-2},'rest'],
 ['晒制鱼干','厨师请求用淡水处理鲜鱼，晒成耐存食物。',{raw:-6,water:-2,food:8},{},'fish'],
 ['以酒换粮','商船愿意交换他们多余的口粮。',{rum:-3,food:12},{},'trade'],
 ['修缮吊床','木匠想用木料给大家修整休息区。',{timber:-5,morale:7},{},'rest'],
 ['节水日','水手长建议限量用水，大家会有些不快。',{water:8,morale:-5},{},'water'],
 ['减餐储粮','是否缩减今天的口粮，把食物留给长航程？',{food:6,morale:-5},{},'feast'],
 ['救起漂流者','一艘小筏需要食物和水，他们愿以货物答谢。',{food:-4,water:-6,cargo:5,morale:2},{morale:-3},'water'],
 ['弃货取材','拆开一批货箱，可以取出可用木料。',{cargo:-4,timber:10},{},'trade'],
 ['炮弹交易','补给船愿意拿炮弹交换木料。',{timber:-6,ammo:16},{},'trade'],
 ['医务储备','船医提议把两箱货交换为消毒用酒。',{cargo:-2,rum:4},{},'care'],
 ['淡水洗浴','用一部分淡水让大家洗净盐渍。',{water:-10,morale:8},{},'water'],
 ['丰收献厨','把刚得的鲜鱼分给厨师，准备一顿热饭。',{raw:-5,water:-1,food:7},{},'fish'],
 ['旧帆拆线','拆售一批备用织物，换回少量补给。',{cargo:-3,food:5,water:5},{},'trade'],
 ['港湾传闻','用一瓶酒请过路渔夫指点渔场，获赠鲜鱼。',{rum:-1,raw:4},{},'fish'],
 ['夜班争执','拿出酒和食物调解两班水手的争执。',{rum:-1,food:-3,morale:6},{morale:-3},'rest'],
 ['木匠练手','批准木匠练习制作精巧货品。',{timber:-5,cargo:4},{},'trade'],
 ['储水桶改造','拆一批货箱改装储水，收集雨水。',{cargo:-2,timber:-2,water:12},{},'water'],
 ['鲜鱼换酒','渔船愿用好酒换取我们的鲜鱼。',{raw:-8,rum:4},{},'fish'],
 ['打捞旧木','额外配餐鼓励水手打捞一片浮木。',{food:-4,timber:9},{},'trade'],
 ['火药商请求','一位商人求购炮弹，并以货物结算。',{ammo:-12,cargo:6},{},'trade'],
 ['讲故事之夜','发些饮食，让老水手给大家讲航海故事。',{food:-4,rum:-1,morale:7},{},'rest'],
 ['清洁奖励','用一份货物作为全船大扫除的奖励。',{cargo:-1,water:-3,morale:5},{},'care'],
 ['口粮换修材','路过工船愿拿木料换取热食。',{food:-6,timber:10},{},'trade'],
 ['节庆礼物','把一批货品分给全船，纪念这段航程。',{cargo:-5,morale:10},{},'feast'],
 ['最后一轮酒','是否收回配酒，补入医务储备？',{rum:3,morale:-4},{},'care'],
 ['丰盛早餐','动用鲜食与淡水，给今天一个好开头。',{raw:-4,water:-2,morale:6},{},'feast']
];
const events=rows.map(([name,text,yes,no,art],i)=>({id:'event-'+String(i+1).padStart(2,'0'),name,text,yes,no,art}));
const speciesRows=[
 ['银鳞沙丁','fish',.08,.35,12,25,'#a8dce6','银色小鱼，常成群追逐浮漂。'],
 ['蓝背鲭鱼','fish',.3,1.5,25,48,'#4e99bc','蓝背带条纹，挣扎时横向疾游。'],
 ['金线竹荚','fish',.2,1.1,20,42,'#d1be6f','体侧一道金线，在日光下格外显眼。'],
 ['赤尾鲷','fish',.8,4,30,65,'#e68c81','红尾扇动，爱藏在船影边缘。'],
 ['岩斑石鲈','fish',1,7,35,90,'#a99a72','粗壮的礁区居民，提竿时沉甸甸。'],
 ['月纹鲳','fish',.4,2.5,20,48,'#bfc9de','圆扁的身形像一轮银月。'],
 ['长吻针鱼','long',.2,1.8,35,95,'#6fc4ba','细长如箭，常突然冲向水面。'],
 ['蓝鳍金枪','fish',3,28,60,145,'#4c86bc','有力的蓝鳍，能把鱼线拉得笔直。'],
 ['银剑旗鱼','long',5,45,90,230,'#719ed0','长吻与高背鳍，值得全船喝彩。'],
 ['斑点河豚','round',.2,2,18,40,'#d5b16f','鼓起身子，船员会提醒小心处理。'],
 ['红须羊鱼','fish',.15,.9,16,36,'#d88c79','两缕下须像老水手的胡子。'],
 ['青翼飞鱼','wing',.1,.8,18,38,'#85cadb','长胸鳍展开，好像一双小翅膀。'],
 ['紫纹海鳗','long',.6,5,55,140,'#a58ebd','身体盘曲，离水仍会扭动。'],
 ['翠背隆头','fish',.3,2.8,24,58,'#70b99c','绿蓝交错的鳞片映着海色。'],
 ['星点鳐','round',2,18,50,150,'#9797b9','宽大的双翼覆着点点星斑。'],
 ['小锤头鲨','fish',2,16,65,160,'#819cac','横阔的头部辨识度很高。'],
 ['海蓝龙虾','crab',.3,3,20,52,'#679aba','双螯张开，围观水手会后退一步。'],
 ['红壳海蟹','crab',.15,1.8,10,32,'#d77d59','举起大螯，好像也在指挥甲板。'],
 ['白环章鱼','octopus',.3,4,25,90,'#c6a9d0','腕足收拢又展开，小心别被吸住。'],
 ['玻璃鱿鱼','long',.15,2,20,65,'#b9d7cd','细长的身体闪着半透明的光。'],
 ['金冠海马','long',.01,.12,8,22,'#e1bc60','小小的金色身影，藏在漂浮海草间。'],
 ['蓝星海星','star',.05,.5,8,30,'#6ea9d0','五条腕足舒展如星。'],
 ['珍珠贝','shell',.1,1.6,8,28,'#e2c6c1','贝壳内侧泛起珍珠般的光。'],
 ['螺旋海螺','shell',.2,2.4,12,38,'#ccaa88','螺旋壳上有细密的潮汐纹路。'],
 ['琥珀漂瓶','bottle',.2,1.2,18,32,'#b8ad65','密封瓶漂过远海，可回收为货物。'],
 ['旧船长靴','boot',.3,2,22,38,'#886b55','沉重的旧靴，会引来善意的哄笑。'],
 ['漂流木箱','box',2,12,25,65,'#b18754','湿漉漉的木箱，里面还有可用物料。'],
 ['铜纹罗盘','relic',.1,.8,8,18,'#d7b56d','沾满海水的旧罗盘，收藏价值胜过重量。'],
 ['珊瑚枝','coral',.1,1.5,12,40,'#e49a93','脱落的珊瑚枝，被洋流带到船边。'],
 ['沉银宝匣','treasure',1,8,15,45,'#e7c565','银光从匣缝透出，船员忍不住围上来。']
];
const species=speciesRows.map(([name,shape,minKg,maxKg,minCm,maxCm,color,text],i)=>({id:'catch-'+String(i+1).padStart(2,'0'),name,shape,minKg,maxKg,minCm,maxCm,color,text,kind:i<24?'fish':i===25?'junk':i===26?'salvage':i===29?'treasure':'relic',reward:i<24?{raw:2}:i===25?{timber:1}:i===26?{timber:4}:i===29?{cargo:5}:{cargo:2}}));
const names={raw:'鲜食',food:'熟食',water:'淡水',rum:'酒',cargo:'货物',timber:'修材',ammo:'炮弹',morale:'生活士气'};
function effects(e){return Object.entries(e).map(([k,n])=>names[k]+' '+(n>0?'+':'')+n).join(' · ')||'维持现状'}
function shuffled(list,random=Math.random){const out=[...list];for(let i=out.length-1;i>0;i--){const j=Math.min(i,Math.floor(random()*(i+1)));[out[i],out[j]]=[out[j],out[i]]}return out}
function canPay(stock,e){return Object.entries(e).every(([k,n])=>k==='morale'||Number.isFinite(stock[k])&&stock[k]+n>=0)}
function apply(life,needs,e,why){if(!canPay(life.state.stock,e))return false;for(const [k,n] of Object.entries(e)){if(k==='morale')needs.forEach(v=>v.spirit=Math.max(-40,Math.min(40,(v.spirit||0)+n)));else life.change(k,n,why)}return true}
function roll(random=Math.random){const d=species[Math.min(29,Math.floor(random()*30))],size=random();return {id:d.id,kg:+(d.minKg+(d.maxKg-d.minKg)*size).toFixed(2),cm:+(d.minCm+(d.maxCm-d.minCm)*size).toFixed(1)}}
function record(book,catchData,day){const old=book[catchData.id],first=!old,weight=first||catchData.kg>old.maxKg,length=first||catchData.cm>old.maxCm;const v=old||{count:0,maxKg:0,maxCm:0,minKg:Infinity,minCm:Infinity,records:[]};v.count++;v.maxKg=Math.max(v.maxKg,catchData.kg);v.maxCm=Math.max(v.maxCm,catchData.cm);v.minKg=Math.min(v.minKg,catchData.kg);v.minCm=Math.min(v.minCm,catchData.cm);v.last={...catchData,day};if(weight||length)v.records.push({...catchData,day,weight,length});book[catchData.id]=v;return {first,weight,length}}
function cleanBook(raw){const out={};for(const d of species){const v=raw?.[d.id];if(!v||!Number.isSafeInteger(v.count)||v.count<1||!Array.isArray(v.records))continue;const valid=n=>Number.isFinite(n)&&n>0; if(![v.maxKg,v.maxCm,v.minKg,v.minCm].every(valid))continue;if(v.minKg<d.minKg-.011||v.maxKg>d.maxKg+.011||v.minCm<d.minCm-.11||v.maxCm>d.maxCm+.11||v.minKg>v.maxKg||v.minCm>v.maxCm)continue;out[d.id]={count:v.count,maxKg:v.maxKg,maxCm:v.maxCm,minKg:v.minKg,minCm:v.minCm,records:v.records.filter(r=>valid(r.kg)&&valid(r.cm)&&Number.isInteger(r.day)).map(r=>({kg:r.kg,cm:r.cm,day:r.day,weight:!!r.weight,length:!!r.length}))}}return out}
const api={plans,events,species,effects,shuffled,canPay,apply,roll,record,cleanBook};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckAdventure=api;
})(typeof window==='undefined'?globalThis:window);
