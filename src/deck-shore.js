/* Walkable harbor graph. Employment (ashore) and shore leave (portAway) are distinct. */
(function(root){
'use strict';
const locations={dock:{name:'登船栈桥',x:0,z:580},board:{name:'委托所',x:-130,z:180},market:{name:'补给集市',x:145,z:170},crew:{name:'水手酒馆',x:-150,z:-30},yard:{name:'修船工坊',x:240,z:310},story:{name:'灯塔与传闻',x:100,z:-140}};
const nodes={ship:{x:0,z:650},dock:locations.dock,pier:{x:0,z:310},square:{x:0,z:100},...locations};
const edges=[['ship','dock'],['dock','pier'],['pier','square'],['square','board'],['square','market'],['square','crew'],['square','story'],['pier','yard']];
function route(from,to){const q=[[from]],seen=new Set([from]);while(q.length){const p=q.shift(),last=p.at(-1);if(last===to)return p.slice(1);for(const e of edges){const n=e[0]===last?e[1]:e[1]===last?e[0]:null;if(n&&!seen.has(n)){seen.add(n);q.push([...p,n]);}}}return [];}
function create({ports,sim,rescue,onEnter=()=>{},onArrive=()=>{},onExit=()=>{}}){
 const state={port:null,actors:[],recalling:false,clock:0,service:null};
 const guards=new Set([1,3,7]);
 function enter(){state.port=ports.state.docked;nodes.ship.z=state.port==='b'?750:650;state.recalling=false;state.service=null;onEnter();state.actors=sim.crew.map(c=>({id:c.id,x:0,z:nodes.ship.z,node:'ship',path:[],wait:c.id*.8,kind:guards.has(c.id)?'guard':'disembark',action:guards.has(c.id)?'留船值守':'准备上岸',moving:false}));for(const c of sim.crew)c.portAway=false;go('dock');}
 function assign(a,to){a.destination=to;a.path=route(a.node,to);a.moving=!!a.path.length;}
 function go(to){if(!state.port||state.recalling||!locations[to])return false;state.service=null;const a=state.actors[6];if(a.node===to&&!a.path.length){state.service=to;if(to!=='dock')onArrive(to);return true;}if(a.path.length){a.path=[a.path[0],...route(a.path[0],to)];a.destination=to;}else assign(a,to);a.kind='captain';a.action='前往'+locations[to].name;sim.crew[6].portAway=true;return true;}
 function canUse(key){const a=state.actors[6];return !!state.port&&!state.recalling&&ports.safe()&&a&&!a.moving&&a.node===key;}
 function recall(){if(!state.port||!ports.safe())return false;state.recalling=true;state.service=null;for(const a of state.actors){if(!sim.crew[a.id].portAway)continue;if(a.path.length)a.path=[a.path[0],...route(a.path[0],'ship')];else assign(a,'ship');a.destination='ship';a.kind='return';a.action='召回 · 沿栈桥返船';}return true;}
 function update(dt){
  if(!ports.state.docked){if(state.port){for(const c of sim.crew)c.portAway=false;state.port=null;onExit();}return;}
  if(state.port!==ports.state.docked)enter();state.clock+=dt;
  for(const a of state.actors){const c=sim.crew[a.id],t=rescue.state.tasks[c.id];if(c.ashore){c.portAway=false;a.action='已解雇';continue;}
   if(t?.injured){c.portAway=false;a.kind='medical';a.action='留船接受治疗';continue;}
   if(guards.has(a.id)){if(t?.working&&!['patrol','bridge'].includes(t.kind)){a.kind='emergency';a.action=t.action;continue;}if(!state.recalling&&!c.moving&&(!a.guardAt||state.clock-a.guardAt>9)){a.guardAt=state.clock;const shift=Math.floor(state.clock/9)%2;sim.order?.(c.id,a.id===3?1:0,a.id===3?320:shift?440:210,a.id===3?0:shift?20:-20);}a.kind='guard';a.action=a.id===1?'留船 · 检查舱底与缆绳':a.id===3?'留船 · 医疗待命':'留船 · 舷边巡查';if(t){t.action=a.action;t.reason='行为树：靠泊 → 留守岗位 → 巡查 / 医疗';}continue;}
   if(a.path.length){c.portAway=true;const key=a.path[0],p=nodes[key],dx=p.x-a.x,dz=p.z-a.z,d=Math.hypot(dx,dz),step=dt*(a.id===6?105:65);a.moving=true;a.heading=Math.atan2(dx,dz);if(d<=step){a.x=p.x;a.z=p.z;a.node=key;a.path.shift();if(!a.path.length){a.moving=false;a.wait=6+a.id%5;if(key==='ship'){c.portAway=false;a.action='已回船待命';}else if(a.id===6){a.action='抵达'+locations[key]?.name;state.service=key;if(key!=='dock')onArrive(key);}else{a.kind='leisure';a.action=key==='market'?'采购鲜果':key==='crew'?'酒馆歇脚':key==='story'?'灯塔观海':'码头散步';}}}else{a.x+=dx/d*step;a.z+=dz/d*step;}}
   else if(a.id!==6&&!state.recalling){a.wait-=dt;if(a.wait<=0){const spots=['market','crew','story','board'],dest=spots[(Math.floor(state.clock/12)+a.id)%spots.length];assign(a,dest);a.kind=a.node==='ship'?'disembark':'wander';a.action='前往'+locations[dest].name;}}
   if(t&&c.portAway){t.action=a.action;t.reason='行为树：安全靠泊 → '+(state.recalling?'召回返船':a.id===6?'船长地点交互':a.moving?'沿道路上岸 / 散步':'岸上活动');}
  }
  if(state.recalling&&state.actors.every(a=>!sim.crew[a.id].portAway)){state.recalling=false;ports.leave();}
 }
 return {state,update,go,recall,canUse,locations,nodes,edges};
}
const api={create,locations,nodes,edges,route};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckShore=api;
})(typeof window==='undefined'?globalThis:window);
