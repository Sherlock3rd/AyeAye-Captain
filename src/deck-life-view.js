window.DeckLifeView=function({life,sim,helm,motion,orders,rescue,damage,modules,flood,duel,world,sailors,scene,flash,talk,camera,view,getMode,isCloseView,focusCards,clearInput}){
const $=id=>document.getElementById(id),jobs=new Map(),s=life.state;
const safe=()=>motion.state.speed<.2&&!flood.sinking&&!duel.all.some(d=>d.state.active&&!d.state.result)&&!orders.state.battle;
const canFish=()=>safe()&&motion.state.anchored&&!orders.state.anchor&&!['anchor','weigh'].includes(orders.state.pending)&&!orders.state.queue.some(k=>['anchor','weigh'].includes(k))&&!rescue.state.tasks[6]?.injured&&!routine.state.needs[6].sick;
const showFishing=()=>canFish()&&isCloseView()&&!captainJob&&!routine.social.state.active?.captain&&!document.querySelector('dialog[open]');
const style=document.createElement('style');style.textContent=`
#life-toolbar{position:fixed;top:68px;left:50%;transform:translateX(-50%);z-index:12;display:flex;gap:6px;align-items:center;padding:6px 10px;background:#152735ed;border:1px solid #688695;border-radius:8px;color:#f4dfb4;font-size:12px}
#life-toolbar button,#life-panel button{padding:6px 10px}#life-panel{width:min(480px,90vw);max-height:75vh;overflow:auto;background:#152735;color:#f3dfb6;border:1px solid #8298a3;border-radius:14px;padding:20px}#life-panel::backdrop{background:#00101c99}#life-panel table{width:100%;border-collapse:collapse}#life-panel td{padding:7px;border-bottom:1px solid #50616a}#fish-meter{position:relative;width:100%;height:18px;background:linear-gradient(90deg,#60383b 0 38.88%,#388b68 38.88% 61.11%,#60383b 61.11%);margin:12px 0}#fish-marker{position:absolute;height:20px;width:4px;background:white}#fish-box{position:fixed;left:50%;bottom:130px;transform:translateX(-50%);width:260px;z-index:14;background:#142c3ded;padding:12px;color:#f4dfb4;border-radius:10px}#life-panel small{display:block;margin:8px 0;color:#bac9cf}@media(max-width:600px){#life-toolbar{top:101px;width:max-content;max-width:96vw;flex-wrap:wrap;font-size:10px}#fish-box{bottom:180px}#life-toolbar button{padding:4px;font-size:11px}}
`;document.head.append(style);
const bar=document.createElement('div');bar.id='life-toolbar';bar.innerHTML='<span id="ship-time"></span><button id="captain-fish" hidden>船长钓鱼</button>';document.body.append(bar);
const warehouse=document.createElement('button');warehouse.id='warehouse-open';warehouse.textContent='仓库';warehouse.title='船长预览 · 仓库';$('monitor').append(warehouse);
const panel=document.createElement('dialog');panel.id='life-panel';panel.innerHTML='<h2>船长预览 · 仓库</h2><table id="stock-list"></table><p id="cleanliness"></p><button id="cook-food">烹饪：2 鲜食 + 1 淡水 → 2 熟食</button><small>船员实际用餐消耗加工食物与淡水，船医治疗消耗酒。厨师自动到灶边加工；此按钮为手动补充加工。货物可用于当前运输委托，交付时从库存扣除。</small><details><summary>最近收支</summary><div id="stock-log"></div></details><p><button id="warehouse-close">返回甲板</button></p>';document.body.append(panel);
warehouse.onclick=()=>{refresh();panel.showModal()};$('warehouse-close').onclick=()=>panel.close();$('cook-food').onclick=()=>{flash(life.cook()?'食物已加工入仓':'原料不足或加工食物已满仓');refresh()};
const fish=document.createElement('div');fish.id='fish-box';fish.hidden=true;fish.innerHTML='<strong id="fish-status"></strong><div id="fish-meter"><i id="fish-marker"></i></div><button id="reel-fish">提竿</button><button id="quit-fish">结束钓鱼</button>';document.body.append(fish);
const debug=document.createElement('section');debug.innerHTML='<div class="legend"><b>生活与多舰调试</b></div><button id="spawn-enemy">增加敌船（最多3艘）</button><div id="enemy-targets"></div><button id="debug-night">切到午夜</button><button id="debug-dawn">切到清晨</button><button id="debug-mast">主桅实体破坏</button><button id="debug-anchor">船锚脱落</button><div id="enemy-jobs"></div>';$('debug').append(debug);
$('debug-night').onclick=()=>{s.seconds=0};$('debug-dawn').onclick=()=>{s.seconds=6*3600};
$('spawn-enemy').onclick=()=>{if(!duel.state.active)duel.start('duel');else if(!duel.spawn())flash('当前最多同时三艘敌船')};
$('debug-mast').onclick=()=>{const p=motion.state.gear.main;p.hp=0;p.progress=p.work=0;p.paid=false};
$('debug-anchor').onclick=()=>{const target=modules.find(m=>m.side>0&&m.section===4&&m.band===0);if(target)damage.hit(1,target,2);flash('锚座受损 · 保险链承重，船员到场后牵引修复')};
let captainJob=null;
const fishing=DeckFishingView({life,sim,motion,world,sailors,camera,view,getMode,clearInput,safe,flash,talk,rescue,getRoutine:()=>routine});
function stop(){if(captainJob){sim.release(6);captainJob=null}s.fish=null;fish.hidden=true;fishing.stop()}
$('captain-fish').onclick=()=>{if(!showFishing())return;helm.release(false);routine.cancel(6);if(!sim.order(6,0,350,26))return;captainJob={path:sim.crew[6].path};fishing.start();fish.hidden=false};
$('quit-fish').onclick=stop;
$('reel-fish').onclick=()=>{if(!canFish()){stop();return}if(s.fish?.done){fishing.reset();life.cast(canFish())}else if(s.fish?.phase!=='fight')life.reel()};
$('reel-fish').onpointerdown=e=>{if(s.fish?.phase==='fight'){e.currentTarget.setPointerCapture(e.pointerId);life.setReeling(true)}};
for(const event of ['pointerup','pointercancel','lostpointercapture'])$('reel-fish').addEventListener(event,()=>life.setReeling(false));
$('reel-fish').onkeydown=e=>{if(['Space','Enter'].includes(e.code)&&s.fish?.phase==='fight'){e.preventDefault();e.stopPropagation();life.setReeling(true)}};
$('reel-fish').onkeyup=e=>{if(['Space','Enter'].includes(e.code)){e.preventDefault();e.stopPropagation();life.setReeling(false)}};
addEventListener('blur',()=>life.setReeling(false));
const tools=sailors.map(DeckPoses.workKit);
const laundry=StackShip.group(world.levels[0].base);
StackShip.batch(laundry,p=>{for(const x of [206,266])p(x,-19,0,1.6,1.6,15,'#a4774b');p(236,-19,14,60,.65,.65,'#c8be9b')});
laundry.visible=false;
const retryAt=new Map();
const labels={fishing:'钓鱼获取食物',deck:'刷洗甲板',clothes:'晾晒衣服',flag:'刷洗备用旗帜'};
const routine=DeckRoutineView({life,sim,rescue,motion,flood,duel,orders,world,sailors,talk,legacy:jobs,flash,captainBusy:()=>!!captainJob||helm.state.engaged||helm.state.approaching});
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
 life.state.location={north:motion.state.north,east:motion.state.east};life.update(dt,sim.crew.filter(c=>!c.ashore).length);
 routine.update(dt);
 if(captainJob){
  const c=sim.crew[6];if(!canFish()||c.path!==captainJob.path){stop()}else if(!c.moving&&!s.fish)life.cast(true);
 }
 for(const c of sim.crew){
  if(c.ashore){jobs.delete(c.id);continue;}
  if(c.id===6||c.id===7||c.aerialReturn||c.lookoutDuty)continue;
  if(routine.jobs.has(c.id))continue;
  const t=rescue.state.tasks[c.id];let j=jobs.get(c.id);
  const urgent=t?.injured||!['manual','patrol','fishing','deck','clothes','flag'].includes(t?.kind);
  if(j&&(!safe()||urgent||c.path!==j.path||c.captainOrder)){
   if(c.path===j.path&&!urgent&&!c.captainOrder)sim.release(c.id);jobs.delete(c.id);j=null;
  }
  if(!safe()||urgent||c.captainOrder||(!j&&c.ordered))continue;
  if(!j){
   if((retryAt.get(c.id)||0)>motion.state.time)continue;
   const trades=['fishing','deck','fishing','flag','deck','deck',null,null,'deck','clothes','clothes','fishing','flag','deck','fishing','clothes'];
   // Choose work bays on solid planking. The positive-Z stair openings,
   // bitts, mast feet, guns and other reserved footprints stay clear.
   const fishers=[...jobs.values()].filter(j=>j.kind==='fishing').length;
   let kind=trades[c.id];if(kind==='fishing'&&fishers>=2)kind='deck';
   const used=[...jobs.values()].map(j=>j.target);
   const bays={clothes:[[220,-15],[249,-15]],flag:[[366,-23],[396,-23]],
    fishing:[[307,26],[198,-26],[367,26],[456,-26]],
    deck:[[265,23],[314,-23],[229,23],[375,24],[197,-23],[465,-23],[339,-24],[485,23],[258,-24],[448,24],[326,23],[222,-24]]};
   let berth;
   for(const [x,z] of bays[kind]){
    if(used.some(v=>v&&Math.hypot(v.x-x,v.z-z)<17)||sim.crew.some(other=>{
     const p=other.path.at(-1)||other;return other!==c&&p.deck===0&&Math.hypot(p.x-x,p.z-z)<16;
    }))continue;
    const q=sim.order(c.id,0,x,z,{autonomous:true});
    if(!q)continue;
    if(Math.abs(q.x-x)<=2&&Math.abs(q.z-z)<=1){berth=q;break}
    sim.release(c.id);
   }
   if(!berth){retryAt.set(c.id,motion.state.time+1.5);continue;}
   j={kind,path:c.path,elapsed:0,target:berth,travel:0};jobs.set(c.id,j);
  }
  j.travel+=dt;if(c.moving&&j.travel>24){sim.release(c.id);jobs.delete(c.id);continue;}
  Object.assign(t,{kind:j.kind,action:c.moving?'前往生活工位':labels[j.kind],reason:'行为树：停船且无紧急任务 → '+labels[j.kind],working:!c.moving,progress:j.elapsed/18});
  if(!c.moving&&c.deck===0&&Math.hypot(c.x-j.target.x,c.z-j.target.z)<1){if(!j.elapsed){const key=j.kind==='fishing'?'angling':j.kind;talk.speak(c.id,key)}j.elapsed+=dt;if(j.elapsed>=18){if(j.kind==='fishing')life.change('raw',1,'船员钓鱼');else s.clean=Math.min(100,s.clean+3);sim.release(c.id);jobs.delete(c.id);j.elapsed=0}}
 }
}
function refresh(){
 if(!document.body.classList.contains('captain-hud'))$('stock-list').innerHTML=Object.entries(DeckLife.names).map(([key,label])=>'<tr><td>'+label+'</td><td>'+s.stock[key]+'</td></tr>').join('');
 $('cleanliness').textContent='船只清洁度 '+Math.round(s.clean)+'%';
 $('stock-log').textContent=s.ledger.slice(0,10).map(r=>'第'+r.day+'日 '+r.hour+'时 '+r.why+' '+DeckLife.names[r.key]+' '+(r.n>0?'+':'')+r.n).join(' · ');
}
let targetKey='',uiTick=0;
function draw(clock,dt){
 const light=life.daylight;
 for(const o of scene.children){if(o.isHemisphereLight)o.intensity=.28+2.05*light;if(o.isDirectionalLight)o.intensity=.08+.85*light}
 document.body.style.backgroundColor=new THREE.Color('#10263b').lerp(new THREE.Color('#b8dae5'),light).getStyle();
 $('stage').style.filter='brightness('+(.92+.08*light)+') saturate('+(.8+.2*light)+')';
 $('ship-time').textContent='第 '+s.day+' 日 '+String(Math.floor(life.hour)).padStart(2,'0')+':'+String(Math.floor(s.seconds/60)%60).padStart(2,'0')+(light<.2?' · 夜':' · 昼');
 $('captain-fish').hidden=!showFishing();
 if(captainJob){$('fish-status').textContent=s.fish?.result||'船长正前往舷边';$('fish-marker').style.left=Math.min(100,(s.fish?.age||0)/9*100)+'%';$('reel-fish').disabled=!s.fish;$('reel-fish').textContent=s.fish?.done?'再次抛竿':s.fish?.phase==='fight'?'按住收线 / 松开卸力':'提竿'}
 laundry.visible=false;
 for(const [i,kit] of tools.entries()){
  kit.root.visible=false;
  const j=jobs.get(i),m=sailors[i],c=sim.crew[i],task=rescue.state.tasks[i];
  if(!j||!m.root.visible||c.moving||c.deck!==0||c.path!==j.path||task?.injured||task?.kind!==j.kind||!task.working||j.elapsed<=0||routine.jobs.has(i))continue;
  if(j.kind==='clothes')laundry.visible=true;
  DeckPoses.work(m,i,c,kit,j.kind,clock,world,motion,j.elapsed);
 }
 const key=duel.all.map((d,i)=>i+':'+d.state.active+':'+d.state.result).join('|')+duel.active;
 if(key!==targetKey){targetKey=key;$('enemy-targets').replaceChildren();duel.all.forEach((d,i)=>{if(!d.state.active)return;const b=document.createElement('button');b.textContent=(i===duel.active?'目标 ':'选择 ')+(i+1)+'号敌船'+(d.state.result?'（结束）':'');b.onclick=()=>duel.select(i);$('enemy-targets').append(b)})}
 uiTick+=dt;if(uiTick>.4){uiTick=0;if(panel.open)refresh()}
}
const legacyDraw=draw;
return {update,projectOverlays:anchorFishing,draw(clock,dt){legacyDraw(clock,dt);routine.draw(clock,dt);socialView.draw(clock);fishing.draw(clock,dt)},jobs,stop,panel,routine,fishing};
};
