/* Real buttons, hotkeys, rendered vertices and hit testing. No writing to
 * encounter state. Lock only RAF, step the normal game clock between inputs. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const source=process.env.GIANT_URL||pathToFileURL(path.resolve('decks.html')).href;
const dir=path.resolve(process.env.GIANT_OUT||'artifacts/giant-fish/check');
fs.mkdirSync(dir,{recursive:true});
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(chrome)?chrome:undefined,args:['--enable-unsafe-swiftshader']});
 const errors=[],report=[],layouts=[];
 let page;
 try{
  for(const [width,height] of [[1440,900],[390,844],[844,390]]){
   const mobile=width<1000,fast=width===1440;
   const url=new URL(source);url.search='sandbox=1&giant=1&seed=171';
   page=await browser.newPage({viewport:{width,height},hasTouch:mobile,offline:source.startsWith('file:'),reducedMotion:mobile?'reduce':'no-preference'});
   page.setDefaultTimeout(150000);
   page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack.slice(0,610))});
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))});
   await page.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=f=>f.name==='loop'?(window.frameG=f,0):raf(f);
   });
   const e=(fn,v)=>page.evaluate(fn,v),advance=t=>e(t=>DeckDemo.advance(t),t);
   const state=()=>e(()=>{
    const d=DeckDemo,g=d.giant,k=g.state;
    return {travel:d.sailing.travel,cheering:[...d.giantCrew.state.cheering],fish:g.rig(),phase:k.phase,elapsed:k.elapsed,time:k.time,side:k.side,left:g.left(),spent:k.spent,ammo:d.life.stock.ammo,cooldown:k.cooldown,
     attack:k.attack,wins:k.wins,snared:k.snared,stopped:k.stopped,burned:k.burned,hurt:k.hurt,patients:k.patients,collisions:k.collisions,volleys:k.volleys.length,flood:d.flood.total,bites:k.bites,hits:k.hits,shots:k.shots,call:k.call,calls:k.calls,landings:k.landings,evaded:k.evaded,stations:d.giantCrew.state.stations.length,action:k.ammo,speed:d.sailing.speed,sea:d.sailing.giantWake?.rings.length,run:k.run,result:k.result,history:k.history,
     kraken:d.kraken.state.phase,live:d.kraken.active(),stop:d.paused,chart:localStorage.getItem(DeckCheckpoint.KEY)};
   });
   const arrive=async(t=0)=>{const k=await state();await advance(k.left+t)};
   const start=async()=>{
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.DeckDemo?.giant?.state.phase==='stalk'&&window.frameG&&!DeckLoading.opening);
    await advance(0);assert.equal((await state()).kraken,'idle');
   };
   const shot=async name=>page.screenshot({path:path.join(dir,width+'-'+name+'.png')});
   const press=async selector=>{
    const b=page.locator('#giant-ui '+selector);
    await b.waitFor({state:'visible',timeout:12000});
    const box=await b.boundingBox();assert.ok(box&&box.x>=-.5&&box.x+box.width<=width+.5,selector+JSON.stringify(box));
    if(mobile)await b.tap({timeout:18000});else await b.click({timeout:18000});
    await advance(0);
   };
   const phase=(goal,at=0)=>e(([goal,at])=>{
    const d=DeckDemo,k=d.giant.state;
    for(let i=0;i<95&&k.phase!==goal;i++)d.advance(.29);
    if(k.phase!==goal)throw Error(JSON.stringify({goal,seen:k.phase,h:k.history}));
    if(at>k.time)d.advance(at-k.time);
   },[goal,at]);
   const choose=async name=>{
    if(fast){await page.keyboard.press(({solid:'q',fireball:'w',chain:'e'})[name]);await advance(0)}
    else await press('[data-shell="'+name+'"]');
    assert.equal((await state()).action,name);
   };
   const layout=async()=>{
    const result=await e(()=>{
     const rect=n=>{const b=n.getBoundingClientRect();return {x:b.left,y:b.top,w:b.width,h:b.height,r:b.right,d:b.bottom}};
     const visible=n=>n.getBoundingClientRect().width>0;
     const a=[...document.querySelectorAll('#giant-ui .ember-top,#giant-ui .ember-orders,#giant-ui .ember-call,#giant-ui .ember-travel')].filter(visible);
     const faults=[];
     for(const [i,b] of a.entries()){
      const p=rect(b),name=b.className;
      if(p.x<-.6||p.r>innerWidth+.6||p.y<-.6||p.d>innerHeight+.6)faults.push([name,p,'offscreen']);
      for(let j=i+1;j<a.length;j++){
       const q=rect(a[j]);
       const dx=Math.min(p.r,q.r)-Math.max(p.x,q.x),dy=Math.min(p.d,q.d)-Math.max(p.y,q.y);
       if(dx>1&&dy>1)faults.push([name,a[j].className,p,q]);
      }
     }
     for(const b of document.querySelectorAll('#giant-ui .ember-row,#giant-ui button,#giant-ui .ember-orders,#giant-ui .ember-top')){
      if(!visible(b))continue;
      const p=rect(b);
      if(b.scrollWidth>b.clientWidth+2)faults.push(['overflow',b.className||b.dataset.shell,b.scrollWidth,b.clientWidth]);
      if(b.tagName==='BUTTON'&&!b.contains(document.elementFromPoint(p.x+p.w/2,p.y+p.h/2)))faults.push(['covered',b.id||b.dataset.shell]);
     }
     return {size:[innerWidth,innerHeight],phase:DeckDemo.giant.state.phase,side:DeckDemo.giant.state.side,faults};
    });
    layouts.push(result);if(result.faults.length)console.log('layout',JSON.stringify(result));
   };
   const checkWidths=async()=>{
    if(!fast){await layout();return;}
    for(const size of [[320,568],[375,667],[390,844],[768,1024],[568,320],[667,375],[844,390],[1024,768],[1440,900]]){
     await page.setViewportSize({width:size[0],height:size[1]});await e(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await advance(0);await layout();
    }
   };
   await start();
   const initial=await state();assert.equal(initial.phase,'stalk');assert.ok(await page.locator('#kraken-ui').isHidden());
   assert.equal(await page.locator('#giant-ui [data-aim]').count(),0);
   await press('#giant-pause');const paused=await state();assert.equal(paused.stop,true);
   await page.waitForFunction(()=>DeckAudio.state.voiceAvailable&&DeckAudio.state.lookoutReady);
   await page.keyboard.press('w');assert.equal((await state()).action,initial.action);
   await press('#giant-pause');
   await advance(2.85);
   await page.keyboard.press('1');await page.keyboard.press('2');
   if(mobile)await page.touchscreen.tap(width*.55,height*.41);else await page.mouse.click(width*.55,height*.41);
   await advance(.01);
   const wrong=await state();assert.equal(wrong.spent,0);assert.equal(wrong.burned,0);assert.equal(wrong.call.want,'fireball');
   assert.ok(wrong.call.id!=null&&wrong.call.id!==6);assert.match(wrong.call.text,/船长.*燃烧弹/);
   assert.equal(await e(()=>DeckAudio.state.lastLookout),'fireball');
   assert.equal(await page.locator('.ember-thread').isVisible(),true);
   assert.equal(await page.locator('[data-shell=fireball]').evaluate(b=>b.classList.contains('suggest')),true);
   assert.ok(wrong.stations>0);
   await shot('wrong');await checkWidths();await choose('fireball');assert.equal((await state()).spent,0);assert.equal((await state()).cooldown,3);
   await advance(1.44);const loader=await state();await choose('fireball');assert.equal((await state()).cooldown,loader.cooldown);
   await shot('reload');await advance(1.53);assert.equal((await state()).spent,0);
   await phase('pass',4.62);const shot1=await state();
   assert.equal(shot1.spent,4);assert.equal(shot1.shots.length,4);
   assert.equal(shot1.ammo,initial.ammo-4);assert.equal(new Set(shot1.shots.map(q=>q.at)).size,1);assert.equal(new Set(shot1.shots.map(q=>q.gun)).size,4);
   assert.equal(await e(()=>DeckDemo.giantView.model.fx.solid.count>0),true);await shot('broadside');
   assert.equal(shot1.shots[0].side,shot1.side);assert.ok(shot1.shots[0].angle<=42);
   await advance(.09);await shot('flank');
   await phase('flinch',.69);assert.equal((await state()).burned,1);await shot('burn');
   await phase('dive',2.9);await shot('sweep');
   await phase('leap',.83);const prompt=await state();
   assert.equal(prompt.call.want,'solid');assert.match(prompt.call.text,/实心弹/);
   await choose('solid');await phase('leap',1.77);await shot('leap');
   assert.ok(await e(()=>DeckDemo.giantView.model.fish.position.y>193));
   await phase('leap',3.23);await shot('land');const land=await state();assert.equal(land.landings[0].first,null);
   assert.ok(land.sea>=3);await phase('turn',1.3);await shot('crest');
   await phase('rush',.64);await shot('rush');await layout();
   await phase('flinch',1.21);const peak=await state();
   assert.equal(peak.hits.at(-1).kind,'repel');assert.ok(peak.landings[0].slip>55);assert.ok(peak.landings[0].deflection>4.6);
   await phase('tail',.76);const call=await state();
   assert.equal(call.call.want,'chain');assert.match(call.call.text,/船长.*链弹/);
   assert.equal(await e(()=>DeckAudio.state.lastLookout),'chain');
   await shot('chain-call');await checkWidths();await choose('chain');
   await phase('tail',4.71);await shot('chain');
   await phase('flinch',.94);await shot('bound');assert.equal((await state()).snared,1);
   for(let n=0;n<2;n++){
    await phase('dive',.2);await arrive(.83);
    const q=await state();assert.equal(q.attack.result,'closing');assert.equal(q.attack.locked,false);
    if(q.action!==q.attack.ammo)await choose(q.attack.ammo);
    await phase('flinch',.43);
   }
   await phase('window',1.02);await shot('window');await checkWidths();
   assert.equal((await state()).bites.length,0);
   const fit=await e(()=>{
    const d=DeckDemo,k=d.giant.state,m=d.giantView.model,at=DeckTactics.local(d.sailing,k.run);
    const centre=m.fish.localToWorld(new THREE.Vector3(0,0,k.run.flank*111));
    const diff=centre.distanceTo(new THREE.Vector3(310+at.x,k.run.y,at.z));
    const p=m.ribs.children[0].geometry.getAttribute('position');
    const data=Array.from({length:27*63},(_,i)=>[p.getX(i),p.getY(i),p.getZ(i)]);
    return {diff,box:[0,1,2].map(i=>[Math.min(...data.map(q=>q[i])),Math.max(...data.map(q=>q[i]))]),
     hull:m.fish.visible,mark:m.ribs.visible,solid:m.fx.solid.count};
   });
   assert.ok(fit.hull&&fit.mark&&fit.diff<.01);
   assert.deepEqual(fit.box.map(pair=>pair.map(v=>Math.abs(v)<1e-5?0:v)),[[-23,0],[-107,57],[-51,51]]);
   assert.equal((await state()).run.ordered,false);
   if(fast)await page.keyboard.press('r');else await press('#giant-ram');
   await advance(1.65);assert.equal((await state()).phase,'charge');await shot('charge');
   await advance(1.55);assert.equal((await state()).phase,'charge');assert.equal((await state()).run.hit,null);
   for(let i=0;i<35&&(await state()).phase==='charge';i++)await advance(.015);
   const contact=await state();assert.ok(contact.run.hit?.speed>=7);assert.equal(contact.phase,'impact');
   const delta=await e(()=>{
    const d=DeckDemo,v=DeckGiant.tip,h=d.giant.state.run.hit;
    const q=d.world.root.localToWorld(new THREE.Vector3(v.x,v.y,v.z)),at=DeckTactics.local(d.sailing,h);
    return q.distanceTo(new THREE.Vector3(310+at.x,h.y,at.z));
   });
   assert.ok(delta<1.7,'contact error '+delta);
   await shot('hit');await advance(.31);await shot('splash');
   const recovery=[];
   for(const [goal,key,label] of [[1.34,'victory','aside'],[2.74,'cheer','cheer'],[4.68,'onward','onward']]){
    const prev=await state();
    await advance(goal-(prev.elapsed-prev.run.hit.elapsed));const stage=await state();
    assert.ok(stage.travel>prev.travel&&stage.speed>7);
    assert.ok(stage.fish.z*stage.run.flank<-270);
    assert.equal(stage.call.key,key);assert.ok(stage.call.id!=null);
    assert.ok(stage.cheering.length>=2,'active crew '+stage.cheering);
    assert.ok(await e(ids=>ids.every(id=>!DeckDemo.rescue.tasks[id]?.injured&&!DeckDemo.rescue.tasks[id]?.transport),stage.cheering));
    await page.waitForFunction(key=>DeckAudio.state.lastLookout===key,key,{timeout:5300});
    await shot(label);await layout();
    recovery.push({goal,key,crew:stage.cheering,speed:stage.speed,travel:stage.travel-contact.travel,offset:stage.fish.z});
   }
   await advance(2.12);
   const win=await state();assert.equal(win.result,'defeated');assert.equal(win.ammo,initial.ammo-20);assert.equal(win.wins,5);assert.ok(win.burned&&win.snared&&win.stopped);assert.equal(win.volleys,5);assert.ok(win.hits.every(h=>h.connected===4));
   assert.ok(win.travel>contact.travel+300&&win.speed>7);assert.equal(win.kraken,'idle');assert.equal(win.live,false);assert.equal(win.chart,initial.chart);
   assert.ok(await page.locator('#giant-summary').isVisible());await shot('win');
   await page.locator('#giant-summary button').click();
   await page.waitForFunction(()=>window.DeckDemo?.giant?.state.phase==='stalk'&&!DeckLoading.opening);
   assert.equal((await state()).ammo,initial.ammo);
   await choose('chain');await phase('pass',.77);assert.match((await state()).call.text,/船长.*燃烧弹/);
   assert.doesNotMatch(await page.locator('#giant-ui').innerText(),/1[.．]5\s*(秒|s)/);
   await phase('pass',1.53);await page.keyboard.press('w');assert.equal((await state()).action,'chain');
   await phase('bite',.19);const damage=await state();assert.equal(damage.bites.length,1);assert.ok(damage.bites[0].ingress>0);
   assert.ok(damage.bites[0].casualty!=null&&damage.bites[0].error<.001&&damage.patients>0);await shot('bite');await checkWidths();assert.ok(damage.flood>0);assert.doesNotMatch(await page.locator('#giant-ui').innerText(),/再错即沉/);
   await start();await advance(3.25);
   if(fast){await page.keyboard.press('b');await advance(0)}else await press('#giant-evade');
   await advance(5.94);await shot('evade');await checkWidths();const chase=await state();
   assert.equal(chase.collisions,1);assert.equal(chase.phase,'evade');assert.equal(chase.result,null);
   assert.equal(await page.locator('#giant-evade').isVisible(),false);
   await press('#giant-pause');const held=(await state()).evaded;
   await page.keyboard.press('b');assert.equal((await state()).evaded,held);await press('#giant-pause');
   await advance(6.19);const second=await state();assert.equal(second.collisions,2);await shot('evade-2');
   await advance(6.19);const third=await state();assert.equal(third.phase,'clear');assert.equal(third.collisions,3);await shot('evade-3');
   assert.equal(third.result,null);await advance(1.84);
   const clear=await state();assert.equal(clear.result,'evaded');assert.equal(clear.chart,initial.chart);
   assert.equal(clear.spent,chase.spent);assert.equal(clear.kraken,'idle');assert.equal(clear.hurt,3);
   assert.ok(clear.flood>0);assert.equal(clear.evaded,20);assert.equal(clear.bites.length,3);
   assert.ok(clear.bites.every(h=>h.ingress>0&&h.name&&h.error<1e-5));await shot('clear');
   const audio=await e(()=>DeckAudio.state.errors);
   assert.deepEqual(audio,[]);assert.deepEqual(errors,[]);
   report.push({width,height,hit:contact.run.hit,fit,delta,spent:win.spent,hits:win.hits,voice:wrong.call,
    recovery,deckHands:wrong.stations,wave:win.landings[0],damage:damage.bites,chase:clear.bites,injuries:clear.hurt,remainingWater:clear.flood,clear:clear.result,evaded:clear.evaded,kraken:win.kraken});
   fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify({report,layouts,errors},null,1));
   console.log('PASS',width,height,win.result,clear.result,delta);await page.close();page=null;
  }
  assert.deepEqual(layouts.filter(x=>x.faults.length),[]);assert.deepEqual(errors,[]);
 }catch(error){
  console.error(error);console.error(errors);
  if(page)await page.screenshot({path:path.join(dir,'failure.png')}).catch(()=>{});
  process.exitCode=1;
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
