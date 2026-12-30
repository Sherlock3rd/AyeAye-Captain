/* The practice URL uses ordinary sailing time, actual masts, and actual
 * crew hands. The live game never receives a camera cue or extra food. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const base=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
const out='artifacts/ship-gulls-'+(base.protocol==='file:'?'offline':'web');
fs.mkdirSync(out,{recursive:true});
const report={frames:[],errors:[]};
const revision=base.searchParams.get('v');
async function open(b,shot){
 const url=new URL(base);
 const params=shot?{sandbox:1,scene:'fish',seed:35,origin:'a',leg:'a>b',gulls:shot}:
  {sandbox:1,seed:20,gulls:'drop'};
 for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
 const page=await b.newPage({viewport:{width:1280,height:720},hasTouch:true});
 page.on('pageerror',err=>report.errors.push(err.message));
 page.on('console',m=>{if(m.type()==='error'&&!/favicon/.test(m.location().url))report.errors.push(m.text().slice(0,200))});
 const res=await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
 assert.ok(res.ok());await page.waitForFunction(()=>window.DeckDemo?.seabirds.aboard&&DeckDemo.sailing.time>0,null,{timeout:90000});
 await page.locator('#game-loading').waitFor({state:'hidden',timeout:90000});
 await page.evaluate(()=>{if(!DeckDemo.paused)document.querySelector('#pause').click()});
 await page.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning,null,{timeout:60000});
 return page;
}
async function sample(p,age){
 return p.evaluate(age=>{
  const d=DeckDemo,b=d.seabirds.aboard,s=d.sailing;
  const delta=age==null?0:Math.max(0,(b.current?.time??b.next)+age-s.time);
  d.advance(delta);
  const c=b.current;
  const project=q=>{
   const v=new THREE.Vector3(q.x,q.y,q.z).applyMatrix4(b.group.matrixWorld).project(d.camera);
   const x=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2;
   const overlays=['#captain-fish','#fish-watch','#fish-box','#gold-resource'].flatMap(selector=>{
    const r=document.querySelector(selector)?.getBoundingClientRect();return r?.width&&r.height?[r]:[];
   });
   return {x:Math.round(x),y:Math.round(y),gap:Math.floor(Math.min(x,innerWidth-x,y,innerHeight-y,...overlays.map(r=>Math.max(r.left-x,x-r.right,r.top-y,y-r.bottom))))};
  };
  const effect=m=>m.visible?{...project(m.position),alpha:m.material.opacity}:null;
  return {t:s.time,age:c?.age,kind:c?.kind,hand:c?.target,arm:c?.yard?.id,zoom:d.pose.zoom,
   poses:c?.poses.map(q=>({phase:q.phase,open:q.call,alpha:q.alpha,fold:q.fold,...project(q)}))||[],
   count:b.mesh.count,visible:b.group.visible,mark:effect(b.fx.stain),drop:effect(b.fx.drop),
   biscuit:effect(b.fx.biscuit),paused:d.paused,food:d.life.stock.food,
   saved:localStorage.getItem('ayeaye-departure-v1')!==null};
 },age);
}
async function view(p,w,h){
 await p.setViewportSize({width:w,height:h});await p.waitForFunction(w=>innerWidth===w,w);
 await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{DeckDemo.advance(0);resolve()}))));
}
async function keep(p,label,frame){
 report.frames.push({label,...frame});
 await p.screenshot({path:out+'/'+label+'.png',timeout:60000});
 console.log(label,JSON.stringify({kind:frame.kind,age:frame.age,poses:frame.poses,mark:frame.mark,drop:frame.drop,biscuit:frame.biscuit}));
}
(async()=>{
 const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
 const browser=await chromium.launch({executablePath:fs.existsSync(chrome)?chrome:undefined,args:['--enable-unsafe-swiftshader']});
 try{
  for(const [shot,at,phase] of [['beg',9.78,'beg'],['drop',6.24,'tail'],['play',3.87,'hop'],['rest',6.3,'preen']]){
   const p=await open(browser,shot);
   const frame=await sample(p,at);
   for(const [w,h] of [[1280,720],[390,844],[844,390]]){
    await view(p,w,h);
    const q=await sample(p,null);
    await keep(p,shot+'-'+w,q);
    assert.equal(q.kind,shot);assert.equal(q.poses[0].phase,phase);
    assert.equal(q.t,frame.t);assert.ok(q.paused&&!q.saved);
    assert.equal(q.count,shot==='play'?2:1);
    for(const pose of q.poses)assert.ok(pose.alpha>.3&&pose.gap>3,shot+' at '+w+' '+JSON.stringify(pose));
    if(shot==='beg'){
     assert.ok(q.hand!==6&&q.poses[0].open>.5);
     assert.ok(q.biscuit?.gap>2&&q.biscuit.alpha>.3);
    }
    if(shot==='drop')assert.ok(q.drop?.gap>2&&!q.mark);
   }
   await view(p,1280,720);
   if(shot==='drop'){
    const landed=await sample(p,6.92);
    await keep(p,'mark',landed);
    assert.ok(landed.mark?.gap>2&&!landed.drop);
    const cleared=await sample(p,8.57);assert.ok(!cleared.mark&&!cleared.drop);
   }
   if(shot==='play'){
    const other=await sample(p,4.88);
    assert.equal(other.poses[1].phase,'hop');assert.equal(other.poses[0].phase,'perch');
   }
   if(shot==='beg'){
    const tucked=await sample(p,14.55);assert.ok(!tucked.biscuit);
    assert.equal(tucked.food,frame.food);
   }
   if(shot==='rest'){
    await p.evaluate(()=>{DeckDemo.view('0');DeckDemo.advance(0);});
    assert.equal(await p.evaluate(()=>DeckDemo.mode),'0');
    assert.equal((await sample(p,null)).visible,false);
    await p.evaluate(()=>{DeckDemo.view('ship');DeckDemo.advance(0);});
   }
   const gone=await sample(p,17.2);
   assert.ok(!gone.visible&&!gone.biscuit&&!gone.mark&&!gone.drop&&!gone.count);
   await p.close();
  }
  // A plain port without a scene must ignore the optional shot parameter.
  // Let the opening conversations finish before sampling the scheduled
  // visit. Seeking the sea clock alone would freeze the old speech boxes
  // over the mast and correctly hide birds behind them.
  const p=await open(browser,null);
  const port=await p.evaluate(()=>{
   const d=DeckDemo,b=d.seabirds.aboard;
   const due=b.next,initial=d.pose.zoom;
   d.advance(due+4.2-d.sailing.time);
   return {due,initial,berth:d.ports.state.docked,practice:DeckSceneLab.preview};
  });
  assert.ok(port.berth&&!port.practice&&port.due>=60&&port.due<=121);
  const natural=await sample(p,null);await keep(p,'port',natural);
  assert.equal(natural.kind,'play');assert.equal(natural.zoom,port.initial);
  assert.equal(natural.poses.length,2);
  // Report the unmodified shot, then isolate both models from any new
  // conversation at the berth. Occlusion itself has a separate unit test.
  await p.evaluate(()=>{DeckDemo.clearSpeech();DeckDemo.advance(.3);});
  const clear=await sample(p,null);await keep(p,'port-clear',clear);
  assert.equal(clear.count,2);assert.ok(clear.poses.every(q=>q.alpha>.3));
  await p.evaluate(()=>DeckDemo.advance(18));
  assert.equal((await sample(p,null)).visible,false);
  await p.close();
  assert.deepEqual(report.errors,[]);
  report.ok=true;report.revision=revision;
  console.log('Checked four visits across three viewports, departing birds, biscuit, falling drop and cleanup');
 }finally{fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
