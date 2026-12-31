(function(root){
'use strict';
const names={raw:'未加工食物',food:'加工食物',water:'淡水',rum:'酒',cargo:'货物',timber:'修复材料',ammo:'炮弹',bait:'鱼饵'};
const Cargo=root.DeckCargo||(typeof require==='function'&&require('./deck-cargo.js'));
const P=root.DeckProvisions||(typeof require==='function'&&require('./deck-provisions.js'));
const A=typeof module!=='undefined'&&module.exports?require('./deck-adventure.js'):root.DeckAdventure;
function create({random=Math.random}={}){
 const s={seconds:8*3600,day:1,scale:120,stock:{...P.full,cargo:20},ledger:[],clean:70,collection:{},fish:null,consumed:0};
 function caught(fish=true,source='captain'){s.catchSerial=(s.catchSerial||0)+1;(s.catchEvents??=[]).push({serial:s.catchSerial,fish,source,...s.location});if(s.catchEvents.length>100)s.catchEvents.shift();}
 const cargo=Cargo.create(s,{provisionGalley:true}),provisions=P.create(s,cargo);
 function change(key,n,why){return cargo.exchange({[key]:n},why);}
 // The journal records the specimen even if only part of the catch fits.
 // Remember the receiving slot for the next visit, without persisting a UI cursor.
 let recent=null;
 function takeCatch(){
  const item=recent;recent=null;
  return item&&cargo.location(item.addr)?.id===item.id?item:null;
 }
 function land(f){
  const d=A.species.find(v=>v.id===f.catch.id),fish=d.kind==='fish';
  f.reeling=false;f.done=true;f.phase='landed';caught(fish);
  f.record=A.record(s.collection,f.catch,s.day);
  const id=fish?'raw':d.id,n=d.reward[id],amount=Math.min(n,cargo.room(id));
  const before=cargo.hold.bins,got=amount&&change(id,amount,'船长钓鱼 · '+d.name)?amount:0;
  recent=null;
  if(got){
   const places=[];
   for(const key of ['pantry','main']){
    const i=cargo.bin(key).findIndex((a,j)=>a?.id===id&&(!before[key][j]||a.value>before[key][j].value));
    if(i<0)continue;
    places.push(key==='main'?'主仓':'食物箱');
    recent??={id,addr:key+':'+i};
   }
   f.receipt=(fish?'鲜鱼 +'+got+' 尾':d.name+' ×1')+' → '+places.join('、')+(got<n?' · 另有 1 尾未装下':'');
  }else f.receipt='仓位不足，'+(fish?'鲜鱼':d.name)+'未入舱';
  const credit=fish?f.receipt:got?'已入主仓':'仓位不足，未入舱';
  f.result=d.name+' · '+f.catch.kg+' kg · '+f.catch.cm+' cm · '+credit;
 }
 function update(dt,crew=16){
  if(!(dt>0&&Number.isFinite(dt)))return;
  cargo.advance(dt*s.scale);
  s.seconds+=dt*s.scale;s.consumed+=dt*s.scale;
  while(s.seconds>=86400){s.seconds-=86400;s.day++}
  while(s.consumed>=21600){
   s.consumed-=21600;
   if(!s.managedNeeds&&!provisions.atIsland())for(const key of ['food','water'])change(key,-Math.min(s.stock[key],Math.ceil(crew/4)),'六小时补给');
   s.clean=Math.max(0,s.clean-4);
  }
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
    if(f.progress>=1)land(f);
    else if(f.stress>=1.2||f.age>50){f.done=true;f.phase='escaped';f.result=f.tension>.94?'鱼线断了，下次试着松手卸力':'鱼脱钩了，下次稳住张力'}
   }
  }
 }
 function cast(stopped){if(!stopped||s.fish&&!s.fish.done||!change('bait',-1,'船长抛竿'))return false;s.fish={age:0,phase:'cast',catch:A.roll(random),tension:.45,progress:0,stress:0,reeling:false,done:false,result:'船长正在向海面抛竿'};return true}
 function reel(){const f=s.fish;if(!f||f.done||f.phase==='fight')return false;if(f.age>=3.5&&f.age<=5.5){f.phase='fight';f.result='上钩！按住收线，张力过高时松开';return true}f.done=true;f.phase='escaped';f.result='提竿太早，惊走了鱼';return false}
 function setReeling(value){if(s.fish?.phase==='fight'&&!s.fish.done)s.fish.reeling=!!value}
 const isChef=Cargo.isChef;
 // The crew fish with their own tackle. Each trip to the rail can record
 // one catch, even if the captain has no special bait left.
 function crewCast(job){
  if(!job||job.lineOut||!s.hold.autoFish||!Number.isInteger(job.contract)&&!cargo.hasRoom('raw'))return false;
  job.lineOut=true;return true;
 }
 function crewCatch(job){
  if(!job?.lineOut)return false;
  job.lineOut=false;
  // A real catch counts towards the commission even if stores just filled up.
  change('raw',1,'船员钓鱼');caught(true,'crew');return true;
 }
 return {state:s,cargo,provisions,crewCast,crewCatch,takeCatch,change,update,cast,reel,setReeling,isChef,get hour(){return s.seconds/3600},get daylight(){return Math.max(.08,Math.sin((s.seconds/3600-6)/12*Math.PI))}};
}
const api={create,names};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckLife=api;
})(typeof window==='undefined'?globalThis:window);
