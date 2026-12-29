/* Offline icon contract. Run from the project root after node build-decks.cjs.
   All test captures use a new context with no access to the captain's save. */
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const dir=process.env.ICON_QA||'artifacts/maritime-icons';
const html=process.env.ICON_GAME||'decks.html';
const report={file:html,checks:[],errors:[]};
const check=(condition,name)=>{assert.ok(condition,name);report.checks.push(name);console.log('PASS',name)};
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
 p.setDefaultTimeout(55000);
 await p.context().setOffline(true);
 p.on('pageerror',err=>report.errors.push(err.message));
 p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,170))});
 const shot=async name=>{await p.screenshot({path:path.join(dir,name+'.png'),animations:'disabled',timeout:90000})};
 const tap=sel=>p.locator(sel).tap();
 const viewport=async(width,height)=>{
  await p.setViewportSize({width,height});
  await p.evaluate(()=>{DeckDemo.advance(0);return new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))});
 };
 const load=async scene=>{
  const url=pathToFileURL(path.resolve(html));
  url.search='?sandbox=1&scene='+scene+'&seed=171&origin=a'+(['outfit','trench'].includes(scene)?'&place=harvest-1':'');
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:200000});
  await p.waitForFunction(()=>window.DeckDemo&&window.DeckIcons,null,{timeout:150000});
  await p.locator('#game-loading').waitFor({state:'hidden',timeout:150000});
  if(process.env.ICON_THEME)await p.addStyleTag({path:path.resolve(process.env.ICON_THEME)});
  await p.evaluate(()=>{if(!DeckDemo.paused)document.querySelector('#pause').click();DeckDemo.advance(0)});
 };
 const fit=async (selectors,name)=>{
  const issues=await p.evaluate((selectors)=>{
   const errors=[];
   for(const e of document.querySelectorAll(selectors)){
    const r=e.getBoundingClientRect();if(!r.width||!r.height||getComputedStyle(e).visibility!=='visible')continue;
    if(e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2||r.left< -1||r.right>innerWidth+1)errors.push([e.id||e.dataset.order||e.innerText.slice(0,15),r.left,r.right,e.clientWidth,e.scrollWidth,e.clientHeight,e.scrollHeight]);
   }
   return errors;
  },selectors);
  assert.deepEqual(issues,[],name+' '+JSON.stringify(issues));report.checks.push(name);
 };
 await load('route');
 const info=await p.evaluate(async()=>{
  const bad=[],seen=[],blank=[],canvas=document.createElement('canvas');canvas.width=canvas.height=40;
  const g=canvas.getContext('2d',{willReadFrequently:true});
  const count=()=>{
   const d=g.getImageData(0,0,40,40).data;
   let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>100)n++;return n;
  };
  const decoded=await Promise.all(DeckIcons.ids.map(async id=>{
   const url=DeckIcons.src(id),img=new Image();img.src=url;
   try{await img.decode();return {id,img}}catch{bad.push(id);return null}
  }));
  for(const cell of decoded){
   if(!cell)continue;const {id,img}=cell;
   g.clearRect(0,0,40,40);g.drawImage(img,0,0,40,40);const n=count();
   if(n<22||n>1590)blank.push([id,n]);
   seen.push([id,img.naturalWidth,img.naturalHeight,n]);
  }
  const marks=[];
  g.save();g.translate(20,20);
  for(const n of DeckWorld.waypoints){g.clearRect(-20,-20,40,40);if(!DeckIcons.landmark(g,n.feature||n.id)||!count())marks.push(n.id);}
  g.restore();
  const items=DeckGoods.list.map(g=>g.id),fish=DeckAdventure.species.map(s=>s.id),kit=DeckDiveGear.catalogue.map(g=>g.id);
  const missing=[...items,...fish,...kit].filter(id=>!DeckIcons.has(id));
  const goods=new Set(items.map(DeckCargoArt.src)).size;
  const unresolved=[...document.querySelectorAll('.cargo-pixel:not([data-ink])')].map(e=>e.parentElement.id);
  const crewIcon=document.querySelector('#routine-open img')?.dataset.ink;
  return {bad,blank,marks,missing,unresolved,crewIcon,distinct:goods,goods:items.length,fish:fish.length,kit:kit.length,mapTotal:DeckWorld.waypoints.length,seen};
 });
 report.icons=info;
 check(!info.bad.length&&!info.blank.length,info.seen.length+' decoded non-empty transparent icons');
 check(!info.marks.length,info.mapTotal+' chart seals draw on canvas');
 check(!info.missing.length&&info.goods===info.distinct,info.goods+' unique goods, '+info.fish+' catch records and '+info.kit+' equipment items');
 check(!info.unresolved.length&&info.crewIcon==='hudCrew','crew badge and labelled cargo sprites');
 await viewport(320,568);
 const weather=await p.evaluate(()=>{
  const $=id=>document.getElementById(id),speed=$('hud-speed'),line=$('hud-weather');
  const before=[speed.textContent,line.textContent];speed.textContent='14.5 节';line.textContent='交叉浪 · 双礁潮口';
  const result=[line.offsetHeight,parseFloat(getComputedStyle(line).lineHeight)];[speed.textContent,line.textContent]=before;return result;
 });
 check(weather[0]<=Math.ceil(weather[1])+1,'weather stays on one line at 320px');
 await fit('#bottom-nav button,#layers button,#gold-resource button,#helm-toggle','320 px HUD bounds');
 await tap('#map-open');await p.locator('#chart-panel[open]').waitFor();
 await shot('chart-touch');await tap('#chart-close');
 await tap('#warehouse-open');await p.locator('#life-panel[open]').waitFor();
 await viewport(1440,900);await tap('#catch-book-open');await p.locator('#catch-book[open]').waitFor();
 check(await p.locator('#catch-grid .undiscovered').count()===30,'30 unknown silhouettes');
 await shot('catch-locked');await tap('#catch-book-close');
 await p.evaluate(()=>{for(const d of DeckAdventure.species)DeckAdventure.record(DeckDemo.life.collection,{id:d.id,cm:d.minCm,kg:d.minKg},2)});
 await tap('#catch-book-open');await p.waitForFunction(()=>document.querySelectorAll('#catch-grid .ink-specimen:not(.undiscovered)').length===30);
 await p.evaluate(()=>Promise.all([...document.querySelectorAll('#catch-grid image')].map(e=>{const img=new Image();img.src=e.getAttribute('href');return img.decode()})));
 await shot('catch-illustrated');
 await p.locator('#catch-grid button').nth(29).tap();
 check(await p.locator('#catch-detail image').getAttribute('data-ink')==='catch-30','catch tile and selected specimen agree');
 await shot('catch-detail');await tap('#catch-book-close');await tap('#warehouse-close');
 await tap('#journal-open');await tap('#journal-tab-mission');
 check(await p.locator('#journal-tab-mission').getAttribute('aria-selected')==='true','journal tabs still activate');
 await shot('log');await tap('#captain-log-close');
 await p.locator('#routine-open').tap();await p.locator('#routine-panel[open]').waitFor();await shot('crew');await tap('#routine-panel-header button');
 await load('battle');await p.locator('#tactical-toggle').tap();await p.locator('#tactical-more').waitFor({state:'visible'});
 for(const [w,h] of [[1440,900],[390,844],[320,568],[844,390]]){
  await viewport(w,h);await fit('#maneuvers [data-order],#tactical-toggle','battle commands '+w);await shot('tactics-'+w);
 }
 await viewport(390,844);await load('outfit');
 const equipped=await p.evaluate(()=>[...document.querySelectorAll('button[data-equip]')].map(b=>[b.dataset.equip,b.querySelector('img')?.dataset.ink]));
 check(equipped.length===6&&equipped.every(([a,b])=>a===b),'six kit buttons match equipment IDs');
 await tap('button[data-equip="fins"]');check(await p.locator('.kit-slots img[data-ink="fins"]').count()>0,'tap to equip fins');
 await shot('gear-selected');
 await load('trench');
 check(await p.locator('#dive-air img').getAttribute('data-ink')==='tank'&&await p.locator('#dive-burst img').getAttribute('data-ink')==='fins','air cylinder and burst fins');
 await shot('trench');await p.close();
 assert.deepEqual(report.errors,[]);
 }finally{fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
