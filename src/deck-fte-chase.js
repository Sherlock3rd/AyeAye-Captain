/* Authored pursuit behavior tree. Decisions and projectiles use game time. */
window.DeckFTEChase=function({scene,camera}){
 const T=THREE,fx=DeckSalvo.effects(scene,'Pursuit cannonballs',640);
 const bubble=document.createElement('div');bubble.id='fte-enemy-speech';bubble.hidden=true;document.body.append(bubble);
 bubble.innerHTML='<strong>黑帆追兵</strong><span></span>';
 const state={active:false,phase:'approach',elapsed:0,shots:[],history:[],range:0,startRange:0,startSpeed:0,peakSpeed:0};
 let serial=0;
 const node=(name,test,act)=>({name,test,act});
 function say(text,role='老炮手'){
  // Preserve the pursuit decisions and all three shots. Only start a
  // visible order when the remaining chase can fit the complete line.
  state.speech=text;
  const {duration,beat}=DeckTalk.timing;
  if(state.elapsed<state.speechStart+beat||state.elapsed+duration>10)return;
  bubble.firstElementChild.textContent='黑帆 · '+role;
  state.call=text;state.speechStart=state.elapsed;state.speechUntil=state.elapsed+duration;
 }
 const firingTimes=[2.2,5.2,8.2];
 // Lead the cutter's wake, keeping the three authored misses off the hull.
 function prepare(s,e,index,weight){
  const gun=DeckGuns.row(0,1)[index%2];
  const [aft,lateral]=[[-178,96],[-59,-94],[150,108]][index];
  const duration=[1.02,1.08,1.32][index];
  const end=DeckTactics.offset(s,aft+s.speed*DeckTactics.knot*duration,lateral);
  const q={end,y:DeckGuns.surface(s,end),lift:Math.max(38,36*duration**2),duration};
  const hand=e.crew[gun.gunner];
  if(!DeckGuns.enemyReady(gun,hand,hand?.station))return;
  const muzzle=e.aimGun(gun,q,weight);
  // Both pursuit gunners start at their carriages. As a swivel turns,
  // follow the actual bore in ship coordinates, including the final frame.
  const seat=muzzle.station;
  if(!seat)return;
  Object.assign(hand,seat,{station:seat,voiceStage:'aim'});
  if(DeckGuns.enemyReady(gun,hand,seat))return {gun:gun.key,gunner:hand.id,muzzle,...q};
 }
 function fire(s,e){
  const q=prepare(s,e,serial,1);
  if(!q){serial++;return;}
  const start={north:q.muzzle.north,east:q.muzzle.east};
  e.crew[q.gunner].gunKick=.55;
  const shot={...q,id:++serial,age:0,ammo:'solid',start,y0:q.muzzle.y,result:'in-flight'};
  window.DeckAudio?.naval('cannon',q.muzzle);state.shots.push(shot);say(['开炮！','不错，第一炮打中海了。','再开炮！'][shot.id-1]);
 }
 const tree=[
  node('lost-target',()=>state.elapsed>=9,()=>say('先别装弹，看水底！')),
  node('fire',()=>firingTimes[serial]<=state.elapsed,(s,e)=>fire(s,e)),
  node('aim',()=>[1,4,7][serial]<=state.elapsed,()=>say(['我？','师父，刚才那炮……','师父，水里有东西！'][serial],'新兵')),
  node('pursue',()=>true,()=>say('看见那条小船了？今儿你来。'))
 ];
 function start(s,e){
  Object.assign(state,{active:true,elapsed:0,startRange:Math.hypot(s.north-e.north,s.east-e.east),startSpeed:s.speed,peakSpeed:s.speed,phase:''});
  serial=0;state.history=[];state.shots=[];e.speed=3.3;
  state.speechStart=state.speechUntil=-Infinity;state.call='';
  e.crew??=[];
  for(const g of DeckGuns.row(0,1)){
   e.crew[g.gunner]??={id:g.gunner,hp:100,node:'attack',voiceStage:'load',...DeckGuns.enemyStation(g)};
  }
 }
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
   if(water){p.impact=water;p.result='miss';window.DeckAudio?.naval('splash',water);}
  }
  if(!state.active)return state;
  for(const hand of e.crew)if(hand?.gunKick){
   hand.gunKick=Math.max(0,hand.gunKick-dt);
   if(!hand.gunKick)hand.voiceStage='load';
  }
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
 // Frame the real silhouettes on a travelling broadside. A slight change
 // of azimuth shows the port-side separation as the cutter pulls ahead.
 function shot(s,e,beat,time,w,h,helmOpen){
  if(!e||!['cruise','sail','pull','battle','escape'].includes(beat))return null;
  const clamp=t=>Math.max(0,Math.min(1,t)),smooth=t=>(t=clamp(t),t*t*(3-2*t));
  const run=beat==='cruise'?smooth(time/6.7):1,away=beat==='escape'?smooth(time/10):0;
  const compact=w<700,tall=w<h;
  const yaw=.26-.37*run+.23*away+(tall?.24:0),pitch=.34-.12*run+.08*away;
  const pos=local(e,s),span=310-pos.x;
  const horizontal=span*Math.cos(yaw)+pos.z*Math.sin(yaw);
  const vertical=(span*Math.sin(yaw)-pos.z*Math.cos(yaw))*Math.sin(pitch);
  const reserved=helmOpen&&!tall&&w>870?264:0,offset=helmOpen&&tall?-Math.min(h*.13,100):0;
  const fit=Math.min((w-reserved-(compact?22:72))/(Math.abs(horizontal)+458),
    Math.max(150,h-(h<490?92:182))/(327+Math.abs(vertical)));
  return {yaw,pitch,x:(310+pos.x)*.5-26,z:pos.z*.5,y:34,
   fit,dx:reserved*.44,dy:offset+Math.min(17,h*.027)};
 }
 function draw(s,e,atSea){
  fx.visible=atSea;const show=atSea&&e&&state.active&&state.speechUntil>state.elapsed;
  bubble.hidden=!show;
  if(show){
   const p=local(e,s);p.y=190;p.project(camera);bubble.hidden=Math.abs(p.x)>1.2||Math.abs(p.y)>1.2;
   bubble.style.left=Math.max(105,Math.min(innerWidth-105,(p.x+1)*innerWidth/2))+'px';
   bubble.style.top=Math.max(110,Math.min(innerHeight-220,(1-p.y)*innerHeight/2))+'px';
   if(bubble.lastElementChild.textContent!==state.call)bubble.lastElementChild.textContent=state.call;
   DeckSpeech.animate(bubble,state.speechStart,state.elapsed-state.speechStart,state.speechUntil-state.elapsed);
  }
  fx.begin();
  if(atSea)for(const p of state.shots){
   if(!p.impact)fx.flight(s,p);
   else fx.hitWater(s,p.impact,p.age-p.impact.at,p.id*2.4,p.ammo,1.1);
  }
  fx.end();
 }
 return {state,tree,start,tick,shot,draw,stop(){state.active=false;bubble.hidden=true;}};
};
