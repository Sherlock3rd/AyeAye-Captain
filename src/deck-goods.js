/* The first seven stores keep their simulation IDs. Trade goods have stable
   IDs, individual footprints and artwork, independent of their display order. */
(function(root){
'use strict';
const groups={
 food:'食物',drink:'酒水',illicit:'违禁品',care:'医疗用品',lux:'奢侈品',daily:'日用品'
};
const supplies=['food','water','raw','bait','rum','timber','ammo','cargo'];
// Only these seven items have contents. Size tags never control quantity.
const portions=Object.freeze({food:'份',raw:'尾',water:'份',rum:'份',bait:'份',ammo:'发',timber:'份'});
// Footprints are identical on the shelf, in the hold and inside crates.
const tags=Object.freeze({small:'小型',medium:'中型',large:'大型',special:'特殊'});
const tagFor=(w,h)=>w*h<=2?'small':w*h<=6?'medium':'large';
const packaging=[
 [1,1,'bait seeds pearlBlack pearl ruby jade ring token seal'],
 [1,2,'water rum vial needle comb candle'],
 [2,1,'raw food ammo cargo barley grapes soap bandage salt bark'],
 [2,2,'dye pepper herb mint saltfish honey salve ink dice watch mask cotton nails lavender ginger plum mead sake cream tonic syrup perfume goblet scroll lantern cheese loaf carrot shrimp cinnamon onion corn kelp paper brush'],
 [3,1,'timber'],
 [2,3,'wine cider sparkling rose brandy lampOil rice flour lamp bucket idol porcelain eggBlue'],
 [3,2,'splint tools chart silk pot boots kit crown egg coconut bedding bell'],
 [2,4,'violin'],
 [4,2,'flag canvas ivory tapestry']
];
const dimensions=new Map();
for(const [w,h,ids] of packaging)for(const id of ids.split(' '))dimensions.set(id,[w,h]);
// Food value is the actual number of prepared portions per ingredient.
// Only ingredients with a positive value can be given to the ship's cook.
const foodValues=Object.freeze({
 raw:1,barley:3,grapes:2,cabbage:3,tomato:2,orange:2,apple:2,potato:2,carrot:2,onion:2,corn:3,
 rice:5,flour:4,loaf:3,cheese:6,saltfish:5,bacon:7,egg:3,coconut:4,shrimp:4,kelp:2,
 krakenArm:64,sharkMeat:40
});
const list=[];
function add(group,rows,store=false){
 for(const [id,name,base,stockBase,art,note] of rows){
  const [shape,tone]=art.split('.');
  const [w,h]=dimensions.get(id)||[2,2],tag=tagFor(w,h);
  const contents=Object.hasOwn(portions,id)?{capacity:id==='timber'?16:64,unit:portions[id]}:{unit:'件'};
  list.push(Object.freeze({id,name,base,stockBase,tag,foodValue:foodValues[id]||0,stack:1,...contents,w,h,group,shape,tone,note,store,illegal:group==='illicit'}));
 }
}
add('food',[
 ['raw','鲜鱼',3,12,'fish.blue','可留给厨师长备餐，也能切成船长鱼饵。'],
 ['food','熟食',4,32,'bowl.gold','每份可供两人用餐。航行时从已领口粮中取用，也能揉成应急鱼饵。']
],true);
add('drink',[
 ['water','淡水',2,48,'barrel.blue','饮用、做饭、浇菜和酿酒都要用水。'],
 ['rum','朗姆酒',6,12,'bottle.amber','船医治疗伤病、船员庆祝时共用的酒。']
],true);
add('daily',[
 ['cargo','普通货物',18,20,'parcel.sand','打捞和交换所得的杂货，可自由买卖。委托封存箱单独登记。'],
 ['timber','修复材料',3,40,'wood.amber','木匠堵漏、修补设备时从全船库存领用。'],
 ['ammo','炮弹',2,80,'shot.steel','发射舰炮和对付克拉肯都会消耗炮弹。']
],true);
add('food',[
 ['bait','船长鱼饵',2,20,'bait.coral','船长专用的特制鱼饵，每次抛竿消耗一份，跑鱼也不退回。船员自备钓具。'],
 ['seeds','菜种',5,16,'seeds.green','用蜡纸包好的种子。放进船上菜圃，浇水便能发芽。'],
 ['barley','金穗大麦',8,16,'wheat.gold','颗粒饱满。酿酒桶里做麦酒的原料。'],
 ['grapes','紫葡萄',12,12,'grapes.violet','适合酿红葡萄酒，产地的果皮染得指尖发紫。'],
 ['cabbage','海风甘蓝',9,12,'leaf.lime','菜圃里一茬能收六棵。可放入烹饪材料箱。'],
 ['tomato','红珊番茄',11,12,'fruit.red','温暖海风里长出的酸甜果实。可放入烹饪材料箱。'],
 ['mint','薄荷叶',13,16,'herbs.mint','适合种在船尾窗下，可与柑橘调成清凉饮品。'],
 ['orange','金皮柑橘',10,12,'fruit.orange','航海路上的酸甜滋味，也能调薄荷饮。'],
 ['apple','青苹果',8,12,'fruit.lime','浅绿果皮上有海雾凝成的水珠。可酿苹果酒。'],
 ['potato','黄心薯',6,20,'roots.sand','能在舱底久放的主食。可放入烹饪材料箱。'],
 ['carrot','胡萝卜',7,16,'carrot.orange','鲜脆带甜，适合煮一大锅。可放入烹饪材料箱。'],
 ['onion','紫皮洋葱',7,16,'bulb.violet','切开后，值班的水手都躲到上风处去了。'],
 ['corn','甜玉米',9,14,'corn.gold','晒干后能保存很久。可放入烹饪材料箱。'],
 ['rice','白米',12,20,'sack.cream','白帆商队的常备粮。可放入烹饪材料箱。'],
 ['flour','石磨面粉',11,16,'sack.sand','磨坊按风向收工，南风天送来的货最细。'],
 ['loaf','麦香面包',8,12,'bread.amber','出港前刚烤好的一炉。可放入烹饪材料箱。'],
 ['cheese','硬壳奶酪',18,10,'cheese.gold','用蜡封住外壳，远航时仍能保住风味。'],
 ['saltfish','海盐鱼干',14,14,'fish.sand','渔场的咸香特产。可放入烹饪材料箱。'],
 ['bacon','烟熏肉',21,10,'meat.red','雾松枝熏制的肉。可放入烹饪材料箱。'],
 ['egg','斑点鸟蛋',11,12,'eggs.cream','当地人用细海草一枚枚包好，怕颠簸。'],
 ['honey','金蜜',23,8,'jar.gold','港外野蜂酿的浓蜜。封口绕着两圈细绳。'],
 ['salt','雪花盐',9,20,'salt.ice','风干鱼的好搭档。沿海盐田用小木耙收成。'],
 ['cocoa','可可豆',24,12,'beans.brown','烘过以后，整个货舱都有坚果香气。'],
 ['pepper','黑胡椒',29,12,'spice.steel','辛辣的深色小粒，富商按小袋收购。'],
 ['cinnamon','桂皮卷',26,12,'rolls.copper','卷成管状的甜香树皮，常用来煮热酒。'],
 ['coconut','椰果',16,8,'coconut.mint','棕榈岛的招牌果子。椰肉可放入烹饪材料箱。'],
 ['shrimp','红壳虾',15,10,'shrimp.coral','渔民刚挑出的肥虾。可放入烹饪材料箱。'],
 ['kelp','海带结',6,20,'leaf.teal','系好一结一结晾在绳上，晒透了再装箱。']
]);
add('drink',[
 ['ale','金麦啤酒',18,10,'tankard.gold','用金穗大麦酿的浑浊麦酒，倒出一层厚泡。'],
 ['wine','红葡萄酒',33,8,'wine.red','陈在船腹的红酒，带着紫葡萄的果香。'],
 ['cider','青苹果酒',20,10,'bottle.lime','摇晃时会冒细泡，开盖前要静置一会儿。'],
 ['cooler','薄荷橘饮',24,10,'cup.mint','冰凉的薄荷和酸柑橘，是热带港口的解暑饮品。'],
 ['watermelon','红瓜汁',14,10,'cup.red','船客喜欢插上细苇管慢慢喝。'],
 ['tea','雾松绿茶',22,10,'teapot.green','烘茶师在茶里混入了松针的清香。'],
 ['coffee','黑帆咖啡',28,10,'cup.brown','浓到照不见杯底，值夜班的水手爱买。'],
 ['cream','椰乳',16,10,'flask.cream','厚厚的白色乳浆，做点心时常用。'],
 ['ginger','姜汁汽水',17,12,'flask.orange','瓶塞刚一拔开，姜香就冲到鼻尖。'],
 ['plum','梅子露',25,10,'jug.violet','釉面陶壶封着酸梅的香气。'],
 ['mead','蜂蜜酒',31,8,'jug.gold','琥珀色的甜酒，酒馆拿来庆祝丰收。'],
 ['stout','黑麦烈啤',26,8,'tankard.brown','深烘麦芽酿造，酒沫有烤面包的气味。'],
 ['sake','月白米酒',30,8,'jug.ice','月湾岛的白瓷细颈酒壶上盖着蓝布。'],
 ['brandy','橡桶白兰地',45,6,'flask.amber','酒商在瓶底压上橡叶纹的印记。'],
 ['sparkling','星沫起泡酒',52,6,'wine.gold','瓶颈缠着金纸。涨潮庆典上最受欢迎。'],
 ['rose','玫瑰露酒',39,8,'bottle.rose','粉红色的花香酒，富商喜欢成对购入。']
]);
add('illicit',[
 ['flag','禁色船旗',84,5,'flag.red','王庭独占的绯色旗帜，暗市船主会出高价。'],
 ['scroll','夜光墨卷',105,4,'scroll.violet','墨迹只在无月夜浮现。灯塔公会禁运的密卷。'],
 ['pearlBlack','禁海黑珠',130,4,'pearl.violet','产自禁采的深礁，表面浮着紫色微光。'],
 ['chart','迷雾海图',116,4,'map.teal','标了封锁海峡暗流的旧航海图。'],
 ['token','黑潮令牌',92,6,'medal.steel','没有铸币厂肯承认这枚无字令牌。'],
 ['idol','深渊木像',145,3,'idol.teal','打捞自封海神殿的木刻，夜间会轻响。'],
 ['lamp','鬼火提灯',99,4,'lamp.lime','会把远处的灯塔映成双影，港务厅禁止流通。'],
 ['ink','海妖墨',74,6,'potion.violet','潮汐法令列为禁物的闪光墨汁。'],
 ['seal','赤印火漆',68,6,'wax.red','只供王家信使使用，印有双头海鸟。'],
 ['dice','幽灵骰盅',81,5,'dice.rose','传说能换走赌客的运气。港口酒馆一律禁用。'],
 ['bell','沉钟碎片',109,4,'bell.copper','沉钟岛的祭器残片，不许带离海域。'],
 ['eggBlue','风暴龙卵',158,3,'eggs.blue','蛋壳的云纹正在转动。列岛保护的珍稀生灵。']
]);
add('care',[
 ['bandage','亚麻绷带',15,16,'bandage.cream','用净布卷成，方便随船医箱携带。'],
 ['tonic','回春药水',27,10,'potion.red','药师托商船运往缺医的外岛。可交给船医照料病员。'],
 ['salve','海藻软膏',21,10,'tin.green','用青釉罐分装，药房见罐就认得。'],
 ['herb','日光草',14,16,'herbs.gold','叶片在晴天展开，晒干后有淡淡苦香。'],
 ['lavender','紫穗花束',18,14,'herbs.violet','药师用细麻绳扎成小束，放在病房窗边。'],
 ['bark','南岛树皮',17,14,'rolls.sand','从南边商路运来的干树皮，药行论捆结算。'],
 ['vial','净露小瓶',26,12,'vial.ice','细玻璃短管，封蜡上有一道白色横纹。'],
 ['syrup','金蕊糖浆',24,10,'potion.amber','琥珀色的药房糖浆，瓶上刻着一朵小花。'],
 ['cotton','脱脂药棉',12,18,'cotton.cream','干燥松软，码头医馆的常用消耗品。'],
 ['splint','木制夹板',17,12,'splint.sand','边缘打磨光滑，随板附两条绑带。'],
 ['kit','船医药箱',58,5,'kit.red','铜扣上压着白色十字。可交给船医照料病员。'],
 ['mask','防尘面罩',23,10,'mask.teal','铁湾矿场的工人常向过路商船订购。'],
 ['tools','银柄医具',62,5,'tools.ice','成套的精工器具，放在有衬垫的小盒里。'],
 ['mortar','石药钵',32,6,'mortar.steel','用岛上硬岩凿成，附一根光滑药杵。']
]);
add('lux',[
 ['pearl','月湾珍珠',62,8,'pearl.cream','乳白圆珠映出月湾岛的弧光。'],
 ['ruby','红榴石',93,6,'gem.red','切面像船上的红色信号灯。'],
 ['jade','翡翠坠',76,8,'gem.mint','玉匠沿着石纹打磨出的水滴坠饰。'],
 ['silk','孔雀绸',58,8,'cloth.teal','折痕处浮出蓝绿色亮光，适合做礼服。'],
 ['porcelain','青花瓷瓶',68,5,'vase.blue','白瓷上画着双灯海峡，需格外小心装卸。'],
 ['watch','鎏金怀表',112,5,'watch.gold','打开表盖，里面刻有细小的风向玫瑰。'],
 ['perfume','蔷薇香水',71,6,'potion.rose','玻璃塞子拧成一朵玫瑰的模样。'],
 ['ring','珊瑚戒指',88,6,'ring.coral','金圈镶着一片天然脱落的红珊瑚。'],
 ['crown','银叶冠',137,3,'crown.ice','庆典上由领舞人佩戴，平日藏在丝绒匣中。'],
 ['violin','枫木琴',103,4,'violin.copper','木纹如同浪尖，琴行愿为好琴多付一袋钱。'],
 ['mirror','雕花手镜',53,6,'mirror.rose','背面刻着海鸟，镜边镶了一圈贝母。'],
 ['goblet','蓝宝石杯',98,5,'cup.blue','杯足嵌了蓝色小石，能映出海面一样的光。'],
 ['ivory','鲸骨雕舟',83,5,'boat.cream','用海滩捡来的旧骨雕成的小帆船。'],
 ['tapestry','落日挂毯',69,6,'cloth.red','绣着桅杆和夕阳，富宅整面墙就挂这一张。']
]);
add('daily',[
 ['canvas','帆布',15,14,'cloth.sand','结实的粗布。可在作坊和染料一起使用。'],
 ['dye','靛红染料',19,12,'jar.red','工坊收购的颜料，也是秘制品的原料。'],
 ['paper','羊皮纸',12,16,'scroll.cream','海图师常用。可放入秘制作坊加工。'],
 ['rope','麻绳',11,16,'rope.amber','三股拧成粗绳，每卷都打了便于拆解的结。'],
 ['soap','松脂皂',10,16,'soap.mint','清洁甲板时消耗一块，恢复船只清洁度。'],
 ['candle','白蜡烛',8,18,'candle.cream','看守灯塔的人习惯多储备几捆。'],
 ['lampOil','灯油',13,14,'jug.amber','码头夜市最畅销的日用品。'],
 ['needle','针线盒',15,12,'spool.rose','布店用边角料做的小盒，里面藏着彩线。'],
 ['boots','防水皮靴',26,8,'boot.brown','油亮厚底，穿过水坑也不湿脚。'],
 ['bucket','箍木桶',16,8,'bucket.copper','铁箍铆得很牢，提手可以折叠。'],
 ['brush','甲板刷',9,12,'brush.sand','刷毛里还带着木屑和新漆的味道。'],
 ['nails','铁钉包',12,18,'nails.steel','钉头宽而平，造船工坊按袋收购。'],
 ['lantern','黄铜提灯',29,8,'lamp.gold','用活动铜环悬挂，船摇时也不容易碰倒。'],
 ['pot','铸铁锅',24,6,'pot.steel','锅壁厚实。船厨挑锅先掂分量。'],
 ['bedding','羊毛毯',22,10,'cloth.blue','温暖而蓬松，在外海风暴季格外抢手。'],
 ['comb','贝壳梳',14,14,'comb.coral','灰鸥岛的细齿梳，水手回家常带的手信。']
]);
// These goods only enter the hold via a haul, a visitor or an opened chest.
// Keeping them after the existing catalogue preserves all older price indices.
function special(id,name,group,base,w,h,shape,tone,note,source='salvage',extra={}){
 list.push(Object.freeze({id,name,group,base,w,h,shape,tone,note,source,tag:'special',unit:'件',
  stack:1,stockBase:0,store:false,illegal:false,foodValue:foodValues[id]||0,
  ...extra}));
}
special('chestKey','宝箱钥匙','daily',18,1,1,'key','gold','通用铜钥匙。选择货舱里的宝箱即可开锁，开一箱消耗一把。','visitor');
special('krakenArm','克拉肯腕足','food',260,2,2,'arm','violet','克拉肯最粗壮的腕足。可整件卖给收食物的客人，或交给厨师长。');
special('sharkMeat','巨鲨肉','food',180,2,2,'steak','rose','烬鳃巨鲨背脊上的厚切鱼排。可整件卖给收食物的客人，或交给厨师长。');
special('sunMedal','日轮金章','lux',147,2,2,'medal','gold','旧舰队授予远洋船长的纯金勋章。可卖给收购奢侈品的客人。');
special('giltSextant','鎏金六分仪','lux',178,3,2,'sextant','amber','黄铜弧尺嵌着金丝，刻度仍清晰可辨。收藏家愿出高价。');
special('tideBrooch','潮汐胸针','lux',164,2,2,'brooch','teal','海蓝宝石镶在贝壳形金托上。可卖给收购奢侈品的客人。');
function chest(id,name,tone,prizes){
 const value=prizes.reduce((sum,key)=>sum+list.find(g=>g.id===key).base,0);
 special(id,name,'lux',Math.round(value*.8),2,2,'chest',tone,
  '可整箱卖给收购奢侈品的客人，约值箱内货物的八成。部分商会和黑市来客出售宝箱钥匙。','salvage',{prizes:Object.freeze(prizes)});
}
chest('captainChest','船长宝箱','gold',['sunMedal','ruby']);
chest('pilotChest','领航宝箱','blue',['giltSextant','pearl']);
chest('coralChest','珊瑚宝箱','coral',['tideBrooch','jade']);
// The six non-fish journal entries use their original icon and identifier.
special('catch-25','琥珀漂瓶','lux',32,1,2,'bottle','amber','瓶里卷着一张褪色的海图。收藏家愿意买下整只瓶子。','fishing');
special('catch-26','旧船长靴','daily',9,2,2,'boots','brown','皮面虽旧，鞋底还钉着一圈铜钉。能卖给收日用品的客人。','fishing');
special('catch-27','漂流木箱','daily',26,2,2,'box','brown','箱板浸透了海盐，擦干后还能装货。可以整件出售。','fishing');
special('catch-28','铜纹罗盘','lux',85,2,2,'compass','gold','铜壳上的航线刻得极细，指针还稳稳朝北。可卖给收藏家。','fishing');
special('catch-29','珊瑚枝','lux',56,2,2,'coral','coral','被洋流送到船边的一枝红珊瑚，珠宝匠喜欢这抹颜色。','fishing');
special('catch-30','沉银宝匣','lux',110,2,2,'chest','silver','匣扣一按就开。可以直接取出金币，也能整匣出售，无需钥匙。','fishing',{coins:100});
const items=Object.freeze(Object.fromEntries(list.map(i=>[i.id,i])));
const get=id=>typeof id==='string'&&Object.hasOwn(items,id)?items[id]:null;
const units=cell=>cell?.id?(cell.value??1):0;
const contents=(g,value)=>g.capacity?value+'/'+g.capacity+' '+g.unit:'';
const api={groups,supplies:Object.freeze(supplies),tags,tagFor,list:Object.freeze(list),items,get,units,contents};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckGoods=api;
})(typeof window==='undefined'?globalThis:window);
