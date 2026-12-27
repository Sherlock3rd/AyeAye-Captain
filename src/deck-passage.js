/* Chart space is aligned with the two real berths. Navigation stays in world coordinates. */
(function(root){
'use strict';
const W=root.DeckWorld||(typeof require==='function'&&require('./deck-world.js'));
const [start,end]=W.ports,length=W.dist(start,end);
const {project,lane:world}=W;
const node=(id,name,x,y,hint,bonus)=>({id,name,...world(x,y),hint,bonus});
const stages=[
 [start],
 [{...W.targets.fish,hint:'渔船接济 · 鲜食 +6',bonus:['raw',6]},node('wreck','沉钟浅滩',2050,-1150,'回收浮木 · 修材 +8',['timber',8])],
 [node('gate','双灯海峡',4100,0,'两路汇合 · 取得东段海图')],
 [{...W.targets.pirate,hint:'风暴航道 · 赏金 +90',bonus:['gold',90]},node('trade','白帆商道',6150,-1120,'商船接济 · 淡水 +12',['water',12])],
 [end]
];
const nodes=stages.flat(),halfWidth=x=>2350-1100*Math.max(0,1-Math.abs(x-4100)/1550);
const titles=['晨潮群岛','双灯海峡','风暴外海','铁湾引航','铁湾港'];
const extent={left:-2400,right:length+950};
function create({motion,ports,life,journal,notify}){
 const state={stage:0,path:['a'],edge:'',notice:''};
 const next=()=>stages[state.stage+1]||[];
 const current=()=>nodes.find(n=>n.id===state.path.at(-1));
 function required(){
  const m=ports.contracts().filter(m=>m.status==='active'&&!ports.ready(m.id)&&['fish','pirates'].includes(m.id)).sort((a,b)=>(a.id==='fish'?0:1)-(b.id==='fish'?0:1))[0];
  if(!m)return null;
  return m.id==='fish'?W.targets.fish:m.id==='pirates'?W.targets.pirate:null;
 }
 function pending(){return required()?.id===current().id;}
 function choices(){
  if(pending())return [current()];
  const lock=required();
  return next().some(p=>p.id===lock?.id)?next().filter(p=>p.id===lock.id):next();
 }
 function bounds(){
  const x=project(current()).x;
  return {left:state.stage?x-(state.stage===4?1550:950):extent.left,
   right:pending()?x+800:state.stage>=3?extent.right:Math.max(...next().map(p=>project(p).x))+460};
 }
 function restriction(p){
  const {x,y}=project(p),b=bounds();
  if(Math.abs(y)>halfWidth(x))return '无风带无法通航，请沿边线内侧航行';
  if(x<b.left)return '上一航段已封航';
  if(x>b.right)return pending()?'先完成本处委托，或在海图放弃':'先抵达本段航标，不能跨段航行';
  if(nodes.some(n=>n.id===p.id)&&!choices().some(n=>n.id===p.id))return '这条航线未开放，请选择点亮的航标';
  return '';
 }
 function advance(n){
  state.stage++;state.path.push(n.id);
  let gain='';
  if(n.bonus){
   const [key,qty]=n.bonus;
   if(key==='gold'){ports.state.gold+=qty;gain=' · 金币 +'+qty;}
   else{
    const amount=Math.min(qty,(life.capacities||root.DeckLife.capacities)[key]-life.state.stock[key]);
    if(amount>0)life.change(key,amount,n.name);
    gain=amount>0?' · '+({raw:'鲜食',timber:'修材',water:'淡水'})[key]+' +'+amount:' · 船仓已满';
   }
  }
  state.notice=n.id==='b'?'抵达铁湾港，航程完成'+(ports.state.mission?' · 请到委托所交付':''):'通过'+n.name+gain+(pending()?' · 完成当地委托后继续':' · 打开海图选择下一程');
  journal.record(state.notice,'navigation');notify(state.notice);
 }
 function update(){
  const a=motion.state;
  if(ports.state.docked){state.edge="";a.beltDrive=1;if(ports.state.docked==='b'&&state.stage===3)advance(end);return;}
  if(!['sailing','approaching'].includes(ports.state.phase))return;
  const q=project(a),b=bounds(),x=Math.max(b.left,Math.min(b.right,q.x)),width=halfWidth(x),y=Math.max(-width,Math.min(width,q.y));
  const edge=q.y!==y?'无风带 · 转向航道内侧':q.x!==x?'航段边界 · 请查看海图':'';
  if(edge){
   Object.assign(a,world(x,y));
   if(!state.edge)notify(edge);
  }
  state.edge=edge;
  a.beltDrive=.32+.68*Math.max(0,Math.min(1,(width-Math.abs(y))/330));
  if(ports.state.phase!=='sailing'||state.stage>=3||pending()||ports.inBattle()||a.anchored||ports.sinking())return;
  const n=choices().find(p=>W.dist(p,a)<=360);
  if(n){
   advance(n);
   const target=journal.state?.target;
   if(target&&target.id!==n.id&&restriction(target))journal.cancel();
  }
 }
 return {state,current,next,choices,required,pending,bounds,restriction,update};
}
const api={create,stages,nodes,project,world,halfWidth,titles,extent,length};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckPassage=api;
})(typeof window==='undefined'?globalThis:window);
