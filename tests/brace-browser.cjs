const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const url=new URL(process.env.GAME_URL||require('node:url').pathToFileURL(path.resolve('decks.html')));
for(const [k,v] of Object.entries({sandbox:1,scene:'route',origin:'a',seed:35}))url.searchParams.set(k,v);
const dest=path.resolve('artifacts',process.env.GAME_URL?'brace-live':'brace-local');fs.mkdirSync(dest,{recursive:true});
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{
  for(const width of process.argv.length>2?process.argv.slice(2).map(Number):[1320,390]){
   const p=await b.newPage({viewport:{width,height:width===390?844:width===844?390:840},hasTouch:width<1000});
   p.setDefaultTimeout(120000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(()=>{
     const raf=requestAnimationFrame.bind(window);
     window.requestAnimationFrame=f=>f.name==='loop'?0:raf(f);
   });
   await p.goto(url.href,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.DeckDemo&&!DeckLoading.opening&&document.querySelector('#game-loading').hidden);
   const shot=s=>p.screenshot({path:path.join(dest,width+'-'+s+'.png')});
   const read=t=>p.evaluate(t=>{
     const d=DeckDemo;
     d.advance(t);
     const jobs=d.rescue.tasks.flatMap((j,i)=>{
       if(j.kind!=='trim')return [];
       const c=d.sim.crew[i],y=d.wind.yards.find(y=>y.id===j.targetId);
       const side=Math.sign(j.z),id=y.id;
       const drum=d.world.root.getObjectByName('Brace drum '+id+(side<0?' port':' starboard'));
       if(!drum?.visible||drum.position.x!==j.x||drum.position.z!==38*side||Math.abs(j.z)!==24)throw Error('drum '+id);
       if(j.working&&(c.deck!==0||c.moving||c.z!==j.z||c.x!==j.x))throw Error('operator '+JSON.stringify(j));
       return [{i,id,side,working:j.working}];
     });
     const drums=[];d.world.root.traverse(o=>{if(o.visible&&o.name.startsWith('Brace drum'))drums.push(o.name)});
     return {engaged:d.steering.engaged,heading:Math.round(d.steering.heading),bearing:Math.round(d.wind.bearing),drums:drums.length,jobs,angle:d.wind.yards.map(y=>Math.round(y.angle)),target:Math.round(d.wind.yards[0].target),paused:d.paused};
   },t);
   const series=[],hits=new Set();
   const measure=async (seconds,tag)=>{
     const x=await read(seconds);series.push(x);
     for(const j of x.jobs.filter(j=>j.working))hits.add(j.id+'/'+j.side);
     if(tag){console.log(width,tag,JSON.stringify(x));await shot(tag)}
     return x;
   };
   const init=await measure(.12,'start');assert.equal(init.drums,6);
   const mobile=width<1000;
   const deck=p.locator('[data-view="0"]');
   if(mobile){
     await deck.tap();
     await p.waitForTimeout(100);await read(.01);
     await p.locator('#ship-interact').tap();
     await p.locator('#quick-helm').tap();
   }else{
     await p.keyboard.press('g');await deck.click();
   }
   const start=await measure(7,'helm');assert.ok(start.engaged);
   for(const key of ['d','a','d']){
     if(mobile){
       const turn=p.locator('[data-turn="'+(key==='d'?1:-1)+'"]');
       const {x,y,width:w,height:h}=await turn.boundingBox();
       await p.mouse.move(x+w/2,y+h/2);await p.mouse.down();
       await measure(6);await p.mouse.up();
     }else{
       await p.keyboard.down(key);await measure(6);await p.keyboard.up(key);
     }
     for(let i=0;i<17;i++){
       await measure(.65,i===3?key+'-'+series.length:'');
       if(hits.size===6)break;
     }
     if(hits.size===6)break;
   }
   fs.writeFileSync(path.join(dest,width+'.json'),JSON.stringify(series,null,2));
   console.log(width,[...hits],errors);assert.deepEqual(errors,[]);assert.equal(hits.size,6);
   await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});