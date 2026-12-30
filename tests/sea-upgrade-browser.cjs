/* Optional real-upgrade check, executed with the previously built offline
 * game in OLD_GAME. This local, isolated browser context never imports the
 * user's own storage. Save with the old engine. Load with the current one. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
const out='artifacts/sea-upgrade';fs.mkdirSync(out,{recursive:true});
const older=pathToFileURL(path.resolve(process.env.OLD_GAME||'../main/decks.html'));
const latest=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
older.search=latest.search='sandbox=1&seed=327';
const errors=[],runs=[];
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 let page;
 try{
  for(const finish of [false,true]){
   if(page)await page.close();
   page=await browser.newPage({viewport:{width:1280,height:780}});
   page.setDefaultTimeout(100000);
   page.on('pageerror',err=>errors.push(err.message));
   const load=async url=>{
    await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
    await page.waitForFunction(()=>window.DeckDemo);
    await page.locator('#game-loading').waitFor({state:'hidden'});
   };
   await load(older);
   const old=await page.evaluate(finish=>{
    const d=DeckDemo,r=d.journal.passage,A=DeckPassage,s=d.sailing;
    const path=['a','b','island-13','island-2','island-0','island-11','island-9'];
    if(finish)path.push('island-16','island-17');
    const n=A.byId(path.at(-1)),q=DeckExpeditions.get('fish-24');
    const jobs={'fish-24':{from:q.route.to.id,caught:q.need,serial:0,paid:0},
     'ruin-12':{from:A.sourceOf('ruin-12').from.id,caught:0,serial:0,paid:0}};
    const salvage={'ruin-12':[1,4,6],'wreck-0':Array.from({length:12},(_,i)=>i)};
    Object.assign(r.state,{path,stage:n.stage,visits:Object.fromEntries(path.map(id=>[id,true])),jobs,salvage});
    Object.assign(d.ports.state,{docked:null,phase:'sailing',berth:null,gold:1135});
    Object.assign(s,{north:n.north+98,east:n.east-63,docked:false,anchored:true,harborHold:false,sail:0,targetSail:0,speed:0});
    d.shore.state.port=null;d.shore.update(0);for(const c of d.sim.crew)c.portAway=false;
    d.life.scale=0;d.routine.meeting.phase='done';d.routine.illnessChance=d.routine.fallChance=0;
    d.social.state.enabled=false;d.advance(.2);
    if(!d.checkpoint.save(n.id))throw Error('old checkpoint refused '+d.checkpoint.error);
    const raw=localStorage.getItem('ayeaye-departure-v1'),data=JSON.parse(raw).data;
    return {name:n.name,raw,port:n.id,edition:A.geography,path,stock:data.life.stock,salvage,from:q.route.to.id,to:q.route.from.id,reward:q.reward};
   },finish);
   assert.equal(old.edition,4);
   await page.addInitScript(({raw,url})=>{
    if(location.pathname!==url||sessionStorage.getItem('inserted'))return;
    localStorage.setItem('ayeaye-departure-v1',raw);sessionStorage.setItem('inserted','1');
   },{raw:old.raw,url:latest.pathname});
   await load(latest);
   const inspect=async()=>page.evaluate(()=>{
    const d=DeckDemo,r=d.journal.passage,s=d.sailing,n=r.current(),j=d.ports.expeditions;
    d.life.scale=0;d.advance(1);
    const q=r.state.jobs['fish-24'];
    return {edition:r.state.geography,port:n.id,name:n.name,path:r.state.path,stage:r.state.stage,
     anchored:s.anchored,trade:d.ports.canTrade(),gold:d.ports.state.gold,prior:q?.prior,signed:q?.signedChart,
     to:q&&j.target('fish-24').id,from:q?.from,claimable:j.deliverable().some(k=>k.id==='fish-24'),
     paid:q?.paid,stock:{...d.life.stock},salvage:r.state.salvage,offset:[s.north-n.north,s.east-n.east],
     next:r.next().map(p=>p.id),error:d.checkpoint.error};
   });
   const moved=await inspect();
   assert.equal(moved.error,'');assert.equal(moved.edition,6);
   assert.equal(moved.port,old.port);assert.ok(moved.anchored&&moved.trade);
   assert.equal(moved.gold,1135);assert.equal(moved.prior,true);assert.equal(moved.signed,4);
   assert.equal(moved.to,old.to);assert.equal(moved.from,old.from);assert.equal(moved.claimable,!finish);
   assert.deepEqual(moved.stock,old.stock);assert.deepEqual(moved.salvage,old.salvage);
   assert.ok(Math.abs(moved.offset[0]-98)<.5&&Math.abs(moved.offset[1]+63)<.5);
   assert.deepEqual(moved.path.filter(id=>old.path.includes(id)),old.path);
   assert.equal(moved.stage,finish?16:10);assert.equal(moved.path.length,moved.stage+1);
   assert.deepEqual(moved.next.sort(),finish?['island-16']:['island-11','island-22']);
   if(finish)assert.equal(moved.name,'拉夫坦路-传说中的大秘宝');
   const payment=await page.evaluate(()=>{
    const d=DeckDemo,r=d.journal.passage,j=d.ports.expeditions;
    const first=j.claim('fish-24'),second=j.claim('fish-24');
    d.advance(.2);
    return {first,second,gold:d.ports.state.gold,saved:d.checkpoint.save(r.current().id)};
   });
   assert.equal(payment.first,!finish);assert.equal(payment.second,false);assert.equal(payment.saved,true);
   assert.equal(payment.gold,1135+(finish?0:old.reward));
   await page.reload({waitUntil:'domcontentloaded',timeout:150000});
   await page.waitForFunction(()=>window.DeckDemo);await page.locator('#game-loading').waitFor({state:'hidden'});
   const again=await inspect();
   assert.deepEqual(again.path,moved.path);assert.deepEqual(again.salvage,moved.salvage);
   assert.deepEqual(again.stock,moved.stock);assert.equal(again.gold,payment.gold);assert.equal(again.claimable,false);
   assert.equal(again.error,'');assert.equal(again.to,old.to);
   assert.equal(await page.evaluate(()=>DeckDemo.ports.expeditions.claim('fish-24')),false);
   await page.locator('#map-open').click();
   await page.screenshot({path:out+'/upgraded-'+old.port+'.png'});
   delete old.raw;runs.push({old,moved,payment,again});
   console.log(old.name,'=>',moved.name,'stage',moved.stage,'saved and reloaded',again.port,'gold',again.gold);
   assert.deepEqual(errors,[]);
  }
 }catch(error){if(page&&!page.isClosed())await page.screenshot({path:out+'/failure.png'}).catch(()=>{});throw error;}
 finally{fs.writeFileSync(out+'/runs.json',JSON.stringify({runs,errors},null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
