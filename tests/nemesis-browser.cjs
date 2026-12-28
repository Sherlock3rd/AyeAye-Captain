const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

async function check() {
  const root=path.resolve(__dirname,'..');
  fs.mkdirSync(path.join(root,'artifacts'),{recursive:true});
  const browser=await chromium.launch({
    executablePath:process.env.CHROME_PATH || (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),
    headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']
  });
  const report={errors:[],network:[],walk:[],stairs:[],sailing:{},damage:{},monitor:[]};
  try {
    const p=await browser.newPage({viewport:{width:1440,height:900}});
    await p.context().setOffline(true);
    p.on('pageerror',e=>report.errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});
    p.on('request',r=>{if(/^(https?|wss?):/i.test(r.url()))report.network.push(r.url())});
    p.on('websocket',s=>report.network.push(s.url()));
    const key=k=>p.keyboard.press(k);
    const click=selector=>p.locator(selector).click();
    const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:60000});
    const position=()=>p.evaluate(()=>{
      const {x,y,z,deck}=DeckDemo.sim.crew[6];
      return {x,y,z,deck};
    });
    const sailing=()=>p.evaluate(()=>{
      const {time,speed,sail,sea,roughness,distance}=DeckDemo.sailing;
      return {time,speed,sail,sea,roughness,distance};
    });
    const damage=()=>p.evaluate(()=>({...DeckDemo.damage}));
    await p.goto(pathToFileURL(path.join(root,'decks.html')).href);
    assert.ok(await p.locator('#failure').isHidden());
    await wait(()=>window.DeckDemo?.stats.triangles>0);
    assert.equal(await p.evaluate(()=>DeckDemo.selection),6);
    assert.equal(await p.locator('#team [data-id]').count(),16);
    assert.equal(await p.locator('#team [data-id]:visible').count(),8);
    assert.equal(await p.locator('#team [data-id="6"]').getAttribute('aria-pressed'),'true');
    assert.match(await p.locator('#name').textContent(),/船长/);
    report.sailing.initial=await sailing();
    assert.ok(report.sailing.initial.speed>6);
    for(const [button,axis,sign] of [['w','z',-1],['s','z',1],['d','x',1],['a','x',-1]]) {
      const start=(await position())[axis];
      await p.keyboard.down(button);
      try {
        await wait(({axis,sign,start})=>(DeckDemo.sim.crew[6][axis]-start)*sign>3,{axis,sign,start});
      } finally {await p.keyboard.up(button)}
      const end=(await position())[axis];
      assert.ok((end-start)*sign>3);
      report.walk.push({button,axis,start,end});
    }
    await key('f');
    assert.ok(await p.evaluate(()=>DeckDemo.pose.follow));
    async function climb(button,to){
      const from=await position();
      await key(button);
      const crossing=await wait(({y})=>{
        const c=DeckDemo.sim.crew[6];
        return c.climbing && Math.abs(c.y-y)>4 && Math.abs(c.y-y)<35 && c.y;
      },from);
      const mid=await crossing.jsonValue();
      await crossing.dispose();
      await wait(deck=>{
        const d=DeckDemo,c=d.sim.crew[6],q=d.project(c);
        return c.deck===deck && !c.moving && !c.climbing && d.pose.follow &&
          d.mode===String(Math.max(0,deck)) && Math.abs(q.x-innerWidth*.5)<innerWidth*.17 &&
          Math.abs(q.y-innerHeight*.5)<innerHeight*.2;
      },to);
      const end=await position();
      assert.ok((mid-from.y)*(end.y-mid)>0);
      report.stairs.push({button,from:from.deck,to,mid,end,follow:true});
    }
    // The vessel coasts while the captain climbs. Only control inputs advance
    // the test, never direct changes to the simulation or its clock.
    await click('[data-sail="0"]');
    await climb('e',-1);
    await wait(()=>DeckDemo.sailing.sail===0 && DeckDemo.sailing.speed<1.8);
    report.sailing.furled=await sailing();
    assert.equal(await p.locator('#area').textContent(),'0%');
    await key('c');
    await climb('q',0);
    await wait(()=>DeckDemo.sailing.sail===1 && DeckDemo.sailing.speed>5.5);
    report.sailing.full=await sailing();
    assert.equal(await p.locator('#area').textContent(),'100%');
    assert.ok(report.sailing.full.distance>report.sailing.furled.distance);
    await click('#debug-toggle');
    await click('[data-sea="2"]');
    await climb('q',1);
    await wait(()=>DeckDemo.sailing.roughness===1 && DeckDemo.sailing.speed<5);
    report.sailing.storm=await sailing();
    assert.equal(report.sailing.storm.sea,2);
    const ranges=await p.evaluate(async()=>{
      const state=DeckDemo.sailing, until=state.time+2.6;
      const spans={roll:[],pitch:[],heave:[]};
      while(state.time<until) {
        await new Promise(requestAnimationFrame);
        for(const k in spans) spans[k].push(state[k]);
      }
      return Object.fromEntries(Object.entries(spans).map(([k,a])=>[k,Math.max(...a)-Math.min(...a)]));
    });
    report.sailing.stormRanges=ranges;
    assert.ok(ranges.roll>.005 && ranges.pitch>.002 && ranges.heave>.5);

    await click('#strike');
    await wait(()=>DeckDemo.damage.breaches===1);
    report.damage.hit=await damage();
    assert.equal(report.damage.hit.breaches,1);
    assert.ok(report.damage.hit.repairCost>0 && report.damage.hit.speedFactor<1);
    await click('#ignite');
    await wait(h=>DeckDemo.damage.fires>0 && DeckDemo.damage.repairCost>h,report.damage.hit.repairCost);
    await key('Space');
    assert.ok(await p.evaluate(()=>DeckDemo.paused));
    const snapshot=()=>p.evaluate(()=>({
      sailing:DeckDemo.sailing,crew:DeckDemo.sim.crew,damage:{...DeckDemo.damage}
    }));
    const frozen=await snapshot();
    report.damage.burning=frozen.damage;
    assert.equal(await p.locator('#fires').textContent(),'1');
    assert.equal(await p.locator('#holes').textContent(),'1');
    const monitor=p.locator('#monitor-canvas');
    assert.ok(await monitor.isVisible());
    await key('m');
    assert.ok(await monitor.isHidden());
    await click('#monitor-toggle');
    assert.ok(await monitor.isVisible());
    const b=await monitor.boundingBox();
    // Logical coordinates inside the 450 x 164 overview, above the moving icons.
    for(const [x,y,title,deck] of [[243,44,/主甲板.*着火/,'0'],[243,81,/厨房.*破损/,'1'],[102,119,/货舱.*正常/,'2']]){
      const u=b.x+b.width*x/450,v=b.y+b.height*y/164;
      await p.mouse.move(u,v);
      const label=await monitor.getAttribute('title');
      assert.match(label,title);
      await p.mouse.click(u,v);
      assert.equal(await p.evaluate(()=>DeckDemo.mode),deck);
      report.monitor.push({label,deck});
    }
    await p.waitForTimeout(350);
    assert.deepEqual(await snapshot(),frozen,'navigation, damage or crew advanced during pause');
    report.paused=true;
    await key('Space');
    await wait(t=>DeckDemo.sailing.time>t,frozen.sailing.time);
    await click('#douse');
    report.damage.doused=await damage();
    assert.equal(report.damage.doused.fires,0);
    assert.equal(report.damage.doused.breaches,1);
    await click('#repair');
    report.damage.repaired=await damage();
    assert.deepEqual(report.damage.repaired,{cracks:0,patched:0,repairCost:0,danger:0,breaches:0,fires:0,speedFactor:1});
    await wait(()=>!document.querySelector('#hp') &&
      document.querySelector('#holes').textContent==='0' && document.querySelector('#fires').textContent==='0');
    assert.deepEqual(report.errors,[]);
    assert.deepEqual(report.network,[]);
    fs.writeFileSync(path.join(root,'artifacts','nemesis-browser.json'),JSON.stringify(report,null,2)+'\n');
    console.log('Nemesis browser checks passed',report);
  } catch (err) {
    console.error('Checks before failure',report);
    throw err;
  } finally {
    await browser.close();
  }
}
check().catch(e=>{console.error(e);process.exitCode=1});
