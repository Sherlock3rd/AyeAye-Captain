/* Compare a single actual WebGL frame with and without only the live puppet
 * projections. A present-but-buried decal does not pass this check. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
const source=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')).href);
source.searchParams.set('play','voyage');
const out='artifacts/v052-cast'+(process.env.GAME_URL?'-online':'');
fs.mkdirSync('artifacts',{recursive:true});
async function compare(p,scene){
 const result=await p.evaluate(()=>{
  const d=DeckDemo,scene=d.world.root.parent,camera=d.camera,base=document.querySelector('#stage');
  let render;const prev=scene.onBeforeRender;
  scene.onBeforeRender=function(r,...args){render=r;prev.call(this,r,...args)};
  d.advance(0);scene.onBeforeRender=prev;
  const list=[];scene.traverseVisible(m=>{if(m.name==='Moving crew shadow')list.push(m)});
  const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true});
  c.width=base.width;c.height=base.height;
  const take=visible=>{
   list.forEach(m=>m.material.visible=visible);render.render(scene,camera);ctx.drawImage(base,0,0);
   return ctx.getImageData(0,0,c.width,c.height).data;
  };
  const a=take(false),b=take(true);let darker=0,strong=0,gain=0;
  for(let j=0;j<a.length;j+=4){
   const diff=(a[j]+a[j+1]+a[j+2]-b[j]-b[j+1]-b[j+2])/3;
   if(diff>8){darker++;gain+=diff;if(diff>23)strong++;}
  }
  return {people:list.length,darker,strong,mean:Math.round(gain/Math.max(1,darker)),light:list[0]?.material.uniforms.strength.value};
 });
 console.log(scene,result);
 await p.screenshot({path:out+'-'+scene+'.png'});
 assert.ok(result.people>=2&&result.darker>35&&result.strong>8,scene+' should show visible anchored shadows');
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:1280,height:800}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|THREE/i.test(m.text()))errors.push(m.text().slice(0,250))});
 const tick=n=>p.evaluate(n=>DeckDemo.advance(n),n),click=s=>p.locator(s).click({timeout:8000});
 async function open(sandbox){
  const u=new URL(source);if(sandbox)u.searchParams.set('sandbox','1');
  await p.goto(u.href,{waitUntil:'domcontentloaded',timeout:120000});
  await p.waitForFunction(()=>window.DeckDemo&&document.querySelector('#game-loading').hidden);
  await p.evaluate(()=>{if(!DeckDemo.paused)document.querySelector('#pause').click()});
 }
 try{
  await open(false);await tick(9.1);
  assert.equal(await p.evaluate(()=>DeckDemo.fte.state.stage),'helm');
  assert.ok(await p.locator('#fte-briefing').isHidden());
  assert.equal(await p.locator('.guide-shade').count(),0);
  assert.ok(await p.evaluate(()=>getComputedStyle(document.querySelector('.guide-ring'),':before').animationName==='guide-gather'));
  await compare(p,'helm');
  await p.evaluate(()=>document.querySelector('#pause').click());await click('[data-turn="1"]');await tick(10.1);
  assert.ok(await p.locator('#fte-briefing').isHidden());
  await click('#handover.fte-target');await tick(8);
  await p.waitForTimeout(780);await compare(p,'rail');
  await open(true);await tick(20);
  await p.evaluate(()=>{Object.assign(DeckDemo.shoreView.orbit,{zoom:4,panX:0,panZ:790});DeckDemo.life.seconds=43200;DeckDemo.life.scale=0;});
  await p.waitForTimeout(1700);await compare(p,'quay');
  await p.evaluate(()=>{const d=DeckDemo;d.voyage.chance=0;d.routine.meeting.phase='done';d.shore.recall();d.advance(110);d.view('0');});
  await p.waitForTimeout(1800);await compare(p,'deck');
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
