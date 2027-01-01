/* An encounter runs on the deck simulation clock. Neither camera distance
   nor the debug panel enters a fire solution. Coordinates of every projectile
   are fixed in the ocean frame at launch, including a lead for the target. */
(function(root){
'use strict';
const T=root.DeckTactics||(typeof require==='function'&&require('./deck-tactics.js'));
const Impact=root.DeckImpact||(typeof require==='function'&&require('./deck-impact.js'));
const Guns=root.DeckGuns||(typeof require==='function'&&require('./deck-guns.js'));
const Waves=root.DeckWaves||(typeof require==='function'&&require('./deck-waves.js'));
const Gunnery=root.DeckGunnery||(typeof require==='function'&&require('./deck-gunnery.js'));
const Systems=root.DeckSystems||(typeof require==='function'&&require('./deck-systems.js'));
const EnemyHull=root.DeckEnemyHull||(typeof require==='function'&&require('./deck-enemy-hull.js'));
const EnemyCrew=root.DeckEnemyCrew||(typeof require==='function'&&require('./deck-enemy-crew.js'));
const Skeleton=root.DeckSkeleton||(typeof require==='function'&&require('./deck-skeleton.js'));
const {delta}=root.DeckWind||(typeof require==='function'&&require('./deck-wind.js'));
const {max,min,abs,hypot,exp,sin,cos,PI}=Math;
const {offset,local,relative,norm,clamp,rad,knot,metre}=T;
const tactics=['engage','ram','evade'];
const results={sunk:'击沉敌船',captured:'敌舰全员战死',escape:'成功脱离',lost:'敌船脱离',
  wreck:'我舰已沉没',overrun:'我舰全员战死'};
const guns={solid:{range:106,speed:595,lift:55},
  fireball:{range:98,speed:550,lift:81},chain:{range:97,speed:570,lift:68}};
const arc=42;
const firing=p=>p.range<=guns.solid.range&&p.off<=arc;
const inRange=(p,k)=>p.range<=guns[k].range&&p.off<=arc;
// Solve the constant-turn arc once at muzzle exit. A subsequent change of
// course may dodge the shot. The moving target never drags a flying ball.
function predict(s,dt){
  const half=(s.turnRate||s.rate||0)*dt*.5;
  const k=half*rad;
  const distance=s.speed*knot*dt*(abs(k)<1e-6?1:sin(k)/k);
  return {...offset({...s,heading:s.heading+half},distance,0),heading:norm(s.heading+half*2)};
}
const shotSide=p=>p.side<0?'左舷':'右舷';
function create({motion,helm,wind,orders,damage,flood,rescue,modules,channel,crew,systems,seed,
  onSpeak=()=>{},onEvent=()=>{},onLaunch=()=>{},onResolve=()=>{},muzzle,batteries,peer}){
  const s=motion.state,h=helm.state,w=wind.state,o=orders.state;
  const d={},splinterBursts=new Set();
  let serial=0,warning=false,waiting=0,random,rifleRoll,enemyParts;
  function reset(){
    if(d.active)orders.cancelQueue();
    for(const q of d.shots||[])if(q.ours)onResolve(false,true);
    Object.assign(d,{active:false,phase:'idle',result:null,tactic:null,course:null,escapeCourse:null,
      worldId:null,recorded:false,endedAt:null,flank:-1,side:-1,range:0,angle:0,off:90,x:0,z:0,throttle:1,foe:null,
      elapsed:0,lastCollision:-10,changed:0,after:0,practice:false,auto:false,silent:false,reload:0,shots:[],effects:[],history:[],
      rams:0,ramTack:null,ramRunup:null,runAfter:0,lastRam:-20,
      fired:0,hits:0,incoming:0,taken:0,bursts:0,escape:0,
      melee:null,lastEvent:'',notice:0,records:[],smallarms:[],musketFire:[],seed:null});
    serial=0;warning=false;waiting=0;
    splinterBursts.clear();
  }
  reset();
  function event(text,alert=false){
    d.history.unshift({at:d.elapsed,text});if(d.history.length>32)d.history.pop();
    d.lastEvent=text;d.notice=3.25;
    if(alert)onEvent(text);
  }
  function measure(){Object.assign(d,relative(s,d.foe))}
  const allDead=()=>crew.length>0&&crew.every(c=>c.dead===true||rescue.state.tasks[c.id]?.dead===true);
  // A peer owns a full player simulation. Only the fire solution and the
  // captain's commands belong to this object. Match resolution and movement
  // run once for the pair, never through the patrol AI.
  function pair(contact,sharedSeed=seed){
    reset();
    random=Gunnery.source(sharedSeed);
    rifleRoll=Gunnery.source(sharedSeed^0x16a9);
    Object.assign(d,{active:true,pvp:true,phase:'sailing',seed:sharedSeed,foe:contact,line:contact.heading});
    measure();
  }
  function start(preset='duel',name=preset==='skeleton'?Skeleton.name:'赤隼号',entry){
    if(peer||flood.sunk||allDead())return false;
    reset();
    const practice=preset==='practice',close=preset==='near',far=preset==='far';
    d.seed=seed!=null&&/^\d{1,10}$/.test(seed)?Number(seed)>>>0:Math.floor(Math.random()*4294967296);
    random=Gunnery.source(d.seed);
    rifleRoll=Gunnery.source(d.seed^0x16a9);
    enemyParts=Systems.create(true,undefined,(key,delta)=>d.foe.hull.spend(key,delta));
    const rising=preset==='skeleton';
    const pos=entry||(rising?Skeleton.lane(s):offset(s,metre*(close?2:far?73:19),metre*(close?-14:far?87:-55)));
    const f={north:pos.north,east:pos.east,name,heading:pos.heading??s.heading,course:pos.heading??s.heading,
      rate:0,speed:pos.speed??min(s.speed,10.5)*(close?.9:.83),
      // A patrol can start preparing shot during the visible intercept.
      // The gunners still have to reach their posts and warn before firing.
      sink:0,sunk:false,rig:100,intent:practice?'练习靶船':'列舷',reload:close?11:13-min(6,entry?.pursuit||0),
      bursts:0,warning:false,flash:0,gear:enemyParts.parts,rudder:100,crew:EnemyCrew.create(),
      medicine:4,treated:0,rifleShots:0,rifleHits:0};
    f.hull=EnemyHull.create(f,s);
    if(rising)Skeleton.begin(f);
    Object.assign(d,{active:true,phase:rising?'rising':'sailing',practice,foe:f,line:f.heading,flank:far?1:-1});
    measure();
    if(rising)event(shotSide(d)+'海水在翻涌！');
    else{onSpeak(7,'sighted');event(shotSide(d)+'发现'+f.name+' · '+T.rangeLabel(d.range));}
    return true;
  }
  const locked=()=>d.active&&['grapple','boarding'].includes(d.phase);
  const ended=()=>!!d.result;
  function finish(result){
    if(!d.active||ended())return;
    d.result=result;d.phase='ended';d.auto=false;d.course=null;d.throttle=1;
    d.foe.warning=false;
    for(const q of d.shots)if(q.ours)onResolve(false,true);
    d.shots.length=0;
    orders.cancelQueue();event(results[result]);
    onSpeak(7,['captured','sunk'].includes(result)?'victory':
      ['escape','lost'].includes(result)?'clearSea':'defeat');
  }
  function permit(key,p){
    if(key==='fullSpeed')return !!peer&&!!d.fullSpeed&&d.active&&!ended()&&!flood.sinking;
    if(['hold','board','assault','guard','flank','castOff'].includes(key))return false;
    if(d.active&&key==='standDown')return false;
    const special=tactics.includes(key)||['autoFire','silent'].includes(key);
    if(!d.active)return !special;
    if(ended())return false;
    if(peer&&['evade','port','starboard','both'].includes(key))return false;
    if(key==='ram'&&h.engaged)return false;
    if(d.phase==='rising'&&['ram','volley'].includes(key))return false;
    if(key==='ram')return !locked()&&s.shipId!=='cutter2'&&d.elapsed-d.lastRam>=7&&!d.foe.flood.sinking;
    if(locked())return false;
    if(['autoFire','silent'].includes(key))return p.battle;
    if(key==='volley')return o.stations.some(g=>g.ready&&g.side===d.side&&canFire(g));
    return true;
  }
  function standDown(){
    if(!d.active)return;
    d.auto=false;d.silent=false;
    if(d.tactic!=='evade'){
      d.tactic=d.course=null;d.throttle=1;
      if(!h.engaged)h.course=h.heading;
    }
  }
  function execute(key,plan=o){
    if(!d.active||ended())return false;
    if(locked()||!permit(key,plan))return false;
    if(key==='autoFire'||key==='silent'){
      d.auto=key==='autoFire';d.silent=key==='silent';
      onSpeak(7,key);return true;
    }
    if(!tactics.includes(key))return false;
    d.tactic=key;
    d.changed=d.elapsed;d.escape=0;d.escapeCourse=d.ramTack=d.ramRunup=null;waiting=0;
    d.foe.sternChase=0;d.foe.brokeOff=false;
    // A course change must not revoke the captain's fire order.
    if(key==='evade')d.silent=false;
    d.auto=!d.silent&&['engage','ram'].includes(key);
    d.flank=local(d.foe,s).z>0?-1:1;
    onSpeak(7,key);
    if(h.engaged&&peer){
      if(key==='engage')event('船长掌舵 · 侧舷迎敌，船首可冲撞');
    }else if(h.engaged)event('船长掌舵 · 交舵后执行机动',true);
    else if(s.anchored||s.targetSail===0)event(s.anchored?'船锚已下 · 请先起锚':'已收帆 · 请先升帆',true);
    return true;
  }
  function plan(propulsion=1,mark=null){
    T.guidance(d,s,w,h,propulsion,mark);
    if(locked()){
      d.course=null;d.throttle=0;
    }
    return d.course;
  }
  function canFire(g){
    return !d.active||(!ended()&&(!peer||!flood.sinking)&&d.phase==='sailing'&&!d.foe.flood.sinking&&
      (batteries?batteries[g.side]:d.reload)<=0&&
      g.side===d.side&&inRange(d,g.ammo||o.ammo));
  }
  function chance(g){
    if(!d.active||!crew[g.id])return null;
    const ammo=g.ammo||o.ammo;
    return Gunnery.chance(root.DeckRoster?root.DeckRoster.stats(crew[g.id])[1]:crew[g.id].aim,
      d.range,guns[ammo].range,s.roughness,h.rate,d.off,ammo,d.foe.gear);
  }
  function shoot(ours,g,index,burst){
    const source=ours?s:d.foe,target=ours?d.foe:s;
    const ammo=g.ammo,cal=guns[ammo];
    const t=clamp(d.range*metre/cal.speed,.46,2.65);
    const other=relative(target,source),seq=++serial;
    const from=ours?(muzzle?muzzle(g):Guns.playerMuzzle(g,58)):Guns.enemyMuzzle(g);
    const rendered=ours?null:d.foe.renderMuzzles?.[g.key];
    // Rendered bore offsets already include heel and pitch. Rebase on this
    // simulation tick, so skipped display frames cannot move the origin.
    const start=rendered?offset(source,rendered.fore,rendered.beam):offset(source,from.x-(ours?310:0),from.z);
    const shooter=ours?crew[g.id]:Gunnery.enemy[g.gunner];
    const aim=Gunnery.aim({ours,ammo,side:other.side,crew:shooter,distance:d.range,
      limit:cal.range,roughness:s.roughness,rate:ours?h.rate:d.foe.rate,
      off:ours?d.off:relative(d.foe,s).off,random,modules:peer?.modules||modules,playerTarget:!!peer||!ours,
      rigging:ours?d.foe.gear:systems.parts});
    const predicted=predict(target,t);
    const {column,lateral,band,part}=aim;
    let y=aim.y;
    if(part==='hull'){
      // Hull plates are in the model's frame. Aim at the projected plate,
      // not the pre-trim height or the same height on a different vessel.
      const sy=ours||s.shipId==='cutter2'?1:s.shipScale?.[1]??1;
      const plate=ours&&!peer&&(ammo!=='fireball'||band>0)?d.foe.modules.find(m=>m.section===aim.section&&m.band===band):null;
      y=((plate?.y??y)+50)*sy-50+Waves.liftFor(ours&&!peer?'raider':s.shipId);
    }
    const end=offset(predicted,column,lateral);
    const q={start,end,y0:rendered?.y??from.y,y,ours,ammo,id:seq,age:0,duration:t,band,part,
      lift:cal.lift*(.7+t*.35),index,burst,side:g.side,gun:g.key,aim};
    if(peer){q.playerTarget=true;peer.duel.state.incoming++;}
    d.shots.push(q);
    root.DeckAudio?.naval('cannon',{...start,y:q.y0});
    if(ours)d.fired++;else d.incoming++;
  }
  function launch(shots){
    if(!d.active||!shots.length||locked()||ended())return false;
    const eligible=shots.filter(canFire);
    if(!eligible.length)return false;
    d.bursts++;
    eligible.forEach((g,i)=>shoot(true,g,i,d.bursts));
    d.reload=4.5;if(batteries)batteries[d.side]=d.reload;
    waiting=0;onLaunch(eligible);
    event(shotSide(d)+'开火 · '+eligible.length+' 门');
    return true;
  }
  function gunsAtPosts(f,side){
    return Guns.battery(side<0?'port':'starboard')
      .filter(g=>Guns.enemyReady(g,f.crew[g.gunner])&&f.crew[g.gunner].work>=.2);
  }
  function covering(f,p){
    if(p===f||!p.station||p.flood.sinking||p.abandoned||p.brokeOff)return false;
    if(p.warning||s.time-p.lastVolley<(f.squad&&f.bursts?7.5:1.85))return true;
    // A ready ship which missed the last pass gets the next clear shot.
    // Do not wait on a dismounted battery or a ship outside the arc.
    if(p.bursts>=f.bursts||p.reload>2.8)return false;
    const view=relative(p,s);
    return firing(view)&&gunsAtPosts(p,view.side).length>0;
  }
  function returnFire(dt){
    const f=d.foe,view=relative(f,s);
    function order(node,reason){f.fireNode=node;f.fireReason=reason}
    if(d.practice||f.brokeOff||f.abandoned){
      warning=f.warning=false;
      return order('停火',d.practice?'练习靶船':f.brokeOff?'已放弃追击':'无可用船员');
    }
    f.reload=max(0,f.reload-dt);
    if(!firing(view)){
      if(warning){f.reload=max(f.reload,2.6);f.warning=warning=false}
      return view.range>guns.solid.range?order('待射','目标尚在射程外'):order('转舷就位','等待炮口转入射界');
    }
    if(f.reload>2.8)return order('装填','本轮尚未备妥');
    // Only a crew actually at the breeches can reserve the fleet's next
    // volley. A casualty or a change of beam releases it immediately.
    const ready=gunsAtPosts(f,view.side);
    if(f.station&&!ready.length){
      warning=f.warning=false;
      return order('等待炮手','当舷无人就位，友舰可接火');
    }
    if(!warning){
      if(f.station&&f.traffic.some(p=>covering(f,p)))
        return order('轮射待命','错开火力，友舰先射');
      f.warning=warning=true;f.reload=max(f.reload,2.45);
      onSpeak(7,'incoming');
    }
    if(!ready.length)return order('等待炮手','炮手尚未到达当舷炮位');
    if(f.reload>0)return order('瞄准','射界已打开，等待点火');
    f.bursts++;f.lastVolley=s.time;
    order('齐射',ready.length+' 门炮已点火');
    const ammo=f.bursts%3===2?'fireball':f.bursts%3===0?'chain':'solid';
    for(const g of ready){
      const i=g.post,hand=f.crew[g.gunner];
      const kind=i||d.range>guns[ammo].range?'solid':ammo;
      shoot(false,{...g,ammo:kind},i,f.bursts);
      hand.attacks++;hand.gunKick=.55;hand.action='点火开炮';
    }
    f.warning=warning=false;
    f.reload=12.8+f.flood.total*4+f.fire*1.6;
    event(d.foe.name+'开火 · 注意隐蔽');
  }
  function land(q,water){
    const f=d.foe,target=q.ours?f:s,p=local(target,q.end);
    const hit=!water;
    const side=p.z<0?-1:1;
    const point=water||q.end,part=hit?q.part:'miss';
    let y=q.y;
    const patrol=q.ours&&!peer;
    const section=clamp(Math.round((p.x+(patrol?130:162))/(patrol?65:78)),0,4);
    const place=part==='hull'?Gunnery.positions[section]:Gunnery.label[part];
    d.records.unshift({ours:q.ours,id:q.id,burst:q.burst,ammo:q.ammo,gun:q.gun,hit,place,part,band:q.band,
      shooter:q.aim.shooter,name:q.aim.name,skill:q.aim.skill,chance:q.aim.chance,roll:q.aim.roll});
    if(d.records.length>40)d.records.pop();
    if(hit&&part!=='hull'){
      const targetSystems=patrol?enemyParts:peer?.systems||systems;
      targetSystems.damage(part,q.ammo==='chain'?100:q.ammo==='solid'?64:48);
      if(!q.ours)event('我舰'+place+(targetSystems.parts[part].hp?'受损':'损毁')+' · 需要抢修',true);
    }
    // A round's effect on planking follows its ammunition.
    const grade=q.aim.grade??(q.ammo==='solid'?2:1);
    const fire=q.ammo==='fireball',sideHit=fire&&part==='hull'&&q.band>0;
    // Side hits can only carry flame inside through an actual breach.
    const ignites=m=>fire&&(!sideHit||m?.grade===2&&!m.patched);
    if(q.ours)onResolve(hit,false);
    if(hit&&q.ours)d.hits++;
    if(hit&&patrol){
      let panel;
      f.flash=.44;
      f.rig=enemyParts.drive*100;f.rudder=enemyParts.steer*100;
      if(part==='hull'){
        panel=f.hull.hit(side,q.band,section,grade,p.x);
        if(grade===2&&!f.flood.sinking)EnemyCrew.splinters(f,p.x,side,q.band);
      }
      if(ignites(panel))f.hull.ignite(side,section,sideHit?q.band:0,true);
    }else if(hit){
      const band=part==='hull'?q.band:0;
      const m=(peer?.modules||modules).find(m=>m.side===side&&m.section===section&&m.band===band);
      const targetDamage=peer?.damage||damage;
      (peer?.duel.state||d).taken++;
      if(m&&fire&&part!=='hull')targetDamage.ignite(m,true);
      if(m&&part==='hull'){
        // The nearest structural panel takes the damage. Keep the burst
        // at the final projectile coordinate, even across a panel seam.
        const lead=q.index===0;
        const intact=m.grade<2||m.patched;
        targetDamage.hit(side,m,grade);
        const lit=ignites(m)&&targetDamage.ignite(m,true);
        // Any new breach in the burst can throw splinters, even if the
        // lead shot fell short. One casualty at most, every other volley.
        if(intact&&m.grade===2&&q.burst%2===0&&!splinterBursts.has(q.burst)){
          const id=(peer?.rescue||rescue).impact(m,{kind:'splinters',x:310+p.x,z:p.z,y:q.aim.y});
          if(id!=null)splinterBursts.add(q.burst);
        }
        if(lead&&!peer){
          const effect=lit?(sideHit?'船板击穿 · 舱内起火':'甲板起火'):m.grade===1?
            (grade===2?'加固船板挡下重击 · 出现裂纹':'船板受损'):q.band===2?'水下破口':'船板击穿';
          event(shotSide({side})+'中弹 · '+effect);
        }
      }
    }
    d.effects.push({north:point.north,east:point.east,y:hit?y:point.y,kind:hit?'burst':'splash',
      age:Math.max(0,q.age-(water?.at??q.duration)),seed:q.id,ammo:q.ammo,part});
    root.DeckAudio?.naval(hit?'timber':'splash',d.effects.at(-1));
  }
  function fireControl(dt){
    const f=d.foe;
    d.reload=batteries?batteries[d.side]:max(0,d.reload-dt);
    let arrived=0,strikes=0;
    const parts=new Set();
    for(let i=d.shots.length-1;i>=0;i--){
      const q=d.shots[i];
      const previous=q.age;q.age+=dt;
      if(!q.overrun&&q.age>=q.duration)q.overrun=!Gunnery.lands(q,local(q.ours?f:s,q.end));
      const missed=q.part==='miss'||q.overrun;
      const water=missed&&Guns.waterContact(q,s,previous,q.age);
      if(missed?!water:q.age<q.duration)continue;
      const before=d.hits;
      land(q,water);d.shots.splice(i,1);
      if(q.ours){
        arrived++;strikes+=d.hits-before;
        if(d.hits>before)parts.add(Gunnery.label[q.part]);
      }
    }
    if(arrived){
      event(strikes?'命中 '+strikes+' / '+arrived+' · '+[...parts].join('、'):'未命中 · 炮弹落海');
    }
    if(peer)return;
    if(f.flood.sinking||flood.sunk||allDead()||locked())return;
    returnFire(dt);
    // A fleet chooses one target per beam after all hulls have moved.
    if(!batteries)freeFire(dt,d.auto);
  }
  function freeFire(dt,enabled){
    // Wait briefly for the rest of the broadside. A manual order, a change
    // of ammunition always takes precedence over free fire.
    if(!enabled||o.phase!=='ready'||o.pending||o.queue.length||!o.stations.some(g=>g.ready&&canFire(g))){
      waiting=0;return;
    }
    waiting+=dt;
    const available=o.stations.filter(g=>canFire(g)&&!g.blocked);
    if(peer&&d.tactic==='ram'||waiting>(d.bursts===0?3.65:1.65)||available.every(g=>g.ready))launch(orders.volley(d.side));
  }
  const enemyDead=()=>d.foe.crew.length>0&&d.foe.crew.every(c=>c.dead===true);
  function clearDeck(){
    const f=d.foe;
    if(f.kind!=='skeleton')return finish('captured');
    if(f.abandoned)return;
    f.abandoned=true;f.intent='无人操舵';f.speech=null;f.warning=warning=false;
    event('骷髅已肃清，船还浮着！打穿水线或撞沉它。',true);
  }
  function hurtEnemy(amount,x=0,exposedOnly=false){
    const targets=d.foe.crew.filter(c=>!c.dead&&(!exposedOnly||c.deck===0)).sort((a,b)=>abs(a.x-x)-abs(b.x-x));
    for(const c of targets){
      const hit=min(c.hp,amount);
      EnemyCrew.hurt(d.foe,c,hit);amount-=hit;
      if(amount<=0)break;
    }
    return targets[0];
  }
  function musket(ours,gunner,target,hit){
    d.musketFire.push({ours,gunner:gunner.id,target:target.id,age:0,hit,
      ax:gunner.x,az:gunner.z,bx:target.x,bz:target.z});
    root.DeckAudio?.naval('musket',offset(ours?s:d.foe,gunner.x-(ours?310:0),gunner.z));
  }
  function onDeck(hands,tasks){
    return hands.filter(c=>{
      const t=tasks[c.id];
      return c.id!==6&&c.id!==7&&!c.recital&&!c.ashore&&!c.overboard&&!c.portAway&&!c.shipReserve&&!c.dead&&
        !c.lookoutDuty&&!c.aerialReturn&&c.deck===0&&t&&!t.injured&&!t.transport;
    });
  }
  function rifleHit(target,aid){
    const chance=clamp(.49-.01*d.range-(target.moving?.105:0)-.07*s.roughness,.07,.43);
    return rifleRoll()<chance&&aid.rifleHit(target.id);
  }
  function enemyMuskets(dt){
    const f=d.foe;
    if(d.practice||f.abandoned||f.brokeOff||d.phase!=='sailing')return;
    const exposed=onDeck(crew,rescue.state.tasks);
    for(const p of f.crew){
      if(p.node!=='musket'||p.dead||p.injured||p.moving||p.weaponReload||
          !exposed.length||d.range>35||relative(f,s).off>60){
        p.aimTime=0;p.mark=null;continue;
      }
      const target=exposed.find(c=>c.id===p.mark)||exposed[(p.id+f.rifleShots)%exposed.length];
      if(p.mark!==target.id){p.mark=target.id;p.aimTime=0;}
      const aim=local(f,offset(s,target.x-310,target.z));
      p.heading=Math.atan2(aim.x-p.x,aim.z-p.z);
      p.aimTime+=dt;
      if(p.aimTime<1.15+p.objective*1.55)continue;
      p.aimTime=0;p.shotFlash=.22;p.weaponReload=6;p.action='火枪射击';f.rifleShots++;
      const hit=rifleHit(target,rescue);
      musket(false,p,target,hit);
      if(hit){
        f.rifleHits++;
        rescue.wound(target.id,'火枪负伤，等待包扎');
        event(target.name+' 被敌方火枪击中',true);
        exposed.splice(exposed.indexOf(target),1);
      }
    }
  }
  function fireMuskets(wounds){
    const f=d.foe;
    if(!d.active||ended()||d.phase==='rising'||f.abandoned||f.flood.sinking||flood.sinking)return;
    const exposed=peer&&onDeck(peer.crew,peer.rescue.state.tasks);
    if(peer&&!exposed.length)return;
    orders.muskets(d,c=>{
      const x=local(f,offset(s,c.x-310,c.z)).x;
      let victim,hit=true;
      if(peer){
        if(!exposed.length)return;
        victim=exposed.reduce((a,b)=>abs(a.x-310-x)<=abs(b.x-310-x)?a:b);
        hit=rifleHit(victim,peer.rescue);
        if(hit){
          wounds.push({side:peer,id:victim.id});
          exposed.splice(exposed.indexOf(victim),1);
        }
      }else{
        victim=hurtEnemy(8,x,true);
        if(!victim)return;
        f.reload+=.25;
      }
      musket(true,c,victim,hit);
      d.smallarms.unshift({id:c.id,time:d.elapsed,target:f.name||'敌船',effect:peer?(hit?'击伤敌员':'未命中'):'压制装填'});
      d.smallarms.length=min(30,d.smallarms.length);
      return local(s,offset(f,victim.x-(peer?310:0),victim.z));
    });
    if(!peer&&enemyDead())clearDeck();
  }
  function jolt(hit,count){
    const pulse=Impact.strike(s,hit,d.seed,count,rescue,hit.normal??s.heading,true);
    d.ramPulse=pulse;
    if(pulse.lost!=null)onSpeak(pulse.lost,'overboard','我落水了！把绳梯放下来！');
    root.DeckAudio?.naval('timber',hit);root.DeckAudio?.naval('splash',hit);
    root.DeckAudio?.ram?.(pulse.power);
  }
  function strikeRam(hit){
    const f=d.foe,section=EnemyHull.sectionAt(hit.x);
    const strong=hit.speed>=6,ours=hit.side>0?-1:1;
    d.lastRam=d.lastCollision=d.elapsed;d.rams++;
    const hole=f.hull.hit(hit.side,2,section,2,hit.x);
    f.hull.flooding.ingress(section,hit.side,clamp(hit.speed*.056,.12,.72));
    if(strong){
      const next=section===4?3:section+1;
      f.hull.hit(hit.side,2,next,2);
      f.hull.flooding.ingress(next,hit.side,.24);
    }
    const bow=modules.find(m=>m.side===ours&&m.section===4&&m.band===1);
    if(bow)damage.hit(ours,bow,1);
    f.reload=max(f.reload,5);f.warning=warning=false;
    jolt(hit,d.rams);
    f.speed*=.48;s.speed*=.29;
    d.effects.push({...hit,y:hole.y+24,age:0,kind:'burst',ammo:'solid',seed:++serial},
      {...hit,y:-72,age:0,kind:'splash',ammo:'solid',seed:++serial});
    if(d.tactic==='ram'){
      d.tactic='engage';d.auto=!d.silent;d.course=null;d.flank=hit.side>0?-1:1;
    }
    const report='撞角击穿敌舰'+Gunnery.positions[section]+' · '+(strong?'两舱进水':'一舱进水');
    event(report+(h.engaged?'':'，恢复列舷交战！'));
    onEvent(h.engaged?report:'撞击完成，恢复列舷交战！');
  }
  function update(dt){
    if(!d.active||!(dt>0&&Number.isFinite(dt)))return;
    const f=d.foe;
    for(const puff of d.effects)puff.age+=dt;
    d.effects=d.effects.filter(p=>p.age<1.07);
    for(const shot of d.musketFire)shot.age+=dt;
    d.musketFire=d.musketFire.filter(q=>q.age<1.05);
    f.flash=max(0,f.flash-dt);
    if(ended()){d.after+=dt;measure();return}
    d.elapsed+=dt;d.notice=max(0,d.notice-dt);
    if(peer){
      measure();fireControl(dt);
      return;
    }
    if(flood.sunk)return finish('wreck');
    if(allDead())return finish('overrun');
    if(d.phase==='rising'){
      const before=f.rise.age;
      const surfaced=Skeleton.advance(f,d.elapsed);
      measure();
      // Once clear of the surface, the same hands walk to their guns.
      // No crew jobs or gunfire are processed while fully submerged.
      if(d.elapsed>Skeleton.launch)EnemyCrew.update(f.crew,f,d,min(dt,d.elapsed-Skeleton.launch),enemyParts);
      if(before<Skeleton.launch&&d.elapsed>=Skeleton.launch){
        event(shotSide(d)+'骷髅船破水！准备迎战！');
      }
      if(!surfaced)return;
      d.phase='sailing';event('骷髅船列舷，击沉才能获胜');
      return;
    }
    const view=relative(f,s);
    f.facingSide=view.side;
    // While the bow or stern is crossing the target, send gunners to the
    // coming beam. The actual shot still checks today's bearing and seat.
    const next=delta(f.heading+view.angle,f.course);
    f.plannedSide=d.phase==='sailing'&&!f.brokeOff&&!f.abandoned&&!f.flood.sinking&&
      view.off>arc&&abs(abs(next)-90)<=arc?Math.sign(next):null;
    if(!f.flood.sinking&&!f.abandoned)EnemyCrew.update(f.crew,f,d,dt,enemyParts);
    if(f.flood.sinking){
      // No manoeuvre, grappling or escape during the submergence.
      f.hull.update(dt);measure();fireControl(dt);
      if(f.sunk)finish('sunk');
      return;
    }
    if(!locked()){
      if(!f.fire){
        f.rig=enemyParts.drive*100;f.rudder=enemyParts.steer*100;
      }
      if(f.abandoned){
        f.speed*=exp(-dt/2.1);f.rate=0;
        Object.assign(f,offset(f,knot*f.speed*dt,0));
      }else T.advanceFoe(dt,d,s,w,channel);
      const ram=(h.engaged||d.tactic==='ram')&&d.elapsed-d.lastRam>=7&&T.ramContact(s,f);
      if(ram)strikeRam(ram);
      const impact=T.separate(s,f,s.shipId==='brig8'?135:181,s.shipId==='brig8'?94:103),reef=channel?.separate(f,true);
      if(impact&&impact.speed>.7&&d.elapsed-(d.lastCollision??-10)>2){d.lastCollision=d.elapsed;
        if(impact.speed>3.5)jolt(impact,~Math.round(d.elapsed*30));
        const part=modules.filter(m=>m.side===impact.side&&m.band===(impact.speed>3.5?2:1)).sort((a,b)=>abs(a.x-impact.x)-abs(b.x-impact.x))[0];
        if(part)damage.hit(impact.side,part,impact.speed>3.5?2:1);
        const contact=local(f,s);
        f.hull.impact(contact.x,contact.z<0?-1:1,impact.speed);
        event('碰撞警报：两船发生撞击，船壳受损！',true);
      }
      if(reef&&reef.speed>.7){f.hull.impact(reef.x-310,reef.side,reef.speed);event(reef.rock?.startsWith('float-')?'敌舰撞上浮码头，船壳受损':'敌舰触礁，船壳受损');}
      measure();
    }
    if(ended())return;
    measure();fireControl(dt);f.hull.update(dt);
    if(f.flood.sinking){
      d.phase='sailing';d.melee=null;d.auto=false;d.tactic=d.course=null;d.throttle=1;
      f.speed=f.rate=0;f.intent='沉没中';f.warning=warning=false;
      event('敌舰进水失控，正在下沉');
      if(f.sunk)finish('sunk');
      return;
    }
    if(!f.abandoned){
      enemyMuskets(dt);
      if(!batteries)fireMuskets();
      if(!f.abandoned&&!ended()&&enemyDead())clearDeck();
      if(ended())return;
    }
    if(flood.sunk)return finish('wreck');
    if(allDead())return finish('overrun');
    if(d.tactic==='evade'&&d.range>=91)d.escape+=dt;
    else d.escape=0;
    // Don't resolve one escort as lost while the player is actively
    // fighting her formation. The evade order still clears the fleet.
    if(d.escape>=3||d.range>157&&!f.squad?.engaged)finish(d.tactic==='evade'?'escape':'lost');
  }
  const api={state:d,start,pair,reset,execute,plan,permit,launch,canFire,freeFire,fireMuskets,update,locked,standDown,chance,
    cooldown:side=>batteries?batteries[side]:d.reload};
  orders.connect(api);
  return api;
}
const api={create,guns,arc,tactics,results,inRange};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckDuel=api;
})(typeof window==='undefined'?globalThis:window);
