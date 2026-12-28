/* Real first commission from an old departure save. The crew-only run uses
 * a touch-sized layout. The other run also lands a fish at the rail. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
fs.mkdirSync('artifacts',{recursive:true});
const base=new URL(process.env.GAME_URL||require('node:url').pathToFileURL(path.resolve('decks.html')));
base.searchParams.set('seed','35');
const fixture=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/fte-departure.json'),'utf8'));
fixture.data.ports.missions=fixture.data.ports.missions.filter(m=>m.id==='fish');
async function run(b,width,crewOnly){
 const p=await b.newPage({viewport:{width,height:crewOnly?844:900}}),errors=[];
 const prefix='artifacts/v052-fish-'+(process.env.GAME_URL?'online-':'')+width+'-';
 const action=q=>p.locator(q).click({timeout:10000}),shot=t=>p.screenshot({path:prefix+t+'.png'});
 const tick=n=>p.evaluate(n=>DeckDemo.advance(n),n);
 const wait=async(fn,seconds=60,step=1)=>{
  for(let i=0;i<=seconds;i+=step){if(await p.evaluate(fn))return;await tick(step);}
  await shot('timeout');throw Error(fn.toString());
 };
 const goal=()=>p.evaluate(()=>DeckDemo.ports.state.mission);
 const target=async selector=>{await p.locator(selector+'.fte-target').waitFor({timeout:7000});await action(selector)};
 const pos=()=>p.evaluate(()=>[DeckDemo.sailing.north,DeckDemo.sailing.east]);
 p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.addInitScript(q=>localStorage.setItem('ayeaye-departure-v1',JSON.stringify(q)),fixture);
  await p.goto(base.href,{waitUntil:'domcontentloaded',timeout:150000});await p.waitForFunction(()=>window.DeckDemo);
  await p.locator('#game-loading').waitFor({state:'hidden'});
  assert.ok(await p.evaluate(()=>DeckDemo.shore.state.readyToSail&&DeckDemo.sim.crew.every(c=>!c.portAway)));
  await action('#shore-recall');await wait(()=>DeckDemo.ports.state.phase==='awaiting',40,2);
  await target('#harbor-badge');await target('[data-route="fishing"]');
  await wait(()=>!!document.querySelector('#fte-briefing[data-fish=anchor][open]'),750,24);
  assert.equal(await p.evaluate(()=>DeckDemo.navigation.contacts),0);
  await shot('arrival');await action('#fte-briefing-next');await tick(3);
  const before=await pos();await tick(5);const after=await pos();
  const drift=Math.hypot(before[0]-after[0],before[1]-after[1]);assert.ok(drift>8);
  assert.equal((await goal()).caught,0);
  if(!await p.locator('[data-order="anchor"]').isVisible())await target('#helm-toggle');
  await shot('drop');await target('[data-order="anchor"]');await tick(.75);
  assert.equal(await p.evaluate(()=>DeckDemo.sailing.anchored),true);
  await wait(()=>!!document.querySelector('#fte-briefing[data-fish=invite][open]'),8,.25);
  await shot('invite');await action('#fte-briefing-next');await tick(1.5);
  const held=await pos();await tick(.25);assert.deepEqual(await pos(),held);
  await shot('fish');assert.ok(await p.locator('#fish-watch progress').isVisible());
  if(!crewOnly){
   await target('#captain-fish');await wait(()=>DeckDemo.life.fish?.phase==='bite',40,.25);
   await shot('bite');await target('#reel-fish');
   const box=await p.locator('#reel-fish').boundingBox();await p.mouse.move(box.x+box.width/2,box.y+box.height/2);
   let prev=false;
   for(let i=0;i<100;i++){
    const f=await p.evaluate(()=>DeckDemo.life.fish);if(!f||f.done)break;
    const next=f.tension<.35?true:f.tension>.62?false:prev;
    if(next!==prev){if(next)await p.mouse.down();else await p.mouse.up();prev=next;}
    await tick(.2);
   }
   await p.mouse.up();await shot('landed');assert.equal(await p.evaluate(()=>DeckDemo.life.fish?.phase),'landed');await action('#quit-fish');
  }else await tick(10);
  await shot('progress');
  await wait(()=>!!document.querySelector('#fte-briefing[data-fish=deliver][open]'),120,2);
  const m=await goal();assert.equal(m.caught,3);assert.equal(m.crewCaught+(m.captainCaught||0),3);
  assert.ok(m.crewCaught>=2);if(crewOnly)assert.equal(m.crewCaught,3);
  await shot('completed');await action('#fte-briefing-next');await tick(.2);
  await target('#map-open');await shot('chart');await target('#passage-choices [data-route="gate"]');
  const enemy=()=>p.evaluate(()=>{
   const d=DeckDemo,ships=d.voyage.ships.filter(s=>s.guard);if(ships.length!==1)return null;
   const s=ships[0];
   return {status:s.status,behavior:s.behavior,distance:DeckWorld.dist(s,d.sailing),radius:s.alertRadius,
    speed:s.speed,moved:Math.hypot(s.north-s.spawnNorth,s.east-s.spawnEast),alert:s.warned,shots:d.duel.incoming};
  });
  let watched=false,intercept=false;
  for(let i=0;i<145;i++){
   await tick(4);const q=await enemy();assert.ok(q);
   if(q.behavior==='waiting'){assert.ok(q.distance>=q.radius-2&&!q.speed&&!q.moved&&!q.alert);watched=true;}
   if(q.behavior==='intercept'&&q.moved>10)intercept=true;
   if(q.status==='engaged')break;
  }
  assert.ok(watched&&intercept);assert.equal((await enemy()).status,'engaged');
  await wait(()=>DeckDemo.duel.incoming>0,40,1);await shot('battle');
  console.log({width,drift,crew:m.crewCaught,captain:m.captainCaught||0,volley:(await enemy()).shots});
  if(!crewOnly)await deliver(p,tick,wait,action,shot);
  assert.deepEqual(errors,[]);
 }finally{await p.close();}
}
async function deliver(p,tick,wait,action,snap){
 if(!await p.locator('[data-order="evade"]').isVisible())await action('#helm-toggle');
 if(!await p.locator('[data-order="evade"]').isVisible())await action('#combat');
 await action('[data-order="evade"]');await tick(2);
 await wait(()=>!DeckDemo.duel.active,180,3);

 const crossing=async(id)=>{

  for(let i=0;i<165;i++){
   const q=await p.evaluate(()=>{const d=DeckDemo;return [d.journal.passage.state.stage,d.journal.state.target?.id,d.sailing.speed,d.kraken.state.phase,d.ports.canDock(),d.ports.state.docked,d.ports.state.phase,d.navigation.contacts,d.life.stock.food,d.life.stock.water]});
   assert.equal(q[7],0);
   if(q[3]!=='idle'){
    for(let j=0;j<145;j++){
      const k=await p.evaluate(()=>{const k=DeckDemo.kraken.state;if(k.phase==='lost')throw Error('lost');if(k.phase!=='fight')return k.phase==='idle'?-1:0;const a=k.attackers.find(id=>k.arms[id].swing.kind==='pierce')??(k.alive===1?k.attackers[0]:null);return a!=null&&a!==k.selected?a+1:0});
      if(k===-1)break;
      if(k)await p.keyboard.press(String(k));await tick(.5);
    }
    continue;
   }
   if(id===4&&q[4]){await snap('port-approach');await action('#harbor-badge');await tick(3);continue;}
   if(id===4?q[5]==='b':q[0]===id&&!q[1])return;
   await tick(q[0]===2?5:12);
  }
  await snap('stuck');throw Error('blocked before '+id);
 };
 await crossing(2);await snap('gate');
 for(const [i,id] of [[3,'trade'],[4,'b']]){
   await action('#map-open');await snap('route-'+i);await action('#passage-choices [data-route="'+id+'"]');await crossing(i);
 }
 await tick(5);await snap('ironbay');
 await action('#shore-places summary');await action('#shore-go-board');await tick(36);await snap('commissioner');
 await action('#port-choice-deliver');await snap('reward');
 const gold=await p.evaluate(()=>DeckDemo.ports.state.gold);await action('#port-deliver');await tick(.1);
 assert.deepEqual(await p.evaluate(()=>[DeckDemo.ports.state.gold,DeckDemo.ports.state.completed.at(-1).id,DeckDemo.ports.state.missions.length]),[gold+180,'fish',0]);
 console.log('Delivered to Iron Bay for 180 gold');

}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{await run(b,1440,false);await run(b,390,true)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
