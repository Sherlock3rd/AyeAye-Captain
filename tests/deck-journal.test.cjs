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
test('routine navigation, patrols, weather, changes of watch and quiet days do not add entries',()=>{
 const {j,life,motion,voyage,messages}=fixture();
 const first=j.state.days[0];
 assert.ok(j.select(Journal.points[1]));assert.match(messages.at(-1),/航向已记下/);
 j.cancel();motion.state.anchored=true;voyage.state.region={id:'sea',name:'外海'};
 voyage.state.ships.push({id:'patrol',name:'巡逻船',warned:true});
 j.update();motion.state.anchored=false;j.update();
 for(const kind of ['harbor','navigation','weather','day','voyage','unknown'])j.record('例行提示',kind);
 motion.state.distance=2.5;life.state.day=2;life.state.seconds=30;j.update();j.update();
 assert.equal(first.miles,2.5);assert.equal(first.events.length,1);
 life.state.day=3;j.update();
 assert.deepEqual(j.pages().map(p=>p.day),[3,1]);assert.deepEqual(j.pages()[0].events,[]);
 assert.equal(j.state.days.length,1);assert.equal(j.state.mission.status,'active');
});
test('a failed delivery keeps the hint and active task without logging repeated retries',()=>{
 const {j,motion,life,messages}=fixture();
 Object.assign(motion.state,{north:3200,east:1100,speed:0});life.state.stock.cargo=0;
 assert.equal(j.deliver(),false);assert.equal(j.deliver(),false);
 assert.equal(j.state.days[0].events.length,1);assert.match(messages.at(-1),/货物不足/);
 assert.equal(j.state.mission.status,'active');
});
test('serious incidents and settled battles survive deduplication without conflating two ships',()=>{
 const {j,channel,duel,flood}=fixture();
 channel.state.contacts=1;duel.history.push({worldId:'a',result:'escape'},{worldId:'b',result:'escape'});
 flood.sinking=true;j.update();j.update();
 j.record('击退海怪。','combat');j.record('击退海怪。','combat');
 const events=j.state.days[0].events;
 assert.deepEqual(events.map(e=>e.kind),['mission','danger','danger','battle','battle','combat']);
 assert.deepEqual(events.filter(e=>e.kind==='battle').map(e=>e.id),['a','b']);
});
test('legacy logs retain milestones, omit quiet pages and never replay saved victories on reload',()=>{
 const {j,life,motion,duel}=fixture();
 life.state.day=5;motion.state.distance=27;duel.history.push({worldId:'a',result:'escape'});
 const row=(kind,text)=>({kind,text,time:200,north:1,east:4});
 delete j.state.logVersion;delete j.state.startDistance;
 j.state.days=[
  {day:5,events:[row('day','新的一日开始，继续航行。'),row('harbor','发放船员工资 160 金币。')]},
  {day:3,events:[
   row('harbor','接取委托：风暴。'),row('navigation','下达航向：自选航行点。'),
   row('harbor','船锚落定，已系泊晨潮港，开始沿栈桥下船。'),row('harbor','晨潮港海关 · 例行查验通过。'),
   row('harbor','晨潮港海关 · 查收 禁色船旗。'),row('danger','巨鲨甩尾右舷，积水 2%。'),
   row('mission','港湾 · 捕捞 2 / 5'),row('battle','海战结束：脱离。'),row('battle','海战结束：脱离。'),
   row('harbor','委托完成：风暴，领取 300 金币。'),row('summary','本日航程 4.51 海里。')
  ]}
 ];
 const target=j.state.target={name:'晨潮港',north:3200,east:1100};
 j.restore();j.update();j.restore();j.update();
 assert.deepEqual(j.pages().map(p=>p.day),[5,3]);assert.equal(j.state.target,target);
 const last=j.state.days[0];assert.equal(last.miles,4.51);
 assert.deepEqual(last.events.map(e=>e.kind),['mission','arrival','customs','battle','mission']);
 assert.equal(last.events[1].text,'已系泊晨潮港。');
 assert.equal(j.state.arrivals,0);assert.equal(life.state.stock.cargo,20);
 duel.history.push({worldId:'b',result:'escape'});j.update();j.update();
 assert.equal(j.state.days[0].events.length,1);assert.equal(j.state.days[0].events[0].id,'b');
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
