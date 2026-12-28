/* Authored pursuit behavior tree. Decisions and projectiles use game time. */
window.DeckFTEChase=function({scene,camera}){
 const T=THREE,fx=new T.Group();fx.name='Pursuit cannonballs and splashes';scene.add(fx);
 const bubble=document.createElement('div');bubble.id='fte-enemy-speech';bubble.hidden=true;document.body.append(bubble);
 bubble.innerHTML='<strong>黑帆追兵</strong><span></span>';
 const state={active:false,phase:'approach',elapsed:0,shots:[],history:[],range:0,startRange:0,startSpeed:0,peakSpeed:0};
 let serial=0;
 const node=(name,test,act)=>({name,test,act});
 function say(text){state.speech=text;state.speechUntil=state.elapsed+2.5;}
 function fire(s,e){
  const a=s.heading*Math.PI/180,side=serial%2?1:-1,gun=e.renderMuzzles?.[serial%2],from=gun?{north:gun.north,east:gun.east}:DeckTactics.offset(e,55,51),localFrom=local(from,s),y0=gun?.y??DeckWaves.surface(s,localFrom.x,localFrom.z)+63.5;
  const shot={id:++serial,age:0,life:1.1,from,y0,to:{north:s.north+Math.cos(a)*s.speed*5.4*.9-Math.sin(a)*side*100,east:s.east+Math.sin(a)*s.speed*5.4*.9+Math.cos(a)*side*100},result:'in-flight'};
  const ball=new T.Mesh(new T.SphereGeometry(6,8,8),new T.MeshBasicMaterial({color:'#ffcb79'}));
  const splash=new T.Mesh(new T.RingGeometry(6,10,24),new T.MeshBasicMaterial({color:'#d6f6ff',transparent:true,side:T.DoubleSide,depthWrite:false}));splash.rotation.x=-Math.PI/2;splash.visible=false;
  const jet=new T.Mesh(new T.ConeGeometry(9,70,9),new T.MeshBasicMaterial({color:'#e3f8ff',transparent:true,opacity:.8}));jet.visible=false;
  const end=local(shot.to,s);shot.y1=DeckWaves.surface(s,end.x,end.z);fx.add(ball,splash,jet);window.DeckAudio?.effect('cannon');shot.visual={ball,splash,jet};state.shots.push(shot);say('开炮！把那条小船打沉！');
 }
 const tree=[
  node('lost-target',()=>state.elapsed>=9,()=>say('太快了！炮弹追不上……')),
  node('fire',()=>[2.2,5.2,8.2][serial]<=state.elapsed,(s,e)=>fire(s,e)),
  node('aim',()=>[1,4,7][serial]<=state.elapsed,()=>say('瞄准船尾！别让他们跑了！')),
  node('pursue',()=>true,()=>say('追上去！今天就干掉他们！'))
 ];
 function start(s,e){Object.assign(state,{active:true,elapsed:0,startRange:Math.hypot(s.north-e.north,s.east-e.east),startSpeed:s.speed,peakSpeed:s.speed,phase:''});serial=0;state.history=[];state.shots=[];e.speed=3.3;}
 function tick(dt,s,e,time){
  state.elapsed=time;state.peakSpeed=Math.max(state.peakSpeed,s.speed);
  const chosen=tree.find(n=>n.test());if(chosen.name!==state.phase||chosen.name==='fire'){state.phase=chosen.name;state.history.push({at:time,node:chosen.name});chosen.act(s,e);}
  e.behavior=state.phase;e.intent=state.speech;e.speed+=(3.3-e.speed)*(1-Math.exp(-dt));
  const bearing=s.heading*Math.PI/180;e.heading=s.heading;e.north+=Math.cos(bearing)*e.speed*5.4*dt;e.east+=Math.sin(bearing)*e.speed*5.4*dt;e.age+=dt;
  state.range=Math.hypot(s.north-e.north,s.east-e.east);
  for(const p of state.shots){p.age+=dt;if(p.age>=p.life&&p.result==='in-flight'){p.result='miss';window.DeckAudio?.effect('splash');}}
  return state;
 }
 function local(p,s){const a=s.heading*Math.PI/180,n=p.north-s.north,e=p.east-s.east;return new T.Vector3(310+n*Math.cos(a)+e*Math.sin(a),0,e*Math.cos(a)-n*Math.sin(a));}
 function draw(s,e,atSea){
  fx.visible=atSea;const show=atSea&&e&&state.active&&state.speechUntil>=state.elapsed;
  bubble.hidden=!show;if(show){const p=local(e,s);p.y=150;p.project(camera);bubble.hidden=Math.abs(p.x)>1.2||Math.abs(p.y)>1.2;bubble.style.left=Math.max(105,Math.min(innerWidth-105,(p.x+1)*innerWidth/2))+'px';bubble.style.top=Math.max(110,Math.min(innerHeight-220,(1-p.y)*innerHeight/2))+'px';if(bubble.lastElementChild.textContent!==state.speech)bubble.lastElementChild.textContent=state.speech;}
  for(const p of state.shots){const {ball,splash,jet}=p.visual,t=Math.min(1,p.age/p.life),pos=local({north:p.from.north+(p.to.north-p.from.north)*t,east:p.from.east+(p.to.east-p.from.east)*t},s);pos.y=p.y0+(p.y1-p.y0)*t+4*t*(1-t)*80;ball.position.copy(pos);ball.visible=t<1;
   const age=p.age-p.life,impact=local(p.to,s);impact.y=DeckWaves.surface(s,impact.x,impact.z)+3;const visible=age>=0&&age<1.4;splash.visible=jet.visible=visible;if(visible){splash.position.copy(impact);splash.scale.setScalar(1+age*6);splash.material.opacity=1-age/1.4;jet.position.copy(impact);jet.position.y+=25;jet.scale.set(1+age,Math.max(.01,1-age/1.4),1+age);jet.material.opacity=.9*(1-age/1.4);}
  }
 }
 return {state,tree,start,tick,draw};
};
