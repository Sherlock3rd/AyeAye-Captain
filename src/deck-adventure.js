/* Content and deterministic rules for daily cards and the catch journal. */
(function(root){
'use strict';
const plans=[
 {id:'rations',name:'热饭暖心',art:'feast',who:2,text:'船长，锅里还有余粮，我给大伙儿加一顿热饭，成不成？',effect:'加工食物 −14 · 饥饿 −25'},
 {id:'rest',name:'轮班休整',art:'rest',who:13,text:'船长，弟兄们眼皮都打架了。我重新排排班，让乏的人歇口气？',effect:'全员疲劳 −20'},
 {id:'care',name:'清洁巡诊',art:'care',who:3,text:'船长，舱里潮气重，我带人把铺位擦洗一遍，再挨个巡诊。',effect:'今日生病概率降低 55%'},
 {id:'stores',name:'补给交换',art:'trade',who:12,text:'船长，库里的货压着也是压着，换点淡水和鲜鱼回来吧？',effect:'货物 −3 · 淡水 +12 · 鲜食 +4',changes:{cargo:-3,water:12,raw:4}},
 {id:'maintenance',name:'整备甲板',art:'water',who:8,text:'船长，甲板有几块板子松了，给我些木料，我带人整一整。',effect:'修材 −4 · 清洁度 +25',changes:{timber:-4}},
 {id:'festival',name:'举杯鼓劲',art:'feast',who:14,text:'船长，航了这些天，让大家伙儿举一杯吧！',effect:'酒 −2 · 生活士气 +5',changes:{rum:-2,morale:5}}
];
const rows=[
 ['一杯归乡酒',14,'船长，我想敬大伙一杯，祝咱们平平安安回家。',{rum:-2,morale:6},{morale:-1},'feast','好！这杯敬 nemesis，敬船长！','……也是，酒得省着点。'],
 ['渔网破洞',14,'船长，渔网破了个洞，给我点修材，我补好了换筐鲜鱼。',{timber:-3,raw:8},{},'fish','补好了！明早就有鲜鱼下锅。','那我把网先晾着。'],
 ['客船换水',12,'船长，旁边那条客船想拿淡水换咱们的货，划算。',{cargo:-3,water:14},{},'trade','成交，水已经抬上来了。','我回他们一声，不做这买卖。'],
 ['甲板小宴',2,'船长，今儿天气好，让我在甲板上摆一桌吧？',{food:-8,rum:-1,morale:8},{},'feast','得嘞！我这就去张罗。','那我把熟食留着，省点。'],
 ['守夜津贴',13,'船长，夜班的人熬得辛苦，想从库里领点东西当津贴。',{cargo:-2,morale:5},{morale:-2},'rest','我替夜班的谢过船长。','我去跟他们说，再撑一撑。'],
 ['晒制鱼干',2,'船长，鲜鱼放不住，给我点水，我把它晒成鱼干。',{raw:-6,water:-2,food:8},{},'fish','晒上两天，能存好久。','那得赶紧把鲜鱼吃了。'],
 ['以酒换粮',12,'船长，商船酒多粮少，咱们拿酒换口粮，不亏。',{rum:-3,food:12},{},'trade','换回来了，全是好口粮。','那我去回了他们。'],
 ['修缮吊床',8,'船长，有几张吊床的绳子朽了，给我些木料，我修一修。',{timber:-5,morale:7},{},'rest','今晚弟兄们能睡个安稳觉。','先凑合着用吧。'],
 ['节水日',13,'船长，水仓见底了，今天定个节水日吧，大伙儿会有些怨言。',{water:8,morale:-5},{},'water','我挨个去说，今天都省着用。','那我去想想别的法子。'],
 ['减餐储粮',2,'船长，熟食不多，要不今天每人少吃一口，给后面的路留着？',{food:6,morale:-5},{},'feast','那我盛饭时手紧着点。','那还是让大家吃饱。'],
 ['救起漂流者',11,'船长，前方漂来一只小筏，上头有人招手！',{food:-4,water:-6,cargo:5,morale:2},{morale:-3},'water','他们愿意拿货物答谢，我这就去接。','……明白，我把望远镜挪开。'],
 ['弃货取材',8,'船长，那批货箱拆了能出不少好木料，给我些货吧。',{cargo:-4,timber:10},{},'trade','我这就去拆，钉子都留着。','货留着，木料我再想办法。'],
 ['炮弹交易',12,'船长，补给船想拿炮弹换咱们的木料。',{timber:-6,ammo:16},{},'trade','炮弹入库，我点过了。','木料留着修船，我跟他们说不换。'],
 ['医务储备',3,'船长，药箱里酒不够了，我拿两箱货去换点消毒用的酒吧。',{cargo:-2,rum:4},{},'care','有酒就好办，伤员我盯着。','那我省着用。'],
 ['淡水洗浴',14,'船长，大伙儿身上都是盐渍，放点淡水让大家洗个澡吧？',{water:-10,morale:8},{},'water','谢谢船长！我先去打水。','那……再忍忍吧。'],
 ['丰收献厨',2,'船长，把刚得的鲜鱼交给我，我给大家做顿热饭！',{raw:-5,water:-1,food:7},{},'fish','鱼真肥！我这就下锅。','那我把鱼留着。'],
 ['旧帆拆线',12,'船长，库里有几面旧帆，拆了线能换点粮食和水。',{cargo:-3,food:5,water:5},{},'trade','旧帆拆了，线还能缝东西。','旧帆先留着。'],
 ['港湾传闻',14,'船长，我想拿瓶酒请路过的渔夫喝一杯，打听打听鱼群在哪儿。',{rum:-1,raw:4},{},'fish','那渔夫说东边有鱼群，还送了咱们几条鲜鱼！','那我自己去碰碰运气。'],
 ['夜班争执',13,'船长，夜班有几个人吵起来了，拿点酒和吃的，我去调停。',{rum:-1,food:-3,morale:6},{morale:-3},'rest','一顿酒菜下去，都和气了。','那我硬着头皮去说。'],
 ['木匠练手',8,'船长，我想拿点木料练练手，做几件精巧的货。',{timber:-5,cargo:4},{},'trade','做成了，能换不少货。','那我先不碰料了。'],
 ['储水桶改造',8,'船长，拆两个货箱能改出个接雨水的桶。',{cargo:-2,timber:-2,water:12},{},'water','桶改好了，雨水都接住了。','那货箱留着。'],
 ['鲜鱼换酒',14,'船长，渔船想拿好酒换咱们的鲜鱼，换不换？',{raw:-8,rum:4},{},'fish','换了！酒我抱回来了。','那我把鱼送厨房去。'],
 ['打捞旧木',1,'船长，前头漂着一片浮木，给大伙儿加个餐，我带人去捞上来。',{food:-4,timber:9},{},'trade','这块木头结实，够修好几处。','那算了，随它漂走。'],
 ['火药商请求',12,'船长，有个商人想买咱们的炮弹，拿货来换。',{ammo:-12,cargo:6},{},'trade','货点清了，炮弹我交出去了。','炮弹留着，他走的时候不太高兴。'],
 ['讲故事之夜',5,'船长，今晚没什么事，给点吃喝，我给大家讲个航海故事。',{food:-4,rum:-1,morale:7},{},'rest','那我从咱们出航那天讲起。','那我把故事先记在纸上。'],
 ['清洁奖励',3,'船长，舱里该大扫除了，拿一份货当奖励，大家伙儿会抢着干。',{cargo:-1,water:-3,morale:5},{},'care','大伙儿干得可起劲了。','那我多巡两趟。'],
 ['口粮换修材',12,'船长，路过的工船想拿木料换咱们的热食。',{food:-6,timber:10},{},'trade','木料到了，够修桅杆的。','那热食留着。'],
 ['节庆礼物',0,'船长，出航到今天不容易，把一批货分给大家当个念想吧。',{cargo:-5,morale:10},{},'feast','大伙儿都高兴坏了。','……嗯，还是留作正用。'],
 ['最后一轮酒',3,'船长，今晚这轮酒能不能收回？我想补进医务储备。',{rum:3,morale:-4},{},'care','那今晚我以茶代酒，敬船长。','那这轮酒照常发。'],
 ['丰盛早餐',2,'船长，明天早上我想动用鲜鱼和淡水，给大家一个像样的早晨。',{raw:-4,water:-2,morale:6},{},'feast','交给我，保准香！','那明早还是老样子。']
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
function canPay(stock,e){return Object.entries(e).every(([k,n])=>k==='morale'||Number.isFinite(stock[k])&&stock[k]+n>=0)}
function apply(life,needs,e,why){if(!canPay(life.state.stock,e))return false;for(const [k,n] of Object.entries(e)){if(k==='morale')needs.forEach(v=>v.spirit=Math.max(-40,Math.min(40,(v.spirit||0)+n)));else life.change(k,n,why)}return true}
function roll(random=Math.random){const d=species[Math.min(29,Math.floor(random()*30))],size=random();return {id:d.id,kg:+(d.minKg+(d.maxKg-d.minKg)*size).toFixed(2),cm:+(d.minCm+(d.maxCm-d.minCm)*size).toFixed(1)}}
function record(book,catchData,day){const old=book[catchData.id],first=!old,weight=first||catchData.kg>old.maxKg,length=first||catchData.cm>old.maxCm;const v=old||{count:0,maxKg:0,maxCm:0,minKg:Infinity,minCm:Infinity,records:[]};v.count++;v.maxKg=Math.max(v.maxKg,catchData.kg);v.maxCm=Math.max(v.maxCm,catchData.cm);v.minKg=Math.min(v.minKg,catchData.kg);v.minCm=Math.min(v.minCm,catchData.cm);v.last={...catchData,day};if(weight||length)v.records.push({...catchData,day,weight,length});book[catchData.id]=v;return {first,weight,length}}
function cleanBook(raw){const out={};for(const d of species){const v=raw?.[d.id];if(!v||!Number.isSafeInteger(v.count)||v.count<1||!Array.isArray(v.records))continue;const valid=n=>Number.isFinite(n)&&n>0; if(![v.maxKg,v.maxCm,v.minKg,v.minCm].every(valid))continue;if(v.minKg<d.minKg-.011||v.maxKg>d.maxKg+.011||v.minCm<d.minCm-.11||v.maxCm>d.maxCm+.11||v.minKg>v.maxKg||v.minCm>v.maxCm)continue;out[d.id]={count:v.count,maxKg:v.maxKg,maxCm:v.maxCm,minKg:v.minKg,minCm:v.minCm,records:v.records.filter(r=>valid(r.kg)&&valid(r.cm)&&Number.isInteger(r.day)).map(r=>({kg:r.kg,cm:r.cm,day:r.day,weight:!!r.weight,length:!!r.length}))}}return out}
const api={plans,events,species,effects,shuffled,canPay,apply,roll,record,cleanBook};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckAdventure=api;
})(typeof window==='undefined'?globalThis:window);
