/* Harbor economy and contracts operate on existing simulation systems. */
(function(root){
'use strict';
const W=root.DeckWorld||(typeof require==='function'&&require('./deck-world.js'));
const goods={raw:4,food:6,water:2,rum:12,cargo:18,timber:5,ammo:3};
const offers=[{id:'fish',name:'银鳞渔场的鲜鱼',reward:180,description:'在银鳞渔场钓获 3 尾鱼，返回本港。',enemies:0},{id:'passengers',name:'三位远行的旅客',reward:320,description:'载 3 名旅客去另一港；途中 1 艘袭击船。',enemies:1},{id:'cargo',name:'封蜡下的贵重货箱',reward:650,description:'运送 10 箱封存货；途中两批共 5 艘袭击船。',enemies:5},{id:'pirates',name:'清剿黑鳍海盗团',reward:800,description:'前往黑帆锚地，击沉或俘获 3 艘目标船，返回本港。',enemies:3}];
function create({motion,life,journal,orders,voyage,duel,flood,sim,rescue,systems,damage,flooding,onPersonnel=()=>{},notify=()=>{}}){
 let api;
 const service=key=>!api?.locationGate||api.locationGate(key);
 const state={docked:'a',gold:900,mission:null,completed:[],serial:0,upgrades:{sails:0,pumps:0},markets:Object.fromEntries(W.ports.map(p=>[p.id,Object.fromEntries(Object.keys(goods).map(k=>[k,80]))])),message:'已系泊晨潮港，欢迎上岸整备。'};
 const bad=text=>{state.message=text;notify(text);return false},log=text=>{state.message=text;journal.record(text,'harbor');notify(text);return true},combat=()=>duel.all.some(d=>d.state.active&&!d.state.result),safe=()=>!!state.docked&&!combat()&&!flood.sinking;
 const port=()=>W.ports.find(p=>p.id===state.docked),nearest=()=>[...W.ports].sort((a,b)=>W.dist(a,motion.state)-W.dist(b,motion.state))[0];
 function moor(p){state.docked=p.id;motion.state.docked=true;journal.cancel();if(orders.reset)orders.reset();else orders.cancelQueue();Object.assign(motion.state,{north:p.north,east:p.east,speed:0,sail:0,targetSail:0,anchored:true});}
 moor(W.ports[0]);
 function dock(){const p=nearest();if(combat()||flood.sinking)return bad('交战或沉船时不能靠泊。');if(W.dist(p,motion.state)>240||motion.state.speed>=.7)return bad('请先抵达码头标记并减速到 0.7 节以下。');moor(p);log('系泊'+p.name+'，可以上岸整备。');return true;}
 function leave(){if(sim.crew.some(c=>c.portAway&&!c.ashore))return bad('船员仍在岸上，请先召回全员。');if(!safe())return bad('当前不能离港。');const name=port().name;state.docked=null;motion.state.docked=false;orders.issue('weigh');orders.issue('sail100');return log('离开'+name+'，起锚升帆。');}
 function price(key,sell=false){if(!Object.hasOwn(goods,key)||!port())return null;const shift=port().id==='b'?(key==='cargo'?1.3:key==='timber'?.85:1.12):1;return Math.max(1,Math.floor(goods[key]*shift*(sell?.65:1)));}
 function trade(key,quantity,sell=false){if(!service('market'))return bad('请船长前往补给集市。');if(!safe()||!Object.hasOwn(goods,key)||![1,5].includes(quantity))return bad('请在安全港按 1 或 5 单位交易。');const n=price(key,sell)*quantity,stock=state.markets[state.docked];if(sell?life.state.stock[key]<quantity:state.gold<n||stock[key]<quantity)return bad('资金或库存不足，本次没有成交。');if(!life.change(key,sell?-quantity:quantity,port().name+(sell?'出售':'购入')))return false;state.gold+=sell?n:-n;stock[key]+=sell?quantity:-quantity;return log((sell?'卖出':'购入')+quantity+' 单位物资，'+(sell?'收入':'支出')+n+' 金币。');}
 function accept(id){if(!service('board'))return bad('请船长前往委托所。');if(!safe()||state.mission)return bad('请在港口接单；先交付或放弃当前委托。');const o=offers.find(q=>q.id===id);if(!o)return false;const to=id==='fish'?W.targets.fish:id==='pirates'?W.targets.pirate:W.ports.find(p=>p.id!==state.docked);state.mission={...o,run:++state.serial,status:'active',from:state.docked,to:to.id,target:to,spawned:0,shipIds:[],defeated:[],caught:0,seenCatch:life.state.catchSerial||0,passengers:id==='passengers'?3:0,sealed:id==='cargo'?10:0};return log('接取委托：'+o.name+'。');}
 function abandon(){if(!state.mission)return false;state.mission=null;return log('委托已放弃，专属旅客与封存货物已清退；已出现的敌舰仍留在海上。');}
 function spawnOne(m){const ship=voyage.spawn(true);if(!ship)return false;ship.name=(m.id==='pirates'?'黑鳍海盗团':'委托袭击船')+' '+(m.spawned+1);ship.contract=m.run;ship.warned=true;ship.warnedAt=voyage.state.time;ship.age=0;m.shipIds.push(ship.id);m.spawned++;journal.record(ship.name+'截击航路！','danger');notify(ship.name+'截击航路！');return true;}
 function update(){
  accrueWages();
  motion.state.speedBonus=state.upgrades.sails*.06;flood.pumpBonus=state.upgrades.pumps*.2;
  if(state.docked){const p=port();Object.assign(motion.state,{north:p.north,east:p.east,speed:0,sail:0,targetSail:0,anchored:true});}
  const m=state.mission;if(!m||m.status!=='active')return;
  if(flood.sinking||duel.history.some(h=>['wreck','overrun'].includes(h.result)&&m.shipIds.includes(h.worldId))){m.status='failed';m.reason='舰船沉没或全员战败';log('委托失败：'+m.reason);return;}
  if(m.id==='fish'){const catches=life.state.catchEvents||[];for(const e of catches)if(e.serial>m.seenCatch&&e.fish&&W.dist(e,W.targets.fish)<=W.targets.fish.r)m.caught++;m.seenCatch=life.state.catchSerial||0;}
  for(const id of m.shipIds)if(!m.defeated.includes(id)&&duel.history.some(h=>h.worldId===id&&['sunk','captured'].includes(h.result)))m.defeated.push(id);
  if(m.id==='pirates')for(const id of [...m.shipIds])if(duel.history.some(h=>h.worldId===id&&['escape','lost'].includes(h.result))){m.shipIds.splice(m.shipIds.indexOf(id),1);m.spawned--;}
  if(state.docked)return;
  const from=W.ports.find(p=>p.id===m.from),travel=W.dist(from,motion.state),total=W.dist(from,m.target);
  let want=0;if(m.id==='passengers'&&travel>1000)want=1;
  if(m.id==='cargo')want=travel>total*.6?5:travel>1000?2:0;
  if(m.id==='pirates'&&W.dist(motion.state,m.target)<m.target.r)want=3;
  if(m.spawned<want&&W.ports.every(p=>W.dist(p,motion.state)>800))spawnOne(m);
 }
 function ready(){const m=state.mission;if(!m||m.status!=='active')return false;return m.id==='fish'?m.caught>=3:m.id==='pirates'?m.defeated.length>=3:m.spawned>=m.enemies;}
 function deliver(){if(!service('board'))return bad('请船长前往委托所交付。');const m=state.mission;if(!safe()||!m||!ready()||state.docked!==(['fish','pirates'].includes(m.id)?m.from:m.to))return bad('尚未满足目标、遭遇进度或交付港条件。');state.gold+=m.reward;state.completed.push({...m,status:'completed',day:life.state.day});state.mission=null;return log('委托完成：'+m.name+'，领取 '+m.reward+' 金币。');}
 function personnelCheck(id,hire){if(!service('crew'))return '请船长前往水手酒馆。';const c=sim.crew[id];if(!safe())return '请在安全港办理人事变更。';if(!c||Boolean(c.ashore)!==hire)return '此人员状态已变化，请重新选择。';if([6,7].includes(id))return '船长与舵手为固定岗位，不可解雇。';if(hire&&state.gold<120)return '招募需要 120 金币，当前金币不足。';if(!hire&&(state.wages?.owed[id]||0)>0)return '请先结清该船员欠薪。';if(!hire&&sim.crew.filter(p=>!p.ashore).length<=6)return '全船至少保留 6 人，当前不能继续解雇。';if(!hire&&(rescue.state.tasks[id]?.injured||rescue.state.transports?.some(t=>t.patient===id||t.helpers.includes(id))||c.aerialReturn||c.lookoutDuty||c.captainOrder))return '请先让伤员、值守和作业人员安全归岗。';return '';}
 function personnel(id,hire){const reason=personnelCheck(id,hire);if(reason)return bad(reason);const c=sim.crew[id];onPersonnel(c,hire);c.ashore=!hire;c.path=[];c.moving=false;c.ordered=!hire;delete c.lookoutDuty;delete c.captainOrder;rescue.override(id);Object.assign(rescue.state.tasks[id],{kind:hire?'patrol':'ashore',action:hire?'重新入列':'已离船',working:false});if(hire)state.gold-=120;return log(c.name+(hire?'重新受雇上船。':'已办理解雇并离船。'));}
 function repairCost(){return Math.ceil((damage.state.health<100?(100-damage.state.health)*2:0)+Object.values(systems.parts).reduce((a,p)=>a+(100-p.hp)*.5,0)+(flood.total||0)*200);}
 function repair(){if(!service('yard'))return bad('请船长前往修船工坊。');const cost=repairCost();if(!safe()||!cost||state.gold<cost)return bad(cost?'维修资金不足或当前不在安全港。':'船体及设备完好，无需维修。');state.gold-=cost;damage.repair();systems.reset();flooding.reset();return log('船厂修复船壳、桅杆、船舵并排空积水，花费 '+cost+' 金币。');}
 function upgrade(key){if(!service('yard'))return bad('请船长前往修船工坊。');if(!safe()||!Object.hasOwn(state.upgrades,key))return false;const level=state.upgrades[key],cost=180*(level+1);if(level>=3||state.gold<cost)return bad('已达改造上限或资金不足。');state.gold-=cost;state.upgrades[key]++;update();return log((key==='sails'?'帆装':'排水泵')+'改造达到 '+(level+1)+' 级。');}
 const wages=state.wages={lastDay:life.state.day,owed:{},ledger:[],paid:0};
 function wage(c){return c.id===6?0:({helmsman:10,medic:12,engineer:12,navigator:10,boatswain:10,carpenter:9}[c.role]||6);}
 function dailyWages(){return sim.crew.filter(c=>!c.ashore).reduce((n,c)=>n+wage(c),0);}
 function accrueWages(){if(!state.wages)return;while(wages.lastDay<life.state.day){wages.lastDay++;for(const c of sim.crew)if(!c.ashore)wages.owed[c.id]=(wages.owed[c.id]||0)+wage(c);payWages(true);}}
 function debt(){return Object.values(wages.owed).reduce((a,b)=>a+b,0);}
 function payWages(auto=false){if(!auto&&!service('crew'))return bad('请船长前往水手酒馆补发工资。');const total=debt();if(!total)return auto?true:bad('当前没有欠薪。');if(state.gold<total){if(auto)log('金币不足：欠薪 '+total+'，补足后在酒馆补发。');return auto?false:bad('金币不足以结清欠薪。');}state.gold-=total;wages.paid+=total;wages.ledger.unshift({day:life.state.day,amount:total});wages.ledger.length=Math.min(20,wages.ledger.length);wages.owed={};return log('发放船员工资 '+total+' 金币。');}
 return api={personnelCheck,wage,dailyWages,debt,payWages,state,port,nearest,safe,dock,leave,price,trade,accept,abandon,update,ready,deliver,personnel,repairCost,repair,upgrade,offers};
}
const api={create,offers,goods};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckPorts=api;
})(typeof window==='undefined'?globalThis:window);
