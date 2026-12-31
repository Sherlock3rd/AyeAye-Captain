/* Walkable harbor graph. Employment and shore leave are separate states. */
(function(root){
'use strict';
const G=root.DeckHarborGeometry||(typeof require==='function'&&require('./deck-harbor-geometry.js'));
const locations=G.locations,nodes=G.layout('a').nodes,edges=G.layout('a').edges;
// Each visitor has an ordinary and an urgent answer, plus a conversation with a local.
const ashore=`
灯都没灭呢，就叫咱们上船啦？ 布鲁斯，前面我领路！ 到这儿还会有人等末班船吗？ 你爹那条船开多久，就等多久。
我拿了颗旧钉，这就回去。 毛子，工具先扔给我！ 借我听听这块木头的响。 你跟你师父一样，摸两下还要敲两下。
劳驾把方子写背面，我该走啦。 肯特，盘子撂下！跑了！ 十六个人吃饭，得支几张桌？ 你们那张桌子，往两头再各挤一个。
谁脚上起泡了，路上找我。 当心栈桥！摔了我还得背你！ 以前义诊棚总备着姜糖。 现在也是。走时揣两块。
我等后头那个，没耽误吧？ 然宝，跑快点儿！ 你看见刚才那大嗓门没？ 那位也在找你。说要还你半杯酒。
钟响第二声我就到。 隼尾，快！我听见船长在喊！ 这儿夜里也能听见回声吗？ 能。你下回晚上来，喊我一声。
一会儿还坐一桌。 回船，快！ 窗边那桌还能坐下十六个吗？ 给你们拼好了，就缺你来。
来了船长。还欠着酒呢，我记得。 让让！你们还得靠我掌舵！ 能先欠两壶酒吗？ 我认得你们船长。也认得你的欠条。
我把尺寸记下就回去。 马星，抓紧了！咱们跑！ 有张旧桌子，我想找截木头配它。 你小时候刻了名字那张？我还认得。
给我留根绳，我很快就到。 我先到栈桥等你们！ 这儿的绳结怎么跟我学的不一样？ 坐下，教我你的，我也教你一招。
肯特走了没？我还得跟他算一炮。 肯特，咱俩比到船头！ 旧炮台现在谁在值更？ 你走后那口钟，就没再敲准过。
我瞧见船长了，马上回去。 栈桥上还有人！我去喊！ 原来从岸边也看得见桅顶。 看得见。上回你挥手，我还挥回去了。
账对完了。等我把零钱收好。 找零下回拿！先跑了！ 这回零头怎么少一个？ 你同伴拿去买糖了，给你也留了一颗。
我压队，你们先走。 听到的往后传！跑步回船！ 交班的时候，你们也点两遍名？ 我们不点名，数桌上有几双筷子。
白糖！要想跟来就自己飞呀！ 橘子！快把账本夹紧！ 你们管那只海鸥叫什么？ 不知道。你一喊白糖，它倒真回头。
我认得船头那盏灯，这就来。 星禾，看我手势！往这儿跑！ 灯塔上还缺守夜的吗？ 你想回去？那怎么老朝船上看？
`.trim().split('\n').map(line=>line.split(' '));
const residentNames={
 a:['米拉','老珀','伊芙',null,'阿灯','诺拉','阿洛'],
 b:['赛拉','铜胡子','蒂雅',null,'守灯人','林恩','凯恩']
};
const indoor=key=>['board','market','crew','story'].includes(key)?key+'Inside':key,serviceKey=key=>key.replace(/Inside$/,'');
function route(from,to){const q=[[from]],seen=new Set([from]);while(q.length){const p=q.shift(),last=p.at(-1);if(last===to)return p.slice(1);for(const e of edges){const n=e[0]===last?e[1]:e[1]===last?e[0]:null;if(n&&!seen.has(n)){seen.add(n);q.push([...p,n]);}}}return [];}
function create({ports,sim,rescue,onCommand=()=>{},onEnter=()=>{},onArrive=()=>{},onExit=()=>{},onTalk=()=>{},canSpeak=()=>true}){
 const {duration,beat}=(root.DeckTalk||require('./deck-talk.js')).timing;
 const nodes=structuredClone(G.layout('a').nodes),locations=structuredClone(G.locations);
 const state={port:null,actors:[],residents:[],recalling:false,urgent:false,recallSpeech:[],clock:0,service:null,talking:null,conversations:[],socialWait:3,readingTime:0,speech:null};
 let serial=0,nextLine=0;
 // Keep one reading clock for the speech bubble and the recall caption.
 // It follows real play time even when the crew walk at accelerated speed.
 function speak(id,text,recall=false){
  const start=state.readingTime;
  state.speech={serial:++serial,id,text,start,until:start+duration,recall,urgent:recall&&state.urgent};
  nextLine=start+beat;
 }
 // A roof can hide the beginning of an exchange. Start its reading time
 // on the first successful placement, once only. Recall has a caption.
 function shown(){
  const s=state.speech;
  if(!s||s.shown||s.recall)return;
  s.shown=true;
  const delay=state.readingTime-s.start;
  s.start+=delay;s.until+=delay;nextLine+=delay;
  if(state.conversations.length)state.conversations[0].until+=delay;
 }
 function recallLine(){
  if(state.speech||state.readingTime<nextLine||!canSpeak())return;
  while(state.recallSpeech.length){
   const {id,text}=state.recallSpeech.shift();
   if(id!==6&&(!sim.crew[id].portAway||sim.crew[id].ashore||rescue.state.tasks[id]?.injured))continue;
   speak(id,text,true);break;
  }
 }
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
  ['eastBend',107,40,57,34],
  ['eastTurn',228,87,252,92],
  ['eastWalk',293,85,287,119],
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
  state.speech=null;nextLine=state.readingTime;
  state.escort=['approach','landing'].includes(root.DeckDemo?.fte?.state.stage);
  state.pendingService=null;state.gathering=false;state.walkIn=null;state.firstDeparture=false;
  if(state.escort){
   for(const a of state.actors.slice(6,8))Object.assign(a,escortPoint(a,'ship'),{heading:Math.PI});
  }
  const names=residentNames[state.port];
  // Keep dialogue and portrait IDs stable after moving the shipwright offshore.
  state.residents=['board','market','crew',null,'story','square','dock'].flatMap((node,i)=>node?[Object.assign(actor(100+i,node,'resident'),{name:names[i],home:node,role:['委托官','商贩','酒馆老板',null,'灯塔守望者','岛民','码头工'][i],stationary:i<5,wait:5+i*2,x:nodes[node].x+20,z:nodes[node].z+10})]:[]);for(const r of state.residents)if(indoor(r.home)!==r.home){r.node=indoor(r.home);r.x=nodes[r.home].x+(r.home==='crew'?-42:0);r.z=nodes[r.home].z+(r.home==='crew'?-57:-68);r.heading=r.home==='crew'?Math.PI/2:0;r.action=({board:'整理委托账册',market:'清点货架',crew:'擦拭吧台',yard:'打磨船板',story:'整理航海图'})[r.home];}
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
 // The first landing still takes the whole gangway. Once on shore, the
 // camera leads to the destination before the hidden stretch is omitted.
 // Keep the remaining real road, paired offsets and normal arrival callbacks.
 function startWalkIn(to){
  if(state.port!=='a')return;
  const stage=root.DeckDemo?.fte?.state.stage,a=state.actors[6];
  const pair=state.escort&&(stage==='tavern'&&to==='crew'&&a.node==='dock'||
   stage==='returnDock'&&to==='dock'&&a.node==='crewInside');
  const office=stage==='world'&&to==='board'&&a.node==='dock';
  const ship=stage==='depart'&&to==='ship'&&a.node==='boardInside';
  if(!pair&&!office&&!ship)return;
  // The office is already framed before its sign can be tapped.
  // Hold both feet and the walking animation until the new view settles.
  const pan=office?.16:1.6;
  state.walkIn={to,elapsed:0,pan,lead:pan+.28,cut:false};
  for(const a of state.actors.slice(6,pair?8:7))a.moving=false;
 }
 function advanceWalkIn(dt){
  const trip=state.walkIn;
  if(!trip||!dt)return;
  trip.elapsed+=dt;
  if(trip.cut||trip.elapsed<trip.lead)return;
  const {to}=trip;
  const walkers=state.actors.slice(6,to==='crew'||to==='dock'?8:7);
  // Each start is measured along the existing path, just outside the
  // destination shot. Do not skip a service, a door or the boarding ramp.
  const [from,next,remaining]={
   crew:['square','crewFront',118],dock:['pier','dock',221],
   board:['dock','pier',115],ship:['dock','gangway',306]
  }[to];
  const marks=walkers.map(a=>{
   const index=a.path.indexOf(next);
   if(index<0||(index?a.path[index-1]:a.node)!==from)return null;
   const point=k=>walkers.length===2?escortPoint(a,k):nodes[k];
   const p=point(from),q=point(next),dx=q.x-p.x,dz=q.z-p.z;
   const k=1-remaining/Math.hypot(dx,dz);
   const pos={x:p.x+dx*k,z:p.z+dz*k};
   if(k<0||!G.walkable(state.port,pos))return null;
   // The office turn is on the pier itself. Stop at that junction
   // instead of passing it, walking ten units back and turning again.
   const path=a.path.slice(to==='board'?index+1:index);
   return {...pos,node:from,path,moving:true,heading:Math.atan2(dx,dz)};
  });
  if(marks.some(m=>!m)){state.walkIn=null;return;}
  walkers.forEach((a,i)=>Object.assign(a,marks[i]));
  trip.cut=true;trip.cutAt=trip.elapsed;
 }
 function go(to,talkId=null){if(!state.port||state.recalling||state.walkIn||!locations[to])return false;state.readyToSail=false;state.service=null;state.talking=talkId;state.pendingService=null;
  if(state.escort&&(to==='dock'||to==='crew')){
   const mate=state.actors[7];mate.action=to==='crew'?'陪船长去酒馆':'跟随船长去码头';
   sim.crew[7].portAway=true;reroute(mate,to);
  }
  state.talkShown=false;const a=state.actors[6];a.kind='captain';a.action='前往'+locations[to].name;sim.crew[6].portAway=true;if(a.node===indoor(to)&&!a.path.length){arrive(a,to);return true;}reroute(a,to);
  if(talkId==null)startWalkIn(to);
  return true;
 }
 function arrive(a,key){if(a.id===6)state.walkIn=null;key=serviceKey(key);a.moving=false;a.wait=14+random(a)*24;if(key==='ship'){if(a.id<100)sim.crew[a.id].portAway=false;a.action='已回船待命';}else if(a.id===6){a.action='抵达'+locations[key]?.name;state.service=key;if(state.talking!=null){const r=state.residents.find(r=>r.id===state.talking);if(r)a.action='等候'+r.name;}else if(key!=='dock'){if(state.escort)state.pendingService=key;else onArrive(key);}}else{a.kind=a.id>=100?'resident':'leisure';a.action=key==='market'?'采购鲜果':key==='crew'?'酒馆歇脚':key==='story'?'灯塔观海':key==='board'?'阅读委托账册':'码头散步';const host=state.residents.find(r=>r.home===key);a.heading=host?Math.atan2(host.x-a.x,host.z-a.z):random(a)*Math.PI*2;}}
 function canUse(key){const a=state.actors[6];return !!state.port&&!state.recalling&&ports.safe()&&a&&!a.moving&&serviceKey(a.node)===key;}
 function converse(id){const r=state.residents.find(r=>r.id===id);if(!r)return false;const key=locations[r.home]?r.home:'dock';if(!r.stationary)reroute(r,key);return go(key,id);}
 function dialogue(r){const other=state.port==='a'?'铁湾港':'晨潮港';return {title:r.name+' · '+r.role,lines:['欢迎来到'+ports.port().name+'，船长。',({board:'委托板上有捕鱼、运人、运货和清剿海盗的活。先备足补给，再接适合船员的航程。',market:'淡水、食物和木材都在集市。留点金币发工资，船员才有心情出海。',crew:'海上的人也要歇口气。给大伙儿叫轮酒，还是听听邻岛的行情？',story:'港口灯火入夜就亮。旧航海图的故事还没开始，眼下先把船照料好。',square:'我常去'+other+'走商。海峡外可不太平，遇上敌船要先脱离交战才能靠港。',dock:'港口周围是安全水域。召回岸上船员，收妥船锚后，再给舵手下航向。'})[r.home]],service:locations[r.home]&&r.home!=='dock'?r.home:null};}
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
  // Accelerate immediately but let the current reply finish before the next call.
  state.recallSpeech=[{id:6,text:urgent?'快！全员跑步回船，别落下人！':'回船啦！还有谁没跟老朋友道别？'}];
  for(const a of pending){
   // Turn back on the plank itself instead of walking against returning crew.
   if(a.node==='ship'&&a.path[0]==='gangway'){a.path=['ship'];a.destination='ship';}
   else if(a.node==='gangway'&&a.path[0]==='dock'){a.path=['gangway','ship'];a.destination='ship';}
   else if(!urgent)reroute(a,'ship');
   a.kind='return';a.action=urgent?'加急召回 · 跑步登船':'召回 · 沿栈桥返船';a.wait=0;
   if(a.id!==6)state.recallSpeech.push({id:a.id,text:ashore[a.id][urgent?1:0]});
  }
  if(!urgent)startWalkIn('ship');
  recallLine();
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
 // The approach and the plank meet at a right angle. Measure signed
 // distance to that corner so only one sailor turns onto it at a time.
 function returnStep(a,step){
  const at=nodes.gangway;
  const distance=b=>(b.path[0]==='ship'?-1:1)*Math.hypot(b.x-at.x,b.z-at.z);
  const here=distance(a);
  for(const b of state.actors){
   if(b===a||!sim.crew[b.id].portAway||b.kind!=='return'||
      (b.path[0]!=='ship'&&b.path[0]!=='gangway'))continue;
   const gap=here-distance(b);
   if(gap>0||gap===0&&b.id<a.id)step=Math.min(step,Math.max(0,gap-20));
  }
  return step;
 }
 function walk(a,dt){
  if(!a.path.length){a.moving=false;return;}
  if(a.boardAt!=null&&state.clock<a.boardAt){a.moving=false;return;}
  const key=a.path[0],p=nodes[key],inside=key.endsWith('Inside');
  const lane=key==='ship'||key==='gangway'||inside||a.node.endsWith('Inside')||a.id===6?0:a.lane;
  const tx=p.x+lane+(inside&&a.id!==6?(a.id%3-1)*2:0);
  const tz=p.z+(key==='square'?a.lane:inside&&a.id!==6?a.id%3*3:0);
  const dx=tx-a.x,dz=tz-a.z,d=Math.hypot(dx,dz);
  const returning=state.recalling&&a.kind==='return'&&root.DeckDemo?.fte?.state.stage==='depart';
  const boardingSpeed=state.firstDeparture?90:64;
  const speed=(a.boardAt!=null?boardingSpeed:returning?190:a.id===6?85:a.speed)*(state.urgent&&a.id<100&&a.kind==='return'?2.8:1);
  let step=Math.min(d,dt*speed);
  if(state.recalling&&a.kind==='return'&&(key==='gangway'||key==='ship'))step=returnStep(a,step);
  a.moving=d>.01;let moved=0;
  if(d>.01){
   const aim=Math.atan2(dx,dz),turn=Math.atan2(Math.sin(aim-a.heading),Math.cos(aim-a.heading));a.heading+=turn*(1-Math.exp(-dt*8));
   const next=G.move(state.port,a,{x:a.x+dx/d*step,z:a.z+dz/d*step});moved=Math.hypot(next.x-a.x,next.z-a.z);
   a.x=next.x;a.z=next.z;a.stride+=moved*.15;a.moving=moved>.001;
  }
  if(d<=Math.max(.01,moved+.001)){a.node=key;a.path.shift();if(!a.path.length){delete a.boardAt;arrive(a,key);}}
 }
 // The reception is a single walk across the berth, independent of town NPC speeds.
 function welcome(duration=5){
  if(!nodes.dockPlaza||state.welcome)return false;
  const assembled=state.gathering;state.gathering=false;
  const quay=G.layout(state.port).quayZ,x=nodes.gangway.x;
  state.welcome={at:state.clock,duration,progress:0};
  for(const id of [6,7]){
   // Stay at the unloading spot until the welcome is over.
   Object.assign(state.actors[id],{x:x+(id===7?24:0),z:quay+(id===7?19:-7),node:'dock',
    kind:id===6?'captain':'leisure',path:[],moving:false,heading:Math.PI/2,wait:10,action:'迎接老伙计'});
   sim.crew[id].portAway=true;
  }
  state.service='dock';
  for(const [i,a]of party().entries()){
   const row=i%3,col=Math.floor(i/3),lane=quay+18-row*16;
   const start=assembled?{x:a.x,z:a.z}:plazaSlot(i);delete a.muster;
   const turn={x:start.x-10,z:lane},end={x:x+40+col*18+row*4,z:lane+Math.sin(i*3.51)*.5};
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
 function finishWelcome(firstDeparture=false){
  state.welcome=null;state.firstDeparture=firstDeparture;
  for(const id of [6,7])sim.crew[id].portAway=true;
  // Gibbs leads the files from the near end of the quay. Use a common
  // pace on the single gangway so faster sailors cannot overtake him.
  const line=[state.actors[7]];
  for(const a of [...state.residents,...state.actors])if(a.welcome){
   a.welcome=false;a.veteran=false;delete a.stroll;
   if(a.id>=100)assign(a,'crew');
   else{sim.crew[a.id].portAway=true;line.push(a);}
  }
  for(const [i,a] of line.entries()){
   assign(a,'ship');
   // Keep roughly the same file spacing when the first trip to the
   // office is shortened. Sailors who have boarded stay aboard for departure.
   a.boardAt=state.clock+i*(firstDeparture?.29:.42);
   a.moving=i===0;
  }
 }
 function update(dt,readyToSail=false,readingDt=dt){
  if(!ports.state.docked){if(state.port){for(const c of sim.crew)c.portAway=false;state.port=null;state.walkIn=null;state.speech=null;state.conversations=[];state.recallSpeech=[];onExit();}return;}
  if(state.port!==ports.state.docked){state.welcome=null;enter(readyToSail);}state.clock+=dt;state.readingTime+=readingDt;
  if(state.speech&&state.readingTime>=state.speech.until)state.speech=null;
  const waiting=state.walkIn&&!state.walkIn.cut;
  const paired=waiting?state.escort:walkTogether(dt);
  for(const a of state.actors){const c=sim.crew[a.id],t=rescue.state.tasks[c.id];if(c.recital){c.portAway=false;a.action='留船演奏';continue;}if(a.welcome){welcomeWalk(a,dt);continue;}if(a.veteran){if(!a.muster)stroll(a,dt);continue;}if(c.ashore||t?.injured){c.portAway=false;a.moving=false;a.path=[];a.action=c.shipReserve?'留港待命':c.ashore?'已解雇':'留船接受治疗';continue;}
   if(guards.has(a.id)&&!a.path.length){if(t?.working&&!['patrol','bridge','harbor'].includes(t.kind)){a.kind='emergency';a.action=t.action;continue;}if(!state.recalling&&!c.moving){a.wait-=dt;if(a.wait<=0){a.watch=((a.watch||0)+1)%3;a.wait=5+random(a)*14;const stops=a.id===3?[[1,320,0],[1,365,12],[1,290,0]]:a.id===1?[[2,250,0],[0,440,20],[1,210,-8]]:[[0,200,20],[0,390,-20],[0,290,0]];sim.order?.(c.id,...stops[a.watch]);}}a.kind='guard';a.action=a.id===1?'留船 · 巡查舱底与缆绳':a.id===3?'留船 · 照看医务舱':'留船 · 巡视甲板';if(t){t.action=a.action;t.reason='靠泊留守：巡查 → 检查 → 歇脚';}continue;}
   if(a.path.length){c.portAway=true;if(!(waiting&&a.id===6)&&(!paired||a.id!==6&&a.id!==7))walk(a,dt);}else if(!state.firstDeparture&&!state.readyToSail&&a.id!==6&&!(state.escort&&a.id===7)&&!state.recalling){a.wait-=dt;if(a.wait<=0&&state.conversations[0]?.a!==a.id){const spots=['market','crew','story','board','dock'].filter(k=>k!==serviceKey(a.node)),dest=spots[Math.floor(random(a)*spots.length)];assign(a,dest);a.action='前往'+locations[dest].name;}}
   if(t&&c.portAway){t.action=a.action;t.reason=state.recalling?(state.urgent?'船长催促 · 加速返船':'召回返船'):a.id===6?'船长地点交互':a.moving?'沿路散步':'岸上休息';}
  }
  advanceWalkIn(dt);
  if(state.pendingService){
   const mate=state.actors[7],key=state.pendingService;
   if(!mate.moving&&mate.node===indoor(key)){state.pendingService=null;onArrive(key);}
  }
  for(const a of state.residents){if(a.welcome){welcomeWalk(a,dt);continue;}if(a.path.length){walk(a,dt);continue;}if(a.stationary||a.welcome)continue;else if(state.talking!==a.id){a.wait-=dt;if(a.wait<=0&&state.conversations[0]?.b!==a.id){const spots=['dock','square','market','crew','board'].filter(k=>k!==a.node);assign(a,spots[Math.floor(random(a)*spots.length)]);}}}
  const conversation=state.conversations[0];
  if(conversation){
   const {a,b,lines}=conversation,r=state.residents.find(q=>q.id===b);
   if(!sim.crew[a].portAway||!r||r.moving||state.talking===b||state.readingTime>=conversation.until)state.conversations=[];
   else if(!conversation.answered&&state.readingTime>=nextLine){
    speak(b,lines[1]);conversation.answered=true;conversation.until=state.speech.until;
   }
  }
  state.socialWait-=readingDt;
  if(!root.DeckDemo?.fte?.active()&&!state.recalling&&!state.conversations.length&&state.socialWait<=0&&state.readingTime>=nextLine&&canSpeak()){
   state.socialWait=7;
   const nearby=a=>state.residents.find(r=>!r.moving&&r.id!==state.talking&&Math.hypot(r.x-a.x,r.z-a.z)<65);
   const visitor=state.actors.find(a=>a.id!==6&&(a.socialAt||0)<=state.clock&&sim.crew[a.id].portAway&&!a.moving&&nearby(a));
   if(visitor){
    const r=nearby(visitor),key=serviceKey(visitor.node);
    const lines=ashore[visitor.id].slice(2);
    visitor.socialAt=state.clock+35;visitor.heading=Math.atan2(r.x-visitor.x,r.z-visitor.z);r.heading=visitor.heading+Math.PI;
    state.socialWait=2*beat;
    speak(visitor.id,lines[0]);
    state.conversations.push({a:visitor.id,b:r.id,start:state.readingTime,until:nextLine+duration,lines,place:key});
   }
  }
  if(state.talking!=null&&!state.talkShown){const r=state.residents.find(r=>r.id===state.talking),a=state.actors[6];if(r&&!a.moving&&!r.moving&&Math.hypot(r.x-a.x,r.z-a.z)<65){state.talkShown=true;a.heading=Math.atan2(r.x-a.x,r.z-a.z);r.heading=a.heading+Math.PI;onTalk(r);}}
  if(state.recalling){
   if(state.actors.every(a=>!sim.crew[a.id].portAway)){state.recalling=false;state.urgent=false;state.speech=null;state.recallSpeech=[];ports.leave();}
   else recallLine();
  }
 }
 return {beginTransfer,gather,transferBerth,welcome,welcomeReady,finishWelcome,state,update,go,recall,canUse,converse,dialogue,locations,nodes,edges,shown,
  get busy(){return !!state.port&&(state.recalling||state.readingTime<nextLine)}};
}
const api={create,locations,nodes,edges,route,residentNames};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckShore=api;
})(typeof window==='undefined'?globalThis:window);
