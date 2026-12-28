/* Content and deterministic rules for daily cards and the catch journal. */
(function(root){
'use strict';
const plans=[
 {id:'rations',name:'热饭暖心',art:'feast',who:2,text:'船长，给大家加一餐吧。锅底那层脆的，今晚也归值夜的！',effect:'每 4 名用餐船员共用 1 份熟食 · 饥饿 −25'},
 {id:'rest',name:'轮班休整',art:'rest',who:13,text:'船长，后班有三双靴子在打晃。让我重排一更，别叫人栽下海。',effect:'全员疲劳 −20'},
 {id:'care',name:'清洁巡诊',art:'care',who:3,text:'船长，舱里咳一声，隔壁能应三声。先晒铺盖，我挨个听听肺音。',effect:'今日生病概率降低 55%'},
 {id:'stores',name:'补给交换',art:'trade',who:12,text:'船长，三箱货，换十二桶水、四份鲜鱼。账我算了两遍，点头就成。',effect:'货物 −3 · 淡水 +12 · 鲜食 +4',changes:{cargo:-3,water:12,raw:4}},
 {id:'maintenance',name:'整备甲板',art:'water',who:8,text:'船长，板缝夹盐，钉帽也翘了。拨四份修材，我带人刨平刷净。',effect:'修材 −4 · 清洁度 +25',changes:{timber:-4}},
 {id:'festival',name:'举杯鼓劲',art:'feast',who:14,text:'船长，开两瓶酒吧！白糖那只馋鸥要是来抢，我就敬它一瓢海水。',effect:'酒 −2 · 生活士气 +5',changes:{rum:-2,morale:5}}
];
const rows=[
 ['一杯归乡酒',14,'船长，白糖都知道往巢里飞。开两瓶酒，敬咱们回家那天吧！',{rum:-2,morale:6},{morale:-1},'feast','敬黑旗底下这伙有家可回的贼！','行，先欠着我这一杯。'],
 ['渔网破洞',14,'船长，网眼大得能漏过我脑袋！给点料，我拿八条鱼回来抵。',{timber:-3,raw:8},{},'fish','收网喽，白糖只许叼一条！','那我先把破洞扎上。'],
 ['客船换水',12,'船长，客船开价十四桶水，换咱们三箱货。封蜡我验过了。',{cargo:-3,water:14},{},'trade','十四桶，一桶不少。','合上账本，叫他们另找买家。'],
 ['甲板小宴',2,'船长，借我一瓶酒八份熟食，今晚拿甲板当我码头那张大桌！',{food:-8,rum:-1,morale:8},{},'feast','空桶倒扣当凳子，开席喽！','行，肉先腌着，馋死那群海鸥。'],
 ['守夜津贴',13,'船长，夜更那班多顶了两轮。匀两箱货给他们，照船规分。',{cargo:-2,morale:5},{morale:-2},'rest','我挨个点名，谁也不许代领。','那我替他们多站一更。'],
 ['晒制鱼干',2,'船长，六份鱼，再借两桶水洗盐。我能让它们多陪咱们走几个港。',{raw:-6,water:-2,food:8},{},'fish','风干鱼入袋，谁偷嚼谁洗锅。','那就趁鲜，今晚下锅。'],
 ['以酒换粮',12,'船长，三瓶酒换十二份干粮。对面那帮水手比咱们还馋酒。',{rum:-3,food:12},{},'trade','酒封没破，粮袋也足秤。','酒归酒柜，钥匙我收着。'],
 ['修缮吊床',8,'船长，吊床撑木一捏就掉渣。给我五份料，省得半夜听人砸地板。',{timber:-5,morale:7},{},'rest','榫头咬紧了，今晚翻身随意。','先把裂的卸下来，别摔了人。'],
 ['节水日',13,'船长，今儿收紧水勺，能省八桶。有人骂就叫他来骂我。',{water:8,morale:-5},{},'water','从我的水壶开始量。','照旧发水，我去查桶箍。'],
 ['减餐储粮',2,'船长，我把汤勺换小一号，能多攒六份口粮。就怕大伙儿瞪我。',{food:6,morale:-5},{},'feast','嫌少的来找我，我陪他一起饿。','大勺留下！吃饱才扛得动炮。'],
 ['救起漂流者',11,'船长，浪缝里有只筏子！有人拿破衫打信号。咱们放根绳吧！',{food:-4,water:-6,cargo:5,morale:2},{morale:-3},'water','抓稳了！他们还带了几箱谢礼。','……那件衬衫还在挥。'],
 ['弃货取材',8,'船长，四只货箱，顺纹拆，能出十份好料。别让人拿斧头劈。',{cargo:-4,timber:10},{},'trade','钉子拔净了，木头一根没裂。','好，我给箱盖重新钉牢。'],
 ['炮弹交易',12,'船长，六份木料换十六发炮子。弹径我量过，咱们的炮吃得下。',{timber:-6,ammo:16},{},'trade','十六发入库，铁鸥别伸手。','划掉这笔，修船料不动。'],
 ['医务储备',3,'船长，两箱货能换四瓶烈酒。伤口可等不到咱们靠港。',{cargo:-2,rum:4},{},'care','我给瓶口扎白布，谁也别喝错。','好，剩下的只给伤员用。'],
 ['淡水洗浴',14,'船长，我都快腌成鱼干啦！拨十桶淡水，叫大伙儿冲冲盐吧？',{water:-10,morale:8},{},'water','水桶接好！白糖你排末尾！','那就等天上那桶水翻下来吧。'],
 ['丰收献厨',2,'船长，五份鱼一桶水，我拿昔日码头招牌菜跟你赌一枚铜子！',{raw:-5,water:-1,food:7},{},'fish','舀汤的排队，鱼脸那块肉归我。','铜子先揣着，鱼我看好。'],
 ['旧帆拆线',12,'船长，三箱旧帆拆成线，对面肯拿五份干粮五桶水来换。',{cargo:-3,food:5,water:5},{},'trade','线扎成捆了，水粮都已过数。','旧帆封好，补洞还能用。'],
 ['港湾传闻',14,'船长，那老渔夫嘴比蚌还紧。借瓶酒，我问问鱼都躲哪儿了。',{rum:-1,raw:4},{},'fish','哈，才半瓶就招了！还送四条鱼。','白糖，走，咱俩自己找鱼！'],
 ['夜班争执',13,'船长，夜更的两个人又为换班吵翻了。给点酒菜，我叫他们坐下说。',{rum:-1,food:-3,morale:6},{morale:-3},'rest','两人碰了杯，下一更还搭档。','那我把班表摊开，照规矩来。'],
 ['木匠练手',8,'船长，拨五份料，试试我这把缺角刨子。做四件能卖上价的小玩意。',{timber:-5,cargo:4},{},'trade','四条小木鲸，一片毛刺都没有。','料不动，我捡边角练。'],
 ['储水桶改造',8,'船长，拆两只货箱，添两份木料，咱们就能向老天讨十二桶水。',{cargo:-2,timber:-2,water:12},{},'water','桶缝咬住了，雨水一滴没漏。','那我留着图样，等下回雨。'],
 ['鲜鱼换酒',14,'船长，人家拿四瓶酒换八尾鱼！说好啦，空瓶留给我装小贝壳。',{raw:-8,rum:4},{},'fish','酒到手！白糖，别啄瓶塞！','鱼送米娅，白糖跟我走。'],
 ['打捞旧木',1,'船长，听这浮木撞船的响，多瓷实！给弟兄们四份吃的，我带人捞。',{food:-4,timber:9},{},'trade','敲过了，没空心，足足九份好料！','行，捞钩收回来。'],
 ['火药商请求',12,'船长，那商人要十二发弹，肯出六箱货。扣掉这笔，咱们还打得起吗？',{ammo:-12,cargo:6},{},'trade','六箱封条都齐，放他走吧。','库门落锁，一发不卖。'],
 ['讲故事之夜',5,'船长，给我一瓶酒几块饼，我讲讲灯塔里那声多出来的钟响。',{food:-4,rum:-1,morale:7},{},'rest','先说好，听到第八声可别回头。','我先写下来，免得忘了那一拍。'],
 ['清洁奖励',3,'船长，拿一箱货做彩头，再给三桶水。谁把舱底刷得最净，谁领。',{cargo:-1,water:-3,morale:5},{},'care','今夜我巡舱，总算闻不到霉味了。','我去翻翻铺盖，先找最潮的地方。'],
 ['口粮换修材',12,'船长，六份热食换十份修材。工船上的人闻着米娅的锅就走不动了。',{food:-6,timber:10},{},'trade','十份料，干燥无蛀，收了。','这顿肉还归咱们碗里。'],
 ['节庆礼物',0,'船长，从渡口到这儿，我记得每盏灯。分五箱货吧，叫大伙儿也留个念想。',{cargo:-5,morale:10},{},'feast','我照名册分，没让人落空。','那我把这段航路画给他们。'],
 ['最后一轮酒',3,'船长，把今晚那轮酒拨给医务舱吧。少喝一口，伤员能少熬一夜。',{rum:3,morale:-4},{},'care','三瓶封好。我的杯子里盛茶就成。','照常发酒，我再想想办法。'],
 ['丰盛早餐',2,'船长，明早用四份鱼两桶水，给守夜的来锅滚汤。香得能把死人叫醒！',{raw:-4,water:-2,morale:6},{},'feast','头碗留给交更的，谁也别插队！','那就让饼干再当一天船长。']
];
const events=rows.map(([name,who,text,yes,no,art,yesLine,noLine],i)=>({id:'event-'+String(i+1).padStart(2,'0'),name,who,text,yes,no,art,yesLine,noLine}));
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
function canPay(stock,e,capacities=root.DeckLife?.capacities){return Object.entries(e).every(([k,n])=>k==='morale'||Number.isFinite(stock[k])&&Number.isFinite(n)&&stock[k]+n>=0&&stock[k]+n<=(capacities?.[k]??Infinity))}
function canApply(life,e){
 const {morale,...changes}=e;
 return canPay(life.state.stock,e,life.capacities)&&(!life.cargo||life.cargo.can(changes));
}
function apply(life,needs,e,why){
 if(!canPay(life.state.stock,e,life.capacities))return false;
 const {morale,...changes}=e;
 if(life.cargo){if(!life.cargo.exchange(changes,why))return false;}
 else for(const [k,n] of Object.entries(changes))life.change(k,n,why);
 if(morale)needs.forEach(v=>v.spirit=Math.max(-40,Math.min(40,(v.spirit||0)+morale)));
 return true;
}
function roll(random=Math.random){const d=species[Math.min(29,Math.floor(random()*30))],size=random();return {id:d.id,kg:+(d.minKg+(d.maxKg-d.minKg)*size).toFixed(2),cm:+(d.minCm+(d.maxCm-d.minCm)*size).toFixed(1)}}
function record(book,catchData,day){const old=book[catchData.id],first=!old,weight=first||catchData.kg>old.maxKg,length=first||catchData.cm>old.maxCm;const v=old||{count:0,maxKg:0,maxCm:0,minKg:Infinity,minCm:Infinity,records:[]};v.count++;v.maxKg=Math.max(v.maxKg,catchData.kg);v.maxCm=Math.max(v.maxCm,catchData.cm);v.minKg=Math.min(v.minKg,catchData.kg);v.minCm=Math.min(v.minCm,catchData.cm);v.last={...catchData,day};if(weight||length)v.records.push({...catchData,day,weight,length});book[catchData.id]=v;return {first,weight,length}}
function cleanBook(raw){const out={};for(const d of species){const v=raw?.[d.id];if(!v||!Number.isSafeInteger(v.count)||v.count<1||!Array.isArray(v.records))continue;const valid=n=>Number.isFinite(n)&&n>0; if(![v.maxKg,v.maxCm,v.minKg,v.minCm].every(valid))continue;if(v.minKg<d.minKg-.011||v.maxKg>d.maxKg+.011||v.minCm<d.minCm-.11||v.maxCm>d.maxCm+.11||v.minKg>v.maxKg||v.minCm>v.maxCm)continue;out[d.id]={count:v.count,maxKg:v.maxKg,maxCm:v.maxCm,minKg:v.minKg,minCm:v.minCm,records:v.records.filter(r=>valid(r.kg)&&valid(r.cm)&&Number.isInteger(r.day)).map(r=>({kg:r.kg,cm:r.cm,day:r.day,weight:!!r.weight,length:!!r.length}))}}return out}
const api={plans,events,species,effects,shuffled,canPay,canApply,apply,roll,record,cleanBook};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckAdventure=api;
})(typeof window==='undefined'?globalThis:window);
