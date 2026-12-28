window.DeckLoading=(()=>{
 const panel=document.getElementById('game-loading'),label=document.getElementById('loading-label');let generation=0;
 if(!new URLSearchParams(location.search).has('sandbox')){panel.querySelector('img').hidden=true;panel.querySelector('small').textContent='序航 / 船长与吉布斯';label.textContent='正在准备双人小船与大海…';}
 // The web edition can start fetching the two speakers while the rest
 // of the scene is still parsing. A direct visit to port only needs the ship.
 const cover=panel.querySelector('img');
 if(!cover.hidden)cover.loading='eager';
 if(cover.hidden&&panel.dataset.faces){
  for(const href of panel.dataset.faces.split(' ')){
   const hint=document.createElement('link');
   hint.rel='preload';hint.as='image';hint.href=href;document.head.append(hint);
  }
 }
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 async function show(text,job){const token=++generation;panel.hidden=false;panel.classList.remove('loaded');label.textContent=text;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));try{await job?.();await wait(450);if(token===generation){panel.classList.add('loaded');await wait(250);if(token===generation)panel.hidden=true;}}catch(e){fail('加载未完成，请刷新后重试。');throw e;}}
 async function ready(){
  const token=++generation;label.textContent='船只与港口已就绪';
  // The first playable frame is ready. Give opening art a head start,
  // but a stalled image must not keep the helm or shore controls covered.
  // Keep loading in the background and let the normal UI reuse the result.
  const decode=image=>image.decode?.().catch(()=>{});
  const first=cover.hidden?['captain','helm'].map(key=>{
   const i=new Image();i.src=DeckCharacterArt.urls[key];return decode(i);
  }):[decode(cover)];
  await Promise.all([wait(650),Promise.race([Promise.all(first),wait(3200)])]);
  if(token===generation){panel.classList.add('loaded');await wait(250);if(token===generation)panel.hidden=true;}
 }
 function fail(text){generation++;panel.hidden=false;label.textContent=text;panel.classList.add('loading-error');}
 addEventListener('error',()=>{if(!window.DeckDemo)fail('加载遇到错误，请刷新页面重试。');});
 return {show,ready,fail};
})();
