const {test}=require('node:test'),assert=require('node:assert/strict');
const A=require('../src/deck-passage.js'),W=require('../src/deck-world.js');
const F=require('../src/deck-fairway.js'),B=require('../src/deck-boundary.js');
const T=require('../src/deck-tactics.js'),Channel=require('../src/deck-channel.js');
const Voyage=require('../src/deck-voyage.js');
global.DeckWorld=W;

function fixture(){
 const motion={state:{north:0,east:0,speed:8,heading:12},setSea(){}};
 const journal={state:{target:null},record(){}};
 const ports={state:{phase:'sailing'},contracts:()=>[],inBattle:()=>false,sinking:()=>false};
 const r=A.create({motion,journal,ports});
 return {s:motion.state,r};
}
test('wider water does not extend the choice of branch, even after turning back to the fork',()=>{
 const {s,r}=fixture(),[main,other]=A.links;
 assert.ok(A.radius>=2*2580);
 assert.ok(r.commit(main.to));
 Object.assign(s,main.track.at(.145));r.update(.1);
 assert.ok(r.state.leg.locked&&W.dist(main.from,s)<A.radius*.5);
 assert.equal(r.commit(other.to),false);
 assert.match(r.restriction(other.to),/海流/);
 Object.assign(s,main.track.at(.045));r.update(.1);
 assert.equal(r.commit(other.to),false);
 assert.deepEqual(r.available(),[main]);
 const manual=fixture();
 Object.assign(manual.s,other.track.at(.19));manual.r.update(.1);
 assert.equal(manual.r.active(),other);
 assert.ok(manual.r.state.leg.locked);
});
test('all charted stops keep a clear approach and unrelated anchorages stay beyond the bank',()=>{
 let route;
 const b=B.create({active:()=>route,links:A.links,extent:A.extent,currents:A.currents});
 let wide=0,total=0;
 for(route of A.links){
  for(const p of [route.from,route.to,...route.sites]){
   assert.ok(b.sample(p).clearance>360,p.name);
  }
  for(const n of A.nodes){
   if(n===route.from||n===route.to)continue;
   const p={north:n.north,east:n.east};
   b.constrain(p);
   assert.ok(W.dist(n,p)>n.r,route.id+' reached '+n.id);
   assert.ok(route.track.nearest(p).gap<=B.radius+.01,route.id);
   assert.ok(b.sample(p).clearance>=-.01);
  }
  for(const t of [.25,.4,.5,.6,.75])for(const side of [-1,1]){
   total++;if(b.sample(route.track.at(t,side*4400)).clearance>=0)wide++;
  }
 }
 assert.ok(wide>.6*total,wide+' of '+total+' cross-sections');
});

const outward=n=>T.bearing(-n.north,-n.east);
// Find the first bank on a real bend. The nearest feature may be an
// adjoining channel or the eddy at a fork, well inside the nominal width.
function bend(id,t,side){
 const route=A.link(id),b=B.create({active:()=>route,links:A.links,extent:A.extent,currents:A.currents});
 const at=gap=>route.track.at(t,side*gap);
 let lo=0,hi=0;
 while(hi<3*B.radius&&b.sample(at(hi)).clearance>0){lo=hi;hi+=30;}
 for(let i=0;i<28;i++){
  const mid=(lo+hi)/2;
  if(b.sample(at(mid)).clearance>=0)lo=mid;else hi=mid;
 }
 const tip=at(lo),bank=b.sample(tip),h=outward(bank);
 assert.ok(Math.abs(bank.clearance)<.001,id);
 return {b,h,spot:d=>T.offset({...tip,heading:h},-d,0)};
}
test('the helm can slide past a second bank and turn back out of a real fork',()=>{
 for(const [id,t,side] of [['a>island-4',.25,-1],['a>island-4',.5,-1],['island-11>island-9',.75,-1],
   ['island-21>island-0',.25,1],['island-21>island-5',.75,-1]]){
  const {b,h,spot}=bend(id,t,side),p={...spot(10),heading:h,speed:14},start={...p};
  function sail(ticks){
   for(let j=0;j<ticks;j++){
    const before={...p};
    b.constrain(p,.1);Object.assign(p,T.offset(p,p.speed*T.knot*.1,0));b.constrain(p);
    assert.ok(b.sample(p).clearance>=-.001&&W.dist(p,before)<16,id);
   }
  }
  sail(180);assert.ok(W.dist(start,p)>280,id);
  const atTurn={...p};p.heading=T.norm(h+180);
  sail(120);assert.ok(W.dist(atTurn,p)>700&&b.sample(p).clearance>300,id);
 }
});
test('a brig near a neighbouring channel or lighthouse can turn out of irons and keep moving',()=>{
 for(const [id,t,side,speed,wind,practice] of [
  ['a>island-4',.5,-1,0,0,true],['b>island-13',.25,1,0,90,true],
  ['island-0>island-11',.25,-1,0,180,false],['island-11>island-3',.75,-1,0,0,true],
  ['island-9>island-22',.75,-1,14,0,false],['island-16>island-17',.75,-1,14,0,false]
 ]){
  const {b,h,spot}=bend(id,t,side),channel=Channel.create();channel.boundary=b;
  const p={...spot(speed?1250:15),heading:h,speed,rate:0,rig:100,rudder:100,flood:{total:0}};
  const d={foe:p,line:h,tactic:'engage',practice,elapsed:0,changed:0};
  const s={...T.offset(p,-760,260),heading:h,speed:0,roughness:0,anchored:true};
  const w={world:T.norm(h+wind),knots:14};
  let recovered=0,travel=0,turned=false;
  for(let j=0;j<400;j++){
   const before={...p};d.elapsed+=.2;T.advanceFoe(.2,d,s,w,channel);
   const gap=b.sample(p).clearance,step=W.dist(p,before);
   assert.ok(gap>=-.01&&step<25,JSON.stringify({id,j,gap,step}));
   turned||=p.avoidingEdge;
   travel+=step;if(j>180)recovered=Math.max(gap,recovered);
  }
  assert.ok(turned&&travel>550&&recovered>360,JSON.stringify({id,turned,travel,recovered}));
 }
});

