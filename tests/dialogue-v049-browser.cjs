/* Browser regression for conversations. Run after node build-decks.cjs.
   Optional FTE_URL points to an already deployed edition. */
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const url=new URL(process.env.FTE_URL||pathToFileURL(path.resolve('decks.html')));
url.searchParams.set('play','voyage');
const sizes=[[1440,900],[390,844],[320,568],[844,390],[667,375]];
const prefix='artifacts/v051-dialogue'+(process.env.FTE_URL?'-online':'');
const evidence={sizes,checks:[],errors:[]};
fs.mkdirSync('artifacts',{recursive:true});

async function open(browser,mode){
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 page.on('pageerror',err=>evidence.errors.push(err.message));
 page.setDefaultTimeout(14000);
 const address=new URL(url);
 if(mode==='port')address.searchParams.set('sandbox',1);
 if(mode==='meeting')await page.addInitScript(saved=>localStorage.setItem('ayeaye-departure-v1',JSON.stringify(saved)),JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/fte-departure.json'),'utf8')));
 await page.goto(address.href,{waitUntil:'domcontentloaded',timeout:150000});
 await page.waitForFunction(()=>window.DeckDemo);
 await page.locator('#game-loading').waitFor({state:'hidden',timeout:40000});
 if(mode!=='brief')await page.evaluate(()=>{if(!DeckDemo.paused)document.getElementById('pause').click()});
 const tick=n=>page.evaluate(n=>DeckDemo.advance(n),n);
 const click=selector=>page.locator(selector).click();
 const snap=key=>page.screenshot({path:prefix+'-'+key+'.png'});
 async function check(kind,key,actor,screens=false){
  if(kind==='port'&&actor===102&&await page.locator('#port-panel[data-tavern]').count()){
   for(const [width,height] of screens?sizes:[[page.viewportSize().width,page.viewportSize().height]]){
    await page.setViewportSize({width,height});
    const proof=await page.evaluate(async()=>{
     const root=document.querySelector('.tavern-host'),img=root.querySelector('img'),actor=root.querySelector('.tavern-portrait');
     await img.decode();
     const visible=[...document.querySelectorAll('#port-choices button,#port-close,#tavern-work button')].every(b=>{
      const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
     });
     // The standing portrait bleeds past the cropped artwork. Check the
     // visible frame and text, not the intrinsic width of that background.
     const frame=root.getBoundingClientRect(),paint=actor.getBoundingClientRect();
     const overlap=Math.min(frame.right,paint.right)-Math.max(frame.left,paint.left);
     const fit=['#port-panel','.tavern-layout','#port-choices','.tavern-greeting','#tavern-work'].every(s=>{
      const n=document.querySelector(s);return n.scrollWidth<=n.clientWidth+1;
     });
     const inside=frame.x>=0&&frame.right<=innerWidth+1&&frame.y>=0&&frame.bottom<=innerHeight+1;
     return [img.getAttribute('src')===DeckPortArt.crew,Number(actor.dataset.artId),DeckDialogueWindow.spoken()?.id,
      visible,fit&&inside&&overlap>75&&getComputedStyle(actor).backgroundImage!=='none'];
    });
    assert.deepEqual(proof,[true,102,102,true,true],key+' '+width);
    evidence.checks.push({key,width,id:actor});if(screens)await snap(key+'-'+width);
   }
   if(screens)await page.setViewportSize({width:1440,height:900});
   return;
  }
  const root=page.locator('.dialogue-'+kind+':visible');
  await root.waitFor();
  for(const [width,height] of screens?sizes:[[page.viewportSize().width,page.viewportSize().height]]){
   if(screens){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>{
     const cam=DeckDemo.camera;
     return Math.abs((cam.right-cam.left)/(cam.top-cam.bottom)-innerWidth/innerHeight)<.001;
    });
   }
   const data=await root.evaluate(async el=>{
    const $=q=>el.querySelector(q),box=$('.dialogue-sheet'),words=$('.dialogue-words');
    const name=$('.dialogue-ribbon'),person=$('.dialogue-actor');
    const inside=e=>{const b=e.getBoundingClientRect();return b.width>0&&b.height>0&&b.left>=-1&&b.top>=-1&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1&&e.scrollWidth<=e.clientWidth+1};
    await Promise.all([...el.querySelectorAll('img')].map(img=>img.decode()));
    const important=[box,words,...name.children,...el.querySelectorAll('.dialogue-caption,button')];
    const missed=important.filter(e=>!inside(e)).map(e=>[e.id||e.className,e.scrollWidth,e.clientWidth,e.getBoundingClientRect().toJSON()]);
    const timer=$('#morning-timer');
    if(timer){
     const r=timer.getBoundingClientRect(),label=$('.dialogue-caption > span:first-child').getBoundingClientRect();
     if(!inside(timer)||r.top<label.bottom)missed.push(['timer overlaps caption']);
    }
    const blocked=[...el.querySelectorAll('button')].filter(b=>{
     const r=b.getBoundingClientRect();return !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }).map(b=>b.textContent||b.id);
    const a=person.getBoundingClientRect(),b=box.getBoundingClientRect(),n=name.getBoundingClientRect();
    const line=DeckDialogueWindow.spoken();
    const key=person.parentElement.dataset.sheet,img=new Image();img.src=DeckCharacterArt.urls[key];await img.decode();
    const c=document.createElement('canvas');c.width=64;c.height=96;const ctx=c.getContext('2d');ctx.drawImage(img,0,0,64,96);
    const rgba=ctx.getImageData(0,0,64,96).data;let clear=0,ink=0;for(let i=3;i<rgba.length;i+=4){if(rgba[i]<8)clear++;if(rgba[i]>200)ink++;}
    const scene=$('.dialogue-scenery img');
    const place=['board','market','crew',null,'story','harbor','harbor'][+el.dataset.actorId-100];
    const backdrop=el.matches('.dialogue-port,.dialogue-shore')?
      scene?.getAttribute('src')===DeckPortArt[place]&&getComputedStyle(scene).objectFit==='cover'&&inside(scene):
      el.matches('.dialogue-event')?scene?.getAttribute('src')===DeckPortArt.deck&&getComputedStyle(scene).objectFit==='cover'&&inside(scene):
      el.matches('.dialogue-brief')?scene?.getAttribute('src')===DeckPortArt.harbor&&getComputedStyle(scene).objectFit==='cover'&&inside(scene):
      !scene&&getComputedStyle(el.closest('dialog'),'::backdrop').backdropFilter.includes('blur(');
    const cue=$('.dialogue-next .page-cue'),arrow=!$('.dialogue-next')||!!cue&&cue.getBoundingClientRect().width>24;
    return {missed,blocked,backdrop,arrow,id:+el.dataset.actorId,voice:line?.id,exact:words.textContent===line?.text,title:name.textContent,
      portrait:+person.dataset.artId===Number(el.dataset.actorId)&&a.width>45&&a.top<b.top-40&&a.left<innerWidth*.5&&getComputedStyle(person).backgroundImage!=='none',
      trimmed:clear>450&&ink>740&&getComputedStyle(person).clipPath==='none'&&getComputedStyle(person).backgroundImage.includes(img.src),
      ribbon:n.top<b.top&&n.bottom>b.top&&n.left>=4&&n.right<=innerWidth-4,overflow:el.scrollWidth>el.clientWidth+1,
      scroll:words.scrollHeight>words.clientHeight+1,chars:words.textContent.length};
   });
   const msg=key+' @ '+width+' '+JSON.stringify(data);
   assert.deepEqual(data.missed,[],msg);assert.deepEqual(data.blocked,[],msg);
   assert.ok(data.backdrop&&data.arrow,msg);
   assert.equal(data.id,actor,msg);assert.equal(data.voice,actor,msg);assert.ok(data.exact,msg);
   assert.ok(data.portrait&&data.trimmed&&data.ribbon&&data.title&&data.chars&&!data.overflow,msg);
   evidence.checks.push({key,width,id:actor,scroll:data.scroll});
   if(screens)await snap(key+'-'+width);
  }
  if(screens)await page.setViewportSize({width:1440,height:900});
 }
 return {page,click,tick,check,snap};
}

