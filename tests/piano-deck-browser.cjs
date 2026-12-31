// Exercise the normal gesture, follow camera and release on the same game page.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const entry=new URL(process.env.GAME_URL||require('node:url').pathToFileURL(path.resolve('decks.html')));
for(const [key,value] of Object.entries({sandbox:1,scene:'route',seed:327,recital:'piano'}))entry.searchParams.set(key,value);
const out='artifacts/piano-deck';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{
  const errors=[];
  for(const [width,height] of [[1280,760],[390,844],[844,390]]){
   const page=await browser.newPage({viewport:{width,height},hasTouch:width<1000});
   page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(65000);
   const click=s=>page.locator(s)[width<1000?'tap':'click']();
   const shot=name=>page.screenshot({path:out+'/'+width+'-'+name+'.png'});
   try{
    await page.goto(entry.href);await page.locator('#game-loading').waitFor({state:'hidden'});
    await page.locator('#music-panel').waitFor();
    assert.match(await page.locator('[data-play=piano]').innerText(),/门外/);
    await click('[data-play=piano]');
    await page.waitForFunction(()=>DeckDemo.music.state.kind==='piano'&&DeckDemo.pose.follow);
    await page.waitForFunction(()=>DeckDemo.music.state.phase==='playing'&&DeckDemo.music.player.progress()>0);
    await page.waitForTimeout(650);
    const result=await page.evaluate(()=>{
     const d=DeckDemo,s=d.music.state,c=d.sim.crew[s.id],root=d.world.root;
     const box=name=>{
      const mesh=root.getObjectByName(name);
      mesh.updateWorldMatrix(true,false);
      const bounds=new THREE.Box3().setFromObject(mesh);
      const xs=[],ys=[];
      for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
       const p=new THREE.Vector3(x,y,z).project(d.camera);
       xs.push((p.x+1)*innerWidth/2);ys.push((1-p.y)*innerHeight/2);
      }
      return {x:Math.min(...xs),r:Math.max(...xs),y:Math.min(...ys),b:Math.max(...ys)};
     };
     return {id:c.id,name:c.name,seat:DeckRoutes.pianoSeat(c),stage:d.mode,
      door:d.interior.door,follow:d.pose.follow,bench:box('Piano bench'),piano:box('Upright piano')};
    });
    console.log(width,result);
    assert.equal(result.seat,1);assert.ok(result.door&&result.follow);
    for(const b of [result.piano,result.bench])assert.ok(b.x>0&&b.r<width&&b.y>0&&b.b<height);
    await shot('playing');await click('#audio-toggle');await click('#music-stop');
    await page.waitForFunction(id=>DeckDemo.music.state.id===null&&!DeckRoutes.byPiano(DeckDemo.sim.crew[id]),result.id);
    await click('#music-close');
    assert.equal(await page.evaluate(()=>DeckDemo.world.root.getObjectByName('Piano bench').position.z),34.1);
    await shot('departed');assert.deepEqual(errors,[]);
   }catch(e){await shot('error').catch(()=>{});throw e}finally{await page.close()}
  }
  console.log('PASS deck recital',errors);
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
