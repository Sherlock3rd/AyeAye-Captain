/* Run against decks.html or KRAKEN_URL (including a GitHub Pages build). */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const source=process.env.KRAKEN_URL||pathToFileURL(path.resolve('decks.html')).href;
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const root='artifacts/v050-kraken'+(process.env.KRAKEN_URL?'-online':'');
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
   await advance(1.6);assert.equal((await status()).phase,'rise');assert.equal((await status()).clock,0);
   await advance(1.12);assert.equal((await status()).phase,'fight');
   if(count===8){
    for(const [w,h] of [[320,568],[390,844],[568,320],[667,375],[844,390],[1150,1182],[width,height]]){
     await page.setViewportSize({width:w,height:h});
     await page.waitForFunction(([w,h])=>window.innerWidth===w&&window.innerHeight===h,[w,h]);
     await e(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
     const conflict=await e(()=>{
      const nodes=[...document.querySelectorAll('.kraken-aim:not([hidden]),.kraken-bar,#kraken-status')];
      const bounds=nodes.map(b=>{const r=b.getBoundingClientRect(),aim=b.classList.contains('kraken-aim');
       return {l:r.left,t:r.top,r:r.right,b:r.bottom+(aim?13:0),name:b.dataset.arm||b.id||b.className};});
      return bounds.filter((b,i)=>b.l<0||b.t<0||b.r>innerWidth||b.b>innerHeight||bounds.slice(i+1).some(c=>
       Math.min(b.r,c.r)>Math.max(b.l,c.l)&&Math.min(b.b,c.b)>Math.max(b.t,c.t)));
     });
     assert.deepEqual(conflict,[],w+'x'+h+' overlapping battle controls '+JSON.stringify(conflict));
    }
   }
   await click(page.locator('#kraken-pause'));
   assert.notEqual(await page.locator('#kraken-ui time').innerText(),'00:60');
   const layouts=await e(()=>[...document.querySelectorAll('.kraken-aim:not([hidden])')].map(b=>{
    const box=b.getBoundingClientRect();
    return {x:box.x,y:box.y,w:box.width,h:box.height,free:b.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2))};
   }));
   assert.equal(layouts.length,count);
   for(const [i,a]of layouts.entries()){
    assert.ok(a.free&&a.x>0&&a.x+a.w<width&&a.y>0&&a.y+a.h<height,JSON.stringify(a));
    for(const b of layouts.slice(i+1))assert.ok(Math.abs(b.x-a.x)>=a.w||Math.abs(b.y-a.y)>=a.h+10,JSON.stringify(layouts));
   }
   await shot('fight');
   // Shoot the actual mesh above the button, using the projected spine.
   const spot=await e(()=>{
    const d=DeckDemo,arms=d.krakenView.model.arms;
    for(const [i,m] of arms.entries()){
     if(!m.limb.visible)continue;
     for(const j of [4,5,6,3]){
      const v=m.points[j].clone().applyMatrix4(m.limb.matrixWorld).project(d.camera);
      const x=(v.x+1)*innerWidth*.5,y=(1-v.y)*innerHeight*.5;
      if(document.elementFromPoint(x,y)?.id==='stage')return {x,y,i};
     }
    }
   });
   assert.ok(spot);
   if(width<1000)await page.touchscreen.tap(spot.x,spot.y);else await page.mouse.click(spot.x,spot.y);
   await advance(.63);assert.equal((await status()).hits,1,'direct mesh picking');
   await e(()=>{const d=DeckDemo;if(!d.paused)document.getElementById('kraken-pause').click();});
   const now=await status();assert.ok(now.clock<4.98,JSON.stringify(now));
   await advance(4.75-now.clock);await shot('telegraph');
   const threat=await e(()=>DeckDemo.kraken.state.attacker);
   assert.ok(Number.isInteger(threat));
   await advance(.26);
   const impact=await e(()=>{
    const d=DeckDemo,event=d.kraken.state.strikes[0],p=d.modules.find(m=>m.id===event.module);
    const tip=d.krakenView.model.arms[event.arm].points[8].clone().applyMatrix4(d.krakenView.model.base.matrixWorld);
    return {event,grade:p.grade,distance:tip.distanceTo(d.world.root.localToWorld(new THREE.Vector3(p.x,p.y,p.z)))};
   });
   assert.equal(impact.event.arm,threat);assert.equal(impact.event.at,5);assert.equal(impact.grade,2);assert.ok(impact.distance<2,JSON.stringify(impact));
   await shot('impact');await click(page.locator('#kraken-pause'));
   // Each click fires one round. Two fresh triggers are required for a full arm.
   for(let j=0;j<count;j++){
    const n=await e(i=>DeckDemo.kraken.state.arms[i].hp,j);
    for(let z=0;z<n;z++)await click(aim(j));
    await advance(2.3);
    assert.ok(await aim(j).isHidden(),'mark removed immediately on defeat '+j);
   }
   await advance(3);const done=await status();assert.equal(done.result,'escaped');assert.equal(done.phase,'idle');
   assert.equal(initial.ammo-done.ammo,2*count);assert.equal(done.hits,count*2);
   assert.ok(await e(()=>!document.body.dataset.kraken&&!DeckDemo.sailing.vortex&&DeckDemo.world.root.visible&&
    !DeckDemo.krakenView.model.base.visible&&!document.querySelector('#kraken-ui:not([hidden])')));
   await page.waitForTimeout(1000);await shot('escaped');
   await e(()=>{const d=DeckDemo;document.querySelector('#pause').click();d.kraken.start({count:4,practice:true});});
   await advance(65.54);assert.equal((await status()).phase,'fight');assert.equal((await status()).attacks,11);
   await advance(.06);assert.equal((await status()).phase,'lift');
   await advance(2.22);await shot('hoist');
   const parts=await e(()=>{const d=DeckDemo;return [d.world.root.visible,...d.krakenView.model.hull.parts.map(p=>p.children.length)]});
   assert.ok(!parts[0]&&parts[1]>0&&parts[2]>0);
   await advance(1.18);await shot('fracture');assert.ok(await e(()=>{const [a,b]=DeckDemo.krakenView.model.hull.parts;return b.position.x-a.position.x>210}));
   await advance(2.8);await shot('lost');
   const lost=await status();
   assert.equal(lost.phase,'lost');assert.equal(lost.result,'lost');
   assert.ok(await page.locator('#kraken-lost button').isVisible());
   assert.equal(save,await e(()=>localStorage.getItem(DeckCheckpoint.KEY)));
   if(width===1440){
    await page.locator('#kraken-lost button').click();await page.waitForFunction(()=>window.DeckDemo?.kraken.state.phase==='warning');
    assert.equal(save,await e(()=>localStorage.getItem(DeckCheckpoint.KEY)));
   }
   results.push({width,height,count,done,lost,impact});console.log(width,height,count,done.result,lost.result);
   await page.close();
  }
  assert.deepEqual(errors,[]);
 }catch(err){
  if(page&&!page.isClosed())await page.screenshot({path:root+'-failure.png'}).catch(()=>{});
  throw err;
 }finally{
  fs.writeFileSync(root+'.json',JSON.stringify({results,errors},null,2));await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
