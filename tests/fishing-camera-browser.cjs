// Enter fishing from the real commission. A previous fire lesson must
// not start again on the way, even after reloading the departure save.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const save=require('./fixtures/fte-departure.json');
save.data.fte.galleyDone=true;
save.data.ports.missions=save.data.ports.missions.filter(m=>m.id==='fish');
const base=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')).href);
base.searchParams.set('seed','35');
const src=base.href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 const click=id=>p.locator(id).click({timeout:11000}),step=n=>p.evaluate(n=>DeckDemo.advance(n),n);
 const settled=()=>p.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning);
 const shot=label=>p.screenshot({path:'artifacts/fishing-camera-'+label+'.png'});
 fs.mkdirSync('artifacts',{recursive:true});
 p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.addInitScript(s=>localStorage.setItem('ayeaye-departure-v1',JSON.stringify(s)),save);
  await p.goto(src,{waitUntil:'domcontentloaded',timeout:120000});await p.waitForFunction(()=>window.DeckDemo);
  await p.locator('#game-loading').waitFor({state:'hidden'});
  await p.evaluate(()=>{if(!DeckDemo.paused)document.querySelector('#pause').click()});
  await click('#shore-recall');await step(5);await click('#harbor-badge');await require('./chart-lesson.cjs')(p,undefined,undefined,'fishing');await click('[data-route=fishing]');
  await step(52);assert.equal(await p.evaluate(()=>DeckDemo.galley.phase),'done');
  await require('./sail-to-fishery.cjs')(p,step,32*22);
  await click('#fte-briefing-next');await step(4);
  if(!await p.locator('[data-order="anchor"]').isVisible())await click('#helm-toggle');
  await click('[data-order="anchor"]');
  for(let i=0;i<35&&!await p.locator('#fte-briefing[data-fish=invite]').isVisible();i++)await step(.25);
  await click('#fte-briefing-next');await step(.45);await settled();await shot('ready');
  const check=()=>p.evaluate(()=>{
   const d=DeckDemo,c=d.sim.crew[6],m=d.crewVisuals[6];
   const at=v=>{const q=v.applyMatrix4(d.world.root.matrixWorld).project(d.camera);return [q.x,q.y]};
   const [x,y,z]=m.position;
   return {owner:d.cameraDirector.owner,visible:m.visible,walk:c.moving,cast:!!d.life.fish,
    center:at(new THREE.Vector3(x,y+9,z)),spot:at(new THREE.Vector3(c.x,-25,102)),captain:[x,y,z]};
  });
  const rigOpacity=await p.evaluate(()=>DeckDemo.world.rig.children.find(o=>o.isLineSegments).material.opacity);
  await click('#captain-fish');await step(.12);await settled();
  assert.equal(await p.evaluate(()=>DeckDemo.seabirds.fish.visible),false,'keep the captain close-up clear');
  const start=await check();console.log('start',start);assert.ok(start.walk&&!start.cast);
  let checks=0;
  for(const [width,height]of [[1280,720],[390,844],[844,390],[320,568],[568,320],[768,1024],[1024,768],[1280,720]]){
   await p.setViewportSize({width,height});await step(.14);await settled();
   const v=await check();assert.ok(v.visible&&v.walk&&!v.cast);assert.match(v.owner,/^fishing:walk:/);
   assert.ok(Math.hypot(...v.center)<.012,JSON.stringify(v));checks++;
   assert.equal(await p.locator('#fish-meter').isVisible(),false,'no tension meter before casting');
   assert.ok(await p.evaluate(()=>{
    const rect=s=>document.querySelector(s).getBoundingClientRect();
    const a=rect('#fish-watch');
    return ['#gold-resource','#fish-box'].map(rect).every(b=>a.bottom<=b.top||a.right<=b.left||a.top>=b.bottom||a.left>=b.right);
   }),'fishery status clear of the resources and controls at '+width);
   await shot('walk-'+width);
  }
  let v=await check();
  for(let i=0;i<120&&!v.cast;i++){
   await step(.15);v=await check();
   if(!v.cast){assert.ok(v.visible&&Math.hypot(...v.center)<.012,JSON.stringify(v));checks++;}
  }
  assert.ok(v.cast&&!v.walk);
  assert.ok(Math.hypot(v.captain[0]-350,v.captain[2]-26)<1);
  assert.ok(Math.hypot(...v.center)<.45,'glide begins near captain');
  await settled();await step(1.65);
  const cast=await check();assert.match(cast.owner,/^fishing:cast:/);
  assert.ok(Math.hypot(...cast.spot)<.012);
  const clearRail=()=>p.evaluate(original=>!DeckDemo.world.root.getObjectByName('Rest rigging (no deck stools)')&&
   !DeckRoutine.spots.some(p=>p.pose==='net')&&DeckDemo.world.rig.children.find(o=>o.isLineSegments).material.opacity===original,rigOpacity);
  assert.ok(await clearRail(),'no raised nets at the float and the rigging has returned to its original opacity');
  await shot('float');await p.setViewportSize({width:390,height:844});await step(.1);await settled();
  const phone=await check();
  assert.ok(Math.abs(phone.center[0])<.75&&Math.abs(phone.spot[0])<.47,JSON.stringify(phone));
  await shot('float-phone');
  for(const [width,height]of [[320,568],[568,320],[667,375],[844,390],[768,1024],[1024,768],[390,844]]){
   await p.setViewportSize({width,height});await step(.01);await settled();
   const clear=await p.evaluate(()=>{
    const d=DeckDemo;
    const areas=['#fish-watch','#fish-box','#gold-resource'].map(id=>document.querySelector(id).getBoundingClientRect());
    const point=v=>{
     v.project(d.camera);
     const x=(1+v.x)*innerWidth/2,y=(1-v.y)*innerHeight/2;
     return Math.min(x,y,innerWidth-x,innerHeight-y,...areas.map(r=>Math.max(r.left-x,x-r.right,r.top-y,y-r.bottom)));
    };
    const [x,y,z]=d.crewVisuals[6].position;
    return {head:point(new THREE.Vector3(x,y+20,z).applyMatrix4(d.world.root.matrixWorld)),
     float:point(d.world.root.getObjectByName('Fishing float').getWorldPosition(new THREE.Vector3()))};
   });
   assert.ok(clear.head>6&&clear.float>10,width+'x'+height+' HUD clearance '+JSON.stringify(clear));
   if(width===568||width===320)await shot('float-'+width);
  }
  await click('#quit-fish');await step(.1);await settled();
  assert.ok(await p.evaluate(()=>!DeckDemo.fishing.active&&DeckDemo.mode==='ship'));
  assert.ok(await clearRail(),'the rail stays clear after fishing');
  assert.deepEqual(errors,[]);console.log('captain centred on',checks,'steps, then cast',cast);
 }catch(e){await shot('error');console.log(errors);throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
