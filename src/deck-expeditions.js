/* Commissions belong to an exact mark on a passage. A signed report,
 * like salvage itself, survives island saves and cannot be paid twice. */
(function(root){
'use strict';
const A=root.DeckPassage||(typeof require==='function'&&require('./deck-passage.js'));
const W=root.DeckWorld||(typeof require==='function'&&require('./deck-world.js'));
const labels={wreck:'沉船探险',ruin:'遗迹探险',harvest:'潜水采集',fish:'渔场调查',shoal:'海域探索'};
// Salvage marks use a cache id from the dive model. A distinct dispatch
// for each site keeps the local names useful in the log and in the lab.
const wrecks=[
 ['船匠','残骸的年轮','进入货舱，搜查木料箱，带回船板辨认产地',[0],'timber'],
 ['钟表匠','停摆的怀表','进入船长室，搜查书桌，找回停摆的鎏金怀表',[6],'watch'],
 ['领航员','深沟的红光','进入船长室，从首饰匣里取回红榴石',[5],'ruby'],
 ['驻港医师','失踪的医药箱','进入医务舱，搜查药柜，带回船医药箱',[7],'kit'],
 ['铸炮师','火药商的铅封','进入炮舱，搜查弹药箱，核对炮弹的铅封',[4],'ammo'],
 ['商会会计','两批金币','搜查货舱的钱箱和船长室的保险箱，带回两批金币',[1,10],'gold'],
 ['酿酒师','桶匠的木料','进入货舱，搜查木料箱，找出做酒桶用的橡木',[0],'timber'],
 ['信使','错过的船期','进入船长室，从书桌找回鎏金怀表，查明遇险时刻',[6],'watch'],
 ['珠宝匠','失散的耳坠','进入船长室，搜查首饰匣，找回耳坠上的红榴石',[5],'ruby'],
 ['药铺学徒','远行药箱','进入医务舱，从药柜取回装满草药的船医药箱',[7],'kit'],
 ['护航队长','信号炮余弹','进入炮舱，从弹药箱里取回信号炮余弹',[4],'ammo'],
 ['织坊管事','丝带货款','搜查货舱的钱箱和船长室的保险箱，清点两笔货款',[1,10],'gold'],
 ['造船师','旧船的接缝','进入货舱，搜查木料箱，带回备用船板',[0],'timber'],
 ['夜航领港员','午夜的表针','进入船长室，搜查书桌，找回值夜用的鎏金怀表',[6],'watch'],
 ['商船船主','隼眼宝石','进入船长室，从首饰匣取回红榴石船徽',[5],'ruby'],
 ['随船医师','冻伤药膏','进入医务舱，搜查药柜，找回装有药膏的船医药箱',[7],'kit'],
 ['港防官','护送队的军械','进入炮舱，搜查弹药箱，核对炮弹批号',[4],'ammo'],
 ['铁匠行会','锚链尾款','搜查货舱的钱箱和船长室的保险箱，找回两笔尾款',[1,10],'gold'],
 ['修船工','铜皮下的木材','进入货舱，从木料箱带回船板，辨认铜钉孔距',[0],'timber'],
 ['值更官','交班时刻','进入船长室，搜查书桌，找回交班用的鎏金怀表',[6],'watch'],
 ['守灯人','雾灯红芯','进入船长室，从首饰匣里取回红榴石灯芯',[5],'ruby'],
 ['采珠人','潜水队的药箱','进入医务舱，搜查药柜，寻回采珠队的船医药箱',[7],'kit'],
 ['庆典司仪','未响的礼炮','进入炮舱，从弹药箱里取回庆典用的炮弹',[4],'ammo'],
 ['王室会计','狮鹫铸币','搜查货舱的钱箱和船长室的保险箱，清点两批狮鹫金币',[1,10],'gold'],
 ['王家船匠','造船厂的烙印','进入货舱，搜查木料箱，辨认船板上的冠印',[0],'timber'],
 ['报时员','黑曜表盘','进入船长室，从书桌找回鎏金怀表，比对表盘刻度',[6],'watch'],
 ['宝石商','海燕的红喙','进入船长室，搜查首饰匣，找回红榴石船饰',[5],'ruby'],
 ['修院医师','朝圣者的药箱','进入医务舱，从药柜里取回修院的船医药箱',[7],'kit'],
 ['老炮手','归港礼炮','进入炮舱，搜查弹药箱，核对归港礼炮的余弹',[4],'ammo']
];
// Each row belongs to the stable ruin id for that passage. The landmark
// is visible even on an unsigned dive. The cache numbers are permanent
// so a sailor who found a relic earlier can still turn in the evidence.
const ruins=[
 ['registry','税务官','失落的关印','取回珊瑚印戒，核对税契',[6],'ring'],
 ['bell','测绘师','东岸旧钱币','取回东岸旧币，核对铸印',[10],'gold'],
 ['bell','老引水员','钟匠的信物','找回钟匠留下的翡翠坠',[1],'jade'],
 ['watch','守夜人','两班守夜人','找齐翡翠坠与珊瑚戒指，核对值班印记',[1,6],'jade'],
 ['crane','船坞管事','未领的工钱','取回工匠的珊瑚印戒和未领的金币',[6,10],'ring'],
 ['watch','港防官','末班岗哨','找回哨长的珊瑚戒指',[6],'ring'],
 ['abbey','修院司库','香料赈金','找出修院赈济用的旧币',[10],'gold'],
 ['fort','军需官','半月军徽','取回翡翠坠，辨认背面的军徽',[1],'jade'],
 ['market','行会会长','旧市的铺契','用翡翠坠和珊瑚印戒查验两家商铺的印记',[1,6],'jade'],
 ['orrery','星图师','铜星盘的刻度','带回珊瑚戒指和旧币，核对星纹',[6,10],'ring'],
 ['post','驿站信使','南风急件','取回珊瑚印戒，辨认寄信人的家纹',[6],'ring'],
 ['garden','石匠','庭院的奠基钱','找回建造庭院时埋下的旧币',[10],'gold'],
 ['mill','磨坊主','磨坊学徒','找回磨坊学徒遗落的翡翠坠',[1],'jade'],
 ['moons','婚约见证人','双月誓约','取回翡翠坠和珊瑚戒指，核对双月纹样',[1,6],'jade'],
 ['watch','巡防官','岗楼的饷银','带回巡防官的珊瑚印戒和饷金',[6,10],'ring'],
 ['lantern','守灯人','最后一次点灯','找回前任守灯人的珊瑚戒指',[6],'ring'],
 ['crane','码头工头','栈桥旧账','清点修建栈桥时剩下的金币',[10],'gold'],
 ['anchor','铁匠','锚匠的记号','取回翡翠坠，查验双锚纹',[1],'jade'],
 ['registry','关隘书记','南牙双印','取回翡翠坠和珊瑚印戒，核验通关凭记',[1,6],'jade'],
 ['fort','炮队长','炮台军饷','找回炮队长的珊瑚印戒和军饷',[6,10],'ring'],
 ['bell','报潮人','潮钟传人','带回珊瑚戒指，辨认报潮人的印记',[6],'ring'],
 ['tide','堤坝工匠','量潮尺的年款','找出与量潮尺同年铸造的旧币',[10],'gold'],
 ['organ','管风琴师','石廊回声','找回琴师的翡翠坠',[1],'jade'],
 ['fort','王室书记','最后一道军令','查验翡翠坠和珊瑚印戒上的王室徽记',[1,6],'jade'],
 ['crown','遗产公证人','王冠的继承人','比对珊瑚印戒和金币上的王冠纹',[6,10],'ring'],
 ['beacon','烽台哨兵','长夜火印','找回刻有旧烽号的珊瑚印戒',[6],'ring'],
 ['theatre','剧团经纪','散场后的钱箱','带回剧团最后一场的票款',[10],'gold'],
 ['abbey','唱诗班领唱','羽纹坠饰','取回刻有白羽的翡翠坠',[1],'jade'],
 ['lantern','灯塔看守','归航的信物','找齐翡翠坠和珊瑚戒指，确认船员身份',[1,6],'jade']
];
// The central mechanism protects the three relics. Its clue varies by passage.
const mechanisms=['顺读石刻，依次按下主机关的图案','倒读石刻，依次按下主机关的图案','将主机关的转盘对齐石刻图案'];
// Deep finds are alternative samples at the same reef. Keep the original
// shallow IDs first so existing surveys and unequipped dives still work.
const fields=[
 ['采珠人','从两处贝床或巨蚌里各采一次珍珠',[0,2,4,8,12,16,19,24,28,32],'pearl',2],
 ['药剂师','从浅滩、虾篓或深水虾群取得一份红壳虾',[3,11,14,17,22,27,31],'shrimp',1],
 ['金工师','从两处浅滩或深水矿点各采一次红榴石',[5,9,13,21,23,29],'ruby',2],
 ['海图师','在三处贝床或巨蚌采集珍珠样本',[0,2,4,8,12,16,19,24,28,32],'pearl',3]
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
 ['白羽采珠图','晴空渔簿'],['天光双珠','拉夫坦路鱼汛']
];
const catalogue=new Map();
for(const e of A.connections){
 for(const p of e.sites){
  if(!labels[p.kind])continue;
  // A relocated site keeps the same client, relics and evidence requirements.
  const i=p.survey??0;
  // An old signature still promises the same number of fish and gold.
  const tier=A.previousRoute(p.id,4).danger;
  const catchCount=2+Math.floor((tier-1)/3);
  const [diver,...samples]=fields[i%fields.length];
  const [client,title,task,targets,icon,count]=p.kind==='wreck'?wrecks[i]:
   p.kind==='ruin'?ruins[i].slice(1):p.kind==='harvest'?[diver,surveys[i][0],...samples]:
   ['鱼市行会',surveys[i][1],'下锚后钓获 '+catchCount+' 尾鱼，船长和船员都可计入',[],'raw',catchCount];
  const objective=p.kind==='ruin'?mechanisms[i%mechanisms.length]+'，'+task:task;
  const need=count||targets.length;
  const reward={fish:60,harvest:100,wreck:135,ruin:155}[p.kind]+25*tier+25*(need-1);
  const landmark=p.kind==='ruin'?ruins[i][0]:null;
  catalogue.set(p.id,{id:p.id,site:p,route:e,label:labels[p.kind],client,title,objective,targets,icon,need,reward,landmark});
 }
}
catalogue.set(A.zone.id,{id:A.zone.id,site:A.zone,route:A.haunted,label:labels.shoal,
 client:'守钟人',title:'三声丧钟',objective:'驶入椰风海峡的丧钟海域，击沉从海底跃出的三艘骷髅船',
 targets:[],icon:'ammo',need:A.zone.count,reward:260,landmark:null});
const get=id=>catalogue.get(id);
function signedRoute(id,row,previous=false){
 if(row.prior)return A.previousRoute(id,row.signedChart);
 return previous?A.previousRoute(id,previous):get(id).route;
}
function valid(book,previous=false){
 if(book===undefined)return true; // Older departures predate the survey ledger.
 if(!book||typeof book!=='object'||Array.isArray(book))return false;
 return Object.entries(book).every(([id,row])=>{
  const q=get(id);
  if(!q||!row||row.prior!==undefined&&row.prior!==true)return false;
  if(row.signedChart!==undefined&&(previous||!row.prior||row.signedChart!==4))return false;
  const route=signedRoute(id,row,previous);
  return [route.from.id,route.to.id].includes(row.from)&&
   Number.isInteger(row.caught)&&row.caught>=0&&row.caught<=q.need&&Number.isSafeInteger(row.serial)&&row.serial>=0&&
   (!row.paid||Number.isSafeInteger(row.paid)&&row.paid>0);
 });
}
function create({ports,passage:r,life,motion,journal,access,notify=()=>{}}){
 const book=()=>r.state.jobs??={};
 const entry=id=>book()[id];
 const reverse=(e,p)=>e.from===p?e.to:e.from;
 const target=id=>entry(id)&&reverse(signedRoute(id,entry(id)),A.byId(entry(id).from));
 function progress(id){
  const q=get(id);if(!q)return 0;
  if(q.site.kind==='fish'||q.site.kind==='shoal')return entry(id)?.caught||0;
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
   offers:(e.zone?[...e.sites,e.zone]:e.sites).map(s=>get(s.id)).filter(Boolean).sort((a,b)=>A.along(a.site,origin,reverse(e,origin))-A.along(b.site,origin,reverse(e,origin)))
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
  if(A.divable(q.site)&&journal.state?.target?.id===id)journal.cancel();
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
  const raid=r.state.leg?.raid;
  if(raid?.site===A.zone.id&&pending(raid.site)){
   const m=entry(raid.site);
   // One complete fleet is required. Repeating an incomplete passage
   // cannot turn the same lead ship into three separate victories.
   if(m.caught!==raid.sunk){
    m.caught=raid.sunk;
    message(report(raid.site),false);
   }
  }
  const id=r.state.stop;
  if(!id||!pending(id)||get(id).site.kind!=='fish')return;
  const q=get(id),m=entry(id),last=life.state.catchSerial||0;
  if(m.serial===last)return;
  const before=m.caught;
  // Only new landings at this mark count, never purchases or old cargo.
  for(const event of life.state.catchEvents||[]){
   if(event.serial>m.serial&&event.fish&&event.anchored&&W.dist(event,q.site)<=q.site.r&&m.caught<q.need)m.caught++;
  }
  m.serial=last;if(m.caught>before)message(report(id),false);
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
