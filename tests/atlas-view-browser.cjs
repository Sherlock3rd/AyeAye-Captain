/* Exercise real browser pointer capture, touch panning and the overview
   locator. Starting a drag on a survey marker must never set a course. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
url.search='sandbox=1&scene=chart&seed=327';
const out='artifacts/atlas-view';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true});
 const errors=[],checks=[];
 const check=t=>{checks.push(t);console.log(t)};
 page.on('pageerror',e=>errors.push(e.message));
 const $=sel=>page.locator(sel),toggle=$('#chart-overview'),panel=$('#chart-panel'),locate=$('#chart-locate');
 const shot=id=>page.screenshot({path:out+'/'+id+'.png'});
 const center=async sel=>{const b=await $(sel).boundingBox();return [b.x+b.width/2,b.y+b.height/2]};
 const settle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
 const rect=()=>page.evaluate(()=>{
  const $=id=>document.getElementById(id),m=$('map-main'),w=$('map-layout'),d=$('chart-panel');
  const b=m.getBoundingClientRect(),r=w.getBoundingClientRect(),c=d.getBoundingClientRect();
  const inside=b.left>=r.left-.5&&b.right<=r.right+.5&&b.top>=r.top-.5&&b.bottom<=r.bottom+.5;
  return {mode:d.dataset.view,open:d.open,width:c.width,height:c.height,scroll:[w.scrollLeft,w.scrollTop],
   x:r.left+w.clientLeft,y:r.top+w.clientTop,w:w.clientWidth,h:w.clientHeight,
   inside,turned:m.classList.contains('turned'),sheet:[b.x,b.y,b.width,b.height],scale:m.offsetWidth/3750,
   target:DeckDemo.journal.state.target?.id||null,buttons:$('passage-choices').inert,
   overflow:d.scrollWidth-d.clientWidth>1||d.scrollHeight-d.clientHeight>1,
   text:$('chart-leg').textContent,hover:$('chart-target').textContent};
 });
 const closeTo=(actual,want,tol=2)=>assert.ok(Math.abs(actual-want)<=tol,actual+' not near '+want);
 // Test the actual canvas against the sheet, independent of the chart's
 // own coordinate conversion. Scroll and zoom must preserve the same pixel.
 const paper=async()=>{
  const q=await page.evaluate(()=>{
   const canvas=document.getElementById('chart'),t=canvas.getContext('2d').getTransform();
   const wrap=document.getElementById('map-layout'),w=wrap.getBoundingClientRect();
   const sheet=document.getElementById('map-main').getBoundingClientRect(),b=canvas.getBoundingClientRect();
   return {size:[canvas.width,canvas.height],viewport:[wrap.clientWidth,wrap.clientHeight],
    aligned:[b.left-w.left-wrap.clientLeft,b.top-w.top-wrap.clientTop,b.width-wrap.clientWidth,b.height-wrap.clientHeight],
    error:[b.left+t.e*b.width/canvas.width-sheet.left,b.top+t.f*b.height/canvas.height-sheet.top,
     t.a*3750*b.width/canvas.width-sheet.width,t.d*1080*b.height/canvas.height-sheet.height]};
  });
  for(const k of [0,1])assert.ok(q.size[k]>=2*q.viewport[k]-1&&q.size[k]<=4096,JSON.stringify(q));
  for(const n of [...q.aligned,...q.error])closeTo(n,0,1);
 };
 const noTravel=async()=>{
  const v=await rect();assert.ok(v.open);assert.equal(v.target,null);assert.equal(v.overflow,false);
  if(v.mode==='leg')await paper();
 };
 const overview=async(width,height)=>{
  await toggle.tap();await settle();
  const v=await rect();
  assert.equal(v.mode,'overview');assert.equal(v.buttons,true);
  assert.ok(v.inside,'sheet clipped '+JSON.stringify(v));assert.equal(v.turned,v.h>v.w);
  closeTo(v.width,width);closeTo(v.height,height);
  assert.ok(Math.abs(v.sheet[2]-v.w)<2||Math.abs(v.sheet[3]-v.h)<2);
  assert.equal(v.text,'37 座岛 · 35 条航道 · 2 片海域');await noTravel();
  return v;
 };
 const resize=async(width,height)=>{await page.setViewportSize({width,height});await settle()};
 const nearView=(a,b)=>{closeTo(a.scale,b.scale,.002);a.scroll.forEach((x,i)=>closeTo(x,b.scroll[i]))};
 const marker='[data-route="ruin-0"]';
 const cdp=await page.context().newCDPSession(page);
 const touch=(type,ps)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:ps.map(([x,y],id)=>({x,y,id:id+1}))});
 try{
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
  await panel.waitFor({timeout:90000});await $('#game-loading').waitFor({state:'hidden',timeout:90000});await settle();
  assert.deepEqual(errors,[]);await paper();
  // This rehearsal signs one dive. Unsigned sites must not leave hit targets.
  assert.deepEqual(await $('#passage-choices button').evaluateAll(bs=>bs.map(b=>b.dataset.route).sort()),
   ['b','fish-1','fishing','island-4','ruin-0']);
  const start=await rect();
  assert.equal(start.mode,'leg');assert.ok(start.scale>1.55);assert.match(start.text,/晨潮港.*铁湾港/);
  await shot('leg-desktop');
  const [x,y]=await center(marker);
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x-188,y-80,{steps:6});await page.mouse.up();
  let v=await rect();closeTo(v.scroll[0]-start.scroll[0],188);closeTo(v.scroll[1]-start.scroll[1],80);
  await noTravel();check('Dragging a route button moves the sheet without starting navigation.');
  const at=[v.x+v.w*.55,v.y+v.h*.4];
  const anchor=v=>at.map((a,i)=>(a-v.sheet[i])/v.scale);
  await page.mouse.move(...at);await page.mouse.wheel(0,-105);
  await page.waitForFunction(width=>document.querySelector('#map-main').offsetWidth>width+10,v.sheet[2]);
  const z=await rect();assert.ok(z.scale>v.scale);
  anchor(v).forEach((x,i)=>closeTo(anchor(z)[i],x,1));
  await $('#chart-in').click();assert.ok((await rect()).scale>z.scale);
  await $('#chart-out').click();await shot('panned');
  const before=await rect();
  await overview(1440,900);await shot('overview-desktop');
  await toggle.tap();await settle();nearView(await rect(),before);
  await locate.click();nearView(await rect(),start);
  await page.keyboard.press('ArrowRight');closeTo((await rect()).scroll[0]-start.scroll[0],72);
  await page.keyboard.press('Home');nearView(await rect(),start);
  check('Pointer-anchored wheel zoom, buttons, arrows, Home, overview return and locate pass.');
  for(const [width,height] of [[320,568],[568,320],[844,390],[768,1024],[1280,720],[390,844]]){
   await resize(width,height);
   const local=await rect();await noTravel();
   assert.ok(local.scale>=(height<360?.519:height<410?.66:.779));
   const [mx,my]=await center(marker);
   assert.ok(mx>local.x&&mx<local.x+local.w&&my>local.y&&my<local.y+local.h,'hidden job '+width);
   await shot('leg-'+width);
   const all=await overview(width,height);await shot('overview-'+width);
   // Locate the unselectable fifth stage by touching the sheet, in
   // either orientation. A view change cannot unlock that destination.
   const [a,b]=[.60,.47],u=all.turned?b:a,k=all.turned?1-a:b;
   await page.touchscreen.tap(all.sheet[0]+all.sheet[2]*u,all.sheet[1]+all.sheet[3]*k);await settle();
   const detail=await rect();
   assert.equal(detail.mode,'leg');await noTravel();
   closeTo((detail.scroll[0]+detail.w/2)/detail.scale,3750*a,6);
   const top=Math.max(0,Math.min(detail.scale*1080-detail.h,1080*b*detail.scale-detail.h/2));
   closeTo(detail.scroll[1],top,5);
   await locate.tap();await settle();nearView(await rect(),local);
   check('Full chart, tap to inspect and reset at '+width+'×'+height+'.');
  }
  const phone=await rect(),[tx,ty]=await center(marker);
  await touch('touchStart',[[tx,ty]]);
  await touch('touchMove',[[tx-9,ty]]);await touch('touchMove',[[tx-107,ty+13]]);await touch('touchEnd',[]);
  await settle();await noTravel();closeTo((await rect()).scroll[0]-phone.scroll[0],107,3);
  await touch('touchStart',[[140,400],[228,400]]);
  await touch('touchMove',[[110,400],[258,400]]);await touch('touchMove',[[100,400],[268,400]]);
  await touch('touchEnd',[]);await settle();await noTravel();
  assert.ok((await rect()).scale>phone.scale*1.6,'pinch was ignored');
  await touch('touchStart',[[100,420]]);await touch('touchMove',[[60,420]]);await touch('touchCancel',[]);
  await locate.tap();await settle();nearView(await rect(),phone);
  check('Touch drag, pinch, cancellation and recentering preserve the voyage.');
  await overview(390,844);
  await resize(844,390);v=await rect();assert.ok(v.inside&&!v.turned);
  await resize(390,844);v=await rect();assert.ok(v.inside&&v.turned);
  await $('#chart-close').tap();assert.equal(await panel.isVisible(),false);
  await $('#map-open').tap();await settle();
  nearView(await rect(),phone);await noTravel();assert.equal((await rect()).mode,'leg');
  const [rx,ry]=await center(marker);
  await touch('touchStart',[[rx,ry]]);await touch('touchMove',[[rx+2,ry+1]]);await touch('touchEnd',[]);
  await panel.waitFor({state:'hidden',timeout:6000});
  assert.equal((await rect()).target,'ruin-0');
  await $('#map-open').tap();await settle();
  assert.match((await rect()).text,/晨潮港.*铁湾港/);
  await overviewWhileSailing();
  // The direct bearing to each southern fork would rotate the hull into
  // the pier. Test a real cast-off after inspecting the full sheet.
  for(const [origin,goal] of [['a','island-4'],['b','island-7']]){
   const scene=new URL(url.href);
   scene.searchParams.set('origin',origin);scene.searchParams.set('leg',origin+'>'+goal);
   await page.goto(scene.href,{waitUntil:'domcontentloaded',timeout:120000});
   await panel.waitFor({timeout:90000});await $('#game-loading').waitFor({state:'hidden',timeout:90000});
   await settle();await toggle.tap();await settle();await toggle.tap();await settle();
   assert.deepEqual(await page.evaluate(()=>DeckHarborGeometry.shipHits(DeckDemo.sailing,8)),[]);
   await $('[data-route="'+goal+'"]').tap();
   await panel.waitFor({state:'hidden',timeout:6000});
   assert.equal((await rect()).target,goal);
   assert.equal(await page.evaluate(()=>DeckDemo.checkpoint.available),false);
  }
  check('Both harbour rehearsals clear the quay and can start a turn onto a southern branch.');
  for(const [w,h] of [[568,320],[844,390]]){
   await page.setViewportSize({width:w,height:h});
   const scene=new URL(url.href);
   const branch=await page.evaluate(()=>{
    const A=DeckPassage;
    const rise=e=>Math.abs(A.project(e.from).y-A.project(e.to).y);
    const steep=A.links.filter(e=>e.from.boat&&e.to.boat).sort((a,b)=>rise(b)-rise(a))[0];
    return {origin:steep.from.id,goal:steep.to.id,id:steep.id};
   });
   scene.searchParams.set('origin',branch.origin);scene.searchParams.set('leg',branch.id);
   await page.goto(scene.href,{waitUntil:'domcontentloaded',timeout:120000});
   await panel.waitFor({timeout:90000});await $('#game-loading').waitFor({state:'hidden',timeout:90000});
   await page.evaluate(id=>{
    const d=DeckDemo,j=d.journal,r=j.passage,e=DeckPassage.link(id);
    document.querySelector('#chart-panel').close();
    r.state.leg={id:e.id,to:e.to.id,back:false,locked:true,serial:1,seen:[],spawned:e.enemies,danger:e.danger};
    j.state.target={...e.to};document.querySelector('#map-open').click();
   },branch.id);
   await settle();
   const v=await rect(),b=await $('[data-route="'+branch.goal+'"]').boundingBox();
   assert.ok(b.width>=48&&b.y>=v.y-.5&&b.y+b.height<=v.y+v.h+.5,JSON.stringify({v,b}));
  }
  check('The steep branch keeps the entire destination button on screen in landscape.');
  const finish=new URL(url.href);
  finish.searchParams.set('origin','island-14');finish.searchParams.set('leg','island-14>island-17');
  await page.goto(finish.href,{waitUntil:'domcontentloaded',timeout:120000});
  await panel.waitFor({timeout:90000});await $('#game-loading').waitFor({state:'hidden',timeout:90000});
  const last=$('[data-route="island-17"]');
  assert.equal(await last.getAttribute('aria-label'),'拉夫坦路-传说中的大秘宝 · 船厂 · 落锚获得风纹帆布 +3');
  for(const [w,h] of [[568,320],[320,568]]){
   await resize(w,h);await last.focus();await settle();
   const v=await rect();assert.match(v.hover,/拉夫坦路-传说中的大秘宝.*危险航段/);
   assert.equal(v.overflow,false);await shot('last-island-'+w);
  }
  await last.tap();await panel.waitFor({state:'hidden',timeout:6000});
  assert.equal((await rect()).target,'island-17');
  check('The final island keeps its complete name, danger notice and touch target.');
  assert.deepEqual(errors,[]);
  check('Rotation, reopen, finger jitter, route selection and an active course through overview pass.');
 }catch(e){await shot('failure').catch(()=>{});throw e}
 finally{
  fs.writeFileSync(out+'/results.json',JSON.stringify({checks,errors},null,2));await browser.close();
 }
 async function overviewWhileSailing(){
  await toggle.tap();await settle();const v=await rect();assert.equal(v.mode,'overview');assert.equal(v.target,'ruin-0');
  await toggle.tap();await settle();assert.equal((await rect()).target,'ruin-0');
 }
})().catch(e=>{console.error(e);process.exitCode=1});
