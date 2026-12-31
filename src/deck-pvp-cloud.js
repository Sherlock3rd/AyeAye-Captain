/* A waiting player occupies the rendezvous ID. The next uses a fresh ID
   and connects to that player. After the handshake, release the public
   name immediately. Every pair has its own ordered WebRTC data channel.
   No account, nickname, voice, campaign or ship snapshot is exchanged. */
(function(root){
'use strict';
const protocol='ayeaye-nemesis-duel-v4';
function enabled(location){
 return location?.protocol==='https:'&&location.hostname==='sherlock3rd.github.io'&&
   location.pathname.startsWith('/AyeAye-Captain/');
}
function lobby(location){
 // A separate pool makes end-to-end tests possible without matching a visitor.
 const room=new URLSearchParams(location.search).get('pvpRoom');
 return /^[a-f0-9]{16}$/.test(room||'')?protocol+'-'+room:protocol;
}
function connect(me,receive,status,{Peer=root.Peer,location=root.location,
   later=setTimeout,cancel=clearTimeout}={}){
 const name=lobby(location),valid=s=>typeof s==='string'&&/^[a-f0-9]{24}$/.test(s);
 let node,wire,remote,alarm,closed=false,playing=false,tries=0;
 const stop=()=>{
   cancel(alarm);
   const p=node;
   node=wire=remote=null;
   p?.destroy();
 };
 const close=()=>{closed=true;stop();};
 function retry(delay,guest=false){
   if(playing||closed)return;
   stop();
   if(!guest)status('正在重新连接匹配服务');
   alarm=later(()=>attempt(guest),delay);
 }
 function drop(){
   if(!playing)return retry(360+Math.random()*600);
   const from=remote;
   stop();
   // The last turn may already be buffered. Give the simulation a chance
   // to finish the same sinking before declaring a connection loss.
   alarm=later(()=>{if(!closed)receive({from,to:me,type:'leave'});},2200);
 }
 function attach(c,incoming){
   if(wire||closed||playing||!c||c.label!==protocol||c.serialization!=='json'||
      (incoming&&!valid(c.metadata?.ticket))){
     c?.close();return;
   }
   wire=c;
   if(incoming)remote=c.metadata.ticket;
   cancel(alarm);
   status('找到玩家，正在建立连接');
   alarm=later(()=>retry(400),8400);
   c.on('close',()=>{if(wire===c)drop();});
   c.on('error',()=>{if(wire===c)drop();});
   c.on('open',()=>{
     if(wire!==c)return;
     send({from:me,to:null,type:'seek'});
   });
   c.on('data',msg=>{
     if(c!==wire||!msg||!valid(msg.from)||msg.from===me||
        (msg.type!=='seek'&&msg.to!==me))return;
     if(!remote&&msg.type==='seek')remote=msg.from;
     if(msg.from===remote)receive(msg);
   });
 }
 function attempt(guest){
   if(playing||closed)return;
   if(!Peer){status('当前浏览器仅支持本机匹配');return;}
   const id=guest?protocol+'-'+me+'-'+(++tries):name;
   let p;
   try{p=node=new Peer(id,{secure:true,debug:0});}
   catch{return retry(3000);}
   alarm=later(()=>retry(500),8500);
   p.on('error',err=>{
     if(node!==p||playing||wire?.open)return;
     if(!guest&&err.type==='unavailable-id')retry(0,true);
     else retry(1000+Math.random()*700);
   });
   p.on('disconnected',()=>{
     // A live data connection works independently of signaling.
     if(node===p&&!playing&&!wire?.open)retry(1400);
   });
   p.on('open',()=>{
     if(node!==p)return;
     cancel(alarm);
     if(guest){
       try{attach(p.connect(name,{reliable:true,serialization:'json',label:protocol,metadata:{ticket:me}}),false);}
       catch{retry(800);}
     }else status('正在寻找其他玩家');
   });
   p.on('connection',c=>{
     if(node!==p||guest){c.close();return;}
     attach(c,true);
   });
 }
 function send(msg){
   if(wire?.open&&(!msg.to||msg.to===remote)){
     try{wire.send(msg);}catch{drop();}
   }
 }
 function lock(peer){
   if(remote!==peer||!wire?.open){close();return;}
   playing=true;cancel(alarm);
   // Disconnect only the signaling socket. Destroying the peer here
   // would close the game channel as well.
   if(node&&!node.disconnected)node.disconnect();
 }
 attempt(false);
 return {send,lock,close,get remote(){return remote}};
}
const api={enabled,lobby,connect};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckPvpCloud=api;
})(typeof window==='undefined'?globalThis:window);
