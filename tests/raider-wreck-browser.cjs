/* Isolated damage drill. Check the actual shell and the pixels left on
   the sea, in addition to the UI and normal battle in enemy-hull-browser. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:1360,height:840}});
 const url=pathToFileURL(path.resolve('decks.html')),errors=[],out='artifacts/combat-wreck/';
 url.search='?sandbox=1&scene=battle&seed=171';
 fs.mkdirSync(out,{recursive:true});
 const shot=name=>p.screenshot({path:out+name+'.png'});
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))});
 try{
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
  await p.waitForFunction(()=>window.DeckDemo?.duel?.active,null,{timeout:75000});
  const cuts=await p.evaluate(()=>{
   const d=DeckDemo,s=d.sailing,q=d.duel,f=q.foe;
   if(!d.paused)document.getElementById('pause').click();
   d.voyage.chance=0;d.life.scale=0;d.clearSpeech();
   Object.assign(s,{speed:0,anchored:true,sail:0,targetSail:0});
   Object.assign(f,DeckTactics.offset(s,220,-435),{heading:s.heading,speed:0,planks:0});
   q.practice=true;f.speech=null;
   f.hull.update(.08);d.advance(0);
   function planks(){
    const a=d.world.root.parent.getObjectByName('Brig planking'),m=new THREE.Matrix4(),count=[0,0];
    for(let i=0;i<a.count;i++){
     a.getMatrixAt(i,m);
     const e=m.elements;
     if(Math.abs(e[12])<9&&Math.abs(e[13]+32)<7&&Math.abs(e[14])>30&&e[10]===6)
       count[Number(e[14]>0)]++;
    }
    return count;
   }
   const intact=planks(),dry=f.hull.hit(1,0,2,2);
   f.hull.update(.08);d.advance(0);
   const cut=planks(),flow=dry.flow;
   f.hull.patch(dry);d.advance(0);
   const fixed=planks();
   f.hull.hit(1,0,2,2);f.hull.hit(1,1,4,2);f.hull.hit(1,2,2,2);
   f.hull.update(1.25);f.flash=0;d.advance(0);
   const stage=document.querySelector('#stage'),buf=document.createElement('canvas');
   buf.width=stage.width;buf.height=stage.height;
   const ctx=buf.getContext('2d',{willReadFrequently:true});
   const frame=()=>{d.advance(0);ctx.drawImage(stage,0,0);return ctx.getImageData(0,0,buf.width,buf.height).data};
   window.pixelDelta=(off,on)=>{
    const a=frame();off();const b=frame();on();d.advance(0);
    let pix=0;
    for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>35)pix++;
    return pix;
   };
   const leaks=f.modules.filter(m=>m.flow>0),saved=leaks.map(m=>m.flow);
   const sprayPixels=pixelDelta(()=>leaks.forEach(m=>m.flow=0),()=>leaks.forEach((m,i)=>m.flow=saved[i]));
   return {intact,cut,fixed,flow,sprayPixels,wet:leaks.length};
  });
  await shot('breaches');console.log(cuts);
  assert.ok(cuts.intact[1]>0&&cuts.intact[0]>0);assert.equal(cuts.cut[1],0);
  assert.equal(cuts.cut[0],cuts.intact[0]);assert.deepEqual(cuts.fixed,cuts.intact);
  assert.equal(cuts.flow,0);assert.ok(cuts.wet>0&&cuts.sprayPixels>30);
  await p.evaluate(()=>{
   const d=DeckDemo,f=d.duel.foe;
   for(let i=0;i<5;i++)f.hull.hit(1,2,i,2);
   for(let i=0;i<45&&!f.flood.sinking;i++)d.advance(1);
   d.advance(2);
  });
  await shot('listing');
  const result=await p.evaluate(()=>{
   const d=DeckDemo,s=d.sailing,f=d.duel.foe,scene=d.world.root.parent;
   const wasSinking=f.flood.sinking&&!f.sunk;
   d.advance(9);
   // A won encounter returns to sailing immediately. Its final result
   // lives on the recorded ship, even after the active target is cleared.
   const ended=d.battleHistory.at(-1)?.result,original={north:f.north,east:f.east,heading:f.heading};
   d.advance(8);
   const inactive=!d.duel.active;
   const visible=()=>scene.children.filter(o=>o.name==='Enemy wreck'&&o.visible);
   // The ship resumes its passage automatically after a win. Look
   // from beside the wreck before testing the distant and reverse views.
   Object.assign(s,DeckTactics.offset(original,-80,-280));d.advance(0);
   const ashore=visible().length;
   Object.assign(s,DeckTactics.offset(original,24000,24000));d.advance(0);
   const distant=visible().length;
   // Return from the other side after the original slot has been retired.
   Object.assign(s,DeckTactics.offset(original,80,280),{heading:original.heading+25});
   d.steering.heading=s.heading;d.steering.course=s.heading;
   d.advance(0);
   const wreck=visible()[0],child=wreck.children[0];
   child.updateMatrixWorld(true);
   const bed=new THREE.Box3().setFromObject(wreck.getObjectByName('Wreck seabed'));
   // A transformed bounding box overestimates a rolled hull. Measure
   // each visible voxel in world space, including yards and both masts.
   const tmp=new THREE.Matrix4(),matrix=new THREE.Matrix4();
   let low=Infinity,high=-Infinity;
   child.traverseVisible(o=>{
    if(!o.isInstancedMesh)return;
    for(let i=0;i<o.count;i++){
     o.getMatrixAt(i,tmp);matrix.multiplyMatrices(o.matrixWorld,tmp);
     const e=matrix.elements,r=(Math.abs(e[1])+Math.abs(e[5])+Math.abs(e[9]))*.5;
     low=Math.min(low,e[13]-r);high=Math.max(high,e[13]+r);
    }
   });
   const pixels=pixelDelta(()=>child.visible=false,()=>child.visible=true);
   const world=DeckTactics.offset(s,wreck.position.x-310,wreck.position.z);
   return {wasSinking,ended,inactive,ashore,distant,pixels,low,high,bed:bed.max.y,
    error:Math.hypot(world.north-original.north,world.east-original.east)};
  });
  console.log(result);await shot('wreck-return');
  assert.ok(result.wasSinking&&result.inactive);assert.equal(result.ended,'sunk');
  assert.equal(result.ashore,1);assert.equal(result.distant,0);
  assert.ok(result.error<.01&&result.pixels>100);
  assert.ok(result.high< -80&&Math.abs(result.low-result.bed)<14);
  const again=await p.evaluate(()=>{
   const d=DeckDemo;
   document.querySelector('[data-spawn=practice]').click();d.advance(.1);
   const scene=d.world.root.parent;
   const wrecks=()=>scene.children.filter(o=>o.name==='Enemy wreck'&&o.visible);
   const next={active:d.duel.active,damage:d.duel.foe.breaches,old:wrecks().length};
   const f=d.duel.foe;f.planks=0;
   Object.assign(f,DeckTactics.offset(d.sailing,-200,-370),{heading:d.sailing.heading,speed:0});
   Object.assign(d.sailing,{speed:0,sail:0,targetSail:0,anchored:true});
   for(let i=0;i<5;i++)f.hull.hit(-1,2,i,2);
   for(let i=0;i<55&&d.duel.active;i++)d.advance(1);
   d.advance(.25);
   return {...next,after:wrecks().length,ended:!d.duel.active};
  });
  console.log(again);await shot('two-wrecks');
  assert.deepEqual(again,{active:true,damage:0,old:1,after:2,ended:true});
  assert.deepEqual(errors,[]);
  fs.writeFileSync(out+'visual-check.json',JSON.stringify({cuts,result,again,errors},null,2));
 }catch(e){await shot('wreck-failure');console.error(errors);throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
