// Rehearse actual UI controls from prepared, isolated local arrivals.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const out=path.resolve(process.env.LESSON_OUT||'artifacts/port-lessons');
fs.mkdirSync(out,{recursive:true});
const url=pathToFileURL(path.resolve('decks.html')).href+'?sandbox=1&seed=35';
function prepare(scene){
 const d=DeckDemo,ps=d.ports.state,r=d.journal.passage,ms=d.sailing,c=d.cargo;
 const $=id=>document.getElementById(id);
 if(!d.paused)$('pause').click();
 d.life.scale=0;d.routine.meeting.phase='done';d.routine.meeting.day=d.life.day;
 d.fte.restore({stage:'done',galleyDone:true,chartDone:true,encounterDone:true});
 const meal=scene.startsWith('meal');
 const id=meal?'a':scene.startsWith('island-')?scene:'b';
 const p=DeckPassage.byId(id),path=[id];
 while(path[0]!=='a')path.unshift(DeckPassage.connections.find(e=>e.to.id===path[0]).from.id);
 const docked=!p.boat&&scene!=='meal-sea';
 d.journal.cancel();
 Object.assign(r.state,{path,stage:p.stage,leg:null,visits:Object.fromEntries(path.map(id=>[id,true]))});
 Object.assign(ps,{docked:docked?id:null,phase:docked?'moored':'sailing',berth:null,gold:900,fleetOffset:0});
 Object.assign(ms,{north:p.north,east:p.east,heading:0,docked,anchored:true,harborHold:docked,sail:0,targetSail:0,speed:0});
 Object.assign(d.steering,{heading:0,course:0,owner:7,engaged:false,approaching:false});
 for(const a of d.sim.crew)a.portAway=false;
 d.shore.state.port=null;d.shore.update(0);
 if(meal){
  const chef=d.sim.crew.find(DeckCargo.isChef);
  if(!chef||!c.exchange({potato:2},'试航备料'))throw Error('chef/stock '+c.reason);
  while(c.kitchen().batches>1)if(!c.finishMeal(chef))throw Error(c.reason);
  if(d.fte.state.restockDue)throw Error('early reminder');
  if(scene==='meal-none'){
   for(const bin of ['pantry','main'])for(const [i,a] of c.bin(bin).entries()){
    if(a?.id&&DeckCargo.boxes.galley.accept(DeckGoods.get(a.id)))c.discard(bin+':'+i);
   }
  }
  d.advance(.1);
 }else if(id==='b'&&scene!=='empty'){
  const m=DeckPorts.commission(DeckPorts.offers[0],'a',++ps.serial);
  Object.assign(m,{caught:3,crewCaught:3,firstSalvage:true});
  ps.missions.push(m);r.state.salvage[DeckPassage.firstDive.id]=[0];
  if(scene!=='full'&&!c.exchange({water:-4,food:-3,pearl:1,potato:1},'银鳞浅滩与渔场'))throw Error(c.reason);
  d.advance(12);
  d.shore.go('board');d.advance(20);
 }else d.advance(.15);
 return {scene,phase:ps.phase,ready:d.ports.ready('fish'),port:d.ports.market()?.id,
  station:d.shore.state.service,stage:d.fte.state.stage,lesson:d.portLessons.step,pan:c.kitchen()};
}
function sample(){
 const d=DeckDemo,$=id=>document.getElementById(id);
 const rect=e=>{if(!e)return null;const a=e.getBoundingClientRect();return [a.left,a.top,a.width,a.height].map(Math.round);};
 const n=$('port-lesson'),f=document.querySelector('.fte-target');
 const [x,y,w,h]=rect(f)||[];
 const head=f&&document.elementFromPoint(x+w/2,y+h/2);
 return {step:d.portLessons.step,target:f?.id||f?.getAttribute('data-item')||f?.textContent?.slice(0,10),hit:f&&f.contains(head),
  focused:rect(f),note:rect(n),blocker:head?.id||head?.className,trade:d.fte.state.portTrade,
  modal:[...document.querySelectorAll('dialog[open]')].map(b=>b.id),gold:d.ports.state.gold,
  food:d.cargo.kitchen().batches,restock:d.fte.state.restockDue,stand:d.portView.service,tab:d.portView.tab,
  voyage:d.journal.passage.current()?.id,works:d.ports.shipyard()?.id};
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const errors=[];
 let failed=0;
 try{
 for(const size of (process.env.SIZES||'390x844,844x390,1440x900').split(','))
 for(const scene of (process.env.SCENES||'receipt,meal,island-13').split(',')){
  // A new profile per scene. A completed lesson is intentionally remembered
  // by a real reload in that same profile, never by another rehearsal.
  const [width,height]=size.split('x').map(Number),mobile=width<1000;
  const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  p.on('pageerror',e=>{console.log('PAGE ERROR',e.stack);errors.push(e.message);});
  p.setDefaultTimeout(11000);
  const tick=t=>p.evaluate(t=>DeckDemo.advance(t),t);
  const shot=async label=>{if(!process.env.NO_SHOTS)await p.screenshot({path:path.join(out,size+'-'+label+'.png')});};
  const check=async key=>{
   await tick(0);
   await p.waitForFunction(key=>DeckDemo.portLessons.step===key&&document.querySelector('.fte-target'),key);
   const row=await p.evaluate(sample);
   console.log(size,key,row.target,row.focused,row.note,row.gold);
   assert.ok(row.hit,JSON.stringify(row));assert.equal(row.step,key);
   const [x,y,w,h]=row.note;
   assert.ok(w>0&&h>0&&x>=-1&&y>=-1&&x+w<=width+1&&y+h<=height+1,JSON.stringify(row));
   const [l,t,a,b]=row.focused;
   assert.ok(y+h<=t||y>=t+b||x+w<=l||x>=l+a,JSON.stringify(row));
   await shot(key);return row;
  };
  const tap=async(which='.fte-target')=>{
   const b=p.locator(which).first();
   if(mobile)await b.tap();else await b.click();
   await tick(0);
  };
  const act=async(key,sel)=>{const row=await check(key);await tap(sel);return row;};
   try{
    await p.goto(url,{waitUntil:'domcontentloaded',timeout:100000});
    await p.waitForFunction(()=>window.DeckDemo&&!DeckLoading.opening,null,{timeout:75000});
    const init=await p.evaluate(prepare,scene);
    console.log(size,scene,JSON.stringify(init));
    if(['receipt','poor','full','sale'].includes(scene)){
     assert.ok(init.ready);
     await tap('#port-choice-deliver');await tap('#port-deliver');
     const after=await act('receipt');
     assert.equal(after.gold,1200);
     await check('leave');
     assert.match(await p.locator('#port-npc-line').innerText(),/老黄.*先去集市.*你的碗.*炸鱼.*谁也不许动/);
     await tap();await act('market');await tick(16);
     if(scene==='poor')await p.evaluate(()=>DeckDemo.ports.state.gold=0);
     const start=scene==='poor'?0:after.gold;
     await act('supply');
     const bill=await p.evaluate(()=>DeckDemo.ports.refillQuote());
     assert.equal((await p.evaluate(sample)).gold,start);
     if(scene==='poor')assert.equal(bill.error,'金币不足');
     if(scene==='full')assert.equal(bill.cost,0);
     if(bill.ready)await act('bill');else await act('no-bill');
     let due=start-(bill.ready?bill.cost:0);
     if(['poor','full'].includes(scene))await act('stall','#port-lesson button');
     else{
      await act('stall');await act('sell');
      const wares=await p.evaluate(sample);
      await check(wares.step);
      if(wares.step==='wares'){
       await tap();
       const offer=await check('settle');
       assert.equal(offer.gold,due);
       if(scene==='sale'){
        await tap();const cash=(await p.evaluate(sample)).gold;
        assert.ok(cash>due);due=cash;
       }
      }
      await tap('#port-close');
     }
     assert.equal((await p.evaluate(sample)).gold,due);
     await act('warehouse');await act('stores');await act('range');await act('pantry');await act('boxes');
     assert.equal((await p.evaluate(sample)).trade,'done');
    }else if(scene.startsWith('meal')){
     assert.equal(init.pan.batches,1);
     assert.equal(await p.evaluate(()=>DeckDemo.cargo.finishMeal(DeckDemo.sim.crew.find(DeckCargo.isChef))),true);
     await act('empty');
     const choice=await p.evaluate(sample);await act(choice.step);
     if(scene==='meal-none'){
      await act('out','#port-lesson button');
      assert.equal((await p.evaluate(sample)).step,'');
      await p.evaluate(()=>DeckDemo.cargo.exchange({potato:2},'试航进货'));await tick(.1);
     }
     await act('choose');await act('reserve');
     const a=await p.evaluate(sample);assert.ok(a.food>0&&!a.step&&!a.restock,JSON.stringify(a));
     await p.evaluate(()=>{
      const d=DeckDemo,chef=d.sim.crew.find(DeckCargo.isChef);
      while(d.cargo.kitchen().ready)if(!d.cargo.finishMeal(chef))throw Error('failed second cook');
     });
     await tick(0);assert.equal((await p.evaluate(sample)).step,'');
    }else if(scene.startsWith('island-')){
     assert.equal(await p.evaluate(()=>DeckDemo.checkpoint.save(DeckDemo.journal.passage.current().id)),true);
     await act('yard');await act('refit');await act('part');
     assert.ok(await p.evaluate(()=>JSON.parse(localStorage.getItem(DeckCheckpoint.KEY)).data.fte.yardDone));
     assert.ok(await p.evaluate(()=>DeckDemo.fte.state.yardDone));
     assert.equal((await p.evaluate(sample)).gold,900);
     await tap('#port-service-back');await tap('#port-choice-paint');
     await shot('paint');await tap('#port-service-back');await tap('#port-choice-quote');await shot('quote');
     await p.reload({waitUntil:'domcontentloaded',timeout:100000});
     await p.waitForFunction(()=>window.DeckDemo&&!DeckLoading.opening,null,{timeout:75000});
     assert.ok(await p.evaluate(()=>DeckDemo.fte.state.yardDone&&DeckDemo.ports.shipyard()&&!DeckDemo.portLessons.step));
    }
    console.log('OK',size,scene);
   }catch(e){
    failed++;console.error('FAILED',size,scene,e.message.slice(0,460));
    console.log(JSON.stringify(await p.evaluate(sample).catch(()=>null)));
    await shot(scene+'-failed').catch(()=>{});
   }
  await p.close();
 }
 assert.deepEqual(errors,[]);assert.equal(failed,0);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
