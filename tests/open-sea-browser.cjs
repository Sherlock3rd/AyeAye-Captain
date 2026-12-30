/* Navigate from a real harbour save state into both basins. Only the
 * departure anchorage is staged. The pilot, stores, helm, wind, obstacle
 * avoidance, anchoring and subsequent reloads all use production code. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
url.search='sandbox=1&seed=327';
const out='artifacts/open-sea';fs.mkdirSync(out,{recursive:true});
const results=[],errors=[];
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 let page;
 try{
  for(const [area,back,islands] of [[0,false,[26,28,30,27]],[1,true,[37,34,32,31,35]]]){
   if(process.argv.length>2&&!process.argv.includes(''+area))continue;
   if(page)await page.close();
   page=await browser.newPage({viewport:area?{width:844,height:390}:{width:1280,height:800},hasTouch:!!area});
   page.setDefaultTimeout(90000);
   page.on('pageerror',e=>errors.push(e.message));
   const launch=async()=>{
    await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
    await page.waitForFunction(()=>window.DeckDemo);
    await page.locator('#game-loading').waitFor({state:'hidden'});
   };
   await launch();
   const initial=await page.evaluate(({area,back})=>{
    const A=DeckPassage,d=DeckDemo,r=d.journal.passage,s=d.sailing;
    const e=A.crossings[area],from=back?e.to:e.from,to=back?e.from:e.to;
    const trail=p=>{const route=A.connections.find(q=>q.to===p);return route?[...trail(route.from),p.id]:[p.id];};
    const path=trail(from),heading=DeckJournal.bearing(from,to);
    Object.assign(r.state,{path,stage:from.stage,visits:Object.fromEntries(path.map(id=>[id,true]))});
    Object.assign(d.ports.state,{docked:null,phase:'sailing',berth:null});
    Object.assign(s,{north:from.north,east:from.east,heading,docked:false,anchored:true,harborHold:false,sail:0,targetSail:0,speed:0});
    Object.assign(d.steering,{heading,course:heading,owner:7});
    d.shore.state.port=null;d.shore.update(0);for(const c of d.sim.crew)c.portAway=false;
    d.life.scale=0;d.routine.meeting.phase='done';d.routine.illnessChance=d.routine.fallChance=0;
    d.routine.needs.forEach(n=>n.hunger=n.fatigue=0);d.social.state.enabled=false;
    d.advance(.2);
    const sea=e.sea,j=d.journal;
    const skip=j.select(A.crossings[1-area].islands[0]);
    const first=r.waterTarget(DeckWorld.lane(sea.x,sea.y-3200));
    if(!first||!j.select(first))throw Error('no initial water order');
    // Other tests exercise the fleet, skeleton, giant and Kraken clocks.
    d.voyage.skeletonWait=60000;
    Object.assign(r.state.leg,{giant:false,kraken:false,spawned:e.enemies});
    d.advance(80);
    return {path,skip,serial:r.state.serial,locked:r.state.leg.locked,goal:to.id,from:from.id};
   },{area,back});
   assert.ok(initial.locked&&!initial.skip);
   const order=async id=>{
    const result=await page.evaluate(({area,id})=>{
     const d=DeckDemo,j=d.journal,r=j.passage,e=DeckPassage.crossings[area],s=d.sailing;
     d.life.scale=0;d.voyage.skeletonWait=60000;d.social.state.enabled=false;
     const target=id==='water'?r.waterTarget(DeckWorld.lane(e.sea.x+(area?9400:-8400),e.sea.y+2800)):DeckPassage.byId(id);
     if(!target||!j.select(target))throw Error('no order '+id+' '+(target&&r.restriction(target)));
     const t=s.time;
     for(let i=0;i<260&&j.state.target&&!d.flood.sinking;i++)d.advance(6);
     const elapsed=+(s.time-t).toFixed(2);
     d.advance(16);
     const raw=JSON.parse(localStorage.getItem('ayeaye-departure-v1')||'null');
     const m=d.ports.market();
     return {area,id,elapsed,gap:Math.round(DeckWorld.dist(s,target)),target:j.state.target?.id,
      stop:r.siteHere()?.id,near:r.current().id,trade:d.ports.canTrade(),market:m?.id,anchored:s.anchored,
      saved:raw?.port,error:d.checkpoint.error,serial:r.state.serial,phase:d.ports.state.phase,
      edge:r.state.edge,contacts:d.navigation.contacts,status:j.state.status,
      sea:r.active()?.sea?.id,stores:r.state.leg?.stores,stock:[d.life.stock.food,d.life.stock.water],
      visited:e.islands.filter(q=>r.state.visits[q.id]).length,path:r.state.path};
    },{area,id});
    results.push(result);
    console.log(area,id,result.elapsed,result.gap,result.contacts,result.status,result.saved);
    const detail=JSON.stringify(result);
    assert.ok(!result.target&&result.gap<410&&!result.contacts&&!result.error&&!result.edge,detail);
    if(id!=='water'){
     assert.ok(result.trade&&result.market===id&&result.anchored&&result.saved===id,detail);
    }
    if(id!==initial.goal){
     assert.deepEqual(result.path,initial.path);
     assert.equal(result.serial,initial.serial);
     assert.equal(result.near,initial.from);assert.ok(result.sea,detail);
     if(id!=='water')assert.equal(result.stop,id);
    }
    return result;
   };
   await order('water');
   for(const [i,n] of islands.entries()){
    const id='island-'+n,arrived=await order(id);
    assert.equal(arrived.visited,i+1);
    if(i===0||i===islands.length-1){
     await page.screenshot({path:out+'/'+id+'.png'});
     await page.reload({waitUntil:'domcontentloaded',timeout:150000});
     await page.waitForFunction(()=>window.DeckDemo);
     await page.locator('#game-loading').waitFor({state:'hidden'});
     const reloaded=await page.evaluate(()=>{
      const d=DeckDemo,r=d.journal.passage;
      d.life.scale=0;d.voyage.skeletonWait=60000;d.social.state.enabled=false;d.advance(2);
      return {id:r.siteHere()?.id,market:d.ports.market()?.id,trade:d.ports.canTrade(),name:d.checkpoint.info?.port,
       stock:[d.life.stock.food,d.life.stock.water],stores:r.state.leg?.stores,serial:r.state.serial};
     });
     assert.deepEqual(reloaded,{id,market:id,trade:true,name:id,stock:arrived.stock,stores:arrived.stores,serial:initial.serial});
     console.log(area,'reload',id,'ok');
    }
   }
   const arrival=await order(initial.goal);
   assert.equal(arrival.near,initial.goal);assert.ok(!arrival.sea);
   assert.equal(arrival.path.length,initial.path.length+(back?-1:1));
   assert.deepEqual(errors,[]);
  }
 }catch(error){if(page&&!page.isClosed())await page.screenshot({path:out+'/failure.png'}).catch(()=>{});throw error;}
 finally{fs.writeFileSync(out+'/runs.json',JSON.stringify({results,errors},null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
