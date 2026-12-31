// Real island tutorial, in a fresh profile with a separate first-voyage save.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')));
url.searchParams.set('fte','trial');url.searchParams.set('seed','35');
const out=path.resolve('artifacts',process.env.GAME_URL?'captain-live':'captain-local');
fs.mkdirSync(out,{recursive:true});
function inspect(){
 const d=DeckDemo,view=d.shoreView,actor=view.puppets[6],tag=document.querySelector('#shore-captain-marker');
 const rect=tag.getBoundingClientRect(),head=actor.parts.body.localToWorld(new THREE.Vector3(0,24,0)).project(d.camera);
 const x=(head.x+1)*innerWidth/2,y=(1-head.y)*innerHeight/2-3;
 const hit=r=>document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
 const blocked=[],signs=[];
 for(const el of document.querySelectorAll('.shore-building-label:not([hidden]),#debug-toggle,#scene-exit,#shore-toolbar,#notice.show,#gold-resource')){
  const r=el.getBoundingClientRect();
  if(!r.width||getComputedStyle(el).visibility==='hidden')continue;
  if(r.right>rect.left&&r.left<rect.right&&r.bottom>rect.top&&r.top<rect.bottom)blocked.push(el.id);
  if(el.dataset.place)signs.push([el.id,el.contains(hit(r))]);
 }
 const town=d.islandsView.entries.find(e=>e.island.port===d.ports.state.docked).town;
 const ring=town.children.find(o=>o.visible&&o.geometry?.type==='RingGeometry'&&o.renderOrder===30);
 const arrow=tag.querySelector(tag.classList.contains('offscreen')?'.bearing':'svg').getBoundingClientRect();
 return {stage:d.fte.state.stage,width:innerWidth,height:innerHeight,blocked,signs,hit:tag.contains(hit(rect)),
  head:[x,y],visible:getComputedStyle(tag).visibility==='visible'&&rect.width>0,
  edge:tag.classList.contains('offscreen'),bearing:parseFloat(tag.style.getPropertyValue('--bearing')),
  tipError:Math.hypot(arrow.x+arrow.width/2-x,arrow.bottom-y),
  ring:!!ring&&2*ring.geometry.parameters.outerRadius*ring.scale.x*innerHeight*d.camera.zoom/(d.camera.top-d.camera.bottom),
  centered:Math.abs(x-innerWidth/2)<3,inside:rect.left>=0&&rect.right<=innerWidth&&rect.top>=0&&rect.bottom<=innerHeight};
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const errors=[],checks=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(30000);
 const tap=s=>p.locator(s).tap(),tick=n=>p.evaluate(n=>DeckDemo.advance(n),n);
 async function next(stage){
  for(let i=0;i<30&&await p.evaluate(()=>DeckDemo.fte.state.stage)===stage;i++)await tap('#fte-cg-next');
  assert.notEqual(await p.evaluate(()=>DeckDemo.fte.state.stage),stage);
 }
 async function check(label,edge=false,walking=false){
  await p.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning&&innerWidth===document.querySelector('#stage').clientWidth);
  const a=await p.evaluate(inspect);checks.push({label,...a});console.log(label,JSON.stringify(a));
  await p.screenshot({path:path.join(out,label+'.png')});
  assert.ok(a.visible&&a.inside&&(walking||a.hit));assert.deepEqual(a.blocked,[]);
  assert.ok(a.signs.every(([,hit])=>hit));assert.equal(a.edge,edge);
  if(!edge)assert.ok(a.tipError<.1&&a.ring>=19.9&&a.ring<65);
  return a;
 }
 try{
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
  await p.waitForFunction(()=>window.DeckDemo&&!DeckLoading.opening);
  await p.evaluate(()=>{if(!DeckDemo.paused)document.getElementById('pause').click()});
  await tap('#debug-toggle');await tap('#fte-skip-island');await tap('#fte-briefing-next');
  await p.locator('#shore-go-crew.fte-target').waitFor();
  await check('quay');await tap('#shore-go-crew');await tick(3.3);
  await check('walk',false,true);await tick(23);
  await tap('#port-choice-inheritance');await next('giftCG');await tick(30);
  await tap('#fte-briefing-next');await tap('#shore-transfer');await tick(6.2);
  await next('transferCG');await next('nemesisCG');await tick(6);await next('crewCG');
  await p.locator('#shore-go-board.fte-target').waitFor();
  assert.ok(await p.locator('#shore-captain-marker').isHidden());
  await tap('#shore-go-board');await tick(30);await tap('#port-choice-world');await next('worldCG');
  await p.locator('#shore-recall.fte-target').waitFor();
  for(const [width,height]of [[320,568],[390,844],[568,320],[668,375],[844,390]]){
   await p.setViewportSize({width,height});
   await p.waitForFunction(w=>innerWidth===w&&document.querySelector('#stage').clientWidth===w,width);
   await tick(0);const r=await check('office-'+width);assert.equal(r.signs.length,4);
   if(width===320)assert.ok((await p.locator('#shore-go-story').boundingBox()).y<r.head[1]);
  }
  await p.evaluate(()=>{const v=DeckDemo.shoreView;v.magnify(3.5);v.pan(-1800,1200);DeckDemo.advance(0)});
  await p.waitForFunction(()=>document.querySelector('#shore-captain-marker.offscreen'));
  await p.waitForTimeout(800);
  const edge=await check('edge',true);
  assert.ok(edge.head[0]<0&&edge.head[1]<0&&Math.cos(edge.bearing)<0&&Math.sin(edge.bearing)>0);
  await tap('#shore-captain-marker');
  await p.waitForFunction(()=>!document.querySelector('#shore-captain-marker.offscreen'));
  await p.waitForTimeout(1050);
  const focus=await check('focus');assert.ok(focus.centered);assert.equal(focus.stage,'depart');
  await tap('#shore-recall');await tick(65);
  assert.ok(await p.locator('#shore-captain-marker').isHidden());
  assert.equal(await p.evaluate(()=>DeckDemo.ports.state.phase),'awaiting');
  assert.deepEqual(errors,[]);console.log('PASS island captain');
 }catch(e){await p.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});throw e}
 finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({checks,errors},null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
