const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:1000,height:800}}),errors=[],report={checks:[]};p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.setContent('<select id="speech-limit"><option value="auto">auto</option><option value="1">1</option><option value="5">5</option></select><output id="speech-count"></output>');
  await p.addScriptTag({path:path.resolve(__dirname,'../vendor/three.min.js')});
  await p.addScriptTag({path:path.resolve(__dirname,'../src/deck-speech.js')});await p.addStyleTag({path:path.resolve(__dirname,'../src/deck-speech.css')});
  const checks=await p.evaluate(()=>{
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
   document.getElementById('speech-limit').value='1';ui.draw([entry('order',-40),entry('emergency',40,true)]);result.priority=ui.shown.length===1&&ui.shown[0].key==='emergency';
   document.getElementById('speech-limit').value='5';ui.draw([entry('routine',0),entry('urgent',0,true)]);result.overlap=ui.shown.length===1&&ui.shown[0].key==='urgent';
   ui.draw([entry('a',0)],true);result.blocked=ui.shown.length===0;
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
  const fixture=()=>p.evaluate(()=>{const d=DeckDemo;d.view('0');d.clearSpeech();[0,5,6,9,10,11,13].forEach(i=>d.say(i,'manual'));});await fixture();await p.waitForFunction(()=>DeckDemo.speechVisible.length>0);
  let shown=await p.evaluate(()=>DeckDemo.speechVisible);assert.ok(shown.length<=3);assert.equal(await p.locator('#speech').isVisible(),false);
  await p.screenshot({path:'artifacts/speech-desktop.png'});
  const who=Number(shown[0].key.split('-')[1]);
  await p.evaluate(who=>{DeckDemo.clearSpeech();DeckDemo.say(who,'critical');DeckDemo.say(6,'manual');document.getElementById('speech-limit').value='1'},who);
  await p.waitForFunction(()=>DeckDemo.speechVisible.length===1&&DeckDemo.speechVisible[0].urgent);assert.equal(await p.locator('.crew-bubble.urgent:visible').count(),1);
  await p.screenshot({path:'artifacts/speech-emergency.png'});
  await p.evaluate(()=>DeckDemo.view('2'));await p.waitForFunction(()=>!DeckDemo.speechVisible.some(e=>e.urgent));
  // Watch assignments vary. Track the visible speaker we just observed.
  await p.evaluate(id=>{DeckDemo.view('0');DeckDemo.clearSpeech();DeckDemo.say(id,'manual');},who);
  await p.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning&&DeckDemo.speechVisible.length===1);
  const before=await p.evaluate(()=>DeckDemo.speechVisible[0].head.x);
  const home=await p.evaluate(id=>{const c=DeckDemo.sim.crew[id],x=c.x;c.x-=35;return x},who);
  await p.waitForFunction(x=>Math.abs(DeckDemo.speechVisible[0]?.head.x-x)>10,before);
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
  if(!await p.evaluate(()=>DeckDemo.paused))await p.keyboard.press('Space');
  await p.evaluate(()=>{DeckDemo.clearSpeech();DeckDemo.duel.foe.speech={id:3,stage:'fire',ttl:5,text:'水往火根泼！'};DeckDemo.say(6,'manual');document.getElementById('speech-limit').value='1'});
  await p.evaluate(()=>DeckDemo.advance(0));
  assert.ok(!(await p.evaluate(()=>DeckDemo.speechVisible)).some(e=>e.key.startsWith('enemy-')));
  await p.keyboard.press('b');
  await p.waitForFunction(()=>DeckDemo.speechVisible.length===1&&DeckDemo.speechVisible[0].key==='enemy-0-3');
  await p.screenshot({path:'artifacts/speech-enemy.png'});
  await p.evaluate(()=>DeckDemo.duel.foe.crew[3].dead=true);await p.waitForFunction(()=>!DeckDemo.speechVisible.some(e=>e.key==='enemy-0-3'));
  report.checks.push('enemy actual boarding head anchor; enemy urgency shares player cap; dead enemy immediately hidden');
  assert.deepEqual(errors,[]);report.ok=true;
 }catch(e){report.failure=e.stack;await p.screenshot({path:'artifacts/speech-failure.png'});throw e}
 finally{report.errors=errors;fs.writeFileSync('artifacts/speech-report'+(process.env.DEMO_URL?'-online':'')+'.json',JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

