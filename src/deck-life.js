(function(root){
'use strict';
const names={raw:'未加工食物',food:'加工食物',water:'淡水',rum:'酒',cargo:'货物',timber:'修复材料',ammo:'炮弹'};
const capacities=Object.freeze({raw:48,food:128,water:192,rum:48,cargo:80,timber:160,ammo:320});
const A=typeof module!=='undefined'&&module.exports?require('./deck-adventure.js'):root.DeckAdventure;
function create({random=Math.random}={}){
 const s={seconds:8*3600,day:1,scale:120,stock:{raw:12,food:64,water:96,rum:12,cargo:20,timber:80,ammo:160},ledger:[],clean:70,collection:{},fish:null,consumed:0};
 function caught(fish=true,source='captain'){s.catchSerial=(s.catchSerial||0)+1;(s.catchEvents??=[]).push({serial:s.catchSerial,fish,source,...s.location});if(s.catchEvents.length>100)s.catchEvents.shift();}
 function change(key,n,why){if(!Object.hasOwn(names,key)||!Number.isFinite(n)||s.stock[key]+n<0||s.stock[key]+n>capacities[key])return false;s.stock[key]+=n;if(key==='raw'&&n>0&&why==='船员钓鱼')caught(true,'crew');s.ledger.unshift({key,n,why,day:s.day,hour:Math.floor(s.seconds/3600)});s.ledger.length=Math.min(30,s.ledger.length);return true}
 function update(dt,crew=16){
  if(!(dt>0&&Number.isFinite(dt)))return;
  s.seconds+=dt*s.scale;s.consumed+=dt*s.scale;
  while(s.seconds>=86400){s.seconds-=86400;s.day++}
  while(s.consumed>=21600){s.consumed-=21600;if(!s.managedNeeds)for(const key of ['food','water'])change(key,-Math.min(s.stock[key],Math.ceil(crew/4)),'六小时补给');s.clean=Math.max(0,s.clean-4)}
  const f=s.fish;if(f&&!f.done){
   f.age+=dt;
   if(f.phase==='cast'&&f.age>=1.5){f.phase='waiting';f.result='观察水下鱼影，等待浮漂下沉'}
   if(f.phase==='waiting'&&f.age>=3.5){f.phase='bite';f.result='咬钩了！点击提竿'}
   if(f.phase==='bite'&&f.age>5.5){f.done=true;f.phase='escaped';f.result='错过咬钩，鱼游走了'}
   if(f.phase==='fight'){
    f.tension=Math.max(0,Math.min(1,f.tension+dt*(f.reeling?.30+Math.sin(f.age*2)*.08:-.24)));
    f.progress=Math.max(0,Math.min(1,f.progress+dt*(f.reeling&&f.tension>.12&&f.tension<.88?.19:-.035)));
    f.stress=f.tension>.94||f.tension<.02?f.stress+dt:Math.max(0,f.stress-dt);
    f.result=f.tension>.82?'鱼线绷紧！松开缓一缓':f.tension<.15?'鱼线松了，按住收线':'按住收线 · 松开卸力 · 保持张力在绿色区';
    if(f.progress>=1){f.reeling=false;const d=A.species.find(v=>v.id===f.catch.id);f.done=true;f.phase='landed';caught(d.kind==='fish');f.record=A.record(s.collection,f.catch,s.day);const gained={},full=[];for(const [k,n] of Object.entries(d.reward)){const actual=Math.min(n,Math.max(0,capacities[k]-s.stock[k]));if(actual){change(k,actual,'船长钓鱼');gained[k]=actual;}if(actual<n)full.push(names[k]+'满仓');}f.result=d.name+' · '+f.catch.kg+' kg · '+f.catch.cm+' cm · '+A.effects(gained)+(full.length?' · '+full.join(' / ')+'，超出部分未入库':'')+(f.record.first?' · 首次发现':f.record.weight||f.record.length?' · 新纪录':'');}
    else if(f.stress>=1.2||f.age>50){f.done=true;f.phase='escaped';f.result=f.tension>.94?'鱼线断了，下次试着松手卸力':'鱼脱钩了，下次稳住张力'}
   }
  }
 }
 function cast(stopped){if(!stopped||s.fish&&!s.fish.done)return false;s.fish={age:0,phase:'cast',catch:A.roll(random),tension:.45,progress:0,stress:0,reeling:false,done:false,result:'船长正在向海面抛竿'};return true}
 function reel(){const f=s.fish;if(!f||f.done||f.phase==='fight')return false;if(f.age>=3.5&&f.age<=5.5){f.phase='fight';f.result='上钩！按住收线，张力过高时松开';return true}f.done=true;f.phase='escaped';f.result='提竿太早，惊走了鱼';return false}
 function setReeling(value){if(s.fish?.phase==='fight'&&!s.fish.done)s.fish.reeling=!!value}
 function cook(){if(s.stock.raw<2||s.stock.water<1||s.stock.food+2>capacities.food)return false;change('raw',-2,'烹饪');change('water',-1,'烹饪');change('food',2,'烹饪');return true}
 function crewCatch(){
  // A full galley cannot take inventory past its limit. A landed fish
  // still counts for the commission, just like a captain's own catch.
  if(!change('raw',1,'船员钓鱼'))caught(true,'crew');
 }
 return {state:s,capacities,crewCatch,change,update,cast,reel,setReeling,cook,get hour(){return s.seconds/3600},get daylight(){return Math.max(.08,Math.sin((s.seconds/3600-6)/12*Math.PI))}};
}
const api={create,names,capacities};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckLife=api;
})(typeof window==='undefined'?globalThis:window);
