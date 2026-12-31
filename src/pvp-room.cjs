/* Optional private playtest room. No npm dependencies or game state.
   Only serve the adjacent game file and relay short match messages.
   Default to this computer. Use --lan explicitly for a trusted LAN. */
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {networkInterfaces}=require('node:os');
const {pipeline}=require('node:stream');

function createRoom(game=path.join(__dirname,'..','decks.html')){
 const clients=new Map();
 const types=new Set(['seek','offer','accept','confirm','joined','input','leave']);
 const address=/^\/pvp\/stream\/([a-f0-9]{24})$/;
 const reply=(res,code)=>{res.writeHead(code);res.end();};
 const server=http.createServer((req,res)=>{
   const page=req.url.split('?')[0];
   res.setHeader('Cache-Control','no-store');
   res.setHeader('X-Content-Type-Options','nosniff');
   if(page==='/'&&req.method==='GET'){
     res.writeHead(302,{Location:'/pvp-room.html?sandbox=1&scene=pvp'});res.end();return;
   }
   if(page==='/pvp-room.html'&&req.method==='GET'){
     const file=fs.createReadStream(game);
     res.setHeader('Content-Type','text/html; charset=utf-8');
     pipeline(file,res,()=>{});return;
   }
   if(page==='/favicon.ico')return reply(res,204);
   const [,id]=address.exec(page)||[];
   if(!id)return reply(res,404);
   if(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)return reply(res,403);
   if(req.method==='GET'){
     if(clients.size>=32||clients.has(id))return reply(res,409);
     res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Connection':'keep-alive'});
     res.write(': ready\n\n');clients.set(id,res);
     const keep=setInterval(()=>res.write(': tide\n\n'),10000);
     res.on('close',()=>{
       clearInterval(keep);
       if(clients.get(id)===res)clients.delete(id);
     });
     return;
   }
   if(req.method!=='POST'||req.headers['content-type']!=='application/json')return reply(res,400);
   let raw='';
   req.setEncoding('utf8');
   req.on('data',data=>{if(raw.length<=1024)raw+=data;});
   req.on('end',()=>{
     if(raw.length>1024)return reply(res,413);
     let msg;
     try{msg=JSON.parse(raw);}catch{return reply(res,400);}
     if(!msg||msg.from!==id||!types.has(msg.type))return reply(res,400);
     if(msg.type!=='leave'&&!clients.has(id))return reply(res,204);
     const text='data: '+JSON.stringify(msg)+'\n\n';
     if(msg.type==='seek'){
       for(const [to,peer] of clients)if(to!==id)peer.write(text);
     }else clients.get(msg.to)?.write(text);
     reply(res,204);
   });
 });
 return {server,close(){for(const res of clients.values())res.end();server.close();server.closeAllConnections();}};
}
if(require.main===module){
 const port=Number(process.env.PORT||8787),lan=process.argv.includes('--lan');
 const room=createRoom();
 room.server.on('error',e=>{console.error(e.message);process.exitCode=1;});
 room.server.listen(port,lan?'0.0.0.0':'127.0.0.1',()=>{
   console.log('《是的，船长》· 双人对战');
   console.log('本机入口 http://127.0.0.1:'+port+'/');
   if(lan)for(const item of Object.values(networkInterfaces()).flat()){
     if(item.family==='IPv4'&&!item.internal)console.log('局域网入口 http://'+item.address+':'+port+'/');
   }
   console.log('两位玩家分别打开入口，点「匹配对手」。关闭窗口或按 Ctrl+C 结束房间。');
 });
 process.once('SIGINT',()=>room.close());
}
module.exports={createRoom};
