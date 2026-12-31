const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:1280,height:800}}),errors=[],report={};p.on('pageerror',e=>errors.push(e.message));
 const url=pathToFileURL(path.resolve('decks.html')).href+'?sandbox=1&seed=35';
 const html=fs.readFileSync('decks.html','utf8').replace('window.DeckDemo={','window.probe={world,sailors,living,rescue,orders,pets,frame,focus(id){view("0");select(id);if(!follow)setFollow();yaw=.8;tilt=.7;zoom=1.6;frame(0,true)},freeze(){paused=true}};window.DeckDemo={');
 await p.route(url,r=>r.fulfill({body:html,contentType:'text/html'}));
 const boot=async()=>{await p.goto(url);await p.waitForFunction(()=>window.DeckDemo?.social);await p.locator('#game-loading').waitFor({state:'hidden'});
 await p.evaluate(()=>{probe.freeze();const d=DeckDemo;
  Object.assign(d.ports.state,{docked:null,phase:'sailing',berth:null});
  Object.assign(d.sailing,DeckWorld.chartPoint(1480,0),{docked:false,anchored:false,harborHold:false,sail:.5,targetSail:.5,speed:6});
  d.shore.update(0);d.voyage.chance=0;
  for(const c of d.sim.crew)if(!c.ashore)c.ordered=false;
  d.life.scale=0;d.life.seconds=12*3600;d.life.stock.raw=0;d.routine.illnessChance=d.routine.fallChance=0;d.routine.needs.forEach(n=>{n.hunger=n.fatigue=0});d.social.state.enabled=false;d.routine.meeting.phase='done';d.advance(.1);});await p.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning);};
 const advance=async n=>p.evaluate(n=>DeckDemo.advance(n),n);
 const start=async kind=>{assert.equal(await p.evaluate(kind=>DeckDemo.social.start(kind),kind),true);for(let i=0;i<70;i++){await advance(.5);const s=await p.evaluate(()=>DeckDemo.social.state.active?.phase);if(s==='play')return;}throw Error('event never assembled '+kind+' '+JSON.stringify(await p.evaluate(()=>DeckDemo.social.state)));};
 const shot=async name=>{await p.screenshot({path:'artifacts/v022-'+name+'.png'});};
 try{
  await boot();assert.deepEqual(await p.evaluate(()=>DeckDemo.capstan.position),[352,0,0]);
  assert.equal(await p.locator('#ship-interact').isVisible(),false,'far view hides gameplay controls');
  await p.evaluate(()=>DeckDemo.view('0'));await p.waitForFunction(()=>!document.getElementById('ship-interact').hidden);
  await p.locator('#ship-interact').click();assert.equal(await p.locator('#quick-cards').isVisible(),false,'no phantom card entry before event');await p.locator('#ship-interact').click();
  const anchorClick=await p.evaluate(()=>{probe.focus(5);const v=probe.world.capstan.localToWorld(new THREE.Vector3(0,9,0)).project(DeckDemo.camera);return {x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2}});
  await p.mouse.click(anchorClick.x,anchorClick.y);await advance(.1);assert.ok(await p.evaluate(()=>DeckDemo.orders.pending==='anchor'||DeckDemo.orders.anchor==='anchor'),'clicking visible capstan issues anchor');
  await p.mouse.click(anchorClick.x,anchorClick.y);await advance(.1);assert.equal(await p.evaluate(()=>DeckDemo.orders.queue.length),0,'busy capstan ignores duplicate tap');
  for(let i=0;i<100;i++){await advance(.1);const id=await p.evaluate(()=>DeckDemo.rescue.tasks.findIndex(j=>j.kind==='anchor'&&j.working));if(id>=0){await p.evaluate(id=>probe.focus(id),id);await shot('anchor');break;}}
  await advance(25);assert.equal(await p.evaluate(()=>DeckDemo.sailing.anchored),true);
  await boot();
  await start('cards');report.cardsStart=await p.evaluate(()=>DeckDemo.social.state.active);
  assert.equal(await p.locator('#social-card-join').isVisible(),false,'far view hides card join');
  await p.evaluate(()=>DeckDemo.view('0'));await p.waitForFunction(()=>!document.getElementById('ship-interact').hidden);
  await p.locator('#ship-interact').click();await p.locator('#quick-cards').click();
  for(let i=0;i<80;i++){await advance(.5);if(await p.locator('#cards-odd').isEnabled())break;}
  assert.equal(await p.locator('#cards-odd').isEnabled(),true,'captain arrives at cards');
  await shot('cards');assert.ok(await p.evaluate(()=>DeckDemo.pose.scale>4),'card camera is a close shot');
  const before=await p.evaluate(()=>JSON.stringify(DeckDemo.life.stock));
  await p.waitForFunction(()=>DeckAudio.state.voiceAvailable);
  await p.evaluate(()=>document.querySelector('#pause').click());
  await p.locator('#cards-odd').click();await advance(.1);report.result=await p.evaluate(()=>DeckDemo.social.state.active.result);
  assert.equal(await p.evaluate(()=>DeckAudio.state.lastCoo),report.result.loser);
  assert.match(await p.locator('#cards-status').textContent(),/咕咕/);
  await p.evaluate(()=>probe.freeze());
  assert.ok(report.result.card>=1&&report.result.card<=10);assert.equal(report.result.won,report.result.card%2===1);
  assert.equal(await p.locator('#cards-odd').isDisabled(),true);assert.equal(await p.evaluate(()=>DeckDemo.social.guess('even')),null);
  await advance(2.1);await p.locator('#cards-again').click();await p.locator('#cards-even').click();await advance(.1);
  assert.equal(await p.evaluate(()=>JSON.stringify(DeckDemo.life.stock)),before);
  await p.setViewportSize({width:390,height:844});await shot('cards-mobile');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.locator('#cards-leave').click();await advance(.1);assert.equal(await p.locator('#social-cards').isVisible(),false);assert.equal(await p.evaluate(()=>DeckDemo.mode),'0','leaving restores previous view');
  await p.setViewportSize({width:1280,height:800});await boot();await start('brawl');await advance(8);await p.evaluate(()=>probe.focus(4));await shot('brawl');
  await advance(7.5);report.brawl=await p.evaluate(()=>({last:DeckDemo.social.state.last,injured:DeckDemo.rescue.tasks.map((t,id)=>({id,injured:t.injured,action:t.action}))}));
  const loser=report.brawl.last.loser;assert.ok(Number.isInteger(loser));assert.equal(report.brawl.injured[loser].injured,true);
  let carried=false,healed=false;await p.evaluate(()=>DeckDemo.life.stock.rum=0);
  for(let i=0;i<160;i++){await advance(.5);const v=await p.evaluate(loser=>({trans:DeckDemo.rescue.transports.find(t=>t.patient===loser),t:DeckDemo.rescue.tasks[loser]}),loser);if(v.trans){carried=true;if(v.trans.phase==='carry'&&!report.carry){report.carry=v.trans;await p.evaluate(()=>DeckDemo.view('cut'));await shot('carry');}}if(v.t.reason==='缺少治疗用酒'){report.shortage=v;break;}}
  assert.ok(carried,'brawl victim carried to medical cabin');assert.ok(report.shortage,'no rum prevents healing');
  await p.evaluate(()=>DeckDemo.life.stock.rum=1);for(let i=0;i<25;i++){await advance(.5);if(!await p.evaluate(id=>DeckDemo.rescue.tasks[id].injured,loser)){healed=true;break;}}assert.ok(healed);
  await boot();await start('romance');await advance(12);await p.evaluate(()=>probe.focus(5));await shot('romance');report.romance=await p.evaluate(()=>DeckDemo.log.filter(l=>l.kind==='chat').slice(0,6));assert.ok(report.romance.length>=3);await advance(15);assert.equal(await p.evaluate(()=>DeckDemo.social.state.active),null);
  await boot();await p.evaluate(()=>{DeckDemo.routine.needs.forEach(n=>{if(![6,7,11].includes(n.id))n.fatigue=60});});await advance(.1);
  const poses=new Set();for(let i=0;i<50;i++){await advance(.5);const snapshots=await p.evaluate(()=>DeckDemo.routineJobs.filter(([id,j])=>j.kind==='rest'&&j.elapsed>=4&&j.elapsed<=13).map(([id,j])=>({id,pose:j.pose})));for(const j of snapshots)if(['rail','ram','lie','lean'].includes(j.pose)&&!poses.has(j.pose)){poses.add(j.pose);await p.evaluate(id=>probe.focus(id),j.id);await shot(j.pose);}}
  report.rest=[...poses];assert.ok(poses.has('rail')&&poses.has('ram')&&(poses.has('lie')||poses.has('lean')),'crew rest at rails, bow and indoor stations');
  assert.equal(await p.evaluate(()=>DeckRoutine.spots.some(p=>p.pose==='net')),false);
  await boot();await p.evaluate(()=>{DeckDemo.routine.needs[4].fatigue=60;});
  for(let i=0;i<60;i++){await advance(.25);if(await p.evaluate(()=>{const j=probe.living.routine.jobs.get(4);return j?.kind==='rest'&&j.elapsed>4}))break;}
  report.dismount=await p.evaluate(()=>{const j=probe.living.routine.jobs.get(4),before=DeckRest.sample(j);probe.living.routine.cancel(4);return {before,descent:DeckDemo.routine.descents.find(d=>d.id===4)}});assert.ok(report.dismount.descent);await advance(4);assert.equal(await p.evaluate(()=>!!DeckDemo.sim.crew[4].aerialReturn),false);
  await boot();let played=false;for(let i=0;i<120;i++){await advance(.5);const id=await p.evaluate(()=>DeckDemo.routineJobs.find(([id,j])=>j.kind==='pet'&&j.elapsed>1)?.[0]);if(id!=null){played=true;await advance(2);await p.evaluate(id=>probe.focus(id),id);await shot('cat');report.cat=await p.evaluate(id=>({id,job:probe.living.routine.jobs.get(id),cats:DeckDemo.pets.map(c=>({name:c.name,state:c.state,play:c.playUntil>c.phase}))}),id);break;}}
  assert.ok(played,'crew actually pets a cat');assert.ok(report.cat.cats.some(c=>c.play),'cat performs rubbing and paw animation');await advance(9);assert.ok(await p.evaluate(()=>DeckDemo.routine.events.some(e=>e.includes('蹭手'))));
  await boot();await start('cards');await p.evaluate(()=>probe.orders.issue('ready'));await advance(2);assert.equal(await p.evaluate(()=>DeckDemo.social.state.active),null,'battle interrupts event');
  await boot();await p.evaluate(()=>{DeckDemo.social.state.enabled=true;DeckDemo.social.state.nextIn=.1});await advance(20);report.automatic=await p.evaluate(()=>DeckDemo.social.state.active);assert.ok(report.automatic,'automatic encounter starts');
  assert.deepEqual(errors,[]);report.ok=true;
 }catch(e){report.failure=e.stack;report.state=await p.evaluate(()=>({social:DeckDemo.social.state,jobs:DeckDemo.routineJobs,tasks:DeckDemo.rescue.tasks,crew:DeckDemo.sim.crew}));await shot('failure');throw e;}
 finally{report.errors=errors;fs.writeFileSync('artifacts/v022-social.json',JSON.stringify(report,null,2));await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
