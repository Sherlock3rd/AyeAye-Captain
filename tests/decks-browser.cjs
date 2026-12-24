const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

async function check() {
  const root = path.resolve(__dirname, '..');
  fs.mkdirSync(path.join(root,'artifacts'),{recursive:true});
  const launch = {
    executablePath: process.env.CHROME_PATH || (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),
    headless: true,
    args: ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']
  };
  const browser = await chromium.launch(launch);
  const report = {errors:[], network:[], views:[]};
  try {
    const desktop = {width:1440,height:900};
    const page = await browser.newPage({viewport:desktop,hasTouch:true});
    await page.context().setOffline(true);
    page.on('pageerror',e=>report.errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error') report.errors.push(m.text())});
    page.on('request',r=>{if(/^(https?|wss?):/i.test(r.url())) report.network.push(r.url())});
    page.on('websocket',s=>report.network.push(s.url()));
    const press = id=>page.locator('#'+id).click();
    const pose = ()=>page.evaluate(()=>DeckDemo.pose);
    const sailor = ()=>page.evaluate(()=>DeckDemo.sim.crew[0]);
    const view = async (mode,touch=false)=>{
      const button = page.locator('[data-view="'+mode+'"]');
      if(touch) await button.tap(); else await button.click();
      await page.waitForFunction(m=>DeckDemo.mode===m,mode);
      assert.equal(await button.getAttribute('aria-pressed'),'true');
    };
    await page.goto(pathToFileURL(path.join(root,'decks.html')).href);
    assert.ok(await page.locator('#failure').isHidden(),'WebGL context creation failed');
    await page.waitForFunction(()=>window.DeckDemo?.stats.triangles>0);
    report.crew = await page.evaluate(()=>DeckDemo.sim.crew.map(c=>c.name));
    assert.equal(report.crew.length,16);
    assert.equal(report.crew[7],'岑舟');
    assert.equal(report.crew[6],'船长');
    assert.deepEqual(await page.locator('#team button[data-id]').allTextContents(),report.crew);
    assert.equal(await page.evaluate(()=>DeckDemo.mode),'ship');

    await press('pause');
    assert.equal(await page.evaluate(()=>DeckDemo.paused),true);
    const frozen = await sailor(), initial = await pose();
    const {width:w,height:h}=desktop;
    await page.mouse.move(w*.5,h*.5);
    await page.mouse.down();
    await page.mouse.move(w*.61,h*.57,{steps:6});
    await page.mouse.up();
    await page.waitForFunction(p=>DeckDemo.pose.yaw!==p.yaw && DeckDemo.pose.tilt!==p.tilt,initial);
    await page.mouse.wheel(0,-125);
    await page.waitForFunction(z=>DeckDemo.pose.zoom>z,initial.zoom);
    await press('fit');
    const reset = await pose();
    for(const key of ['yaw','tilt','zoom']) assert.equal(reset[key],initial[key]);
    report.camera = {orbit:true, wheel:true, reset:true};

    await view('cut');
    report.views.push('cut');
    await page.waitForTimeout(1000);
    await page.waitForFunction(()=>DeckDemo.pose.spread>10);
    assert.deepEqual(await sailor(),frozen,'paused crew moved');
    // Click actual 3D crew positions, selecting a different sailor before the navigator.
    for(const id of [5,0]) {
      const p=await page.evaluate(i=>DeckDemo.project(DeckDemo.sim.crew[i]),id);
      await page.mouse.click(p.x,p.y);
      assert.equal(await page.evaluate(()=>DeckDemo.selection),id);
    }
    // Stay clear of both a passing sailor and their reserved stopping point.
    const target = await page.evaluate(()=>{
      const d=DeckDemo;
      for(const x of [265,314,236,336,280]) {
        const point={x,y:278,z:5}, screen=d.project(point);
        const clear=d.sim.crew.every(c=>{
          const p=d.project(c), end=c.path.at(-1)||c;
          return Math.hypot(screen.x-p.x,screen.y-p.y)>Math.max(22,d.pose.scale*24)
            && (end.deck!==2 || Math.abs(end.x-point.x)>19);
        });
        if(clear) return {point,screen};
      }
    });
    assert.ok(target,'no free place to click in the hold');
    await page.mouse.click(target.screen.x,target.screen.y);
    const order = await sailor();
    assert.ok(order.ordered && order.moving);
    const end = order.path.at(-1);
    assert.equal(end.deck,2);
    assert.ok(Math.abs(end.x-target.point.x)<=2 && Math.abs(end.z-target.point.z)<=2);
    assert.deepEqual(order.path.filter((p,i,a)=>p.y!==(a[i-1]||order).y).map(p=>p.deck),[1,2]);
    report.route = order.path;
    await press('pause');
    // Observe both crossings in the real frame loop, without calling sim.update directly.
    report.stairs = [];
    for(const floor of [198,238]) {
      const crossing = await page.waitForFunction(y=>{
        const c=DeckDemo.sim.crew[0];
        return c.climbing && c.y>y && c.y<y+40 && {x:c.x,y:c.y,z:c.z};
      },floor,{timeout:60000});
      report.stairs.push(await crossing.jsonValue());
      await crossing.dispose();
    }
    await page.waitForFunction(()=>!DeckDemo.sim.crew[0].moving,null,{timeout:60000});
    const arrived = await sailor();
    assert.ok(arrived.ordered);
    for(const axis of ['x','y','z','deck']) assert.equal(arrived[axis],end[axis]);
    assert.match(await page.locator('#state').textContent(),/底舱.*待命/);
    await press('follow');
    assert.ok((await pose()).follow);
    await page.waitForFunction(()=>DeckDemo.mode==='2');
    await press('release');
    assert.equal((await sailor()).ordered,false);
    await page.waitForFunction(()=>DeckDemo.mode==='1' && DeckDemo.pose.follow,null,{timeout:60000});
    await page.waitForFunction(()=>{
      const d=DeckDemo,c=d.sim.crew[0],p=d.project(c);
      return d.mode==='0' && d.pose.follow && !c.moving && c.deck===0 &&
        Math.abs(p.x-innerWidth*.5)<innerWidth*.18 && Math.abs(p.y-innerHeight*.5)<innerHeight*.2;
    },null,{timeout:60000});
    assert.ok(await page.locator('#release').isHidden());
    report.camera.followAcrossDecks=true;
    await press('pause');
    await press('fit');
    await view('section');
    await page.waitForTimeout(1000);
    assert.ok((await pose()).spread<.5);
    const middle=await page.evaluate(()=>{
      const d=DeckDemo;
      const choices=Array.from({length:26},(_,i)=>d.project({x:160+i*12,y:238,z:0}));
      return choices.find(p=>d.sim.crew.every(c=>{
        const t=d.project(c);
        return Math.abs(p.x-t.x)>Math.max(13,d.pose.scale*10)||Math.abs(p.y-t.y)>d.pose.scale*26+13;
      }));
    });
    assert.ok(middle,'section should have a free location after doubling the watch');
    await page.mouse.click(middle.x,middle.y);
    const sectionOrder=await sailor();
    assert.ok(sectionOrder.ordered);
    assert.equal(sectionOrder.path.at(-1).deck,1);
    report.views.push('section');
    await press('release');
    for(const mode of ['0','1','2','ship']) {
      await view(mode);
      await page.waitForFunction(()=>DeckDemo.pose.spread<.5);
      assert.ok(!(await pose()).follow);
      report.views.push(mode);
    }
    await page.setViewportSize({width:390,height:844});
    await view('cut',true);
    await page.locator('#team button[data-id="3"]').tap();
    assert.equal(await page.evaluate(()=>DeckDemo.selection),3);
    await view('1',true);
    await press('help');
    assert.ok(await page.locator('#manual').isVisible());
    await page.locator('#manual form button').tap();
    await page.waitForFunction(()=>!document.getElementById('manual').open);
    report.mobile = await page.evaluate(()=>{
      const blocked = [...document.querySelectorAll('button')].filter(b=>{
        const r=b.getBoundingClientRect();
        return r.width && (r.x<0 || r.y<0 || r.right>innerWidth || r.bottom>innerHeight ||
          !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
      }).map(b=>b.id||b.textContent);
      return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,blocked};
    });
    assert.ok(report.mobile.scrollWidth<=report.mobile.width);
    assert.deepEqual(report.mobile.blocked,[]);
    assert.deepEqual(report.network,[]);
    assert.deepEqual(report.errors,[]);
    fs.writeFileSync(path.join(root,'artifacts','decks-browser.json'),JSON.stringify(report,null,2)+'\n');
    console.log('Decks 3C browser checks passed',report);
  } catch (error) {
    console.error('Checks before failure:',report);
    throw error;
  } finally {
    await browser.close();
  }
}
check().catch(e=>{console.error(e);process.exitCode=1});
