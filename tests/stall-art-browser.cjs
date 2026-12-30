/* Compare real in-game trade pairs. NPC images must stay transparent and
   unclipped above the counter. Only the returning dockhand is mirrored. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
for(const [k,v]of Object.entries({sandbox:1,scene:'trade',place:'stall',seed:327}))url.searchParams.set(k,v);
const dir=process.env.STALL_ART||'artifacts/market-stall/art';
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true,reducedMotion:'reduce'});
 const errors=[],metrics=[];
 page.on('pageerror',e=>errors.push(e.stack));
 try{
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:180000});
  await page.locator('#game-loading').waitFor({state:'hidden',timeout:120000});await page.locator('#stall-queue').waitFor();
  const ids=await page.evaluate(()=>DeckDemo.ports.stall.status().list.sort((a,b)=>a.portrait-b.portrait).map(g=>g.key));
  assert.equal(ids.length,10);
  for(const [width,height] of [[1440,900],[390,844],[320,568],[844,390]]){
   await page.setViewportSize({width,height});
   const faces=[];
   for(const [i,key]of ids.entries()){
    const result=await page.evaluate(async k=>{
     const d=DeckDemo;d.ports.stall.select(k);d.portView.render(true);
     const $=sel=>document.querySelector(sel),r=sel=>$(sel).getBoundingClientRect();
     $('#port-panel').scrollTop=0;
     const photo=$('.stall-figure img'),g=d.ports.stall.status().active;
     await photo.decode();
     await new Promise(resolve=>requestAnimationFrame(resolve));
     const shape=r('#stall-window'),figure=r('.stall-figure'),captain=r('.stall-captain'),talk=r('.stall-talk');
     const tilt=sel=>getComputedStyle($(sel)).transform;
     const drawn=Math.min(figure.height,figure.width*1.5);
     const ok=photo.naturalWidth===1024&&photo.naturalHeight===1536&&photo.src===DeckCharacterArt.urls[DeckStall.portraits[g.portrait]]
      &&$('.stall-talk b').textContent===g.name&&tilt('.stall-captain')==='none'&&(tilt('.stall-figure')!=='none')===(g.portrait===0);
     return {name:g.name,portrait:g.portrait,ok,role:g.carries?'both':'buyer',
      visible:(shape.bottom-figure.top)/drawn,clearance:Math.min(talk.left-captain.right,figure.left-talk.right),
      margin:Math.min(figure.top-shape.top,captain.top-shape.top,shape.right-figure.right,captain.left-shape.left),
      speech:Math.min(talk.top-shape.top,shape.bottom-talk.bottom),
      overflow:$('#port-panel').scrollWidth-$('#port-panel').clientWidth,
      clip:{x:shape.left,y:shape.top,width:shape.width,height:shape.height}};
    },key);
    const entry={width,height,...result};metrics.push(entry);
    const bytes=await page.screenshot({clip:result.clip,animations:'disabled'});
    faces.push(bytes.toString('base64'));
    if(i===0||i===8||i===9)await page.screenshot({path:path.join(dir,result.role+'-'+width+'-'+i+'.png'),animations:'disabled'});
   }
   const gallery=await browser.newPage({viewport:{width:Math.ceil(metrics.at(-1).clip.width*2)+20,height:Math.ceil(metrics.at(-1).clip.height*5+42)}});
   await gallery.setContent('<style>*{margin:0}body{background:#132326;display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:6px} img{width:100%;display:block}</style>'+
    faces.map(data=>'<img src="data:image/png;base64,'+data+'">').join(''));
   await gallery.screenshot({fullPage:true,path:path.join(dir,'cast-'+width+'.png')});
   await gallery.close();console.log(width+'px · 10 guests captured');
  }
  fs.writeFileSync(path.join(dir,'metrics.json'),JSON.stringify(metrics,null,2));
  assert.deepEqual(errors,[]);
  const bad=metrics.filter((x,i)=>x.portrait!==i%10||!x.ok||x.clearance< -1||x.margin< -1||x.overflow>1||x.speech< -1||x.visible<.77||x.visible>1.03);
  assert.equal(bad.length,0,JSON.stringify(bad.slice(0,2)));
  console.log('Ten identities, mirrored docker, original captain, natural dimensions, sightlines, waist and title clearance passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
