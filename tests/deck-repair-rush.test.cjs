'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {battle}=require('./support/deck-battle.cjs');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);
const calls=b=>b.log.filter(([,key])=>key==='rush');

test('rush bypasses a busy voice queue, lasts 10s and recharges 60s from activation',()=>{
  const b=battle(null,.05),{issue,o,run}=b;
  assert.ok(issue('ready')&&issue('chain'));
  assert.ok(issue('rush'));
  assert.equal(o.pending,'ready');assert.deepEqual(o.queue,['chain']);
  assert.equal(o.rush.left,10);assert.equal(o.rush.cooldown,60);
  assert.equal(issue('rush'),false);
  run(9.95);close(o.rush.left,.05);assert.equal(o.ammo,'chain');
  b.step();assert.equal(o.rush.left,0);close(o.rush.cooldown,50);
  run(49.95);assert.equal(issue('rush'),false);assert.equal(calls(b).length,1);
  b.step();assert.ok(issue('rush'));assert.equal(calls(b).length,2);
});

test('only free fire responds at 64% flooding, with one crew call per activation',()=>{
  const b=battle('practice',.05);
  assert.ok(b.issue('engage')&&b.until(()=>b.d.auto));
  for(let i=0;i<5;i++)b.flooding.ingress(i,1,.639);
  b.step();assert.equal(b.o.rush.left,0);
  assert.ok(b.issue('silent'));
  for(let i=0;i<5;i++)b.flooding.ingress(i,1,.001);
  b.step();close(b.flood.total,.64);assert.equal(b.o.rush.left,0);
  assert.ok(b.issue('autoFire'));
  b.step();assert.equal(b.o.rush.left,10);assert.match(b.o.rush.line,/排水/);
  b.run(.3);assert.equal(calls(b).length,1);
  assert.notEqual(calls(b)[0][0],6);
  assert.equal(b.issue('rush'),false);
});

test('a hand already walking a route moves 50% faster on the next step',()=>{
  const {sim,issue,step}=battle(null,.05),hand=sim.crew[0];
  sim.order(0,0,234,0);
  const x=hand.x;step();const y=hand.x;
  assert.ok(y>x);
  assert.ok(issue('ready')&&issue('rush'));
  step();close(hand.x-y,(y-x)*1.5);
});

for(const kind of ['patch','pump','refit'])test('rush doubles ongoing '+kind+' work at the station',()=>{
  const b=battle(null,.05);
  b.issue('ready');b.run(2);
  if(kind==='patch')b.damage.hit(1,b.modules.find(m=>m.side===1&&m.section===2&&m.band===0),2);
  if(kind==='pump')b.flooding.ingress(2,1,.3);
  if(kind==='refit')b.systems.damage('main',100);
  const worker=()=>b.rescue.state.tasks.find(t=>t.kind===kind&&t.working);
  assert.ok(b.until(worker,20));
  // Measure the same hand either side of the command. A bay's water
  // changes with diffusion, so only ship-wide volume measures pump work.
  const measure=()=>kind==='pump'?-b.flood.total:kind==='refit'?b.systems.parts.main.progress:worker().progress;
  const start=measure();b.step();const normal=measure();
  assert.ok(normal>start);assert.ok(b.issue('rush'));
  b.step();close(measure()-normal,2*(normal-start));
});
