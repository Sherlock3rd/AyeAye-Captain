/* Real browser rehearsal. Freeze the animation loop between inputs. Only
   speed up the simulation. No rewards are written by the test. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const swim=require('./dive-actions.cjs');
const source=process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')).href;
const dir=path.resolve(process.env.SALVAGE_OUT||'artifacts/salvage');
fs.mkdirSync(dir,{recursive:true});
const drills=process.argv.slice(2);
const matrix=drills.length?drills:['sailing','after','tight','final','kraken','giant','bones'];
(async()=>{
 const exe=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(exe)?exe:undefined,args:['--enable-unsafe-swiftshader']});
 const passed=[];
 try{
  for(const fixture of matrix){
   const [drill,sz]=fixture.split(':'),width=Number(sz)||(drill==='tight'?844:drill==='final'?390:1280);
   const height=({320:568,390:844,480:320,667:375,844:390})[width]||800,mobile=width<1000;
   const p=await browser.newPage({viewport:{width,height},hasTouch:mobile,offline:source.startsWith('file:')});
   p.setDefaultTimeout(90000);
   const errors=[],checks=[],url=new URL(source);
   if(process.env.SALVAGE_SHORTCUTS)url.pathname=url.pathname.replace(/[^/]*$/,drill+'.html');
   else url.search='sandbox=1&scene=salvage&seed=171&drill='+drill;
   p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,440));});
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,170));});
   await p.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=f=>f.name==='loop'?(window.salvageFrame=f,0):raf(f);
   });
   const ev=(f,x)=>p.evaluate(f,x),step=t=>ev(t=>DeckDemo.advance(t),t);
   const shot=n=>p.screenshot({path:path.join(dir,drill+'-'+width+'-'+n+'.png')});
   const btn=id=>p.locator(id.startsWith('#')?id:'#salvage-panel [data-act="'+id+'"]');
   const click=async id=>{
    const b=btn(id);await b.waitFor({state:'visible',timeout:16000});
    // RAF is frozen in this fixture. A captain on the companionway
    // must finish that flight before the crew can enter the water.
    if(id==='dive'&&await b.isDisabled()){
     const reason=await ev(()=>DeckDemo.dive.wreckReady());
     console.log('holding dive for crew',reason);
     assert.equal(reason,'船员正在上下甲板，请稍候');
     for(let n=0;n<20&&await b.isDisabled();n++)await step(.25);
    }
    assert.ok(await b.isEnabled(),id+' is disabled');
    if(mobile)await b.tap({timeout:15000});else await b.click({timeout:15000});
    await step(0);
   };
   const castButton=async()=>await btn('steer').count()?'steer':'hoist';
   const waitApproach=()=>ev(()=>{
    const d=DeckDemo;
    for(let i=0;i<96&&d.salvage.arrival;i++)d.advance(1);
    return !d.salvage.arrival;
   });
   const cast=async()=>{
    const action=await castButton();
    const before=await ev(()=>DeckDemo.sailing.heading);
    if(drill==='sailing')assert.equal(action,'hoist','original off-axis sailing case is inside 220 degrees');
    if(drill==='giant')assert.equal(action,'steer','the original giant drops cargo directly astern');
    await click(action);
    if(action==='steer'){
     assert.ok(await ev(()=>!!DeckDemo.salvage.arrival&&!DeckDemo.salvage.ticket));
     await shot('turn');
     await ev(()=>{
      const d=DeckDemo;
      for(let i=0;i<480&&d.salvage.arrival;i++)d.advance(.2);
     });
    }
    const fired=await ev(()=>{
     const t=DeckDemo.salvage.ticket;
     if(!t)return null;
     return {...DeckSalvage.aim(t.launch,t.r,t.items.map(q=>q.slot)),heading:t.launch.heading};
    });
    assert.ok(fired?.ready&&fired.half===110,JSON.stringify(fired));
    const turn=Math.abs(((fired.heading-before+540)%360)-180);
    if(action==='steer'){
     assert.ok(turn>.1);
     checks.push('automatic helm turn before the shot');
    }else assert.ok(turn<.01,'a direct shot must not turn the helm');
    if(drill==='sailing')assert.ok(fired.eyes.every(q=>Math.abs(q.angle)>55));
    if(drill==='giant')assert.ok(fired.eyes.some(q=>Math.abs(q.angle)>90),'aft-side part of the arc');
    console.log('launch',JSON.stringify({turn,action,eyes:fired.eyes.map(q=>q.angle)}));
    checks.push('all selected lid eyes inside the bow sector');
   };
   const state=()=>ev(()=>{
    const d=DeckDemo,a=d.salvage,v=d.dive.state;
    return {at:d.sailing.time,tab:document.querySelector('#salvage-panel[open] .sal-tabs button[aria-pressed=true]')?.textContent,
     day:d.life.day,safe:a.safe(),ticket:a.ticket?.kind,locked:!!a.arrival,anchor:d.sailing.anchored,
     speed:d.sailing.speed,travel:d.sailing.travel,sail:d.sailing.targetSail,course:d.journal.state.target?.id,
     money:d.ports.state.gold,stock:Object.fromEntries(['silk','timber','ammo','pearl','ink','raw','cargo','shrimp','bell','canvas'].map(k=>[k,d.cargo.count(k)])),
     marks:a.list().map(r=>[r.salvage.table,DeckSalvage.dist(d.sailing,r),DeckSalvage.remaining(r).map(q=>q.slot)]),
     histories:d.battleHistory.map(r=>[r.worldId,r.result]),registered:Object.keys(d.journal.passage.state.salvage),
     oxygen:v.o2,phase:v.phase,haul:v.haul?.map(q=>q.key),node:v.nodes?.map(q=>[q.room,q.id,q.key]),room:v.room,
     free:DeckStowage.MAIN-DeckStowage.used(d.cargo.bin('main')),hud:document.getElementById('salvage-open').innerText,
     cards:document.getElementById('salvage-panel').innerText.split('\n').slice(-6),journal:d.journal.state.days.flatMap(day=>day.events.filter(q=>q.salvageBattle).map(q=>q.text)),
     kraken:d.kraken.state.result,giant:d.giant.state.result};
   });
   const clickAfterScroll=async id=>{await btn(id).scrollIntoViewIfNeeded();await click(id);};
   try{
    console.log('BEGIN',fixture);
    await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
    await p.waitForFunction(()=>window.DeckDemo&&window.salvageFrame&&!DeckLoading.opening&&DeckDemo.voyage.skeletonWait>9000);
    await step(.01);await shot('opening');
    if(drill==='final'){
     assert.equal((await state()).marks.length,0);assert.ok(await btn('#salvage-open').isHidden());
     checks.push('combat gate');
    }
    const moving=['sailing','giant','kraken'].includes(drill);
    await step(moving?1.5:11);const initial=await state();
    console.log('initial',initial.marks,initial.histories,initial.journal);
    assert.ok(initial.safe&&initial.marks.length>0,JSON.stringify(initial));
    await shot('discovery');await click('#salvage-open');await shot('manifest');
    if(width<=660&&await p.locator('#salvage-panel.sal-aim').count()){
     assert.ok(!await p.locator('#navigation-target').isVisible(),'chart badge must not cover the bow sector');
     const rect=await p.locator('#salvage-panel').boundingBox();
     assert.ok(rect.y>=214||rect.x>=140,'space for the ship and the arc');
    }
    const first=initial.marks[0],monster=drill==='giant'||drill==='kraken';
    if(drill==='tight'){
     assert.equal(initial.free,38);await click('fit');await cast();await step(3.2);
     const one=await state();assert.equal(one.free,36);assert.equal(one.stock.canvas,initial.stock.canvas);
     await click('more');await clickAfterScroll('layout');await shot('compact');await click('compact');
     await cast();await step(3.1);assert.equal((await state()).stock.canvas,initial.stock.canvas+1);
     checks.push('fragmentation, partial order and explicit compaction');
    }else{
     if(monster){
      assert.equal(first[0],drill==='giant'?'J':'K');assert.deepEqual(first[2],[0,1]);
      assert.equal(await btn('cabin').count(),0);assert.equal(initial.histories.length,0);
      checks.push('monster surface only');
     }
     assert.ok(await btn(await castButton()).isEnabled());
     if(moving)assert.ok(!initial.anchor&&initial.speed>.7&&initial.sail>0);
     if(drill==='sailing'){
      await click('cabin');assert.equal(await btn('dive').count(),0);assert.ok(await btn('steer').count());
      await click('surface');
     }
     if(!monster&&drill!=='bones'){
      await click(await castButton());await step(.45);await click('stop');
      assert.deepEqual((await state()).marks[0][2],first[2]);checks.push('cancel and retry');
     }
     await cast();await step(.86);await shot('cast');
     await step(1.01);await shot('tow');
     const rig=await ev(()=>{
      const d=DeckDemo,s=d.world.root.parent;
      const tip=s.getObjectByName('Salvage · muzzle'),line=s.getObjectByName('Salvage · paid rope');
      const matrix=new THREE.Matrix4();line.getMatrixAt(0,matrix);
      const at=new THREE.Vector3(0,-.5,0).applyMatrix4(matrix);
      const gun=s.getObjectByName('Salvage · bow gun'),hook=s.getObjectByName('Salvage · grapple');
      return [tip.getWorldPosition(new THREE.Vector3()).distanceTo(at),line.count,d.salvage.ticket?.time,
       gun.scale.toArray(),hook.scale.toArray()];
     });
     assert.ok(rig[0]<.4&&rig[1]===24,JSON.stringify(rig));
     assert.deepEqual(rig[3],[.25,.25,.25]);assert.deepEqual(rig[4],rig[3]);
     checks.push('quarter-size gun and hook, muzzle to two lid rings, error '+rig[0].toFixed(2));
     await step(1.58);await shot('winch');await step(.65);await shot('receipt');
     const held=await state();console.log('receipt',held.cards,held.marks);
     assert.equal(held.money,initial.money);
     assert.ok(held.marks.some(q=>q[2].length===(monster?0:1)),JSON.stringify(held));
     checks.push('atomic receipt');
     if(moving){
      assert.ok(held.speed>.7&&!held.anchor&&held.travel-initial.travel>10,JSON.stringify(held));
      assert.equal(held.sail,initial.sail);assert.equal(held.course,initial.course);
      assert.equal(await btn('resume').count(),0);
      checks.push('collected while under sail, travelled '+(held.travel-initial.travel).toFixed(1)+' without losing the destination or changing canvas');
     }
     if(drill==='sailing'){
      // Pass the second wreck under way, then explicitly order one crate.
      // Sailing back into range should fire on the first eligible tick.
      await click('more');await click('next');await click('pick-1');
      for(let j=0;j<28&&(await state()).marks[1][1]<1250;j++)await step(3);
      const far=await state();console.log('outside range',far.marks,far.cards);
      assert.ok(far.marks[1][1]>874.8&&far.speed>0);
      await shot('beyond');await click('steer');
      assert.ok(await waitApproach());
      const entered=await state();console.log('entered',entered.marks,entered.cards);
      assert.ok(entered.ticket==='surface'&&!entered.anchor&&entered.speed>0,JSON.stringify(entered));
      await shot('reacquire');await step(3.3);
      const won=await state();
      assert.deepEqual(won.marks[1][2],[1,2]);assert.equal(won.stock.cargo,initial.stock.cargo+1);
      assert.ok(!won.anchor&&won.sail>0&&won.speed>.7);await shot('second');
      checks.push('sail back into range, fire only the chosen crate, keep sailing');
     }
     if(!monster&&drill!=='bones'&&drill!=='sailing'){
      await click('more');await shot('cabin');
      if(await btn('steer').count()){await click('steer');assert.ok(await waitApproach());}
      assert.ok(await btn('dive').count());
      await click('dive');await shot('outfit');await click('#dive-confirm');await step(4);
      const inside=await state();assert.equal(inside.phase,'swim',JSON.stringify(inside));assert.equal(inside.node.length,1);
      await shot('underwater');
      const result=await ev(swim,{seconds:40,aim:{id:inside.node[0][1]}});
      console.log('swim',result);
      const bag=await state();assert.deepEqual(bag.haul,['silk']);assert.equal(bag.stock.silk,initial.stock.silk);assert.equal(bag.room,'cargo');
      await shot('bag');await click('#dive-return');await step(18);
      const ashore=await state();assert.equal(ashore.phase,'summary',JSON.stringify(ashore));
      assert.equal(ashore.stock.silk,initial.stock.silk+1);assert.deepEqual(ashore.registered,[]);
      assert.equal(ashore.money,initial.money);assert.deepEqual(ashore.marks[0][2],[]);
      await shot('board');await click('#dive-finish');checks.push('real swim, bag, boarding, no site or cash credit');
      await click('#salvage-open');
      if(!await btn('cabin').count()||await btn('list').count()>1)await click('next');
      assert.ok(await btn(await castButton()).count());
      await click('cabin');if(await btn('steer').count()){await click('steer');assert.ok(await waitApproach());}const back=await state();
      assert.ok(back.anchor&&!back.locked&&back.marks[1][1]<=699.84,JSON.stringify(back));
      checks.push('surface and cabin ranges, approach, anchor');
     }
     if(drill==='bones'||drill==='after'&&width>1000){
      const bones=drill==='bones',key=bones?'bell':'pearl',room=bones?'gun':'captain',i=bones?0:1;
      if(bones){
       assert.equal(initial.marks[0][0],'D');await click('more');
       if(await btn('steer').count()){await click('steer');assert.ok(await waitApproach());}
      }
      await click('dive');await click('#dive-confirm');await step(4);
      const dive=await state();assert.equal(dive.phase,'swim');assert.equal(dive.node.length,1);
      assert.deepEqual(dive.node[0],[room,bones?9:5,key]);
      const caught=await ev(swim,{seconds:65,aim:{id:dive.node[0][1]}});
      console.log('deep swim',caught);
      const packed=await state();assert.deepEqual(packed.haul,[key]);assert.equal(packed.room,room);
      assert.equal(packed.stock[key],initial.stock[key]);await shot(room+'-bag');
      await click('#dive-return');await step(18);
      const result=await state();assert.equal(result.phase,'summary');assert.equal(result.stock[key],initial.stock[key]+1);
      assert.deepEqual(result.registered,[]);assert.equal(result.money,initial.money);
      assert.deepEqual(result.marks[i][2],bones?[]:[0,1]);
      await shot(room+'-return');await click('#dive-finish');
      checks.push(room+' search and safe return with '+key);
     }
    }
    assert.deepEqual(errors,[]);assert.equal(await ev(()=>localStorage.getItem(DeckCheckpoint.KEY)),null);
    const result={fixture,width,height,checks,errors,pass:true};
    console.log('PASS',result);passed.push(result);
    fs.writeFileSync(path.join(dir,drill+'-'+width+'.json'),JSON.stringify(result,null,2));
   }catch(e){
    console.log('FAILED',fixture,e.message.slice(0,760),errors,await state().catch(()=>null));
    await shot('failure').catch(()=>{});process.exitCode=1;
   }finally{await p.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
