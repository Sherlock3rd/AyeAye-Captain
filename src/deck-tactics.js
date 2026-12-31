/* Both helms use compass bearings (clockwise from north). One world unit
   is a sprite layer. Convert to metres only at the range/helm boundary. */
(function(root){
'use strict';
const Wind=root.DeckWind||(typeof require==='function'&&require('./deck-wind.js'));
const Motion=root.DeckMotion||(typeof require==='function'&&require('./deck-motion.js'));
const {abs,atan2,cos,exp,hypot,max,min,PI,sin,sqrt}=Math;
const {delta,polarSpeed}=Wind,rad=PI/180;
const knot=Motion.UNITS_PER_KNOT,metre=knot*3600/1852;
const ownMax=Motion.CRUISE,enemyMax=ownMax*10.5/11.5;
const norm=a=>(a%360+360)%360,clamp=(v,l,h)=>max(l,min(v,h));
const bearing=(n,e)=>norm(atan2(e,n)/rad);
function offset(s,x,z){
  const c=cos(s.heading*rad),t=sin(s.heading*rad);
  return {north:s.north+x*c-z*t,east:s.east+x*t+z*c};
}
function local(s,p){
  const c=cos(s.heading*rad),t=sin(s.heading*rad),n=p.north-s.north,e=p.east-s.east;
  return {x:n*c+e*t,z:e*c-n*t};
}
function relative(p,q){
  const {x,z}=local(p,q),a=bearing(x,z),range=hypot(x,z)/metre;
  return {x,z,range,angle:a,side:z<0?-1:1,off:abs(abs(delta(a,0))-90)};
}
function weather(sea,w){
  return Motion.seaFactor(sea.roughness)*min(1.1,sqrt(w.knots/14));
}
// The fastest course away is not necessarily dead astern. Score the rate
// of separation against the actual polar, including the cost of coming about.
function bestCourse(wind,goal,heading){
  let best=-Infinity,chosen=goal;
  for(let d=-88;d<=88;d+=4){
    const h=goal+d;
    const score=cos(d*rad)*polarSpeed(wind-h)-.0006*abs(delta(h,heading));
    if(score>best){best=score;chosen=norm(h)}
  }
  return chosen;
}
function sailCourse(wind,goal,heading){
  return abs(delta(wind,goal))>=55?goal:bestCourse(wind,goal,heading);
}
function sailSpeed(s,w,heading){
  return enemyMax*weather(s,w)*polarSpeed(w.world-heading);
}
// Match the target's velocity along the rail before closing across the
// wind. Maximising our speed into the wind alone can leave us sailing
// parallel, just beyond hook range, with no lateral closing speed.
function intercept(wind,s,f,dn,de,top,fallback){
  const distance=hypot(dn,de);
  if(distance<1||top<.1)return fallback;
  const n=dn/distance,e=de/distance;
  const vn=f.speed*cos(f.heading*rad),ve=f.speed*sin(f.heading*rad);
  let high=-Infinity,heading=fallback;
  for(let a=0;a<360;a+=2){
    const speed=top*polarSpeed(wind-a);
    if(speed<top*.29)continue;
    const x=speed*cos(a*rad)-vn,z=speed*sin(a*rad)-ve;
    const closing=x*n+z*e,across=abs(x*e-z*n);
    const score=closing-across*.91-abs(delta(a,s.heading))*.004;
    if(score>high){high=score;heading=a}
  }
  return high>0?heading:fallback;
}
const minRamSpeed=1.5;
// Lead the exposed part of the moving keel. The last few metres use momentum
// even when the final turn takes the sails into the eye of the wind.
function ramCourse(d,s,w,propulsion){
  const f=d.foe,speed=max(1,s.speed),n=f.north-s.north,e=f.east-s.east;
  // From a parallel or overlapping approach the bow must clear the other
  // ship before there is enough room to swing onto the intercept.
  const alongside=d.range<25&&abs(delta(d.angle,0))>62;
  // With no one left at the other helm, the bow can keep pushing a dry
  // hull at less than impact speed. Clear the beam on the windward side
  // so that the return leg can gather speed even after a boarding.
  const stuck=f.abandoned&&d.range<42&&s.speed<minRamSpeed&&d.elapsed-d.changed>4;
  if(!d.ramRunup&&(alongside||stuck)&&d.elapsed>(d.runAfter||0)){
    let away=s.heading-d.side*60;
    if(f.abandoned){
      const axis=bearing(n,e);
      away=axis+(delta(w.world,axis)>0?105:-105);
    }
    d.ramRunup={course:bestCourse(w.world,away,s.heading),until:d.elapsed+(f.abandoned?19:5)};
  }
  if(d.ramRunup){
    if(d.range<52&&d.elapsed<d.ramRunup.until)return d.ramRunup.course;
    d.ramRunup=null;d.ramTack=null;d.runAfter=d.elapsed+10;
  }
  const reach=270*(s.shipScale?.[0]||1)+40,gap=max(0,hypot(n,e)-reach);
  let lead=min(12,gap/(speed*knot)),aim=bearing(n,e);
  for(let i=0;i<4;i++){
    const half=clamp((f.rate||0)*lead,-45,45)*.5*rad;
    const travel=f.speed*knot*lead*(abs(half)<.001?1:sin(half)/half);
    const fn=n+cos(f.heading*rad+half)*travel,fe=e+sin(f.heading*rad+half)*travel;
    // Aiming amidships on a shallow intercept lets our shoulder push
    // their stern away before the ram can bite. Slide the aim point
    // toward the nearer end, keeping it inside the enemy's keel.
    const axis=f.heading*rad+half*2,c=cos(axis),t=sin(axis);
    const target=-95*(fn*c+fe*t)/max(1,hypot(fn,fe));
    const dn=fn+target*c,de=fe+target*t;
    aim=bearing(dn,de);
    const cruise=ownMax*(s.shipSpeed||1)*s.sail**.78*propulsion*weather(s,w)*polarSpeed(w.world-aim);
    const v=max(1,speed+(cruise-speed)*min(.85,lead/4));
    lead=clamp((hypot(dn,de)-reach)/(v*knot),0,14);
  }
  const stalled=abs(delta(w.world,aim))<37&&gap>speed*knot*1.2;
  if(stalled){
    if(!d.ramTack||d.elapsed>d.ramTack.until)d.ramTack={course:bestCourse(w.world,aim,s.heading),until:d.elapsed+4.5};
    return d.ramTack.course;
  }
  d.ramTack=null;
  return norm(aim-clamp((s.turnRate||0)*.41,-6,6));
}
// The metal point is narrower and longer than the ordinary hull capsule.
// Test the actual bow against the finite enemy keel before hull separation.
function ramContact(s,f,keel=121){
  if(s.shipId==='cutter2'||s.anchored||s.speed<minRamSpeed)return;
  const length=270*(s.shipScale?.[0]||1),bow=offset(s,length,0),q=local(f,bow);
  const x=clamp(q.x,-keel,keel),dx=q.x-x,distance=hypot(dx,q.z);
  if(distance>49)return;
  const a=(s.heading-f.heading)*rad,c=cos(a),t=sin(a);
  // At the end of a turn the metal tip has a lateral velocity that the
  // centre of the ship does not. Resolve it against the moving timber.
  // An overlap while the bow is swinging away is not another hit.
  const swing=(s.turnRate||0)*rad*length/knot;
  const vx=s.speed*c-swing*t-f.speed,vz=s.speed*t+swing*c-(f.rate||0)*rad*x/knot;
  const closing=-(dx*vx+q.z*vz)/max(.001,distance);
  const speed=min(s.speed-f.speed*c,closing);
  if(speed<1||dx*c+q.z*t>0)return;
  return {...bow,x,side:q.z<0?-1:1,speed};
}
// On a plotted passage a turn straight away from a picket can put the
// stern on the course home. Score forward tacks by their closest predicted
// approach to each ship, including the time needed to turn the helm.
function runningCourse(d,s,w,mark){
  const n=mark.north-s.north,e=mark.east-s.east;
  if(hypot(n,e)<1100)return null;
  const direct=bearing(n,e),speed=max(4,s.speed)*knot;
  const traffic=d.foe.traffic||[d.foe];
  let score=-Infinity,chosen=null;
  for(let off=-68;off<=68;off+=4){
    const angle=norm(direct+off),drive=polarSpeed(w.world-angle);
    if(drive<.34)continue;
    const turn=delta(angle,s.heading),course=(s.heading+turn*.78)*rad;
    const vn=speed*cos(course),ve=speed*sin(course);
    const change=d.escapeCourse==null?0:abs(delta(angle,d.escapeCourse));
    let quality=cos(off*rad)*(.62+.38*drive)-.0015*abs(turn)-.0018*change;
    for(const f of traffic){
      if(f===s)continue;
      const x=f.north-s.north,z=f.east-s.east;
      const dx=f.speed*knot*cos(f.heading*rad)-vn,dz=f.speed*knot*sin(f.heading*rad)-ve;
      const t=clamp(-(x*dx+z*dz)/max(1,dx*dx+dz*dz),0,16);
      const gap=hypot(x+t*dx,z+t*dz);
      quality-=max(0,1-gap/575)*1.5+max(0,1-gap/320)*2;
    }
    if(quality>score){score=quality;chosen=angle;}
  }
  return chosen;
}
// Keep a broadside on the moving target. Steering straight to a station
// on her far side can leave both bows pointed at one another for a long
// time. Stay inside the real gun arc with some margin for the turn.
function gunCourse(p,other,wind,desired,range,station,previous){
  const axis=bearing(other.north-p.north,other.east-p.east);
  const across=boat=>boat.speed*sin((boat.heading-axis)*rad);
  const drift=(across(other)-across(p))*knot/(max(12,range)*metre*rad);
  const aim=axis+clamp(drift*1.8,-14,14);
  const toward=other.speed*cos((other.heading-axis)*rad);
  const closing=clamp((range-station)*.24+toward,-7,8);
  const turning=clamp((p.rate??p.turnRate??0)*1.1,-16,16);
  const facing=delta(axis,p.heading+turning);
  const headwind=delta(wind,p.heading);
  let best=-Infinity,course=desired;
  for(const side of [-1,1])for(let angle=60;angle<=120;angle+=4){
    const h=norm(aim+side*angle),drive=polarSpeed(wind-h);
    if(drive<.32)continue;
    const turn=abs(delta(h,p.heading+turning));
    const change=abs(delta(h,previous??p.heading));
    const swap=side*facing>0&&abs(facing)>14&&abs(facing)<166;
    const tack=abs(headwind)>5&&delta(h,p.heading)/headwind>1;
    // On an upwind approach it may be faster to open the opposite
    // battery. Once on the beam, favour the hands already in position.
    const score=drive*4-abs(closing-cos(angle*rad)*drive*enemyMax)*.32-
      turn*.041-change*.036-abs(delta(h,desired))*.017-max(0,.39-drive)*14-(swap?7:0)-(tack?8:0);
    if(score>best){best=score;course=h}
  }
  return course;
}
function guidance(d,s,w,h,propulsion,mark){
  d.throttle=1;
  const previous=d.course;
  d.course=null;
  if(!d.active||h.engaged||h.owner!==7||s.anchored||s.targetSail===0||d.result)return;
  const f=d.foe,goal=d.tactic;
  if(!goal||d.phase!=='sailing')return;
  if(goal==='ram'){
    d.course=ramCourse(d,s,w,propulsion);
    return;
  }
  if(goal==='evade'){
    const forward=mark&&runningCourse(d,s,w,mark);
    if(forward!=null){d.course=d.escapeCourse=forward;return;}
    // Choose a favourable tack once, then retain it through small waves.
    const away=bearing(s.north-f.north,s.east-f.east);
    if(d.escapeCourse==null||abs(delta(w.world,d.escapeCourse))<52||abs(delta(away,d.escapeCourse))>98)
      d.escapeCourse=bestCourse(w.world,away,s.heading);
    // Once a lead opens, bear away to a faster reach. The pursuer has
    // to cross our wake instead of keeping the guns trained on the beam.
    if(d.range>72&&d.elapsed-d.changed>6){
      const windward=delta(w.world,d.escapeCourse);
      if(abs(windward)<104)d.escapeCourse=norm(w.world-Math.sign(windward)*104);
    }
    d.course=d.escapeCourse;
    return;
  }
  // Aim for a point abeam of the *moving* target, not its present centre.
  // Feed-forward matches speed. The correction dies out at the chosen range.
  const range={engage:42,board:12,hold:d.hold}[goal];
  const alongside=local(f,s);
  const closing=goal==='board';
  // Turning off a bank can put us on the other beam. Do not steer
  // through the brig to recover the old station when the bank clears.
  if((closing||f.avoidingEdge)&&abs(alongside.z)>metre*11)d.flank=alongside.z>0?-1:1;
  const rendezvous=offset(f,0,-d.flank*metre*range);
  const dn=rendezvous.north-s.north,de=rendezvous.east-s.east;
  const turn=closing?.022:.014;
  const vn=f.speed*cos(f.heading*rad)+dn*turn,ve=f.speed*sin(f.heading*rad)+de*turn;
  let requested=hypot(vn,ve);
  const desired=bearing(vn,ve);
  d.course=sailCourse(w.world,desired,s.heading);
  const top=ownMax*s.sail**.78*propulsion*weather(s,w);
  if(closing&&requested>top*polarSpeed(w.world-desired)&&
     abs(delta(w.world,desired))<86){
    d.course=intercept(w.world,s,f,dn,de,top,d.course);
  }
  if(closing&&d.range<41&&abs(delta(d.course,f.heading))<98){
    // Ease the last turn before the two bows cross. Match longitudinal
    // speed separately so collision separation cannot push the brig ahead.
    const maxAngle=clamp((d.range-range)*1.25,9,42);
    const angle=clamp(delta(d.course,f.heading),-maxAngle,maxAngle);
    const parallel=norm(f.heading+angle);
    if(polarSpeed(w.world-parallel)>.32){
      d.course=parallel;
      requested=max(.45,(f.speed-alongside.x*.019)/cos(angle*rad));
    }
  }
  if(goal==='engage'&&!d.practice&&d.range<119&&!f.flood.sinking){
    const bearingOnCourse=delta(s.heading+d.angle,d.course)*d.side;
    if(d.off>28||abs(bearingOnCourse-90)>32)
      d.course=gunCourse(s,f,w.world,d.course,d.range,range,previous);
    // Opposite velocity vectors can cancel in the station calculation.
    // Retain steerage for the pass, without overriding the sail order.
    requested=max(requested,top*(d.range>70?.8:.52));
  }
  // Spill wind for station keeping, never grant extra speed. A signal
  // to stop, manual steering, an anchor or damaged sails always wins.
  const full=top*polarSpeed(w.world-d.course);
  if(full>.05)d.throttle=min(1,requested/full);
}
// Forecast the turn already in progress as well as the intended course.
// Using only the present velocity misses converging ships midway through
// a turn, and can brake two parallel batteries long after they have passed.
function projected(p,course,canvas){
  const path=[];
  let n=p.north,e=p.east,h=p.heading,rate=p.rate??p.turnRate??0,speed=p.speed;
  for(let i=1;i<=8;i++){
    const next=clamp(delta(course,h)*.81-rate*.48,-12,12);
    rate+=(next-rate)*.68;
    h+=rate;
    const c=cos(h*rad),t=sin(h*rad);
    speed+=(p.speed*canvas-speed)*.38;
    n+=knot*speed*c;e+=knot*speed*t;
    path.push({n,e,c,t});
  }
  return path;
}
// Distance between the projected keel segments on their own axes. Ships
// can sail much closer abeam than when their bows cross at right angles.
function keelGap(a,b,length){
  const n=b.n-a.n,e=b.e-a.e;
  const across=abs(a.c*b.t-a.t*b.c),along=abs(a.c*b.c+a.t*b.t);
  return max(abs(n*a.t-e*a.c)-length*across,abs(n*b.t-e*b.c)-121*across,
    abs(n*a.c+e*a.t)-121-length*along,abs(n*b.c+e*b.t)-length-121*along);
}
function passClear(f,desired,traffic){
  const contacts=[];
  f.avoidingShip=false;
  for(const p of traffic){
    if(p===f||hypot(p.north-f.north,p.east-f.east)>500+(p.speed+f.speed)*knot*8)continue;
    const allies=p.station&&f.station;
    const standOn=allies&&f.station.priority<p.station.priority;
    const course=p.crew?p.course??p.heading:p.heading+(p.turnRate||0)*2;
    const turning=abs(p.rate||0)+abs(f.rate||0)>5;
    const horizon=standOn?(turning?4:2):8;
    const margin=standOn?108:allies?182:160;
    contacts.push({path:projected(p,course,1),length:p.crew?121:181,allies,horizon,margin});
  }
  if(!contacts.length)return {course:desired,canvas:1};
  let best=-Infinity,pass,conflict;
  function trial(course,canvas){
    const path=projected(f,course,canvas);
    let deficit=0;
    for(const p of contacts)for(let i=0;i<p.horizon;i++){
      // One ship holds course for her partner. Both may act immediately
      // if the crossing is too close for a one-sided correction.
      const short=p.margin-keelGap(path[i],p.path[i],p.length);
      if(short>deficit){
        deficit=short;
        if(course===desired&&canvas===1)conflict=p;
      }
    }
    const score=-deficit-abs(delta(course,desired))*.41-abs(delta(course,f.course??f.heading))*.12-(1-canvas)*25;
    if(score>best){best=score;pass={course,canvas}}
    return !deficit;
  }
  if(trial(desired,1))return pass;
  trial(desired,.5);
  for(const turn of [0,32,-32,66,-66])trial(norm(f.heading+turn),1);
  for(const turn of [0,32,-32,66,-66])trial(norm(f.heading+turn),.48);
  f.avoidingShip=pass.course!==desired||pass.canvas<1;
  pass.reason=conflict.allies?'与友舰交叉，错开航线':'避免撞上目标船';
  return pass;
}
function avoidTraffic(f,desired,traffic=[],combat=false){
 if(combat)return passClear(f,desired,traffic);
 for(const other of traffic){
  if(other===f)continue;
  const n=other.north-f.north,e=other.east-f.east;
  const vn=(other.speed*cos(other.heading*rad)-f.speed*cos(f.heading*rad))*knot;
  const ve=(other.speed*sin(other.heading*rad)-f.speed*sin(f.heading*rad))*knot;
  const time=-(n*vn+e*ve)/max(1,vn*vn+ve*ve);
  if(time<=0||time>=16||hypot(n,e)>=1300)continue;
  if(local(f,other).x> -240&&hypot(n+vn*time,e+ve*time)<420){
   if(f.passingCourse==null)f.passingCourse=norm(f.heading+38);
   f.avoidingShip=true;return {course:f.passingCourse,canvas:.36};
  }
 }
 f.passingCourse=null;f.avoidingShip=false;return {course:desired,canvas:1};
}
// Assign the two beams and a quarter by the shortest total approach.
// A player changing targets must not send all three ships across the bow.
function stations(s,ships){
  const points=ships.map(f=>local(s,f));
  let best=Infinity,slots;
  for(const sign of [-1,1])for(const fore of [-1,1]){
    const line=[{x:0,z:sign*44,role:'列舷',priority:0},{x:fore*18,z:-sign*54,role:'夹击',priority:1},
      {x:-fore*41,z:sign*60,role:fore>0?'封尾':'截艏',priority:2}];
    for(let a=0;a<ships.length;a++)for(let b=0;b<ships.length;b++){
      if(a===b)continue;
      const order=[line[a],line[b],line[3-a-b]];
      const cost=points.reduce((sum,p,i)=>sum+hypot(p.x-order[i].x*metre,p.z-order[i].z*metre),0);
      if(cost<best){best=cost;slots=order}
    }
  }
  return slots;
}
function broadsideStation(f,s,w){
  const lane=f.station;
  const station=offset(s,lane.x*metre,lane.z*metre);
  const n=s.speed*cos(s.heading*rad)+(station.north-f.north)*.018;
  const e=s.speed*sin(s.heading*rad)+(station.east-f.east)*.018;
  const course=bearing(n,e);
  const full=enemyMax*weather(s,w)*polarSpeed(w.world-course);
  return {course,canvas:clamp(hypot(n,e)/max(1,full),.63,1)};
}
// First applicable order wins. Safety and disengagement take precedence
// over a formation, which supplies the preferred approach to a gun pass.
function maneuver(d,s,w,view,toUs){
  const f=d.foe,dist=view.range;
  const order=(node,reason,heading,canvas,attack=false,intent=node)=>({node,reason,heading,canvas,attack,intent});
  if(d.practice)return order('练习靶船','保持靶船航线',d.line,.64);
  if(f.brokeOff)return order('返航','尾追已失去射界',norm(toUs+155),.59);
  if((f.flood.total>.38||f.fire>=3)&&d.tactic!=='evade')
    return order('脱离',f.flood.total>.38?'进水严重':'火势失控',bestCourse(w.world,toUs+180,f.heading),1);
  const attack=!['board','ram','evade'].includes(d.tactic);
  const pursuit=dist>(d.tactic==='hold'?max(82,d.hold+6):82)||d.tactic==='evade'&&d.elapsed-d.changed>9;
  const target=offset(s,s.speed*knot*clamp(dist/8,2,8),0);
  const approach=sailCourse(w.world,bearing(target.north-f.north,target.east-f.east),f.heading);
  if(!attack){
    if(pursuit)return order('拦截','预判目标航向',approach,1);
    if(d.tactic==='board')return order('迎击','防备接舷',d.line,clamp(.34+(dist-23)*.008,.34,.58));
    if(d.tactic==='ram')return order('迎击','避开撞角',d.line,dist<18&&view.x>0?.4:.72);
    return order('列舷','保持追击射界',d.line,.86);
  }
  const opening=s.speed*cos((s.heading-toUs)*rad)-f.speed*cos((f.heading-toUs)*rad);
  if(dist>106||dist>83&&opening>2&&view.off>35)
    return order('拦截',dist>106?'目标在射程外':'距离拉大，提前截击',approach,1,true);
  let pass;
  if(f.station){
    const lane=broadsideStation(f,s,w);
    pass=order(f.station.role,'分占不同炮位',lane.course,lane.canvas,true);
  }else if(pursuit){
    pass=order('拦截','预判目标航向',approach,1,true);
  }else{
    const canvas=dist<18&&view.x>0?.4:.86;
    pass=order('列舷','保持炮击航线',d.line,canvas,true);
    if(d.tactic==='engage'&&view.off<35&&f.flood.total<.15&&
       f.crew?.some(p=>!p.injured&&!p.dead&&p.id>=4&&['attack','musket'].includes(p.node))){
      if(dist>34&&dist<65&&f.bursts&&f.reload>6)
        pass=order('接近放枪','趁装填靠近目标',norm(toUs-view.side*70),canvas,true);
      else if(dist<=35)pass=order('火枪压制','已进入近战距离',d.line,canvas,true);
    }
  }
  // A waiting wing has to keep the beam clear before her first turn to
  // fire. Avoidance, damage and the actual firing checks still win.
  const waiting=f.station&&!f.bursts&&f.reload<=3.5;
  if((f.warning||waiting)&&view.off<=42){
    const lead=clamp(f.reload+.8,1,3.4);
    const from=offset(f,f.speed*knot*lead,0),to=offset(s,s.speed*knot*lead,0);
    const beam=bearing(to.north-from.north,to.east-from.east)-view.side*90;
    const course=norm(f.heading+clamp(delta(beam,f.heading),-45,45));
    return order('稳住射界',f.warning?'炮手已开始瞄准':'保持首轮炮击机会',course,pass.canvas,true,pass.intent);
  }
  const off=abs(delta(toUs,pass.heading)*view.side-90);
  const slow=polarSpeed(w.world-pass.heading)<.32;
  if(view.off>26||off>31||slow){
    const range=f.station?hypot(f.station.x,f.station.z):48;
    const heading=gunCourse(f,s,w.world,pass.heading,dist,range,f.course);
    d.line=heading;
    return order('调整射界',slow?'避开顶风航向':view.off>42?'目标在舷炮射界外':'跟随目标转向',
      heading,pass.canvas,true,pass.intent);
  }
  return pass;
}
function advanceFoe(dt,d,s,w,channel){
  const f=d.foe,view=relative(f,s),toUs=norm(f.heading+view.angle);
  const opening=d.tactic==='evade'&&!s.anchored&&s.speed>2&&view.range>26&&
    abs(delta(s.heading,toUs))<52&&view.off>42;
  f.sternChase=opening?(f.sternChase||0)+dt:0;
  if(d.tactic!=='evade')f.brokeOff=false;
  if(f.sternChase>13)f.brokeOff=true;
  const order=maneuver(d,s,w,view,toUs),attack=order.attack;
  const ships=(f.traffic||[s]).filter(p=>p!==s||!['board','ram'].includes(d.tactic));
  // Check the actual wind-feasible course. Replacing the course after
  // clearance can steer straight back into the hull we just avoided.
  const desired=attack&&!f.warning&&polarSpeed(w.world-order.heading)<=.31?sailCourse(w.world,order.heading,f.heading):order.heading;
  // A pursuer can turn into the escaping ship's stern even while the
  // centres are diverging. Predict both keels as on a normal gun pass.
  const traffic=avoidTraffic(f,desired,ships,attack||d.tactic==='evade');
  const heading=traffic.course,canvas=min(order.canvas,traffic.canvas);
  const course=attack?heading:sailCourse(w.world,heading,f.heading);
  f.course=channel?channel.foe(f,course,w):course;
  f.intent=order.intent;
  if(f.avoidingEdge&&!channel?.state?.enemyAvoiding){
    f.intent=order.node='避开水域边缘';
    order.reason='前方水域不足，提前转回开阔水面';
  }else if(f.course!==course){
    order.node='绕礁';order.reason='航路前方有礁石';
  }else if(f.avoidingShip){
    f.intent=order.node=traffic.canvas<1?'减帆避让':heading===f.heading?'保持航向避让':
      delta(heading,f.heading)>0?'右舷避让':'左舷避让';
    order.reason=traffic.reason||'两船航线即将交叉';
  }
  f.maneuver={node:order.node,reason:order.reason};
  // Only a ship paying off at the bank needs the extra low-speed
  // steerage. It still needs canvas, a working rudder and wind to move.
  const lee=f.avoidingEdge?max(f.speed/3,.8*f.rig/100*(1-f.flood.total)):0;
  const way=min(1,max(f.speed/4,(attack?.83:.42*canvas)*f.rig/100,lee));
  const response=(attack?12:4.2)*way*(f.rudder??100)/100;
  const rate=clamp(delta(f.course,f.heading)*.81-f.rate*.48,-response,response);
  f.rate+=(rate-f.rate)*(1-exp(-dt/.86));
  f.heading=norm(f.heading+f.rate*dt);
  const target=sailSpeed(s,w,f.heading)*canvas*
    (f.rig/100)*(1-f.flood.total);
  f.speed+=(target-f.speed)*(1-exp(-dt/2.1));
  Object.assign(f,offset(f,knot*f.speed*dt,0));
  channel?.boundary?.constrain(f,dt,true);
}
// Closest points on two finite keel segments. The hulls stay separated
// even across the bow, where a centre-to-centre circle gives a false hit.
function separate(p,f,l=181,beam=103,m=121){
  const a=local(p,f),da=(f.heading-p.heading)*rad,c=cos(da),t=sin(da);
  if(hypot(a.x,a.z)>l+m+beam)return;
  let best=Infinity,bx=0,bz=0;
  function sample(u,v){
    const x=a.x+v*c-u,z=a.z+v*t,d=x*x+z*z;
    if(d<best){best=d;bx=x;bz=z}
  }
  for(const v of [-m,m])sample(clamp(a.x+v*c,-l,l),v);
  for(const u of [-l,l])sample(u,clamp((u-a.x)*c-a.z*t,-m,m));
  if(abs(t)>.00001&&abs(a.z/t)<=m&&abs(a.x-a.z*c/t)<=l)best=0;
  if(best>=beam*beam)return;
  if(best<.0001){
   const axes=[[1,0],[0,1],[c,t],[-t,c]];let depth=Infinity,axis;
   for(const [nx,nz]of axes){const q=a.x*nx+a.z*nz,extent=l*abs(nx)+m*abs(c*nx+t*nz)+beam,overlap=extent-abs(q);if(overlap<depth){depth=overlap;axis=[nx*(q<0?-1:1),nz*(q<0?-1:1)];}}
   const [nx,nz]=axis,speed=hypot(p.speed-f.speed*c,f.speed*t);
   Object.assign(f,offset(p,a.x+nx*(depth+.001),a.z+nz*(depth+.001)));
   if(speed>.7){p.speed*=.7;f.speed*=.7;}
   return {speed,side:nz<0?-1:1,x:310+clamp(a.x,-l,l)};
  }
  const normal=sqrt(best),nx=bx/normal,nz=bz/normal;
  const closing=max(0,(p.speed-f.speed*c)*nx-f.speed*t*nz);
  const impact={speed:closing,side:nz<0?-1:1,x:310+clamp(a.x,-181,181)};
  const k=(beam+.001)/normal-1;
  Object.assign(f,offset(p,a.x+bx*k,a.z+bz*k));
  if(closing>.7){p.speed*=.7;f.speed*=.7;}
  return impact;
}
const rangeLabel=metres=>Motion.formatMiles(metres*metre);
const api={rangeLabel,norm,clamp,rad,knot,metre,ownMax,enemyMax,bearing,offset,local,relative,
  guidance,advanceFoe,separate,ramContact,weather,bestCourse,avoidTraffic,stations,sailCourse,sailSpeed};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckTactics=api;
})(typeof window==='undefined'?globalThis:window);
