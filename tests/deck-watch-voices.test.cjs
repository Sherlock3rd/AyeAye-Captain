const test=require('node:test'),assert=require('node:assert/strict');
const enemy=require('../src/deck-enemy-crew.js');
const {crew}=require('../build-crew.cjs');

test('The published watch, including rare situations and islands, has no duplicate, overlong, or unfinished bubbles',()=>{
 const all=new Set();
 for(const actor of crew){
  const lines=Object.values(actor.lines).flat();
  assert.equal(lines.length,1000);
  for(const line of lines){
   assert.ok(line.length<=24&&!/[\s{}|]|undefined/.test(line),line);
   assert.ok(!all.has(line),line);all.add(line);
  }
 }
 assert.equal(all.size,16000);
});
test('Both crews have a complete voice for all roles including relief hands and skeleton repair jobs',()=>{
 for(const role of enemy.create()){
  for(const key of ['approach','aim','load','boarding-walk','boarding','medic-walk','medic','musket-walk','musket','patch-walk','patch','fire-walk','fire','pump-walk','pump','repair-walk','repair']){
   const sample=new Set();
   for(const kind of ['brig','skeleton']){
    const hand={id:role.id};
    for(let turn=0;turn<2;turn++){
     const s=enemy.voice({kind},hand,key,{id:'main'});
     assert.ok(typeof s==='string'&&s.length>3&&s.length<=24&&!/undefined/.test(s),key+' '+s);
     assert.ok(!sample.has(s),s);sample.add(s);
    }
    if(key==='repair')assert.match(enemy.voice({kind},hand,key,{id:'rudder'}),/舵/);
   }
  }
 }
});
test('An injured gunner receives help from the actual rescuer, not a fixed stand-in',()=>{
 for(const kind of ['brig','skeleton']){
  const f={kind},c=enemy.create();
  assert.match(enemy.voice(f,c[3],'medic',c[2]),/师父/);
  assert.match(enemy.voice(f,c[2],'medic',c[3]),/小的/);
  assert.match(enemy.voice(f,c[5],'medic',c[0]),/炮长/);
  assert.doesNotMatch(enemy.voice(f,c[1],'medic',c[7]),/师父/);
 }
});
