const {test}=require('node:test'),assert=require('node:assert/strict');
const Journal=require('../src/deck-journal.js'),Life=require('../src/deck-life.js'),Channel=require('../src/deck-channel.js');
function fixture(){
 const life=Life.create(),motion={state:{north:0,east:0,speed:10,distance:0,targetSail:1,anchored:false,time:0}},helm={state:{owner:7}},queued=[];
 const orders={state:{queue:[],pending:null},issue(k){queued.push(k);return true},planned:()=>({sail:queued.at(-1)==='sail0'?0:1})},channel=Channel.create(),voyage={state:{region:{id:'bay',name:'避风港湾'},ships:[]}},duel={all:[],history:[]},flood={},messages=[];
 const j=Journal.create({life,motion,helm,orders,channel,voyage,duel,flood,notify:m=>messages.push(m)});
 return {j,life,motion,helm,orders,channel,voyage,duel,flood,queued,messages};
}
test('loaded cargo is counted in warehouse and completion consumes it exactly once',()=>{
 const f=fixture();assert.equal(f.life.state.stock.cargo,20);f.j.select(Journal.points[1]);Object.assign(f.motion.state,{north:3200,east:1100,speed:.2});f.j.update();
 assert.equal(f.j.state.mission.status,'completed');assert.equal(f.life.state.stock.cargo,10);f.j.update();assert.equal(f.j.deliver(),false);assert.equal(f.life.state.stock.cargo,10);
});
test('missing cargo cannot complete; later delivery remains available',()=>{
 const f=fixture();f.life.state.stock.cargo=9;Object.assign(f.motion.state,{north:3200,east:1100,speed:0});assert.equal(f.j.deliver(),false);assert.equal(f.j.state.mission.status,'active');f.life.change('cargo',1,'补货');assert.equal(f.j.deliver(),true);assert.equal(f.life.state.stock.cargo,0);
});
test('crossing delivery zone at speed and remotely pressing delivery do not complete',()=>{
 const f=fixture();assert.equal(f.j.deliver(),false);Object.assign(f.motion.state,{north:3200,east:1100});assert.equal(f.j.deliver(),false);assert.equal(f.life.state.stock.cargo,20);
});
test('valid coordinates only, reefs rejected, cancellation preserves contract',()=>{
 const f=fixture();for(const p of [null,{north:NaN,east:0},{north:1e10,east:0},{north:1920,east:26}])assert.equal(f.j.select(p),false);
 assert.ok(f.j.select(Journal.points[1]));assert.ok(Number.isFinite(f.j.course()));f.j.cancel();assert.equal(f.j.course(),null);assert.equal(f.j.state.mission.status,'active');
});
test('captain takeover, battle, anchor and sinking suspend navigation without clearing destination',()=>{
 const f=fixture();f.j.select(Journal.points[1]);f.helm.state.engaged=true;assert.equal(f.j.course(),null);f.helm.state.engaged=false;f.duel.all.push({state:{active:true}});assert.equal(f.j.course(),null);f.duel.all[0].state.result='escape';assert.ok(Number.isFinite(f.j.course()));f.motion.state.anchored=true;assert.equal(f.j.course(),null);f.motion.state.anchored=false;f.flood.sinking=true;assert.equal(f.j.course(),null);assert.equal(f.j.state.target.id,'b');
});
test('daily journal retains prior events and adds actual route summary only at day rollover',()=>{
 const f=fixture();f.j.record('测试事件');f.motion.state.distance=2.5;f.life.state.day=2;f.life.state.seconds=30;f.j.update();f.j.update();assert.equal(f.j.state.days.length,2);assert.equal(f.j.state.days[1].events.filter(e=>e.kind==='summary').length,1);assert.match(f.j.state.days[1].events.at(-1).text,/2.50/);assert.equal(f.j.state.days[0].events.length,1);
});
test('major warnings and results are recorded once per event',()=>{
 const f=fixture();f.voyage.state.ships.push({id:'ship1',name:'测试舰',warned:true});f.channel.state.contacts=1;f.duel.history.push({worldId:'ship1',result:'escape'});f.j.update();const n=f.j.state.days[0].events.length;f.j.update();assert.equal(f.j.state.days[0].events.length,n);assert.equal(n,4);
});
test('headwind course is sailable and anchor selection queues crew-operated weighing',()=>{
 const f=fixture();f.motion.state.anchored=true;f.j.select({north:-1600,east:-1600});assert.deepEqual(f.queued,['weigh','sail100']);f.motion.state.anchored=false;f.motion.state.wind={world:225};assert.equal(Math.abs(((f.j.course()-225+540)%360)-180),58);
});
test('a long open reach holds each tack for the crew, with shorter turns beside land and during squalls',()=>{
 for(const mode of ['open','approach','headland','squall','channel']){
  const {j,motion}=fixture(),s=motion.state;
  const target={north:mode==='approach'?1500:9200,east:0};
  assert.ok(j.select(target));
  const mark=mode==='headland'?{north:800,east:0}:null;
  j.passage={active:()=>({sea:mode==='channel'?null:{}}),ahead:()=>mark};
  Object.assign(s,{sea:mode==='squall'?4:1,wind:{world:358}});
  const long=mode==='open',angle=long||mode==='squall'?62:58;
  assert.equal(j.course(),angle-2);
  // The bearing has just crossed the wind. Don't turn again while the
  // yards are still settling, but don't stay on that tack indefinitely.
  s.wind.world=2;s.time=26;
  assert.equal(j.course(),long?2+angle:362-angle,mode);
  s.time=62;assert.equal(j.course(),362-angle,mode);
 }
});
