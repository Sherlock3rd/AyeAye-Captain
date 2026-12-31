/* Exercise the two open seas from both shores. Tap in screen space, then
   compare the actual world-space order with the intended chart position. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
const out='artifacts/atlas-water';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:['--enable-unsafe-swiftshader','--disable-accelerated-2d-canvas']});
 const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true});
 const errors=[],checks=[];
 page.on('pageerror',e=>errors.push(e.message));
 const $=id=>page.locator('#'+id),panel=$('chart-panel');
 const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 const shot=name=>page.screenshot({path:out+'/'+name+'.png'});
 const order=()=>page.evaluate(()=>DeckDemo.journal.state.target);
 async function point(sea,u,v){
  return page.evaluate(({sea,u,v})=>{
   const sheet=document.getElementById('map-main'),r=sheet.getBoundingClientRect();
   const map=document.getElementById('map-layout').getBoundingClientRect();
   const x=sea.x+sea.rx*u,y=sea.y+sea.ry*v;
   const a=(115+3520*x/DeckPassage.length)/3750,b=(540-400*y/DeckPassage.extent.top)/1080;
   const turned=sheet.classList.contains('turned');
   const left=r.left+r.width*(turned?b:a),top=r.top+r.height*(turned?1-a:b);
   const hit=document.elementFromPoint(left,top);
   return {x,y,left,top,hit:hit?.dataset.route||hit?.id,
    visible:left>=map.left&&left<=map.right&&top>=map.top&&top<=map.bottom,
    unitsPerPixel:Math.max(DeckPassage.length*3750/(3520*r.width),DeckPassage.extent.top*1080/(400*r.height))};
  },{sea,u,v});
 }
 const tap=async p=>{
  assert.ok(p.visible,JSON.stringify(p));assert.equal(p.hit,'map-main');
  await page.touchscreen.tap(p.left,p.top);await settle();
 };
 // Sample the ring in chart coordinates, outside the central skull.
 // Its colour changes when the current voyage records this encounter.
 const riskInk=q=>page.evaluate(q=>{
  const c=document.getElementById('chart'),frame=c.getBoundingClientRect();
  const sheet=document.getElementById('map-main').getBoundingClientRect();
  const dx=sheet.width/3750*c.width/frame.width,dy=sheet.height/1080*c.height/frame.height;
  const sx=3520/DeckPassage.length,sy=400/DeckPassage.extent.top;
  const x=Math.round((115+sx*q.x)*dx+(sheet.left-frame.left)*c.width/frame.width);
  const y=Math.round((540-sy*q.y)*dy+(sheet.top-frame.top)*c.height/frame.height);
  const rx=Math.ceil(q.r*sx*dx),ry=Math.ceil(q.r*sy*dy);
  const pixels=c.getContext('2d').getImageData(x-rx,y-ry,2*rx,2*ry).data;
  let count=0,red=0;
  for(let j=0;j<ry*2;j++)for(let i=0;i<rx*2;i++){
   const d=Math.hypot(i/rx-1,j/ry-1);
   if(d>.75&&d<.94){red+=pixels[(j*rx*2+i)*4];count++}
  }
  return Math.round(red/count);
 },q);
 async function inspect(shore,width,height){
  await page.setViewportSize({width,height});
  const {from,to,back,name}=shore,origin=back?to:from,goal=back?from:to;
  url.search=new URLSearchParams({sandbox:1,scene:'chart',seed:327,origin,leg:from+'>'+to});
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
  await panel.waitFor({timeout:90000});await $('game-loading').waitFor({state:'hidden',timeout:90000});
  await page.mouse.move(0,0);
  const data=await page.evaluate(()=>{
   const d=DeckDemo,r=d.journal.passage,e=r.available().find(q=>q.sea);
   if(!d.paused)document.getElementById('pause').click();
   return {current:r.current().id,sea:e.sea,other:DeckPassage.crossings.find(q=>q!==e).sea,
    islands:e.islands.map(p=>({id:p.id,name:p.name,fixed:DeckPassage.nodes.includes(p),available:r.choices().includes(p)})),
    fixed:!!e.track,listed:DeckPassage.links.includes(e),sites:e.sites.filter(r.charted).map(q=>q.id)};
  });
  assert.equal(data.current,origin);assert.equal(data.sea.name,name);
  assert.ok(!data.fixed&&!data.listed);
  assert.ok(data.sea.polygon.length>8);
  assert.equal(data.islands.length,data.sea.id==='azure'?4:5);
  assert.ok(data.islands.every(p=>p.available&&!p.fixed));
  assert.equal(data.sea.hazards.length,2);
  assert.match(await $('chart-hint').innerText(),/骷髅船/);
  assert.ok(await panel.evaluate(p=>p.scrollWidth<=p.clientWidth+1&&p.scrollHeight<=p.clientHeight+1));
  for(const q of data.sea.hazards){
   assert.equal(await page.locator('[data-route="'+q.id+'"]').count(),0);
   assert.ok(await riskInk(q)>70,'missing encounter range '+q.id);
  }
  assert.ok((await $('chart-leg').innerText()).includes(name));
  assert.match(await $('chart-leg').innerText(),/到访 0\//);
  assert.match(await $('chart-hint').innerText(),/海面/);
  await settle();
  const tag=data.sea.id+'-'+width;
  const bounds=await $('map-layout').boundingBox();
  const buttons=[];
  for(const id of [goal,...data.sites,...data.islands.map(p=>p.id)]){
   const pin=page.locator('[data-route="'+id+'"]'),b=await pin.boundingBox();
   assert.ok(b&&b.width>=40&&b.height>=40&&b.x>=bounds.x-.5&&b.y>=bounds.y-.5&&
    b.x+b.width<=bounds.x+bounds.width+.5&&b.y+b.height<=bounds.y+bounds.height+.5,
    JSON.stringify({tag,id,b,bounds}));
   const x=b.x+b.width/2,y=b.y+b.height/2;
   assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.dataset.route,{x,y}),id);
   for(const q of buttons)assert.ok(Math.hypot(x-q.x,y-q.y)>(q.w+b.width)/2-.5,tag+' '+id+' overlaps '+q.id);
   buttons.push({id,x,y,w:b.width});
   const island=data.islands.find(p=>p.id===id);
   if(island)assert.ok((await pin.getAttribute('aria-label')).includes('海岛停靠 · '+island.name));
  }
  await shot(tag+'-shore');
  // Overview may inspect any sea. Neither that tap nor a subsequent tap on
  // the other sea can issue a sailing order from the current anchorage.
  await $('chart-overview').tap();await settle();
  await shot(tag+'-overview');
  await tap(await point(data.other,0,0));
  assert.equal(await panel.getAttribute('data-view'),'leg');
  await tap(await point(data.other,0,0));
  assert.equal(await order(),null);assert.ok(await panel.isVisible());
  assert.ok((await $('chart-target').innerText()).includes(data.other.name));
  await $('chart-locate').tap();await settle();
  // Moving a finger off a selectable island never issues an order.
  const first=data.islands[back?data.islands.length-1:0],next=data.islands[back?0:data.islands.length-1];
  const anchor=buttons.find(b=>b.id===first.id);
  await page.mouse.move(anchor.x,anchor.y);await page.mouse.down();
  await page.mouse.move(anchor.x+45,anchor.y+8,{steps:4});await page.mouse.up();await settle();
  assert.equal(await order(),null);assert.ok(await panel.isVisible());
  await $('chart-locate').tap();await settle();
  const mid=await point(data.sea,0,0);
  await page.mouse.move(mid.left,mid.top);await page.mouse.down();
  await page.mouse.move(mid.left+42,mid.top+8,{steps:5});await page.mouse.up();await settle();
  assert.equal(await order(),null);assert.ok(await panel.isVisible());
  await $('chart-locate').tap();await settle();
  await $('chart-in').tap();await settle();
  const aim=await point(data.sea,.13,-.08);
  await tap(aim);await panel.waitFor({state:'hidden',timeout:6000});
  const result=await page.evaluate(()=>{
   const j=DeckDemo.journal,r=j.passage;
   return {id:j.state.target.id,...DeckPassage.project(j.state.target),area:r.active().sea.id,back:r.state.leg.back};
  });
  assert.equal(result.id,'sea-point');assert.equal(result.area,data.sea.id);assert.equal(result.back,back);
  const error=Math.hypot(aim.x-result.x,aim.y-result.y)/aim.unitsPerPixel;
  assert.ok(error<2,JSON.stringify({aim,result,error}));
  // A selected point remains a single mark on an otherwise unlined sea.
  await $('map-open').evaluate(b=>b.click());await settle();
  assert.match(await $('chart-target').innerText(),/自选水面/);
  const marker=await page.evaluate(()=>{
   const canvas=document.getElementById('chart'),t=DeckDemo.journal.state.target;
   const {x,y}=DeckPassage.project(t);
   const sheet=document.getElementById('map-main').getBoundingClientRect(),frame=canvas.getBoundingClientRect();
   const left=sheet.left+(115+3520*x/DeckPassage.length)*sheet.width/3750;
   const top=sheet.top+(540-400*y/DeckPassage.extent.top)*sheet.height/1080;
   const u=Math.round((left-frame.left)*canvas.width/frame.width);
   const v=Math.round((top-frame.top)*canvas.height/frame.height);
   const pixels=canvas.getContext('2d').getImageData(u-22,v-22,44,44).data;
   let gold=0;
   for(let i=0;i<pixels.length;i+=4)if(pixels[i]>225&&pixels[i+1]>165&&pixels[i+2]<158)gold++;
   return gold;
  });
  assert.ok(marker>45,'missing free-bearing mark at the selected point');
  await shot(tag+'-bearing');
  const old=await order();
  await $('chart-overview').tap();await settle();await tap(await point(data.sea,0,0));
  assert.deepEqual(await order(),old);
  await $('chart-locate').tap();await settle();
  // The skull is ink on the water. It must not absorb a tap or replace
  // the chosen bearing with a separate automatic stop.
  const q=data.sea.hazards[back?1:0],sea=data.sea;
  await tap(await point(sea,(q.x-sea.x)/sea.rx,(q.y-sea.y)/sea.ry));
  await panel.waitFor({state:'hidden',timeout:6000});
  assert.equal((await order()).id,'sea-point');
  assert.ok(await page.evaluate(q=>DeckWorld.dist(q,DeckDemo.journal.state.target)<q.r*.15,q));
  await $('map-open').evaluate(b=>b.click());await settle();
  assert.match(await $('chart-target').innerText(),/可能遭遇骷髅船/);
  const fresh=await riskInk(q);
  await page.evaluate(id=>DeckDemo.journal.passage.state.leg.seen.push(id),q.id);
  await $('chart-locate').tap();await settle();
  const faded=await riskInk(q);
  assert.ok(faded<fresh-10,JSON.stringify({q,fresh,faded}));
  assert.match(await $('chart-target').innerText(),/本程已遭遇骷髅船/);
  await shot(tag+'-encountered');
  // Select an island, put the ship at the anchorage and let the passage
  // register the actual visit. A visit never advances the main route.
  const islandPin=p=>page.locator('[data-route="'+p.id+'"]');
  await islandPin(first).tap();await panel.waitFor({state:'hidden',timeout:6000});
  assert.equal((await order()).id,first.id);
  assert.deepEqual(await page.evaluate(id=>{
   const d=DeckDemo,j=d.journal,r=j.passage,p=DeckPassage.siteById(id);
   r.state.leg.spawned=r.active().enemies;
   Object.assign(d.sailing,{north:p.north,east:p.east,speed:0,anchored:true});
   r.update(0);
   return [r.current().id,r.siteHere()?.id,!!r.state.visits[id]];
  },first.id),[origin,first.id,true]);
  await $('map-open').evaluate(b=>b.click());await settle();
  assert.match(await $('chart-leg').innerText(),/到访 1\//);
  assert.equal(await islandPin(first).count(),0);
  await shot(tag+'-visited');
  await islandPin(next).tap();await panel.waitFor({state:'hidden',timeout:6000});
  assert.equal((await order()).id,next.id);
  await $('map-open').evaluate(b=>b.click());await settle();
  await page.locator('[data-route="'+goal+'"]').tap();await panel.waitFor({state:'hidden',timeout:6000});
  assert.equal((await order()).id,goal);
  assert.deepEqual(errors,[]);
  checks.push({name,origin,goal,width,height,islands:data.islands.length,stops:[first.name,next.name],
   danger:q.name,fresh,faded,errorPixels:+error.toFixed(3)});
  console.log('Verified',JSON.stringify(checks.at(-1)));
 }
 try{
  for(const [from,to,name,sizes] of [
   ['island-19','island-20','澄蓝海',[[1440,900],[390,844]]],
   ['island-23','island-24','暮光海',[[320,568],[568,320]]]
  ])for(const [i,[w,h]] of sizes.entries())await inspect({from,to,name,back:i===1},w,h);
 }catch(e){await shot('failure').catch(()=>{});throw e}
 finally{fs.writeFileSync(out+'/results.json',JSON.stringify({errors,checks},null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
