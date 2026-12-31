/* A match has exactly two player rigs. The bot supplies orders to seat
   two. Neither seat can start a patrol, travel to a port or end by escape. */
(function(root){
'use strict';
const T=root.DeckTactics||(typeof require==='function'&&require('./deck-tactics.js'));
const Duel=root.DeckDuel||(typeof require==='function'&&require('./deck-duel.js'));
const {abs,cos,sin,hypot,max,round}=Math;
const {metre,rad,local,bearing,clamp}=T;
const arena=Object.freeze({north:-80000,east:-80000,radius:140*metre});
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
function sinkResult(a,b){
  if(!a.sunk&&!b.sunk)return null;
  return a.sunk?(b.sunk?'draw':'wreck'):'sunk';
}
function create(blue,red){
  const seats=[blue,red],history=[];
  const seed=/^\d{1,10}$/.test(blue.seed??'')?Number(blue.seed)>>>0:Math.floor(Math.random()*4294967296);
  let played=false,started=false,lastCollision=-10;
  for(const [i,side] of seats.entries()){
    side.contact={name:i?'红帆 · AI':'蓝帆 · 船长',kind:'player',shipId:'nemesis',
      modules:side.modules,crew:side.crew,gear:side.systems.parts,flood:side.flood,flash:0};
    side.batteries={'-1':0,1:0};
    side.duel=Duel.create({...side,peer:seats[1-i],seed:i?(seed^0x9e3779b9)>>>0:seed});
  }
  const d=blue.duel.state,r=red.duel.state;
  function refresh(side){
    const f=side.contact,s=side.motion.state,o=side.orders.state,q=side.duel.state;
    Object.assign(f,{north:s.north,east:s.east,heading:s.heading,rate:s.turnRate,speed:s.speed,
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
      life.state.scale=0;life.state.seconds=11*3600;
      life.change('timber',8-life.state.stock.timber,'对战补给');
      for(const c of crew){c.ashore=c.portAway=false;}
      orders.reset();
      const s=motion.state;
      Object.assign(s,{north:arena.north-37*metre,east:arena.east+(i?-30:30)*metre,
        shipId:'nemesis',shipMasts:['aft','main','fore'],shipScale:[1,1,1],shipSpeed:1,gear:side.systems.parts,
        speed:9,sail:1,targetSail:1,anchored:false,docked:false,harborHold:false,heading:0,turnRate:0,
        time:0,daylight:1,sea:0,windTurn:0,waveX:-37*metre,waveZ:(i?-30:30)*metre});
      Object.assign(helm.state,{owner:7,heading:0,course:0,rate:0,rudder:0,engaged:false,approaching:false});
      wind.setDirection(225);
      refresh(side);
    }
    blue.duel.pair(red.contact);red.duel.pair(blue.contact);
    return true;
  }
  function begin(){
    if(!played||started)return false;
    started=true;
    for(const side of seats)side.orders.issue('engage');
    return true;
  }
  function steer(side,dt,input){
    const {motion,helm,damage,systems,sim,wind,flood,duel}=side,s=motion.state;
    sim.update(dt);
    const drive=flood.sinking?0:damage.state.speedFactor*(1-flood.total)*systems.drive;
    const goal=duel.plan(drive);
    const target=course(side,goal);
    helm.update(dt,input,s,flood.sinking,target);
    s.heading=helm.state.heading;s.turnRate=helm.state.rate;
    wind.update(dt,s,flood.sinking);
    motion.update(dt,drive*(side.returning?1:duel.state.throttle),wind.state);
    constrain(s);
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
    q.rams++;q.lastRam=q.elapsed;q.tactic='engage';q.auto=true;q.course=null;
    q.effects.push({...hit,y:-58,age:0,kind:'burst',ammo:'solid',seed:q.rams});
    root.DeckAudio?.naval('timber',hit);
    blue.onEvent?.(side===blue?'撞角击穿敌舰，恢复交战':'红帆撞击我舰，检查进水！',true);
  }
  function contact(){
    const a=blue.motion.state,b=red.motion.state;
    if(blue.flood.sink>.84||red.flood.sink>.84)return;
    const sinking=blue.flood.sinking||red.flood.sinking;
    // Resolve both bow contacts before changing either speed. A ship still
    // rolling over displaces its opponent, but can no longer take a ram.
    const strikes=seats.map(({duel:{state:q},motion},i)=>!sinking&&q.tactic==='ram'&&
      q.elapsed-q.lastRam>=7&&T.ramContact(motion.state,seats[1-i].motion.state,181));
    for(const [i,hit] of strikes.entries())if(hit){ram(seats[i],seats[1-i],hit);lastCollision=d.elapsed;}
    for(let pass=0;pass<3;pass++){
      const n=b.north,e=b.east;
      const impact=T.separate(a,b,181,112,181);
      if(!impact)break;
      // Share displacement equally. Recheck the arena after a push.
      const dn=(b.north-n)/2,de=(b.east-e)/2;
      for(const s of [a,b]){s.north-=dn;s.east-=de;constrain(s);}
      if(!sinking&&impact.speed>.7&&d.elapsed-lastCollision>2){
        lastCollision=d.elapsed;
        for(const [i,side] of seats.entries()){
          const p=local(side.motion.state,seats[1-i].motion.state),sign=p.z<0?-1:1;
          const m=side.modules.filter(m=>m.side===sign&&m.band===(impact.speed>3.5?2:1))
            .sort((a,b)=>abs(a.x-310-p.x)-abs(b.x-310-p.x))[0];
          side.damage.hit(sign,m,impact.speed>3.5?2:1);
        }
      }
    }
  }
  function turnBot(){
    if(red.flood.sinking||blue.flood.sinking||red.orders.state.pending||red.orders.state.queue.length)return;
    // Re-evaluate after a pass. Never reposition or reload the bot directly.
    const dry=red.life.state.stock.ammo<1;
    if(!dry&&r.tactic==='ram'&&r.elapsed-r.changed>17)red.orders.issue('engage');
    else if(r.tactic!=='ram'&&r.elapsed-r.lastRam>12&&
      (dry||r.range>100||r.off>58&&r.range<48&&r.elapsed>25&&r.elapsed-r.changed>18))
      red.orders.issue('ram');
  }
  function update(dt,input=0){
    if(!started||d.result||!(dt>0&&Number.isFinite(dt)))return;
    turnBot();
    steer(blue,dt,input);steer(red,dt,0);
    // Update the actual ship transforms between display frames too. Damage
    // originates on a particular hull, including during a rapid simulation.
    for(const side of seats)side.align?.(blue.motion.state);
    contact();
    for(const side of seats){
      const {motion,flood,flooding,orders,damage,wind,rescue,modules}=side,s=motion.state;
      // Both ships sample one world-space swell, including boundary pushes.
      const n=s.north-arena.north,e=s.east-arena.east;
      s.waveX=n*cos(s.windTurn)+e*sin(s.windTurn);s.waveZ=e*cos(s.windTurn)-n*sin(s.windTurn);
      const was=flood.sinking;
      flooding.update(dt,s);
      if(!was&&flood.sinking)damage.extinguish();
      damage.update(dt);
      rescue.update(dt,modules,flood,damage,orders.state.phase==='cover'?null:wind);
      refresh(side);
    }
    const result=sinkResult(blue.flood,red.flood);
    if(result){
      for(const [i,side] of seats.entries()){
        const q=side.duel.state;
        q.elapsed+=dt;q.result=i?sinkResult(red.flood,blue.flood):result;
        q.phase='ended';q.auto=false;q.course=null;
        for(const shot of q.shots)side.onResolve?.(false,true);
        q.shots.length=0;side.orders.cancelQueue();
      }
      history.push({result,elapsed:d.elapsed,seed,worldId:'pvp'});
      if(result==='sunk')blue.onClear?.(true);
      return;
    }
    for(const side of seats){
      const q=side.duel.state;
      for(const beam of [-1,1])side.batteries[beam]=max(0,side.batteries[beam]-dt);
      Object.assign(q,T.relative(side.motion.state,q.foe));
      side.orders.update(dt);
    }
    for(const side of seats)side.duel.update(dt);
    if(!blue.flood.sinking&&!red.flood.sinking){
      for(const side of seats)side.duel.freeFire(dt,side.duel.state.auto);
    }
  }
  // The surrounding UI reads a fleet, but this match can never recruit,
  // switch targets, resume a voyage, or settle salvage.
  return {...blue.duel,all:[blue.duel],active:0,history,seats,start,begin,update,
    reset(){},continueVoyage(){},spawn:()=>false,encounterAt:()=>false,select:()=>false};
}
const api={create,arena,clearance,constrain,course,sinkResult};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckPvp=api;
})(typeof window==='undefined'?globalThis:window);
