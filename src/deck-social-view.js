window.DeckSocialView=function({routine,sim,tasks,sailors,world,talk,flash,getMode,camera,isCloseView,focusCards}){
 const model=routine.social,$=id=>document.getElementById(id);
 const join=document.createElement('button');join.id='social-card-join';join.textContent='加入牌局';join.hidden=true;document.body.append(join);
 const panel=document.createElement('section');panel.id='social-cards';panel.hidden=true;panel.setAttribute('aria-label','猜单双牌局');
 panel.innerHTML='<strong>甲板牌局 · 猜单双</strong><p id="cards-status" aria-live="polite"></p><div><button id="cards-odd">猜单</button><button id="cards-even">猜双</button><button id="cards-again" hidden>再来一局</button><button id="cards-leave">离席</button></div><small>翻开 1—10 点的牌，猜中单双即赢；不扣金币或物资。</small>';document.body.append(panel);
 const style=document.createElement('style');style.textContent='#social-card-join{position:fixed;z-index:14;padding:8px 12px;border:1px solid #e2bd71;border-radius:18px;background:#203d48;color:#ffe4ae;font-size:12px;min-height:38px}#social-cards{position:fixed;z-index:24;bottom:100px;left:50%;transform:translateX(-50%);width:min(320px,calc(100vw - 32px));box-sizing:border-box;padding:14px;background:#142c3df5;color:#ffe6b5;border:1px solid #d3ac67;border-radius:12px}#social-cards button{min-height:44px;padding:7px 12px;margin:3px}#social-cards small{display:block;color:#b9ccd0;font-size:11px;margin-top:8px}#social-cards[hidden],#social-card-join[hidden]{display:none}';style.textContent+='#social-cards>div{display:flex;flex-wrap:wrap;gap:4px}#social-cards button{display:inline-block;width:auto;flex:1;margin:0}#social-cards button[hidden]{display:none}@media(min-width:700px){#social-cards{left:auto;right:18px;transform:none;bottom:110px}}';document.head.append(style);
 let focused=false;
 join.onclick=()=>{if(!isCloseView()||document.querySelector('dialog[open]'))return;if(!model.join())flash('船长正忙，或牌局已经散场');else{focusCards(true);focused=true}};
 const quick=document.createElement('button');quick.id='quick-cards';quick.className='station-action';quick.hidden=true;quick.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14v18H5Z M12 7l3 5-3 5-3-5Z"/></svg><span>牌局</span>';quick.setAttribute('aria-label','加入当前甲板牌局');
 quick.onclick=()=>{if(!isCloseView())return;$('ship-interact').click();join.onclick()};
 // The dock is created later by DeckView; append once it exists.
 $('cards-odd').onclick=()=>model.guess('odd');$('cards-even').onclick=()=>model.guess('even');$('cards-again').onclick=model.nextRound;$('cards-leave').onclick=model.leaveCaptain;
 const debug=document.createElement('section');debug.innerHTML='<b>同伴事件预演</b><button id="debug-cards">牌局</button><button id="debug-brawl">斗殴</button><button id="debug-romance">悄悄话</button>';$('debug').append(debug);
 for(const kind of Object.keys(DeckSocial.names))$('debug-'+kind).onclick=()=>{if(!model.start(kind))flash('当前有事件、紧急工作或空闲船员不足')};
 const props=sailors.map(m=>{
  const card=StackShip.batch(m.root,p=>{p(0,0,0,3,4,.4,'#fff0c4');p(0,0,.4,1,1,.15,'#b93b36')});card.name='Playing card';card.visible=false;
  const shell=StackShip.batch(m.root,p=>{p(0,0,0,3.5,2,1.4,'#ffc0a6');for(const x of [-1,0,1])p(x,0,1.4,.4,2,.3,'#fff0d0')});shell.name='Gift shell';shell.visible=false;
  return {card,shell};
 });
 const mat=StackShip.group(world.levels[0].base);mat.name='Cards on sailcloth';
 StackShip.batch(mat,p=>{p(0,0,.1,17,10,.3,'#385a68');for(let n=0;n<5;n++){p(n*2.5-5,0,.4,2,3,.3,n<2?'#ecd9ab':'#9c3d37');p(n*2.5-5,0,.71,.8,1,.1,'#f8e9cb')}});
 const face=document.createElement('canvas');face.width=128;face.height=176;const ctx=face.getContext('2d');
 const texture=new THREE.CanvasTexture(face);texture.magFilter=THREE.NearestFilter;
 const reveal=new THREE.Mesh(new THREE.PlaneGeometry(7,10),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));
 reveal.name='Revealed playing card';mat.add(reveal);reveal.position.set(0,1.4,0);reveal.rotation.x=-Math.PI/2;
 let lastCard=-1;
 function paintCard(value){if(lastCard===value)return;lastCard=value;ctx.fillStyle=value?'#fff1cf':'#8c2938';ctx.fillRect(0,0,128,176);ctx.strokeStyle='#d7aa5c';ctx.lineWidth=8;ctx.strokeRect(7,7,114,162);ctx.fillStyle=value?'#9b2433':'#edcb81';ctx.font='bold 80px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(value||'?',64,88);texture.needsUpdate=true;}
 const ray=new THREE.Raycaster();
 const compact=document.createElement('style');compact.textContent='@media(max-width:699px) and (max-height:650px){#social-cards{bottom:92px;padding:9px;width:calc(100vw - 16px);font-size:12px}#social-cards p{margin:7px 0}#social-cards small{display:none}#social-cards button{padding:5px;font-size:12px}}@media(max-height:500px) and (min-width:700px){#social-cards{bottom:90px;padding:10px}#social-cards small{display:none}}';document.head.append(compact);
 function draw(clock){
  props.forEach(p=>p.card.visible=p.shell.visible=false);mat.visible=false;join.hidden=true;
  if(!quick.parentNode&&$('station-dock'))$('station-dock').append(quick);
  const e=model.state.active,close=isCloseView(),modal=!!document.querySelector('dialog[open]');
  if(focused&&!e?.captain){focusCards(false);focused=false}
  panel.hidden=!e?.captain||!close||modal;quick.hidden=!(close&&!modal&&e?.kind==='cards'&&e.phase==='play'&&!e.captain);
  if(!e)return;
  const crew=e.actors.map(id=>sim.crew[id]),mid={x:(crew[0].x+crew[1].x)/2,z:(crew[0].z+crew[1].z)/2};
  if(e.kind==='cards'&&e.phase==='play'){
   mat.visible=true;mat.position.set(mid.x,0,mid.z);paintCard(e.result?.card||e.crewResult?.card||0);
   reveal.rotation.x=-Math.PI/2+(e.result||e.crewResult?Math.sin(Math.min(1,(e.reveal||0)/.5)*Math.PI)*1.1:0);
   if(!e.captain&&close&&!modal){
    const pos=mat.localToWorld(new THREE.Vector3(0,5,0)),ndc=pos.clone().project(camera);
    const x=(ndc.x+1)*innerWidth/2,y=(1-ndc.y)*innerHeight/2;
    ray.setFromCamera(new THREE.Vector2(ndc.x,ndc.y),camera);
    const distance=ray.ray.origin.distanceTo(pos);
    const blocked=ray.intersectObject(world.root,true).some(h=>{let o=h.object;while(o){if(!o.visible)return false;o=o.parent}return h.distance<distance-15});
    if(!blocked&&ndc.z>-1&&ndc.z<1&&x>65&&x<innerWidth-65&&y>130&&y<innerHeight-170){join.hidden=false;join.style.left=(x-44)+'px';join.style.top=(y-50)+'px';}
   }
  }
  if(e.captain){const moving=sim.crew[6].moving;const r=e.result;
   $('cards-status').textContent=moving?'船长正走向牌局……':r?`翻开 ${r.card} 点，${r.card%2?'单':'双'}！${r.won?'你赢了！':'你输了！'} ${sim.crew[r.loser].name}「咕咕——咕！」`:'牌已经扣好。船长，猜单还是双？';
   for(const id of ['cards-odd','cards-even'])$(id).disabled=moving||!!r;
   $('cards-again').hidden=!r;$('cards-again').disabled=(e.reveal||0)<2;
  }
  if(e.phase!=='play')return;
  for(let n=0;n<2;n++){
   const id=e.actors[n],c=crew[n],other=crew[1-n],m=sailors[id],kit=props[id];
   if(c.moving||!m.root.visible||tasks[id].kind!==e.kind||tasks[id].injured)continue;
   m.root.rotation.y=Math.atan2(other.x-c.x,other.z-c.z);
   const w=Math.sin(clock*3+n*Math.PI);
   if(e.kind==='cards'){
    DeckPoses.bend(m,.3,.65);m.parts.legL.rotation.x=m.parts.legR.rotation.x=-.7;
    m.parts.armL.rotation.x=-.8;m.parts.armR.rotation.x=-1.4-w*.25;
    kit.card.visible=true;kit.card.position.copy(DeckPoses.hand(m,id));kit.card.rotation.x=.3*w;
    if(e.result){const cheer=e.result.won?n===1:n===0,beat=Math.sin(Math.min(1,(e.reveal||0)/2)*Math.PI);m.parts.armR.rotation.x=cheer?-2.4:-.3;m.parts.body.rotation.z=(cheer?.1:-.18)*beat;}
   }else if(e.kind==='brawl'){
    const beat=(e.elapsed*1.3+n*.5)%1,punch=Math.sin(Math.PI*beat)**8;
    // Step toward the opponent, then recoil. Feet stay on the deck.
    const distance=Math.hypot(other.x-c.x,other.z-c.z),step=Math.max(0,(distance-12)/2)*Math.min(1,e.elapsed/2);
    m.root.position.x+=Math.sin(m.root.rotation.y)*step;m.root.position.z+=Math.cos(m.root.rotation.y)*step;
    DeckPoses.bend(m,.12+(.18*(1-punch)),.94);m.parts.armL.rotation.x=-1.15;m.parts.armR.rotation.x=-1.1-.7*punch;
    m.parts.armR.position.z+=punch*2;m.parts.body.rotation.z=.12*w;m.parts.legL.rotation.x=.18*w;m.parts.legR.rotation.x=-.18*w;
   }else{
    DeckPoses.bend(m,.05);m.parts.armL.rotation.x=-.3;m.parts.armR.rotation.x=e.elapsed<8?-.6:-1.3-.12*w;
    const giver=e.elapsed<16?n===0:n===1;kit.shell.visible=giver;
    if(giver)kit.shell.position.copy(DeckPoses.hand(m,id));
   }
  }
  if(e.kind==='cards'&&e.captain&&!sim.crew[6].moving){
   const m=sailors[6],c=sim.crew[6];m.root.rotation.y=Math.atan2(mid.x-c.x,mid.z-c.z);DeckPoses.bend(m,.18,.74);
   m.parts.legL.rotation.x=m.parts.legR.rotation.x=-.5;m.parts.armL.rotation.x=-.7;
   m.parts.armR.rotation.x=e.result?(e.result.won?-2.3:-.3):-.9;
  }
  if(e.kind==='cards'&&(e.result||e.crewResult)&&e.reveal<2.4){
   const m=sailors[e.loser],bob=Math.sin(Math.PI*e.reveal/2.4)*(.5-.5*Math.cos(4*Math.PI*e.reveal));
   m.parts.body.rotation.x+=.26*bob;
   m.parts.armL.rotation.x=m.parts.armR.rotation.x=-1.9+.32*bob;
   m.parts.armL.rotation.z=-.27;m.parts.armR.rotation.z=.27;
   props[e.loser].card.visible=false;
  }
  if(e.kind==='romance'&&e.elapsed>=14&&e.elapsed<16){
   const [a,b]=e.actors.map(id=>sailors[id]),id=e.actors[0],kit=props[id];
   a.root.updateWorldMatrix(true,false);b.root.updateWorldMatrix(true,false);
   const from=a.root.localToWorld(DeckPoses.hand(a,id)),to=b.root.localToWorld(DeckPoses.hand(b,e.actors[1]));
   kit.shell.position.copy(a.root.worldToLocal(from.lerp(to,(e.elapsed-14)/2)));
  }
 }
 return {draw};
};
