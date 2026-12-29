/* Small staged encounters own ordinary jobs; emergency dispatch can preempt them. */
(function(root){
'use strict';
const names={cards:'甲板牌局',brawl:'甲板斗殴',romance:'背风处的悄悄话'};
const scripts={
 cards:[
  ['船长，单还是双？先说好，输了得学鸽子。','小点声。上回真飞来两只。','我怎么记得只有一只？','另一只是船长。'],
  ['这把赌什么？','照旧。学鸽子，得拍翅膀。','上次可没说要拍翅膀。','谁叫你光动嘴，连猫都不抬头。'],
  ['猜单还是双？手可不许往下摸。','你把牌举高点。','怎么，怕我换牌？','嗯，刚才我就是这么赢的。']
 ],
 brawl:[
  ['刚才那炮，你说差了多少？','一条船。','你再说一遍。','怎么，离近了你就打得着了？'],
  ['把你那句“差一点”收回去。','好。差挺远的。','来，咱俩空手试试。','等你半天了。'],
  ['你跟他们说，我连桶都打不中？','我可没这么说。','那你笑什么？','你站桶里，兴许行。']
 ],
 romance:[
  ['你把手摊开。','一枚贝壳？','嗯。挑了俩，咱们一人一个。','那你先别把手拿走。'],
  ['下回靠港，你想去哪儿？','上回捡贝壳那片滩吧。','那儿就剩石头了。','我知道。你还去吗？'],
  ['你怎么又来这儿吹风？','这儿背风。','……我知道。','明天也来吹吗？']
 ]
};
function create({sim,tasks,needs,jobs,assign,cancel,available,combat,meeting,wound,say=()=>{},onCoo=()=>{},event=()=>{},random=Math.random,captainBusy=()=>false}){
 const state={active:null,last:null,nextIn:32,serial:0,rotation:0,enabled:true};
 const preferred={cards:[12,14],brawl:[4,10],romance:[5,15]};
 const places={cards:[[325,-22],[347,-22]],brawl:[[448,-22],[471,-22]],romance:[[241,24],[263,24]]};
 function eligible(c){return available(c)&&!jobs.has(c.id)&&!needs[c.id].sick&&needs[c.id].hunger<65&&needs[c.id].fatigue<55;}
 const rounds={cards:0,brawl:0,romance:0};
 function line(e,n,beat){
  // Keep all four turns together when a crewmate stands in for a regular.
  if(e.scene==null)e.scene=rounds[e.kind]++%scripts[e.kind].length;
  say(e.actors[n],scripts[e.kind][e.scene][beat*2+n],e.actors[1-n]);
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
  if(!p)return false;e.crewResult=null;e.captain={path:sim.crew[6].path,input:sim.crew[6].inputSerial||0};say(e.actors[0],'给船长挪挪！猜单还是双？输的学鸽子。',6);return true;
 }
 function guess(parity){
  const e=state.active,c=sim.crew[6];if(!e||e.kind!=='cards'||e.phase!=='play'||!e.captain||e.result||c.moving||!['odd','even'].includes(parity)||combat())return null;
  if(c.path!==e.captain.path||c.deck!==0||Math.hypot(c.x-sim.crew[e.actors[0]].x,c.z-sim.crew[e.actors[0]].z)>52)return null;
  const card=1+Math.floor(random()*10),won=(card%2===1)===(parity==='odd');e.round++;e.result={card,won,parity,loser:won?e.actors[0]:6};e.reveal=0;e.cheered=false;e.loser=e.result.loser;onCoo(e.loser);
  say(e.actors[0],`翻牌，${card}点！`+(won?'好，算你赢。咕咕——咕！':'船长，该你叫了。大点声。'),6);
  say(6,won?'等会儿，这声我得记下来。':'咕咕——咕。行了啊，别往日志里写。',e.actors[0]);return e.result;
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
  if(e.result){e.reveal+=dt;if(e.reveal>=2&&!e.cheered){e.cheered=true;say(e.actors[1],e.result.won?'桅杆上还真有一只在回你呢！':'写什么？今天船上多了只戴帽子的鸽子？',6);}}
  if(e.kind==='brawl'&&e.elapsed>=15){const loser=e.actors[random()<.5?0:1],winner=e.actors.find(id=>id!==loser);e.loser=loser;say(winner,'哎，真疼啊？来个人，帮我抬去医务舱！',loser);finish('胜负已分，伤员交由救护');wound(loser,'斗殴落败，等待抬去医务舱');}
  else if(e.kind==='romance'&&e.elapsed>=24)finish('贝壳收好，各自归岗');
  else if(e.kind==='cards'&&e.elapsed>(e.captain?150:70))finish('收牌归岗');
 }
 return {state,start,update,finish,join,guess,nextRound,leaveCaptain};
}
const api={create,names};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckSocial=api;
})(typeof window==='undefined'?globalThis:window);
