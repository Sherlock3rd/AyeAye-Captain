const assert=require('node:assert/strict'),test=require('node:test');
const D=require('../src/deck-dive'),G=require('../src/deck-dive-gear');
const site={id:'first-salvage',kind:'harvest',name:'银鳞浅滩'},mate={id:9,name:'水手'};
function training(){
 const saved=[],game=D.create({settle(kept){saved.push(...kept.map(n=>n.id));}});
 const kit=G.initial();
 for(const key of Object.keys(kit.owned))kit.owned[key]=0;
 const open=()=>{
  assert.ok(game.start(site,mate,saved,null,'nemesis',kit));
  game.update(D.transition+.05);
 };
 open();
 return {game,s:game.state,saved,open};
}
test('Silver Shoal has ten free finds. Waiting never moves the captain onto a find',()=>{
 const {s,game,saved}=training();
 assert.deepEqual(s.nodes.map(n=>n.id),[0,1,2,3,4,5,6,7,8,9]);
 assert.ok(s.nodes.every(q=>q.n===1&&!q.tool&&q.y<900&&D.usable(s.crew,q)&&D.usable(s.captain,q)));
 for(const q of s.nodes)for(const n of s.nodes)if(n!==q)
  assert.ok(Math.hypot(q.x-n.x,q.y-n.y)>D.radius(q)+D.radius(n),'two pickup circles overlap');
 assert.equal(s.sharks.length,0);assert.equal(s.skeletons?.length||0,0);
 const start=[s.captain.x,s.captain.y],bed=s.nodes[0];
 assert.ok(!game.order?.(0));assert.ok(!game.moveTo?.(bed.x,bed.y));
 game.update(9);assert.deepEqual([s.captain.x,s.captain.y],start);assert.equal(bed.work,0);
 game.update(.85,0,1);assert.ok(bed.work>0&&!bed.taken);
 game.pause();const work=bed.work;game.update(9);assert.equal(bed.work,work);game.pause();
 game.update(3);assert.equal(s.haul.length,1);assert.equal(s.haul[0].who,6);assert.deepEqual(saved,[]);
 assert.ok(game.recall());game.update(1);assert.deepEqual(saved,[]);game.update(16);
 assert.deepEqual(saved,[0]);assert.ok(game.active());assert.ok(game.close());assert.ok(!game.active());
 assert.ok(!game.start(site,mate,saved));assert.ok(game.start({...site,id:'harvest-0'},mate));
 assert.ok(s.nodes.length>1&&s.sharks.length>0);assert.equal(s.haul.length,0);
});
test('An order is physical, reversible, safe during pause and credits only the actual diver',()=>{
 const {s,game,saved}=training(),c=s.captain,b=s.crew;
 assert.equal(s.buddy.mode,'follow');
 assert.equal(game.command('collect',{x:0,y:0,w:60,h:60}),false);
 const start=[c.x,c.y],mate=[b.x,b.y],q=game.candidate();
 assert.equal(q.id,1);assert.equal(q.key,'jade');
 assert.ok(game.command('collect'));assert.ok(!game.command('collect'));
 game.update(.24);assert.notDeepEqual([b.x,b.y],mate);assert.equal(s.haul.length,0);
 assert.ok(game.command('follow'));game.update(3);assert.equal(s.haul.length,0);
 game.pause();assert.equal(game.command('collect'),false);game.pause();
 assert.ok(game.command('collect'));game.update(4);
 assert.deepEqual([c.x,c.y],start);assert.deepEqual([c.found,b.found,s.found],[0,1,1]);
 assert.equal(s.buddy.mode,'follow');assert.equal(s.buddy.target,null);
 assert.ok(s.haul[0].who===b.id);assert.deepEqual(saved,[]);
 assert.ok(game.recall());assert.ok(!game.command('collect'));game.update(16);
 assert.deepEqual(saved,[1]);assert.equal(s.report.kept[0].key,'jade');
});
test('A bag with three finds is not the same as three captain finds',()=>{
 const {s,game}=training();
 const dive=dt=>{game.update(dt,0,1);game.update(2.25)};
 dive(.85);assert.equal(s.captain.found,1);assert.equal(s.buddy.dispatches,0);
 assert.ok(game.command('collect'));game.update(3.5);
 dive(1.25);assert.equal(s.haul.length,3);assert.equal(s.captain.found,2);
 dive(1.2);assert.equal(s.haul.length,4);assert.equal(s.captain.found,3);
 assert.deepEqual(s.haul.map(q=>q.id),[0,1,3,9]);
});
test('Follow protects the captain against a skeleton, collect does not attack while ordered away',()=>{
 for(const defend of [true,false]){
  const sgame=D.create(),u=sgame.state;
  assert.ok(sgame.start({...site,id:'harvest-0'},mate));sgame.update(2);
  u.sharks=[];u.skeletons.length=1;
  const e=u.skeletons[0];
  Object.assign(u.captain,{x:586,y:435});Object.assign(u.crew,{x:626,y:386});
  Object.assign(e,{x:667,y:435,mode:'warn',clock:0,home:{x:667,y:435},angle:Math.PI});
  if(!defend)assert.ok(sgame.command('collect'));
  sgame.update(.24);
  assert.equal(e.hp,defend?1:2);assert.equal(u.buddy.swings,defend?1:0);
  assert.equal(u.attacks,0);assert.equal(u.crew.swing>0,defend);
  if(defend)assert.ok(u.effects.some(q=>q.who===mate.id&&q.kind==='strike'&&q.text.includes('护卫')));
  assert.ok(sgame.recall());assert.equal(u.buddy.target,null);assert.ok(!sgame.command('follow'));
 }
});
test('Leaving empty or running out of air with a pearl allows a new attempt at the same bed',()=>{
 const {game,s,saved,open}=training();
 assert.ok(game.recall());game.update(20);assert.ok(game.close());assert.deepEqual(saved,[]);
 open();game.update(.85,0,1);game.update(3);assert.equal(s.haul.length,1);
 game.update(s.airMax+25);assert.ok(s.emergency);assert.equal(s.report.lost,1);
 assert.deepEqual(s.report.kept,[]);assert.deepEqual(saved,[]);assert.ok(game.close());
 open();assert.equal(s.nodes[0].work,0);assert.equal(s.haul.length,0);assert.equal(s.emergency,false);
});
test('The existing crew health checks also guard Silver Shoal',()=>{
 const model=D.create();
 for(const key of ['dead','injured','ashore','portAway'])assert.equal(model.start(site,{...mate,[key]:true}),false);
 assert.equal(model.start(site,{id:6,name:'船长'}),false);
 assert.ok(model.start(site,mate));
});