// A long, straight fairway away from the harbours isolates the wind, the
// real rudder response and the bank from the ordinary rock lookout.
const extent={left:-200000,right:200000,top:200000,bottom:-200000};
const lane={track:F.path([W.lane(-80000,80000),W.lane(-30000,80000)])};
const coast=()=>B.create({active:()=>lane,links:[lane],currents:[],extent});
test('a head-on manual helm slides, an anchor holds and turning inward immediately clears the bank',()=>{
 const b=coast(),channel=Channel.create();channel.boundary=b;
 for(const side of [-1,1]){
  const p=lane.track.at(.5,B.radius*side),start={...p};
  const h=outward(b.sample(p));
  Object.assign(p,{speed:16,heading:h,sail:1,targetSail:1,waveX:0,waveZ:0,windTurn:0});
  assert.equal(channel.guide(p,{engaged:true,owner:6},{world:225},h),h);
  assert.notEqual(channel.guide(p,{engaged:false,owner:7},{world:225},h),h);
  for(let i=0;i<100;i++){
   b.constrain(p,.1);Object.assign(p,T.offset(p,p.speed*T.knot*.1,0));
   assert.match(b.constrain(p),/海流/);
   assert.ok(b.sample(p).clearance>=-.001);
  }
  assert.ok(W.dist(p,start)>280,'the ship must still make way');
  p.anchored=true;const held={...p};
  for(let i=0;i<20;i++)b.constrain(p,.1);
  assert.deepEqual(p,held);
  p.anchored=false;p.heading=T.norm(h+180);
  for(let i=0;i<60;i++){
   b.constrain(p,.1);Object.assign(p,T.offset(p,p.speed*T.knot*.1,0));b.constrain(p);
  }
  assert.ok(b.sample(p).clearance>480);
 }
});
test('enemy helms anticipate a boundary and can turn off it even from a dead stop in irons',()=>{
 for(const side of [-1,1])for(const speed of [0,14])for(const wind of [0,45,90,135,180,225,270,315]){
  const b=coast(),channel=Channel.create();channel.boundary=b;
  const p=lane.track.at(.5,(B.radius-(speed?1100:0))*side),out=outward(b.sample(p));
  Object.assign(p,{heading:out,speed,rate:0,rig:100,rudder:100,flood:{total:0}});
  const d={foe:p,line:out,tactic:'engage',practice:true,elapsed:0,changed:0};
  const s={...T.offset(p,-760,260),heading:out,speed:0,roughness:0,anchored:true};
  const w={world:T.norm(out+wind),knots:14};
  let first=null,deepest=Infinity,travel=0;
  for(let t=0;t<400;t++){
   d.elapsed+=.2;
   const before={...p};
   T.advanceFoe(.2,d,s,w,channel);
   const distance=W.dist(before,p);travel+=distance;
   assert.ok(distance<25,'enemy movement must stay continuous');
   const q=b.sample(p);
   if(p.avoidingEdge&&first===null)first=q.clearance;
   deepest=Math.min(deepest,q.clearance);
  }
  assert.notEqual(first,null);
  if(speed)assert.ok(first>540,'the turn began too late');
  assert.ok(deepest>=-.01);
  assert.ok(travel>550&&b.sample(p).clearance>360,JSON.stringify({side,speed,wind,travel,margin:b.sample(p)}));
 }
});
// The two adjoining normals can point to opposite sides of the rudder.
// Approach each cape along their bisector, where that flip used to pin a hull.
function* corners(){
 for(const route of A.crossings){
  const b=B.create({active:()=>route,links:A.links,extent:A.extent,currents:A.currents});
  for(const [i,e] of route.sea.edges.entries()){
   const prev=route.sea.edges.at(i-1);
   const x=-e.dy/e.length-prev.dy/prev.length,y=e.dx/e.length+prev.dx/prev.length;
   const unit=Math.hypot(x,y);
   const spot=gap=>W.lane(e.x+gap*x/unit,e.y+gap*y/unit);
   yield {b,spot,out:outward(W.lane(x,y)),name:route.sea.id+' corner '+i};
  }
 }
}
test('a steady wheel slides past every polygon tip and releases the moment the ship turns inward',()=>{
 for(const {b,spot,out,name} of corners()){
  const p={...spot(10),heading:out,speed:14},start={...p};
  for(let t=0;t<300;t++){
   if(t===180){
    assert.ok(W.dist(start,p)>280,name);
    p.heading=T.norm(out+180);
   }
   b.constrain(p,.1);Object.assign(p,T.offset(p,p.speed*T.knot*.1,0));b.constrain(p);
   assert.ok(b.sample(p).clearance>=-.001,name);
  }
  assert.ok(b.sample(p).clearance>500,name);
 }
});
test('the brig completes its turn even if the nearest shore changes sides at a cape',()=>{
 for(const {b,spot,out,name} of corners()){
  const channel=Channel.create();channel.boundary=b;
  const p={...spot(15),heading:out,speed:0,rate:0,rig:100,rudder:100,flood:{total:0}};
  const d={foe:p,line:out,tactic:'engage',practice:true,elapsed:0,changed:0};
  const s={...T.offset(p,-760,260),heading:out,speed:0,roughness:0,anchored:true};
  const w={world:T.norm(out+180),knots:14};
  let cleared=false;
  for(let t=0;t<400;t++){
   d.elapsed+=.2;
   const before={...p};
   T.advanceFoe(.2,d,s,w,channel);
   assert.ok(W.dist(before,p)<25,name);
   const gap=b.sample(p).clearance;
   assert.ok(gap>=-.01,name);
   if(gap>360){cleared=true;break;}
  }
  assert.ok(cleared,name);
 }
});
test('turning across the wake at a bank does not send the automatic gun line through the other hull',()=>{
 const f={...lane.track.at(.5,B.radius-240),heading:0,speed:11,flood:{sinking:false}};
 const d={active:true,foe:f,tactic:'engage',phase:'sailing',flank:1,range:45};
 const s={...T.offset(f,-120,460),heading:0,speed:11,sail:1,targetSail:1,roughness:0};
 const steer=()=>T.guidance(d,s,{world:225,knots:14},{owner:7},1);
 steer();assert.equal(d.flank,1);
 f.avoidingEdge=true;steer();
 assert.equal(d.flank,-1);
 assert.ok(Math.abs(T.local(s,T.offset({...s,heading:d.course},200,0)).z)<50);
 f.avoidingEdge=false;steer();assert.equal(d.flank,-1);
});
test('patrol steering shares the fight boundary and a distant picket does not teleport',()=>{
 const b=coast(),s=lane.track.at(.1);
 const motion={state:{...s,heading:0,speed:5,time:0},setSea(){}};
 const v=Voyage.create({motion,duel:{all:[],history:[],encounterAt:()=>false}});
 v.boundary=b;v.state.autoWeather=false;
 const p=lane.track.at(.5,B.radius-580),h=outward(b.sample(p));
 Object.assign(p,{status:'patrol',waypoint:0,age:1,heading:h,speed:5,route:[T.offset({...p,heading:h},3000,0)]});
 v.state.ships.push(p);
 let first=null;
 for(let t=0;t<400;t++){
  v.update(.25);
  if(p.avoidingEdge&&first===null)first=b.sample(p).clearance;
  assert.ok(b.sample(p).clearance>=-.01);
 }
 assert.ok(first>400);
 assert.ok(b.sample(p).clearance>500);
 Object.assign(p,lane.track.at(.5,B.radius+3000));
 const before={...p};v.update(.1);
 assert.ok(W.dist(p,before)<12);
});
test('a sea uses only its outer contour, without a centre line, neighbouring lanes or inner eddies',()=>{
 const sea=W.seas[0],e={sea};
 const b=B.create({active:()=>e,extent,currents:[{...W.lane(sea.x,sea.y),r:1500}],links:[lane]});
 const center=W.lane(sea.x,sea.y);
 assert.ok(b.sample(center).clearance>1500);
 for(let i=0;i<24;i++){
  const a=i*Math.PI/12;
  const offset=r=>W.lane(sea.x+sea.rx*r*Math.cos(a),sea.y+sea.ry*r*Math.sin(a));
  const k=W.seaRadius(sea,offset(1));
  const point=r=>offset(r/k);
  const p=point(.76),before={...p};
  assert.equal(b.constrain(p,.25),'');assert.deepEqual(p,before);
  const ship=point(1.2),outside={...ship},wall=W.seaBoundary(sea,ship);
  assert.match(b.constrain(ship),/海域/);
  assert.ok(Math.abs(W.seaRadius(sea,ship)-1)<1e-7);
  assert.ok(Math.abs(W.dist(ship,outside)+wall.clearance)<.01);
  assert.ok(W.dist(ship,outside)<=W.dist(point(1),outside)+.01);
  const h=outward(b.sample(ship));Object.assign(ship,{speed:11,heading:h});
  const turn=b.steer(ship,h,{world:h},'enemy');
  assert.ok(Number.isFinite(turn)&&Math.cos((turn-h)*T.rad)<0);
 }
});
