/* The live cutaway and the shipyard use the same room boundaries. Ship
   coordinates run from stern to bow. Bulkheads below the rooms are the
   five independent water volumes used by DeckFlood. */
(function(root){
'use strict';
const Ships=root.DeckShips||(typeof require==='function'&&require('./deck-ships.js'));
const Supplies=root.DeckRefitSupplies||(typeof require==='function'&&require('./deck-refit-supplies.js'));
const Paint=root.DeckPaint||(typeof require==='function'&&require('./deck-paint.js'));
const max=6,materialStart=4;
const cost={ship:180,bay:90,room:60};
const rooms=[
 // deck, left, right, key, name, material, optional label position
 [-1,77,144,'wheelhouse','舵楼','steel'],
 [0,80,140,'captain','船长室','sailcloth',110],
 [0,140,219,'aftDeck','后甲板','ironwood',180],
 [0,219,382,'mainDeck','主甲板','ironwood',320],
 [0,382,544,'foreDeck','前甲板','ironwood',464],
 [1,98,178,'chart','海图室','ironwood'],
 [1,178,215,'aftStairs','后梯间','steel'],
 [1,215,381,'berths','寝舱','sailcloth'],
 [1,381,424,'foreStairs','前梯间','steel'],
 [1,424,511,'infirmary','医务舱','sailcloth',461],
 [2,135,300,'hold','货舱','ironwood',254],
 [2,300,381,'galley','厨房','steel'],
 [2,381,475,'magazine','弹药库','steel',443]
].map(([deck,a,b,key,name,material,center])=>({deck,a,b,key,name,material,center}));
const special={
 captain:['睡眠恢复','改善船长的床铺，让船长睡眠时消除更多疲劳。'],
 berths:['睡眠恢复','换上厚实吊床，让船员睡眠时消除更多疲劳。'],
 infirmary:['治疗速度','改良病床，船医治病和舱内包扎更快。'],
 galley:['烹饪速度','改良炉灶，厨师制作正餐更快。'],
 hold:['堵漏速度','分放堵漏楔和木板，船员就位后能更快封住破口。',6],
 magazine:['装填速度','改进送弹滑槽，加快舷炮手就位后的装填。',6]
};
const burnLoss={stat:'燃烧损耗',step:-8};
const ship=[
 ['hull','船板硬度','重击防穿率',8,'ironwood','完整或已修补的船板有机会把重击挡成裂纹。'],
 ['masts','桅杆硬度','桅杆受损',-6,'ironwood','加固全部桅杆，受击时损失更少耐久。'],
 ['sails','帆速','航行速度',6,'sailcloth','相同风况和帆位下，提高航行目标速度。'],
 ['fire','船体火抗','蔓延速度',-6,'steel','加装隔火板，减缓火势蔓延与船板烧损。'],
 ['pumps','排水泵','工作排水量',20,'steel','改良泵体，船员操作时每秒排出更多积水。']
].map(([key,name,stat,step,material,description])=>({key,name,stat,step,material,description,unit:'ship'}));
const bays=['艉舱','后舱','中舱','前舱','艏舱'].map((name,i)=>({
 unit:'bay',key:'bay'+i,name,stat:'破口进水',step:-8,material:'ironwood',
 description:'加固'+name+'内衬，减少本舱破口进水和冲击灌水。'
}));
const fittings=rooms.map(room=>{
 const [stat,description,step=10]=special[room.key]||['通行速度','清理通道与脚下障碍，加快船员在'+room.name+'的移动。',6];
 return {...room,unit:'room',stat,description,step};
});
const catalog=[...ship,...bays,...fittings];
const byKey=new Map(catalog.map(c=>[c.key,c]));
const rows=Object.fromEntries([-1,0,1,2].map(d=>[d,rooms.filter(r=>r.deck===d)]));
const cuts=Object.fromEntries(Object.entries(rows).map(([d,row])=>[d,row.slice(1).map(r=>r.a)]));
const available=(item,id)=>id!=='cutter2'||item.unit!=='room'||item.deck===0&&item.key!=='captain';
const initial=()=>Object.fromEntries(catalog.map(c=>[c.key,0]));
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const gradesValid=v=>record(v)&&Object.entries(v).every(([key,n])=>byKey.has(key)&&Number.isInteger(n)&&n>=0&&n<=max);
const hasLegacy=state=>Object.prototype.propertyIsEnumerable.call(state,'upgrades');
function valid(state){
 if(!Supplies.valid(state.materials))return false;
 const books=state.upgradesByShip;
 if(books===undefined)return !hasLegacy(state)||gradesValid(state.upgrades);
 return !hasLegacy(state)&&record(books)&&Object.entries(books).every(([id,grades])=>Ships.byId(id)&&gradesValid(grades));
}
// Legacy checkpoints have one set of grades. Assign it exactly once to
// the ship in service at departure. Even untouched ships get distinct rows.
function normalize(state,activeId='nemesis'){
 const books=state.upgradesByShip??{};
 if(hasLegacy(state)){
  books[activeId]=state.upgrades;
  delete state.upgrades;
 }
 state.upgradesByShip=Object.fromEntries(Ships.catalog.map(({id})=>[id,{...initial(),...books[id]}]));
 state.materials??=Supplies.create();
 Paint.normalize(state,Ships.catalog);
}
const percent=n=>(n>0?'+':'')+n+'%';
function create({state,motion,sim,damage,systems,flood,access,log,bad}){
 const currentShip=()=>Ships.byId(motion.state.shipId)||Ships.byId('nemesis');
 // The live UI and simulation see only the active ship. This accessor is
 // non-enumerable so saves contain only the per-ship ledger, never a second copy.
 Object.defineProperty(state,'upgrades',{configurable:true,get:()=>state.upgradesByShip[currentShip().id]});
 function quote(item,blocked){
  const {key,unit,name,stat,step,description,deck}=item;
  const level=state.upgrades[key],full=level>=max,target=level+1;
  const gold=full?0:cost[unit]*target;
  const futureMaterials=[item.material,...(key==='hull'?['steel']:[])].map((id,i)=>{
   const m=Supplies.list.find(s=>s.id===id);
   return {key:id,name:m.name,start:materialStart+i,have:state.materials[id],source:m.source+' · 抵达落锚 +'+m.qty};
  });
  const materials=full?[]:futureMaterials.map(m=>({...m,need:target-m.start+1})).filter(m=>m.need>0);
  const missing=materials.filter(m=>m.have<m.need);
  const reason=full?'已达最高等级':blocked||[
    ...(state.gold<gold?['金币差 '+(gold-state.gold)]:[]),
    ...missing.map(m=>m.name+'差 '+(m.need-m.have))
  ].join('、');
  const secondary=key==='fire'?{stat:burnLoss.stat,current:percent(level*burnLoss.step),
    next:full?null:percent(target*burnLoss.step)}:null;
  return {key,name,unit,deck,level,max,stat,current:percent(level*step),next:full?null:percent(target*step),secondary,
   description,gold,materials,futureMaterials,materialStart,ok:!reason,reason};
 }
 function refit(){
  const current=currentShip(),blocked=access();
  return {shipId:current.id,shipName:current.name,gold:state.gold,
   items:catalog.filter(item=>available(item,current.id)).map(item=>quote(item,blocked))};
 }
 function bonus(key){
  const item=byKey.get(key);
  return Math.abs(item.step)*state.upgrades[key]/100;
 }
 // The routes module uses the cuts to split long steps at room boundaries.
 function pace(deck,x){
  const row=rows[deck];
  if(!row)return 1;
  const room=row.find(r=>x<r.b)||row.at(-1);
  return !special[room.key]&&available(byKey.get(room.key),motion.state.shipId)?1+bonus(room.key):1;
 }
 pace.cuts=cuts;
 let repaint;
 function paintShip(id,colors){
  if(id!==currentShip().id)return bad('当前船只已变化，请重新打开船厂。');
  const blocked=access();
  if(blocked)return bad(blocked);
  if(!Paint.valid(colors))return bad('无效的部位或颜色，请重新选择。');
  state.paintByShip[id]=Paint.copy(colors);
  repaint?.(id,state.paintByShip[id]);
  return log(currentShip().name+' 已换上新涂装。');
 }
 function bindPaint(fn){repaint=fn;repaint(currentShip().id,state.paintByShip[currentShip().id]);}
 function apply(){
  repaint?.(currentShip().id,state.paintByShip[currentShip().id]);
  motion.state.speedBonus=bonus('sails');
  flood.pumpBonus=bonus('pumps');
  flood.bayGuard=bays.map(b=>bonus(b.key));
  if(damage?.state){
   damage.state.hullGuard=bonus('hull');
   damage.state.fireGuard=bonus('fire');
   damage.state.burnGuard=Math.abs(burnLoss.step)*state.upgrades.fire/100;
  }
  if(systems)systems.mastGuard=bonus('masts');
  if(sim){
   sim.roomPace=fittings.some(r=>!special[r.key]&&state.upgrades[r.key])?pace:null;
   sim.roomWork=key=>motion.state.shipId==='cutter2'?1:1+bonus(key);
  }
 }
 function upgrade(key,expectedLevel,expectedShipId){
  if(expectedShipId!==undefined&&expectedShipId!==currentShip().id)return bad('当前船只已更换，请重新选择改造部位。');
  const item=byKey.get(key);
  if(!item||!available(item,currentShip().id))return bad('当前船型没有这项改造。');
  if(!valid(state)||!Number.isInteger(state.upgrades?.[key])||!state.materials||!Number.isFinite(state.gold))return bad('无法核对船厂账目，本次未扣款。');
  const q=quote(item,access());
  if(expectedLevel!==undefined&&q.level!==expectedLevel)return bad('等级已变化，请核对新报价。');
  if(!q.ok)return bad(q.reason);
  // Re-quote under the current location gate. Do not trust DOM costs or
  // spend any part of a mixed recipe until all ingredients are present.
  state.gold-=q.gold;
  for(const m of q.materials)state.materials[m.key]-=m.need;
  state.upgrades[key]=q.level+1;
  apply();
  const paid=[q.gold+' 金币',...q.materials.map(m=>m.name+' ×'+m.need)].join('、');
  const gains=[q,q.secondary].filter(Boolean).map(g=>g.stat+' '+g.next).join('，');
  return log(q.name+'已强化至 '+(q.level+1)+' 级，'+gains+'。花费 '+paid+'。','refit');
 }
 function refitCount(id){
  return catalog.filter(item=>available(item,id)&&state.upgradesByShip[id]?.[item.key]>0).length;
 }
 return {refit,refitCount,upgrade,applyRefit:apply,paintShip,bindPaint,paintAccess:access};
}
const api={create,initial,normalize,valid,rooms};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckRefit=api;
})(typeof window==='undefined'?globalThis:window);
