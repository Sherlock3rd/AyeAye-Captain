/* End-to-end exercise. Only actual controls and the public inspection
   surface are used. No time injection, free ammo, or edited ship health. */
const {chromium}=require('playwright');
const path=require('node:path'),fs=require('node:fs');
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const live=process.env.DUEL_URL;
const prefix=live?'live-':'duel-';
const address=new URL(live||pathToFileURL(path.join(root,'decks.html')).href);
address.searchParams.set('seed','35');
const home=address.href;
const file=name=>path.join(root,'artifacts',prefix+name);
fs.mkdirSync(path.join(root,'artifacts'),{recursive:true});
const desktop={width:1440,height:864},phone={width:390,height:844};
const launch={headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']};
if(process.env.CHROME_PATH||process.platform==='win32')launch.executablePath=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
(async()=>{
  const browser=await chromium.launch(launch);
  const ctx=await browser.newContext({viewport:desktop,hasTouch:true});
  if(!live)await ctx.setOffline(true);
  const report={source:live?'pages':'local',errors:[],network:[],sessions:[]};
  const page=await ctx.newPage();page.setDefaultTimeout(9000);
  page.on('pageerror',e=>report.errors.push(e.stack));
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});
  page.on('request',r=>{if(/^https?:/i.test(r.url())&&(!live||new URL(r.url()).origin!==new URL(home).origin))report.network.push(r.url())});
  const wait=(fn,value,timeout=44000)=>page.waitForFunction(fn,value,{timeout});
  const click=s=>page.locator(s).click(),tap=s=>page.locator(s).tap();
  const order=k=>click('[data-order="'+k+'"]'),key=k=>page.keyboard.press(k);
  const shot=name=>page.screenshot({path:file(name+'.png')});
  const elapse=async sec=>wait(t=>DeckDemo.sailing.time>=t,await page.evaluate(()=>DeckDemo.sailing.time)+sec);
  const speed=async value=>{
    await key('b');await click('[data-rate="'+value+'"]');await key('b');
    await wait(v=>DeckDemo.rate===v,value);
  };
  const reboot=async (size=desktop)=>{
    await page.setViewportSize(size);
    const response=await page.goto(home,{waitUntil:'load',timeout:65000});
    if(live)assert.equal(response.status(),200);
    await wait(()=>window.DeckDemo?.stats.triangles>0);
    assert.ok(await page.locator('#failure').isHidden());
  };
  const capture=async name=>{
    const s=await page.evaluate(()=>{
      const a=DeckDemo,d=a.duel,f=d.foe;
      return {phase:d.phase,result:d.result||(!d.active&&a.battleHistory.at(-1)?.result),tactic:d.tactic,time:d.elapsed,speed:a.sailing.speed,
        hull:a.damage.repairCost,water:a.flood.total,heading:a.steering.heading,crew:a.orders.stationed,
        enemy:f&&{breaches:f.breaches,water:f.flood.total,rig:f.rig,speed:f.speed},range:d.range,hits:d.hits,fired:d.fired,taken:d.taken,
        incoming:d.incoming,melee:d.melee,side:a.orders.side,spray:{...a.spray},triangles:a.stats.triangles,
        gear:a.fittings,shots:d.records,crewCount:a.sim.crew.length};
    });
    console.log(name,s.phase,s.result||s.tactic,s.time.toFixed(1),s.hits+'/'+s.fired);
    report.sessions.push({name,...s});await shot(name);return s;
  };
  const hittable=async selectors=>{
    const blocked=await page.evaluate(list=>list.filter(q=>{
      const b=document.querySelector(q);if(!b)return true;
      const r=b.getBoundingClientRect();
      return !r.width||!r.height||r.y<0||r.right>innerWidth+.1||r.left<0||r.bottom>innerHeight+.1||
        !b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    }),selectors);
    assert.deepEqual(blocked,[]);
  };
  const snapshots=()=>page.evaluate(()=>{
    const d=DeckDemo;
    return [d.sailing.time,d.duel.elapsed,d.duel.foe?.flood.total,d.duel.shots,d.duel.melee,d.steering.heading,
      d.damage.repairCost,d.flood.total,d.orders.loaded,d.sim.crew.map(c=>[c.x,c.y,c.z])];
  });
  const pauseCheck=async()=>{
    await key('Space');await wait(()=>DeckDemo.paused);
    const before=await snapshots();await page.waitForTimeout(380);
    assert.deepEqual(await snapshots(),before);
    await key('Space');await wait(()=>!DeckDemo.paused);
  };
  async function naval(){
    await reboot();await elapse(1.4);
    assert.equal(await page.evaluate(()=>DeckDemo.guns.length),8);
    await hittable(['#encounter','#pilot','#debug-toggle','#combat','#help']);
    assert.ok(await page.locator('#debug').isHidden());
    await click('#debug-toggle');await click('#debug-hide');
    assert.ok(await page.locator('#debug-toggle').isHidden());
    assert.ok(await page.locator('[data-wind="45"]').isHidden());
    await click('#help');await click('#restore-debug');await click('#debug-close');
    await key('b');await shot('console');await key('b');
    await elapse(1.6);const start=await capture('watch');
    assert.ok(start.spray.streaks>0&&start.spray.windLength<=9.1&&start.spray.trail>5&&start.spray.debris>0);
    await click('#encounter');await wait(()=>DeckDemo.duel.active);
    await elapse(.7);
    await hittable(['[data-order="engage"]','[data-order="evade"]','[data-order=ram]','#encounter','#pilot']);
    await capture('sighting');
    await order('engage');
    await wait(()=>DeckDemo.speech?.kind==='engage'&&DeckDemo.speech.id===6&&!DeckDemo.duel.tactic);
    await capture('signal');await pauseCheck();
    await wait(()=>DeckDemo.orders.battle&&DeckDemo.duel.tactic==='engage');
    await wait(()=>DeckDemo.duel.shots.some(q=>q.ours&&q.age/q.duration>.3));
    await capture('guns');
    await wait(()=>DeckDemo.duel.foe.warning);await capture('warning');
    await wait(()=>DeckDemo.duel.taken>0&&DeckDemo.damage.repairCost>0);await capture('hit');
    await speed(4);
    await wait(()=>!DeckDemo.duel.active,null,48000);await page.waitForTimeout(780);
    const win=await capture('win');
    assert.equal(win.result,'sunk');assert.ok(win.taken>0&&win.hits>0&&win.hits<win.fired);
    assert.ok(win.enemy.water>=.64);assert.equal(win.incoming%4,0);
    assert.ok(await page.locator('#duel-result').isHidden());
    await wait(()=>!DeckDemo.duel.active);
    assert.equal(await page.locator('#remove-duel').count(),0);
    assert.ok(!await page.getByText('敌舰已移除',{exact:false}).count());
    await key('b');await click('[data-spawn="duel"]');
    await wait(()=>DeckDemo.duel.active&&!DeckDemo.duel.result&&DeckDemo.duel.foe.breaches===0&&DeckDemo.duel.fired===0);
    assert.equal(await page.evaluate(()=>DeckDemo.damage.repairCost),0);
    await click('#encounter');await wait(()=>!document.body.hasAttribute('data-fleet'));
    await click('[data-view="1"]');await elapse(.8);await shot('middle');
    await click('#encounter');await wait(()=>document.body.hasAttribute('data-fleet'));
    assert.ok(await page.locator('#battle').isHidden());
    await key('b');await page.locator('#battle').waitFor({state:'visible'});
  }
  async function fireOrders(mobile){
    const hit=mobile?tap:click,url=new URL(home);
    url.searchParams.set('sandbox','1');url.searchParams.set('scene','battle');url.searchParams.set('drill','guns');
    await page.setViewportSize(mobile?phone:desktop);
    await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
    await wait(()=>window.DeckDemo&&document.getElementById('game-loading').hidden);
    await hittable(['#tactical-toggle','#engage-order','[data-order="ram"]']);
    await hit('#tactical-toggle');await hit('#combat');
    assert.equal(await page.locator('#tactical-toggle').getAttribute('data-fire'),'');
    assert.equal(await page.locator('#board,#boarding,[data-order=hold],[data-order=standDown]').count(),0);
    await hit('#tactical-close');await hit('#engage-order');
    assert.equal(await page.locator('#auto-fire').innerText(),'自由开火');
    await hit('#tactical-toggle');
    assert.equal(await page.locator('#auto-fire').innerText(),'听令开火');
    assert.equal(await page.locator('#tactical-toggle').getAttribute('aria-expanded'),'true');
    assert.ok(await page.locator('#engage-order').isHidden());
    await hittable(['#tactical-close','[data-order="chain"]','#salvo-trigger']);
    await hit('[data-order="chain"]');await hit('#tactical-close');
    await hittable(['#tactical-toggle','[data-order="chain"]','#salvo-trigger']);
    await wait(()=>DeckDemo.orders.ammo==='chain'&&+document.getElementById('load-port').getAttribute('aria-valuenow')>0);
    await shot(mobile?'phone-reload':'reload');
    await wait(()=>!document.getElementById('salvo-trigger').disabled);
    assert.equal(await page.evaluate(()=>DeckDemo.duel.fired),0);
    await hit('#salvo-trigger');
    await wait(()=>DeckDemo.duel.fired>0);
    await hit('#tactical-toggle');
    assert.ok(await page.evaluate(()=>DeckDemo.duel.auto&&!DeckDemo.duel.silent));
    assert.equal(await page.locator('#auto-fire').innerText(),'自由开火');
    await hittable(['#tactical-close','#engage-order','[data-order="ram"]']);
    await shot(mobile?'phone-free':'free');
    report.sessions.push({mobile,shots:await page.evaluate(()=>DeckDemo.duel.fired)});
  }
  async function risks(){
    await reboot();
    await speed(4);
    await click('#encounter');await order('evade');
    await wait(()=>!DeckDemo.duel.active);assert.equal((await capture('escaped')).result,'escape');
    assert.ok(await page.locator('#duel-result').isHidden());await reboot();await speed(4);
    await key('b');await click('[data-spawn="near"]');
    await wait(()=>DeckDemo.duel.result);assert.equal((await capture('lost-deck')).result,'overrun');
    await click('#leave');await reboot();
    await key('b');await click('[data-rate="4"]');await click('#reef-drill');
    await wait(()=>DeckDemo.navigation.avoiding);await wait(()=>DeckDemo.navigation.distance<43);
    await capture('detour');
    await wait(()=>DeckDemo.navigation.passed>0);
    await wait(()=>Math.abs(DeckWind.delta(DeckDemo.steering.heading,0))<.18);
    report.reef=await page.evaluate(()=>({passed:DeckDemo.navigation.passed,contacts:DeckDemo.navigation.contacts,
      heading:DeckDemo.steering.heading,rate:DeckDemo.steering.rate}));
    assert.equal(report.reef.contacts,0);await capture('clear');
    await order('anchor');await wait(()=>DeckDemo.sailing.anchored&&DeckDemo.sailing.speed===0);
    await elapse(13.5);
    const stopped=await capture('anchored');
    assert.equal(stopped.spray.streaks,0);assert.equal(stopped.spray.foam,0);assert.equal(stopped.spray.trail,0);
    await reboot(phone);await tap('#helm-toggle');await tap('#pilot');
    await wait(()=>DeckDemo.steering.engaged);
    await hittable(['[data-turn="1"]','#handover','[data-turn="-1"]']);
    await capture('phone-helm');
    await tap('#handover');await wait(()=>DeckDemo.steering.owner===7);
    await tap('#debug-toggle');await tap('#debug-hide');
    await tap('#help');await tap('#restore-debug');await tap('#debug-close');
    await hittable(['#encounter','#debug-toggle','#helm-toggle']);
  }
  async function equipment(){
    await reboot();
    assert.equal(await page.locator('#aboard').textContent(),'16 人');
    await click('#other-watch');await hittable(['[data-id="8"]','[data-id="15"]']);
    await click('#team [data-id="8"]');
    assert.equal(await page.evaluate(()=>DeckDemo.selection),8);
    await key('1');await key('l');await click('[data-actor="10"]');
    assert.match(await page.locator('#profile').textContent(),/瞄准 93/);
    await click('[data-topic="refit"]');await shot('journal');await key('l');
    await key('v');await elapse(1);
    await key('b');await click('#auto-rescue');await click('[data-break="main"]');
    await click('[data-break="rudder"]');await click('[data-rate="2"]');await key('b');
    await wait(()=>DeckDemo.sailing.speed<4.1);
    const broken=await capture('broken');
    assert.equal(broken.gear.main.hp,0);assert.equal(broken.gear.rudder.hp,0);
    assert.equal(broken.gear.fore.hp,100);assert.equal(broken.spray.streaks,8);
    await key('b');await click('#auto-rescue');await key('b');
    await wait(()=>DeckDemo.rescue.tasks.some(t=>t.kind==='refit'&&t.working));
    await capture('repairing');
    await click('#equipment button:visible >> nth=0');
    await wait(()=>DeckDemo.pose.follow);
    await shot('carpenter');await key('1');
    await wait(()=>DeckDemo.fittings.main.hp===100&&DeckDemo.fittings.rudder.hp===100);
    await wait(()=>DeckDemo.sailing.speed>6.9);
    assert.ok(await page.locator('#equipment').isHidden());
    const fixed=await capture('fixed');
    assert.ok(fixed.spray.streaks>broken.spray.streaks);
    assert.ok(fixed.spray.sprayHeight>broken.spray.sprayHeight);
    await key('b');await click('[data-sea="2"]');await key('b');
    await wait(()=>DeckDemo.sailing.roughness>.93&&DeckDemo.spray.windLength>12&&DeckDemo.spray.sprayHeight>7);
    const gale=await capture('storm');
    assert.ok(gale.spray.windLength>fixed.spray.windLength);
    assert.ok(gale.spray.sprayHeight>fixed.spray.sprayHeight);
    await reboot();await key('b');await click('[data-rate="2"]');await click('[data-spawn="practice"]');
    await order('engage');await order('chain');
    await wait(()=>DeckDemo.duel.foe.rig<100);await capture('chain');
    await key('b');await click('#shot-log summary');await wait(()=>document.querySelector('#ballistics').textContent.includes('瞄准'));
    await shot('record');await key('b');
    await order('fireball');await wait(()=>DeckDemo.duel.foe.fire>0);await capture('burn');
    await reboot(phone);await tap('#other-watch');await hittable(['#other-watch','[data-id="15"]']);
    await tap('#team [data-id="15"]');await wait(()=>DeckDemo.selection===15);await shot('mobile-second');
    await tap('#other-watch');await hittable(['#other-watch','[data-id="6"]']);
  }
  try{
    const group=process.argv[2];
    if(!group||group==='naval')await naval();
    if(!group||group==='controls')await fireOrders(false);
    if(!group||group==='touch')await fireOrders(true);
    if(!group||group==='risks')await risks();
    if(!group||group==='gear')await equipment();
    assert.deepEqual(report.errors,[]);assert.deepEqual(report.network,[]);
    console.log('Two-ship checks passed',report.source,report.sessions.length);
  }catch(e){
    await shot('failure').catch(()=>{});
    console.error(report.errors,await page.evaluate(()=>{const d=window.DeckDemo;
      return d&&[d.duel.phase,d.duel.result,d.duel.elapsed,d.duel.range,d.duel.melee,d.orders.phase,d.orders.pending,d.orders.loaded,d.sailing.speed,d.steering.heading,d.navigation.reason]}).catch(()=>null));
    throw e;
  }finally{
    fs.writeFileSync(file('browser'+(process.argv[2]?'-'+process.argv[2]:'')+'.json'),JSON.stringify(report,null,2)+'\n');
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