async function firstLine(browser){
 const {page,click,check,tick}=await open(browser,'brief');
 await tick(9.1);
 await page.waitForSelector('[data-turn="1"].fte-target');
 assert.ok(await page.evaluate(()=>!document.querySelector('dialog[open]')&&!DeckDialogueWindow.spoken()&&
  document.querySelector('#fte-caption').hidden&&document.querySelector('.crew-bubble[data-kind=passage]:not([hidden])')?.textContent.includes(DeckFirstStory.text.helm)));
 assert.deepEqual(await page.evaluate(()=>{
  const limit=document.querySelector('#speech-limit'),old=limit.value;
  function change(value){
   limit.value=value;limit.dispatchEvent(new Event('change'));DeckDemo.advance(0);
   const caption=document.querySelector('#fte-caption');
   const speaker=document.querySelector('.crew-bubble[data-kind=passage]:not([hidden])');
   return [DeckDemo.speechVisible.length,caption.hidden,(caption.hidden?speaker:caption)?.textContent];
  }
  return [change('0'),change('1'),change(old)];
 }),await page.evaluate(()=>{
  const line=DeckCrewNames.name(7)+DeckFirstStory.text.helm;
  return [[0,false,line],[1,true,line],[1,true,line]];
 }));
 await page.evaluate(()=>{
  const d=DeckDemo,scene=d.world.root.parent;
  window.renderedCameras=[];
  scene.onBeforeRender=(renderer,scene,camera)=>window.renderedCameras.push(camera===d.camera);
 });
 await tick(0);
 const before=await page.evaluate(()=>DeckDemo.camera.matrixWorld.toArray());
 // Landscape used to leave no room between the countdown and the wheel.
 const original=page.viewportSize();
 await page.setViewportSize({width:667,height:375});
 await page.waitForFunction(()=>innerWidth===667&&innerHeight===375);
 await page.keyboard.down('d');await tick(5.5);
 assert.ok(await page.evaluate(()=>{
  const b=document.querySelector('.crew-bubble[data-kind=passage]:not([hidden])');
  if(!b||b.lastElementChild.textContent!==DeckFirstStory.text.home)return false;
  const box=b.getBoundingClientRect();
  return box.top>document.getElementById('fte-guide').getBoundingClientRect().bottom&&
    box.bottom<document.getElementById('pilot-strip').getBoundingClientRect().top;
 }));
 await tick(4.6);await page.keyboard.up('d');
 await page.setViewportSize(original);await tick(0);
 assert.equal(await page.evaluate(()=>DeckDemo.fte.state.stage),'handover');
 assert.equal(await page.locator('dialog[open]').count(),0);
 await page.waitForSelector('#handover.fte-target');
 assert.ok(await page.evaluate(()=>window.renderedCameras.length>1&&window.renderedCameras.every(Boolean)));
 const matrix=await page.evaluate(()=>DeckDemo.camera.matrixWorld.toArray());
 await tick(1);
 assert.deepEqual(await page.evaluate(()=>DeckDemo.camera.matrixWorld.toArray()),matrix);
 assert.ok(before.length===16);
 await click('#handover');await tick(.5);
 assert.equal(await page.locator('.fte-target').count(),0);assert.ok(await page.locator('#fte-focus').isHidden());
 // The first modal conversation now happens on shore.
 await click('#debug-toggle');await click('#fte-skip-island');
 await check('brief','tavern',7,true);
 assert.equal(await page.locator('#fte-briefing .dialogue-caption,#dialogue-indicator').count(),0);
 assert.doesNotMatch(await page.locator('#fte-briefing .dialogue-words').textContent(),/按住|点击|按键|轻轻带一点舵/);
 await page.keyboard.press('Escape');await tick(2);
 assert.equal(await page.evaluate(()=>DeckDemo.fte.state.elapsed),0);
 await click('#fte-briefing .dialogue-words');
 assert.equal(await page.locator('dialog[open]').count(),0);
 await page.close();
}

