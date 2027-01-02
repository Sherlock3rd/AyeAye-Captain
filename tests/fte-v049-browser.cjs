const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
fs.mkdirSync('artifacts',{recursive:true});
const executable=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const prefix='artifacts/v053-fte'+(process.env.FTE_URL?'-online':'');
const sequence={escapeCG:[7,6],giftCG:[102,6,102],transferCG:[6],nemesisCG:[7,6],crewCG:[8,2,6,7],worldCG:[100,100,7]};
const scenes={escapeCG:['deck',2],giftCG:['crew',2],transferCG:['harbor',0],nemesisCG:['nemesis'],crewCG:['harbor',1],worldCG:['board',1]};
(async()=>{const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(executable)?executable:undefined,args:['--enable-unsafe-swiftshader']});const report={runs:[],illustrations:[],errors:[]};
try{for(const width of [1440,390]){const page=await browser.newPage({viewport:{width,height:width===390?844:900},reducedMotion:'reduce'});page.setDefaultTimeout(30000);page.on('pageerror',e=>report.errors.push(e.message));
// Hold the opening wide shot before the first frame can advance during page.goto.
await page.addInitScript(()=>{
 // The split build can finish loading the game after DOMContentLoaded.
 function holdOpening(){
  if(!window.DeckDemo)return requestAnimationFrame(holdOpening);
  if(!DeckDemo.paused)document.getElementById('pause').click();
 }
 requestAnimationFrame(holdOpening);
});
const url=process.env.FTE_URL||require('url').pathToFileURL(path.resolve('decks.html')).href;await page.goto(url,{timeout:150000,waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.DeckDemo||document.querySelector('#deck-title[data-ready="true"]'));
if(await page.locator('#welcome-confirm').isVisible())await page.locator('#welcome-confirm').click();
if(await page.locator('#title-new').isVisible()){
 await page.locator('#title-new').click();
 const gender=process.env.CAPTAIN_GENDER||'male';
 await page.locator('input[name=gender][value="'+gender+'"]').check();
 await page.locator('#title-confirm').click();
 assert.equal(await page.evaluate(()=>DeckCharacterArt.captainGender),gender);
}
await page.waitForFunction(()=>window.DeckDemo);await page.locator('#game-loading').waitFor({state:'hidden'});
const dismiss=async()=>{if(await page.locator('#fte-briefing:not([data-fish=salvage],[data-fish=pearl])').isVisible()){
 assert.equal(await page.evaluate(()=>DeckDemo.fte.atSea()),false,'the cutter never pauses for a dialogue');
 await page.locator('#fte-briefing-next').evaluate(b=>b.click());
}};
await page.addLocatorHandler(page.locator('#fte-briefing:not([data-chart],[data-fish=salvage],[data-fish=pearl])'),dismiss);
const tick=async n=>{await dismiss();return page.evaluate(n=>DeckDemo.advance(n),n)},stage=()=>page.evaluate(()=>DeckDemo.fte.state.stage),shot=async key=>page.screenshot({path:prefix+'-'+width+'-'+key+'.png'});
assert.deepEqual(await page.evaluate(()=>[DeckDemo.ships.state.current,DeckDemo.sim.crew.filter(c=>!c.ashore).length,DeckDemo.sailing.targetSail,DeckDemo.sim.crew[7].name]),['cutter2',2,.5,'吉布斯']);await page.evaluate(()=>{if(!DeckDemo.paused)document.querySelector('#pause').click()});
assert.equal(await stage(),'intro');
assert.ok(await page.evaluate(()=>!document.querySelector('dialog[open]')&&DeckDemo.life.seconds===43200&&!DeckDialogueWindow.spoken()));
assert.ok(await page.locator('#debug-toggle').isVisible());
for(const id of ['#pilot-strip','#helm','#audio-toggle','#gold-resource'])assert.ok(await page.locator(id).isHidden(),id);
const span=()=>page.evaluate(()=>DeckDemo.camera.right-DeckDemo.camera.left);
const far=await span();
const caption=()=>page.evaluate(()=>{
 if(!document.querySelector('#fte-caption').hidden)throw Error('unexpected subtitle in bubble mode');
 const bubbles=[...document.querySelectorAll('#crew-speech .crew-bubble[data-kind=passage]:not([hidden])')];
 if(!bubbles.length)return;
 const b=bubbles[0],id=Number(b.dataset.speaker.slice(5)),name=b.querySelector('strong').textContent;
 const anchor=DeckDemo.speechVisible.find(q=>q.key===b.dataset.speaker);
 if(bubbles.length!==1||!b.checkVisibility()||!anchor||name!==DeckCrewNames.name(id))throw Error('wrong story bubble '+b.outerHTML);
 const {box,head}=anchor,tail=parseFloat(b.style.getPropertyValue('--tail-x'));
 if(!Number.isFinite(box.x+box.y)||box.x<7||box.x+box.width>innerWidth-7||box.y<7||box.y+box.height>innerHeight-7||
    !Number.isFinite(tail)||Math.abs(box.x+tail-head.x)>1||Math.abs((b.classList.contains('below-head')?box.y-7:box.y+box.height+7)-head.y)>1)
  throw Error('detached speech '+JSON.stringify(anchor));
 return b.textContent;
});
await tick(.4);
assert.match(await caption(),/十四封信/);await shot('start');
await tick(3.05-await page.evaluate(()=>DeckDemo.fte.state.elapsed));const near=await span();assert.ok(far>near*2);
await tick(1.85);assert.equal(await stage(),'intro');assert.ok(await page.evaluate(()=>DeckDemo.dolphins.visible));assert.equal(await span(),near);await shot('approach-end');
await tick(.15);assert.equal(await stage(),'intro');
assert.match(await caption(),/^杰克我想当面问你.*海的那头/);await shot('invitation');
await tick(3.85);assert.equal(await stage(),'intro');
await tick(.15);assert.equal(await stage(),'helm');
await page.evaluate(()=>{if(DeckDemo.paused)document.querySelector('#pause').click()});
assert.equal(await page.locator('dialog[open]').count(),0);assert.match(await caption(),/八岁.*问过我/);await shot('on-deck');
assert.equal(await page.evaluate(()=>DeckDemo.steering.owner),6);await tick(.1);assert.equal(await page.evaluate(()=>DeckDemo.steering.engaged),true);
const noGuide=async()=>{assert.equal(await page.locator('.fte-target').count(),0);assert.ok(await page.locator('#fte-focus').isHidden());};
// A quick touch and a long wait must both leave time to read the same lines.
if(width!==390)await tick(14);
assert.equal(await stage(),'helm');assert.equal(await page.evaluate(()=>DeckDemo.fte.state.manual),0);
if(width===390)await page.locator('[data-turn]').last().click();else await page.keyboard.press('d');
const passage=caption;
await tick(1);assert.match(await passage()||'',width===390?/八岁.*问过我/:/拿洗衣盆当船划/);
await tick(5);assert.match(await passage()||'',width===390?/拿洗衣盆当船划/:/我上没上你那条船/);
await tick(2);assert.equal(await stage(),'helm');await noGuide();await shot('helm');
await tick(2.1);assert.equal(await stage(),'handover');assert.equal(await page.evaluate(()=>DeckDemo.fte.state.manual),10);
assert.equal(await page.locator('dialog[open]').count(),0);
// Freeze before clicking. The input itself must start the walk, even with zero ticks.
await page.evaluate(()=>{if(!DeckDemo.paused)document.querySelector('#pause').click()});
await page.locator('#handover').click();
assert.equal(await stage(),'rail');
assert.deepEqual(await page.evaluate(()=>{const c=DeckDemo.sim.crew[6],to=c.path.at(-1);
 return [c.moving,c.climbing,to.x,to.z,DeckDemo.steering.owner]}),[true,false,210,27,null]);
await tick(.25);assert.ok(await page.evaluate(()=>DeckDemo.sim.crew[6].x>118&&DeckDemo.steering.owner===null));
assert.match(await caption(),width===390?/我上没上你那条船/:/咱俩就沉了/);
await shot('walk');
await tick(1.25);assert.equal(await stage(),'rail');
assert.equal(await page.evaluate(()=>DeckDemo.steering.owner),7);await shot('joke');
await tick(1.2);assert.ok(await page.evaluate(()=>DeckDemo.fte.state.seating>0));
if(width===390){await tick(2.5);assert.match(await caption(),/咱俩就沉了/);}
await tick(width===390?4.5:3);assert.match(await caption(),/几个说要来/);
for(let i=0;i<14&&await stage()==='rail';i++)await tick(.5);assert.equal(await stage(),'chat');
const dialogue=caption;
const chatTime=async seconds=>tick(seconds-await page.evaluate(()=>DeckDemo.fte.state.elapsed));
for(let i=0;i<3;i++){
 await chatTime(i*4.7+.6);assert.equal(await stage(),'chat');
 const line=await dialogue();
 assert.match(line||'',[/回信都没收到/,/只来了一半/,/去接另一半/][i]);await shot('chat-'+i);
 if(i<2){
  await chatTime(i*4.7+3.1);assert.equal(await dialogue(),line);
  await chatTime(i*4.7+4.1);assert.equal(await dialogue(),undefined,'leave the space between lines clear');
 }
}
assert.ok(await page.evaluate(()=>DeckDemo.crewVisuals[6].position[2]>20&&!DeckDemo.voyage.ships.length));
for(let i=0;i<12&&await stage()==='chat';i++)await tick(.4);
assert.equal(await stage(),'weather');await tick(1.5);
assert.ok(await page.evaluate(()=>DeckDemo.sailing.rain>.25&&!DeckDemo.voyage.ships.length));await shot('weather');
for(let i=0;i<12&&await stage()==='weather';i++)await tick(.4);assert.equal(await stage(),'cruise');
const speeds=[];for(const t of [.1,2,2,2]){await tick(t);speeds.push(await page.evaluate(()=>DeckDemo.fte.state.entry.closing));}
assert.ok(speeds.every((v,i)=>!i||v<speeds[i-1]));await tick(1.6);
assert.equal(await stage(),'sail');assert.equal(await page.evaluate(()=>DeckDemo.fte.state.entry.closing),0);
assert.equal(await page.evaluate(()=>DeckDemo.sailing.sea),5);assert.match(await caption(),/升全帆/);await shot('pursuit');
await page.locator('#helm-toggle').click();await page.locator('[data-order="sail100"]').click();
await tick(1);assert.equal(await stage(),'sail');await noGuide();assert.equal(await page.evaluate(()=>DeckDemo.sailing.targetSail),.5);let working=false;
for(let i=0;i<18&&await stage()==='sail';i++){
 await tick(.3);
 if(await page.evaluate(()=>DeckDemo.rescue.tasks[6].kind==='sail'&&DeckDemo.rescue.tasks[6].working))working=true;
}
assert.equal(await stage(),'pull');assert.match(await caption(),/我拉帆索/);await noGuide();
for(let i=0;i<60&&await stage()==='pull';i++){await tick(.3);const now=await page.evaluate(()=>DeckDemo.rescue.tasks[6].kind==='sail'&&DeckDemo.rescue.tasks[6].working);if(now&&!working){working=true;await shot('pull');}}
assert.ok(working,'captain visibly worked the sail');assert.equal(await stage(),'battle');assert.equal(await page.evaluate(()=>DeckDemo.sailing.targetSail),1);
assert.match(await caption(),/一门炮.*避战/);const escapeOrder=page.locator('body > #maneuvers [data-order="evade"].fte-target');
await escapeOrder.waitFor();
assert.deepEqual(await page.locator('#maneuvers .tactical-grid button:visible').evaluateAll(bs=>bs.map(b=>[b.textContent,b.disabled])),
 [['交战',true],['冲撞',true],['避战',false],['战术',true]]);
for(const id of ['#combat','#helm-toggle','#encounter-coach','#tactical-more'])assert.ok(await page.locator(id).isHidden(),id);
await shot('escape-order');
assert.ok(await page.evaluate(()=>DeckDemo.paused));await escapeOrder.click();
await tick(2);assert.equal(await stage(),'battle');await noGuide();assert.match(await caption(),/一门炮.*避战/);
await tick(1.5);assert.match(await caption(),/顺风走/);await tick(1.6);assert.equal(await stage(),'escape');
assert.match(await caption(),/那团黑影/);
const frozen=await page.evaluate(()=>DeckDemo.fte.state.countdown);
assert.ok(frozen>=9.5&&frozen<=10);
await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>DeckDemo.fte.state.countdown),frozen,'pause freezes countdown');
// The enemy and the crew share the same display limit. Keep the captain's
// line readable even when the player disables optional speech altogether.
await tick(.8);
assert.deepEqual(await page.evaluate(()=>{
 const limit=document.getElementById('speech-limit'),original=limit.value;
 function change(value){
  limit.value=value;limit.dispatchEvent(new Event('change'));DeckDemo.advance(0);
  const visible=[...document.querySelectorAll('#crew-speech .crew-bubble:not([hidden])')].filter(e=>e.checkVisibility());
  return [visible.map(e=>e.dataset.kind).sort(),!document.getElementById('fte-caption').hidden];
 }
 return [change('1'),change('0'),change(original)];
}),[[['passage'],false],[[],true],[['passage','pursuit'],false]]);
assert.match(await caption(),/^杰克.*那团黑影/);
await tick(frozen-7.3);assert.ok(await page.evaluate(()=>{const d=DeckDemo,p=DeckTactics.local(d.sailing,d.voyage.ships.find(q=>q.id==='fte-pirate'));return p.x<0&&p.z<0;}),'FTE enemy remains behind port quarter');await page.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning);await shot('cannon');await tick(1.2);assert.match(await caption(),/云的影子/);await tick(2.8);assert.match(await caption(),/往回游/);await shot('pursuit-gap');await tick(2.4);assert.equal(await stage(),'escape');const chase=await page.evaluate(()=>{const q=DeckDemo.fte.performance.state;return {history:q.history,shots:q.shots.map(p=>({result:p.result})),range:q.range,startRange:q.startRange}});assert.ok(chase.range>chase.startRange+30,'full sail opens distance');assert.equal(chase.shots.length,3);assert.ok(chase.shots.every(p=>p.result==='miss'));report.chase=chase;await tick(.1);assert.equal(await stage(),'kraken');
const phase=()=>page.evaluate(()=>DeckDemo.kraken.state.phase);
assert.equal(await phase(),'warning');await noGuide();await page.waitForTimeout(1200);
await tick(3);await shot('whirlpool');assert.ok(await page.evaluate(()=>DeckDemo.sailing.vortex.amount>.95));
await tick(2.3);assert.equal(await phase(),'rise');await shot('arms');
await tick(2.55);assert.equal(await phase(),'lift');await shot('hoist');
await tick(1.23);assert.equal(await phase(),'tear');await shot('tear');
assert.ok(await page.evaluate(()=>{
 const d=DeckDemo,m=d.krakenView.model.hull;
 return d.kraken.state.scripted&&d.world.root.visible&&!m.source.visible&&m.parts.length===2&&
  m.parts.every(p=>p.visible&&p.children.length>0&&Math.abs(p.position.x)>100);
}),'only the pursuing brig breaks apart in the first voyage');
await tick(.47);await shot('plunge');
assert.ok(await page.evaluate(()=>{
 const d=DeckDemo,m=d.krakenView.model;
 return m.arms.filter(a=>a.limb.visible).every(a=>a.points[0].y<-72&&a.points.every(p=>Number.isFinite(p.length())))&&
  m.hull.parts.every(part=>part.position.y<0);
}),'the arms stay rooted as the halves fall back through the waterline');
await tick(.57);await shot('release');
await tick(1.26);assert.equal(await stage(),'escapeCG');
assert.equal(await page.evaluate(()=>DeckDemo.kraken.state.result),'pursuer');
assert.equal(await page.evaluate(()=>DeckDemo.fte.state.countdown),0);
await page.locator('#fte-cg .dialogue-stage:not(.waiting-for-art)').waitFor();
await noGuide();await shot('escape-cg');
const finishCG=async()=>{
 const key=await stage(),actors=sequence[key];
 const [scene,after]=scenes[key];
 const event=async index=>{
  if(index!==after)return;
  const button=page.locator('#fte-cg .story-event');
  await button.waitFor();await noGuide();
  const ok=await button.evaluate(async(el,key)=>{
   const img=el.querySelector('img'),original=DeckCinematicArt[key];
   const plate=DeckCharacterArt.captainGender==='female'?{...original,...original.female}:original;
   await img.decode();
   const r=img.getBoundingClientRect();
   const variant=key==='escapeCG'&&innerWidth<innerHeight?plate.portraitSrc:plate.src;
   return img.currentSrc===new URL(variant,document.baseURI).href&&img.getAttribute('src')===plate.src&&
    img.alt===plate.alt&&getComputedStyle(img).objectFit==='contain'&&
    r.width>=innerWidth-1&&r.height>=innerHeight-1&&DeckDialogueWindow.spoken()===null&&
    !el.closest('dialog').querySelector('.dialogue-stage,.dialogue-actor,.dialogue-words');
  },key);
  assert.ok(ok,'standalone painting '+key);
  (report.events??=[]).push({key,width,after:index});
  await shot('event-'+key);
  if(key==='escapeCG'&&width===390){
   for(const [w,h] of [[844,390],[320,568],[390,844]]){
    await page.setViewportSize({width:w,height:h});
    await page.waitForFunction(([w,h])=>{
     const img=document.querySelector('#fte-cg .story-event img'),original=DeckCinematicArt.escapeCG;
     const p=DeckCharacterArt.captainGender==='female'?original.female:original;
     return innerWidth===w&&innerHeight===h&&img?.complete&&img.naturalWidth>0&&
      img.currentSrc===new URL(w<h?p.portraitSrc:p.src,document.baseURI).href&&
      (img.naturalWidth<img.naturalHeight)===(w<h);
    },[w,h]);
    assert.equal(await stage(),key);
   }
  }
  await button.click();
 };
 const intro=await page.evaluate(()=>Object.values(DeckCinematicArt).map(p=>p.src).every((s,i,a)=>
  (s.startsWith('data:image/webp;base64,')||/^media\/[a-f0-9]{20}\.webp$/.test(s))&&a.indexOf(s)===i));
 assert.ok(intro,'all seven paintings are distinct and playable offline');
 for(const [index,actor] of actors.entries()){
  await event(index);
  assert.equal(await stage(),key);
  await page.locator('#fte-cg .dialogue-stage:not(.waiting-for-art)').waitFor();await noGuide();
  // Rotate and resize with the current line still on screen. Returning to
  // 390 x 844 before clicking keeps the second voyage a phone-only run.
  const sizes=width===390?[[320,568],[844,390],[667,375],[768,1024],[390,844]]:[[1440,900]];
  let view;
  for(const [w,h]of sizes){
   if(w!==page.viewportSize().width)await page.setViewportSize({width:w,height:h});
   view=await page.locator('#fte-cg .dialogue-stage.illustrated').evaluate(async(el,[key,scene])=>{
    const find=selector=>el.querySelector(selector),image=find('.dialogue-scenery img:last-child');
    await image.decode();
    const p=DeckCinematicArt[key],line=DeckDialogueWindow.spoken(),action=find('#fte-cg-next');
    const inside=e=>{const b=e.getBoundingClientRect();return b.width>0&&b.left>=-1&&b.right<=innerWidth+1&&b.top>=-1&&b.bottom<=innerHeight+1&&e.scrollWidth<=e.clientWidth+1};
    const art=image.getBoundingClientRect(),sheet=find('.story-copy').getBoundingClientRect(),button=action.getBoundingClientRect();
    const expected=scene==='nemesis'?p.src:DeckPortArt[scene];
    const cutout=key==='escapeCG',face=find('.dialogue-actor'),actor=+el.dataset.actorId;
    const base=cutout?(actor===7?'helmStorm':'captainStorm'):DeckCast[actor];
    const costume=actor===6&&DeckCharacterArt.captainGender==='female'?base+'Female':base;
    const verified=face.parentElement.dataset.sheet===costume&&
     getComputedStyle(face).backgroundImage.includes(DeckCharacterArt.urls[costume])&&
     (!cutout||getComputedStyle(face).clipPath==='none')&&image.getAttribute('src')===expected&&!!image.alt&&el.getAttribute('aria-label')===p.title&&
     (scene==='nemesis'||Object.values(DeckCinematicArt).every(p=>p.src!==expected));
    // The skewed ribbon projects past its text box by design. Check its actual words.
    const controls=[...el.querySelectorAll('.story-copy,.story-copy p,.dialogue-caption,.dialogue-ribbon>*,#fte-cg-next')];
    return {key,scene,width:innerWidth,actor:+el.dataset.actorId,voice:line?.id,artWidth:image.naturalWidth,artHeight:image.naturalHeight,
     label:action.textContent,verified,tip:!!find('.dialogue-caption'),words:!!line&&line.text===find('.dialogue-words').textContent,
     name:find('.dialogue-ribbon b').textContent,text:line.text,portrait:+find('.dialogue-actor').dataset.artId,clear:Math.abs(art.top)<1&&Math.abs(art.left)<1&&art.height>=innerHeight-1&&art.width>=innerWidth-1&&getComputedStyle(image).objectFit==='cover'&&sheet.bottom<=innerHeight+1,
     scroll:find('.dialogue-words').scrollHeight>find('.dialogue-words').clientHeight+1,fits:inside(image)&&controls.every(inside),missed:[image,...controls].filter(e=>!inside(e)).map(e=>[e.className||e.tagName,e.scrollWidth,e.clientWidth]),
     active:action.contains(document.elementFromPoint(button.x+button.width/2,button.y+button.height/2))};
   },[key,scene]);
   const why=JSON.stringify(view);
   const expectedName={6:'杰克',100:'米拉',102:'伊芙'}[actor]||await page.evaluate(id=>DeckDemo.sim.crew[id].name,actor);
   assert.equal(view.name,expectedName,why);
   assert.doesNotMatch(view.text,/米娅|砚青|贺岩|白浪|铜铃|阿砾|洛汐|闻舟|栀子|苏荻|铁鸥|榛果/);
   assert.equal(view.actor,actor,why);assert.equal(view.portrait,actor,why);assert.equal(view.voice,actor,why);
    assert.equal(view.tip,false,why);
   assert.ok(view.artWidth>=1280&&view.artWidth/view.artHeight>1.68&&view.artWidth/view.artHeight<1.86,why);
   assert.ok(view.words&&view.verified&&view.clear&&view.fits&&view.active,why);
   report.illustrations.push(view);
   if(w!==width&&key==='worldCG'&&index===2)await shot('long-'+w);
  }
  if(key==='worldCG'&&index>=1){
   const text=await page.locator('#fte-cg .dialogue-words').textContent();
   assert.match(text,[/银鳞渔场.*三尾.*铁湾港/,/银鳞浅滩.*旧箱子.*下去/][index-1]);
   assert.equal(await page.evaluate(()=>DeckDemo.journal.passage.charted(DeckPassage.firstDive)),false);
   await shot('commission-'+index);
  }
  const approval=index===actors.length-1&&{giftCG:'领取船籍',crewCG:'欢迎上船',worldCG:'接下捕鱼委托'}[key];
  if(approval){
   assert.equal(view.label,approval);
   await page.locator('#fte-cg .dialogue-words').click();
   assert.equal(await stage(),key,'clicking the words cannot commit '+key);
  }
  if(key==='escapeCG'||index===0||actor===8||key==='worldCG'&&index===2||key==='giftCG'&&index===1)await shot(key+'-'+(index+1));
  await page.locator(index===0?'#fte-cg .dialogue-words':'#fte-cg-next').click();
 }
 await event(actors.length);
 assert.notEqual(await stage(),key);
};
await finishCG();assert.equal(await stage(),'approach');
assert.ok(await page.evaluate(()=>!DeckDemo.sailing.anchored&&!DeckDemo.ports.state.docked&&DeckDemo.sailing.north<-43));
let shoreTime=0;const phases=new Set();for(let i=0;i<32&&await stage()==='approach';i++){
 await tick(.15);shoreTime+=.15;const phase=await page.evaluate(()=>DeckDemo.ports.state.phase);
 if(!phases.has(phase)){phases.add(phase);await shot('arrival-'+phase)}
}
assert.ok(phases.has('berthing')&&phases.has('anchoring'));
assert.equal(await stage(),'landing');assert.equal(await page.evaluate(()=>DeckDemo.sailing.anchored),true);
assert.equal(await page.evaluate(()=>DeckDemo.shore.state.actors.filter(a=>a.veteran&&!a.muster).length),14);
await tick(.55);shoreTime+=.55;await page.waitForTimeout(580);await shot('gangway');
while(shoreTime<7&&await stage()==='landing'){await tick(.05);shoreTime+=.05;}
assert.ok(shoreTime>=5&&shoreTime<=6.1,'arrival took '+shoreTime);report.arrival=shoreTime;
assert.equal(await stage(),'tavern');assert.ok(await page.evaluate(()=>[6,7].every(i=>DeckDemo.shore.state.actors[i].node==='dock')));
await page.evaluate(()=>{if(DeckDemo.paused)document.querySelector('#pause').click()});await tick(3);await page.locator('#game-loading').waitFor({state:'hidden'});await page.locator('#shore-camera').click();await page.waitForTimeout(1000);await shot('two-ships');
assert.equal(await page.evaluate(()=>DeckDemo.ships.state.current),'cutter2');assert.equal(await page.evaluate(()=>DeckDemo.fte.harborPair.flagship.visible),true);
const sign=page.locator('#shore-go-crew.fte-target');
await sign.waitFor();await page.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning);
const rect=await sign.boundingBox();await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);
await page.mouse.down();await page.waitForTimeout(120);
const down=await sign.boundingBox();assert.ok(Math.hypot(rect.x-down.x,rect.y-down.y)<.6,'island button stays under pointer');
await page.mouse.up();await page.evaluate(()=>{if(!DeckDemo.paused)document.querySelector('#pause').click()});await tick(2.1);
const startDrag=await page.evaluate(()=>{
 for(let y=150;y<innerHeight-180;y+=35)for(let x=50;x<innerWidth-70;x+=35)if(document.elementFromPoint(x,y)?.id==='stage')return {x,y};
});
const orbit=()=>page.evaluate(()=>({...DeckDemo.shoreView.orbit}));
const beforeTurn=await orbit();
await page.mouse.move(startDrag.x,startDrag.y);await page.mouse.down();await page.mouse.move(startDrag.x+42,startDrag.y+14,{steps:4});await page.mouse.up();
const free=await orbit();assert.ok(Math.abs(free.yaw-beforeTurn.yaw)>.15,'can rotate during escort');
await tick(1.15);assert.deepEqual(await orbit(),free,'crew walking does not reclaim camera');assert.ok(await page.evaluate(()=>{const [a,b]=DeckDemo.shore.state.actors.slice(6,8);return a.moving&&b.moving&&a.destination===b.destination&&Math.hypot(a.x-b.x,a.z-b.z)<30}));await page.waitForTimeout(600);await shot('escort');await tick(1.7);assert.ok(await page.evaluate(()=>DeckDemo.shore.state.actors[7].node==='crewInside'));await page.locator('#port-choice-inheritance').click();assert.equal(await stage(),'giftCG');await shot('gift');await finishCG();assert.equal(await stage(),'returnDock');
assert.equal(await page.evaluate(()=>DeckDemo.ships.state.current),'cutter2');assert.equal(await page.evaluate(()=>DeckDemo.ships.state.owned.filter(x=>x==='nemesis').length),1);
await tick(4.95);assert.equal(await stage(),'switch');await dismiss();await page.waitForTimeout(1800);await shot('harbor');
assert.deepEqual(await orbit(),free,'camera choice survives the return to the dock');
const inventory=await page.evaluate(()=>({...DeckDemo.life.stock}));await page.locator('#shore-transfer').click();assert.equal(await stage(),'transfer');
assert.equal(await page.evaluate(()=>DeckDemo.fte.startTransfer()),false,'repeat transfer rejected');await page.evaluate(()=>{if(!DeckDemo.paused)document.querySelector('#pause').click()});
await tick(1.86-await page.evaluate(()=>DeckDemo.fte.state.elapsed));await page.waitForFunction(()=>DeckDemo.shoreView.shot==='transfer'&&!DeckDemo.cameraDirector.transitioning);
assert.equal(await page.evaluate(()=>DeckDemo.shore.state.actors.filter(a=>a.veteran&&a.muster&&a.moving).length),14);
await shot('quay-run');const held=await orbit();await page.keyboard.press('ArrowDown');
await page.mouse.wheel(0,112);await tick(.39);assert.deepEqual(await orbit(),held,'tracking shot isolates the free camera');
await shot('transfer');report.transfer=await page.evaluate(()=>({actors:DeckDemo.shore.state.actors.slice(6,8),crew:DeckDemo.sim.crew.slice(6,8).map(c=>({ashore:c.ashore,portAway:c.portAway})),puppets:DeckDemo.shoreView.puppets.slice(6,8).map(m=>({visible:m.root.visible,position:m.root.position.toArray(),children:m.root.children.map(c=>({visible:c.visible,scale:c.scale.toArray()}))}))}));assert.equal(await stage(),'transfer');
const halfway=await page.evaluate(()=>DeckDemo.shore.state.actors[6].x);assert.ok(halfway < -200&&halfway > -400,'crate carrier traverses real quay');
await tick(2.6);assert.equal(await stage(),'transferCG');assert.equal(await page.evaluate(()=>DeckDemo.sailing.north),-520,'actual ship occupies B berth');assert.equal(await page.evaluate(()=>DeckDemo.sailing.heading),180,'Nemesis faces open departure water');assert.deepEqual(await page.evaluate(()=>({...DeckDemo.life.stock})),inventory,'transfer preserves every resource');await shot('transfer-cg');await finishCG();assert.equal(await stage(),'nemesisCG');await shot('nemesis-cg');await finishCG();assert.equal(await stage(),'welcome');
assert.equal(await page.evaluate(()=>DeckDemo.sim.crew.filter(c=>!c.ashore).length),2);await dismiss();await tick(2.6);await page.waitForFunction(()=>DeckDemo.shoreView.shot==='welcome'&&!DeckDemo.cameraDirector.transitioning);await shot('welcome-walking');
assert.ok(await page.evaluate(()=>DeckDemo.shore.state.residents.find(r=>r.home==='crew').welcome));
await tick(1.8);assert.equal(await stage(),'welcome');await shot('assembled');
assert.ok(await page.evaluate(()=>DeckDemo.shore.welcomeReady()));
await tick(.55);assert.equal(await stage(),'crewCG');await shot('crew-cg');await finishCG();assert.equal(await stage(),'world');await page.evaluate(()=>{if(DeckDemo.paused)document.querySelector('#pause').click()});
assert.equal(await page.evaluate(()=>DeckDemo.sim.crew.filter(c=>!c.ashore).length),16);assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),900);
const firstBoard=page.locator('#shore-go-board.fte-target');
await firstBoard.waitFor();assert.ok(await page.evaluate(()=>DeckDemo.shoreView.shot==='board'&&!DeckDemo.cameraDirector.transitioning));
await shot('first-board');await firstBoard.click();await tick(4.95);await page.locator('#port-choice-world').click();assert.equal(await stage(),'worldCG');await shot('world');await finishCG();assert.equal(await stage(),'depart');
assert.deepEqual(await page.evaluate(()=>DeckDemo.ports.contracts().map(m=>m.id)),['fish']);
await dismiss();assert.notEqual(await page.evaluate(()=>DeckDemo.shoreView.shot),'board','the first-job camera releases on subsequent visits');
await page.locator('#shore-go-board').click();await tick(.1);
assert.ok(await page.locator('#port-close').isHidden());
await page.locator('#port-choice-expeditions').click();await page.locator('[data-branch="a>b"]').click();
await page.locator('.survey-jump').click();
assert.ok(await page.locator('#accept-fish').isDisabled());for(const id of ['passengers','cargo','pirates'])await page.locator('#accept-'+id).click();
assert.deepEqual(await page.evaluate(()=>DeckDemo.ports.contracts().map(m=>m.id)),['fish','passengers','cargo','pirates']);await shot('four-contracts');await page.locator('#survey-close').click();
await page.locator('#port-choice-leave').click();
await page.evaluate(()=>{if(!DeckDemo.paused)document.querySelector('#pause').click();window.__loadingObserved=false;new MutationObserver(()=>{if(!document.querySelector('#game-loading').hidden)window.__loadingObserved=true;}).observe(document.querySelector('#game-loading'),{attributes:true});});await page.locator('#shore-recall').click();for(let i=0;i<30&&await page.evaluate(()=>DeckDemo.ports.state.phase)!=='awaiting';i++)await tick(10);assert.equal(await page.evaluate(()=>DeckDemo.ports.state.phase),'awaiting');
await page.locator('#game-loading').waitFor({state:'hidden'});await page.locator('#harbor-badge').click();
await require('./chart-lesson.cjs')(page,undefined,shot);
await page.locator('#chart-close').click();
await page.locator('#harbor-badge').click();await page.locator('#passage-choices button').first().click();
assert.deepEqual(await page.evaluate(()=>[DeckDemo.life.seconds,DeckDemo.life.scale]),[43200,0]);
let pilotSeconds=0;
while(pilotSeconds<30&&await stage()!=='done'){await tick(.5);pilotSeconds+=.5;}
const handover=await page.evaluate(()=>({seconds:DeckDemo.life.seconds,scale:DeckDemo.life.scale,meeting:DeckDemo.routine.meeting.phase,automatic:DeckDemo.fte.automatic()}));
assert.ok(pilotSeconds>=14&&pilotSeconds<=24,'pilot took '+pilotSeconds);
assert.ok(handover.seconds>=43200&&handover.seconds<=43260&&handover.scale>0&&!handover.automatic,JSON.stringify(handover));
assert.equal(handover.meeting,'gathering');
(report.handovers??=[]).push({width,pilotSeconds,...handover});assert.equal(await stage(),'done');assert.equal(await page.evaluate(()=>DeckDemo.sim.crew.filter(c=>!c.ashore).length),16);await page.locator('#game-loading').waitFor({state:'hidden'});assert.equal(await page.evaluate(()=>window.__loadingObserved),false,'departure never hides the live scene behind loading art');await shot('complete');
const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem(DeckCheckpoint.KEY)));fs.writeFileSync(prefix+'-save-'+width+'.json',JSON.stringify(saved));assert.equal(saved.data.fte.stage,'depart');assert.ok(saved.data.fte.chartDone);assert.equal(saved.data.ports.missions.length,4);assert.equal(saved.data.ships.current,'nemesis');
await page.evaluate(()=>{DeckDemo.flood.sinking=true;DeckDemo.life.stock.rum=0;DeckDemo.ports.state.gold=0;});await Promise.all([page.waitForEvent('domcontentloaded'),page.evaluate(()=>DeckDemo.advance(11))]);await page.waitForFunction(()=>window.DeckDemo?.ports.state.docked==='a');await page.locator('#game-loading').waitFor({state:'hidden'});
assert.equal(await stage(),'depart');assert.equal(await page.evaluate(()=>DeckDemo.ships.state.current),'nemesis');assert.equal(await page.evaluate(()=>DeckDemo.ports.state.gold),saved.data.ports.gold);assert.equal(await page.evaluate(()=>DeckDemo.life.stock.rum),saved.data.life.stock.rum);assert.equal(await page.evaluate(()=>DeckDemo.sailing.north),-520);assert.equal(await page.evaluate(()=>DeckDemo.sailing.heading),180);assert.equal(await page.evaluate(()=>DeckDemo.ports.contracts().length),4);await shot('departure-restored');
await page.locator('#shore-recall').click();for(let i=0;i<40&&await page.evaluate(()=>DeckDemo.ports.state.phase)!=='awaiting';i++)await tick(10);assert.equal(await page.evaluate(()=>DeckDemo.ports.state.phase),'awaiting');await page.locator('#game-loading').waitFor({state:'hidden'});await page.locator('#harbor-badge').click();await page.locator('#passage-choices button').first().click();for(let i=0;i<40&&await stage()!=='done';i++)await tick(10);assert.equal(await stage(),'done');
(report.galley??=[]).push(await require('./galley-flow.cjs')(page,tick,shot));
// The fishery and twin lights are sites on a single island-to-island leg.
const departure=[],legs=[],encounters=[];
const helmOrder=async key=>{
 const order=page.locator('[data-order='+key+']');
 if(!await order.isVisible())await page.locator('#helm-toggle').click();
 await order.click();
};
const evade=async(fishing=false)=>{
 assert.ok(await page.evaluate(()=>{
  const d=DeckDemo,l=d.journal.passage.state.leg;
  return !d.kraken.active()&&!d.giant.active()&&!l?.giantSeen&&!l?.krakenSeen;
 }),'the first crossing stays clear of sea monsters, including stops');
 if(!await page.evaluate(()=>DeckDemo.duel.active&&!DeckDemo.duel.result))return;
 if(await page.locator('#encounter-coach').isVisible()){
  assert.ok(await page.locator('[data-order=engage]').isVisible());
  await page.locator('[data-order=engage]').click();await tick(2);
 }
 // A patrol from an abandoned contract stays at sea. The helm cannot
 // carry out an escape under bare poles with the anchor down.
 const weighed=fishing&&await page.evaluate(()=>DeckDemo.sailing.anchored||DeckDemo.orders.anchor==='anchor');
 if(weighed){
  await helmOrder('weigh');await helmOrder('sail100');
  if(await page.locator('[data-order=sail100]').isVisible())await page.locator('#helm-toggle').click();
 }
 await page.locator('[data-order=evade]').click();
 for(let j=0;j<80&&await page.evaluate(()=>DeckDemo.duel.active);j++){
  await tick(3);
  assert.ok(await page.evaluate(()=>!DeckDemo.duel.active||!document.querySelector('#fte-briefing[data-fish=salvage][open]')),
   'Gibbs must wait for the patrol to leave before teaching the dive');
 }
 assert.ok(await page.evaluate(()=>!DeckDemo.duel.active),'escort patrol disengaged');
 encounters.push(await page.evaluate(()=>DeckDemo.voyage.history.length));
 return weighed;
};
for(let k=0;k<125;k++){
 await tick(6);await evade();
 const p=await page.evaluate(()=>({north:DeckDemo.sailing.north,east:DeckDemo.sailing.east,
   heading:DeckDemo.sailing.heading,speed:DeckDemo.sailing.speed,contacts:DeckDemo.navigation.contacts,
   hits:DeckHarborGeometry.shipHits(DeckDemo.sailing),stage:DeckDemo.journal.passage.state.stage,
   site:DeckDemo.journal.passage.state.stop,arrived:!DeckDemo.journal.state.target}));
 departure.push(p);assert.equal(p.contacts,0,'first voyage must not hit the quay');assert.deepEqual(p.hits,[]);
 if(p.site==='first-salvage'&&p.arrived){
  (report.salvage??=[]).push(await require('./first-salvage-flow.cjs')(page,{shot}));
  continue;
 }
 if(p.site==='fishing'&&p.arrived)break;
}
assert.equal(report.salvage.length,width===390?2:1);
assert.equal(departure.at(-1).site,'fishing');assert.equal(departure.at(-1).stage,0);
await dismiss();await shot('fishery');
await page.evaluate(()=>{
 const d=DeckDemo;
 for(const m of [...d.ports.contracts()])if(m.id!=='fish')d.ports.abandon(m.id);
 d.life.scale=0;d.routine.illnessChance=d.routine.fallChance=0;
});
await helmOrder('anchor');
for(let i=0;i<42&&await page.evaluate(()=>!DeckDemo.ports.ready('fish'));i++){
 await tick(3);
 if(!await evade(true))continue;
 assert.ok(await page.evaluate(()=>!DeckDemo.sailing.anchored&&!DeckDemo.flood.sinking&&!DeckDemo.navigation.contacts));
 if(await page.evaluate(()=>DeckDemo.ports.ready('fish')))break;
 await dismiss();await page.locator('#map-open').click();await page.locator('[data-route=fishing]').click();
 for(let j=0;j<90&&await page.evaluate(()=>!!DeckDemo.journal.state.target);j++){await tick(4);await evade();}
 assert.ok(await page.evaluate(()=>{
  const d=DeckDemo,p=DeckWorld.targets.fish;
  return !d.journal.state.target&&d.journal.passage.state.stop==='fishing'&&d.sailing.speed<.7&&DeckWorld.dist(d.sailing,p)<=p.r;
 }),'returned to the fishing ground after evasion');
 await helmOrder('anchor');await tick(2);
 assert.ok(await page.evaluate(()=>DeckDemo.sailing.anchored),'anchor dropped again inside the fishing ground');
}
assert.ok(await page.evaluate(()=>DeckDemo.ports.ready('fish')));
await tick(.2);await dismiss();
await page.locator('#map-open').click();
assert.deepEqual(await page.locator('#passage-choices button').evaluateAll(bs=>bs.map(b=>b.dataset.route)),['b']);
await page.locator('#passage-choices [data-route=b]').click();
let gate=false,arrived=false;
for(let k=0;k<160;k++){
 await tick(5);await evade();
 const q=await page.evaluate(()=>({stage:DeckDemo.journal.passage.state.stage,contacts:DeckDemo.navigation.contacts,
  north:DeckDemo.sailing.north,east:DeckDemo.sailing.east,heading:DeckDemo.sailing.heading,speed:DeckDemo.sailing.speed,
  phase:DeckDemo.ports.state.phase,helm:DeckDemo.journal.state.status,range:DeckWorld.dist(DeckDemo.sailing,DeckWorld.ports[1]),
  hits:DeckHarborGeometry.shipHits(DeckDemo.sailing),docked:DeckDemo.ports.state.docked,canDock:DeckDemo.ports.canDock(),
  gate:DeckDemo.journal.passage.state.leg?.seen.includes('gate'),kraken:DeckDemo.kraken.active()}));
 assert.equal(q.contacts,0,JSON.stringify(q));assert.deepEqual(q.hits,[]);assert.equal(q.kraken,false);
 gate||=q.gate;
 if(q.canDock)await page.evaluate(()=>DeckDemo.ports.dock());
 if(q.docked==='b'){arrived=true;legs.push({...q,seconds:(k+1)*5});break;}
}
assert.ok(gate&&arrived,'the helm sailed through the strait and docked at Iron Bay');
assert.deepEqual(await page.evaluate(()=>DeckDemo.journal.passage.state.path),['a','b']);
await tick(35);assert.equal(await page.evaluate(()=>DeckDemo.ports.state.fleetOffset),0);assert.equal(await page.evaluate(()=>DeckDemo.shore.state.actors[6].node),'dock');
await page.locator('#game-loading').waitFor({state:'hidden'});await page.waitForFunction(()=>!DeckDemo.cameraDirector.transitioning);await shot('iron-bay');
await page.locator('#shore-go-board').click();await tick(35);
await page.locator('#port-choice-deliver.fte-target').click();
const pay=page.locator('#port-deliver.fte-target');
const gold=await page.evaluate(()=>DeckDemo.ports.state.gold);
await pay.click();await tick(.1);
await page.locator('#survey-feedback').filter({hasText:'十六个位子'}).waitFor();await shot('receipt');
assert.deepEqual(await page.evaluate(()=>[DeckDemo.ports.state.gold,DeckDemo.ports.state.completed.at(-1).id,DeckDemo.cargo.count('pearl')]),
 [gold+300,'fish',report.salvage.at(-1).after.pearls]);
