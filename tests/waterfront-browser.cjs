/* Project the actual working surfaces into the live camera and click them.
   No HUD button or service callback is used to enter a shop. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const base=process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')).href;
const out=process.env.OUT||'artifacts/waterfront';
fs.mkdirSync(out,{recursive:true});
function inspect(){
 const d=DeckDemo,p=d.ports.market(),entry=d.islandsView.entries.find(e=>e.island.id===p.id);
 const water=entry.waterfront;
 const locate=(model,x,y,z)=>{
  const point=model.localToWorld(new THREE.Vector3(x,y,z)).project(d.camera);
  const u=(point.x+1)*innerWidth/2,v=(1-point.y)*innerHeight/2;
  return {x:Math.round(u),y:Math.round(v),hit:document.elementFromPoint(u,v)?.id};
 };
 return {id:p.id,trade:d.ports.canTrade(),shipyard:d.ports.shipyard()?.id,contracts:d.ports.expeditions.here(),
  scene:d.mode,hidden:!entry.g.visible||!water.g.visible,triangles:d.stats.triangles,draws:d.stats.calls,
  boats:water.boats.map(m=>locate(m,-10,65,0)),
  yard:water.yard&&locate(water.yard,91,112,-59),board:water.board&&locate(water.board,0,58,7),
  yardButton:!document.getElementById('shipyard-open').hidden,
  boardButton:!document.getElementById('boat-expeditions').hidden};
}
(async()=>{
 const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(chrome)?chrome:undefined,args:['--enable-unsafe-swiftshader']});
 const errors=[],report=[];
 try{
  for(const run of (process.env.RUNS||'13-1360x812,13-390x844,13-844x390,4-1360x812,28-390x844,8-1360x812').split(',')){
   const [id,size]=run.split('-'),[width,height]=size.split('x').map(Number),touch=width<1000;
   const density=id==='13'&&width===390?3:1;
   const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:density});
   p.setDefaultTimeout(90000);
   p.on('pageerror',e=>errors.push(e.message));
   p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errors.push(m.text().slice(0,480))});
   const url=new URL(base),interior=id==='28';
   const origin=interior?'island-19&leg=island-19%3Eisland-20&anchorage=island-28':'island-'+id;
   url.search='sandbox=1&seed=327&scene=chart&free=1&view=ship&origin='+origin;
   const shot=name=>p.screenshot({path:path.join(out,run+'-'+name+'.png')});
   await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
   await p.waitForFunction(()=>window.DeckDemo&&!DeckLoading.opening&&DeckDemo.ports.market()?.boat);
   await p.locator('#game-loading').waitFor({state:'hidden'});
   await p.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning);
   await p.evaluate(()=>{DeckDemo.life.scale=0;DeckDemo.advance(.1)});
   // A moored shot can resolve fine rigging without changing its footprint.
   // Cover a high-density phone and switching the quality preference live.
   const buffer=()=>p.locator('#stage').evaluate(c=>[c.width,c.height]);
   const pixels=k=>[Math.floor(width*k),Math.floor(height*k)];
   if(id==='13'&&width===1360){
    assert.deepEqual(await buffer(),pixels(1.5));
    await p.locator('#game-settings').click();
    for(const [key,k]of [['low',.75],['high',2],['auto',1.5]]){
     await p.locator('#settings-quality').selectOption(key);
     assert.deepEqual(await buffer(),pixels(k));
    }
    await p.locator('#settings-close').click();
    for(const [key,k]of [['0',1],['ship',1.5]]){
     await p.locator('#layers button[data-view="'+key+'"]').click();
     await p.waitForFunction(([key,size])=>DeckDemo.mode===key&&document.getElementById('stage').width===size&&!DeckDemo.cameraDirector.transitioning,[key,pixels(k)[0]]);
     assert.deepEqual(await buffer(),pixels(k));
    }
   }
   if(density===3){
    assert.deepEqual(await buffer(),pixels(3));
    await p.locator('#map-open').tap();
    await p.locator('#chart-panel').waitFor({state:'visible'});
    const atlas=await p.locator('#chart').evaluate(c=>[c.width/c.offsetWidth,c.height/c.offsetHeight]);
    assert.deepEqual(atlas,[3,3]);
    await p.locator('#chart-close').tap();
   }
   const info=await p.evaluate(inspect);
   console.log(run,JSON.stringify(info));report.push({run,info});
   await shot('day');
   const yard=!interior&&id!=='4';
   assert.equal(info.id,'island-'+id);assert.equal(info.scene,'ship');
   assert.ok(info.trade&&!info.hidden);
   assert.equal(info.boats.length,yard?3:4);
   assert.equal(!!info.yard,yard);assert.equal(!!info.shipyard,yard);assert.equal(info.yardButton,yard);
   assert.equal(!!info.board,!interior);assert.equal(info.contracts,!interior);assert.equal(info.boardButton,!interior);
   async function click(point,tab){
    const {x,y,hit}=point;
    assert.equal(hit,'stage',JSON.stringify({point,tab,run}));
    if(touch)await p.touchscreen.tap(x,y);
    else{
     await p.mouse.move(x,y);
     assert.equal(await p.locator('#stage').evaluate(el=>el.style.cursor),'pointer',tab);
     await p.mouse.click(x,y);
    }
    const panel=tab==='contracts'?'#expedition-board':'#port-panel';
    try{
     await p.locator(panel).waitFor({state:'visible',timeout:6000});
     if(tab!=='contracts')assert.equal(await p.evaluate(()=>DeckDemo.portView.tab),tab);
    }catch(e){await shot('miss-'+tab);throw e;}
    if(width===1360)await shot(tab);
    await p.locator(tab==='contracts'?'#survey-close':'#port-close').click();
    await p.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning&&!document.querySelector('dialog[open]'));
    await p.evaluate(()=>DeckDemo.advance(.04));
   }
   assert.ok(info.boats.every(pt=>pt.hit==='stage'),JSON.stringify(info));
   await click(id==='8'?info.boats[1]:info.boats.at(-1),'market');
   if(info.yard)await click((await p.evaluate(inspect)).yard,'yard');
   if(info.board)await click((await p.evaluate(inspect)).board,'contracts');
   if(id==='13'){
    await p.evaluate(()=>{const d=DeckDemo;d.life.seconds=21*3600;d.advance(.2)});
    await shot('night');
   }
   if(touch)await p.locator('#harbor-badge').tap();else await p.locator('#harbor-badge').click();
   await p.locator('#port-panel').waitFor({state:'visible'});
   assert.equal(await p.evaluate(()=>DeckDemo.portView.tab),'market');
   await p.context().close();
  }
  assert.deepEqual(errors,[]);console.log('PASS',report.length,'waterfront visits');
 }finally{
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({report,errors},null,2));
  await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
