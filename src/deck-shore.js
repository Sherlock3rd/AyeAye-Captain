/* Walkable harbor graph. Employment and shore leave are separate states. */
(function(root){
'use strict';
const G=root.DeckHarborGeometry||(typeof require==='function'&&require('./deck-harbor-geometry.js'));
const locations=G.locations,nodes=G.layout('a').nodes,edges=G.layout('a').edges;
const residentNames={
 a:['米拉','老珀','伊芙','罗恩','阿灯','诺拉','阿洛'],
 b:['赛拉','铜胡子','蒂雅','赫克','守灯人','林恩','凯恩']
};
const indoor=key=>['board','market','crew','yard','story'].includes(key)?key+'Inside':key,serviceKey=key=>key.replace(/Inside$/,'');
function route(from,to){const q=[[from]],seen=new Set([from]);while(q.length){const p=q.shift(),last=p.at(-1);if(last===to)return p.slice(1);for(const e of edges){const n=e[0]===last?e[1]:e[1]===last?e[0]:null;if(n&&!seen.has(n)){seen.add(n);q.push([...p,n]);}}}return [];}
function create({ports,sim,rescue,onCommand=()=>{},onEnter=()=>{},onArrive=()=>{},onExit=()=>{},onTalk=()=>{}}){
 const nodes=structuredClone(G.layout('a').nodes),locations=structuredClone(G.locations);
 const state={port:null,actors:[],residents:[],recalling:false,urgent:false,recallSpeech:[],clock:0,service:null,talking:null,conversations:[],socialWait:3};
 const guards=new Set([1,3,4]);
 const random=a=>{a.seed=(Math.imul(a.seed,1664525)+1013904223)>>>0;return a.seed/4294967296};
 function actor(id,node,kind){const p=nodes[node];return {id,...p,node,path:[],kind,action:'歇脚',moving:false,heading:(id*2.4)%(Math.PI*2),seed:(id+31)*7919,speed:29+(id*13%14),stride:0,wait:1+id*.73,lane:(id%3-1)*6};}
 // Waiting crew live in the port until the captain accepts their return.
 // Their short outdoor beats join the same town paths as the residents.
 const shoreLeave=[
  ['crewFront',-237,37,-179,40],
  ['crewFront',-175,73,-116,86],
  ['square',-78,102,-22,81],
  ['storyFront',35,-8,68,-72],
  ['yardBend',107,40,57,34],
  ['yardTurn',228,87,252,92],
  ['yardFront',293,85,287,119],
  ['marketFront',184,244,149,266],
  ['marketFront',111,257,88,239],
  ['promenade',24,220,9,185],
  ['boardFront',-143,289,-117,306],
  ['boardTurn',-75,314,-27,309],
  ['square',-12,107,16,150],
  ['promenade',-15,208,-36,247]
 ];
 function stationVeterans(){
  let i=0;
  for(const a of state.actors){
   if(a.id===6||a.id===7)continue;
   const [node,x,z,u,v]=shoreLeave[i++];
   Object.assign(a,{node,x,z,veteran:true,kind:'veteran',action:'在晨潮港休整',
    wait:(a.id%5)*.73,stroll:[{x,z},{x:u,z:v}],stop:1});
  }
  // Leave the central aisle for the two visitors. The muster path starts
  // at the counter and goes via crewInside before crossing the threshold.
  const innkeeper=state.residents.find(a=>a.home==='crew');
  Object.assign(innkeeper,{x:nodes.crewInside.x-24,z:nodes.crewInside.z,heading:Math.PI/2});
 }
 function stepTo(a,p,dt){
  const dx=p.x-a.x,dz=p.z-a.z,d=Math.hypot(dx,dz);
  a.moving=d>.001;
  if(a.moving){
   const angle=Math.atan2(dx,dz)-a.heading;
   a.heading+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*14));
   a.stride+=d*.15;a.x=p.x;a.z=p.z;
  }
 }
 function stroll(a,dt){
  if((a.wait-=dt)>0)return;
  const dest=a.stroll[a.stop],d=Math.hypot(dest.x-a.x,dest.z-a.z);
  const u=Math.min(1,dt*17/Math.max(d,.001));
  stepTo(a,{x:a.x+(dest.x-a.x)*u,z:a.z+(dest.z-a.z)*u},dt);
  if(u===1){a.stop=1-a.stop;a.wait=1.5+random(a)*4;a.moving=false;}
 }
 const party=()=>[state.residents.find(r=>r.home==='crew'),...state.actors.filter(a=>![6,7].includes(a.id))];
 function plazaSlot(i){
  const row=i%3,col=Math.floor(i/3),plaza=nodes.dockPlaza;
  return {x:plaza.x-39+col*19+row*3,z:plaza.z+17-row*16};
 }
 function beginTransfer(){
  if(!state.escort||state.gathering)return;
  state.gathering=true;
  for(const [i,a] of party().entries()){
   const lane=-12+i%3*9,bend=nodes.dock.z+22,spot=plazaSlot(i);
   const path=[{x:a.x,z:a.z},nodes[a.node],...route(a.node,'pier').map(k=>nodes[k]),
    {x:lane,z:335},{x:lane,z:bend},{x:spot.x,z:bend},spot];
   let length=0;
   const legs=[];
   for(let j=1;j<path.length;j++){
    const from=path[j-1],to=path[j],d=Math.hypot(to.x-from.x,to.z-from.z);
    if(d>.001){legs.push({from,to,at:length,d});length+=d;}
   }
   a.muster={legs,length,delay:(i%3)*.08+Math.floor(i/3)*.22};
   a.action='赶往码头集合';a.moving=false;
  }
 }
 function gather(t,dt){
  // A redraw while paused must keep the current running pose.
  if(!state.gathering||dt<=0)return;
  state.clock+=dt;
  for(const a of party()){
   const {legs,length,delay}=a.muster;
   const progress=Math.max(0,Math.min(1,(t-delay)/(5.52-.65*delay)));
   const distance=progress*length;
   const {from,to,at,d}=legs.find(l=>l.at+l.d>=distance)||legs.at(-1);
   const u=Math.min(1,(distance-at)/d);
   stepTo(a,{x:from.x+(to.x-from.x)*u,z:from.z+(to.z-from.z)*u},dt);
   if(progress===1){a.node='dockPlaza';a.moving=false;a.action='等候船长';}
  }
 }
 function transferBerth(){
  // Rebase only the gangway. The ship moves to berth B but the same
  // people, including the innkeeper, stay in town coordinates.
  const x=ports.state.fleetOffset,z=G.layout(state.port).quayZ+26;
  nodes.ship.x=nodes.gangway.x=x;nodes.dock.z=nodes.gangway.z=z;
  locations.dock={...nodes.dock};state.escort=false;state.service='dock';
  for(const id of [6,7])sim.crew[id].portAway=true;
 }
 function enter(readyToSail=false){state.readyToSail=readyToSail;state.port=ports.state.docked;const layout=G.layout(state.port);Object.assign(nodes,structuredClone(layout.nodes));Object.assign(locations,structuredClone(layout.locations));const offset=state.port==='a'?(ports.state.fleetOffset||0):0;nodes.ship.x=nodes.gangway.x=offset;if(offset){nodes.dock.z+=26;nodes.gangway.z=nodes.dock.z;}locations.dock={...nodes.dock};state.recalling=false;state.urgent=false;state.recallSpeech=[];state.service=null;state.talking=null;state.conversations=[];state.socialWait=3;onEnter();state.actors=sim.crew.map(c=>actor(c.id,'ship',guards.has(c.id)?'guard':'disembark'));for(const c of sim.crew)c.portAway=false;
  state.escort=['approach','landing'].includes(root.DeckDemo?.fte?.state.stage);
  state.pendingService=null;state.gathering=false;
  if(state.escort){
   for(const a of state.actors.slice(6,8))Object.assign(a,escortPoint(a,'ship'),{heading:Math.PI});
  }
  const names=residentNames[state.port];
  state.residents=['board','market','crew','yard','story','square','dock'].map((node,i)=>Object.assign(actor(100+i,node,'resident'),{name:names[i],home:node,role:['委托官','商贩','酒馆老板','船匠','灯塔守望者','岛民','码头工'][i],stationary:i<5,wait:5+i*2,x:nodes[node].x+20,z:nodes[node].z+10}));for(const r of state.residents)if(indoor(r.home)!==r.home){r.node=indoor(r.home);r.x=nodes[r.home].x+(r.home==='crew'?-42:0);r.z=nodes[r.home].z+(r.home==='crew'?-57:-68);r.heading=r.home==='crew'?Math.PI/2:0;r.action=({board:'整理委托账册',market:'清点货架',crew:'擦拭吧台',yard:'打磨船板',story:'整理航海图'})[r.home];}
  if(state.escort&&state.port==='a')stationVeterans();
  if(!readyToSail)go('dock');
  else for(const a of state.actors){a.kind='aboard';a.action='在船上待命';}
 }
 function assign(a,to){
  to=indoor(to);a.destination=to;a.path=route(a.node,to);
  // The town is reached through berth A. Never cut diagonally across the water.
  if(a.node==='dock'&&a.path[0]==='pier'&&a.x<nodes.quayPass?.x)a.path.unshift('quayPass','dock');
  a.moving=!!a.path.length;
 }
 function reroute(a,to){
  to=indoor(to);
  if(a.path.length)a.path=[a.path[0],...route(a.path[0],to)];
  else assign(a,to);
  a.destination=to;
 }
 function go(to,talkId=null){if(!state.port||state.recalling||!locations[to])return false;state.readyToSail=false;state.service=null;state.talking=talkId;state.pendingService=null;
  if(state.escort&&(to==='dock'||to==='crew')){
   const mate=state.actors[7];mate.action=to==='crew'?'陪船长去酒馆':'跟随船长去码头';
   sim.crew[7].portAway=true;reroute(mate,to);
  }
  state.talkShown=false;const a=state.actors[6];a.kind='captain';a.action='前往'+locations[to].name;sim.crew[6].portAway=true;if(a.node===indoor(to)&&!a.path.length){arrive(a,to);return true;}reroute(a,to);return true;}
 function arrive(a,key){key=serviceKey(key);a.moving=false;a.wait=14+random(a)*24;if(key==='ship'){if(a.id<100)sim.crew[a.id].portAway=false;a.action='已回船待命';}else if(a.id===6){a.action='抵达'+locations[key]?.name;state.service=key;if(state.talking!=null){const r=state.residents.find(r=>r.id===state.talking);if(r)a.action='等候'+r.name;}else if(key!=='dock'){if(state.escort)state.pendingService=key;else onArrive(key);}}else{a.kind=a.id>=100?'resident':'leisure';a.action=key==='market'?'采购鲜果':key==='crew'?'酒馆歇脚':key==='story'?'灯塔观海':key==='board'?'阅读委托账册':key==='yard'?'观摩船匠修船':'码头散步';const host=state.residents.find(r=>r.home===key);a.heading=host?Math.atan2(host.x-a.x,host.z-a.z):random(a)*Math.PI*2;}}
 function canUse(key){const a=state.actors[6];return !!state.port&&!state.recalling&&ports.safe()&&a&&!a.moving&&serviceKey(a.node)===key;}
 function converse(id){const r=state.residents.find(r=>r.id===id);if(!r)return false;const key=locations[r.home]?r.home:'dock';if(!r.stationary)reroute(r,key);return go(key,id);}
 function dialogue(r){const other=state.port==='a'?'铁湾港':'晨潮港';return {title:r.name+' · '+r.role,lines:['欢迎来到'+ports.port().name+'，船长。',({board:'委托板上有捕鱼、运人、运货和清剿海盗的活。先备足补给，再接适合船员的航程。',market:'淡水、食物和木材都在集市。留点金币发工资，船员才有心情出海。',crew:'海上的人也要歇口气。招募、解雇和补发工资都来酒馆谈。',yard:'船壳、帆装和水泵都能检查。带伤出海可不划算。',story:'港口灯火入夜就亮。旧航海图的故事还没开始，眼下先把船照料好。',square:'我常去'+other+'走商。海峡外可不太平，遇上敌船要先脱离交战才能靠港。',dock:'港口周围是安全水域。召回岸上船员，收妥船锚后，再给舵手下航向。'})[r.home]],service:locations[r.home]&&r.home!=='dock'?r.home:null};}
 function recall(){
  if(!state.port||!ports.safe()||state.urgent)return false;
  const urgent=state.recalling;state.recalling=true;state.urgent=urgent;state.conversations=[];state.service=null;state.talking=null;
  // An idle sailor can have just received a shore route at the end of
  // update(), before walk() marks them ashore on the following frame.
  // Cancel the plan while still on the ship; otherwise preserve the current
  // walkway and turn back at its next junction.
  for(const a of state.actors){
   if(a.node==='ship'&&!sim.crew[a.id].portAway&&a.path.length){
    a.path=[];a.destination='ship';a.moving=false;a.action='留船待命';
   }
  }
  const pending=state.actors.filter(a=>sim.crew[a.id].portAway&&!sim.crew[a.id].ashore&&!rescue.state.tasks[a.id]?.injured);
  if(!urgent)onCommand('aboard');
  state.recallSpeech=[{id:6,text:urgent?'别磨蹭了！所有人立刻跑回船上！':'收拾东西，回船集合！',start:state.clock,until:state.clock+4.5}];
  const replies=urgent?['是，船长！这就跑！','酒杯放下了！马上到！','收到！别落下，跟我跑！','来了来了，栈桥上让一让！']:['收到，沿原路回船。','这就收拾，船上见。','告辞了，下次靠港再聊！'];
  for(const [i,a]of pending.entries()){
   if(!urgent)reroute(a,'ship');a.kind='return';a.action=urgent?'加急召回 · 跑步登船':'召回 · 沿栈桥返船';a.wait=0;
   if(a.id!==6){const start=state.clock+1.2+(i%4)*1.3;state.recallSpeech.push({id:a.id,text:urgent?(({crew:'酒杯放下了！马上到！',market:'东西拿齐了，这就跑！',yard:'工具收好了，马上归队！',board:'告示不看了，立刻回船！',story:'不看风景了！这就下去！'})[serviceKey(a.node)]||replies[i%replies.length]):replies[i%replies.length],start,until:start+3.5});}
  }
  return true;
 }
 // Paired offsets are measured from the same graph node. File through
 // the gangway and the narrow door, then walk abreast on the pier. Walking
 // these same positions in reverse lets Gibbs lead out without crossing.
 // The east edge narrows at the lamp on the pier (x=18, z=410).
 const abreast=[-16,-6,7,6];
 const escortOffsets={
  ship:[-5,-36,5,0],gangway:[-5,-21,5,13],dock:abreast,pier:abreast,
  promenade:abreast,square:abreast,crewFront:[-11,-10,11,10],
  crew:[-2,-17,5,16],crewInside:[0,-25,4,4]
 };
 function escortPoint(a,key){
  const slot=escortOffsets[key],i=a.id===6?0:2,p=nodes[key];
  return {x:p.x+slot[i],z:p.z+slot[i+1]};
 }
 function walkTogether(dt){
  if(!state.escort||state.recalling||state.gathering)return false;
  const pair=state.actors.slice(6,8),key=pair[0].path[0];
  if(!escortOffsets[key]||pair[1].path[0]!==key||pair.some(a=>sim.crew[a.id].ashore||rescue.state.tasks[a.id]?.injured))return false;
  if(dt<=0)return true;
  const to=pair.map(a=>escortPoint(a,key));
  const distance=Math.max(...pair.map((a,i)=>Math.hypot(to[i].x-a.x,to[i].z-a.z)));
  const speed=['ship','gangway'].includes(pair[0].node)?183:85;
  const t=distance<.001?1:Math.min(1,dt*speed/distance);
  for(const [i,a] of pair.entries()){
   const p=to[i];
   stepTo(a,G.move(state.port,a,{x:a.x+(p.x-a.x)*t,z:a.z+(p.z-a.z)*t}),dt);
  }
  if(t===1&&pair.every((a,i)=>Math.hypot(to[i].x-a.x,to[i].z-a.z)<.001)){
   for(const a of pair){a.node=key;a.path.shift();if(!a.path.length)arrive(a,key);}
  }
  return true;
 }
 function walk(a,dt){
  if(!a.path.length){a.moving=false;return;}
  const key=a.path[0],p=nodes[key],inside=key.endsWith('Inside');
  const lane=key==='ship'||key==='gangway'||inside||a.node.endsWith('Inside')||a.id===6?0:a.lane;
  const tx=p.x+lane+(inside&&a.id!==6?(a.id%3-1)*2:0);
  const tz=p.z+(key==='square'?a.lane:inside&&a.id!==6?a.id%3*3:0);
  const dx=tx-a.x,dz=tz-a.z,d=Math.hypot(dx,dz);
  const returning=state.recalling&&a.kind==='return'&&root.DeckDemo?.fte?.state.stage==='depart';
  const speed=(returning?190:a.id===6?85:a.speed)*(state.urgent&&a.id<100&&a.kind==='return'?2.8:1);
  const step=Math.min(d,dt*speed);a.moving=d>.01;let moved=0;
  if(d>.01){
   const aim=Math.atan2(dx,dz),turn=Math.atan2(Math.sin(aim-a.heading),Math.cos(aim-a.heading));a.heading+=turn*(1-Math.exp(-dt*8));
   const next=G.move(state.port,a,{x:a.x+dx/d*step,z:a.z+dz/d*step});moved=Math.hypot(next.x-a.x,next.z-a.z);
   a.x=next.x;a.z=next.z;a.stride+=moved*.15;a.moving=moved>.001;
  }
  if(d<=Math.max(.01,moved+.001)){a.node=key;a.path.shift();if(!a.path.length)arrive(a,key);}
 }
 // The reception is a single walk across the berth, independent of town NPC speeds.
 const receptionSeconds=5;
 function welcome(){
  if(!nodes.dockPlaza||state.welcome)return false;
  const assembled=state.gathering;state.gathering=false;
  const quay=G.layout(state.port).quayZ,x=nodes.gangway.x;
  state.welcome={at:state.clock,duration:receptionSeconds,progress:0};
  for(const id of [6,7]){
   // Stay at the unloading spot until the welcome is over.
   Object.assign(state.actors[id],{x:x+(id===7?24:0),z:quay+(id===7?19:-7),node:'dock',
    kind:id===6?'captain':'leisure',path:[],moving:false,heading:Math.PI/2,wait:10,action:'迎接老伙计'});
   sim.crew[id].portAway=true;
  }
  state.service='dock';
  for(const [i,a]of party().entries()){
   const row=i%3,col=Math.floor(i/3),lane=quay+17-row*11;
   const start=assembled?{x:a.x,z:a.z}:plazaSlot(i);delete a.muster;
   const turn={x:start.x-10,z:lane},end={x:x+40+col*19+row*4,z:lane+Math.sin(i*3.51)*2};
   Object.assign(a,start,{node:'dockPlaza',path:[],welcome:true,moving:true,heading:0,wait:10,
    welcomeStart:start,welcomeBend:turn,welcomeSpot:end,action:'走向船长',stride:i*1.7});
  }
  return true;
 }
 function welcomeWalk(a,dt){
  const w=state.welcome,start=a.welcomeStart,b=a.welcomeBend,end=a.welcomeSpot;
  const t=w.progress=Math.min(1,(state.clock-w.at)/w.duration+1e-9);
  // Form three files on the apron, then ease into the last two strides.
  const u=Math.min(1,t/.26),v=Math.max(0,(t-.26)/.74);
  const pace=v<.88?v/.94:1-(1-v)**2/(.24*.94);
  const next=G.move(state.port,a,{x:start.x+(b.x-start.x)*u+(end.x-b.x)*pace,z:start.z+(b.z-start.z)*u+(end.z-b.z)*pace});
  const dx=next.x-a.x,dz=next.z-a.z,d=Math.hypot(dx,dz);
  if(d>.0001){
   const angle=Math.atan2(dx,dz)-a.heading;
   a.heading+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*14));
   a.stride+=d*.16;a.x=next.x;a.z=next.z;
  }
  a.moving=t<1&&d>.0001;
  if(t>=1&&Math.hypot(a.x-end.x,a.z-end.z)<.01){
   const captain=state.actors[6];a.heading=Math.atan2(captain.x-a.x,captain.z-a.z);
   a.node='dock';a.action='在码头迎接船长';
  }
 }
 function welcomeReady(){
  return state.welcome?.progress===1&&canUse('dock')&&
   [...state.residents,...state.actors].every(a=>!a.welcome||a.node==='dock'&&!a.moving);
 }
 function finishWelcome(){
  state.welcome=null;
  for(const id of [6,7])sim.crew[id].portAway=true;
  // Gibbs goes back to his wheel while the captain heads inland.
  assign(state.actors[7],'ship');
  for(const a of [...state.residents,...state.actors])if(a.welcome){
   a.welcome=false;a.veteran=false;delete a.stroll;
   if(a.id>=100)assign(a,'crew');
   else{sim.crew[a.id].portAway=true;assign(a,'ship');}
  }
 }
 function update(dt,readyToSail=false){
  if(!ports.state.docked){if(state.port){for(const c of sim.crew)c.portAway=false;state.port=null;onExit();}return;}
  if(state.port!==ports.state.docked){state.welcome=null;enter(readyToSail);}state.clock+=dt;
  const paired=walkTogether(dt);
  for(const a of state.actors){const c=sim.crew[a.id],t=rescue.state.tasks[c.id];if(a.welcome){welcomeWalk(a,dt);continue;}if(a.veteran){if(!a.muster)stroll(a,dt);continue;}if(c.ashore||t?.injured){c.portAway=false;a.moving=false;a.path=[];a.action=c.shipReserve?'留港待命':c.ashore?'已解雇':'留船接受治疗';continue;}
   if(guards.has(a.id)&&!a.path.length){if(t?.working&&!['patrol','bridge','harbor'].includes(t.kind)){a.kind='emergency';a.action=t.action;continue;}if(!state.recalling&&!c.moving){a.wait-=dt;if(a.wait<=0){a.watch=((a.watch||0)+1)%3;a.wait=5+random(a)*14;const stops=a.id===3?[[1,320,0],[1,365,12],[1,290,0]]:a.id===1?[[2,250,0],[0,440,20],[1,210,-8]]:[[0,200,20],[0,390,-20],[0,290,0]];sim.order?.(c.id,...stops[a.watch]);}}a.kind='guard';a.action=a.id===1?'留船 · 巡查舱底与缆绳':a.id===3?'留船 · 照看医务舱':'留船 · 巡视甲板';if(t){t.action=a.action;t.reason='靠泊留守：巡查 → 检查 → 歇脚';}continue;}
   if(a.path.length){c.portAway=true;if(!paired||a.id!==6&&a.id!==7)walk(a,dt);}else if(!state.readyToSail&&a.id!==6&&!(state.escort&&a.id===7)&&!state.recalling){a.wait-=dt;if(a.wait<=0){const spots=['market','crew','story','board','yard','dock'].filter(k=>k!==serviceKey(a.node)),dest=spots[Math.floor(random(a)*spots.length)];assign(a,dest);a.action='前往'+locations[dest].name;}}
   if(t&&c.portAway){t.action=a.action;t.reason=state.recalling?(state.urgent?'船长催促 · 加速返船':'召回返船'):a.id===6?'船长地点交互':a.moving?'沿路散步':'岸上休息';}
  }
  if(state.pendingService){
   const mate=state.actors[7],key=state.pendingService;
   if(!mate.moving&&mate.node===indoor(key)){state.pendingService=null;onArrive(key);}
  }
  for(const a of state.residents){if(a.welcome){welcomeWalk(a,dt);continue;}if(a.path.length){walk(a,dt);continue;}if(a.stationary||a.welcome)continue;else if(state.talking!==a.id){a.wait-=dt;if(a.wait<=0){const spots=['dock','square','market','crew','board'].filter(k=>k!==a.node);assign(a,spots[Math.floor(random(a)*spots.length)]);}}}
  state.conversations=state.conversations.filter(c=>c.until>state.clock);state.socialWait-=dt;
  if(!root.DeckDemo?.fte?.active()&&!state.recalling&&state.socialWait<=0){state.socialWait=7;const visitor=state.actors.find(a=>a.id!==6&&(a.socialAt||0)<=state.clock&&sim.crew[a.id].portAway&&!a.moving&&!state.conversations.some(c=>c.a===a.id||c.b===a.id)&&state.residents.some(r=>!r.moving&&Math.hypot(r.x-a.x,r.z-a.z)<65));
   if(visitor){const r=state.residents.find(r=>!r.moving&&Math.hypot(r.x-visitor.x,r.z-visitor.z)<65),key=serviceKey(visitor.node),lines=({market:['老板，淡水和鲜果还够吗？','够的，上船前记得清点补给。'],crew:['这一趟风浪可真不小。','坐下来歇歇，热汤刚端上桌。'],board:['今天有什么适合我们的委托？','新告示在桌上，先看看航程。'],yard:['这块船板要顺着纹理修吗？','对，补缝之前先量好尺寸。'],story:['昨晚的灯火隔着雾也看得见。','我会一直守着灯塔，放心出海。']})[key]||['你们刚靠港？一路辛苦了。','多谢，等船长办完事再出航。'];visitor.socialAt=state.clock+35;visitor.heading=Math.atan2(r.x-visitor.x,r.z-visitor.z);r.heading=visitor.heading+Math.PI;visitor.wait=Math.max(visitor.wait,7);r.wait=Math.max(r.wait,7);state.conversations.push({a:visitor.id,b:r.id,start:state.clock,until:state.clock+6.5,lines,place:key});}
  }
  if(state.talking!=null&&!state.talkShown){const r=state.residents.find(r=>r.id===state.talking),a=state.actors[6];if(r&&!a.moving&&!r.moving&&Math.hypot(r.x-a.x,r.z-a.z)<65){state.talkShown=true;a.heading=Math.atan2(r.x-a.x,r.z-a.z);r.heading=a.heading+Math.PI;onTalk(r);}}
  if(state.recalling&&state.actors.every(a=>!sim.crew[a.id].portAway)){state.recalling=false;state.urgent=false;state.recallSpeech=[];ports.leave();}
 }
 return {beginTransfer,gather,transferBerth,welcome,welcomeReady,finishWelcome,state,update,go,recall,canUse,converse,dialogue,locations,nodes,edges};
}
const api={create,locations,nodes,edges,route,residentNames};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckShore=api;
})(typeof window==='undefined'?globalThis:window);
