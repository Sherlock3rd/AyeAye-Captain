/* Authored pursuit behavior tree. Decisions and projectiles use game time. */
window.DeckFTEChase=function({scene,camera}){
 const T=THREE,fx=DeckSalvo.effects(scene,'Pursuit cannonballs',640);
 const bubble=document.createElement('div');bubble.id='fte-enemy-speech';bubble.hidden=true;document.body.append(bubble);
 bubble.innerHTML='<strong>黑帆追兵</strong><span></span>';
 const state={active:false,phase:'approach',elapsed:0,shots:[],history:[],range:0,startRange:0,startSpeed:0,peakSpeed:0};
 let serial=0;
 const node=(name,test,act)=>({name,test,act});
 function say(text){state.speech=text;state.speechUntil=state.elapsed+2.5;}
 const firingTimes=[2.2,5.2,8.2];
 // Lead the cutter's wake, keeping the three authored misses off the hull.
 function prepare(s,e,index,weight){
  const gun=DeckGuns.row(0,1)[index%2];
  const [aft,lateral]=[[-178,96],[-59,-94],[150,108]][index];
  const duration=[1.02,1.08,1.32][index];
  const end=DeckTactics.offset(s,aft+s.speed*DeckTactics.knot*duration,lateral);
  const q={end,y:DeckGuns.surface(s,end),lift:Math.max(38,36*duration**2),duration};
  const muzzle=e.aimGun(gun,q,weight);
  return {gun:gun.key,muzzle,...q};
 }
 function fire(s,e){
  const q=prepare(s,e,serial,1),start={north:q.muzzle.north,east:q.muzzle.east};
  const shot={...q,id:++serial,age:0,ammo:'solid',start,y0:q.muzzle.y,result:'in-flight'};
  window.DeckAudio?.effect('cannon');state.shots.push(shot);say('开炮！把那条小船打沉！');
 }
 const tree=[
  node('lost-target',()=>state.elapsed>=9,()=>say('太快了！炮弹追不上……')),
  node('fire',()=>firingTimes[serial]<=state.elapsed,(s,e)=>fire(s,e)),
  node('aim',()=>[1,4,7][serial]<=state.elapsed,()=>say('瞄准船尾！别让他们跑了！')),
  node('pursue',()=>true,()=>say('追上去！今天就干掉他们！'))
 ];
 function start(s,e){Object.assign(state,{active:true,elapsed:0,startRange:Math.hypot(s.north-e.north,s.east-e.east),startSpeed:s.speed,peakSpeed:s.speed,phase:''});serial=0;state.history=[];state.shots=[];e.speed=3.3;}
 function tick(dt,s,e,time){
  state.elapsed=time;state.peakSpeed=Math.max(state.peakSpeed,s.speed);
  e.speed+=(3.3-e.speed)*(1-Math.exp(-dt));
  const bearing=s.heading*Math.PI/180;
  e.heading=s.heading;e.north+=Math.cos(bearing)*e.speed*5.4*dt;e.east+=Math.sin(bearing)*e.speed*5.4*dt;e.age+=dt;
  state.range=Math.hypot(s.north-e.north,s.east-e.east);
  for(const p of state.shots){
   const before=p.age;p.age+=dt;
   if(p.result!=='in-flight')continue;
   const water=DeckGuns.waterContact(p,s,before,p.age);
   if(water){p.impact=water;p.result='miss';window.DeckAudio?.effect('splash');}
  }
  if(!state.active)return state;
  const chosen=tree.find(n=>n.test());
  if(chosen.name==='aim')prepare(s,e,serial,Math.min(1,(1.2+time-firingTimes[serial])/1.15));
  // Keep the order audible for the interval after each discharge.
  if((chosen.name!==state.phase||chosen.name==='fire')&&!(state.phase==='fire'&&chosen.name==='pursue')){
   state.phase=chosen.name;state.history.push({at:time,node:chosen.name});chosen.act(s,e);
  }
  e.behavior=state.phase;e.intent=state.speech;
  return state;
 }
 function local(p,s){const a=s.heading*Math.PI/180,n=p.north-s.north,e=p.east-s.east;return new T.Vector3(310+n*Math.cos(a)+e*Math.sin(a),0,e*Math.cos(a)-n*Math.sin(a));}
 function draw(s,e,atSea){
  fx.visible=atSea;const show=atSea&&e&&state.active&&state.speechUntil>=state.elapsed;
  bubble.hidden=!show;if(show){const p=local(e,s);p.y=150;p.project(camera);bubble.hidden=Math.abs(p.x)>1.2||Math.abs(p.y)>1.2;bubble.style.left=Math.max(105,Math.min(innerWidth-105,(p.x+1)*innerWidth/2))+'px';bubble.style.top=Math.max(110,Math.min(innerHeight-220,(1-p.y)*innerHeight/2))+'px';if(bubble.lastElementChild.textContent!==state.speech)bubble.lastElementChild.textContent=state.speech;}
  fx.begin();
  if(atSea)for(const p of state.shots){
   if(!p.impact)fx.flight(s,p);
   else fx.hitWater(s,p.impact,p.age-p.impact.at,p.id*2.4,p.ammo,1.1);
  }
  fx.end();
 }
 return {state,tree,start,tick,draw,stop(){state.active=false;bubble.hidden=true;}};
};
