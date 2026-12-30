const {chromium}=require('playwright'),assert=require('assert/strict'),fs=require('fs'),path=require('path');
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});const report={errors:[],checks:[]};
try{const page=await browser.newPage({viewport:{width:1440,height:900}});page.on('pageerror',e=>report.errors.push(e.message));await page.goto(process.env.DEMO_URL||require('url').pathToFileURL(path.resolve('decks.html')).href+'?sandbox');await page.waitForFunction(()=>window.DeckDemo);await page.locator('#game-loading').waitFor({state:'hidden'});
 await page.locator('#audio-toggle').click();await page.locator('#music-mute').click();assert.equal(await page.evaluate(()=>DeckAudio.state.enabled),false);await page.locator('#music-mute').click();await page.locator('#audio-toggle').click();await page.waitForTimeout(800);
 report.audio=await page.evaluate(async()=>{const data=[];for(const [name,src]of Object.entries(DeckAudioData)){const a=new Audio(src);await new Promise((r,j)=>{a.onloadedmetadata=r;a.onerror=j});data.push({name,duration:a.duration})}return {tracks:data,state:DeckAudio.state,voices:speechSynthesis.getVoices().filter(v=>/^zh/i.test(v.lang)).map(v=>v.name)};});
 const scores={'la-campanella':251.42,lawrence:287.07,'the-crave':106.58,'violin-cove':59.6,'guitar-tide':74.2};
 assert.equal(report.audio.tracks.length,11);
 for(const [name,seconds] of Object.entries(scores))
  assert.ok(Math.abs(report.audio.tracks.find(t=>t.name===name)?.duration-seconds)<.25,name);
 assert.ok(report.audio.tracks.filter(t=>!scores[t.name]).every(t=>t.duration>10&&t.duration<60));assert.deepEqual(report.audio.state.errors,[]);
 report.physics=await page.evaluate(()=>{
  const scene=new THREE.Scene(),wake=DeckWake(scene),s={north:0,east:0,heading:0,speed:6,time:0,shipId:'nemesis',shipScale:[1,1,1],roughness:0,phase:[0,1,3],waveX:0,waveZ:0,packet:0,windTurn:0,cross:0};
  for(let i=0;i<20;i++){s.time=i*.2;s.north=i*10;wake.draw(s,false);}const original={...wake.tracks.get('player')[0]};s.heading=90;s.time+=.1;wake.draw(s,false);const same=JSON.stringify(original)===JSON.stringify(wake.tracks.get('player')[0]);s.time+=13;s.speed=0;wake.draw(s,false);const faded=wake.tracks.get('player').length===0;
  const st={heading:0,north:0,east:0},world=DeckDemo.world,salvo=DeckSalvo.create(world,()=>-1000,()=>st);salvo.launch([{x:248,side:1,ammo:'solid',deck:0}]);salvo.draw(.1,'ship');const m1=new THREE.Matrix4();salvo.mesh.getMatrixAt(0,m1);st.heading=90;st.north=20;st.east=35;salvo.draw(0,'ship');const m2=new THREE.Matrix4();salvo.mesh.getMatrixAt(0,m2);
  const n1=m1.elements[12]-310,e1=m1.elements[14],n2=20-m2.elements[14],e2=35+m2.elements[12]-310;
  return {wakeFixed:same,wakeFades:faded,projectileWorldError:Math.hypot(n1-n2,e1-e2),quays:DeckHarborGeometry.layout('a').surfaces.filter(x=>x.gangway).length,extent:DeckPassage.extent.left};
 });assert.ok(report.physics.wakeFixed);assert.ok(report.physics.wakeFades);assert.ok(report.physics.projectileWorldError<.01);assert.equal(report.physics.quays,2);assert.ok(report.physics.extent<=-2000);
 await page.locator('#shore-camera').click();await page.waitForTimeout(1800);await page.screenshot({path:'artifacts/v047-harbor-overview.png'});
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(1200);await page.screenshot({path:'artifacts/v047-mobile-harbor.png'});
 assert.deepEqual(report.errors,[]);report.ok=true;fs.writeFileSync('artifacts/v047-browser.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
