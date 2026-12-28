window.DeckLoading=(()=>{
 const panel=document.getElementById('game-loading'),label=document.getElementById('loading-label');let generation=0;
 const prologue=!new URLSearchParams(location.search).has('sandbox');
 const cover=panel.querySelector('img');
 function ship(id,title){
  if(cover.dataset.loadingShip!==id){
   cover.dataset.loadingShip=id;cover.src=DeckShipImages[id];
   cover.alt=(title||'双人小船')+' · 启航';
  }
  panel.querySelector('small').textContent=title?title+' / 东行航程':'序航 / 船长与吉布斯';
 }
 if(prologue){ship('cutter2');label.textContent='正在准备双人小船与大海…';}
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
  const picture=decode(cover).then(async()=>{
   if(token!==generation)return;
   label.textContent='船只与港口已就绪';
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   await wait(1120);
  });
  const faces=prologue&&window.DeckDemo.fte.atSea()?['captain','helm'].map(key=>{
   const i=new Image();i.src=DeckCharacterArt.urls[key];return decode(i);
  }):[];
  await Promise.race([Promise.all([picture,...faces]),wait(3950)]);
  if(token===generation){panel.classList.add('loaded');await wait(250);if(token===generation)panel.hidden=true;}
 }
 function fail(text){generation++;panel.hidden=false;label.textContent=text;panel.classList.add('loading-error');}
 addEventListener('error',()=>{if(!window.DeckDemo)fail('加载遇到错误，请刷新页面重试。');});
 return {show,ready,ship,fail,get opening(){return !panel.hidden}};
})();
