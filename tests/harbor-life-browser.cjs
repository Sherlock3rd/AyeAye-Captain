const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
(async()=>{
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1}),errors=[],report={checks:[],screens:[]};page.on('pageerror',e=>errors.push(e.message));
const advance=n=>page.evaluate(n=>DeckDemo.advance(n),n),shot=async name=>{const file='artifacts/v029-'+name+'.png';await page.screenshot({path:file});report.screens.push(file);};
const clickPlace=async id=>{await page.locator('#shore-places summary').click();await page.locator('#shore-go-'+id).click();await advance(24);};
try{
await page.goto(process.env.HARBOR_URL||require('node:url').pathToFileURL(path.resolve('decks.html')).href);await page.waitForFunction(()=>window.DeckDemo);await page.waitForTimeout(300);
await page.evaluate(()=>{DeckDemo.voyage.chance=0;DeckDemo.life.scale=0;DeckDemo.routine.illnessChance=DeckDemo.routine.fallChance=0;});
const start=await page.evaluate(()=>({time:DeckDemo.sailing.time,phase:DeckDemo.sailing.phase.slice(),north:DeckDemo.sailing.north,east:DeckDemo.sailing.east}));
await advance(60);const now=await page.evaluate(()=>({time:DeckDemo.sailing.time,phase:DeckDemo.sailing.phase.slice(),north:DeckDemo.sailing.north,east:DeckDemo.sailing.east}));
assert.ok(now.time>start.time+59);assert.notDeepEqual(now.phase,start.phase);assert.equal(now.north,start.north);assert.equal(now.east,start.east);
assert.ok(await page.evaluate(()=>{const d=DeckDemo;return d.sim.crew[7].portAway&&d.steering.owner===null&&[1,3,4].every(id=>!d.sim.crew[id].portAway)&&new Set(d.shore.state.actors.filter(a=>a.moving).map(a=>Math.round(a.heading))).size>=3}));
assert.ok(await page.evaluate(()=>document.querySelector('#stage').width>=innerWidth));
assert.equal(await page.locator('#shore-higher,#shore-lower,#shore-near,#shore-far,#shore-pause,#shore-roster-toggle,.shore-label').count(),0);
assert.ok(await page.evaluate(()=>DeckDemo.islandsView.buildings.every(b=>b.roof.visible&&!b.open)));
report.checks.push('停靠海浪持续、船位不漂移；独立步态朝向、舵手休岸及三名留守；原生画布；精简 UI');await shot('harbor');
await clickPlace('market');assert.ok(await page.locator('#port-panel').isVisible());const water=await page.evaluate(()=>DeckDemo.life.stock.water);await page.locator('#buy-water-1').click();assert.equal(await page.evaluate(()=>DeckDemo.life.stock.water),water+1);await page.locator('#port-close').click();
await page.locator('#shore-places summary').click();await page.locator('#shore-talk-102').click();assert.ok(!await page.locator('#shore-dialogue').isVisible());await advance(24);assert.ok(await page.locator('#shore-dialogue').isVisible());assert.match(await page.locator('#shore-talk-title').textContent(),/酒馆老板/);await shot('dialogue');await page.locator('#shore-talk-service').click();assert.ok(await page.locator('#port-panel').isVisible());await page.locator('#port-close').click();
report.checks.push('实际点击地点后船长步行交易；船长走到岛民身边交谈并办理对应事务');
await page.mouse.move(720,350);await page.mouse.wheel(0,-600);await page.mouse.wheel(0,-600);await page.mouse.wheel(0,-600);await page.mouse.wheel(0,-600);await page.waitForTimeout(700);
assert.ok(await page.evaluate(()=>DeckDemo.shoreView.orbit.zoom>2));
await page.evaluate(()=>{const o=DeckDemo.shoreView.orbit;Object.assign(o,{panX:-150,panZ:-70,zoom:4.5,tilt:.95});});await page.waitForTimeout(700);
const roof=await page.evaluate(()=>{const b=DeckDemo.islandsView.buildings.find(b=>b.port==='a'&&b.id==='crew');const p=b.house.localToWorld(new THREE.Vector3(0,b.h+22,0)).project(DeckDemo.camera);return {x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2};});
await page.mouse.click(roof.x,roof.y);assert.ok(await page.evaluate(()=>DeckDemo.islandsView.buildings.find(b=>b.port==='a'&&b.id==='crew').open));await shot('interior');
await page.mouse.wheel(0,180);await page.waitForTimeout(300);assert.ok(await page.evaluate(()=>DeckDemo.islandsView.buildings.find(b=>b.port==='a'&&b.id==='crew').open));
await page.evaluate(()=>DeckDemo.shoreView.magnify(.01));await page.waitForTimeout(400);assert.ok(await page.evaluate(()=>DeckDemo.islandsView.buildings.every(b=>b.port!=='a'||b.roof.visible)));
await page.evaluate(()=>{DeckDemo.life.seconds=0;DeckDemo.advance(.05)});await page.locator('#shore-camera').click();await page.evaluate(()=>DeckDemo.shoreView.magnify(1.5));await page.waitForTimeout(500);
assert.ok(await page.evaluate(()=>DeckDemo.islandsView.lamps.every(l=>l.bulb.material.emissiveIntensity>0&&l.pool.visible)));await shot('night');
report.checks.push('实点屋顶查看酒馆桌椅吧台床铺；中间缩放保留，最远层复原；独立夜灯及地面光晕');
for(const size of [{width:390,height:844},{width:320,height:568},{width:844,height:390}]){
await page.setViewportSize(size);await page.waitForTimeout(300);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const r=await page.locator('#shore-toolbar').boundingBox();assert.ok(r.x>=0&&r.x+r.width<=size.width+1&&r.y+r.height<=size.height+1);await page.locator('#shore-places summary').click();assert.ok(await page.locator('#shore-go-market').isVisible());await shot('layout-'+size.width);await page.locator('#shore-places summary').click();
}
await page.setViewportSize({width:1440,height:900});await page.evaluate(()=>{DeckDemo.life.seconds=12*3600;DeckDemo.advance(.05)});await page.locator('#shore-camera').click();await page.waitForTimeout(600);
const modelIds=await page.evaluate(()=>DeckDemo.islandsView.entries.map(e=>e.g.uuid));await page.locator('#shore-recall').click();await advance(80);
assert.ok(await page.evaluate(()=>DeckDemo.sim.crew.every(c=>!c.portAway)));assert.equal(await page.evaluate(()=>DeckDemo.ports.state.phase),'awaiting');
// Observe every rendered frame of the departure blend, including its end.
const samples=await page.evaluate(()=>new Promise(resolve=>{const rows=[];function read(){const c=DeckDemo.camera;rows.push({p:c.position.toArray(),q:c.quaternion.toArray(),span:c.right,transition:DeckDemo.shoreView.transitioning});if(rows.length<85||(DeckDemo.shoreView.transitioning&&rows.length<400))requestAnimationFrame(read);else resolve(rows);}requestAnimationFrame(read);}));
let maxJump=0;for(let i=1;i<samples.length;i++){assert.ok([...samples[i].p,...samples[i].q,samples[i].span].every(Number.isFinite));maxJump=Math.max(maxJump,Math.hypot(...samples[i].p.map((v,k)=>v-samples[i-1].p[k])));}
assert.ok(maxJump<500,'no camera snap: '+maxJump);assert.equal(samples.at(-1).transition,false);report.departureMaxFrameMovement=maxJump;await shot('departed');
const held=await page.evaluate(()=>[DeckDemo.sailing.north,DeckDemo.sailing.east,DeckDemo.sailing.sail]);await advance(20);assert.deepEqual(await page.evaluate(()=>[DeckDemo.sailing.north,DeckDemo.sailing.east,DeckDemo.sailing.sail]),held);assert.equal(await page.evaluate(()=>DeckDemo.spawnEnemy()),false);
await page.evaluate(()=>{DeckDemo.journal.select(DeckWorld.targets.fish);DeckDemo.advance(.1);Object.assign(DeckDemo.sailing,{north:-8000,east:-8000,speed:0,sail:0,targetSail:0});});assert.ok(await page.evaluate(()=>!!DeckDemo.spawnEnemy()));
const gate=await page.evaluate(()=>{const d=DeckDemo;d.journal.cancel();Object.assign(d.sailing,{north:100,east:0,speed:0});const old=d.duel.active;d.duel.active=true;const rejected=!d.ports.canDock()&&!d.ports.dock();d.duel.active=old;return rejected;});assert.ok(gate);
await page.evaluate(()=>{DeckDemo.voyage.ships.forEach(s=>s.status='resolved');Object.assign(DeckDemo.sailing,{north:7200,east:4000,speed:0,sail:0,targetSail:0});DeckDemo.ports.dock();});
for(let i=0;i<90;i++){if(await page.evaluate(()=>DeckDemo.ports.state.docked==='b'))break;await advance(2);}
assert.equal(await page.evaluate(()=>DeckDemo.ports.state.docked),'b');await advance(35);await page.waitForTimeout(2800);
assert.deepEqual(await page.evaluate(()=>DeckDemo.islandsView.entries.map(e=>e.g.uuid)),modelIds);assert.equal(await page.evaluate(()=>DeckDemo.spawnEnemy()),false);await shot('ironbay');
report.checks.push('三种窄屏无溢出；真实召回收锚待命；离港逐帧无突跳；交战禁止靠泊；两港禁刷敌船且世界模型不更换');
assert.deepEqual(errors,[]);report.ok=true;
}finally{report.errors=errors;fs.writeFileSync('artifacts/v029-browser.json',JSON.stringify(report,null,2));await browser.close();}
console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1});