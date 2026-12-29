const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../src/deck-dive'),Gear=require('../src/deck-dive-gear');
const site={id:'first-salvage',name:'银鳞浅滩',kind:'harvest'},mate={id:0,name:'副手'};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);
function pair({spot=site,kit=Gear.initial(),fight=false}={}){
 const events=[],paid=[];
 const d=D.create({event:e=>events.push(e),settle:kept=>{paid.push(kept);return {};}});
 assert.ok(d.start(spot,mate,[],null,'nemesis',kit));
 const s=d.state;if(!fight){s.sharks=[];s.skeletons=[];}
 d.update(D.transition);assert.equal(s.phase,'swim');
 return {d,s,a:s.captain,b:s.crew,events,paid};
}
test('first salvage starts both divers without purchases, other sites retain pooled air unless opted in',()=>{
 const {s,a,b}=pair();
 assert.ok(s.independentAir);assert.equal(s.springs.length,0);assert.equal(a.airMax,D.air);assert.equal(a.o2,s.o2);assert.equal(b.o2,D.air);
 assert.equal(b.airMax,D.air);near(s.reserve,D.airToSurface(s));assert.equal(s.victimId,null);
 s.o2=20;assert.equal(a.o2,20);assert.equal(b.o2,D.air);a.o2=8;assert.equal(s.o2,8);
 const normal={...site,id:'harvest-0'};
 assert.equal(pair({spot:normal}).s.independentAir,false);
 assert.equal(pair({spot:{...normal,independentAir:true}}).s.independentAir,true);
 assert.equal(pair({spot:{...site,kind:'wreck'}}).s.independentAir,false);
});
test('tank, valve, pressure and return reserve belong to the wearer',()=>{
 const kit=Gear.initial();kit.owned.tank=kit.owned.valve=1;kit.crew=['tank','valve',null];
 const {d,s,a,b}=pair({kit});
 assert.equal(a.airMax,55);assert.equal(b.airMax,71);near(s.airMax,55);
 a.y=350;b.y=3160;b.x=1490;
 d.update(.1);near(a.o2,54.9);near(b.o2,71-.1*2.45*.76);
 near(s.rate,1);near(b.rate,2.45*.76);near(s.seconds,a.seconds);
 near(s.returnSeconds,Math.min(a.returnSeconds,b.returnSeconds));assert.equal(s.riskId,b.id);
 assert.ok(b.reserve>a.reserve);near(s.reserve,D.airToSurface(s));
 const expected=[a.o2-a.reserve,b.o2-b.reserve];
 assert.ok(d.recall());d.update(40);
 near(a.o2,expected[0]);near(b.o2,expected[1]);assert.equal(s.emergency,false);
});
test('low breath, critical alarm, pause and one-use bubbles respect the correct diver',()=>{
 // Silver Shoal has no air vents. Exercise an independent pair at a reef with one.
 const {d,s,a,b,events}=pair({spot:{...site,id:'harvest-1',independentAir:true}});b.o2=11;d.update(.05);
 assert.ok(s.low&&b.low&&!a.low&&!s.critical);assert.match(s.message,/副手/);
 d.update(.12);assert.equal(events.filter(e=>e==='warning').length,1);
 b.o2=4;d.update(.05);assert.ok(s.critical&&b.critical);assert.equal(s.riskId,b.id);
 const ca=a.o2,cb=b.o2;assert.ok(d.pause());d.update(25);near(a.o2,ca);near(b.o2,cb);d.pause();
 const spring=s.springs[0];Object.assign(spring,{x:b.x,y:b.y});
 d.update(.05);assert.ok(spring.spent);near(b.o2,cb+14-.05);near(a.o2,ca-.05);
 assert.ok(!s.low&&!s.critical);d.update(.05);near(b.o2,cb+14-.1);
 assert.ok(s.effects.some(e=>e.who===b.id&&/氧气/.test(e.text)));
});
test('a hit only drains its target, and the second bite identifies a zero-id buddy as the casualty',()=>{
 const {d,s,a,b,events}=pair({fight:true,spot:{...site,id:'harvest-1',independentAir:true}});
 s.sharks.length=1;s.skeletons=[];
 const bite=()=>{Object.assign(s.sharks[0],{x:b.x+72,y:b.y,mode:'strike',vx:-425,vy:0,clock:0});d.update(1/60);};
 a.x=950;b.x=255;b.y=550;
 bite();near(a.o2,55-1/60);near(b.o2,48-1/60);assert.equal(s.hits,1);
 b.hurt=0;b.o2=5;b.vx=b.vy=b.dash=0;bite();
 assert.equal(s.phase,'return');assert.equal(s.victimId,0);assert.equal(b.o2,0);
 assert.match(s.reason,/副手.*鲨鱼/);assert.ok(a.o2>54&&!a.adrift&&b.adrift);
 assert.equal(events.filter(e=>e==='empty').length,1);
});
for(const target of ['captain','crew'])test(target+' loses control on the same step, floats, boards and forfeits all salvage',()=>{
 const {d,s,a,b,events,paid}=pair();
 const p=s[target],other=p===a?b:a;
 p.x=980;p.y=1690;other.x=1570;other.y=1890;
 s.haul.push({id:0,key:'pearl',n:1,who:a.id},{id:1,key:'ruby',n:1,who:b.id});
 p.o2=.005;p.working=true;p.job={};p.way={};p.swing=.2;p.dash=.25;
 d.update(1/60);assert.equal(s.phase,'return');assert.equal(s.victimId,p.id);
 assert.ok(p.adrift&&s.emergency&&!other.adrift);assert.equal(p.o2,0);assert.equal(p.seconds,0);
 assert.equal(p.job,null);assert.equal(p.way,null);assert.equal(p.working,false);
 assert.equal(p.dash+p.swing+Math.abs(p.vx)+Math.abs(p.vy),0);
 for(const blocked of [d.recall,d.attack,d.dash,d.pause,d.leave,d.close])assert.equal(blocked(),false);
 const x=p.x,y=p.y,oxygen=other.o2;
 d.update(.6,-1,1);near(p.x,x);assert.ok(p.y<y);near(other.o2,oxygen);near(s.distressAge,.6);
 const c=D.seaView(s,390,844);assert.ok(p.x>=c.x&&p.x<=c.x+c.w&&p.y>=c.y&&p.y<=c.y+c.h);
 d.update(s.ascent*.4-s.clockPhase);near(p.x-other.x,78);near(p.y,other.y);
 d.update(s.ascent-s.clockPhase);assert.equal(s.phase,'climb');assert.equal(paid.length,0);
 d.update(D.climbTime+1);assert.equal(s.phase,'summary');assert.deepEqual(paid,[[]]);
 assert.equal(s.haul.length,0);assert.equal(s.report.lost,2);assert.equal(events.filter(k=>k==='empty').length,1);
 assert.ok(d.close()&&d.start(site,mate));assert.equal(s.victimId,null);
 assert.ok(!s.emergency&&!s.crew.adrift&&!s.captain.adrift);assert.equal(s.distressAge,0);
});
test('the first casualty wins within one frame, including an immediate manual recall',()=>{
 const one=pair();one.a.o2=.012;one.b.o2=.006;one.d.update(.014);assert.equal(one.s.victimId,0);
 const two=pair();two.a.o2=two.b.o2=.01;two.d.update(1/60);assert.equal(two.s.victimId,6);
 const three=pair();three.b.o2=0;assert.ok(three.d.recall());assert.equal(three.s.victimId,0);
});
test('pressure-aware buddy ascent handles early exhaustion, last stroke and exact reserve',()=>{
 for(const deficit of [4,.01,0,-.01]){
  const {s,a,b,d,events}=pair();a.x=954;a.y=385;b.x=1530;b.y=3100;d.update(.01);
  const reserve=b.reserve;assert.ok(reserve>4);b.o2=reserve-deficit;d.recall();
  let prior=0;
  for(let i=0;i<800&&s.phase==='return';i++){
   const old=D.immersion(s);d.update(.02);const now=D.immersion(s);
   assert.ok(now<=old+1e-6||s.emergency&&!prior);prior=s.emergency;
  }
  d.update(25);assert.equal(s.phase,'summary');assert.equal(s.emergency,deficit>0);
  if(deficit>0){
   assert.equal(s.victimId,b.id);assert.equal(s.lastStroke,deficit===.01);
   assert.match(s.reason,/副手.*返航途中/);assert.equal(events.filter(k=>k==='empty').length,1);
   assert.ok(!a.adrift&&b.adrift);assert.ok(a.o2>0);
  }else{assert.equal(s.victimId,null);near(b.o2,-deficit);}
 }
});
test('a helper crossing from the right sweeps below the casualty and clears the left wall',()=>{
 for(const x of [412,40]){
  const {d,s,a,b}=pair();
  a.x=x+69;a.y=345;b.x=x;b.y=315;b.o2=0;assert.ok(d.recall());
  let separation=Infinity;
  while(s.clockPhase<s.ascent*.40){
   d.update(1/60);separation=Math.min(separation,Math.hypot(a.x-b.x,a.y-b.y));
   assert.ok(a.x>=38&&b.x>=38);
  }
  assert.ok(separation>50,separation);near(b.x-a.x,78);near(b.y,a.y);
 }
});