await page.locator('#survey-close').click();
await page.locator('#port-npc-line').filter({hasText:/老黄.*先去集市.*你的碗.*炸鱼/}).waitFor();await shot('invite');
await page.locator('#port-choice-leave').click();
await page.locator('#shore-go-crew').click();await tick(35);assert.ok(await page.evaluate(()=>DeckDemo.shore.canUse('crew')));
if(await page.locator('#port-panel').isVisible())await page.locator('#port-close').click();
await page.locator('#shore-recall').click();for(let k=0;k<40&&await page.evaluate(()=>DeckDemo.ports.state.phase)!=='awaiting';k++)await tick(10);assert.equal(await page.evaluate(()=>DeckDemo.ports.state.phase),'awaiting');
const ironDepart=await page.evaluate(()=>DeckDemo.journal.select(DeckPassage.nodes.find(n=>n.feature==='bell')));assert.ok(ironDepart);
for(let k=0;k<40&&await page.evaluate(()=>DeckDemo.ports.state.phase)!=='sailing';k++)await tick(10);
await tick(20);assert.equal(await page.evaluate(()=>DeckDemo.ports.state.phase),'sailing');assert.equal(await page.evaluate(()=>DeckDemo.navigation.contacts),0);
await shot('iron-departure');
// Keep real traffic and the restored departure save. Wait for a safe
// opening on the second crossing and verify that it is the shark.
for(let i=0;i<80&&!await page.evaluate(()=>DeckDemo.giant.active());i++){
 if(await page.evaluate(()=>DeckDemo.duel.active&&!DeckDemo.duel.result)){
  await page.locator('[data-order=evade]').click();
 }
 await tick(2);
}
const firstShark=await page.evaluate(()=>{
 const d=DeckDemo,l=d.journal.passage.state.leg;
 return {id:l?.id,seen:l?.giantSeen,active:d.giant.active(),at:d.giant.state.metAt,
  crew:d.sim.crew.length,kraken:d.kraken.active(),stock:d.life.stock.ammo};
});
assert.ok(firstShark.active&&firstShark.seen&&!firstShark.kraken&&firstShark.at>=.19&&firstShark.at<=.72,JSON.stringify(firstShark));
await shot('second-leg-shark');(report.sharks??=[]).push({width,...firstShark});
report.runs.push({width,departure,legs,encounters,history:await page.evaluate(()=>DeckDemo.fte.state.history),gold:await page.evaluate(()=>DeckDemo.ports.state.gold)});await page.close();}
assert.deepEqual(report.errors,[]);assert.equal(report.illustrations.length,6*Object.values(sequence).flat().length);assert.equal(report.events.length,10);report.ok=true;
}catch(e){report.failure=e.stack;const p=browser.contexts().flatMap(c=>c.pages()).at(-1);if(p){report.state=await p.evaluate(()=>({fte:DeckDemo?.fte.state,crew:DeckDemo?.sim.crew[6],shore:DeckDemo?.shore.state,crewAll:DeckDemo?.sim.crew.map(c=>({id:c.id,portAway:c.portAway,ashore:c.ashore})),portState:DeckDemo?.ports.state,orders:DeckDemo?.orders,port:DeckDemo?.ports.state.phase})).catch(()=>null);await p.screenshot({path:prefix+'-failure.png'});}throw e;}finally{fs.writeFileSync(prefix+'.json',JSON.stringify(report,null,2));await browser.close();}console.log(JSON.stringify({ok:report.ok,lines:report.illustrations.length,runs:report.runs.map(r=>r.width),errors:report.errors}));})().catch(e=>{console.error(e);process.exitCode=1});
