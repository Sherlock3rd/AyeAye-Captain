const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:1000,height:800}}),errors=[],report={checks:[]};p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.setContent('<select id="speech-limit"><option value="auto">auto</option><option value="1">1</option><option value="5">5</option></select><output id="speech-count"></output>');
  await p.addScriptTag({path:path.resolve(__dirname,'../vendor/three.min.js')});
  await p.addScriptTag({path:path.resolve(__dirname,'../src/deck-speech.js')});await p.addStyleTag({path:path.resolve(__dirname,'../src/deck-speech.css')});
  const checks=await p.evaluate(async()=>{
   const T=THREE,scene=new T.Scene(),camera=new T.OrthographicCamera(-100,100,80,-80,.1,500);camera.position.set(0,0,100);camera.lookAt(0,0,0);camera.updateProjectionMatrix();camera.updateMatrixWorld();
   const root=new T.Group(),owner=new T.Group();scene.add(root);root.add(owner);
   const wall=new T.Mesh(new T.BoxGeometry(30,30,5),new T.MeshBasicMaterial());wall.position.set(-40,0,20);root.add(wall);scene.updateMatrixWorld(true);
   const ui=DeckSpeech.create({camera,obstacles:()=>[root]});
   const entry=(key,x,urgent=false)=>({key,head:new T.Vector3(x,0,0),samples:[new T.Vector3(x,0,0)],owner,name:'船员',text:'抓牢绳！',kind:urgent?'critical':'manual',urgent,priority:urgent?130:20,serial:x});
   const result={};ui.draw([entry('hidden',-40)]);result.wall=ui.shown.length===0;
   wall.visible=false;ui.draw([entry('seen',-40)]);result.clear=ui.shown.length===1;
   result.anchor=Math.abs(ui.shown[0].box.x+ui.shown[0].box.width/2-ui.shown[0].head.x)<1;
   owner.visible=false;ui.draw([entry('hidden-parent',0)]);result.hidden=ui.shown.length===0;owner.visible=true;
   ui.draw([entry('offscreen',140)]);result.offscreen=ui.shown.length===0;
   wall.visible=true;wall.material.clippingPlanes=[new T.Plane(new T.Vector3(1,0,0),0)];ui.draw([entry('cutaway',-40)]);result.clipped=ui.shown.length===1;wall.visible=false;
   document.getElementById('speech-limit').value='1';ui.draw([{...entry('order',-40),priority:500},entry('emergency',40,true)]);result.priority=ui.shown.length===1&&ui.shown[0].key==='emergency';
   document.getElementById('speech-limit').value='5';ui.draw([entry('routine',0),entry('urgent',0,true)]);result.overlap=ui.shown.length===1&&ui.shown[0].key==='urgent';
   ui.draw([entry('a',0)],true);result.blocked=ui.shown.length===0;
   const back=document.createElement('button');back.id='scene-exit';
   back.style.cssText='position:fixed;left:6px;top:310px;width:34px;height:110px';document.body.append(back);
   const long={...entry('practice',-75.6),text:'各守各的活，干完我请第一杯。'};
   ui.draw([long]);const wrap=ui.shown[0];
   result.wrap=!!wrap&&wrap.box.x>=back.getBoundingClientRect().right+6&&Math.abs(wrap.box.x+wrap.box.width/2-wrap.head.x)<1&&Math.abs(wrap.box.y+wrap.box.height+7-wrap.head.y)<1;
   ui.draw([{...long,head:new T.Vector3(-87,0,0)}]);result.noRoom=ui.shown.length===0;
   back.remove();ui.draw([long]);result.restore=!!ui.shown[0]&&ui.shown[0].box.width>wrap?.box.width;
   const dock=document.createElement('div');dock.id='view-dock';
   dock.style.cssText='position:fixed;right:10px;top:280px;width:40px;height:110px';document.body.append(dock);
   const toBow={...entry('bow',65,true),text:'第二句，等上一句收起。'};
   ui.draw([toBow]);const full=ui.shown[0];
   toBow.head.x=79;ui.draw([toBow]);const narrow=ui.shown[0];
   result.rightWrap=!!narrow&&narrow.box.width<full.box.width&&narrow.box.height>full.box.height&&
    narrow.box.x+narrow.box.width+6<=dock.getBoundingClientRect().left&&
    Math.abs(narrow.box.x+narrow.box.width/2-narrow.head.x)<1;
   dock.remove();ui.draw([toBow]);result.rightRestore=ui.shown[0]?.box.width===full.box.width;
   wall.material.clippingPlanes=null;
   const walking={...entry('walk',-40),serial:42},draw=()=>ui.draw([walking]);
   draw();
   const node=document.querySelector('[data-speaker=walk]'),span=node.lastChild.firstChild;
   const pop=node.getAnimations()[0],width=ui.shown[0].box.width;
   pop.pause();pop.currentTime=90;
   const hidden=new MutationObserver(()=>{});hidden.observe(node,{attributeFilter:['hidden']});
   for(let i=0;i<20;i++){walking.head.x+=.05;draw()}
   result.stable=!hidden.takeRecords().length&&node.lastChild.firstChild===span&&
    node.getAnimations()[0]===pop&&ui.shown[0].box.width===width;
   result.pop=pop.effect.getKeyframes().some(f=>f.transform.includes('1.055'));
   pop.finish();
   result.noFlash=true;
   for(let i=0;i<5;i++){
    wall.visible=true;draw();result.noFlash&&=node.hidden;
    wall.visible=false;draw();result.noFlash&&=node.hidden&&!ui.shown.length;
   }
   await new Promise(resolve=>setTimeout(resolve,155));draw();
   result.resumed=!node.hidden&&!node.getAnimations().length&&node.lastChild.firstChild===span;
   walking.remaining=.09;draw();
   result.close=Number(getComputedStyle(node).opacity)<1&&node.getBoundingClientRect().width<width&&
    ui.shown[0].box.width===width&&Math.abs(node.getBoundingClientRect().bottom+7-ui.shown[0].head.y)<1;
   wall.visible=true;draw();wall.visible=false;walking.head.x+=9;draw();
   result.noLastFrameFlash=node.hidden;
   walking.remaining=3.5;walking.serial++;walking.text='下一句';draw();
   result.next=node.textContent.includes('下一句')&&node.getAnimations().length===1&&!node.style.opacity;
   // A scripted exchange stays on the same two actors behind the sail.
   const crew={...entry('captain',-40),kind:'passage',name:'杰克',story:true};
   const chase={...entry('pursuer',40),kind:'pursuit',story:true,enemy:true,priority:-1};
   const limit=document.getElementById('speech-limit');
   wall.visible=true;limit.value='1';ui.draw([chase,crew]);
   result.scriptPriority=ui.shown.length===1&&ui.shown[0].key==='captain';
   const lead=document.querySelector('[data-speaker=captain]');
   limit.value='auto';ui.draw([chase,crew]);
   result.twoShips=ui.shown.length===2&&!lead.hidden;
   chase.head.copy(crew.head);ui.draw([chase,crew]);
   result.sharedSpace=ui.shown.length===1&&ui.shown[0].key==='captain';
   crew.head.x=-94;ui.draw([crew]);
   const edge=ui.shown[0];
   result.storyEdge=!!edge&&edge.box.x>=8&&Math.abs(edge.box.x+parseFloat(lead.style.getPropertyValue('--tail-x'))-edge.head.x)<1;
   crew.head.y=75;ui.draw([crew]);
   result.storyTop=ui.shown.length===1&&lead.classList.contains('below-head');
   limit.add(new Option('关闭','0'));limit.value='0';ui.draw([chase,crew]);
   result.quiet=ui.shown.length===0&&lead.hidden;
   return result;
  });assert.ok(Object.values(checks).every(Boolean),JSON.stringify(checks));report.checks.push(checks);
  // The tutorial starts on a cutter and pins its own camera. Exercise free
  // deck changes aboard the flagship after recalling the crew and sailing.
  const url=new URL(process.env.DEMO_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')));
  url.searchParams.set('sandbox','1');url.searchParams.set('seed','35');
  await p.setViewportSize({width:1440,height:900});await p.goto(url.href);await p.waitForFunction(()=>window.DeckDemo);
  await p.locator('#game-loading').waitFor({state:'hidden'});
  await p.evaluate(()=>{
   const d=DeckDemo;if(!d.paused)document.querySelector('#pause').click();
   d.voyage.chance=0;d.routine.illnessChance=d.routine.fallChance=0;d.routine.meeting.phase='done';d.social.state.enabled=false;d.advance(15);
  });
  await p.locator('#shore-recall').click();await p.evaluate(()=>DeckDemo.advance(110));
  await p.locator('#map-open').click();await p.locator('[data-route="fishing"]').click();
  await p.evaluate(()=>DeckDemo.advance(63.611));await p.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning);
  // The old layout only moved bubbles away from their speakers when
  // viewing the entire sailing ship. Check this before cutting to deck 0.
  const cruiseCheck=async()=>{
   const proof=await p.evaluate(()=>{
    const d=DeckDemo;d.clearSpeech();
    d.sim.crew.forEach(c=>d.say(c.id,'manual'));
    d.advance(0);
    const bubbles=[...document.querySelectorAll('.crew-bubble:not([hidden])')];
    return {mode:d.mode,leaders:document.querySelectorAll('.crew-leader').length,
     bubbles:bubbles.map(n=>{
      const k=n.dataset.speaker,r=n.getBoundingClientRect(),h=d.speechVisible.find(e=>e.key===k).head;
      return {dx:r.left+r.width/2-h.x,dy:r.bottom+7-h.y,offset:n.classList.contains('offset'),
       name:n.firstElementChild.textContent,text:n.lastElementChild.textContent,
       source:d.log.find(e=>'crew-'+e.id===k)};
     })};
   });
   assert.equal(proof.mode,'ship');assert.equal(proof.leaders,0);
   assert.ok(proof.bubbles.length>0,'a visible speaker in the whole-ship camera');
   for(const item of proof.bubbles){
    assert.ok(Math.abs(item.dx)<1&&Math.abs(item.dy)<1&&!item.offset,'bubble tip must follow the head');
    assert.equal(item.name,item.source.name);assert.equal(item.text,item.source.text);
   }
   report.checks.push({cruiseAnchors:proof.bubbles.length});
  };
  await cruiseCheck();await p.mouse.move(720,450);
  for(let i=0;i<2;i++)await p.mouse.wheel(0,180);
  await p.waitForTimeout(500);await cruiseCheck();
  for(let i=0;i<2;i++)await p.mouse.wheel(0,-180);
  const fixture=()=>p.evaluate(()=>{const d=DeckDemo;d.view('0');d.clearSpeech();[0,5,6,9,10,11,13].forEach(i=>d.say(i,'manual'));});await fixture();await p.waitForFunction(()=>DeckDemo.speechVisible.length>0);
  let shown=await p.evaluate(()=>DeckDemo.speechVisible);assert.ok(shown.length<=3);assert.equal(await p.locator('#speech').isVisible(),false);
  await p.screenshot({path:'artifacts/speech-desktop.png'});
  const who=Number(shown[0].key.split('-')[1]);
  const held=await p.evaluate(id=>{
   const d=DeckDemo,key='crew-'+id;
   const n=()=>document.querySelector('.crew-bubble[data-speaker="'+key+'"]:not([hidden])');
   d.clearSpeech();d.say(id,'manual','抓住绳子！');d.advance(0);
   const first=n();
   d.say(id,'manual','下一道命令');d.advance(0);
   return !!first&&first===n()&&first.lastElementChild.textContent==='抓住绳子！'&&d.log[0].text==='下一道命令';
  },who);
  assert.ok(held,'a second event goes in the log without overwriting a drawn bubble');
  report.checks.push({held});
  await p.evaluate(who=>{DeckDemo.clearSpeech();DeckDemo.say(who,'critical');DeckDemo.say(6,'manual');document.getElementById('speech-limit').value='1'},who);
  await p.waitForFunction(()=>DeckDemo.speechVisible.length===1&&DeckDemo.speechVisible[0].urgent);assert.equal(await p.locator('.crew-bubble.urgent:visible').count(),1);
  await p.screenshot({path:'artifacts/speech-emergency.png'});
  await p.evaluate(()=>DeckDemo.view('2'));await p.waitForFunction(()=>!DeckDemo.speechVisible.some(e=>e.urgent));
  // Watch assignments vary. Track the visible speaker we just observed.
  await p.evaluate(id=>{DeckDemo.view('0');DeckDemo.clearSpeech();DeckDemo.say(id,'manual');},who);
  await p.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning&&DeckDemo.speechVisible.length===1);
  // Move along a clear stretch of deck. A long blind step can land behind
  // the foremast, where the visibility test must suppress the whole bubble.
  const probe=await p.evaluate(id=>{
   const d=DeckDemo,c=d.sim.crew[id],home=c.x,key='crew-'+id;
   const anchor=()=>d.speechVisible.find(s=>s.key===key);
   const start=anchor().head.x;
   const steps=[];
   for(const dx of [-15,15,-28,28]){
    c.x=home+dx;d.advance(0);
    const tip=anchor();
    if(!tip){steps.push({dx,hidden:true});continue;}
    const rect=document.querySelector('.crew-bubble[data-speaker="'+key+'"]').getBoundingClientRect();
    const delta=tip.head.x-start;
    steps.push({dx,delta,tailX:rect.left+rect.width/2-tip.head.x,tailY:rect.bottom+7-tip.head.y});
    if(Math.abs(delta)>10)break;
   }
   return {home,key,steps};
  },who);
  const {home}=probe,step=probe.steps.at(-1);
  assert.ok(Math.abs(step.delta)>10&&Math.abs(step.tailX)<1&&Math.abs(step.tailY)<1,JSON.stringify(probe));
  report.checks.push(probe);
  await p.evaluate(id=>DeckDemo.sim.crew[id].x=9000,who);await p.waitForFunction(()=>DeckDemo.speechVisible.length===0);
  await p.evaluate(([id,x])=>DeckDemo.sim.crew[id].x=x,[who,home]);
  report.checks.push('actual crew head follows movement; offscreen and hidden deck suppress; urgent displaces captain order at limit one');
  for(const [width,height] of [[320,568],[390,844],[768,1024],[844,390],[1440,900]]){
   await p.setViewportSize({width,height});await p.evaluate(()=>{document.getElementById('speech-limit').value='auto'});await fixture();
   await p.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning);
   const rows=await p.evaluate(()=>DeckDemo.speechVisible);assert.ok(rows.length<=(width<600?2:3));
   for(const r of rows){assert.ok(r.box.x>=8&&r.box.y>=8&&r.box.x+r.box.width<=width-8);assert.ok(Math.abs(r.box.x+r.box.width/2-r.head.x)<1)}
   await p.screenshot({path:`artifacts/speech-${width}.png`});report.checks.push({width,height,visible:rows.length});
  }
  await p.locator('#debug-toggle').click();await p.locator('#speech-limit').selectOption('5');await p.waitForFunction(()=>document.getElementById('speech-count').textContent.endsWith('/ 5'));await p.locator('#debug-close').click();
  await p.evaluate(()=>{DeckDemo.clearSpeech();DeckDemo.say(6,'manual');DeckDemo.advance(10)});assert.ok(!(await p.evaluate(()=>DeckDemo.speechVisible)).some(e=>e.kind==='manual'));
  await p.locator('#debug-toggle').click();await p.locator('[data-spawn="near"]').click();
  // The spawn button can still own keyboard focus. Space would activate
  // that button instead of freezing the encounter for the visibility probe.
  await p.evaluate(()=>{if(!DeckDemo.paused)document.getElementById('pause').click()});
  assert.ok(await p.evaluate(()=>DeckDemo.paused));
  await p.evaluate(()=>{const d=DeckDemo;d.clearSpeech();d.duel.foe.speech={id:3,stage:'fire',ttl:5,text:'水往火根泼！'};d.say(6,'manual');document.getElementById('speech-limit').value='1';d.advance(0)});
  assert.ok(!(await p.evaluate(()=>DeckDemo.speechVisible)).some(e=>e.key.startsWith('enemy-')));
  await p.keyboard.press('b');
  await p.waitForFunction(()=>!document.getElementById('debug').hidden&&!DeckDemo.cameraDirector.transitioning);
  // Lower gunners no longer appear above the hull. Exercise a real, visible
  // crew member instead of assuming the old gunner at index 3 is on deck.
  const foeProbe=()=>p.evaluate(()=>{
   const d=DeckDemo,f=d.duel.foe,below=f.crew.find(c=>c.deck===1);
   if(below){
    f.speech.id=below.id;d.advance(0);
    if(d.speechVisible.some(e=>e.key.startsWith('enemy-')))throw Error('hidden gunner leaked through the deck');
   }
   for(const c of f.crew.filter(c=>!c.dead&&c.deck===0)){
    f.speech.id=c.id;d.advance(0);
    const [r]=d.speechVisible;
    if(d.speechVisible.length===1&&r.key==='enemy-0-'+c.id&&r.urgent)return c.id;
   }
   return -1;
  });
  let speaker=await foeProbe();
  for(let i=0;i<5&&speaker<0;i++){
   await p.mouse.move(640,490);await p.mouse.down();await p.mouse.move(805,515,{steps:4});await p.mouse.up();
   await p.waitForTimeout(200);speaker=await foeProbe();
  }
  assert.ok(speaker>=0,'at least one exposed enemy deck position must be able to speak in debug');
  await p.screenshot({path:'artifacts/speech-enemy.png'});
  await p.evaluate(id=>DeckDemo.duel.foe.crew[id].dead=true,speaker);
  await p.waitForFunction(id=>!DeckDemo.speechVisible.some(e=>e.key==='enemy-0-'+id),speaker);
  report.checks.push('concealed gunners silent, visible enemy shares the cap in debug, dead enemy hidden');
  // Practice has a left return button as well as the normal layer controls.
  // Crossing a region used to make this short toast wrap over the speaker.
  url.searchParams.set('scene','route');url.searchParams.set('origin','a');
  await p.setViewportSize({width:320,height:568});await p.goto(url.href);
  await p.waitForFunction(()=>window.DeckDemo);await p.locator('#game-loading').waitFor({state:'hidden'});
  await p.evaluate(()=>{
   const d=DeckDemo;if(!d.paused)document.getElementById('pause').click();
   d.view('0');d.advance(1);
  });
  await p.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning);
  const region=await p.evaluate(()=>{
   const d=DeckDemo,toast=document.getElementById('notice');
   d.clearSpeech();d.say(10,'manual','第一句，先听我说完。');d.advance(0);
   const before=d.speechVisible[0];
   toast.className='show';toast.textContent='进入双礁潮口 · 海况随海域渐变';d.advance(0);
   const after=d.speechVisible[0],r=toast.getBoundingClientRect();
   return {before:before?.key,after:after?.key,space:after?.box.y-r.bottom,
    right:document.getElementById('view-dock').getBoundingClientRect().left-r.right};
  });
  assert.ok(region.before==='crew-10'&&region.after===region.before&&region.space>=6&&region.right>=6,JSON.stringify(region));
  report.checks.push({region});
  assert.deepEqual(errors,[]);report.ok=true;
 }catch(e){report.failure=e.stack;await p.screenshot({path:'artifacts/speech-failure.png'});throw e}
 finally{report.errors=errors;fs.writeFileSync('artifacts/speech-report'+(process.env.DEMO_URL?'-online':'')+'.json',JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

