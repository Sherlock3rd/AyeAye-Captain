/* Match only compatible game clients. File/Pages builds communicate between
   windows of the same game. The optional room launcher relays the exact same
   messages between browsers. Neither transport reads a campaign or identity. */
(function(root){
'use strict';
const waitMs=30000,chunk=3,rules=10;
const actions=new Set(['sail0','sail50','sail100','anchor','weigh',
 'ready','rush','fullSpeed','volley','solid','fireball','chain',
 'autoFire','silent']);
const id=()=>Array.from(crypto.getRandomValues(new Uint32Array(3)),v=>v.toString(16).padStart(8,'0')).join('');
const valid=v=>typeof v==='string'&&/^[a-f0-9]{24}$/.test(v);
function open(me,receive,status){
 if(location.pathname==='/pvp-room.html'&&/^https?:$/.test(location.protocol)){
   const endpoint='/pvp/stream/'+me,stream=new EventSource(endpoint);
   stream.onmessage=e=>{
     let packet;
     try{packet=JSON.parse(e.data);}catch{return;}
     receive(packet);
   };
   let pending=Promise.resolve();
   return {
     send(msg){
       pending=pending.then(()=>fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
         body:JSON.stringify(msg),keepalive:msg.type==='leave'})).catch(()=>{});
     },
     close(){stream.close();}
   };
 }
 // Remember which route first reached each captain. Even if the same
 // two windows also meet online, an order travels over one route only.
 let channel,cloud;
 const routes=new Map(),network=root.DeckPvpCloud;
 function route(packet,via){
   if(!valid(packet?.from)||packet.from===me)return;
   if(packet.type!=='seek'&&packet.to!==me)return;
   if(!routes.has(packet.from))routes.set(packet.from,via);
   if(routes.get(packet.from)===via)receive(packet);
 }
 const online=network?.enabled(location);
 const pool=online?network.lobby(location):location.pathname.replace(/\/index\.html$/,'/');
 if(root.BroadcastChannel){
   try{
     channel=new BroadcastChannel('ayeaye.duel.v9:'+pool);
     channel.onmessage=e=>route(e.data,'local');
   }catch{channel=null;}
 }
 if(online)cloud=network.connect(me,msg=>route(msg,'cloud'),status);
 return {
   send(msg){
     if(!msg.to||routes.get(msg.to)==='cloud')cloud?.send(msg);
     if(!msg.to||routes.get(msg.to)==='local')channel?.postMessage(msg);
   },
   lock(peer){
     if(routes.get(peer)==='cloud'){channel?.close();channel=null;cloud?.lock(peer);}
     else{cloud?.close();cloud=null;}
   },
   close(){channel?.close();cloud?.close();}
 };
}
function create({seed,onSearch,onMatch,onLoss,onStatus=()=>{},now=()=>performance.now(),connect=open,identify=id,
  schedule=setInterval,unschedule=clearInterval}){
 let me=null,peer=null,role=null,bus=null,mode='off',start=0,until=0,advertise=0,last=0;
 let interval=null,game=null,frame=0,step=0,checkAt=0,commands=[];
 const local=new Map(),remote=new Map();
 function send(type,to,body){
   bus?.send({type,from:me,to,...body});
 }
 function close(notify=true){
   if(notify&&peer)send('leave',peer);
   if(interval!==null)unschedule(interval);
   interval=null;bus?.close();bus=null;
   peer=me=role=game=null;mode='off';frame=step=0;
   local.clear();remote.clear();commands=[];
 }
 function fail(reason){
   close();onLoss(reason);
 }
 function expire(time){
   if(mode!=='search'||time-start<=waitMs)return false;
   close();mode='ai';onMatch(null);return true;
 }
 function paired(index,shared){
   mode='player';last=now();checkAt=last;
   bus?.lock?.(peer);
   game={index,seed:shared>>>0};
   onMatch(game);
 }
 function input(msg){
   const n=msg.n;
   if(!Number.isSafeInteger(n)||n<frame||n>frame+3||remote.has(n)||
      ![-1,0,1].includes(msg.turn)||!Array.isArray(msg.keys)||msg.keys.length>12||
      msg.keys.some(k=>!actions.has(k))||
      (msg.check!==undefined&&(typeof msg.check!=='string'||msg.check.length>400)))return;
   remote.set(n,msg);last=now();
 }
 function receive(msg){
   if(!msg||typeof msg!=='object'||!valid(msg.from)||msg.from===me||
      (msg.type!=='seek'&&msg.to!==me))return;
   if(mode==='player'){
     if(msg.from!==peer)return;
     if(msg.type==='leave')fail('对手已离开');
     else if(msg.type==='input')input(msg);
     return;
   }
   const time=now();
   if(mode!=='search'||expire(time))return;
   const who=msg.from;
   if(peer&&peer!==who)return;
   // A single proposer per pair, with a short reservation. A third captain
   // cannot steal either side while the invitation travels in both directions.
   if(msg.type==='seek'&&!peer&&me<who){
     role='host';peer=who;until=time+2100;send('offer',peer,{rules});
   }else if(msg.type==='offer'&&!peer&&me>who){
     // The same relay also serves older tabs. Reject a different damage
     // model before starting a countdown that cannot stay in lockstep.
     if(msg.rules!==rules)return fail('双方战斗版本不同，请刷新游戏');
     role='guest';peer=who;until=time+2100;send('accept',peer,{rules});
   }else if(msg.type==='accept'&&peer===who&&role==='host'){
     if(msg.rules!==rules)return fail('双方战斗版本不同，请刷新游戏');
     role='confirm';send('confirm',peer,{seed:seed>>>0});
   }else if(msg.type==='confirm'&&peer===who&&role==='guest'&&Number.isSafeInteger(msg.seed)){
     send('joined',peer);paired(1,msg.seed);
   }else if(msg.type==='joined'&&peer===who&&role==='confirm'){
     paired(0,seed);
   }else if(msg.type==='leave'&&peer===who){
     role=peer=null;advertise=0;
   }
 }
 function pulse(){
   const time=now();
   if(mode==='player'){
     if(time-last>=waitMs)fail('与对手的连接已中断');
     return;
   }
   if(mode!=='search'||expire(time))return;
   if(peer&&time>=until){send('leave',peer);peer=role=null;advertise=0;}
   onSearch(Math.max(0,time-start)/1000);
   if(!peer&&time>=advertise){
     advertise=time+480;send('seek',null);
   }
 }
 function search(){
   close();
   start=now();me=identify();mode='search';advertise=0;
   const ticket=me;
   // The 30 second fallback also works in privacy modes without local
   // messaging. A stale message from a cancelled ticket is never reused.
   try{
     bus=connect(me,msg=>{if(me===ticket)receive(msg)},s=>{
       if(me===ticket&&mode==='search')onStatus(s);
     });
   }catch{bus=null;onStatus('匹配服务暂不可用');}
   interval=schedule(pulse,100);pulse();
 }
 function command(key){
   if(mode!=='player')return false;
   if(commands.length<12&&actions.has(key))commands.push(key);
   return true;
 }
 // Each captain submits three simulation ticks at once. One packet of
 // look-ahead hides transport latency. Neither side can simulate a missing
 // input as neutral, nor can a slow display spend additional ammunition.
 function advance(turn,compare){
   if(mode!=='player')return null;
   // The intro countdown intentionally has no input. Start measuring
   // the first wait only once this captain has sent a control packet.
   if(frame===0&&!local.has(0))checkAt=now();
   const push=n=>{
     if(local.has(n))return;
     const msg={n,turn:Math.sign(turn)||0,keys:commands};
     if(n%20===0)msg.check=compare();
     commands=[];
     local.set(n,msg);send('input',peer,msg);
   };
   push(frame);
   const a=local.get(frame),b=remote.get(frame);
   if(!b)return null;
   if(step===0&&a.check!==b.check){fail('双方战况未能同步');return null;}
   if(step===0)push(frame+1);
   const pair={ours:a.turn,theirs:b.turn,oursKeys:step?[]:a.keys,theirKeys:step?[]:b.keys};
   if(++step===chunk){
     local.delete(frame);remote.delete(frame);frame++;step=0;checkAt=now();
   }
   return pair;
 }
 return {search,close,command,advance,pulse,get mode(){return mode},get game(){return game},
   get stalled(){return mode==='player'&&local.has(frame)&&!remote.has(frame)&&now()-Math.max(last,checkAt)>1600}};
}
const api={create,waitMs};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckPvpMatch=api;
})(typeof window==='undefined'?globalThis:window);
