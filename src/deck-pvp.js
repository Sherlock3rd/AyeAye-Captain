/* A match has exactly two player rigs. Either a second captain or the
   timeout bot supplies the opposing orders. No patrols, ports or escape. */
(function(root){
'use strict';
const T=root.DeckTactics||(typeof require==='function'&&require('./deck-tactics.js'));
const Impact=root.DeckImpact||(typeof require==='function'&&require('./deck-impact.js'));
const Duel=root.DeckDuel||(typeof require==='function'&&require('./deck-duel.js'));
const Flood=root.DeckFlood||(typeof require==='function'&&require('./deck-flood.js'));
const Gunnery=root.DeckGunnery||(typeof require==='function'&&require('./deck-gunnery.js'));
const {abs,cos,sin,hypot,max,round}=Math;
const {metre,rad,local,bearing,clamp}=T;
const arena=Object.freeze({north:-80000,east:-80000,radius:1120*metre});
const woundLimit=3;
const fullSpeed=Object.freeze({duration:10,cooldown:60,speed:1.45});
// The weather stream never consumes a shot roll. Only simulated match
// time advances it, including when the two clients have different FPS.
function weather(seed){
  const roll=Gunnery.source((seed^0x73a11b59)>>>0);
  const skies=[['晴',0,.98],['多云',0,.82],['阵雨',.5,.72],['暴雨',.91,.61]];
  function front(old){
    const type=old?(old.type+1+Math.floor(roll()*3))%4:Math.floor(roll()*4);
    const source=old?T.norm(old.source+(roll()<.5?-1:1)*(36+roll()*100)):roll()*360;
    const tier=old?(old.tier+1+Math.floor(roll()*2))%3:Math.floor(roll()*3);
    const roughness=.22+tier*.27+roll()*.16;
    return {type,tier,source,roughness,wind:12+type*2+roll()*7,cross:roll()*.65,
      rain:skies[type][1],light:skies[type][2],duration:108+Math.floor(roll()*25)};
  }
  let current=front(),previous=current,at=0;
  const state={};
  function advance(t){
    while(t>=at+current.duration){at+=current.duration;previous=current;current=front(previous);}
    const x=clamp((t-at)/18,0,1),u=x*x*(3-2*x);
    const turn=T.norm(current.source-previous.source+180)-180;
    state.source=T.norm(previous.source+turn*u);
    for(const k of ['wind','roughness','cross','rain','light'])state[k]=previous[k]+(current[k]-previous[k])*u;
    state.jade=.18+.32*state.light;state.silver=.5*(1-state.light);
    state.name=skies[current.type][0];
    state.waves=state.roughness<.45?'小浪':state.roughness<.72?'中浪':'大浪';
    state.since=at;state.next=at+current.duration;
    return state;
  }
  advance(0);
  return {advance,state};
}
// A single swell frame for both hulls. Rotating the wave origin about the
// centre every time the breeze shifted used to fling waves past the outer rim.
function seaPosition(s){
  const n=s.north-arena.north,e=s.east-arena.east;
  s.waveX=n*cos(s.windTurn)+e*sin(s.windTurn);
  s.waveZ=e*cos(s.windTurn)-n*sin(s.windTurn);
  // Separation and the canyon edge can move either hull after its motion tick.
  if(s.ramPulse)Object.assign(s.ramPulse,local(s,s.ramPulse));
}
const limit=arena.radius-306; // Includes the bowsprit, even when side-on.
const distance=s=>hypot(s.north-arena.north,s.east-arena.east);
const clearance=s=>limit-distance(s);
function constrain(s){
  const r=distance(s);
  if(r<=limit)return false;
  const n=(s.north-arena.north)/r,e=(s.east-arena.east)/r;
  s.north=arena.north+n*limit;s.east=arena.east+e*limit;
  // Kill only the outward component. The captain can turn back or slide
  // along the line. Contact never inflicts damage or awards a win.
  const outward=max(0,n*cos(s.heading*rad)+e*sin(s.heading*rad));
  s.speed*=Math.sqrt(max(0,1-outward*outward));
  return true;
}
function course(side,goal){
  const s=side.motion.state,w=side.wind.state;
  if(s.anchored||side.helm.state.engaged||side.flood.sinking){
    side.returning=false;
    return goal;
  }
  const home=bearing(arena.north-s.north,arena.east-s.east);
  const room=clearance(s),lead=clamp(s.speed*T.knot*5.5,165,465);
  if(room>lead+80)side.returning=false;
  if(!side.returning&&room<lead){
    const outward=a=>cos((a-home)*rad)<.18;
    if(outward(s.heading)||outward(goal??side.helm.state.course))side.returning=true;
  }
  return side.returning?T.bestCourse(w.world,home,s.heading):goal;
}
// Flood confirms the loss after a sustained critical level. The last
// recoverable point stays visible until then, even at the threshold.
const lost=f=>f.sinking||f.sunk;
function buoyancy(f){
  return lost(f)?0:clamp(round(100*(1-f.total/Flood.danger)),1,100);
}
function sinkResult(a,b){
  return lost(a)?(lost(b)?'draw':'wreck'):lost(b)?'sunk':null;
}
// The debrief is a per-match log, never part of the voyage or the save.
// Sample simulation time (including fast-forward) and keep the exact
// opening, first hits, first rams and last tick even in an unusually long duel.
function createLog(seats){
  const frames=[],events=[];
  // The live health gauge recovers. The report counts distinct sailors
  // throughout this match, reclassifying a fatal injury only once.
  const losses=seats.map(()=>({wounded:new Set(),dead:new Set()}));
  let interval=.5,next=0,complete=false;
  function record(time,result){
    if(complete)return;
    const last=frames.at(-1),marks=[];
    let casualty=false;
    for(const [i,side] of seats.entries()){
      const {wounded,dead}=losses[i],tasks=side.rescue.state.tasks;
      for(const c of side.crew){
        if(c.ashore||c.portAway||c.shipReserve)continue;
        const t=tasks[c.id];
        if(c.dead||t?.dead){
          wounded.delete(c.id);
          dead.add(c.id);
        }else if(t?.injured&&!dead.has(c.id))wounded.add(c.id);
      }
      if(!last)continue;
      const q=side.duel.state,previous=last.ships[i];
      if(wounded.size!==previous.wounded||dead.size!==previous.dead)casualty=true;
      for(const stat of ['hits','rams']){
        if(q[stat]&&!previous[stat])marks.push({side:i,stat});
      }
    }
    if(!result&&!marks.length&&!casualty&&time+1e-8<next)return;
    const ships=seats.map((side,i)=>{
      const {east,north,heading}=side.motion.state,{fired,hits,rams}=side.duel.state;
      return {x:(east-arena.east)/metre,y:(arena.north-north)/metre,heading,
        wounded:losses[i].wounded.size,dead:losses[i].dead.size,
        hp:buoyancy(side.flood),fired,hits,rams,timber:side.life.state.stock.timber};
    });
    const frame={time,ships,marked:casualty||!!marks.length};
    frames.push(frame);
    for(const mark of marks)events.push({...mark,time});
    if(time+1e-8>=next)next=time+interval;
    if(frames.length>=1800){
      const thin=frames.filter((f,i)=>i%2===0||f.marked||f===frame);
      frames.splice(0,frames.length,...thin);
      interval*=2;next=time+interval;
    }
    complete=!!result;
  }
  return {frames,events,record};
}
// Boost the target speed. Inertia, wind, sail area and anchoring still
// apply. Each captain's timer advances only on shared simulation ticks.
function fullSpeedControl({motion,damage,duel,flood}){
  const s=motion.state,q=duel.state,hull=damage.state;
  const timer=q.fullSpeed={duration:fullSpeed.duration,left:0,cooldown:0};
  let speed,guard;
  duel.fullSpeed=()=>{
    if(q.result||flood.sinking||timer.cooldown>0||s.anchored||!s.targetSail)return false;
    speed=s.shipSpeed;guard=hull.hullGuard??0;
    s.shipSpeed=speed*fullSpeed.speed;hull.hullGuard=Math.min(1,guard+.50);
    timer.left=timer.duration;timer.cooldown=fullSpeed.cooldown;
    timer.line=q.tactic==='ram'?'全速冲撞！都抓稳了！':'全帆吃风，全速前进！';
    return true;
  };
  const remaining=(t,dt)=>t>dt+1e-9?t-dt:0;
  return dt=>{
    timer.cooldown=remaining(timer.cooldown,dt);
    if(timer.left<=0)return;
    timer.left=remaining(timer.left,dt);
    if(timer.left===0){s.shipSpeed=speed;hull.hullGuard=guard;}
  };
}
function create(blue,red){
  const seats=[blue,red],history=[];
  const log=createLog(seats);
  const seed=/^\d{1,10}$/.test(blue.seed??'')?Number(blue.seed)>>>0:Math.floor(Math.random()*4294967296);
  let played=false,started=false,lastCollision=-10,players=false,order=seats,gameSeed=seed;
  let climate=weather(seed);
  function primeSea(side){
    const s=side.motion.state,sky=climate.state,w=side.wind.state;
    Object.assign(s,{arenaSea:true,sea:1,environment:sky,daylight:sky.light,roughness:sky.roughness,
      rain:sky.rain,cross:sky.cross,windTurn:sky.source*rad,wind:w,travel:0,weatherTime:0,seaTimeOffset:0});
    Object.assign(w,{source:sky.source,world:sky.source,heading:s.heading,knots:sky.wind,
      order:T.norm(sky.source-s.heading),bearing:T.norm(sky.source-s.heading)});
    seaPosition(s);
  }
  for(const [i,side] of seats.entries()){
    side.contact={name:i?'红帆':'蓝帆 · 船长',kind:'player',shipId:'nemesis',
      modules:side.modules,crew:side.crew,gear:side.systems.parts,flood:side.flood,flash:0};
    side.batteries={'-1':0,1:0};
    side.duel=Duel.create({...side,peer:seats[1-i],seed:i?(seed^0x9e3779b9)>>>0:seed});
  }
  const d=blue.duel.state,r=red.duel.state;
  function refresh(side){
    const f=side.contact,s=side.motion.state,o=side.orders.state,q=side.duel.state;
    Object.assign(f,{north:s.north,east:s.east,heading:s.heading,rate:s.turnRate,speed:s.speed,
      travel:s.travel,heave:s.heave,pitch:s.pitch,
      course:side.helm.state.course,sink:side.flood.sink,sunk:side.flood.sunk,pose:side.flooding.pose(s),
      intent:side.returning?'转回界内':q.tactic==='ram'?'撞击':'列舷',rig:side.systems.drive*100,
      rudder:side.systems.steer*100,fire:side.damage.state.fires,breaches:side.damage.state.breaches,
      planks:side.life.state.stock.timber,patched:side.modules.filter(m=>m.patched).length,
      bursts:q.bursts,reload:q.reload,fireNode:o.summary,avoidingEdge:side.returning});
  }
  function start(){
    if(played)return false;
    played=true;
    for(const [i,side] of seats.entries()){
      const {life,crew,orders,wind,motion,helm}=side;
      side.rescue.limitWounds(woundLimit,(c,n)=>{
        if(c.dead)orders.relieve(c.id);
        if(n<woundLimit-1)return;
        const now=side.duel.state.elapsed;
        if(!c.dead&&side.casualty?.fatal&&now<side.casualty.until)return;
        side.casualty={until:now+4,fatal:!!c.dead,
          text:c.name+(c.dead?'第三次重伤，已阵亡':'再次重伤，再受重伤将阵亡')};
      });
      life.state.scale=0;life.state.seconds=11*3600;
      life.change('timber',32-life.state.stock.timber,'对战补给');
      orders.reset();
      // The campaign's port leaves the local crew standing by while the
      // freshly built opponent would start patrol routes. Both watches must
      // be at their posts until they receive the exact same first order.
      for(const c of crew){
        c.ashore=c.portAway=c.lookoutDuty=c.moving=c.climbing=c.autonomousOrder=false;
        c.ordered=true;c.path=[];
      }
      const s=motion.state,heading=i?180:0,offset=(i?120:-120)*metre;
      Object.assign(s,{north:arena.north+offset,east:arena.east,
        shipId:'nemesis',shipMasts:['aft','main','fore'],shipScale:[1,1,1],shipSpeed:1,gear:side.systems.parts,
        speed:9,sail:1,targetSail:1,anchored:false,docked:false,harborHold:false,heading,turnRate:0,
        time:0});
      Object.assign(helm.state,{owner:7,heading,course:heading,rate:0,rudder:0,engaged:false,approaching:false});
      if(side===blue)helm.startAtWheel();
      primeSea(side);
      refresh(side);
    }
    blue.duel.pair(red.contact);red.duel.pair(blue.contact);
    return true;
  }
  function begin(game=null){
    if(!played||started)return false;
    started=true;
    if(game){
      // The UI always shows one's own ship in blue. Physics, collision
      // priority and shot rolls use the same seat order on both screens.
      players=true;order=game.index?[red,blue]:seats;gameSeed=game.seed>>>0;
      climate=weather(gameSeed);
      red.contact.name='红帆 · 玩家';
      for(const [i,side] of order.entries()){
        const heading=i?180:0,offset=(i?120:-120)*metre;
        Object.assign(side.motion.state,{north:arena.north+offset,heading});
        primeSea(side);
        Object.assign(side.helm.state,{heading,course:heading});
        side.helm.startAtWheel();refresh(side);
      }
      for(const [i,side] of order.entries()){
        side.duel.pair(order[1-i].contact,i?(gameSeed^0x9e3779b9)>>>0:gameSeed);
      }
    }else{
      red.contact.name='红帆 · AI';
      captain('engage','全帆接敌，炮手就位！');
    }
    log.record(0);
    for(const side of seats){
      // The tactic and fire order are live when the controls unlock.
      // Crew movement and loading still follow the spoken command.
      side.damage.seedGuard(side.duel.state.seed^0x2cb41875);
      side.tickFullSpeed=fullSpeedControl(side);
      Object.assign(side.duel.state,{tactic:'engage',auto:true});
      side.orders.issue('engage');
    }
    return true;
  }
  function steer(side,dt,input){
    const {motion,helm,damage,systems,sim,wind,flood,duel}=side,s=motion.state;
    sim.update(dt);
    const drive=flood.sinking?0:damage.state.speedFactor*(1-flood.total)*systems.drive;
    const goal=duel.plan(drive);
    // Hold the reciprocal bearing on the opening run, then give the
    // AI room to turn its guns onto the first pass.
    const closing=!players&&side===red&&r.elapsed<8&&r.range>130&&r.tactic==='engage';
    const target=course(side,closing?180:goal);
    helm.update(dt,input,s,flood.sinking,target);
    s.heading=helm.state.heading;s.turnRate=helm.state.rate;
    s.daylight=climate.state.light;
    wind.update(dt,s,flood.sinking);
    motion.update(dt,drive*(side.returning?1:duel.state.throttle),wind.state);
    constrain(s);
  }
  function jolt(side,victim,hit,count){
    const heading=hit.normal??side.motion.state.heading;
    const pulse=Impact.strike(side.motion.state,hit,side.duel.state.seed,count,side.rescue,heading,true);
    Impact.strike(victim.motion.state,hit,victim.duel.state.seed,count,victim.rescue,heading,false);
    if(pulse.attacking){
      root.DeckAudio?.naval('timber',hit);root.DeckAudio?.naval('splash',hit);
      root.DeckAudio?.ram?.(pulse.power);
    }
  }
  function ram(side,victim,hit){
    const q=side.duel.state,k=clamp(round((hit.x+162)/78),0,4);
    function pierce(section,volume){
      const m=victim.modules.find(p=>p.section===section&&p.side===hit.side&&p.band===2);
      victim.damage.hit(hit.side,m,2);victim.flooding.ingress(section,hit.side,volume);
    }
    pierce(k,clamp(hit.speed*.056,.12,.72));
    if(hit.speed>=6)pierce(k===4?3:k+1,.24);
    const bow=side.modules.find(m=>m.side===-hit.side&&m.section===4&&m.band===1);
    side.damage.hit(bow.side,bow,1);
    side.motion.state.speed*=.29;victim.motion.state.speed*=.48;
    q.rams++;q.lastRam=q.elapsed;q.tactic='engage';q.course=null;
    q.effects.push({...hit,y:-58,age:0,kind:'burst',ammo:'solid',seed:q.rams});
    jolt(side,victim,hit,q.rams);
    blue.onEvent?.(side===blue?'撞角击穿敌舰，恢复交战':'红帆撞击我舰，检查进水！',true);
  }
  function contact(){
    const a=order[0].motion.state,b=order[1].motion.state;
    if(blue.flood.sink>.84||red.flood.sink>.84)return;
    const sinking=blue.flood.sinking||red.flood.sinking;
    // Resolve both bow contacts before changing either speed. A ship still
    // rolling over displaces its opponent, but can no longer take a ram.
    const strikes=order.map(({duel:{state:q},motion,helm},i)=>!sinking&&(helm.state.engaged||q.tactic==='ram')&&
      q.elapsed-q.lastRam>=7&&T.ramContact(motion.state,order[1-i].motion.state,181));
    for(const [i,hit] of strikes.entries())if(hit){ram(order[i],order[1-i],hit);lastCollision=d.elapsed;}
    for(let pass=0;pass<3;pass++){
      const n=b.north,e=b.east;
      const impact=T.separate(a,b,181,112,181);
      if(!impact)break;
      // Share displacement equally. Recheck the arena after a push.
      const dn=(b.north-n)/2,de=(b.east-e)/2;
      for(const s of [a,b]){s.north-=dn;s.east-=de;constrain(s);}
      if(!sinking&&impact.speed>.7&&d.elapsed-lastCollision>2){
        lastCollision=d.elapsed;
        if(impact.speed>3.5)jolt(order[0],order[1],impact,~round(d.elapsed*30));
        for(const [i,side] of order.entries()){
          const p=local(side.motion.state,order[1-i].motion.state),sign=p.z<0?-1:1;
          const m=side.modules.filter(m=>m.side===sign&&m.band===(impact.speed>3.5?2:1))
            .sort((a,b)=>abs(a.x-310-p.x)-abs(b.x-310-p.x))[0];
          side.damage.hit(sign,m,impact.speed>3.5?2:1);
        }
      }
    }
  }
  // Only the computer opponent issues these calls. A human opponent's
  // commands arrive exclusively through the shared input frames.
  function captain(key,text){
    red.captainCall={key,text,at:r.elapsed};
  }
  function botOrder(key,text){
    if(red.orders.issue(key))captain(key,text);
  }
  let lastBurst=0,helmSign=0;
  function turnBot(){
    if(red.flood.sinking||blue.flood.sinking||red.orders.state.pending||red.orders.state.queue.length)return;
    // Re-evaluate after a pass. Never reposition or reload the bot directly.
    const dry=red.life.state.stock.ammo<1;
    // Commit the boost on the final approach, never on a turn out of the cliff,
    // a backing run or a passing broadside. A player at the other helm owns Y.
    const charging=r.tactic==='ram',ahead=r.x>0&&r.off>46;
    // On a stern chase equally fast ships can stay just outside range.
    // Spend the boost to close that gap only after settling on their track.
    const parallel=red.motion.state.speed>4&&cos((red.motion.state.heading-blue.motion.state.heading)*rad)>.8;
    const pursuit=parallel&&r.range<190&&r.off>70;
    // A parallel chase can settle outside the loaded round's range even
    // when the broadside bears. Close first, then turn to fire again.
    const closeGap=parallel&&r.x>0&&r.range>Duel.guns[red.orders.state.ammo].range&&
      !r.fullSpeed.cooldown&&!red.returning&&r.elapsed-r.changed>12;
    if(charging&&!red.returning&&!r.ramRunup&&ahead&&(r.range<112||pursuit)&&r.range>24&&
       !r.fullSpeed.cooldown&&red.motion.state.speed>1)
      return botOrder('fullSpeed','全速冲撞！都抓稳了！');
    if(!dry&&charging&&r.elapsed-r.changed>17&&!r.fullSpeed.left)return botOrder('engage','转舷！把炮口对准蓝帆！');
    if(r.tactic!=='ram'&&r.elapsed-r.lastRam>12&&
      (dry||(r.range>120||closeGap)&&r.elapsed>18||r.off>58&&r.range<48&&r.elapsed>25&&r.elapsed-r.changed>18||
        r.bursts>=4&&!r.fullSpeed.cooldown&&!red.returning&&r.range<97&&r.elapsed>30&&r.elapsed-r.changed>22))
      return botOrder('ram','对准船腰，撞过去！');
    // Decide on a new load after firing, so a change of target aspect
    // cannot repeatedly cancel an almost finished reload.
    if(!dry&&r.bursts>lastBurst){
      lastBurst=r.bursts;
      const hot=r.bursts%3===2&&r.range<=Duel.guns.fireball.range&&blue.damage.state.fires<2;
      const ammo=hot?'fireball':'solid';
      if(red.orders.state.ammo!==ammo)return botOrder(ammo,hot?'换燃烧弹，点着他们的船！':'装实心弹，打水线！');
      if(r.elapsed-red.captainCall.at>4)captain('volley',(r.side<0?'左':'右')+'舷开火！接着装弹！');
    }
    const sign=Math.sign(red.helm.state.rudder);
    if(abs(red.helm.state.rudder)>18&&sign!==helmSign&&r.elapsed-red.captainCall.at>5){
      helmSign=sign;
      captain('turn',red.returning?'避开崖壁，转回海峡！':(sign>0?'右':'左')+'满舵，抢到他们侧面！');
    }
  }
  function apply(side,keys){
    for(const key of keys){
      if(!['helm','closer','farther','hold','ram','standDown','board'].includes(key))side.orders.issue(key);
    }
  }
  function comparison(){
    return order.map(side=>{
      const s=side.motion.state,q=side.duel.state;
      return [round(s.east),round(s.north),round(s.heading*10),round(side.flood.total*10000),
        side.life.state.stock.timber,q.hits,q.fired,q.rams,side.helm.state.owner,
        round((q.fullSpeed?.cooldown||0)*30),side.crew.find(c=>c.overboard)?.id??-1,
        side.rescue.state.tasks.reduce((mask,t,i)=>t.injured?mask|(1<<i):mask,0),
        side.rescue.state.tasks.map(t=>t.wounds||0).join(''),q.smallarms.length].join(',');
    }).join('|');
  }
  function update(dt,input=0){
    if(!started||d.result||!(dt>0&&Number.isFinite(dt)))return;
    if(players&&(!input||typeof input!=='object'))return;
    climate.advance(blue.motion.state.time+dt);
    if(players){
      apply(blue,input.oursKeys);apply(red,input.theirKeys);
      steer(blue,dt,input.ours);steer(red,dt,input.theirs);
    }else{
      turnBot();
      steer(blue,dt,input);steer(red,dt,0);
    }
    // Update the actual ship transforms between display frames too. Damage
    // originates on a particular hull, including during a rapid simulation.
    for(const side of seats)side.align?.(blue.motion.state);
    contact();
    for(const side of order){
      const {motion,flood,flooding,orders,damage,wind,rescue,modules}=side,s=motion.state;
      // Both ships sample one world-space swell, including boundary pushes.
      seaPosition(s);
      const was=flood.sinking;
      flooding.update(dt,s);
      if(!was&&flood.sinking)damage.extinguish();
      damage.update(dt);
      rescue.update(dt,modules,flood,damage,wind);
      refresh(side);
    }
    const result=sinkResult(blue.flood,red.flood);
    if(result){
      for(const [i,side] of seats.entries()){
        const q=side.duel.state;
        q.elapsed+=dt;q.result=i?sinkResult(red.flood,blue.flood):result;
        q.phase='ended';q.auto=false;q.course=null;
        side.tickFullSpeed(Infinity);
        for(const shot of q.shots)side.onResolve?.(false,true);
        q.shots.length=0;side.orders.cancelQueue();
      }
      log.record(d.elapsed,result);
      const casualties=log.frames.at(-1).ships.map(({wounded,dead})=>({wounded,dead}));
      history.push({result,elapsed:d.elapsed,seed:gameSeed,worldId:'pvp',casualties});
      if(result==='sunk')blue.onClear?.(true);
      return;
    }
    for(const side of order){
      const q=side.duel.state;
      for(const beam of [-1,1])side.batteries[beam]=max(0,side.batteries[beam]-dt);
      Object.assign(q,T.relative(side.motion.state,q.foe));
      side.orders.update(dt);
    }
    for(const side of order)side.duel.update(dt);
    if(!blue.flood.sinking&&!red.flood.sinking){
      // Both crews can return fire on this tick. Resolve injuries only
      // after both seats have chosen their shots, in shared seat order.
      const wounds=[];
      for(const side of order)side.duel.fireMuskets(wounds);
      for(const {side,id} of wounds)side.rescue.wound(id,'火枪负伤，等待包扎');
      for(const side of order)side.duel.freeFire(dt,side.duel.state.auto);
    }
    for(const side of order)side.tickFullSpeed(dt);
    log.record(d.elapsed);
  }
  // Fade the last hits and animate the wreck behind the result. Both
  // duels are already ended, so no shots, damage or match time advance.
  function after(dt){
    if(!d.result||!(dt>0&&Number.isFinite(dt)))return;
    for(const side of seats){
      side.duel.update(dt);
      if(!side.flood.sinking||side.flood.sunk)continue;
      side.flooding.update(dt,side.motion.state);
      refresh(side);
    }
  }
  // The surrounding UI reads a fleet, but this match can never recruit,
  // switch targets, resume a voyage, or settle salvage.
  return {...blue.duel,all:[blue.duel],active:0,history,log,seats,start,begin,update,after,comparison,
    get weather(){return climate.state},
    reset(){},continueVoyage(){},spawn:()=>false,encounterAt:()=>false,select:()=>false};
}
const api={create,arena,woundLimit,fullSpeed,clearance,constrain,course,buoyancy,sinkResult,weather,seaPosition};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckPvp=api;
})(typeof window==='undefined'?globalThis:window);
