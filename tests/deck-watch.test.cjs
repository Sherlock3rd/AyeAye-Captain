const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {battle}=require('./support/deck-battle.cjs');
const G=require('../src/deck-gunnery.js');
const Systems=require('../src/deck-systems.js');
const R=require('../src/deck-roster.js');

test('All sixteen portraits match unique, playable 1,000-line books plus combat calls',()=>{
  const ctx=vm.createContext({});ctx.window=ctx;
  for(const k of ['roster','lines-a','lines-b','voices','watch','signals','talk'])
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/deck-'+k+'.js'),'utf8'),ctx);
  const {DeckLines,DeckTalk,DeckSignals}=ctx,already=new Set();
  const b=battle(null);
  assert.equal(DeckLines.length,16);assert.equal(b.sim.crew.length,16);
  for(const [i,c] of b.sim.crew.entries()){
    assert.equal(i,c.id);
    assert.equal(c.name,DeckLines[i].name);
    for(const topic of Object.keys(DeckTalk.labels)){
      const pool=DeckLines[i].lines[topic];
      assert.ok(pool.length>=20);
      for(const text of pool){
        assert.ok(text.length<46&&!already.has(text),c.name+' '+topic+' '+text);
        already.add(text);
      }
    }
    assert.equal(already.size,(i+1)*1000);
    if([6,7].includes(i))continue;
    assert.ok(c.aim>0&&c.aim<=100);
    assert.ok(DeckSignals.pools[i].refit.length&&DeckSignals.pools[i].guard.length);
  }
  assert.equal(already.size,16000);
  const start=b.sim.crew.map(c=>[c.x,c.z]);
  b.run(4);
  for(const c of b.sim.crew.slice(8))assert.notDeepEqual([c.x,c.z],start[c.id],c.name);
});

test('Two watches staff eight individual barrels, reserve a relief gunner and return all fourteen hands',()=>{
  const b=battle(null,.08),{o,sim,issue,until,rescue}=b;
  issue('ready');issue('both');
  assert.ok(until(()=>o.loaded===8&&o.stationed===14,30));
  assert.equal(new Set(o.stations.map(g=>g.id)).size,8);
  assert.ok(o.stations.some(g=>g.id>=8));
  for(const g of o.stations){
    const c=sim.crew[g.id];assert.equal(c.deck,g.deck);assert.equal(Math.sign(c.z),g.side);
    assert.ok(!c.moving&&Math.abs(c.x-g.x)<25);
  }
  const hurt=rescue.impact({x:226,z:14,band:0,side:1});
  assert.ok(o.stations.find(g=>g.id===hurt));
  b.step();
  assert.ok(o.stations.every(g=>g.id!==hurt));
  assert.ok(until(()=>o.loaded===8&&rescue.state.tasks.every(t=>!t.injured),40));
  issue('cover');assert.ok(until(()=>o.covered===14,25));
  assert.equal(b.orders.volley().length,0);
  issue('standDown');assert.ok(until(()=>o.phase==='watch',50));
  assert.equal(rescue.state.tasks.filter(t=>t.kind==='bridge').length,2);
  assert.equal(rescue.state.tasks.filter(t=>t.kind==='patrol').length,14);
});

test('A real repairer must reach the mast or the rudder, interrupted work and steering recover',()=>{
  const b=battle(null,.08),{systems,s,h,helm,rescue,until,run}=b;
  systems.damage('main',100);systems.damage('rudder',100);
  assert.equal(systems.drive,.54);assert.equal(systems.steer,0);
  helm.approach();run(5,1);
  assert.ok(h.engaged);assert.equal(h.heading,0);assert.ok(s.speed<4.3);
  const reports=rescue.state.tasks.filter(t=>t.working&&t.kind==='refit');
  assert.equal(reports.length,2);
  assert.equal(reports.find(t=>t.targetId==='main').deck,0);
  assert.equal(reports.find(t=>t.targetId==='rudder').deck,1);
  assert.ok(!b.wind.jobs.some(j=>j.id==='main'));
  rescue.setEnabled(false);
  const progress=systems.parts.main.progress;
  assert.ok(progress>0&&progress<1);run(5,1);
  assert.equal(systems.parts.main.progress,progress);assert.equal(h.heading,0);
  rescue.setEnabled(true);
  assert.ok(until(()=>systems.repaired===2,35));
  assert.equal(systems.drive,1);assert.equal(systems.steer,1);
  run(3,1);assert.ok(h.heading>10);
  assert.ok(['mastHit','mastUp','helmHit','helmUp'].every(k=>b.log.some(e=>e[1]===k)));
});

test('Crew aim changes hit odds with range, bearing, weather and turn rate. Every target zone is reachable',()=>{
  const random=G.source(34900);
  const {modules}=battle(null);
  for(const ours of [true,false]){
    const all=new Set(),zones=new Set(),results=[];
    for(const skill of [45,95]){
      const n=12000;
      let hit=0;
      const p=G.chance(skill,61,106,.28,5,15);
      assert.ok(p>G.chance(skill,95,106,.28,5,15));
      assert.ok(p>G.chance(skill,61,106,1,5,15));
      assert.ok(p>G.chance(skill,61,106,.28,18,15));
      assert.ok(p>G.chance(skill,61,106,.28,5,39));
      for(let i=0;i<n;i++){
        const a=G.aim({ours,ammo:'solid',side:i%2?-1:1,crew:{id:0,aim:skill},
          distance:61,limit:106,roughness:.28,rate:5,off:15,random,modules});
        const landed=G.lands({...a,ours,aim:a},{x:a.column,z:a.lateral});
        assert.equal(landed,a.roll<p);
        if(landed)hit++;
        all.add(a.part);
        if(a.part==='hull')zones.add(a.section+'/'+a.band);
      }
      results.push(hit/n);
      assert.ok(Math.abs(hit/n-p)<.018);
    }
    assert.ok(results[1]-results[0]>.23);
    assert.equal(zones.size,15);
    assert.deepEqual([...all].sort(),(ours?['main','fore','rudder','hull','miss']:['aft','main','fore','rudder','hull','miss']).sort());
  }
  assert.ok(G.chance(R.aim[4],55,106)>G.chance(R.aim[2],55,106));
});

test('A moving target cannot redirect shots after muzzle exit. Enemy repair teams need uninterrupted time',()=>{
  const b=battle('duel',.08,35);
  b.issue('engage');assert.ok(b.until(()=>b.d.shots.length>0));
  const q=b.d.shots[0],point={...q.end};b.run(.32);
  assert.equal(q.aim.skill,b.sim.crew[q.aim.shooter].aim);
  assert.deepEqual(q.end,point);
  assert.ok(b.until(()=>b.d.taken>0));assert.ok(b.systems.steer<1);
  assert.ok(b.d.records.some(r=>!r.ours&&r.part==='rudder'));
  const f=Systems.create(true);f.damage('fore',100);f.damage('rudder',100);
  assert.equal(f.drive,.58);assert.equal(f.steer,0);
  f.repairBrig(5);assert.equal(f.parts.rudder.progress,0);
  for(let i=0;i<500;i++)f.repairBrig(.1);
  assert.equal(f.steer,1);assert.equal(f.drive,1);
});
