/* Small staged encounters own ordinary jobs; emergency dispatch can preempt them. */
(function(root){
'use strict';
const names={cards:'甲板牌局',brawl:'甲板斗殴',romance:'背风处的悄悄话'};
const scripts={
 cards:[['铜铃',["牌里可没藏火药。船长，来猜这张是单是双？","先扣牌，再下注——赌个面子就够了。"]],['栀子',["输的人学鸽子叫！这规矩连船长也得认。","喂，手离牌远点，我在渔船上见过这招！"]]],
 brawl:[['铁鸥',["谁说我刚才那炮打偏了？站出来！","收起家伙，拿拳头说话！别碰船壳。"]],['白浪',["炮烟散了再吹牛！我可数着呢。","行，输了别赖甲板打滑！"]]],
 romance:[['星禾',["海图上没画这个位置……我是说，你身边。","这枚贝壳留给你，别跟铜铃放进公库。"]],['隼尾',["灯塔也有照不到的地方。我陪你看。","收到了。下次靠港，我给它系根结实的绳。"]]]
};
function create({sim,tasks,needs,jobs,assign,cancel,available,combat,meeting,wound,say=()=>{},onCoo=()=>{},event=()=>{},random=Math.random,captainBusy=()=>false}){
 const state={active:null,last:null,nextIn:32,serial:0,rotation:0,enabled:true};
 const preferred={cards:[12,14],brawl:[4,10],romance:[5,15]};
 const places={cards:[[325,-22],[347,-22]],brawl:[[448,-22],[471,-22]],romance:[[241,24],[263,24]]};
 function eligible(c){return available(c)&&!jobs.has(c.id)&&!needs[c.id].sick&&needs[c.id].hunger<65&&needs[c.id].fatigue<55;}
 function line(e,n,beat){const id=e.actors[n],other=e.actors[1-n],entry=scripts[e.kind][n];
  const exact=sim.crew[id].name===entry[0];
  const fallback={cards:['船长，牌已扣好，猜单还是双？','输了就学鸽子叫，别耍赖！'],brawl:['把刀收好，咱俩用拳头算账！','来吧，输的可别赖浪头！'],romance:['这枚贝壳留给你，下次靠港再找一枚。','好。下次值夜，我来陪你。']};
  say(id,exact?entry[1][beat]:fallback[e.kind][n],other);
 }
 function leaveCaptain(){const e=state.active;if(!e?.captain)return;const c=sim.crew[6];if(c.path===e.captain.path){sim.release(6);Object.assign(tasks[6],{kind:'bridge',working:false,action:'待命'})}e.captain=null;}
 function finish(reason='散场'){
  const e=state.active;if(!e)return;leaveCaptain();
  for(const id of e.actors){delete sim.crew[id].socialEvent;if(jobs.get(id)?.social===e.id)cancel(id);}
  state.last={id:e.id,kind:e.kind,reason,result:e.result,loser:e.loser};state.active=null;state.nextIn=25+random()*20;event(names[e.kind]+'：'+reason);
 }
 function start(kind){
  if(!names[kind]||state.active||combat()||['gathering','open'].includes(meeting().phase)||tasks.some(t=>t.injured||['rescue','fire','pump','patch'].includes(t.kind)))return false;
  const pool=sim.crew.filter(eligible),actors=[];
  for(const want of preferred[kind]){const c=pool.find(c=>c.id===want&&!actors.includes(c.id))||pool.find(c=>!actors.includes(c.id));if(!c)return false;actors.push(c.id)}
  const e={id:++state.serial,kind,actors,phase:'gather',elapsed:0,travel:0,round:0,result:null,captain:null};state.active=e;
  for(let n=0;n<2;n++){const [x,z]=places[kind][n],j=assign(sim.crew[actors[n]],kind,{deck:0,x,z},{social:e.id});if(!j){finish('工位拥挤，稍后再聚');return false}j.x=j.landing.x;j.z=j.landing.z;sim.crew[actors[n]].socialEvent=e.id;}
  event(names[kind]+'开始集合');return true;
 }
 function join(){
  const e=state.active;if(!e||e.kind!=='cards'||e.phase!=='play'||e.captain||captainBusy()||combat()||needs[6].sick)return false;
  cancel(6);const a=sim.crew[e.actors[0]],b=sim.crew[e.actors[1]],p=sim.order(6,0,(a.x+b.x)/2,8,{autonomous:true});
  if(!p)return false;e.crewResult=null;e.captain={path:sim.crew[6].path,input:sim.crew[6].inputSerial||0};say(e.actors[0],'给船长让个地方！不碰船上的公款，只赌一声鸽子叫。',6);return true;
 }
 function guess(parity){
  const e=state.active,c=sim.crew[6];if(!e||e.kind!=='cards'||e.phase!=='play'||!e.captain||e.result||c.moving||!['odd','even'].includes(parity)||combat())return null;
  if(c.path!==e.captain.path||c.deck!==0||Math.hypot(c.x-sim.crew[e.actors[0]].x,c.z-sim.crew[e.actors[0]].z)>52)return null;
  const card=1+Math.floor(random()*10),won=(card%2===1)===(parity==='odd');e.round++;e.result={card,won,parity,loser:won?e.actors[0]:6};e.reveal=0;e.cheered=false;e.loser=e.result.loser;onCoo(e.loser);
  say(e.actors[0],`翻牌，${card}点！`+(won?'船长猜中了！咕咕——咕！':'船长也有走眼的时候！来，学声鸽子给大伙听。'),6);
  say(6,won?'听见没？本船长今天连浪头都押得准！':'咕咕——咕！愿赌服输。谁敢把这声记进航海日志？',e.actors[0]);return e.result;
 }
 function nextRound(){const e=state.active;if(!e?.result||e.reveal<2)return false;e.result=null;return true;}
 function update(dt){
  if(!(dt>0))return;
  let e=state.active;
  if(!e){if(state.enabled){state.nextIn-=dt;if(state.nextIn<=0){const kind=Object.keys(names)[state.rotation%3];if(start(kind))state.rotation++;else state.nextIn=5;}}return;}
  if(combat()||['gathering','open'].includes(meeting().phase)||e.actors.some(id=>jobs.get(id)?.social!==e.id||tasks[id].injured||needs[id].sick||sim.crew[id].path!==jobs.get(id)?.path)){finish('有正事，收场归岗');return;}
  e.travel+=dt;
  const ready=e.actors.every(id=>{const c=sim.crew[id],j=jobs.get(id);return !c.moving&&c.deck===0&&Math.hypot(c.x-j.x,c.z-j.z)<3});
  if(!ready){if(e.travel>40)finish('有人没到，改日再聚');return;}
  if(e.phase==='gather'){e.phase='play';line(e,0,0);}
  e.elapsed+=dt;
  if(e.elapsed>=3&&!e.answer){e.answer=true;line(e,1,0)}
  if(e.elapsed>=8&&!e.exchange){e.exchange=true;line(e,0,1);}
  if(e.elapsed>=11&&!e.reply){e.reply=true;line(e,1,1);}
  for(const id of e.actors){const j=jobs.get(id);j.elapsed=e.elapsed;Object.assign(tasks[id],{kind:e.kind,action:names[e.kind],reason:'同伴互动 · '+names[e.kind],working:true,progress:Math.min(1,e.elapsed/16)});}
  if(e.captain){const c=sim.crew[6];if(c.path!==e.captain.path||(c.inputSerial||0)!==e.captain.input||captainBusy())leaveCaptain();else Object.assign(tasks[6],{kind:'cards',working:!c.moving,action:c.moving?'前往牌局':'与船员猜单双'});}
  // Without the captain, one sailor calls odd and the other turns the card.
  // A later human player still gets a fresh, unrevealed hand.
  if(e.kind==='cards'&&!e.captain&&!e.round&&!e.crewResult&&e.elapsed>=16){
   const card=1+Math.floor(random()*10),n=card%2?0:1;
   e.loser=e.actors[n];e.crewResult={loser:e.loser,card};e.reveal=0;
   say(e.loser,card+' 点，我输了！咕咕——咕！',e.actors[1-n]);onCoo(e.loser);
  }
  if(e.crewResult)e.reveal+=dt;
  if(e.result){e.reveal+=dt;if(e.reveal>=2&&!e.cheered){e.cheered=true;say(e.actors[1],e.result.won?'这声学得像！差点以为有信鸽落在桅杆上。':'哈哈，船长这声能把鱼群全叫来！再猜一张？',6);}}
  if(e.kind==='brawl'&&e.elapsed>=15){const loser=e.actors[random()<.5?0:1],winner=e.actors.find(id=>id!==loser);e.loser=loser;say(winner,'停手！来搭把手，把他抬去闻舟那儿。',loser);finish('胜负已分，伤员交由救护');wound(loser,'斗殴落败，等待抬去医务舱');}
  else if(e.kind==='romance'&&e.elapsed>=24)finish('贝壳收好，各自归岗');
  else if(e.kind==='cards'&&e.elapsed>(e.captain?150:70))finish('收牌归岗');
 }
 return {state,start,update,finish,join,guess,nextRound,leaveCaptain};
}
const api={create,names};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckSocial=api;
})(typeof window==='undefined'?globalThis:window);
