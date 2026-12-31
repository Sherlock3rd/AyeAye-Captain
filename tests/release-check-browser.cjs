/* Smoke-test the script load order and the crew bundle in the actual Pages
   build. Pass GAME_URL to verify the deployed copy against the same build. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const http=require('node:http'),{chromium}=require('playwright');
const base=path.resolve(__dirname,'../artifacts/pages');
const manifest=new Set(require('../artifacts/pages-files.json'));
const read=file=>fs.readFileSync(path.join(base,file));
const scripts=[...manifest].filter(file=>file.endsWith('.js'));
const bundles=scripts.filter(file=>read(file).includes('window.DeckAngling='));
assert.equal(bundles.length,1);
const server=http.createServer((req,res)=>{
 const file=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(!manifest.has(file)){res.writeHead(404);return res.end()}
 const type={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css',
  '.mp3':'audio/mpeg','.png':'image/png','.webp':'image/webp'}[path.extname(file)];
 res.writeHead(200,{'Content-Type':type||'application/octet-stream'});
 res.end(read(file));
});
(async()=>{
 if(!process.env.GAME_URL)await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url=new URL(process.env.GAME_URL||'http://127.0.0.1:'+server.address().port+'/');
 url.searchParams.set('sandbox','1');url.searchParams.set('seed','35');
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const loaded=page.waitForResponse(new URL(bundles[0],url).href,{timeout:90000});
  const [entry,bundle]=await Promise.all([page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000}),loaded]);
  for(const [res,name] of [[entry,'index.html'],[bundle,bundles[0]]]){
   assert.equal(res.status(),200);
   assert.ok((await res.body()).equals(read(name)),name+' differs from local build');
  }
  await page.waitForFunction(()=>!!window.DeckDemo,null,{timeout:90000});
  await page.locator('#game-loading').waitFor({state:'hidden',timeout:90000});
  const state=await page.evaluate(()=>{
   const game=DeckDemo;
   game.advance(.25);
   const root=new THREE.Group(),rig=DeckAngling.create(root,true);
   return {people:game.crewVisuals.length,gear:rig.root.getObjectByName('Fishing pole').isInstancedMesh,
    models:new Set(DeckAdventure.species.map(d=>DeckCatchArt.create(root,d).parts.body.geometry)).size,
    musket:typeof DeckMusket.hold};
  });
  assert.deepEqual(errors,[]);
  assert.deepEqual(state,{people:16,gear:true,models:30,musket:'function'});
  console.log('Verified',url.origin,bundles[0],state);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>server.close());
