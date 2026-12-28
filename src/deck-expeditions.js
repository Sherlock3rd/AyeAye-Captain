/* Commissions belong to an exact mark on a passage. A signed report,
 * like salvage itself, survives island saves and cannot be paid twice. */
(function(root){
'use strict';
const A=root.DeckPassage||(typeof require==='function'&&require('./deck-passage.js'));
const W=root.DeckWorld||(typeof require==='function'&&require('./deck-world.js'));
const labels={wreck:'沉船探险',ruin:'遗迹探险',harvest:'潜水采集',fish:'渔场调查'};
// Salvage marks use a cache id from the dive model. A distinct dispatch
// for each site keeps the local names useful in the log and in the lab.
const wrecks=[
 ['船匠','残骸的年轮','打捞浅水木箱，辨认船板的产地',[0],'timber'],
 ['钟表匠','停摆的怀表','从断桅的瞭望台上找回鎏金怀表',[6],'watch'],
 ['领航员','深沟的红光','从船底旁的沙沟采得一颗红榴石',[5],'ruby'],
 ['驻港医师','失踪的医药箱','打捞船首下方的船医药箱',[7],'kit'],
 ['铸炮师','火药商的铅封','检查沉在左侧沙底的弹药箱',[4],'ammo'],
 ['商会会计','两批金币','搜寻浅滩和远端高台上的两箱金币',[1,10],'gold'],
 ['酿酒师','桶匠的木料','打捞浅水木箱，查验酿酒桶用的橡木',[0],'timber'],
 ['信使','错过的船期','去桅顶取回怀表，查明信船何时遇险',[6],'watch'],
 ['珠宝匠','失散的耳坠','到船底旁的沙沟找回耳坠上的红榴石',[5],'ruby'],
 ['药铺学徒','远行药箱','找回船首下方装着草药的船医药箱',[7],'kit'],
 ['护航队长','信号炮余弹','从沉船左侧沙底打捞封存的炮弹箱',[4],'ammo'],
 ['织坊管事','丝带货款','查验浅滩和东侧高台两箱钱币的数目',[1,10],'gold'],
 ['造船师','旧船的接缝','从浅水取回木箱，查验箱内的备用船板',[0],'timber'],
 ['夜航领港员','午夜的表针','找回断桅瞭望台上的值夜怀表',[6],'watch'],
 ['商船船主','隼眼宝石','在船腹旁的沙沟捞出红榴石船徽',[5],'ruby'],
 ['随船医师','冻伤药膏','检查船首下方船医药箱里的药膏',[7],'kit'],
 ['港防官','护送队的军械','打开左侧沙底的弹药箱，核验旧批号',[4],'ammo'],
 ['铁匠行会','锚链尾款','从西侧浅滩和东侧高台各取回一箱金币',[1,10],'gold'],
 ['修船工','铜皮下的木材','取回浅水木箱里的船板，辨认铜钉孔距',[0],'timber'],
 ['值更官','交班时刻','到断桅的瞭望台上找回交班用的怀表',[6],'watch'],
 ['守灯人','雾灯红芯','从船底旁的沙沟取回红榴石灯芯',[5],'ruby'],
 ['采珠人','潜水队的药箱','在船首下方寻回采珠队遗失的船医药箱',[7],'kit'],
 ['庆典司仪','未响的礼炮','打捞左侧沙底备作礼炮的弹药箱',[4],'ammo'],
 ['王室会计','狮鹫铸币','清点浅滩和东端高台两箱带有狮鹫纹的金币',[1,10],'gold'],
 ['王家船匠','造船厂的烙印','取回浅水木箱，辨认备用船板上的冠印',[0],'timber'],
 ['报时员','黑曜表盘','取回桅顶的鎏金怀表，比对表盘刻度',[6],'watch'],
 ['宝石商','海燕的红喙','从船底旁的沙沟找回红榴石船饰',[5],'ruby'],
 ['修院医师','朝圣者的药箱','从船首下方捞起修院的船医药箱',[7],'kit'],
 ['老炮手','归港礼炮','找到左侧沙底的弹药箱，核对归港礼炮的余量',[4],'ammo']
];
// Each row belongs to the stable ruin id for that passage. The landmark
// is visible even on an unsigned dive. The cache numbers are permanent
// so a sailor who found a relic earlier can still turn in the evidence.
const ruins=[
 ['registry','税务官','失落的关印','取回石拱顶上的珊瑚印戒，核对税契',[6],'ring'],
 ['bell','测绘师','东岸旧钱币','打开最东侧石台上的钱箱，核对铸印',[10],'gold'],
 ['bell','老引水员','钟匠的信物','在西侧石台找回钟匠留下的翡翠坠',[1],'jade'],
 ['watch','守夜人','两班守夜人','找齐西台的翡翠坠与拱顶的珊瑚戒指，核对值班印记',[1,6],'jade'],
 ['crane','船坞管事','未领的工钱','取回拱顶的工匠印戒，清点东侧钱箱里的工钱',[6,10],'ring'],
 ['watch','港防官','末班岗哨','找回哨长留在拱顶的珊瑚戒指',[6],'ring'],
 ['abbey','修院司库','香料赈金','查验东侧石台的钱箱，找出赈济用的旧币',[10],'gold'],
 ['fort','军需官','半月军徽','找出西侧石台的翡翠坠，辨认背面的军徽',[1],'jade'],
 ['market','行会会长','旧市的铺契','用西台翡翠坠和拱顶印戒查验两家店铺的印记',[1,6],'jade'],
 ['orrery','星图师','铜星盘的刻度','带回拱顶的珊瑚戒指和东台的旧币，比对星纹',[6,10],'ring'],
 ['post','驿站信使','南风急件','捞起拱顶的珊瑚印戒，辨认寄信人的家纹',[6],'ring'],
 ['garden','石匠','庭院的奠基钱','打开东侧的钱箱，查验建造庭院时埋下的旧币',[10],'gold'],
 ['mill','磨坊主','磨坊学徒','找回学徒遗落在西侧石台的翡翠坠',[1],'jade'],
 ['moons','婚约见证人','双月誓约','取回西侧的翡翠坠和拱顶的珊瑚戒指，核对双月纹样',[1,6],'jade'],
 ['watch','巡防官','岗楼的饷银','带回拱顶印戒，再查验东侧石台上的军饷箱',[6,10],'ring'],
 ['lantern','守灯人','最后一次点灯','找回前任守灯人藏在拱顶的珊瑚戒指',[6],'ring'],
 ['crane','码头工头','栈桥旧账','在最东端的箱中核对当年修栈桥的余款',[10],'gold'],
 ['anchor','铁匠','锚匠的记号','取回西侧石台的翡翠坠，查验上面的双锚纹',[1],'jade'],
 ['registry','关隘书记','南牙双印','找出西侧的翡翠坠和拱顶印戒，核验通关凭记',[1,6],'jade'],
 ['fort','炮队长','炮台军饷','从拱顶取回队长的印戒，再查验东侧的军饷箱',[6,10],'ring'],
 ['bell','报潮人','潮钟传人','带回钟楼旁拱顶的珊瑚戒指，辨认报潮人的印记',[6],'ring'],
 ['tide','堤坝工匠','量潮尺的年款','从东侧钱箱里找到与量潮尺同年铸造的旧币',[10],'gold'],
 ['organ','管风琴师','石廊回声','在西侧石台找回琴师的翡翠坠',[1],'jade'],
 ['fort','王室书记','最后一道军令','查验西台翡翠坠和拱顶印戒上的王室徽记',[1,6],'jade'],
 ['crown','遗产公证人','王冠的继承人','比对拱顶的珊瑚印戒和东侧钱箱里的王冠币',[6,10],'ring'],
 ['beacon','烽台哨兵','长夜火印','捞起拱顶的珊瑚印戒，抄下旧烽号',[6],'ring'],
 ['theatre','剧团经纪','散场后的钱箱','从最东侧的石台找回剧团最后一场的票款',[10],'gold'],
 ['abbey','唱诗班领唱','羽纹坠饰','取回西侧石台上刻着白羽的翡翠坠',[1],'jade'],
 ['lantern','灯塔看守','归航的信物','找齐西台翡翠坠和拱顶珊瑚戒指，确认失踪船员身份',[1,6],'jade']
];
const fields=[
 ['采珠人','在不同贝床各采集一次珍珠',[0,2,4,8],'pearl',2],
 ['药剂师','在浅滩或漂浮的虾篓里取得一份红壳虾',[3,11],'shrimp',1],
 ['金工师','在两处沙沟各采得一颗红榴石',[5,9],'ruby',2],
 ['海图师','调查三处珍珠贝床并取样',[0,2,4,8],'pearl',3]
];
// A fishery measures the local catch. No species, hour or season is
// required, so an unbaited watch can always complete the request.
const surveys=[
 ['珍珠成色','银鳞鱼汛'],['红壳虾的产地','暖流鱼群'],['金枝上的红宝石','青鲱洄游'],
 ['三片贝床','飞鱼航迹'],['绿裙双珠','岩岸鱼群'],['星沙虾篓','鸥群下的鱼汛'],
 ['红扇宝石','竹荚鱼道'],['棕帽珍珠图','珊瑚滩鱼获'],['孔雀珠的光泽','紫鳍浅滩'],
 ['月牙湾虾样','月光湾渔簿'],['双翼石对','燕尾鱼群'],['蜂巢贝床图','花鲷鱼汛'],
 ['玳瑁双珠','银鲳鱼道'],['蓝瓷虾笼','夜潮渔获'],['两抹胭脂','赤鲷洄游'],
 ['雪冠珠场','寒流鱼群'],['苔下的双珠','海松渔簿'],['铁礁虾样','铁背渔获'],
 ['火珊瑚的红石','红鳍鱼汛'],['霜齿采珠图','沙底鱼群'],['琥珀双珠','雾中渔簿'],
 ['海星虾篓','海鲂浅滩'],['雨笛红石','鸣沙鱼群'],['天鹅珠床图','远洋鱼汛'],
 ['翡翠礁珠样','斑纹渔获'],['黑玉虾笼','暗礁鱼道'],['彩笛双石','风笛湾鱼群'],
 ['白羽采珠图','晴空渔簿'],['天光双珠','归鸟岛鱼汛']
];
const catalogue=new Map();
for(const [i,e] of A.links.entries()){
 for(const p of e.sites){
  if(!labels[p.kind])continue;
  const catchCount=2+Math.floor((e.danger-1)/3);
  const [diver,...samples]=fields[i%fields.length];
  const [client,title,objective,targets,icon,count]=p.kind==='wreck'?wrecks[i]:
   p.kind==='ruin'?ruins[i].slice(1):p.kind==='harvest'?[diver,surveys[i][0],...samples]:
   ['鱼市行会',surveys[i][1],'下锚后钓获 '+catchCount+' 尾鱼，船长和船员都可计入',[],'raw',catchCount];
  const need=count||targets.length;
  const reward={fish:60,harvest:100,wreck:135,ruin:155}[p.kind]+25*e.danger+25*(need-1);
  const landmark=p.kind==='ruin'?ruins[i][0]:null;
  catalogue.set(p.id,{id:p.id,site:p,route:e,label:labels[p.kind],client,title,objective,targets,icon,need,reward,landmark});
 }
}
const get=id=>catalogue.get(id);
function valid(book){
 if(book===undefined)return true; // Older departures predate the survey ledger.
 if(!book||typeof book!=='object'||Array.isArray(book))return false;
 return Object.entries(book).every(([id,row])=>{
  const q=get(id);
  return q&&row&&[q.route.from.id,q.route.to.id].includes(row.from)&&
   Number.isInteger(row.caught)&&row.caught>=0&&row.caught<=q.need&&Number.isSafeInteger(row.serial)&&row.serial>=0&&
   (!row.paid||Number.isSafeInteger(row.paid)&&row.paid>0);
 });
}
function create({ports,passage:r,life,motion,journal,access,notify=()=>{}}){
 const book=()=>r.state.jobs??={};
 const entry=id=>book()[id];
 const reverse=(e,p)=>e.from===p?e.to:e.from;
 const target=id=>entry(id)&&reverse(get(id).route,A.byId(entry(id).from));
 function progress(id){
  const q=get(id);if(!q)return 0;
  if(q.site.kind==='fish')return entry(id)?.caught||0;
  const found=r.state.salvage[id]||[];
  return Math.min(q.need,q.targets.filter(n=>found.includes(n)).length);
 }
 const active=id=>!!entry(id)&&!entry(id).paid;
 const ready=id=>active(id)&&progress(id)>=get(id).need;
 const pending=id=>active(id)&&!ready(id);
 const assignments=()=>Object.keys(book()).filter(active).map(get);
 const here=()=>!r.active()&&access()&&!ports.inBattle()&&!ports.sinking()&&ports.market()?.id===r.current().id;
 const payable=id=>ready(id)&&target(id)===r.current()&&here();
 const deliverable=()=>assignments().filter(q=>payable(q.id));
 function routeNote(preview=false){
  const origin=r.current(),forced=r.contractRoute();
  if(!forced&&(!preview||origin.id!=='a'))return '';
  const main=forced||A.links[0];
  const deferred=assignments().filter(q=>q.route!==main&&q.route.from===origin&&pending(q.id));
  const note=forced?'已接港口委托，这趟先去':'接下港口委托后，这趟要先去';
  return note+main.to.name+'。'+(deferred.length?
   deferred[0].route.to.name+'航道的 '+deferred.length+' 份委托会保留，回到'+origin.name+'后可继续。':'');
 }
 function local(){
  const origin=r.current();
  return r.available().map(e=>({route:e,to:reverse(e,origin),
   offers:e.sites.map(s=>get(s.id)).filter(Boolean).sort((a,b)=>A.along(a.site,origin,reverse(e,origin))-A.along(b.site,origin,reverse(e,origin)))
  })).sort((a,b)=>b.to.stage-a.to.stage);
 }
 function message(text,record=true){
  ports.state.message=text;
  if(record)journal.record(text,'mission');
  notify(text);return record;
 }
 function save(){
  const p=r.current();
  if(p.boat&&!r.active()&&motion.state.anchored)r.state.saveAt=p.id;
 }
 function accept(id){
  const q=get(id);
  if(!q||entry(id)||!here()||!r.available().includes(q.route))return message('请到出发港的委托所或锚地商艇，接取相邻航道的委托。',false);
  book()[id]={from:r.current().id,caught:0,serial:life.state.catchSerial||0,paid:0};save();
  return message('接取「'+q.site.name+' · '+q.title+'」 · '+q.objective+'，到'+target(id).name+'交付。');
 }
 function abandon(id){
  if(!active(id))return false;
  const q=get(id);delete book()[id];save();
  return message('放弃「'+q.site.name+' · '+q.title+'」，已入舱的收获保留。');
 }
 function claim(id){
  if(!payable(id))return message('请先完成调查，再到约定的港口或锚地交付。',false);
  const q=get(id);entry(id).paid=life.state.day||1;
  ports.state.gold+=q.reward;save();
  return message('交付「'+q.site.name+' · '+q.title+'」，领取 '+q.reward+' 金币。');
 }
 function report(id){
  if(!active(id))return '';
  const q=get(id);
  return q.site.name+' · '+(ready(id)?'可到'+target(id).name+'交付':q.title+' '+progress(id)+' / '+q.need);
 }
 function tick(){
  const id=r.state.stop;
  if(!id||!pending(id)||get(id).site.kind!=='fish')return;
  const q=get(id),m=entry(id),last=life.state.catchSerial||0;
  if(m.serial===last)return;
  const before=m.caught;
  // Only new landings at this mark count, never purchases or old cargo.
  for(const event of life.state.catchEvents||[]){
   if(event.serial>m.serial&&event.fish&&event.anchored&&W.dist(event,q.site)<=q.site.r&&m.caught<q.need)m.caught++;
  }
  m.serial=last;if(m.caught>before)message(report(id));
 }
 function next(){
  const options=r.choices();
  const tasks=assignments().filter(q=>pending(q.id)&&options.includes(q.site));
  return tasks.sort((a,b)=>W.dist(motion.state,a.site)-W.dist(motion.state,b.site))[0]?.site;
 }
 return {entry,here,local,active,pending,assignments,target,ready,payable,deliverable,accept,abandon,claim,progress,report,tick,next,routeNote};
}
const api={catalogue,get,labels,valid,create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckExpeditions=api;
})(typeof window==='undefined'?globalThis:window);
