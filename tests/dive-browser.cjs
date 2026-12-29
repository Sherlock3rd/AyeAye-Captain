/* Real chart selection, anchoring, input, independent time, cargo settlement,
   revisits and a touch-only emergency ascent. No network or audio required. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const prefix='artifacts/v053-dive-'+(process.env.GAME_URL?'online-':'');
fs.mkdirSync('artifacts',{recursive:true});
async function run(browser,touch){
 const p=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1440,height:900},hasTouch:touch});
 const errors=[],tag=touch?'reef-':'route-';
 p.setDefaultTimeout(12000);
 p.on('pageerror',err=>errors.push(err.message));
 p.on('console',e=>{if(e.type()==='error'&&/shader|webgl|three[.]/i.test(e.text()))errors.push(e.text());});
 const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
 url.searchParams.set('sandbox','1');url.searchParams.set('seed','327');
 if(touch)url.searchParams.set('dive','harvest');
 const screenshot=key=>p.screenshot({path:prefix+tag+key+'.png'});
 const go=seconds=>p.evaluate(dt=>DeckDemo.advance(dt),seconds);
 const press=selector=>touch?p.locator(selector).tap():p.locator(selector).click();
 const state=()=>p.evaluate(()=>{
  const d=DeckDemo,v=d.dive,s=v.state,j=d.journal.passage;
  return {phase:s.phase,site:j.siteHere()?.kind,anchored:d.sailing.anchored,sea:d.sailing.time,age:d.life.seconds,
   elapsed:s.elapsed,air:s.o2,area:s.area,paused:s.paused,active:v.active(),mate:s.crew?.name,captain:s.captain?.x,
   crew:s.crew?.found,found:s.captain?.found,hits:s.hits,burst:s.burst,emergency:s.emergency,order:s.order,
   loaded:v.scene.world?.ready,divers:v.scene.world?.crew.map(a=>a.id),ids:[s.captain?.id,s.crew?.id],bag:s.haul,items:s.nodes?.map(q=>q.id),report:s.report,
   bank:d.ports.state.gold,inventory:Object.fromEntries(['timber','pearl','jade','shrimp','ammo','ruby','kit','watch','ring','cargo'].map(id=>[id,d.cargo.count(id)])),
   salvage:j.state.salvage,serial:j.state.leg?.serial,target:d.journal.state.target?.id,contact:d.navigation.contacts};
 });
 const fit=async(width,height)=>{
  await p.setViewportSize({width,height});await p.waitForTimeout(140);
  const controls=['#dive-air','#dive-pack','#dive-stick','#dive-attack','#dive-burst','#dive-return'];
  const boxes=[];
  for(const id of controls){
   const rect=await p.locator(id).boundingBox();assert.ok(rect,id);
   const {x,y,width:w,height:h}=rect;
   assert.ok(x>=-1&&y>=-1&&x+w<=width+1&&y+h<=height+1,id+' outside '+width);
   for(const a of boxes)assert.ok(x+w<=a.x+1||x>=a.x+a.width-1||y+h<=a.y+1||y>=a.y+a.height-1,id+' overlaps '+a.id+' at '+width);
   boxes.push({id,...rect});
  }
  await screenshot('swim-'+width);
 };
 try{
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
  await p.waitForFunction(()=>window.DeckDemo,null,{timeout:120000});
  await p.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
  if(!touch){
   await p.evaluate(()=>{
    const d=DeckDemo;d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;d.routine.meeting.phase='done';
    d.routine.needs.forEach(n=>n.hunger=n.fatigue=0);d.social.state.enabled=false;
    d.advance(15);d.shore.go('board');d.advance(35);
    if(!d.ports.expeditions.accept('wreck-1')||!d.ports.expeditions.accept('harvest-1'))throw Error('missing dive commissions');
    d.portView.panel.close();d.shore.recall();d.advance(90);
   });
   await press('#map-open');await press('[data-route="wreck-1"]');
   await go(112);
  }
  await p.locator('#dive-launch').waitFor();
  const before=await state();
  assert.equal(before.contact,0);assert.equal(before.site,touch?'harvest':'wreck');
  assert.equal(before.anchored,touch);
  await screenshot('buoy');await press('#dive-launch');
  await go(3.4);await press('#dive-confirm');
  await go(.7);await screenshot('submerge');await go(3.4);
  const first=await state();
  assert.ok(first.anchored&&first.loaded&&first.mate);
  assert.deepEqual(first.divers,first.ids);
  assert.equal(await p.locator('#dive-hud .dive-pixel').count(),6);
  assert.equal(first.phase,'swim');assert.equal(first.items.length,touch?34:24);
  assert.equal(first.order,'follow');assert.ok(first.air<=55&&first.air>45);
  assert.ok(!await p.locator('#bottom-nav').isVisible()&&!await p.locator('#battle').isVisible());
  await screenshot('start');
  await press('#dive-pause');const pause=await state();await go(28);
  assert.ok(pause.paused);assert.equal((await state()).air,pause.air);
  await press('#dive-resume');
  if(touch){
   const xy=await p.evaluate(()=>{
    const d=DeckDemo.dive,q=d.state.nodes[0],c=d.scene.camera;
    return [(q.x-c.x)*c.scale,(q.y-c.y)*c.scale];
   });
   await p.touchscreen.tap(...xy);await go(.1);
   assert.equal((await state()).order,'follow');assert.equal((await state()).bag.length,0);
   for(const [width,height]of [[320,568],[844,390],[390,844]])await fit(width,height);
   const pad=await p.locator('#dive-stick').boundingBox(),touchPad=await p.context().newCDPSession(p);
   const x=pad.x+pad.width*.5,y=pad.y+pad.height*.5;
   for(const [type,dy] of [['touchStart',0],['touchMove',35]]){
    await touchPad.send('Input.dispatchTouchEvent',{type,touchPoints:[{x,y:y+dy,id:1}]});
   }
   await go(.84);
   await touchPad.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await go(1.44);
  }else{
   await p.keyboard.press('e');await go(.2);
   const ordered=await state();assert.equal(ordered.order,'collect');
   await p.keyboard.press('q');await go(.1);assert.equal((await state()).order,'follow');
   assert.equal(await p.locator('[data-room],#dive-collect').count(),0);
   await p.evaluate(require('./dive-actions.cjs'),{seconds:25,aim:{id:6}});
   assert.equal((await state()).area,'sea');await screenshot('captain');
  }
  const haul=await state();
  if(touch)assert.ok(haul.bag.some(n=>n.id===0));
  else assert.ok(haul.bag.some(n=>n.key==='watch'));
  assert.equal(haul.sea,first.sea);assert.equal(haul.age,first.age);
  assert.deepEqual(haul.inventory,first.inventory);assert.equal(haul.bank,first.bank);
  assert.equal(haul.bag.length,new Set(haul.bag.map(q=>q.id)).size);
  if(touch){
   await press('#dive-burst');assert.equal((await state()).burst,1);
   await go(67);
  }else{
   const outside=await state();
   await p.keyboard.down('d');await go(.76);await p.keyboard.press('Space');await go(.45);await p.keyboard.up('d');
   const moved=await state();assert.equal(moved.burst,1);assert.ok(moved.captain>outside.captain+112);
   await p.keyboard.down('s');await go(2.1);await p.keyboard.up('s');await screenshot('wreck');
   await p.keyboard.press('r');await go(.58);assert.equal((await state()).phase,'return');
   const left=await p.evaluate(()=>{const s=DeckDemo.dive.state;return s.ascent-s.clockPhase});
   await go(left+1.58);
   const climb=await state();
   assert.equal(climb.phase,'climb');assert.equal(climb.report,null);
   assert.deepEqual(climb.inventory,first.inventory);assert.ok(!await p.locator('#dive-summary').isVisible());
   assert.ok(await p.evaluate(()=>{const d=DeckDemo;return d.world.root.getObjectByName('Starboard boarding ladder').visible&&DeckDive.ladder(d.dive.state,1).rise>DeckDive.ladder(d.dive.state,0).rise;}));
   await screenshot('ladder');await go(2.1);await screenshot('boarding');await go(3.5);
  }
  const done=await state();
  assert.equal(done.phase,'summary');assert.equal(done.emergency,touch);
  assert.equal(done.sea,first.sea);
  // The depletion frame advances elapsed time by a complete physics tick.
  // The actual breath spent in that tick is capped at the remaining supply.
  assert.ok(done.elapsed<=55+1/60);
  if(touch)assert.equal(done.air,0);
  assert.equal(done.report.lost,touch?done.found+done.crew:0);
  assert.equal(done.report.stored.length,done.bag.length);
  if(touch)assert.ok(done.report.lost>=1&&done.bag.length===0);
  else assert.ok(done.report.stored.length);
  const bag=done.report.stored;
  for(const key of new Set(bag.map(q=>q.key))){
   const diff=key==='gold'?done.bank-first.bank:done.inventory[key]-first.inventory[key];
   assert.equal(diff,bag.filter(q=>q.key===key).reduce((a,b)=>a+b.n,0),key);
  }
  await screenshot('result');await go(4);assert.deepEqual((await state()).inventory,done.inventory);
  await press('#dive-finish');await go(.1);
  assert.ok(!await p.locator('#dive-layer').isVisible());
  assert.ok(await p.locator('#bottom-nav').isVisible());
  assert.equal((await state()).serial,before.serial);
  if(touch){
   assert.ok(await p.evaluate(()=>DeckDemo.rescue.tasks[6].injured));
   assert.ok(await p.locator('#dive-launch').isDisabled());
   await go(40);assert.ok(await p.evaluate(()=>!DeckDemo.rescue.tasks[6].injured));
  }
  await press('#dive-launch');await press('#dive-confirm');await go(2.3);const again=await state();
  assert.equal(again.phase,'swim');assert.equal(again.items.length,first.items.length-bag.length);
  assert.ok(bag.every(q=>!again.items.includes(q.id)));
  await press('#dive-return');await go(12.5);await press('#dive-finish');
  assert.deepEqual((await state()).inventory,done.inventory);
  if(!touch){
   await press('#map-open');await press('[data-route="harvest-1"]');
   await go(20);const sail=await state();assert.equal(sail.target,'harvest-1');
   assert.equal(sail.serial,before.serial);assert.equal(sail.anchored,false);
  }
  assert.deepEqual(errors,[]);
  console.log({site:done.site,mate:done.mate,haul:done.report.haul,emergency:done.emergency,hits:done.hits,elapsed:+done.elapsed.toFixed(2),lost:done.report.lost});
 }catch(e){await screenshot('failure');console.error(errors,await state().catch(()=>null));throw e;}
 finally{await p.close();}
}
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{await run(b,false);await run(b,true)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
