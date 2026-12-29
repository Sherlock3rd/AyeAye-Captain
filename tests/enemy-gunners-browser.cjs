/* Check real Three actors during the volley in the ordinary duel renderer.
   No test-only firing call or repositioning of sailors. */
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../decks.html')));
for(const [key,value] of Object.entries({sandbox:1,scene:'battle',drill:'guns',seed:176}))url.searchParams.set(key,value);
const width=Number(process.env.DRILL_WIDTH||1240),small=width<500;
const out=path.resolve('artifacts','gunners',(process.env.GAME_URL?'web-':'offline-')+width);
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const chrome=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader'],
  executablePath:process.env.CHROME_PATH||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined)});
 const errors=[],report={width,errors};
 try{
  const p=await chrome.newPage({viewport:{width,height:small?844:750},hasTouch:small,isMobile:small});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errors.push(m.text().slice(0,280))});
  await p.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{
   if(window.DeckDemo&&!DeckDemo.paused)document.querySelector('#pause').click();
  },{once:true}));
  await p.goto(url.href,{timeout:150000,waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.DeckDemo?.duel?.active,null,{timeout:90000});
  await p.evaluate(()=>{
   const d=DeckDemo;
   if(!d.paused)document.querySelector('#pause').click();
   const q=d.duel,f=q.foe;
   window.inspectGuns=dt=>{
    d.advance(dt);
    const scene=d.world.root.parent;
    const boat=scene.children.find(c=>c.visible&&c.name===f.name),models=[];
    boat?.traverseVisible(o=>{if(o.userData.enemyHand!=null)models[o.userData.enemyHand]=o});
    const guns=DeckGuns.battery(f.facingSide===1?'starboard':'port').map(g=>{
     const hand=f.crew[g.gunner],m=models[hand.id],tip=DeckGuns.enemyMuzzle(g);
     const shot=q.shots.find(t=>!t.ours&&t.gun===g.key);
     const pt=m?.position;
     return {gun:g.key,gunner:hand.id,deck:g.deck,station:DeckGuns.enemyReady(g,hand),action:hand.action,
      rendered:!!m,pose:pt?.toArray(),kick:hand.gunKick,shooter:shot?.aim.shooter,
      behind:!!m&&Math.abs(pt.x-tip.x)<.01&&Math.abs((tip.z-pt.z)*g.side-35)<.01&&
        Math.abs(tip.y-pt.y-9.5)<.01&&Math.cos(m.rotation.y)*g.side>.99};
    });
    return {elapsed:q.elapsed,name:f.name,range:q.range,off:q.off,reload:f.reload,shots:q.incoming,guns};
   };
  });
  await p.locator('#game-loading').waitFor({state:'hidden',timeout:90000});
  const step=t=>p.evaluate(t=>inspectGuns(t),t),snap=key=>p.screenshot({path:path.join(out,key+'.png')});
  const walk=report.walk=await step(.4);await snap('approach');
  const aim=report.aim=await step(Math.max(.01,walk.reload-.55));await snap('aim');
  const fired=report.fired=await step(aim.reload+.075);await snap('discharge');
  report.smoke=await step(.16);await snap('smoke');
  report.reload=await step(1.7);await snap('reload');
  console.log({width,time:fired.elapsed,shots:fired.shots,guns:fired.guns,errors});
  assert.equal(aim.shots,0);
  assert.ok(aim.guns.every(g=>g.station&&g.rendered&&g.behind));
  assert.equal(fired.shots,4);
  assert.ok(fired.guns.every(g=>g.station&&g.behind&&g.gunner===g.shooter&&g.kick>0));
  assert.ok(report.reload.guns.every(g=>!g.kick&&g.behind));
  // Exercise the prologue's rotating guns with the actual patrol model.
  // Transform the displayed bore back to deck space independently.
  report.pursuit=await p.evaluate(()=>{
   function run(offPost){
    const scene=new THREE.Scene(),s={...DeckDemo.sailing,north:0,east:0,heading:0,speed:10,vortex:null};
    const ship={id:'fte-pirate',name:'Pirate',status:'patrol',north:-360,east:-170,heading:0,speed:3.3,age:0};
    const view=DeckVoyage.view(scene,{state:{ships:[ship]}},{state:s});
    const chase=DeckFTEChase({scene,camera:DeckDemo.camera});
    view.draw('ship');chase.start(s,ship);
    if(offPost)ship.crew[DeckGuns.row(0,1)[0].gunner].x+=14;
    const checks=[];
    for(let i=1;i<=199;i++){
     s.time+=.05;s.north+=s.speed*DeckTactics.knot*.05;
     const state=chase.tick(.05,s,ship,i/20);
     if(state.shots.length===checks.length)continue;
     view.draw('ship');
     const q=state.shots.at(-1),m=ship.pursuitCrew[q.gunner].root;
     const gun=DeckGuns.ship.find(g=>g.key===q.gun),bore=ship.renderMuzzles[gun.post];
     const point=DeckTactics.local(s,bore);
     const tip=ship.vessel.worldToLocal(new THREE.Vector3(point.x+310,bore.y,point.z));
     const axis=new THREE.Vector3(bore.axis.north,bore.axis.y,bore.axis.east)
      .transformDirection(ship.vessel.matrixWorld.clone().invert());
     const dx=tip.x-m.position.x,dz=tip.z-m.position.z;
     checks.push({gun:gun.key,gunner:q.gunner,actor:m.userData.enemyHand,pose:m.position.toArray(),
      inside:Math.abs(m.position.z)<DeckWaterline.raiderBeam(m.position.x)-3,
      aligned:Math.abs(Math.hypot(dx,dz)-35)<.01&&Math.abs(dx*axis.z-dz*axis.x)<.01&&
        Math.cos(m.rotation.y-Math.atan2(axis.x,axis.z))>.999&&m.visible});
    }
    chase.stop();return {checks,results:chase.state.shots.map(q=>q.result)};
   }
   return {normal:run(false),missing:run(true)};
  });
  const {normal,missing}=report.pursuit;
  console.log(report.pursuit);
  assert.deepEqual(normal.results,['miss','miss','miss']);
  assert.deepEqual(missing.results,['miss']);
  assert.equal(missing.checks[0].gun,normal.checks[1].gun);
  for(const v of [...normal.checks,...missing.checks])assert.ok(v.inside&&v.aligned&&v.actor===v.gunner,JSON.stringify(v));
  assert.deepEqual(errors,[]);
 }finally{fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify(report,null,2));await chrome.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
