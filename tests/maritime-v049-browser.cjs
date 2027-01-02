/* Run against the offline file, or set FTE_URL to the deployed game.
   This suite inspects 3D geometry and deliberate damage poses. The route
   itself is played end-to-end by fte-v049-browser.cjs and ships-browser.cjs. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const location=new URL(process.env.FTE_URL||pathToFileURL(path.resolve('decks.html')));
location.searchParams.set('play','voyage');
const prefix='artifacts/v049-maritime'+(process.env.FTE_URL?'-online':'');
fs.mkdirSync('artifacts',{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(chrome)?chrome:undefined,args:['--enable-unsafe-swiftshader']});
 const report={ok:false,errors:[],models:[],ports:[],screens:[]};
 let p;
 const shot=async id=>{const file=prefix+'-'+id+'.png';await p.screenshot({path:file});report.screens.push(file)};
 const ready=async()=>{
  await p.goto(location.href,{timeout:160000,waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.DeckDemo);
  await p.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
 };
 try{
  p=await browser.newPage({viewport:{width:1360,height:824}});
  p.on('pageerror',e=>report.errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon.ico'))report.errors.push(m.text().slice(0,520))});
  await ready();await p.evaluate(()=>DeckDemo.advance(9.1));
  await p.locator('[data-turn="1"].fte-target').waitFor();
  assert.ok(await p.locator('#fte-briefing').isHidden());
  report.cutter=await p.evaluate(()=>{
   const d=DeckDemo,s=d.sailing;
   s.sail=s.targetSail=1;s.speed=9;d.advance(6);
   const q=d.cutter,scene=d.world.root.parent;
   const crest=scene.getObjectByName('Waterline · curling bow sheets');
   const stern=scene.getObjectByName('All-vessel bow wash and trailing foam');
   return {name:q.root.name,runs:q.boards.count,visible:q.root.visible,tips:q.tips.map(t=>t.toArray()),
    reach:q.sail.material.uniforms.reach.value,crest:crest.geometry.drawRange.count,
    wake:stern.geometry.drawRange.count,spray:{...d.spray},crew:d.crewVisuals.slice(6,8).map(v=>v.position)};
  });
  const c=report.cutter;
  assert.ok(c.visible&&c.runs>500&&c.reach>.95);
  assert.notDeepEqual(...c.crew);assert.notDeepEqual(...c.tips);
  assert.ok(c.wake>0&&c.crest>0&&c.spray.foam>0);assert.equal(c.spray.bow,415);
  await shot('full-sail');
  report.models=await p.evaluate(()=>{
   const c=DeckCutter.model(),s={time:0,roughness:.3,sail:1,daylight:1,wind:{yards:[{id:'main',angle:5}]},helmRudder:23,gear:{main:{hp:100},rudder:{hp:100}}};
   function pose(){
    return {wheel:c.wheel.rotation.x,rudder:c.rudder.rotation.y,fall:c.rudder.rotation.z,
     mast:c.mast.rotation.z,ropes:c.ropes.visible,hoist:c.sail.material.uniforms.reach.value,
     tip:c.tips[0].toArray(),boom:c.boom.position.y};
   }
   c.trim(s);const healthy=pose();
   s.wind.yards[0].angle=40;s.sail=0;c.trim(s);const furled=pose();
   const run=hp=>{
    s.gear.main.hp=s.gear.rudder.hp=hp;
    for(let k=0;k<45;k++){s.time+=.08;c.trim(s)}
    return pose();
   };
   const result=[{healthy,furled,broken:run(0),repaired:run(100)}];
   for(const black of [true,false]){
    const ship=DeckRaider.brig(new THREE.Group(),black);
    const q=new THREE.Box3().setFromObject(ship.tiller);
    const muzzles=DeckGuns.ship.map(gun=>{
     const p=DeckGuns.enemyMuzzle(gun);
     return ship.originals.some(m=>Math.abs(p.x-m.elements[12])<1&&Math.abs(p.z-m.elements[14])<2&&Math.abs(p.y-m.elements[13])<2);
    }).filter(Boolean).length;
    result.push({black,panels:ship.panels.map(q=>q.cloth.name),coverage:ship.hull.count,
     muzzles,tillerWidth:q.max.x-q.min.x,stern:q.min.x,tillerY:q.max.y});
   }
   return result;
  });
  const [{healthy,furled,broken,repaired},...brigs]=report.models;
  assert.ok(healthy.rudder<0&&healthy.wheel<0&&healthy.boom<furled.boom);
  assert.ok(furled.hoist<.1);assert.notDeepEqual(furled.tip,healthy.tip);
  assert.ok(!broken.ropes&&broken.fall>.75&&broken.mast<-1);
  assert.ok(repaired.ropes&&Math.abs(repaired.fall)+Math.abs(repaired.mast)<.01);
  for(const q of brigs){
   assert.ok(q.tillerWidth<32&&q.stern<-156&&q.tillerY<0,'hull fittings may not rotate with the tiller');
   assert.equal(q.muzzles,8);assert.ok(q.coverage>800);
   assert.equal(q.panels.length,4);assert.ok(q.panels.every(n=>n.includes(q.black?'black':'scarlet')));
  }
  report.storm=await p.evaluate(()=>{
   const d=DeckDemo,s=d.sailing;s.environment={roughness:1,cross:.8,rain:.25,wind:26,source:225};s.sea=2;d.advance(5);return {...d.spray};
  });
  assert.ok(report.storm.sprayHeight>c.spray.sprayHeight);
  await shot('heavy-weather');
  location.searchParams.set('sandbox','1');
  await ready();
  await p.evaluate(()=>{const d=DeckDemo;d.routine.meeting.phase='done';d.life.scale=0;d.life.seconds=11*3600;d.advance(12)});
  for(const id of ['a','b']){
   if(id==='b')await p.evaluate(()=>{
    const d=DeckDemo;Object.assign(d.ports.state,{docked:'b',phase:'moored',fleetOffset:0});
    Object.assign(d.sailing,{north:DeckWorld.ports[1].north,east:DeckWorld.ports[1].east,docked:true,heading:180});
    d.steering.heading=180;d.shore.state.port=null;d.advance(1);
   });
   await p.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning);
   for(const width of [1360,390,320]){
    const height=width===1360?824:width===390?844:568;
    await p.setViewportSize({width,height});
    await p.evaluate(()=>DeckDemo.shoreView.reset());await p.waitForTimeout(720);
    const result=await p.evaluate(()=>{
     const d=DeckDemo,entries=d.islandsView.entries,location=entries.find(q=>q.island.port===d.ports.state.docked);
     const signs=Array.from(document.querySelectorAll('.shore-building-label:not([hidden])'),b=>{
      const {x,y,width,height}=b.getBoundingClientRect();
      return {id:b.dataset.place,name:b.innerText,x,y,w:width,h:height};
     });
     return {port:d.ports.state.docked,buildings:d.islandsView.buildings.filter(q=>q.port===d.ports.state.docked).map(q=>q.id).sort(),
      signs,ramps:entries.flatMap(q=>(q.gangways||[]).filter(r=>r.visible).map(r=>r.name)),terrain:location.town.getObjectByName('continuous-shoreline').geometry.attributes.position.count,
      activeLights:d.islandsView.beacons.filter(q=>q.pivot.visible).length,
      ports:entries.filter(q=>q.town).length,islands:entries.length,draw:d.stats.calls};
    });
    report.ports.push({width,...result});
    assert.equal(result.port,id);
    assert.deepEqual(result.buildings,['board','crew','market','story']);
    assert.deepEqual(result.signs.map(s=>s.id).sort(),result.buildings);
    assert.equal(result.ports,2);assert.equal(result.islands,await p.evaluate(()=>DeckWorld.islands.length));assert.equal(result.activeLights,3);
    assert.equal(result.ramps.length,1);assert.ok(result.terrain>3000);
    for(const [i,b]of result.signs.entries()){
     assert.ok(b.x>=0&&b.x+b.w<=width&&b.y>=95&&b.y+b.h<height-100);
     for(const a of result.signs.slice(0,i))assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,'overlapping labels '+a.name+' '+b.name);
    }
    await shot(id+'-'+width);
   }
   await p.setViewportSize({width:1360,height:824});await p.evaluate(()=>DeckDemo.shoreView.reset());
   await p.waitForTimeout(780);
   if(id==='a'){
    const rigs=await p.evaluate(()=>{
     const d=DeckDemo;
     const pose=()=>{
      d.advance(.1);
      const cloth=[];d.world.rig.traverse(n=>{if(n.material?.uniforms?.brig)cloth.push(n.material.uniforms.brig.value)});
      return {ship:d.ships.state.current,cloth,available:d.world.rig.children.filter(n=>n.name.startsWith('Rigid mast')&&n.visible).length};
     };
     const flagship=pose();
     if(!d.ships.buy('brig8')||!d.ships.equip('brig8',d.ships.suggest('brig8')))throw Error(d.ships.state.message);
     return [flagship,pose()];
    });
    report.rigs=rigs;
    assert.deepEqual(rigs.map(q=>q.available),[3,2]);assert.ok(rigs.every((q,i)=>q.cloth.length&&q.cloth.every(v=>v===i)));
   }else{
    report.night=await p.evaluate(()=>{
     const d=DeckDemo;d.life.seconds=21*3600;d.advance(1);
     const beam=d.islandsView.beacons[1],begin=beam.pivot.rotation.y;d.advance(1);
     return {night:beam.pivot.visible,turn:Math.abs(beam.pivot.rotation.y-begin),
      lamps:d.islandsView.lamps.filter(l=>l.halo.visible).length};
    });
    assert.ok(report.night.night&&report.night.turn>.001&&report.night.lamps>10);
    await shot('b-night');
   }
  }
  assert.deepEqual(report.errors,[]);report.ok=true;
 }catch(e){report.failure=e.stack;await shot('failure').catch(()=>{});throw e}
 finally{fs.writeFileSync(prefix+'.json',JSON.stringify(report,null,2));await browser.close()}
 console.log(JSON.stringify({ok:report.ok,models:report.models.length+2,ports:report.ports.length,errors:report.errors}));
})().catch(e=>{console.error(e);process.exitCode=1});