async function harbor(browser){
 const {page,click,check,tick}=await open(browser,'port');
 const visible=q=>page.locator(q).isVisible();
 await page.evaluate(()=>{const d=DeckDemo;d.life.scale=0;d.voyage.chance=0;d.routine.illnessChance=d.routine.fallChance=0;d.routine.meeting.phase='done'});
 await tick(35);
 for(const [id,place,ask]of [[100,'board','expeditions'],[101,'market','refill'],[102,'crew','rumor'],[104,'story','routes']]){
  await click('#shore-go-'+place);await tick(35);
  await check('port',place,id,['crew','market','story'].includes(place));
  const expectedChoices={
   board:['expeditions','leave'],market:['service','refill','leave'],
   crew:['drink','rumor'],story:['routes','departure','leave']
  };
  assert.deepEqual(await page.locator('#port-choices button').evaluateAll(nodes=>nodes.map(n=>n.id)),expectedChoices[place].map(k=>k==='drink'?'tavern-drink':'port-choice-'+k));
  const before=await page.evaluate(()=>DeckDemo.ports.state.gold);
  await click('#port-npc-line');assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),before);
  await click('#port-choice-'+ask);
  if(place==='board'){
   assert.ok(await visible('#expedition-board'));
   await click('#survey-close');await check('port',place+'-return',id);
   await click('#port-choice-leave');continue;
  }
  await check('port',place+'-reply',id,place==='market');
  if(place==='market'){
   await click('#port-choice-cancel');
   assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),before);
  }
  if(place==='crew'){
   await click('#tavern-drink');await click('#port-choice-round');assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),before-60);
   assert.ok(await page.locator('#port-choice-round').isDisabled());
   assert.equal(await page.locator('#port-choice-service,#contract-candidates').count(),0);
   await click('#port-choice-rumor');await check('port',place+'-return',id);
  }else if(place==='story'){
   assert.match(await page.locator('#port-npc-line').textContent(),/铁湾港.*双灯海峡/);
   await click('#port-choice-departure');await check('port','story-departure',id);
   assert.match(await page.locator('#port-npc-line').textContent(),/起锚.*引航员/);
   assert.equal(await page.locator('#port-choice-leave').innerText(),'离开');
  }else{
   await click('#port-choice-service');
   assert.equal(await visible('.dialogue-port'),false);
   assert.ok(await visible('#port-content'));
   assert.equal(await page.evaluate(()=>DeckDialogueWindow.spoken()),null);
   await click('#port-service-back');await check('port',place+'-return',id);
  }
  await click(place==='market'||place==='story'?'#port-choice-leave':'#port-close');
  assert.equal(await page.locator('#port-panel[open]').count(),0,place);
 }
 for(const id of [100,101,102,104,105,106]){
  // With the old residents menu gone, target the person on the island.
  await page.evaluate(id=>{
   const d=DeckDemo,r=d.shore.state.residents.find(r=>r.id===id);
   Object.assign(d.shoreView.orbit,{zoom:4,panX:r.x,panZ:r.z,tilt:.96});
  },id);
  await page.waitForFunction(id=>{
   const d=DeckDemo,r=d.shore.state.residents.find(r=>r.id===id),p=d.shoreView.point(r.x,r.z,16).project(d.camera);
   return Math.abs(p.x)<.008&&Math.abs(p.y-.16)<.018&&document.elementFromPoint((p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2)?.id==='stage';
  },id);
  const pos=await page.evaluate(id=>{
   const d=DeckDemo,r=d.shore.state.residents.find(r=>r.id===id),p=d.shoreView.point(r.x,r.z,16).project(d.camera);
   return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2];
  },id);
  await page.mouse.click(...pos);
  assert.equal(await page.evaluate(()=>DeckDemo.shore.state.talking),id,'island resident '+id);
  await tick(40);
  await check('shore','resident-'+id,id,id===104||id===106);
  if(id===104){
   await click('#shore-talk-lines');assert.ok(await visible('#shore-dialogue'));
   await click('#shore-talk-service');await tick(15);await check('port','resident-service',id);
   await click('#port-choice-leave');
  }else if(id===106)await click('#shore-talk-lines');
  else await click('#shore-talk-close');
  assert.equal(await page.locator('dialog[open]').count(),0);
 }
 await page.close();
}

