/* Exercise the current WebGL model in isolated practice scenes. Run from
 * the project root. GAME_URL can point at a Pages build or an offline file. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const base=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
const out='artifacts/seabirds-'+(base.protocol==='file:'?'offline':'web');
fs.mkdirSync(out,{recursive:true});
const report={frames:[],errors:[]};
const check=async(p,label,kind)=>{
 const shot=await p.evaluate(()=>{
  const d=DeckDemo,b=d.seabirds;
  const result={time:d.sailing.time,flocks:{},inside:{},spray:b.water.getObjectByName('Salt spray').count};
  const matrix=new THREE.Matrix4(),v=new THREE.Vector3();
  const scan=(name,m)=>{
   if(!m?.visible)return;
   result.flocks[name]=m.count;
   result.inside[name]=0;
   for(let i=0;i<m.count;i++){
    m.getMatrixAt(i,matrix);v.setFromMatrixPosition(matrix).applyMatrix4(m.matrixWorld).project(d.camera);
    const alpha=m.geometry.attributes.wingPose.getW(i);
    if(!Number.isFinite(alpha+v.x+v.y+v.z))throw Error('Invalid bird projection');
    if(alpha>.32&&Math.abs(v.x)<.99&&Math.abs(v.y)<.99)result.inside[name]++;
   }
  };
  scan('fish',b.fish);scan('gliders',b.sea);
  for(const e of d.islandsView.entries)if(e.g.visible)scan(e.island.feature||e.island.port,e.plants.userData.birds);
  return result;
 });
 report.frames.push({label,...shot});
 await p.screenshot({path:out+'/'+label+'.png',timeout:60000});
 if(kind==='empty'){assert.deepEqual(shot.flocks,{},label);assert.equal(shot.spray,0);}
 else if(kind)assert.ok(shot.inside[kind]>0,label+': '+JSON.stringify(shot));
 return shot;
};
async function open(browser,scene){
 const url=new URL(base);
 url.searchParams.set('sandbox','1');url.searchParams.set('seed','35');
 if(scene){url.searchParams.set('scene',scene);url.searchParams.set('origin','a');url.searchParams.set('leg','a>b');}
 const p=await browser.newPage({viewport:{width:1360,height:824},hasTouch:true});
 p.on('pageerror',e=>report.errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error'&&!/favicon/.test(m.text()))report.errors.push(m.text().slice(0,900));});
 await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:160000});
 await p.waitForFunction(()=>window.DeckDemo?.seabirds&&DeckDemo.sailing.time>0,null,{timeout:90000});
 await p.locator('#game-loading').waitFor({state:'hidden',timeout:90000});
 await p.evaluate(()=>{if(!DeckDemo.paused)document.getElementById('pause').click();});
 await p.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning,null,{timeout:60000});
 return p;
}
async function viewport(p,width,height){
 await p.setViewportSize({width,height});
 await p.waitForFunction(w=>innerWidth===w,width);
 await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{DeckDemo.advance(0);resolve();}))));
}
(async()=>{
 const b=await chromium.launch({executablePath:fs.existsSync(chrome)?chrome:undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const views=[[1360,824],[390,844],[844,390]];
  let p=await open(b,'fish');
  for(const [w,h]of views){
   await viewport(p,w,h);
   const show=values=>p.evaluate(v=>{Object.assign(DeckDemo.sailing,v);DeckDemo.advance(0);},values);
   await show({time:1.55,rain:0,roughness:.15});
   const dive=await check(p,'dive-'+w,'fish');
   assert.equal(dive.spray,10);
   await show({time:5.4});
   const sun=await check(p,'flock-'+w,'fish');
   assert.ok(sun.flocks.fish>=4&&sun.flocks.fish<=5);
   assert.equal(sun.spray,0);
   await show({rain:.62});
   const rain=await check(p,'rain-'+w,'fish');
   assert.ok(rain.flocks.fish<sun.flocks.fish);
   await show({roughness:.97,rain:.94});await check(p,'storm-'+w,'empty');
   await show({roughness:.15,rain:0});
  }
  await p.evaluate(()=>{DeckDemo.view('0');DeckDemo.advance(0);});await check(p,'deck','empty');
  await p.evaluate(()=>{DeckDemo.view('ship');DeckDemo.advance(0);});
  await p.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning);await check(p,'return','fish');
  await p.close();
  p=await open(b,'');
  for(const [w,h]of views){
   await viewport(p,w,h);
   const harbor=await check(p,'harbor-'+w,'a');
   assert.equal(harbor.flocks.a,4);
  }
  await p.close();
  p=await open(b,'route');
  await p.evaluate(()=>DeckDemo.advance(4.6));
  for(const [w,h]of views){
   await viewport(p,w,h);
   const ship=await check(p,'open-sea-'+w,'gliders');
   assert.ok(ship.flocks.gliders<=2);
  }
  // Move the simulator to the two existing colonies and the far harbour.
  // Only the rehearsal is moved. No navigation or checkpoint is written.
  for(const id of ['gull','return','b']){
   await p.evaluate(key=>{
    const s=DeckDemo.sailing,isle=DeckWorld.islands.find(q=>q.feature===key||q.port===key);
    const pos=key==='b'?DeckWorld.ports[1]:{north:isle.north-264,east:isle.east-562};
    Object.assign(s,{north:pos.north,east:pos.east,heading:key==='b'?180:0,time:2.4,speed:0,roughness:.1,rain:0});
    DeckDemo.advance(0);
   },id);
   for(const [w,h]of views){
    await viewport(p,w,h);
    const group=await check(p,id+'-'+w,id);
    assert.equal(group.flocks[id],id==='b'?4:8);
    assert.equal(group.flocks.gliders,undefined);
   }
  }
  await p.close();assert.deepEqual(report.errors,[]);
  report.ok=true;console.log('Verified '+report.frames.length+' WebGL frames across three viewports');
 }finally{fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2));await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
