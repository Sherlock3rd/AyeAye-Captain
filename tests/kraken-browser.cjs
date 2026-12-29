/* Run against decks.html or KRAKEN_URL (including a GitHub Pages build). */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const source=process.env.KRAKEN_URL||pathToFileURL(path.resolve('decks.html')).href;
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const root='artifacts/v051-kraken'+(new URL(source).protocol==='file:'?'':'-online');
fs.mkdirSync('artifacts',{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(chrome)?chrome:undefined,args:['--enable-unsafe-swiftshader']});
 const errors=[],results=[];
 let page;
 try{
  for(const [width,height,count]of [[1440,900,8],[390,844,6],[844,390,4]]){
   const url=new URL(source);url.searchParams.set('sandbox',1);url.searchParams.set('kraken',count);
   page=await browser.newPage({viewport:{width,height},hasTouch:width<1000,reducedMotion:'reduce'});
   page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));
   page.on('console',m=>{if(m.type()==='error'&&/THREE|Shader Error|WebGL/.test(m.text()))errors.push(m.text().slice(0,330));});
   const e=(fn,...args)=>page.evaluate(fn,...args);
   const status=()=>e(()=>{const d=DeckDemo,k=d.kraken.state;return {phase:k.phase,time:k.time,count:k.total,left:k.alive,clock:k.clock,
    shots:k.shots.length,ammo:d.life.stock.ammo,hits:k.hitCount,result:k.result,attacks:k.strikes.length,remaining:k.remaining};});
   const advance=t=>e(t=>DeckDemo.advance(t),t);
   const aim=id=>page.locator('#kraken-ui [data-arm="'+id+'"]');
   const shot=tag=>page.screenshot({path:root+'-'+width+'-'+tag+'.png'});
   const click=async b=>width<1000?b.tap():b.click();
   await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:140000});
   await page.waitForFunction(()=>window.DeckDemo);await page.locator('#game-loading').waitFor({state:'hidden'});
   const initial=await status();assert.equal(initial.phase,'warning');
   assert.equal(initial.count,count);
   const save=await e(()=>localStorage.getItem(DeckCheckpoint.KEY));
   await click(page.locator('#kraken-pause'));const frozen=await status();
   await page.waitForTimeout(290);assert.deepEqual(await status(),frozen);
   await advance(3.5-frozen.time);await shot('vortex');
   assert.ok(await e(()=>DeckDemo.sailing.vortex.amount>.95&&!DeckDemo.krakenView.model.arms.some(a=>a.limb.visible)));
   await page.waitForFunction(()=>DeckAudio.state.krakenReady&&DeckAudio.state.navalReady);
   const cueStep=seconds=>e(seconds=>{
    const d=DeckDemo,button=document.getElementById('kraken-pause');
    if(d.paused)button.click();
    d.advance(seconds);
    const last=DeckAudio.state.lastKraken;button.click();
    return last;
   },seconds);
   assert.equal(await cueStep(1.6),'surge');assert.equal((await status()).phase,'rise');assert.equal((await status()).clock,0);
   await advance(1.12);assert.equal((await status()).phase,'fight');
   if(count===8){
    for(const [w,h] of [[320,568],[390,844],[500,340],[568,320],[667,375],[844,390],[1024,580],[1150,1182],[width,height]]){
     await page.setViewportSize({width:w,height:h});
     await page.waitForFunction(([w,h])=>window.innerWidth===w&&window.innerHeight===h,[w,h]);
     await e(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
     const conflict=await e(()=>{
      const nodes=[...document.querySelectorAll('.kraken-aim:not([hidden]),.kraken-bar,#kraken-status,#kraken-call:not([hidden])')];
      const bounds=nodes.map(b=>{const r=b.getBoundingClientRect(),aim=b.classList.contains('kraken-aim');
       return {l:r.left,t:r.top,r:r.right,b:r.bottom+(aim?13:0),name:b.dataset.arm||b.id||b.className};});
      return bounds.filter((b,i)=>b.l<0||b.t<0||b.r>innerWidth||b.b>innerHeight||bounds.slice(i+1).some(c=>
       Math.min(b.r,c.r)>Math.max(b.l,c.l)&&Math.min(b.b,c.b)>Math.max(b.t,c.t)));
     });
     assert.deepEqual(conflict,[],w+'x'+h+' overlapping battle controls '+JSON.stringify(conflict));
    }
   }
   assert.notEqual(await page.locator('#kraken-ui time').innerText(),'00:60');
   // Compare both warning lanes and the projected tentacle controls. Keep
   // simulation time frozen while switching viewports and measuring layout.
   const hold=async paused=>e(paused=>{
    const d=DeckDemo;if(d.paused!==paused)document.querySelector('#kraken-pause').click();
   },paused);
   const until=async clock=>{const left=clock-(await status()).clock;assert.ok(left>=-1e-6,'missed clock '+clock);if(left>0)await advance(left);};
   const warnings=()=>e(()=>{const k=DeckDemo.kraken.state;return k.attackers.map(id=>({id,kind:k.arms[id].swing.kind,at:k.arms[id].swing.at}));});
   const command=()=>e(()=>{const k=DeckDemo.kraken.state;return {clock:k.clock,selected:k.selected,last:k.lastFire,
    loading:k.cooldown,progress:+document.querySelector('#kraken-reload').getAttribute('aria-valuenow'),
    ammo:DeckDemo.life.stock.ammo,shots:k.shots.length,hits:k.hitCount,blocked:k.intercepts.length};});
   await until(1.04);
   const hittable=await e(()=>[...document.querySelectorAll('.kraken-aim:not([hidden])')].map(b=>{
    const r=b.getBoundingClientRect();
    return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   }));
   assert.deepEqual(hittable,Array(count).fill(true),'all numbered targets remain unobstructed');
   const first=await warnings();assert.deepEqual(first.map(a=>a.kind),['deck','pierce']);assert.notEqual(first[0].id,first[1].id);
   assert.ok(first.every(a=>a.at===5));
   for(const a of first)assert.equal(await aim(a.id).getAttribute('data-kind'),a.kind);
   assert.match(await page.locator('#kraken-threats').innerText(),/砸甲板[\s\S]*秒[\s\S]*穿船底/);
   const creature=await e(()=>{
    const d=DeckDemo,model=d.krakenView.model,v=d.sailing.vortex;
    const shadow=model.base.parent.children.find(o=>o.material?.uniforms?.submergedArms);
    return {visible:model.arms.filter(a=>a.limb.visible).length,
     spines:model.arms.every(a=>!a.limb.visible||Number.isFinite(a.limb.geometry.boundingSphere.radius)),
     head:model.base.children.filter(o=>o.visible&&!o.isInstancedMesh&&o.userData.arm===undefined).map(o=>o.name),
     shadowCount:shadow?.material.uniforms.submergedArms.value.filter(a=>a.z>0).length,arms:v.arms.length,
     gunners:d.krakenCrew.state.gunners.length,calls:d.krakenCrew.state.calls.map(q=>q.kind)};
   });
   assert.deepEqual(creature.head,[]);assert.equal(creature.visible,count);assert.equal(creature.arms,count);
   assert.equal(creature.shadowCount,count);assert.ok(creature.spines&&creature.gunners>0&&creature.calls.length>0,JSON.stringify(creature));
   await shot('fight');
   const j=first[1].id;
   // Find a real mesh surface outside the numbered reticle and verify its
   // nearest intersection before using a real pointer to order the battery.
   const spot=await e(id=>{
    const d=DeckDemo,arms=d.krakenView.model.arms,m=arms[id],ray=new THREE.Raycaster();
    for(const index of [4,5,6,3,7,8]){
     const v=m.points[index].clone().applyMatrix4(m.limb.matrixWorld).project(d.camera);
     const x=(v.x+1)*innerWidth*.5,y=(1-v.y)*innerHeight*.5;
     ray.setFromCamera(v,d.camera);
     const first=ray.intersectObjects(arms.filter(m=>m.limb.visible).map(m=>m.limb),false)[0];
     if(first?.object===m.limb&&document.elementFromPoint(x,y)?.id==='stage')return {x,y};
    }
   },j);
   await hold(false);
   if(spot){
    if(width<1000)await page.touchscreen.tap(spot.x,spot.y);else await page.mouse.click(spot.x,spot.y);
   }else await click(aim(j));
   const firstRound=await command();
   assert.equal(firstRound.selected,j,'mesh pick or reticle targets the warned piercer');assert.equal(firstRound.ammo,initial.ammo-1);
   assert.equal(await e(()=>DeckAudio.state.naval.cannon),1,'one report at muzzle exit');
   await page.keyboard.press(String(first[0].id+1));const switched=await command();
   assert.equal(switched.selected,first[0].id);assert.equal(switched.ammo,firstRound.ammo);
   assert.ok(switched.loading>0&&switched.loading<=firstRound.loading);
   await page.keyboard.press(String(j+1));await hold(true);
   assert.equal((await command()).selected,j);
   await until(firstRound.last.at+1.1);
   const halfway=await command();assert.equal(halfway.shots,0);assert.equal(halfway.hits,1);
   assert.ok(Math.abs(halfway.progress-50)<=1,JSON.stringify(halfway));assert.equal(halfway.ammo,firstRound.ammo);
   assert.equal(await aim(j).getAttribute('aria-pressed'),'true');
   await shot('telegraph');await page.waitForTimeout(150);assert.deepEqual(await command(),halfway);
   await advance(1.08);assert.equal((await command()).ammo,firstRound.ammo);
   await advance(.06);const automatic=await command();assert.equal(automatic.ammo,initial.ammo-2);assert.equal(automatic.shots,1);
   assert.equal(await e(()=>DeckAudio.state.naval.cannon),1,'paused stepping must stay silent');
   assert.equal(automatic.last.arm,j);assert.ok(Math.abs(automatic.last.at-firstRound.last.at-2.2)<.025);
   await advance(.61);
   const stopped=await command();assert.equal(stopped.hits,2);assert.equal(stopped.blocked,1);assert.equal(stopped.selected,null);
   assert.ok(await aim(j).isHidden());assert.match(await page.locator('#kraken-order').innerText(),/请再指挥/);
   assert.match(await page.locator('#kraken-threats').innerText(),/已拦截/);await shot('intercept');
   await until(5);assert.deepEqual(await e(()=>DeckDemo.kraken.state.strikes.map(a=>a.kind)),['deck']);
   // In each new wave neutralize the piercing arm before it reaches the
   // hull. Only the final remaining tentacle can be forced to strike alone.
   for(let wave=1;wave<count;wave++){
    await until(5*wave+1.04);const incoming=await warnings();
    assert.equal(incoming.length,Math.min(2,count-wave));
    const target=incoming.find(a=>a.kind==='pierce')||incoming[0];
    await hold(false);await click(aim(target.id));await hold(true);
    await until(5*(wave+1)-.1);assert.ok(await aim(target.id).isHidden(),'order failed for '+target.id);
   }
   if((await status()).phase==='retreat'){
    assert.ok(!await page.locator('#kraken-ui .kraken-clock').isVisible());
    assert.ok(await page.locator('#kraken-pause').isVisible());
    assert.doesNotMatch(await page.locator('#kraken-ui').innerText(),/脱险|已挣脱|恢复航行|触手全部击退/);
   }
   await advance(3);const done=await status();assert.equal(done.result,'escaped');assert.equal(done.phase,'idle');
   assert.ok(await e(()=>DeckDemo.log.some(entry=>entry.kind==='victory')));
   assert.equal(initial.ammo-done.ammo,2*count);assert.equal(done.hits,count*2);
   assert.equal(await e(()=>DeckDemo.kraken.state.strikes.filter(a=>a.kind==='pierce').length),0);
   assert.ok(await e(()=>!document.body.dataset.kraken&&!DeckDemo.sailing.vortex&&DeckDemo.world.root.visible&&
    !DeckDemo.krakenView.model.base.visible&&!document.querySelector('#kraken-ui:not([hidden])')));
   await hold(false);await page.waitForTimeout(500);await shot('escaped');
   // Start the loss case from an undamaged hull, with no external writes.
   await page.reload({waitUntil:'domcontentloaded',timeout:140000});await page.waitForFunction(()=>window.DeckDemo);
   await page.locator('#game-loading').waitFor({state:'hidden'});await click(page.locator('#kraken-pause'));
   await advance(5.6-(await status()).time+4.75);
   const threats=await warnings();assert.equal(threats.length,2);await shot('dual');
   await until(5);
   const impact=await e(()=>{
    const d=DeckDemo,k=d.kraken.state,model=d.krakenView.model;
    return k.strikes.map(event=>{
     const p=d.modules.find(m=>m.id===event.module),tip=model.arms[event.arm].points[8].clone().applyMatrix4(model.base.matrixWorld);
     const target=d.world.root.localToWorld(new THREE.Vector3(event.x,event.y,event.z));
     return {event,grade:p.grade,distance:tip.distanceTo(target),water:d.flood.water[p.section],total:d.flood.total};
    });
   });
   assert.deepEqual(impact.map(q=>q.event.kind),['deck','pierce']);
   for(const [index,q]of impact.entries()){
    assert.equal(q.event.arm,threats[index].id);assert.equal(q.event.at,5);assert.equal(q.grade,2);
    assert.equal(q.event.band,index?2:0);assert.ok(q.distance<2,JSON.stringify(q));
   }
   assert.ok(impact[1].event.ingress>=.5&&impact[1].water>.45&&impact[1].total>.09,JSON.stringify(impact));
   await shot('impact');await advance(.17);await shot('ingress');
   const defeat=await e(()=>{
    const d=DeckDemo,k=d.kraken.state;
    for(let i=0;i<300&&k.phase==='fight';i++)d.advance(.2);
    return {phase:k.phase,clock:k.clock,flood:d.flood.total,sinking:d.flood.sinking,overwhelmed:k.overwhelmed,
     attacks:k.strikes.map(a=>[a.at,a.kind,a.arm]),firing:k.lastFire};
   });
   assert.equal(defeat.phase,'lift');assert.equal(defeat.firing,null);
   assert.ok(defeat.clock<60&&defeat.sinking&&defeat.flood>=.64&&defeat.overwhelmed,JSON.stringify(defeat));
   assert.ok(defeat.attacks.length>=6&&defeat.attacks.length%2===0);
   for(let i=0;i<defeat.attacks.length;i+=2){
    const [deck,pierce]=defeat.attacks.slice(i,i+2);
    assert.deepEqual(deck.slice(0,2),[5*(i/2+1),'deck']);assert.deepEqual(pierce.slice(0,2),[deck[0],'pierce']);
    assert.notEqual(deck[2],pierce[2]);
   }
   await advance(2.22-(await status()).time);await shot('hoist');
   const parts=await e(()=>{const d=DeckDemo;return [d.world.root.visible,...d.krakenView.model.hull.parts.map(p=>p.children.length)]});
   assert.ok(!parts[0]&&parts[1]>0&&parts[2]>0);
   await page.waitForFunction(()=>DeckAudio.state.krakenReady);
   assert.equal(await cueStep(1.18),'tear');await shot('fracture');assert.ok(await e(()=>{const [a,b]=DeckDemo.krakenView.model.hull.parts;return b.position.x-a.position.x>210}));
   assert.equal(await cueStep(.62),'plunge');await shot('sinking');
   await advance(2.18);await shot('lost');
   const lost=await status();
   assert.equal(lost.phase,'lost');assert.equal(lost.result,'lost');
   assert.ok(await page.locator('#kraken-lost button').isVisible());
   assert.equal(save,await e(()=>localStorage.getItem(DeckCheckpoint.KEY)));
   if(width===1440){
    await page.locator('#kraken-lost button').click();await page.waitForFunction(()=>window.DeckDemo?.kraken.state.phase==='warning');
    assert.equal(save,await e(()=>localStorage.getItem(DeckCheckpoint.KEY)));
   }
   results.push({width,height,count,done,lost,impact,defeat,creature,mesh:!!spot,halfway});console.log(width,height,count,done.result,lost.result);
   await page.close();
  }
  assert.ok(results.some(r=>r.mesh),'at least one successful direct mesh pick');
  assert.deepEqual(errors,[]);
 }catch(err){
  if(page&&!page.isClosed())await page.screenshot({path:root+'-failure.png'}).catch(()=>{});
  throw err;
 }finally{
  fs.writeFileSync(root+'.json',JSON.stringify({results,errors},null,2));await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
