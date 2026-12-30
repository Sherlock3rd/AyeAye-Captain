/* Real controls, rendered side-camera geometry and trade balances. The
 * other two hulls are mounted on the same seeded, anchored test voyage. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')).href;
const dir='artifacts/dive-depth'+(process.env.GAME_URL?'-live':'');
fs.mkdirSync(dir,{recursive:true});
async function run(browser){
 const errors=[],p=await browser.newPage({viewport:{width:1184,height:740},hasTouch:true});
 p.setDefaultTimeout(45000);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error'&&/shader|webgl|three[.]/i.test(m.text()))errors.push(m.text());});
 const $=selector=>p.locator(selector),press=sel=>$(sel).tap();
 const shot=id=>p.screenshot({path:dir+'/'+id+'.png',timeout:60000});
 const step=t=>p.evaluate(t=>DeckDemo.advance(t),t);
 async function go(search){
  const url=new URL(root);
  for(const [k,v]of new URLSearchParams('sandbox=1&seed=327&'+search))url.searchParams.set(k,v);
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
  await p.waitForFunction(()=>window.DeckDemo,null,{timeout:120000});
  await $('#game-loading').waitFor({state:'hidden',timeout:90000});
 }
 async function layout(w,h,el){
  await p.setViewportSize({width:w,height:h});await step(0);
  const issues=await $(el).evaluate(q=>{
   const a=q.getBoundingClientRect(),bad=[];
   if(a.left<0||a.top<0||a.right>innerWidth+1||a.bottom>innerHeight+1)bad.push('dialog');
   if(q.scrollWidth>q.clientWidth+1||q.querySelector('.kit-body').scrollWidth>q.querySelector('.kit-body').clientWidth+1)bad.push('overflow');
   for(const b of q.querySelectorAll('button,select')){
    if(b.scrollWidth>b.clientWidth+2||b.scrollHeight>b.clientHeight+2)bad.push(b.textContent+' clips');
   }
   return bad;
  });
  assert.deepEqual(issues,[],el+' '+w+' '+issues);
 }
 try{
  for(const origin of ['a','island-4']){
   await go('scene=outfitter&origin='+origin);
   await $('#dive-shop').waitFor({state:'visible'});
   const read=()=>p.evaluate(()=>{const d=DeckDemo;return [d.ports.market().id,d.ports.state.gold,d.ports.diveGear.locker().owned.pick,d.cargo.count('food')];});
   const [at,gold,count,food]=await read();assert.equal(at,origin);
   if(origin==='a')for(const [w,h]of [[320,568],[390,844],[844,390],[1184,740]]){await layout(w,h,'#dive-shop');await shot('shop-'+w);}
   await press('[data-gear-buy=pick]');assert.deepEqual(await read(),[at,gold-135,count+1,food]);
   await press('[data-gear-sell=pick]');assert.deepEqual(await read(),[at,gold-54,count,food]);
   assert.ok(await $('[data-gear-sell=pick]').isDisabled());
   await press('#dive-shop-back');await $('#store-diving').waitFor();
   assert.equal(await $('.store-wallet b').textContent(),String(gold-54));
   await press('#store-diving');await press('#dive-shop-back');
   console.log('bought and sold at',origin,'gold debit',54);
  }
  const verifyKit=async()=>{
   const ids=await $('#dive-outfit [data-slot] img.dive-art').evaluateAll(async images=>{
    await Promise.all(images.map(img=>img.decode()));
    return images.map(img=>img.naturalWidth>0&&img.dataset.ink);
   });
   assert.deepEqual(ids,['tank','valve','knife','fins','pick','net']);
  };
  await go('scene=outfit&origin=a');
  for(const [w,h]of [[320,568],[390,844],[844,390],[1184,740]]){await layout(w,h,'#dive-outfit');await shot('outfit-'+w);}
  const initial=await $('#dive-mate').inputValue();
  const alt=await $('#dive-mate').evaluate(q=>Array.from(q.options).find(opt=>opt.value!==q.value)?.value);
  assert.ok(alt);await $('#dive-mate').selectOption(alt);
  assert.notEqual(initial,alt);
  for(const id of ['tank','valve','knife'])await press('[data-equip='+id+']');
  await press('[data-diver=crew][data-slot="0"]');
  for(const id of ['fins','pick','net'])await press('[data-equip='+id+']');
  await verifyKit();
  await shot('equipped');await press('#dive-confirm');await step(2.15);
  const attrs=await p.evaluate(()=>{const s=DeckDemo.dive.state;return [s.crew.id,s.airMax,s.rate,s.captain.gear.items,s.crew.gear.items];});
  assert.deepEqual(attrs,[Number(alt),71,.88,['tank','valve','knife'],['fins','pick','net']]);
  console.log('full outfit in four viewport sizes',attrs);
  await press('#dive-return');await step(14);await press('#dive-finish');
  // The morning watch may claim the returning buddy. The next draft
  // explains a relief, and cancelling never replaces the stored choice.
  await step(.25);await press('#dive-launch');await $('#dive-outfit').waitFor();
  const previous=await p.evaluate(()=>{const d=DeckDemo,m=d.ports.diveGear.locker().mate;return [m,d.sim.crew[m].name,!!d.sim.crew[m].lookoutDuty];});
  assert.equal(previous[0],Number(alt));await verifyKit();
  if(await $('#dive-mate option[value="'+alt+'"]').count()){
   assert.equal(await $('#dive-mate').inputValue(),alt);assert.ok(!await $('#dive-relief').count());
  }else{
   const message=await $('#dive-relief').innerText();assert.ok(message.includes(previous[1])&&message.includes('接手'));
   if(previous[2])assert.match(message,/正在瞭望/);
   await layout(320,568,'#dive-outfit');await shot('relief');await p.setViewportSize({width:1184,height:740});
  }
  await press('#dive-cancel');
  assert.equal(await p.evaluate(()=>DeckDemo.ports.diveGear.locker().mate),Number(alt));
  for(const ship of ['nemesis','brig8','cutter2']){
   await go('dive=harvest');await $('#dive-launch').waitFor();
   await p.evaluate(id=>{
    const d=DeckDemo,boat=DeckShips.byId(id);
    if(id!=='nemesis'){
     d.ships.state.current=id;
     const keep=d.ships.suggest(id);
     for(const c of d.sim.crew)c.ashore=!keep.includes(c.id);
     Object.assign(d.sailing,{shipId:id,shipScale:boat.scale,shipMasts:boat.masts,compactRig:id==='cutter2'});
    }
    d.advance(.1);
   },ship);
   await press('#dive-launch');await press('[data-equip=fins]');await press('#dive-cancel');
   assert.deepEqual(await p.evaluate(()=>DeckDemo.ports.diveGear.locker().captain),[null,null,null]);
   await press('#dive-launch');await press('[data-equip=knife]');
   await press('[data-diver=crew][data-slot="1"]');await press('[data-equip=fins]');
   const result=await p.evaluate(()=>{
    const d=DeckDemo,s=d.dive.state,sea=d.sailing.time,life=d.life.seconds,frames=[];
    document.getElementById('dive-confirm').click();
    const read=()=>d.crewVisuals.map((r,i)=>r.visible&&i!==6&&i!==s.crew.id?r.rotation:null);
    function check(){
     const v=d.dive.scene,c=v.camera,hull=v.world.keel,ref=c.ship;
     if(!ref)throw Error('no projection');
     const v3=THREE.Vector3;
     let drift=0;
     for(const [x,y,z] of [[110,-63,18],[310,-69,40],[501,-60,9],[332,-70,26]]){
      const deck=d.world.root.localToWorld(new v3(x,y,z)).project(d.camera);
      const q=new v3(x-310,y-DeckWaves.waterlineFor(s.shipId),z).applyMatrix4(hull.matrix);
      const u=(q.x-c.x)*c.scale,vv=(-q.y+Math.tan(.075)*q.z-c.y)*c.scale+Math.max(0,ref.y);
      drift=Math.max(drift,Math.hypot(u-innerWidth*(1+deck.x)/2,vv-innerHeight*(1-deck.y)/2));
     }
     frames.push([s.phase,s.clockPhase,drift]);
    }
    d.advance(.34);const before=read();
    d.advance(.48);check();const after=read();
    const moved=before.filter((r,i)=>r&&after[i]&&r.some((a,j)=>Math.abs(a-after[i][j])>.005)).length;
    d.advance(.41);check();d.advance(.42);check();
    d.advance(.23);check();
    const near=d.dive.scene.camera.ship;
    const rail=Math.abs(near.rail-(DeckDive.surface.x-d.dive.scene.camera.x)*d.dive.scene.camera.scale);
    const seam=Math.abs(near.y);
    d.advance(.2);
    return {ship:s.shipId,frames,moved,visible:before.filter(Boolean).length,rail,seam,phase:s.phase,mate:s.crew.id,sea,life,frozen:sea===d.sailing.time&&life===d.life.seconds};
   });
   assert.equal(result.ship,ship);assert.equal(result.phase,'swim');assert.ok(result.frozen);
   assert.ok(result.frames.every(a=>a[2]<.01),JSON.stringify(result));
   assert.ok(result.rail<.1&&result.seam<15,JSON.stringify(result));
   if(ship!=='cutter2')assert.ok(result.moved>0,JSON.stringify(result));
   else assert.equal(result.mate,7);
   if(ship==='nemesis'){
    await shot('entry');await p.keyboard.down('s');await step(2.4);await p.keyboard.up('s');
    assert.ok(await p.evaluate(()=>{const s=DeckDemo.dive.state;return !DeckDemo.dive.order&&s.haul.some(q=>q.id===0);}));
    await p.keyboard.down('s');await step(13);await p.keyboard.up('s');
    const info=await p.evaluate(()=>{const s=DeckDemo.dive.state;return [s.depth,s.rate,s.o2];});
    assert.ok(info[0]>48&&info[1]>1.44,JSON.stringify(info));await shot('deep');
    await p.evaluate(()=>{const d=DeckDemo,s=d.dive.state;for(let i=0;i<45&&!s.low&&s.phase==='swim';i++)d.advance(.7);});
    const signal=await p.evaluate(()=>{const air=document.querySelector('#dive-air');return [air.classList.contains('low'),getComputedStyle(air).animationName,air.textContent.includes('氧气不足')];});
    assert.deepEqual(signal,[true,'dive-signal',true]);await shot('low');
    await p.emulateMedia({reducedMotion:'reduce'});
    assert.equal(await $('#dive-air').evaluate(q=>getComputedStyle(q).animationName),'none');
    await p.emulateMedia({reducedMotion:'no-preference'});
   }
   await press('#dive-return');
   await p.evaluate(()=>{const s=DeckDemo.dive.state;DeckDemo.advance(Math.max(0,s.ascent-s.clockPhase-.58));});
   await shot('surface-'+ship);
   await step(1.2);assert.equal(await p.evaluate(()=>DeckDemo.dive.state.phase),'climb');
   await shot('ladder-'+ship);await step(7.5);assert.ok(await $('#dive-summary').isVisible());
   const end=await p.evaluate(()=>[DeckDemo.sailing.time,DeckDemo.life.seconds]);
   assert.deepEqual(end,[result.sea,result.life]);
   await press('#dive-finish');
   console.log('projection and boarding',ship,'moving watch',result.moved,'of',result.visible,'max pixel error',Math.max(...result.frames.map(f=>f[2])));
  }
  assert.deepEqual(errors,[]);
 }catch(error){await shot('error');console.error(errors);throw error;}
 finally{await p.close();}
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{await run(browser);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
