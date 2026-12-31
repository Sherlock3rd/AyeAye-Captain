window.DeckLoading=(()=>{
 const panel=document.getElementById('game-loading'),label=document.getElementById('loading-label');let generation=0;
 const query=new URLSearchParams(location.search),prologue=!query.has('sandbox'),arena=!prologue&&query.get('scene')==='pvp';
 const cover=panel.querySelector('img');
 function ship(id,title){
  panel.classList.remove('preparing-sea');
  if(cover.dataset.loadingShip!==id){
   cover.dataset.loadingShip=id;cover.src=DeckShipImages[id];
   cover.alt=(title||'双人小船')+' · 启航';
  }
  if(arena){
   panel.querySelector('small').textContent='NEMESIS / PvP';
   label.textContent='正在准备对战海域…';
   panel.querySelector('p:last-child').textContent='蓝帆对红帆，击沉对方的船。';
   return;
  }
  panel.querySelector('small').textContent=title?title+' / 东行航程':'序航 / 船长与吉布斯';
 }
 if(prologue){panel.classList.add('preparing-sea');label.textContent='正在启航…';}
 else ship('nemesis','NEMESIS');
 if(prologue&&panel.dataset.faces){
  for(const href of panel.dataset.faces.split(' ')){
   const hint=document.createElement('link');
   hint.rel='preload';hint.as='image';hint.href=href;document.head.append(hint);
  }
 }
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 async function show(text,job){const token=++generation;panel.hidden=false;panel.classList.remove('loaded');label.textContent=text;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));try{await job?.();await wait(450);if(token===generation){panel.classList.add('loaded');await wait(250);if(token===generation)panel.hidden=true;}}catch(e){fail('加载未完成，请刷新后重试。');throw e;}}
 async function ready(){
  const token=++generation;
  // Allow a real paint after decoding, even when the WebGL scene is ready first.
  // A missing HTTP asset must never make the game unplayable.
  const decode=img=>img.decode?img.decode().catch(()=>{}):Promise.resolve();
  if(prologue&&window.DeckDemo.fte.atSea()){
   // Start on the live sea. Portraits have five seconds to warm up.
   for(const src of [DeckCharacterArt.urls[DeckCharacterArt.entry(6).key],DeckCharacterArt.urls.helm]){const i=new Image();i.src=src;decode(i);}
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   if(token===generation)panel.hidden=true;
   return;
  }
  const picture=decode(cover).then(async()=>{
   if(token!==generation)return;
   label.textContent=arena?'双方舰船已就绪':'船只与港口已就绪';
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   await wait(1120);
  });
  await Promise.race([picture,wait(3950)]);
  if(token===generation){panel.classList.add('loaded');await wait(250);if(token===generation)panel.hidden=true;}
 }
 function fail(text){generation++;panel.hidden=false;label.textContent=text;panel.classList.add('loading-error');}
 addEventListener('error',()=>{if(!window.DeckDemo)fail('加载遇到错误，请刷新页面重试。');});
 return {show,ready,ship,fail,get opening(){return !panel.hidden}};
})();
