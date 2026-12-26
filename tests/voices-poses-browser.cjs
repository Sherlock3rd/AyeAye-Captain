const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 fs.mkdirSync("artifacts",{recursive:true});
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:1130,height:720}}),errors=[];
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 const html=fs.readFileSync('decks.html','utf8').replace('window.DeckDemo={sim,','window.probe={sailors,world,damage,talk,orders,living,duel,frame,followId(id){view("0");select(id);setFollow();yaw=id===4?.84:.91;tilt=id===4?.55:.65;zoom=id===4?1.89:1.5;frame(0,true)},freeze(){paused=true}};window.DeckDemo={sim,');
 const url=pathToFileURL(path.resolve('decks.html')).href;
 try{
  await p.route(url,r=>r.fulfill({body:html,contentType:'text/html'}));await p.goto(url);
  await p.waitForFunction(()=>window.DeckDemo?.stats.triangles>0,null,{timeout:9000});
  const setup=await p.evaluate(()=>{
   const d=DeckDemo;probe.freeze();d.life.scale=0;d.life.seconds=12*3600;d.routine.illnessChance=0;d.routine.fallChance=0;
   d.routine.needs.forEach(n=>{n.hunger=n.fatigue=0});d.life.stock.raw=0;
   const contact=[];
   probe.orders.issue('anchor');for(let i=0;i<75;i++){d.advance(.5);
    for(const [id,j] of d.rescue.tasks.entries())if(j.kind==='anchor'&&j.working){
     const m=probe.sailors[id],cap=probe.world.capstan;
     const palms=[-1,1].map(side=>cap.worldToLocal(m.root.localToWorld(DeckPoses.hand(m,id,side))));
     contact.push(...palms.map(v=>[v.x,v.y,v.z]));
    }
    if(d.living.some(([id,j])=>j.kind==='deck'&&j.elapsed>1)&&d.living.some(([id,j])=>j.kind==='flag'&&j.elapsed>1)&&d.living.some(([id,j])=>j.kind==='clothes'&&j.elapsed>2.5))break}
   return {contact,jobs:d.living.map(([id,j])=>[id,j.kind,j.elapsed,j.target])};
  });console.log('jobs',setup);
  assert.ok(setup.contact.length>=4&&setup.contact.every(([x,y,z])=>Math.abs(x)<.001&&Math.abs(y-8)<.001&&Math.abs(z)<=15.001),'hands must meet capstan');
  const report=await p.evaluate(()=>{
   const d=DeckDemo,T=THREE,seen={},samples=[];
   const local=(o,v)=>probe.world.levels[0].base.worldToLocal(o.localToWorld(v));
   for(let i=0;i<38;i++){
    d.advance(.08);
    for(const [id,j] of d.living){
     const m=probe.sailors[id],g=m.root.getObjectByName('Work grip'),brush=m.root.getObjectByName('Deck bristles');
     if(!g.parent.visible||!m.root.visible)continue;
     seen[j.kind]=id;
     if(!brush.visible)continue;
     const v=new T.Matrix4();brush.getMatrixAt(0,v);
     const base=local(brush,new T.Vector3(0,-.5,0).applyMatrix4(v));
     const palm=local(m.parts.armR,new T.Vector3(DeckPoses.spread(id),-4,0));
     const grip=local(g,new T.Vector3(DeckPoses.spread(id),0,0));
     samples.push({id,kind:j.kind,feet:m.root.rotation.x,err:Math.abs(base.y-(j.kind==='deck'?0:.29)),hand:palm.distanceTo(grip),stroke:brush.position.z});
    }
   }
   return {seen,samples,lines:d.log.slice(0,15).map(e=>[e.name,e.kind,e.text])};
  });
  console.log(report.seen,report.samples.length,report.lines);
  for(const kind of ['deck','flag','clothes','fishing']){
   const id=kind==='deck'&&report.samples.some(s=>s.id===4)?4:report.seen[kind];assert.ok(id!=null,kind);
   await p.evaluate(id=>probe.followId(id),id);
   await p.waitForTimeout(190);
   if(kind==='deck')assert.ok(await p.evaluate(()=>{const r=document.getElementById('captain-fish').getBoundingClientRect();return r.left>=innerWidth/2+130||r.right<=innerWidth/2-130||Math.abs(r.top-innerHeight/2)>145}));
   await p.screenshot({path:'artifacts/v019-'+kind+'.png'});
  }
  for(const i of [4,5,8,13]){
   if(!report.samples.some(s=>s.id===i))continue;
   await p.evaluate(i=>probe.followId(i),i);await p.waitForTimeout(190);await p.screenshot({path:'artifacts/v019-crew'+i+'.png'});
  }
  assert.ok(report.samples.length>=30);
  assert.ok(report.samples.every(s=>s.err<.0001&&s.hand<.0001&&s.feet===0));
  const z=report.samples.filter(s=>s.kind==='deck').map(s=>s.stroke);assert.ok(Math.max(...z)-Math.min(...z)>6);
  const alarms=await p.evaluate(()=>{
   const d=DeckDemo;d.view('ship');probe.duel.start('duel');d.advance(2);
   const tools=probe.sailors.filter(m=>m.root.getObjectByName('Work grip').parent.visible).length;
   let shown=false;
   for(let i=0;i<30;i++){d.advance(.1);if(d.speech?.kind==='sighted')shown=true}
   return {tools,shown,log:d.log.filter(e=>e.kind==='sighted'),foe:d.duel.foe.speech};
  });console.log(alarms);assert.equal(alarms.tools,0);assert.ok(alarms.shown);assert.equal(alarms.log.length,1);assert.equal(alarms.log[0].id,11);
  await p.reload();await p.waitForFunction(()=>window.DeckDemo?.stats.triangles>0);
  const care=await p.evaluate(()=>{
   const d=DeckDemo;probe.freeze();d.life.scale=0;d.life.seconds=12*3600;d.routine.illnessChance=0;d.routine.fallChance=0;
   d.routine.needs.forEach(n=>n.hunger=n.fatigue=0);d.life.stock.rum=0;probe.living.routine.infect(1);d.advance(30);
   const waiting=d.rescue.tasks[3].action,empty=d.log.filter(e=>e.kind==='treat').map(e=>e.text);
   d.life.stock.rum=2;d.advance(2);const a=d.sim.crew[1],b=d.sim.crew[3];
   const distance=Math.hypot(a.x-b.x,a.z-b.z),working=d.rescue.tasks[3].working;
   probe.followId(3);d.advance(.1);
   return {waiting,empty,distance,working,deck:a.deck===b.deck};
  });console.log('care',care);
  await p.screenshot({path:'artifacts/v019-care.png'});
  const result=await p.evaluate(()=>{
   const d=DeckDemo;d.advance(11);d.view('cut');probe.damage.ignite();let bucket=false;
   for(let i=0;i<60&&!bucket;i++){d.advance(.25);bucket=probe.sailors.some(m=>m.root.visible&&m.emergency?.root.visible&&m.emergency.bucket.visible)}
   return {treated:!d.routine.needs[1].sick,rum:d.life.stock.rum,bucket};
  });console.log('result',result);
  assert.ok(care.empty.some(v=>v.includes('酒瓶见底'))&&!care.empty.some(v=>v.includes('姜糖')));
  assert.ok(care.waiting.includes('等待治疗用酒')&&care.working&&care.distance<=17&&care.deck);
  assert.deepEqual(result,{treated:true,rum:1,bucket:true});
  assert.deepEqual(errors,[]);fs.writeFileSync('artifacts/v019-motion.json',JSON.stringify({setup,report,alarms,care,result,errors},null,2));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});