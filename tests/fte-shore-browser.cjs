// Real harbor controls and final camera projections. Freeze only between samples.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const out=path.resolve(process.env.SHORE_OUT||'artifacts/first-shore');
fs.mkdirSync(out,{recursive:true});
const url=process.env.FTE_URL||pathToFileURL(path.resolve('decks.html')).href+'?fte=trial&seed=35';
const report={runs:[],errors:[]};
function frame(step){
 const d=DeckDemo,s=d.shore.state;
 d.advance(step);
 const trip=s.walkIn,sign=document.getElementById('shore-destination');
 const label=sign.getBoundingClientRect();
 const readable=getComputedStyle(sign).visibility==='visible'&&label.width>0&&label.height>0&&
  label.left>=0&&label.right<=innerWidth&&label.top>=0&&label.bottom<=innerHeight;
 const body=id=>{
  const a=s.actors[id],m=d.shoreView.puppets[id].root;
  m.updateWorldMatrix(true,true);
  // Project the actual outfit, not just the actor's origin.
  const box=new THREE.Box3(),pt=new THREE.Vector3();
  m.traverseVisible(o=>{
   if(!o.isMesh||!o.geometry.attributes.position)return;
   const v=o.geometry.attributes.position;
   for(let i=0;i<v.count;i++){
    pt.fromBufferAttribute(v,i).applyMatrix4(o.matrixWorld).project(d.camera);
    box.expandByPoint(pt);
   }
  });
  const {min,max}=box;
  return {x:a.x,z:a.z,node:a.node,moving:a.moving,visible:m.visible,
   bounds:[min.x,min.y,max.x,max.y].map(n=>+n.toFixed(3)),
   outside:min.x>1||max.x< -1||min.y>1||max.y< -1};
 };
 return {stage:d.fte.state.stage,to:trip?.to,cut:trip?.cut,shot:d.shoreView.shot,
  name:readable?sign.textContent:undefined,
  caption:!!document.querySelector('#shore-recall-line:not([hidden])'),
  tagged:!document.querySelector('#shore-captain-marker').hidden,
  camera:d.cameraDirector.transitioning,pose:[...d.camera.position.toArray(),d.camera.top],people:(s.escort?[6,7]:[6]).map(body)};
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 let p;
 try{
  for(const size of (process.env.SIZES||'390x844,1440x900,844x390').split(',')){
   const [width,height]=size.split('x').map(Number),mobile=width<1000;
   p=await b.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
   p.on('pageerror',e=>report.errors.push(e.message));
   p.setDefaultTimeout(20000);
   const run={size,legs:[]};report.runs.push(run);
   const click=sel=>mobile?p.locator(sel).tap():p.locator(sel).click();
   const shot=async name=>{if(!process.env.NO_SHOTS)await p.screenshot({path:path.join(out,size+'-'+name+'.png')})};
   const tick=t=>p.evaluate(t=>DeckDemo.advance(t),t);
   const stage=()=>p.evaluate(()=>DeckDemo.fte.state.stage);
   const next=async k=>{
    assert.equal(await stage(),k);
    await p.evaluate(k=>{
     for(let i=0;i<30&&DeckDemo.fte.state.stage===k;i++)document.querySelector('#fte-cg-next').click();
    },k);
    assert.notEqual(await stage(),k);
   };
   async function leg(to){
    const board=to==='board';
    const midway=await p.evaluate(frame,board?.08:.8);
    const settled=await p.evaluate(frame,board?.12:.85);
    const before=await p.evaluate(frame,board?.2:.20);
    assert.ok(midway.camera&&!settled.camera);
    if(!board)assert.ok(Math.hypot(...midway.pose.map((n,i)=>n-settled.pose[i]))>35);
    assert.deepEqual(midway.people.map(a=>[a.x,a.z]),before.people.map(a=>[a.x,a.z]));
    assert.ok(before.people.every(a=>!a.moving));
    assert.ok(settled.pose.every((n,i)=>Math.abs(before.pose[i]-n)<.001));
    const after=await p.evaluate(frame,.05);
    const info={to,midway,settled,before,after};run.legs.push(info);
    console.log(size,to,JSON.stringify({before:before.people.map(a=>a.bounds),after:after.people.map(a=>a.bounds)}));
    await shot(to+'-cut');
    assert.ok(before.to===to&&!before.cut&&after.cut&&after.to===to,JSON.stringify(info));
    for(const f of [before,after]){
     assert.equal(f.name,({crew:'水手酒馆',dock:'登船栈桥',board:'委托所',ship:'登船栈桥 · 回船'})[to]);
     assert.ok(!f.camera&&!f.tagged&&f.people.every(a=>a.visible&&a.outside),JSON.stringify(f));
    }
    info.middle=await p.evaluate(frame,1.4);
    assert.equal(info.middle.name,undefined);
    await shot(to+'-walk');
    assert.ok(info.middle.people.every(a=>a.visible&&a.moving&&!a.outside),JSON.stringify(info.middle));
    const elapsed=board?1.85:3.30;
    const rest=board?2.15:.96;
    info.last=await p.evaluate(frame,rest);await shot(to+'-last');
    await tick(4.99-elapsed-rest);
    info.end=await p.evaluate(()=>{
     const d=DeckDemo;
     return {stage:d.fte.state.stage,walking:!!d.shore.state.walkIn,phase:d.ports.state.phase,service:d.shore.state.service,
      away:d.sim.crew.filter(c=>c.portAway).length,node:d.shore.state.actors[6].node};
    });
    assert.ok(!info.end.walking,JSON.stringify(info.end));
    if(to==='ship')assert.equal(info.end.away,0);
    else assert.equal(info.end.service,to);
   }
   await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
   await p.waitForFunction(()=>window.DeckDemo&&!DeckLoading.opening);
   await p.evaluate(()=>{if(!DeckDemo.paused)document.getElementById('pause').click()});
   if(await stage()==='intro'){
    if(mobile)await click('#debug-toggle');else await p.keyboard.press('b');
    await click('#fte-skip-island');
   }
   await click('#fte-briefing-next');await p.locator('#shore-go-crew.fte-target').waitFor();
   await click('#shore-go-crew');await leg('crew');
   await click('#port-choice-inheritance');await next('giftCG');await leg('dock');
   await click('#fte-briefing-next');await click('#shore-transfer');
   await tick(2.25);await shot('transfer');assert.equal(await stage(),'transfer');
   await tick(2.5);await next('transferCG');await next('nemesisCG');
   await tick(2.4);await shot('welcome');await tick(2.5);await next('crewCG');
   await p.locator('#shore-go-board.fte-target').waitFor();
   await shot('office');await click('#shore-go-board');await leg('board');
   await click('#port-choice-world');await next('worldCG');
   await click('#shore-recall');await leg('ship');
   await tick(35);
   run.finish=await p.evaluate(()=>[DeckDemo.ports.state.phase,DeckDemo.navigation.contacts,DeckDemo.ships.state.current,DeckDemo.journal.passage.firstSalvage()]);
   assert.deepEqual(run.finish,['awaiting',0,'nemesis','pending']);
   await p.close();p=null;
  }
  assert.deepEqual(report.errors,[]);report.ok=true;
 }catch(e){
  report.failure=e.stack;
  if(p)await p.screenshot({path:path.join(out,'failed.png')}).catch(()=>{});
  throw e;
 }finally{
  fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify(report,null,2));
  await b.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
