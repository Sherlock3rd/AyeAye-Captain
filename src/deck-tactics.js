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
function ramContact(s,f){
  if(s.shipId==='cutter2'||s.anchored||s.speed<minRamSpeed)return;
  const length=270*(s.shipScale?.[0]||1),bow=offset(s,length,0),q=local(f,bow);
  const x=clamp(q.x,-121,121),dx=q.x-x,distance=hypot(dx,q.z);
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
function guidance(d,s,w,h,propulsion,mark){
  d.throttle=1;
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
  if(closing&&abs(alongside.z)>metre*11)d.flank=alongside.z>0?-1:1;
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
  if(goal==='engage'&&d.range<80&&d.off>36&&f.intent==='脱离'){
    const aim=bearing(f.north-s.north,f.east-s.east);
    d.course=sailCourse(w.world,norm(aim-d.side*61),s.heading);
  }
  // Spill wind for station keeping, never grant extra speed. A signal
  // to stop, manual steering, an anchor or damaged sails always wins.
  const full=top*polarSpeed(w.world-d.course);
  if(full>.05)d.throttle=min(1,requested/full);
}
function avoidTraffic(f,desired,traffic=[]){
 let danger=null,best=Infinity;
 for(const other of traffic){if(other===f)continue;const n=other.north-f.north,e=other.east-f.east;
  const vn=(other.speed*cos(other.heading*rad)-f.speed*cos(f.heading*rad))*knot,ve=(other.speed*sin(other.heading*rad)-f.speed*sin(f.heading*rad))*knot;
  const speed2=vn*vn+ve*ve,t=clamp(-(n*vn+e*ve)/max(1,speed2),0,16),gap=hypot(n+vn*t,e+ve*t),q=local(f,other);
  if(q.x> -240&&hypot(n,e)<1300&&gap<420&&t<best){danger=other;best=t;}
 }
 if(danger){if(f.passingCourse==null)f.passingCourse=norm(f.heading+38);f.avoidingShip=true;return {course:f.passingCourse,canvas:.36};}
 f.passingCourse=null;f.avoidingShip=false;return {course:desired,canvas:1};
}
// Approach in parallel while the captain is fighting the group. The
// engaged brig draws level, her consorts cross-fire from wider stations.
// Use helm and canvas orders only, retaining wind, collision and damage.
function broadsideStation(f,s,w){
  const group=f.squad,lane=group.entries[f.ordinal-1];
  const front=group.target===f.ordinal;
  const pair=group.entries.some(q=>q!==lane&&q.beam===lane.beam);
  const heading=group.heading;
  const station=offset({...s,heading},front?0:lane.fore*(pair?50:23)*metre,lane.beam*(front?42:65)*metre);
  const cruise=clamp(s.speed,1.5,3.8);
  const n=cruise*cos(heading*rad)+(station.north-f.north)*.014;
  const e=cruise*sin(heading*rad)+(station.east-f.east)*.014;
  const course=bearing(n,e);
  const full=enemyMax*weather(s,w)*polarSpeed(w.world-course);
  return {course,canvas:clamp(hypot(n,e)/max(1,full),.12,1)};
}
function advanceFoe(dt,d,s,w,channel){
  const f=d.foe,view=relative(f,s),dist=view.range;
  const toUs=bearing(s.north-f.north,s.east-f.east);
  // In the line of battle the brig shortens sail to keep her ports on
  // target. She gives chase outside gun range, or runs if badly hurt.
  let heading=d.line,canvas=.86;
  const running=(f.flood.total>.38||f.fire>=3)&&d.tactic!=='evade';
  // A stern chase cannot continue indefinitely at almost identical speeds.
  // After the pursuer loses its firing solution it breaks off to patrol.
  const opening=d.tactic==='evade'&&!s.anchored&&s.speed>2&&dist>26&&
    abs(delta(s.heading,toUs))<52&&view.off>42;
  f.sternChase=opening?(f.sternChase||0)+dt:0;
  if(d.tactic!=='evade')f.brokeOff=false;
  if(f.sternChase>13)f.brokeOff=true;
  if(f.brokeOff){
    f.intent='返航';heading=norm(toUs+155);canvas=.59;
  }else if(f.squad?.engaged&&(!d.tactic||d.tactic==='engage')){
    const lane=broadsideStation(f,s,w);
    heading=lane.course;canvas=lane.canvas;
    f.intent=dist>88?'拦截':d.tactic?'列舷':'夹击';
  }else if(running){
    f.intent='脱离';heading=bestCourse(w.world,toUs+180,f.heading);canvas=1;
  }else if((dist>(d.tactic==='hold'?max(82,d.hold+6):82)||d.tactic==='evade'&&d.elapsed-d.changed>9)&&!d.practice){
    f.intent='拦截';const lead=clamp(dist/8,2,8),target=offset(s,s.speed*knot*lead,0);heading=sailCourse(w.world,bearing(target.north-f.north,target.east-f.east),f.heading);canvas=1;
  }else{
    f.intent='列舷';
    if(view.off>40&&dist>28&&d.elapsed>8&&d.tactic!=='board'&&d.tactic!=='evade'){
      const a=norm(toUs-90),b=norm(toUs+90);
      d.line=abs(delta(a,f.heading))<=abs(delta(b,f.heading))?a:b;
      heading=d.line;
    }
    // Counter a boarding run by turning the broadside on the attacker.
    // Shorten sail in the last cable so she cannot simply ram through us.
    if(d.tactic==='board'){
      f.intent='迎击';canvas=clamp(.34+(dist-23)*.008,.34,.58);
    }else if(d.tactic==='ram'){canvas=.72;f.intent='迎击';}
    // Close obliquely during the reload, keeping the battery in arc.
    // Re-form the gun line once the small arms can reach across.
    if(d.tactic==='engage'&&!d.practice&&view.off<35&&f.flood.total<.15&&
       f.crew?.some(p=>!p.injured&&!p.dead&&p.id>=4&&['attack','musket'].includes(p.node))){
      if(dist>34&&dist<65&&f.bursts&&f.reload>6){
        f.intent='接近放枪';heading=norm(toUs-view.side*70);
      }else if(dist<=35)f.intent='火枪压制';
    }
    if(dist<18&&view.x>0)canvas=min(canvas,.4);
  }
  if(d.practice){heading=d.line;canvas=.64;f.intent='练习靶船'}
  const traffic=avoidTraffic(f,heading,(f.traffic||[s]).filter(p=>p!==s||!['board','ram'].includes(d.tactic)));
  {heading=traffic.course;canvas=min(canvas,traffic.canvas);if(f.avoidingShip)f.intent='右舷避让';}
  f.course=sailCourse(w.world,heading,f.heading);
  if(channel)f.course=channel.foe(f,f.course,w);
  const response=4.2*min(1,f.speed/3)*(f.rudder??100)/100;
  const rate=clamp(delta(f.course,f.heading)*.81-f.rate*.48,-response,response);
  f.rate+=(rate-f.rate)*(1-exp(-dt/.86));
  f.heading=norm(f.heading+f.rate*dt);
  const target=enemyMax*weather(s,w)*polarSpeed(w.world-f.heading)*canvas*
    (f.rig/100)*(1-f.flood.total);
  f.speed+=(target-f.speed)*(1-exp(-dt/2.1));
  Object.assign(f,offset(f,knot*f.speed*dt,0));
}
// Closest points on two finite keel segments. The hulls stay separated
// even across the bow, where a centre-to-centre circle gives a false hit.
function separate(p,f,l=181,beam=103){
  const a=local(p,f),da=(f.heading-p.heading)*rad,c=cos(da),t=sin(da);
  const m=121;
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
  guidance,advanceFoe,separate,ramContact,weather,bestCourse,avoidTraffic};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckTactics=api;
})(typeof window==='undefined'?globalThis:window);
