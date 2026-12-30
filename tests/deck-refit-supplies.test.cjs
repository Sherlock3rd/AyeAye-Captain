const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../src/deck-refit-supplies.js'),A=require('../src/deck-passage.js');
const C=require('../src/deck-checkpoint.js'),Trade=require('../src/deck-trade.js');
const at=feature=>A.nodes.find(n=>n.feature===feature);
const pathTo=n=>n.id==='a'?['a']:[...pathTo(A.connections.find(e=>e.to===n).from),n.id];
function fixture(path,instant=true){
 const start=A.byId(path.at(-1)),events=[],messages=[];
 const pos={north:start.north,east:start.east,speed:0,anchored:true};
 const ports={state:{phase:'sailing',docked:null,gold:100,upgrades:{sails:0,pumps:0}},
  expeditions:{pending:()=>true},contracts:()=>[],inBattle:()=>false,sinking:()=>false};
 const orders={state:{},issue(key){
  assert.equal(key,'anchor');
  if(instant)pos.anchored=true;else this.state.anchor=key;
 }};
 const life={cargo:{room:()=>0},change:()=>assert.fail('full hold cannot accept ordinary goods')};
 const journal={state:{},record:(text,kind)=>events.push({text,kind})};
 const r=A.create({motion:{state:pos,setSea(){}},ports,life,orders,journal,notify:s=>messages.push(s),random:()=>1});
 Object.assign(r.state,{stage:start.stage,path:[...path]});
 const sail=n=>{
  assert.equal(r.restriction(n),'',n.name);
  assert.ok(r.commit(n));pos.anchored=false;
 };
 const move=(n,speed=0)=>{Object.assign(pos,{north:n.north,east:n.east,speed});r.update();};
 const land=n=>{sail(n);move(n);assert.equal(r.current(),n);assert.equal(r.active(),undefined);};
 return {events,messages,ports,orders,r,pos,sail,move,land};
}
test('named late islands alone supply shipwrights, never regular counters, stops or early shores',()=>{
 assert.deepEqual(S.list.map(m=>[m.id,m.name,m.stage,m.qty,m.source]),[
  ['ironwood','铁木',10,6,'双牙岛、望潮岛、风笛岛'],['steel','锻钢件',15,4,'碎冠岛、黑塔岛'],['sailcloth','风纹帆布',16,3,'拉夫坦路-传说中的大秘宝']
 ]);
 for(const n of A.nodes){
  const m=S.list.find(x=>x.stage===n.stage);
  assert.equal(S.hint({id:n.id}),m?m.name+' +'+m.qty:'');
  for(const item of S.list)assert.ok(!Trade.offers(n.id,item.id));
  if(n.stage<10){
   const state={};
   assert.equal(S.award(state,n),'');
   assert.equal(state.materials,undefined);
  }
 }
 for(const n of [...A.sites,...A.crossings.flatMap(area=>area.islands)]){
  assert.equal(S.hint(n),'');assert.equal(S.award({},n),'');
 }
 const mock={...at('watch'),stage:1};
 assert.equal(S.award({},mock),'');
});
test('materials validate old saves, reject incomplete or unsafe stocks and never overflow',()=>{
 assert.ok(S.valid(undefined));assert.ok(S.valid(S.create()));
 assert.notEqual(S.create(),S.create());
 for(const bad of [null,[],{},0,'ironwood',{...S.create(),other:1},
  ...[-1,'2',NaN,.5,Infinity,Number.MAX_SAFE_INTEGER+1].map(steel=>({...S.create(),steel}))]){
  assert.equal(S.valid(bad),false);
  assert.equal(S.award({materials:bad},at('crown')),'');
 }
 const state={materials:{...S.create(),steel:Number.MAX_SAFE_INTEGER}};
 assert.equal(S.award(state,at('crown')),'');
 assert.equal(state.materials.steel,Number.MAX_SAFE_INTEGER);
});
test('each real outward or return leg pays the destination once even with a full hold',()=>{
 for(const e of A.connections.filter(e=>e.to.stage>=10))for(const back of [false,true]){
  const path=pathTo(e.from);if(back)path.push(e.to.id);
  const goal=back?e.from:e.to,m=S.list.find(x=>x.stage===goal.stage);
  const {land,r,pos,ports,events,messages}=fixture(path);
  land(goal);
  assert.equal(r.state.saveAt,goal.id);assert.equal(ports.state.gold,100);
  for(let i=0;i<12;i++){pos.anchored=i%2===1;r.choices();r.next();r.update();}
  assert.deepEqual(ports.state.materials,m?{...S.create(),[m.id]:m.qty}:undefined,e.id);
  const deliveries=events.filter(q=>q.text.includes('改造材料'));
  assert.equal(deliveries.length,m?1:0);
  if(m){
   assert.equal(deliveries[0].kind,'navigation');
   assert.ok(deliveries[0].text.includes(goal.name+'水手站 · 改造材料 '+m.name+' +'+m.qty));
   assert.equal(messages.at(-1),deliveries[0].text);
  }
 }
 const {land,ports}=fixture(pathTo(at('firs')));
 for(const feature of ['watch','fourwinds','cloudgate','dusk','stormgate','crown','return','crown','return','crown','stormgate','dusk','cloudgate','fourwinds','watch'])land(at(feature));
 assert.deepEqual(ports.state.materials,{ironwood:12,steel:12,sailcloth:6});
});
test('previews, a changed course, nearby stops, combat and an unfinished anchor cannot issue supplies',()=>{
 const {r,sail,move,pos,orders,ports}=fixture(pathTo(at('firs')),false);
 const fangs=at('fangs'),watch=at('watch');
 sail(fangs);sail(watch);
 for(const p of r.choices()){S.hint(p);r.restriction(p);}
 const site=r.active().sites.find(p=>A.divable(p));
 sail(site);move(site);assert.equal(r.siteHere(),site);
 sail(watch);move(watch,1);assert.ok(r.active());
 ports.inBattle=()=>true;move(watch);assert.ok(r.active());
 ports.inBattle=()=>false;pos.vortex=true;r.update();assert.ok(r.active());
 pos.vortex=false;r.update();assert.equal(r.current(),watch);
 assert.equal(orders.state.anchor,'anchor');
 pos.anchored=true;r.update();orders.state.anchor=null;
 ports.inBattle=()=>true;r.update();ports.inBattle=()=>false;
 ports.sinking=()=>true;r.update();ports.sinking=()=>false;
 move({north:watch.north+watch.r+1,east:watch.east});
 assert.equal(ports.state.materials,undefined);
 move(watch);assert.deepEqual(ports.state.materials,{...S.create(),ironwood:6});
 const skipped=fixture(pathTo(at('firs')),false);
 skipped.land(watch);skipped.orders.state.anchor=null;
 skipped.sail(at('fourwinds'));skipped.pos.anchored=true;skipped.r.update();
 assert.equal(skipped.ports.state.materials,undefined);
});
test('an anchored checkpoint never reopens a delivery, including pre-refit and interrupted visits',()=>{
 const f=fixture(pathTo(at('firs')),false),watch=at('watch');
 const {r,pos,orders,ports}=f;
 const data={ports:ports.state,ships:{current:'nemesis'},crew:Array.from({length:16},(_,id)=>({id})),
  motion:pos,flood:{sinking:false,water:[0,0,0,0,0]},modules:Array.from({length:30},(_,id)=>({id})),
  life:{stock:{food:10}},journal:{},passage:r.state,voyage:{ships:[]},fte:{stage:'done'},rescue:{tasks:[]},
  systems:{},wind:{},steering:{},routine:{},damage:{fires:[]},fleetHistory:[]};
 let raw;
 const load=()=>C.create({storage:{getItem:()=>raw,setItem:(_,s)=>{raw=s}},capture:()=>data,apply:d=>{
  C.hydrate(ports.state,d.ports);C.hydrate(pos,d.motion);C.hydrate(r.state,d.passage);
  r.restore(d.passage.path.at(-1));r.update();
 }});
 f.land(watch);orders.state.anchor=null;pos.anchored=true;r.update();
 delete r.state.saveAt;
 assert.ok(load().save(watch.id));
 for(let i=0;i<3;i++){assert.ok(load().restore());assert.equal(ports.state.materials.ironwood,6);}
 const legacy=JSON.parse(raw);delete legacy.data.ports.materials;
 raw=JSON.stringify(legacy);
 f.land(at('firs'));f.orders.state.anchor=null;
 assert.ok(load().restore());r.update();
 assert.equal(r.current(),watch);assert.deepEqual(ports.state.materials??S.create(),S.create());
 f.land(at('firs'));orders.state.anchor=null;pos.anchored=true;r.update();
 f.land(watch);orders.state.anchor=null;pos.anchored=true;r.update();
 assert.deepEqual(ports.state.materials,{...S.create(),ironwood:6});
});