async function firstMeeting(browser){
 const {page,click,check,tick,snap}=await open(browser,'meeting');
 await click('#shore-recall');
 for(let n=0;n<40&&await page.evaluate(()=>DeckDemo.ports.state.phase)!=='awaiting';n++)await tick(10);
 await click('#harbor-badge');await require('./chart-lesson.cjs')(page,undefined,undefined,'fishing');await page.locator('#passage-choices button').first().click();
 for(let n=0;n<165&&await page.evaluate(()=>DeckDemo.routine.meeting.phase)!=='open';n++)await tick(1);
 const cards=page.locator('#morning-box [data-policy]');
 assert.equal(await cards.count(),3);
 assert.equal(await cards.locator('.dialogue-actor').count(),3);
 await page.waitForTimeout(650);await snap('plans-1440');
 await page.locator('#morning-box [data-policy]:enabled').first().click();await tick(0);
 const who=await page.evaluate(()=>DeckDemo.routine.meeting.event.who);
 await check('event','vote',who,true);
 assert.equal(await page.locator('dialog[open]').count(),1);
 assert.equal(await page.locator('#navigation-bar').isVisible(),false);
 await click('#morning-line');assert.equal(await page.evaluate(()=>DeckDemo.routine.meeting.phase),'open');
 await click('#morning-close');await tick(0);
 assert.equal(await page.locator('#morning-box').isVisible(),false);
 if(!await page.locator('#morning-open').isVisible())await click('#helm-toggle');
 await click('#morning-open');await tick(0);
 await click('#morning-box [data-event=no]');await tick(0);
 assert.equal(await page.evaluate(()=>DeckDemo.routine.meeting.phase),'done');
 await check('event','answer',who,true);
 await click('#morning-finish');await tick(0);
 assert.equal(await page.locator('dialog[open]').count(),0);
 assert.equal(await page.locator('#morning-box').isVisible(),false);
 await page.close();
}

(async()=>{
 const exe=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(exe)?exe:undefined,args:['--enable-unsafe-swiftshader']});
 try{
  await firstLine(browser);await harbor(browser);await firstMeeting(browser);
  assert.deepEqual(evidence.errors,[]);evidence.ok=true;
 }catch(e){
  evidence.failure=e.message;
  const page=browser.contexts().flatMap(c=>c.pages()).at(-1);
  if(page)await page.screenshot({path:prefix+'-failure.png'}).catch(()=>{});
  throw e;
 }finally{
  fs.writeFileSync(prefix+'.json',JSON.stringify(evidence,null,2));
  await browser.close();
 }
 console.log(JSON.stringify({ok:true,checks:evidence.checks.length,scroll:evidence.checks.filter(i=>i.scroll)}));
})().catch(e=>{console.error(e);process.exitCode=1});
