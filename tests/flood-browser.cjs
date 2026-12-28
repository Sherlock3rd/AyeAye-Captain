// Exercise the packaged, offline game through its controls. Observe the stock
// RAF loop and rescue tasks without advancing time or mutating ship state.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function check(){
  const root=path.resolve(__dirname,'..');
  const artifacts=path.join(root,'artifacts');
  fs.mkdirSync(artifacts,{recursive:true});
  const browser=await chromium.launch({
    executablePath:process.env.CHROME_PATH||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),
    headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']
  });
  const report={errors:[],network:[]};
  const p=await browser.newPage({viewport:{width:1440,height:900}});
  const click=s=>p.locator(s).click({timeout:15000});
  const button=s=>p.locator(s).getAttribute('aria-pressed');
  const shot=name=>p.screenshot({path:path.join(artifacts,'flood-'+name+'.png')});
  const wait=async (predicate,arg,timeout=90000)=>{
    const result=await p.waitForFunction(predicate,arg,{timeout});
    const value=await result.jsonValue();await result.dispose();
    return value;
  };
  const pick=(band,section=2)=>click('[data-band="'+band+'"][data-section="'+section+'"]');
  const reset=async()=>{
    await click('#repair');
    await wait(()=>{
      const {damage:d,flood:f,modules}=DeckDemo;
      return !f.sinking&&!f.sunk&&!f.sink&&!f.total&&!f.rate&&
        f.water.every(n=>n===0)&&d.repairCost===0&&d.fires===0&&d.breaches===0&&
        modules.every(m=>!m.grade&&!m.patched&&!m.flow);
    });
  };
  try{
    await p.context().setOffline(true);
    p.on('pageerror',e=>report.errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});
    p.on('request',r=>{if(/^(https?|wss?):/i.test(r.url()))report.network.push(r.url())});
    p.on('websocket',s=>report.network.push(s.url()));
    // Start with the flagship at anchor in open water. The default entry
    // now plays the prologue, where the damage controls are unavailable.
    await p.goto(pathToFileURL(path.join(root,'decks.html')).href+'?sandbox=1&dive=reef');
    await p.locator('#game-loading').waitFor({state:'hidden'});
    assert.ok(await p.locator('#failure').isHidden());
    await wait(()=>window.DeckDemo?.stats.triangles>0);
    assert.equal(await p.evaluate(()=>DeckDemo.modules.length),30);
    await click('#debug-toggle');
    assert.equal(await button('#auto-rescue'),'true');
    assert.equal(await button('#incendiary'),'false');
    assert.ok(await p.evaluate(()=>DeckDemo.rescue.enabled));

    // A submerged scrape must not leak even during a passing wave crest.
    await pick(2);
    await click('[data-grade="1"]');
    await click('#strike');
    const scratch=await wait(()=>{
      const d=DeckDemo,m=d.modules.find(q=>q.band===2&&q.section===2&&q.grade===1);
      return m&&{id:m.id,x:m.x,cracks:d.damage.cracks,time:d.sailing.time};
    });
    assert.equal(scratch.x,304);
    assert.equal(scratch.cracks,1);
    await wait(t=>DeckDemo.sailing.time>t+.8,scratch.time);
    report.scrape=await p.evaluate(id=>{
      const d=DeckDemo,m=d.modules.find(q=>q.id===id);
      return {id,grade:m.grade,flow:m.flow,total:d.flood.total,breaches:d.damage.breaches};
    },scratch.id);
    assert.deepEqual(report.scrape,{id:scratch.id,grade:1,flow:0,total:0,breaches:0});

    // Observe independently: workers do not necessarily start simultaneously.
    // Store only test-local evidence, never references to mutable game objects.
    await p.evaluate(id=>{
      const trace=window.__floodTrace={peak:0,patch:null,pump:null};
      function observe(){
        const d=DeckDemo,m=d.modules.find(q=>q.id===id);
        trace.peak=Math.max(trace.peak,d.flood.total);
        d.rescue.tasks.forEach((task,i)=>{
          if(!task.working||!['patch','pump'].includes(task.kind))return;
          if(task.kind==='patch'&&task.targetId!==id)return;
          const c=d.sim.crew[i];
          trace[task.kind]={id:c.id,name:c.name,deck:c.deck,x:c.x,z:c.z,
            target:task.targetId,progress:task.progress,water:d.flood.total};
        });
        if(!m.patched||!trace.pump||trace.peak-d.flood.total<=.0002)
          requestAnimationFrame(observe);
      }
      observe();
    },scratch.id);
    await click('[data-grade="2"]');
    await click('#strike');
    report.leak=await wait(id=>{
      const d=DeckDemo,m=d.modules.find(q=>q.id===id);
      return m.grade===2&&!m.patched&&m.flow>0&&d.flood.total>0&&
        {id,flow:m.flow,depth:m.depth,total:d.flood.total,holes:d.damage.breaches};
    },scratch.id);
    assert.ok(report.leak.depth>0);
    assert.equal(report.leak.holes,1);
    await shot('ingress');
    report.rescue=await wait(id=>{
      const d=DeckDemo,m=d.modules.find(q=>q.id===id),r=window.__floodTrace;
      return m.grade===2&&m.patched&&m.flow===0&&!d.damage.breaches&&
        r.patch&&r.pump&&d.flood.total<r.peak-.0002&&
        {...r,total:d.flood.total,rate:d.flood.rate,sinking:d.flood.sinking};
    },scratch.id,150000);
    assert.ok(!report.rescue.sinking);
    assert.equal(report.rescue.rate,0);
    for(const worker of [report.rescue.patch,report.rescue.pump]){
      assert.ok(worker.id>=0&&worker.id<16&&![6,7].includes(worker.id));
      assert.equal(worker.deck,2);
    }
    assert.equal(report.rescue.patch.target,scratch.id);
    assert.ok(report.rescue.patch.progress>0);
    await shot('patched');
    await reset();

    // Switch back above the waterline and ignite via a projectile, not the
    // test fire control. Confirm a real location on the selected deck.
    await pick(0);
    await click('[data-grade="2"]');
    await click('#incendiary');
    assert.equal(await button('#incendiary'),'true');
    await click('#strike');
    report.incendiary=await wait(()=>{
      const d=DeckDemo,m=d.modules.find(q=>q.band===0&&q.section===2&&q.grade===2);
      const fire=d.damage.firePoints.find(f=>f.deck===0&&m&&Math.abs(f.x-m.x)<39);
      return fire&&{id:m.id,x:m.x,fire:{...fire},fires:d.damage.fires};
    });
    await shot('incendiary');
    await reset();

    // One high opening stays dry in calm seas. Keep the same wave-line
    // opening through a change of weather and watch a crest and trough.
    if(await button('#incendiary')==='true')await click('#incendiary');
    if(await button('#auto-rescue')==='true')await click('#auto-rescue');
    assert.equal(await button('#auto-rescue'),'false');
    assert.equal(await p.evaluate(()=>DeckDemo.rescue.enabled),false);
    await pick(1);
    await click('#strike');
    const dry=await wait(()=>{
      const m=DeckDemo.modules.find(q=>q.band===1&&q.grade===2);
      return m&&{id:m.id,time:DeckDemo.sailing.time};
    });
    await wait(t=>DeckDemo.sailing.time>t+1,dry.time);
    assert.equal(await p.evaluate(()=>DeckDemo.flood.total),0);
    await click('[data-sea="2"]');
    report.crest=await wait(id=>{
      const m=DeckDemo.modules.find(q=>q.id===id);
      return DeckDemo.sailing.roughness===1 && m.flow>.001 &&
        {id,flow:m.flow,depth:m.depth,reading:document.querySelector('#immersion').textContent};
    },dry.id);
    assert.equal(report.crest.reading,'进水中');
    report.trough=await wait(id=>{
      const m=DeckDemo.modules.find(q=>q.id===id);
      return m.flow===0 && m.depth===0 && !m.patched && DeckDemo.flood.total>0 &&
        {id,flow:m.flow,water:DeckDemo.flood.total,reading:document.querySelector('#immersion').textContent};
    },dry.id);
    assert.equal(report.trough.reading,'高于浪面');
    await click('[data-sea="0"]');
    await reset();
    await wait(()=>DeckDemo.sailing.roughness===0);

    // Without rescue the five low holes cause a list and loss of buoyancy.
    await pick(2);
    await click('[data-grade="2"]');
    await click('#salvo');
    report.salvo=await wait(()=>{
      const d=DeckDemo;
      return d.damage.breaches>=2&&d.flood.rate>0&&
        {breaches:d.damage.breaches,rate:d.flood.rate,total:d.flood.total};
    });
    report.sinking=await wait(()=>{
      const f=DeckDemo.flood;
      return f.sinking&&f.sink>.15&&{total:f.total,sink:f.sink,list:f.list,draft:f.draft};
    },null,180000);
    assert.ok(report.sinking.total>=.64);
    await shot('sinking');
    await wait(()=>DeckDemo.flood.sunk&&DeckDemo.flood.sink===1,null,120000);
    report.sunk=true;
    await reset();
    report.restored=true;
    assert.deepEqual(report.errors,[]);
    assert.deepEqual(report.network,[]);
    fs.writeFileSync(path.join(artifacts,'flood-browser.json'),JSON.stringify(report,null,2)+'\n');
    console.log('Flood browser checks passed',report);
  } catch(err) {
    console.error('Flood checks before failure',report);
    console.error('Last observed state',await p.evaluate(()=>{
      const d=window.DeckDemo;
      if(!d)return null;
      const {total,sink,sunk,sinking,rate}=d.flood||{};
      return {total,sink,sunk,sinking,rate,paused:d.paused,damage:{...d.damage},
        modules:d.modules?.filter(m=>m.grade),rescue:d.rescue,trace:window.__floodTrace};
    }).catch(()=>null));
    await shot('failure').catch(()=>{});
    throw err;
  } finally {await browser.close()}
}
check().catch(err=>{console.error(err);process.exitCode=1});
