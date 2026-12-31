'use strict';
const {createRoom}=require('../src/pvp-room.cjs');
const {spawn}=require('node:child_process');
const path=require('node:path');
const room=createRoom();
room.server.listen(0,'127.0.0.1',()=>{
 const url='http://127.0.0.1:'+room.server.address().port+'/pvp-room.html';
 const child=spawn(process.execPath,[path.join(__dirname,'pvp-pair-browser.cjs')],{
   windowsHide:true,stdio:'inherit',env:{...process.env,GAME_URL:url}});
 child.once('exit',code=>{room.close();process.exitCode=code??1;});
});
