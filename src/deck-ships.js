/* Ship ownership and embarkation. Reserve crew keep their employment. */
(function(root){
'use strict';
const catalog=[
 {id:'nemesis',name:'nemesis',type:'三桅旗舰',price:0,min:6,crew:16,scale:[1,1,1],masts:['aft','main','fore'],speed:1,description:'完整三层船体，适合全员分工与双舷战斗。',structure:['露天甲板 · 三桅帆装、舵楼、主甲板绞盘','生活甲板 · 寝舱、医务舱与炮位','底舱 · 物资、修复材料与排水设备']},
 {id:'brig8',name:'八人双桅船',type:'双桅巡航船',price:600,min:8,crew:8,scale:[.76,.9,.85],masts:['main','fore'],speed:1.06,description:'8人可完整运行；缩短船体，集中航海、帆缆与损管分工。',structure:['露天甲板 · 双桅帆装、舵楼与锚机','生活甲板 · 紧凑寝舱、医务与炮位','底舱 · 补给与排水设备']},
 {id:'cutter2',name:'双人小船',type:'单桅近海船',price:300,min:2,crew:2,scale:[.48,.78,.64],masts:['main'],speed:1.12,description:'船长和舵手即可航行。单桅开放甲板，船艉舵轮与轻锚；没有炮组与多层舱楼。',structure:['开放甲板 · 两人座板、艉部舵轮与轻锚','单桅帆装 · 一面主帆、近身拉索','船底空间 · 压舱与小型物资箱，无独立炮层']}
];
const byId=id=>catalog.find(s=>s.id===id);
const rank={captain:0,helmsman:1,boatswain:2,navigator:3,engineer:4,medic:5,carpenter:6,rigger:7,lookout:8,guard:9,loader:10,cook:11,scholar:12,sailor:13};
const compare=(a,b)=>(rank[a.role]??99)-(rank[b.role]??99)||a.id-b.id;
function create({ports,sim,rescue,motion,orders,wind,onChange=()=>{},notify=()=>{}}){
 const state={current:'nemesis',owned:['nemesis'],message:''};
 const current=()=>byId(state.current),employed=()=>sim.crew.filter(c=>!c.ashore||c.shipReserve);
 const fail=t=>{state.message=t;notify(t);return false;};
 const ready=()=>ports.safe()&&ports.state.phase==='moored';
 function buy(id){const s=byId(id);if(!ready())return fail('请在安全停靠后购船。');if(!s||state.owned.includes(id))return fail('该船已拥有或不可购买，本次未扣款。');if(ports.state.gold<s.price)return fail('金币不足，本次未扣款。');ports.state.gold-=s.price;state.owned.push(id);state.message='已购买'+s.name+'，支出 '+s.price+' 金币。选择出航人员后可换船。';notify(state.message);return true;}
 function suggest(id){const s=byId(id);return employed().sort(compare).slice(0,s?.crew||0).map(c=>c.id);}
 function check(id,ids){const s=byId(id);if(!ready())return '请在安全停靠后更换船只。';if(!s||!state.owned.includes(id))return '请先购买此船。';if(ports.repairCost())return '请先在船厂修复船体、设备并排空积水，再办理换船。';if(!Array.isArray(ids)||new Set(ids).size!==ids.length||ids.length<(['switch','transfer'].includes(motion.state.fteStage)?2:s.min)||ids.length>s.crew||![6,7].every(i=>ids.includes(i)))return '需保留船长与舵手，出航人数须为 '+s.min+'–'+s.crew+' 人。';if(ids.some(i=>!employed().some(c=>c.id===i)))return '人员状态已变化，请重新选择。';if(sim.crew.some(c=>rescue.state.tasks[c.id]?.injured||c.aerialReturn||c.lookoutDuty||c.captainOrder))return '请先让伤员及作业人员安全归岗。';return '';}
 function equip(id,ids){const error=check(id,ids);if(error)return fail(error);const selected=new Set(ids);orders.reset();
  for(const c of employed()){c.shipReserve=!selected.has(c.id);c.ashore=c.shipReserve;c.path=[];c.moving=false;c.ordered=c.shipReserve;c.portAway=false;rescue.override(c.id);Object.assign(rescue.state.tasks[c.id],{kind:c.shipReserve?'ashore':'patrol',action:c.shipReserve?'留港待命':'出航编制',working:false});}
  state.current=id;if(['switch','transfer'].includes(motion.state.fteStage))ports.state.fleetOffset=-520;Object.assign(motion.state,{shipId:id,shipScale:current().scale,shipSpeed:current().speed,shipMasts:current().masts,compactRig:id==='cutter2',anchored:true,speed:0,sail:0,targetSail:0});
  if(ports.state.docked==='a'&&ports.state.fleetOffset){motion.state.north=ports.port().north+ports.state.fleetOffset;motion.state.heading=180;}
  ports.minCrew=current().min;ports.maxCrew=current().crew;ports.applyRefit?.();onChange(current());state.message='已启用'+current().name+' · 出航 '+ids.length+' 人。留港船员保留契约及工资，可免费重新编入。';notify(state.message);return true;
 }
 function update(dt){if(!motion.state.compactRig)return;const active=[6,7].every(i=>!sim.crew[i].ashore&&!sim.crew[i].portAway&&!rescue.state.tasks[i]?.injured);motion.state.compactRigReady=active;if(active)for(const y of wind.state.yards)wind.pull(y.id,dt);}
 return {state,current,employed,buy,suggest,check,equip,update,ready};
}
const api={catalog,byId,rank,compare,create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckShips=api;
})(typeof window==='undefined'?globalThis:window);
