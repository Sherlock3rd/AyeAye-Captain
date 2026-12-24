(function(root){
'use strict';
const names={raw:'未加工食物',food:'加工食物',water:'淡水',rum:'酒',cargo:'货物',timber:'修复材料',ammo:'炮弹'};
function create(){
 const s={seconds:8*3600,day:1,scale:120,stock:{raw:12,food:64,water:96,rum:12,cargo:20,timber:80,ammo:160},ledger:[],clean:70,fish:null,consumed:0};
 function change(key,n,why){if(!Object.hasOwn(names,key)||!Number.isFinite(n)||s.stock[key]+n<0)return false;s.stock[key]+=n;s.ledger.unshift({key,n,why,day:s.day,hour:Math.floor(s.seconds/3600)});s.ledger.length=Math.min(30,s.ledger.length);return true}
 function update(dt,crew=16){
  if(!(dt>0&&Number.isFinite(dt)))return;
  s.seconds+=dt*s.scale;s.consumed+=dt*s.scale;
  while(s.seconds>=86400){s.seconds-=86400;s.day++}
  while(s.consumed>=21600){s.consumed-=21600;if(!s.managedNeeds)for(const key of ['food','water'])change(key,-Math.min(s.stock[key],Math.ceil(crew/4)),'六小时补给');s.clean=Math.max(0,s.clean-4)}
  if(s.fish){s.fish.age+=dt; if(s.fish.age>9){s.fish.result='鱼脱钩了';s.fish.done=true}}
 }
 function cast(stopped){if(!stopped||s.fish&&!s.fish.done)return false;s.fish={age:0,done:false,result:'等待浮漂下沉，绿色区间提竿'};return true}
 function reel(){const f=s.fish;if(!f||f.done)return false;const caught=f.age>=3.5&&f.age<=5.5;f.done=true;f.result=caught?'钓获鲜鱼 ×2，已入仓':'提竿时机不对，鱼游走了';if(caught)change('raw',2,'船长钓鱼');return caught}
 function cook(){if(s.stock.raw<2||s.stock.water<1)return false;change('raw',-2,'烹饪');change('water',-1,'烹饪');change('food',2,'烹饪');return true}
 return {state:s,change,update,cast,reel,cook,get hour(){return s.seconds/3600},get daylight(){return Math.max(.08,Math.sin((s.seconds/3600-6)/12*Math.PI))}};
}
const api={create,names};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckLife=api;
})(typeof window==='undefined'?globalThis:window);
