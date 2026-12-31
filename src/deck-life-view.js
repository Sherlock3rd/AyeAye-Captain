window.DeckLifeView=function({life,sim,helm,motion,orders,rescue,damage,modules,flood,duel,world,sailors,scene,flash,talk,camera,view,getMode,isCloseView,focusCards,clearInput}){
const $=id=>document.getElementById(id),jobs=new Map(),s=life.state;
const safe=()=>motion.state.speed<.2&&!flood.sinking&&!duel.all.some(d=>d.state.active&&!d.state.result)&&!orders.state.battle;
const canFish=()=>safe()&&motion.state.anchored&&!orders.state.anchor&&!['anchor','weigh'].includes(orders.state.pending)&&!orders.state.queue.some(k=>['anchor','weigh'].includes(k))&&!rescue.state.tasks[6]?.injured&&!routine.state.needs[6].sick;
const showFishing=()=>canFish()&&(isCloseView()||!!motion.state.fishWatch)&&!captainJob&&!routine.social.state.active?.captain&&!document.querySelector('dialog[open]');
const style=document.createElement('style');style.textContent=`
#life-toolbar{position:fixed;top:68px;left:50%;transform:translateX(-50%);z-index:12;display:flex;gap:6px;align-items:center;padding:6px 10px;background:#152735ed;border:1px solid #688695;border-radius:8px;color:#f4dfb4;font-size:12px}
#life-toolbar button{padding:6px 10px}#fish-meter{position:relative;width:100%;height:18px;background:linear-gradient(90deg,#60383b 0 38.88%,#388b68 38.88% 61.11%,#60383b 61.11%);margin:12px 0}#fish-marker{position:absolute;height:20px;width:4px;background:white}#fish-box{position:fixed;left:50%;bottom:130px;transform:translateX(-50%);width:260px;z-index:14;background:#142c3ded;padding:12px;color:#f4dfb4;border-radius:10px}@media(max-width:600px){#life-toolbar{top:101px;width:max-content;max-width:96vw;flex-wrap:wrap;font-size:10px}#fish-box{bottom:180px}#life-toolbar button{padding:4px;font-size:11px}}
`;document.head.append(style);
const bar=document.createElement('div');bar.id='life-toolbar';bar.innerHTML='<span id="ship-time"></span><button id="captain-fish" hidden>船长钓鱼</button>';document.body.append(bar);
const warehouse=document.createElement('button');warehouse.id='warehouse-open';warehouse.textContent='仓库';warehouse.title='船长预览 · 仓库';$('monitor').append(warehouse);
const panel=document.createElement('dialog');panel.id='life-panel';document.body.append(panel);
const fish=document.createElement('div');fish.id='fish-box';fish.hidden=true;fish.innerHTML='<span id="fish-bait"></span><strong id="fish-status"></strong><div id="fish-meter"><i id="fish-marker"></i></div><button id="reel-fish">提竿</button><button id="quit-fish">结束钓鱼</button>';document.body.append(fish);
const debug=document.createElement('section');debug.innerHTML='<div class="legend"><b>生活与多舰调试</b></div><button id="spawn-enemy">增加敌船（最多3艘）</button><div id="enemy-targets"></div><button id="debug-night">切到午夜</button><button id="debug-dawn">切到清晨</button><button id="debug-mast">主桅实体破坏</button><button id="debug-anchor">船锚脱落</button><div id="enemy-jobs"></div>';$('debug').append(debug);
$('debug-night').onclick=()=>{s.seconds=0};$('debug-dawn').onclick=()=>{s.seconds=6*3600};
$('spawn-enemy').onclick=()=>{if(!duel.state.active)duel.start('duel');else if(!duel.spawn())flash('当前最多同时三艘敌船')};
$('debug-mast').onclick=()=>{const p=motion.state.gear.main;p.hp=0;p.progress=p.work=0;p.paid=false};
$('debug-anchor').onclick=()=>{const target=modules.find(m=>m.side>0&&m.section===4&&m.band===0);if(target)damage.hit(1,target,2);flash('锚座受损 · 保险链承重，船员到场后牵引修复')};
let captainJob=null;
const fishing=DeckFishingView({life,sim,motion,world,sailors,camera,view,getMode,clearInput,safe,flash,talk,rescue,getRoutine:()=>routine});
function stop(){$('quit-fish').textContent='结束钓鱼';if(captainJob){sim.release(6);captainJob=null}s.fish=null;fish.hidden=true;fishing.stop()}
function prepareBait(){
 if(captainJob)stop();
 if(!document.querySelector('dialog[open]')){warehouse.click();$('hold-craft').click();}
 flash('鱼饵用尽，可以用 1 份鲜鱼或熟食制作 4 份鱼饵。');
}
$('captain-fish').onclick=()=>{
 if(!showFishing())return;
 if(!s.stock.bait)return prepareBait();
 helm.release(false);routine.cancel(6);if(!sim.order(6,0,350,26))return;
 captainJob={path:sim.crew[6].path};fishing.start();fish.hidden=false;
};
$('quit-fish').onclick=stop;
$('reel-fish').onclick=()=>{
 if(!canFish()){stop();return;}
 if(s.fish?.done){
  if(!life.cast(true))return prepareBait();
  fishing.reset();
 }else if(s.fish?.phase!=='fight')life.reel();
};
$('reel-fish').onpointerdown=e=>{if(s.fish?.phase==='fight'){e.currentTarget.setPointerCapture(e.pointerId);life.setReeling(true)}};
for(const event of ['pointerup','pointercancel','lostpointercapture'])$('reel-fish').addEventListener(event,()=>life.setReeling(false));
$('reel-fish').onkeydown=e=>{if(['Space','Enter'].includes(e.code)&&s.fish?.phase==='fight'){e.preventDefault();e.stopPropagation();life.setReeling(true)}};
$('reel-fish').onkeyup=e=>{if(['Space','Enter'].includes(e.code)){e.preventDefault();e.stopPropagation();life.setReeling(false)}};
addEventListener('blur',()=>life.setReeling(false));
const tools=sailors.map(DeckPoses.workKit);
const laundry=StackShip.group(world.levels[0].base);
const laundryLine=DeckPoses.clothesline;
for(const x of [206,266]){
 const pole=DeckProps.make(laundry,'poles','Clothesline stanchion');
 pole.scale.y=15;pole.position.set(x,7.5,laundryLine.z);
}
const clothesline=DeckProps.make(laundry,'haulLine','Clothesline');
clothesline.scale.x=clothesline.scale.z=.56;
DeckPoses.bar(clothesline,new THREE.Vector3(206,laundryLine.y,laundryLine.z),new THREE.Vector3(266,laundryLine.y,laundryLine.z));
laundry.visible=false;
const routine=DeckRoutineView({life,sim,rescue,motion,flood,duel,orders,world,sailors,talk,flash,captainBusy:()=>rescue.state.tasks[6]?.injured||rescue.state.tasks[7]?.dive?.cutter||!!captainJob||helm.state.engaged||helm.state.approaching});
const socialView=DeckSocialView({routine,sim,tasks:rescue.state.tasks,sailors,world,talk,flash,getMode,camera,isCloseView,focusCards});
// Anchor the fishing prompt to the captain's spot at the rail instead of a
// fixed corner, clamped inside the viewport and kept clear of the bottom bar.
const fishBtn=$('captain-fish');let fishAt='';
function anchorFishing(){
 if(fishBtn.hidden){fishAt='';fishBtn.style.left=fishBtn.style.top='';return}
 const p=DeckDemo.project({x:350,y:198,z:26}),w=innerWidth,h=innerHeight,bw=fishBtn.offsetWidth||104,bh=fishBtn.offsetHeight||40;
 let x=Math.max(8,Math.min(w-bw-8,p.x-bw/2)),y=Math.max(96,Math.min(h-190-bh,p.y-bh-34));
 if(DeckDemo.pose.follow&&DeckDemo.selection!==6&&Math.abs(x+bw/2-w/2)<bw/2+130&&Math.abs(y+bh/2-h/2)<155){if(w>600)x=x+bw/2<w/2?w/2-bw-145:w/2+145;else y=100;}
 const at=Math.round(x)+','+Math.round(y);if(at===fishAt)return;fishAt=at;fishBtn.style.left=Math.round(x)+'px';fishBtn.style.top=Math.round(y)+'px';
}
function update(dt){
 if(captainJob&&!canFish())stop();
 life.state.location={north:motion.state.north,east:motion.state.east,anchored:motion.state.anchored};life.update(dt,sim.crew.filter(c=>!c.ashore).length);
 routine.update(dt);
 if(captainJob){
  const c=sim.crew[6];if(!canFish()||c.path!==captainJob.path){stop()}else if(!c.moving&&!s.fish&&!life.cast(true))prepareBait();
 }
 // DeckRoutine owns all reservations. Keep the exposed work-kit list a
 // projection of the active jobs so the brushes and laundry use the same clock.
 jobs.clear();
 for(const [id,j] of routine.jobs)if(j.tool)jobs.set(id,j);
}
let targetKey='';
function draw(clock,dt){
 const light=life.daylight;
 for(const o of scene.children){if(o.isHemisphereLight)o.intensity=.28+2.05*light;if(o.isDirectionalLight)o.intensity=.08+.85*light}
 document.body.style.backgroundColor=new THREE.Color('#10263b').lerp(new THREE.Color('#b8dae5'),light).getStyle();
 $('stage').style.filter='brightness('+(.92+.08*light)+') saturate('+(.8+.2*light)+')';
 $('ship-time').textContent='第 '+s.day+' 日 '+String(Math.floor(life.hour)).padStart(2,'0')+':'+String(Math.floor(s.seconds/60)%60).padStart(2,'0')+(light<.2?' · 夜':' · 昼');
 fishBtn.hidden=!showFishing();
 if(!fishBtn.hidden){
  const label=s.stock.bait?'船长钓鱼':'鱼饵用尽 · 去制饵';
  if(fishBtn.textContent!==label)fishBtn.textContent=label;
  fishBtn.title='每次抛竿用 1 份船长专用鱼饵，剩余 '+s.stock.bait+' 份';
 }
 if(captainJob){
  $('fish-bait').textContent='船长鱼饵 × '+s.stock.bait;
  $('fish-bait').classList.toggle('low',s.stock.bait<=3);
 }
 if(captainJob){$('fish-status').textContent=s.fish?.result||'船长正前往舷边';$('fish-marker').style.left=Math.min(100,(s.fish?.age||0)/9*100)+'%';$('reel-fish').disabled=!s.fish;$('reel-fish').textContent=s.fish?.done?s.stock.bait?'再次抛竿':'无饵 · 去制饵':s.fish?.phase==='fight'?'按住收线 / 松开卸力':'提竿'}
 laundry.visible=false;
 for(const [i,kit] of tools.entries()){
  kit.root.visible=false;
  const j=jobs.get(i),m=sailors[i],c=sim.crew[i],task=rescue.state.tasks[i];
  if(!j||!m.root.visible||c.moving||c.deck!==0||c.path!==j.path||task?.injured||task?.kind!==j.kind||!task.working||j.elapsed<=0||routine.jobs.get(i)!==j)continue;
  if(j.kind==='clothes')laundry.visible=true;
  DeckPoses.work(m,i,c,kit,j.kind,clock,world,motion,j.elapsed);
 }
 const key=duel.all.map((d,i)=>i+':'+d.state.active+':'+d.state.result).join('|')+duel.active;
 if(key!==targetKey){targetKey=key;$('enemy-targets').replaceChildren();duel.all.forEach((d,i)=>{if(!d.state.active)return;const b=document.createElement('button');b.textContent=(i===duel.active?'目标 ':'选择 ')+(i+1)+'号敌船'+(d.state.result?'（结束）':'');b.onclick=()=>duel.select(i);$('enemy-targets').append(b)})}

}
const legacyDraw=draw;
return {update,projectOverlays:anchorFishing,draw(clock,dt){legacyDraw(clock,dt);routine.draw(clock,dt);socialView.draw(clock);fishing.draw(clock,dt)},jobs,stop,panel,routine,fishing};
};
